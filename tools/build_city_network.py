"""Build the driveable links between the nine Shanghai course centerlines.

From the game root (Python 3.10+, osmium, shapely 2 and numpy):
    python tools/build_city_network.py --pbf /path/to/shanghai-20261129.osm.pbf

The checked-in geometry uses the 2026-11-29 00:36:18 UTC OSM France extract,
SHA-256 36ac5b44e4ecbd532366e4a7bc9ba1ccf50fef8afc9470810b4c8e8370720db0.
Supply the matching course surveys and north-suzhou/site.glb in --assets.
"""

import argparse
import json
import math
import struct
from collections import defaultdict
from heapq import heappop, heappush
from itertools import combinations, pairwise
from pathlib import Path

import numpy as np
import osmium
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from connector_width_survey import make_connector_survey
from build_suzhou_bridge_network import add_bridges

ORIGIN = (121.496, 31.226)
SCALE = (111195 * math.cos(math.radians(ORIGIN[1])), 111195)
MOTOR_COST = {
    "motorway": 1.0,
    "motorway_link": 1.16,
    "trunk": 1.02,
    "trunk_link": 1.19,
    "primary": 1.07,
    "primary_link": 1.19,
    "secondary": 1.17,
    "secondary_link": 1.38,
    "tertiary": 1.24,
    "tertiary_link": 1.44,
    "unclassified": 1.55,
    "residential": 1.60,
    "living_street": 2.15,
    "service": 2.9,
    "raceway": 2.9,
}
CLOSED_BARRIERS = {"bollard", "block", "jersey_barrier", "sump_buster", "cycle_barrier", "bus_trap"}
RESTRICTED_ACCESS = {
    "no",
    "private",
    "delivery",
    "customers",
    "emergency",
    "agricultural",
    "forestry",
    "bus",
    "psv",
}

# The order establishes precedence when two proposed links use the same road.
NORTH = "north-suzhou"
BUND = "bund-lujiazui"
XINTIANDI = "xintiandi-jingan"
YUYUAN = "yuyuan-changle-huashan"
YANAN = "yanan-central"
OUTER = "outer-ring"
DISHUI = "dishu-disney"
AIRPORT = "pudong-airport"
CIRCUIT = "shanghai-circuit"
CONNECTIONS = (
    ("waibaidu", "外白渡桥", NORTH, BUND, None, None),
    ("zhejiang-bridge", "浙江路桥 · 北京西路", NORTH, XINTIANDI, None, None),
    ("huaihai-east", "河南南路 · 淮海东路", BUND, XINTIANDI, None, None),
    ("jingan-temple", "静安寺路口", XINTIANDI, YUYUAN, None, None),
    ("changle-east", "长乐路东段", YUYUAN, XINTIANDI, (5500, 6200), (1100, 2400)),
    ("yanan-stonegate", "石门一路 · 延安中路匝道", XINTIANDI, YANAN, None, None),
    ("yanan-east", "延安东路上匝道", BUND, YANAN, None, None),
    ("hongqiao-hub", "虹桥 · 外环沪青平立交", YANAN, OUTER, None, None),
    ("yanggao-south", "龙阳路 · 杨高南路", BUND, OUTER, None, None),
    ("disney-resort", "沪芦高速 · 迪士尼大道", OUTER, DISHUI, None, None),
    ("yingbin-s1", "迎宾高速", OUTER, AIRPORT, None, None),
    ("shendi-pudong", "申迪南路 · 南六公路", DISHUI, AIRPORT, None, None),
    ("hujia-s20", "曹安公路 · 外环沪宁立交", YANAN, OUTER, (18100, 20700), (74000, 86000)),
    ("jiading-pit", "伊宁路 · 赛车场围场通道", OUTER, CIRCUIT, None, (2873, 2875)),
    ("circuit-pitlane", "大奖赛维修区通道", CIRCUIT, CIRCUIT, None, None),
)


