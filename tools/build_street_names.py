"""Build Chinese road names by game centreline station from the Shanghai OSM extract.

Requires Python 3.10+, osmium, Shapely 2 and NumPy. From the project root:
  python tools/build_street_names.py --pbf /path/to/shanghai-20261129.osm.pbf

Use the same source ways and projection as the game's city network. The run starts
are metres along the original course points, as consumed by Course and CityDriveCourse.
"""

import argparse
import json
import math
import re
from itertools import pairwise
from pathlib import Path

import numpy as np
import osmium
import shapely
from shapely import STRtree

ORIGIN = (121.496, 31.226)
EAST_SCALE = 111195 * math.cos(math.radians(ORIGIN[1]))
FIA_MAP = (
    "https://www.fia.com/system/files/decision-document/2026_chinese_grand_prix_-_"
    "competition_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_"
    "battery_containment_area_and_red_zone.pdf"
)
SOURCES = [
    (
        "OpenStreetMap 贡献者 · 道路名称、公路编号、桥隧名称与分层，ODbL 1.0",
        "https://www.openstreetmap.org/copyright",
    ),
    (
        "OpenStreetMap France · 上海道路提取",
        "https://download.openstreetmap.fr/extracts/asia/china/shanghai.osm.pbf",
    ),
    ("上海市交通委员会 · 快速路、高速公路及隧道管辖路段", "https://jtw.sh.gov.cn/gxqy/index.html"),
    ("上海机场集团 · 航站楼出发层落客平台", "https://www.avinex.com/jyta/info_itemid_40525.html"),
    ("国际汽联 · 上海国际赛车场赛道与维修区图", FIA_MAP),
    (
        "上海市公安局交通提示 · 安辰路、安晓路与伊宁路的相对位置",
        "https://api.eshimin.com/cms/f/view-f6de6bbaea154d3c8ecdb07623bb59eb-093f280f9b3148f28919135a136f1a04.html",
    ),
    (
        "上海市交通委员会 · 嘉定开放测试道路名录（安辰路、安晓路）",
        "https://jtw.sh.gov.cn/cmsres/12/1287c1b362804e6db18f420ab5e4373f/3e51826a2278a36b76ecb29ed2e71ae1.pdf#page=34",
    ),
]

# A ramp without a posted street name is identified by the roads it serves.
# Keys are the first *travelled* OSM edge in a contiguous unnamed ramp, not a
# neighbouring street. An exit number by itself is not a street or highway ref.
RAMP_STARTS = {
    604428829: "南浦大桥 · 浦西引桥匝道",
    48687162: "南浦大桥 · 浦东引桥匝道",
    9175666: "延安高架路 · 虹许路下匝道",
    69970436: "虹许路 · 吴中路掉头通道",
    162259810: "中环路 · 虹许路上匝道",
    1288467714: "S2 沪芦高速 · 申港大道匝道",
    411050836: "S2 沪芦高速 · 迪士尼大道匝道",
    515126303: "延安高架路 · 延安中路上匝道",
    178489251: "延安高架路 · 延安东路上匝道",
    1100626089: "延安高架路 · 延安西路上匝道",
    93850758: "外环沪青平立交匝道",
    71232100: "内环高架路 · 龙阳路匝道",
    48687400: "龙阳路至杨高南路匝道",
    1232104116: "S20 外环高速 · 杨高南路匝道",
    10300909: "环东二大道立交 · S2 匝道",
    411046877: "S2 沪芦高速 · 度假区匝道",
    10560358: "环东二大道立交 · S1 匝道",
    303193666: "S1 迎宾高速 · 南六公路匝道",
    40972019: "中环路 · 真北路立交8号匝道",
    71292380: "外环沪宁立交匝道",
    340548321: "S20 外环高速 · 沪翔高速匝道",
    670946951: "S6 沪翔高速 · 惠平路匝道",
}

# Mapped but unnamed ground-level segments. At a junction the label describes
# the physical connection. Generic labels make no claim about an unsurveyed name.
SUPPLEMENT = {
    178487028: "中山东一路与中山东二路交界",
    178583696: "河南中路与河南南路交界",
    519896784: "申迪西路与申迪南路连接道",
    1293580553: "惠平路口连接道",
    1299955986: "未标名支路 · 胜辛南路口",
    1299955984: "未标名支路 · 胜辛南路口",
    157423075: "上海赛车场 · 围场入口通道",
}
# Both branches meet the divided ground carriageway at Fengyang Rd and Nanjing W Rd.
SUPPLEMENT.update(dict.fromkeys((1068434171, 521704034, 1211151637), "成都北路"))
# The police access map places this road east of the metro station, distinct
# from the mapped Anxiao Road west of it. It connects Baoan Hwy and Yining Rd.
SUPPLEMENT.update(
    dict.fromkeys((339306303, 339306292, 339306314, 339306298, 339306184, 339306307, 339306327), "安辰路")
)
# The three unsigned, contiguous deck pieces link the two explicitly named
# sections of Xupu Bridge across the Huangpu on the same S20 inner carriageway.
XUPU_DECK = {47045391, 1204705395, 1204705394}


