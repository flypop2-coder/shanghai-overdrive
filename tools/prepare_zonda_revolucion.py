"""Prepare the CC BY Revolución by Tiaan.Pretorius for both garage and race.

Download the GLB at DOWNLOAD and run this script with its path. Requires numpy,
Pillow, scipy and shapely, as used by the shared GLB writer. Factory photography
is a visual reference only. All embedded maps come from the model or this script.
"""

import argparse
from collections import defaultdict
from copy import deepcopy
from dataclasses import dataclass
import hashlib
import io
import json
from pathlib import Path
import re

import numpy as np
from PIL import Image, ImageDraw
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

from build_lujiazui_finishes import Writer, accessor, read_glb

UID = "1160b2c5cccb46ab9bdb88e01842ed7a"
DOWNLOAD = f"https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-041/{UID}.glb"
SOURCE = f"https://sketchfab.com/3d-models/pagani-zonda-revolucion-{UID}"
HASH = "15accedf1b910c9c1aef67acac3e9dd0c51c04b84c4b06a033fea518ee7a3e37"
FACTORY = "https://www.pagani.com/zonda-revolucion/"
TECHNICAL = "https://www.pagani.com/news/pagani-zonda-revolucion-at-the-9-pagani-gathering-press-release/"
LICENSE = "https://creativecommons.org/licenses/by/4.0/"
TITLE = "Pagani Zonda Revolucion"
AUTHOR = "Tiaan.Pretorius"
WIDTH, HEIGHT, LENGTH, WHEELBASE = 2.014, 1.141, 4.886, 2.785
CORNERS = ("FL", "FR", "RL", "RR")
# The cushion is at y=0.251 along its flat rail section. This 45 mm hip
# offset places the 1.80 m driver against the inclined bucket back. At this
# fore/aft setting the palms stay on the original rim at both steering stops.
CABIN = dict(
    seat=[-0.300, 0.296, -0.240],
    wheel=[-0.295, 0.69, -0.514],
    pivot=[-0.740, 0.578, -0.795],
    handle=[-0.753, 0.731, 0.204],
    outside=[-1.38, 0.0, -0.04],
    ceiling=1.037,
    hinge="swing",
)
CENTRE = "Revolucion factory ribbon"
SIDE = "Revolucion sill tricolore"
HEAD = "Revolucion projector optics"
TAIL = "Revolucion rear LED optics"
GLASS = "Revolucion polycarbonate glazing"
WEAVE = "Revolucion clear resin carbon"
SPLITTER = "Revolucion undertray satin carbon"
SCREEN = "Revolucion windscreen header"
LIP = "Revolucion rolled inconel edge"
BORE = "Revolucion exhaust bore"
COOLER = "Revolucion recessed cooler fins"


@dataclass
class Part:
    name: str
    material: int
    index: np.ndarray
    position: np.ndarray
    normal: np.ndarray
    uv: np.ndarray
    shade: np.ndarray
    tangent: np.ndarray


def unit(v):
    return v / np.maximum(1e-12, np.linalg.norm(v, axis=1, keepdims=True))


def extract(doc, binary):
    pieces = []

    def visit(number, parent, name):
        node = doc["nodes"][number]
        if node["name"].startswith("PAG_ZREVO_"):
            name = node["name"]
        transform = parent @ np.asarray(node.get("matrix", np.eye(4))).reshape(4, 4).T
        if "mesh" in node and name and "_SHADOW_" not in name:
            for prim in doc["meshes"][node["mesh"]]["primitives"]:
                attr = prim["attributes"]
                indices = accessor(doc, binary, prim["indices"]).reshape(-1, 3)
                pos = (
                    accessor(doc, binary, attr["POSITION"]) @ transform[:3, :3].T
                    + transform[:3, 3]
                )
                normals = unit(
                    accessor(doc, binary, attr["NORMAL"])
                    @ np.linalg.inv(transform[:3, :3])
                )
                tangent = np.zeros((len(pos), 4))
                if "TANGENT" in attr:
                    original = accessor(doc, binary, attr["TANGENT"])
                    tangent[:, :3] = original[:, :3] @ transform[:3, :3].T
                    tangent[:, 3] = original[:, 3] * np.sign(
                        np.linalg.det(transform[:3, :3])
                    )
                uv = accessor(doc, binary, attr["TEXCOORD_0"])
                col = accessor(doc, binary, attr["COLOR_0"])
                if np.issubdtype(col.dtype, np.integer):
                    col = col.astype(float) / np.iinfo(col.dtype).max
                # Imported RGB is baked occlusion. Keep creases and wells, while
                # allowing real-time fill and clearcoat to reach the upper shell.
                shade = 0.62 + 0.38 * np.sqrt(np.clip(col[:, :1], 0, 1))
                pieces.append(
                    Part(
                        name.split("_LODA")[0].split("_CPIT")[0],
                        prim["material"],
                        indices,
                        pos,
                        normals,
                        uv,
                        shade,
                        tangent,
                    )
                )
        for child in node.get("children", []):
            visit(child, transform, name)

    for root in doc["scenes"][doc.get("scene", 0)]["nodes"]:
        visit(root, np.eye(4), "")
    return pieces


