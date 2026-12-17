"""Restore registered lane geometry in place of the four retired Yan'an interchange meshes.

Run from the repository root with Python 3 and Shapely 2. An optional output
argument keeps the checked-in route unchanged for auditing.
"""
import argparse
from collections import defaultdict
import json
import math
from pathlib import Path

from shapely import get_parts, line_merge, union_all
from shapely.geometry import LineString
from shapely.ops import substring

ROUTE = Path("dist/assets/routes/yanan-central")
TILES = Path("dist/assets/city-world/tiles")
SECTIONS = Path("tools/surveys/elevated-road-sections.json")


def read(path):
    return json.loads(path.read_bytes())


def survey_line(entry):
    axis = entry[1]
    x = z = 0
    points = []
    for dx, dz in zip(axis[::2], axis[1::2]):
        x += dx
        z += dz
        points.append((x / 5, z / 5))
    return LineString(points)


def rounded_points(line):
    points = []
    for x, z in line.coords:
        p = [round(x, 1), round(z, 1)]
        if not points or p != points[-1]:
            points.append(p)
    return points


def restored(city, track):
    ids = {wid for feature in track["landmarks"] for wid in feature.get("mappedBridgeWays", [])}
    assert ids and not ids.intersection(track["sourceWayIds"])
    tiles = defaultdict(list)
    for path in sorted(TILES.glob("*_*.json")):
        for row in read(path)["r"]:
            if len(row) >= 6 and row[5] in ids:
                tiles[row[5]].append(row)
    if ids != set(tiles):
        raise ValueError(f"Missing city road records: {sorted(ids - set(tiles))}")
    axes = read(SECTIONS)["ways"]
    # The exporter's original 690 m background corridor. Other city streets and
    # all their row positions are kept; pre-existing targeted rows are rebuilt
    # once per OSM ID to avoid a second joint at the former circular cut.
    corridor = LineString(track["points"]).simplify(7).buffer(690, quad_segs=3)
    roads = [row for row in city["roads"] if len(row) < 6 or row[5] not in ids]
    for wid in sorted(ids):
        source = tiles[wid]
        rank, width, _, layer, style, *_ = source[0]
        if any((r[0], r[1], r[3], r[4]) != (rank, width, layer, style) for r in source):
            raise ValueError(f"Multiple tile cross sections for {wid}")
        # Elevated axes are unclipped, have original OSM direction and are the
        # same chainage used by the lane profiles and the elevation solver.
        if str(wid) in axes:
            geometry = survey_line(axes[str(wid)])
        else:
            # Four short bridge roads use native tile widths and layer heights.
            geometry = line_merge(union_all([LineString(r[2]) for r in source]))
        for part in get_parts(geometry.intersection(corridor)):
            if part.geom_type != "LineString" or part.length < 4:
                continue
            for start in range(0, math.ceil(part.length), 550):
                points = rounded_points(substring(part, start, min(part.length, start + 550)))
                if len(points) > 1:
                    roads.append([rank, points, width, layer, style, wid])
    if {r[5] for r in roads if len(r) >= 6}.intersection(ids) != ids:
        raise ValueError("At least one retired interchange road was not restored")
    return dict(city, roads=roads)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", nargs="?", type=Path, default=ROUTE / "city.json")
    args = parser.parse_args()
    city = restored(read(ROUTE / "city.json"), read(ROUTE / "track.json"))
    args.output.write_text(json.dumps(city, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{len(city['roads'])} road fragments → {args.output}")


if __name__ == "__main__":
    main()
