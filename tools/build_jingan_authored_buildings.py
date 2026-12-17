"""Crop an existing Shanghai 3D model to the game's Xintiandi–Jing'an route.

Download the unaltered GLB at the URL in jingan-buildings-source.json and run:

  python tools/build_jingan_authored_buildings.py SOURCE.glb \
    dist/assets/routes/xintiandi-jingan \
    --context tools/jingan-buildings-context.json --output OUTPUT_DIRECTORY

Dependencies: NumPy, Shapely 2, Pillow. Normal game builds consume the baked GLB.
The OSM-indexed modern course is the clipping mask. All retained building mesh
faces, splits, roof pitches, joint topology and window imagery come from Rob Li.
"""

import argparse
import collections
import hashlib
import io
import json
import math
import struct
from functools import lru_cache
from pathlib import Path

import numpy as np
import shapely as sh
from PIL import Image
from shapely.geometry import LineString, Polygon
from shapely.strtree import STRtree

SOURCE_SHA = "1788a30104131b3d84b68c4972fdfa730f5cd05c0e2fe42ae7ed67488427feb6"
SOURCE_PAGE = "https://sketchfab.com/3d-models/1960s-jingan-area-of-shanghai-4a2e5e14ec964a94b40689e8ab5e2bdb"
SOURCE_DOWNLOAD = "https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-040/4a2e5e14ec964a94b40689e8ab5e2bdb.glb"
A = np.array(
    [
        [0.99881347856, 0.00000291139, -3171.07738104],
        [-0.00000191725, 0.99889220396, 383.71302831],
    ]
)


def world(xz):
    return xz @ A[:, :2].T + A[:, 2]


@lru_cache(maxsize=None)
def attr(i):
    accessor = j["accessors"][i]
    view = j["bufferViews"][accessor["bufferView"]]
    dtype = np.dtype(
        {5126: "<f4", 5125: "<u4", 5123: "<u2", 5121: "u1"}[accessor["componentType"]]
    )
    components = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[accessor["type"]]
    offset = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
    stride = view.get("byteStride", dtype.itemsize * components)
    return np.ndarray(
        (accessor["count"], components),
        dtype,
        binary,
        offset,
        strides=(stride, dtype.itemsize),
    )


def tris(mesh):
    primitive = j["meshes"][mesh]["primitives"][0]
    vertices = attr(primitive["attributes"]["POSITION"])
    return vertices[attr(primitive["indices"]).reshape(-1, 3)]


def make_poly(row):
    polygon = Polygon(row[2], row[4])
    return polygon if polygon.is_valid else polygon.buffer(0)


def load_inputs(source_path, route_dir, context_path):
    global j, binary, line, city, rows, polys, tree, special, special_poly, ctx
    source = source_path.read_bytes()
    if hashlib.sha256(source).hexdigest() != SOURCE_SHA:
        raise ValueError(
            "Source GLB differs from the attributed archive. Source mesh indices and projection must be verified again."
        )
    json_size = struct.unpack_from("<I", source, 12)[0]
    j = json.loads(source[20 : 20 + json_size])
    binary = source[28 + json_size :]
    route = json.loads((route_dir / "track.json").read_text())
    city = json.loads((route_dir / "city.json").read_text())
    ctx = json.loads(context_path.read_text())
    line = LineString(route["points"])
    rows = city["buildings"]
    polys = [make_poly(row) for row in rows]
    tree = STRtree(polys)
    special = set(route.get("excludeBuildings", ())) | {
        place["osmWay"] for place in route["landmarks"]
    }
    protected = [polygon for polygon, row in zip(polys, rows) if row[5] in special]
    for outline in ctx["reserve"].values():
        polygon = Polygon(outline)
        protected.append(polygon if polygon.is_valid else polygon.buffer(0))
    special_poly = sh.union_all(protected)


class DSU:
    def __init__(self, size):
        self.p = list(range(size))

    def root(self, a):
        p = self.p
        while a != p[a]:
            p[a] = p[p[a]]
            a = p[a]
        return a

    def union(self, a, b):
        a = self.root(a)
        b = self.root(b)
        if a != b:
            self.p[b] = a


