"""Build the georeferenced Pudong residential models in metres.

Run from the game root with NumPy, Pillow and mapbox-earcut. Each site's JSON records
the mapped footprints, visual references and uncertainty for its own model.
"""
import argparse
from collections import defaultdict
import hashlib
import importlib
import json
import math
from pathlib import Path
import struct
import subprocess

import mapbox_earcut
import numpy as np

DIRECTORY = Path(__file__).resolve().parents[1] / "dist/assets/shanghai/residences"


def linear(hex_color):
    values = bytes.fromhex(hex_color.lstrip("#"))
    if len(values) != 3:
        raise ValueError(hex_color)
    return [round((v / 255 / 12.92 if v <= 10 else ((v / 255 + .055) / 1.055) ** 2.4), 5)
            for v in values]


def open_ring(points):
    ring = []
    for point in points:
        p = tuple(point)
        if not ring or p != ring[-1]:
            ring.append(p)
    if ring and ring[0] == ring[-1]:
        ring.pop()
    return ring


class ResidentialMesh:
    def __init__(self, site):
        self.origin = site["origin"]
        self.site = site
        self.materials = {}
        self.batches = defaultdict(lambda: ({}, [], []))
        self.images = {}

    def material(self, name, color="#ffffff", metal=0, rough=.75, emissive=None,
                 texture=None, emissive_texture=None):
        mat = {"name": name, "doubleSided": True, "pbrMetallicRoughness": {
            "baseColorFactor": [*linear(color), 1], "metallicFactor": metal, "roughnessFactor": rough}}
        if emissive:
            mat["emissiveFactor"] = linear(emissive)
        for pixels, parent, field in ((texture, mat["pbrMetallicRoughness"], "baseColorTexture"),
                                      (emissive_texture, mat, "emissiveTexture")):
            if pixels is not None:
                pixels = bytes(pixels)
                if not pixels.startswith((b"\x89PNG\r\n\x1a\n", b"\xff\xd8\xff")):
                    raise ValueError(f"{name}: expected a PNG or JPEG image")
                parent[field] = {"index": self.images.setdefault(pixels, len(self.images))}
        if metal > .3 or any(word in name.lower() for word in ("glaz", "glass", "玻璃")):
            mat["extras"] = {"lujiazui": {"landmark": self.site["id"], "role": "residential-glass"}}
        if name in self.materials and self.materials[name] != mat:
            raise ValueError(f"Material {name} already has a different finish")
        self.materials[name] = mat
        return name

    def face(self, mat, points, indices, uv):
        a, b, c = points[:3]
        ux, uy, uz = (b[i]-a[i] for i in range(3))
        vx, vy, vz = (c[i]-a[i] for i in range(3))
        n = (uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx)
        size = math.hypot(*n)
        if size < 1.e-8:
            return
        normal = tuple(round(v/size, 5) for v in n)
        table, verts, faces = self.batches[mat, uv is not None]
        group = []
        for i, (x, y, z) in enumerate(points):
            vertex = (round(x-self.origin[0], 3), round(y, 3), round(z-self.origin[1], 3),
                      *normal, *(uv[i] if uv is not None else ()))
            index = table.get(vertex)
            if index is None:
                index = len(verts)
                table[vertex] = index
                verts.append(vertex)
            group.append(index)
        faces.extend(group[i] for i in indices)

    def quad(self, mat, a, b, c, d, uv=None):
        self.face(mat, (a, b, c, d), (0, 1, 2, 0, 2, 3), uv)

    def triangle(self, mat, a, b, c, uv=None):
        self.face(mat, (a, b, c), (0, 1, 2), uv)

    def walls(self, mat, ring, low, high, upper=None):
        lower = open_ring(ring)
        top = open_ring(upper) if upper is not None else lower
        if len(lower) != len(top):
            raise ValueError("The upper and lower wall profiles must have matching vertices")
        area = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(lower, lower[1:]+lower[:1]))
        for i in range(len(lower)):
            j = (i+1) % len(lower)
            a, b, c, d = lower[i], top[i], top[j], lower[j]
            corners = [(p[0], y, p[1]) for p,y in ((a,low),(b,high),(c,high),(d,low))]
            self.quad(mat, *(corners if area > 0 else corners[::-1]))

    def cap(self, mat, ring, y, holes=()):
        rings = [open_ring(r) for r in (ring, *holes)]
        flat = np.array([p for r in rings for p in r], dtype=np.float64)
        if len(flat) < 3:
            return
        ends = np.cumsum([len(r) for r in rings], dtype=np.uint32)
        triangles = mapbox_earcut.triangulate_float64(flat, ends).reshape(-1, 3)
        for i, j, k in triangles:
            a, b, c = flat[i], flat[j], flat[k]
            if (b[0]-a[0])*(c[1]-a[1]) > (b[1]-a[1])*(c[0]-a[0]):
                b, c = c, b
            self.triangle(mat, (a[0],y,a[1]), (b[0],y,b[1]), (c[0],y,c[1]))

    def prism(self, mat, ring, low, high):
        self.walls(mat, ring, low, high)
        self.cap(mat, ring, high)

    def write(self, path):
        data, views, accessors, primitives = bytearray(), [], [], []

        def accessor(array, kind, component, target, bounds=False):
            pad = -len(data) % 4
            data.extend(bytes(pad))
            views.append({"buffer": 0, "byteOffset": len(data), "byteLength": array.nbytes, "target": target})
            data.extend(array.tobytes())
            entry = {"bufferView": len(views)-1, "componentType": component, "count": len(array), "type": kind}
            if bounds:
                entry.update(min=array.min(axis=0).tolist(), max=array.max(axis=0).tolist())
            accessors.append(entry)
            return len(accessors)-1

        keys = list(self.materials)
        tri_count = 0
        for (mat, has_uv), (_, verts, faces) in self.batches.items():
            xyz = np.array(verts, dtype="<f4")
            if not np.isfinite(xyz).all():
                raise ValueError(f"{path.name}: invalid coordinates in {mat}")
            attributes = {"POSITION": accessor(xyz[:, :3], "VEC3", 5126, 34962, True),
                          "NORMAL": accessor(xyz[:, 3:6], "VEC3", 5126, 34962)}
            if has_uv:
                attributes["TEXCOORD_0"] = accessor(xyz[:, 6:8], "VEC2", 5126, 34962)
            small = len(verts) <= 65535
            idx = accessor(np.array(faces, dtype="<u2" if small else "<u4"), "SCALAR",
                           5123 if small else 5125, 34963)
            primitives.append({"attributes": attributes, "indices": idx, "material": keys.index(mat)})
            tri_count += len(faces)//3
        if not primitives:
            raise ValueError(f"Empty site {path.name}")
        images = []
        for image in self.images:
            data.extend(bytes(-len(data) % 4))
            mime = "image/png" if image.startswith(b"\x89PNG") else "image/jpeg"
            images.append({"bufferView": len(views), "mimeType": mime})
            views.append({"buffer": 0, "byteOffset": len(data), "byteLength": len(image)})
            data.extend(image)
        data.extend(bytes(-len(data) % 4))
        name = self.site["name"]
        doc = {"asset": {"version": "2.0", "generator": "Shanghai Overdrive · "+self.site.get("district", "Pudong waterfront"),
                         "copyright": "Building footprints © OpenStreetMap contributors (ODbL). See the accompanying site survey."},
               "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": name}],
               "meshes": [{"name": name, "primitives": primitives}], "materials": list(self.materials.values()),
               "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(data)}]}
        for i, material in enumerate(doc["materials"]):
            kind = material.get("extras", {}).get("walkSurface")
            if not kind:
                continue
            floor = [primitive for primitive in primitives if primitive["material"] == i]
            doc["meshes"][0]["primitives"] = [p for p in doc["meshes"][0]["primitives"] if p not in floor]
            doc["scenes"][0]["nodes"].append(len(doc["nodes"]))
            doc["nodes"].append({"mesh": len(doc["meshes"]), "name": material["name"], "extras": {"walkSurface": kind}})
            doc["meshes"].append({"name": material["name"], "primitives": floor})
        if images:
            doc.update(images=images, samplers=[{"wrapS": 10497, "wrapT": 10497, "magFilter": 9729, "minFilter": 9987}],
                       textures=[{"source": i, "sampler": 0} for i in range(len(images))])
        header = json.dumps(doc, ensure_ascii=False, separators=(",", ":")).encode()
        header += b" " * (-len(header) % 4)
        raw = struct.pack("<4sII", b"glTF", 2, 28+len(header)+len(data)) + struct.pack("<I4s", len(header), b"JSON")
        raw += header + struct.pack("<I4s", len(data), b"BIN\0") + data
        path.write_bytes(raw)
        print(f"{name}: {tri_count:,} triangles, {len(primitives)} batches, {len(raw):,} bytes, {hashlib.sha256(raw).hexdigest()[:12]}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    sites = {p.stem: p for folder in (DIRECTORY, DIRECTORY.parent / "hongkou", DIRECTORY.parent / "huangpu")
             for p in sorted(folder.glob("*.json")) if "buildings" in json.loads(p.read_text())}
    parser.add_argument("--only", choices=sites)
    args = parser.parse_args()
    for slug in ([args.only] if args.only else sites):
        site = json.loads(sites[slug].read_text())
        mesh = ResidentialMesh(site)
        importlib.import_module(slug.replace("-", "_") + "_model").build(mesh, site)
        model=sites[slug].with_suffix(".glb")
        mesh.write(model)
        if sites[slug].parent.name=="hongkou":
            compressor=Path(__file__).with_name("compress_circuit_models.mjs")
            subprocess.run(["node",str(compressor),str(model)],check=True)
