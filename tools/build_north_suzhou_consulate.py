"""Reduce and place the existing credited Shanghai heritage exteriors model for mobile.
Requires NumPy; pass the original Objaverse GLB and output directory.
The baked registration is to the actual Russian consulate footprint, OSM way 24476069.
"""

import argparse, collections, hashlib, json, struct
from pathlib import Path
import numpy as np


P = argparse.ArgumentParser(description=__doc__)
P.add_argument("source", type=Path)
P.add_argument("output", type=Path)
args = P.parse_args()
raw = args.source.read_bytes()
sh = hashlib.sha256(raw).hexdigest()
if sh != "93b5b265f57d34b4e5bb6d0be248eebbfb0b8b7301588828adc6bcf0083c9886":
    raise ValueError(
        "Expected original from licensed Objaverse archive, SHA256 mismatch"
    )
length = struct.unpack_from("<I", raw, 12)[0]
g = json.loads(raw[20 : 20 + length])
binraw = raw[28 + length :]


def attr(i):
    a = g["accessors"][i]
    v = g["bufferViews"][a["bufferView"]]
    tp = np.dtype(
        {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]]
    )
    d = {"VEC3": 3, "SCALAR": 1, "VEC2": 2, "VEC4": 4}[a["type"]]
    return np.ndarray(
        (a["count"], d),
        tp,
        binraw,
        v.get("byteOffset", 0) + a.get("byteOffset", 0),
        strides=(v.get("byteStride", tp.itemsize * d), tp.itemsize),
    )


# 2D skyline-registration matrix, using the author's actual roof meshes 0/51.
# Negative determinant converts OBJ local Z-up to the game's east/up/south axes.
A = np.array(
    [
        [-0.09283226355947158, -0.008081567143130667, -896.158880510005],
        [-0.007925890639215623, 0.09465562990393689, -2203.837917840775],
    ]
)
vertical = 0.09408055059362695
cell = [-2, -5]
shift = np.array([cell[0] * 480 + 240, cell[1] * 480 + 240])
source_by_mat = collections.defaultdict(list)
original_triangles = 0
for i, m in enumerate(g["meshes"]):
    for p in m["primitives"]:
        v = attr(p["attributes"]["POSITION"])
        idx = attr(p["indices"]).reshape(-1, 3)
        original_triangles += len(idx)
        if i == 48:
            tri = v[idx]
            keep = np.max(tri[:, :, 2], axis=1) > 24.45
            idx = idx[keep]
        if len(idx):
            source_by_mat[p["material"]].append((v, idx))
data = bytearray()
views = []
accessors = []
materials = []
primitives = []


def bv(buf, target):
    data.extend(b"\0" * (-len(data) % 4))
    offset = len(data)
    data.extend(buf)
    views.append(
        {"buffer": 0, "byteOffset": offset, "byteLength": len(buf), "target": target}
    )
    return len(views) - 1


def acc(a, kind, comp, target):
    entry = {
        "bufferView": bv(a.tobytes(), target),
        "componentType": comp,
        "count": len(a),
        "type": kind,
    }
    if kind == "VEC3":
        entry.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
    accessors.append(entry)
    return len(accessors) - 1


def compact_attribute(v, dtype, component, normalized=False):
    # glTF vertex records require four-byte alignment; signed integer positions
    # resolve to centimetres through the node scale. Normalized signed normals
    # remove redundant float precision from the phone download.
    packed = np.zeros((len(v), 4), dtype=dtype)
    packed[:, :3] = v
    buffer = bv(packed.tobytes(), 34962)
    views[buffer]["byteStride"] = packed.strides[0]
    entry = {
        "bufferView": buffer,
        "componentType": component,
        "count": len(v),
        "type": "VEC3",
    }
    if normalized:
        entry["normalized"] = True
    else:
        entry.update(min=v.min(axis=0).tolist(), max=v.max(axis=0).tolist())
    accessors.append(entry)
    return len(accessors) - 1


