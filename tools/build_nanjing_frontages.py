"""Audit first visible building walls on Shanghai's Nanjing Road pedestrian street.

Run from the repository root with shapely and osmium:
  python tools/build_nanjing_frontages.py /path/to/shanghai.osm.pbf
Uses the same X/Z metre projection and baked city footprints as the renderer.
"""
import argparse
import json
import math
from collections import defaultdict
from pathlib import Path

import osmium
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import linemerge
from shapely.strtree import STRtree

ASSETS = Path("dist/assets")
OUTPUT = Path("tools/surveys/nanjing-frontages.json")
CROSS_SECTION = .5
SOURCES = {
    "osm": "https://www.openstreetmap.org/copyright",
    "extract": "https://download.openstreetmap.fr/extracts/asia/china/shanghai.osm.pbf",
    "scope": "https://www.shanghai.gov.cn/gwk/search/content/4d4d52f387ea43909221b0f7c82dbfe9",
    "shimaoStructure": "https://pubs.cstam.org.cn/data/article/eeed/preview/pdf/dzgcygczd200404018.pdf",
    "shimaoTower": "https://www.skyscrapercenter.com/building/shimao-international-plaza/370",
    "shimaoPlaza": "https://www.shimaoco.com/business.aspx?id=442&type=12",
    "centuryNorth": "https://www.thepaper.cn/newsDetail_forward_25926333",
    "centuryBuilder": "https://finance.sina.com.cn/jjxw/2024-01-11/doc-inacciwf6304889.shtml",
    "pharmacyDesign": "https://www.archina.com/index.php?a=show&g=works&id=14657&m=index",
    "pharmacy2025": "https://www.gzw.sh.gov.cn/shgzw_zxzx_gqdt/20251217/a9d3c9b20fc3416896e811a797b9c167.html",
    "centuryScreens": "https://paper.xinmin.cn/html/xmwb/2024-04-09/4/182301.html",
    "yuehui": "https://www.thepaper.cn/newsDetail_forward_29400274",
    "yuehuiFacade": "https://finance.sina.cn/2024-07-12/detail-inccwvfp7676592.d.html",
    "bailianZX": "https://www.thepaper.cn/newsDetail_forward_21573709",
    "cai": "https://lzhbwg.mofcom.gov.cn/edi_ecms_web_front/thb/detail/1645e368e07745c497d95a5e861cdfdd",
    "foodStores": "https://dzb.whb.cn/images/2018-07/04/11/110704.pdf",
    "oldShops": "https://www.shanghai.gov.cn/hpq/20260904/3a01544debea4d37ad69d3ad5a3e0843.html",
    "apple": "https://www.apple.com.cn/retail/nanjingeast/",
    "henderson": "https://www.shlumina.com/project/50.html",
}
SPECIAL = {490270437, 490266387, 490267531, 51317420, 160895636, 380339997,
           380339993, 378107150, 378107236, 1196704492, 1156620261, 1196709516,
           320908499, 1156620263, 177998982, 1196704498, -2376366}
# A mapped POI inside a mall does not prove a visible street-facing entrance.
# Only these corroborated storefronts are drawn. Additional POIs stay in the survey.
STOREFRONTS = {
    5901636685: ("沈大成", "634–636", "foodStores", "bakery"),
    4684987289: ("真老大房", "536", "foodStores", "bakery"),
    11175653685: ("蔡同德堂", "450", "cai", "pharmacy"),
    4163431889: ("Apple 南京东路", "300", "apple", "showroom"),
}


def data(path):
    return json.loads(path.read_text())


def corridor():
    sections = [LineString(row[3]) for tile in ("-2_-1", "-1_-1")
                for row in data(ASSETS / "street-map/detail" / (tile + ".json"))["r"]
                if row[1] in ("南京路步行街", "南京东路") and row[2] == 0]
    axis = linemerge(sections)
    return axis if axis.coords[0][0] < axis.coords[-1][0] else axis.reverse()


