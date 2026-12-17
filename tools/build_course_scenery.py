"""Build route scenery from Shanghai OSM PBF and Copernicus Sentinel-2 RGB COGs.
Run with pyosmium, shapely, rasterio, numpy and Pillow. Local metres match track.json.
"""

import argparse
import json
import math
import re
import sqlite3
from pathlib import Path

import osmium
import shapely
from shapely.affinity import affine_transform
from shapely.geometry import LineString, Point
from shapely.ops import substring

LON, LAT = 121.496, 31.226
MZ = 111195
MX = MZ * math.cos(math.radians(LAT))
ROAD_WIDTH = {
    "motorway": 13,
    "trunk": 12,
    "primary": 12,
    "secondary": 10,
    "tertiary": 8,
    "residential": 5.8,
    "unclassified": 6,
    "living_street": 4,
    "service": 3.7,
    "pedestrian": 5,
    "footway": 2,
    "cycleway": 2.4,
    "raceway": 12,
}
PALETTE = {
    "industrial": 3,
    "warehouse": 3,
    "hangar": 3,
    "retail": 1,
    "commercial": 1,
    "office": 1,
    "hotel": 1,
    "school": 2,
    "church": 2,
    "temple": 2,
    "civic": 2,
    "apartments": 0,
    "residential": 0,
    "house": 2,
    "terrace": 2,
}
CACHE_VERSION = 3


def number(value, default):
    parts = re.match(r"-?\d+(?:\.\d+)?", str(value or "").strip())
    return float(parts[0]) if parts else default


def local(geom):
    return affine_transform(geom, [MX, 0, 0, -MZ, -LON * MX, LAT * MZ])


class Survey(osmium.SimpleHandler):
    def __init__(self, db):
        super().__init__()
        self.db = db
        self.factory = osmium.geom.WKBFactory()

    def store(self, kind, shape, data):
        if shape.is_empty:
            return
        a, b, c, d = shape.bounds
        row = self.db.execute(
            "insert into features(kind,geom,data) values (?,?,?)",
            (kind, shapely.to_wkb(shape), json.dumps(data, ensure_ascii=False)),
        ).lastrowid
        self.db.execute("insert into boxes values(?,?,?,?,?)", (row, a, c, b, d))

    def node(self, n):
        t = n.tags
        if (
            t.get("natural") == "tree"
            or t.get("highway")
            in (
                "traffic_signals",
                "street_lamp",
            )
        ) and n.location.valid():
            self.store(
                "tree"
                if t.get("natural") == "tree"
                else "signal"
                if t.get("highway") == "traffic_signals"
                else "lamp",
                Point((n.location.lon - LON) * MX, (LAT - n.location.lat) * MZ),
                [],
            )

    def way(self, w):
        t = w.tags
        highway, air, rail = (
            t.get("highway", ""),
            t.get("aeroway", ""),
            t.get("railway", ""),
        )
        typ = highway.removesuffix("_link")
        if (
            typ in ROAD_WIDTH
            or air in ("runway", "taxiway")
            or rail in ("rail", "tram", "light_rail")
        ) and t.get("area") != "yes":
            if (
                t.get("tunnel") in ("yes", "building_passage")
                or t.get("location") == "underground"
            ):
                return
            lanes = number(t.get("lanes"), 0)
            width = number(
                t.get("width"), lanes * 3.3 if lanes else ROAD_WIDTH.get(typ, 5)
            )
            rank = (
                2
                if typ in ("motorway", "trunk", "primary")
                else 1
                if typ in ("secondary", "tertiary", "raceway")
                else 0
            )
            layer = number(t.get("layer"), 1 if t.get("bridge") == "yes" else 0)
            style = (
                1
                if air == "runway"
                else 2
                if air == "taxiway"
                else 3
                if rail
                else 4
                if typ in ("footway", "cycleway", "pedestrian")
                else 0
            )
            if style == 1:
                width = number(t.get("width"), 60)
            if style == 2:
                width = number(t.get("width"), 23)
            if style == 3:
                width = 3.1
            try:
                geom = local(shapely.from_wkb(self.factory.create_linestring(w)))
                self.store(
                    "road",
                    geom,
                    [
                        rank,
                        round(min(75, max(1, width)), 1),
                        max(0, min(4, layer)),
                        style,
                        w.id,
                    ],
                )
            except (RuntimeError, ValueError, osmium.InvalidLocationError):
                pass
        elif t.get("barrier") in (
            "railing",
            "fence",
            "guard_rail",
            "retaining_wall",
            "wall",
            "city_wall",
        ):
            try:
                geom = local(shapely.from_wkb(self.factory.create_linestring(w)))
            except (RuntimeError, ValueError, osmium.InvalidLocationError):
                return
            style = t.get("barrier")
            h = number(
                t.get("height"),
                {"wall": 2, "retaining_wall": 1.1, "fence": 1.75, "city_wall": 3}.get(
                    style, 1.05
                ),
            )
            self.store(
                "barrier",
                geom,
                [style, round(min(12, max(0.3, h)), 1), int(number(t.get("layer"), 0))],
            )
        elif t.get("natural") == "tree_row" or t.get("waterway") in (
            "river",
            "canal",
            "stream",
        ):
            try:
                geom = local(shapely.from_wkb(self.factory.create_linestring(w)))
            except (RuntimeError, ValueError, osmium.InvalidLocationError):
                return
            if t.get("natural") == "tree_row":
                for s in range(0, int(geom.length), 12):
                    self.store("tree", geom.interpolate(s), [])
            else:
                width = number(
                    t.get("width"),
                    {"river": 22, "canal": 12, "stream": 4}[t.get("waterway")],
                )
                self.store("waterline", geom, [round(min(100, width), 1)])

    def area(self, a):
        t = a.tags
        building = t.get("building:part") or t.get("building")
        land, natural, air = t.get("landuse"), t.get("natural"), t.get("aeroway")
        if building and building != "no":
            kind = "building"
        elif (
            natural == "water"
            or t.get("waterway") == "riverbank"
            or land in ("reservoir", "basin")
        ):
            kind = "water"
        elif (
            natural in ("wood", "grassland", "scrub", "sand")
            or land in ("forest", "grass", "meadow", "recreation_ground")
            or t.get("leisure") in ("park", "garden", "pitch", "golf_course")
        ):
            kind = "park"
        elif (
            air in ("apron", "helipad")
            or t.get("surface") in ("gravel", "gravel_trap")
            and t.get("leisure")
        ):
            kind = "apron"
        else:
            return
        try:
            geom = local(shapely.from_wkb(self.factory.create_multipolygon(a)))
            if not geom.is_valid:
                geom = shapely.make_valid(geom)
        except (RuntimeError, ValueError, osmium.InvalidLocationError):
            return
        if kind == "building":
            base = number(
                t.get("min_height"), number(t.get("building:min_level"), 0) * 3
            )
            style = PALETTE.get(building, 0)
            levels = number(t.get("building:levels"), 0)
            fallback = [12, 20, 8, 9][style] if geom.area > 160 else 5
            height = number(
                t.get("height") or t.get("building:height"),
                levels * 3.05 if levels else fallback,
            )
            detail = [
                round(max(base + 1, min(670, height)), 1),
                round(base, 1),
                style,
                a.orig_id(),
                int(bool(t.get("building:part"))),
            ]
        else:
            detail = []
        for poly in shapely.get_parts(geom):
            if poly.geom_type == "Polygon" and poly.area >= 5:
                self.store(kind, poly, detail)