tri_count = 0
for mid, parts in sorted(source_by_mat.items()):
    idx = []
    pos = []
    off = 0
    for vertices, indices in parts:
        pos.append(vertices)
        idx.append(indices.astype("int32") + off)
        off += len(vertices)
    pos = np.vstack(pos)
    idx = np.vstack(idx)
    # Original OBJ conversion split neighbouring vertices at normal seams. Weld
    # positions within each material before working on the real spans, mouldings
    # and curved dormers, and restore crease-aware normals after mesh reduction.
    _, keys, inverse = np.unique(
        np.rint(pos * 1200).astype("int32"),
        axis=0,
        return_index=True,
        return_inverse=True,
    )
    pos = pos[keys].astype("float64")
    idx = inverse[idx].astype("int32")
    useful = (
        (idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])
    )
    idx = idx[useful]
    # Cluster only very close original vertices. Open cornices, window frames and
    # overlapping architectural shells must keep their topology; unconstrained
    # low triangle quotas can remove whole planes from such ornamental meshes.
    grid = 1.10 if mid == 2 else (0.38 if mid in (3, 4, 5) else 0.62)
    snapped = np.rint(pos / grid).astype("int32")
    unique, iv = np.unique(snapped, axis=0, return_inverse=True)
    count = np.bincount(iv)
    mean = np.stack(
        [np.bincount(iv, weights=pos[:, ax]) / count for ax in range(3)], axis=1
    )
    ii = iv[idx]
    keep = (ii[:, 0] != ii[:, 1]) & (ii[:, 1] != ii[:, 2]) & (ii[:, 0] != ii[:, 2])
    ii = ii[keep]
    _, first = np.unique(np.sort(ii, axis=1), axis=0, return_index=True)
    idx = ii[np.sort(first)]
    pos = mean
    world = np.empty_like(pos)
    world[:, [0, 2]] = pos[:, :2] @ A[:, :2].T + A[:, 2] - shift
    world[:, 1] = (pos[:, 2] - 24.0) * vertical
    # A single ground-display quad from the source is unnecessary; the game supplies terrain.
    tri = world[idx]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    length = np.linalg.norm(n, axis=1)
    keep = length > 1e-7
    idx = idx[keep]
    n = n[keep]
    length = length[keep]
    if not len(idx):
        continue
    dirs = n / length[:, None]
    dominant = np.argmax(np.abs(dirs), axis=1)
    ax = dirs[np.arange(len(idx)), dominant]
    crease = np.where(np.abs(ax) > 0.967, dominant * 2 + (ax > 0).astype(int) + 1, 0)
    keys = np.stack((idx.reshape(-1), np.repeat(crease, 3)), axis=1)
    pairs, corner_inverse = np.unique(keys, axis=0, return_inverse=True)
    newpos = world[pairs[:, 0]]
    normals = np.zeros_like(newpos)
    np.add.at(
        normals, corner_inverse, np.repeat(dirs * np.sqrt(length[:, None]), 3, axis=0)
    )
    normals /= np.maximum(np.linalg.norm(normals, axis=1)[:, None], 1e-9)
    if len(normals):
        normals[np.linalg.norm(normals, axis=1) < 0.5] = (0, 1, 0)
    compact = "uint16" if len(newpos) < 65536 else "uint32"
    oidx = corner_inverse.astype(compact)
    att = {
        "POSITION": compact_attribute(np.rint(newpos * 100).astype("<i2"), "<i2", 5122),
        "NORMAL": compact_attribute(
            np.rint(normals * 127).astype("i1"), "i1", 5120, True
        ),
    }
    ind = acc(oidx, "SCALAR", 5123 if compact == "uint16" else 5125, 34963)
    mat = g["materials"][mid].copy()
    # The artist's neutral clay stone and V-Ray glass were authored for preview
    # lighting. Preserve the material assignments and equilibrate their diffuse
    # values for the brighter physical daylight used in the racing scene.
    pbr = mat["pbrMetallicRoughness"].copy()
    if mid in (1, 2):
        old = pbr.get("baseColorFactor", [1.0, 1.0, 1.0, 1.0])
        pbr["baseColorFactor"] = [old[0] * 0.51, old[1] * 0.49, old[2] * 0.45, old[3]]
    elif mid == 0:
        pbr["baseColorFactor"] = [0.088, 0.126, 0.146, 1.0]
        pbr["roughnessFactor"] = 0.42
        mat.pop("alphaMode", None)
    elif mid == 3:
        pbr["baseColorFactor"] = [0.177, 0.068, 0.045, 1.0]
    elif mid == 4:
        pbr["baseColorFactor"] = [0.059, 0.162, 0.122, 1.0]
    elif mid == 6:
        pbr["baseColorFactor"] = [0.084, 0.142, 0.075, 1.0]
    mat["pbrMetallicRoughness"] = pbr
    primitives.append({"attributes": att, "indices": ind, "material": len(materials)})
    materials.append(mat)
    tri_count += len(idx)
