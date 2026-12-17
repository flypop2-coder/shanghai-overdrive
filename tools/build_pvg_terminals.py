"""Convert the original GPL FlightGear ZSPD scenery and register newer OSM terminal wings.

uv run --with numpy --with pillow --with shapely --with osmium python tools/build_pvg_terminals.py SOURCE_ROOT SHANGHAI_PBF GLTFPACK
SOURCE_ROOT contains the original Objects/e120n30/e121n31 contents, including 4939339.stg.
Geometry in the exported GLB uses local metres, with X east, Y up and Z south.
"""

import argparse
import hashlib
import io
import json
import math
import struct
import subprocess
import tempfile
from collections import defaultdict
from itertools import pairwise
from pathlib import Path

import numpy as np
import osmium
from PIL import Image
from shapely import constrained_delaunay_triangles
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

OUT = Path(__file__).resolve().parents[1] / "dist/assets/routes/pudong-airport"
SX = 111195 * math.cos(math.radians(31.226))
ORIGIN = np.array([29300, 9050])
UPSTREAM = (
    "https://github.com/20161229a/ZSPD/tree/173d3412dd93277852e4e3710d441acb6f82ed5d"
)
TERMINALS = {41128791: "T1", 39023151: "T2", 469939227: "S1", 727016358: "S2"}
TOWERS = {
    "pvg_control_tower": 469352132,
    "pvg_control_center": 469352134,
    "pvg_control_tower_side_building": 469352130,
    "pvg_side_control_center": 326267137,
}
EAST = 958378356


def coords(lon, lat):
    return np.array([(lon - 121.496) * SX, (31.226 - lat) * 111195]) - ORIGIN


class AirportMap(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.polys = {}

    def way(self, w):
        if not len(w.nodes) or not w.nodes[0].location.valid():
            return
        n = w.nodes[0]
        if not 121.785 < n.lon < 121.84 or not 31.125 < n.lat < 31.17:
            return
        if w.id in TERMINALS or w.id in TOWERS.values() or w.id == EAST:
            self.polys[w.id] = Polygon([coords(n.lon, n.lat) for n in w.nodes])


class Gltf:
    def __init__(self):
        self.buf = bytearray()
        self.j = {
            "asset": {"version": "2.0"},
            "scene": 0,
            "scenes": [{"nodes": []}],
            "nodes": [],
            "meshes": [],
            "bufferViews": [],
            "accessors": [],
            "materials": [],
            "images": [],
            "textures": [],
        }
        self.mat = {}
        self.img = {}
        self.input_files = set()

    def view(self, data):
        i = len(self.j["bufferViews"])
        self.j["bufferViews"].append(
            {"buffer": 0, "byteOffset": len(self.buf), "byteLength": len(data)}
        )
        self.buf.extend(data)
        self.buf.extend(bytes(-len(self.buf) % 4))
        return i

    def accessor(self, data, n):
        a = np.asarray(data, dtype="<f4").reshape(-1, n)
        rec = {
            "bufferView": self.view(a.tobytes()),
            "componentType": 5126,
            "count": len(a),
            "type": "VEC" + str(n),
        }
        if n == 3:
            rec.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        self.j["accessors"].append(rec)
        return len(self.j["accessors"]) - 1

    def material(self, name, color, rough=0.67, metal=0.08, texture=None):
        if name in self.mat:
            return self.mat[name]
        pbr = {
            "baseColorFactor": [*color, 1.0],
            "metallicFactor": metal,
            "roughnessFactor": rough,
        }
        if texture is not None:
            self.input_files.add(texture)
            raw = texture.read_bytes()
            key = hashlib.sha256(raw).digest()
            if key not in self.img:
                im = Image.open(io.BytesIO(raw)).convert("RGB")
                im.thumbnail((640, 640))
                f = io.BytesIO()
                im.save(f, "JPEG", quality=88, optimize=True)
                index = len(self.j["images"])
                self.img[key] = index
                self.j["images"].append(
                    {"bufferView": self.view(f.getvalue()), "mimeType": "image/jpeg"}
                )
                self.j["textures"].append({"source": index})
            pbr["baseColorTexture"] = {"index": self.img[key]}
        self.j["materials"].append(
            {"name": name, "pbrMetallicRoughness": pbr, "doubleSided": True}
        )
        index = len(self.j["materials"]) - 1
        self.mat[name] = index
        return index

    def node(self, name, batches):
        prims = []
        for mat, parts in batches.items():
            if not parts:
                continue
            data = np.concatenate(parts)
            ap = {
                "POSITION": self.accessor(data[:, :3], 3),
                "NORMAL": self.accessor(data[:, 3:6], 3),
            }
            if data.shape[1] > 6:
                ap["TEXCOORD_0"] = self.accessor(data[:, 6:8], 2)
            prims.append({"attributes": ap, "material": mat})
        if not prims:
            return
        self.j["scenes"][0]["nodes"].append(len(self.j["nodes"]))
        self.j["nodes"].append({"name": name, "mesh": len(self.j["meshes"])})
        self.j["meshes"].append({"name": name, "primitives": prims})

    def write(self, path):
        self.j["buffers"] = [{"byteLength": len(self.buf)}]
        j = json.dumps(self.j, separators=(",", ":")).encode()
        j += b" " * (-len(j) % 4)
        path.write_bytes(
            struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(self.buf))
            + struct.pack("<I4s", len(j), b"JSON")
            + j
            + struct.pack("<I4s", len(self.buf), b"BIN\0")
            + self.buf
        )