def buildings(axis):
    footprints = {}
    bounds = axis.buffer(75)
    for x in range(-3, 0):
        for z in (-2, -1):
            for h, ring, base, _, holes, osm_id, *_ in data(ASSETS / "city-world/tiles" / f"{x}_{z}.json")["b"]:
                if base > 3 or h - base < 4:
                    continue
                shape = Polygon(ring, holes)
                if shape.is_valid and bounds.intersects(shape):
                    footprints[osm_id] = (shape, h)
    return footprints


class Source(osmium.SimpleHandler):
    def __init__(self, ids):
        super().__init__()
        self.ids, self.tags, self.pois = ids, {}, []
        self.xscale = 111195 * math.cos(math.radians(31.226))

    def node(self, node):
        t = node.tags
        if not t.get("name") or not any(t.get(k) for k in ("shop", "amenity", "tourism", "office")):
            return
        x = (node.location.lon - 121.496) * self.xscale
        z = (31.226 - node.location.lat) * 111195
        if -2550 < x < -940 and -1750 < z < -1080:
            self.pois.append((node.id, dict(t), Point(x, z)))

    def way(self, way):
        if way.id in self.ids:
            self.tags[way.id] = dict(way.tags)

    def relation(self, rel):
        if -rel.id in self.ids:
            self.tags[-rel.id] = dict(rel.tags)


def visible(axis, footprints):
    ids = list(footprints)
    polys = [footprints[i][0] for i in ids]
    tree = STRtree(polys)
    edges = defaultdict(list)
    for idx, polygon in enumerate(polys):
        ring = list(polygon.exterior.coords)
        edges[idx] = [LineString([a, b]) for a, b in zip(ring, ring[1:])]
    hits = defaultdict(list)
    for k in range(math.ceil(axis.length / CROSS_SECTION)):
        s = min(axis.length - .01, (k + .5) * CROSS_SECTION)
        p, q = axis.interpolate(s), axis.interpolate(min(axis.length, s + .25))
        dx, dz = q.x - p.x, q.y - p.y
        scale = 75 / math.hypot(dx, dz)
        for side in (-1, 1):
            ray = LineString([p, (p.x - side * dz * scale, p.y + side * dx * scale)])
            candidates = []
            for idx in tree.query(ray, predicate="intersects"):
                overlap = ray.intersection(polys[idx].boundary)
                if overlap.is_empty:
                    continue
                # project interpolated intersections back onto their true mapped edge.
                parts = list(overlap.geoms) if hasattr(overlap, "geoms") else [overlap]
                for part in parts:
                    for coord in part.coords:
                        hit = Point(coord)
                        candidates.append((p.distance(hit), int(idx), hit))
            if not candidates:
                continue
            dist, idx, hit = min(candidates, key=lambda a: (a[0], ids[a[1]]))
            edgeidx = min(range(len(edges[idx])), key=lambda j: edges[idx][j].distance(hit))
            edge = edges[idx][edgeidx]
            hits[ids[idx]].append((k, side, dist, edgeidx, edge.project(hit), edge))
    return hits


def walls(hits):
    runs = []
    for item in hits:
        if runs and item[0] == runs[-1][-1][0] + 1 and item[3] == runs[-1][-1][3]:
            runs[-1].append(item)
        else:
            runs.append([item])
    faces = []
    for run in runs:
        edge = run[0][-1]
        distances = [r[4] for r in run]
        a = edge.interpolate(max(0, min(distances) - .25))
        b = edge.interpolate(min(edge.length, max(distances) + .25))
        if a.distance(b) < .45:
            continue
        faces.append([round(a.x, 2), round(a.y, 2), round(b.x, 2), round(b.y, 2)])
    return faces


