"""Build the confirmed Bellagio north-bank waterfront wall segment; metres, local east/up/south frame."""

import json, math, struct, hashlib
from collections import defaultdict
from pathlib import Path
import argparse
import numpy as np
from shapely.geometry import LineString

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--output", type=Path, required=True)
arg = parser.parse_args()
out = arg.output
out.mkdir(parents=True, exist_ok=True)
# Actual OSM 8002009 north-bank vertices, west to east, supplemented by a point
# interpolated on the final survey line. The chosen limits lie between the bridge approaches.
path = np.array(
    [
        [-1319.84, -2281.08],
        [-1303.91, -2282.61],
        [-1288.05, -2282.80],
        [-1264.26, -2283.37],
        [-1257.82, -2283.01],
    ]
)
alignment = LineString(path)
length = alignment.length
cell = [-3, -5]
origin = np.array([cell[0] * 480 + 240, cell[1] * 480 + 240])


def unit(v):
    return v / np.linalg.norm(v)


def point(s, side, y):
    q = alignment.interpolate(max(0, min(length, s)))
    p = np.array(q.coords[0])
    l = np.array(alignment.interpolate(max(0, s - 0.16)).coords[0])
    r = np.array(alignment.interpolate(min(length, s + 0.16)).coords[0])
    v = unit(r - l)
    # Positive transverse distance points to dry land (north); the flood face
    # stays on its actual mapped shoreline, physically separate from car bounds.
    normal = np.array([v[1], -v[0]])
    p = p + normal * side
    return [p[0] - origin[0], y, p[1] - origin[1]]


verts = []
norms = []
colours = []
indices = []


def face(a, b, c, d, col):
    base = len(verts)
    v = np.array([a, b, c, d])
    n = unit(np.cross(v[1] - v[0], v[2] - v[0]))
    verts.extend(v)
    norms.extend([n] * 4)
    # IEC sRGB to glTF linear vertex colour, so the in-game physical daylight
    # does not turn the grey masonry into emissive white.
    sr = np.array(col) / 255.0
    rgb = np.where(sr < 0.04045, sr / 12.92, ((sr + 0.055) / 1.055) ** 2.4)
    colours.extend([rgb] * 4)
    indices.extend([base, base + 1, base + 2, base, base + 2, base + 3])


def solid(s, e, left, right, lo, hi, col):
    a, b, c, d = [point(*x, lo) for x in [(s, left), (e, left), (e, right), (s, right)]]
    A, B, C, D = [point(*x, hi) for x in [(s, left), (e, left), (e, right), (s, right)]]
    face(a, A, B, b, col)
    face(c, C, D, d, col)
    face(d, D, A, a, col)
    face(b, B, C, c, col)
    face(A, D, C, B, col)


