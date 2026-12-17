"""Geometry operations used offline by build_south_bund_carriageways.mjs."""
import json
import sys

import numpy as np
from shapely import STRtree, make_valid, union_all
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import nearest_points


def polygons(geometry):
    if geometry.geom_type == "Polygon":
        yield geometry
    elif hasattr(geometry, "geoms"):
        for member in geometry.geoms:
            yield from polygons(member)


def repair_tiles(tiles):
    # Border coordinates were originally stored to centimetre precision.
    # Reproject intersections of nearly collinear boundary edges before Earcut.
    for tile in tiles:
        for kind in (2, 3):
            result = []
            for rings in tile[kind]:
                shape = Polygon([v[:2] for v in rings[0]], [[v[:2] for v in r] for r in rings[1:]])
                if shape.is_valid or not any(762 <= v[2] <= 1900 for r in rings for v in r):
                    result.append(rings)
                    continue
                edges = [(LineString([a[:2], b[:2]]), a, b) for r in rings
                         for a, b in zip(r, r[1:] + r[:1]) if a[:2] != b[:2]]

                def vertex(coord):
                    point = Point(coord)
                    line, a, b = min(edges, key=lambda entry: entry[0].distance(point))
                    f = line.project(point, normalized=True)
                    return [*coord, round(a[2] + (b[2] - a[2]) * f, 6), round(a[3] + (b[3] - a[3]) * f, 6)]

                for part in polygons(make_valid(shape)):
                    if part.area >= .003:
                        result.append([[vertex(v) for v in ring.coords[:-1]] for ring in [part.exterior, *part.interiors]])
            tile[kind] = result
    return tiles


def register_feet(data):
    walks, ground = data["walks"], data["ground"]
    triangles = np.asarray(data["pavement"], dtype=float)
    shapes = [Polygon(row[:, [0, 2]]) for row in triangles]
    tree = STRtree(shapes)
    mask = []
    for path in walks["paths"]:
        stations = path["stations"]
        if path["side"] != 1 or path["layer"] != "sidewalk" or stations[-1] < 762 or stations[0] > 1900:
            continue
        start, end = max(stations[0], 762), min(stations[-1], 1900)
        old = np.asarray(path["points"])
        old_widths = np.asarray(path["widths"])
        # Follow the actual new paving between vertices as well as at each
        # old control. Preserve the distance-to-station mapping of NPC seeds.
        samples = sorted(set(stations) | {round(s, 4) for s in np.arange(start, end, .65)} | {end})
        xyz = np.column_stack([np.interp(samples, stations, old[:, i]) for i in range(3)])
        widths = np.interp(samples, stations, old_widths)
        previous = LineString(old[:, [0, 2]])
        local = union_all([shapes[i] for i in tree.query(previous.buffer(4), predicate="intersects")])
        # Fusing sub-millimetre tile seams prevents a point directly on a seam
        # from being moved to the next patch of paving.
        local = local.buffer(.002).buffer(-.002)
        safe = local.buffer(-.13)
        for i, s in enumerate(samples):
            if not start <= s <= end:
                continue
            pt = Point(xyz[i, 0], xyz[i, 2])
            if not safe.covers(pt):
                pt = nearest_points(safe, pt)[0]
                xyz[i, [0, 2]] = [pt.x, pt.y]
            widths[i] = min(widths[i], max(0, pt.distance(local.boundary) - .12))
            heights = []
            for j in tree.query(pt.buffer(.002), predicate="intersects"):
                a, b, c = triangles[j]
                normal = np.cross(b - a, c - a)
                if abs(normal[1]) > 1e-8:
                    heights.append(a[1] - ((pt.x - a[0]) * normal[0] + (pt.y - a[2]) * normal[2]) / normal[1])
            if heights:
                xyz[i, 1] = max(heights)
        old_length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(old[:, [0, 2]], axis=0), axis=1))]
        new_length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xyz[:, [0, 2]], axis=0), axis=1))]
        for seed in path["seeds"]:
            for i in (1, 2):
                seed[i] = round(float(np.interp(np.interp(seed[i], old_length, stations), samples, new_length)), 4)
        path.update(stations=samples, points=np.round(xyz, 4).tolist(), widths=np.round(widths, 3).tolist())
        active = np.array([start <= s <= end for s in samples])
        mask.append(LineString(xyz[active][:, [0, 2]]).buffer(.7))
    mask = union_all(mask)
    old_vertices = np.asarray(ground["vertices"]).reshape(-1, 3)
    old_triangles = old_vertices[np.asarray(ground["triangles"]).reshape(-1, 3)]
    keep = [t for t in old_triangles if not mask.intersects(Polygon(t[:, [0, 2]]))]
    keep.extend(triangles[i] for i in sorted(tree.query(mask, predicate="intersects")))
    xyz, indices, lookup = [], [], {}
    for triangle in keep:
        for point in triangle:
            coord = tuple(round(float(v), 5) for v in point)
            if coord not in lookup:
                lookup[coord] = len(xyz) // 3
                xyz.extend(coord)
            indices.append(lookup[coord])
    ground.update(vertices=xyz, triangles=indices)
    return [walks, ground]


if __name__ == "__main__":
    action = {"repair": repair_tiles, "walks": register_feet}[sys.argv[1]]
    json.dump(action(json.load(sys.stdin)), sys.stdout, ensure_ascii=False, separators=(",", ":"))