def project(lon, lat):
    """Metres east and south, identical to build_route_atlas.py."""
    return ((lon - ORIGIN[0]) * SCALE[0], (ORIGIN[1] - lat) * SCALE[1])


def load_courses(assets):
    courses = {}
    for entry in json.loads((assets / "routes/catalog.json").read_text()):
        key = entry["id"]
        folder = assets if key == BUND else assets / "routes" / key
        course = json.loads((folder / "track.json").read_text())
        course["line"] = LineString(course["points"])
        course["ways"] = set(course.get("sourceWayIds", course.get("osmWays", [])))
        courses[key] = course
    return courses


class StreetSurvey(osmium.SimpleHandler):
    """Keep a node-based motor network; crossing ways on different levels never join."""

    def __init__(self, course_ways):
        super().__init__()
        self.course_ways = course_ways
        self.ways = {}
        self.coordinates = {}
        self.restrictions = defaultdict(list)
        self.blocked = set()

    def node(self, node):
        tags = node.tags
        barrier = tags.get("barrier")
        if barrier in CLOSED_BARRIERS or (
            barrier in {"gate", "lift_gate"}
            and tags.get("motor_vehicle", tags.get("access")) in {"no", "private"}
        ):
            self.blocked.add(node.id)

    def way(self, way):
        highway = way.tags.get("highway")
        if highway not in MOTOR_COST and way.id not in self.course_ways:
            return
        if not way.nodes or any(not n.location.valid() for n in way.nodes):
            return
        tags = dict(way.tags)
        nodes = []
        points = []
        for node in way.nodes:
            if not nodes or nodes[-1] != node.ref:
                nodes.append(node.ref)
                points.append(project(node.location.lon, node.location.lat))
        if len(nodes) < 2:
            return
        circuit = all(-29500 < x < -24800 and -14200 < z < -10850 for x, z in points)
        access = next(
            (tags[key] for key in ("motorcar", "motor_vehicle", "vehicle", "access") if key in tags), ""
        )
        permits_cars = (
            highway in MOTOR_COST
            and tags.get("area") != "yes"
            and tags.get("name") != "公交专用道"
            and tags.get("service") not in {"parking_aisle", "driveway", "emergency_access"}
            and (access not in RESTRICTED_ACCESS or (circuit and highway in {"service", "raceway"}))
            and (highway != "raceway" or circuit)
        )
        if permits_cars or way.id in self.course_ways:
            self.coordinates.update(zip(nodes, points))
            self.ways[way.id] = (nodes, tags, permits_cars)

    def relation(self, relation):
        tags = relation.tags
        rule = tags.get("restriction:motorcar", tags.get("restriction"))
        excluded = set(tags.get("except", "").split(";"))
        if (
            tags.get("type") != "restriction"
            or not rule
            or excluded.intersection({"motorcar", "motor_vehicle", "vehicle"})
        ):
            return
        by_role = defaultdict(list)
        for member in relation.members:
            by_role[(member.type, member.role)].append(member.ref)
        vias = by_role[("n", "via")]
        if len(vias) == 1:
            for way in by_role[("w", "from")]:
                self.restrictions[(vias[0], way)].extend(
                    (target, rule) for target in by_role[("w", "to")]
                )

    def directed_edges(self):
        edges = defaultdict(list)
        for way, (nodes, tags, permitted) in self.ways.items():
            if not permitted:
                continue
            highway = tags["highway"]
            implied = (
                "yes"
                if highway in {"motorway", "motorway_link"} or tags.get("junction") == "roundabout"
                else "no"
            )
            direction = tags.get("oneway", implied)
            for a, b in pairwise(nodes):
                cost = math.dist(self.coordinates[a], self.coordinates[b]) * MOTOR_COST[highway]
                if direction not in ("-1", "reverse"):
                    edges[a].append((b, cost, way))
                if direction not in ("yes", "1", "true"):
                    edges[b].append((a, cost, way))
        return edges

    def turn_allowed(self, node, previous, following):
        if previous == following:
            return True
        rules = self.restrictions.get((node, previous), ())
        if any(target == following and rule.startswith("no_") for target, rule in rules):
            return False
        allowed = {target for target, rule in rules if rule.startswith("only_")}
        return not allowed or following in allowed


