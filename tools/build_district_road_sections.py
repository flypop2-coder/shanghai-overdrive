"""Compile road cross sections for Huangpu, Jing’an, Xuhui, Hongkou, Pudong and Lujiazui.

Usage: python tools/build_district_road_sections.py --pbf shanghai-20261129.osm.pbf
Use --patch-tiles to apply the same widths to an existing city-world tiles directory.
Local x points east and z south. Left and right are relative to the OSM digitising direction.
"""

from __future__ import annotations

import argparse
import json
import math
from bisect import bisect_right
from collections import Counter, defaultdict
from pathlib import Path
from statistics import median

import osmium
import shapely
from build_city_network import load_courses, project
from build_course_scenery import local
from survey_width_ranges import compile_ranges, width_at
from shapely.geometry import LineString, Polygon

ROOT = Path(__file__).resolve().parents[1]
SURVEYS = ROOT / "tools/surveys"
BOUNDARIES = SURVEYS / "central-shanghai-boundaries.json"
PROFILES = SURVEYS / "district-road-sections.json"
REGIONS = {
    371650: "黄浦区",
    398348: "浦东新区",
    398351: "虹口区",
    398353: "静安区",
    1278188: "徐汇区",
    12867312: "陆家嘴街道",
}
MOTOR = {
    "motorway",
    "trunk",
    "primary",
    "secondary",
    "tertiary",
    "residential",
    "unclassified",
    "living_street",
    "service",
}
MODES = ("class", "continuation", "osm", "course", "observed", "pairedAxes", "design")


def read(path):
    return json.loads(path.read_text())


def write(path, value):
    path.write_text(
        json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
        + "\n"
    )


def extract_boundaries(pbf):
    regions = {}

    class Boundaries(osmium.SimpleHandler):
        def area(self, area):
            key = area.orig_id()
            if area.from_way() or key not in REGIONS:
                return
            geom = local(
                shapely.from_wkb(osmium.geom.WKBFactory().create_multipolygon(area))
            )
            parts = [part.simplify(0.25, preserve_topology=True) for part in geom.geoms]
            rings = [
                [
                    [[round(x, 1), round(z, 1)] for x, z in ring.coords]
                    for ring in [part.exterior, *part.interiors]
                ]
                for part in parts
            ]
            regions[str(key)] = {"name": REGIONS[key], "polygons": rings}

    Boundaries().apply_file(str(pbf), locations=True, idx="flex_mem")
    if "398353" not in regions:
        # This Shanghai extract omits seven detached relation members but
        # contains an intact urban exterior. Accept only fully closed linework.
        members, lines = set(), []
        class Members(osmium.SimpleHandler):
            def relation(self, rel):
                if rel.id == 398353:
                    members.update(m.ref for m in rel.members if m.type == "w" and m.role == "outer")
        class UrbanOutline(osmium.SimpleHandler):
            def way(self, way):
                if way.id in members:
                    lines.append(LineString([project(n.lon,n.lat) for n in way.nodes]))
        Members().apply_file(str(pbf))
        UrbanOutline().apply_file(str(pbf), locations=True)
        shells, cuts, dangles, invalid = shapely.polygonize_full(lines)
        centre = shapely.Point(project(121.455,31.242))
        urban = [p for p in shells.geoms if p.contains(centre)]
        if any(not g.is_empty for g in (cuts, dangles, invalid)) or len(urban) != 1:
            raise ValueError("No closed Jing’an urban boundary in the extract")
        part = urban[0].simplify(.25, preserve_topology=True)
        regions["398353"] = {"name":REGIONS[398353],
            "polygons":[[[[round(x,1),round(z,1)] for x,z in part.exterior.coords]]],
            "scope":"Complete urban outer ring in this extract; detached administrative parcels outside this ring excluded."}
    if len(regions) != len(REGIONS):
        raise ValueError("The extract lacks a district multipolygon")
    write(
        BOUNDARIES,
        {
            "projection": "game metres, x east / z south, origin 121.496E 31.226N",
            "source": "© OpenStreetMap contributors, 2026-11-29, ODbL 1.0",
            "districts": dict(sorted(regions.items())),
        },
    )


