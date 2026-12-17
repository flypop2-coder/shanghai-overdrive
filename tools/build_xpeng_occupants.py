"""Bake two adult Shanghai pedestrian scans into the X2's reclined seats.

Run with Python 3, NumPy and Pillow. The seat origins are the anatomical hip
points. Art is static so the two characters need no runtime skinning.
"""
import io
import json
import math
from pathlib import Path
import struct

import numpy as np
from PIL import Image


BASE = Path(__file__).resolve().parents[1] / "dist/assets"
PEOPLE = BASE / "routes/bund-lujiazui/people"
OUTPUT = BASE / "models/xpeng-x2-occupants"
MODELS = {m["file"]: m for m in json.loads((PEOPLE / "models.json").read_text())}
LOD = (PEOPLE / "lod-indices.bin").read_bytes()
DTYPES = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
WIDTHS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
FORWARD = np.diag([-1., 1., -1.])
LICENSE = "https://creativecommons.org/licenses/by/4.0/"


def read_glb(path):
    data = path.read_bytes()
    length, = struct.unpack_from("<I", data, 12)
    return json.loads(data[20:20 + length]), data[28 + length:]


def access(doc, blob, idx):
    a = doc["accessors"][idx]
    v = doc["bufferViews"][a["bufferView"]]
    dtype = np.dtype(DTYPES[a["componentType"]])
    width = WIDTHS[a["type"]]
    return np.ndarray((a["count"], width), dtype=dtype, buffer=blob,
                      offset=v.get("byteOffset", 0) + a.get("byteOffset", 0),
                      strides=(v.get("byteStride", width * dtype.itemsize), dtype.itemsize))