def ac_objects(path):
    lines = iter(path.read_text().splitlines())
    verts = []
    tris = []
    uv = []
    texture = None
    for s in lines:
        if s.startswith("OBJECT "):
            if tris:
                yield np.array(verts), np.array(tris), np.array(uv), texture
            tris = []
            uv = []
            texture = None
        elif s.startswith("texture "):
            texture = path.parent / s.split('"')[1]
        elif s.startswith("numvert "):
            verts = [
                list(map(float, next(lines).split()[:3]))
                for _ in range(int(s.split()[1]))
            ]
        elif s.startswith("refs "):
            p = [next(lines).split() for _ in range(int(s.split()[1]))]
            for i in range(2, len(p)):
                corners = [p[j] for j in (0, i - 1, i)]
                tris.append([int(c[0]) for c in corners])
                uv.extend([[float(c[1]), 1 - float(c[2])] for c in corners])
    if tris:
        yield np.array(verts), np.array(tris), np.array(uv), texture


def convert_original(g, src, osm, roof_faces):
    buildings = []
    for line in (src / "4939339.stg").read_text().splitlines():
        r = line.split()
        if len(r) < 6 or r[0] != "OBJECT_STATIC":
            continue
        path = src / Path(r[1]).with_suffix(".ac")
        key = path.stem
        if key not in ("ZSPD1", "ZSPD2") and key not in TOWERS:
            continue
        ident = {"ZSPD1": 39023151, "ZSPD2": 41128791}.get(key, TOWERS.get(key))
        name = TERMINALS.get(ident, key)
        h = math.radians(90 - float(r[5]))
        rot = np.array([[math.cos(h), math.sin(h)], [-math.sin(h), math.cos(h)]])
        xyz = list(ac_objects(path))
        g.input_files.add(path)
        anchor = coords(*map(float, r[2:4]))
        world = np.concatenate([v[:, [0, 2]] @ rot + anchor for v, _, _, _ in xyz])
        xy = osm.polys[ident]
        mn = world.min(0)
        mx = world.max(0)
        # The simulator's old tower compound is displaced from the modern
        # tower/office outlines. Register each original mesh independently.
        if key in TOWERS:
            anchor += np.array(xy.centroid.coords[0]) - (mn + mx) / 2
        elif name == "T2":
            anchor += np.array([-6.0, -22.0])
        else:
            anchor += np.array([2.0, 0.0])
        min_y = min(v[:, 1].min() for v, *_ in xyz)
        batches = defaultdict(list)
        for v, f, uv, texture in xyz:
            v[:, [0, 2]] = v[:, [0, 2]] @ rot + anchor
            v[:, 1] -= min_y
            pos = v[f]
            n = np.cross(pos[:, 1] - pos[:, 0], pos[:, 2] - pos[:, 0])
            length = np.linalg.norm(n, axis=1)
            valid = length > 1e-8
            if name in ("T1", "T2"):
                roof_faces.extend(pos[valid & (n[:, 1] > length * 0.7)])
            # Many SketchUp faces have an explicitly duplicated reverse side.
            # The exported surfaces are already double-sided. Keep one copy.
            _, ids = np.unique(np.round(v, 4), axis=0, return_inverse=True)
            _, first = np.unique(np.sort(ids[f], axis=1), axis=0, return_index=True)
            unique = np.zeros(len(pos), dtype=bool)
            unique[first] = True
            valid &= unique
            n = n[valid] / length[valid, None]
            if texture is None:
                mat = g.material("PVG_structure", (0.64, 0.66, 0.66))
            else:
                tint = (0.94, 0.94, 0.94)
                slot = texture.stem
                if name in ("T1", "T2"):
                    slot = {"4": "1", "5": "2", "6": "3"}.get(slot, slot)
                    slot = "terminal_" + slot
                else:
                    slot = "tower_" + slot
                mat = g.material("FG_" + slot, tint, 0.52, 0.13, texture)
                g.input_files.add(texture)
            batches[mat].append(
                np.column_stack(
                    (
                        pos[valid].reshape(-1, 3),
                        np.repeat(n, 3, axis=0),
                        uv.reshape(-1, 3, 2)[valid].reshape(-1, 2),
                    )
                )
            )
        g.node(name, batches)
        buildings.append({"name": name, "osm": ident})
    return buildings


