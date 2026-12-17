"""Build the X2's resident water polygons in the game's Shanghai metre grid.

Run with the same OSM extract as build_shared_city_tiles.py:
    python tools/build_flight_water.py --pbf shanghai-20261129.osm.pbf
Add --check to compare the fully rebuilt result with the shipped asset.
The source extract's SHA-256 is
36ac5b44e4ecbd532366e4a7bc9ba1ccf50fef8afc9470810b4c8e8370720db0.
Map data: © OpenStreetMap contributors, ODbL 1.0. See city-world/tiles/index.json.
"""

import argparse
import json
import math
from collections import defaultdict
from pathlib import Path

import osmium
import shapely
from shapely.geometry import box

from build_course_scenery import local
from build_shared_city_tiles import parts, shell


# Bank polygons crossed by the mapped Huangpu and Suzhou/Wusong river
# centrelines in the game's flight extent. Positive IDs are ways, negative IDs
# are multipolygon relations. At the Bund, 71118583 and 8002009 contain both
# measured riverbanks and the confluence. Centreline widths are never extruded.
RIVERBANKS = {
    8002009, 8002415, 8002753, 8013823, 41128202, 64378279,
    71118311, 71118312, 71118313, 71118319, 71118581, 71118582, 71118583,
    154618462, 405113041, 587683432, 888378647,
    -197356, -197357, -4763176, -11553429, -16334990,
}


class Riverbanks(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.factory = osmium.geom.WKBFactory()
        self.shapes = {}

    def area(self, area):
        key = area.orig_id() * (1 if area.from_way() else -1)
        if key in RIVERBANKS:
            shape = local(shapely.from_wkb(self.factory.create_multipolygon(area)))
            if not shape.is_valid:
                shape = shapely.make_valid(shape)
            self.shapes[key] = shape.simplify(1.0, preserve_topology=True)


def build(world, pbf):
    source = world / "tiles"
    index = json.loads((source / "index.json").read_bytes())
    size = index["size"]
    known = {tuple(key) for key in index["tiles"]}
    wet = {}
    for i, j in sorted(known):
        water = json.loads((source / f"{i}_{j}.json").read_bytes())["w"]
        if water:
            wet[i, j] = water

    atlas = box(*json.loads((world / "ground.json").read_bytes())["extent"])
    survey = Riverbanks()
    survey.apply_file(str(pbf), locations=True, idx="flex_mem")
    if missing := RIVERBANKS - survey.shapes.keys():
        raise ValueError(f"The regional survey is missing riverbank polygons {sorted(missing)}")
    additions = defaultdict(list)
    for _, river in sorted(survey.shapes.items()):
        river = river.intersection(atlas)
        if river.is_empty:
            continue
        x0, z0, x1, z1 = [math.floor(v / size) for v in river.bounds]
        for i in range(x0, x1 + 1):
            for j in range(z0, z1 + 1):
                if (i, j) in known:
                    continue
                terrain = box(i * size, j * size, (i + 1) * size, (j + 1) * size)
                cut = river.intersection(terrain)
                additions[i, j].extend(p for p in parts(cut, "Polygon") if p.area > 0.3)
    for key, pieces in additions.items():
        water = shapely.union_all(pieces, grid_size=0.1)
        polygons = sorted(parts(water, "Polygon"), key=lambda p: (p.bounds, p.area))
        rings = [shell(p) for p in polygons if p.area > 0.55]
        if rings:
            wet[key] = rings
    return {"size": size, "tiles": {f"{i}_{j}": wet[i, j] for i, j in sorted(wet)}}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pbf", type=Path, required=True)
    parser.add_argument("--world", type=Path, default=Path("dist/assets/city-world"))
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = build(args.world, args.pbf)
    encoded = (json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n").encode()
    path = args.world / "flight-water.json"
    if args.check:
        if path.read_bytes() != encoded:
            raise SystemExit("The shipped flight-water.json differs from its measured source")
    else:
        path.write_bytes(encoded)
    print(f"{len(data['tiles'])} water tiles, {len(encoded):,} bytes")
