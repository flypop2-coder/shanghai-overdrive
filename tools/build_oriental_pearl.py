"""Reconstruct the exposed Oriental Pearl tower above its licensed, positioned entrance model.

Run with numpy, Pillow and shapely 2: python tools/build_oriental_pearl.py
The original registered entrance and landscaping come from the prior asset revision.
Pass --source to rebuild from that GLB without a git checkout.
"""

import argparse
import hashlib
import math
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image, ImageDraw

from build_lujiazui_finishes import Writer, read_glb, accessor, pbr


ROOT = Path(__file__).resolve().parents[1]
DEST = Path("dist/assets/shanghai/oriental-pearl.glb")
REVISION = "8711a0733d6d92788747bf697e1acb77a79dffe6"
TAU = math.tau
SLUG = "oriental-pearl"
# Surveyed centre locations retained from the registered entrance model (+Z south).
AXES = np.array([[-7.31, -8.31], [10.74, -1.96], [-3.59, 10.05]])
REFERENCES = [
    (
        "上海市土木工程学会 · 东方明珠工程结构与三大球直径",
        "https://www.cnssce.org/50/201308/1220.html",
    ),
    (
        "上海市土木工程学会 · 三筒支撑体系与斜撑角度",
        "https://www.cnssce.org/52/201102/1152.html",
    ),
    (
        "建筑师沈立东访谈 · 三根竖筒与七组横梁",
        "https://www.cnssce.org/38/202010/2537.html",
    ),
    (
        "华东建筑设计院设计团队 · 斜筒布置和球体",
        "https://www.jfdaily.com/wx/detail.do?id=12785",
    ),
    (
        "华建集团环境院 · 339 至 351 米太空舱改造",
        "https://www.archina.com/index.php?a=show&g=works&id=16804&m=index",
    ),
    (
        "上海市文化和旅游局 · 塔身、横梁、上球和下球实景",
        "https://whlyj.sh.gov.cn/cysc/20250909/1572aca0c1ec4ea5b98c5a41b9a5e9e2.html",
    ),
    (
        "J Hotel 上海中心 · 东方明珠下球近照",
        "https://www.jhotel-shanghai.com/en/shanghai-destination/",
    ),
    (
        "上海东方明珠 2015-05-16 · 白天远摄，球面、天线和横梁",
        "https://commons.wikimedia.org/wiki/File:Shanghai_Oriental_Pearl_Tower-20150516-RM-130617.jpg",
    ),
    (
        "上海市绿化市容局 · 东方明珠和陆家嘴媒体立面",
        "https://lhsr.sh.gov.cn/ywdt/20230607/7f6a917e-ee2d-418e-ac52-1aa83275b9bb.html",
    ),
    (
        "上海广播电视台 · 实拍下球灯带、玻璃和分区投光",
        "https://www.smg.cn/review/201405/0163837.html",
    ),
    (
        "外滩隔江实拍 · 两球点光源和观景层底托，2014-11-15",
        "https://commons.wikimedia.org/wiki/File:2014.11.15.193321_Oriental_Pearl_Tower_at_night_Pudong_Shanghai.jpg",
    ),
    (
        "上海青年报现场报道 · 下球十周年点阵字幕",
        "https://news.sohu.com/20041118/n223053317.shtml",
    ),
    (
        "东方明珠运营方 · 三十周年及塔身主题亮灯活动",
        "https://www.opg.cn/cn/newsCenter/newsInfo/1861309550878580736.html",
    ),
]


def unit(v):
    return v / np.maximum(1.0e-10, np.linalg.norm(v, axis=-1, keepdims=True))


