"""Build the metre-scale showroom GLB in Blender 4.5.

blender -b -P tools/build_north_bund_garage.py -- TEXTURE_DIR OUTPUT.glb [--structure STRUCTURE.glb]
Prepare TEXTURE_DIR with tools/prepare_garage_materials.py. It contains the
CC0 Terrazzo Tiles (Amal Kumar) and Concrete (Rob Tuytel) colour, GL normal
and roughness images named {floor,wall}-{color,normal-gl,roughness}.webp.
The coating colours are derived from those scans during this build. The optional
structural model uses the same geometry dimensions and solid base colours.
Blender +Y faces the river, which becomes -Z in glTF.
"""

import argparse
import math
import shutil
import subprocess
import sys
import tempfile
from collections import defaultdict
from functools import cache
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

parser = argparse.ArgumentParser()
parser.add_argument("textures", type=Path)
parser.add_argument("output", type=Path)
parser.add_argument("--structure", type=Path)
parser.add_argument("--bake-size", type=int, default=2048)
parser.add_argument("--bake-samples", type=int, default=512)
parser.add_argument(
    "--bake-debug", type=Path, help="Optional directory for raw bake passes"
)
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
generated_images = tempfile.TemporaryDirectory(prefix="north-bund-materials-")
display_x, display_y, disk_radius = -0.8, 5.45, 3.1