def make_components():
    verts = []
    face_keys = []
    mid = []
    vtx = 0
    for m in range(1, 20):
        prim = j["meshes"][m]["primitives"][0]
        raw = attr(prim["attributes"]["POSITION"])
        face = attr(prim["indices"]).reshape(-1, 3)
        verts.append(raw)
        face_keys.append(face.astype("int64") + vtx)
        vtx += len(raw)
        mid.extend((m, i) for i in range(len(face)))
    xyz = np.vstack(verts)
    snapped, iv = np.unique(
        np.rint(xyz * 30).astype("int32"), axis=0, return_inverse=True
    )
    faces = iv[np.vstack(face_keys)]
    dsu = DSU(len(snapped))
    for a, b, c in faces:
        dsu.union(a, b)
        dsu.union(a, c)
    grouped = collections.defaultdict(list)
    for v, (m, i) in zip(faces[:, 0], mid):
        grouped[dsu.root(v)].append((m, i))
    mt = {m: tris(m) for m in range(1, 20)}
    groups = []
    for cl, ids in grouped.items():
        by_m = collections.defaultdict(list)
        for m, i in ids:
            by_m[m].append(i)
        xyz = np.vstack([mt[m][fi] for m, fi in by_m.items()])
        rx = world(xyz[:, :, [0, 2]])
        heights = xyz[:, :, 1]
        d1 = rx[:, 1] - rx[:, 0]
        d2 = rx[:, 2] - rx[:, 0]
        vec = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]
        keep = abs(vec) > 0.02
        if not any(keep):
            continue
        # Union roofs in the child's local metric coordinate frame after registration.
        p = sh.union_all(sh.polygons(rx[keep]), grid_size=0.05)
        if p.is_empty or p.area < 6:
            continue
        d = p.distance(line)
        if d > 520:
            continue
        hi = float(heights.max())
        lo = float(heights.min())
        if d > max(145, min(520, hi * 3.2)):
            continue
        if not p.is_valid:
            p = p.buffer(0)
        if special_poly.intersects(p) and special_poly.intersection(p).area > max(
            3.0, 0.025 * p.area
        ):
            continue
        groups.append(
            {
                "key": cl,
                "by_m": by_m,
                "p": p,
                "dist": d,
                "height": hi,
                "base": lo,
                "area": p.area,
                "tri": len(ids),
            }
        )
    print("components", len(grouped), "selected nearby", len(groups), flush=True)
    return groups


def match(groups):
    proposed = []
    for comp in groups:
        p = comp["p"]
        winners = []
        for i in tree.query(p, predicate="intersects"):
            r = rows[i]
            t = polys[i]
            if r[5] in special or t.area < 3:
                continue
            overlap = p.intersection(t).area
            if overlap / max(t.area, 0.01) > 0.72 and overlap > min(18, p.area * 0.14):
                winners.append((i, overlap))
        if not winners:
            continue
        combined = sh.union_all([polys[i] for i, _ in winners]).buffer(0)
        inter = combined.intersection(p).area
        ratio = inter / (p.area + combined.area - inter)
        if ratio < 0.72 or inter / p.area < 0.81:
            continue
        others = [
            i
            for i in tree.query(p, predicate="intersects")
            if i not in [a for a, _ in winners]
            and p.intersection(polys[i]).area > max(4.0, polys[i].area * 0.25)
        ]
        if others:
            continue
        comp.update(
            ids=[int(rows[i][5]) for i, _ in winners],
            rows=[int(i) for i, _ in winners],
            iou=ratio,
            coverage=inter / p.area,
        )
        proposed.append(comp)
    # Overlapping part models may share a mapped building. Do not render duplicate
    # identical shells; select the candidate with the closest current floorplan.
    selected = []
    consumed = set()
    for group in sorted(proposed, key=lambda g: (g["iou"], g["tri"]), reverse=True):
        if any(k in consumed for k in group["ids"]):
            continue
        selected.append(group)
        consumed.update(group["ids"])
    return selected