def district_polygons():
    return {
        int(key): shapely.union_all(
            [Polygon(r[0], r[1:]) for r in district["polygons"]]
        )
        for key, district in read(BOUNDARIES)["districts"].items()
    }


def way_sections():
    data = read(PROFILES)
    return {int(key): data["profiles"][index] for key, index in data["ways"].items()}


def carry_split_sections(sections, revised):
    """An OSM editor's bridge cuts retain the observed section of the physical road."""
    for way, feature in revised.items():
        owner = feature.get("widthOwner", feature["owner"])
        if owner in sections and int(way) != owner:
            sections[int(way)] = sections[owner]


def direction(t):
    value = t.get(
        "oneway",
        "yes"
        if t.get("highway") in ("motorway", "motorway_link")
        or t.get("junction") in ("roundabout", "circular")
        else "no",
    )
    return (
        -1 if value in ("-1", "reverse") else 1 if value in ("yes", "true", "1") else 0
    )


class RoadSurvey(osmium.SimpleHandler):
    def __init__(self, regions):
        super().__init__()
        self.regions = regions
        self.boundary_connections={int(k) for k,v in read(SURVEYS/'district-road-observations.json')['ways'].items()
                                   if v.get('outsideBoundaryConnection')}
        self.ways = {}
        self.membership = {}
        self.union = shapely.union_all(list(regions.values()))
        self.bounds = self.union.bounds
        shapely.prepare(self.union)

    def way(self, way):
        t = way.tags
        if (
            t.get("highway", "").removesuffix("_link") not in MOTOR
            or t.get("area") == "yes"
        ):
            return
        if len(way.nodes) < 2 or not all(n.location.valid() for n in way.nodes):
            return
        coords = [project(node.lon, node.lat) for node in way.nodes]
        xmin, zmin, xmax, zmax = self.bounds
        if (
            max(x for x, z in coords) < xmin
            or min(x for x, z in coords) > xmax
            or max(z for x, z in coords) < zmin
            or min(z for x, z in coords) > zmax
        ):
            return
        line = LineString(coords)
        if line.length < 0.1 or (not self.union.intersects(line) and way.id not in self.boundary_connections):
            return
        self.membership[way.id] = [
            key for key, region in self.regions.items() if region.intersects(line)
        ]
        self.ways[way.id] = (dict(t), [n.ref for n in way.nodes], line)


def integer(t, key):
    try:
        n = int(t.get(key, ""))
        return n if 0 <= n <= 12 else None
    except ValueError:
        return None


def signed_lanes(total, flow, forward=None, back=None, center=0):
    if flow:
        return (total, 0, 0, False) if flow > 0 else (0, total, 0, False)
    if total == 1:
        return 1, 1, 0, True
    through = max(2, total - center)
    if forward is None:
        forward = max(1, through - back) if back is not None else (through + 1) // 2
    if back is None:
        back = max(1, through - forward)
    return forward, back, center, False


def tagged_lanes(t):
    total = integer(t, "lanes")
    f, b, c = (
        integer(t, "lanes:forward"),
        integer(t, "lanes:backward"),
        integer(t, "lanes:both_ways") or 0,
    )
    flow = direction(t)
    if not total and f is not None and b is not None:
        total = f + b + c
    if not total and flow and t.get("turn:lanes"):
        total = len(t["turn:lanes"].split("|"))
    return signed_lanes(total, flow, f, b, c) if total else None


def approach(line, end):
    distance = min(9, line.length * 0.4)
    p, q = (
        (line.interpolate(line.length - distance), line.interpolate(line.length))
        if end
        else (line.interpolate(distance), line.interpolate(0))
    )
    dx, dz = q.x - p.x, q.y - p.y
    norm = math.hypot(dx, dz) or 1
    return dx / norm, dz / norm