def linear(v):
    return v / 12.92 if v < 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def rgb(value):
    return tuple(linear(int(value[i : i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)


def material(name, color, rough=0.48, metal=0, glow=0, alpha=1):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = rgb(color)
    shader = m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = rgb(color)
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    if glow:
        shader.inputs["Emission Color"].default_value = rgb(color)
        shader.inputs["Emission Strength"].default_value = glow
    if alpha < 1:
        m.surface_render_method = "BLENDED"
        shader.inputs["Alpha"].default_value = alpha
    return m


def coated_scan(source, finish, grain):
    # Retain the photographed mineral grain, with the reflectance of the
    # pale sealed surface. Blender exposes the encoded LDR file pixels here.
    width, height = source.size
    rgba = np.empty(width * height * 4, dtype=np.float32)
    source.pixels.foreach_get(rgba)
    values = rgba.reshape(-1, 4)
    brightness = values[:, :3] @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    tone = np.clip((brightness - np.median(brightness)) * grain, -0.19, 0.09)
    base = np.array([int(finish[i : i + 2], 16) / 255 for i in (0, 2, 4)])
    values[:, :3] = np.clip(base[None, :] + tone[:, None], 0, 1)
    revised = bpy.data.images.new(source.name + " finish", width, height, alpha=False)
    revised.colorspace_settings.name = "sRGB"
    revised.pixels.foreach_set(rgba)
    revised.filepath_raw = str(
        Path(generated_images.name) / (source.name + "-finish.webp")
    )
    revised.file_format = "WEBP"
    revised.save()
    return bpy.data.images.load(revised.filepath_raw)


def scanned(name, label, finish, grain, meters, roughness, normal_strength):
    m = material(label, "ffffff")
    nodes, links = m.node_tree.nodes, m.node_tree.links
    shader = nodes.get("Principled BSDF")

    def texture(suffix, color_space):
        im = bpy.data.images.load(str(args.textures / (name + "-" + suffix + ".webp")))
        im.colorspace_settings.name = color_space
        if suffix == "color":
            im = coated_scan(im, finish, grain)
        node = nodes.new("ShaderNodeTexImage")
        node.image = im
        return node.outputs["Color"]

    links.new(texture("color", "sRGB"), shader.inputs["Base Color"])
    normal = nodes.new("ShaderNodeNormalMap")
    normal.inputs["Strength"].default_value = normal_strength
    links.new(texture("normal-gl", "Non-Color"), normal.inputs["Color"])
    links.new(normal.outputs["Normal"], shader.inputs["Normal"])
    amplitude = nodes.new("ShaderNodeMath")
    amplitude.operation = "MULTIPLY"
    amplitude.inputs[1].default_value = roughness
    links.new(texture("roughness", "Non-Color"), amplitude.inputs[0])
    links.new(amplitude.outputs[0], shader.inputs["Roughness"])
    m["tile_meters"] = meters
    return m


floor = scanned("floor", "Honed pearl-grey mineral floor", "c5c8c4", 0.61, 2, 1.0, 0.80)
concrete = scanned("wall", "Warm white mineral plaster", "e4e2dd", 0.30, 4, 0.95, 0.18)
floor_blockout = material("Honed floor average", "c5c8c4", 0.38)
wall_blockout = material("White plaster average", "e4e2dd", 0.56)
joints = material("Cool grey movement joint", "8c9190", 0.76)
porcelain = material("Porcelain white enamel", "ebece8", 0.39, 0.09)
warm_white = material("Silk white wall panels", "e8e5df", 0.58, 0.05)
ceiling = material("White acoustic ceiling", "f0efeb", 0.80)
graphite = material("Pearl powder-coated aluminium", "ccd0cd", 0.38, 0.27)
iron = material("Silver grey structure", "a6acae", 0.42, 0.38)
black = material("Recesses and dark rubber seals", "2b3237", 0.63, 0.06)
zinc = material("Satin nickel", "b5bbbd", 0.34, 0.70)
steel = material("Machined aluminium", "d0d5d3", 0.27, 0.80)
enamel = material("Soft white cabinet enamel", "ced2ce", 0.35, 0.16)
carcass = material("Satin grey toolwall", "949d9b", 0.51, 0.22)
gunmetal = material("Anodized pewter", "727d80", 0.39, 0.60)
chest = material("Dove grey tool chest", "b4b8b6", 0.35, 0.34)
edge = material("Mineral composite countertop edge", "c5c1b9", 0.43, 0.04)
copper = material("Satin champagne utility pipe", "b3a799", 0.44, 0.64)
tyre = material("Tyre rubber", "25292b", 0.72, 0)
pale = material("Warm silver roller shutter", "cdd1ce", 0.45, 0.46)
neutral_lamp = material("Neutral opal LED diffuser", "fffaf3", 0.27, 0.02, 5.2)
cool_lamp = material("Daylight opal LED diffuser", "f3f7ff", 0.27, 0.02, 5.6)
task_lamp = material("Warm white task diffuser", "fff3dc", 0.28, 0.02, 4.0)
glass = material("Low-iron window glass", "dbe8e9", 0.09, 0.20, alpha=0.025)
frosted = material("Frosted door lite", "aabbbd", 0.38, 0.14)
screen = material("Equipment screen", "517a79", 0.30, 0.15, 0.42)


# Batch static pieces by assembly and surface. Every trim, pane and fitting
# remains geometry with depth; there are no view-dependent interior backdrops.
class Batch:
    def __init__(self):
        self.verts, self.faces, self.smooth = [], [], []

    def add(self, verts, faces, smooth=()):
        first = len(self.verts)
        self.verts.extend(tuple(v) for v in verts)
        self.faces.extend(tuple(first + i for i in face) for face in faces)
        self.smooth.extend(smooth or [False] * len(faces))


groups = defaultdict(Batch)
structure = defaultdict(Batch)
structure_finish = {floor: floor_blockout, concrete: wall_blockout}
# The close-up model keeps the scans, bevels and fittings. Its first frame
# needs only the same structural surfaces, bundled by material.
structure_parts = {
    "Floor slabs",
    "Foundation",
    "Display table",
    "Display joint",
    "Display rim",
    "Window masonry",
    "Glazing",
    "Window frame",
    "Window sill",
    "Side walls",
    "Door wall",
    "Roof deck",
    "Wall infill",
    "Window panels",
    "Ceiling leaves",
    "Diffuse ceiling panels",
    "Ceiling lamps",
    "Diffusers",
    "Workshop units",
    "Workbench tops",
    "Upper cabinets",
    "Rolling tool chest",
    "Tyre rack",
    "Window cove",
    "Window lights",
    "Plaster plinths",
    "Riverside terrace",
    "Light suspension",
    "Upper doors",
    "Tool board",
    "Sconces",
    "Sconce bulbs",
}


@cache
def bevel_box(sx, sy, sz, bevel):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
    if bevel:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=min(bevel, min(sx, sy, sz) * 0.37),
            segments=2,
            affect="EDGES",
        )
    bm.verts.index_update()
    verts = [tuple(v.co) for v in bm.verts]
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return verts, faces


def box(group, mat, center, size, bevel=0):
    verts, faces = bevel_box(*[round(x, 5) for x in size], bevel)
    cx, cy, cz = center
    groups[group, mat].add([(x + cx, y + cy, z + cz) for x, y, z in verts], faces)
    if group in structure_parts:
        if group == "Floor slabs":
            sx, sy, sz = size
            proxy = [
                (cx + i * sx / 2, cy + j * sy / 2, cz + sz / 2)
                for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            ]
            structure[floor_blockout].add(proxy, [(0, 1, 2, 3)])
        else:
            corners, planar_faces = bevel_box(*size, 0)
            structure[structure_finish.get(mat, mat)].add(
                [(cx + x, cy + y, cz + z) for x, y, z in corners], planar_faces
            )


def pipe(group, mat, a, b, r, sides=12, tip=None):
    a, b = Vector(a), Vector(b)
    n = (b - a).normalized()
    u = n.cross(
        Vector((0, 0, 1)) if abs(n.z) < 0.90 else Vector((0, 1, 0))
    ).normalized()
    v = n.cross(u)
    directions = [
        u * math.cos(2 * math.pi * i / sides) + v * math.sin(2 * math.pi * i / sides)
        for i in range(sides)
    ]
    verts = [a + r * d for d in directions] + [
        b + (r if tip is None else tip) * d for d in directions
    ]
    faces = [
        (i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)
    ]
    # Separate cap normals from the continuous curved side.
    verts += list(verts)
    faces += [
        tuple(2 * sides + i for i in reversed(range(sides))),
        tuple(3 * sides + i for i in range(sides)),
    ]
    groups[group, mat].add(verts, faces, [True] * sides + [False, False])


def torus(group, mat, center, major, minor, axis="X", stretch=1, rings=40, segments=12):
    cx, cy, cz = center
    vs = []
    fs = []
    for i in range(rings):
        a = math.tau * i / rings
        for j in range(segments):
            b = math.tau * j / segments
            radial = major + minor * math.cos(b)
            w = minor * math.sin(b) * stretch
            con = (
                (w, radial * math.cos(a), radial * math.sin(a))
                if axis == "X"
                else (
                    (radial * math.cos(a), w, radial * math.sin(a))
                    if axis == "Y"
                    else (radial * math.cos(a), radial * math.sin(a), w)
                )
            )
            vs.append((cx + con[0], cy + con[1], cz + con[2]))
            p = i * segments + j
            q = ((i + 1) % rings) * segments + j
            ns = (j + 1) % segments
            face = (p, q, ((i + 1) % rings) * segments + ns, i * segments + ns)
            fs.append(tuple(reversed(face)) if axis == "Y" else face)
    groups[group, mat].add(vs, fs, [True] * len(fs))


# Individual honed floor slabs are cut to a true circular opening. The display
# disc and perimeter inlay share that opening at the real wheel-contact plane.
table_sides = 128


def circle(r):
    return [
        (
            display_x + r * math.cos(i * math.tau / table_sides),
            display_y + r * math.sin(i * math.tau / table_sides),
        )
        for i in range(table_sides)
    ]


def split_polygon(poly, a, b):
    # Left of each counter-clockwise rim edge lies inside the regular polygon.
    def value(p):
        return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])

    inside, outside = [], []
    for first, second in zip(poly, poly[1:] + poly[:1]):
        u, v = value(first), value(second)
        if u >= 0:
            inside.append(first)
        if u <= 0:
            outside.append(first)
        if u * v < 0:
            t = u / (u - v)
            shared = (
                first[0] + (second[0] - first[0]) * t,
                first[1] + (second[1] - first[1]) * t,
            )
            inside.append(shared)
            outside.append(shared)
    return inside, outside