class Skin:
    """Accumulate consistently oriented faces by material."""

    def __init__(self):
        self.faces = defaultdict(list)

    def tri(self, m, a, b, c):
        self.faces[m].append((a, b, c))

    def quad(self, m, a, b, c, d):
        self.tri(m, a, b, c)
        self.tri(m, a, c, d)

    def write(self, g, name):
        batches = {}
        for m, t in self.faces.items():
            v = np.array(t)
            n = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])
            lengths = np.linalg.norm(n, axis=1)
            keep = lengths > 1e-7
            batches[m] = [
                np.column_stack(
                    (
                        v[keep].reshape(-1, 3),
                        np.repeat(n[keep] / lengths[keep, None], 3, axis=0),
                    )
                )
            ]
        g.node(name, batches)


def shell(g, osm, roof_faces):
    """The continuous S1/S2 roof is cut to their union, eliminating a wall
    and duplicate roof down the shared centre. Use the principal apron grid."""
    poly = unary_union([osm.polys[469939227], osm.polys[727016358]])
    skin = Skin()
    metal = g.material("PVG_shell", (0.69, 0.69, 0.65), 0.55, 0.23)
    seam = g.material("PVG_shell_seam", (0.52, 0.54, 0.53), 0.60, 0.20)
    podium = g.material("PVG_podium", (0.40, 0.43, 0.43))
    glazing = g.material("PVG_gallery_glass", (0.13, 0.22, 0.25), 0.32, 0.36)
    frame = g.material("PVG_glazing_frame", (0.53, 0.58, 0.58), 0.47, 0.27)
    floor = g.material("PVG_spandrel", (0.31, 0.34, 0.34), 0.6, 0.20)
    from shapely.affinity import rotate

    angle = 18.6
    poly = rotate(poly, angle, origin=(0, 0))
    if poly.geom_type == "Polygon":
        parts = [poly]
    else:
        parts = list(poly.geoms)
    rad = math.radians(-angle)
    co, si = math.cos(rad), math.sin(rad)

    def pt(x, z, y):
        return [co * x - si * z, y, si * x + co * z]

    for part in parts:
        boundary = part.boundary
        # A vertical glazed ribbon and horizontal spandrels wrap each true
        # facade, including the concave corners where the wings open up.
        for ring in [part.exterior, *part.interiors]:
            for a, b in zip(ring.coords, list(ring.coords)[1:]):
                a, b = np.array(a), np.array(b)
                l = np.linalg.norm(b - a)
                if l < 0.1:
                    continue

                def wall(c, y, h, start=a, end=b):
                    skin.quad(c, pt(*start, y), pt(*end, y), pt(*end, h), pt(*start, h))

                wall(podium, 0, 4.4)
                wall(glazing, 4.4, 18.8)
                wall(metal, 18.8, 19.6)
                norm = (
                    np.array([b[1] - a[1], a[0] - b[0]])
                    / l
                    * (-0.07 if not ring.is_ccw else 0.07)
                )
                for y in [8.4, 12.6, 16.8]:
                    wall(floor, y, y + 0.32, a + norm, b + norm)
                steps = max(1, round(l / 5.2))
                for k in range(steps):
                    s = a + (b - a) * k / steps + norm
                    wall(frame, 4.4, 18.8, s, s + (b - a) / l * 0.20)
        l, t, r, b = part.bounds

        # The vaulted modules rise from the perimeter, with the tallest
        # shells following the wide central halls. Actual roof pitch varies.
        def height(x, z, boundary=boundary):
            d = boundary.distance(Point(x, z))
            return (
                19.6
                + min(9.0, d * 0.29)
                + (1.5 - 1.5 * math.cos(2 * math.pi * z / 36)) * min(1.0, d / 12)
            )

        for ix in range(math.floor(l / 8), math.ceil(r / 8)):
            a = ix * 8
            for iz in range(math.floor(t / 6), math.ceil(b / 6)):
                z = iz * 6
                piece = part.intersection(box(a, z, a + 8, z + 6))
                if piece.area < 0.02:
                    continue
                for tri in constrained_delaunay_triangles(piece).geoms:
                    if tri.area < 0.001:
                        continue
                    p = list(tri.exterior.coords)[:3]
                    m = metal
                    if iz % 6 == 0 and m == metal:
                        m = seam
                    pts = [pt(x, y, height(x, y)) for x, y in p]
                    if (
                        np.cross(
                            np.subtract(pts[1], pts[0]), np.subtract(pts[2], pts[0])
                        )[1]
                        < 0
                    ):
                        pts.reverse()
                    roof_faces.append(pts)
                    skin.tri(m, *pts)
    skin.write(g, "Satellite_S1_S2")