def load_tracks(assets):
    def read(path):
        return json.loads(path.read_text())

    catalog = read(assets / "routes/catalog.json")
    roads = {}
    for entry in catalog:
        key = entry["id"]
        root = assets if key == "bund-lujiazui" else assets / "routes" / key
        roads[key] = read(root / "track.json")
    network = read(assets / "city-world/network.json")
    roads.update((entry["id"], entry) for entry in network["links"])
    return roads


def source_ids(track):
    return track.get("sourceWayIds", track.get("osmWays", []))


class SourceWays(osmium.SimpleHandler):
    def __init__(self, wanted):
        super().__init__()
        self.wanted = wanted
        self.ways = {}

    def way(self, way):
        if way.id not in self.wanted:
            return
        xy = np.asarray(
            [((node.lon - ORIGIN[0]) * EAST_SCALE, (ORIGIN[1] - node.lat) * 111195) for node in way.nodes]
        )
        self.ways[way.id] = xy, dict(way.tags)


def surveyed_way_runs(track, ways):
    """Match only this driveable route's actual ways; spatial neighbours cannot steal a name."""
    points = np.asarray(track["points"], dtype=float)
    segments = np.diff(points, axis=0)
    lengths = np.linalg.norm(segments, axis=1)
    used = lengths > 0.001
    origins, segments, lengths = points[:-1][used], segments[used], lengths[used]
    offsets = np.r_[0.0, np.cumsum(lengths)]
    edge_coordinates, edge_ids = [], []
    for way_id in source_ids(track):
        way_points = ways[way_id][0]
        edges = np.stack((way_points[:-1], way_points[1:]), axis=1)
        edge_coordinates.extend(edges)
        edge_ids.extend([way_id] * len(edges))
    geometry = np.array(edge_coordinates)
    edge_delta = geometry[:, 1] - geometry[:, 0]
    edge_lengths = np.linalg.norm(edge_delta, axis=1)
    valid = edge_lengths > 0.001
    geometry, edge_lengths = geometry[valid], edge_lengths[valid]
    edge_ids = np.array(edge_ids)[valid]
    edge_vectors = edge_delta[valid] / edge_lengths[:, None]
    index = STRtree(shapely.linestrings(geometry))

    # Subdivide original edges separately. Actual vertices (including street
    # changes at an intersection) remain exact interval boundaries.
    counts = np.maximum(1, np.ceil(lengths).astype(int))
    step = np.repeat(lengths / counts, counts)
    spans = np.repeat(np.arange(len(lengths)), counts)
    first_sample = np.repeat(np.r_[0, np.cumsum(counts[:-1])], counts)
    local = (np.arange(len(step)) - first_sample + 0.5) * step
    directions = (segments / lengths[:, None])[spans]
    centres = origins[spans] + directions * local[:, None]
    stations = offsets[spans] + local - step / 2
    matched = np.empty(len(stations), dtype=np.int64)
    maximum_gap = 0.0
    for start in range(0, len(stations), 8000):
        samples = centres[start : start + 8000]
        headings = directions[start : start + 8000]
        sample, edge = index.query(shapely.points(samples), predicate="dwithin", distance=12)
        if len(np.unique(sample)) != len(samples):
            raise ValueError(f"No cited OSM way near game station {stations[start]:.0f}")
        delta = samples[sample] - geometry[edge, 0]
        t = np.clip(np.sum(delta * edge_vectors[edge], axis=1), 0, edge_lengths[edge])
        gaps = np.linalg.norm(delta - edge_vectors[edge] * t[:, None], axis=1)
        alignment = np.abs(np.sum(headings[sample] * edge_vectors[edge], axis=1))
        # Resolve self crossings using the bearing of the actual travelling edge.
        cost = gaps + 5 * (1 - np.minimum(1.0, alignment))
        order = np.lexsort((edge, cost, sample))
        closest = order[np.r_[True, np.diff(sample[order]) != 0]]
        matched[start : start + len(samples)] = edge_ids[edge[closest]]
        maximum_gap = max(maximum_gap, float(np.max(gaps[closest])))
    changes = np.flatnonzero(np.r_[True, np.diff(matched) != 0])
    runs = [(round(float(stations[i]), 2), int(matched[i])) for i in changes]
    return runs, maximum_gap