def top(group, mat, verts, height):
    mesh = [(x, y, height) for x, y in verts]
    # Convex pieces are triangulated explicitly so the scan receives MikkTSpace
    # tangents even across tile edges meeting the display ring.
    x, z = verts[0]
    faces = []
    for i in range(1, len(mesh) - 1):
        a, b = verts[i], verts[i + 1]
        if (a[0] - x) * (b[1] - z) - (a[1] - z) * (b[0] - x) > 1e-7:
            faces.append((0, i, i + 1))
    if faces:
        groups[group, mat].add(mesh, faces)
        structure[structure_finish.get(mat, mat)].add(mesh, faces)


box("Foundation", joints, (0, 0, -0.145), (21.4, 22.4, 0.22))
cut_radius = disk_radius + 0.036
cut_loop = circle(cut_radius)
for ix in range(7):
    for iy in range(8):
        cx, cy = (ix - 3) * 3, (iy - 3.5) * 2.75
        w, d = 2.991, 2.743
        dx, dy = (
            max(0, abs(cx - display_x) - w / 2),
            max(0, abs(cy - display_y) - d / 2),
        )
        if dx * dx + dy * dy > cut_radius**2:
            box("Floor slabs", floor, (cx, cy, -0.048), (w, d, 0.096), 0.004)
            continue
        polygon = [
            (cx + x * w / 2, cy + y * d / 2)
            for x, y in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        ]
        for a, b in zip(cut_loop, cut_loop[1:] + cut_loop[:1]):
            polygon, piece = split_polygon(polygon, a, b)
            if len(piece) >= 3:
                top("Floor slabs", floor, piece, 0.0)
            if len(polygon) < 3:
                break

# Triangle fans give the centre and the outer staves identical edge coordinates.
ring = circle(disk_radius)
centre = [(display_x, display_y, 0.0)] + [(x, y, 0.0) for x, y in ring]
fan = [(0, i + 1, (i + 1) % table_sides + 1) for i in range(table_sides)]
for batch in (groups["Display table", floor], structure[floor_blockout]):
    batch.add(centre, fan)
for group, mat, r1, r2, height in [
    ("Display rim", zinc, disk_radius, disk_radius + 0.009, 0.0005),
    ("Display joint", joints, disk_radius + 0.009, disk_radius + 0.020, -0.003),
    ("Display rim", zinc, disk_radius + 0.020, cut_radius, 0.0005),
]:
    inner, outer = circle(r1), circle(r2)
    vertices = [(x, y, height) for x, y in inner + outer]
    faces = [
        (i, i + table_sides, (i + 1) % table_sides + table_sides, (i + 1) % table_sides)
        for i in range(table_sides)
    ]
    groups[group, mat].add(vertices, faces)
    # At first-frame scale the three rings occupy one thin, continuous inlay.
    if r1 == disk_radius:
        proxy = [(x, y, 0.0005) for x, y in inner + cut_loop]
        structure[zinc].add(proxy, faces)