def dump(file, data):
    Path(file).write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"
    )


def generate_index(db, path):
    if db.execute("pragma user_version").fetchone()[0] == CACHE_VERSION:
        return
    db.executescript(
        "drop table if exists features;drop table if exists boxes;create table features(id integer primary key,kind,geom,data);create virtual table boxes using rtree(id,lo,hi,top,bottom);"
    )
    survey = Survey(db)
    survey.apply_file(str(path), locations=True, idx="flex_mem")
    db.execute(f"pragma user_version={CACHE_VERSION}")
    db.commit()


def coords(sequence, closed=False):
    pts = []
    for x, y in sequence:
        p = [round(x, 1), round(y, 1)]
        if not pts or pts[-1] != p:
            pts.append(p)
    if closed and len(pts) > 1 and pts[-1] == pts[0]:
        pts.pop()
    return pts


def export_city(db, track):
    line = LineString(track["points"])
    clip = line.simplify(7).buffer(690, quad_segs=3)
    near = line.simplify(3).buffer(340, quad_segs=3)
    ext = line.simplify(10).buffer(1500, quad_segs=3)
    for g in (clip, near, ext):
        shapely.prepare(g)
    ids = set()
    for d in range(0, math.ceil(line.length), 2400):
        a, b, c, e = substring(line, d, d + 2400).bounds
        ids.update(
            i[0]
            for i in db.execute(
                "select id from boxes where hi>=? and lo<=? and bottom>=? and top<=?",
                (a - 1500, c + 1500, b - 1500, e + 1500),
            )
        )
    out = {
        k: []
        for k in (
            "buildings",
            "roads",
            "water",
            "parks",
            "aprons",
            "trees",
            "signals",
            "lamps",
            "barriers",
        )
    }
    excluded = set(track.get("excludeBuildings", []))
    drive_ways = set(track.get("sourceWayIds", track.get("osmWays", [])))
    interchanges = {}
    for mark in track.get("landmarks", []):
        # Yan'an interchange landmarks now own piers and signs. The surveyed
        # road ways run continuously through the original model footprint.
        if mark.get("mappedBridgeWays") and not mark.get("structureOnly"):
            zone = Point(mark["x"], mark["z"]).buffer(
                mark.get("modeledRadiusMeters", 390)
            )
            for wid in mark["mappedBridgeWays"]:
                interchanges.setdefault(wid, []).append(zone)
    shells = []
    if excluded:
        marks = ",".join("?" for _ in excluded)
        for (blob,) in db.execute(
            "select geom from features where kind='building' and json_extract(data,'$[3]') in ("
            + marks
            + ")",
            sorted(excluded),
        ):
            shells.append(shapely.from_wkb(blob))
    replaced = shapely.union_all(shells).buffer(1.2) if shells else None
    if replaced is not None:
        shapely.prepare(replaced)
    for group in range(0, len(ids), 500):
        if group == 0:
            all_ids = sorted(ids)
        chunk = all_ids[group : group + 500]
        for kind, wkb, info in db.execute(
            "select kind,geom,data from features where id in ("
            + ",".join("?" for _ in chunk)
            + ")",
            chunk,
        ):
            geom = shapely.from_wkb(wkb)
            meta = json.loads(info)
            corridor = (
                ext
                if kind in ("water", "park", "apron")
                or (kind == "building" and meta[0] > 43)
                else near
                if kind in ("tree", "signal", "waterline", "lamp", "barrier")
                else clip
            )
            if not corridor.intersects(geom):
                continue
            if kind == "building":
                if meta[3] in excluded:
                    continue
                # Roofs, halls, stands, and skybridges may have independent OSM
                # building:part ways inside a modelled landmark's outer way.
                if (
                    replaced is not None
                    and replaced.intersects(geom)
                    and (
                        replaced.covers(geom.representative_point())
                        or geom.intersection(replaced).area > 0.45 * geom.area
                    )
                ):
                    continue
                # Retain complete buildings; cutting the polygon creates false facades.
                obj = geom.simplify(0.65, preserve_topology=True)
                ring = coords(obj.exterior.coords, True)
                if len(ring) >= 3:
                    out["buildings"].append(
                        [
                            meta[0],
                            meta[1],
                            ring,
                            meta[2],
                            [coords(h.coords, True) for h in obj.interiors],
                            meta[3],
                            meta[4],
                        ]
                    )
            elif kind in ("tree", "signal", "lamp"):
                out[
                    {"tree": "trees", "signal": "signals", "lamp": "lamps"}[kind]
                ].append(coords(geom.coords)[0])
            elif kind in ("road", "waterline", "barrier"):
                if kind == "road":
                    way = meta.pop()
                    if way in drive_ways:
                        continue
                    if way in interchanges:
                        geom = geom.difference(shapely.union_all(interchanges[way]))
                geom = geom.intersection(corridor).simplify(1.1)
                for part in shapely.get_parts(geom):
                    if part.geom_type != "LineString" or part.length < 4:
                        continue
                    if kind == "road":
                        # Keep batches local even for a long railway or uninterrupted motorway.
                        for s in range(0, math.ceil(part.length), 550):
                            pts = coords(substring(part, s, s + 550).coords)
                            if len(pts) > 1:
                                out["roads"].append([meta[0], pts, *meta[1:], way])
                    elif kind == "barrier":
                        for s in range(0, math.ceil(part.length), 380):
                            pts = coords(substring(part, s, s + 380).coords)
                            if len(pts) > 1:
                                out["barriers"].append([meta[0], pts, *meta[1:]])
                    else:
                        strip = part.buffer(meta[0] / 2, quad_segs=2)
                        if strip.geom_type == "Polygon":
                            out["water"].append(coords(strip.exterior.coords, True))
            else:
                geom = geom.intersection(corridor).simplify(1.9, preserve_topology=True)
                for part in shapely.get_parts(geom):
                    if part.geom_type != "Polygon" or part.area < 20:
                        continue
                    ring = coords(part.exterior.coords, True)
                    if len(ring) >= 3:
                        key = {"water": "water", "park": "parks", "apron": "aprons"}[
                            kind
                        ]
                        out[key].append(
                            ring
                            if kind == "water"
                            else [
                                ring,
                                [coords(h.coords, True) for h in part.interiors],
                            ]
                        )
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    parser.add_argument("database", type=Path)
    parser.add_argument("routes", type=Path, nargs="*")
    args = parser.parse_args()
    with sqlite3.connect(args.database) as db:
        generate_index(db, args.pbf)
        for folder in args.routes:
            city = export_city(db, json.loads((folder / "track.json").read_text()))
            dump(folder / "city.json", city)
            print(folder.name, {k: len(v) for k, v in city.items()}, flush=True)


if __name__ == "__main__":
    main()
