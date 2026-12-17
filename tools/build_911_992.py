"""Build Black Snow's complete 2023 Porsche 911 GT3 RS for Shanghai Overdrive.

Requires Python with NumPy and Pillow, the game's npm meshoptimizer and Blender.
Pass --source for an offline build, or use the pinned public file from the
attributed showcase. --decoded-output writes an optional geometry QA copy.
"""

import argparse
import copy
import hashlib
import json
import shutil
import struct
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.error import URLError
from urllib.request import urlopen

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
CREATOR = "https://sketchfab.com/BlackSnow02"
SOURCE = (
    "https://sketchfab.com/3d-models/porsche-gt3-rs-e738eae819c34d19a31dd066c45e0f3d"
)
REVISION = "01c903d86a00b264f5223e9fda2e5b9152642ac3"
DOWNLOAD = f"https://raw.githubusercontent.com/Gourab775/porsche-gt3/{REVISION}/porsche_gt3_rs.glb"
CHECKSUM = "e1cf7d3e04aaaf27cfec6363de5f6427b87c997993f9de0f54ec5549b68b8f96"
LICENSE = "https://creativecommons.org/licenses/by/4.0/"
TECH = "https://download.newsroom.porsche.com/dam/jcr%3A1d390f77-93c3-49c0-89c7-634f5f02b26a/S22_3515_en.pdf"
FACTORY = "https://newsroom.porsche.com/en/2022/products/porsche-911-gt3-rs-world-premiere-29177.html"
CODES = ("FL", "FR", "RL", "RR")
ATTRIBUTION = (
    "Porsche GT3 RS by Black Snow, licensed CC BY 4.0. Original model distributed "
    "via Gourab775/porsche-gt3. Shanghai Overdrive reoriented and uniformly scaled "
    "the complete car, regrouped its original wheels, brakes and doors for gameplay, "
    "and rendered the selection card from the same model."
)
# Each stream is encoded directly in its original integer representation.
# glTF's index codec can cyclically permute triangle indices. Use INDICES
# so the three indices of every submitted face keep their original order.
MESHOPT_JS = r"""
const fs=require('node:fs'),{pathToFileURL}=require('node:url');
const [mode,library,src,dst]=process.argv.slice(1);
(async()=>{
 const input=fs.readFileSync(src),n=input.readUInt32LE(12);
 const doc=JSON.parse(input.subarray(20,20+n)),buf=input.subarray(28+n);
 const pieces=[];let length=0,fallback=0;
 function append(data){const off=length;pieces.push(data);length+=data.length;const pad=(-length)&3;if(pad){pieces.push(Buffer.alloc(pad));length+=pad}return off}
 if(mode==='decode'){
  const dec=require(library);await dec.ready;
  for(const view of doc.bufferViews){
   const ext=view.extensions?.EXT_meshopt_compression;
   let data;
   if(ext){data=Buffer.alloc(view.byteLength);dec.decodeGltfBuffer(data,ext.count,ext.byteStride,buf.subarray(ext.byteOffset,ext.byteOffset+ext.byteLength),ext.mode,ext.filter||'NONE');delete view.extensions.EXT_meshopt_compression;if(!Object.keys(view.extensions).length)delete view.extensions}
   else data=buf.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
   view.buffer=0;view.byteOffset=append(data);
  }
  for(const field of ['extensionsUsed','extensionsRequired']){doc[field]=(doc[field]||[]).filter(x=>x!=='EXT_meshopt_compression');if(!doc[field].length)delete doc[field]}
 }else{
  const {MeshoptEncoder:enc}=await import(pathToFileURL(library).href);await enc.ready;
  const accessors=new Map(doc.accessors.map(a=>[a.bufferView,a]));
  for(let i=0;i<doc.bufferViews.length;i++){
   const view=doc.bufferViews[i],src=buf.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
   if(!view.target){view.byteOffset=append(src);continue}
   const a=accessors.get(i),m=view.target===34963?'INDICES':'ATTRIBUTES',stride=view.byteStride||(a.componentType===5125?4:2);
   const bytes=Buffer.from(enc.encodeGltfBuffer(src,view.byteLength/stride,stride,m));
   view.extensions={EXT_meshopt_compression:{buffer:0,byteOffset:append(bytes),byteLength:bytes.length,byteStride:stride,count:view.byteLength/stride,mode:m}};
   view.buffer=1;view.byteOffset=fallback;fallback=(fallback+view.byteLength+3)&~3;
  }
  for(const key of ['extensionsUsed','extensionsRequired'])doc[key]=[...new Set([...(doc[key]||[]),'EXT_meshopt_compression'])];
 }
 doc.buffers=[{byteLength:length}];if(fallback)doc.buffers.push({byteLength:fallback,extensions:{EXT_meshopt_compression:{fallback:true}}});
 let j=Buffer.from(JSON.stringify(doc));j=Buffer.concat([j,Buffer.alloc((-j.length)&3,32)]);
 const h=Buffer.alloc(20);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+j.length+length,8);h.writeUInt32LE(j.length,12);h.writeUInt32LE(0x4e4f534a,16);
 const bh=Buffer.alloc(8);bh.writeUInt32LE(length);bh.writeUInt32LE(0x004e4942,4);
 fs.writeFileSync(dst,Buffer.concat([h,j,bh,...pieces]));
})().catch(e=>{console.error(e);process.exitCode=1});
"""


