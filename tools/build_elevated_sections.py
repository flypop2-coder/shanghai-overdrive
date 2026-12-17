"""Survey the motorways, viaducts and their ramps present in the nine Shanghai maps.

uv run --with osmium --with shapely python tools/build_elevated_sections.py SHANGHAI.osm.pbf

Profiles use the original OSM way direction, including the separately mapped
opposite deck. Geometry is in the same metre CRS as the race. The encoded
axis is used solely for chainage, never to move the road.
"""

import argparse
import hashlib
import json
import math
from bisect import bisect_left, bisect_right
from collections import Counter, defaultdict, deque
from dataclasses import dataclass
from itertools import accumulate, pairwise
from pathlib import Path
from fengxian_school_approach import GRADED_BRIDGES

import osmium
from build_city_network import ORIGIN, SCALE
from build_district_road_sections import direction, tagged_lanes
from shapely import LineString, Point, STRtree

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "dist/assets"
SURVEYS = ROOT / "tools/surveys"
DATA = SURVEYS / "elevated-road-sections.json"
SURVEY_INFO = ASSETS / "routes/elevated-road-survey.json"
OBSERVATIONS = SURVEYS / "elevated-road-observations.json"
FAST = {
    "motorway",
    "trunk",
    "primary",
    "secondary",
    "tertiary",
    "service",
    "unclassified",
    "residential",
}
PUBLIC = {
    "延安高架路": 3,
    "南北高架路": 3,
    "沪闵高架路": 3,
    "内环高架路": 2,
    "逸仙高架路": 2,
    "华夏高架路": 4,
    "龙东高架路": 3,
    "中环路": 4,
    "金海高架路": 3,
    "北横通道": 2,
    "北翟高架路": 3,
    "沪嘉高速": 3,
    "沪翔高速": 3,
    "崧泽高架路": 3,
}
MODE = ["OSM", "course", "orthophoto", "project", "continuation", "design", "estimate"]
RAMP, UNMARKED, REVERSIBLE = 1, 2, 4


def read(path):
    return json.loads(path.read_bytes())


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")


def metric(value):
    if not value:
        return None
    try:
        return float(str(value).strip().removesuffix("m").strip())
    except ValueError:
        return None


def lane_list(value):
    if not value:
        return None
    widths = [metric(item) for item in value.split("|")]
    return widths if all(w is not None and 2.2 <= w <= 5.5 for w in widths) else None


def flow(t):
    # Reversible tubes carry two same-direction lanes at any one time.
    return 1 if t.get("oneway") in ("reversible", "alternating") else direction(t)


@dataclass
class Way:
    tags: dict
    nodes: tuple
    line: LineString
    layer: int

    @property
    def is_main(self):
        t, name = self.tags, self.tags.get("name", "")
        hw = t["highway"]
        if hw.endswith("_link"):
            return False
        if (
            hw == "motorway"
            or t.get("motorroad") == "yes"
            or t.get("bridge") in ("viaduct", "flyover")
        ):
            return True
        if ("高架" in name or "快速路" in name) and hw in (
            "trunk",
            "primary",
            "secondary",
        ):
            return True
        if self.layer < 1 or t.get("bridge") not in ("yes", "viaduct", "flyover"):
            return False
        return (
            hw in ("trunk", "primary")
            and self.line.length >= 90
            or hw in ("trunk", "primary", "secondary", "tertiary")
            and self.layer >= 2
            or "迎宾大道" in name
            or "出发" in name
        )


