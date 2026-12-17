"""Build the four west Yan'an landmarks from the recorded survey, in game metres.

uv run --no-project --with numpy --with pillow --with shapely --with mapbox-earcut \
    python tools/yanan_west_models.py

The images linked in the survey are references. All shipped cladding, lettering,
night masks and geometry are drawn here. No aerial or photographic pixels are embedded.
"""

import argparse
import hashlib
import io
import json
import math
import random
import subprocess
from itertools import pairwise
from pathlib import Path

import numpy as np
from build_pudong_residences import ResidentialMesh
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import Polygon

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist/assets/shanghai/yanan"
SURVEY = ROOT / "tools/surveys/yanan-west-sites.json"


def encoded(im):
    f = io.BytesIO()
    im.save(f, format="PNG", optimize=True)
    return f.getvalue()


def signed(ring):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))


def rectangle(x, z, w, d):
    return [(x, z), (x + w, z), (x + w, z + d), (x, z + d)]


def bevel(x, z, w, d, c):
    return [
        (x + c, z),
        (x + w - c, z),
        (x + w, z + c),
        (x + w, z + d - c),
        (x + w - c, z + d),
        (x + c, z + d),
        (x, z + d - c),
        (x, z + c),
    ]


def tint(color, delta):
    return tuple(max(0, min(255, round(v + delta))) for v in color)


def rhythm(anchors):
    """Storey boundaries. Anchors are indexed by completed floors."""
    return np.interp(np.arange(anchors[-1][0] + 1), *zip(*anchors)).round(3).tolist()


