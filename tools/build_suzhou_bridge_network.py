"""Register the three historic bridges in the driving graph, using the same axes and
vertical deck survey as their GLBs. To update only these records in an existing map:
    python tools/build_suzhou_bridge_network.py --pbf /path/to/shanghai.osm.pbf
The city and local network builders also run the respective registration steps.
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import numpy as np
import osmium
from shapely.geometry import LineString, Point


ROOT = Path(__file__).resolve().parents[1]
NORTH = "north-suzhou"
IDS = ("zhapu-road-bridge", "sichuan-road-bridge", "henan-road-bridge")
WAYS = (
    (41890583, 144965773, 144965772),
    (177594558, 177594560),
    (
        987437442,
        1064799812,
        73897730,
        73897732,
        73897717,
        73897718,
        40113020,
        730661156,
    ),
)
ORIGIN = (121.496, 31.226)
SCALE = 111195 * math.cos(math.radians(ORIGIN[1]))
SOURCES = [
    (
        "虹口区人民政府 · 乍浦路桥车行道与两侧步道实宽",
        "https://www.shhk.gov.cn/zjhk/001003/001003002/20140902/531261f0-e8d2-4737-84c4-4a7b7fff147f.html",
    ),
    (
        "上海市政府 · 乍浦路桥机动车北向南单行",
        "https://www.shanghai.gov.cn/nw9822/20200906/0001-9822_397502.html",
    ),
    (
        "虹口区档案局 · 河南路桥重建为双向六车道、北苏州路滨水段为慢行空间",
        "https://hkda.shhk.gov.cn/hkda/gzdt/20260430/459fb933-6d74-4d34-b82a-54283d632965.html",
    ),
    (
        "上海市公安局 · 河南路桥四快两慢、四川路桥机非混行",
        "https://gaj.sh.gov.cn/shga/wzXxfbGj/detail?pa=110ef360e4374a416ed29a261374ccb6c1f2b4a43c6bc2abc0eb87c9fc7deae3",
    ),
    (
        "Esri World Imagery · 河南路桥缘石间和中心线、两岸分幅与桥下道路核对",
        "https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9",
    ),
]


def read(path):
    return path if isinstance(path, dict) else json.loads(path.read_text())


def write(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
        + "\n"
    )
    tmp.replace(path)


def smooth(t):
    t = max(0, min(1, t))
    return t * t * (3 - 2 * t)


class Survey(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.ways = {}
        self.coordinates = {}
        self.needed = {w for group in WAYS for w in group}

    def way(self, way):
        if way.id not in self.needed:
            return
        ns = [n.ref for n in way.nodes]
        self.ways[way.id] = (ns, dict(way.tags))
        for p in way.nodes:
            self.coordinates[p.ref] = (
                (p.lon - ORIGIN[0]) * SCALE,
                (ORIGIN[1] - p.lat) * 111195,
            )


def add_bridges(data, assets, survey):
    catalog = {
        b["id"]: b for b in read(assets / "shanghai/bridges/bridges.json")["bridges"]
    }
    north = LineString(read(assets / "routes/north-suzhou/track.json")["points"])
    data["links"] = [r for r in data["links"] if r["id"] not in IDS]
    data["junctions"] = [
        group for group in data["junctions"] if not any(v["road"] in IDS for v in group)
    ]

    def endpoint(ref):
        return {"streetNode": ref}

    def ground_join(ref):
        return {
            "route": NORTH,
            "s": round(north.project(Point(survey.coordinates[ref])), 3),
            "streetNode": ref,
        }

    def path(way, start):
        ns = list(survey.ways[way][0])
        ns = ns[ns.index(start) :] if start != ns[-1] else ns[::-1]
        return [survey.coordinates[n] for n in ns]

    def mix(a, b, t):
        return np.asarray(a) * (1 - t) + np.asarray(b) * t

    for i, key in enumerate(IDS):
        spec = catalog[key]
        axis = spec["axis"]
        width = spec["carriagewayWidth"]
        deck = spec["profile"]
        points = []
        stations = []
        edge_offsets = []

        def append(p, offset=0):
            q = [round(float(k), 3) for k in p]
            if points and math.dist(points[-1], q) < 0.003:
                return
            stations.append(stations[-1] + math.dist(points[-1], q) if points else 0.0)
            points.append(q)
            edge_offsets.append(offset)

        def approach(west, east, at_north):
            # Both carriageways split at the signalised junction. The driving axis
            # meets the existing southwest/west OSM junction node. Symmetric roads
            # ease back to the deck median; asymmetric edge offsets preserve the
            # physical kerb positions while the control axis moves between them.
            west = LineString(west)
            east = LineString(east)
            for t in np.linspace(0, 1, math.ceil(west.length / 10) + 1):
                d = t * west.length
                w = np.asarray(west.interpolate(d).coords[0])
                e = np.asarray(east.interpolate(t, normalized=True).coords[0])
                mid = (w + e) * 0.5
                blend = smooth((d if at_north else west.length - d) / 62)
                p = mix(w, mid, blend)
                a = np.array(west.interpolate(max(0, d - 0.5)).coords[0])
                b = np.array(west.interpolate(min(west.length, d + 0.5)).coords[0])
                v = b - a
                v /= np.linalg.norm(v)
                shift = float(np.dot(mid - p, [-v[1], v[0]]))
                if not at_north or t < 1:
                    append(p, shift)

        if i == 0:
            start = endpoint(415517230)
            end = endpoint(1880146445)
            for p in path(41890583, 415517230):
                append(p)
            cross = LineString(points).project(Point(survey.coordinates[415517233]))
            north_cross = ground_join(415517233)
        elif i == 1:
            start = ground_join(105312637)
            end = endpoint(1880157381)
            for p in path(177594558, 105312637):
                append(p)
        else:
            start = endpoint(156347476)
            end = endpoint(156380673)
            approach(path(987437442, 156347476), path(1064799812, 621541448), True)
        append(axis[0])
        s0 = stations[-1]
        append(axis[-1])
        s1 = stations[-1]
        if i == 0:
            for p in path(144965772, 1584395323):
                append(p)
        elif i == 2:
            approach(path(40113020, 874298340), path(730661156, 874298388), False)
        length = stations[-1]
        heights = []

        def height_sample(s, y):
            at = round(s, 3)
            level = round(float(y), 4)
            if heights and abs(at - heights[-1][0]) < 0.002:
                heights[-1] = [at, level]
            else:
                heights.append([at, level])

        def ramp(a, b, ya, yb):
            if b - a < 0.003:
                return
            for s in np.linspace(a, b, math.ceil((b - a) / 3) + 1):
                height_sample(s, ya + (yb - ya) * smooth((s - a) / (b - a)))

        if i == 0:
            ramp(0, cross, 0.10, 0.45)
            ramp(cross, s0, 0.45, deck[0][1])
        else:
            ramp(0, s0, 0.45 if i == 1 else 0.10, deck[0][1])
        for t, y in deck:
            height_sample(s0 + (s1 - s0) * t / deck[-1][0], y)
        ramp(s1, length, deck[-1][1], 0.10)
        # Sections describe the full kerb-to-kerb asphalt. The slow lanes occupy
        # the shoulders of the motor-lane marking profile; sidewalks are separate.
        lanes = [(2, 0), (1, 1), (2, 2)][i]
        margins = [(2.65, 2.1), (2.65, 2.65), (3.35, 3.35)][i]
        banks = [(8.0, 9.7), (12.1, 12.8), (16.2, 16.2)][i]

        def pavement(s):
            edge = width
            if s < s0:
                edge = banks[0] + (width - banks[0]) * smooth(s / max(s0, 0.001))
            if s > s1:
                edge = width + (banks[1] - width) * smooth(
                    (s - s1) / max(length - s1, 0.001)
                )
            d = float(np.interp(s, stations, edge_offsets))
            margin_scale = smooth(
                (edge - banks[0] + 0.3) / max(width - banks[0] + 0.3, 0.3)
            )
            left = 0.22 + (margins[0] - 0.22) * margin_scale
            right = 0.22 + (margins[1] - 0.22) * margin_scale
            return [
                round(s, 3),
                round(d - edge / 2, 3),
                round(d + edge / 2, 3),
                *lanes,
                round(left, 3),
                round(right, 3),
                0,
            ]

        marks = np.unique(
            np.r_[0, s0, s1, length, stations, np.arange(0, length, 10.0)]
        )
        rows = [pavement(s) for s in marks if not s0 + 0.04 < s < s1 - 0.04]
        rows = [r for j, r in enumerate(rows) if not j or r[0] - rows[j - 1][0] > 0.002]
        ways = list(WAYS[i])
        bridgeways = spec["roadIds"]
        sections = [
            [0, "street", banks[0] / 2, sum(lanes)],
            [round(s0, 3), "bridge", width / 2, sum(lanes)],
        ]
        if length - s1 > 0.1:
            sections.append([round(s1, 3), "street", banks[1] / 2, sum(lanes)])
        name = spec["name"]
        north_name = ["乍浦路", "四川北路", "河南北路"][i]
        south_name = ["乍浦路", "四川中路", "河南中路"][i]
        stages = [[0, north_name], [round(s0, 3), name]]
        if length - s1 > 0.1:
            stages.append([round(s1, 3), south_name])
        link = {
            "id": key,
            "suzhouBridge": key,
            "name": name,
            "from": start,
            "to": end,
            "points": points,
            "stages": stages,
            "sections": sections,
            "length": round(length, 3),
            "bridgeSpan": [round(s0, 3), round(s1, 3)],
            "heights": heights,
            "sourceWayIds": ways,
            "source": "https://www.openstreetmap.org/way/" + str(bridgeways[0]),
            "carriageway": {
                "columns": [
                    "station",
                    "left",
                    "right",
                    "forward",
                    "opposing",
                    "leftMargin",
                    "rightMargin",
                    "flags",
                ],
                "rows": rows,
            },
            "accessNote": [
                "机动车北向南单行，双向自行车道分列两侧。封闭赛场可逆向驾驶，公共导航仅按机动车方向。",
                "双向行车，两侧保留非机动车道和独立人行道。",
                "两岸沿河道路从桥下穿过，车辆经天潼路、北京东路与桥面相接。行车道两侧保留慢车空间。",
            ][i],
        }
        if i == 0:
            link["navigationOneway"] = True
            data["junctions"].append(
                [
                    {"road": NORTH, "s": north_cross["s"]},
                    {"road": key, "s": round(cross, 3)},
                ]
            )
        if i == 2:
            link["opposingWayIds"] = ways
            # The east carriageway intersects both cross streets at its own node.
            # On the south bank the service roads also separate from the ramps
            # just inside the junction. Neither riverside underpass shares a node.
            centerline = LineString(points)
            link["laneAccess"] = []
            for ref in (621541448, 599408887, 874300953, 874300841):
                x, z = survey.coordinates[ref]
                s = centerline.project(Point(x, z))
                p = np.asarray(centerline.interpolate(s).coords[0])
                tangent = np.array(
                    centerline.interpolate(min(length, s + 1)).coords[0]
                ) - np.array(centerline.interpolate(max(0, s - 1)).coords[0])
                tangent /= np.linalg.norm(tangent)
                offset = float(np.dot([x - p[0], z - p[1]], [-tangent[1], tangent[0]]))
                link["laneAccess"].append(
                    {"node": ref, "s": round(s, 3), "offset": round(offset, 3)}
                )
        for (sa, ya), (sb, yb) in zip(heights, heights[1:]):
            if not 0 < sb - sa or abs(yb - ya) / (sb - sa) > 0.0721:
                raise ValueError(f"{key} grade at {sa} exceeds game limit")
        data["links"].append(link)
    for title, url in SOURCES:
        if not any(row["url"] == url for row in data["sources"]):
            data["sources"].append({"title": title, "url": url})
    return data


def add_street_ports(data, bridges, *, missing_optional=None):
    # The older local-N IDs are also used in saved drives. Attach the new deck
    # routes to existing OSM intersections without rebuilding or renumbering them.
    nodes = {n[2]: i for i, n in enumerate(data["nodes"])}
    old_main = data["main"]
    data["ports"] = [p for p in data["ports"] if old_main[p[1]] not in IDS]
    data["lanePorts"] = [
        p for p in data.get("lanePorts", []) if old_main[p[1]] not in IDS
    ]
    for link in bridges:
        key = link["id"]
        if key not in IDS:
            continue
        if key not in old_main:
            old_main.append(key)
        for field, station in [("from", 0), ("to", link["length"])]:
            ref = link[field]["streetNode"]
            index = nodes.get(ref)
            if index is None:
                raise ValueError(f"{key} lacks its OSM surface street junction {ref}")
            xy = data["nodes"][index]
            p = link["points"][0 if field == "from" else -1]
            gap = math.hypot(xy[0] / 10 - p[0], xy[1] / 10 - p[1])
            y = link["heights"][0 if field == "from" else -1][1]
            if gap > 0.2:
                raise ValueError(
                    f"{key} endpoint is {gap:.2f} m from its surface street"
                )
            data["ports"].append(
                [
                    index,
                    old_main.index(key),
                    round(station * 10),
                    round(y * 100),
                    round(gap * 100),
                ]
            )
        for gate in link.get("laneAccess", []):
            ref = gate["node"]
            # A fresh scenery-derived candidate graph can lack a published side
            # street. The main bridge abutments above remain required. A scoped
            # merge retains the older graph's valid lane gateway and edge ID.
            if missing_optional is not None and ref not in nodes:
                missing_optional.append([key,ref])
                continue
            s = gate["s"]
            y = np.interp(s, *zip(*link["heights"]))
            data["lanePorts"].append(
                [
                    nodes[ref],
                    old_main.index(key),
                    round(s * 10),
                    round(y * 100),
                    round(gate["offset"] * 10),
                ]
            )
    return data


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pbf", type=Path, required=True)
    parser.add_argument("--assets", type=Path, default=ROOT / "dist/assets")
    args = parser.parse_args()
    survey = Survey()
    survey.apply_file(str(args.pbf), locations=True)
    city = args.assets / "city-world/network.json"
    local = args.assets / "local-streets/network.json"
    network = add_bridges(read(city), args.assets, survey)
    streets = add_street_ports(read(local), network["links"])
    write(city, network)
    write(local, streets)