def codec(mode, src, dst):
    lib = "meshopt_decoder.cjs" if mode == "decode" else "meshopt_encoder.js"
    subprocess.run(
        [
            "node",
            "-e",
            MESHOPT_JS,
            mode,
            str(ROOT / "node_modules/meshoptimizer" / lib),
            str(src),
            str(dst),
        ],
        check=True,
    )


def write_glb(path, doc, blob):
    blob = bytes(blob)
    blob += b"\0" * (-len(blob) % 4)
    doc["buffers"] = [{"byteLength": len(blob)}]
    desc = json.dumps(doc, separators=(",", ":"), ensure_ascii=False).encode()
    desc += b" " * (-len(desc) % 4)
    path.write_bytes(
        struct.pack(
            "<4sIIII", b"glTF", 2, 28 + len(desc) + len(blob), len(desc), 0x4E4F534A
        )
        + desc
        + struct.pack("<II", len(blob), 0x004E4942)
        + blob
    )


def part_name(path):
    # The original root groups name the assembly, while the leaf names also
    # contain material names, e.g. a door's rubber strip or a brake piston.
    return path.split("/RootNode/", 1)[1].split("/", 1)[0].removeprefix("TwiXeR_992_")


def middle(v):
    return (v.min(0) + v.max(0)) * 0.5


def corner(pos):
    # Source faces +Z, the driver's left is +X.
    return ("F" if pos[2] > 0 else "R") + ("L" if pos[0] > 0 else "R")