for x in [-4.65, 4.65]:
    for y in [-6.8, -4.0, -1.2, 1.6, 4.4, 7.2]:
        box("Bay trim", zinc, (x, y, 0.003), (0.027, 2.1, 0.006))
box("Drain", black, (0, -8.29, 0.003), (8.4, 0.23, 0.008))
for i in range(101):
    box("Drain", zinc, (-4.1 + i * 0.082, -8.29, 0.012), (0.024, 0.198, 0.012))

# Window opening and the other three enclosing faces.
left, right, front, rear, height = -10.5, 10.5, 9.5, -11.0, 5.65
wx0, wx1, sill, head = -5.6, 4.0, 0.62, 5.24


def facade_span(x0, x1, z0, z1):
    box(
        "Window masonry",
        concrete,
        ((x0 + x1) * 0.5, front, (z0 + z1) * 0.5),
        (x1 - x0, 0.42, z1 - z0),
        0.018,
    )


facade_span(left, wx0, 0, height)
facade_span(wx1, right, 0, height)
facade_span(wx0, wx1, 0, sill)
facade_span(wx0, wx1, head, height)

# Satin panel faces stand proud of the mineral wall; open joints expose the
# darker backing at the real reveal. Keep the millwork clear of the glazing.
for lo, hi in [(left + 0.14, wx0 - 0.09), (wx1 + 0.09, right - 0.14)]:
    count = math.ceil((hi - lo) / 1.50)
    module = (hi - lo) / count
    for k in range(count):
        x = lo + (k + 0.5) * module
        box(
            "Window panels",
            warm_white,
            (x, 9.244, 2.72),
            (module - 0.014, 0.066, 5.03),
            0.012,
        )
    for k in range(1, count):
        box(
            "Panel reveal", joints, (lo + k * module, 9.233, 2.72), (0.010, 0.023, 4.99)
        )
    box("Panel reveal", joints, ((lo + hi) / 2, 9.216, 0.214), (hi - lo, 0.025, 0.014))
    box(
        "Plaster plinths",
        porcelain,
        ((lo + hi) / 2, 9.20, 0.111),
        (hi - lo, 0.100, 0.19),
        0.012,
    )
for near, direction in [(wx0, -1), (wx1, 1)]:
    for i in range(12):
        x = near + direction * (0.17 + i * 0.066)
        box(
            "Fluted window pilasters",
            graphite,
            (x, 9.185, 2.70),
            (0.044, 0.043, 4.91),
            0.014,
        )
# Thin warm-white grazers light the edge of the tall panel without crossing the glass.
for lo, hi in [(left + 0.22, wx0 - 0.10), (wx1 + 0.10, right - 0.22)]:
    mid = (hi + lo) / 2
    box("Window cove", zinc, (mid, 9.175, 5.205), (hi - lo, 0.145, 0.078), 0.014)
    box(
        "Window lights",
        neutral_lamp,
        (mid, 9.146, 5.17),
        (hi - lo - 0.047, 0.056, 0.021),
        0.008,
    )
for x in (left, right):
    box(
        "Side walls",
        concrete,
        (x, (front + rear) / 2, height / 2),
        (0.34, front - rear, height),
    )
box("Door wall", concrete, (0, rear, height / 2), (21.1, 0.4, height))
box("Roof deck", ceiling, (0, -0.75, height + 0.18), (21.3, 20.8, 0.24))
for y in [-9, -5.4, -1.8, 1.8, 5.4, 8.9]:
    # Built-up steel I beams across the roof and bolted side columns.
    for z, dy, dz in [(5.37, 0.3, 0.055), (5.51, 0.070, 0.25), (5.65, 0.30, 0.055)]:
        box("Roof beams", iron, (0, y, z), (20.9, dy, dz), 0.008)
    for x in [-10.12, 10.12]:
        box("Pilasters", graphite, (x, y, 2.67), (0.31, 0.34, 5.34), 0.018)
        box("Pilasters", zinc, (x, y, 0.065), (0.52, 0.53, 0.13), 0.014)
for x in [-9.0, -6.9, -4.8, -2.7, -0.6, 1.5, 3.6, 5.7, 7.8, 9.9]:
    box("Ceiling purlins", graphite, (x, -0.7, 5.57), (0.07, 20, 0.14))
for y in [
    -9.9,
    -9,
    -8.1,
    -7.2,
    -6.3,
    -5.4,
    -4.5,
    -3.6,
    -2.7,
    -1.8,
    -0.9,
    0,
    0.9,
    1.8,
    2.7,
    3.6,
    4.5,
    5.4,
    6.3,
    7.2,
    8.1,
    9,
]:
    box("Ceiling ribs", iron, (0, y, 5.68), (20.9, 0.035, 0.043))