measure = {
    442103687: (
        153.0,
        "https://www.siadr.com/projectdetails/5d9f33d4e4d1cc0239a8f817/",
    ),
}
# Number of original window bands/verticals in one source image tile. The
# archived conversion puts metric UVs straight into [0,1], multiplying windows
# by entire metres. Map the *same* photographed/detail-band texture at storey scale.
texture_grid = {
    1: (9, 3),
    2: (3, 3),
    3: (3, 4),
    4: (3, 2),
    5: (3, 4),
    6: (3, 3),
    7: (4, 2),
}
facade_slots = {1: 1, 3: 2, 5: 3, 8: 4, 10: 5, 11: 6, 13: 7, 19: 3}
linear = lambda s: np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)


def texture_variant(img_id):
    im = j["images"][img_id]
    v = j["bufferViews"][im["bufferView"]]
    s = v.get("byteOffset", 0)
    src = Image.open(io.BytesIO(binary[s : s + v["byteLength"]])).convert("RGB")
    src.thumbnail((512, 512), Image.Resampling.LANCZOS)
    rgb = np.asarray(src).astype("float32") / 255.0
    # The source glass is an emission pass on a black wall. For daytime use
    # its original masks, frames and visible interiors in the glass albedo too.
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722])
    g = np.clip(lum * 12, 0, 1)[:, :, None]
    wall = np.array([0.83, 0.82, 0.79]) if img_id < 5 else np.array([0.79, 0.79, 0.78])
    tint = np.array([0.22, 0.30, 0.36]) if img_id < 5 else np.array([0.20, 0.29, 0.32])
    interior = np.clip(tint + rgb * 0.33, 0, 1)
    final = (1 - g) * wall + g * interior
    b = io.BytesIO()
    Image.fromarray(np.rint(final * 255).astype("uint8")).save(
        b, format="JPEG", quality=89, optimize=True, subsampling=0
    )
    return b.getvalue()


