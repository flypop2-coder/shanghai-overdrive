"""Build public at-grade junction paint from shared Shanghai OSM nodes and surveyed crossings.

Run after build_district_road_sections.py with the same --pbf. --match-scenes restores
way IDs of older race scenery by matching actual surveyed lines on the same layer.
"""

import argparse
import gzip
import hashlib
import json
import math
from collections import Counter, defaultdict
from dataclasses import dataclass
from itertools import pairwise
from pathlib import Path

import osmium
import shapely
from build_city_network import project
from build_district_road_sections import (
    SURVEYS,
    district_polygons,
    read,
    way_sections,
    write,
)
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree
from survey_width_ranges import width_at

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "dist/assets"
WHITE_SPACE = 1.2
PUBLIC = {
    "primary",
    "secondary",
    "tertiary",
    "residential",
    "unclassified",
    "living_street",
    "trunk",
}
EXCLUDE = {"no", "private", "emergency", "permit", "military", "customers"}


def dm(distance):
    return round(distance * 10)


def ground(t):
    return all(
        t.get(tag, "") in ("", "0", "no")
        for tag in ("layer", "bridge", "tunnel", "covered")
    )


@dataclass
class Way:
    id: int
    tags: dict
    nodes: list
    xy: list
    axis: LineString
    width: float
    drawable: bool
    width_range: list | None

    def width_at(self, xy):
        return width_at(self.width_range, xy) if self.width_range else self.width