# Powder-coated acoustic leaves break up the exposed roof. Six opal softboxes
# give both a real ceiling detail and usable strip highlights in car paint.
for x in [-2.80, 2.80]:
    for y in [-5.7, 0.15, 6.0]:
        box("Ceiling leaves", ceiling, (x, y, 5.249), (2.67, 5.12, 0.135), 0.038)
        box("Satin light bezels", zinc, (x, y, 5.172), (1.63, 4.23, 0.044), 0.016)
        box(
            "Diffuse ceiling panels",
            neutral_lamp if x > 0 else cool_lamp,
            (x, y, 5.153),
            (1.58, 4.18, 0.041),
            0.016,
        )

# Glazed bay facing Lujiazui, thick reveals, gaskets, sill and mullion caps.
for x in [wx0 + 0.055, wx1 - 0.055]:
    box(
        "Window frame",
        iron,
        (x, 9.43, (head + sill) / 2),
        (0.14, 0.38, head - sill),
        0.014,
    )
for z in [sill + 0.055, head - 0.055]:
    box(
        "Window frame", iron, ((wx1 + wx0) / 2, 9.43, z), (wx1 - wx0, 0.38, 0.13), 0.014
    )
box(
    "Window sill",
    zinc,
    ((wx1 + wx0) / 2, 9.17, sill),
    (wx1 - wx0 + 0.22, 0.45, 0.065),
    0.015,
)
for x in [-1.80, 1.30]:
    box(
        "Window frame",
        black,
        (x, 9.52, (sill + head) / 2),
        (0.054, 0.17, head - sill - 0.18),
        0.008,
    )
    box(
        "Window frame",
        zinc,
        (x, 9.42, (sill + head) / 2),
        (0.022, 0.018, head - sill - 0.20),
        0.004,
    )
box(
    "Glazing",
    glass,
    ((wx1 + wx0) / 2, 9.57, (sill + head) / 2),
    (wx1 - wx0 - 0.16, 0.014, head - sill - 0.16),
)
# Riverside ledge outside the glazing, visible in oblique views.
box("Riverside terrace", concrete, (0, 11.74, -0.36), (25, 4.05, 0.35))
for x in range(-12, 13, 3):
    box("Quay rails", graphite, (x, 13.38, 0.25), (0.055, 0.055, 0.84), 0.008)
for z in [0.29, 0.69]:
    pipe("Quay rails", zinc, (-12, 13.38, z), (12, 13.38, z), 0.027)

# Wall cladding and horizontal mechanical runs continue around the room.
for side in [-1, 1]:
    x = side * 10.29
    for y in [-8.1, -4.25, -0.4, 3.45, 7.3]:
        box("Wall infill", porcelain, (x, y, 2.52), (0.10, 3.48, 4.77), 0.012)
        for j in range(15):
            box(
                "Cladding ribs",
                iron,
                (x - side * 0.07, y - 1.59 + j * 0.225, 2.52),
                (0.044, 0.026, 4.74),
            )
    box("Kick rails", iron, (x - side * 0.055, -0.75, 0.18), (0.16, 20.4, 0.34), 0.025)
for x in [-7.6, -7.28]:
    pipe("Pipework", copper, (x, -10.6, 5.15), (x, 9.14, 5.15), 0.061)
    for y in [-9.4, -6.7, -4.0, -1.3, 1.4, 4.1, 6.8]:
        pipe("Clamps", zinc, (x, y, 5.15), (x, y + 0.075, 5.15), 0.08)
        box("Clamps", iron, (x, y + 0.034, 5.33), (0.05, 0.045, 0.32))
pipe("Ventilation", zinc, (7.1, -10.65, 5.1), (7.1, 9.14, 5.1), 0.27, 24)
for i in range(14):
    y = -10.1 + i * 1.4
    pipe("Ventilation bands", iron, (7.1, y, 5.1), (7.1, y + 0.07, 5.1), 0.29, 24)
    if i % 3 == 0:
        box("Duct hangers", iron, (7.1, y, 5.39), (0.70, 0.075, 0.06))
for x in [-3.65, 3.65]:
    for y in [-6.5, 0, 6.24]:
        # Suspended aluminium channels and finite luminous strips.
        for dy in [-1.65, 1.65]:
            pipe(
                "Light suspension", zinc, (x, y + dy, 4.93), (x, y + dy, 5.52), 0.014, 8
            )
        box("Ceiling lamps", graphite, (x, y, 4.90), (0.24, 4.42, 0.12), 0.028)
        box(
            "Diffusers",
            cool_lamp if x < 0 else neutral_lamp,
            (x, y, 4.829),
            (0.154, 4.24, 0.035),
            0.015,
        )
for x in [-8.45, 9.55]:
    pipe("Sconces", iron, (x, 9.25, 3.62), (x, 8.91, 3.62), 0.037)
    pipe("Sconces", graphite, (x, 8.91, 3.45), (x, 8.91, 3.61), 0.23, 20, 0.08)
    pipe("Sconce bulbs", task_lamp, (x, 8.91, 3.43), (x, 8.91, 3.455), 0.181, 20)