def locate_ports(courses, survey):
    """Match OSM edge intervals to published raw course stations."""
    route_nodes = {
        name: {node for way in course["ways"] if way in survey.ways for node in survey.ways[way][0]}
        for name, course in courses.items()
    }
    candidate_nodes = set.union(*route_nodes.values())
    incident = defaultdict(set)
    for nodes, _, permitted in survey.ways.values():
        if not permitted:
            continue
        for a, b in pairwise(nodes):
            if a in candidate_nodes:
                incident[a].add(b)
            if b in candidate_nodes:
                incident[b].add(a)

    ports, covered, represented = {}, {}, defaultdict(dict)
    for name, course in courses.items():
        nodes = sorted(route_nodes[name])
        line = course["line"]
        points = shapely.points([survey.coordinates[node] for node in nodes])
        stations = shapely.line_locate_point(line, points)
        offsets = shapely.distance(line, points)
        position = {n: (float(s), float(d)) for n, s, d in zip(nodes, stations, offsets)}
        spans = set()
        for way in course["ways"]:
            if way not in survey.ways:
                continue
            members = survey.ways[way][0]
            for a, b in pairwise(members):
                sa, gap_a = position[a]
                sb, gap_b = position[b]
                length = math.dist(survey.coordinates[a], survey.coordinates[b])
                interval = abs(sa - sb)
                if course.get("closed"):
                    interval = min(interval, line.length - interval)
                # Some start/finish gates lie midway along an OSM way. Compare
                # each edge to its projected interval before treating it as covered.
                if max(gap_a, gap_b) < 14 and length * 0.74 < interval < length * 1.16:
                    spans.update(((a, b), (b, a)))
        covered[name] = spans
        ports[name] = {
            n: pair
            for n, pair in position.items()
            if pair[1] <= 0.8 and any((n, other) not in spans for other in incident[n])
        }
        for a, _ in spans:
            if position[a][1] <= 0.8:
                represented[a][name] = position[a][0]
        for node, (station, _) in ports[name].items():
            represented[node][name] = station
    return ports, covered, represented


def select_ports(ports, limits):
    if limits is None:
        return ports
    lo, hi = limits
    return {node: entry for node, entry in ports.items() if lo <= entry[0] <= hi}


def shortest_path(survey, edges, origins, destinations, exclude):
    """Shortest directed motor path, retaining the incoming way for turn restrictions."""
    queue, costs, previous = [], {}, {}
    for node, (_, gap) in origins.items():
        state = (node, 0)
        costs[state] = gap * 1.8
        heappush(queue, (costs[state], state))
    while queue:
        cost, state = heappop(queue)
        if costs[state] != cost:
            continue
        node, last_way = state
        if node in destinations:
            nodes, ways = [node], []
            while state in previous:
                ways.append(state[1])
                state = previous[state]
                nodes.append(state[0])
            return nodes[::-1], ways[::-1]
        if node in survey.blocked:
            continue
        for following, weight, way in edges.get(node, ()):
            if (node, following) in exclude or not survey.turn_allowed(node, last_way, way):
                continue
            key = (following, way)
            travel_cost = cost + weight + (3 if last_way and last_way != way else 0)
            if travel_cost < costs.get(key, math.inf):
                costs[key] = travel_cost
                previous[key] = state
                heappush(queue, (travel_cost, key))
    raise ValueError("No connected motor route between selected course junctions")


