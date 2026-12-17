"""Extract mapped airport infields from the Shanghai OSM PBF, under ODbL 1.0."""

import argparse
import gzip
import json
import math
from pathlib import Path

import osmium
from shapely import constrained_delaunay_triangles, make_valid, union_all
from shapely.geometry import LineString, Polygon
from shapely.ops import polygonize

PVG = 19842271


def xy(n):
    return (
        (n.lon - 121.496) * 111195 * math.cos(math.radians(31.226)),
        (31.226 - n.lat) * 111195,
    )


class Airport(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.border = set()

    def relation(self, r):
        if r.id == PVG:
            self.border = {
                m.ref for m in r.members if m.role == "outer" and m.type == "w"
            }


class Infields(osmium.SimpleHandler):
    def __init__(self, ids):
        super().__init__()
        self.ids = ids
        self.rings = []
        self.grass = []

    def way(self, w):
        if w.id in self.ids:
            self.rings.append(LineString([xy(n) for n in w.nodes]))
        elif w.tags.get("landuse") == "grass" and len(w.nodes) >= 4:
            p = w.nodes[0]
            if p.location.valid() and 121.74 < p.lon < 121.88 and 31.07 < p.lat < 31.20:
                self.grass.append((w.id, make_valid(Polygon([xy(n) for n in w.nodes]))))


def build(pbf, out):
    airport = Airport()
    airport.apply_file(str(pbf))
    features = Infields(airport.border)
    features.apply_file(str(pbf), locations=True, idx="flex_mem")
    boundary = union_all(list(polygonize(features.rings)))
    if boundary.is_empty or not boundary.is_valid:
        raise ValueError("Incomplete Pudong airport perimeter in this PBF")
    tiles = {}
    ids = []
    for way, grass in features.grass:
        g = grass.intersection(boundary)
        if g.area < 20:
            continue
        ids.append(way)
        for t in constrained_delaunay_triangles(g.simplify(0.28)).geoms:
            a, b, c = [(round(x * 10), round(z * 10)) for x, z in t.exterior.coords[:3]]
            x = math.floor((a[0] + b[0] + c[0]) / 25500)
            z = math.floor((a[1] + b[1] + c[1]) / 25500)
            winding = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if winding == 0:
                continue
            tile = tiles.setdefault((x, z), [])
            for px, pz in (a, c, b) if winding > 0 else (a, b, c):
                tile.extend((px - 8500 * x, pz - 8500 * z))
    data = {
        "source": "© OpenStreetMap contributors, ODbL 1.0; Geofabrik Shanghai 2026-11-29",
        "url": "https://www.openstreetmap.org/relation/19842271",
        "license": "https://www.openstreetmap.org/copyright",
        "ways": ids,
        "tiles": [[x, z, data] for (x, z), data in sorted(tiles.items())],
    }
    out.write_bytes(
        gzip.compress(json.dumps(data, separators=(",", ":")).encode(), mtime=0)
    )
    print(len(ids), "mapped grass polygons in the Pudong aerodrome boundary")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("pbf", type=Path)
    cli.add_argument("out", type=Path)
    args = cli.parse_args()
    build(args.pbf, args.out)
