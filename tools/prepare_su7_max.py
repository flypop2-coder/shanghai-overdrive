"""Prepare the CC BY 4.0 Mona x Supercars / GT Cars: Hyperspeed SU7 for racing.
Run with blender -b -P tools/prepare_su7_max.py -- su7-web.glb output-directory.
The independent left front door is extracted by connected surfaces. Wheel
centres use C-NCAP's measured front/rear track and the production wheelbase.
"""

import sys
import pathlib
import json
import struct
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix
from math import pi, sin, cos

source, destination = map(pathlib.Path, sys.argv[sys.argv.index("--") + 1 :])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
scene = bpy.context.scene
meshes = [o for o in scene.objects if o.type == "MESH"]
worlds = {o: o.matrix_world.copy() for o in meshes}


def empty(name, parent=None, position=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    scene.collection.objects.link(o)
    o.parent = parent
    o.location = position
    return o


def points(o):
    return np.asarray([v.co[:] for v in o.data.vertices])


def transform(o, m):
    o.parent = None
    o.matrix_world = Matrix.Identity(4)
    o.data.transform(m)
    o.data.update()


for o in meshes:
    transform(o, worlds[o])
for o in list(scene.objects):
    if o.type != "MESH":
        bpy.data.objects.remove(o, do_unlink=True)
body = np.vstack([points(o) for o in meshes if not o.name.startswith("wheel")])
ends = (body[:, 1].min(), body[:, 1].max())
# Blender uses +Y for forward; the delivered glTF uses -Z.
y_center = sum(ends) * 0.5
y_scale = 4.997 / (ends[1] - ends[0])
roof = body[:, 2].max()
scale = Matrix.Diagonal((1.0, y_scale, 1.440 / roof, 1.0)) @ Matrix.Translation(
    Vector((0, -y_center, 0))
)
car = empty("SU7_Max")
door = empty("DriverDoorPanel", car)


def bsdf(name):
    return next(
        n
        for n in bpy.data.materials[name].node_tree.nodes
        if n.type == "BSDF_PRINCIPLED"
    )


def tune(name, **props):
    p = bsdf(name)
    for k, v in props.items():
        p.inputs[k].default_value = v


tune(
    "paint_body",
    **{
        "Base Color": (0.056, 0.372, 0.497, 1),
        "Roughness": 0.25,
        "Metallic": 0.58,
        "Coat Weight": 1.0,
        "Coat Roughness": 0.14,
    },
)
tune(
    "Mesh26Mtl",
    **{
        "Base Color": (0.10, 0.16, 0.19, 1),
        "Alpha": 0.24,
        "Roughness": 0.11,
        "Metallic": 0.26,
    },
)
tune(
    "Mesh72Mtl",
    **{"Base Color": (0.035, 0.055, 0.064, 1), "Roughness": 0.16, "Metallic": 0.46},
)
tune("Mesh1Mtl", Roughness=0.84)
tune("Mesh4Mtl", Roughness=0.7)
tune("Mesh3Mtl", Metallic=0.65, Roughness=0.26)
tune("Mesh19Mtl", **{"Emission Strength": 0.32, "Roughness": 0.21})
tune("Mesh62Mtl", **{"Emission Strength": 1.1, "Roughness": 0.17})


def islands(o):
    coords = points(o)
    _, mapping = np.unique(coords.round(5), axis=0, return_inverse=True)
    parent = list(range(int(mapping.max()) + 1))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for edge in o.data.edges:
        a, b = mapping[list(edge.vertices)]
        parent[root(b)] = root(a)
    labels = np.asarray([root(i) for i in mapping])
    faces = np.asarray([labels[f.vertices[0]] for f in o.data.polygons])
    for i in np.unique(faces):
        v = coords[labels == i]
        yield np.where(faces == i)[0], v.min(0), v.max(0)


def prune_mesh(mesh, keep):
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.delete(
        bm, geom=[f for f in bm.faces if not keep[f.index]], context="FACES"
    )
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def split_door(o):
    # Limits in the source metric space, before translating the body to its centre.
    if o.name in {
        "front_grille_panel",
        "front_bumper",
        "rear_bumper_lower",
        "roof_glass",
        "underbody",
        "cabin_block",
        "body_panels_upper_b",
        "cabin_headliner",
    }:
        return
    mask = np.zeros(len(o.data.polygons), dtype=bool)
    for faces, lo, hi in islands(o):
        if (
            hi[0] > -0.64
            or hi[1] < 0.04
            or lo[1] < -0.115
            or hi[1] > 1.145
            or lo[2] < 0.225
        ):
            continue
        # A short strip extending forward from the hinge is the fixed fender.
        if lo[1] > 1.065 and hi[1] > 1.130:
            continue
        mask[faces] = True
    if not np.any(mask):
        return
    leaf = o.copy()
    leaf.data = o.data.copy()
    scene.collection.objects.link(leaf)
    leaf.name = "LeftFrontDoor_" + o.name
    prune_mesh(leaf.data, mask)
    prune_mesh(o.data, ~mask)
    transform(leaf, scale)
    leaf.parent = door


for o in meshes:
    if o.name.startswith("wheel_"):
        continue
    split_door(o)
    if not o.data.vertices:
        bpy.data.objects.remove(o, do_unlink=True)
        continue
    transform(o, scale)
    o.parent = car


def material(name, color, metal, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tune(name, **{"Base Color": (*color, 1), "Metallic": metal, "Roughness": rough})
    return m


rotor = material("Machined_iron", (0.25, 0.26, 0.27), 0.88, 0.34)
bell = material("Brake_bell", (0.07, 0.077, 0.086), 0.76, 0.35)
shadow = material("Disc_perforations", (0.012, 0.014, 0.016), 0.28, 0.73)
caliper = material("Caliper_lacquer", (0.37, 0.044, 0.017), 0.55, 0.35)
# The source shares one emissive material between its tail and window trims.
# Separate the rear lens so the door surround cannot emit red at night.
tail_material = material("Halo_tail_LED", (0.35, 0.003, 0.006), 0.32, 0.21)
tune(
    "Halo_tail_LED",
    **{"Emission Color": (0.75, 0.004, 0.002, 1), "Emission Strength": 1.5},
)
tune(
    "Mesh19Mtl",
    **{
        "Emission Strength": 0.0,
        "Base Color": (0.057, 0.06, 0.066, 1),
        "Metallic": 0.6,
    },
)
lights = bpy.data.objects["lights_tail"]
lights.data.materials.append(tail_material)
for polygon in lights.data.polygons:
    if polygon.center.y < -1.75:
        polygon.material_index = 1
smoked = material("Panoramic_glass", (0.029, 0.045, 0.05), 0.23, 0.20)
tune("Panoramic_glass", Alpha=0.58)
roof_object = bpy.data.objects["glass_greenhouse"]
roof_object.data.materials.append(smoked)
for faces, lo, hi in islands(roof_object):
    if hi[2] > 1.42 and hi[1] < 0.3:
        for index in faces:
            roof_object.data.polygons[int(index)].material_index = 1


def mesh_part(name, vs, fs, mat, parent):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vs, [], fs)
    mesh.materials.append(mat)
    mesh.update()
    o = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(o)
    o.parent = parent
    return o


def lathe(name, ring, side, mat, parent, n=80):
    vs = [
        (side * x, r * cos(2 * pi * i / n), r * sin(2 * pi * i / n))
        for x, r in ring
        for i in range(n)
    ]
    fs = [
        (j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
        for j in range(len(ring) - 1)
        for i in range(n)
    ]
    if side < 0:
        fs = [tuple(reversed(f)) for f in fs]
    o = mesh_part(name, vs, fs, mat, parent)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def perforations(name, side, depth, rr, parent):
    vs = []
    fs = []
    for i in range(24):
        for j in range(3):
            theta = 2 * pi * (i + 0.14 * j) / 24
            r = rr - 0.009 - 0.014 * j
            y, z = r * cos(theta), r * sin(theta)
            start = len(vs)
            for k in range(7):
                vs.append(
                    (
                        side * depth,
                        y + 0.0027 * cos(2 * pi * k / 7),
                        z + 0.0027 * sin(2 * pi * k / 7),
                    )
                )
            ix = tuple(start + k for k in range(7))
            fs.append(ix if side > 0 else ix[::-1])
    return mesh_part(name, vs, fs, shadow, parent)


def make_caliper(key, side, parent, front):
    # A fixed four-piston caliper with an open bridge; front calliper is larger.
    n = 12
    rr = 0.191 if front else 0.17
    length = 1.08 if front else 0.90
    loops = [
        (0.047, rr - 0.031),
        (0.048, rr + 0.005),
        (0.065, rr + 0.017),
        (0.094, rr + 0.013),
        (0.099, rr - 0.019),
        (0.093, rr - 0.034),
    ]
    vs = []
    fs = []
    for dep, r in loops:
        for s in range(n + 1):
            a = pi + (0.5 - s / n) * length
            vs.append((side * dep, r * cos(a), r * sin(a)))
    stride = n + 1
    for j in range(len(loops)):
        for i in range(n):
            a = j * stride + i
            b = ((j + 1) % len(loops)) * stride + i
            fs.append((a, a + 1, b + 1, b))
    fs += [
        tuple(j * stride for j in range(len(loops))),
        tuple(j * stride + n for j in reversed(range(len(loops)))),
    ]
    if side > 0:
        fs = [s[::-1] for s in fs]
    obj = mesh_part("Brake_caliper_" + key, vs, fs, caliper, parent)
    for p in obj.data.polygons:
        p.use_smooth = True


def wheel_position(key):
    front = key[0] == "F"
    side = -1 if key[1] == "L" else 1
    return Vector(
        (side * (0.8465 if front else 0.8495), 1.5 if front else -1.5, 0.3605)
    )


for key in ("FL", "FR", "RL", "RR"):
    side = -1 if key[1] == "L" else 1
    front = key[0] == "F"
    related = [
        o
        for o in list(scene.objects)
        if o.name.startswith("wheel_" + key.lower() + "_")
    ]
    tire = next(o for o in related if o.name.endswith("_tire"))
    p = points(tire)
    center = (p.min(0) + p.max(0)) * 0.5
    wheel_radius = (p[:, 2].max() - p[:, 2].min()) * 0.5
    anchor = empty(("Axle_" if front else "Hub_") + key, car, wheel_position(key))
    roll = empty("Wheel_" + key, anchor)
    near = 0.3605 / wheel_radius
    swheel = Matrix.Diagonal((1.0, near, near, 1.0)) @ Matrix.Translation(
        Vector(-center)
    )
    for o in related:
        if o.name.endswith("_hub"):
            bpy.data.objects.remove(o, do_unlink=True)
            continue
        transform(o, swheel)
        o.parent = roll
    rr = 0.185 if front else 0.166
    lathe(
        "Ventilated_disc_" + key,
        [
            (0.050, 0.085),
            (0.050, rr - 0.001),
            (0.052, rr),
            (0.069, rr),
            (0.071, rr - 0.001),
            (0.071, 0.086),
            (0.050, 0.085),
        ],
        side,
        rotor,
        roll,
    )
    lathe(
        "Hub_bell_" + key,
        [(0.071, 0.038), (0.086, 0.048), (0.086, 0.069), (0.072, 0.09)],
        side,
        bell,
        roll,
        64,
    )
    perforations("Drilled_rotor_" + key, side, 0.0714, rr, roll)
    make_caliper(key, side, anchor, front)
# Forward-scanning lidar at the crown of the windscreen. The lower edge
# follows the roof pitch; the small front glazing is distinct from its fairing.
sensor_glass = material("Lidar_optical_window", (0.012, 0.022, 0.035), 0.40, 0.095)
sensor_rings = [
    (0.96, -0.005),
    (1.0, 0.005),
    (0.96, 0.021),
    (0.81, 0.029),
    (0.56, 0.034),
    (0.20, 0.037),
]
sensor_vertices = []
sensor_faces = []
sectors = 48
for radius, height in sensor_rings:
    for i in range(sectors):
        angle = 2 * pi * i / sectors
        x = 0.104 * radius * cos(angle)
        y = 0.282 + 0.119 * radius * sin(angle)
        z = 1.399 - 0.23 * (y - 0.282) + height
        sensor_vertices.append((x, y, min(1.439, z)))
for level in range(len(sensor_rings) - 1):
    for i in range(sectors):
        j = (i + 1) % sectors
        k = level * sectors
        sensor_faces.append((k + i, k + j, k + j + sectors, k + i + sectors))
sensor_faces.append(
    tuple((len(sensor_rings) - 1) * sectors + i for i in range(sectors))
)
lidar = mesh_part(
    "Roof_lidar", sensor_vertices, sensor_faces, bpy.data.materials["paint_body"], car
)
lidar.data.materials.append(sensor_glass)
for face in lidar.data.polygons:
    face.use_smooth = True
    level, index = divmod(face.index, sectors)
    if level in (1, 2) and sin(2 * pi * (index + 0.5) / sectors) > 0.15:
        face.material_index = 1
scene.name = "2024 Xiaomi SU7 Max"
car["Original model"] = "Mona x Supercars / GT Cars: Hyperspeed — CC BY 4.0"
car["Source"] = (
    "https://sketchfab.com/3d-models/xiaomi-su7-ca2cda599f5341068c992c9f44551bf9"
)
bpy.ops.export_scene.gltf(
    filepath=str(destination / "su7.glb"),
    export_format="GLB",
    export_image_format="WEBP",
    export_image_quality=93,
    export_extras=True,
    export_tangents=True,
    export_animations=False,
    export_cameras=False,
    export_lights=False,
)

# Keep only the tangent stream used by the normal-mapped grille. Wheel and
# paint normals are already explicit. This saves ~1.8 MB on the mobile build.
asset_file = destination / "su7.glb"
file_data = asset_file.read_bytes()
json_length = struct.unpack_from("<I", file_data, 12)[0]
gltf = json.loads(file_data[20 : 20 + json_length])
binary = file_data[28 + json_length :]
assert not any("skin" in n for n in gltf["nodes"]) and not gltf.get("animations")
accessors = set()
for mesh in gltf["meshes"]:
    for prim in mesh["primitives"]:
        attrs = prim["attributes"]
        if "normalTexture" not in gltf["materials"][prim["material"]]:
            attrs.pop("TANGENT", None)
        accessors.update(attrs.values())
        accessors.add(prim["indices"])
references = {old: new for new, old in enumerate(sorted(accessors))}
for mesh in gltf["meshes"]:
    for prim in mesh["primitives"]:
        prim["indices"] = references[prim["indices"]]
        prim["attributes"] = {k: references[v] for k, v in prim["attributes"].items()}
gltf["accessors"] = [gltf["accessors"][old] for old in sorted(accessors)]
users = [*gltf["accessors"], *gltf["images"]]
views = sorted({user["bufferView"] for user in users})
out = bytearray()
remap = {old: new for new, old in enumerate(views)}
for user in users:
    user["bufferView"] = remap[user["bufferView"]]
for view_id in views:
    view = gltf["bufferViews"][view_id]
    offset = view.get("byteOffset", 0)
    out += bytes(-len(out) % 4)
    view["byteOffset"] = len(out)
    out.extend(binary[offset : offset + view["byteLength"]])
gltf["bufferViews"] = [gltf["bufferViews"][old] for old in views]
gltf["buffers"] = [{"byteLength": len(out)}]
author = "Mona x Supercars / GT Cars: Hyperspeed"
url = "https://sketchfab.com/3d-models/xiaomi-su7-ca2cda599f5341068c992c9f44551bf9"
license_url = "https://creativecommons.org/licenses/by/4.0/"
gltf["asset"]["extras"] = {
    "author": author,
    "source": url,
    "license": license_url,
    "title": "2024 Xiaomi SU7 Max | Shanghai Overdrive adaptation",
}
data = json.dumps(gltf, ensure_ascii=False, separators=(",", ":")).encode()
data += b" " * (-len(data) % 4)
out += bytes(-len(out) % 4)
asset_file.write_bytes(
    struct.pack("<4sIIII", b"glTF", 2, 28 + len(data) + len(out), len(data), 0x4E4F534A)
    + data
    + struct.pack("<II", len(out), 0x004E4942)
    + out
)
triangles = sum(
    gltf["accessors"][p["indices"]]["count"] // 3
    for node in gltf["nodes"]
    if "mesh" in node
    for p in gltf["meshes"][node["mesh"]]["primitives"]
)
bpy.context.view_layer.update()
positions = np.vstack(
    [
        np.array([o.matrix_world @ v.co for v in o.data.vertices])
        for o in scene.objects
        if o.type == "MESH"
    ]
)
size = np.ptp(positions, axis=0)
metadata = {
    "id": "su7",
    "vehicle": "小米 SU7 Max",
    "variant": "2024 SU7 Max · 海湾蓝",
    "title": "Xiaomi SU7",
    "author": author,
    "source": url,
    "license": "CC BY 4.0",
    "licenseUrl": license_url,
    "download": "https://github.com/rucsocial/su7-anatomy-studio/blob/e67eac84a8f84db4458d900ce225ff77092c2914/public/models/su7-web.glb",
    "reference": "https://www.mi.com/uk/discover/article/?id=4042",
    "trackReference": "https://c-ncap.org.cn/evaluation/5d2e8b4bd3de5f61534f89aebe39247e",
    "changes": [
        "采用另一套授权 SU7 整车模型，保留车身、原有轮圈和内饰。独立分出驾驶门、无框玻璃与后视镜。",
        "按前后轮距与轴距重建转向枢轴，对中轮胎和轮圈，增加打孔制动盘与独立卡钳。",
        "重做海湾蓝车漆、全景天幕、尾灯和车顶传感器。",
    ],
    "front": "-Z",
    "up": "+Y",
    "units": "meters",
    "dimensionsMeters": dict(
        zip(["widthIncludingMirrors", "length", "height"], map(float, size))
    ),
    "wheelbaseMeters": 3.0,
    "frontTrackMeters": 1.693,
    "rearTrackMeters": 1.699,
    "wheelNodes": ["Wheel_" + axle for axle in ("FL", "FR", "RL", "RR")],
    "steeringNodes": ["Axle_FL", "Axle_FR"],
    "wheelSpinAxis": "X",
    "wheelRadiusMeters": 0.3605,
    "driverEye": [-0.416, 1.15, 0.09],
    "driverDoorNode": "DriverDoorPanel",
    "driverCabin": {
        "hinge": "swing",
        "seat": [-0.416, 0.496, 0.06],
        "wheel": [-0.416, 0.886, -0.419],
        "pivot": [-0.901, 0.77, -0.894],
        "handle": [-0.949, 0.894, 0.201],
        "ceiling": 1.383,
        "outside": [-1.52, 0, 0.24],
    },
    "paintMaterials": ["paint_body"],
    "windowMaterials": ["Mesh26Mtl", "Mesh72Mtl", "Panoramic_glass"],
    "headlightMaterials": ["Mesh62Mtl"],
    "taillightMaterials": ["Halo_tail_LED"],
    "materials": len(gltf["materials"]),
    "embeddedTextures": len(gltf["images"]),
    "bytes": asset_file.stat().st_size,
    "triangles": triangles,
}
(destination / "su7.json").write_text(
    json.dumps(metadata, ensure_ascii=False, indent=2) + "\n"
)
