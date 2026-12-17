"""Register the opposing decks of Shanghai's sampled divided roads with the race centreline.

Run with osmium and shapely 2: python tools/build_expressway_carriageways.py shanghai.osm.pbf
OSM source: https://download.openstreetmap.fr/extracts/asia/china/shanghai.osm.pbf
"""

import bisect
import json
import math
import subprocess
import sys
from itertools import pairwise
from pathlib import Path

import osmium
from shapely import LineString, Point, STRtree

ROOT = Path(__file__).resolve().parents[1]
DIRECTORY = ROOT / "dist/assets/routes"
ROUTES = ("dishu-disney", "pudong-airport", "yanan-central", "outer-ring")
MX = 111195 * math.cos(math.radians(31.226))
MZ = 111195
STEP = 12


def read(path):
    return json.loads(path.read_bytes())


def save(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n")


def classes(tag):
    return set((tag.get("ref") or "").replace(" ", "").split(";")) - {""}


class RoadSurvey(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.ways = {}

    def way(self, way):
        tags = dict(way.tags)
        if tags.get("highway") not in {"trunk", "motorway", "primary"} or tags.get("oneway") != "yes":
            return
        if not tags.get("name") or tags.get("tunnel") == "yes":
            return
        coords = [
            ((p.lon - 121.496) * MX, (31.226 - p.lat) * MZ) for p in way.nodes if p.location.valid()
        ]
        if len(coords) > 1:
            line = LineString(coords)
            if line.length > 0:
                self.ways[way.id] = (line, tags)


def frames(route):
    js = """import {Course} from './src/course.js';
import {readFileSync} from 'node:fs';
const c=new Course(JSON.parse(readFileSync(process.argv[1])));
const out=[];
for(let s=0;s<=c.length;s+=12) {
  const {x,y,z,tx,tz}=c.at(s), a=c.carriageway(s);
  if(a)out.push([s,x,z,tx,tz,y,a.left,a.right,a.forward,a.leftMargin,a.rightMargin]);
}
console.log(JSON.stringify(out));"""
    return json.loads(
        subprocess.check_output(
            ["node", "--input-type=module", "-e", js, str(DIRECTORY / route / "track.json")], cwd=ROOT
        )
    )


def same_route(first, second):
    return first["highway"] == second["highway"] and (
        first["name"] == second["name"] or classes(first) & classes(second)
    )


def match(frame, source, tree, records):
    s, x, z, tx, tz, y, left, right, lanes, lm, rm = frame
    _, self_tags = source
    if y < -0.1 or self_tags["highway"] == "primary":
        return None
    point = Point(x, z)
    best = None
    for index in tree.query(point, distance=73, predicate="dwithin"):
        way, line, tags = records[index]
        if not same_route(self_tags, tags) or self_tags.get("layer", "0") != tags.get("layer", "0"):
            continue
        if (self_tags.get("bridge") == "yes") != (tags.get("bridge") == "yes"):
            continue
        station = line.project(point)
        p = line.interpolate(station)
        a = line.interpolate(max(0, station - 1.5))
        b = line.interpolate(min(line.length, station + 1.5))
        dx, dz = b.x - a.x, b.y - a.y
        if dx * tx + dz * tz > -0.965 * math.hypot(dx, dz):
            continue
        longitudinal = (p.x - x) * tx + (p.y - z) * tz
        lateral = (p.y - z) * tx - (p.x - x) * tz
        if abs(longitudinal) > 1.4 or lateral >= -5:
            continue
        if tags.get("lanes", "").isdigit():
            n = int(tags["lanes"])
        elif self_tags.get("ref") == "S2" and 9485 <= s <= 42700:
            # Shanghai Transport Commission documents six lanes south of G1503
            # and four north of it. The primary knots already encode this split.
            n = 2 if 19100 <= s <= 19500 else lanes
        else:
            continue
        if not 1 <= n <= 7:
            continue
        if self_tags["name"] == "延安高架路" and 3760 < s < 7450 and n > 3:
            # The measured 25.5 m / six-lane elevated deck includes both directions.
            n = 3
        nominal = min(3.8, max(3.25, (right - left - lm - rm) / lanes))
        if self_tags.get("ref") == "S20" and 59770 <= s <= 60071:
            # The widening on the active side does not widen the opposite side.
            rm = 0.9
        if self_tags.get("ref") == "S2" and 19182 <= s <= 19435:
            nominal = 3.75
        # Where OSM lacks a paved width, transfer the adjacent carriageway's
        # lane scale and asymmetric shoulders, mirrored across the median.
        width = n * nominal + lm + rm
        tagged = tags.get("width", "").removesuffix(" m")
        try:
            measured = float(tagged)
            if n * 3.0 <= measured <= n * 4.15 + 4:
                width = measured
        except ValueError:
            pass
        inner = lateral + width * 0.5 - (rm - lm) * 0.5
        if self_tags["name"] == "延安高架路" and 728 <= s <= 1518 and -17 < lateral < -6:
            # Both decks share a visible divider. Across the eastern merge,
            # the mapped centreline spacing understates the two asphalt widths.
            # Hold the inner edge to the actual divider and preserve the
            # observed opposite third lane on the open part of the structure.
            fade = min(1, (s - 728) / 77, (1518 - s) / 54)
            width += (12.05 - width) * fade
            inner += (left - 0.68 - inner) * fade
            if fade >= 0.5:
                n = 3
        clearance = left - inner
        if clearance < -1.15 or clearance > 36:
            continue
        # Elevated pairs with a visible air gap are independent structures.
        median = 5
        if y > 1.3:
            median = 4 if clearance <= 2.8 else 6
        elif clearance > 11:
            # Keep the central reservations, e.g. the airport rail alignment,
            # available for mapped structures rather than painting over them.
            median = 6
        outer = inner - width
        inner = min(inner, left - 0.36)
        if inner - outer < n * 3.05:
            continue
        score = abs(longitudinal) + abs(lateral) * 0.03
        if not best or score < best[0]:
            best = (score, [s, round(outer, 2), round(inner, 2), n, median, way])
    return best[1] if best else None


def simplify(run):
    # Preserve lane-count transitions and the ends, then bound interpolation
    # error independently at each of the two pavement edges.
    keep = {0, len(run) - 1}
    for i in range(1, len(run)):
        if run[i][3:5] != run[i - 1][3:5]:
            keep.update((i - 1, i))

    def between(a, b):
        if b - a <= 1:
            return
        start, end = run[a], run[b]
        worst, index = 0, None
        for i in range(a + 1, b):
            row = run[i]
            f = (row[0] - start[0]) / (end[0] - start[0])
            error = max(abs(row[j] - (start[j] + (end[j] - start[j]) * f)) for j in (1, 2))
            if error > worst:
                worst, index = error, i
        if worst > 0.23:
            keep.add(index)
            between(a, index)
            between(index, b)

    initial = sorted(keep)
    for a, b in pairwise(initial):
        between(a, b)
    # Keep the already-registered pavement interpolation intact when the OSM
    # direction changes way mid-deck. The way ID selects that side's shoulder
    # and painted lanes in both scene renderers.
    knots = sorted(keep)
    changes = {i for i in range(1, len(run)) if run[i][5] != run[i - 1][5]}
    result = []
    for i in sorted(keep | changes):
        point = run[i].copy()
        if i not in keep:
            a = bisect.bisect_left(knots, i)
            left, right = run[knots[a - 1]], run[knots[a]]
            t = (point[0] - left[0]) / (right[0] - left[0])
            for col in (1, 2):
                point[col] = round(left[col] + t * (right[col] - left[col]), 3)
        result.append(point)
    return result


# Control points are signed metres in the game CRS, measured perpendicular to
# the travel tangent. For raised decks use the distance between edges; pavement
# and its shadow can have metre-scale parallax relative to the OSM alignment.
IMAGERY = [
    "https://map4.shanghai-map.net/arcgis/rest/services/shyx2026/MapServer",
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer",
]
# station, motor pavement including paved margins (metres). Endpoints preserve
# the pre-existing adjoining section. The gore area stays outside the road.
PAVEMENT = {
    "yanan-central": [
        (728, 9),
        (750, 9.6),
        (775, 11.2),
        (805, 12.3),
        (900, 12.4),
        (1050, 12.2),
        (1150, 12.1),
        (1250, 12.2),
        (1400, 12.4),
        (1518.67, 12.64),
    ],
    "dishu-disney": [
        (19182, 11.1),
        (19204, 12.6),
        (19224, 14.4),
        (19240, 15.2),
        (19280, 15.1),
        (19320, 13.6),
        (19360, 12.9),
        (19400, 11.9),
        (19435, 10.85),
    ],
    "outer-ring": [
        (59770.8, 16.13),
        (59796, 16.6),
        (59820, 18.1),
        (59850, 19.4),
        (59876, 19.1),
        (59902, 18.2),
        (59926, 17.8),
        (59950, 17.3),
        (59975, 16.8),
        (60022, 16.17),
    ],
}
NOTES = {
    "yanan-central": "西行东段合流约0.73–0.81公里，西侧通过断面约12.1–12.4米。采用两期影像可见的桥面实边和三条车道，对向桥面同样计三道，在两条平行OSM线间距偏小时以实物中央防撞墙定位。两侧另外分离的匝道独立处理。",
    "dishu-disney": "S2本向19.2公里处的入口加速车道约在19.24公里达到全宽，随后向右收窄。19.24公里铺面约15.2米，包括硬路肩；上游导流岛外的独立入口未并入。",
    "outer-ring": "赛道59.8公里附近两期航片均可辨认本幅外缘展开，59.85公里保守采用约19.4米，随后渐收。原有四条连续车道保留，局部附加铺面与对向车道独立。",
}
TAPERS = {
    "yanan-central": [[728, 805, "right", 0, 1, 3, 178702243]],
    "dishu-disney": [
        [19182, 19240, "right", 0, 1, 3, 552676761],
        [19280, 19435, "right", 1, 0, 3, 552676761],
    ],
}


def apply_observations(route, cross, track):
    if route == "pudong-airport":
        source = cross["sources"][1]
        source["road"] = "迎宾大道进场西幅及分流"
        source["basis"] = (
            "机场集团桥梁养护资料载明进场西幅长2322米、出场东幅长2380.5米，两座高架单幅结构总宽均为16.25米、各设四道。各出入口局部按OSM分流车道。结构宽包含护栏，不直接用作可驾驶沥青宽。"
        )
    else:
        rows = cross["rows"]
        stations = [r[0] for r in rows]
        knots = PAVEMENT[route]
        start, end = knots[0][0], knots[-1][0]
        lookup = [s for s, w in knots]
        newrows = []
        for station in sorted(set(stations + lookup)):
            i = max(0, bisect.bisect_right(stations, station) - 1)
            row = rows[i].copy()
            if start <= station <= end:
                k = min(len(knots) - 2, max(0, bisect.bisect_right(lookup, station) - 1))
                a, w = knots[k]
                b, v = knots[k + 1]
                width = w + (v - w) * (station - a) / (b - a)
                if route == "yanan-central":
                    # Bridge offsets are normalized to the original mapped
                    # travel line. Both concrete parapets remain outside it.
                    row[1] = round(0.15 - width / 2, 2)
                    row[3] = 3
                elif route == "dishu-disney":
                    row[1] = -4.5
                    row[3] = 3 if station < end else 2
                else:
                    row[1] = -7.89 if station == start else -7.91
                    row[6] = round(0.9 + max(0, width - 16.17), 2)
                row[0] = station
                row[2] = round(row[1] + width, 2)
            newrows.append(row)
        cross["rows"] = newrows
        old = [r for r in cross["laneTapers"] if not start <= r[0] <= end]
        cross["laneTapers"] = sorted(old + TAPERS.get(route, []))
        track["carriageway"]["rows"] = newrows
        track["carriageway"]["laneTapers"] = cross["laneTapers"]
    cross["dividedRoadSurvey"] = {
        "alignment": "OpenStreetMap Shanghai 2026-11-29 / ODbL, separated one-way centerlines with opposite bearings on the same mapped level.",
        "geometry": "Outer and inner pavement edges in signed metres. Where no width is tagged, derive from opposing lane count and neighboring lane / shoulder evidence. Shared-deck divider, planted reserve and separated structures use distinct median codes. Tunnels and unmatched junctions retain original geometry.",
        "imagery": IMAGERY,
        "localReview": NOTES.get(
            route, "机场公司迎宾大道桥梁资料和航片复核。磁浮走廊保持独立，T1楼前雨棚下仍采用既有估计。"
        ),
        "pavementKnots": PAVEMENT.get(route, []),
        "accuracy": "影像量测是约值，桥面投影、阴影、视差及施工期可使边缘误差达到约1–2米。分隔两侧采用各自的点位和车道数。",
    }


def register(route, ways, records, tree):
    folder = DIRECTORY / route
    track = read(folder / "track.json")
    cross = read(folder / "cross-sections.json")
    apply_observations(route, cross, track)
    save(folder / "track.json", track)
    save(folder / "cross-sections.json", cross)
    way_starts = cross["osmWayStarts"]
    starts = [s for s, _ in way_starts]
    runs, run = [], []

    def finish():
        if len(run) >= 7:
            runs.append(run.copy())
        run.clear()

    for frame in frames(route):
        s = frame[0]
        source = ways.get(way_starts[bisect.bisect_right(starts, s) - 1][1])
        row = match(frame, source, tree, records) if source else None
        if not row:
            finish()
            continue
        if run and (
            s - run[-1][0] > STEP
            or run[-1][4] != row[4]
            or max(abs(row[j] - run[-1][j]) for j in (1, 2)) > 2.0
        ):
            finish()
        run.append(row)
    finish()
    track["parallelRuns"] = [simplify(r) for r in runs]
    ids = sorted({row[5] for r in runs for row in r})
    track["opposingWayIds"] = ids
    save(folder / "track.json", track)

    # Older sector road records carry the source geometry but omit its way ID.
    # Attach only same-layer geometry from an actual registered opposite way;
    # scene streaming clips segments only where the new deck is active.
    city = read(folder / "city.json")
    candidates = [(i, *ways[i]) for i in ids]
    if candidates:
        line_tree = STRtree([g for _, g, _ in candidates])
        for road in city["roads"]:
            if len(road) > 5 or len(road[1]) < 2:
                continue
            line = LineString(road[1])
            scale = line.length
            if scale < 0.1:
                continue
            c = line.interpolate(0.5, normalized=True)
            for index in line_tree.query(c, predicate="dwithin", distance=1):
                wid, candidate, tags = candidates[index]
                if int(tags.get("layer") or 0) != int(road[3]):
                    continue
                if all(
                    candidate.distance(line.interpolate(f, normalized=True)) < 1.1
                    for f in (0, 0.2, 0.5, 0.8, 1)
                ):
                    road.append(wid)
                    break
        save(folder / "city.json", city)
    print(
        route,
        len(ids),
        "ways",
        sum(r[-1][0] - r[0][0] for r in runs),
        "m",
        len(runs),
        "runs",
        len([r for r in city["roads"] if len(r) > 5 and r[5] in ids]),
        "tagged native roads",
    )


if __name__ == "__main__":
    scan = RoadSurvey()
    scan.apply_file(sys.argv[1], locations=True)
    records = [(k, *v) for k, v in scan.ways.items()]
    index = STRtree([g for _, g, _ in records])
    for route in ROUTES:
        register(route, scan.ways, records, index)
