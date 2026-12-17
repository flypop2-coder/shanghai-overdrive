"""Compile curb-to-curb driving envelopes on the existing Xintiandi race reference line.

python build_xintiandi_cross_sections.py ASSETS [ROAD_FRAMES] SHANGHAI_PBF OUTPUT
Python dependencies: pyosmium, shapely 2, numpy.
The imagery itself is not a game asset. The measured observations below are rounded
interpretations of cross-road checks in the public Shanghai 2024 aerial map, with
larger uncertainty where awnings, roadside trees or towers conceal a kerb.
"""

import argparse
import bisect
import json
import math
from pathlib import Path

import numpy as np
import osmium
from shapely.geometry import LineString, Point

METRES_Y = 111195
METRES_X = METRES_Y * math.cos(math.radians(31.226))
OFFICIAL = "https://shanghai.tianditu.gov.cn/map/views/theme.html"
AERIAL = "https://map4.shanghai-map.net/arcgis/rest/services/shyx2024/MapServer"
HIST_NJ = "https://data.library.sh.cn/entity/road/o4djhtmu08plgpn8"
HIST_SM = "https://data.library.sh.cn/entity/road/55bfdji20k64lldu"
MADANG_FIELD = "https://m.thepaper.cn/newsDetail_forward_25624663"
MADANG_PHOTO = "https://commons.wikimedia.org/wiki/File:S8E-0046_at_Madang_Rd,_Zizhong_Rd_(20250610164309).jpg"
NANJING_PHOTO = (
    "https://commons.wikimedia.org/wiki/File:20260209_S5A-2016_on_West_Nanjing_Road.jpg"
)
NANJING_JUNCTION = "https://commons.wikimedia.org/wiki/File:201907_Intersection_of_Nanjing_Road_W_and_Shaanxi_Road_N.jpg"
SHIMEN_TRAFFIC = "https://www.jingan.gov.cn/BigFileUpLoadStorage/temp/2023-03-16/f2ac64ac-c58c-4ab2-8ecc-738ceba72d4f/%E9%9D%99%E5%BA%9C%E7%9D%A3%E5%A4%8D%5B2022%5D13%E5%8F%B7.pdf"
# Signed left/right offset relative to WGS84 way, positive to the driver's right.
# These are representative projected *motor-carriageway* edges. Separate cycle
# tracks outside planters / raised separators do not extend the driving bounds.
# Tag: v = visible/evaluated, p = partly obscured and estimated, i = interpolation.
OBSERVATIONS = [
    (0, -4.4, 4.6, "p"),
    (44, -4.1, 4.7, "v"),
    (109, -4, 4.5, "v"),
    (198, -4.5, 4.5, "p"),
    (270, -4.5, 4.1, "p"),
    (325, -4.6, 4.5, "p"),
    (366, -4.9, 4.4, "p"),
    (443, -4.8, 4.6, "i"),
    (482, -5.1, 4.7, "p"),
    (509.1, -6.7, 7.1, "p"),
    (581, -8.5, 8.6, "p"),
    (686, -8.2, 8.5, "p"),
    (777, -7.8, 8.3, "i"),
    (882, -8.2, 8.9, "p"),
    (900, -8.3, 9.2, "p"),
    (999, -8.2, 8.8, "i"),
    (1125, -8.2, 8.4, "p"),
    (1228, -8.1, 8.5, "i"),
    (1320, -8, 8.5, "p"),
    (1375, -7.8, 8.3, "i"),
    (1453, -7.3, 7, "p"),
    (1502.6, -7.5, 7.5, "p"),
    (1563, -6.3, 7.4, "p"),
    (1672, -6.9, 7.1, "p"),
    (1813, -6.3, 7, "p"),
    (1967, -7.9, 7.6, "v"),
    (2074.4, -6.9, 7.8, "p"),
    (2120, -7.9, 8, "v"),
    (2183, -6.6, 7.7, "p"),
    (2216.7, -8.5, 9, "p"),
    (2287, -8.5, 9.1, "p"),
    (2345, -8.7, 9.4, "v"),
    (2376.5, -8.7, 9.7, "p"),
    (2407, -8.6, 9.3, "p"),
    (2484, -8.4, 9.6, "v"),
    (2626, -8.3, 9.4, "v"),
    (2750, -8.7, 9.8, "v"),
    (2808.3, -9, 9.7, "p"),
    (2837, -9.4, 9.6, "v"),
    (2876.6, -7.4, 7.7, "p"),
    (2941, -7.1, 7.6, "p"),
    (3060, -7.4, 7.5, "i"),
    (3175, -7.1, 7.5, "p"),
    (3251, -7, 7.5, "i"),
    (3355, -7.8, 8.4, "v"),
    (3463, -7.6, 7.9, "p"),
    (3580, -7.4, 7.8, "p"),
    (3730, -8.4, 8.1, "p"),
    (3835, -8.8, 8.7, "v"),
    (3954, -9, 8.6, "v"),
    (4085, -8.9, 7.7, "p"),
    (4230, -8.3, 8, "i"),
    (4369, -8.7, 7.9, "p"),
    (4479, -8.7, 8.5, "i"),
    (4585, -9.3, 8.5, "p"),
    (4679, -8.7, 9.3, "p"),
    (4762.6, -8.7, 9, "p"),
]
# Lanes and margins inside the driveable asphalt. Where a separated cycle track
# is mapped, its physical strip is specified separately so it cannot become an
# additional motor lane. Narrow paint-only cycle lanes are inside the edge and
# reserve their margin. All margin dimensions are approximate.
SOURCES = [
    (
        "马当路 · 自忠路—太仓路",
        1,
        1,
        0.35,
        0.35,
        20,
        "2025年自忠路口现场照片有对向公交与小客车，自忠路至太仓路现场调查记载两侧独立马蹄石非机动车道。三段OSM轴均未给出路宽。",
        [MADANG_PHOTO, MADANG_FIELD],
    ),
    (
        "马当路 · 太仓路—淮海中路",
        1,
        1,
        0.35,
        0.35,
        16,
        "延续双向支路断面，根据航空图的车行边界估算。太仓路以北未核实弹格路铺装。",
        [MADANG_PHOTO],
    ),
    (
        "淮海中路",
        2,
        2,
        0.35,
        0.35,
        16,
        "沿线OSM仅标2条，未注明oneway，且多段注明interpolation；结合该段影像、双向商业干路断面估计为每向2道。马当路至瑞金一路的OSM均标禁止非机动车。按2026影像横向复核路缘，使用2019少叶期与2024影像对照，树下及楼影遮挡段为估计值。",
        ["https://map4.shanghai-map.net/arcgis/rest/services/shyx2026/MapServer", AERIAL, "https://commons.wikimedia.org/wiki/File:Crossroads_of_Chongqing_Middle_Road_and_Huaihai_Middle_Road_2.jpg"],
    ),
    (
        "瑞金一路",
        4,
        0,
        0.35,
        0.35,
        21,
        "OSM标单向4道，西侧另有物理分隔非机动车道。2024、2026年上海正射影像并参照2019年少叶期影像复核；淮海中路到长乐路之间楼体与树冠投影遮挡局部路缘，遮挡段按前后路缘插值。",
        [AERIAL, "https://map4.shanghai-map.net/arcgis/rest/services/shyx2026/MapServer", "https://www.openstreetmap.org/way/47225638", "https://up.caup.net/pdf/shanghai-jiedao-daoze.pdf#page=51", "https://commons.wikimedia.org/wiki/File:Ruijin_No.1_Road.jpg"],
    ),
    (
        "石门一路 · 延安中路口、南段",
        3,
        0,
        0.35,
        0.35,
        17,
        "按OSM逐段北行单向3道；市级道路组织和静安区答复交叉核对。",
        [HIST_SM, SHIMEN_TRAFFIC],
    ),
    (
        "石门一路 · 漆线非机动车带",
        3,
        0,
        1.7,
        0.35,
        21,
        "OSM标北行单向3道、左边逆向非机动车带，边带宽按影像估计。",
        [SHIMEN_TRAFFIC],
    ),
    (
        "石门一路 · 西侧分隔非机动车道",
        5,
        0,
        0.35,
        0.35,
        21,
        "OSM标北行单向5道、左侧另设逆向非机动车道。道路更新后的标记优先于1998年志书。",
        [HIST_SM, SHIMEN_TRAFFIC],
    ),
    (
        "石门一路 · 局部右侧非机动车带",
        5,
        0,
        0.35,
        1.55,
        21,
        "OSM标北行5道；左侧分隔逆向自行车道，右侧另有同向漆线车道，宽为估计。",
        [SHIMEN_TRAFFIC],
    ),
    (
        "石门一路 · 南京西路路口",
        5,
        0,
        1.7,
        0.35,
        21,
        "OSM标北行单向5道、左侧逆向漆线非机动车带，按面积估测铺装边缘。",
        [SHIMEN_TRAFFIC],
    ),
    (
        "南京西路",
        2,
        2,
        0.35,
        0.35,
        16,
        "《上海地名志》区分车行道12.9–20.5米与红线全宽16–66.5米。结合2024航空影像、现场照片及无轨电车架空线街段核验。分向车道数为代表断面估计，局部导向车道仍会变化。",
        [HIST_NJ, NANJING_PHOTO, NANJING_JUNCTION],
    ),
]