class Survey(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.profiles = way_sections()
        self.width_ranges = read(SURVEYS / "district-road-sections.json").get("widthRanges", {})
        self.regions = district_polygons()
        self.district = shapely.union_all(list(self.regions.values()))
        self.bounds = self.district.bounds
        self.ways = {}
        self.crosspaths = {}
        self.traffic = {}

    def in_bounds(self, point):
        x, z = point
        a, b, c, d = self.bounds
        return a - 50 < x < c + 50 and b - 50 < z < d + 50

    def node(self, n):
        if n.tags.get("highway") not in (
            "crossing",
            "traffic_signals",
            "stop",
        ) and not n.tags.get("crossing"):
            return
        if n.location.valid() and self.in_bounds(
            project(n.location.lon, n.location.lat)
        ):
            self.traffic[n.id] = dict(n.tags)

    def way(self, w):
        is_motor = w.id in self.profiles
        t = w.tags
        is_cross = (
            t.get("footway") == "crossing"
            or t.get("cycleway") == "crossing"
            or t.get("path") == "crossing"
        )
        if not (is_motor or is_cross) or not all(n.location.valid() for n in w.nodes):
            return
        xy = [project(n.lon, n.lat) for n in w.nodes]
        if len(xy) < 2 or not any(map(self.in_bounds, xy)):
            return
        axis = LineString(xy)
        if axis.length < 0.2 or not self.district.intersects(axis):
            return
        t = dict(t)
        ns = [n.ref for n in w.nodes]
        if is_cross and ground(t):
            self.crosspaths[w.id] = (ns, xy, t)
        if not is_motor:
            return
        k = t.get("highway", "").removesuffix("_link")
        public = (
            k in PUBLIC or k == "service" and t.get("name") and not t.get("service")
        ) and not (t.get("motor_vehicle", t.get("vehicle", t.get("access"))) in EXCLUDE)
        self.ways[w.id] = Way(
            w.id,
            t,
            ns,
            xy,
            axis.simplify(0.45),
            self.profiles[w.id][0] / 10,
            public and ground(t),
            self.width_ranges.get(str(w.id)),
        )


def signaled(t):
    return (
        t.get("highway") == "traffic_signals"
        or t.get("crossing") == "traffic_signals"
        or t.get("crossing:signals") == "yes"
    )


def marked(t):
    # OSM records signal control independently from painted markings.
    # 'uncontrolled' is the older tag for a marked unsignalized crossing.
    return (
        t.get("crossing:markings") in ("yes", "zebra")
        or t.get("crossing_ref") == "zebra"
        or t.get("crossing") in ("zebra", "marked", "uncontrolled")
    )


def relative_angle(a, b):
    return (a - b + math.pi) % (2 * math.pi) - math.pi


class Junctions:
    def __init__(self, survey, observed):
        self.survey = survey
        self.ways = {w.id: w for w in survey.ways.values() if w.drawable}
        self.refs = defaultdict(list)
        self.nodes = {}
        self.knots = {}
        self.arms_at = defaultdict(list)
        self.neighbours = defaultdict(dict)
        self.gaps = defaultdict(list)
        self.crossings = defaultdict(list)
        self.stops = defaultdict(list)
        self.corners = defaultdict(list)
        self.observed = defaultdict(list)
        self.stripe_repeats = {}
        self.pavements = defaultdict(list)
        self.aprons = []
        self.stop_groups = set()
        self.photos = {n: site for site in observed for n in site["nearNodes"]}
        self.site_xy = [site["center"] for site in observed]
        self.count = Counter()
        self.owned_sources = set()
        self.measured = []
        self.prepare()
        self.crosswalks()
        self.bake_observed(observed)
        self.bake_junctions()

    def prepare(self):
        for way in self.ways.values():
            for i, (n, p) in enumerate(zip(way.nodes, way.xy)):
                self.nodes[n] = p
                self.refs[n].append((way, i))
        for n, rows in self.refs.items():
            if len(rows) < 2 or not shapely.contains_xy(
                self.survey.district, *self.nodes[n]
            ):
                continue
            arms = []
            point = Point(self.nodes[n])
            for way, index in rows:
                s = way.axis.project(point)
                for direction in (-1, 1):
                    j = index + direction
                    if not 0 <= j < len(way.xy):
                        continue
                    p = way.xy[index]
                    while (
                        0 <= j + direction < len(way.xy) and math.dist(p, way.xy[j]) < 3
                    ):
                        j += direction
                    q = way.xy[j]
                    if math.dist(p, q) < 0.15:
                        continue
                    a = math.atan2(q[1] - p[1], q[0] - p[0])
                    arms.append((a, way, direction, s))
            if len(arms) < 3:
                continue
            # Coincident OSM references on the same physical branch cannot make a crossroad.
            arms.sort(key=lambda a: a[0])
            distinct = []
            for a in arms:
                if distinct and abs(relative_angle(a[0], distinct[-1][0])) < 0.10:
                    continue
                distinct.append(a)
            if (
                len(distinct) > 1
                and abs(relative_angle(distinct[0][0], distinct[-1][0])) < 0.10
            ):
                distinct.pop()
            if len(distinct) < 3:
                continue
            self.knots[n] = distinct
            for a, w, d, s in distinct:
                self.arms_at[w.id].append((s, n, d))
        # Four OSM nodes where two divided boulevards cross represent one junction.
        # Only merge adjoining arms of the same named street pair and physical level.
        parent = {n: n for n in self.knots}

        def root(n):
            while parent[n] != n:
                parent[n] = n = parent[parent[n]]
            return n

        names = {
            n: {w.tags.get("name") for _, w, _, _ in arms} - {None, ""}
            for n, arms in self.knots.items()
        }
        for positions in self.arms_at.values():
            for (a, n), (b, m) in pairwise(sorted({(s, n) for s, n, _ in positions})):
                if b - a <= 50 and len(names[n] & names[m]) >= 2:
                    parent[root(n)] = root(m)
        self.group = {n: root(n) for n in parent}
        self.scrambles = {
            self.group[n]
            for n, site in self.photos.items()
            if site.get("scrambleArms") and n in self.group
        }
        for w in self.ways.values():
            for i, (n, m) in enumerate(pairwise(w.nodes)):
                if n != m:
                    self.neighbours[n][(m, w.id)] = (math.dist(w.xy[i], w.xy[i + 1]), 1)
                    self.neighbours[m][(n, w.id)] = (
                        math.dist(w.xy[i], w.xy[i + 1]),
                        -1,
                    )
        self.active = {
            self.group[n]
            for n in self.knots
            if signaled(self.survey.traffic.get(n, {}))
        }
        self.active.update(self.group[n] for n in self.photos if n in self.group)
        # Existing kerb/stripe surveys own these exact crossings. OSM-tagged
        # roadside objects elsewhere retain the race and city scenes' shared owner.
        for file in ASSETS.glob("routes/*/roadside.json"):
            for obj in read(file).get("objects", []):
                if obj[0] != "crossing":
                    continue
                if str(obj[4]).startswith("n") and str(obj[4])[1:].isdigit():
                    self.owned_sources.add(int(obj[4][1:]))
                if len(obj) > 9 and obj[9].get("triangles"):
                    self.measured.append((obj[1], obj[2]))

    def junction_in_direction(self, node, way, direction, max_dist=46):
        # A mapped crossing can split an OSM way. Follow its continuation to the
        # motor junction rather than guessing the inbound side from a world bearing.
        current = node
        previous = None
        distance = 0
        first = True
        visited = set()
        while distance < max_dist and current not in visited:
            if current != node and current in self.knots:
                return (distance, self.group[current])
            visited.add(current)
            candidates = []
            for (n, w), (span, d) in self.neighbours[current].items():
                if n == previous or (first and (w != way.id or d != direction)):
                    continue
                candidates.append((n, span))
            if len(candidates) != 1:
                return None
            previous, current = current, candidates[0][0]
            distance += candidates[0][1]
            first = False
        return None

    def gap(self, w, a, b):
        self.gaps[w.id].append((max(0, min(a, b)), min(w.axis.length, max(a, b))))

    def add_stop(self, w, s, travel, group):
        if not 0 <= s <= w.axis.length:
            return
        forward, opposing = self.survey.profiles[w.id][1:3]
        if (travel == 1 and not forward) or (travel == -1 and not opposing):
            return
        # The direction identifies the approaching lanes of a bidirectional road.
        if any(
            row[1] == travel and abs(dm(s) - row[0]) < 48 for row in self.stops[w.id]
        ):
            return
        angle = angle_at(w.axis, s)
        base = 0 if abs(math.cos(angle)) >= abs(math.sin(angle)) else 34
        stop = [dm(s), travel, base + (group or w.id) % 9]
        if group in self.scrambles:
            stop.append(1)
        self.stops[w.id].append(stop)
        self.count["stopLines"] += 1
        if group is not None:
            self.stop_groups.add((w.id, travel, group))

    def crosswalks(self):
        paths = defaultdict(list)
        for nodes, xy, tags in self.survey.crosspaths.values():
            for i, n in enumerate(nodes):
                before, after = xy[max(0, i - 1)], xy[min(len(xy) - 1, i + 1)]
                if math.dist(before, after) > 0.5:
                    paths[n].append(
                        (tags, math.atan2(after[1] - before[1], after[0] - before[0]))
                    )
        for n in self.refs.keys() & (paths.keys() | self.survey.traffic.keys()):
            p = self.nodes[n]
            tag = self.survey.traffic.get(n, {})
            if not shapely.contains_xy(self.survey.district, *p):
                continue
            pedestrian = paths[n]
            flags = [tag, *[t for t, _ in pedestrian]]
            paint = any(map(marked, flags)) and not any(
                t.get("crossing:markings") in ("no", "none") or t.get("crossing") in ("unmarked", "no")
                for t in flags
            )
            controlled = any(map(signaled, flags))
            if not paint and not (controlled and (pedestrian or tag.get("crossing") or tag.get("highway") == "crossing")):
                continue
            if (
                any(math.dist(p, center) < 42 for center in self.site_xy)
                or n in self.owned_sources
                or any(math.dist(p, v) < 8 for v in self.measured)
            ):
                continue
            if n in self.knots:
                continue  # a signal at the centre is distinct from a crossing on an arm
            # If a crossing splits the OSM way, its marking is owned only once.
            candidates = sorted(
                self.refs[n], key=lambda pair: (-pair[0].width_at(p), pair[0].id)
            )
            w, i = candidates[0]
            s = w.axis.project(Point(p))
            tangent = angle_at(w.axis, s)
            skew = 0.0
            depth = 4.0 if w.width_at(p) >= 15 else 3.4
            if pedestrian:
                t, b = max(pedestrian, key=lambda t: abs(math.sin(t[1] - tangent)))
                across = math.sin(b - tangent)
                if abs(across) > 0.46:
                    skew = math.cos(b - tangent) / across
                try:
                    depth = max(2.2, min(8, float(t.get("width", ""))))
                except ValueError:
                    pass
            island = any(t.get("crossing:island") == "yes" for t in flags)
            if paint:
                self.crossings[w.id].append(
                    [dm(s), dm(depth), round(skew * 100), int(island)]
                )
                self.count["markedCrossings"] += 1
            for c, ix in candidates:
                cs = c.axis.project(Point(p))
                extent = c.width_at(p) * 0.5 * abs(skew) + depth / 2 + 0.4
                self.gap(c, cs - extent, cs + extent)
            nearest = []
            for c, ix in candidates:
                for d in (-1, 1):
                    hit = self.junction_in_direction(n, c, d)
                    if hit and hit[1] in self.active:
                        nearest.append((*hit, c.id, d))
            if not controlled and not nearest:
                continue
            # A stand-alone pedestrian light does not signal every arm of the
            # nearest junction. Only a signal mapped at that junction owns it.
            target = min(nearest) if nearest else None
            for c, ix in candidates:
                cs = c.axis.project(Point(p))
                for t in (-1, 1):
                    if target:
                        _, _g, tw, td = target
                        raw = self.ways[tw]
                        other = raw.axis.project(Point(p))
                        inbound = td * tangent_sign(raw.axis, c.axis, other, cs)
                        if t != inbound:
                            continue
                    ttag = tag.get("traffic_signals:direction")
                    if ttag == "forward" and t < 0 or ttag == "backward" and t > 0:
                        continue
                    stop = cs - t * (depth / 2 + 2.3)
                    self.add_stop(c, stop, t, target[1] if target else None)
                    self.gap(c, min(stop, cs) - 0.22, max(stop, cs) + 0.22)

    def bake_observed(self, sites):
        for site_index, site in enumerate(sites):
            arms = [arm for n in site["nearNodes"] for arm in self.knots.get(n, [])]
            if not arms:
                raise ValueError(
                    "Survey no longer meets the OSM junction: " + site["name"]
                )
            group = self.group[site["nearNodes"][0]]
            roads = {w.id: w for _, w, _, _ in arms}
            self.aprons.append(self.approach_apron(site))
            midpoint = Point(site["center"])
            owner = min(roads.values(), key=lambda w: (w.axis.distance(midpoint), w.id))
            self.pavements[owner.id].append(
                [dm(owner.axis.project(midpoint)), site_index]
            )
            for stroke_index, (x, z, xx, zz, depth) in enumerate(site["strokes"]):
                ax = LineString([(x, z), (xx, zz)])
                mid = ax.centroid
                owner = min(roads.values(), key=lambda w: (w.axis.distance(mid), w.id))
                s = owner.axis.project(mid)
                stroke = [dm(s), dm(x), dm(z), dm(xx), dm(zz), dm(depth)]
                # Both diagonal zebras stop at the border of the bare centre
                # square on the overhead image, instead of overprinting each other.
                if stroke_index in site.get("scrambleArms", []):
                    other = next(i for i in site["scrambleArms"] if i != stroke_index)
                    ox, oz, ex, ez, wide = site["strokes"][other]
                    overlap = ax.intersection(
                        LineString([(ox, oz), (ex, ez)]).buffer(
                            wide / 2, cap_style="flat"
                        )
                    )
                    if overlap.geom_type != "LineString" or overlap.is_empty:
                        raise ValueError("Scramble diagonals do not meet")
                    stroke.extend(
                        sorted(dm(ax.project(Point(pt))) for pt in overlap.coords)
                    )
                fit = site.get("stripeRepeats", {}).get(str(stroke_index))
                if fit:
                    self.stripe_repeats[f"{dm(x)},{dm(z)}"] = fit
                self.observed[owner.id].append(stroke)
                self.count["surveyStrokes"] += 1
                zone = ax.buffer(depth / 2 + 0.45, cap_style="flat")
                # At the photographed scramble even the diagonal legs clear the underlying lane paint.
                for w in roads.values():
                    cut = w.axis.intersection(
                        zone.buffer(w.width * 0.45, cap_style="flat")
                    )
                    if cut.is_empty:
                        continue
                    for line in shapely.get_parts(cut):
                        if line.geom_type != "LineString":
                            continue
                        vals = [w.axis.project(Point(pt)) for pt in line.coords]
                        self.gap(w, min(vals), max(vals))
                # Move the approach stop behind the traced transverse crossing, preserving refuge islands.
                for a, w, d, ns in arms:
                    p = Point(
                        self.nodes[
                            min(
                                site["nearNodes"],
                                key=lambda n: math.dist(
                                    self.nodes[n], w.axis.interpolate(ns).coords[0]
                                ),
                            )
                        ]
                    )
                    vec = (math.cos(a), math.sin(a))
                    to = (mid.x - p.x, mid.y - p.y)
                    dist = to[0] * vec[0] + to[1] * vec[1]
                    lateral = abs(to[1] * vec[0] - to[0] * vec[1])
                    along = w.axis.project(mid)
                    delta = relative_angle(math.atan2(zz - z, xx - x), a)
                    if (
                        dist < 6
                        or lateral > w.width * 0.53 + 2
                        or abs(math.sin(delta)) < 0.65
                        or w.axis.distance(mid) > w.width * 0.53 + 2
                    ):
                        continue
                    st = along + d * (depth * 0.5 + 2.3)
                    self.add_stop(w, st, -d, group)
                    self.gap(w, ns, st + d * 0.25)

    def approach_apron(self, site):
        # Ease each measured kerb to the actual outbound road's two edges. The
        # median/refuge notches between neighbouring portals stay unpaved.
        ring = site["pavement"]
        fills = [Polygon(ring)]
        center = Point(site["center"])
        roads = [
            w
            for w in self.survey.ways.values()
            if ground(w.tags) and w.axis.distance(center) < 70
        ]
        for end in site["approaches"]:
            a, b = ring[end - 1], ring[end]
            mid = Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            length = math.dist(a, b)
            nx, nz = (b[1] - a[1]) / length, (a[0] - b[0]) / length
            if nx * (mid.x - center.x) + nz * (mid.y - center.y) < 0:
                nx, nz = -nx, -nz
            choices = []
            for w in roads:
                s = w.axis.project(mid)
                distance = w.axis.distance(mid)
                angle = angle_at(w.axis, s)
                dot = nx * math.cos(angle) + nz * math.sin(angle)
                if abs(dot) < 0.72 or distance > max(8, length * 0.52):
                    continue
                delta = 1 if dot > 0 else -1
                release = max(15, min(32, 12 + 1.6 * abs(length - w.width) + distance))
                t = max(0, min(w.axis.length, s + delta * release))
                pt = w.axis.interpolate(t)
                if (pt.x - mid.x) * nx + (pt.y - mid.y) * nz < 7:
                    continue
                choices.append(
                    (
                        distance + 7 * (1 - abs(dot)) + 0.15 * abs(w.width - length),
                        w.id,
                        w,
                        t,
                        pt,
                    )
                )
            if not choices:
                continue
            _, _, w, t, pt = min(choices, key=lambda option: option[:2])
            ang = angle_at(w.axis, t)
            ex = -math.sin(ang) * w.width / 2
            ez = math.cos(ang) * w.width / 2
            if ex * (b[0] - a[0]) + ez * (b[1] - a[1]) < 0:
                ex, ez = -ex, -ez
            q = [pt.x - ex, pt.y - ez]
            r = [pt.x + ex, pt.y + ez]
            strip = Polygon([a, b, r, q])
            if strip.is_valid:
                fills.append(strip)
        polygon = shapely.union_all(fills, grid_size=0.03)
        if polygon.geom_type != "Polygon":
            raise ValueError("Disjoint surveyed pavement: " + site["name"])
        as_list = lambda coords: [
            [round(x, 2), round(z, 2)] for x, z in list(coords)[:-1]
        ]
        return {
            "center": site["center"],
            "pavement": as_list(polygon.exterior.coords),
            "holes": [as_list(h.coords) for h in polygon.interiors],
        }

    def bake_junctions(self):
        for n, arms in self.knots.items():
            p = self.nodes[n]
            group = self.group[n]
            self.count["nodes"] += 1
            self.count[
                "four" if len(arms) == 4 else "three" if len(arms) == 3 else "multi"
            ] += 1
            for a, w, d, s in arms:
                candidates = [
                    (v.width_at(p) / 2 + w.width_at(p) / 2 * max(0, math.cos(a - b)))
                    / abs(math.sin(a - b))
                    for b, v, _, _ in arms
                    if abs(math.sin(a - b)) > 0.34
                ]
                reach = min(35, max(candidates, default=3) + WHITE_SPACE)
                node_ahead = self.junction_in_direction(n, w, d, max_dist=54)
                if node_ahead and node_ahead[1] == group:
                    reach = max(reach, node_ahead[0])
                    internal = True
                else:
                    internal = False
                stop = s + d * (reach + 1.4)
                self.gap(w, s, s + d * reach)
                if (
                    group in self.active
                    and not internal
                    and (w.id, -d, group) not in self.stop_groups
                    and w.tags.get("junction") not in ("roundabout", "circular")
                ):
                    if n in self.photos and site_occluded(self.photos[n], p, a):
                        continue
                    self.add_stop(w, stop, -d, group)
                    self.gap(w, s, stop + d * 0.25)
            # Short circular kerb returns fill the real turn mouth at acute/obtuse street corners.
            # Only the small wedge outside the two motor ribbons needs extra asphalt.
            for (a, w, d, s), (b, v, e, t) in zip(arms, arms[1:] + arms[:1]):
                delta = (b - a) % (2 * math.pi)
                if not math.radians(53) < delta < math.radians(147):
                    continue
                h = w.width_at(p) * 0.5
                k = v.width_at(p) * 0.5
                sa, ca = math.sin(a), math.cos(a)
                sb, cb = math.sin(b), math.cos(b)
                ta = (k + h * math.cos(delta)) / math.sin(delta)
                tb = (h + k * math.cos(delta)) / math.sin(delta)
                if min(ta, tb) < 0:
                    continue
                q = (p[0] - sa * h + ca * ta, p[1] + ca * h + sa * ta)
                if not self.free_corner(n, w.id, v.id, q):
                    continue
                leg = min(3.6, max(0.9, min(h, k) * 0.55))
                owner, station = (w, s) if (h, w.id) < (k, v.id) else (v, t)
                self.corners[owner.id].append(
                    [
                        dm(station),
                        dm(q[0]),
                        dm(q[1]),
                        round(ca * leg * 10),
                        round(sa * leg * 10),
                        round(cb * leg * 10),
                        round(sb * leg * 10),
                    ]
                )
                self.count["cornerFillets"] += 1
        self.count["junctionGroups"] = len(set(self.group.values()))
        self.count["signalGroups"] = len(self.active)

    def free_corner(self, n, w, v, q):
        for a, other, _, _ in self.knots[n]:
            if other.id in (w, v):
                continue
            x, z = self.nodes[n]
            dx, dz = q[0] - x, q[1] - z
            if (
                dx * math.cos(a) + dz * math.sin(a) > 0
                and abs(dz * math.cos(a) - dx * math.sin(a)) < other.width_at((x,z)) / 2 + 1
            ):
                return False
        return True

    def result(self):
        records=read(SURVEYS/'district-road-observations.json')['ways']
        counts=self.count.copy()
        rows = {}
        for w in self.ways.values():
            xs = self.crossings[w.id]
            ss = self.stops[w.id]
            cs = self.corners[w.id]
            obs = self.observed[w.id]
            if not (
                xs
                or ss
                or cs
                or obs
                or self.pavements[w.id]
                or self.survey.profiles[w.id][6] & 2
            ):
                continue
            merged = []
            for a, b in sorted((dm(a), dm(b)) for a, b in self.gaps[w.id] if b > a):
                if merged and a <= merged[-1] + 1:
                    merged[-1] = max(b, merged[-1])
                else:
                    merged.extend((a, b))
            axis = []
            lx = lz = 0
            for x, z in w.axis.coords:
                nx, nz = dm(x), dm(z)
                axis.extend([nx - lx, nz - lz])
                lx, lz = nx, nz
            row = [
                axis,
                merged,
                sorted(xs),
                sorted(ss),
                sorted(cs),
                sorted(obs),
                sorted(self.pavements[w.id]),
            ]
            paint=records.get(str(w.id),{}).get('turnApproach',{}).get('markings')
            if paint:
                row[3]=[stop.copy() for stop in row[3]]
                counts['markedCrossings']+=registered_approach_marks(row,paint)
            while row and not row[-1]:
                row.pop()
            rows[w.id] = row
        owners = {
            n
            for n in self.survey.traffic
            if n in self.knots and self.group[n] in self.active
        }
        return {
            "source": "© OpenStreetMap contributors, 2026-11-29, ODbL 1.0; district-crosswalk-observations.json",
            "counts": counts,
            "roads": rows,
            "stripeRepeats": self.stripe_repeats,
            "crossingWays": sorted(self.survey.crosspaths),
            "junctionSignalNodes": [
                [dm(self.nodes[n][0]), dm(self.nodes[n][1])] for n in sorted(owners)
            ],
        }


def registered_approach_marks(row,paint):
    """Place the photographed crossing and stop, preserving the surveyed signal phase."""
    axis,gaps,crossings,stops=row[:4]
    length=sum(math.hypot(axis[i],axis[i+1]) for i in range(2,len(axis),2))
    stop=round(length-10*paint['stopFromEnd'])
    candidates=[s for s in stops if s[1]==1 and abs(s[0]-stop)<250]
    if len(candidates)!=1:raise ValueError('Missing unique approach stop for observed crossing')
    candidates[0][0]=stop
    pos=round(length-10*paint['crossingFromEnd'])
    added=not any(abs(v[0]-pos)<35 for v in crossings)
    if added:crossings.append([pos,round(paint['crossingDepth']*10),round(paint['crossingSkew']*100),0])
    intervals=list(zip(gaps[::2],gaps[1::2]))+[(stop,round(length))]
    gaps.clear()
    for a,b in sorted(intervals):
        if gaps and a<=gaps[-1]+1:gaps[-1]=max(b,gaps[-1])
        else:gaps.extend([a,b])
    return int(added)


def site_occluded(site, p, a):
    return site["name"].startswith("河南南路") and math.sin(a) > 0.8


def angle_at(line, s):
    l = line.interpolate(max(0, s - 0.85))
    r = line.interpolate(min(line.length, s + 0.85))
    return math.atan2(r.y - l.y, r.x - l.x)


def tangent_sign(a, b, s, t):
    return 1 if math.cos(angle_at(a, s) - angle_at(b, t)) > 0 else -1


def match_legacy(survey):
    keys = list(survey.ways) + list(survey.crosspaths)
    axes = [
        LineString(survey.ways[k].xy if k in survey.ways else survey.crosspaths[k][1])
        for k in keys
    ]
    tree = STRtree(axes)
    for file in [ASSETS / "city.json", *sorted(ASSETS.glob("routes/*/city.json"))]:
        d = read(file)
        legacy = file.parent == ASSETS
        added = bad = 0
        for road in d["roads"]:
            if len(road) > 5:
                continue
            line = LineString(road[1])
            style = road[4] if len(road) > 4 else 0
            if style not in (0, 4) or not line.intersects(survey.district):
                continue
            samples = [line.interpolate(t / 4, normalized=True) for t in range(5)]
            mid = samples[2]
            matches = []
            for j in tree.query(mid.buffer(2 if not legacy else 3.2)):
                k = keys[j]
                w = survey.ways.get(k)
                if (style == 4) != (w is None):
                    continue
                if not legacy and w and road[3] != int_level(w.tags):
                    continue
                distances = [axes[j].distance(q) for q in samples]
                limit = 2.1 if not legacy else 3.4
                if max(distances) > limit:
                    continue
                s0 = axes[j].project(samples[0])
                s1 = axes[j].project(samples[-1])
                if abs(abs(s1 - s0) - line.length) > max(3.1, 0.08 * line.length):
                    continue
                matches.append((sum(distances), k))
            matches.sort()
            if not matches or (
                len(matches) > 1 and matches[1][0] - matches[0][0] < 0.5
            ):
                bad += 1
                continue
            way = matches[0][1]
            if legacy:
                road.extend(
                    [survey.ways[way].width, int_level(survey.ways[way].tags), style]
                )
            road.append(way)
            added += 1
        if added:
            write(file, d)
        if added or bad:
            print(
                file.parent.name,
                added,
                "registered",
                bad,
                "unassigned legacy fragments",
            )


def int_level(t):
    try:
        return int(float(t.get("layer", "1" if t.get("bridge") == "yes" else "0")))
    except ValueError:
        return 0


def write_streamed_survey(survey):
    # The native Bund scene builds synchronously. Keep its registered roads
    # and the hand-surveyed city sites resident, then stream remaining streets.
    native = {str(row[5]) for row in read(ASSETS / "city.json")["roads"] if len(row)>5}
    native.update(str(row[4]) for row in read(ASSETS / "shanghai/districts.json")["streets"]["lines"]
                  if row[0]=="road" and not row[3])
    native.update(read(SURVEYS / "hengfu-streets.json")["roads"])
    size = 4096
    core = {}
    groups = defaultdict(dict)
    for way, row in survey["roads"].items():
        if str(way) in native or len(row)>5:
            core[way] = row
            continue
        axis = row[0]
        x, z = axis[0]/10, axis[1]/10
        keys = set()
        for i in range(2,len(axis),2):
            a,b = x,z
            x += axis[i]/10
            z += axis[i+1]/10
            # Source tiles and survey axes have independent quantisation and
            # simplification. Include both owners of a segment along a border.
            for ix in range(math.floor((min(a,x)-2)/size),math.floor((max(a,x)+2)/size)+1):
                for iz in range(math.floor((min(b,z)-2)/size),math.floor((max(b,z)+2)/size)+1):
                    keys.add(f"{ix}_{iz}")
        for key in keys:
            groups[key][way] = row
    folder = ASSETS / "city-world" / "junctions"
    folder.mkdir(exist_ok=True)
    versions = {}
    for key,rows in sorted(groups.items()):
        raw=json.dumps(rows,separators=(",",":")).encode()
        versions[key] = hashlib.sha256(raw).hexdigest()[:12]
        (folder/(key+".json.gz")).write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))
    out={k:survey[k] for k in ("stripeRepeats","crossingWays","junctionSignalNodes")}
    write(SURVEYS / "district-junction-index.json",{**out,"size":size,"packs":versions,"roads":core})


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pbf", required=True, type=Path)
    parser.add_argument("--match-scenes", action="store_true")
    args = parser.parse_args()
    survey = Survey()
    survey.apply_file(str(args.pbf), locations=True, idx="flex_mem")
    if args.match_scenes:
        match_legacy(survey)
    build = Junctions(
        survey, read(SURVEYS / "district-crosswalk-observations.json")["sites"]
    )
    out = build.result()
    write_streamed_survey(out)
    write(SURVEYS / "district-junctions.json", out)
    write(SURVEYS / "district-junction-aprons.json", build.aprons)
    print(out["counts"])