# The rear wall has a full-width working-bay shutter and a glazed personnel door.
box("Vehicle door surround", black, (-1.3, -10.73, 2.12), (9.7, 0.26, 4.24), 0.04)
for j in range(24):
    z = 0.15 + j * 0.163
    box("Shutter slats", pale, (-1.3, -10.53, z), (9.1, 0.095, 0.155), 0.023)
    box("Shutter folds", zinc, (-1.3, -10.467, z + 0.032), (9.05, 0.018, 0.020), 0.006)
for x in [-6.02, 3.42]:
    box("Door tracks", iron, (x, -10.49, 2.17), (0.16, 0.25, 4.35), 0.012)
    for z in [0.41, 1.13, 2.05, 3.28]:
        pipe("Door fasteners", zinc, (x, -10.35, z), (x, -10.315, z), 0.028, 8)
box("Door roller", graphite, (-1.3, -10.41, 4.40), (9.75, 0.52, 0.52), 0.09)
box("Side entrance", black, (6.65, -10.68, 1.30), (1.92, 0.32, 2.60), 0.035)
box("Side entrance", enamel, (6.65, -10.46, 1.26), (1.69, 0.12, 2.46), 0.025)
box("Side entrance", black, (6.65, -10.37, 1.74), (0.98, 0.05, 0.71), 0.034)
box("Side entrance", frosted, (6.65, -10.33, 1.74), (0.89, 0.025, 0.62), 0.028)
pipe("Door handle", steel, (6.18, -10.29, 1.08), (6.56, -10.29, 1.08), 0.025)


# Steel workstations facing the car, with individual doors, drawers and handles.
def bench(x, y, width, paint=enamel):
    box("Workbench plinths", black, (x, y, 0.12), (width - 0.10, 0.69, 0.20), 0.022)
    box("Workshop units", carcass, (x, y, 0.56), (width, 0.84, 0.83), 0.038)
    box("Workbench tops", edge, (x, y, 1.04), (width + 0.09, 0.94, 0.105), 0.022)
    box("Workbench tops", steel, (x, y, 1.097), (width + 0.10, 0.95, 0.026), 0.009)
    for i in [-1, 1]:
        px = x + i * width * 0.245
        box(
            "Cabinet doors",
            paint,
            (px, y - 0.441, 0.58),
            (width * 0.47, 0.047, 0.73),
            0.017,
        )
        box(
            "Cabinet pulls",
            gunmetal,
            (px, y - 0.493, 0.862),
            (0.42, 0.052, 0.042),
            0.011,
        )


# The small tools are actual meshes. Each bank has a distinct purpose: the
# combination wrenches, drivers and sockets occupy separate magnetic rails.
def wrench(x, top_z, length, size):
    y = 9.018
    box(
        "Spanner shanks",
        steel,
        (x, y, top_z - length * 0.5),
        (size * 0.52, 0.018, length),
        0.005,
    )
    profile = [
        (-0.28, -0.48),
        (0.24, -0.48),
        (0.68, -0.16),
        (0.74, 0.26),
        (0.42, 0.65),
        (0.23, 0.12),
        (-0.13, -0.01),
        (-0.42, 0.24),
        (-0.40, 0.65),
        (-0.72, 0.34),
        (-0.70, -0.12),
    ]
    contour = [(x + size * u, top_z + size * v) for u, v in profile]
    count = len(contour)
    verts = [(u, y + dy, v) for dy in [-0.012, 0.012] for u, v in contour]
    faces = [tuple(range(count)), tuple(reversed(range(count, 2 * count)))]
    faces.extend(
        (i, i + count, (i + 1) % count + count, (i + 1) % count) for i in range(count)
    )
    groups["Open spanner jaws", steel].add(verts, faces)
    torus(
        "Spanner rings",
        steel,
        (x, y, top_z - length - 0.015),
        size * 0.37,
        0.009,
        "Y",
        rings=16,
        segments=6,
    )


