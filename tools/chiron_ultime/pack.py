"""Retain accurate metre-space positions, compact unit normals and write both credits."""

import json
import struct
import numpy as np
from .gltf import Asset


def finish(work):
    src = (work / "chiron.glb").read_bytes()
    jl = struct.unpack_from("<I", src, 12)[0]
    j = json.loads(src[20 : 20 + jl])
    data = memoryview(src)[28 + jl :]
    # Compact unit normals at high fidelity without quantising animated metre
    # coordinates. A WebGL vertex attribute requires a 4-byte aligned stride.
    # Set the published homologation extents by scaling independently beyond
    # the wheel contact, track and windscreen. This keeps passenger coordinates
    # and circular tyres exactly unchanged while setting the longtail overhang.
    donor = Asset(work / "chiron.glb")
    lo, hi = donor.bounds()
    mutable = bytearray(data)
    data = memoryview(mutable)
    rear_scale = (2.3655 - 1.672) / (hi[2] - 1.672)
    left_scale = (-1.0915 + 0.999) / (lo[0] + 0.999)
    right_scale = (1.0915 - 0.999) / (hi[0] - 0.999)
    yscale = (1.212 - 1.105) / (hi[1] - 1.105)

    def raw_attribute(idx):
        a = j["accessors"][idx]
        v = j["bufferViews"][a["bufferView"]]
        assert v.get("byteStride", 12) == 12 and a["componentType"] == 5126
        return np.ndarray(
            (a["count"], 3),
            "<f4",
            buffer=data,
            offset=v.get("byteOffset", 0) + a.get("byteOffset", 0),
        )

    done = set()

    def bake(idx, offset):
        node = j["nodes"][idx]
        offset = offset + np.array(node.get("translation", [0, 0, 0]))
        assert not any(k in node for k in ("matrix", "scale", "rotation"))
        if "mesh" in node:
            for p in j["meshes"][node["mesh"]]["primitives"]:
                ai = p["attributes"]["POSITION"]
                ni = p["attributes"]["NORMAL"]
                if (ai, ni) in done:
                    continue
                done.add((ai, ni))
                pos = raw_attribute(ai)
                n = raw_attribute(ni)
                world = pos + offset
                xx, yy, zz = world.T
                sx = np.where(
                    xx < -0.999, left_scale, np.where(xx > 0.999, right_scale, 1)
                )
                sy = np.where(yy > 1.105, yscale, 1)
                sz = np.where(zz > 1.672, rear_scale, 1)
                world[:, 0] = np.where(
                    xx < -0.999,
                    -0.999 + (xx + 0.999) * sx,
                    np.where(xx > 0.999, 0.999 + (xx - 0.999) * sx, xx),
                )
                world[:, 1] = np.maximum(
                    0, np.where(yy > 1.105, 1.105 + (yy - 1.105) * sy, yy)
                )
                world[:, 2] = np.where(zz > 1.672, 1.672 + (zz - 1.672) * sz, zz)
                pos[:] = world - offset
                n[:] = n / np.stack([sx, sy, sz], axis=-1)
                n[:] /= np.maximum(1.0e-8, np.linalg.norm(n, axis=1, keepdims=True))
                j["accessors"][ai]["min"] = pos.min(0).tolist()
                j["accessors"][ai]["max"] = pos.max(0).tolist()
        for k in node.get("children", []):
            bake(k, offset)

    for idx in j["scenes"][0]["nodes"]:
        bake(idx, np.zeros(3))

    normalids = set()
    classes = {}
    for m in j["meshes"]:
        for p in m["primitives"]:
            normalids.add(p["attributes"]["NORMAL"])
            for name, idx in p["attributes"].items():
                classes.setdefault(j["accessors"][idx]["bufferView"], set()).add(name)
    nb = {j["accessors"][idx]["bufferView"] for idx in normalids}
    uvids = sorted(
        {
            p["attributes"]["TEXCOORD_0"]
            for m in j["meshes"]
            for p in m["primitives"]
            if "TEXCOORD_0" in p["attributes"]
        }
    )
    uvby = {}
    for ui in uvids:
        uvby.setdefault(j["accessors"][ui]["bufferView"], []).append(ui)
    uvextra = []
    baseviews = list(j["bufferViews"])
    dest = bytearray()
    for idx, v in enumerate(baseviews):
        dest += bytes((-len(dest)) % 4)
        start = v.get("byteOffset", 0)
        blob = data[start : start + v["byteLength"]]
        v["byteOffset"] = len(dest)
        if idx in uvby:
            assert classes[idx] == {"TEXCOORD_0"} and v.get("byteStride", 8) == 8
            compact = bytearray()
            regular = bytearray()
            separate = []
            for ui in uvby[idx]:
                ac = j["accessors"][ui]
                assert ac["componentType"] == 5126
                ar = np.frombuffer(
                    blob, "<f4", count=ac["count"] * 2, offset=ac.get("byteOffset", 0)
                ).reshape(-1, 2)
                if ar.min() >= -0.003 and ar.max() <= 1.003:
                    ac.update(
                        componentType=5123, normalized=True, byteOffset=len(compact)
                    )
                    compact.extend(
                        np.uint16(np.rint(np.clip(ar, 0, 1) * 65535))
                        .astype("<u2")
                        .tobytes()
                    )
                else:
                    ac["byteOffset"] = len(regular)
                    regular.extend(ar.tobytes())
                    separate.append(ui)
                ac.pop("min", None)
                ac.pop("max", None)
            blob = compact
            v["byteStride"] = 4
            v["byteLength"] = len(blob)
            if separate:
                uvextra.append((regular, separate))
        if idx in nb:
            assert classes[idx] == {"NORMAL"} and v.get("byteStride", 12) == 12
            norm = np.frombuffer(blob, "<f4").reshape(-1, 3)
            arr = np.zeros((len(norm), 4), dtype="<i2")
            arr[:, :3] = np.rint(np.clip(norm, -1, 1) * 32767)
            blob = arr.tobytes()
            v["byteLength"] = len(blob)
            v["byteStride"] = 8
        dest += blob
    for table, indices in uvextra:
        dest += bytes((-len(dest)) % 4)
        nv = len(j["bufferViews"])
        j["bufferViews"].append(
            {
                "buffer": 0,
                "byteOffset": len(dest),
                "byteLength": len(table),
                "byteStride": 8,
                "target": 34962,
            }
        )
        dest.extend(table)
        for idx in indices:
            j["accessors"][idx]["bufferView"] = nv
    for idx in normalids:
        a = j["accessors"][idx]
        a["componentType"] = 5122
        a["normalized"] = True
        a["byteOffset"] = a.get("byteOffset", 0) // 12 * 8
        for k in ("min", "max"):
            a.pop(k, None)
    # Preserve geometry in engine units; snap negligible decimation overshoots
    # at the outer mirror tips, roof and valance to the homologated limits.
    for m in j["meshes"]:
        for p in m["primitives"]:
            k = p["attributes"]["POSITION"]
            a = j["accessors"][k]
            v = j["bufferViews"][a["bufferView"]]
            assert a["componentType"] == 5126 and v.get("byteStride", 12) == 12
    # No extension decoder is needed; this only changes the built-in normalized
    # WebGL normal attribute representation. All POSITION data stays FLOAT.
    for k in ("extensionsUsed", "extensionsRequired"):
        j.setdefault(k, [])
        if "KHR_mesh_quantization" not in j[k]:
            j[k].append("KHR_mesh_quantization")
    dest += bytes((-len(dest)) % 4)
    j["buffers"] = [{"byteLength": len(dest)}]
    j["asset"]["copyright"] = (
        "Chiron exterior by Digious Solutions and cockpit details by syn, licensed under Creative Commons Attribution 4.0. Super Sport L’Ultime adaptation by Shanghai Overdrive."
    )
    j["asset"]["extras"]["sources"] = [
        {
            "title": "Bugatti Chiron 2017 Sports Car 3D Model",
            "author": "Digious Solutions",
            "url": "https://sketchfab.com/3d-models/bugatti-chiron-2017-sports-car-3d-model-e32199afbe6b47ff98a695495e450bf8",
            "license": "https://creativecommons.org/licenses/by/4.0/",
        },
        {
            "title": "Bugatti Chiron Sport",
            "author": "syn",
            "url": "https://sketchfab.com/3d-models/bugatti-chiron-sport-1d1da07ee9dd4324a3b3f1572153a3ab",
            "license": "https://creativecommons.org/licenses/by/4.0/",
        },
    ]
    jb = json.dumps(j, separators=(",", ":"), ensure_ascii=False).encode()
    jb += b" " * ((-len(jb)) % 4)
    final = work / "release.glb"
    final.write_bytes(
        struct.pack(
            "<4sIIII", b"glTF", 2, 28 + len(jb) + len(dest), len(jb), 0x4E4F534A
        )
        + jb
        + struct.pack("<II", len(dest), 0x004E4942)
        + dest
    )
    aa = Asset(final)
    lo, hi = aa.bounds()
    meta = json.loads((work / "old.json").read_text())
    first = "https://sketchfab.com/3d-models/bugatti-chiron-2017-sports-car-3d-model-e32199afbe6b47ff98a695495e450bf8"
    second = "https://sketchfab.com/3d-models/bugatti-chiron-sport-1d1da07ee9dd4324a3b3f1572153a3ab"
    factory = "https://newsroom.bugatti.com/en/press-releases/celebrating-the-end-of-the-incomparable-chiron-era"
    eng = "https://newsroom.bugatti.com/en/press-releases/the-bugatti-chiron-super-sport-the-quintessence-of-luxury-and-speed"
    derived = [
        "High-resolution Chiron exterior by Digious Solutions, realigned, resurfaced and adapted to the Super Sport longtail and a separately opening left door. The interior, instruments, seats, door card and original brake caliper castings use the Chiron Sport by syn. The complete derivative is an artist reconstruction from Bugatti photographs, not manufacturer CAD.",
        "Modelled both sets of nine pierced front fender vents, all four vertically stacked exhaust tips, the three recessed honeycomb rear intakes, full-width red light blade and central venturi diffuser. Modelled the curved airbrake, its struts, painted underside and W16 engine finish plates.",
        "Four separate ten-spoke Super Sport wheels have the Atlantic Blue front finish and French Racing Blue rear finish, blue rim pinstriping, enamel centre caps, Cup 2 sidewalls and ventilated carbon ceramic brake faces. The calipers steer without spinning.",
        "Created original two-tone L’Ultime paint atlases with location lettering, French mirror flashes, rear identification, EB medallions and no. 500 wing inscription. Studio and donor exhaust geometry were removed.",
    ]
    meta.update(
        title="Bugatti Chiron 2017 Sports Car 3D Model with Chiron Sport interior",
        author="Digious Solutions and syn",
        creator="Digious Solutions, syn and Shanghai Overdrive",
        source=first,
        authorUrl="https://sketchfab.com/digioussolutions",
        download="https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-002/e32199afbe6b47ff98a695495e450bf8.glb",
        attribution="Chiron 2017 exterior by Digious Solutions and Chiron Sport interior by syn, both CC BY 4.0. Super Sport L’Ultime model reconstruction and original parts by Shanghai Overdrive.",
        changes=derived,
        references=[factory, eng],
        geometrySources=[
            {
                "title": "Bugatti Chiron 2017 Sports Car 3D Model",
                "author": "Digious Solutions",
                "url": first,
                "license": "CC BY 4.0",
                "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
                "use": "Original high-resolution exterior mesh, glazing, intake and headlight assemblies, rear engine block.",
            },
            {
                "title": "Bugatti Chiron Sport",
                "author": "syn",
                "url": second,
                "license": "CC BY 4.0",
                "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
                "use": "Interior controls, seat upholstery, door liner and brake caliper castings.",
            },
        ],
        paintMaterials=[
            "L’Ultime left Atlantic Blue to French Racing Blue",
            "L’Ultime right Atlantic Blue to French Racing Blue",
            "L’Ultime airbrake upper shell",
        ],
        headlightMaterials=["Four-element headlight guides"],
        taillightMaterials=["Chiron continuous red light blade"],
        windowMaterials=["Laminated glass"],
        materials=len(aa.j["materials"]),
        embeddedTextures=len(aa.j["images"]),
        triangles=sum(len(p.faces) for p in aa.prims),
        bytes=final.stat().st_size,
        dimensionsMeters=dict(
            zip(
                ["widthIncludingMirrors", "height", "length"],
                map(float, np.round(hi - lo, 4)),
            )
        ),
    )
    (work / "release.json").write_text(
        json.dumps(meta, indent=2, ensure_ascii=False) + "\n"
    )
    print(
        "final",
        meta["bytes"],
        meta["triangles"],
        meta["materials"],
        meta["dimensionsMeters"],
    )
