"""Install ALIEEEN's complete blue Bugatti Chiron with its original artwork.

    python tools/build_chiron_original.py --source /path/to/free_bugatti_chiron.zip

The verified archive is downloaded if --source is omitted. Python needs
NumPy and Pillow, with Node and Blender for lossless compression and rendering.
The geometry uses one uniform scale and the source artist's own part boundaries.
"""

import argparse
import hashlib
import json
import shutil
import struct
import subprocess
from copy import deepcopy
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
from urllib.error import URLError
from urllib.request import urlopen
from zipfile import ZipFile

import numpy as np
from chiron_ultime.gltf import Asset, Output, Prim, mat
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
TITLE = "Free Bugatti Chiron"
UID = "374890e62c5a44e9a739ca638b6e0a18"
SOURCE = f"https://sketchfab.com/3d-models/free-bugatti-chiron-{UID}"
REPOSITORY = "likhithviewchange30-LLN/3D-Bugatti-website"
REVISION = "47548696d1b847b050efad1e3a1d0f778b3451c6"
ARCHIVE = "bugatti-site/models/free_bugatti_chiron.zip"
DOWNLOAD = f"https://raw.githubusercontent.com/{REPOSITORY}/{REVISION}/{ARCHIVE}"
CHECKSUM = "cef077e51ac052556612609fc0e696af52b83b055bad5c83713959a95fc06be2"
FACTORY = "https://newsroom.bugatti.com/models/chiron"
TIMELAPSE = "https://www.youtube.com/watch?v=03p_LyEClcM"
LICENSE = "https://creativecommons.org/licenses/by/4.0/"


def container(document, binary):
    js = json.dumps(document, separators=(",", ":"), ensure_ascii=False).encode()
    js += b" " * (-len(js) % 4)
    binary += b"\0" * (-len(binary) % 4)
    return (
        struct.pack(
            "<4sIIII", b"glTF", 2, 28 + len(js) + len(binary), len(js), 0x4E4F534A
        )
        + js
        + struct.pack("<II", len(binary), 0x004E4942)
        + binary
    )


def parts_of(asset):
    """Retain authored tangents and the original pivot of every rigid object."""
    doc = asset.j
    transforms = {}
    primitives = {}

    def walk(index, world, path):
        node = doc["nodes"][index]
        name = node.get("name", "")
        world = world @ mat(node)
        path = path + "/" + name
        transforms[name] = world
        if "mesh" in node:
            ps = doc["meshes"][node["mesh"]]["primitives"]
            if len(ps) != 1:
                raise ValueError("Unexpected source mesh layout")
            primitives[path] = (ps[0], world)
        for child in node.get("children", []):
            walk(child, world, path)

    for idx in doc["scenes"][doc.get("scene", 0)]["nodes"]:
        walk(idx, np.eye(4), "")
    return transforms, primitives


def centre(v):
    return (v.max(0) + v.min(0)) * 0.5


def axes(asset):
    tyres = {}
    for p in asset.prims:
        if asset.j["materials"][p.material]["name"] == "Tire":
            key = p.name.split("/")[-2].removeprefix("Wheel-").replace("B", "R")
            tyres[key] = p.pos
    if set(tyres) != {"FL", "FR", "RL", "RR"}:
        raise ValueError("The verified Chiron needs its four original tyre meshes")
    c = {key: centre(pts) for key, pts in tyres.items()}
    right = (c["FR"] - c["FL"]) + (c["RR"] - c["RL"])
    right[1] = 0.0
    right /= np.linalg.norm(right)
    up = np.array([0.0, 1.0, 0.0])
    back = np.cross(right, up)
    basis = np.column_stack((right, up, back))
    span = ((c["RR"] + c["RL"] - c["FR"] - c["FL"]) * 0.5) @ back
    scale = 2.711 / span
    cloud = np.vstack([p.pos @ basis * scale for p in asset.prims])
    low, high = cloud.min(0), cloud.max(0)
    middle = (low + high) * 0.5
    middle[1] = low[1]
    hubs = {k: centre(v @ basis * scale - middle) for k, v in tyres.items()}
    return (
        basis,
        scale,
        middle,
        hubs,
        float(np.ptp(tyres["FL"][:, 1]) * scale * 0.5),
        high - low,
    )