for bay, x in enumerate([4.9, 6.53, 8.16]):
    bench(x, 8.62, 1.59)
    box("Tool board", carcass, (x, 9.15, 1.90), (1.57, 0.1, 1.41), 0.018)
    for z in [2.16, 1.57]:
        box("Magnetic tool rails", gunmetal, (x, 9.070, z), (1.40, 0.058, 0.034), 0.006)
    if bay == 0:
        for j in range(5):
            wrench(x - 0.51 + j * 0.247, 2.15, 0.41 - 0.031 * j, 0.075 - 0.004 * j)
    elif bay == 1:
        for j in range(4):
            u = x - 0.50 + j * 0.135
            box(
                "Driver handles",
                gunmetal,
                (u, 9.026, 1.83),
                (0.076, 0.064, 0.182),
                0.022,
            )
            pipe(
                "Driver shafts",
                steel,
                (u, 9.026, 1.93),
                (u, 9.026, 2.18 + j * 0.024),
                0.012,
                8,
            )
        for k in range(4):
            u = x + 0.21 + k * 0.088
            pipe(
                "Hex keys",
                gunmetal,
                (u, 9.025, 1.70),
                (u, 9.025, 2.07 - 0.043 * k),
                0.010,
                6,
            )
            pipe(
                "Hex keys",
                gunmetal,
                (u, 9.025, 2.07 - 0.043 * k),
                (u + 0.061, 9.025, 2.07 - 0.043 * k),
                0.010,
                6,
            )
    else:
        for j in range(2):
            u = x - 0.47 + j * 0.25
            torus(
                "Ratchet heads",
                steel,
                (u, 9.017, 2.109),
                0.039,
                0.017,
                "Y",
                rings=20,
                segments=8,
            )
            pipe(
                "Ratchet shafts",
                steel,
                (u, 9.02, 2.06),
                (u + 0.03, 9.02, 1.74 + j * 0.06),
                0.018,
                10,
            )
            box(
                "Ratchet handles",
                gunmetal,
                (u + 0.031, 9.02, 1.66 + j * 0.06),
                (0.056, 0.047, 0.19),
                0.014,
            )
        box(
            "Socket holder",
            gunmetal,
            (x + 0.27, 9.013, 1.62),
            (0.66, 0.070, 0.064),
            0.012,
        )
        for k in range(6):
            u = x + 0.025 + k * 0.094
            pipe(
                "Socket set",
                steel,
                (u, 9.013, 1.653),
                (u, 9.013, 1.740 + 0.005 * k),
                0.027 + 0.002 * k,
                12,
            )
    box("Upper cabinets", carcass, (x, 8.90, 3.05), (1.57, 0.55, 0.93), 0.035)
    for j in [-1, 1]:
        px = x + j * 0.39
        box("Upper doors", enamel, (px, 8.606, 3.05), (0.759, 0.046, 0.85), 0.019)
        box(
            "Cabinet pulls",
            gunmetal,
            (px - j * 0.23, 8.56, 2.84),
            (0.028, 0.04, 0.18),
            0.009,
        )
    box("Task lights", task_lamp, (x, 8.64, 2.563), (1.39, 0.06, 0.035), 0.008)
# A low rolling drawer chest, including its large casters and tubular handle.
x, y = 4.35, 6.62
for dx in [-0.47, 0.47]:
    for dy in [-0.24, 0.24]:
        pipe(
            "Trolley wheels",
            black,
            (x + dx - 0.045, y + dy, 0.115),
            (x + dx + 0.045, y + dy, 0.115),
            0.107,
            14,
        )
        box("Trolley brackets", zinc, (x + dx, y + dy, 0.195), (0.14, 0.12, 0.12), 0.02)
box("Rolling tool chest", chest, (x, y, 0.69), (1.21, 0.66, 0.87), 0.045)
box("Trolley lid", black, (x, y, 1.155), (1.27, 0.70, 0.074), 0.018)
for j in range(6):
    z = 0.37 + j * 0.125
    box("Trolley drawers", chest, (x, y - 0.344, z), (1.085, 0.043, 0.112), 0.012)
    box("Drawer pulls", steel, (x, y - 0.38, z + 0.038), (0.91, 0.039, 0.022), 0.005)
pipe(
    "Trolley handle",
    zinc,
    (x + 0.69, y - 0.23, 1.06),
    (x + 0.69, y + 0.22, 1.06),
    0.033,
)
for j in range(3):
    cx = 5.5 + j * 0.34
    pipe(
        "Bench canisters",
        steel,
        (cx, 8.58, 1.113),
        (cx, 8.58, 1.39 + j * 0.045),
        0.092,
        16,
    )
    pipe(
        "Bench caps",
        black,
        (cx, 8.58, 1.39 + j * 0.045),
        (cx, 8.58, 1.422 + j * 0.045),
        0.094,
        16,
    )

# Freestanding tyre rack, rims with real spoke holes and a service bench.
for z in [0.26, 1.27, 2.30]:
    for xx in [-9.29, -8.42]:
        box("Tyre rack", zinc, (xx, 2.51, z), (0.06, 3.95, 0.075), 0.012)
for yy in [0.59, 4.43]:
    for xx in [-9.29, -8.42]:
        box("Tyre rack", graphite, (xx, yy, 1.29), (0.09, 0.085, 2.52), 0.014)
for zz in [0.70, 1.70]:
    for yy in [1.15, 2.07, 2.99, 3.91]:
        cx = -8.84
        torus("Spare tyres", tyre, (cx, yy, zz), 0.294, 0.115, "X", 1.32)
        torus("Wheel lips", zinc, (cx + 0.105, yy, zz), 0.223, 0.024, "X")
        pipe("Wheel hubs", graphite, (cx + 0.09, yy, zz), (cx + 0.15, yy, zz), 0.069)
        for k in range(5):
            a = k * math.tau / 5 + 0.21
            pipe(
                "Wheel spokes",
                graphite,
                (cx + 0.134, yy, zz),
                (cx + 0.116, yy + 0.221 * math.cos(a), zz + 0.221 * math.sin(a)),
                0.031,
                7,
            )
# Storage shelving and normal workshop supplies on the side opposite the tyres.
for xx in [8.04, 9.34]:
    for yy in [-7.4, -3.4]:
        box("Equipment shelves", graphite, (xx, yy, 1.46), (0.085, 0.085, 2.88), 0.012)