def make_rig(asset, output):
    from chiron_ultime.gltf import component_labels, mat

    tyres = {
        corner(middle(p.pos)): p
        for p in asset.prims
        if part_name(p.name).startswith("Object_4.")
    }
    if len(tyres) != 4:
        raise ValueError("Could not identify the four source tyres")
    centres = {name: middle(p.pos) for name, p in tyres.items()}
    wheelbase = np.mean([centres["F" + s][2] - centres["R" + s][2] for s in ("L", "R")])
    scale = 2.457 / wheelbase
    rotation = np.diag([-scale, scale, -scale])
    low, high = asset.bounds()
    mid = (low + high) / 2
    offset = -rotation @ [mid[0], low[1], mid[2]]

    def point(p):
        return rotation @ p + offset

    transform = np.eye(4)
    transform[:3, :3], transform[:3, 3] = rotation, offset
    hubs = {code: point(p) for code, p in centres.items()}
    pivots = {
        door: point([sign * 0.759, 0.642, 0.596])
        for door, sign in (("DriverDoor", 1), ("PassengerDoor", -1))
    }
    doc = copy.deepcopy(asset.j)
    blob = bytearray(asset.bin)
    doc["nodes"] = []
    doc["scenes"] = [{"nodes": [0]}]
    doc["scene"] = 0
    groups = {}

    def node(name, parent=None, **data):
        i = len(doc["nodes"])
        doc["nodes"].append({"name": name, **data})
        if parent is not None:
            doc["nodes"][parent].setdefault("children", []).append(i)
        return i

    root = node("Porsche_911_GT3_RS_992")
    groups["Body"] = node("Body", root)
    offsets = {"Body": np.zeros(3)}
    for door, pivot in pivots.items():
        groups[door] = node(door, root, translation=pivot.tolist())
        offsets[door] = pivot
    for code, centre in hubs.items():
        axle = node("Axle_" + code, root, translation=centre.tolist())
        for prefix in ("Wheel_", "Caliper_"):
            key = prefix + code
            groups[key] = node(key, axle)
            offsets[key] = centre

    def role(part):
        assembly = part_name(part.name)
        if assembly.startswith(("gt3rs_style_1_chrome_wheels", "Object_4.")):
            return "Wheel_" + corner(middle(part.pos))
        if assembly.startswith("amdb11_brakedisc_FR"):
            material = asset.j["materials"][part.material]["name"]
            fixed = "caliper" in material
            return ("Caliper_" if fixed else "Wheel_") + corner(middle(part.pos))
        for side, door in (("L", "DriverDoor"), ("R", "PassengerDoor")):
            if assembly.startswith(
                (
                    f"door_{side}_",
                    f"doorglass_{side}_",
                    f"doorpanel_{side}_",
                    f"gt3rs_door_{side}",
                    f"mirror_{side}",
                )
            ):
                return door
        return "Body"

    parts = iter(asset.prims)

    def movable_meshes(mesh_index, part):
        group = role(part)
        material = asset.j["materials"][part.material]["name"]
        if not part_name(part.name).startswith(
            "amdb11_brakedisc_FR"
        ) or material not in (
            "amdb11_misc_chrome.002",
            "TwiXeR_992_metal_radiator.002",
        ):
            return [(mesh_index, group)]
        # The source stores both disc mounting bolts and caliper fixings in
        # two mesh batches. The disc fasteners form a 126 mm radius circle.
        # The fixed caliper lies further out on one side of the axle.
        code = corner(middle(part.pos))
        labels = component_labels(part.pos, part.faces)
        stationary = np.zeros(len(part.faces), dtype=bool)
        for label in np.unique(labels):
            selected = labels == label
            center = middle(part.pos[np.unique(part.faces[selected])])
            if np.linalg.norm((center - centres[code])[1:]) > 0.16:
                stationary[selected] = True
        original = asset.j["meshes"][mesh_index]
        primitive = original["primitives"][0]
        faces = asset.acc(primitive["indices"]).reshape(-1, 3)
        result = []
        for selected, prefix in ((stationary, "Caliper_"), (~stationary, "Wheel_")):
            indices = faces[selected].astype("<u4").ravel()
            if not len(indices):
                raise ValueError("Missing fixed or rotating brake hardware")
            blob.extend(b"\0" * (-len(blob) % 4))
            view = len(doc["bufferViews"])
            doc["bufferViews"].append(
                {
                    "buffer": 0,
                    "byteOffset": len(blob),
                    "byteLength": indices.nbytes,
                    "target": 34963,
                }
            )
            blob.extend(indices.tobytes())
            index = len(doc["accessors"])
            doc["accessors"].append(
                {
                    "bufferView": view,
                    "componentType": 5125,
                    "type": "SCALAR",
                    "count": len(indices),
                    "min": [int(indices.min())],
                    "max": [int(indices.max())],
                }
            )
            mesh = len(doc["meshes"])
            doc["meshes"].append(
                {
                    "name": original["name"] + "_" + prefix.rstrip("_"),
                    "primitives": [{**primitive, "indices": index}],
                }
            )
            result.append((mesh, prefix + code))
        return result

    def walk(index, parent_matrix):
        source_node = asset.j["nodes"][index]
        world = parent_matrix @ mat(source_node)
        if "mesh" in source_node:
            part = next(parts)
            for mesh, group in movable_meshes(source_node["mesh"], part):
                matrix = transform @ world
                matrix[:3, 3] -= offsets[group]
                name = (
                    source_node["name"]
                    if mesh == source_node["mesh"]
                    else doc["meshes"][mesh]["name"]
                )
                node(name, groups[group], mesh=mesh, matrix=matrix.T.ravel().tolist())
        for child in source_node.get("children", []):
            walk(child, world)

    for index in asset.j["scenes"][asset.j["scene"]]["nodes"]:
        walk(index, np.eye(4))
    if next(parts, None) is not None or any(
        not doc["nodes"][i].get("children") for i in groups.values()
    ):
        raise ValueError("An authored component did not reach its rigged group")
    doc["asset"].setdefault("extras", {})["gameAdaptation"] = ATTRIBUTION
    write_glb(output, doc, blob)
    radii = {
        c: float((p.pos[:, 1].max() - p.pos[:, 1].min()) * 0.5 * scale)
        for c, p in tyres.items()
    }
    return point, hubs, pivots, scale, radii