def build(groups, out):
    bins = bytearray()
    views = []
    acc = []
    imgs = []
    textures = []
    materials = []

    def add_bin(b, target=None, stride=None):
        while len(bins) % 4:
            bins.append(0)
        off = len(bins)
        bins.extend(b)
        v = {"buffer": 0, "byteOffset": off, "byteLength": len(b)}
        if target:
            v["target"] = target
        if stride:
            v["byteStride"] = stride
        views.append(v)
        return len(views) - 1

    def accessor(a, typ, ndtype, fmt, target, normalized=False):
        a = np.ascontiguousarray(a, dtype=ndtype)
        idx = add_bin(a.tobytes(), target)
        w = {"bufferView": idx, "componentType": typ, "count": len(a), "type": fmt}
        if normalized:
            w["normalized"] = True
        if fmt == "VEC3" and typ == 5126:
            w.update(
                min=a.min(0).astype(float).tolist(), max=a.max(0).astype(float).tolist()
            )
        acc.append(w)
        return len(acc) - 1

    used_slots = sorted({facade_slots.get(m, 0) for g in groups for m in g["by_m"]})
    material_index = {slot: index for index, slot in enumerate(used_slots)}
    for slot in used_slots:
        mat = {
            "name": "Author vertex finishes"
            if slot == 0
            else "Rob Li window band " + str(slot),
            "doubleSided": True,
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.86, 0.86, 0.86, 1.0]
                if slot == 0
                else [1, 1, 1, 1],
                "metallicFactor": 0.03 if slot == 0 else 0.12,
                "roughnessFactor": 0.79 if slot == 0 else 0.52,
            },
        }
        if slot:
            img = texture_variant(slot)
            imgs.append(
                {
                    "name": j["materials"][
                        next(k for k, v in facade_slots.items() if v == slot)
                    ]["name"]
                    + " · daylight",
                    "mimeType": "image/jpeg",
                    "bufferView": add_bin(img),
                }
            )
            textures.append({"sampler": 0, "source": len(imgs) - 1})
            mat["pbrMetallicRoughness"]["baseColorTexture"] = {
                "index": len(textures) - 1
            }
        materials.append(mat)
    cells = collections.defaultdict(lambda: collections.defaultdict(list))
    metas = []
    height_methods = collections.Counter()
    for g in groups:
        x, z = g["p"].centroid.coords[0]
        cell = (math.floor(x / 480), math.floor(z / 480))
        indices = g["rows"]
        ybase = g["base"]
        orig_h = g["height"]
        target_h = orig_h
        target_base = ybase
        authority = None
        if len(indices) == 1:
            r = rows[indices[0]]
            wid = str(r[5])
            if wid == "372180397":
                # The nine-storey field belongs to the setback centre, not the six-storey street eave.
                # The independent registered street-front model supplies the stepped skyline.
                target_h = 22.6
                method = "six-storey street eave, estimated from the building photograph"
            elif int(wid) in measure:
                target_h, authority = measure[int(wid)]
                method = "architect"
            elif wid in ctx["measuredHeights"]:
                target_h = ctx["measuredHeights"][wid]
                method = "OSM height"
            elif wid in ctx["levels"]:
                target_h = r[0]
                method = "OSM storeys"
            elif abs(orig_h - r[0]) > 2.0:
                target_h = r[0]
                method = "current city estimate"
            else:
                method = "author"
            target_base = r[1]
            floors = ctx["levels"].get(wid)
        else:
            method = "author (connected volumes)"
            floors = None
        height_methods[method] += 1
        factor = (target_h - target_base) / max(0.4, (orig_h - ybase))
        # Each author roof polygon and facade face is preserved. Scaling all original
        # heights together keeps ridges, parapets and multi-pitch faces connected.
        factor = max(0.12, factor)
        fy = (
            (target_h - target_base) / floors
            if floors and floors > 0
            else (3.8 if target_h > 60 else 3.15)
        )
        fy = float(np.clip(fy, 2.55, 5.4))
        for m, chosen in g["by_m"].items():
            prim = j["meshes"][m]["primitives"][0]
            att = prim["attributes"]
            vids = np.unique(attr(prim["indices"]).reshape(-1, 3)[chosen])
            sel = attr(prim["indices"]).reshape(-1, 3)[chosen]
            indices_new = np.searchsorted(vids, sel).reshape(-1)
            xyz = attr(att["POSITION"])[vids].copy().astype("float64")
            h = (xyz[:, 1] - ybase) * factor + target_base
            xy = world(xyz[:, [0, 2]])
            xyz[:, [0, 2]] = xy
            xyz[:, 1] = h
            xyz[:, 0] -= cell[0] * 480 + 240
            xyz[:, 2] -= cell[1] * 480 + 240
            normals = attr(att["NORMAL"])[vids].copy().astype("f4")
            normals[:, 1] /= factor
            normals /= np.maximum(
                0.0001, np.linalg.norm(normals, axis=1, keepdims=True)
            )
            if "COLOR_0" in att:
                oc = attr(att["COLOR_0"])[vids][:, :3].copy().astype("f4")
            else:
                oc = np.ones((len(vids), 3), "f")
            # Keep the source colours and local variation, reducing the red/ochre bias
            # of its historical display palette to fit the contemporary daylight sky.
            lum = (oc @ np.array([0.2126, 0.7152, 0.0722]))[:, None]
            col = oc * 0.48 + lum * 0.52
            col = (
                np.clip(0.40 + col * 0.58, 0.18, 1)
                if m in facade_slots
                else np.clip(0.12 + col * 0.84, 0.1, 1)
            )
            slot = facade_slots.get(m, 0)
            if slot:
                uv = attr(att["TEXCOORD_0"])[vids].copy().astype("f4")
                cols, rows_tex = texture_grid[slot]
                bw = 1.5 if slot == 1 else 3.3 if slot < 6 else 2.7
                uv[:, 0] /= cols * bw
                uv[:, 1] = (uv[:, 1] - 1) * factor / (rows_tex * fy) + 1
            else:
                uv = None
            cells[cell][slot].append((xyz, normals, col, uv, indices_new))
        metas.append(
            {
                "ids": g["ids"],
                "names": [
                    ctx["names"][str(w)] for w in g["ids"] if str(w) in ctx["names"]
                ],
                "cell": list(cell),
                "station": round(line.project(g["p"].centroid)),
                "roadDistance": round(g["dist"], 1),
                "footprintIoU": round(g["iou"], 4),
                "sourceHeight": round(orig_h, 2),
                "revisedHeight": round(target_h, 2),
                "heightBasis": method,
                "sourceTriangles": g["tri"],
            }
        )
    meshes = []
    nodes = []
    tri_total = 0
    v_total = 0
    mat_cpu = 0
    for cell, mats in sorted(cells.items()):
        primitives = []
        for slot, gr in sorted(mats.items()):
            vertices = np.concatenate([g[0] for g in gr])
            norm = np.concatenate([g[1] for g in gr])
            colors = np.concatenate([g[2] for g in gr])
            idx = []
            off = 0
            for pos, _, _, _, indices in gr:
                idx.append(indices + off)
                off += len(pos)
            ix = np.concatenate(idx)
            a = {
                "POSITION": accessor(vertices, 5126, "<f4", "VEC3", 34962),
                "NORMAL": accessor(norm, 5126, "<f4", "VEC3", 34962),
                "COLOR_0": accessor(
                    np.column_stack([np.rint(colors * 255), np.full(len(colors), 255)]),
                    5121,
                    "u1",
                    "VEC4",
                    34962,
                    True,
                ),
            }
            if slot:
                a["TEXCOORD_0"] = accessor(
                    np.concatenate([g[3] for g in gr]), 5126, "<f4", "VEC2", 34962
                )
            primitives.append(
                {
                    "attributes": a,
                    "indices": accessor(
                        ix.reshape(-1, 1), 5123, "<u2", "SCALAR", 34963
                    ),
                    "material": material_index[slot],
                }
            )
            v_total += len(vertices)
            tri_total += len(ix) // 3
        name = "JingAn_{}_{}".format(*cell)
        nodes.append(
            {
                "name": name,
                "mesh": len(meshes),
                "translation": [cell[0] * 480 + 240, 0, cell[1] * 480 + 240],
                "extras": {"streamCell": list(cell), "cellSize": 480},
            }
        )
        meshes.append({"name": name, "primitives": primitives})
    while len(bins) % 4:
        bins.append(0)
    descriptor = {
        "asset": {
            "version": "2.0",
            "generator": "Shanghai Overdrive · registered static GLB crop",
            "copyright": "Jing’an source buildings and window maps by Rob Li (LiBinZyu), CC BY 4.0. Map © OpenStreetMap contributors, ODbL 1.0.",
        },
        "scene": 0,
        "scenes": [
            {
                "name": "Rob Li · registration to the present Xintiandi–Jing’an route",
                "nodes": list(range(len(nodes))),
                "extras": {
                    "osmReplacementIds": sorted(
                        {wid for g in groups for wid in g["ids"]}
                    ),
                    "source": "https://sketchfab.com/3d-models/1960s-jingan-area-of-shanghai-4a2e5e14ec964a94b40689e8ab5e2bdb",
                    "author": "Rob Li (LiBinZyu)",
                    "license": "CC BY 4.0",
                    "cellSize": 480,
                },
            }
        ],
        "nodes": nodes,
        "meshes": meshes,
        "materials": materials,
        "images": imgs,
        "textures": textures,
        "samplers": [
            {"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}
        ],
        "accessors": acc,
        "bufferViews": views,
        "buffers": [{"byteLength": len(bins)}],
    }
    enc = json.dumps(descriptor, separators=(",", ":"), ensure_ascii=False).encode()
    enc += b" " * (-len(enc) % 4)
    blob = (
        struct.pack("<4sII", b"glTF", 2, 28 + len(enc) + len(bins))
        + struct.pack("<II", len(enc), 0x4E4F534A)
        + enc
        + struct.pack("<II", len(bins), 0x004E4942)
        + bins
    )
    (out / "jingan-authored-buildings.glb").write_bytes(blob)
    mid = sorted(set(i for g in groups for i in g["ids"]))
    (out / "covered-ids.json").write_text(json.dumps(mid, separators=(",", ":")) + "\n")
    stats = {
        "authorVolumes": len(groups),
        "matchedBuildingIds": len(mid),
        "cells": len(cells),
        "primitives": sum(len(m["primitives"]) for m in meshes),
        "vertices": v_total,
        "triangles": tri_total,
        "modelBytes": len(blob),
        "heightCalibration": dict(height_methods),
    }
    print(stats, flush=True)
    return stats, metas


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("route", type=Path)
    parser.add_argument(
        "--context",
        type=Path,
        default=Path(__file__).with_name("jingan-buildings-context.json"),
    )
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    load_inputs(args.source, args.route, args.context)
    args.output.mkdir(parents=True, exist_ok=True)
    groups = match(make_components())
    stats, features = build(groups, args.output)
    iou = np.array([item["footprintIoU"] for item in features])
    report = {
        "title": "新天地至静安寺 · Rob Li 原有静安城区模型裁切",
        "author": "Rob Li (LiBinZyu)",
        "sourceTitle": "1960s JingAn area of Shanghai",
        "source": SOURCE_PAGE,
        "originalGLB": SOURCE_DOWNLOAD,
        "originalSha256": SOURCE_SHA,
        "license": "CC BY 4.0",
        "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
        "map": "© OpenStreetMap contributors · ODbL 1.0",
        "mapLicense": "https://www.openstreetmap.org/copyright",
        "registration": {
            "description": "Original GLB mesh POSITION x,z in metres, before Sketchfab root scale; local X/Z -> same route coordinates as track.json; rANSAC inlier vertex error relative to contemporary OSM geometry. This is source alignment, not street-view survey accuracy.",
            "affineRowsXZ": A.tolist(),
            "fitPairs": 15459,
            "inliers": 15300,
            "medianInlierPairMetres": 0.105,
            "p90PairMetres": 0.228,
        },
        "changes": "Only complete source building components with verified modern footprint overlap were kept. Omitted displaced, replaced and duplicated objects and the existing four independently modelled heritage sites. Original indexed wall and roof geometry, face UVs and seven source channel types are preserved. The authored window material detail was rebalanced for daytime, translated to a mobile PBR albedo and tiled at storey scale. Locally documented current building heights, storey counts, or the route's estimated heights are used where indicated per volume. Six of the source's window images occur in this crop.",
        "limits": "The title refers to an artistic 1960s treatment. Geometry matches the contemporary route but the distributed window imagery, many generic elevations and estimated building heights are not street-by-street as-built surveys.",
        "groundedLandmarkHeight": {
            "id": 442103687,
            "name": "新锦江大酒店",
            "height": 153.0,
            "source": "https://www.siadr.com/projectdetails/5d9f33d4e4d1cc0239a8f817/",
        },
        "streetEave": {
            "id": 372180397,
            "estimatedHeight": 22.6,
            "source": "https://www.thepaper.cn/newsDetail_forward_26592977",
            "note": "Six storeys along the main frontage. The setback seventh storey at the east corner and nine-storey centre are in the independent photograph-based elevations."
        },
        "coverage": {
            "minimumFootprintIoU": round(float(iou.min()), 4),
            "medianFootprintIoU": round(float(np.median(iou)), 4),
            "p05FootprintIoU": round(float(np.percentile(iou, 5)), 4),
            "streets": {
                name: sum(
                    a["station"] >= first and a["station"] < end for a in features
                )
                for name, first, end in [
                    ("马当路", 0, 509),
                    ("淮海中路", 509, 1503),
                    ("瑞金一路", 1503, 2074),
                    ("石门一路", 2074, 2877),
                    ("南京西路", 2877, 999999),
                ]
            },
        },
        "scene": stats,
        "volumes": features,
    }
    (args.output / "jingan-buildings-source.json").write_text(
        json.dumps(report, ensure_ascii=False, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    main()
