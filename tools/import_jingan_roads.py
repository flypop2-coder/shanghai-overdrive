"""Fit the road and footway meshes from Rob Li's Shanghai model to the race corridor.

Run sample_street_edges.mjs first, then pass the author's GLB, sampled frames
and the game's xintiandi-jingan asset directory. Requires NumPy and Shapely 2.1.
The source file and its attribution are recorded in the emitted manifest.
"""

import argparse
import hashlib
import json
import math
import struct
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import LineString, Polygon, box

from build_junctions import swept_carriageway


UID = "4a2e5e14ec964a94b40689e8ab5e2bdb"
SOURCE = "https://sketchfab.com/3d-models/1960s-jingan-area-of-shanghai-" + UID
AFFINE = np.array([[0.99881347856, -0.00000191725], [0.00000291139, 0.99889220396]])
OFFSET = np.array([-3171.07738104, 383.71302831])
TILE = 240
KINDS = ("original-carriageway", "widened-pavement", "side-street", "pedestrian")
AREA_LIMIT = 0.00002


def read(path):
    return json.loads(path.read_text())


def polygons(shape):
    if shape.is_empty:
        return
    if shape.geom_type == "Polygon":
        if shape.area > AREA_LIMIT:
            yield shape
    elif hasattr(shape, "geoms"):
        for part in shape.geoms:
            yield from polygons(part)


def original_faces(path, corridor):
    buf = path.read_bytes()
    size = struct.unpack_from("<I", buf, 12)[0]
    doc = json.loads(buf[20 : 20 + size])
    body = memoryview(buf)[28 + size :]
    if UID not in doc["asset"]["extras"]["source"]:
        raise ValueError("Expected Rob Li's Shanghai GLB")

    def attribute(index):
        a = doc["accessors"][index]
        view = doc["bufferViews"][a["bufferView"]]
        dtype = np.dtype(
            {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]]
        )
        n = {"SCALAR": 1, "VEC3": 3}[a["type"]]
        return np.ndarray(
            (a["count"], n),
            dtype,
            body,
            offset=view.get("byteOffset", 0) + a.get("byteOffset", 0),
            strides=(view.get("byteStride", n * dtype.itemsize), dtype.itemsize),
        )

    faces, origin_counts = defaultdict(list), {}
    for mesh in doc["meshes"]:
        for primitive in mesh["primitives"]:
            name = doc["materials"][primitive["material"]]["name"]
            if not name.startswith(("roads_", "paths_", "areas_footway")):
                continue
            points = (
                attribute(primitive["attributes"]["POSITION"])[:, [0, 2]] @ AFFINE
                + OFFSET
            )
            indices = attribute(primitive["indices"]).reshape(-1, 3)
            rings = shapely.polygons(points[indices])
            mask = shapely.intersects(corridor, rings) & (
                shapely.area(rings) > AREA_LIMIT
            )
            origin_counts[name] = int(mask.sum()) + origin_counts.get(name, 0)
            faces["drive" if name.startswith("roads_") else "walk"].extend(rings[mask])
    return faces, origin_counts


def tessellate(poly):
    outline = poly.exterior.coords
    if not poly.interiors and len(outline) == 4:
        yield np.asarray(outline)[:3]
        return
    for tri in shapely.get_parts(shapely.constrained_delaunay_triangles(poly)):
        yield np.asarray(tri.exterior.coords)[:3]


