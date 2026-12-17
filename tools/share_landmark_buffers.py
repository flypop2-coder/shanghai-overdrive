"""Keep a selected model's scene and indices, and share its verified source data."""

import copy
import hashlib
import json
import os
import struct
from collections import defaultdict, deque


class BinaryModel:
    def __init__(self, path):
        raw = path.read_bytes()
        size = struct.unpack_from("<I", raw, 12)[0]
        self.doc = json.loads(raw[20 : 20 + size])
        self.binary_offset = 28 + size
        self.raw = raw
        self.buffers = [raw[self.binary_offset :]]
        self.buffers.extend((path.parent / b["uri"]).read_bytes() for b in self.doc["buffers"][1:])

    def view(self, index):
        view = self.doc["bufferViews"][index]
        start = view.get("byteOffset", 0)
        return self.buffers[view["buffer"]][start : start + view["byteLength"]]

    def values(self, accessor):
        a = self.doc["accessors"][accessor]
        size = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]] * {
            5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4
        }[a["componentType"]]
        data = self.view(a["bufferView"])
        start = a.get("byteOffset", 0)
        stride = self.doc["bufferViews"][a["bufferView"]].get("byteStride", size)
        return [data[start + i * stride : start + i * stride + size] for i in range(a["count"])]

    def faces(self, primitive):
        ids = [int.from_bytes(value, "little") for value in self.values(primitive["indices"])]
        # A shared position alone would lose UV seams, sharp edges and vertex finishes.
        vertices = list(zip(*(self.values(primitive["attributes"][k]) for k in sorted(primitive["attributes"]))))
        for i in range(0, len(ids), 3):
            indices = ids[i : i + 3]
            yield tuple(vertices[j] for j in indices), indices


def share_crop_buffers(source_path, crop_path, select_faces=None):
    source = BinaryModel(source_path)
    crop = BinaryModel(crop_path)
    digest = hashlib.sha256(source.raw).hexdigest()
    recorded = crop.doc["asset"].get("extras", {}).get("sourceBufferSHA256")
    if recorded and recorded != digest:
        raise ValueError(f"Review changed source positions and finishes in {source_path}")
    if len(source.doc["buffers"]) != 1:
        raise ValueError(f"Expected a self-contained source GLB for {source_path}")
    data = copy.deepcopy(crop.doc)
    data["asset"].setdefault("extras", {})["sourceBufferSHA256"] = digest
    data["accessors"], data["bufferViews"] = [], []
    data["buffers"] = [
        {}, {"uri": os.path.relpath(source_path, crop_path.parent), "byteLength": len(source.raw)}
    ]
    shared_views = {}

    def source_view(index):
        if index not in shared_views:
            view = source.doc["bufferViews"][index]
            shared_views[index] = len(data["bufferViews"])
            data["bufferViews"].append({
                **view, "buffer": 1, "byteOffset": source.binary_offset + view.get("byteOffset", 0)
            })
        return shared_views[index]

    # Compare the actual pixels' encoded source bytes before sharing any image,
    # including registered models whose texture indices differ between crops.
    source_images = {source.view(im["bufferView"]): im for im in source.doc["images"]}
    for image in data["images"]:
        original = source_images[crop.view(image["bufferView"])]
        if original["mimeType"] != image["mimeType"]:
            raise ValueError(f"Different image encoding in {crop_path}")
        image["bufferView"] = source_view(original["bufferView"])

    def cell(node):
        return tuple(node["extras"].get("cell") or node["extras"]["streamCell"])

    source_cells = {cell(n): n for n in source.doc["nodes"]}
    indices = bytearray()
    for node in data["nodes"]:
        original = source_cells[cell(node)]
        if any(original.get(k) != node.get(k) for k in ("translation", "rotation", "scale", "matrix")):
            raise ValueError(f"Different cell placement in {crop_path}")
        source_primitives = {
            source.doc["materials"][p["material"]]["name"]: p
            for p in source.doc["meshes"][original["mesh"]]["primitives"]
        }
        if select_faces:
            # The original cell is authoritative on every rebuild, even when
            # the previous crop has already omitted the same buildings.
            omitted, select = select_faces
            retained = [oid for oid in original["extras"]["osmIds"] if oid not in omitted]
            node["extras"]["osmIds"] = retained
            data["scenes"][0]["extras"]["osmReplacementIds"] = retained
        for primitive in data["meshes"][node["mesh"]]["primitives"]:
            donor = source_primitives[data["materials"][primitive["material"]]["name"]]
            if set(donor["attributes"]) != set(primitive["attributes"]):
                raise ValueError(f"Different vertex attributes in {crop_path}")
            if select_faces:
                keep = select(source, original, donor)
            else:
                source_faces = defaultdict(deque)
                for corners, face in source.faces(donor):
                    source_faces[corners].append(face)
                keep = []
                for corners, _ in crop.faces(primitive):
                    if not source_faces[corners]:
                        raise ValueError(f"Unique triangle or finish in {crop_path}; keep the complete asset")
                    keep.extend(source_faces[corners].popleft())
            for name, ref in donor["attributes"].items():
                accessor = source.doc["accessors"][ref]
                chosen = crop.doc["accessors"][primitive["attributes"][name]]
                if any(accessor.get(k) != chosen.get(k) for k in ("type", "componentType", "normalized")):
                    raise ValueError(f"Different vertex encoding in {crop_path}")
                primitive["attributes"][name] = len(data["accessors"])
                data["accessors"].append({**accessor, "bufferView": source_view(accessor["bufferView"])})
            index_type = source.doc["accessors"][donor["indices"]]["componentType"]
            fmt = {5121: "B", 5123: "H", 5125: "I"}[index_type]
            buf = struct.pack(f"<{len(keep)}{fmt}", *keep)
            indices.extend(b"\0" * (-len(indices) % 4))
            view = len(data["bufferViews"])
            data["bufferViews"].append(
                {"buffer": 0, "byteOffset": len(indices), "byteLength": len(buf), "target": 34963}
            )
            indices.extend(buf)
            primitive["indices"] = len(data["accessors"])
            data["accessors"].append({
                "bufferView": view, "componentType": index_type, "type": "SCALAR",
                "count": len(keep), "min": [min(keep)], "max": [max(keep)],
            })
    indices.extend(b"\0" * (-len(indices) % 4))
    data["buffers"][0]["byteLength"] = len(indices)
    packed = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    packed += b" " * (-len(packed) % 4)
    header = struct.pack("<4sII", b"glTF", 2, 28 + len(packed) + len(indices))
    crop_path.write_bytes(
        header + struct.pack("<I4s", len(packed), b"JSON") + packed
        + struct.pack("<I4s", len(indices), b"BIN\0") + indices
    )