def project_stores(records, source, axis):
    for nid, tags, p in source.pois:
        if axis.distance(p) > 36:
            continue
        station = axis.project(p)
        center = axis.interpolate(station)
        side = "north" if p.y < center.y else "south"
        choices = []
        for r in records:
            if r["side"] != side or r["kind"] != "frontage":
                continue
            for f in r["walls"]:
                line = LineString([f[:2], f[2:]])
                near = line.interpolate(line.project(p))
                if abs(axis.project(near) - station) < 9:
                    choices.append((p.distance(near), r, f, near))
        if not choices:
            continue
        distance, record, face, near = min(choices, key=lambda q: q[0])
        if distance > 15:
            continue
        entry = {"node": nid, "name": tags["name"]}
        if nid in STOREFRONTS and not record.get("specialModel"):
            name, number, ref, profile = STOREFRONTS[nid]
            entry.update(name=name, address=number, source=ref, profile=profile,
                         anchor=[round(near.x, 2), round(near.y, 2)], wall=record["walls"].index(face))
        record.setdefault("mappedPlaces", []).append(entry)
    for record in records:
        if "mappedPlaces" in record:
            record["mappedPlaces"].sort(key=lambda place: place["node"])


def run(path):
    axis = corridor()
    fps = buildings(axis)
    hits = visible(axis, fps)
    source = Source(set(hits))
    source.apply_file(path)
    records = []
    for osm_id, samples in hits.items():
        tag = source.tags.get(osm_id, {})
        distance = min(sample[2] for sample in samples)
        span = len(samples) * CROSS_SECTION
        record = dict(id=osm_id, side="north" if samples[0][1] < 0 else "south",
                      kind="sideStreetView" if (span < 6 and distance > 22) or (span < 15 and distance > 40) else "frontage",
                      station=[round((samples[0][0]+.5)*CROSS_SECTION, 1),
                               round(min(axis.length, (samples[-1][0]+.5)*CROSS_SECTION), 1)],
                      exposure=span, minSetback=round(distance, 1), walls=walls(samples))
        for src, target in (("name", "name"), ("building:levels", "levels"), ("addr:housenumber", "address"),
                            ("building:material", "material"), ("building:colour", "colour"), ("building", "use")):
            if tag.get(src) and tag[src] != "yes":
                value = tag[src]
                record[target] = int(value) if target == "levels" and value.isdigit() else value
        if osm_id in SPECIAL:
            record["specialModel"] = True
        records.append(record)
    by_id = {record["id"]: record for record in records}
    projects = {
        1196661446: ("春申好市（原春申江大楼）", "626–636", ["centuryNorth", "centuryBuilder"]),
        1196661451: ("原旅游纪念品商厦 M558", "558", ["centuryNorth"]),
        1196661453: ("真老大房沿街转角", "536", ["centuryNorth", "centuryBuilder", "foodStores"]),
    }
    for osm_id, (title, address, references) in projects.items():
        by_id[osm_id]["surveyProject"] = {"title": title, "address": address, "sources": references}
    # A cadastral lot can combine multiple commercial frontages. The report
    # identifies number 616 by adjacency; do not overwrite the OSM building name.
    by_id[1196661447]["surveyProject"] = {"title": "春申江东邻第一医药沿街面", "address": "616",
        "sources": ["centuryNorth", "pharmacyDesign", "pharmacy2025"], "placement": "relative to west neighbour"}
    by_id[1196661452]["surveyProject"] = {"title": "原三星与福建中路转角更新组团", "address": "542/546",
        "sources": ["centuryNorth", "centuryScreens", "centuryBuilder"], "placement": "group-level, not separate shop boundaries"}
    # Preserve the northward turn even where the facade departs from the
    # transects. Full exterior ring allows the 18 m display to wrap the corner.
    by_id[1196661453]["shell"] = list(fps[1196661453][0].exterior.coords)[:-1]
    records.sort(key=lambda r: (r["station"][0], r["id"]))
    project_stores(records, source, axis)
    report = dict(sources=SOURCES, axisLength=round(axis.length, 2), spacing=CROSS_SECTION,
                  method="First above-ground city shell at each half-metre cross-section, up to 75m on each side. Walls are the visible segments of baked OSM rings. Minor exposure through a side street is recorded separately. POIs are map observations, not proof of signage. Absent names, addresses, levels, materials and other details are unknown. Heights for the Shimao podium and twin spires are sourced separately from structural records. Model ornament dimensions are approximations.",
                  buildings=records)
    OUTPUT.write_text(json.dumps(report, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(len(records), "visible shells;", sum(r["kind"] == "frontage" for r in records), "street fronts")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("osm")
    run(parser.parse_args().osm)