def original_asset(source):
    if hashlib.sha256(source.read_bytes()).hexdigest() != CHECKSUM:
        raise ValueError(
            "Source checksum differs from ALIEEEN's original model archive"
        )
    with ZipFile(source) as archive:
        scene = json.loads(archive.read("scene.gltf"))
        textures = {im["uri"]: archive.read(im["uri"]) for im in scene["images"]}
        geometry = archive.read(scene["buffers"][0]["uri"])
    scene["buffers"] = [{"byteLength": len(geometry)}]
    with TemporaryDirectory() as temp:
        original = Path(temp) / "author-geometry.glb"
        original.write_bytes(container(scene, geometry))
        asset = Asset(original)
    basis, scale, origin, hubs, radius, dims = axes(asset)

    def locate(p):
        return p @ basis * scale - origin

    transforms, primitives = parts_of(asset)
    mats = deepcopy(scene["materials"])
    out = Output("ALIEEEN_Bugatti_Chiron", mats)
    out.door_pivot = locate(transforms["Door-left"][:3, 3])
    images = []
    for im in scene["images"]:
        uri = im["uri"]
        im = {k: v for k, v in im.items() if k != "uri"}
        im["bufferView"] = out.view(textures[uri])
        im["mimeType"] = "image/png" if uri.lower().endswith(".png") else "image/jpeg"
        im.setdefault("name", PurePosixPath(uri).stem)
        images.append(im)
    for p in asset.prims:
        parent = p.name.split("/")[-2]
        vertices = locate(p.pos)
        normal = p.normal @ basis
        attrs = dict(p.attrs)
        spec, world = primitives[p.name]
        if "TANGENT" in spec["attributes"]:
            t = asset.acc(spec["attributes"]["TANGENT"]).copy()
            tang = t[:, :3] @ world[:3, :3].T @ basis
            tang /= np.maximum(1e-15, np.linalg.norm(tang, axis=1, keepdims=True))
            attrs["TANGENT"] = np.column_stack(
                (tang, t[:, 3] * np.sign(np.linalg.det(world[:3, :3])))
            )
        piece = Prim(p.material, p.name, vertices, normal, p.faces, attrs)
        group, offset = "Body", None
        if parent.startswith("Wheel-"):
            group = parent.removeprefix("Wheel-").replace("B", "R")
            offset = -hubs[group]
        elif parent.startswith("Brake_rotor"):
            # The source labels both rear carriers BL. Match the original
            # part coordinates to the nearest wheel centre before parenting.
            c = centre(vertices)
            hub = min(hubs, key=lambda k: np.linalg.norm(c - hubs[k]))
            stationary = mats[p.material]["name"] == "Caliper"
            group = hub + "Brake" if stationary else hub
            offset = -hubs[hub]
        elif parent == "Door-left":
            group, offset = "DriverDoor", -out.door_pivot
        out.piece(group, p.material, piece, p.faces, offset)
    triangles = sum(len(p.faces) for p in asset.prims)
    extras = deepcopy(scene["asset"].get("extras", {}))
    extras.update(
        originalTriangles=triangles,
        sourceSha256=CHECKSUM,
        modifications="Uniform racing-game scale and rigid wheel and door pivots. Author's geometry, materials, textures and original blue finish retained.",
    )
    raw = out.build(dict(sorted(hubs.items())), extras)
    n = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20 : 20 + n])
    doc.update(
        images=images,
        textures=deepcopy(scene["textures"]),
        samplers=deepcopy(scene["samplers"]),
        extensionsUsed=deepcopy(scene.get("extensionsUsed", [])),
    )
    doc["asset"]["copyright"] = (
        "Free Bugatti Chiron by ALIEEEN, CC BY 4.0. Shanghai Overdrive game rig."
    )
    packed = container(doc, raw[28 + n :])
    face_count = sum(
        doc["accessors"][p["indices"]]["count"] // 3
        for mesh in doc["meshes"]
        for p in mesh["primitives"]
    )
    if (
        face_count != triangles
        or doc["materials"] != scene["materials"]
        or len(images) != 11
    ):
        raise ValueError("An authored surface or material is missing")
    for key in (*hubs, *(k + "Brake" for k in hubs), "DriverDoor"):
        if not out.groups[key]:
            raise ValueError(f"The original part for {key} was not bound")
    # The wheel and hinge pivots originate in the FBX. Fit the 1.8 m driver
    # to the sculpted bucket seat, leaving enough reach for a full steering lock.
    wheel = locate(transforms["Steering-wheel"][:3, 3])
    seat = [float(wheel[0]), 0.35, float(wheel[2]) + 0.291]
    reference = [FACTORY, TIMELAPSE]
    meta = {
        "id": "chiron",
        "vehicle": "Bugatti Chiron",
        "variant": "Chiron",
        "title": TITLE,
        "sourceTitle": TITLE,
        "source": SOURCE,
        "download": DOWNLOAD,
        "creator": "ALIEEEN",
        "author": "ALIEEEN",
        "authorUrl": "https://sketchfab.com/ALIEEEN",
        "license": "CC BY 4.0",
        "licenseUrl": LICENSE,
        "attribution": "Free Bugatti Chiron by ALIEEEN, CC BY 4.0. Shanghai Overdrive adapted scale and the existing rigid parts for game controls.",
        "changes": [
            "Retained all original surfaces, factory-blue and dark-blue paint, complete interior, engine and light assemblies.",
            "Embedded the author's 11 original JPEG/PNG images without re-encoding, including the instrument, seats, rim, logotype, carbon, grille and headlamp textures.",
            "Aligned the four original tyre centres to the 2.711 m wheelbase using one uniform scale. Bound the original driver door, wheel and brake groups.",
        ],
        "reference": FACTORY,
        "references": reference,
        "sourceSha256": CHECKSUM,
        "sourceTriangles": triangles,
        "sourceMeshCount": len(scene["meshes"]),
        "preserveOriginalMaterials": True,
        "front": "-Z",
        "up": "+Y",
        "units": "meters",
        "dimensionsMeters": {
            "widthIncludingMirrors": round(float(dims[0]), 5),
            "height": round(float(dims[1]), 5),
            "length": round(float(dims[2]), 5),
        },
        "wheelbaseMeters": 2.711,
        "paintMaterials": ["Body", "Darker_Parts"],
        "windowMaterials": ["Windshield"],
        "cockpitHiddenMaterials": ["Windshield"],
        "headlightMaterials": ["Headlights-Lights", "Headlights-light"],
        "taillightMaterials": ["Tail-light-LIGHT", "Brake-lights"],
        "wheelNodes": ["Wheel_" + k for k in ("FL", "FR", "RL", "RR")],
        "steeringNodes": ["Axle_FL", "Axle_FR"],
        "wheelSpinAxis": "X",
        "wheelRadiusMeters": round(radius, 5),
        "driverDoorNode": "DriverDoor",
        "driverCabin": {
            "seat": seat,
            "wheel": wheel.tolist(),
            "handle": [-0.953, 0.674, 0.183],
            "outside": [-1.52, 0, 0.14],
            "ceiling": 1.112,
            "pivot": out.door_pivot.tolist(),
            "hinge": "swing",
        },
        "driverEye": [float(wheel[0]), 0.969, float(wheel[2]) + 0.345],
        "triangles": triangles,
        "materials": len(mats),
        "embeddedTextures": len(images),
        "originalTextureBytes": sum(len(b) for b in textures.values()),
        "bytes": len(packed),
    }
    return packed, meta