def selected_path(code, origin, target, from_limits, to_limits, survey, edges, ports, covered):
    start = select_ports(ports[origin], from_limits)
    end = select_ports(ports[target], to_limits)
    if code == "circuit-pitlane":
        entry, exit_way = 107371147, 107371138
        a, b = survey.ways[entry][0], survey.ways[exit_way][0]
        if a[-1] != b[0]:
            raise ValueError("The pit entry and exit lane no longer share a node")
        return a + b[1:], [entry] * (len(a) - 1) + [exit_way] * (len(b) - 1)
    if code == "jiading-pit":
        # Venue service entrance → under-track tunnel → paddock → marshal access.
        paddock = {1458942217: (0, 0)}
        first, approach = shortest_path(survey, edges, start, paddock, covered[origin])
        second, infield = shortest_path(survey, edges, paddock, end, covered[target])
        if not (first[-1] == second[0] and 132638863 in approach and 156347882 in infield):
            raise ValueError("Check the paddock gate and under-track passages against venue plans")
        return first + second[1:], approach + infield
    return shortest_path(survey, edges, start, end, covered[origin] | covered[target])


def smooth(t):
    t = max(0, min(1, t))
    return t * t * (3 - 2 * t)


def road_height(road_id, road, station):
    if road_id == BUND:
        for tunnel in road.get("underpasses", []):
            if tunnel["levels"][0][0] <= station < tunnel["levels"][-1][0]:
                rows = tunnel["levels"]
                break
        else:
            # Keep in sync with Course.height for the Nanpu Bridge approaches.
            return (
                0.45
                + 16 * smooth((station - 3340) / 960)
                + 31 * smooth((station - 4390) / 1060)
                + 2.6 * smooth((station - 5200) / 185) * smooth((6012 - station) / 205)
                - 28 * smooth((station - 5978) / 920)
                - 19 * smooth((station - 6920) / 770)
            )
    else:
        rows = road.get("heights", [])
    return float(np.interp(station, *zip(*rows))) if rows else 0.45


TRUSSES = {"waibaidu": (4, -0.80), "zhejiang-bridge": (6, -1.10)}


def truss_deck(assets, road_id):
    # The two horizontal masonry triangles span the deck plus both sidewalks.
    folder = assets / "routes" / "north-suzhou"
    base = json.loads((folder / "track.json").read_text())["siteOrigin"]
    index, offset = TRUSSES[road_id]
    raw = (folder / "site.glb").read_bytes()
    size = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20 : 20 + size])
    payload = memoryview(raw)[28 + size :]

    def accessor(index):
        a = doc["accessors"][index]
        view = doc["bufferViews"][a["bufferView"]]
        origin = view.get("byteOffset", 0) + a.get("byteOffset", 0)
        cols = {"VEC3": 3, "SCALAR": 1}[a["type"]]
        dtype = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]]
        return np.frombuffer(payload, dtype=dtype, count=a["count"] * cols, offset=origin).reshape(
            -1, cols
        )

    mesh = doc["meshes"][doc["nodes"][index]["mesh"]]
    faces = []
    for primitive in mesh["primitives"]:
        if doc["materials"][primitive["material"]].get("name") != "masonry":
            continue
        pos = accessor(primitive["attributes"]["POSITION"]) + np.array([base[0], 0, base[1]])
        ids = accessor(primitive["indices"]).ravel()
        for tri in pos[ids].reshape(-1, 3, 3):
            flat = np.ptp(tri[:, 1]) < 0.001
            footprint = Polygon(tri[:, [0, 2]])
            if flat and footprint.area > 100:
                faces.append((tri[0, 1], footprint))
    if not faces:
        raise ValueError("Model has no horizontal deck: " + road_id)
    top = max(h for h, p in faces)
    deck = unary_union([p for h, p in faces if abs(h - top) < 0.001])
    return deck, top + offset