class RoadWays(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.ways = {}

    def way(self, w):
        t = dict(w.tags)
        hw = t.get("highway", "")
        if (
            hw.removesuffix("_link") not in FAST
            or t.get("area") == "yes"
            or t.get("access") == "no"
        ):
            return
        layer = int(metric(t.get("layer")) or 0)
        arterial = (
            hw in ("motorway", "trunk")
            or hw.endswith("_link")
            or layer > 0
            or t.get("motorroad") == "yes"
            or t.get("bridge", "no") != "no"
            or "高架" in t.get("name", "")
        )
        # The oldest Bund scenery lacks layering. Include local surface roads in
        # the candidate set so they compete with vertically overlapping decks.
        if not arterial and not any(
            n.location.valid()
            and abs(n.lon - ORIGIN[0]) < 0.041
            and abs(n.lat - ORIGIN[1]) < 0.043
            for n in w.nodes
        ):
            return
        pts = [
            (n.ref, (n.lon - ORIGIN[0]) * SCALE[0], (ORIGIN[1] - n.lat) * SCALE[1])
            for n in w.nodes
            if n.location.valid()
        ]
        if len(pts) < 2:
            return
        line = LineString([(x, z) for _, x, z in pts])
        if line.length > 0.6:
            self.ways[w.id] = Way(t, (pts[0][0], pts[-1][0]), line, layer)


def eligible_ways(ways):
    """A surface _link at a city junction alone is not a viaduct ramp."""
    main = {i for i, w in ways.items() if i in GRADED_BRIDGES or w.is_main}
    links = {i for i, w in ways.items() if w.tags["highway"].endswith("_link")}
    at = defaultdict(list)
    for i in links:
        for node in ways[i].nodes:
            at[node].append(i)
    ramps = {
        i
        for i in links
        if ways[i].tags["highway"] == "motorway_link"
        or ways[i].tags.get("motorroad") == "yes"
        or ways[i].layer > 0
    }
    nodes = deque(n for i in main | ramps for n in ways[i].nodes)
    while nodes:
        for i in at.pop(nodes.popleft(), ()):
            if i not in ramps:
                ramps.add(i)
                nodes.extend(ways[i].nodes)
    return main | ramps


def select_map(ways, eligible):
    """Restore exact OSM provenance to older native clips. Parallel ground
    roads, crossing flyovers and ambiguity are rejected before registering."""
    visible = {
        wid
        for link in read(ASSETS / "city-world/network.json")["links"]
        for wid in link.get("sourceWayIds", [])
    }
    for path in (ASSETS / "city-world/tiles").glob("*.json"):
        if path.stem != "index":
            visible.update(r[5] for r in read(path)["r"])
    for track in [
        ASSETS / "track.json",
        *sorted((ASSETS / "routes").glob("*/track.json")),
    ]:
        t = read(track)
        visible.update(t.get("sourceWayIds", []))
        visible.update(t.get("opposingWayIds", []))
    by_grade = defaultdict(list)
    for i in sorted(eligible):
        by_grade[ways[i].layer].append(i)
    trees = {k: STRtree([ways[i].line for i in ids]) for k, ids in by_grade.items()}
    central = [
        i
        for i, w in ways.items()
        if w.line.bounds[0] < 3400
        and w.line.bounds[2] > -3050
        and w.line.bounds[1] < 4100
        and w.line.bounds[3] > -3850
    ]
    central_tree = STRtree([ways[i].line for i in central])
    restored = Counter()
    registered = Counter()
    for path in [
        ASSETS / "city.json",
        *sorted((ASSETS / "routes").glob("*/city.json")),
    ]:
        data = read(path)
        change = False
        for row in data["roads"]:
            legacy = len(row) == 2
            if len(row) > 5:
                visible.add(row[5])
                if row[5] in eligible:
                    registered[path.parent.name] += 1
                continue
            if legacy:
                _, pts = row
                tree, candidates = central_tree, central
            else:
                _, pts, _, layer, style = row
                if style or layer not in trees:
                    continue
                tree, candidates = trees[layer], by_grade[layer]
            if len(pts) < 2:
                continue
            line = LineString(pts)
            length = line.length
            if length < (18 if legacy else 2):
                continue
            active = tree.query(
                line.interpolate(0.5, normalized=True),
                predicate="dwithin",
                distance=1.5,
            )
            if not len(active):
                continue
            mids = [
                line.interpolate(f, normalized=True)
                for f in (0, 0.15, 0.33, 0.5, 0.67, 0.85, 1)
            ]
            choices = []
            for j in active:
                way = candidates[j]
                source = ways[way].line
                a, b = source.project(mids[0]), source.project(mids[-1])
                if abs(abs(b - a) - length) > max(1.5, length * 0.025):
                    continue
                d = max(source.distance(p) for p in mids)
                if d > 1.6:
                    continue
                choices.append((d, way))
            choices.sort()
            if not choices or len(choices) > 1 and choices[1][0] - choices[0][0] < 0.7:
                continue
            way = choices[0][1]
            if way not in eligible:
                continue
            if legacy:
                w = ways[way]
                if choices[0][0] > 1.1:
                    continue
                # Width from the full section catalogue overrides this legacy
                # fallback at runtime, exactly as it does in the tile loader.
                n = (
                    metric(w.tags.get("lanes"))
                    or official(w)
                    or (1 if w.tags["highway"].endswith("_link") else 2)
                )
                width = metric(w.tags.get("width")) or n * 3.5 + 1.0
                row.extend((round(width, 2), w.layer, 0))
            row.append(way)
            visible.add(way)
            change = True
            restored[path.parent.name] += 1
            registered[path.parent.name] += 1
        if change:
            write(path, data)
    return eligible & visible, registered, restored


def lane_seeds(ways, ids):
    tagged = {}
    for i in ids:
        t = ways[i].tags
        parts = tagged_lanes(t)
        if not parts:
            count = metric(
                t.get("lanes:forward") if flow(t) > 0 else t.get("lanes:backward")
            )
            if count and flow(t):
                parts = (
                    (int(count), 0, 0, False)
                    if flow(t) > 0
                    else (0, int(count), 0, False)
                )
        if parts:
            f, b, turn, shared = parts
            if t.get("oneway") in ("reversible", "alternating"):
                f, b = round(metric(t.get("lanes")) or max(f, b)), 0
            if not shared and not turn and 0 < f + b <= 16:
                tagged[i] = (f, b)
    return tagged


def continuations(ways, ids, tagged):
    """Propagate only along unbranched adjoining pieces of the same facility
    and driving direction. Conflicting counts at the two ends cannot transfer."""
    by_node = defaultdict(list)
    for i in ids:
        for node in ways[i].nodes:
            by_node[node].append(i)
    pending = set(ids) - tagged.keys()
    inferred = {}
    while pending:
        seed = pending.pop()
        stack = [seed]
        family = [seed]
        found = set()
        while stack:
            i = stack.pop()
            w = ways[i]
            for k, node in enumerate(w.nodes):
                links = by_node[node]
                if len(links) != 2:
                    continue
                other = links[0] if links[1] == i else links[1]
                n = ways[other]
                if any(
                    w.tags.get(a) != n.tags.get(a) for a in ("name", "highway", "ref")
                ):
                    continue
                if n.nodes[1 - k] != node or flow(w.tags) != flow(n.tags):
                    continue
                if other in tagged:
                    found.add(tagged[other])
                elif other in pending:
                    pending.remove(other)
                    stack.append(other)
                    family.append(other)
        if len(found) == 1:
            inferred.update(dict.fromkeys(family, found.pop()))
    return inferred


def official(way):
    t = way.tags
    name = t.get("name", "")
    if t["highway"].endswith("_link"):
        return None
    if name in PUBLIC:
        return PUBLIC[name]
    p = way.line.interpolate(0.5, normalized=True)
    lat = ORIGIN[1] - p.y / SCALE[1]
    lon = ORIGIN[0] + p.x / SCALE[0]
    if t.get("ref") == "S20" or name == "外环高速":
        return 4
    if name == "同济高架路" and lat > 31.39 and lon < 121.49:
        return 2
    if name == "京沪高速" and lon < 121.35:
        return 4
    if name == "嘉闵高架路" and 31.15 < lat < 31.220:
        return 4
    if name == "沪芦高速" or t.get("ref") == "S2":
        # Mainline stations on either side of the G1503 Dating interchange.
        # The parallel approach lanes to the Kangqiao toll facility stay separate.
        return 3 if 30.885 < lat < 30.9322 else 2 if 30.9322 <= lat < 31.103 else None
    return None


def rounded_profile(widths, lm, rm, f, b, flags):
    # Preserve the exact published total when per-lane rounding leaves a
    # spare centimetre (e.g. the 11.75 m Jinhai deck).
    left, right = round(lm * 100), round(rm * 100)
    target = round((lm + rm + sum(widths)) * 100) - left - right
    exact = [w * 100 for w in widths]
    cm = [math.floor(w) for w in exact]
    residual = target - sum(cm)
    ranking = sorted(
        range(len(cm)), key=lambda i: exact[i] - cm[i], reverse=residual > 0
    )
    for i in ranking[: abs(residual)]:
        cm[i] += 1 if residual > 0 else -1
    return (f, b, left, right, flags, *cm)


def running_widths(t, f, b, total):
    """Lane widths are stored left to right looking along the OSM way."""
    if not (f and b):
        tagged = lane_list(
            t.get("width:lanes")
            or t.get("width:lanes:forward" if f else "width:lanes:backward")
        )
        if tagged and len(tagged) == total:
            return tagged if f else tagged[::-1]
    else:
        fw, bw = (
            lane_list(t.get("width:lanes:forward")),
            lane_list(t.get("width:lanes:backward")),
        )
        if fw and bw and len(fw) == f and len(bw) == b:
            return bw[::-1] + fw
    return None


def profile(way, counts, lane_mode):
    t = way.tags
    hw = t["highway"]
    ramp = hw.endswith("_link")
    sign = flow(t)
    f, b = counts
    flags = (RAMP if ramp else 0) | (UNMARKED if t.get("lane_markings") == "no" else 0)
    reversible = t.get("oneway") in ("reversible", "alternating")
    if reversible:
        flags |= REVERSIBLE
    n = f + b
    widths = running_widths(t, f, b, n)
    measured = metric(t.get("width:carriageway") or t.get("width"))
    estimated = metric(t.get("est_width"))
    motorway = hw == "motorway"
    viaduct = way.layer > 0 or t.get("bridge") not in (None, "no")
    tunnel = t.get("tunnel") in ("yes", "covered") or way.layer < 0
    if ramp:
        # DG/TJ 08-96: a single-lane ramp has paved clearance for a disabled
        # vehicle; a two-lane ramp does not need another full-width stopping lane.
        speed = metric(t.get("maxspeed")) or 40.0
        edge = 0.5 if speed >= 60 else 0.25
        inner = edge if viaduct or tunnel else 1.0
        outer = 2.5 if n == 1 else edge if viaduct or tunnel else 1.5
    elif sign:
        inner = 0.5
        outer = (
            0.65
            if viaduct or tunnel or t.get("shoulder") == "no"
            else (2.5 if motorway else 1.0)
        )
    else:
        inner = outer = 0.5
    lm, rm = (outer, inner) if sign < 0 else (inner, outer)
    for key, default in [("shoulder:left:width", lm), ("shoulder:right:width", rm)]:
        val = metric(t.get(key))
        if val is not None and 0 <= val < 5:
            if "left" in key:
                lm = val
            else:
                rm = val
    mode = "OSM" if widths else "design"
    if not widths:
        # The operational road class and vehicle restrictions determine a
        # design-derived lane grid. Actual surveyed paved width wins below.
        if ramp:
            widths = [3.75 if speed > 60 else 3.25 if t.get("hgv") == "no" else 3.5] * n
        elif motorway:
            widths = [3.75] * n
        elif sign and t.get("name") in (
            "延安高架路",
            "南北高架路",
            "内环高架路",
            "沪闵高架路",
        ):
            widths = [3.5] + [3.75] * (n - 1)
            if sign < 0:
                widths.reverse()
        else:
            widths = [3.5] * n
    if t.get("tunnel:name") == "外环隧道" and n in (2, 3):
        widths = [3.75, 3.75] if n == 2 else [3.5, 3.5, 3.75]
        if sign < 0:
            widths.reverse()
        lm = rm = 0.5
        mode = "project"
    basis = "OSM"
    if measured is None:
        measured, basis = estimated, "estimate"
    if t.get("name") == "金海高架路" and sign and n == 3 and measured is None:
        measured, basis = 11.75, "project"
    if t.get("name") == "北横通道" and n == 2 and sign and not measured:
        # Open-road briefing distinguishes the outer emergency/collector space
        # from the two through lanes. No surveyed width is published here.
        if sign > 0:
            rm = max(rm, 2.0)
        else:
            lm = max(lm, 2.0)
    if measured and n * 2.65 <= measured <= n * 4.35 + 5.5:
        space = measured - lm - rm
        if space < n * 2.65:
            lm = rm = max(0, (measured - n * 2.65) / 2)
            space = measured - lm - rm
        widths = [w * space / sum(widths) for w in widths]
        mode = basis
    return rounded_profile(widths, lm, rm, f, b, flags), lane_mode, mode


def quant_axis(line):
    xy = []
    for x, z in line.simplify(0.24).coords:
        pt = (round(x * 5), round(z * 5))
        if not xy or xy[-1] != pt:
            xy.append(pt)
    if len(xy) < 2:
        xy.append((xy[0][0] + 1, xy[0][1]))
    out = list(xy[0])
    for (a, b), (c, d) in pairwise(xy):
        out.extend((c - a, d - b))
    return out, LineString([(x / 5, z / 5) for x, z in xy])


def course_sample(s, ss, rows, tapers, way, canonical, sign):
    i = max(0, bisect_right(ss, s) - 1)
    a = rows[i]
    b = rows[min(i + 1, len(rows) - 1)]
    t = max(0, min(1, (s - a[0]) / (b[0] - a[0]))) if b[0] > a[0] else 0
    width = (a[2] - a[1]) * (1 - t) + (b[2] - b[1]) * t
    f, op = int(a[3]), int(a[4])
    n = f + op
    lm, rm = a[5], a[6]
    if not n or (flow(way.tags) and op) or (not flow(way.tags) and not op):
        return None
    base = list(canonical[5:]) if canonical[0] + canonical[1] == n else [1] * n
    if sign < 0:
        base.reverse()
    for lo, hi, side, lo_frac, hi_frac, count, *_ in tapers:
        if lo <= s <= hi and count == n:
            base[0 if side == "left" else -1] *= lo_frac + (hi_frac - lo_frac) * (
                s - lo
            ) / (hi - lo)
            break
    if sum(base) <= 0 or width <= lm + rm:
        return None
    widths = [(width - lm - rm) * val / sum(base) for val in base]
    if sign < 0:
        f, op, lm, rm, widths = op, f, rm, lm, widths[::-1]
    return rounded_profile(widths, lm, rm, f, op, canonical[4])


def active_controls(ways, axes, profiles):
    """Transfer station-varying published route observations onto the same
    specific OSM direction. Unobserved portions of a partially shared way
    retain their independent base profile."""
    controls = defaultdict(list)
    for path in sorted((ASSETS / "routes").glob("*/cross-sections.json")):
        data = read(path)
        starts = data.get("osmWayStarts", [])
        if not starts:
            continue
        course = (
            ASSETS / "track.json"
            if path.parent.name == "bund-lujiazui"
            else path.with_name("track.json")
        )
        axis = LineString(read(course)["points"])
        rows = data["rows"]
        ss = [r[0] for r in rows]
        tapers = data.get("laneTapers", [])
        for j, (start, wid) in enumerate(starts):
            if wid not in axes:
                continue
            end = starts[j + 1][0] if j + 1 < len(starts) else axis.length
            if end - start < 0.5:
                continue
            geom = axes[wid]
            way = ways[wid]
            canonical = profiles[wid][0]
            p = axis.interpolate(start)
            q = axis.interpolate(end)
            mid = axis.interpolate((start + end) / 2)
            u, v = geom.project(p), geom.project(q)
            if (
                geom.distance(mid) > 4
                or min(abs(u - v) / (end - start), 1) < 0.78
                or max(geom.distance(p), geom.distance(q)) > 8
            ):
                continue
            sign = 1 if v > u else -1
            if flow(way.tags) and flow(way.tags) != sign:
                continue
            if u < 2.0:
                u = 0.0
            if abs(v - geom.length) < 2.0:
                v = geom.length
            if v < 2.0:
                v = 0.0
            if abs(u - geom.length) < 2.0:
                u = geom.length

            knots = [
                start,
                *ss[bisect_right(ss, start) : bisect_left(ss, end)],
                max(start, end - 0.01),
            ]
            vals = []
            for station in knots:
                pr = course_sample(station, ss, rows, tapers, way, canonical, sign)
                if pr is None:
                    continue
                s = geom.project(axis.interpolate(station))
                vals.append((round(s * 10), pr))
            if not vals:
                continue
            vals.sort()
            vals[0] = (round(min(u, v) * 10), vals[0][1])
            vals[-1] = (round(max(u, v) * 10), vals[-1][1])
            if min(u, v) > 1:
                vals.append((max(0, round(min(u, v) * 10) - 1), canonical))
            if geom.length - max(u, v) > 1:
                vals.append((round(max(u, v) * 10) + 1, canonical))
            controls[wid].extend(vals)
    return controls


def observations(ways, axes, base, survey):
    controls = {}
    for key, info in survey["ways"].items():
        wid = int(key)
        geom, sign, template = axes[wid], flow(ways[wid].tags), base[wid][0]
        if not sign:
            raise ValueError(
                f"Observations require a mapped travel direction for {wid}"
            )
        records = []
        for pos, n, width, *taper in info["samples"]:
            lm, rm = template[2] / 100, template[3] / 100
            weights = [1.0] * n
            if taper:
                weights[-1 if sign > 0 else 0] = taper[0]
            lane = [(width - lm - rm) * factor / sum(weights) for factor in weights]
            f, b = (n, 0) if sign > 0 else (0, n)
            records.append(
                (round(pos * 10), rounded_profile(lane, lm, rm, f, b, template[4]))
            )
        if info.get("toEnd"):
            records.append((round(geom.length * 10), records[-1][1]))
        else:
            # Only the photographed piece is constrained. Keep the source
            # section outside the observation, with a gentle width transition.
            records = [
                (max(0, records[0][0] - 250), template),
                *records,
                (min(round(geom.length * 10), records[-1][0] + 250), template),
            ]
        controls[wid] = records
    return controls


def bounds_on_way(geom, axis, begin, end):
    a, b = axis.interpolate(begin), axis.interpolate(end)
    u, v = geom.project(a), geom.project(b)
    if abs(v - u) < (end - begin) * 0.78 or max(geom.distance(a), geom.distance(b)) > 8:
        return None
    if geom.distance(axis.interpolate((begin + end) / 2)) > 4:
        return None
    return [round(begin, 3), round(end, 3), round(u, 2), round(v, 2)]


def route_registrations(ways, axes):
    """Bind stationing to the originating OSM way. Connectors already list
    their real source IDs, so an overlapping deck on a different layer can
    never be acquired from the wider road network."""
    totals = {}
    for path in [
        ASSETS / "track.json",
        *sorted((ASSETS / "routes").glob("*/track.json")),
    ]:
        route = read(path)
        survey_path = (
            ASSETS / "routes/bund-lujiazui/cross-sections.json"
            if path.parent == ASSETS
            else path.with_name("cross-sections.json")
        )
        starts = read(survey_path).get("osmWayStarts", [])
        axis = LineString(route["points"])
        runs = []
        for j, (begin, wid) in enumerate(starts):
            end = starts[j + 1][0] if j + 1 < len(starts) else axis.length
            if wid not in axes or end - begin < 0.5:
                continue
            match = bounds_on_way(axes[wid], axis, begin, end)
            if match:
                a, b, u, v = match
                runs.append([a, b, wid, u, v])
        if runs or "elevatedWayRuns" in route:
            if route.get("elevatedWayRuns") != runs:
                if runs:
                    route["elevatedWayRuns"] = runs
                else:
                    route.pop("elevatedWayRuns", None)
                write(path, route)
            totals[path.parent.name if path.parent != ASSETS else "bund-lujiazui"] = (
                len(runs)
            )
    path = ASSETS / "city-world/network.json"
    network = read(path)
    changed = False
    for entry in network["links"]:
        axes_in_link = [i for i in entry.get("sourceWayIds", []) if i in ways]
        candidates = [ways[i].line for i in axes_in_link]
        tree = STRtree(candidates)
        points = entry["points"]
        distance = list(
            accumulate((math.dist(a, b) for a, b in pairwise(points)), initial=0)
        )
        runs = []
        for j, (a, b) in enumerate(pairwise(points)):
            if distance[j + 1] - distance[j] < 0.1:
                continue
            segment = LineString([a, b])
            middle = segment.interpolate(0.5, normalized=True)
            best = None
            for idx in tree.query(middle, predicate="dwithin", distance=5):
                idx = int(idx)
                wid = axes_in_link[idx]
                g = candidates[idx]
                p, q = Point(a), Point(b)
                u, v = g.project(p), g.project(q)
                if abs(abs(v - u) - segment.length) > max(2.0, segment.length * 0.12):
                    continue
                error = g.distance(middle) + 0.25 * (g.distance(p) + g.distance(q))
                if g.distance(middle) > 2.5 or max(g.distance(p), g.distance(q)) > 8:
                    continue
                if best is None or error < best[0]:
                    best = error, wid
            if not best or best[1] not in axes:
                continue
            wid = best[1]
            g = axes[wid]
            u, v = g.project(Point(a)), g.project(Point(b))
            lo, hi = round(distance[j], 3), round(distance[j + 1], 3)
            if (
                runs
                and runs[-1][2] == wid
                and runs[-1][1] == lo
                and (v - u) * (runs[-1][4] - runs[-1][3]) > 0
            ):
                runs[-1][1] = hi
                runs[-1][4] = round(v, 2)
            else:
                runs.append([lo, hi, wid, round(u, 2), round(v, 2)])
        if runs != entry.get("elevatedWayRuns", []):
            if runs:
                entry["elevatedWayRuns"] = runs
            else:
                entry.pop("elevatedWayRuns", None)
            changed = True
        if runs:
            totals[entry["id"]] = len(runs)
    if changed:
        write(path, network)
    return totals


def generate(pbf):
    reader = RoadWays()
    reader.apply_file(str(pbf), locations=True, idx="flex_mem")
    ways = reader.ways
    eligible = eligible_ways(ways)
    selected, registered, restored = select_map(ways, eligible)
    tags = lane_seeds(ways, eligible)
    adjacent = continuations(ways, eligible, tags)
    survey = read(OBSERVATIONS)
    base = {}
    axes = {}
    packed = {}
    for i in sorted(selected):
        w = ways[i]
        t = w.tags
        k = official(w)
        if i in tags:
            counts, mode = tags[i], "OSM"
        elif i in adjacent:
            counts, mode = adjacent[i], "continuation"
        else:
            ramp = t["highway"].endswith("_link")
            n = k if k else 1 if ramp else 3 if t["highway"] == "motorway" else 2
            sign = flow(t)
            counts = (
                (n, 0)
                if sign > 0
                else (0, n)
                if sign < 0
                else (n, n)
                if k
                else (max(1, n // 2), max(1, (n + 1) // 2))
            )
            mode = "project" if k else "estimate"
        base[i] = profile(w, counts, mode)
        packed[i], axes[i] = quant_axis(w.line)
    stations = active_controls(ways, axes, base)
    photo = observations(ways, axes, base, survey)
    coverage = route_registrations(ways, axes)
    profiles = []
    profile_ids = {}

    def profile_id(p):
        if p not in profile_ids:
            profile_ids[p] = len(profiles)
            profiles.append(p)
        return profile_ids[p]

    road = {}
    lb = Counter()
    wb = Counter()
    lm = {}
    wm = {}
    control_count = 0
    for i in sorted(selected):
        p, l, w = base[i]
        control = {}
        survey_controls = stations.get(i, [])
        if i in photo and not survey_controls:
            for s, q in photo[i]:
                control[s] = q
            if survey["ways"][str(i)].get("toEnd"):
                l = w = "orthophoto"
        for s, q in sorted(survey_controls, key=lambda pair: pair[0]):
            control[s] = q
        if (
            survey_controls
            and min(control) == 0
            and max(control) >= round(axes[i].length * 10) - 10
        ):
            l = w = "course"
        if control:
            control_count += 1
        lb[l] += 1
        wb[w] += 1
        representative = p
        if control and l in ("course", "orthophoto") and w == l:
            middle = axes[i].length * 5
            before = [s for s in control if s <= middle]
            if before:
                representative = control[max(before)]
        entry = [profile_id(representative), packed[i]]
        if control:
            controls = []
            if 0 not in control:
                control[0] = p
            previous = None
            keys = sorted(control)
            # A constant section needs only its last plateau knot before a taper.
            for j, s in enumerate(keys):
                this = control[s]
                if j and j < len(keys) - 1 and previous == this == control[keys[j + 1]]:
                    continue
                controls.extend((s, profile_id(this)))
                previous = this
            entry.append(controls)
        road[i] = entry
        lm[i] = MODE.index(l)
        wm[i] = MODE.index(w)
    # Quantized endpoints are normally unique. Preserve original node identity
    # when two vertically separate ends quantize to the same planar point.
    endpoint_nodes = defaultdict(list)
    for wid, axis in packed.items():
        ends = [tuple(axis[:2]), (sum(axis[::2]), sum(axis[1::2]))]
        for side, (point, node) in enumerate(zip(ends, ways[wid].nodes)):
            endpoint_nodes[point].append((f"{wid}/{side}", node))
    separate = {end: node for members in endpoint_nodes.values()
                if len({node for _, node in members}) > 1 for end, node in members}
    registry = {"profiles": profiles, "ways": road}
    if separate:
        registry["separateEnds"] = separate
    write(DATA, registry)
    with pbf.open("rb") as payload:
        digest = hashlib.file_digest(payload, "sha256").hexdigest()
    with osmium.io.Reader(str(pbf)) as pbf_reader:
        timestamp = pbf_reader.header().get("osmosis_replication_timestamp")
    sources = {
        **survey,
        "osmExtract": {"timestamp": timestamp, "sha256": digest},
        "wayBasisEncoding": "laneMode × len(modes) + widthMode。每个 way 只记录一个主体依据，局部航片另见 ways；course 继承九条赛道已发布的分段依据。",
        "method": "链距与全部横向偏距采用同一条原始 OSM 分向轴、游戏米制水平坐标。净宽含机动车道与铺装路肩，排除防撞墙、隔离带和地面辅道。OSM 未标宽的区段分别使用赛道航片、项目断面或道路设计尺寸；交织和施工位置仍存在估算。",
        "modes": MODE,
        "laneBasisCounts": lb,
        "widthBasisCounts": wb,
        "wayCount": len(road),
        "stationProfileWays": control_count,
        "nativeRegisteredRows": registered,
        "registeredRouteOrLinkRuns": coverage,
        "wayBasis": {i: lm[i] * len(MODE) + wm[i] for i in road},
    }
    write(SURVEY_INFO, sources)
    from connector_width_survey import refresh_registered_profiles

    refresh_registered_profiles(ASSETS / "city-world/network.json")
    print(
        "profiles",
        len(profiles),
        "ways",
        len(road),
        "with station controls",
        control_count,
        "native matched",
        dict(registered),
        "added now",
        dict(restored),
    )
    print("lane basis", lb, "width basis", wb)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("osm_pbf", type=Path)
    generate(parser.parse_args().osm_pbf)