CARD_RENDER = """
from pathlib import Path
import sys
import bpy
from mathutils import Vector

source, image = map(Path, sys.argv[sys.argv.index("--") + 1 :])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
scene = bpy.context.scene
bpy.context.view_layer.update()
points = [
    obj.matrix_world @ Vector(c)
    for obj in scene.objects
    if obj.type == "MESH"
    for c in obj.bound_box
]
lo = Vector(min(p[i] for p in points) for i in range(3))
hi = Vector(max(p[i] for p in points) for i in range(3))
centre = (lo + hi) * 0.5
length = hi.y - lo.y
scene.render.engine = "CYCLES"
scene.cycles.samples = 28
scene.cycles.use_denoising = True
scene.render.film_transparent = True
# The author uses a saturated two-tone blue; the standard transfer curve preserves
# the blue tone on the UI thumbnail.
scene.view_settings.view_transform = "Standard"
scene.view_settings.exposure = -0.65
scene.world = bpy.data.worlds.new("Card studio")
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes.get("Background")

# A continuous reflected strip across the bonnet keeps both factory blues legible.
world_nodes = scene.world.node_tree.nodes
world_links = scene.world.node_tree.links
coord = world_nodes.new("ShaderNodeTexCoord")
separate = world_nodes.new("ShaderNodeSeparateXYZ")
mapper = world_nodes.new("ShaderNodeMapRange")
mapper.inputs["From Min"].default_value = -1
mapper.inputs["From Max"].default_value = 1
ramp = world_nodes.new("ShaderNodeValToRGB")
gradient = ramp.color_ramp
gradient.interpolation = "B_SPLINE"
gradient.elements[0].color = (0.07, 0.08, 0.10, 1)
gradient.elements[1].color = (0.45, 0.49, 0.55, 1)
for height, colour in [
    (0.35, (0.19, 0.20, 0.23)),
    (0.46, (0.72, 0.76, 0.81)),
    (0.54, (0.89, 0.93, 1.0)),
    (0.68, (0.13, 0.17, 0.22)),
]:
    gradient.elements.new(height).color = (*colour, 1)
world_links.new(coord.outputs["Generated"], separate.inputs[0])
world_links.new(separate.outputs["Z"], mapper.inputs["Value"])
world_links.new(mapper.outputs["Result"], ramp.inputs["Fac"])
world_links.new(ramp.outputs["Color"], bg.inputs[0])
bg.inputs[1].default_value = 1.85


def light(position, intensity, size, colour):
    lamp = bpy.data.lights.new("Softbox", "AREA")
    lamp.energy = intensity * length**2 * 0.32
    lamp.shape = "DISK"
    lamp.size = size * length
    lamp.color = colour
    obj = bpy.data.objects.new("Softbox", lamp)
    scene.collection.objects.link(obj)
    obj.location = centre + Vector(position) * length
    obj.rotation_euler = (centre - obj.location).to_track_quat("-Z", "Y").to_euler()


light((-0.92, 0.60, 1.22), 36, 1.4, (0.9, 0.95, 1))
light((0.82, 0.55, 0.72), 22, 0.91, (1, 0.90, 0.79))
light((0.26, -0.94, 1.12), 32, 0.88, (0.86, 0.94, 1))
light((-0.28, 1.18, 0.26), 8, 0.65, (1, 0.98, 0.95))
camera = bpy.data.cameras.new("Car card")
obj = bpy.data.objects.new("Car card", camera)
scene.collection.objects.link(obj)
scene.camera = obj
obj.location = centre + Vector((-0.94, 1.25, 0.38)).normalized() * length * 2.7
obj.rotation_euler = (centre - obj.location).to_track_quat("-Z", "Y").to_euler()
camera.type = "ORTHO"
rotation = obj.rotation_euler.to_matrix()
projected = [rotation.transposed() @ (v - centre) for v in points]
minx, maxx = min(v.x for v in projected), max(v.x for v in projected)
miny, maxy = min(v.y for v in projected), max(v.y for v in projected)
obj.location += rotation @ Vector(((minx + maxx) / 2, (miny + maxy) / 2, 0))
camera.ortho_scale = max(maxx - minx, (maxy - miny) * 680 / 358) * 1.045
scene.render.resolution_x = 680
scene.render.resolution_y = 358
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.filepath = str(image)
bpy.ops.render.render(write_still=True)
"""