def centre(positions):
    return (positions.max(0) + positions.min(0)) * 0.5


def repair_collapsed_tangents(part, tangent):
    # A few degenerate source UV triangles exported zero tangents. Recover them
    # from neighbouring textured faces, then handle collapsed UV islands using
    # a well-conditioned perpendicular axis.
    tangent -= (tangent * part.normal).sum(1, keepdims=True) * part.normal
    missing = (np.linalg.norm(tangent, axis=1) < 1e-6) & (abs(part.tangent[:, 3]) > 0.5)
    if missing.any():
        faces = part.index[missing[part.index].any(1)]
        tri = part.position[faces]
        uv = part.uv[faces]
        du, dv = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
        det = du[:, 0] * dv[:, 1] - du[:, 1] * dv[:, 0]
        valid = abs(det) > 1e-8
        delta = (
            (tri[:, 1] - tri[:, 0]) * dv[:, 1, None]
            - (tri[:, 2] - tri[:, 0]) * du[:, 1, None]
        )[valid] / det[valid, None]
        estimated = np.zeros_like(tangent)
        for corner in range(3):
            np.add.at(estimated, faces[valid, corner], unit(delta))
        estimated -= (estimated * part.normal).sum(1, keepdims=True) * part.normal
        tangent[missing] = estimated[missing]
        empty = missing & (np.linalg.norm(tangent, axis=1) < 1e-5)
        normals = part.normal[empty]
        basis = np.eye(3)[np.argmin(abs(normals), axis=1)]
        tangent[empty] = np.cross(normals, basis)
    return unit(tangent)


def set_dimensions(parts):
    tread = {
        p.name.split("_")[-1][::-1]: p
        for p in parts
        if "_TIRE_" in p.name and p.material == 2
    }
    scale = WHEELBASE / (
        centre(tread["FL"].position)[2] - centre(tread["RL"].position)[2]
    )
    allp = np.concatenate([p.position for p in parts])
    low, high = allp.min(0), allp.max(0)
    origin = (low + high) * 0.5
    origin[1] = low[1]
    sx = WIDTH / (high[0] - low[0])
    roof = 0.72
    roof_scale = (HEIGHT - roof) / ((high[1] - low[1]) * scale - roof)
    tip = 1.85
    tip_scale = (LENGTH * 0.5 - tip) / ((high[2] - low[2]) * scale * 0.5 - tip)
    for p in parts:
        xyz = (p.position - origin) * [-sx, scale, -scale]
        above = xyz[:, 1] > roof
        ends = abs(xyz[:, 2]) > tip
        xyz[above, 1] = roof + (xyz[above, 1] - roof) * roof_scale
        xyz[ends, 2] = np.sign(xyz[ends, 2]) * (
            tip + (abs(xyz[ends, 2]) - tip) * tip_scale
        )
        normal = p.normal / [-sx, scale, -scale]
        normal[above, 1] /= roof_scale
        normal[ends, 2] /= tip_scale
        p.position, p.normal = xyz, unit(normal)
        tangent = p.tangent[:, :3] * [-sx, scale, -scale]
        tangent[above, 1] *= roof_scale
        tangent[ends, 2] *= tip_scale
        p.tangent[:, :3] = repair_collapsed_tangents(p, tangent)
    return {key: centre(p.position) for key, p in tread.items()}


def connected_indices(part):
    _, inverse = np.unique(part.position.round(5), axis=0, return_inverse=True)
    faces = inverse[part.index]
    graph = coo_matrix(
        (
            np.ones(faces.size, dtype=bool),
            (faces.ravel(), np.roll(faces, 1, axis=1).ravel()),
        ),
        shape=(int(inverse.max()) + 1,) * 2,
    )
    _, labels = connected_components(graph, directed=False)
    return labels[faces[:, 0]]