def rose_panes(upper):
    # Coated triangular panes on the dome catch the sky; the lowest panels of
    # each ribbon face the street. The narrow silver caps have their own finish.
    w, h = 3072, 768
    img = Image.new("RGB", (w, h))
    orm = Image.new("RGB", (w, h))
    normal = Image.new("RGB", (w, h))
    dc, dr, dn = (ImageDraw.Draw(im) for im in (img, orm, normal))
    rows, cols = (9, 40) if upper else (4, 48)
    # Stops in glTF's top-to-bottom UV, fitted to the daylight telephoto.
    palette = (
        [(161, 126, 123), (169, 111, 120), (179, 85, 118),
         (161, 67, 100), (123, 50, 79), (64, 57, 71)]
        if upper else
        [(207, 132, 151), (186, 91, 122), (175, 76, 111),
         (130, 55, 87), (103, 46, 72), (75, 42, 61)]
    )
    dx, dy = w / cols, h / rows
    for j in range(rows):
        for i in range(-1, cols + 1):
            x = (i + (j % 2) * 0.5) * dx
            for k, pts in enumerate(
                [
                    [(x, j * dy), (x + dx, j * dy), (x + dx / 2, (j + 1) * dy)],
                    [
                        (x, j * dy),
                        (x + dx / 2, (j + 1) * dy),
                        (x - dx / 2, (j + 1) * dy),
                    ],
                ]
            ):
                # Matching the seed across the azimuth seam keeps the glass and
                # its reflection continuous at the back of the dome.
                rng = np.random.default_rng(509 + (i % cols) * 5 + j * 401 + k)
                t = np.clip((j + (0.32 if not k else 0.68)) / rows, 0, 1) * 5
                a = min(4, math.floor(t))
                c = np.array(palette[a]) * (a + 1 - t) + np.array(palette[a + 1]) * (t - a)
                c *= rng.uniform(0.945, 1.055)
                dc.polygon(pts, fill=tuple(c.astype(int)), outline=(175, 144, 155), width=2)
                dr.polygon(pts, fill=(255, int(rng.uniform(46, 64)), int(rng.uniform(105, 125))),
                           outline=(255, 98, 173), width=2)
                lean = 14 if upper else 10
                dn.polygon(pts, fill=(int(128 + rng.uniform(-5, 5)),
                                     int(128 + (1 if k else -1) * lean), 254),
                           outline=(128, 128, 255), width=2)
    return [im.resize((1024, 256), Image.Resampling.LANCZOS) for im in (img, orm, normal)]


# One entry per real horizontal ring in the glass. The room behind the
# gallery gap remains visible. Counts around the hidden side are estimates.
PEARL_FIXTURES = {
    False: (40, 40, 40, 40, 40, 40),
    True: (16, 24, 32, 36, 40, 40, 40, 40, 40),
}