def measured_courses(ways, assets):
    # A route survey sometimes treats two separate OSM directions as a single broad
    # road. Only transfer rows with compatible directionality to its background way.
    result = {}
    for key, course in load_courses(assets).items():
        path = assets / "routes" / key / "cross-sections.json"
        if not path.exists():
            continue
        data = read(path)
        starts = data.get("osmWayStarts", [])
        axis = course["line"]
        rows = data["rows"]
        distances = [row[0] for row in rows]
        for ix, (s, way) in enumerate(starts):
            if way not in ways:
                continue
            end = starts[ix + 1][0] if ix + 1 < len(starts) else distances[-1]
            tags, _, line = ways[way]
            mid = (s + end) / 2
            sample = rows[
                max(0, bisect_right(distances, s) - 1) : max(
                    1, bisect_right(distances, end - 0.01)
                )
            ]
            if (
                not sample
                or end - s < min(17, line.length * 0.5)
                or end - s < line.length * 0.50
            ):
                continue
            alongA = line.project(axis.interpolate(s))
            alongB = line.project(axis.interpolate(end))
            if (
                abs(alongB - alongA) < (end - s) * 0.68
                or axis.interpolate(mid).distance(line) > 4
            ):
                continue
            pairs = Counter((row[3], row[4]) for row in sample)
            (f, b), _ = pairs.most_common(1)[0]
            flow = direction(tags)
            if not f + b or (flow and (not f or b)) or (not flow and (not f or not b)):
                continue
            mask = [row for row in sample if (row[3], row[4]) == (f, b)]
            width = median(row[2] - row[1] for row in mask)
            lm, rm = (median(row[j] for row in mask) for j in (5, 6))
            if alongB < alongA:
                f, b, lm, rm = b, f, rm, lm
            if flow and (flow > 0) != (f > 0):
                continue
            result[way] = (round(width, 1), (f, b, 0, False), lm, rm)
    return result


def side_margin(t, side, flow):
    # 'track' lies outside the motor carriageway. Marked bike lanes share the
    # asphalt, including an opposite-direction cycle lane on a motor one-way.
    base = 0.3 if t["highway"] not in ("service", "living_street") else 0.15
    lane = t.get("cycleway:" + side, t.get("cycleway:both"))
    if lane is None:
        generic = t.get("cycleway")
        outer = (side == "right") if flow > 0 else (side == "left")
        if generic == "lane" and (not flow or outer):
            lane = "lane"
        if generic == "opposite_lane" and (not flow or not outer):
            lane = "opposite_lane"
    if lane in ("lane", "opposite_lane"):
        base += 1.6
    parking = t.get(
        "parking:" + side,
        t.get(
            "parking:both", t.get("parking:lane:" + side, t.get("parking:lane:both"))
        ),
    )
    if parking in ("lane", "parallel"):
        base += 2.1
    return base


def default_count(t, flow):
    hw = t["highway"]
    large = hw in ("primary", "trunk", "motorway")
    if hw.endswith("_link"):
        return 1 if flow else 2
    if hw in ("service", "living_street"):
        return 1
    if flow:
        return 3 if large else 2 if hw == "secondary" else 1
    return 4 if large else 2


def known_continuations(ways, seeds):
    by_node = defaultdict(list)
    for key, (t, ns, line) in ways.items():
        if t.get("name"):
            by_node[ns[0]].append((key, False))
            by_node[ns[-1]].append((key, True))
    result = {}
    for key, (t, ns, line) in ways.items():
        if key in seeds or not t.get("name"):
            continue
        choices = []
        for node, end in [(ns[0], False), (ns[-1], True)]:
            tx, tz = approach(line, end)
            for other, other_end in by_node[node]:
                if other not in seeds or other == key:
                    continue
                ot, _, ol = ways[other]
                if any(
                    t.get(k) != ot.get(k)
                    for k in ("name", "highway", "layer", "tunnel", "bridge")
                ):
                    continue
                slope = 1 if end != other_end else -1
                if direction(t) != slope * direction(ot):
                    continue
                xx, zz = approach(ol, other_end)
                if tx * xx + tz * zz > -0.85:
                    continue
                f, b, c, shared = seeds[other]
                choices.append((f, b, c, shared) if slope > 0 else (b, f, c, shared))
        if choices and len(set(choices)) == 1:
            result[key] = choices[0]
    return result