def door_faces(part):
    # The distinctive inner panel, sliding vent, latch, glass and its frame
    # are separate original islands. Keep complete islands on their native UVs.
    name, mat = part.name.removeprefix("PAG_ZREVO_"), part.material
    mask = np.zeros(len(part.index), dtype=bool)
    if name in ("INTERIOR", "INTERIOR2") or (name == "BODY" and mat == 14):
        labels = connected_indices(part)
        for label in np.unique(labels):
            subset = labels == label
            xyz = part.position[np.unique(part.index[subset])]
            low, high = xyz.min(0), xyz.max(0)
            liner = (name == "INTERIOR2" and mat in (19, 22, 28, 29)) or (
                name == "INTERIOR" and mat in (23, 24)
            )
            inside_leaf = (
                high[0] < -0.426
                and low[2] > -0.815
                and high[2] < 0.367
                and low[1] > 0.32
                and high[1] > 0.42
            )
            if (mat == 14 and high[0] < -0.39) or (liner and inside_leaf):
                mask |= subset
    if name != "BODY" or mat not in (4, 7):
        return mask
    # The outside door is already outlined by folded edges in the skin. Select
    # the original faces between these edges. The fixed sill and A-pillar use
    # separate bands along the lower and upper boundaries in the side elevation.
    x, y, z = part.position[part.index].mean(1).T
    if mat == 7:
        front = np.interp(
            y,
            [0.30, 0.38, 0.52, 0.71, 0.80, 0.94],
            [-0.90, -0.93, -0.966, -0.804, -0.688, -0.42],
        )
        rear = np.interp(
            y,
            [0.33, 0.38, 0.64, 0.70, 0.746, 0.82, 0.92, 1.01],
            [0.215, 0.229, 0.349, 0.358, 0.300, 0.241, 0.16, 0.078],
        )
        sill = np.interp(
            z, [-0.96, -0.66, -0.21, 0.22, 0.36], [0.317, 0.323, 0.340, 0.369, 0.375]
        )
        mask = (x < -0.43) & (z > front) & (z < rear) & (y >= sill) & (y < 1.035)
    else:
        front = np.interp(
            y,
            [0.75, 0.80, 0.86, 0.93, 0.98, 1.02, 1.045],
            [-0.655, -0.617, -0.545, -0.445, -0.341, -0.201, -0.064],
        )
        rear = np.interp(
            y,
            [0.75, 0.835, 0.88, 0.956, 1.00, 1.04],
            [0.29, 0.228, 0.196, 0.155, 0.112, 0.058],
        )
        mask = (x < -0.440) & (y > 0.75) & (y < 1.043) & (z > front) & (z < rear)
    return mask