def center_on_truss(points, deck):
    line = LineString(points)
    span = line.intersection(deck)
    start, end = sorted(line.project(Point(p)) for p in [span.coords[0], span.coords[-1]])
    ends = np.asarray(deck.minimum_rotated_rectangle.exterior.coords)
    pairs = sorted(pairwise(ends), key=lambda a: np.linalg.norm(a[1] - a[0]))
    a, b = [(q[0] + q[1]) * 0.5 for q in pairs[:2]]
    axis = (b - a) / np.linalg.norm(b - a)
    normal = np.array([-axis[1], axis[0]])
    stations = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    adjusted = []
    for p, s in zip(np.asarray(points), stations):
        # The route's geometry follows an OSM lane axis. Interpolate only the
        # lateral offset at each approach to centre cars between the authored trusses.
        weight = min(1, max(0, s / max(start, 0.01)), max(0, 1 - (s - end) / 24))
        q = p - weight * ((p - a) @ normal) * normal
        adjusted.append([round(v, 2) for v in q])
    return adjusted


def truss_heights(stations, points, deck, surface, y0, y1):
    line = LineString(points)
    span = line.intersection(deck)
    lo, hi = sorted(line.project(Point(p)) for p in [span.coords[0], span.coords[-1]])
    # Leave a small separation between the asphalt and the structural deck top.
    contact = surface + 0.035
    plateau = [max(0, lo - 0.4), min(stations[-1], hi + 0.4)]
    finish = min(stations[-1], plateau[1] + 32)

    def ease(t):
        return t * t * (3 - 2 * t)

    rows = []
    for s in np.r_[
        np.linspace(0, plateau[0], 8), plateau[1], np.linspace(plateau[1], finish, 10)[1:], stations[-1]
    ]:
        if s <= plateau[0]:
            y = y0 + (contact - y0) * ease(s / plateau[0])
        elif s <= plateau[1]:
            y = contact
        else:
            y = contact + (y1 - contact) * ease(min(1, (s - plateau[1]) / (finish - plateau[1])))
        if not rows or s - rows[-1][0] > 0.001:
            rows.append([round(s, 3), round(y, 3)])
    return rows, {
        "span": [round(lo, 3), round(hi, 3)],
        "deckTop": round(float(surface), 3),
        "roadSurface": round(float(contact), 3),
    }


def cross_section(tags, pit_lane=False):
    highway = tags["highway"]
    raw_layer = tags.get("layer", "0").split(";")[0]
    level = int(raw_layer) if raw_layer.lstrip("-").isdigit() else 0
    underground = tags.get("tunnel", "no") != "no" or level < 0
    elevated = tags.get("bridge", "no") != "no" or level > 0
    if underground:
        kind, height = "tunnel", -6.2 * max(1, -level)
    elif elevated:
        kind, height = "elevated", 0.45 + 5.6 * max(1, level)
    elif highway.startswith(("motorway", "trunk")):
        kind, height = "highway", 0.45
    elif highway == "raceway":
        kind, height = "circuit", 0.45
    else:
        kind, height = "street", 0.45
    one_way = tags.get("oneway", "yes" if highway.startswith("motorway") else "") in (
        "yes",
        "true",
        "1",
        "-1",
    )
    defaults = {
        "motorway": 3,
        "trunk": 3,
        "primary": 3 if one_way else 4,
        "secondary": 2 if one_way else 3,
        "tertiary": 2,
        "raceway": 2,
    }
    try:
        lanes = int(tags.get("lanes", "").split(";")[0])
    except ValueError:
        lanes = defaults.get(highway, 1 if one_way or highway == "service" else 2)
    lanes = max(1, min(7, lanes))
    try:
        width = float(tags.get("width", "").lower().replace("metres", "").rstrip(" m"))
    except ValueError:
        width = 0.0
    if not 4 <= width <= 45:
        lane_width = 3.55 if kind in ("highway", "tunnel", "elevated") else 3.30
        margins = 2.0 if kind == "highway" else 1.3 if "_link" in highway else 0.85
        width = lanes * lane_width + margins
    if highway == "raceway" and pit_lane:
        width, lanes = 6.0, 1
    return kind, round(max(2.25, width / 2), 2), lanes, height