def prism(skin, ring, bottom, top, side, cap):
    if len(ring) < 3:
        return
    p = Polygon(ring)
    if not p.is_valid:
        p = p.buffer(0)
    if p.geom_type != "Polygon":
        return

    def xyz(q, y):
        return [q[0], y, q[1]]

    for a, b in zip(p.exterior.coords, list(p.exterior.coords)[1:]):
        skin.quad(side, xyz(a, bottom), xyz(b, bottom), xyz(b, top), xyz(a, top))
    for tri in constrained_delaunay_triangles(p).geoms:
        face = list(tri.exterior.coords)[:3]
        pts = [xyz(q, top) for q in face]
        if np.cross(np.subtract(pts[1], pts[0]), np.subtract(pts[2], pts[0]))[1] < 0:
            pts.reverse()
        skin.tri(cap, *pts)


def circular(skin, center, low, high, r, rad_top, mat, n=12):
    def at(i, r, y):
        a = 2 * math.pi * i / n
        return [center[0] + r * math.cos(a), y, center[1] + r * math.sin(a)]

    for i in range(n):
        skin.quad(
            mat,
            at(i, r, low),
            at(i, rad_top, high),
            at(i + 1, rad_top, high),
            at(i + 1, r, low),
        )
        skin.tri(
            mat,
            at(i, rad_top, high),
            [center[0], high, center[1]],
            at(i + 1, rad_top, high),
        )


