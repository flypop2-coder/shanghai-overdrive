"""Coverage for the public approaches to the Fengxian campus at 3098 Wahong Highway.

These kilometre-scale control points select scenery and navigation coverage only.
All driven roads, including the two directional carriageways, keep their OSM geometry.
"""
import json
from pathlib import Path
from shapely import union_all
from shapely.geometry import LineString, box

SURVEY = json.loads((Path(__file__).parent / "surveys/fengxian-campus-approach.json").read_text())
GRADED_BRIDGES = set(SURVEY["bridgeWays"])


def school_approach():
    # West gate, Wahong, Chuannanfeng, Tuanqing and Nanlu highways, continuing
    # beyond the existing signed road junction so that both directions connect.
    north = LineString([
        (18354, 33330), (18240, 32590), (20200, 31830), (21600, 31250),
        (23580, 30710), (25065, 30124), (27075, 31451),
    ])
    # The northern road crosses elevated structures. Keep the second, at-grade
    # itinerary through Situan and the Pingzhuang East / Pengping road junctions.
    south = LineString([
        (18354, 33330), (18240, 32590), (20887, 31725), (21420, 32284),
        (21800, 35170), (24457, 35181), (28180, 35210), (28670, 32651),
    ])
    # Datuan and Dachuan roads connect toward central Pudong without the much
    # longer coastal detour through Lingang and the old Dishui Lake race route.
    pudong = LineString([
        (23930, 30630), (24870, 30140), (23455, 28743), (24290, 26580),
        (22450, 26360), (22290, 24517), (22324, 22593),
    ])
    district = north.union(south).union(pudong).buffer(1700, quad_segs=4)
    # Fenglian Road / Xinfeng Highway, then Kangxin and Jinke roads to Zhangjiang.
    central = LineString([
        (18354, 33330), (17778, 31953), (17416, 31769), (17453, 31573),
        (16699, 31259), (16738, 30987), (14790, 30990), (14403, 30480),
        (13856, 30280), (13705, 28501), (14021, 25852), (14013, 23711),
        (12221, 15290), (12215, 13655), (11443, 12011), (10147, 7356),
        (10224, 6868), (9763, 5756), (9513, 2174),
    ])
    # Tuanqing Highway provides a continuous public arterial west of Wahong.
    tuanqing = LineString([
        (18354, 33330), (17767, 31951), (16017, 33130), (14504, 33267),
        (13386, 33171), (13890, 30838), (13856, 30280),
    ])
    # Dongda and Liufeng highways connect both carriageways to central Pudong.
    # Each line follows a signed approach; the membership buffer only chooses map coverage.
    pudong_main = LineString([
        (24283,26568), (19150,26458), (18529,20803), (14645,21550),
        (14315,19764), (13224,19903), (12215,13655),
    ])
    shenjiang = LineString([
        (24529,30390), (25815,26483), (19138,26474), (18515,20816),
        (14630,21565), (13859,18709), (13377,12758), (12247,9429),
        (10790,9553), (9713,5536),
    ])
    links = central.union(tuanqing).union(pudong_main).union(shenjiang)
    return district.union(links.buffer(450, quad_segs=4))


def visible_campus_water(water, roads):
    """Keep the canal visible up to the bridge edge at photographically checked crossings."""
    if water.is_empty:
        return water
    masks = []
    for crossing in SURVEY["coveredWater"]:
        x, z = crossing["center"]
        radius = crossing["radius"]
        bounds = box(x-radius, z-radius, x+radius, z+radius)
        if not bounds.intersects(water):
            continue
        footprints = []
        for _, width, points, layer, style, way in roads:
            if way in crossing["ways"] and not layer and not style:
                strip = LineString(points).buffer(width/2 + 1.0, cap_style="square")
                cut = strip.intersection(bounds)
                if not cut.is_empty:
                    footprints.append(cut)
        if footprints:
            # The central reservation is dry on the divided Tuanqing and Kangxin decks.
            masks.append(union_all(footprints).convex_hull)
    return water.difference(union_all(masks)) if masks else water