def pitch(deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return np.array([[1., 0, 0], [0, c, -s], [0, s, c]])


def aim(rest, desired):
    a, b = rest / np.linalg.norm(rest), desired / np.linalg.norm(desired)
    x, y, z = np.cross(a, b)
    cross = np.array([[0., -z, y], [z, 0., -x], [-y, x, 0.]])
    return np.eye(3) + cross + cross @ cross / (1. + a @ b)


def forearm_roll(axis, degrees):
    x, y, z = axis / np.linalg.norm(axis)
    cross = np.array([[0., -z, y], [z, 0., -x], [-y, x, 0.]])
    angle = math.radians(degrees)
    return np.eye(3) + math.sin(angle) * cross + (1 - math.cos(angle)) * cross @ cross


def seated_pose(doc, blob, driver):
    skin = doc["skins"][0]
    nodes = [doc["nodes"][i] for i in skin["joints"]]
    names = [n["name"] for n in nodes]
    parents = {doc["nodes"][c]["name"]: n["name"] for n in nodes for c in n.get("children", [])}
    ibm = access(doc, blob, skin["inverseBindMatrices"]).reshape(-1, 4, 4)
    assert np.allclose(ibm[:, :3, :3], np.eye(3))
    bind = dict(zip(names, -ibm[:, 3, :3]))
    rotations = {"Hips": pitch(18), "Spine": pitch(-37 if driver else -39),
                 "Chest": pitch(-31), "Neck": pitch(11), "Head": pitch(-4)}
    for side, sign in (("Left", 1), ("Right", -1)):
        upper, lower, foot = (side + s for s in ("UpperLeg", "LowerLeg", "Foot"))
        thigh, shin = bind[lower] - bind[upper], bind[foot] - bind[lower]
        ankle = np.array([-.093 if driver else -.110, .630 if driver else .621])  # sagittal (Y,Z)
        reach = np.linalg.norm(ankle)
        tangent = ankle / reach
        along = (thigh @ thigh - shin @ shin + reach ** 2) / (2 * reach)
        knee = along * tangent + math.sqrt(thigh @ thigh - along ** 2) * tangent[::-1] * [1, -1]
        rotations[upper] = aim(thigh, np.r_[0., knee])
        rotations[lower] = aim(shin, np.r_[0., ankle - knee])
        rotations[foot] = pitch(-49)
        shoulder, elbow, wrist = (side + s for s in ("UpperArm", "LowerArm", "Hand"))
        rotations[shoulder] = aim(bind[elbow] - bind[shoulder], np.array([sign*.12, -.96, .26]))
        # Open relaxed hands over the lap, with the pilot's right hand at the console.
        hand_direction = np.array([-sign*.30, .035, .95])
        if driver and side == "Right":
            hand_direction = np.array([-.09, -.04, .99])
        forearm = aim(bind[wrist] - bind[elbow], hand_direction)
        rotations[elbow] = forearm_roll(hand_direction, sign * 32) @ forearm
        rotations[wrist] = forearm_roll(hand_direction, sign * 68) @ forearm
    locations = {}
    for n in names:
        parent = parents.get(n)
        locations[n] = (locations[parent] + rotations[parent] @ (bind[n] - bind[parent])
                        if parent else np.zeros(3))
    return names, bind, rotations, locations


class Asset:
    def __init__(self):
        self.data = bytearray()
        self.doc = {"asset": {"version": "2.0", "generator": "Shanghai Overdrive · build_xpeng_occupants.py"},
                    "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [],
                    "buffers": [{"byteLength": 0}], "bufferViews": [], "accessors": [],
                    "materials": [], "images": [], "textures": []}

    def add_view(self, payload, target=None):
        self.data.extend(bytes(-len(self.data) % 4))
        view = {"buffer": 0, "byteOffset": len(self.data), "byteLength": len(payload)}
        if target:
            view["target"] = target
        self.doc["bufferViews"].append(view)
        self.data.extend(payload)
        return len(self.doc["bufferViews"]) - 1

    def add_accessor(self, arr, kind, index=False, position=False):
        a = {"bufferView": self.add_view(arr.tobytes(), 34963 if index else 34962),
             "count": len(arr), "componentType": 5123 if index else 5126, "type": kind}
        if position:
            a.update(min=arr.min(0).tolist(), max=arr.max(0).tolist())
        self.doc["accessors"].append(a)
        return len(self.doc["accessors"]) - 1

    def add_materials(self, doc, blob, label):
        mapping, textures = {}, {}
        for i, mat in enumerate(doc["materials"]):
            pbr = mat["pbrMetallicRoughness"]
            src_index = doc["textures"][pbr["baseColorTexture"]["index"]]["source"]
            if src_index not in textures:
                v = doc["bufferViews"][doc["images"][src_index]["bufferView"]]
                start = v.get("byteOffset", 0)
                img = Image.open(io.BytesIO(blob[start:start + v["byteLength"]])).convert("RGB")
                img.thumbnail((1024, 1024) if src_index == 0 else (512, 512), Image.Resampling.LANCZOS)
                out = io.BytesIO()
                img.save(out, format="JPEG", quality=85, optimize=True)
                image_id = len(self.doc["images"])
                self.doc["images"].append({"name": f"{label}_Scan_{src_index}", "mimeType": "image/jpeg",
                                           "bufferView": self.add_view(out.getvalue())})
                tex_id = len(self.doc["textures"])
                self.doc["textures"].append({"source": image_id})
                textures[src_index] = tex_id
            mapping[i] = len(self.doc["materials"])
            self.doc["materials"].append({"name": f"{label}_{mat['name']}", "doubleSided": mat.get("doubleSided", False),
                                          "pbrMetallicRoughness": {"baseColorTexture": {"index": textures[src_index]},
                                            "baseColorFactor": pbr.get("baseColorFactor", [1, 1, 1, 1]),
                                            "metallicFactor": 0, "roughnessFactor": pbr.get("roughnessFactor", .8)}})
        return mapping

    def save(self):
        self.data.extend(bytes(-len(self.data) % 4))
        self.doc["buffers"][0]["byteLength"] = len(self.data)
        desc = json.dumps(self.doc, separators=(",", ":"), ensure_ascii=False).encode()
        desc += b" " * (-len(desc) % 4)
        path = OUTPUT.with_suffix(".glb")
        path.write_bytes(struct.pack("<4sIII4s", b"glTF", 2, 28 + len(desc) + len(self.data),
                                     len(desc), b"JSON") + desc + struct.pack("<I4s", len(self.data), b"BIN\0") + self.data)
        return path.stat().st_size


def character(asset, file, root, source_eyes, scale):
    doc, blob = read_glb(PEOPLE / file)
    names, bind, rotations, locations = seated_pose(doc, blob, root == "X2_Driver")
    eye = FORWARD @ (rotations["Head"] @ (source_eyes - bind["Head"]) + locations["Head"]) * scale
    mats = asset.add_materials(doc, blob, root)
    positions, primitives, head_primitives, triangles = [], [], [], 0
    for i, prim in enumerate(doc["meshes"][0]["primitives"]):
        keys = prim["attributes"]
        offset, count, size = MODELS[file]["lod"][f"0/{i}"][0]
        ix = np.frombuffer(LOD, "<u2" if size == 2 else "<u4", count=count, offset=offset)
        unique, inverse = np.unique(ix, return_inverse=True)
        if len(unique) >= 65536:
            raise ValueError("16-bit index budget exceeded")
        attr = {k: access(doc, blob, keys[k])[unique] for k in ("POSITION", "NORMAL", "TEXCOORD_0", "JOINTS_0", "WEIGHTS_0")}
        p, n = np.zeros_like(attr["POSITION"]), np.zeros_like(attr["NORMAL"])
        for j, name in enumerate(names):
            weights = ((attr["JOINTS_0"] == j) * attr["WEIGHTS_0"]).sum(1)[:, None]
            p += ((attr["POSITION"] - bind[name]) @ rotations[name].T + locations[name]) * weights
            n += (attr["NORMAL"] @ rotations[name].T) * weights
        p = np.asarray(p @ FORWARD * scale, dtype="<f4")
        n = np.asarray(n @ FORWARD / np.maximum(.00001, np.linalg.norm(n, axis=1)[:, None]), dtype="<f4")
        positions.append(p)
        faces = inverse.reshape(-1, 3)
        triangles += len(faces)
        parts = [(faces, primitives)]
        if root == "X2_Driver":
            # Use one cut through the neckline in bind coordinates. Vertices at
            # the cut retain identical baked positions, split normals and UVs.
            at_neck = attr["POSITION"][faces, 1].mean(axis=1) >= 1.487
            parts = [(faces[~at_neck], primitives), (faces[at_neck], head_primitives)]
        for faces_part, dest in parts:
            verts, indices = np.unique(faces_part, return_inverse=True)
            dest.append({"attributes": {"POSITION": asset.add_accessor(p[verts], "VEC3", position=True),
                                        "NORMAL": asset.add_accessor(n[verts], "VEC3"),
                                        "TEXCOORD_0": asset.add_accessor(attr["TEXCOORD_0"][verts].astype("<f4"), "VEC2")},
                         "indices": asset.add_accessor(indices.reshape(-1).astype("<u2"), "SCALAR", index=True),
                         "material": mats[prim["material"]]})
    mesh = len(asset.doc["meshes"])
    asset.doc["meshes"].append({"name": root + "_Body", "primitives": primitives})
    node = len(asset.doc["nodes"])
    rounded = lambda values: np.round(np.asarray(values, dtype=float), 4).tolist()
    children = [node + 1]
    asset.doc["nodes"].extend([{"name": root, "mesh": mesh, "children": children},
                               {"name": root + "_Eyes", "translation": rounded(eye)}])
    if head_primitives:
        children.append(len(asset.doc["nodes"]))
        asset.doc["nodes"].append({"name": root + "_Head", "mesh": len(asset.doc["meshes"])})
        asset.doc["meshes"].append({"name": root + "_Head", "primitives": head_primitives})
    asset.doc["scenes"][0]["nodes"].append(node)
    pts = np.concatenate(positions)
    return {"root": root, "eyeNode": root + "_Eyes", "eye": rounded(eye),
            "bounds": {"min": rounded(pts.min(0)), "max": rounded(pts.max(0))}, "triangles": triangles,
            "sourceFile": file, "wardrobe": MODELS[file]["name"], "adultStatureM": round(scale * (1.765 if file == "male-tee.glb" else 1.7216), 3)}


def main():
    asset = Asset()
    # Original eye_l / eye_r midpoint from the two source rigs, expressed in
    # the street scans' normalized bind coordinates (including their floor offset).
    actors = [character(asset, "male-tee.glb", "X2_Driver", np.array([.0014267, 1.6359865, .0826223]), .965),
              character(asset, "tied-knit.glb", "X2_Passenger", np.array([-.0002402, 1.6034686, .0276183]), .968)]
    actors[0]["cockpitHideNode"] = "X2_Driver_Head"
    male = json.loads((PEOPLE / "male-scan-sources.json").read_text())["sources"]
    female = json.loads((PEOPLE / "female-scan-sources.json").read_text())["sources"]
    female = [s for s in female if s["id"] in ("Sophia", "Xiaoguang", "Xiaoya")]
    sources = [{"work": s["work"], "artist": s["author"], "url": s["url"]} for s in male
               if "Nathan" in s["work"] or "Chinese Man" in s["work"]]
    sources.extend({"work": s["title"], "artist": s["artist"], "url": s["url"]} for s in female)
    changes = ("Uses the game's scan-adapted body, clothing and portrait assets. Reposed hips, legs, "
               "feet, spine, neck, arms and hands for reclining seats, baked skinning, used the game's "
               "simplified mesh, resampled photographic atlases and placed eye markers. Both adult "
               "figures have independent roots at their anatomical hip points.")
    info = {"license": "CC BY 4.0", "licenseUrl": LICENSE, "sources": sources, "changes": changes}
    asset.doc["asset"]["copyright"] = "CC BY 4.0 · " + ", ".join(dict.fromkeys(s["artist"] for s in sources))
    asset.doc["asset"]["extras"] = info
    size = asset.save()
    meta = {"file": OUTPUT.name + ".glb", "front": "-Z", "up": "+Y", "units": "meters",
            "origin": "Each root is local to its seat hip point. Place roots separately.", "characters": actors,
            "bytes": size, **info}
    OUTPUT.with_suffix(".json").write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps(actors, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
