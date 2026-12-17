"""Rebuild the seven Lujiazui race-landmark facade finishes.

python tools/build_lujiazui_finishes.py --repo . --output dist/assets/shanghai

Uses the existing licensed metre-scale landmark geometry and two graphic marks
from the source revision. Set --source to the unmodified seven GLBs and their
pudong-landmarks.json to build without git. Requires Python 3.10+, numpy,
Pillow >= 10 and shapely >= 2. No online images are included in the models.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import json
import math
import struct
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from shapely.geometry import LineString, MultiPoint

SOURCE_REVISION = "535beb34900f421d16ed2071cec6da7e9b408bde"
DATA_PATH = "dist/assets/shanghai"
EDITION = "lujiazui-evening-facades-1"

NIGHT_SOURCE = {
    "credit": "DvTor8303, river panorama at 20:02 on 17 April 2026",
    "url": "https://commons.wikimedia.org/wiki/File:Pudong_skyline_at_night_from_Huangpu_River_20260417_(1).jpg",
}
OLDER_NIGHT = {
    "credit": "Larry Qian, China 2017, Pudong from the Bund",
    "url": "https://commons.wikimedia.org/wiki/File:Shanghai_Lujiazui_night_skyline_2017_-_Flickr.jpg",
}
STUDIES = {
    "oriental-pearl": (
        [
            (
                "Chinese Ministry of Culture and Tourism, structure and original photograph",
                "https://sjfw.mct.gov.cn/site/dataservice/culdetails?curId=10&id=34847",
            )
        ],
        "Faceted rose and silver spheres, a separate equatorial observation belt, textured concrete shafts and restrained violet-pink uplighting.",
    ),
    "jin-mao": (
        [
            (
                "SOM, project photographs by Tim Griffith, Nick Merrick/Hedrich Blessing and the owner",
                "https://www.som.com/projects/jin-mao-tower/",
            ),
            (
                "Gartner / Permasteelisa, installed unitised curtain wall, fins and terrace cladding",
                "https://www.permasteelisagroup.com/historic-project/jin-mao-tower/",
            ),
            (
                "Roleds, installed narrow-angle architectural floodlights",
                "https://m.roleds.com/en/cases/show2-24.html",
            ),
        ],
        "Octagonal stepped metal-and-glass tower. Champagne-white vertical ribs and softly washed terrace returns stand forward of occupied suites.",
    ),
    "shanghai-tower": (
        [
            (
                "Gensler, daytime photographs and double-wall design",
                "https://www.gensler.com/projects/shanghai-tower",
            ),
            (
                "Gensler, Shanghai Tower facade design process",
                "https://www.gensler.com/uploads/document/242/file/Shanghai_Tower_Facade_Design_Process_11_10_2011.pdf",
            ),
            (
                "Traxon e:cue, installed spiral media lights and crown dots",
                "https://na.traxon-ecue.com/project/shanghai-tower/",
            ),
        ],
        "Two real mesh layers: continuous semitransparent, curved outer envelope and independently mapped occupied inner shell. A static, restrained spiral and sparse crown lights follow the outer geometry.",
    ),
    "world-financial-center": (
        [
            (
                "Kohn Pedersen Fox, project photographs, elevation and sky portal",
                "https://www.kpf.com/project/shanghai-world-financial-center",
            ),
            (
                "Mori Building / SWFC, building brochure",
                "https://www.swfc-shanghai.com/pdf/swfc_project_brochure_cn.pdf",
            ),
        ],
        "Flat silver-blue mirror planes follow the squared prism and curved edges. Cool light traces the actual crown opening. Upper hotel suites differ from the office floors.",
    ),
    "bank-of-china": (
        [
            (
                "Nikken Sekkei, as-built project photography by SS Co., Ltd.",
                "https://www.nikken.co.jp/en/projects/office/bank_of_china_tower_shanghai.html",
            )
        ],
        "Layered silver-blue glazing, a curved, lightly occupied gallery, a narrow warm fluted lantern and a low-intensity spire.",
    ),
    "convention-center": (
        [
            (
                "Shanghai Municipal Commission of Commerce, two world-map glass globes and stone/aluminium facade",
                "https://expo.sww.sh.gov.cn/browser/detail.jspx?code=402881e144722a710144762b4a07000c",
            ),
            (
                "Natural Earth, existing public-domain globe geography",
                "https://www.naturalearthdata.com/about/terms-of-use/",
            ),
        ],
        "Blue and pale-green world-map glazing on the two spheres, separate stainless grid, limestone podium and intermittently illuminated entrance arcade.",
    ),
    "super-brand-mall": (
        [
            (
                "JERDE, original building and exterior at night",
                "https://www.jerde.com/projects/8354/super-brand-mall",
            ),
            (
                "Super Brand Mall, operator",
                "https://www.superbrandmall.com/cn/about-us",
            ),
        ],
        "Terracotta piers, bronze shop bands, blue curtain walls, polished entrance stone and the existing bilingual signs. Individual shop bays have recessed ceilings, display furniture and local lighting.",
    ),
}

# Bays run around the whole envelope. Rows are visual floor zones; upper crown
# and observation levels may differ from the number of occupied storeys.
BUILD = {
    "jin-mao": {
        "cols": 120,
        "floors": 96,
        "seed": 3511,
        "top": 420.5,
        "color": (95, 111, 119),
        "style": "jin",
    },
    "world-financial-center": {
        "cols": 144,
        "floors": 107,
        "seed": 5287,
        "top": 492,
        "color": (95, 124, 141),
        "style": "swfc",
    },
    "shanghai-tower": {
        "cols": 152,
        "floors": 132,
        "seed": 7621,
        "top": 632,
        "color": (92, 121, 130),
        "style": "sh",
    },
    "bank-of-china": {
        "cols": 104,
        "floors": 53,
        "seed": 8093,
        "top": 226.1,
        "color": (102, 131, 141),
        "style": "bank",
    },
}

UV_REPEAT = {"index": 0}
SRGB8 = np.uint8


def pixels(a):
    return np.clip(np.rint(a), 0, 255).astype("uint8")


def color(a):
    return tuple(int(v) for v in pixels(a))


def image(a):
    return Image.fromarray(pixels(a))


def serial(a):
    return json.dumps(a, ensure_ascii=False, separators=(",", ":")).encode()


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def unit(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1.0e-10)


def as_linear(color):
    c = np.asarray(color) / 255.0
    return (
        np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
        .round(6)
        .tolist()
    )


def read_glb(raw):
    n = struct.unpack_from("<I", raw, 12)[0]
    return json.loads(raw[20 : 20 + n]), memoryview(raw)[28 + n :]


def accessor(doc, body, key):
    a = doc["accessors"][key]
    b = doc["bufferViews"][a["bufferView"]]
    cols = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
    typ = np.dtype(
        {5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[
            a["componentType"]
        ]
    )
    return np.ndarray(
        (a["count"], cols),
        typ,
        body,
        b.get("byteOffset", 0) + a.get("byteOffset", 0),
        (b.get("byteStride", cols * typ.itemsize), typ.itemsize),
    )


def source_bitmap(doc, body, index):
    entry = doc["images"][doc["textures"][index]["source"]]
    v = doc["bufferViews"][entry["bufferView"]]
    i = v.get("byteOffset", 0)
    return Image.open(io.BytesIO(body[i : i + v["byteLength"]].tobytes())).convert(
        "RGB"
    )


class Writer:
    def __init__(self, doc):
        self.doc = {
            k: val
            for k, val in doc.items()
            if k
            not in (
                "images",
                "textures",
                "samplers",
                "accessors",
                "bufferViews",
                "buffers",
                "meshes",
                "materials",
                "extensionsUsed",
                "extensionsRequired",
            )
        }
        self.doc.update(
            meshes=[{"name": doc["meshes"][0]["name"], "primitives": []}],
            images=[],
            textures=[],
            samplers=[
                {"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}
            ],
            materials=[],
            bufferViews=[],
            accessors=[],
            buffers=[],
        )
        self.buf = bytearray()
        self.textures = {}
        self.ext = set()

    def view(self, data, target=None):
        self.buf += bytes((-len(self.buf)) % 4)
        v = {"buffer": 0, "byteOffset": len(self.buf), "byteLength": len(data)}
        if target:
            v["target"] = target
        self.buf += data
        self.doc["bufferViews"].append(v)
        return len(self.doc["bufferViews"]) - 1

    def field(self, values, kind):
        data = np.ascontiguousarray(values)
        idx = kind == "indices"
        fmt = data.dtype
        t = {
            "position": "VEC3",
            "normal": "VEC3",
            "UV": "VEC2",
            "UV1": "VEC2",
            "indices": "SCALAR",
            "tangent": "VEC4",
        }[kind]
        if kind == "normal":
            data = np.column_stack((data, np.zeros(len(data), dtype=data.dtype)))
        a = {
            "bufferView": self.view(data.tobytes(), 34963 if idx else 34962),
            "count": len(values),
            "componentType": {
                "<f4": 5126,
                "<u2": 5123,
                "<u4": 5125,
                "<i2": 5122,
                "|i1": 5120,
            }[fmt.str],
            "type": t,
        }
        if not idx and fmt.kind in "iu":
            a["normalized"] = True
        if kind == "normal":
            self.doc["bufferViews"][a["bufferView"]]["byteStride"] = 8
        if kind == "position":
            a.update(min=data.min(0).tolist(), max=data.max(0).tolist())
        self.doc["accessors"].append(a)
        return len(self.doc["accessors"]) - 1

    def texture(self, name, img, fmt="JPEG", quality=89):
        if name in self.textures:
            return self.textures[name]

        # Power-of-two mip chains on mobile GPUs. Thin pane joints are already
        # antialiased in the source maps before the first hardware mip level.
        def pot(x):
            f = 2 ** math.floor(math.log2(x))
            return min(1024, f * (2 if x / f > 1.58 else 1))

        target = (pot(img.width), pot(img.height))
        if img.size != target:
            img = img.resize(target, Image.Resampling.LANCZOS)
        stream = io.BytesIO()
        if fmt == "JPEG":
            img.save(stream, fmt, quality=quality, subsampling=0, optimize=True)
        else:
            img.save(stream, "PNG", optimize=True)
        self.doc["images"].append(
            {
                "name": name,
                "bufferView": self.view(stream.getvalue()),
                "mimeType": {"JPEG": "image/jpeg", "PNG": "image/png"}[fmt],
            }
        )
        t = len(self.doc["textures"])
        self.doc["textures"].append({"sampler": 0, "source": t})
        self.textures[name] = t
        return t

    def tex(self, idx, scale=None, uv=0):
        t = {"index": idx}
        if uv:
            t["texCoord"] = uv
        if scale is not None:
            self.ext.add("KHR_texture_transform")
            t["extensions"] = {
                "KHR_texture_transform": {"scale": [round(float(v), 6) for v in scale]}
            }
        return t

    def primitive(
        self, source_positions, source_normals, indices, new_uv, new_uv1, material
    ):
        # Split only corners that straddle the facade seam. Re-expanding the
        # output indices reconstructs the exact original independent triangles.
        idx = indices.ravel()
        n = len(idx)
        layout = [source_positions[idx], source_normals[idx]]
        if new_uv is not None:
            layout.append(new_uv.reshape(n, 2).astype("<f4"))
        if new_uv1 is not None:
            layout.append(new_uv1.reshape(n, 2).astype("<f4"))
        values, links = np.unique(
            np.concatenate(layout, axis=1), axis=0, return_inverse=True
        )
        self.ext.add("KHR_mesh_quantization")
        norm = unit(values[:, 3:6].astype(float))
        packed_n = np.rint(norm * 32767).astype("<i2")
        attrs = {
            "POSITION": self.field(values[:, :3], "position"),
            "NORMAL": self.field(packed_n, "normal"),
        }
        mat = self.doc["materials"][material]
        if new_uv is not None:
            uv = values[:, 6:8]
            lo = np.floor(uv.min(0))
            hi = np.ceil(uv.max(0))
            span = np.maximum(hi - lo, 1.0)
            coords = np.rint((uv - lo) / span * 65535).astype("<u2")
            attrs["TEXCOORD_0"] = self.field(coords, "UV")
            # Dequantise the small UV range inside the existing glTF texture
            # transforms. Positions stay in exact source float32 metres.
            for record in [
                mat.get("normalTexture"),
                mat.get("emissiveTexture"),
                mat["pbrMetallicRoughness"].get("baseColorTexture"),
                mat["pbrMetallicRoughness"].get("metallicRoughnessTexture"),
            ]:
                if not record or record.get("texCoord", 0) != 0:
                    continue
                ext = record.setdefault("extensions", {}).setdefault(
                    "KHR_texture_transform", {}
                )
                scale = np.array(ext.get("scale", [1.0, 1.0]))
                offset = np.array(ext.get("offset", [0.0, 0.0]))
                ext["scale"] = (scale * span).round(8).tolist()
                ext["offset"] = (offset + lo * scale).round(8).tolist()
                self.ext.add("KHR_texture_transform")
            if mat.get("normalTexture"):
                tang = build_tangents(
                    values[:, :3].astype(float),
                    norm,
                    uv.astype(float),
                    links.reshape(-1, 3),
                )
                attrs["TANGENT"] = self.field(
                    np.rint(tang * 127).astype("i1"), "tangent"
                )
        if new_uv1 is not None:
            attrs["TEXCOORD_1"] = self.field(
                np.rint(np.clip(values[:, 8:10], 0, 1) * 65535).astype("<u2"), "UV1"
            )
        self.doc["meshes"][0]["primitives"].append(
            {
                "attributes": attrs,
                "indices": self.field(
                    links.astype("<u2" if len(values) < 65536 else "<u4"), "indices"
                ),
                "material": material,
                "mode": 4,
            }
        )

    def bytes(self):
        self.buf += bytes((-len(self.buf)) % 4)
        self.doc["buffers"] = [{"byteLength": len(self.buf)}]
        if self.ext:
            self.doc["extensionsUsed"] = sorted(self.ext)
        self.doc["extensionsRequired"] = ["KHR_mesh_quantization"]
        j = serial(self.doc)
        j += b" " * ((-len(j)) % 4)
        return (
            struct.pack("<4sII", b"glTF", 2, 28 + len(self.buf) + len(j))
            + struct.pack("<I4s", len(j), b"JSON")
            + j
            + struct.pack("<I4s", len(self.buf), b"BIN\0")
            + self.buf
        )


def curtain_tile(style, tint):
    # Four real unitised panes in either direction. Texture derivatives deform
    # reflections by fractions of a degree across pressure-curved insulated glass.
    n = 192
    yy, xx = np.mgrid[:n, :n]
    nx = 4
    ny = 4
    u = (xx + 0.5) * nx / n
    v = (yy + 0.5) * ny / n
    i, j = u.astype(int), v.astype(int)
    u = u % 1
    v = v % 1
    xedge = np.minimum(u, 1 - u)
    yedge = np.minimum(v, 1 - v)
    seam = (xedge < 0.021) | (yedge < 0.020)
    sill = np.exp(-(((v - 0.93) / 0.034) ** 2))
    column = np.exp(-((xedge / (0.018 if style != "jin" else 0.031)) ** 2))
    frame = np.maximum(column, np.maximum(sill, np.exp(-((yedge / 0.023) ** 2))))
    mullion = np.clip(frame, 0, 1)
    spandrel = (v > 0.78) & (v < 0.93)
    if style == "sh-outer":
        spandrel = (v > 0.924) & (v < 0.96)
    glass = 0.992 + 0.013 * np.sin(i * 12.7 + j * 6.71) + 0.012 * np.cos(v * math.pi)
    grad = np.array(tint)[None, None, :] * glass[..., None]
    grad[spandrel] *= np.array([0.70, 0.73, 0.75])
    metal_col = {
        "jin": (170, 166, 151),
        "swfc": (150, 167, 177),
        "sh-outer": (139, 159, 163),
        "sh": (127, 145, 150),
        "bank": (167, 180, 184),
        "hall": (142, 148, 142),
    }.get(style, (148, 153, 151))
    result = grad * (1 - mullion[..., None]) + np.array(metal_col) * mullion[..., None]
    result[seam] *= 0.82
    if style == "jin":
        # Stainless-steel hollow sections mounted on the narrow vertical fins.
        secondary = np.exp(-(((np.abs(u - 0.5) - 0.022) / 0.015) ** 2))
        result = (
            result * (1 - secondary[..., None] * 0.35)
            + np.array(metal_col) * secondary[..., None] * 0.35
        )
    rough = {
        "jin": 0.20,
        "swfc": 0.115,
        "sh-outer": 0.118,
        "sh": 0.253,
        "bank": 0.158,
        "hall": 0.234,
    }.get(style, 0.18)
    r = rough + 0.038 * np.sin(i * 1.71 + j * 3.13) ** 2 + 0.17 * spandrel
    rm_r = r * (1 - mullion) + (0.32 + 0.035 * np.cos(i + j)) * mullion
    metallic = {
        "jin": 0.27,
        "swfc": 0.43,
        "sh-outer": 0.21,
        "sh": 0.10,
        "bank": 0.34,
        "hall": 0.18,
    }.get(style, 0.27)
    rm_b = metallic + (0.86 - metallic) * mullion
    aperture = (1 - mullion) * (1 - spandrel * 0.95)
    orm = np.stack((aperture, rm_r, rm_b), axis=-1) * 255
    bow = 0.011 if style in ("swfc", "sh-outer") else 0.014
    du = bow * np.sin(2 * math.pi * u) * np.sin(math.pi * v) + 0.002 * np.sin(
        i * 3.4 + j
    )
    dv = bow * 0.72 * np.sin(2 * math.pi * v) * np.sin(math.pi * u) + 0.002 * np.cos(
        i + j * 2.8
    )
    du += 0.10 * (
        np.exp(-(((u - 0.037) / 0.013) ** 2)) - np.exp(-(((u - 0.963) / 0.013) ** 2))
    )
    dv += 0.06 * (
        np.exp(-(((v - 0.045) / 0.017) ** 2)) - np.exp(-(((v - 0.91) / 0.023) ** 2))
    )
    normal = unit(np.stack((du, dv, np.ones_like(du)), axis=-1)) * 0.5 + 0.5
    return image(result), image(orm), image(normal * 255)


def office_lights(conf, inner=False):
    """One continuous whole-tower atlas. Tenants occupy adjacent offices."""
    rng = np.random.default_rng(conf["seed"] + (279 if inner else 0))
    cols, nf = conf["cols"], conf["floors"]
    style = conf["style"]
    # Ten pixels per bay, ten per floor. Keeping the luminous ceiling and
    # rear partitions legible matters more than bright individual pixels.
    bw, fh = 9, 10
    W, H = cols * bw, nf * fh
    out = Image.new("RGB", (W, H), (0, 0, 0))
    dr = ImageDraw.Draw(out)
    floors = np.arange(nf)
    lease = np.zeros((nf, cols), float)
    tints = np.zeros((nf, cols), int)
    temperatures = [
        np.array(v)
        for v in [(202, 197, 165), (173, 190, 182), (202, 185, 145), (151, 175, 187)]
    ]
    for row in floors:
        if row / nf > 0.93:
            continue
        hotel = (style == "swfc" and 0.75 < row / nf < 0.932) or (
            style == "jin" and 0.60 < row / nf < 0.92
        )
        corridors = 1 + int(rng.random() < (0.77 if hotel else 0.16))
        if rng.random() < (0.35 if hotel else 0.46):
            continue
        for _ in range(corridors):
            span = int(rng.integers(4, 13) if hotel else rng.integers(7, 25))
            tall = 1 if hotel else int(rng.choice([1, 1, 1, 2, 2, 3]))
            start = int(rng.integers(cols))
            tint = 2 if hotel else int(rng.choice([0, 0, 1, 1, 3]))
            power = rng.uniform(0.52, 0.90) if not hotel else rng.uniform(0.42, 0.72)
            for dz in range(tall):
                f = row + dz
                if f >= nf:
                    break
                for k in range(span):
                    if hotel and (k % 3 == 2 or rng.random() < 0.3):
                        continue
                    ix = (start + k) % cols
                    lease[f, ix] = power * rng.uniform(0.90, 1.07)
                    tints[f, ix] = tint
    if style == "sh":
        # Shared lobbies occur where the inner stacked cylinders change zone.
        boundaries = [0.100, 0.212, 0.340, 0.470, 0.595, 0.703, 0.791, 0.875]
        for f in [int(t * nf) for t in boundaries]:
            for ix in range(cols):
                arc = (ix / cols + 0.18 * f) % 1
                if 0.14 < arc < 0.46 or 0.69 < arc < 0.79:
                    lease[f, ix] = rng.uniform(0.45, 0.58)
                    tints[f, ix] = 0
    elif style == "swfc":
        for f, tint in [(int(nf * 0.813), 1), (int(nf * 0.968), 3)]:
            for i in range(cols):
                if (i // 13 + f) % 4 != 0:
                    lease[f, i] = 0.30
                    tints[f, i] = tint
    for row in floors:
        y = (nf - 1 - row) * fh
        for col in np.flatnonzero(lease[row]):
            x = col * bw
            t = tints[row, col]
            power = lease[row, col]
            tone = temperatures[t] * power
            # Interior ceiling, rear plane, desk line, blinds and edge column.
            dr.rectangle(
                (x + 1, y + 1, x + bw - 2, y + fh - 3), fill=color(tone * 0.61)
            )
            dr.line((x + 1, y + 2, x + bw - 2, y + 2), fill=color(tone * 1.05))
            dr.line((x + 2, y + 3, x + bw - 2, y + 3), fill=color(tone * 0.84))
            dr.line(
                (x + 1, y + fh - 3, x + bw - 2, y + fh - 3), fill=color(tone * 0.43)
            )
            if (col + row) % 6 == 1:
                dr.rectangle((x + 3, y + 3, x + 4, y + fh - 3), fill=color(tone * 0.31))
            if rng.random() < 0.31:
                by = int(rng.integers(2, 5))
                dr.rectangle(
                    (x + 1, y + 1, x + bw - 2, y + by), fill=color(tone * 0.35)
                )
            if row / nf > 0.97:
                dr.line((x + 1, y + 4, x + bw - 2, y + 4), fill=color(tone * 0.66))
    return out, round(float(np.count_nonzero(lease) / lease.size), 4)


def architectural_wash(office, style):
    a = np.asarray(office).astype(float)
    h, w = a.shape[:2]
    yy, xx = np.mgrid[:h, :w]
    u = (xx + 0.5) / w
    y = 1 - (yy + 0.5) / h
    if style == "jin":
        # Narrow grazing light catches fins closest to the eight setback axes.
        phase = (u * 8 + 0.5) % 1 - 0.5
        axes = sum(
            np.exp(-(((phase - s) / wd) ** 2)) * strength
            for s, wd, strength in [
                (0, 0.034, 1),
                (-0.137, 0.022, 0.50),
                (0.137, 0.022, 0.50),
                (-0.31, 0.019, 0.18),
                (0.31, 0.019, 0.18),
            ]
        )
        cuts = [
            0,
            0.169,
            0.287,
            0.420,
            0.53,
            0.621,
            0.697,
            0.758,
            0.811,
            0.855,
            0.894,
            0.926,
            0.952,
            0.978,
        ]
        since = y - np.take(
            cuts, np.clip(np.searchsorted(cuts, y, side="right") - 1, 0, len(cuts) - 1)
        )
        wash = (0.43 + 0.53 * np.exp(-since / 0.074)) * (
            0.83 + 0.13 * np.sin(u * 6 * math.pi)
        )
        glow = axes * wash * (0.64 + 0.38 * y)
        tint = np.array([139, 135, 115])
    elif style == "bank":
        # The project photographer's nighttime shot shows two soft white
        # pools on the lower shoulders and restrained silver-blue floor lines.
        z = (u + 0.04) % 1
        lobe = np.exp(-(((z - 0.26) / 0.054) ** 2)) + np.exp(
            -(((z - 0.72) / 0.049) ** 2)
        )
        fade = np.exp(-(((y - 0.18) / 0.18) ** 2))
        line = np.exp(-(((((1 - y) * 53 + 0.45) % 1 - 0.5) / 0.12) ** 2))
        glow = lobe * fade * 0.72 + line * (0.13 + 0.16 * lobe)
        tint = np.array([94, 113, 147])
    else:
        return office
    rgb = np.clip(np.sqrt(a * a + (glow[..., None] * tint) ** 2), 0, 255)
    return image(rgb)


def spiral_lights(c, w=768, h=640):
    yy, xx = np.mgrid[:h, :w]
    u = (xx + 0.5) / w
    y = 1 - (yy + 0.5) / h
    # UV meridians are registered to the rotating three-lobed exterior outline.
    signal = lambda at, width: np.exp(-(((((u - at + 0.5) % 1) - 0.5) / width) ** 2))
    fold = signal(0.011, 0.0045) * 0.97 + signal(0.021, 0.0019) * 0.42
    fold += signal(0.346, 0.0028) * 0.51 + signal(0.676, 0.0023) * 0.31
    hue = np.stack((0.63 + 0.08 * y, 0.85 + 0.03 * y, np.ones_like(y)), axis=-1)
    dots = 0.50 + 0.50 * (np.cos(xx * math.pi) * np.cos(yy * 0.89)) ** 2
    crown = np.clip((y - 0.947) / 0.033, 0, 1) * np.clip((1.004 - y) / 0.027, 0, 1)
    head = (
        (signal(0.085, 0.067) * 0.40 + signal(0.58, 0.055) * 0.30 + 0.09) * crown * dots
    )
    emit = (fold * (0.34 + 0.65 * y) + head) * 207
    return image(emit[..., None] * hue)


def outer_profile(tri, height, twist=False):
    # A measured perimeter unwrap gives planar walls continuous glazing
    # and lets the Shanghai Tower's construction joint follow its actual turn.
    levels = np.linspace(0.32, height - 0.55, 81)
    steps = 256
    angles = (np.arange(steps) + 0.5) * math.tau / steps - math.pi
    rays = np.stack((np.cos(angles), np.sin(angles)), axis=1)
    a = tri
    b = np.roll(tri, 1, axis=1)
    lo = np.min(a[..., 1], axis=1)
    hi = np.max(a[..., 1], axis=1)
    centers = []
    tables = []
    phases = []
    for level in levels:
        m = (lo < level) & (hi >= level)
        ta, tb = a[m], b[m]
        valid = (ta[..., 1] <= level) != (tb[..., 1] <= level)
        s, e = ta[valid], tb[valid]
        if len(s) > 2:
            xz = (
                s[:, [0, 2]]
                + (e - s)[:, [0, 2]]
                * ((level - s[:, 1]) / (e[:, 1] - s[:, 1]))[:, None]
            )
            hull = MultiPoint(xz).convex_hull
        else:
            hull = None
        if hull is None or hull.geom_type != "Polygon" or hull.area < 4:
            if centers:
                centers.append(centers[-1])
                tables.append(tables[-1])
                phases.append(phases[-1])
                continue
            raise ValueError("Building has no horizontal perimeter")
        center = np.array(hull.centroid.coords[0])
        ring = np.array(hull.exterior.coords[:-1]) - center
        theta = np.arctan2(ring[:, 1], ring[:, 0])
        order = np.argsort(theta)
        p = ring[order]
        theta = theta[order]
        p = np.concatenate([p[-1:], p, p[:1]])
        theta = np.r_[theta[-1] - math.tau, theta, theta[0] + math.tau]
        ind = np.searchsorted(theta, angles) - 1
        pa, pb = p[ind], p[ind + 1]
        vec = pb - pa
        cross = lambda x, v: x[:, 0] * v[:, 1] - x[:, 1] * v[:, 0]
        t = -cross(pa, rays) / cross(vec, rays)
        r = pa + np.clip(t, 0, 1)[:, None] * vec
        radius = np.linalg.norm(r, axis=1)
        e2 = np.linalg.norm(np.roll(r, -1, axis=0) - r, axis=1)
        perimeter = np.r_[0.0, np.cumsum(e2[:-1])] / sum(e2)
        phase = (
            np.angle(np.sum((radius - radius.mean()) * np.exp(3j * angles))) / 3
            if twist
            else 0.0
        )
        centers.append(center)
        tables.append(perimeter)
        phases.append(phase)
    centers = np.asarray(centers)
    tables = np.asarray(tables)
    phases = np.unwrap(np.asarray(phases) * 3) / 3
    if twist:
        # The final open crown has a very narrow section. Continue the established
        # underlying rotation instead of mistaking a crown edge for a whole floor.
        curve = np.interp(levels, [levels[0], levels[-1]], [0.0, 1.0])
        good = (curve > 0.05) & (curve < 0.92)
        slope, offset = np.polyfit(levels[good], phases[good], 1)
        raw = phases.copy()
        phases = np.where(
            good, 0.83 * raw + 0.17 * (offset + slope * levels), offset + slope * levels
        )

    def main_u(pos):
        shape = pos.shape[:-1]
        points = pos.reshape(-1, 3)
        h = points[:, 1]
        layer = np.interp(h, levels, np.arange(len(levels)))
        i = np.minimum(layer.astype(int), len(levels) - 2)
        t = layer - i
        c = centers[i] * (1 - t[:, None]) + centers[i + 1] * t[:, None]
        theta = np.arctan2(points[:, 2] - c[:, 1], points[:, 0] - c[:, 0])

        def look(k, th):
            x = ((th + math.pi) / math.tau * steps - 0.5) % steps
            j = np.floor(x).astype(int)
            f = x - j
            u = tables[k, j]
            v = tables[k, (j + 1) % steps]
            return u + ((v - u + 0.5) % 1 - 0.5) * f

        vals = []
        for k in (i, i + 1):
            o = look(k, phases[k] if twist else np.full(len(k), -math.pi / 2))
            vals.append((look(k, theta) - o) % 1)
        u = vals[0] + ((vals[1] - vals[0] + 0.5) % 1 - 0.5) * t
        return (u % 1).reshape(shape)

    rotation = round(float(np.degrees(phases[-1] - phases[0])), 2) if twist else 0.0
    return main_u, rotation


def unwrap(u):
    return u[:, :1] + ((u - u[:, :1] + 0.5) % 1 - 0.5)


def block_uv(tri, norm, width=5.0, height=6.0):
    # Metre-spaced UVs for originally untextured cladding and structural surfaces.
    face = norm.mean(axis=1)
    n = unit(face)
    tang = unit(np.column_stack((n[:, 2], np.zeros(len(n)), -n[:, 0])))
    u = np.sum(tri * tang[:, None, :], axis=-1) / width
    v = 1 - tri[..., 1] / height
    top = np.abs(n[:, 1]) > 0.75
    u[top] = tri[top, :, 0] / width
    v[top] = tri[top, :, 2] / height
    return np.stack((u, v), axis=-1)


def solid_tile(kind):
    n = 96
    y, x = np.mgrid[:n, :n]
    rng = np.random.default_rng(356)
    noise = rng.normal(0, 0.93, (n, n))
    if kind == "concrete":
        coarse = np.asarray(
            Image.fromarray(rng.integers(82, 170, (12, 12), dtype="uint8")).resize(
                (n, n), Image.Resampling.BICUBIC
            )
        )
        v = 186 + 1.65 * noise + (coarse - 125.0) * 0.067
        form = np.minimum(x, n - x) < 1
        joint = np.minimum(y, n - y) < 1
        v -= form * 11 + joint * 7
        stain = 2.9 * np.exp(-(((x - 13.0) / 4.5) ** 2)) * np.exp(-y / 59.0)
        v -= stain
        return image(np.dstack((v + 4, v + 3, v)))
    if kind == "zinc":
        seam = np.maximum(
            np.exp(-(((x % 24 - 0.8) / 0.84) ** 2)),
            0.18 * np.exp(-(((y - 53) / 1.2) ** 2)),
        )
        v = 154 + noise * 0.8 + seam * 27
        return image(np.dstack((v - 8, v - 2, v)))
    if kind == "stone":
        v = (
            187
            + noise * 2.0
            - 11 * ((x == 0) | ((y % 48) == 0))
            + 0.7 * np.sin((x + y) * 0.17)
        )
        return image(np.dstack((v + 5, v + 3, v - 3)))
    v = 173 + 0.8 * noise + 1.8 * np.cos(x * 3.7)
    return image(np.dstack((v, v + 1, v + 1)))


def pearl_layers():
    w, h = 768, 384
    c = Image.new("RGB", (w, h), (138, 96, 116))
    e = Image.new("RGB", (w, h), (17, 6, 13))
    mat = Image.new("RGB", (w, h), (200, 54, 108))
    nrm = Image.new("RGB", (w, h), (128, 128, 255))
    dc, de, dm, dn = [ImageDraw.Draw(im) for im in (c, e, mat, nrm)]
    rng = np.random.default_rng(4117)
    cols, rows = 38, 21
    bw = w / cols
    bh = h / rows
    for j in range(rows):
        for i in range(-1, cols + 1):
            x = (i + (j % 2) * 0.5) * bw
            y = j * bh
            a = (x, y)
            b = (x + bw, y)
            d = (x + bw * 0.5, y + bh)
            f = (x - bw * 0.5, y + bh)
            t = j / rows
            for indir, pts in enumerate(((a, b, d), (a, d, f))):
                cool = rng.random() > 0.72
                hue = np.array([162, 119, 140] if not cool else [162, 153, 168])
                hue += np.array([15, -2, 1]) * indir
                k = 0.94 + 0.08 * rng.random()
                dc.polygon(pts, fill=color(hue * k), outline=(124, 113, 127))
                sparkle = np.clip(
                    0.28
                    + 0.39 * (1 - t)
                    + 0.16 * np.cos((i / cols + 0.04) * math.tau)
                    + 0.10 * rng.random(),
                    0.13,
                    0.85,
                )
                emit = np.array([175, 65, 125]) * sparkle
                if cool:
                    emit = emit * 0.54 + np.array([18, 17, 23])
                de.polygon(pts, fill=color(emit), outline=color(emit * 0.54))
                dm.polygon(
                    pts,
                    fill=(
                        245,
                        int(37 + 15 * rng.random()),
                        int(100 + 38 * rng.random()),
                    ),
                    outline=(50, 109, 169),
                )
                dn.polygon(
                    pts,
                    fill=(
                        int(128 + rng.uniform(-2.7, 2.7)),
                        int(128 + rng.uniform(-2.7, 2.7)),
                        255,
                    ),
                    outline=(128, 128, 254),
                )
    for lo, hi in [(0.444, 0.460), (0.544, 0.559)]:
        y0, y1 = round(h * lo), round(h * hi)
        for q in range(72):
            x0 = round(q * w / 72)
            x1 = round((q + 1) * w / 72)
            dc.rectangle((x0, y0, x1, y1), fill=(65, 78, 89), outline=(153, 151, 152))
            de.rectangle(
                (x0, y0, x1, y1),
                fill=color(np.array([153, 131, 114]) * (0.41 if q % 9 < 4 else 0.14)),
                outline=(8, 9, 10),
            )
    return c, e, mat, nrm


def globe_layers(original):
    im = original.resize((768, 384), Image.Resampling.LANCZOS)
    raw = np.asarray(im).astype(float)
    mask = image(
        np.clip((raw[..., 0] / np.maximum(1, raw[..., 2]) - 0.63) / 0.22, 0, 1) * 255
    )
    mask = np.asarray(mask.filter(ImageFilter.MedianFilter(5))) / 255.0
    h, w = mask.shape
    yy, xx = np.mgrid[:h, :w]
    p = (xx + 0.5) / w
    q = (yy + 0.5) / h
    seam = np.maximum(
        np.exp(-(((((p * 72 + 0.5) % 1) - 0.5) / 0.070) ** 2)),
        np.exp(-(((((q * 36 + 0.5) % 1) - 0.5) / 0.065) ** 2)),
    )
    major = np.maximum(
        np.exp(-(((((p * 18 + 0.5) % 1) - 0.5) / 0.022) ** 2)),
        np.exp(-(((((q * 9 + 0.5) % 1) - 0.5) / 0.018) ** 2)),
    )
    tint = (
        np.array([61, 105, 123]) * (1 - mask[..., None])
        + np.array([132, 161, 151]) * mask[..., None]
    )
    a = (
        tint * (1 - seam[..., None] * 0.38)
        + np.array([164, 175, 170]) * seam[..., None] * 0.38
    )
    a = (
        a * (1 - major[..., None] * 0.72)
        + np.array([170, 180, 175]) * major[..., None] * 0.72
    )
    light = 0.33 + 0.32 * np.sin(q * math.pi) ** 2 + 0.09 * np.cos(p * math.tau)
    e = (
        np.array([21, 48, 66]) * (1 - mask[..., None])
        + np.array([67, 105, 91]) * mask[..., None]
    ) * light[..., None]
    e *= 1 - seam[..., None] * 0.66
    r = 0.17 + 0.10 * mask + 0.16 * seam
    return (
        image(a),
        image(e),
        image(np.stack((1 - seam, r, 0.32 + 0.47 * seam), axis=-1) * 255),
    )


def structural_wash(style):
    h, w = 192, 80
    yy, xx = np.mgrid[:h, :w]
    t = (xx + 0.5) / w
    y = 1 - (yy + 0.5) / h
    if style == "pearl-concrete":
        red = np.array([132, 74, 123])
        warm = np.array([142, 132, 122])
        mix = np.clip(
            0.08
            + 0.35 * np.exp(-(((y - 0.10) / 0.12) ** 2))
            + 0.24 * np.exp(-(((y - 0.315) / 0.056) ** 2)),
            0,
            1,
        )
        rgb = (red * (1 - mix[..., None]) + warm * mix[..., None]) * (
            0.14 + 1.04 * t[..., None] ** 1.45
        )
    elif style == "pearl-mast":
        rgb = np.array([151, 134, 136])[None, None, :] * (0.09 + 0.43 * t[..., None])
        rgb = (
            rgb
            + np.array([107, 30, 25]) * np.exp(-(((y - 0.983) / 0.008) ** 2))[..., None]
        )
    elif style == "jin-cap":
        tint = (
            np.array([147, 132, 99]) * (1 - y[..., None])
            + np.array([196, 182, 145]) * y[..., None]
        )
        crown = np.clip((y - 0.898) / 0.078, 0, 1) ** 1.3
        rgb = (
            tint * ((0.19 + 0.74 * t) * (0.58 + 0.58 * y**2) + 0.69 * crown)[..., None]
        )
    elif style == "swfc-portal":
        rgb = np.array([88, 154, 183]) * (0.13 + 0.88 * t[..., None] ** 1.12)
    elif style == "sh-crown":
        rgb = np.array([80, 131, 154]) * (0.10 + 0.43 * t[..., None] ** 2)
    else:
        rgb = np.array([149, 156, 169]) * (0.055 + 0.30 * t[..., None] ** 1.23)
    return image(rgb)


def retail_layers(style):
    """Facade sections share galleries across multiple bays and keep opaque piers."""
    rng = np.random.default_rng(
        {"terra": 617, "blue": 742, "bronze": 849, "bankhall": 71, "conhall": 288}[
            style
        ]
    )
    w, h = 640, 416
    cols = 16
    rows = 8
    bw = w // cols
    fh = h // rows
    solid = np.array(
        {
            "terra": (154, 97, 78),
            "blue": (91, 124, 139),
            "bronze": (156, 140, 115),
            "bankhall": (149, 154, 153),
            "conhall": (189, 186, 173),
        }[style]
    )
    a, e, o, n = [
        Image.new("RGB", (w, h), c)
        for c in [color(solid), (0, 0, 0), (0, 144, 23), (128, 128, 255)]
    ]
    ac, em, rm, nm = map(ImageDraw.Draw, (a, e, o, n))
    for j in range(rows):
        y = j * fh
        ground = j >= rows - 2
        suite = 0
        # A long metallic clerestory sits over actual horizontal galleries.
        for course in range(4):
            cy = y + course * 13
            for i in range(0, cols, 2):
                x = (i - (course % 2)) * bw
                c = solid * rng.uniform(0.974, 1.025)
                ac.rectangle((x, cy, x + 2 * bw - 1, cy + 12), fill=color(c))
                if style in ("terra", "bronze", "conhall"):
                    ac.line((x, cy, x + 2 * bw - 1, cy), fill=color(c * 0.86))
                    ac.line((x, cy, x, cy + 12), fill=color(c * 0.91))
        while suite < cols:
            span = int(min(cols - suite, rng.integers(2, 6)))
            islit = rng.random() < (0.78 if ground else 0.39)
            light = np.array(
                [(194, 170, 129), (180, 172, 146), (152, 173, 172), (190, 156, 119)][
                    rng.choice(4)
                ]
            )
            ceiling = (
                light * rng.uniform(0.73, 0.98) if islit else np.array([9, 12, 14])
            )
            for col in range(suite, suite + span):
                x = col * bw
                if (
                    style == "terra"
                    and not ground
                    and (col + 2 * j) % 13 in (0, 1, 2, 3)
                ):
                    continue
                inset = 1 if style in ("blue", "bankhall") else 3
                top = 3 if style in ("blue", "bankhall") else (7 if ground else 13)
                bottom = fh - (4 if style in ("blue", "bankhall") else 9)
                x0, x1 = x + inset, x + bw - inset - 1
                y0, y1 = y + top, y + bottom
                ac.rectangle((x0, y0, x1, y1), fill=(84, 107, 111))
                rm.rectangle((x0, y0, x1, y1), fill=(250, 43, 75))
                em.rectangle(
                    (x0, y0, x1, y1), fill=color(ceiling * (0.36 if islit else 0.08))
                )
                if islit:
                    # The ceiling recedes from the front edge and ends behind a return.
                    ac.polygon(
                        [
                            (x0 + 1, y0 + 1),
                            (x1 - 1, y0 + 1),
                            (x1 - 3, y0 + 9),
                            (x0 + 5, y0 + 9),
                        ],
                        fill=color(ceiling * 0.73),
                    )
                    em.polygon(
                        [
                            (x0 + 1, y0 + 1),
                            (x1 - 1, y0 + 1),
                            (x1 - 4, y0 + 8),
                            (x0 + 5, y0 + 8),
                        ],
                        fill=color(ceiling * 0.72),
                    )
                    for depth in [3, 5]:
                        em.line(
                            (x0 + 6 + depth, y0 + depth, x1 - 3 - depth, y0 + depth),
                            fill=color(ceiling * (1 if depth == 3 else 0.85)),
                        )
                    if ground or style == "bronze":
                        for k in range(3):
                            sx = int(x0 + 4 + k * (bw - 8) / 3)
                            hei = int(rng.integers(4, max(6, (bottom - top) // 2)))
                            ac.rectangle(
                                (sx, y1 - hei, sx + int(rng.integers(3, 7)), y1 - 2),
                                fill=color(ceiling * rng.uniform(0.36, 0.65)),
                            )
                            em.rectangle(
                                (sx, y1 - hei, sx + 3, y1 - 2),
                                fill=color(ceiling * rng.uniform(0.19, 0.38)),
                            )
                    if col == suite:
                        ac.rectangle(
                            (x0 + 2, y0 + 9, x0 + 5, y1 - 2), fill=color(ceiling * 0.48)
                        )
                        em.rectangle(
                            (x0 + 2, y0 + 9, x0 + 5, y1 - 2), fill=color(ceiling * 0.23)
                        )
                # Mullions and the zone of horizontal transoms interrupt the light.
                divs = [x0, (x0 + x1) // 2, x1] if style != "conhall" else [x0, x1]
                for sx in divs:
                    ac.line((sx, y0, sx, y1), fill=(108, 117, 116))
                    em.line((sx, y0, sx, y1), fill=(3, 4, 4))
                    rm.line((sx, y0, sx, y1), fill=(0, 92, 191))
                    nm.line((sx, y0, sx, y1), fill=(139, 128, 255))
                cy = y0 + round((y1 - y0) * 0.7)
                ac.line((x0, cy, x1, cy), fill=(93, 104, 105))
                em.line((x0, cy, x1, cy), fill=(3, 4, 5))
                rm.line((x0, cy, x1, cy), fill=(0, 91, 175))
            suite += span
        ac.line((0, y + fh - 3, w, y + fh - 3), fill=color(solid * 1.13), width=2)
        ac.line((0, y + fh - 1, w, y + fh - 1), fill=color(solid * 0.69))
        if style in ("bronze", "terra"):
            em.line(
                (0, y + fh - 4, w, y + fh - 4),
                fill=(35, 25, 17) if style == "bronze" else (24, 18, 15),
            )
    return a, e, o, n


def pbr(
    name,
    slug,
    role,
    color0=(255, 255, 255),
    emit=(0, 0, 0),
    metal=0.12,
    rough=0.46,
    depth=0.0,
    **extra,
):
    return {
        "name": name,
        "doubleSided": True,
        "pbrMetallicRoughness": {
            "metallicFactor": metal,
            "roughnessFactor": rough,
            "baseColorFactor": [*as_linear(color0), 1.0],
        },
        "emissiveFactor": list(emit),
        "extras": {
            "lujiazui": {
                "role": role,
                "landmark": slug,
                "interiorDepthM": depth,
                **extra,
            }
        },
    }


def register_tile(wr, block, style, conf, scale, normalScale=0.77):
    a, r, n = curtain_tile(style, conf)
    tex = wr.texture(style + " — unitised glass, seams and caps", a)
    orm = wr.texture(style + " — aperture, roughness, metal", r, "PNG")
    norm = wr.texture(style + " — insulated glass curvature", n, "PNG")
    block["pbrMetallicRoughness"].update(
        baseColorTexture=wr.tex(tex, scale),
        metallicFactor=1.0,
        roughnessFactor=1.0,
        metallicRoughnessTexture=wr.tex(orm, scale),
    )
    block["normalTexture"] = {**wr.tex(norm, scale), "scale": normalScale}
    wr.ext.update(["KHR_materials_ior", "KHR_materials_specular"])
    block["extensions"] = {
        "KHR_materials_ior": {"ior": 1.53},
        "KHR_materials_specular": {
            "specularFactor": 1.0,
            "specularColorFactor": [0.97, 0.985, 1.0],
        },
    }
    return block


def glaze(wr, slug, conf, mat, drawcount):
    style = conf["style"]
    outer = style == "sh" and mat == 0
    inner = style == "sh" and mat == 1
    role = "outer-glass" if outer else "inner-glass" if inner else "curtain-glass"
    if inner:
        style = "sh"
    names = {
        "sh-outer": "Laminated spiral exterior",
        "sh": "Glazing to occupied inner cylinder",
        "jin": "Unitised glass between stainless fins",
        "swfc": "Silver-coated mirror glass",
        "bank": "Silver-blue oval curtain wall",
    }
    key = "sh-outer" if outer else style
    depth = 0.0 if outer else (0.49 if inner else 0.70)
    block = pbr(
        names[key] + (" · return" if mat == 1 and not inner else ""),
        slug,
        role,
        depth=depth,
        photoEstimated=True,
    )
    tile = (conf["cols"] / 4, conf["floors"] / 4)
    col = (107, 132, 139) if outer else conf["color"]
    register_tile(wr, block, key, col, tile, 0.86 if not outer else 0.53)
    if outer:
        e = spiral_lights(conf)
        occ = 0.0
        block["alphaMode"] = "BLEND"
        block["pbrMetallicRoughness"]["baseColorFactor"][3] = 0.53
        block["extras"]["lujiazui"].update(frontGlassAlpha=0.53)
    else:
        e, occ = office_lights(conf, inner)
        e = architectural_wash(e, style)
        if mat == 1 and not inner:
            block["pbrMetallicRoughness"]["baseColorFactor"][:3] = [0.90, 0.94, 0.98]
    label = (
        "Outer crease and crown"
        if outer
        else "Evening tenant suites and floor lighting"
    )
    block["emissiveTexture"] = wr.tex(wr.texture(label, e, quality=88))
    block["emissiveFactor"] = [0.72, 0.81, 0.90] if outer else [0.88, 0.88, 0.85]
    if mat == 1 and not inner:
        block["emissiveFactor"] = [0.73, 0.77, 0.79]
    block["extras"]["lujiazui"]["occupiedBayFraction"] = occ
    return block


def hardware(
    wr,
    slug,
    role,
    label,
    body,
    tint=(0, 0, 0),
    rough=0.39,
    metal=0.67,
    tile=None,
    wash=None,
):
    block = pbr(label, slug, role, body, tint, metal, rough)
    if tile:
        tex = wr.texture(
            tile + " — measured surface joints", solid_tile(tile), quality=87
        )
        block["pbrMetallicRoughness"]["baseColorTexture"] = wr.tex(tex)
    if wash:
        ramp = wr.texture(
            wash + " — architectural light falloff", structural_wash(wash)
        )
        block["emissiveTexture"] = wr.tex(ramp, uv=1)
        block["emissiveFactor"] = [0.82, 0.82, 0.82]
        block["extras"]["lujiazui"]["washStyle"] = wash
    return block


def mall_or_hall(wr, slug, style):
    names = {
        "terra": "Terracotta piers and recessed shop windows",
        "blue": "Blue curtain wall above glazed shopfronts",
        "bronze": "Bronze bands and warm galleries",
        "bankhall": "Curved illuminated banking hall",
        "conhall": "Pale stone arcade and intermittent glass bays",
    }
    b = pbr(
        names[style],
        slug,
        "retail-glass" if slug == "super-brand-mall" else "arcade-glass",
        emit=(0.83, 0.81, 0.76),
        depth=0.95 if style in ("conhall", "bankhall") else 1.22,
    )
    a, e, r, n = retail_layers(style)
    card = b["pbrMetallicRoughness"]
    card.update(
        baseColorTexture=wr.tex(
            wr.texture(style + " — installed facade and recessed rooms", a, quality=86)
        ),
        metallicFactor=1,
        roughnessFactor=1,
        metallicRoughnessTexture=wr.tex(
            wr.texture(
                style + " — glazed area, roughness and metal", r.reduce(2), "PNG"
            )
        ),
    )
    b["emissiveTexture"] = wr.tex(
        wr.texture(style + " — local shop lighting", e, quality=87)
    )
    b["normalTexture"] = {
        **wr.tex(wr.texture(style + " — street-level frames", n.reduce(2), "PNG")),
        "scale": 0.8,
    }
    return b


def make_materials(wr, source, body, entry):
    slug = entry["id"]

    def hard(role, name, c, **kw):
        return hardware(wr, slug, role, name, c, **kw)

    if slug in ("jin-mao", "shanghai-tower", "world-financial-center"):
        mats = [
            glaze(wr, slug, BUILD[slug], i, len(source["meshes"][0]["primitives"]))
            for i in range(2)
        ]
        if slug == "jin-mao":
            mats.extend(
                [
                    hard(
                        "metal-rib",
                        "Gartner aluminium fins and stainless profiles",
                        (192, 185, 166),
                        metal=0.83,
                        rough=0.29,
                        tile="metal",
                        wash="jin-cap",
                    ),
                    hard(
                        "lit-setback",
                        "Floodlit aluminium terrace caps and crown",
                        (203, 196, 176),
                        metal=0.74,
                        rough=0.28,
                        tile="metal",
                        wash="jin-cap",
                    ),
                ]
            )
        elif slug == "shanghai-tower":
            mats.extend(
                [
                    hard(
                        "spiral-frame",
                        "Brushed spiral frame and floor returns",
                        (137, 157, 162),
                        metal=0.72,
                        rough=0.32,
                        tint=(0.007, 0.011, 0.014),
                    ),
                    hard(
                        "crown-frame",
                        "Open crown, pale structural steel",
                        (162, 178, 179),
                        metal=0.81,
                        rough=0.26,
                        wash="sh-crown",
                    ),
                ]
            )
        else:
            mats.extend(
                [
                    hard(
                        "metal-return",
                        "Silver unitised spandrel and facet joint",
                        (153, 167, 176),
                        metal=0.80,
                        rough=0.235,
                        tile="metal",
                    ),
                    hard(
                        "aperture",
                        "Portals, observation-bridge soffit and cool edge",
                        (155, 175, 185),
                        metal=0.75,
                        rough=0.215,
                        tile="metal",
                        wash="swfc-portal",
                    ),
                ]
            )
    elif slug == "oriental-pearl":
        a, e, r, n = pearl_layers()
        b = pbr(
            "Mirrored rose triangular panels",
            slug,
            "pearl-glass",
            emit=(0.84, 0.82, 0.84),
        )
        b["pbrMetallicRoughness"].update(
            baseColorTexture=wr.tex(wr.texture("Rose and silver triangular glass", a)),
            metallicRoughnessTexture=wr.tex(
                wr.texture("Spherical panel silvering", r.reduce(2), "PNG")
            ),
            metallicFactor=1.0,
            roughnessFactor=1.0,
        )
        b["emissiveTexture"] = wr.tex(
            wr.texture("Restrained evening sphere illumination", e)
        )
        b["normalTexture"] = {
            **wr.tex(
                wr.texture("Laminated triangular facet normals", n.reduce(2), "PNG")
            ),
            "scale": 0.75,
        }
        mats = [
            b,
            hard(
                "capsule",
                "Suspended smaller rose pods",
                (143, 90, 120),
                metal=0.40,
                rough=0.23,
                tint=(0.055, 0.012, 0.035),
            ),
            hard(
                "concrete",
                "Silver-grey load-bearing concrete",
                (237, 238, 234),
                metal=0.015,
                rough=0.77,
                tile="concrete",
                wash="pearl-concrete",
            ),
            hard(
                "observation-ring",
                "Glazed observation belt and satin framing",
                (144, 149, 154),
                metal=0.66,
                rough=0.26,
                tile="metal",
            ),
            hard(
                "deck-edge",
                "Softly lit observation-deck fascia",
                (174, 137, 133),
                metal=0.45,
                rough=0.30,
                tint=(0.14, 0.069, 0.091),
            ),
            hard(
                "antenna",
                "Pale antenna and aviation marking",
                (207, 213, 212),
                metal=0.55,
                rough=0.29,
                tile="metal",
                wash="pearl-mast",
            ),
        ]
    elif slug == "convention-center":
        raw = source_bitmap(
            source,
            body,
            source["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"]["index"],
        )
        a, e, r = globe_layers(raw)
        b = pbr(
            "Atlas continents on reflective cobalt and jade glass",
            slug,
            "globe-glass",
            emit=(0.76, 0.86, 0.89),
        )
        b["pbrMetallicRoughness"].update(
            baseColorTexture=wr.tex(
                wr.texture("Natural Earth globe with true continent registration", a)
            ),
            metallicRoughnessTexture=wr.tex(
                wr.texture("Laminated globe panels and steel grid", r.reduce(2), "PNG")
            ),
            metallicFactor=1.0,
            roughnessFactor=1.0,
        )
        b["emissiveTexture"] = wr.tex(
            wr.texture("Evening oceans and restrained continent fill", e)
        )
        mats = [
            b,
            mall_or_hall(wr, slug, "conhall"),
            hard(
                "zinc-roof",
                "Standing-seam zinc crescent",
                (185, 190, 184),
                metal=0.61,
                rough=0.46,
                tile="zinc",
            ),
            hard(
                "limestone",
                "Pale granite and limestone podium",
                (248, 244, 227),
                metal=0.035,
                rough=0.64,
                tile="stone",
                tint=(0.015, 0.012, 0.009),
            ),
            hard(
                "globe-grid",
                "Satin globe meridians",
                (176, 186, 185),
                metal=0.83,
                rough=0.265,
                tint=(0.016, 0.020, 0.019),
            ),
        ]
    elif slug == "bank-of-china":
        b = pbr(
            "Nikken elliptical fluted lantern",
            slug,
            "lantern",
            emit=(0.86, 0.80, 0.66),
            rough=0.34,
            metal=0.51,
        )
        W, H = 256, 96
        y, x = np.mgrid[:H, :W]
        u = (x + 0.5) / W
        v = (y + 0.5) / H
        flute = 0.2 + 0.8 * np.sin((u * 16 % 1) * math.pi) ** 0.80
        vert = 0.49 + 0.46 * np.sin(np.clip(v + 0.06, 0, 1) * math.pi)
        gold = np.array([157, 149, 126]) * ((0.59 + 0.40 * flute)[..., None])
        lamps = np.array([204, 174, 128]) * (flute * vert)[..., None]
        b["pbrMetallicRoughness"]["baseColorTexture"] = wr.tex(
            wr.texture("Brushed lantern flutes", image(gold))
        )
        b["emissiveTexture"] = wr.tex(
            wr.texture("Warm top lantern and dark flutes", image(lamps))
        )
        mats = [
            glaze(wr, slug, BUILD[slug], 0, 5),
            mall_or_hall(wr, slug, "bankhall"),
            b,
            hard(
                "zinc-roof",
                "Setback roof in zinc",
                (163, 176, 180),
                metal=0.57,
                rough=0.38,
                tile="zinc",
            ),
            hard(
                "spire",
                "Polished aluminium and spire",
                (180, 190, 198),
                metal=0.81,
                rough=0.24,
                tile="metal",
                tint=(0.019, 0.024, 0.030),
            ),
        ]
    else:
        mats = [mall_or_hall(wr, slug, key) for key in ["terra", "blue", "bronze"]]
        mats.extend(
            [
                hard(
                    "zinc-roof",
                    "Warm grey standing-seam roofs",
                    (180, 183, 175),
                    metal=0.53,
                    rough=0.49,
                    tile="zinc",
                ),
                hard(
                    "bronze-cap",
                    "Brushed bronze terrace caps",
                    (189, 161, 118),
                    metal=0.73,
                    rough=0.34,
                    tile="metal",
                    tint=(0.014, 0.009, 0.006),
                ),
                hard(
                    "granite",
                    "Entrance colonnade in granite and steel",
                    (220, 214, 198),
                    metal=0.12,
                    rough=0.55,
                    tile="stone",
                    tint=(0.014, 0.012, 0.008),
                ),
            ]
        )
        for mid in [6, 7]:
            sm = source["materials"][mid]
            b = pbr(
                sm["name"],
                slug,
                "sign",
                emit=(0.79, 0.77, 0.70),
                metal=0.31,
                rough=0.34,
            )
            positions = [
                ("baseColorTexture", sm["pbrMetallicRoughness"]["baseColorTexture"]),
                ("emissiveTexture", sm["emissiveTexture"]),
            ]
            for key, ref in positions:
                im = source_bitmap(source, body, ref["index"])
                t = wr.tex(
                    wr.texture(
                        (
                            "Existing bilingual lettering "
                            if mid == 6
                            else "Existing brass medallion "
                        )
                        + key,
                        im,
                        quality=93,
                    )
                )
                if key == "baseColorTexture":
                    b["pbrMetallicRoughness"][key] = t
                else:
                    b[key] = t
            mats.append(b)
    return mats


def light_uv(style, tri, norm, height):
    y = tri[..., 1] / height
    if style == "pearl-concrete":
        # Warm/cool white concrete grazers on the lower legs and rose spill under
        # the two observation structures. Path lengths are in real local metres.
        energy = np.full_like(y, 0.10)
        for x, h, z, strength, radius in [
            (-48, 4, -15, 0.88, 101),
            (38, 4, -24, 0.72, 90),
            (24, 5, 43, 0.91, 89),
            (0, 88, 0, 0.43, 35),
            (0, 258, 0, 0.51, 42),
            (0, 340, 0, 0.28, 28),
        ]:
            ray = np.array([x, h, z]) - tri
            distance = np.linalg.norm(ray, axis=-1)
            facing = np.abs(np.sum(unit(ray) * norm, axis=-1))
            energy += strength * facing**1.5 / (1 + (distance / radius) ** 2)
        x = np.clip(energy, 0, 1)
    elif style == "jin-cap":
        n = np.abs(norm[..., 1])
        r = np.hypot(tri[..., 0], tri[..., 2])
        # Vertical returns and the raised cap above each terrace catch the
        # concentrated floodlight. Broad horizontal flat roofs stay darker.
        x = np.clip(
            0.28
            + 0.42 * (1 - n)
            + 0.25 * np.clip((r - 5) / 19, 0, 1)
            + 0.14 * np.cos(np.arctan2(tri[..., 2], tri[..., 0]) * 8),
            0,
            1,
        )
    elif style == "swfc-portal":
        # Vertical soffits and the lower surface of the sky walk take the
        # strongest edge light. Large facade panels use other material IDs.
        x = np.clip(
            0.41
            + 0.45 * np.abs(norm[..., 0] * 0.65 - norm[..., 2] * 0.76)
            + 0.09 * (norm[..., 1] < -0.3),
            0,
            1,
        )
    else:
        x = np.clip(
            0.31 + 0.47 * np.abs(norm[..., 0] * 0.84 + norm[..., 2] * 0.54), 0, 1
        )
    return np.stack((0.005 + 0.99 * x, 1 - np.clip(y, 0.001, 0.999)), axis=-1)


def source_input(args):
    if args.source:
        get = lambda filename: (args.source / filename).read_bytes()
    else:

        def get(filename):
            return subprocess.check_output(
                [
                    "git",
                    "-C",
                    str(args.repo),
                    "show",
                    f"{SOURCE_REVISION}:{DATA_PATH}/{filename}",
                ]
            )

    return get


def jin_fins(prims):
    """Narrow paired external metal fins sampled on the calibrated setbacks."""
    tris = np.concatenate([p[ix] for _, p, _, ix, _ in prims])
    normals = unit(np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0]))
    ctr = tris.mean(1)
    area = np.linalg.norm(
        np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0]), axis=1
    )
    valid = (ctr[:, 1] < 190) & (ctr[:, 1] > 20) & (np.abs(normals[:, 1]) < 0.12)
    angle = np.arctan2(normals[valid, 2], normals[valid, 0])
    direction = np.angle(np.sum(area[valid] * np.exp(8j * angle))) / 8
    top = tris.max(axis=(0, 1))
    bottom = tris.min(axis=(0, 1))
    # Pair coarse structural frames with thin projecting fins. Intersect true
    # triangle cross-sections, so each strip ends or steps back with its host bay.
    y_values = np.unique(np.r_[np.linspace(6, 385, 94), tris[..., 1].ravel().round(1)])
    y_values = y_values[(y_values >= 6) & (y_values <= 385)]
    keep = [y_values[0]]
    for y in y_values[1:]:
        if y - keep[-1] >= 0.70:
            keep.append(y)
    y_values = np.asarray(keep)
    heights_min = tris[..., 1].min(1)
    heights_max = tris[..., 1].max(1)
    angles = np.array(
        [direction + k * math.tau / 8 + d for k in range(8) for d in [-0.110, 0, 0.110]]
    )
    rays = np.c_[np.cos(angles), np.sin(angles)]
    rings = []
    cross = lambda a, b: a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]
    for y in y_values:
        slab = tris[(heights_min < y) & (heights_max >= y)]
        v = np.roll(slab, -1, axis=1)
        cut = (slab[..., 1] <= y) != (v[..., 1] <= y)
        aa = slab[cut]
        bb = v[cut]
        pts = (
            aa[:, [0, 2]]
            + (bb - aa)[:, [0, 2]] * ((y - aa[:, 1]) / (bb[:, 1] - aa[:, 1]))[:, None]
        ).reshape(-1, 2, 2)
        delta = pts[:, 1] - pts[:, 0]
        denom = cross(rays[:, None, :], delta[None, :, :])
        ok = np.abs(denom) > 1e-7
        denominator = np.where(ok, denom, 1.0)
        l = cross(pts[None, :, 0, :], delta[None, :, :]) / denominator
        m = cross(pts[None, :, 0, :], rays[:, None, :]) / denominator
        depth = np.max(np.where(ok & (m >= 0) & (m <= 1) & (l > 0), l, 0), axis=1)
        rings.append(depth)
    r = np.array(rings)
    vertices = []

    def emit(p, rad, tan, y, half, d):
        a = p + rad * (d + 0.025) - tan * half
        b = p + rad * (d + 0.025) + tan * half
        c = p + rad * 0.015 + tan * half
        dpoint = p + rad * 0.015 - tan * half
        return np.array([[v[0], y, v[1]] for v in [a, b, c, dpoint]])

    for j, ray in enumerate(rays):
        tangent = np.array([-ray[1], ray[0]])
        half, projection = (0.29, 0.47) if j % 3 == 1 else (0.13, 0.28)

        def curved_strip(
            stations, ray=ray, tangent=tangent, half=half, projection=projection
        ):
            if len(stations) < 2:
                return
            # Simplify only a single uninterrupted fin in (height,radius) space.
            # Straight vertical members need two rings, irrespective of tower height.
            seq = np.array(stations)
            poly = LineString(seq).simplify(0.11, preserve_topology=False)
            previous = None
            for y, d in poly.coords:
                ring = emit(ray * d, ray, tangent, y, half, projection)
                ring[:, 0] = np.clip(ring[:, 0], bottom[0] + 0.01, top[0] - 0.01)
                ring[:, 2] = np.clip(ring[:, 2], bottom[2] + 0.01, top[2] - 0.01)
                if previous is not None:
                    for k in range(3):
                        vertices.extend(
                            [
                                [previous[k], ring[k], ring[k + 1]],
                                [previous[k], ring[k + 1], previous[k + 1]],
                            ]
                        )
                previous = ring

        stations = []
        for i, y in enumerate(y_values):
            d = r[i, j]
            if d < 6 or (j % 3 != 1 and y > 345):
                curved_strip(stations)
                stations = []
                continue
            if stations and abs(d - stations[-1][1]) >= 0.8:
                curved_strip(stations)
                stations = []
            stations.append((y, d))
        curved_strip(stations)
    raw = np.asarray(vertices, dtype="<f4")
    normal = unit(np.cross(raw[:, 1] - raw[:, 0], raw[:, 2] - raw[:, 0]))
    n = np.broadcast_to(normal[:, None], raw.shape).copy().astype("<f4")
    return raw, n


def build_tangents(p, n, uv, f):
    v = p[f]
    tc = uv[f]
    a = v[:, 1] - v[:, 0]
    b = v[:, 2] - v[:, 0]
    s = tc[:, 1] - tc[:, 0]
    t = tc[:, 2] - tc[:, 0]
    det = s[:, 0] * t[:, 1] - s[:, 1] * t[:, 0]
    inv = np.where(np.abs(det) > 1e-11, 1 / np.where(np.abs(det) > 1e-11, det, 1), 0)
    tu = unit((a * t[:, 1, None] - b * s[:, 1, None]) * inv[:, None])
    bu = unit((b * s[:, 0, None] - a * t[:, 0, None]) * inv[:, None])
    tang = np.zeros_like(p)
    bit = np.zeros_like(p)
    for i in range(3):
        left = unit(v[:, (i + 1) % 3] - v[:, i])
        right = unit(v[:, (i + 2) % 3] - v[:, i])
        weight = np.arccos(np.clip((left * right).sum(1), -1, 1))
        np.add.at(tang, f[:, i], tu * weight[:, None])
        np.add.at(bit, f[:, i], bu * weight[:, None])
    tang -= n * (n * tang).sum(1)[:, None]
    empty = np.linalg.norm(tang, axis=1) < 1e-5
    if empty.any():
        N = n[empty]
        choice = np.eye(3)[np.argmin(np.abs(N), axis=1)]
        tang[empty] = np.cross(choice, N)
    tang = unit(tang)
    handed = np.where((np.cross(n, tang) * bit).sum(1) < 0, -1.0, 1.0)
    return np.column_stack((tang, handed))


def bake(entry, raw):
    source, body = read_glb(raw)
    wr = Writer(source)
    slug = entry["id"]
    height = entry["heightMeters"]
    mats = make_materials(wr, source, body, entry)
    wr.doc["materials"] = mats
    prims = []
    for prim in source["meshes"][0]["primitives"]:
        attrs = prim["attributes"]
        pos = accessor(source, body, attrs["POSITION"])
        norm = accessor(source, body, attrs["NORMAL"])
        idx = accessor(source, body, prim["indices"]).reshape(-1, 3)
        uv = (
            accessor(source, body, attrs["TEXCOORD_0"])[idx]
            if "TEXCOORD_0" in attrs
            else None
        )
        prims.append((prim["material"], pos, norm, idx, uv))
    profiles = {}
    turn = None
    if slug in BUILD:
        for mid in [0, 1] if slug == "shanghai-tower" else [0]:
            if slug == "bank-of-china":
                group = [p[f] for m, p, _, f, _ in prims if m == 0]
            elif slug == "shanghai-tower":
                group = [p[f] for m, p, _, f, _ in prims if m == mid]
            else:
                group = [p[f] for _, p, _, f, _ in prims]
            tris = np.concatenate(group)
            _lo, hi = tris[..., 1].min(), tris[..., 1].max()
            fn, delta = outer_profile(
                tris, max(float(hi), 20), slug == "shanghai-tower" and mid == 0
            )
            profiles[mid] = fn
            if slug == "shanghai-tower" and mid == 0:
                turn = delta
    gh = hashlib.sha256()
    added = 0
    for mid, pos, norm, idx, uv in prims:
        gh.update(pos[idx].tobytes())
        if slug == "jin-mao" and mid == 2:
            rib, rib_norm = jin_fins(prims)
            count = len(pos)
            new = np.arange(rib.size // 3, dtype=np.int32).reshape(-1, 3) + count
            indices = np.vstack([idx, new])
            pos = np.vstack((pos, rib.reshape(-1, 3)))
            norm = np.vstack((norm, rib_norm.reshape(-1, 3)))
            idx = indices
            added += len(new)
        tri = pos[idx]
        n = norm[idx]
        b = mats[mid]
        role = b["extras"]["lujiazui"]["role"]
        uv1 = None
        if role in ("curtain-glass", "outer-glass", "inner-glass"):
            u = profiles.get(mid, profiles[0])(tri)
            uv = np.stack((unwrap(u), 1 - tri[..., 1] / BUILD[slug]["top"]), axis=-1)
        elif b["extras"]["lujiazui"].get("washStyle"):
            lookup = light_uv(b["extras"]["lujiazui"]["washStyle"], tri, n, height)
            if "baseColorTexture" in b["pbrMetallicRoughness"]:
                uv = block_uv(tri, n)
                uv1 = lookup
            else:
                uv = lookup
                b["emissiveTexture"].pop("texCoord", None)
        elif "baseColorTexture" in b["pbrMetallicRoughness"] and uv is None:
            uv = block_uv(tri, n)
        elif "baseColorTexture" not in b["pbrMetallicRoughness"]:
            uv = None
        wr.primitive(pos, norm, idx, uv, uv1, mid)
    refs, method = STUDIES[slug]
    studies = [{"credit": credit, "url": url} for credit, url in refs] + [
        NIGHT_SOURCE,
        OLDER_NIGHT,
    ]
    studies.extend(
        [
            {
                "credit": "Yumeto, 23:11 street-to-river view on 21 June 2024",
                "url": "https://commons.wikimedia.org/wiki/File:20240621_Lujiazui_seen_from_the_Bund.jpg",
            },
            {
                "credit": "Quintin Soloviev, daylight photograph on 7 April 2024",
                "url": "https://commons.wikimedia.org/wiki/File:Shanghai,_China_skyline.jpg",
            },
        ]
    )
    if slug in ("jin-mao", "world-financial-center", "shanghai-tower"):
        studies.extend(
            [
                {
                    "credit": "DvTor8303, Century Avenue, 18 April 2026, close-range daytime and evening views",
                    "url": "https://commons.wikimedia.org/wiki/File:Shanghai_Tower_at_night_20260418_(2).jpg",
                },
                {
                    "credit": "DvTor8303, Jin Mao facade in daylight on 18 April 2026",
                    "url": "https://commons.wikimedia.org/wiki/File:Jin_Mao_Tower_20260418.jpg",
                },
            ]
        )
    extras = wr.doc["asset"].setdefault("extras", {})
    extras.update(
        finishEdition=EDITION,
        finishChanges=method,
        finishReferences=studies,
        originalGeometrySHA256=gh.hexdigest(),
    )
    if turn is not None:
        extras["measuredUnwrapRotationDegrees"] = turn
    if added:
        extras["fineRibTriangles"] = added
    wr.doc["asset"]["generator"] = "Shanghai Overdrive / Lujiazui facade preparation"
    out = wr.bytes()
    entry = dict(entry)
    entry.update(
        bytes=len(out),
        sha256=sha(out),
        finishEdition=EDITION,
        finishSourceSHA256=sha(raw),
        finishReferences=studies,
        finishDescription=method,
        geometryAttributeSHA256=gh.hexdigest(),
        finishEvidence="Facade material systems and photographic lighting character follow the cited project records. The static night, tenancy, fixture levels and pane roughness are artistic reconstructions.",
        finishMaterialRoles={
            str(i): v["extras"]["lujiazui"]["role"] for i, v in enumerate(mats)
        },
    )
    if added:
        entry["fineRibTriangles"] = added
        entry["triangles"] += added
    return out, entry


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument(
        "--source",
        type=Path,
        help="Original seven calibrated GLBs and catalog (overrides git source)",
    )
    ap.add_argument(
        "--repo",
        type=Path,
        default=Path("."),
        help="Git checkout containing the original calibrated models",
    )
    ap.add_argument("--output", type=Path, required=True)
    args = ap.parse_args()
    get = source_input(args)
    catalog = json.loads(get("pudong-landmarks.json"))
    dest = args.output
    dest.mkdir(parents=True, exist_ok=True)
    entries = []
    for entry in catalog["landmarks"]:
        source = get(entry["file"])
        if entry.get("sha256") and sha(source) != entry["sha256"]:
            raise ValueError(f"{entry['id']} source SHA-256 mismatch")
        if entry.get("finishEdition") == EDITION:
            raise ValueError(
                "Use the indicated pre-finish source revision for a rebuild"
            )
        output, rec = bake(entry, source)
        (dest / entry["file"]).write_bytes(output)
        entries.append(rec)
        print(entry["id"], len(output), rec["sha256"], flush=True)
    catalog.update(
        landmarks=entries, finishSourceRevision=SOURCE_REVISION, finishEdition=EDITION
    )
    (dest / "pudong-landmarks.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf8"
    )


if __name__ == "__main__":
    main()