class Site:
    def __init__(self, record):
        self.record = record
        self.mesh = ResidentialMesh(
            dict(record, district="Yan’an Elevated Road, Changning")
        )
        b = record["basis"]
        self.o, self.u, self.v = b["corner"], b["u"], b["v"]
        self.walls, self.extent, self.elevation = [], [], {}
        self.gray = self.matte("灰色屋面与防水收边", "#777e7d")
        self.metal = self.matte("幕墙收边 · 银灰阳极氧化铝", "#a5aaab", 0.44, 0.36)
        self.soffit = self.matte("退台底面 · 哑光合金", "#747c7b", 0.32, 0.62)
        self.dark = self.matte("凹槽与设备百叶", "#4a5154", 0.27, 0.64)

    def matte(self, n, c, m=0, r=0.75):
        mat = self.mesh.material(n, c, metal=m, rough=r)
        self.mesh.materials[mat].pop("extras", None)
        return mat

    def lamp(self, name, color, base="#9b9c94"):
        return self.mesh.material(
            "延安泛光 · " + name, base, rough=0.53, emissive=color
        )

    def p(self, u, v):
        p = (
            round(self.o[0] + u * self.u[0] + v * self.v[0], 3),
            round(self.o[1] + u * self.u[1] + v * self.v[1], 3),
        )
        self.extent.append(p)
        return p

    def xyz(self, u, y, v):
        x, z = self.p(u, v)
        return x, round(y, 4), z

    def ring(self, coords):
        return [self.p(u, v) for u, v in coords]

    def wall(self, shape, low, top):
        self.walls.append([round(low, 3), round(top, 3), self.ring(shape), []])

    def box(self, shape, low, top, mat, collision=False):
        self.mesh.prism(mat, self.ring(shape), low, top)
        if collision:
            self.wall(shape, low, top)

    def quad(self, mat, coords, uv=None):
        self.mesh.quad(mat, *(self.xyz(*p) for p in coords), uv=uv)

    def rod(self, a, b, r, material, sides=6):
        p = np.array(self.xyz(*a))
        q = np.array(self.xyz(*b))
        axis = q - p
        axis /= np.linalg.norm(axis)
        ref = (
            np.array([0.0, 1.0, 0.0])
            if abs(axis[1]) < 0.85
            else np.array([1.0, 0.0, 0.0])
        )
        n = np.cross(axis, ref)
        n /= np.linalg.norm(n)
        v = np.cross(axis, n)
        offsets = [
            r
            * (n * math.cos(i * math.tau / sides) + v * math.sin(i * math.tau / sides))
            for i in range(sides)
        ]
        for i, off in enumerate(offsets):
            j = offsets[(i + 1) % sides]
            self.mesh.quad(material, p + off, p + j, q + j, q + off)

    def panel(self, mat, ring, low, top, width, hmax, offset=0):
        """Continuous curtain wall; horizontal mullion pitch stays in metres around a turn."""
        real = self.ring(ring)
        forward = signed(real) > 0
        for i, (a, b) in enumerate(zip(ring, ring[1:] + ring[:1])):
            length = math.dist(a, b)
            start = offset / width
            end = (offset + length) / width
            corners = [
                (a[0], low, a[1]),
                (a[0], top, a[1]),
                (b[0], top, b[1]),
                (b[0], low, b[1]),
            ]
            uv = [
                (start, 1 - low / hmax),
                (start, 1 - top / hmax),
                (end, 1 - top / hmax),
                (end, 1 - low / hmax),
            ]
            self.quad(
                mat, corners if forward else corners[::-1], uv if forward else uv[::-1]
            )
            offset += length

    def cap(self, shape, y, mat, holes=()):
        self.mesh.cap(mat, self.ring(shape), y, [self.ring(h) for h in holes])

    def strip(self, a, b, height, thickness, mat):
        self.quad(
            mat,
            [
                (a[0], height, a[1]),
                (a[0], height + thickness, a[1]),
                (b[0], height + thickness, b[1]),
                (b[0], height, b[1]),
            ],
        )

    def entrance(self, a, b, pairs):
        """Framed glazed entrance leaves below a canopy or atrium soffit."""
        a, b = np.array(a), np.array(b)
        along = b - a
        normal = np.array([-along[1], along[0]]) / np.linalg.norm(along)

        def point(fraction, y, offset=0):
            u, v = a + along * fraction + normal * offset
            return u, y, v

        glass = self.matte("临街入口 · 中性透明门扇", "#697e7b", 0.37, 0.25)
        for k in range(pairs * 2):
            l = k / (pairs * 2)
            r = (k + 1) / (pairs * 2)
            self.quad(
                glass, [point(l, 0.08), point(l, 2.78), point(r, 2.78), point(r, 0.08)]
            )
            self.rod(point(l, 0.08), point(l, 2.84), 0.035, self.metal, 4)
            u = r - 0.012 if k % 2 == 0 else l + 0.012
            self.rod(point(u, 0.89, 0.05), point(u, 1.67, 0.05), 0.024, self.metal)
        self.rod(point(1, 0.08), point(1, 2.84), 0.035, self.metal, 4)
        self.rod(point(0, 2.80), point(1, 2.80), 0.05, self.metal, 4)

    def sign(self, title, text, coords, ink, bg=None, glow=False, italic=False):
        is_cjk = any(ord(c) > 0x3000 for c in text)
        choices = (
            [
                "/System/Library/Fonts/STHeiti Medium.ttc",
                "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
            ]
            if is_cjk
            else ["/System/Library/Fonts/Supplemental/Georgia Italic.ttf"]
            if italic
            else []
        )
        font = next(
            (ImageFont.truetype(p, 61) for p in choices if Path(p).is_file()), None
        ) or ImageFont.load_default(size=61)
        im = Image.new("RGBA", (1000, 106), bg or (0, 0, 0, 0))
        draw = ImageDraw.Draw(im)
        bbox = draw.textbbox((0, 0), text, font=font)
        w = bbox[2] - bbox[0]
        h = bbox[3] - bbox[1]
        glyph = Image.new("RGBA", (w + 8, h + 8))
        ImageDraw.Draw(glyph).text(
            (4 - bbox[0], 4 - bbox[1]), text, font=font, fill=ink
        )
        glyph.thumbnail((995, 100))
        im.alpha_composite(
            glyph, ((1000 - glyph.width) // 2, (106 - glyph.height) // 2)
        )
        im = im.crop(im.getbbox() or (0, 0, 1000, 106)) if not bg else im
        pixels = encoded(im)
        prefix = "延安泛光 · " if glow else ""
        m = self.mesh.material(
            prefix + title,
            texture=pixels,
            rough=0.57,
            emissive="#f0ece8" if glow else None,
            emissive_texture=pixels if glow else None,
        )
        if not bg:
            self.mesh.materials[m].update(alphaMode="MASK", alphaCutoff=0.45)
        self.quad(m, coords, [(0, 1), (0, 0), (1, 0), (1, 1)])


GLASS = {
    # Vision, spandrel, mullions, opaque fraction, module width, metal and roughness.
    "long": ((91, 118, 132), (143, 157, 165), (107, 125, 133), 0.35, 1.62, 0.43, 0.27),
    "long-podium": (
        (83, 106, 114),
        (165, 164, 156),
        (106, 118, 122),
        0.40,
        1.8,
        0.31,
        0.34,
    ),
    "mirror": (
        (124, 151, 161),
        (139, 155, 162),
        (155, 170, 174),
        0.21,
        1.5,
        0.61,
        0.23,
    ),
    "mart": ((89, 112, 125), (158, 164, 163), (143, 154, 159), 0.35, 1.72, 0.44, 0.29),
    "exhibition": (
        (86, 107, 112),
        (150, 157, 155),
        (111, 124, 124),
        0.27,
        1.85,
        0.33,
        0.38,
    ),
    "museum": ((85, 106, 104), (81, 93, 90), (102, 113, 109), 0.13, 1.47, 0.3, 0.34),
}


def glazing(site, key, kind, floors, width, top=None, zone=None):
    """Draw the full elevation and its independent, time-stable occupancy mask.

    A tenancy shares a contiguous group of bays. Sparse occupied offices,
    hotel rooms with drawn blinds and lit entrances use different schedules.
    Vertical UV is measured against real storey levels, including double-height spaces.
    """
    top = top or floors[-1]
    glass, opaque, edge, cover, bay, metal, rough = GLASS[kind]
    w = 768
    h = 1024 if len(floors) > 20 else 512
    n = max(5, round(width / bay))
    rng = random.Random(key)
    base = Image.new("RGB", (w, h), opaque)
    night = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(base)
    e = ImageDraw.Draw(night)
    ypix = lambda y: round((1 - y / top) * h)
    xp = lambda i: round(i * w / n)
    # Roof glazing above the last occupiable floor is dark plant/screen, with no rooms.
    if top > floors[-1]:
        for i in range(n):
            d.rectangle((xp(i), 0, xp(i + 1), ypix(floors[-1])), fill=tint(glass, -16))
            d.line((xp(i), 0, xp(i), ypix(floors[-1])), fill=edge, width=1)
        for y in np.arange(floors[-1] + 1.0, top, 2.2):
            d.line(
                (0, ypix(y), w, ypix(y)),
                fill=tint(opaque, -15),
                width=max(1, round(h * 0.13 / top)),
            )
    for level, (lo, hi) in enumerate(pairwise(floors), 1):
        typ = zone(level) if zone else "office"
        top_px = ypix(hi)
        bottom = ypix(lo) - 1
        if bottom < top_px:
            continue
        band_height = max(1, bottom - top_px + 1)
        whole_dark = typ == "plant" or (
            typ == "office" and level > 2 and level % 9 in (2, 3, 7)
        )
        occupied = {}
        col = 0
        while col < n:
            length = (
                rng.randint(3, 9)
                if typ in ("office", "lobby", "display")
                else rng.randint(1, 3)
            )
            probability = {
                "office": 0.28,
                "hotel": 0.27,
                "conference": 0.46,
                "lobby": 0.72,
                "display": 0.26,
                "gallery": 0.09,
                "plant": 0,
            }.get(typ, 0.25)
            on = not whole_dark and rng.random() < probability
            temp = (
                (235, 200, 154)
                if typ in ("hotel", "lobby")
                else (218, 222, 214)
                if typ in ("office", "conference")
                else (225, 216, 193)
            )
            scale = (
                rng.uniform(0.39, 0.81) if typ != "lobby" else rng.uniform(0.60, 0.91)
            )
            light = tuple(round(a * scale) for a in temp)
            blinds = rng.choice([0, 0, 0, 0.18, 0.32, 0.54])
            variation = rng.uniform(-5, 4)
            for j in range(col, min(n, col + length)):
                occupied[j] = (on, light, blinds, variation)
            col += length
        for j in range(n):
            x0, x1 = xp(j), xp(j + 1) - 1
            on, light, blinds, variation = occupied[j]
            offset = variation + 1.4 * math.sin(j / 6 + level / 12)
            glass_color = tint(glass, offset)
            spandrel = opaque
            frac = cover
            if kind == "long":
                seam = np.interp(
                    (lo + hi) * 0.5,
                    [0, 26, 113, 128, 177, 185, 218],
                    [0.45, 0.47, 0.23, 0.14, 0.78, 0.75, 0.45],
                )
                is_dark = (
                    (j + 0.5) / n < seam
                    if hi < 126 or hi > 180
                    else (j + 0.5) / n > seam
                )
                if is_dark:
                    glass_color = tint(glass, offset - 13)
                    spandrel = (85, 101, 113)
                    frac = 0.20
            p0 = top_px + max(1, round(frac * band_height))
            p0 = min(bottom, p0)
            p1 = max(p0, bottom - 1)
            d.rectangle((x0, top_px, x1, bottom), fill=spandrel)
            d.rectangle((x0, p0, x1, p1), fill=glass_color)
            d.line((x0, top_px, x1, top_px), fill=tint(spandrel, -15))
            d.line((x0, p0, x1, p0), fill=tint(glass_color, -8))
            d.line((x0, p0, x0, p1), fill=edge)
            if blinds and p1 > p0 + 3:
                d.rectangle(
                    (x0 + 1, p0 + 1, x1, p0 + max(1, round(blinds * (p1 - p0)))),
                    fill=tint(glass_color, 9),
                )
            if on and x1 > x0 + 3 and p1 > p0 + 3:
                top_lit = p0 + 1 + round(blinds * (p1 - p0 - 2))
                e.rectangle((x0 + 2, top_lit, x1 - 1, p1 - 1), fill=light)
                e.line(
                    (x0 + 2, p1 - 2, x1 - 1, p1 - 2),
                    fill=tuple(round(v * 0.62) for v in light),
                )
                e.line((x0 + 2, top_lit, x1 - 1, top_lit), fill=tint(light, 8))
            if typ == "plant":
                for yy in range(p0 + 1, p1, 3):
                    d.line((x0, yy, x1, yy), fill=tint(glass_color, -20))
    label = "延安室内 · " + key
    m = site.mesh.material(
        label,
        metal=metal,
        rough=rough,
        texture=encoded(base),
        emissive="#dedbd5",
        emissive_texture=encoded(night),
    )
    site.mesh.materials[m]["extras"] = {"yanan": {"role": "glazing", "occupancy": key}}
    site.elevation[key] = {
        "levels": floors,
        "top": top,
        "baysPerReferenceSpan": n,
        "referenceSpan": width,
    }
    return m


def stone_skin(site):
    # Cream travertine, multi-block running bond and restrained horizontal pores.
    rng = np.random.default_rng(1609)
    h, w = 256, 512
    y, x = np.indices((h, w))
    seams = (y % 42 < 1) | ((x + 64 * (y // 42 % 2)) % 128 < 1)
    noise = (
        rng.normal(0, 1.2, (h, w))
        + 1.6 * np.sin(y * 0.31 + np.sin(x * 0.015))
        + 0.6 * np.sin(x * 0.16 + y * 0.8)
    )
    noise += np.where(seams, -16, 0)
    im = np.clip(
        np.array([204, 199, 183])[None, None, :] + noise[..., None], 0, 255
    ).astype("uint8")
    image = Image.fromarray(im)
    draw = ImageDraw.Draw(image)
    for _ in range(690):
        u, v = map(int, (rng.integers(w), rng.integers(h)))
        draw.line(
            (u, v, u + int(rng.integers(1, 4)), v),
            fill=tint((204, 199, 183), -rng.uniform(3, 17)),
        )
    return site.mesh.material(
        "海粟 · 米白洞石错缝及细孔", rough=0.85, texture=encoded(image)
    )


def longemont(s):
    levels = rhythm([(0, 0), (1, 5.8), (6, 26), (27, 114.5), (44, 178), (53, 204.2)])
    top = 218
    face = glazing(
        s,
        "龙之梦 · 双幕墙与客房",
        "long",
        levels,
        53.5,
        top,
        lambda n: "office" if n <= 27 else "hotel",
    )
    base_floors = levels[:7]
    pod = glazing(
        s,
        "龙之梦 · 大堂与宴会层",
        "long-podium",
        base_floors,
        54,
        zone=lambda n: "lobby" if n == 1 else "conference",
    )
    podium = rectangle(0, 0, 85.2, 48.1)
    s.panel(pod, podium, 0, 26, 54, 26)
    s.cap(podium, 26, s.gray)
    s.wall(podium, 0, 26)
    s.box(rectangle(0.6, 0.5, 83.8, 47.1), 25.8, 26.26, s.metal)
    # Constant north edge and two setbacks on the south-west end; the tilted
    # architectural cap is not counted as an extra illuminated guest floor.
    profile = [
        (26, 31, 84),
        (113.5, 31, 84),
        (126.2, 31, 73.4),
        (177.2, 31, 73.4),
        (183.2, 31, 63.8),
        (204.2, 31, 63.1),
        (218, 62.1, 62.9),
    ]
    front, back = 0.65, 46.9
    for (lo, l, r), (hi, l2, r2) in pairwise(profile):
        a = [(l, front), (r, front), (r, back), (l, back)]
        b = [(l2, front), (r2, front), (r2, back), (l2, back)]
        for i in range(4):
            j = (i + 1) % 4
            coords = [
                (a[i][0], lo, a[i][1]),
                (b[i][0], hi, b[i][1]),
                (b[j][0], hi, b[j][1]),
                (a[j][0], lo, a[j][1]),
            ]
            uv = [
                (
                    ((u - 31) / 53 if i in (0, 2) else (v - front) / 53 + 0.22),
                    1 - y / top,
                )
                for u, y, v in coords
            ]
            if signed(s.ring(a)) < 0:
                coords.reverse()
                uv.reverse()
            s.quad(face, coords, uv)
        s.wall(a, lo, hi)
    s.cap(rectangle(62.1, front, 0.8, back - front), 218, s.metal)
    line = s.lamp("龙之梦 · 建筑师折线冷白灯", "#e8f0fc", "#a7b0b0")
    # Deliberate dark joints keep the three architectural strokes independent.
    for v in (front - 0.12, back + 0.12):
        for a, b in [
            ((56.3, 26), (43.3, 111.7)),
            ((40.2, 128.1), (69.5, 175.8)),
            ((66.8, 185.2), (55.2, 205.3)),
        ]:
            s.rod((a[0], a[1], v), (b[0], b[1], v), 0.13, line)
    # The normal-mode district plate outlines the pale metal bays. The dark
    # glazing and the diagonal joint remain readable between these slim bands.
    edge_light = s.lamp("龙之梦 · 常态分段檐口", "#b9c4c9", "#8d979b")
    elevations, left, right = zip(*profile)
    for floor, y in enumerate(levels[1:], 1):
        if floor < 7:
            if floor in (2, 4, 6):
                s.strip((0.4, -0.08), (84.8, -0.08), y - 0.18, 0.13, edge_light)
                s.strip((-0.07, 0.2), (-0.07, 39.5), y - 0.18, 0.13, edge_light)
                s.strip((85.27, 0.2), (85.27, 33.0), y - 0.18, 0.13, edge_light)
            continue
        if floor % 3 == 1 and floor < 29:
            continue
        u0 = np.interp(y, elevations, left)
        u1 = np.interp(y, elevations, right)
        seam = 31 + 53 * np.interp(
            y, [26, 113, 128, 177, 185, 218], [0.47, 0.23, 0.14, 0.78, 0.75, 0.45]
        )
        seam = np.clip(seam, u0 + 1, u1 - 1)
        a, b = (u0 + 0.2, seam - 0.4) if 126 < y < 180 else (seam + 0.4, u1 - 0.2)
        if b > a + 0.8:
            s.strip((a, front - 0.09), (b, front - 0.09), y - 0.21, 0.14, edge_light)
            s.strip((a, back + 0.09), (b, back + 0.09), y - 0.21, 0.12, edge_light)
            # The end wall is seen first when approaching from either direction
            # along the viaduct. Carry the strip part-way around both returns.
            reach = 19.0 if y < 126 else 31.0
            s.strip(
                (u0 - 0.10, front + 0.22),
                (u0 - 0.10, front + reach),
                y - 0.21,
                0.14,
                edge_light,
            )
            s.strip(
                (u1 + 0.13, back - 0.22),
                (u1 + 0.13, back - reach),
                y - 0.21,
                0.14,
                edge_light,
            )
    skylight = s.matte("龙之梦 · 中庭采光顶", "#769999", 0.43, 0.26)
    s.box(rectangle(4, 5.3, 23, 35), 26.24, 26.68, skylight)
    for u in np.arange(4.5, 27, 2.8):
        s.rod((u, 26.74, 5.3), (u, 26.74, 40.3), 0.09, s.metal, 4)
    for v in (8, 18.5, 29, 39.6):
        s.rod((4, 26.74, v), (27, 26.74, v), 0.09, s.metal, 4)
    canopy = s.matte("龙之梦 · 入口夹层玻璃", "#89a49e", 0.42, 0.28)
    s.box(rectangle(13, -7.3, 19, 7.5), 5.65, 5.91, canopy)
    s.entrance((16, -0.21), (28.4, -0.21), 3)
    for u in (13.3, 19.3, 25.6, 31.6):
        s.rod((u, 5.6, -7.3), (u, 5.6, 0.1), 0.1, s.metal)
        s.rod((u, 12, 0.16), (u, 5.98, -6.25), 0.065, s.metal)
    s.sign(
        "龙之梦 · 裙房酒店字标",
        "The Longemont",
        [(6, 20.4, -0.14), (6, 22.3, -0.14), (27, 22.3, -0.14), (27, 20.4, -0.14)],
        "#e2dbc9",
        glow=True,
        italic=True,
    )


def museum(s):
    levels = [0, 4.75, 10.6, 16.3, 22.8]
    glass = glazing(
        s,
        "美术馆 · 门厅与后楼",
        "museum",
        levels,
        42,
        zone=lambda n: "lobby" if n == 1 else "gallery",
    )
    stone = stone_skin(s)
    darkbronze = s.matte("海粟 · 暖铜色悬挑底板", "#9d7352", 0.27, 0.55)
    flashing = s.matte("海粟 · 顶板压条", "#b6b9b1", 0.29, 0.56)
    base = [
        (-37, -7),
        (-15, -20),
        (32, -23),
        (37.8, 12),
        (19, 14),
        (15, 12),
        (-1, 12),
        (-31, 27),
    ]
    s.panel(glass, base, 0, 5.0, 42, 22.8)
    s.cap(base, 5, s.gray)
    s.wall(base, 0, 5)
    rear = [
        (-33, -9),
        (-16, -20),
        (31, -23),
        (33, -5),
        (18, 3),
        (2, -4),
        (-13, -10),
        (-26, 2),
    ]
    s.panel(glass, rear, 5, 19.6, 42, 22.8)
    s.cap(rear, 19.6, s.gray)
    s.wall(rear, 5, 19.6)
    # The five/four-sided rock masses are deliberately different. The visitor
    # approaches the recessed glass saddle from the park to the south.
    wings = [
        (
            [(-37.3, -3.5), (-23.4, -12.1), (-2.4, 4.2), (0.4, 17.9), (-32.1, 34.5)],
            [18.6, 19.4, 20.5, 20.1, 22.5],
            [6.1, 4.5, 5.1, 6.4, 5.0],
            (-18.1, 3.1),
        ),
        (
            [(4.25, -18.7), (33.9, -22.5), (41.2, 15.1), (20.1, 16.4), (8.2, -0.2)],
            [19.8, 22.1, 24.9, 20.5, 17.6],
            [5.4, 5.9, 5.5, 8.0, 5.4],
            (22.3, -3.5),
        ),
    ]
    for r, roof, base_y, center in wings:
        lower = [
            (center[0] + (u - center[0]) * 0.955, center[1] + (v - center[1]) * 0.955)
            for u, v in r
        ]
        inset = [
            (center[0] + (u - center[0]) * 0.80, center[1] + (v - center[1]) * 0.80)
            for u, v in r
        ]
        for i in range(len(r)):
            j = (i + 1) % len(r)
            width = math.dist(r[i], r[j])
            verts = [
                (lower[i][0], base_y[i], lower[i][1]),
                (r[i][0], roof[i], r[i][1]),
                (r[j][0], roof[j], r[j][1]),
                (lower[j][0], base_y[j], lower[j][1]),
            ]
            uv = [
                (0, -base_y[i] / 5),
                (0, -roof[i] / 5),
                (width / 10, -roof[j] / 5),
                (width / 10, -base_y[j] / 5),
            ]
            s.quad(stone, verts, uv)
            s.quad(
                darkbronze,
                [
                    (inset[i][0], 3.7, inset[i][1]),
                    verts[0],
                    verts[3],
                    (inset[j][0], 3.7, inset[j][1]),
                ],
            )
            s.rod(verts[1], verts[2], 0.065, flashing, 4)
            s.mesh.triangle(
                s.gray,
                s.xyz(center[0], sum(roof) / len(roof) - 0.55, center[1]),
                s.xyz(*verts[2]),
                s.xyz(*verts[1]),
            )
        s.wall(lower, min(base_y), min(roof))
        s.wall(inset, min(roof), sum(roof) / len(roof))
    # Pitched central atrium and entrance canopy. The roof is glazed, the
    # flanking exhibition boxes have no invented grids of bright windows.
    tris = [
        ((-20, 18.4, -12), (4, 19.3, -17.8), (5.3, 14.2, 1.1)),
        ((-20, 18.4, -12), (5.3, 14.2, 1.1), (-1.1, 13.8, 5.4)),
        ((-1.1, 13.8, 5.4), (5.3, 14.2, 1.1), (16.8, 7.6, 15.5)),
        ((-1.1, 13.8, 5.4), (16.8, 7.6, 15.5), (1.1, 7.1, 18.2)),
    ]
    atrium = s.matte("海粟 · 中庭分块玻璃", "#83a09e", 0.43, 0.28)
    for tri in tris:
        s.mesh.triangle(atrium, *(s.xyz(*p) for p in tri))
        for p, q in zip(tri, tri[1:] + tri[:1]):
            s.rod(p, q, 0.09, s.metal)
        a, b, c = map(np.array, tri)
        for t in (0.25, 0.50, 0.75):
            s.rod(
                tuple(a * (1 - t) + b * t),
                tuple(a * (1 - t) + c * t),
                0.043,
                s.metal,
                4,
            )
    entries = [(-1.3, 14.35), (1, 18.55), (16.9, 16.05), (18.7, 13.0)]
    lamp = s.lamp("美术馆 · 门厅檐下暖色照明", "#dfc6a0")
    for i in (0, 1, 2):
        a, b = entries[i], entries[i + 1]
        s.rod((a[0], 5.2, a[1]), (b[0], 5.2, b[1]), 0.065, lamp)
        for t in np.linspace(0, 1, max(2, round(math.dist(a, b) / 1.45))):
            u = a[0] + (b[0] - a[0]) * t
            v = a[1] + (b[1] - a[1]) * t
            s.rod((u, 0.05, v), (u, 5.1, v), 0.057, s.metal, 4)
    s.entrance((3.1, 18.25), (14.1, 16.52), 3)

    # Project the inscription onto the sloping outer plane, at its actual
    # letter aspect ratio, keeping it clear of the travertine under perspective.
    def lettering(frac, y):
        u = -32.1 + 32.5 * frac
        v = 34.5 - 16.6 * frac
        base = 5.0 + 1.4 * frac
        roof = 22.5 - 2.4 * frac
        factor = 0.955 + 0.045 * (y - base) / (roof - base)
        return (
            -18.1 + (u + 18.1) * factor + 0.075,
            y,
            3.1 + (v - 3.1) * factor + 0.155,
        )

    s.sign(
        "海粟 · 西展翼馆名",
        "刘海粟美术馆",
        [
            lettering(0.50, 8.65),
            lettering(0.50, 9.78),
            lettering(0.70, 9.78),
            lettering(0.70, 8.65),
        ],
        "#554f43",
    )
    step = s.matte("海粟 · 浅灰细石入口踏步", "#b8b6aa")
    for i in range(4):
        s.box(
            [
                (-3.2, 17.1),
                (17.8, 13.9),
                (18.4, 18.9 - i * 0.39),
                (-2.4, 22.2 - i * 0.39),
            ],
            i * 0.13,
            (i + 1) * 0.13,
            step,
        )


def trade_center(s):
    levels = rhythm(
        [(0, 0), (1, 5.7), (2, 10.4), (28, 109.6), (34, 133.3), (35, 139.2)]
    )
    top = 146.45
    glass = glazing(
        s,
        "国贸 · 镜面办公与国贸会",
        "mirror",
        levels,
        44,
        top,
        lambda n: "lobby" if n < 3 else "conference" if n == 35 else "office",
    )
    tower = [
        (0, 0.35),
        (4.1, 0.35),
        (4.1, -0.5),
        (36.1, -0.5),
        (36.1, 0.35),
        (42.3, 0.35),
        (42.3, 39.4),
        (37.4, 39.4),
        (37.4, 40.25),
        (5.2, 40.25),
        (5.2, 39.4),
        (0, 39.4),
    ]
    s.panel(glass, tower, 0, 141.8, 44, top)
    s.cap(tower, 141.8, s.gray)
    s.wall(tower, 0, 141.8)
    crown = [(3.2, 2.3), (38.6, 2.3), (38.6, 35.5), (3.2, 35.5)]
    s.panel(glass, crown, 141.8, top, 44, top)
    s.cap(crown, top, s.gray)
    s.wall(crown, 141.8, top)
    # Discrete west/east returns and a slightly projecting glazed central face.
    for u in (4.1, 36.1):
        s.rod((u, 4.2, -0.58), (u, 140.85, -0.58), 0.065, s.metal, 4)
    for y in (109.65, 111.0, 138.1):
        s.rod((4.2, y, -0.59), (36, y, -0.59), 0.095, s.metal, 4)
    for shape in [rectangle(8.5, 9, 24, 19), rectangle(4.4, 3.5, 32.5, 29.5)]:
        for a, b in zip(shape, shape[1:] + shape[:1]):
            s.rod(
                (a[0], top - 0.085, a[1]), (b[0], top - 0.085, b[1]), 0.075, s.metal, 4
            )
    s.box(rectangle(10.4, 9.5, 17.1, 10.3), top - 0.15, top, s.soffit)
    # A-map's ancillary POI and OSM establish this separate east footprint.
    wing = [(51.73, 3.77), (106.77, 2.70), (107.72, 51.52), (52.68, 52.59)]
    anc_levels = [0, 5.75, 11.8, 17.9]
    anc = glazing(
        s,
        "国贸 · 东配楼",
        "exhibition",
        anc_levels,
        50,
        zone=lambda n: "display" if n > 1 else "lobby",
    )
    s.panel(anc, wing, 0, 17.9, 50, 17.9)
    s.cap(wing, 17.9, s.gray)
    s.wall(wing, 0, 17.9)
    s.box(rectangle(52.6, 6.7, 50.1, 41.2), 17.9, 18.55, s.gray)
    s.box(rectangle(60.6, 9.2, 40.5, 33.9), 18.55, 19.30, s.soffit)
    for u in np.arange(62, 100, 2.3):
        s.rod((u, 19.35, 10), (u, 19.35, 42.8), 0.09, s.metal, 4)
    for u in (16, 22.8):
        s.rod((u, 0, -6.1), (u, 4.5, -6.1), 0.19, s.metal)
    s.box(rectangle(11, -7.0, 17.6, 7.0), 4.52, 4.8, s.metal)
    s.entrance((15, -0.72), (24.4, -0.72), 2)
    s.box(rectangle(41, 12, 10.6, 6), 0, 4.9, s.soffit)
    s.sign(
        "国贸 · 出入口门楣",
        "上海国际贸易中心",
        [(9, 3.1, -0.68), (9, 4.15, -0.68), (32.6, 4.15, -0.68), (32.6, 3.1, -0.68)],
        "#c3c6bc",
    )


def shanghaimart(s):
    levels = rhythm(
        [
            (0, 0),
            (1, 8.5),
            (2, 13),
            (4, 22),
            (6, 30.3),
            (7, 36.8),
            (11, 52.8),
            (12, 57.6),
            (30, 132.4),
        ]
    )
    top = 141
    tower = bevel(1.4, 1.1, 49.5, 51.4, 4)
    glass = glazing(
        s,
        "世贸大厦 · 办公横窗",
        "mart",
        levels,
        50,
        top,
        lambda n: "lobby" if n == 1 else "plant" if n == 12 else "office",
    )
    s.panel(glass, tower, 0, 136, 50, top)
    s.cap(tower, 136, s.gray)
    s.wall(tower, 0, 136)
    crown = bevel(9.1, 9.4, 33.8, 34.1, 1.6)
    crown_wall = s.lamp("世贸 · 常态暖白塔冠背板", "#a4a095", "#bcbab0")
    s.box(crown, 136, top, crown_wall, True)
    for u in (6.1, 46.3):
        s.rod((u, 4.0, 1.0), (u, 135.6, 1.0), 0.14, s.metal, 4)
    fascia = glazing(
        s,
        "世贸商城 · 展示与门厅",
        "exhibition",
        levels[:12],
        65,
        zone=lambda n: "lobby" if n == 1 else "display",
    )
    envelope = [(0, 6), (4, 0), (250, 0), (250, 108), (47, 108), (35, 103), (0, 59)]
    # The west tower continues to ground; cut its outline from the roof and
    # give its tower walls independent silver spandrels all the way down.
    footprint = Polygon(envelope)
    tower_poly = Polygon(tower)
    remainder = footprint.difference(tower_poly)
    for poly in getattr(remainder, "geoms", [remainder]):
        s.cap(
            list(poly.exterior.coords)[:-1],
            52.8,
            s.gray,
            [list(h.coords)[:-1] for h in poly.interiors],
        )
    s.wall(envelope, 0, 52.8)
    # The podium address faces the viaduct. Its stone-clad outer wall has small,
    # vertically aligned punched squares and one deeply glazed central bay.
    stone = s.matte("世贸商城 · 浅银灰板石", "#c4c4b9", 0.14, 0.65)
    piers = s.matte("世贸商城 · 暖灰框架竖梃", "#b4b5aa", 0.18, 0.57)
    for a, b in zip(envelope, envelope[1:] + envelope[:1]):
        if abs(a[1]) < 0.1 and abs(b[1]) < 0.1:
            continue
        w = math.dist(a, b)
        coords = [
            (a[0], 0, a[1]),
            (a[0], 52.8, a[1]),
            (b[0], 52.8, b[1]),
            (b[0], 0, b[1]),
        ]
        s.quad(fascia, coords, [(0, 1), (0, 0), (w / 65, 0), (w / 65, 1)])
    # Use a single base/emission material for the whole punched-stone facade.
    rng = random.Random(2299)
    w, h = 1536, 400
    day = Image.new("RGB", (w, h), (192, 194, 185))
    dark = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(day)
    e = ImageDraw.Draw(dark)
    pix = lambda u: round(w * u / 250)
    yp = lambda y: round(h * (1 - y / 52.8))
    active_floors = {1, 2, 4, 7, 10}
    for col in np.arange(0, 251, 1.6):
        d.line((pix(col), 0, pix(col), h), fill=(179, 181, 174))
    for q in range(0, h, 10):
        d.line((0, q, w, q), fill=(182, 184, 176))
    for f, (lo, hi) in enumerate(pairwise(levels[:12]), 1):
        for j, u in enumerate(np.arange(4, 249, 3.75)):
            ww = 2.53 if f <= 2 else 1.62
            x0, x1 = pix(u), pix(u + ww)
            y0, y1 = yp(hi - 0.78), yp(lo + 1.12)
            v = (54, 70, 73) if f > 2 else (79, 98, 99)
            d.rectangle((x0 - 1, y0 - 1, x1 + 1, y1 + 1), fill=(165, 171, 164))
            d.rectangle((x0, y0, x1, y1), fill=tint(v, rng.uniform(-5, 4)))
            d.line((x0 + 1, y0 + 1, x1, y0 + 1), fill=tint(v, 8))
            if f in active_floors and (j // 4 + f * 3) % 9 in (0, 3):
                e.rectangle(
                    (x0 + 1, y0 + 1, x1 - 1, y1 - 1),
                    fill=(127, 122, 103) if f != 1 else (161, 148, 119),
                )
    for a, b in [(127, 145)]:
        for u in np.arange(a, b, 2.45):
            x0, x1 = pix(u), pix(min(b, u + 2.45)) - 1
            d.rectangle((x0, 12, x1, h - 2), fill=(77, 107, 112))
            d.line((x0, 11, x0, h), fill=(150, 162, 160))
            e.rectangle((x0 + 2, yp(10), x1 - 1, h - 8), fill=(150, 140, 115))
        for y in levels[:11]:
            d.line((pix(a), yp(y), pix(b), yp(y)), fill=(128, 143, 144), width=2)
    for u in [51, 78, 104, 126.8, 145.5, 169, 195, 223, 248]:
        d.rectangle((pix(u), 0, pix(u + 0.45), h), fill=(169, 174, 169))
    # Aiming the wall washers at stone leaves the dark openings intact. The
    # central entrance is independently lit and the projecting fins catch more light.
    x = np.linspace(0, 250, w)[None, :]
    y = np.linspace(52.8, 0, h)[:, None]
    spill = sum(
        np.exp(-0.5 * ((x - u) / (1.6 + 0.11 * y)) ** 2)
        for u in (52, 78, 103, 125, 146, 169, 195, 223, 248)
    )
    spill = spill * np.clip((1 - y / 76) * 1.15, 0.23, 1)
    stone_pixels = np.asarray(day)[:, :, 0] > 152
    wash = np.clip((0.055 + 0.47 * spill) * stone_pixels, 0, 0.55)
    warmwash = (wash[:, :, None] * np.array([121, 127, 122])).astype("uint8")
    dark = Image.fromarray(np.maximum(np.asarray(dark), warmwash))
    front = s.mesh.material(
        "延安室内 · 世贸展贸裙房石墙方窗",
        texture=encoded(day),
        emissive="#d9d6d0",
        emissive_texture=encoded(dark),
        rough=0.66,
        metal=0.13,
    )
    s.quad(
        front,
        [(51, 0, 0), (51, 52.8, 0), (250, 52.8, 0), (250, 0, 0)],
        [(51 / 250, 1), (51 / 250, 0), (1, 0), (1, 1)],
    )
    fin_light = s.lamp("世贸 · 常态石柱暖白洗墙", "#737970", "#b8b9af")
    for u in [55, 79, 104, 126.8, 145.5, 169, 195, 223, 248]:
        s.box(rectangle(u, -0.42, 0.72, 0.58), 0.4, 52.9, fin_light)
    s.box(rectangle(51, -0.56, 199, 1.0), 51.9, 52.9, stone)
    s.box(rectangle(51, -0.48, 199, 0.84), 48.1, 48.8, piers)
    s.box(rectangle(125.3, -4.8, 22.7, 5.2), 7.3, 7.78, s.metal)
    for u in (126, 132.7, 140.2, 147):
        s.rod((u, 0.05, -4.25), (u, 7.3, -4.25), 0.16, s.metal)
    s.entrance((130.2, -0.18), (142.2, -0.18), 3)
    roofs = s.matte("世贸 · 蓝绿采光天棚", "#639187", 0.35, 0.34)

    def vault(x, z, length, depth, height, across=False):
        # Long glass roof and the much smaller perpendicular entrance spine
        # are both visible in the independent orthophotos.
        def pt(t, v):
            return (
                x + v if across else x + t,
                52.95 + height * math.sin(math.pi * v / depth),
                z + t if across else z + v,
            )

        steps = 10
        for i in range(steps):
            v = i * depth / steps
            v2 = (i + 1) * depth / steps
            s.quad(roofs, [pt(0, v), pt(length, v), pt(length, v2), pt(0, v2)])
            if i % 2 == 0:
                s.rod(pt(0, v), pt(length, v), 0.10, s.metal, 4)
        for t in np.arange(0, length + 0.1, 3.3):
            for i in range(steps):
                s.rod(
                    pt(t, i * depth / steps),
                    pt(t, (i + 1) * depth / steps),
                    0.09,
                    s.metal,
                    4,
                )

    vault(96, 54, 72, 30.5, 3.6)
    vault(130.5, 2, 40.8, 9.9, 2.1, True)
    # Terrace cores and service courts remain low enough to preserve the
    # continuous podium skyline. The large rectangular centre light well is open.
    for x, z, ww, dd, height in [
        (55, 86, 35, 17, 2.7),
        (93, 91, 39, 11, 1.9),
        (185, 89, 16, 12, 3.2),
        (213, 59, 27, 37, 2.8),
        (219, 12, 22, 30, 3.3),
        (148, 16, 42, 10, 2.1),
        (74, 10, 27, 11, 1.4),
    ]:
        s.box(rectangle(x, z, ww, dd), 52.75, 52.8 + height, s.soffit)
        s.box(
            rectangle(x + 1.2, z + 1.2, ww - 2.4, dd - 2.4),
            52.8 + height,
            53 + height,
            s.gray,
        )
    glow = s.lamp("世贸 · 塔冠檐线与大堂银白灯", "#e8e4d8")
    fascia_light = s.lamp("世贸 · 常态塔身横向线光", "#c0c4ba", "#c1c3bd")
    for level, y in enumerate(levels[1:], 1):
        if level in (1, 2, 12):
            continue
        s.strip((8, 1.015), (44.5, 1.015), y - 0.43, 0.27, fascia_light)
        s.strip((1.31, 6), (1.31, 42.5), y - 0.43, 0.23, fascia_light)
        s.strip((50.99, 7), (50.99, 42), y - 0.43, 0.18, fascia_light)
    s.strip((51, -0.59), (249, -0.59), 52.4, 0.21, fascia_light)
    for u, v in [(0.85, 2.7), (49.9, 2.7)]:
        s.rod((u, 53, v), (u, 132.3, v), 0.068, glow)
    s.sign(
        "世贸 · 塔冠临路标识",
        "ShanghaiMart",
        [(9, 130.7, 0.94), (9, 132.7, 0.94), (41.8, 132.7, 0.94), (41.8, 130.7, 0.94)],
        "#d84578",
        glow=True,
    )
    s.sign(
        "世贸 · 西侧塔冠标识",
        "ShanghaiMart",
        [
            (1.26, 130.7, 42.6),
            (1.26, 132.7, 42.6),
            (1.26, 132.7, 9.2),
            (1.26, 130.7, 9.2),
        ],
        "#d84c70",
        glow=True,
    )
    # Simple three-colour pictorial mark on the light crown, in the location
    # visible in the owner's skyline photo and the municipal lighting plates.
    amber = s.lamp("世贸 · 顶部琥珀标识", "#e6b157", "#d3a449")
    red = s.lamp("世贸 · 顶部朱红标识", "#ef5949", "#ba5345")
    berry = s.lamp("世贸 · 顶部绛红标识", "#b75a87", "#9b5778")
    for mat, pts in [
        (amber, [(19, 137.0), (28, 140.5), (37, 138.4), (27, 139.2)]),
        (red, [(18, 137.2), (27.5, 139.3), (34, 137.4), (24, 138.1)]),
        (berry, [(17, 136.95), (24.8, 138.3), (32.3, 137.2), (23.8, 137.5)]),
    ]:
        s.quad(mat, [(u, y, 9.32) for u, y in pts])


BUILDERS = {
    "longemont": longemont,
    "liu-haisu": museum,
    "intl-trade": trade_center,
    "shanghaimart": shanghaimart,
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", choices=BUILDERS)
    args = parser.parse_args()
    survey = json.loads(SURVEY.read_text())
    OUT.mkdir(parents=True, exist_ok=True)
    for rec in survey["sites"]:
        slug = rec["id"].removeprefix("yanan-west-")
        if args.only and slug != args.only:
            continue
        s = Site(rec)
        BUILDERS[slug](s)
        gx, gz = zip(*s.extent)
        name = rec["id"]
        path = OUT / (name + ".glb")
        s.mesh.write(path)
        subprocess.run(
            ["node", str(ROOT / "tools/compress_circuit_models.mjs"), str(path)],
            check=True,
        )
        public = {k: v for k, v in rec.items() if k != "basis"}
        public.update(
            bounds=[
                round(min(gx), 2),
                round(min(gz), 2),
                round(max(gx), 2),
                round(max(gz), 2),
            ],
            walls=s.walls,
            facadeProfiles=s.elevation,
            projection=survey["projection"],
            sources=rec["sources"] + survey["commonSources"],
            sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
            license="Original game mesh and procedural texture artwork; OSM building footprints © OpenStreetMap contributors, ODbL 1.0. Reference images are not embedded.",
        )
        path.with_suffix(".json").write_text(
            json.dumps(public, ensure_ascii=False, indent=2) + "\n"
        )


if __name__ == "__main__":
    main()