def airport_bridges(g, overlay, roof_faces):
    # Lift each surveyed skylight onto the actual triangles of the imported
    # roof, which has a different height along each vaulted bay.
    triangles = np.asarray(roof_faces)
    horizontal = triangles[:, :, [0, 2]]
    lo = horizontal.min(axis=1)
    hi = horizontal.max(axis=1)

    def roof_at(p):
        ids = np.flatnonzero(np.all((lo <= p) & (p <= hi), axis=1))
        if not len(ids):
            return None
        shape = horizontal[ids]
        u = shape[:, 1] - shape[:, 0]
        v = shape[:, 2] - shape[:, 0]
        d = p - shape[:, 0]
        det = u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]
        a = (d[:, 0] * v[:, 1] - d[:, 1] * v[:, 0]) / det
        b = (u[:, 0] * d[:, 1] - u[:, 1] * d[:, 0]) / det
        ok = (a >= -1e-7) & (b >= -1e-7) & (a + b <= 1.000001)
        if not np.any(ok):
            return None
        y = triangles[ids, :, 1]
        return float(
            (y[:, 0] + a * (y[:, 1] - y[:, 0]) + b * (y[:, 2] - y[:, 0]))[ok].max()
        )

    records = overlay.read_text().splitlines()
    defs = [
        r.split(" ", 1)[1].split("/")[-1]
        for r in records
        if r.startswith("POLYGON_DEF ")
    ]
    chunks = defaultdict(Skin)
    glass = g.material("PVG_bridge_glass", (0.126, 0.21, 0.245), 0.36, 0.22)
    metal = g.material("PVG_airbridge_metal", (0.58, 0.62, 0.64), 0.58, 0.24)
    dark = g.material("PVG_bellows", (0.105, 0.12, 0.128), 0.85, 0.02)
    rubber = g.material("PVG_dolly", (0.085, 0.094, 0.1), 0.82, 0.06)
    count = defaultdict(int)
    current = None
    for s in records:
        if s.startswith("BEGIN_POLYGON "):
            current = defs[int(s.split()[1])]
            p = []
        elif s.startswith("POLYGON_POINT "):
            r = s.split()
            p.append(coords(float(r[1]), float(r[2])))
        elif current and s == "END_POLYGON":
            if not p:
                current = None
                continue
            # Batches have local bounds, allowing Three to cull bridges behind
            # the camera without issuing a draw for every individual gate.
            key = tuple((np.mean(p, axis=0) // 510).astype(int))
            skin = chunks[key]
            if current == "term_roof_long_skylight_01.fac" and len(p) >= 2:
                a, b = p[:2]
                direction = b - a
                length = np.linalg.norm(direction)
                if length < 2:
                    continue
                normal = np.array([-direction[1], direction[0]]) / length
                previous = None
                for t in np.linspace(0.015, 0.985, max(7, int(length / 3))):
                    center = a + direction * t
                    half = min(3.4, length * 0.074) * math.sin(t * math.pi) ** 0.65
                    points = [center - normal * half, center, center + normal * half]
                    heights = [roof_at(point) for point in points]
                    if None in heights:
                        previous = None
                        continue
                    section = [
                        [v[0], y + (0.85 if j == 1 else 0.16), v[1]]
                        for j, (v, y) in enumerate(zip(points, heights))
                    ]
                    if previous:
                        for k in (0, 1):
                            skin.quad(
                                glass,
                                previous[k],
                                section[k],
                                section[k + 1],
                                previous[k + 1],
                            )
                    previous = section
                count["roofLightAxes"] += 1
            elif current.startswith("Jetway_") and len(p) > 1:
                count["boardingSegments"] += 1
                # The gateway path has a rotunda, sleeve and short swivelling cab.
                # A two-point facade is a simple bridge extension without a cab.
                glazed = "glass" in current
                for a, b in pairwise(p):
                    length = np.linalg.norm(b - a)
                    if length < 0.15:
                        continue
                    right = np.array([-(b - a)[1], (b - a)[0]]) / length
                    width = 1.62
                    ring = [
                        a - right * width,
                        b - right * width,
                        b + right * width,
                        a + right * width,
                    ]
                    prism(skin, ring, 4.05, 4.68, metal, metal)
                    prism(skin, ring, 4.68, 6.73, glass if glazed else metal, metal)
                    prism(skin, ring, 6.73, 7.03, metal, metal)
                if len(p) >= 3:
                    circular(skin, p[0], 3.9, 7.35, 1.85, 1.85, metal, 8)
                    t = p[-2] * 0.67 + p[-1] * 0.33
                    circular(skin, t, 0.6, 4.1, 0.36, 0.31, metal, 5)
                    circular(skin, t, 0.04, 0.64, 0.69, 0.63, rubber, 6)
                    circular(skin, p[-1], 4.05, 6.9, 1.34, 1.48, dark, 7)
            elif (
                current.startswith(
                    ("term_bridge_01", "term_bridge_02", "term_bridge_joint")
                )
                and len(p) > 2
            ):
                count["fixedConcourseFootprints"] += 1
                prism(skin, p, 3.95, 4.65, metal, metal)
                prism(skin, p, 4.65, 7.44, glass, metal)
                prism(skin, p, 7.44, 8.15, metal, metal)
                if len(p) <= 12:
                    for a, b in zip(p, p[1:] + [p[0]]):
                        l = np.linalg.norm(b - a)
                        if l < 6.5:
                            continue
                        steps = max(2, round(l / 20))
                        for k in range(1, steps):
                            c = a + (b - a) * k / steps
                            circular(skin, c, 0.06, 4, 0.33, 0.27, metal, 4)
            current = None
    for (x, z), skin in sorted(chunks.items()):
        skin.write(g, f"PVG_boarding_bridges_{x}_{z}")
    return count


def east_tower(g, osm):
    poly = osm.polys[EAST]
    center = np.array(poly.centroid.coords[0])
    s = Skin()
    mat = g.material("PVG_control_concrete", (0.54, 0.56, 0.53))
    glass = g.material("PVG_cab_glass", (0.105, 0.18, 0.21), 0.30, 0.28)
    roof = g.material("PVG_cab_fascia", (0.80, 0.80, 0.76), 0.46, 0.19)
    # Separate eastern tower: use its mapped plinth and approximate exterior
    # height, rather than duplicating the original main tower.
    prism(s, list(poly.exterior.coords)[:-1], 0, 3.6, mat, mat)
    for lo, hi, r1, r2, k in [
        (3.6, 30.5, 3.4, 2.85, mat),
        (30.5, 32.1, 2.85, 5.2, mat),
        (32.1, 33.0, 5.1, 5.35, roof),
        (33.0, 36.4, 5.05, 5.95, glass),
        (36.4, 37.1, 6.12, 6.12, roof),
        (37.1, 37.6, 6.1, 2.4, roof),
    ]:
        circular(s, center, lo, hi, r1, r2, k, 12)
    s.write(g, "PVG_east_control_tower")


def sources_archive(g, src, osm, overlay):
    import lzma
    import tarfile

    archive = OUT / "terminal-model-source.tar.xz"
    notice = (
        "Original ZSPD terminal scenery by 20161229a with third-party FlightGear airport objects.\n"
        "Author and unmodified upstream: " + UPSTREAM + "\n"
        "GNU GPL v2 or later. Geometry converted to glTF, georegistered, textures compressed.\n"
        "Included are the actual OSM footprints (© OpenStreetMap contributors, ODbL 1.0), "
        "and the relevant unmodified lines of the publicly released Gateway ZSPD overlay "
        "(GPL v2+, see terminals.json).\n"
        "Rebuild here using meshoptimizer gltfpack on PATH and Python 3 with numpy, Pillow, "
        "shapely>=2.1, and osmium:\n"
        "python build_pvg_terminals.py . footprints.json gltfpack ZSPD-bridges.txt --output out\n"
    ).encode()
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode="w") as tar:

        def put(name, data):
            meta = tarfile.TarInfo(name)
            meta.size = len(data)
            meta.mode = 0o644
            meta.mtime = 0
            tar.addfile(meta, io.BytesIO(data))

        put("NOTICE.txt", notice)
        put("LICENSE", (src / "LICENSE").read_bytes())
        footprints = {k: list(v.exterior.coords) for k, v in sorted(osm.polys.items())}
        put("footprints.json", json.dumps(footprints, separators=(",", ":")).encode())
        lines = overlay.read_text().splitlines()
        defs = [s for s in lines if s.startswith("POLYGON_DEF ")]
        # Keep the definition order (references are numeric) and copy the
        # complete unmodified bridge records the released mesh derives from.
        subset = list(defs)
        enable = False
        for row in lines:
            if row.startswith("BEGIN_POLYGON "):
                file = defs[int(row.split()[1])].split("/")[-1]
                enable = file.startswith(
                    (
                        "Jetway_",
                        "term_bridge_01",
                        "term_bridge_02",
                        "term_bridge_joint",
                        "term_roof_long_skylight_01",
                    )
                )
            if enable:
                subset.append(row)
            if row == "END_POLYGON":
                enable = False
        put("ZSPD-bridges.txt", ("\n".join(subset) + "\n").encode())
        put("build_pvg_terminals.py", Path(__file__).read_bytes())
        used = {p.relative_to(src).as_posix() for p in g.input_files}
        lines = [
            s
            for s in (src / "4939339.stg").read_text().splitlines()
            if len(s.split()) >= 2
            and str(Path(s.split()[1]).with_suffix(".ac")) in used
        ]
        put("4939339.stg", ("\n".join(lines) + "\n").encode())
        for p in sorted(g.input_files):
            put(str(p.relative_to(src)), p.read_bytes())
    archive.write_bytes(lzma.compress(raw.getvalue(), preset=9))


def main():
    global OUT
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("source", type=Path)
    ap.add_argument("pbf", type=Path)
    ap.add_argument("gltfpack")
    ap.add_argument("gateway", type=Path, help="ZSPD.txt from the Gateway archive")
    ap.add_argument("--output", type=Path, default=OUT)
    args = ap.parse_args()
    osm = AirportMap()
    OUT = args.output
    OUT.mkdir(parents=True, exist_ok=True)
    if args.pbf.suffix == ".json":
        osm.polys = {
            int(i): Polygon(p) for i, p in json.loads(args.pbf.read_text()).items()
        }
    else:
        osm.apply_file(str(args.pbf), locations=True, idx="flex_mem")
    g = Gltf()
    roof_faces = []
    rows = convert_original(g, args.source, osm, roof_faces)
    shell(g, osm, roof_faces)
    east_tower(g, osm)
    counts = airport_bridges(g, args.gateway, roof_faces)
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp) / "pvg.glb"
        g.write(path)
        subprocess.run(
            [
                args.gltfpack,
                "-i",
                str(path),
                "-o",
                str(OUT / "terminals.glb"),
                "-cc",
                "-kn",
                "-km",
                "-vp",
                "16",
            ],
            check=True,
        )
    sources_archive(g, args.source, osm, args.gateway)
    info = {
        "origin": ORIGIN.tolist(),
        "models": rows,
        "satellites": [469939227, 727016358],
        "eastTower": EAST,
        "bridgeCounts": dict(counts),
        "accuracy": "T1/T2及主塔台采用原作者公开模型。在影像和地图轮廓上复核各楼位置。S1/S2按实际连体轮廓重建，屋面起伏、幕墙模数、东塔台与廊桥立面高度属于估计。",
        "sources": [
            {
                "subject": "航站楼与塔台原模型",
                "author": "20161229a and FlightGear contributors",
                "license": "GPL-2.0-or-later",
                "url": UPSTREAM,
                "source": "terminal-model-source.tar.xz",
            },
            {
                "subject": "S1/S2及两座控制塔的地图轮廓",
                "url": "https://www.openstreetmap.org/way/469939227",
                "license": "© OpenStreetMap contributors, ODbL 1.0",
            },
            {
                "subject": "卫星厅曲面模块和设计资料",
                "url": "https://redbox-files.b-cdn.net/rshp/assets/uploads/10140_PudongSatelliteTerminal_JS_zh_cn_1.pdf",
            },
            {
                "subject": "卫星厅实际钢结构、玻璃外墙与开放情况",
                "url": "https://www.shairport.com/mtjj/info_itemid_20099.html",
            },
            {
                "subject": "浦东机场规划图及各期航站区位置",
                "url": "https://www.shanghaiairport.com/uploadfiles/2024/08/20240805170511033.pdf",
            },
            {
                "subject": "登机桥折点及固定连廊",
                "url": "https://gateway.x-plane.com/airports/ZSPD/show",
                "license": "GPL-2.0-or-later",
                "source": "terminal-model-source.tar.xz",
            },
        ],
    }
    (OUT / "terminals.json").write_text(
        json.dumps(info, ensure_ascii=False, separators=(",", ":")) + "\n"
    )
    print(
        json.dumps(
            {
                "counts": dict(counts),
                "origModels": len(rows),
                "bytes": (OUT / "terminals.glb").stat().st_size,
                "sourceArchive": (OUT / "terminal-model-source.tar.xz").stat().st_size,
            }
        )
    )


if __name__ == "__main__":
    main()