def ribbon_atlas():
    # Row direction follows nose to tail. The photograph of the enamel Pagani
    # badge shows a narrow ivory keyline between the red field and its gold rim.
    n = 1024
    v, u = np.mgrid[:n, :n] / (n - 1.0)
    z = (v - 0.5) * LENGTH
    x = (u - 0.245) * 2.06 / 0.48
    y = (u - 0.545) * HEIGHT / 0.43
    py, px = np.indices((n, n))
    grain = ((px + py // 2) % 4 < 2).astype(float) - 0.5
    rgb = np.tile(np.array([40, 42, 44], float), (n, n, 1)) + grain[:, :, None]
    width = np.interp(
        z,
        [-2.45, -2.32, -2.12, -1.72, -1.04, -0.58, 0.26, 1.35, 2.45],
        [0.031, 0.044, 0.063, 0.083, 0.103, 0.119, 0.111, 0.104, 0.080],
    )
    for fraction, pigment in [
        (1.00, [217, 153, 49]),
        (0.88, [234, 224, 196]),
        (0.80, [173, 33, 23]),
    ]:
        rgb[(u < 0.50) & (abs(x) < width * fraction)] = pigment
    sill = np.interp(
        z,
        [-2.44, -2.14, -1.65, -0.9, 0.3, 1.30, 2.44],
        [0.24, 0.27, 0.30, 0.337, 0.385, 0.45, 0.53],
    )
    # Three stripes on the flanks end at the wheel wells and front duct edges;
    # each is projected onto genuine side-facing shell geometry only.
    for lower, upper, pigment in [
        (-0.019, -0.002, [225, 158, 43]),
        (-0.002, 0.005, [235, 221, 187]),
        (0.005, 0.021, [169, 35, 24]),
    ]:
        rgb[(u > 0.50) & (y - sill >= lower) & (y - sill < upper)] = pigment
    return Image.fromarray(np.uint8(np.clip(rgb, 0, 255)))


def texture_image(doc, binary, index):
    img = doc["images"][doc["textures"][index]["source"]]
    view = doc["bufferViews"][img["bufferView"]]
    start = view.get("byteOffset", 0)
    image = Image.open(io.BytesIO(binary[start : start + view["byteLength"]])).convert(
        "RGBA"
    )
    if index == 3:
        # On the photographed debut tyres the P Zero script is white. The
        # separate yellow ring is on the forged rim, outside this sidewall map.
        data = np.asarray(image).copy()
        rgb = data[:, :, :3].astype(float)
        yellow = (rgb[:, :, 0] > 48) & (rgb[:, :, 1] > rgb[:, :, 2] * 1.25 + 6)
        ink = np.clip(rgb[:, :, 0] * 0.94, 0, 239)
        data[yellow, :3] = np.uint8(ink[yellow, None] * np.array([1.0, 0.99, 0.96]))
        image = Image.fromarray(data)
    if index == 9:
        # White-balanced twill under neutral sunlight. Original fibers drive
        # the luminance variation and aligned normal map of each original panel.
        gray = np.asarray(image.convert("L"), float)
        rgb = np.array([38.0, 40.0, 42.0]) + (gray[:, :, None] - gray.mean()) * 0.75
        image = Image.fromarray(np.uint8(np.clip(rgb, 0, 255)))
    if index == 45:
        # The original red hide contrasts with the red thread. The debut car's
        # seat is dark; retain the stitch relief and bring only the hide down.
        data = np.asarray(image).copy()
        red = data[:, :, 0].astype(float) / 255
        data[:, :, :3] = np.uint8(np.array([20, 22, 23]) + red[:, :, None] * 21)
        image = Image.fromarray(data)
    return image


def sunstrip_art():
    # The squared, rounded letters are traced from the author's oval nose
    # badge. The windshield graphic uses their silver outline at a larger size.
    out = Image.new("RGB", (1024, 256), (25, 27, 29))
    pen = ImageDraw.Draw(out)
    letters = [
        [
            [
                (0, 1),
                (0, 0.14),
                (0.11, 0),
                (0.85, 0),
                (1, 0.17),
                (1, 0.47),
                (0.86, 0.61),
                (0, 0.61),
            ]
        ],
        [
            [(0, 1), (0, 0.18), (0.14, 0), (0.85, 0), (1, 0.16), (1, 1)],
            [(0, 0.62), (1, 0.62)],
        ],
        [
            [
                (0.98, 0.14),
                (0.86, 0),
                (0.13, 0),
                (0, 0.18),
                (0, 0.83),
                (0.15, 1),
                (0.84, 1),
                (1, 0.84),
                (1, 0.59),
                (0.54, 0.59),
            ]
        ],
        [
            [(0, 1), (0, 0.18), (0.14, 0), (0.85, 0), (1, 0.16), (1, 1)],
            [(0, 0.62), (1, 0.62)],
        ],
        [[(0, 1), (0, 0), (0.13, 0), (0.87, 1), (1, 1), (1, 0)]],
        [[(0.16, 0), (0.16, 1)]],
    ]
    start, advance, width = 185, 115, 92
    for i, paths in enumerate(letters):
        for path in paths:
            points = [
                (round(start + i * advance + x * width), round(127 + y * 48))
                for x, y in path
            ]
            pen.line(points, fill=(187, 189, 190), width=12, joint="curve")
            pen.line(points, fill=(39, 41, 42), width=4, joint="curve")
    return out


def cooler_art():
    y, x = np.mgrid[:128, :128]
    fins = (
        (y % 8 == 0) * 22
        + (x % 16 == 1) * 11
        + (abs((x + np.where(y % 8 < 4, y, -y)) % 16 - 8) < 1) * 8
    )
    return Image.fromarray(np.uint8(np.array([20, 22, 23]) + fins[:, :, None]))


def materials(writer, source, binary):
    result, texture_ids = [], {}
    ribbon = writer.texture(
        "Factory ribbon, nose and both flanks", ribbon_atlas(), "PNG"
    )

    def transfer(old):
        if old not in texture_ids:
            img = texture_image(source, binary, old)
            alpha = img.mode == "RGBA" and img.getchannel("A").getextrema()[0] < 255
            if not alpha:
                img = img.convert("RGB")
            quality = 83 if old in (17, 29, 32, 34, 39, 44) else 88
            if old in (16, 27, 29):
                quality = 78
            if old == 17:
                img.thumbnail((512, 512), Image.Resampling.LANCZOS)
            texture_ids[old] = writer.texture(
                "Zonda " + str(old), img, "PNG" if alpha else "JPEG", quality
            )
        return texture_ids[old]

    def remap(container):
        for key, value in container.items():
            if not isinstance(value, dict):
                continue
            if "index" in value:
                value["index"] = transfer(value["index"])
                value.pop("texCoord", None)
                if "extensions" in value:
                    writer.ext.update(value["extensions"])
            else:
                remap(value)

    for index, original in enumerate(source["materials"][:33]):
        mat = deepcopy(original)
        mat.pop("extensions", None)
        remap(mat)
        pbr = mat["pbrMetallicRoughness"]
        if index in (3, 4, 7):
            mat["name"] = {
                3: WEAVE,
                4: "Revolucion lacquered aero panels",
                7: "Revolucion lacquered body",
            }[index]
            pbr.pop("metallicRoughnessTexture", None)
            pbr.update(metallicFactor=0.32, roughnessFactor=0.30)
            mat["normalTexture"]["scale"] = 0.18
        if index in (19, 22, 27, 30, 31):
            pbr.update(metallicFactor=0.22, roughnessFactor=0.86)
            mat["normalTexture"]["scale"] = 0.22
        if index in (1, 2):
            pbr.update(metallicFactor=0, roughnessFactor=0.98)
        if index in (12, 14, 18):
            mat["name"] = {
                12: "Revolucion tail lens covers",
                14: GLASS,
                18: "Revolucion instrument covers",
            }[index]
            pbr.update(
                baseColorFactor=[
                    0.65,
                    0.76,
                    0.79,
                    {12: 0.105, 14: 0.13, 18: 0.065}[index],
                ],
                metallicFactor=0.19,
                roughnessFactor=0.11,
            )
            if index == 14:
                pbr["baseColorFactor"] = [0.20, 0.265, 0.31, 0.24]
            mat["doubleSided"] = False
        if index == 5:
            mat.update(name=HEAD, emissiveFactor=[0.42, 0.41, 0.39])
        if index in (9, 13, 20):
            mat.update(alphaMode="MASK", alphaCutoff=0.32)
            pbr["baseColorFactor"] = [1, 1, 1, 1]
        if index == 28:
            pbr["baseColorFactor"] = [0.048, 0.052, 0.054, 1]
        result.append(mat)
    rear = deepcopy(result[5])
    rear.update(name=TAIL, emissiveFactor=[0.53, 0.18, 0.11])
    result.append(rear)
    for name in (CENTRE, SIDE):
        mat = deepcopy(result[7])
        mat["name"] = name
        mat["pbrMetallicRoughness"]["baseColorTexture"] = {
            "index": ribbon,
            "texCoord": 1,
        }
        result.append(mat)
    undertray = deepcopy(result[3])
    undertray["name"] = SPLITTER
    undertray["pbrMetallicRoughness"].update(
        baseColorFactor=[0.54, 0.55, 0.56, 1], roughnessFactor=0.53, metallicFactor=0.15
    )
    undertray["extensions"] = {"KHR_materials_specular": {"specularFactor": 0.36}}
    writer.ext.add("KHR_materials_specular")
    result.append(undertray)
    banner = writer.texture("Pagani windscreen header artwork", sunstrip_art(), "PNG")
    fins = writer.texture("Radiator louvre and folded fins", cooler_art(), "PNG")
    for name, rgb, metallic, roughness, base_texture in [
        (SCREEN, [1, 1, 1], 0.10, 0.30, banner),
        (LIP, [0.23, 0.17, 0.128], 0.83, 0.43, None),
        (BORE, [0.003, 0.0025, 0.0022], 0.03, 0.94, None),
        (COOLER, [1, 1, 1], 0.25, 0.73, fins),
    ]:
        pbr = dict(
            baseColorFactor=[*rgb, 1],
            metallicFactor=metallic,
            roughnessFactor=roughness,
        )
        if base_texture is not None:
            pbr["baseColorTexture"] = {"index": base_texture}
        mat = {"name": name, "doubleSided": True, "pbrMetallicRoughness": pbr}
        if name in (SCREEN, BORE):
            mat["extensions"] = {
                "KHR_materials_specular": {
                    "specularFactor": 0.26 if name == SCREEN else 0.035
                }
            }
        result.append(mat)
    writer.doc["materials"] = result
    return {m["name"]: i for i, m in enumerate(result)}


def split_surfaces(parts, ids):
    groups = defaultdict(lambda: defaultdict(list))
    for part in parts:
        wheel = re.search(r"_(WHEEL|TIRE|DISC|CALIPER)_([LR][FR])$", part.name)
        door = door_faces(part)
        points = part.position[part.index]
        center = points.mean(1)
        face_normal = unit(
            np.cross(points[:, 1] - points[:, 0], points[:, 2] - points[:, 0])
        )
        mat = np.full(len(part.index), part.material, dtype=int)
        if part.name.endswith("_LIGHTS") and part.material == 5:
            mat[:] = ids[TAIL]
        if part.material in (4, 7) and not part.name.endswith("_WING"):
            x, y, z = center.T
            # The central ribbon runs from the deep nose to the roof intake and
            # spine. It does not continue across separate wings or the diffuser.
            dorsal = (abs(x) < 0.39) & (y > 0.45) & (abs(face_normal[:, 1]) > 0.15)
            dorsal |= (abs(x) < 0.23) & (z < -2.24) & (y > 0.15)
            mat[dorsal] = ids[CENTRE]
            side = (
                (abs(x) > 0.61)
                & (abs(face_normal[:, 0]) > 0.48)
                & (y > 0.13)
                & (y < 0.65)
            )
            mat[side] = ids[SIDE]
        if part.material in (3, 4) and part.name.endswith(("_BODY", "_BONNET")):
            mat[(center[:, 2] < -1.50) & (center[:, 1] < 0.346)] = ids[SPLITTER]
        if part.name.endswith("_BODY") and part.material == 7:
            labels = connected_indices(part)
            for label in np.unique(labels):
                faces = labels == label
                bounds = part.position[part.index[faces]].reshape(-1, 3)
                if bounds[:, 1].min() > 0.90 and bounds[:, 2].max() < -0.40:
                    mat[faces] = ids[SCREEN]
        for mi in np.unique(mat):
            for moving in [False, True] if door.any() else [False]:
                take = (mat == mi) & (door == moving)
                if not take.any():
                    continue
                group = "DriverDoor" if moving else "Body"
                if wheel:
                    kind, key = wheel[1], wheel[2][::-1]
                    group = ("Caliper_" if kind == "CALIPER" else "Wheel_") + key
                index = part.index[take]
                unique, inverse = np.unique(index, return_inverse=True)
                coords = part.position[unique]
                uv = part.uv[unique].copy()
                if part.material in (3, 4, 7, 19, 22, 27, 30, 31):
                    uv *= 0.45  # smaller panel UV repeats retain the weave at garage distances.
                if mi == ids[SCREEN]:
                    x = coords[:, 0]
                    back = -0.464 + 0.30 * x * x
                    uv = np.column_stack(
                        (0.5 - x / 1.00, np.clip((back - coords[:, 2]) / 0.258, 0, 1))
                    )
                fields = [
                    coords,
                    part.normal[unique],
                    uv,
                    part.shade[unique],
                    part.tangent[unique],
                ]
                if mi in (ids[CENTRE], ids[SIDE]):
                    u = (
                        (0.245 + 0.48 * coords[:, 0] / 2.06)
                        if mi == ids[CENTRE]
                        else (0.545 + 0.43 * coords[:, 1] / HEIGHT)
                    )
                    # A half-texel gutter keeps the far ends of the stripes from
                    # interpolating with the opposite end at the repeat boundary.
                    v = np.clip(coords[:, 2] / LENGTH + 0.5, 0.0006, 0.9994)
                    fields.append(np.column_stack((u, v)))
                groups[group][int(mi)].append((fields, inverse.reshape(-1, 3)))
    return groups


def fit_inlet_and_exhaust(groups, parts, ids):
    def surface(material, vertices, faces, normals, uv=None):
        count = len(vertices)
        fields = [
            np.asarray(vertices),
            np.asarray(normals),
            np.zeros((count, 2)) if uv is None else np.asarray(uv),
            np.ones((count, 1)),
            np.zeros((count, 4)),
        ]
        groups["Body"][ids[material]].append((fields, np.asarray(faces, dtype=int)))

    # A pair of black fin packs recline inside the twin front cooling channels.
    # Recess them behind the bridge so they cannot cross the exterior silhouette.
    for sign in (-1, 1):
        vertices, uv = [], []
        for height, depth, v in [(0.180, -1.69, 0), (0.346, -1.64, 2.6)]:
            for offset, u in [(0.050, 0), (0.265, 3.35), (0.477, 6.65)]:
                vertices.append(
                    [sign * offset, height, depth + 0.055 * (offset / 0.477) ** 2]
                )
                uv.append([u, v])
        f = [[0, 3, 1], [1, 3, 4], [1, 4, 2], [2, 4, 5]]
        if sign == -1:
            f = [tri[::-1] for tri in f]
        surface(COOLER, vertices, f, [[0, 0.30, -0.954]] * 6, uv)

    # The original exhaust ends have real 16-point rolled mouths but can be
    # seen straight through. Measure every rim vertex, form its thin rolled
    # edge and connect it to a black, recessed soot-lined inner wall.
    chassis = next(p for p in parts if p.name.endswith("_CHASSIS") and p.material == 6)
    xyz = np.unique(chassis.position.round(5), axis=0)
    axis = unit(np.array([[0, 0.320, 0.947]]))[0]
    for sign in (-1, 1):
        for top in (False, True):
            side = xyz[:, 0] * sign
            ring = xyz[
                (side > 0)
                & (side < 0.075)
                & (xyz[:, 2] > 2.331)
                & (xyz[:, 1] > (0.535 if top else 0.46))
                & (xyz[:, 1] < (0.64 if top else 0.535))
            ]
            assert len(ring) == 16
            origin = ring.mean(0)
            order = np.argsort(
                np.arctan2(
                    (ring - origin) @ [0, axis[2], -axis[1]], ring[:, 0] - origin[0]
                )
            )
            direction = unit(ring[order] - origin)
            outer = ring[order] + axis * 0.00035
            rolled = origin + (outer - origin) * 0.942 + axis * 0.0007
            inner = origin + (rolled - origin) * 0.88 - axis * 0.041
            faces = []
            for i in range(len(ring)):
                j = (i + 1) % len(ring)
                faces.extend([[i, j, i + 16], [j, j + 16, i + 16]])
            surface(
                LIP,
                np.vstack([outer, rolled]),
                faces,
                np.vstack(
                    [unit(direction * 0.65 + axis), unit(axis - direction * 0.40)]
                ),
            )
            surface(
                BORE,
                np.vstack([rolled, inner]),
                faces,
                np.vstack([-direction, -direction]),
            )
            surface(
                BORE,
                np.vstack([inner, inner.mean(0)]),
                [[16, i, (i + 1) % 16] for i in range(16)],
                [axis] * 17,
            )


def primary_textures(material):
    for key, value in material.items():
        if isinstance(value, dict):
            if "index" in value and value.get("texCoord", 0) == 0:
                yield value
            else:
                yield from primary_textures(value)


def pack_tiled_uvs(groups, writer):
    # Carbon and suede panels tile their normal maps dozens of times. Encoding
    # the same UVs as normalized 16-bit values plus their integer tile extent
    # leaves room for the model author's per-vertex tangent and handedness.
    for mid, mat in enumerate(writer.doc["materials"]):
        textures = list(primary_textures(mat))
        if not textures:
            continue
        fields = [
            fields
            for blocks in groups.values()
            for fields, faces in blocks.get(mid, [])
        ]
        low = np.floor(np.min([field[2].min(0) for field in fields], axis=0))
        high = np.ceil(np.max([field[2].max(0) for field in fields], axis=0))
        if (low >= 0).all() and (high <= 1).all():
            continue
        extent = np.maximum(1, high - low)
        for item in fields:
            item[2] = (item[2] - low) / extent
        for tex in textures:
            transform = tex.setdefault("extensions", {}).setdefault(
                "KHR_texture_transform", {}
            )
            assert "rotation" not in transform
            scale = np.array(transform.get("scale", [1, 1]))
            offset = (np.array(transform.get("offset", [0, 0])) + low * scale) % 1.0
            transform["scale"] = (scale * extent).tolist()
            if offset.any():
                transform["offset"] = offset.tolist()
        writer.ext.add("KHR_texture_transform")


def quantized_uv(writer, uv, name):
    if uv.min() >= -1e-6 and uv.max() <= 1.000001:
        return writer.field(np.rint(np.clip(uv, 0, 1) * 65535).astype("<u2"), name)
    return writer.field(uv.astype("<f4"), name)


def mesh_primitive(writer, sections, origin, material):
    face_blocks = []
    count = 0
    for fields, faces in sections:
        face_blocks.append(faces + count)
        count += len(fields[0])
    fields = [np.concatenate(column) for column in zip(*(sec[0] for sec in sections))]
    inds = np.concatenate(face_blocks)
    # One original vertex can have different loop normals, AO or atlas UVs.
    # Deduplicate only after including all attributes used by the output shader.
    vertices, remap = np.unique(
        np.concatenate(fields, axis=1).astype("<f4"), axis=0, return_inverse=True
    )
    inds = remap[inds].astype("<u2" if len(vertices) < 65536 else "<u4")
    normals = np.rint(unit(vertices[:, 3:6]) * 32767).astype("<i2")
    attributes = {
        "POSITION": writer.field((vertices[:, :3] - origin).astype("<f4"), "position"),
        "NORMAL": writer.field(normals, "normal"),
    }
    mat = writer.doc["materials"][material]
    if list(primary_textures(mat)):
        attributes["TEXCOORD_0"] = quantized_uv(writer, vertices[:, 6:8], "UV")
    if "normalTexture" in mat:
        tangents = np.rint(vertices[:, 9:13] * 127).astype("i1")
        assert np.all(abs(tangents[:, 3]) == 127)
        attributes["TANGENT"] = writer.field(tangents, "tangent")
    if len(fields) == 6:
        attributes["TEXCOORD_1"] = quantized_uv(writer, vertices[:, 13:15], "UV1")
    if np.ptp(vertices[:, 8]) > 0.005:
        shade = np.rint(vertices[:, 8:9] * 255).astype("u1")
        rgba = np.column_stack(
            [shade, shade, shade, np.full(len(shade), 255, dtype="u1")]
        )
        attributes["COLOR_0"] = len(writer.doc["accessors"])
        writer.doc["accessors"].append(
            dict(
                bufferView=writer.view(rgba.tobytes(), 34962),
                componentType=5121,
                normalized=True,
                type="VEC4",
                count=len(shade),
            )
        )
    return {
        "attributes": attributes,
        "indices": writer.field(inds.ravel(), "indices"),
        "material": material,
    }


def build(source, output):
    binary_source = source.read_bytes()
    if hashlib.sha256(binary_source).hexdigest() != HASH:
        raise ValueError(
            "Expected the Tiaan.Pretorius Revolución GLB identified by DOWNLOAD and HASH"
        )
    doc, body = read_glb(binary_source)
    parts = extract(doc, body)
    hubs = set_dimensions(parts)
    writer = Writer(
        {
            "asset": {
                "version": "2.0",
                "generator": "Shanghai Overdrive Zonda vehicle preparation",
                "copyright": f"{TITLE} by {AUTHOR}, CC BY 4.0",
                "extras": {"source": SOURCE, "license": LICENSE},
            },
            "scene": 0,
            "scenes": [{"nodes": [0]}],
            "nodes": [{"name": "Revolucion", "children": []}],
            "meshes": [{"name": "Revolucion"}],
        }
    )
    writer.doc["meshes"].clear()
    writer.ext.add("KHR_mesh_quantization")
    ids = materials(writer, doc, body)
    groups = split_surfaces(parts, ids)
    fit_inlet_and_exhaust(groups, parts, ids)
    pack_tiled_uvs(groups, writer)
    nodes = writer.doc["nodes"]

    def add_node(name, parent, origin=None):
        index = len(nodes)
        node = {"name": name}
        if origin is not None:
            node["translation"] = np.asarray(origin).tolist()
        nodes[parent].setdefault("children", []).append(index)
        nodes.append(node)
        return index

    def add_mesh(group, parent, local_origin, relative=None):
        node = add_node(group, parent, relative)
        primitives = [
            mesh_primitive(writer, sections, local_origin, mi)
            for mi, sections in groups[group].items()
        ]
        nodes[node]["mesh"] = len(writer.doc["meshes"])
        writer.doc["meshes"].append(
            {"name": group + "_pieces", "primitives": primitives}
        )
        return node

    add_mesh("Body", 0, np.zeros(3))
    add_mesh("DriverDoor", 0, np.asarray(CABIN["pivot"]), CABIN["pivot"])
    for key in CORNERS:
        pivot = add_node("Axle_" + key, 0, hubs[key])
        add_mesh("Wheel_" + key, pivot, hubs[key])
        add_mesh("Caliper_" + key, pivot, hubs[key])
    result = writer.bytes()
    output.mkdir(exist_ok=True, parents=True)
    (output / "zonda.glb").write_bytes(result)
    metadata = {
        "id": "zonda",
        "vehicle": "Pagani Zonda Revolución",
        "variant": "Pagani Zonda Revolución",
        "title": TITLE,
        "author": AUTHOR,
        "creator": AUTHOR,
        "source": SOURCE,
        "authorUrl": "https://sketchfab.com/Tiaan.Pretorius",
        "download": DOWNLOAD,
        "sourceSha256": HASH,
        "license": "CC BY 4.0",
        "licenseUrl": LICENSE,
        "attribution": f"{TITLE} by {AUTHOR} (CC BY 4.0), adapted for Shanghai Overdrive.",
        "changes": [
            "Replaced the complete vehicle with the Tiaan.Pretorius Revolución, including its front arch vents, individual round projectors, independent brake discs and calipers, DRS rear wing, diffuser and four central exhausts.",
            "Retained the detailed race cockpit, textured gauges, gear paddles, steering-wheel switches, side-window vent, carbon seat shells and their upholstery. Cut the actual left door assembly, fitted the 1.80 m driver and eye point to the bucket and original rim through both steering stops, and registered wheels and brakes with their hubs.",
            "Reconstructed the debut red, ivory and gold nose, dorsal and sill livery from Pagani photography. Retained the weave normals, mapped Pirelli sidewalls and alpha-masked metal grilles. Recessed the cooler cores and fitted rolled rims and dark bores to all four source exhaust mouth profiles. Removed the studio ground and lighting meshes.",
        ],
        "reference": FACTORY,
        "dimensionReference": TECHNICAL,
        "front": "-Z",
        "up": "+Y",
        "units": "meters",
        "dimensionsMeters": {
            "widthIncludingMirrors": WIDTH,
            "height": HEIGHT,
            "length": LENGTH,
        },
        "wheelbaseMeters": WHEELBASE,
        "paintMaterials": [
            CENTRE,
            SIDE,
            WEAVE,
            "Revolucion lacquered aero panels",
            "Revolucion lacquered body",
        ],
        "windowMaterials": [GLASS],
        "headlightMaterials": [HEAD],
        "taillightMaterials": [TAIL],
        "wheelNodes": ["Wheel_" + c for c in CORNERS],
        "steeringNodes": ["Axle_FL", "Axle_FR"],
        "wheelSpinAxis": "X",
        "wheelRadiusMeters": round(float(hubs["FL"][1]), 4),
        "rearWheelRadiusMeters": round(float(hubs["RL"][1]), 4),
        "driverDoorNode": "DriverDoor",
        "driverCabin": CABIN,
        "driverEye": [-0.300, 0.9066, 0.0192],
        "sourceVehicleTriangles": sum(len(p.index) for p in parts),
        "materials": len(writer.doc["materials"]),
        "embeddedTextures": len(writer.doc["images"]),
        "bytes": len(result),
    }
    retained = sum(
        len(faces)
        for blocks in groups.values()
        for sections in blocks.values()
        for fields, faces in sections
    )
    metadata["triangles"] = retained
    assert retained == metadata["sourceVehicleTriangles"] + 328
    (output / "zonda.json").write_text(
        json.dumps(metadata, ensure_ascii=False, indent=2) + "\n"
    )
    print(
        f"{metadata['triangles']:,} triangles, {metadata['embeddedTextures']} textures, {len(result):,} bytes"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--output", type=Path, default=Path("dist/assets/models"))
    args = parser.parse_args()
    build(args.source, args.output)
