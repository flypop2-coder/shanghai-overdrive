"""Read the two licensed GLBs and write the game's named door and axle hierarchy."""

import json, struct
from collections import defaultdict
from io import BytesIO
from pathlib import Path
from dataclasses import dataclass
import numpy as np

DT = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
ND = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def mat(n):
    if "matrix" in n:
        return np.array(n["matrix"]).reshape(4, 4).T
    x, y, z, w = n.get("rotation", (0, 0, 0, 1))
    s = n.get("scale", (1, 1, 1))
    m = np.eye(4)
    m[:3, :3] = (
        np.array(
            [
                [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
            ]
        )
        * s
    )
    m[:3, 3] = n.get("translation", (0, 0, 0))
    return m


@dataclass
class Prim:
    material: int
    name: str
    pos: np.ndarray
    normal: np.ndarray
    faces: np.ndarray
    attrs: dict


class Asset:
    def __init__(self, path):
        b = Path(path).read_bytes()
        z = struct.unpack_from("<I", b, 12)[0]
        self.j = j = json.loads(b[20 : 20 + z])
        self.bin = memoryview(b)[28 + z :]
        self.prims = []

        def walk(i, m, s):
            n = j["nodes"][i]
            name = n.get("name", "")
            m = m @ mat(n)
            path = s + "/" + name
            if "mesh" in n:
                mesh = j["meshes"][n["mesh"]]
                for p in mesh["primitives"]:
                    if p.get("mode", 4) != 4:
                        continue
                    attrs = {key: self.acc(v) for key, v in p["attributes"].items()}
                    pos = attrs.pop("POSITION") @ m[:3, :3].T + m[:3, 3]
                    norm = None
                    if "NORMAL" in attrs:
                        norm = attrs.pop("NORMAL") @ np.linalg.pinv(m[:3, :3])
                        norm /= np.maximum(
                            1.0e-16, np.linalg.norm(norm, axis=1, keepdims=True)
                        )
                    ix = (
                        self.acc(p["indices"]).reshape(-1, 3).astype(np.int32)
                        if "indices" in p
                        else np.arange(len(pos), dtype=np.int32).reshape(-1, 3)
                    )
                    if np.linalg.det(m[:3, :3]) < 0:
                        ix = ix[:, [0, 2, 1]]
                    if "TANGENT" in attrs:
                        attrs.pop(
                            "TANGENT"
                        )  # renderer derives tangent space from UV differentials
                    self.prims.append(Prim(p["material"], path, pos, norm, ix, attrs))
            for k in n.get("children", []):
                walk(k, m, path)

        for i in j["scenes"][j.get("scene", 0)]["nodes"]:
            walk(i, np.eye(4), "")

    def acc(self, i):
        a = self.j["accessors"][i]
        bv = self.j["bufferViews"][a["bufferView"]]
        dt = np.dtype(DT[a["componentType"]])
        dim = ND[a["type"]]
        ar = np.ndarray(
            (a["count"], dim),
            dtype=dt,
            buffer=self.bin,
            offset=bv.get("byteOffset", 0) + a.get("byteOffset", 0),
            strides=(bv.get("byteStride", dt.itemsize * dim), dt.itemsize),
        )
        if a.get("normalized"):
            ar = np.maximum(-1, ar.astype(np.float32) / np.iinfo(dt).max)
        return ar

    def bounds(self):
        return np.min([p.pos.min(0) for p in self.prims], 0), np.max(
            [p.pos.max(0) for p in self.prims], 0
        )


def putmat(mats, name, base, metal, rough, alpha=1, em=None, double=None):
    m = next((m for m in mats if m["name"] == name), None)
    if m is None:
        m = {"name": name}
        mats.append(m)
    p = m.setdefault("pbrMetallicRoughness", {})
    p["baseColorFactor"] = [*base, alpha]
    p["metallicFactor"] = metal
    p["roughnessFactor"] = rough
    if alpha < 1:
        m["alphaMode"] = "BLEND"
    else:
        m.pop("alphaMode", None)
    if em:
        m["emissiveFactor"] = em
    else:
        m.pop("emissiveFactor", None)
    if double is not None:
        m["doubleSided"] = double
    return mats.index(m)


def component_labels(points, faces):
    # Weld UV, normal and material seams for topology classification only.
    _, v = np.unique(np.round(points, 5), axis=0, return_inverse=True)
    v = v.reshape(-1)
    edges = v[faces]
    parents = list(range(int(v.max()) + 1))

    def head(k):
        k = int(k)
        while k != parents[k]:
            parents[k] = parents[parents[k]]
            k = parents[k]
        return k

    for a, b, c in edges:
        h = head(a)
        parents[head(b)] = h
        parents[head(c)] = h
    cc = np.array([head(int(n)) for n in range(len(parents))])
    return cc[edges[:, 0]]


def vertices(p, faces, offset=None):
    used, ids = np.unique(faces, return_inverse=True)
    pos = p.pos[used]
    if offset is not None:
        pos = pos + offset
    return (
        pos,
        None if p.normal is None else p.normal[used],
        ids.reshape(-1, 3),
        {k: v[used] for k, v in p.attrs.items()},
    )


class Output:
    def __init__(self, name, mats):
        self.name = name
        self.mats = mats
        self.bin = bytearray()
        self.bvs = []
        self.accs = []
        self.groups = defaultdict(lambda: defaultdict(list))
        self.new_textures = []

    def add_texture(self, image, name):
        out = BytesIO()
        image.save(out, format="PNG", optimize=True)
        self.new_textures.append((name, out.getvalue()))
        return len(self.new_textures) - 1

    def view(self, data, target=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        v = {"buffer": 0, "byteOffset": len(self.bin), "byteLength": len(data)}
        self.bin.extend(data)
        if target:
            v["target"] = target
        self.bvs.append(v)
        return len(self.bvs) - 1

    def accessor(self, ar, typ, us=None):
        dim = 1 if ar.ndim == 1 else ar.shape[1]
        target = 34963 if us is not None else 34962
        comp = us if us is not None else 5126
        dtype = DT[comp]
        ar = np.asarray(ar, dtype=dtype).reshape(-1, dim)
        a = {
            "bufferView": self.view(np.ascontiguousarray(ar).tobytes(), target),
            "componentType": comp,
            "count": len(ar),
            "type": typ,
        }
        if typ == "VEC3":
            a["min"] = ar.min(0).tolist()
            a["max"] = ar.max(0).tolist()
        self.accs.append(a)
        return len(self.accs) - 1

    def piece(self, group, material, p, faces, offset=None):
        if not len(faces):
            return
        pos, norm, ix, attrs = vertices(p, faces, offset)
        if (
            "COLOR_0" in attrs
            and self.mats[material].get("alphaMode", "OPAQUE") == "OPAQUE"
        ):
            attrs["COLOR_0"] = attrs["COLOR_0"][:, :3]
        if norm is None:
            t = pos[ix]
            fn = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
            norm = np.zeros_like(pos)
            for v in range(3):
                np.add.at(norm, ix[:, v], fn)
            norm /= np.maximum(np.linalg.norm(norm, axis=1, keepdims=True), 1.0e-14)
        attrs["POSITION"] = pos
        attrs["NORMAL"] = norm
        keys = tuple(sorted(attrs))
        self.groups[group][(material, keys)].append((attrs, ix))

    def build(self, hubs, extra):
        g = {
            "asset": {
                "generator": "Shanghai Overdrive",
                "version": "2.0",
                "extras": extra,
            },
            "scenes": [{"nodes": [0]}],
            "scene": 0,
            "nodes": [{"name": self.name, "children": []}],
            "meshes": [],
            "materials": self.mats,
            "bufferViews": self.bvs,
            "accessors": self.accs,
        }
        for name, data in self.new_textures:
            idx = len(g.setdefault("images", []))
            g["images"].append(
                {"name": name, "mimeType": "image/png", "bufferView": self.view(data)}
            )
            g.setdefault("textures", []).append({"source": idx})

        def node(name, parent, pos=None):
            n = {"name": name}
            idx = len(g["nodes"])
            g["nodes"].append(n)
            g["nodes"][parent].setdefault("children", []).append(idx)
            if pos is not None:
                n["translation"] = pos.tolist()
            return idx

        def mesh(group, parent):
            if not self.groups.get(group):
                return
            imesh = len(g["meshes"])
            md = {"name": group, "primitives": []}
            g["meshes"].append(md)
            g["nodes"][parent]["mesh"] = imesh
            for (mi, keys), entries in self.groups[group].items():
                attrs = {k: np.concatenate([ar[k] for ar, ix in entries]) for k in keys}
                total = 0
                idx = []
                for ar, ix in entries:
                    idx.append(ix + total)
                    total += len(ar["POSITION"])
                ix = np.concatenate(idx).flatten()
                ict = 5123 if total <= 65535 else 5125
                fields = {
                    k: self.accessor(v, "VEC" + str(v.shape[1]))
                    for k, v in attrs.items()
                }
                md["primitives"].append(
                    {
                        "attributes": fields,
                        "indices": self.accessor(ix, "SCALAR", ict),
                        "material": mi,
                    }
                )

        mesh("Body", node("Body", 0))
        mesh("DriverDoor", node("DriverDoor", 0, self.door_pivot))
        for key, hub in hubs.items():
            pivot = node("Axle_" + key, 0, hub)
            wheel = node("Wheel_" + key, pivot)
            mesh(key, wheel)
            if key + "Brake" in self.groups:
                mesh(key + "Brake", node("Caliper_" + key, pivot))
        while len(self.bin) % 4:
            self.bin.append(0)
        g["buffers"] = [{"byteLength": len(self.bin)}]
        desc = json.dumps(g, separators=(",", ":"), ensure_ascii=False).encode()
        desc += b" " * (-len(desc) % 4)
        return (
            struct.pack("<4sII", b"glTF", 2, 28 + len(desc) + len(self.bin))
            + struct.pack("<I4s", len(desc), b"JSON")
            + desc
            + struct.pack("<I4s", len(self.bin), b"BIN\0")
            + self.bin
        )