# Building intervals at each bend prevents straight cuts across the water.
cuts = [0, *np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
base = (143, 143, 132)
low = (151, 151, 140)
joint = (153, 153, 145)
cap = (187, 185, 173)
for s, e in zip(cuts, cuts[1:]):
    solid(s, e, 0.035, 0.50, -1.0, 1.0, joint)
    solid(s, e, -0.12, 0.51, -0.69, 0.075, base)
    solid(s, e, -0.075, 0.51, 0.075, 0.17, low)
    solid(s, e, -0.072, 0.58, 0.99, 1.10, cap)
    solid(s, e, -0.028, 0.54, 0.89, 0.99, (177, 178, 168))
# Individual visible facing stones and a shallow recessed joint between courses.
shades = [(166, 167, 157), (171, 171, 159), (164, 165, 157), (168, 170, 161)]
for row, (lo, hi) in enumerate([(0.185, 0.53), (0.548, 0.885)]):
    pieces = math.ceil(length / 1.05)
    pitch = length / pieces
    offset = 0.5 * pitch * row
    for n in range(pieces + 1):
        s = max(0, n * pitch - offset)
        e = min(length, (n + 1) * pitch - offset)
        if e - s < 0.06:
            continue
        a, b = point(s + 0.009, 0.022, lo), point(e - 0.009, 0.022, lo)
        A, B = point(s + 0.009, 0.022, hi), point(e - 0.009, 0.022, hi)
        face(a, A, B, b, shades[(n + row) % 4])
        a, b = point(s + 0.009, 0.517, lo), point(e - 0.009, 0.517, lo)
        A, B = point(s + 0.009, 0.517, hi), point(e - 0.009, 0.517, hi)
        face(b, B, A, a, shades[(n + row + 1) % 4])
# The photograph shows regularly spaced square piers with projecting flat caps.
# End piers are kept within the photographed reach; none span pedestrian access.
n = 10
for x in np.linspace(0.4, length - 0.4, n):
    solid(x - 0.235, x + 0.235, -0.035, 0.65, 0.15, 1.41, (177, 178, 166))
    solid(x - 0.273, x + 0.273, -0.077, 0.69, 1.36, 1.46, (180, 179, 165))
    solid(x - 0.303, x + 0.303, -0.109, 0.72, 1.46, 1.52, (192, 190, 177))
buffer = bytearray()
views = []
ac = []


def attr(v, typ, comp, dtype, target):
    arr = np.asarray(v, dtype=dtype)
    buffer.extend(b"\0" * (-len(buffer) % 4))
    start = len(buffer)
    buffer.extend(arr.tobytes())
    views.append(
        {"buffer": 0, "byteOffset": start, "byteLength": arr.nbytes, "target": target}
    )
    o = {
        "bufferView": len(views) - 1,
        "type": typ,
        "componentType": comp,
        "count": len(arr),
    }
    if typ == "VEC3":
        o.update(min=arr.min(axis=0).tolist(), max=arr.max(axis=0).tolist())
    ac.append(o)
    return len(ac) - 1


ats = {
    "POSITION": attr(verts, "VEC3", 5126, "<f4", 34962),
    "NORMAL": attr(norms, "VEC3", 5126, "<f4", 34962),
    "COLOR_0": attr(colours, "VEC3", 5126, "<f4", 34962),
}
idx = attr(indices, "SCALAR", 5123, "<u2", 34963)
buffer.extend(b"\0" * (-len(buffer) % 4))
g = {
    "asset": {
        "version": "2.0",
        "copyright": "Mesh geometry for Shanghai Overdrive. Mapped shoreline © OpenStreetMap contributors (ODbL 1.0).",
    },
    "scene": 0,
    "scenes": [{"name": "北苏州路北岸 · 宝丽嘉前临水防汛石墙", "nodes": [0]}],
    "nodes": [
        {
            "name": "Suzhou_Creek_Bellagio_North_Bank",
            "mesh": 0,
            "translation": [float(origin[0]), 0, float(origin[1])],
            "extras": {"streamCell": cell, "cellSize": 480},
        }
    ],
    "meshes": [{"primitives": [{"attributes": ats, "indices": idx, "material": 0}]}],
    "materials": [
        {
            "name": "浅灰色砌石及压顶",
            "doubleSided": True,
            "pbrMetallicRoughness": {"roughnessFactor": 0.93, "metallicFactor": 0.01},
        }
    ],
    "accessors": ac,
    "bufferViews": views,
    "buffers": [{"byteLength": len(buffer)}],
}
j = json.dumps(g, ensure_ascii=False, separators=(",", ":")).encode()
j += b" " * (-len(j) % 4)
raw = (
    struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(buffer))
    + struct.pack("<II", len(j), 0x4E4F534A)
    + j
    + struct.pack("<II", len(buffer), 0x4E4942)
    + buffer
)
(out / "quay-edge.glb").write_bytes(raw)
source = {
    "title": "北苏州路 · 北岸宝丽嘉酒店前防汛墙中段",
    "license": "Original mesh adaptation CC BY 4.0; underlying OpenStreetMap ODbL 1.0. Cited reference photographs and municipal orthophoto are not embedded or redistributed.",
    "alignment": {
        "way": 8002009,
        "outline": "https://www.openstreetmap.org/way/8002009",
        "copyright": "https://www.openstreetmap.org/copyright",
        "centerlineXZ": path.tolist(),
        "lengthMetres": round(length, 2),
        "stationMetres": [310, 374],
        "minRoadCentreDistanceApproxMetres": 7.0,
        "minimumClearanceToSurveyedMotorEdgeMetres": 4.56,
        "clearanceStationMetres": 373.4,
        "scope": "Short uninterrupted north-bank frontage west of Zhapu Road Bridge and east of Sichuan Road Bridge. The neighbouring platforms, landings and bridge approaches lie outside this segment.",
    },
    "evidence": [
        {
            "publisher": "上观新闻 / 上海虹口",
            "title": "热门！在北苏州路街拍成新时尚~",
            "date": "2023-03-13",
            "article": "https://sghexport.shobserver.com/html/baijiahao/2023/03/13/981004.html",
            "photo": "https://sghimages.shobserver.com/img/catch/2023/03/13/fd47d463-2202-4eda-a721-c8f1a9e584fe.jpg",
            "observed": "The photograph looks from Zhapu Road Bridge toward Sichuan Road Bridge and the post-office clock. The Bellagio facade identifies the north bank. The foreground shows pale solid masonry, a raised coping course, closely fitted stone panels and recurring square posts with caps.",
        },
        {
            "publisher": "上海安墨吉建筑规划设计有限公司",
            "article": "https://www.amj-sh.com/h-nd-31.html",
            "observed": "The design team documents the pedestrian riverfront reconstruction at this site.",
        },
        {
            "publisher": "上海市测绘院 · 天地图上海",
            "year": "2024",
            "service": "https://map4.shanghai-map.net/arcgis/rest/services/shyx2024/MapServer",
            "observed": "North-bank outline and clear span checked independently in the 2024 orthophoto at level 18; no image pixels from the aerial service are shipped.",
        },
    ],
    "uncertainty": "The visible wall form and shore position are verified. Pier spacing (about 6.8 m), blocks, coping widths, elevations, colours and joints are estimated from the photographs. Geometry ends before either bridge or an access opening. It is a visual waterside feature only.",
    "mesh": {
        "bytes": len(raw),
        "triangles": len(indices) // 3,
        "materials": 1,
        "sha256": hashlib.sha256(raw).hexdigest(),
    },
}
(out / "quay-edge-source.json").write_text(
    json.dumps(source, ensure_ascii=False, indent=2) + "\n"
)
print(source["mesh"], round(length, 2))