def render_card(blender, glb, work):
    script = work / "studio.py"
    script.write_text(CARD_RENDER)
    rendered = work / "card.png"
    subprocess.run(
        [blender, "-b", "-P", str(script), "--", str(glb), str(rendered)], check=True
    )
    with Image.open(rendered) as im:
        card = work / "chiron-card.webp"
        im.save(card, format="WEBP", quality=94, method=6, exact=True)
    return card


def main():
    default_blender = shutil.which("blender")
    mac_blender = Path("/Applications/Blender.app/Contents/MacOS/Blender")
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument(
        "--source", type=Path, help="Checksum-verified original ALIEEEN archive."
    )
    args.add_argument("--output", type=Path, default=ROOT / "dist/assets/models")
    args.add_argument(
        "--card-output", type=Path, default=ROOT / "dist/assets/chiron-card.webp"
    )
    args.add_argument(
        "--blender",
        default=default_blender
        or (str(mac_blender) if mac_blender.is_file() else None),
    )
    options = args.parse_args()
    if not options.blender:
        args.error(
            "Specify the Blender executable with --blender to render the original-model card"
        )
    with TemporaryDirectory(prefix="chiron-original-") as directory:
        work = Path(directory)
        source = options.source
        if source is None:
            source = work / "source.zip"
            errors = []
            urls = [
                DOWNLOAD,
                *(
                    f"https://{host}/gh/{REPOSITORY}@{REVISION}/{ARCHIVE}"
                    for host in ("gcore.jsdelivr.net", "testingcf.jsdelivr.net")
                ),
            ]
            for url in urls:
                try:
                    with urlopen(url, timeout=25) as response:
                        data = response.read()
                    if hashlib.sha256(data).hexdigest() == CHECKSUM:
                        source.write_bytes(data)
                        break
                    errors.append("checksum mismatch: " + url)
                except (URLError, TimeoutError) as error:
                    errors.append(str(error))
            else:
                raise OSError(
                    "Could not download the verified Chiron archive: "
                    + " / ".join(errors)
                )
        raw, meta = original_asset(source)
        stage = work / "chiron.glb"
        stage.write_bytes(raw)
        card = render_card(options.blender, stage, work)
        # This repository helper checks byte equality for every decoded vertex
        # and index stream. The Blender stage represents the exact final car.
        subprocess.run(
            ["node", str(ROOT / "tools/compress_circuit_models.mjs"), str(stage)],
            check=True,
        )
        final = stage.read_bytes()
        meta.update(
            bytes=len(final),
            sha256=hashlib.sha256(final).hexdigest(),
            compression="EXT_meshopt_compression, lossless",
            uncompressedBytes=len(raw),
        )
        options.output.mkdir(parents=True, exist_ok=True)
        options.card_output.parent.mkdir(parents=True, exist_ok=True)
        (options.output / "chiron.glb").write_bytes(final)
        (options.output / "chiron.json").write_text(
            json.dumps(meta, indent=2, ensure_ascii=False) + "\n"
        )
        options.card_output.write_bytes(card.read_bytes())
        print(
            f"{meta['triangles']:,} source triangles, {meta['materials']} unchanged materials, {len(final):,} bytes"
        )


if __name__ == "__main__":
    main()