for zz in [0.24, 1.19, 2.15, 2.91]:
    box("Equipment shelves", zinc, (8.69, -5.40, zz), (1.41, 4.13, 0.075), 0.014)
for row, zz in enumerate([0.57, 1.53, 2.46]):
    for j in range(3):
        yy = -6.72 + j * 1.18
        box(
            "Cases",
            enamel if (j + row) % 2 else graphite,
            (8.63, yy, zz),
            (0.86, 0.85, 0.54),
            0.045,
        )
        box("Case latches", zinc, (8.19, yy, zz + 0.08), (0.025, 0.28, 0.06), 0.008)
box("Charger", graphite, (-9.89, -4.23, 1.19), (0.42, 0.74, 0.90), 0.044)
box("Charger screen", screen, (-9.666, -4.23, 1.29), (0.027, 0.39, 0.19), 0.015)
for i in range(3):
    torus(
        "Service hose",
        black,
        (-9.61 + i * 0.045, -3.57, 0.88),
        0.282,
        0.025,
        "X",
        rings=32,
        segments=8,
    )

root = bpy.data.objects.new("North Bund Garage", None)
scene.collection.objects.link(root)
for (part, mat), batch in groups.items():
    mesh = bpy.data.meshes.new(part)
    mesh.from_pydata(batch.verts, [], batch.faces)
    mesh.materials.append(mat)
    mesh.update()
    meters = mat.get("tile_meters")
    uv = mesh.uv_layers.new(name="Metre UV") if meters else None
    for face, smooth in zip(mesh.polygons, batch.smooth):
        face.use_smooth = smooth
        if uv:
            normal = face.normal
            for loop in face.loop_indices:
                x, y, z = mesh.vertices[mesh.loops[loop].vertex_index].co
                if abs(normal.z) > 0.65:
                    u, v = x, y
                elif abs(normal.y) > abs(normal.x):
                    u, v = x, z
                else:
                    u, v = y, z
                uv.data[loop].uv = (u / meters, v / meters)
    obj = bpy.data.objects.new(part + " | " + mat.name, mesh)
    scene.collection.objects.link(obj)
    obj.parent = root
root["units"] = "metres"
root["window_direction"] = "From Shanghai North Bund across the Huangpu toward Lujiazui"
args.output.parent.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(Path(__file__).resolve().parent))
from bake_garage_light import (
    embed_atlas,
    encode_png,
    encode_transfer,
    radiance_texture,
    vertex_fallback,
)

if args.bake_debug:
    args.bake_debug.mkdir(parents=True, exist_ok=True)
raw_light, visibility = radiance_texture(
    scene, root, args.bake_size, args.bake_samples, args.bake_debug
)
tone = encode_transfer(raw_light)
vertex_fallback(root, tone)
packed = np.empty((*visibility.shape, 4), dtype=np.uint8)
packed[:, :, 0] = np.uint8(visibility * 255 + 0.5)
packed[:, :, 1:] = np.uint8(tone * 255 + 0.5)
atlas_path = Path(generated_images.name) / "static-light.png"
encode_png(atlas_path, packed)
if args.bake_debug:
    shutil.copyfile(atlas_path, args.bake_debug / atlas_path.name)
codec = shutil.which("cwebp")
if codec:
    # Preserve the four independent linear channels. Lossy YUV encoding would
    # mix ambient occlusion and diffuse colour. PNG works with no extra tools.
    webp = atlas_path.with_suffix(".webp")
    subprocess.run(
        [
            codec,
            "-quiet",
            "-lossless",
            "-m",
            "5",
            "-near_lossless",
            "84",
            "-exact",
            str(atlas_path),
            "-o",
            str(webp),
        ],
        check=True,
    )
    atlas_path = webp
bpy.ops.export_scene.gltf(
    filepath=str(args.output.resolve()),
    export_format="GLB",
    export_yup=True,
    export_extras=True,
    export_tangents=True,
    export_vertex_color="ACTIVE",
    export_cameras=False,
    export_lights=False,
)


embed_atlas(args.output, atlas_path.read_bytes())

if args.structure:
    # Flat PBR colours and the same actual surfaces/fittings give an immediate
    # geometric first frame while the scan textures and workshop detail load.
    bpy.ops.object.select_all(action="DESELECT")
    preview_root = bpy.data.objects.new("North Bund showroom structure", None)
    scene.collection.objects.link(preview_root)
    preview_root.select_set(True)
    for mat, batch in structure.items():
        mesh = bpy.data.meshes.new(mat.name + " geometry")
        mesh.from_pydata(batch.verts, [], batch.faces)
        mesh.materials.append(mat)
        mesh.update()
        obj = bpy.data.objects.new(mat.name, mesh)
        scene.collection.objects.link(obj)
        obj.parent = preview_root
        obj.select_set(True)
    args.structure.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(args.structure.resolve()),
        export_format="GLB",
        export_yup=True,
        use_selection=True,
        export_normals=False,
        export_cameras=False,
        export_lights=False,
    )
generated_images.cleanup()