def facing_carriageways(ways):
    # Measure the distance to the opposite mapped axis on three interior normals.
    # Roads split around plazas, slip roads, forks and multiple grade levels do
    # not provide a standard cross section for the adjacent piece.
    groups = defaultdict(list)
    for way, (t, _, line) in ways.items():
        if (
            direction(t)
            and t.get("name")
            and not t["highway"].endswith("_link")
            and line.length > 12
        ):
            grade = (t.get("layer", "0"), t.get("bridge", "no"), t.get("tunnel", "no"))
            groups[t["name"], t["highway"], grade].append((way, line, direction(t)))
    observations = {}
    for group in groups.values():
        if len(group) < 2:
            continue
        shapes = [v[1] for v in group]
        tree = shapely.STRtree(shapes)
        for way, line, flow in group:
            widths = []
            matches = []
            for fraction in (0.25, 0.5, 0.75):
                s = line.length * fraction
                p = line.interpolate(s)
                a, b = line.interpolate(s - 2), line.interpolate(s + 2)
                dx, dz = b.x - a.x, b.y - a.y
                length = math.hypot(dx, dz) or 1
                dx *= flow / length
                dz *= flow / length
                closest = None
                for ix in tree.query(p, predicate="dwithin", distance=19):
                    other, shape, v = group[ix]
                    if other == way:
                        continue
                    station = shape.project(p)
                    if min(station, shape.length - station) < 1:
                        continue
                    q = shape.interpolate(station)
                    a = shape.interpolate(station - 1)
                    b = shape.interpolate(station + 1)
                    xx, zz = b.x - a.x, b.y - a.y
                    norm = math.hypot(xx, zz) or 1
                    across = (q.x - p.x) * dz - (q.y - p.y) * dx
                    if (dx * xx + dz * zz) * v / norm > -0.91 or not 4.5 < across < 18:
                        continue
                    if closest is None or across < closest[0]:
                        closest = (across, other)
                if closest:
                    widths.append(closest[0])
                    matches.append(closest[1])
            if len(widths) >= 2 and max(widths) - min(widths) < 2.2:
                observations[way] = (
                    median(widths),
                    Counter(matches).most_common(1)[0][0],
                )
    return observations