def height_profile(distances, way_ids, survey, start_y, end_y):
    length = distances[-1]
    levels = np.array([cross_section(survey.ways[w][1])[3] for w in way_ids])
    stations = np.unique(np.r_[0.0, np.arange(20.0, length, 20.0), distances, length])
    offsets = np.linspace(-56, 56, 13)
    weights = np.maximum(0, np.cos(offsets / 64 * np.pi / 2))
    weights /= weights.sum()
    elevations = np.zeros(len(stations))
    for offset, weight in zip(offsets, weights):
        sample = (stations + offset).clip(0, length)
        index = np.clip(np.searchsorted(distances, sample, side="right") - 1, 0, len(levels) - 1)
        elevations += weight * levels[index]

    # Match the published course surfaces, then bound grades in both directions.
    span = min(160, length * 0.4)
    ascent = np.maximum(0, 1 - stations / span)
    descent = np.maximum(0, 1 - (length - stations) / span)
    elevations += (start_y - elevations[0]) * ascent**2 * (3 - 2 * ascent) + (
        end_y - elevations[-1]
    ) * descent**2 * (3 - 2 * descent)
    elevations[0], elevations[-1] = start_y, end_y
    grade = max(0.068, abs(start_y - end_y) / length + 0.0003)
    bottom = np.maximum(start_y - grade * stations, end_y - grade * (length - stations))
    top = np.minimum(start_y + grade * stations, end_y + grade * (length - stations))
    elevations = np.clip(elevations, bottom, top)
    for i, ds in enumerate(np.diff(stations), 1):
        elevations[i] = np.clip(
            elevations[i], elevations[i - 1] - ds * grade, elevations[i - 1] + ds * grade
        )
    for j in range(len(stations) - 2, -1, -1):
        rise = (stations[j + 1] - stations[j]) * grade
        elevations[j] = np.clip(elevations[j], elevations[j + 1] - rise, elevations[j + 1] + rise)
    points = (
        LineString(np.column_stack((stations, elevations)))
        .simplify(0.045, preserve_topology=False)
        .coords
    )
    return [[round(s, 3), round(y, 3)] for s, y in points]


def road_label(tags, name):
    label = tags.get("name:zh-Hans") or tags.get("name:zh") or tags.get("name")
    if label and not label.isascii():
        return label
    if tags.get("ref"):
        return tags["ref"]
    highway = tags["highway"]
    if highway.endswith("_link"):
        return "互通匝道"
    fallback = {
        "service": "场内连接道" if "赛车场" in name else "服务道路",
        "raceway": "维修区通道",
        "residential": "街区道路",
        "unclassified": "街区连接道",
        "motorway": "高速公路",
        "trunk": "城市快速路",
    }
    return fallback.get(highway, "城市道路")


def new_spans(nodes, occupied_edges):
    """Split links at already modeled intervals; do not overlay a second piece of asphalt."""
    spans = []
    for i, edge in enumerate(pairwise(nodes)):
        if edge in occupied_edges:
            continue
        if spans and spans[-1][1] == i:
            spans[-1][1] = i + 1
        else:
            spans.append([i, i + 1])
    return spans