def media_lamps(upper):
    """Three original lighting cues in RGB for the six/nine-row sphere arrays.

    The west-facing signs are upright from the Bund, and repeat on the opposite
    bank. A texel gives the drive level of a whole fixture, not a painted pixel.
    The shader renders the optical core and halo in metres on the actual pane.
    """
    rows = PEARL_FIXTURES[upper]
    w, h = 1024, 256
    im = np.empty((h, w, 3), dtype=np.uint8)
    # The five-row fixtures can form the documented "10" anniversary display.
    # SH and the pearl/star are original, brand-free festival cues.
    signs = {
        "city": ["1110101", "1000101", "1110111", "0010101", "1110101"],
        "ten":  ["0100111", "1100101", "0100101", "0100101", "1110111"],
        "heart":["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"],
        "star": ["0001000", "0011100", "1111111", "0011100", "0001000"],
    }
    for j, count in enumerate(rows):
        offset = (j % 2) * 0.5 if upper else 0
        # As seen from the west, reading direction is decreasing azimuth.
        angle = ((np.arange(w) + 0.5) / w * count - offset)
        cell = np.floor(angle + 0.5)
        # Two sides with their optical meridians pointing towards the west Bund
        # and Pudong respectively. Signs stay fixed on the building as the player moves.
        period = count // 2
        column = ((round(0.476 * count - offset) - cell + period // 2) % period - period // 2).astype(int)
        longitude = (cell + offset) / count * TAU
        def stamp(name):
            pixels = signs[name]
            # At promenade level the uppermost rings are foreshortened or
            # hidden by the dome. Place the sign on the visible front rows.
            first_row = len(rows) - len(pixels) if upper else (len(rows) - len(pixels)) // 2
            y = j - first_row
            if not 0 <= y < len(pixels):
                return np.zeros(w)
            bits = np.array([int(b) for b in pixels[y]])
            x = column + len(bits) // 2
            return np.where((x >= 0) & (x < len(bits)), bits[np.clip(x, 0, len(bits) - 1)], 0)
        if upper:
            # An architectural cue retains a field of visible champagne lamps.
            pearl = 0.13 + 0.87 * stamp("star")
            gold = 0.12 + 0.88 * np.maximum(0, np.cos(longitude * 2.0 + j * 0.95)) ** 4
            red = 0.08 + 0.92 * stamp("heart")
        else:
            sides = np.clip((abs(column) - 4.0) / 2.0, 0, 1)
            pearl = np.maximum(stamp("city"), sides * (0.31 + 0.28 * np.cos(j * 0.92 - longitude * 2)))
            gold = np.maximum(stamp("ten"), sides * (0.36 + 0.30 * np.sin(j - longitude * 2)))
            red = np.maximum(stamp("heart"), sides * (0.29 + 0.26 * np.sin(j + longitude * 2)))
        linear = np.stack([pearl, gold, red], axis=-1)
        # Three.js correctly decodes glTF emissive images from sRGB to linear.
        rgb = np.where(linear <= .0031308, 12.92 * linear, 1.055 * np.power(linear, 1 / 2.4) - .055)
        im[round(j * h / len(rows)):round((j + 1) * h / len(rows))] = np.uint8(np.rint(255 * np.clip(rgb, 0, 1)))
    return Image.fromarray(im)


def skin_tile():
    sz = 256
    a = np.random.default_rng(404).normal(0, 1.0, (sz, sz, 1))
    im = Image.fromarray(np.uint8(np.clip([207, 202, 195] + a, 0, 255)))
    d = ImageDraw.Draw(im)
    for y in (0, 64, 128, 192):
        d.line((0, y, sz, y), fill=(179, 175, 169))
        d.line((0, y + 1, sz, y + 1), fill=(214, 209, 201))
    return im


def record(wr, role, label, rgb, metal, rough, em=(0, 0, 0), image=None, light=None):
    m = pbr(label, SLUG, role, rgb, em, metal, rough)
    if image is not None:
        m["pbrMetallicRoughness"]["baseColorTexture"] = wr.tex(wr.texture(label, image))
    if light is not None:
        m["emissiveTexture"] = wr.tex(wr.texture(label + " · programmed fixtures", light, "PNG"))
    wr.doc["materials"].append(m)
    return len(wr.doc["materials"]) - 1


class Surface:
    def __init__(self):
        self.parts = []

    def add(self, p, n, f, uv=None):
        p, n, f = np.asarray(p), np.asarray(n), np.asarray(f, dtype=int)
        uv = np.zeros((len(p), 2)) if uv is None else np.asarray(uv)
        self.parts.append((p, n, f, uv))

    def bake(self, wr, mat):
        p, n, f, uv = [], [], [], []
        start = 0
        for xyz, norm, tri, coords in self.parts:
            p.append(xyz)
            n.append(norm)
            f.append(tri + start)
            uv.append(coords)
            start += len(xyz)
        xyz = np.vstack(p).astype("<f4")
        norm = np.vstack(n).astype("<f4")
        indices = np.vstack(f)
        coords = (
            np.vstack(uv)[indices]
            if "baseColorTexture" in wr.doc["materials"][mat]["pbrMetallicRoughness"]
            else None
        )
        wr.primitive(xyz, norm, indices, coords, None, mat)


def rows(surface, p, n, v):
    """Open surface rings in bottom-to-top order, outward winding, seam split."""
    p = np.asarray(p)
    n = np.asarray(n)
    count = p.shape[1] - 1
    u = np.linspace(0, 1, count + 1)
    uv = np.stack(np.meshgrid(u, v), axis=-1)
    i = (
        np.arange(len(p) - 1)[:, None] * (count + 1) + np.arange(count)[None, :]
    ).ravel()
    j = i + count + 1
    f = np.vstack((np.column_stack((i, j, i + 1)), np.column_stack((i + 1, j, j + 1))))
    surface.add(p.reshape(-1, 3), n.reshape(-1, 3), f, uv.reshape(-1, 2))


def lathe(surface, profile, *, segments=56, centre=(0, 0), v=None):
    angle = np.linspace(0, TAU, segments + 1)
    x, z = np.cos(angle), np.sin(angle)
    h, r = np.array(profile).T
    if v is None:
        v = (h.max() - h) / max(0.001, np.ptp(h))
    p = np.stack(
        (
            r[:, None] * x + centre[0],
            np.broadcast_to(h[:, None], (len(h), len(x))),
            r[:, None] * z + centre[1],
        ),
        -1,
    )
    slope = np.arctan2(np.gradient(r), np.gradient(h))
    n = np.stack(
        (
            np.cos(slope)[:, None] * x,
            np.broadcast_to(-np.sin(slope)[:, None], p.shape[:2]),
            np.cos(slope)[:, None] * z,
        ),
        -1,
    )
    rows(surface, p, n, v)


def globe(surface, cy, r, lo, hi, *, segments=64, steps=None, uv_range=(1, 0)):
    ang = np.arcsin(np.clip((np.array([lo, hi]) - cy) / r, -1, 1))
    a = np.linspace(
        *ang, max(3, math.ceil((ang[1] - ang[0]) * 13)) if steps is None else steps
    )
    profile = [(cy + r * math.sin(q), max(0.025, r * math.cos(q))) for q in a]
    lathe(surface, profile, segments=segments, v=np.linspace(*uv_range, len(profile)))


def member(surface, a, b, r, segments=16, top=None, repeat=1):
    a, b = np.array(a), np.array(b)
    d = unit(b - a)
    u = unit(np.cross(d, [0, 0, 1] if abs(d[2]) < 0.85 else [1, 0, 0]))
    v = np.cross(u, d)
    angle = np.linspace(0, TAU, segments + 1)
    normals = u * np.cos(angle[:, None]) + v * np.sin(angle[:, None])
    rows(
        surface,
        [a + r * normals, b + (top or r) * normals],
        [normals, normals],
        [repeat, 0],
    )


def retain_podium(doc, body, concrete, metal):
    # Recover connected parts by geometric vertex (UV seams split GLB vertices).
    for prim in doc["meshes"][0]["primitives"]:
        mat = prim["material"]
        if mat not in (2, 3):
            continue
        p = accessor(doc, body, prim["attributes"]["POSITION"])
        n = accessor(doc, body, prim["attributes"]["NORMAL"]) / 32767
        f = accessor(doc, body, prim["indices"]).reshape(-1, 3)
        _, weld = np.unique(np.round(p, 3), axis=0, return_inverse=True)
        ids = weld.reshape(-1)[f]
        parents = np.arange(weld.size)

        def root(j):
            while j != parents[j]:
                parents[j] = parents[parents[j]]
                j = parents[j]
            return j

        for a, b, c in ids:
            r = root(a)
            parents[root(b)] = parents[root(c)] = r
        groups = np.array([root(a) for a in ids[:, 0]])
        for g in np.unique(groups):
            ix = f[groups == g]
            xyz = p[ix]
            if xyz[:, :, 1].max() > 65:
                continue
            # Disconnected end caps of tall structural tubes will be enclosed.
            if np.ptp(xyz[:, :, 1]) < 0.02 and xyz[:, :, 1].min() > 12:
                continue
            use, remap = np.unique(ix, return_inverse=True)
            (concrete if mat == 2 else metal).add(p[use], n[use], remap.reshape(-1, 3))


def beam(surface, axis_a, axis_b, h0, h1, width):
    a, b = axis_a, axis_b
    v = unit(b - a)
    offset = np.array([-v[1], v[0]]) * width * 0.5
    xy = [a + offset, b + offset, b - offset, a - offset]
    lo = np.array([[x, h0, z] for x, z in xy])
    hi = lo.copy()
    hi[:, 1] = h1
    for i in range(4):
        j = (i + 1) % 4
        quad = np.array([lo[j], lo[i], hi[i], hi[j]])
        normal = unit(np.cross(quad[1] - quad[0], quad[2] - quad[0]))
        surface.add(
            quad,
            np.tile(normal, (4, 1)),
            [[0, 1, 2], [0, 2, 3]],
            [[0, 1], [1, 1], [1, 0], [0, 0]],
        )
    for ring, k in [(lo, -1), (hi, 1)]:
        surface.add(ring, [[0, k, 0]] * 4, [[0, 1, 2], [0, 2, 3]])


def antenna(surface, trim):
    # The antenna is a stepped steel mast. Open its braced bays above the
    # space capsule, and keep the low central feed and safety galleries visible.
    for y0, y1, r0, r1, bays in [
        (350.0, 354, 4.5, 3.5, 2),
        (354, 386, 2.7, 2.3, 12),
        (386, 416, 1.74, 1.32, 11),
        (416, 448, 0.97, 0.72, 11),
        (448, 467.95, 0.56, 0.33, 7),
    ]:
        member(surface, [0, y0, 0], [0, y1, 0], r0 * 0.45, 16, top=r1 * 0.44)
        for k in range(bays):
            t = k / bays
            e = (k + 1) / bays
            y, yy = y0 + (y1 - y0) * t, y0 + (y1 - y0) * e
            r, rr = r0 + (r1 - r0) * t, r0 + (r1 - r0) * e
            for q in range(4):
                a = q * TAU / 4 + 0.2
                b = a + TAU / 4

                def point(th, sy, sr):
                    return [math.cos(th) * sr, sy, math.sin(th) * sr]

                a0, b0, a1, b1 = (
                    point(a, y, r),
                    point(b, y, r),
                    point(a, yy, rr),
                    point(b, yy, rr),
                )
                member(surface, a0, a1, max(0.06, r * 0.09), 5)
                member(surface, a0, b0, max(0.04, r * 0.052), 5)
                member(
                    surface,
                    a0 if k % 2 else b0,
                    b1 if k % 2 else a1,
                    max(0.035, r * 0.043),
                    5,
                )
        if y1 < 449:
            lathe(
                trim,
                [
                    (y1 - 0.75, r1 * 1.1),
                    (y1 - 0.35, r1 * 1.44),
                    (y1 + 0.1, r1 * 1.44),
                    (y1 + 0.28, r1 * 1.05),
                ],
                segments=24,
            )
    member(surface, [0, 466.4, 0], [0, 468, 0], 0.24, 10, top=0.09)


def build(raw):
    doc, body = read_glb(raw)
    wr = Writer(doc)
    lower, rough_l, relief_l = rose_panes(False)
    upper, rough_u, relief_u = rose_panes(True)
    silver = Image.new("RGB", (256, 256), (190, 193, 195))
    d = ImageDraw.Draw(silver)
    for x in range(0, 256, 32):
        d.line((x, 0, x, 255), fill=(160, 166, 169))
    for y in range(0, 256, 96):
        d.line((0, y, 255, y), fill=(174, 177, 179))
    concrete = skin_tile()
    band = Image.new("RGB", (256, 64), (155, 57, 99))
    bd = ImageDraw.Draw(band)
    for i in range(8):
        x = 32 * i
        bd.rectangle(
            (x, 4, x + 30, 59), fill=(158 + i % 3 * 6, 65 + i % 3 * 4, 101 + i % 3 * 5)
        )
        bd.line((x, 0, x, 63), fill=(79, 58, 68), width=2)
    bd.line((0, 3, 255, 3), fill=(182, 138, 155), width=2)
    gallery = Image.new("RGB", (1024, 32), (41, 47, 53))
    dg = ImageDraw.Draw(gallery)
    for i in range(64):
        x = i * 16
        c = [82 + i % 3 * 3, 72 + i % 5 * 3, 84 + i % 4 * 2]
        dg.rectangle((x + 1, 3, x + 14, 28), fill=tuple(c))
        dg.line((x + 1, 27, x + 14, 27), fill=(117, 122, 128))
    specs = [
        ("podium", "Registered entrance pavilions", (194, 191, 185), 0.1, 0.65),
        (
            "concrete",
            "Three concrete shafts and three raking struts",
            (255, 255, 255),
            0.03,
            0.79,
            (0.015, 0.014, 0.02),
            concrete,
        ),
        (
            "pearl-shell",
            "Radial silver aluminium cladding",
            (255, 255, 255),
            0.47,
            0.39,
            (0.018, 0.018, 0.02),
            silver,
        ),
        (
            "lower-pearl-glass",
            "Lower globe · ruby triangular mirror glass",
            (255, 255, 255),
            1.0,
            1.0,
            (0.016, 0.009, 0.014),
            lower,
            media_lamps(False),
        ),
        (
            "upper-pearl-glass",
            "Upper globe · rose triangular mirror glass",
            (255, 255, 255),
            1.0,
            1.0,
            (0.016, 0.009, 0.014),
            upper,
            media_lamps(True),
        ),
        (
            "observation-ring",
            "Recessed panoramic glazing",
            (255, 255, 255),
            0.38,
            0.22,
            (0.024, 0.033, 0.037),
            gallery,
        ),
        ("deck-edge", "Silver galleries and beam faces", (176, 177, 174), 0.40, 0.4),
        (
            "capsule",
            "Rose beam windows and capsule glazing",
            (255, 255, 255),
            0.39,
            0.25,
            (0.095, 0.016, 0.045),
            band,
        ),
        (
            "antenna",
            "Antenna and RF framework",
            (180, 178, 172),
            0.42,
            0.43,
            (0.04, 0.04, 0.045),
        ),
    ]
    ids = [record(wr, *s) for s in specs]
    for i, orm, normal in [(3, rough_l, relief_l), (4, rough_u, relief_u)]:
        m = wr.doc["materials"][ids[i]]
        m["pbrMetallicRoughness"]["metallicRoughnessTexture"] = wr.tex(
            wr.texture(m["name"] + " · coatings and gaskets", orm, "PNG")
        )
        m["normalTexture"] = wr.tex(wr.texture(m["name"] + " · tilted glass panes", normal, "PNG"))
        m["extras"]["lujiazui"]["fixtureRows"] = list(PEARL_FIXTURES[i == 4])
    silver_tex = wr.doc["materials"][ids[2]]["pbrMetallicRoughness"]["baseColorTexture"]
    silver_tex.update(wr.tex(silver_tex["index"], scale=(12, 3)))
    parts = [Surface() for _ in ids]
    base, shafts, shell, rose_l, rose_u, windows, edge, pods, mast = parts
    retain_podium(doc, body, base, edge)
    for x, z in AXES:
        member(shafts, (x, 7, z), (x, 286, z), 4.5, 40, repeat=279 / 12)
    for theta in (math.radians(168), math.radians(288), math.radians(48)):
        dx, dz = math.cos(theta), math.sin(theta)
        foot = 56.8
        r = foot - (93 - 3.7) / math.tan(math.radians(59))
        member(
            shafts,
            (foot * dx, 3.7, foot * dz),
            (r * dx, 93, r * dz),
            3.5,
            36,
            repeat=8.5,
        )
    # The five suspended hotel pods sit behind the beams. A sixth visible
    # bridge at the roof of the lower sphere shares the same window rhythm.
    for k, h in enumerate((118.4, 141, 164.25, 187.5, 210.75, 234)):
        if k:
            globe(shell, h - 0.9, 6.2, h - 7.1, h + 3, segments=24, steps=10)
        for i, a in enumerate(AXES):
            b = AXES[(i + 1) % 3]
            for lo, hi, mat, width in [
                (-3.0, -1.13, edge, 4.15),
                (-1.13, 1.0, pods, 4.0),
                (1.0, 2.8, edge, 4.15),
            ]:
                beam(mat, a, b, h + lo, h + hi, width)
            # Low maintenance rails above the connecting beam are visible in
            # the municipal side view. They stop against the two concrete tubes.
            along = unit(b - a)
            for sign in (-1, 1):
                shift = sign * 1.86 * np.array([-along[1], along[0]])
                st, en = a + 4.15 * along + shift, b - 4.15 * along + shift

                def pt(v, y):
                    return [v[0], y, v[1]]

                member(edge, pt(st, h + 3.59), pt(en, h + 3.59), 0.045, 5)
                for t in np.linspace(0, 1, 5):
                    xz = st * (1 - t) + en * t
                    member(edge, pt(xz, h + 2.80), pt(xz, h + 3.59), 0.038, 5)
    # The lower ball has two narrow glass belts, a recessed gallery between
    # them and two rows of portholes punched into the surrounding silver caps.
    cy, r = 93, 25
    for lo, hi, mat in [
        (68, 84.25, shell),
        (84.25, 91.4, rose_l),
        (94.4, 100.8, rose_l),
        (100.8, 118, shell),
    ]:
        globe(
            mat,
            cy,
            r,
            lo,
            hi,
            uv_range=(1, 0.5) if lo == 84.25 else (0.5, 0) if lo == 94.4 else (1, 0),
        )
    lathe(windows, [(91.36, 24.86), (91.5, 24.24), (94.28, 24.24), (94.4, 24.92)])
    for h in (91.4, 94.4):
        lathe(
            edge,
            [(h - 0.13, 24.8), (h - 0.10, 25.05), (h + 0.09, 25.05), (h + 0.13, 24.85)],
        )
    for h, count in [(81, 44), (105.4, 44)]:
        rr = math.sqrt(r * r - (h - cy) ** 2)
        for i in range(count):
            a = TAU * (i + 0.25) / count
            axis = unit(np.array([rr * math.cos(a), h - cy, rr * math.sin(a)]))
            center = np.array([0.0, cy, 0.0]) + axis * r
            u = np.array([-math.sin(a), 0, math.cos(a)])
            v = np.cross(u, axis)
            th = np.linspace(0, TAU, 13)
            border = (
                center
                + axis * 0.07
                + np.cos(th)[:, None] * u * 0.57
                + np.sin(th)[:, None] * v * 0.61
            )
            verts = np.vstack([center + axis * 0.09, border])
            f = [[0, j + 2, j + 1] for j in range(12)]
            windows.add(verts, np.tile(axis, (len(verts), 1)), f)
    # Upper bulb: suspended bowl, public outdoor gallery at 259 metres,
    # panoramic deck at 263 metres and the faceted crown above it.
    globe(shell, 272.5, 22.5, 250, 258.9)
    lathe(edge, [(258.7, 17.6), (259.0, 19.35), (259.4, 19.45)])
    lathe(windows, [(259.35, 18.85), (261.15, 19.56)])
    for i in range(68):
        a = TAU * i / 68
        member(
            edge,
            (19.06 * math.cos(a), 259.30, 19.06 * math.sin(a)),
            (19.6 * math.cos(a), 261.20, 19.6 * math.sin(a)),
            0.075,
            5,
        )
    lathe(edge, [(261.1, 19.48), (261.32, 20.09), (262.7, 20.25), (262.84, 20.2)])
    globe(rose_u, 272.5, 22.5, 262.80, 295)
    lathe(shafts, [(292.7, 5.8), (299, 4.72), (306, 4.35)], segments=40, v=[1, 0.5, 0])
    lathe(mast, [(305.7, 4.35), (306.4, 3.95), (339.2, 3.75)])
    for h in np.arange(307, 336.5, 2.1):
        lathe(
            edge,
            [(h, 3.94), (h + 0.10, 4.14), (h + 0.26, 4.14), (h + 0.30, 3.94)],
            segments=40,
        )
    for i in range(12):
        a = TAU * i / 12
        member(
            mast,
            [4.1 * math.cos(a), 307.0, 4.1 * math.sin(a)],
            [4.1 * math.cos(a), 338.8, 4.1 * math.sin(a)],
            0.12,
            7,
        )
    lathe(edge, [(305.3, 4.6), (305.7, 5.6), (306.1, 5.65), (306.5, 4.6)])
    for lo, hi, mat in [
        (338, 342.4, shell),
        (342.4, 345.1, pods),
        (345.1, 345.7, edge),
        (345.7, 347.8, pods),
        (347.8, 352, shell),
    ]:
        globe(mat, 345, 7, lo, hi, segments=48)
    antenna(mast, edge)
    for surface, mi in zip(parts, ids):
        surface.bake(wr, mi)
    ex = wr.doc["asset"].setdefault("extras", {})
    ex.update(
        finishChanges="Registered podium, shafts and observation decks. Individual triangular glass coatings, facet normals and pressure caps. Six rows in the two lower glazing belts and nine rows across the upper dome drive separate point-source lighting programmes.",
        finishReferences=[{"credit": title, "url": url} for title, url in REFERENCES],
        survey="Three 9 m vertical tubes, three 7 m oblique struts, spherical diameters 50/45/14 m. Registered base retained. Daytime profiles and finishes matched to elevations and close photographs. Lamp row placement and glare matched to Bund photographs; fixture counts around the unseen side are estimates. Original SH, star and heart cues; the number 10 recalls the documented anniversary programme.",
        radiusMeters={"verticalShaft": 4.5, "inclinedStrut": 3.5},
        finishEdition="oriental-pearl-glazing-media-3",
    )
    wr.doc["asset"]["generator"] = (
        "Shanghai Overdrive · registered entrance and surveyed tower"
    )
    return wr.bytes()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--source",
        type=Path,
        help="Existing registered entrance model from the indicated revision",
    )
    parser.add_argument("--output", type=Path, default=ROOT / DEST)
    args = parser.parse_args()
    raw = (
        args.source.read_bytes()
        if args.source
        else subprocess.check_output(["git", "show", f"{REVISION}:{DEST}"], cwd=ROOT)
    )
    data = build(raw)
    args.output.write_bytes(data)
    print(len(data), hashlib.sha256(data).hexdigest())