def street_name(tags):
    return tags.get("name:zh-Hans") or tags.get("name:zh") or tags.get("name") or ""


def highway_name(tags, name):
    # Numbered highway routes; a bare numeric exit label is a different tag convention.
    refs = re.findall(r"[GSXY]\d+[A-Z]?", tags.get("ref", ""))
    if name == "外环高速" and "S20" in refs:
        refs = ["S20", *(r for r in refs if r != "S20")]
    return "/".join(refs) + " " + name if refs else name


def physical_name(road, way_id, tags):
    name = street_name(tags)
    if not name:
        if way_id in SUPPLEMENT:
            return SUPPLEMENT[way_id]
        if road == "circuit-pitlane":
            return "上海国际赛车场 · 维修区通道"
        if road == "jiading-pit" and tags["highway"] == "service":
            return "上海赛车场 · 围场地道" if tags.get("tunnel") == "yes" else "上海赛车场 · 围场通道"
        return "未标名道路"
    if road == "pudong-airport" and name.startswith("1号航站楼"):
        return "浦东机场T1出发层车道" if "出发" in name else "浦东机场T1进场高架"
    if name == "临港大道北":
        name = "临港大道北路"
    if way_id == 47313768:
        return "浦东南路 · 张杨路下立交"
    if road == "yanan-central" and "地道" in name:
        return name if name.startswith("中环") else "中环路 · " + name
    label = highway_name(tags, name)
    structure = tags.get("tunnel:name") or tags.get("bridge:name")
    if way_id in XUPU_DECK:
        structure = "徐浦大桥"
    if structure and structure != name:
        label += " · " + re.sub(r"^[GSXY]\d+\s+", "", structure)
    return label


def labels_for(road, track, runs, ways):
    if road == "shanghai-circuit":
        return [[s, "上海国际赛车场 · " + title.split(" · ")[0]] for s, title in track["stages"]]
    rows = []
    ramp = None
    for station, way_id in runs:
        tags = ways[way_id][1]
        if tags["highway"].endswith("_link") and not street_name(tags):
            if ramp is None:
                ramp = RAMP_STARTS.get(way_id, "未标名匝道")
            label = ramp
            if way_id == 604428829 and tags.get("tunnel") == "yes":
                label = "中山南路地道 · 南浦大桥接线"
        else:
            ramp = None
            label = physical_name(road, way_id, tags)
        if not rows or rows[-1][1] != label:
            rows.append([station, label])
    return rows


def build(assets, pbf):
    tracks = load_tracks(assets)
    survey = SourceWays({way for track in tracks.values() for way in source_ids(track)})
    survey.apply_file(str(pbf), locations=True, idx="flex_mem")
    missing = survey.wanted - survey.ways.keys()
    if missing:
        raise ValueError(f"Missing cited OSM ways: {sorted(missing)}")
    with osmium.io.Reader(str(pbf)) as reader:
        timestamp = reader.header().get("osmosis_replication_timestamp")
    grouped = {}
    for road, track in tracks.items():
        if track.get("suzhouBridge") or track.get("modelDeck"):
            # The playable axis lies between the mapped carriageways. Its
            # surveyed abutment stations delimit the signed bridge name.
            grouped[road] = track["stages"]
            continue
        runs, gap = surveyed_way_runs(track, survey.ways)
        if gap > 4:
            raise ValueError(f"{road}: {gap:.2f} m gap; check projection or updated survey")
        rows = labels_for(road, track, runs, survey.ways)
        if not rows or rows[0][0] != 0 or any(a[0] >= b[0] for a, b in pairwise(rows)):
            raise ValueError(f"{road}: discontinuous station ranges")
        print(f"{road}: {len(runs)} way intervals, {len(rows)} names, maximum offset {gap:.3f} m")
        grouped[road] = rows
    return {
        "roads": grouped,
        "sources": [{"title": title, "url": url} for title, url in SOURCES],
        "sourceTime": timestamp,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pbf", required=True, type=Path)
    parser.add_argument("--assets", default=Path("dist/assets"), type=Path)
    parser.add_argument("--output", default=Path("dist/assets/street-map/street-names.json"), type=Path)
    args = parser.parse_args()
    result = build(args.assets, args.pbf)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, separators=(",", ":"), ensure_ascii=False) + "\n")