class Buffers:
    def __init__(self):
        self.data = bytearray()
        self.views, self.accessors, self.nodes, self.meshes = [], [], [], []

    def accessor(self, data, value_type, components, indexed=False):
        a = np.ascontiguousarray(data)
        view = {
            "buffer": 0,
            "byteOffset": len(self.data),
            "byteLength": a.nbytes,
            "target": 34963 if indexed else 34962,
        }
        self.data.extend(a.tobytes())
        self.data.extend(b"\0" * (-len(self.data) % 4))
        acc = {
            "bufferView": len(self.views),
            "componentType": value_type,
            "count": len(a),
            "type": components,
        }
        if components == "VEC3":
            acc.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
        self.views.append(view)
        self.accessors.append(acc)
        return len(self.accessors) - 1

    def add(self, name, triangles, kind, frame):
        if not triangles:
            return
        flat = np.concatenate(triangles)
        face = flat.reshape(-1, 3, 2)
        a, b = face[:, 1] - face[:, 0], face[:, 2] - face[:, 0]
        flip = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0] > 0
        face[flip] = face[flip][:, [0, 2, 1]]
        pts, idx = np.unique(flat.round(4), axis=0, return_inverse=True)
        is_running = kind in KINDS[:2]
        h, uv = frame(pts, kind)
        # Keep coordinates local to a chunk for the mobile GPU.
        center = (pts.min(axis=0) + pts.max(axis=0)) / 2
        positions = np.column_stack(
            (pts[:, 0] - center[0], h, pts[:, 1] - center[1])
        ).astype("<f4")
        normals = np.tile([0, 1, 0], (len(pts), 1)).astype("<f4")
        attrs = {
            "POSITION": self.accessor(positions, 5126, "VEC3"),
            "NORMAL": self.accessor(normals, 5126, "VEC3"),
            "TEXCOORD_0": self.accessor(uv.astype("<f4"), 5126, "VEC2"),
        }
        short = len(pts) <= 65535
        ind = self.accessor(
            idx.astype("<u2" if short else "<u4"),
            5123 if short else 5125,
            "SCALAR",
            True,
        )
        self.meshes.append(
            {
                "name": name,
                "primitives": [
                    {
                        "attributes": attrs,
                        "indices": ind,
                        "material": 0
                        if is_running
                        else 1
                        if kind == "side-street"
                        else 2,
                    }
                ],
            }
        )
        self.nodes.append(
            {
                "name": name,
                "mesh": len(self.meshes) - 1,
                "translation": [float(center[0]), 0, float(center[1])],
            }
        )

    def save(self, path):
        mats = []
        for label, color in [
            ("Race asphalt", [0.62, 0.61, 0.6, 1]),
            ("City asphalt", [0.48, 0.49, 0.50, 1]),
            ("City paving", [0.67, 0.66, 0.62, 1]),
        ]:
            mats.append(
                {
                    "name": label,
                    "pbrMetallicRoughness": {
                        "baseColorFactor": color,
                        "metallicFactor": 0,
                        "roughnessFactor": 0.92,
                    },
                }
            )
        doc = {
            "asset": {
                "version": "2.0",
                "copyright": "Road meshes from Rob Li, CC BY 4.0",
            },
            "scene": 0,
            "scenes": [{"nodes": list(range(len(self.nodes)))}],
            "materials": mats,
            "nodes": self.nodes,
            "meshes": self.meshes,
            "accessors": self.accessors,
            "bufferViews": self.views,
            "buffers": [{"byteLength": len(self.data)}],
        }
        meta = json.dumps(doc, separators=(",", ":")).encode()
        meta += b" " * (-len(meta) % 4)
        path.write_bytes(
            struct.pack("<4sII", b"glTF", 2, 28 + len(meta) + len(self.data))
            + struct.pack("<I4s", len(meta), b"JSON")
            + meta
            + struct.pack("<I4s", len(self.data), b"BIN\0")
            + self.data
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", type=Path)
    parser.add_argument("frames", type=Path)
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    folder = args.directory
    samples = np.asarray(read(args.frames))
    course = read(folder / "track.json")
    city = read(folder / "city.json")
    joins = read(folder / "junctions.json")
    normals = np.column_stack((-samples[:, 4], samples[:, 3]))
    axes = samples[:, 1:3]
    left = axes + samples[:, 6, None] * normals
    right = axes + samples[:, 7, None] * normals
    road = swept_carriageway(left, right)
    axis = LineString(axes)
    dists = np.r_[0, np.cumsum(np.hypot(*np.diff(axes, axis=0).T))]
    corridor = axis.buffer(245, quad_segs=4)
    inset_road = road.buffer(0.015)
    face_layers, counts = original_faces(args.model, corridor)
    trees = {key: shapely.STRtree(value) for key, value in face_layers.items()}
    current = defaultdict(list)
    legacy = []
    for i, item in enumerate(city["roads"]):
        _, pts, width, layer, style, *_ = item
        if layer != 0 or style not in (0, 4):
            continue
        shape = LineString(pts)
        if not shape.intersects(corridor):
            continue
        key = "drive" if style == 0 else "walk"
        current[key].append(shape.buffer(width / 2 + 2, cap_style="flat", quad_segs=2))
        legacy.append((i, shape, key))
    # Validate the old model against mapped contemporary transport surfaces.
    # This excludes obsolete lanes and streets passing over the course on a bridge.
    current["drive"].append(road)
    allowed = {
        k: shapely.union_all(v).intersection(corridor) for k, v in current.items()
    }
    reconstructed = []
    for _, _, asphalt, walk, _, *bands in joins["tiles"]:
        extra = [
            ring
            for layers in bands
            for polygons in layers.values()
            for ring in polygons
        ]
        for rings in asphalt + walk + extra:
            shape = Polygon(
                [r[:2] for r in rings[0]], [[r[:2] for r in hole] for hole in rings[1:]]
            )
            reconstructed.append(shapely.make_valid(shape))
    reserved = shapely.union_all([inset_road, *reconstructed])
    source_areas = {"drive": [], "walk": []}
    writer = Buffers()
    metrics = defaultdict(float)

    def frame(points, kind):
        if kind in KINDS[:2]:
            dist = shapely.line_locate_point(axis, shapely.points(points))
            station = np.interp(dist, dists, samples[:, 0])
            pos = np.column_stack(
                [np.interp(dist, dists, axes[:, i]) for i in range(2)]
            )
            n = np.column_stack(
                [np.interp(dist, dists, normals[:, i]) for i in range(2)]
            )
            lane = ((points - pos) * n).sum(axis=1)
            return np.interp(dist, dists, samples[:, 5]), np.column_stack(
                (lane / 6, -station / 8)
            )
        y = 0.072 if kind == "side-street" else 0.102
        return np.full(len(points), y), points / (6 if kind == "side-street" else 3)

    bounds = corridor.bounds
    for x in range(math.floor(bounds[0] / TILE), math.ceil(bounds[2] / TILE)):
        for z in range(math.floor(bounds[1] / TILE), math.ceil(bounds[3] / TILE)):
            tile = box(x * TILE, z * TILE, (x + 1) * TILE, (z + 1) * TILE)
            if not corridor.intersects(tile):
                continue
            tile_road = road.intersection(tile)
            layer = {}
            for key, tree in trees.items():
                hits = tree.query(tile, predicate="intersects")
                built = shapely.union_all(tree.geometries[hits]).intersection(tile)
                layer[key] = built.intersection(allowed[key])
            old = tile_road.intersection(layer["drive"])
            side = layer["drive"].difference(reserved)
            walk = layer["walk"].difference(reserved).difference(layer["drive"])
            source_areas["drive"].append(side)
            source_areas["walk"].append(walk)
            for kind, shape in zip(KINDS, [old, tile_road.difference(old), side, walk]):
                pts = [t for poly in polygons(shape) for t in tessellate(poly)]
                writer.add(f"{kind}-{x}-{z}", pts, kind, frame)
                metrics[kind] += shape.area
    writer.save(folder / "street-network.glb")
    # Clip the older generic road strips only where the imported streets provide coverage.
    masks = {k: shapely.union_all(v).buffer(0.35) for k, v in source_areas.items()}
    remaining = {}
    for i, line, key in legacy:
        if not line.intersects(masks[key]):
            continue
        parts = shapely.get_parts(line.difference(masks[key]))
        remaining[i] = [
            [[round(x, 2), round(z, 2)] for x, z in p.coords]
            for p in parts
            if p.geom_type == "LineString" and p.length > 0.35
        ]
    route_axis = LineString(course["points"])
    sample = shapely.line_interpolate_point(
        route_axis, np.arange(0, route_axis.length, 2)
    )
    all_roads = shapely.union_all(face_layers["drive"])
    matched = shapely.dwithin(sample, all_roads, 1.5)
    summary = {
        "source": SOURCE,
        "sourceName": "1960s JingAn area of Shanghai",
        "author": "Rob Li",
        "license": "CC BY 4.0",
        "licenseURL": "https://creativecommons.org/licenses/by/4.0/",
        "originalSha256": hashlib.sha256(args.model.read_bytes()).hexdigest(),
        "sourceArchive": "https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-040/"
        + UID
        + ".glb",
        "registration": {"matrixXZ": AFFINE.tolist(), "offsetXZ": OFFSET.tolist()},
        "sourceTrianglesInCorridor": counts,
        "meshAreaM2": {k: round(v, 1) for k, v in metrics.items()},
        "alignedCenterlinePercent": round(100 * matched.mean(), 1),
        "changes": "截取原模型的道路、步道和广场网格，按现有地理坐标配准、裁切、合并重叠面并重新三角化。驾驶路面依据本地分段断面补足，材质改用米制扫描沥青。",
        "roadRemainders": remaining,
    }
    (folder / "street-network.json").write_text(
        json.dumps(summary, ensure_ascii=False, separators=(",", ":")) + "\n"
    )
    print(
        "Author road coverage",
        summary["alignedCenterlinePercent"],
        "%",
        summary["meshAreaM2"],
        len(writer.meshes),
        "chunks",
    )


if __name__ == "__main__":
    main()
