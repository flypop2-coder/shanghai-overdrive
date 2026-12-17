"""Build the parked FlightGear fleet in metres. Requires assimp, cwebp and gltfpack 1.3.

Unpack the supplied source archive and run:
python3 tools/build_pvg_aircraft.py path/to/source-root dist/assets/routes/pudong-airport/aircraft

The AC3D gear-down geometry, livery atlas and static stance come from fgdata.
Aircraft nose points towards -Z and the nosewheel contact is at the origin.
"""

import argparse
import json
import math
import shutil
import struct
import subprocess
import tempfile
from pathlib import Path

FLEET = [
    ("a320", "A320", "A320", "ChinaEastern", "A320-tex", 37.57, 34.10, 0),
    ("b738", "738", "737-800", "AirChina", "738-tex", 39.47, 35.79, 0.95),
    ("a359", "A350", "359", "ChinaSouthern", "359-tex", 66.80, 64.75, 0.45),
    ("b77w", "777", "77W", "AirChina", "77W-tex", 73.86, 64.80, 0.70),
]


def build(source, output, spec):
    key, category, model, airline, texture, length, span, pitch = spec
    asset = source / "AI/Aircraft" / category
    with tempfile.TemporaryDirectory() as scratch:
        work = Path(scratch)
        name = texture + ".png"
        shutil.copy(asset / "Models" / (model + ".ac"), work / "plane.ac")
        shutil.copy(asset / "Textures" / airline / name, work / name)
        subprocess.run(
            [
                "assimp",
                "export",
                "plane.ac",
                "original.glb",
                "-fglb2",
                "-gsn",
                "-jiv",
                "-tri",
            ],
            cwd=work,
            check=True,
            stdout=subprocess.DEVNULL,
        )
        subprocess.run(
            [
                "cwebp",
                "-quiet",
                "-noalpha",
                "-q",
                "89",
                str(work / name),
                "-o",
                str(output / (key + ".webp")),
            ],
            check=True,
        )
        data = (work / "original.glb").read_bytes()
        n = struct.unpack_from("<I", data, 12)[0]
        doc = json.loads(data[20 : 20 + n])
        blob = bytearray(data[28 + n :])

        def offset(attr):
            a = doc["accessors"][attr]
            view = doc["bufferViews"][a["bufferView"]]
            assert a["componentType"] == 5126 and view.get("byteStride", 12) == 12
            return a["count"], view.get("byteOffset", 0) + a.get("byteOffset", 0)

        def vectors(attr):
            count, start = offset(attr)
            return list(struct.iter_unpack("<3f", blob[start : start + 12 * count]))

        angle = math.radians(pitch)
        cs, sn = math.cos(angle), math.sin(angle)

        def upright(p):
            x, y, z = p
            return (-z, y * cs + x * sn, x * cs - y * sn)

        positions, gear = [], []
        for node in doc["nodes"]:
            if "mesh" not in node:
                continue
            # AC3D loc offsets are baked at import.
            assert all(
                k not in node for k in ("matrix", "rotation", "scale", "translation")
            )
            for primitive in doc["meshes"][node["mesh"]]["primitives"]:
                points = list(
                    map(upright, vectors(primitive["attributes"]["POSITION"]))
                )
                positions.extend(points)
                if "gear" in node["name"].lower():
                    gear.extend(points)
        nosegear = [p for p in gear if abs(p[0]) < 1 and p[2] < -5]
        low = min(p[1] for p in nosegear)
        contacts = [p[2] for p in nosegear if p[1] < low + 0.018]
        nose, ground = 0.5 * (min(contacts) + max(contacts)), min(p[1] for p in gear)
        sx = span / (max(p[0] for p in positions) - min(p[0] for p in positions))
        sz = length / (max(p[2] for p in positions) - min(p[2] for p in positions))
        for mesh in doc["meshes"]:
            for prim in mesh["primitives"]:
                for channel in ("POSITION", "NORMAL"):
                    attr = prim["attributes"][channel]
                    _, start = offset(attr)
                    values = []
                    for i, point in enumerate(vectors(attr)):
                        x, y, z = upright(point)
                        if channel == "POSITION":
                            value = (x * sx, y - ground, (z - nose) * sz)
                        else:
                            v = (x / sx, y, z / sz)
                            magnitude = math.hypot(*v)
                            value = (
                                tuple(c / magnitude for c in v)
                                if magnitude > 1e-8
                                else (0, 1, 0)
                            )
                        values.append(value)
                        struct.pack_into("<3f", blob, start + 12 * i, *value)
                    doc["accessors"][attr]["min"] = list(map(min, zip(*values)))
                    doc["accessors"][attr]["max"] = list(map(max, zip(*values)))
        # Package an external livery once for both levels of detail.
        tex = key + ".webp"
        doc["images"] = [{"uri": tex}]
        doc["textures"] = [{"source": 0}]
        doc["materials"] = [
            {
                "pbrMetallicRoughness": {
                    "baseColorTexture": {"index": 0},
                    "metallicFactor": 0.055,
                    "roughnessFactor": 0.6,
                }
            }
        ]
        for mesh in doc["meshes"]:
            for prim in mesh["primitives"]:
                prim["material"] = 0
        doc.pop("extensionsUsed", None)
        doc["buffers"][0]["uri"] = "packed.bin"
        (work / "packed.bin").write_bytes(blob)
        (work / "packed.gltf").write_text(json.dumps(doc))
        shutil.copy(output / tex, work / tex)
        for suffix, lod in [("", []), ("-far", ["-si", "0.16", "-se", "0.025", "-sp"])]:
            output_file = output / (key + suffix + ".glb")
            subprocess.run(
                [
                    "gltfpack",
                    "-i",
                    str(work / "packed.gltf"),
                    "-o",
                    str(output_file),
                    "-cc",
                    "-tr",
                    "-vp",
                    "15",
                    "-vt",
                    "13",
                    *lod,
                ],
                check=True,
            )
            # The generated WebP file is the only texture alternative. Specify
            # it through EXT_texture_webp per glTF 2.0 rather than core source.
            b = output_file.read_bytes()
            n = struct.unpack_from("<I", b, 12)[0]
            meta = json.loads(b[20 : 20 + n])
            for t in meta.get("textures", []):
                if "source" in t:
                    t.setdefault("extensions", {})["EXT_texture_webp"] = {
                        "source": t.pop("source")
                    }
            for field in ["extensionsUsed", "extensionsRequired"]:
                if "EXT_texture_webp" not in meta[field]:
                    meta[field].append("EXT_texture_webp")
            if suffix:
                # Both LODs have the same UV layout. Assign the near model's
                # material after loading, so only one GPU texture is uploaded.
                meta.pop("images", None)
                meta.pop("textures", None)
                meta.pop("samplers", None)
                for material in meta["materials"]:
                    material.get("pbrMetallicRoughness", {}).pop(
                        "baseColorTexture", None
                    )
                for field in ["extensionsUsed", "extensionsRequired"]:
                    meta[field].remove("EXT_texture_webp")
            js = json.dumps(meta, separators=(",", ":")).encode()
            js += b" " * (-len(js) % 4)
            body = struct.pack("<I4s", len(js), b"JSON") + js + b[20 + n :]
            output_file.write_bytes(
                struct.pack("<4sII", b"glTF", 2, 12 + len(body)) + body
            )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    for spec in FLEET:
        build(args.source.resolve(), args.output.resolve(), spec)