def section_values(ways, assets, observations):
    courses = measured_courses(ways, assets)
    tagged = {w: k for w, (t, _, _) in ways.items() if (k := tagged_lanes(t))}
    observed = {int(k): v for k, v in observations["ways"].items() if int(k) in ways}
    seeds = {**tagged, **{w: k[1] for w, k in courses.items()}}
    for w, record in observed.items():
        if record.get("lanes"):
            f, b = record["lanes"]
            seeds[w] = (f, b, 0, False)
    # A counted turn pocket ends with its approach. It is not evidence of
    # the lane count on the next block or the opposite carriageway.
    through_seeds = {w: lanes for w, lanes in seeds.items() if not observed.get(w, {}).get("approach")}
    nearby = known_continuations(ways, through_seeds)
    paired = facing_carriageways(ways)
    for w, (t, ns, line) in ways.items():
        flow = direction(t)
        hw = t["highway"]
        obs = observed.get(w, {})
        lanes = seeds.get(w, nearby.get(w)) or signed_lanes(
            default_count(t, flow), flow
        )
        lmode = (
            "course"
            if w in courses
            else "observed"
            if obs.get("lanes")
            else "osm"
            if w in tagged
            else "continuation"
            if w in nearby
            else "class"
        )
        f, b, c, shared = lanes
        total = 1 if shared else f + b + c
        lm, rm = side_margin(t, "left", flow), side_margin(t, "right", flow)
        if "margins" in obs:
            lm, rm = obs["margins"]
        # Empirical design fallback in metres per motor lane; explicit roadside
        # strips remain separate. Single-lane access ways retain passing clearance.
        lane = (
            3.55
            if hw in ("motorway", "trunk")
            else 3.35
            if hw in ("primary", "secondary")
            else 3.2
        )
        if hw in ("service", "living_street"):
            lane = 3.5
        width = total * lane + lm + rm
        if lmode == "osm" and hw not in ("trunk", "motorway") and total > 1:
            width = total * 3.30 + max(0, lm - 0.30) + max(0, rm - 0.30)
        if shared:
            width = max(4 if hw == "living_street" else 3.7, width)
        wmode = "class"
        if w in paired:
            distance, other = paired[w]
            if lmode == "class":
                target = through_seeds.get(other, nearby.get(other))
                if target:
                    # Both carriageways have room for the documented opposite
                    # lane count. Do not copy a one-lane ramp or turn pocket.
                    n = max(target[:2])
                    compatible = 2.8 * n <= distance <= 4 * n + 3
                else:
                    n = max(1, min(4, round((distance - 0.9 - lm - rm) / lane)))
                    compatible = distance < 15
                if compatible:
                    f, b, c, shared = signed_lanes(n, flow)
                    total = n
                    width = total * lane + lm + rm
                    lmode = "pairedAxes"
            # A separate mapped opposing carriageway has its own surface.
            # Its centreline spacing bounds the road when the curves are parallel.
            if total * 2.8 <= distance - 0.2 < width:
                width = round(distance - 0.2, 1)
                wmode = "pairedAxes"
        if w in courses:
            width, _, lm, rm = courses[w]
            wmode = "course"
        # Published immutable observations include photographically measured
        # representative widths. They do not imply a surveyed building line.
        if obs:
            if "width" in obs:
                width = obs["width"]
                wmode = obs.get("widthBasis", "observed")
            if "margins" in obs:
                lm, rm = obs["margins"]
            if obs.get("lanes"):
                lmode = "observed"
        tagged_width = t.get("width:carriageway") or t.get("width")
        try:
            explicit = float((tagged_width or "").removesuffix("m").strip())
            if not obs.get("width") and w not in courses and 2 <= explicit <= 54:
                width = explicit
                wmode = "osm"
        except ValueError:
            pass
        # If a narrow street has a single shared lane or no painted lane marks,
        # no centreline should appear just because both travel directions exist.
        paint = t.get("lane_markings") != "no" and (
            hw not in ("service", "living_street") or t.get("lane_markings") == "yes"
        )
        remain = max(0, width - total * 2.65)
        if lm + rm > remain and lm + rm > 0:
            scale = remain / (lm + rm)
            lm *= scale
            rm *= scale
        flags = int(shared) + 2 * int(paint)
        yield (
            w,
            (
                round(width * 10),
                f,
                b,
                round(lm * 10),
                round(rm * 10),
                c,
                flags,
                MODES.index(wmode),
                MODES.index(lmode),
            ),
        )


def turn_approaches(ways, observations):
    # The signed coordinate orders both forward and reverse fragments without
    # depending on the tile that contains the surveyed end of the road.
    output={}
    for key, record in observations.items():
        approach=record.get('turnApproach')
        if not approach or int(key) not in ways: continue
        line=ways[int(key)][2]
        axis=approach['axis']
        start,end=[round(10*line.interpolate(line.length-m).coords[0][axis]) for m in approach['fromEndM']]
        coords=[p[axis] for p in line.coords]
        sign=1 if end>start else -1
        if start==end or any((b-a)*sign<-.05 for a,b in zip(coords,coords[1:])):
            raise ValueError(f'Ambiguous turning approach on {key}')
        output[key]=[axis,start,end,*approach['lanes']]
        if approach.get('markings'):
            paint=approach['markings']
            output[key].append([paint['stopFromEnd'],paint['innerStopSetback'],paint['arrowFromEnd'],approach['movement']])
    return output