def source_index(t, s):
    name = t["name"]
    if name == "马当路":
        return 0 if s < 325 else 1
    if name == "淮海中路":
        return 2
    if name == "瑞金一路":
        return 3
    if name == "南京西路":
        return 9
    if t.get("lanes") == "3":
        return 5 if t.get("cycleway:left") == "lane" else 4
    if t.get("cycleway:right") == "lane":
        return 7
    if t.get("cycleway:left") == "lane":
        return 8
    return 6


def read_ways(path, wanted):
    ways = {}

    class Scan(osmium.SimpleHandler):
        def way(self, way):
            if way.id not in wanted:
                return
            points = [((n.lon - 121.496) * METRES_X, (31.226 - n.lat) * METRES_Y)
                      for n in way.nodes if n.location.valid()]
            if len(points) > 1:
                ways[way.id] = (dict(way.tags), LineString(points))

    Scan().apply_file(str(path), locations=True)
    if len(ways) != len(wanted):
        raise ValueError("Missing one or more recorded route ways")
    return ways


def build(track, ways):
    path = LineString(track["points"])
    onsets = []
    for wid in track["osmWays"]:
        t, g = ways[wid]
        sd = sorted(path.project(Point(pt)) for pt in g.coords)
        onsets.append((round(sd[0], 1), wid, source_index(t, sd[0] + 1)))
    onsets.sort()
    # Offsets are referenced to the smoothed racing line when the orthophoto
    # is read. A mapped roof outline is not a curb observation.
    obs = np.asarray([v[:3] for v in OBSERVATIONS])
    stations = sorted({round(path.length, 1)} | {s for s, _, _ in onsets}
                      | {s for s, *_ in OBSERVATIONS})
    starts = [row[0] for row in onsets]
    rows = []
    for s in stations:
        idx = onsets[max(0, bisect.bisect_right(starts, s) - 1)][2]
        label, fwd, opp, lm, rm, flags, _, _ = SOURCES[idx]
        rows.append(
            [
                float(round(s, 1)),
                round(float(np.interp(s, obs[:, 0], obs[:, 1])), 2),
                round(float(np.interp(s, obs[:, 0], obs[:, 2])), 2),
                fwd,
                opp,
                lm,
                rm,
                flags,
                idx,
            ]
        )
    all_sources = []
    for ix, (title, _, _, _, _, _, basis, links) in enumerate(SOURCES):
        all_sources.append(
            {
                "road": title,
                "wayIds": [wid for s, wid, idx in onsets if idx == ix],
                "basis": basis,
                "links": links,
                "widthMethod": "上海航空影像沿路法向取两侧机动车硬边，遮挡处在相邻断面间内插。",
            }
        )
    sidebands = [
        [0, 325, "left", "cycle-track", 2.2, "stone-setts", -1],
        [0, 325, "right", "cycle-track", 2.2, "stone-setts", 1],
        [1502.6, 2074.4, "left", "cycle-track", 2.1, "asphalt", 0],
        [2100.2, 2216.7, "left", "cycle-lane", 1.7, "asphalt", -1],
        [2216.7, 2808.3, "left", "cycle-track", 2.3, "asphalt", -1],
        [2376.5, 2407, "right", "cycle-lane", 1.55, "asphalt", 1],
        [2808.3, 2876.6, "left", "cycle-lane", 1.7, "asphalt", -1],
    ]
    return {
        "version": 1,
        "route": "xintiandi-jingan",
        "columns": [
            "s",
            "left",
            "right",
            "forwardLanes",
            "opposingLanes",
            "leftMargin",
            "rightMargin",
            "flags",
            "sourceIndex",
        ],
        "rows": rows,
        "sources": all_sources,
        "sideBands": sidebands,
        "observations": OBSERVATIONS,
        "osmWayStarts": [[s, wid] for s, wid, _ in onsets],
        "provenance": {
            "orthophoto": "天地图·上海，上海市测绘院，2024上海航空影像（CGCS2000，18级）；仅发布断面数值。",
            "portal": OFFICIAL,
            "service": AERIAL,
            "osm": "https://www.openstreetmap.org/copyright",
            "extract": "https://download.openstreetmap.fr/extracts/asia/china/shanghai.osm.pbf",
            "osmDate": "2026-11-29",
            "method": "路宽至机动车硬边，实物分隔的非机动车道及人行道另列。OSM中心线双向道路不会将一个方向的车道数当作整幅路宽。边带、历史路段局部车道配置与阴影/树冠遮挡处估算。v为可辨边缘的代表断面，p为部分边界估计，i为树影遮挡的插值或相邻断面估算。图上像素约0.51×0.60米，非竣工测量。",
            "curbReview": {
                "orthophoto": "https://map4.shanghai-map.net/arcgis/rest/services/shyx2026/MapServer",
                "comparison": [AERIAL, "https://map4.shanghai-map.net/arcgis/rest/services/shyx2019/MapServer"],
                "uncertaintyMetres": 1.5,
                "method": "淮海中路、瑞金一路以各年份地面路缘交叉复核。未见地面边界处按临近断面内插，楼顶、遮阳棚和树冠投影不作为车道硬边。",
            },
            "lateralConvention": "Course.at 正向向右，左右边距为有符号米；横断面位置线性插值，车道数/标志在相应way起点切换。",
            "sideBandColumns": [
                "from",
                "to",
                "side",
                "type",
                "nominalWidth",
                "surface",
                "directionRelativeToRace",
            ],
            "flags": {
                "1": "one-way motor traffic",
                "2": "confirmed divided carriageway",
                "4": "bicycle facility on one/both sides",
                "8": "parking strip",
                "16": "lane or margin dimensions estimated",
            },
        },
    }


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("assets", type=Path)
    p.add_argument("frames", nargs="?", type=Path, help="Legacy frame-file argument; survey offsets already use the race reference line.")
    p.add_argument("pbf", type=Path)
    p.add_argument("output", type=Path)
    args = p.parse_args()
    track = json.loads((args.assets / "routes/xintiandi-jingan/track.json").read_text())
    data = build(track, read_ways(args.pbf, set(track["osmWays"])))
    args.output.write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"
    )
    print(
        len(data["rows"]),
        "rows;",
        len(data["observations"]),
        "width anchors",
    )