def render_card(glb, path):
    import bpy
    from mathutils import Vector

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb))
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    coords = []
    for obj in scene.objects:
        if obj.type != "MESH":
            continue
        vv = np.empty(3 * len(obj.data.vertices), dtype=np.float32)
        obj.data.vertices.foreach_get("co", vv)
        matrix = np.array(obj.matrix_world)
        coords.append(vv.reshape(-1, 3) @ matrix[:3, :3].T + matrix[:3, 3])
    xyz = np.concatenate(coords)
    low, high = xyz.min(0), xyz.max(0)
    centre = Vector((low + high) / 2)
    length = high[1] - low[1]
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 28
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.60, 0.66, 0.77, 1)
    bg.inputs[1].default_value = 0.48
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = -0.35

    def light(name, offset, power, size, color):
        data = bpy.data.lights.new(name, "AREA")
        data.shape = "DISK"
        data.size = size * length
        data.energy = power * length**2
        data.color = color
        obj = bpy.data.objects.new(name, data)
        scene.collection.objects.link(obj)
        obj.location = centre + Vector(offset) * length
        obj.rotation_euler = (centre - obj.location).to_track_quat("-Z", "Y").to_euler()

    light("Window", (-0.92, 0.65, 1.22), 140, 1.42, (0.89, 0.95, 1))
    light("Warm return", (0.82, 0.56, 0.68), 70, 0.94, (1, 0.87, 0.75))
    light("Rear softbox", (0.18, -0.95, 1.14), 145, 0.84, (0.89, 0.93, 1))
    light("Nose", (-0.29, 1.20, 0.30), 35, 0.66, (1, 0.98, 0.94))
    cam = bpy.data.objects.new("Card", bpy.data.cameras.new("Card"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.location = centre + Vector((-1.37, 1.04, 0.44)).normalized() * length * 2.6
    cam.rotation_euler = (centre - cam.location).to_track_quat("-Z", "Y").to_euler()
    rotation = cam.rotation_euler.to_matrix()
    framing = (xyz - np.array(centre)) @ np.array(rotation)
    low, high = framing.min(0), framing.max(0)
    cam.location += rotation @ Vector(
        ((high[0] + low[0]) / 2, (high[1] + low[1]) / 2, 0)
    )
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = max(high[0] - low[0], (high[1] - low[1]) * 680 / 358) * 1.06
    scene.render.resolution_x = 680
    scene.render.resolution_y = 358
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def metadata(asset, final, packed, point, hubs, pivots, scale, radii):
    low, high = final.bounds()
    dims = high - low
    return {
        "id": "gt3",
        "vehicle": "Porsche 911 GT3 RS",
        "title": "Porsche 911 GT3 RS (992)",
        "variant": "911 GT3 RS (992.1), coupe, 7-speed PDK",
        "modelYear": 2023,
        "author": "Black Snow",
        "creator": "Black Snow",
        "authorUrl": CREATOR,
        "source": SOURCE,
        "download": DOWNLOAD,
        "license": "CC BY 4.0",
        "licenseUrl": LICENSE,
        "attribution": ATTRIBUTION,
        "reference": TECH,
        "references": [TECH, FACTORY],
        "geometrySources": [
            {
                "title": "Porsche GT3 RS",
                "author": "Black Snow",
                "url": SOURCE,
                "download": DOWNLOAD,
                "license": "CC BY 4.0",
                "licenseUrl": LICENSE,
                "sha256": CHECKSUM,
                "use": "Complete car, tyres, brakes, wheels, doors, glass, cabin and original textures.",
            }
        ],
        "modifications": [
            "Uniformly oriented, centred and scaled the original vehicle to a 2.457 m wheelbase.",
            "Placed existing geometry under wheel, caliper and door pivots. Lossless meshopt compression.",
        ],
        "front": "-Z",
        "preserveOriginalMaterials": True,
        "factoryDimensionsMeters": {
            "length": 4.572,
            "widthWithoutMirrors": 1.900,
            "widthIncludingMirrors": 2.027,
            "height": 1.322,
        },
        "dimensionsMeters": {
            "widthIncludingMirrors": float(dims[0]),
            "height": float(dims[1]),
            "length": float(dims[2]),
        },
        "wheelbaseMeters": 2.457,
        "trackMeters": {
            "front": float(hubs["FR"][0] - hubs["FL"][0]),
            "rear": float(hubs["RR"][0] - hubs["RL"][0]),
        },
        "factoryTrackMeters": {"front": 1.630, "rear": 1.582},
        "uniformScale": float(scale),
        "tyres": {"front": "275/35 ZR20", "rear": "335/30 ZR21"},
        "wheelRadiusMeters": radii["FL"],
        "rearWheelRadiusMeters": radii["RL"],
        "paintMaterials": ["TwiXeR_992_carPaint.003", "TwiXeR_992_carPaint.008"],
        "windowMaterials": ["TwiXeR_992_glass.004", "TwiXeR_992_glass_int.001"],
        "cockpitHiddenMaterials": [],
        "headlightMaterials": [
            "TwiXeR_992_led_lights.001",
            "TwiXeR_992_headlight_high.001",
        ],
        "taillightMaterials": [
            "TwiXeR_992_taillight_running.001",
            "TwiXeR_992_brakelight_1.002",
        ],
        "wheelNodes": ["Wheel_" + code for code in CODES],
        "steeringNodes": ["Axle_FL", "Axle_FR"],
        "wheelSpinAxis": "X",
        "driverDoorNode": "DriverDoor",
        "passengerDoorNode": "PassengerDoor",
        "driverCabin": {
            "hinge": "swing",
            # Ray intersections with the authored seat cushion and roof lining.
            "seat": point([0.344, 0.369, -0.249]).tolist(),
            "wheel": point([0.344, 0.772, 0.201]).tolist(),
            "pivot": pivots["DriverDoor"].tolist(),
            "handle": point([0.867, 0.698, -0.436]).tolist(),
            "ceiling": float(point([0.344, 1.230, -0.22])[1]),
            "outside": point([1.47, float(asset.bounds()[0][1]), -0.27]).tolist(),
        },
        "driverEye": point([0.344, 0.963, -0.193]).tolist(),
        "triangles": sum(len(p.faces) for p in final.prims),
        "materials": len(final.j["materials"]),
        "embeddedTextures": len(final.j["images"]),
        "bytes": packed.stat().st_size,
    }


def main():
    from chiron_ultime.gltf import Asset
    from PIL import Image

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path)
    parser.add_argument("--blender", default=shutil.which("blender"))
    parser.add_argument("--output", type=Path, default=ROOT / "dist/assets")
    parser.add_argument("--decoded-output", type=Path)
    args = parser.parse_args()
    if not args.blender:
        parser.error("Blender is required to render the vehicle card")
    with TemporaryDirectory() as folder:
        work = Path(folder)
        src = args.source
        if src is None:
            src = work / "source.glb"
            try:
                with urlopen(DOWNLOAD, timeout=90) as resp:
                    src.write_bytes(resp.read())
            except URLError:
                with urlopen(
                    f"https://fastly.jsdelivr.net/gh/Gourab775/porsche-gt3@{REVISION}/porsche_gt3_rs.glb",
                    timeout=90,
                ) as resp:
                    src.write_bytes(resp.read())
        if hashlib.sha256(src.read_bytes()).hexdigest() != CHECKSUM:
            raise ValueError("Source differs from Black Snow's pinned model")
        source = Asset(src)
        raw, packed, decoded = (
            work / "rig.glb",
            work / "gt3.glb",
            work / "roundtrip.glb",
        )
        point, hubs, pivots, scale, radii = make_rig(source, raw)
        codec("encode", raw, packed)
        codec("decode", packed, decoded)
        final = Asset(decoded)
        if (
            source.j["materials"] != final.j["materials"]
            or source.j["textures"] != final.j["textures"]
            or source.j["accessors"]
            != final.j["accessors"][: len(source.j["accessors"])]
            or source.j["meshes"] != final.j["meshes"][: len(source.j["meshes"])]
            or sum(len(p.faces) for p in source.prims)
            != sum(len(p.faces) for p in final.prims)
        ):
            raise ValueError("Authored mesh, material, or texture description changed")
        for a, b in zip(source.j["bufferViews"], final.j["bufferViews"]):
            ao, bo = a.get("byteOffset", 0), b.get("byteOffset", 0)
            if bytes(source.bin[ao : ao + a["byteLength"]]) != bytes(
                final.bin[bo : bo + b["byteLength"]]
            ):
                raise ValueError("Original geometry or image payload changed")
        meta = metadata(source, final, packed, point, hubs, pivots, scale, radii)
        subprocess.run(
            [
                args.blender,
                "-b",
                "-P",
                str(Path(__file__).resolve()),
                "--",
                "render-card",
                str(decoded),
                str(work / "card.png"),
            ],
            check=True,
        )
        with Image.open(work / "card.png") as im:
            im.save(work / "card.webp", quality=94, method=6)
        dest = args.output.resolve()
        (dest / "models").mkdir(parents=True, exist_ok=True)
        (dest / "models/gt3.json").write_text(
            json.dumps(meta, indent=2, ensure_ascii=False) + "\n"
        )
        shutil.copyfile(packed, dest / "models/gt3.glb")
        shutil.copyfile(work / "card.webp", dest / "gt3-card.webp")
        if args.decoded_output:
            shutil.copyfile(decoded, args.decoded_output)
        print(
            f"992 GT3 RS: {meta['triangles']:,} triangles, {meta['materials']} materials, {meta['embeddedTextures']} original images, {meta['bytes']:,} bytes"
        )


if __name__ == "__main__":
    if "--" in sys.argv and sys.argv[sys.argv.index("--") + 1 :][:1] == ["render-card"]:
        src, dst = sys.argv[sys.argv.index("--") + 2 :]
        render_card(Path(src), Path(dst))
    else:
        main()