def apply_to_tiles(folder, sections, width_ranges=None):
    index = read(folder / "index.json")
    changed = Counter()
    for x, z in index["tiles"]:
        file = folder / f"{x}_{z}.json"
        data = read(file)
        dirty = False
        for row in data["r"]:
            if row[4] or row[5] not in sections:
                continue
            width = sections[row[5]][0] / 10
            spec = (width_ranges or {}).get(str(row[5]))
            if spec:
                # Tile metadata bounds its varying section. Painting, curb placement
                # and the vehicle all interpolate the same surveyed cut planes.
                k, knots = spec
                lo, hi = sorted((row[2][0][k] * 10, row[2][-1][k] * 10))
                width = round(max(width_at(spec,row[2][0]),width_at(spec,row[2][-1]),
                                  *[v/10 for x,v in knots if lo < x < hi]),1)
            if abs(width - row[1]) < 0.001:
                continue
            row[1] = int(width) if width.is_integer() else width
            changed["fragments"] += 1
            dirty = True
        if dirty:
            write(file, data)
            changed["tiles"] += 1
    return changed


def main(args):
    extract_boundaries(args.pbf)
    survey = RoadSurvey(district_polygons())
    survey.apply_file(str(args.pbf), locations=True, idx="flex_mem")
    observations = read(SURVEYS / "district-road-observations.json")
    sections = dict(section_values(survey.ways, args.assets, observations))
    # The Hengfu scene has an independently surveyed kerb and lane model.
    # Keep its tile asphalt, generated navigation and rendered section in agreement.
    for way, hf in read(SURVEYS / "hengfu-streets.json")["sections"].items():
        if int(way) in sections:
            sections[int(way)] = (
                round(hf["width"] * 10), hf["forward"], hf["opposing"],
                round(hf["leftMargin"] * 10), round(hf["rightMargin"] * 10),
                hf["center"], int(hf["shared"]) + 2 * int(hf["markings"]),
                MODES.index("observed"), MODES.index("observed"),
            )
    carry_split_sections(sections, read(SURVEYS / "pudong-road-revisions.json")["roads"])
    profiles = sorted(set(sections.values()))
    lookup = {row: i for i, row in enumerate(profiles)}
    result = {
        "columns": [
            "pavementDm",
            "forward",
            "opposing",
            "leftMarginDm",
            "rightMarginDm",
            "center",
            "sharedBit0_markingsBit1",
            "widthBasis",
            "lanesBasis",
        ],
        "basis": MODES,
        "districts": {},
        "profiles": profiles,
        "ways": {w: lookup[a] for w, a in sorted(sections.items())},
        "widthRanges": compile_ranges(survey.ways, observations["ways"], sections),
        "turnApproaches": turn_approaches(survey.ways, observations["ways"]),
        "rangeMargins": {w:[round(v*10) for v in obs["marginsAtWidth"]] for w,obs in observations["ways"].items()
                         if "marginsAtWidth" in obs and int(w) in sections},
    }
    for key in REGIONS:
        subset = [sections[w] for w, keys in survey.membership.items() if key in keys]
        result["districts"][key] = {
            "ways": len(subset),
            "widthBasis": dict(Counter(MODES[r[7]] for r in subset)),
            "lanesBasis": dict(Counter(MODES[r[8]] for r in subset)),
        }
    write(PROFILES, result)
    print(result["districts"])
    print(len(sections), "unique mapped motor ways")
    if args.patch_tiles:
        print(dict(apply_to_tiles(args.patch_tiles, sections, result["widthRanges"])))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pbf", type=Path, required=True)
    parser.add_argument("--assets", type=Path, default=ROOT / "dist/assets")
    parser.add_argument("--patch-tiles", type=Path)
    main(parser.parse_args())