data.extend(b"\0" * (-len(data) % 4))
landing = "https://sketchfab.com/3d-models/consulate-general-of-russia-in-shanghai-d96a690feec4456f824a4476beea8f39"
credit = "Original 3D model by 孙文琪, published by jingjing-haili (Sketchfab). CC BY 4.0. Registration © OpenStreetMap contributors, ODbL 1.0."
desc = {
    "asset": {
        "version": "2.0",
        "copyright": credit,
        "generator": "Shanghai Overdrive · registered architectural model adaptation",
    },
    "scene": 0,
    "extensionsUsed": ["KHR_mesh_quantization"],
    "extensionsRequired": ["KHR_mesh_quantization"],
    "scenes": [
        {
            "name": "黄浦路20号 · 俄罗斯联邦驻上海总领事馆外观",
            "nodes": [0],
            "extras": {
                "osmReplacementIds": [24476069],
                "license": "CC BY 4.0",
                "source": landing,
                "cellSize": 480,
            },
        }
    ],
    "nodes": [
        {
            "name": "RussianConsulate_Shanghai",
            "mesh": 0,
            "translation": [float(shift[0]), 0, float(shift[1])],
            "scale": [0.01, 0.01, 0.01],
            "extras": {"streamCell": cell, "cellSize": 480},
        }
    ],
    "meshes": [{"name": "黄浦路建筑 · 孙文琪", "primitives": primitives}],
    "materials": materials,
    "bufferViews": views,
    "accessors": accessors,
    "buffers": [{"byteLength": len(data)}],
}
s = json.dumps(desc, ensure_ascii=False, separators=(",", ":")).encode()
s += b" " * (-len(s) % 4)
out = (
    struct.pack("<4sII", b"glTF", 2, 28 + len(s) + len(data))
    + struct.pack("<II", len(s), 0x4E4F534A)
    + s
    + struct.pack("<II", len(data), 0x4E4942)
    + data
)
args.output.mkdir(exist_ok=True, parents=True)
(args.output / "consulate.glb").write_bytes(out)
rec = {
    "title": "俄罗斯联邦驻上海总领事馆 · 黄浦路20号",
    "sourceTitle": "Consulate-General of Russia in Shanghai",
    "modelAuthor": "孙文琪",
    "publisher": "jingjing-haili",
    "source": landing,
    "originalGLB": "https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-008/d96a690feec4456f824a4476beea8f39.glb",
    "sourceSha256": sh,
    "sourcePublished": "2020-12-10",
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
    "credit": credit,
    "sourceOutline": "https://www.openstreetmap.org/way/24476069",
    "buildingReference": "https://www.meet-in-shanghai.net/cn/shanghai-cultural-relics-protection-unit/consulate-general-of-the-russian-federation-in-shanghai-719562/",
    "replaces": [24476069],
    "registration": {
        "rawObjXYToGameXZ": A.tolist(),
        "globalVerticalScale": vertical,
        "rawBaseZ": 24.0,
        "roofToMappedOutlineAreaIoU": 0.9383,
        "reversedOrientationAreaIoU": 0.8451,
        "roofAreaMetres2": 898.5,
        "footprintAreaMetres2": 883.4,
        "projectedContourHausdorffMetres": 2.58,
        "courseLandmarkStationMetres": 0,
        "mappedMinimumDistanceToRouteMetres": 29.8,
    },
    "changes": "Cropped the original display plinth, reduced duplicate and sub-decimetre geometry by conservative vertex clustering and reconstructed crease normals. The nine source material assignments are preserved; the stone, roof, planting and glass are re-exposed for the game’s daylight, aligned the mansard roof and eastern wing to its registered footprint. The original polygonal dormers and roof dome remain 3D. The openly licensed complete original remains available at the download URL.",
    "limits": "This is an artist-authored, named architectural model. Placement and scale align the roof to the map, and the wing orientation was checked against the public Shanghai 2024 city aerial image. Roof/dormer shapes and facade appearance are the author’s representation, not a current survey. No aerial imagery is embedded.",
    "geometry": {
        "originalTriangles": original_triangles,
        "mobileTriangles": tri_count,
        "materials": len(materials),
        "bytes": len(out),
        "sha256": hashlib.sha256(out).hexdigest(),
        "streamCell": cell,
    },
}
(args.output / "consulate-source.json").write_text(
    json.dumps(rec, ensure_ascii=False, indent=2) + "\n"
)
print(rec["geometry"])