def make_link(key, name, origin, target, nodes, way_ids, known, roads, lines, survey, assets):
    origin = origin if origin in known[nodes[0]] else next(iter(known[nodes[0]]))
    target = target if target in known[nodes[-1]] else next(iter(known[nodes[-1]]))
    start = known[nodes[0]][origin]
    end = known[nodes[-1]][target]
    start_y = road_height(origin, roads[origin], start)
    end_y = road_height(target, roads[target], end)
    points = []
    for i, node in enumerate(nodes):
        if known.get(node):
            host = origin if i == 0 else target if i == len(nodes) - 1 else next(iter(known[node]))
            pt = lines[host].interpolate(known[node][host])
            point = (pt.x, pt.y)
        else:
            point = survey.coordinates[node]
        points.append([round(v, 2) for v in point])

    if key in TRUSSES:
        deck, deck_top = truss_deck(assets, key)
        points = center_on_truss(points, deck)
    distances = list(np.r_[0.0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
    sections, stages = [], []
    for i, way in enumerate(way_ids):
        tags = survey.ways[way][1]
        kind, width, lanes, _ = cross_section(tags, pit_lane=target == CIRCUIT)
        if key in TRUSSES and kind == "elevated":
            kind = "bridge"
        if not sections or sections[-1][1:] != [kind, width, lanes]:
            sections.append([round(distances[i], 3), kind, width, lanes])
        label = road_label(tags, name)
        if not stages or stages[-1][1] != label:
            stages.append([round(distances[i], 3), label])
    if key in TRUSSES:
        heights, truss = truss_heights(distances, points, deck, deck_top, start_y, end_y)
    else:
        heights = height_profile(distances, way_ids, survey, start_y, end_y)
        if key == "yanan-stonegate":
            # This ramp overlaps the main deck well before its OSM end node.
            # Ease its old approach onto the mainline longitudinal profile.
            ramp = LineString(points)
            rows = []
            for station in [575, 580, 586, 592, 598, 604, 610, 622, 680, 694, 698, 703, 720]:
                at = lines[target].project(ramp.interpolate(station))
                main_y = road_height(target, roads[target], at)
                old_y = float(np.interp(station, *zip(*heights)))
                t = smooth((station - 575) / 35)
                rows.append([station, round(old_y + (main_y - old_y) * t, 3)])
            heights = [p for p in heights if p[0] < 575] + rows + [heights[-1]]
        truss = None
    link = {
        "id": key,
        "name": name,
        "from": {"route": origin, "s": round(start, 3)},
        "to": {"route": target, "s": round(end, 3)},
        "points": points,
        "sections": sections,
        "heights": heights,
        "stages": stages,
        "length": round(distances[-1], 3),
        "sourceWayIds": list(dict.fromkeys(way_ids)),
        "source": f"https://www.openstreetmap.org/way/{way_ids[0]}",
        "endpointNodeIds": [nodes[0], nodes[-1]],
    }
    if truss:
        link["trussDeck"] = truss
    if key == "jiading-pit":
        link["accessNote"] = (
            "由伊宁路持证入口，经看台西侧隧道、围场服务道及场内下穿通道，在赛道内侧工作道口衔接。仅按封闭赛事通行。"
        )
    if key == "circuit-pitlane":
        link["accessNote"] = (
            "从维修区入口沿实测 pit lane 到首弯前的并线口。赛事通道按游戏封闭道路规则开放。"
        )
    return link, distances


def attach_surveys(links):
    bund = json.loads(Path(__file__).with_name("waibaidu-widths.json").read_text())
    for link in links:
        if link["id"] == "waibaidu":
            if abs(link["length"] - bund["length"]) > 0.5:
                raise ValueError("Re-register the Bund survey to the new bridge alignment")
            link["carriageway"] = bund["carriageway"]
            link["opposingWayIds"] = bund["opposingWayIds"]
        elif profile := make_connector_survey(link):
            link["carriageway"] = profile


def verify(roads, lines, links, junctions):
    adjacency = defaultdict(set)

    def surface(road, station):
        p = lines[road].interpolate(station)
        return (p.x, road_height(road, roads[road], station), p.y)

    for link in links:
        key = link["id"]
        for anchor, station in [(link["from"], 0), (link["to"], lines[key].length)]:
            if math.dist(surface(key, station), surface(anchor["route"], anchor["s"])) > 0.02:
                raise ValueError(f"Detached connection on {key}: {anchor}")
        for (s0, y0), (s1, y1) in zip(link["heights"], link["heights"][1:]):
            if not (s1 > s0 and abs(y1 - y0) < (s1 - s0) * 0.072 + 0.002):
                raise ValueError(f"Non-driveable grade on {key} at {s0}")
    for group in junctions:
        for a, b in combinations(group, 2):
            u, v = a["road"], b["road"]
            if math.dist(surface(u, a["s"]), surface(v, b["s"])) > 0.02:
                raise ValueError(f"Separated junction: {a} {b}")
            adjacency[u].add(v)
            adjacency[v].add(u)
    reached, pending = set(), [BUND]
    while pending:
        road = pending.pop()
        if road not in reached:
            reached.add(road)
            pending.extend(adjacency[road] - reached)
    if reached != set(roads):
        raise ValueError(f"Unreachable roads: {set(roads) - reached}")


def build(assets, pbf):
    courses = load_courses(assets)
    survey = StreetSurvey(set.union(*(c["ways"] for c in courses.values())))
    survey.apply_file(str(pbf), locations=True, idx="flex_mem")
    edges = survey.directed_edges()
    ports, covered, known = locate_ports(courses, survey)
    roads = dict(courses)
    lines = {name: c["line"] for name, c in courses.items()}
    occupied = set.union(*covered.values())
    links, junction_nodes = [], set()
    for code, name, origin, target, from_limits, to_limits in CONNECTIONS:
        nodes, way_ids = selected_path(
            code, origin, target, from_limits, to_limits, survey, edges, ports, covered
        )
        if not way_ids:
            junction_nodes.add(nodes[0])
            continue
        spans = new_spans(nodes, occupied)
        for part, (i, j) in enumerate(spans, 1):
            key = code if len(spans) == 1 else f"{code}-{part}"
            members = nodes[i : j + 1]
            if not known[members[0]] or not known[members[-1]]:
                raise ValueError(f"Unrepresented endpoint on {key}")
            junction_nodes.update(n for n in members if known.get(n))
            link, distances = make_link(
                key, name, origin, target, members, way_ids[i:j], known, roads, lines, survey, assets
            )
            links.append(link)
            roads[key] = link
            lines[key] = LineString(link["points"])
            for n, station in zip(members, distances):
                known[n][key] = station
            for a, b in pairwise(members):
                occupied.update(((a, b), (b, a)))
    junctions = [
        [{"road": road, "s": round(station, 3)} for road, station in known[node].items()]
        for node in sorted(junction_nodes)
        if len(known[node]) > 1
    ]
    attach_surveys(links)
    verify(roads, lines, links, junctions)
    with osmium.io.Reader(str(pbf)) as reader:
        timestamp = reader.header().get("osmosis_replication_timestamp")
    from build_huangpu_bridge_links import add_crossings
    return add_crossings(add_bridges({
        "origin": list(ORIGIN),
        "links": links,
        "junctions": junctions,
        "sources": [
            {
                "title": "© OpenStreetMap 贡献者 · 上海公路中心线、路口拓扑和立交层级，ODbL 1.0",
                "url": "https://www.openstreetmap.org/copyright",
            },
            {
                "title": f"OpenStreetMap France · {timestamp[:10]} 上海区域提取",
                "url": "https://download.openstreetmap.fr/extracts/asia/china/shanghai.osm.pbf",
            },
            {
                "title": "上海国际赛车场 · 官方场地与维修区通道图",
                "url": "https://english.shanghai.gov.cn/assets/Download/Shanghai%20International%20Circuit%20Map.pdf",
            },
        ],
        "accuracy": "连接折线来自上海 OSM 的同一节点网络，桥下道路不与桥面自动相交。车道宽度和未测量的桥隧标高按道路标注估算。场内连接按封闭赛事使用，各条路线允许反向巡游。",
    }, assets, survey))


def main():
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument(
        "--pbf", type=Path, required=True, help="Matching Shanghai OpenStreetMap extract"
    )
    parser.add_argument(
        "--assets", type=Path, default=Path(__file__).resolve().parents[1] / "dist/assets"
    )
    parser.add_argument("--output", type=Path, help="Defaults to city-world/network.json under --assets")
    args = parser.parse_args()
    result = build(args.assets, args.pbf)
    path = args.output or args.assets / "city-world/network.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n")
    temporary.replace(path)
    print(f"{path}: {len(result['links'])} links, {len(result['junctions'])} junctions")


if __name__ == "__main__":
    main()
