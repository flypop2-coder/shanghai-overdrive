"""Reproduce two registered street elevations from credited Shanghai photographs.

Python 3.11+, numpy, opencv-python, Pillow and shapely. Place the three original
JPEGs listed in the released metadata in --images, then run with --output DIR.
Coordinates below are surveyed map positions in the game's X/Z metre frame;
vertical subdivisions, perspective rectification and concealed bays are estimates.
"""

import argparse
from collections import defaultdict
from hashlib import sha256
from io import BytesIO
import json
import math
from pathlib import Path
import struct

import cv2
import numpy as np
from PIL import Image
from shapely.geometry import Polygon
from shapely.ops import triangulate

LICENSE = "CC BY-SA 3.0"
LICENSE_URL = "https://creativecommons.org/licenses/by-sa/3.0/"
SOURCES = [
    {
        "file": "bearn-0.jpg",
        "title": "Beam Apartments Shanghai.JPG",
        "author": "Livelikerw",
        "url": "https://upload.wikimedia.org/wikipedia/commons/a/a3/Beam_Apartments_Shanghai.JPG",
        "page": "https://commons.wikimedia.org/wiki/File:Beam_Apartments_Shanghai.JPG",
        "captured": "2014-01-16",
        "sha256": "a6fb3f466caed99b0cf28257d360b2bbc1bd75300af04ed1a3953ee5f049e57b",
    },
    {
        "file": "cen-4.jpg",
        "title": "The Municipal Council Building of the French Concession.jpg",
        "author": "Fayhoo",
        "url": "https://upload.wikimedia.org/wikipedia/commons/2/2a/The_Municipal_Council_Building_of_the_French_Concession.jpg",
        "page": "https://commons.wikimedia.org/wiki/File:The_Municipal_Council_Building_of_the_French_Concession.jpg",
        "uploaded": "2014-10-31",
        "sha256": "b35809d311d7da87e76b858cc0e55a943d25e79b4558a3a6aab31fd9f26290d3",
    },
    {
        "file": "cen-5.jpg",
        "title": "淮海中路Scenery in ShangHai, China - panoramio (9).jpg",
        "author": "jiang-wen-jie",
        "url": "https://upload.wikimedia.org/wikipedia/commons/4/4b/%E6%B7%AE%E6%B5%B7%E4%B8%AD%E8%B7%AFScenery_in_ShangHai%2C_China_-_panoramio_%289%29.jpg",
        "page": "https://commons.wikimedia.org/wiki/File:%E6%B7%AE%E6%B5%B7%E4%B8%AD%E8%B7%AFScenery_in_ShangHai,_China_-_panoramio_(9).jpg",
        "captured": "2005-06-12",
        "sha256": "2a0026361e1f4ad4f2386c6e365307c406aaa17d533feb5c534ee46460b66f30",
    },
]
BUILDINGS = [
    {
        "name": "中环广场 · 原法租界公董局北立面",
        "osmWay": 494306232,
        "address": "淮海中路381号（原375号）",
        "stationMetres": [547, 600],
        "driveView": {"station": 527, "aim": [-2636.70, 4.9, 195.8]},
        "sources": [
            "https://www.shkp.com/en-US/our-business/mainland-and-other-properties/shanghai-central-plaza",
            "https://www.biwuke.com/076/fuwuinfo/2.html",
        ],
        "identification": "The historic two-storey brick podium faces Middle Huaihai Road. The 381 address is visible on the original entrance sign. Photograph-based central stone arch and entrance, red-brick shop bays, stone cornice, steps, paved entrance forecourt and hipped roof on the original author mesh.",
        "limits": "Only the northern street face is photo-textured. A visible shop bay is repeated where individual bays are concealed or lost to perspective, and the roof rise and stone trim depths are estimated. Shopfront imagery predates later renovation.",
    },
    {
        "name": "培文公寓 · 淮海中路及重庆南路转角",
        "osmWay": 372180397,
        "address": "淮海中路449–465号，重庆南路口",
        "stationMetres": [749, 850],
        "driveView": {"station": 718, "aim": [-2808.3, 9.4, 265.9]},
        "sources": [
            "https://www.thepaper.cn/newsDetail_forward_26592977",
            "https://m.thepaper.cn/baijiahao_9162556",
        ],
        "identification": "The numbered footprint matches the distinctive curved north-east corner and long Huaihai Rd frontage. The authored 3D model supplies the shell and actual mapped corner vertices. The additional front follows the original wall faces. Visible main eaves have five residential floors above shopfronts. A setback top floor wraps the east corner and the middle has a nine-storey stepped crown.",
        "limits": "The 3D footprint is registered but individual bay widths, eaves, setback depths and cornice projection have been estimated from the photographs and floor-count record. Unseen parts use repeated bays sampled from this building instead of filling them with unrelated street images. It represents the photographed historic facade and does not verify present tenants.",
    },
]
MODELSOURCE = "https://sketchfab.com/3d-models/1960s-jingan-area-of-shanghai-4a2e5e14ec964a94b40689e8ab5e2bdb"


def unit(v):
    return v / np.linalg.norm(v)


def xz(a):
    return np.asarray(a, dtype=float)


def world3(a, y):
    return [a[0], y, a[1]]


def rect(im, quad, width, height, reference_width):
    scale = im.width / reference_width
    src = np.array(quad, np.float32) * scale
    dst = np.array(
        [[0, 0], [width - 1, 0], [width - 1, height - 1], [0, height - 1]], np.float32
    )
    h = cv2.getPerspectiveTransform(src, dst)
    return cv2.warpPerspective(
        np.asarray(im),
        h,
        (width, height),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_REPLICATE,
    )


def photo_correction(rgb, exposure=1.04, contrast=1.0, sat=1.0, gain=(1.0, 1.0, 1.0)):
    v = rgb.astype(np.float32)
    light = (v @ np.array([0.2126, 0.7152, 0.0722]))[:, :, None]
    v = (light + (v - light) * sat) * np.array(gain)
    return np.clip((v - 122) * contrast * exposure + 122 * exposure, 0, 255).astype(
        "uint8"
    )


class Fronts:
    def __init__(self, photos):
        self.photos = photos
        self.tiles = {}
        self.faces = defaultdict(list)

    def pigment(self, name, rgb):
        self.tiles[name] = np.full((12, 12, 3), rgb, np.uint8)

    def sample(
        self, name, source, quad, w, h, ref=1100, exposure=1, sat=1, gain=(1, 1, 1)
    ):
        self.tiles[name] = photo_correction(
            rect(self.photos[source], quad, w, h, ref), exposure, 1.035, sat, gain
        )
        return name

    def surface(self, site, xyz, material, uv=None, normal=None):
        xyz = np.asarray(xyz, float)
        if len(xyz) == 4:
            uv = uv if uv is not None else [(0, 1), (1, 1), (1, 0), (0, 0)]
            for inds in [(0, 1, 2), (0, 2, 3)]:
                self.surface(
                    site, xyz[list(inds)], material, np.asarray(uv)[list(inds)], normal
                )
            return
        norm = np.cross(xyz[1] - xyz[0], xyz[2] - xyz[0])
        if np.linalg.norm(norm) < 1e-6:
            return
        if normal is not None and np.dot(norm, normal) < 0:
            xyz = xyz[[0, 2, 1]]
            uv = np.asarray(uv)[[0, 2, 1]]
            norm = -norm
        self.faces[site].append((xyz, unit(norm), material, np.asarray(uv, float)))

    def wall(self, site, a, b, lo, hi, material, advance=0, uv=None):
        a = xz(a)
        b = xz(b)
        side = unit(b - a)
        n = np.array([-side[1], side[0]])
        a = a + n * advance
        b = b + n * advance
        self.surface(
            site,
            [world3(a, lo), world3(b, lo), world3(b, hi), world3(a, hi)],
            material,
            uv,
        )

    def cap(self, site, poly, level, material):
        footprint = Polygon(poly)
        for tri in triangulate(footprint):
            if not footprint.covers(tri.representative_point()):
                continue
            self.surface(
                site,
                [world3(v, level) for v in list(tri.exterior.coords)[:3]],
                material,
                [(0, 0), (1, 0), (0.5, 1)],
                (0, 1, 0),
            )

    def slab(self, site, points, lo, hi, mat, roof="stone"):
        for i, a in enumerate(points):
            self.wall(site, a, points[(i + 1) % len(points)], lo, hi, mat)
        self.cap(site, points, hi, roof)

    def ledge(self, site, points, h, reach, thickness, mat):
        points = np.asarray(points)
        norms = []
        for a, b in zip(points, points[1:]):
            v = unit(b - a)
            norms.append(np.array([-v[1], v[0]]))
        outer = []
        for i, a in enumerate(points):
            if not i:
                n = norms[0]
            elif i == len(points) - 1:
                n = norms[-1]
            else:
                n = unit(norms[i - 1] + norms[i])
                n = n / max(0.65, np.dot(n, norms[i]))
            outer.append(a + reach * n)
        for a, b, q, p in zip(points, points[1:], outer[1:], outer):
            self.wall(site, p, q, h - thickness, h, mat)
            self.surface(
                site,
                [world3(a, h), world3(b, h), world3(q, h), world3(p, h)],
                mat,
                normal=(0, 1, 0),
            )
            self.surface(
                site,
                [
                    world3(a, h - thickness),
                    world3(p, h - thickness),
                    world3(q, h - thickness),
                    world3(b, h - thickness),
                ],
                mat,
                normal=(0, -1, 0),
            )
        return outer


def central(model):
    site = "CentralPlaza_Huaihai"
    # East to west across the known north elevation, as seen from the street.
    east = xz([-2612.6752, 184.8561])
    west = xz([-2660.6711, 206.8644])
    southwest = xz([-2651.4281, 227.0238])
    southeast = xz([-2603.4417, 204.9821])
    side = unit(west - east)
    out = xz([-side[1], side[0]])
    span = np.linalg.norm(west - east)

    def loc(s, depth=0):
        return east + side * s + out * depth

    model.sample(
        "brick_shop",
        "cen-5.jpg",
        [(346, 254), (405, 176), (400, 512), (347, 512)],
        225,
        326,
        800,
        1.1,
        0.83,
    )
    model.sample(
        "brick_reveal",
        "cen-5.jpg",
        [(452, 168), (471, 143), (485, 511), (458, 511)],
        40,
        320,
        800,
        1.08,
        0.86,
    )
    model.sample(
        "entry",
        "cen-4.jpg",
        [(388, 372), (675, 374), (681, 690), (386, 690)],
        436,
        464,
        exposure=0.99,
        sat=0.77,
        gain=(0.99, 1.01, 1.055),
    )
    model.sample(
        "brick_masonry",
        "cen-4.jpg",
        [(245, 440), (370, 441), (370, 554), (245, 551)],
        150,
        145,
        exposure=1.04,
        sat=0.82,
        gain=(0.99, 1.02, 1.05),
    )
    model.tiles["brick_masonry"] = np.tile(model.tiles["brick_masonry"], (5, 3, 1))
    model.sample(
        "shopwest",
        "cen-4.jpg",
        [(875, 437), (1064, 438), (1089, 637), (906, 640)],
        350,
        364,
        exposure=0.98,
        sat=0.76,
        gain=(0.99, 1.01, 1.07),
    )
    model.sample(
        "shopeast",
        "cen-4.jpg",
        [(11, 438), (193, 441), (169, 644), (3, 643)],
        350,
        364,
        exposure=0.97,
        sat=0.76,
        gain=(0.99, 1.01, 1.07),
    )
    model.sample(
        "upperglass",
        "cen-4.jpg",
        [(454, 266), (539, 266), (538, 375), (444, 377)],
        158,
        202,
        exposure=1.03,
        sat=0.71,
    )
    model.sample(
        "upperglassday",
        "cen-4.jpg",
        [(552, 269), (636, 267), (644, 373), (552, 374)],
        158,
        202,
        exposure=0.98,
        sat=0.62,
    )
    mid = span / 2
    left = mid - 2.55
    right = mid + 2.55
    # Door and individual shop sashes are from the directly frontal, higher-
    # resolution photograph. The two real shop windows on either side of the entrance
    # supply the foreground retail bays; the daytime image also provides a third bay.
    for first, last in [(0, left), (right, span)]:
        for i in range(4):
            a = first + (last - first) * i / 4
            b = first + (last - first) * (i + 1) / 4
            model.wall(site, loc(a), loc(b), 0.04, 9.09, "brick_masonry", 0.045)
            window = "shopwest" if i % 2 == 0 else "shopeast"
            model.wall(site, loc(a + 0.95), loc(b - 1.0), 0.55, 4.27, window, 0.09)
            model.wall(
                site,
                loc(a + 1.17),
                loc(b - 1.21),
                4.93,
                7.65,
                "upperglassday" if i % 2 else "upperglass",
                0.091,
            )
            for z in [0.54, 4.87]:
                model.ledge(
                    site,
                    [loc(a + 0.85), loc(b - 0.89)],
                    z + 0.092,
                    0.17,
                    0.12,
                    "sandstone",
                )
            model.wall(site, loc(a), loc(a + 0.43), 0.08, 8.75, "brick_reveal", 0.155)
            model.wall(
                site,
                loc(a + 0.43, 0.155),
                loc(a + 0.43, 0.044),
                0.08,
                8.75,
                "brick_reveal",
            )
    model.wall(site, loc(left), loc(right), 0.04, 9.09, "brick_masonry", 0.048)
    model.wall(site, loc(mid - 1.77), loc(mid + 1.77), 5.65, 7.71, "upperglass", 0.093)
    for a, b in [(southeast, east), (west, southwest)]:
        n = max(1, round(np.linalg.norm(a - b) / 5.5))
        for k in range(n):
            u = a + (b - a) * k / n
            v = a + (b - a) * (k + 1) / n
            model.wall(site, u, v, 0.04, 9.09, "brick_masonry", 0.055)
    # The photograph also shows a paved forecourt in front of the entrance steps.
    # Keep the pavement entirely inside the site frontage, ending inside the surveyed
    # vehicle kerb (wall to course centreline 21.51–22.89 m, road edge 6.6–6.8 m). Slight joint variation avoids a painted grass/asphalt gap.
    model.pigment("paving_joint", (117, 112, 104))
    for i, col in enumerate(
        [(132, 126, 117), (130, 124, 115), (135, 128, 121), (127, 122, 113)]
    ):
        model.pigment("paving_" + str(i), col)
    model.cap(
        site,
        [loc(0), loc(0, 14.36), loc(span, 14.36), loc(span)],
        0.065,
        "paving_joint",
    )
    for row in range(11):
        width = span / 28
        shift = 0.5 * width * (row % 2)
        for col in range(29):
            a = max(0, col * width - shift)
            b = min(span, (col + 1) * width - shift)
            if b - a < 0.08:
                continue
            z = 0.011 + row * (14.36 / 11)
            locs = [
                loc(a + 0.014, z),
                loc(a + 0.014, z + 14.36 / 11 - 0.022),
                loc(b - 0.014, z + 14.36 / 11 - 0.022),
                loc(b - 0.014, z),
            ]
            model.surface(
                site,
                [world3(x, 0.077) for x in locs],
                "paving_" + str((row * 5 + col * 3) % 4),
                normal=(0, 1, 0),
            )
    model.wall(site, loc(left), loc(right), 0.43, 5.68, "entry", 0.22)
    for i in range(3):
        y = 0.16 + i * 0.135
        front = 1.05 - i * 0.28
        p = [
            loc(mid - 3.0, front),
            loc(mid + 3.0, front),
            loc(mid + 3.0, 0.05),
            loc(mid - 3.0, 0.05),
        ]
        model.slab(site, p, 0.025, y, "step", "step")
    model.ledge(site, [east, west], 9.12, 0.19, 0.23, "sandstone")
    # The original historic building has a hipped roof retained through refurbishment.
    edge1 = east + (southeast - east) * 0.5 + side * 6.0
    edge2 = west + (southwest - west) * 0.5 - side * 6.0
    for vertices, ys in [
        ([east, west, edge2, edge1], [9.1, 9.1, 11.52, 11.52]),
        ([southwest, southeast, edge1, edge2], [9.1, 9.1, 11.52, 11.52]),
        ([east, edge1, southeast], [9.1, 11.52, 9.1]),
        ([west, southwest, edge2], [9.1, 9.1, 11.52]),
    ]:
        uv = [(0, 0), (1, 0), (0.5, 1)] if len(vertices) == 3 else None
        model.surface(
            site,
            [world3(p, h) for p, h in zip(vertices, ys)],
            "tile",
            uv,
            normal=(0, 1, 0),
        )


def bearn(model):
    site = "BearnApartments_Huaihai_Chongqing"
    # Exact original registered mesh vertices, including its extra corner facet.
    arc = np.array(
        [
            [-2794.8761, 271.5086],
            [-2799.3356, 268.4064],
            [-2802.9773, 266.6497],
            [-2807.0278, 265.8381],
            [-2814.4442, 266.2387],
            [-2820.2536, 267.9958],
        ]
    )
    eastSide = xz([-2785.0246, 297.417])
    westEnd = xz([-2883.14, 297.9652])
    farWest = [
        westEnd,
        [-2887.8654, 301.3345],
        [-2890.1568, 304.9818],
        [-2892.486, 315.0452],
    ]
    direction = unit(westEnd - arc[-1])
    normal = xz([-direction[1], direction[0]])
    run = np.linalg.norm(westEnd - arc[-1])

    def loc(s, depth=0):
        return arc[-1] + direction * s + normal * depth

    # Start/end column locations are in a 1100-px-wide view of the full-resolution photo.
    # Coordinates lie inside the street skin, avoiding overhead road, sky and traffic.
    top = [(146, 262), (250, 236), (343, 220), (449, 219), (594, 233), (713, 274)]
    bottom = [(120, 551), (225, 571), (318, 581), (429, 586), (580, 583), (705, 571)]
    arcMats = []
    for i in range(len(arc) - 1):
        name = "curved_wall_" + str(i)
        model.sample(
            name,
            "bearn-0.jpg",
            [top[i], top[i + 1], bottom[i + 1], bottom[i]],
            246,
            540,
            exposure=1.16,
            sat=1.14,
        )
        tex = model.tiles[name]
        # The actual footbridge covers the lowest residential row on part of the bend.
        # Restore those windows from the same facade one floor directly above.
        stop = [0.70, 0.69, 0.77, 0.88, 0.98][i]
        row = int(stop * len(tex))
        period = 101
        if row < len(tex):
            tex[row:] = tex[
                np.clip(
                    (np.arange(row, len(tex)) - row) % period + row - period,
                    0,
                    len(tex) - 1,
                )
            ].copy()
        arcMats.append(name)
        model.wall(site, arc[i], arc[i + 1], 4.46, 22.59, name, 0.075)
    model.sample(
        "huaihai_bay",
        "bearn-0.jpg",
        [(724, 300), (776, 324), (772, 569), (716, 578)],
        180,
        510,
        exposure=1.19,
        sat=1.05,
    )
    # A winter tree and a road sign obscure the groundward two rows here.
    t = model.tiles["huaihai_bay"]
    t[311:] = t[113:312]
    model.sample(
        "huaihai_second",
        "bearn-0.jpg",
        [(666, 285), (720, 299), (712, 576), (656, 583)],
        178,
        510,
        exposure=1.17,
        sat=1.08,
    )
    model.sample(
        "shops",
        "bearn-0.jpg",
        [(615, 581), (708, 573), (715, 634), (616, 649)],
        330,
        195,
        exposure=1.19,
        sat=0.90,
    )
    model.sample(
        "display",
        "bearn-0.jpg",
        [(710, 577), (786, 565), (789, 621), (709, 636)],
        255,
        183,
        exposure=1.26,
        sat=0.88,
    )
    model.sample(
        "entrance",
        "bearn-0.jpg",
        [(520, 579), (614, 578), (612, 645), (535, 651)],
        255,
        183,
        exposure=1.2,
        sat=0.88,
    )
    # Festival lanterns and transient pedestrians are not durable shop cladding.
    # Inpaint them on repeated bays; retain the historic entrance sign just once.
    for nm, ellipses in [
        ("shops", [(44, 59, 28, 19), (182, 54, 24, 17)]),
        ("display", [(51, 52, 18, 14), (108, 49, 13, 13), (180, 41, 15, 13)]),
    ]:
        tex = model.tiles[nm]
        mask = np.zeros(tex.shape[:2], np.uint8)
        hsv = cv2.cvtColor(tex, cv2.COLOR_RGB2HSV)
        red = ((hsv[:, :, 0] < 10) | (hsv[:, :, 0] > 168)) & (hsv[:, :, 1] > 100)
        allowed = np.zeros_like(mask)
        allowed[int(len(tex) * 0.20) : int(len(tex) * 0.78)] = 255
        mask[(red) & (allowed > 0)] = 255
        for xx, yy, rx, ry in ellipses:
            cv2.ellipse(mask, (xx, yy), (rx, ry), 0, 0, 360, 255, -1)
        mask = cv2.dilate(mask, np.ones((5, 5), np.uint8))
        model.tiles[nm] = cv2.inpaint(tex, mask, 5, cv2.INPAINT_TELEA)
    model.sample(
        "upper_ribbon",
        "bearn-0.jpg",
        [(265, 169), (508, 166), (508, 225), (262, 219)],
        508,
        127,
        exposure=1.15,
        sat=1.05,
    )
    model.sample(
        "upper_masonry",
        "bearn-0.jpg",
        [(724, 207), (756, 219), (757, 261), (724, 248)],
        160,
        180,
        exposure=1.23,
        sat=1.06,
    )
    # Split at original geometry changes: podium, rounded eastern corner, long
    # off-white and brown frontage, then the west return into Yandang Road.
    short = eastSide + (arc[0] - eastSide) * 0.38
    for a, b in [(short, arc[0]), *(zip(farWest, farWest[1:]))]:
        length = np.linalg.norm(xz(b) - xz(a))
        n = max(1, round(length / 5.6))
        for i in range(n):
            u = xz(a) + (xz(b) - xz(a)) * i / n
            v = xz(a) + (xz(b) - xz(a)) * (i + 1) / n
            model.wall(site, u, v, 4.46, 22.59, "huaihai_second", 0.075)
    for i in range(12):
        mat = "huaihai_second" if i % 3 == 2 else "huaihai_bay"
        model.wall(
            site, loc(i * run / 12), loc((i + 1) * run / 12), 4.46, 22.59, mat, 0.075
        )
    front = [short, *arc, *(farWest)]
    for a, b in zip(front, front[1:]):
        a = xz(a)
        b = xz(b)
        span = np.linalg.norm(a - b)
        n = max(1, round(span / 5.7))
        for i in range(n):
            c = a + (b - a) * i / n
            d = a + (b - a) * (i + 1) / n
            mat = (
                "entrance"
                if np.linalg.norm(c - arc[3]) < 0.01
                else (
                    "display"
                    if (i + len(np.where(arc[:, 0] < a[0])[0])) % 3
                    else "shops"
                )
            )
            model.wall(site, c, d, 0.05, 4.49, mat, 0.075)
    model.ledge(site, front, 4.57, 1.0, 0.19, "canopy")
    model.ledge(site, front, 22.66, 0.47, 0.34, "stone")
    # Recess the distinctive rounded upper floor from the mapped outer wall.
    ring = [
        short + (arc[0] - short) * 0.56,
        *arc,
        loc(2.8),
        [-2820.7, 276.3],
        [-2801.5, 283.9],
        [-2795.4, 282.8],
    ]
    inner = np.array(
        Polygon(ring).buffer(-1.03, join_style="mitre").exterior.coords[:-1]
    )
    # Generate the edge ring in the same orientation as the street-facing shell.
    if Polygon(inner).exterior.is_ccw:
        inner = inner[::-1]
    center = np.array(Polygon(inner).centroid.coords[0])
    for i, a in enumerate(inner):
        b = inner[(i + 1) % len(inner)]
        side = unit(b - a)
        norm = xz([-side[1], side[0]])
        if np.dot(norm, (a + b) * 0.5 - center) < 0:
            a, b = b, a
        n = max(1, round(np.linalg.norm(b - a) / 7))
        for k in range(n):
            model.wall(
                site,
                a + (b - a) * k / n,
                a + (b - a) * (k + 1) / n,
                22.6,
                25.75,
                "upper_ribbon",
            )
    model.cap(site, inner, 25.78, "roof")
    # On the long facade, the central stepped crown rises from 6 to 9 storeys.
    for start, end, depth, width, y0, y1 in [
        (7, 48, -0.60, 12, 22.60, 25.78),
        (12, 44, -1.55, 10.8, 25.78, 29.0),
        (17.8, 37.9, -2.65, 8.4, 29.0, 32.39),
    ]:
        p = [
            loc(start, depth),
            loc(end, depth),
            loc(end, depth - width),
            loc(start, depth - width),
        ]
        for a, b in zip(p, p[1:] + p[:1]):
            a = xz(a)
            b = xz(b)
            n = max(1, round(np.linalg.norm(b - a) / 3.7))
            for k in range(n):
                model.wall(
                    site,
                    a + (b - a) * k / n,
                    a + (b - a) * (k + 1) / n,
                    y0,
                    y1,
                    "upper_masonry",
                )
        model.ledge(site, p + p[:1], y1 + 0.045, 0.16, 0.14, "stone")
        model.cap(site, p, y1 + 0.01, "roof")
    # Slender flagstaff recorded on the central tower.
    base = loc(27.8, -5.8)
    shaft = [
        base + o
        for o in [(-0.055, -0.055), (-0.055, 0.055), (0.055, 0.055), (0.055, -0.055)]
    ]
    model.slab(site, shaft, 32.40, 35.2, "metal", "metal")


def atlas(tiles):
    width = 2048
    pad = 5
    x = 0
    y = 0
    shelf_height = 0
    stops = {}
    for name, im in sorted(tiles.items(), key=lambda a: -a[1].shape[0]):
        h, w = im.shape[:2]
        if x + w + 2 * pad > width:
            x = 0
            y += shelf_height
            shelf_height = 0
        stops[name] = (x + pad, y + pad, w, h)
        x += w + 2 * pad
        shelf_height = max(shelf_height, h + 2 * pad)
    height = 2 ** int(math.ceil(math.log2(y + shelf_height)))
    sheet = np.full((height, width, 3), 128, np.uint8)
    for name, im in tiles.items():
        x, y, w, h = stops[name]
        sheet[y - pad : y + h + pad, x - pad : x + w + pad] = cv2.copyMakeBorder(
            im, pad, pad, pad, pad, cv2.BORDER_REPLICATE
        )
    buf = BytesIO()
    Image.fromarray(sheet).save(buf, "JPEG", quality=88, subsampling=0, optimize=True)
    return buf.getvalue(), {
        k: np.array(
            [(x + 0.5) / width, (y + 0.5) / height, (w - 1) / width, (h - 1) / height]
        )
        for k, (x, y, w, h) in stops.items()
    }


def export(model, output):
    image, uvs = atlas(model.tiles)
    ba = bytearray()
    views = []
    acc = []
    nodes = []
    meshes = []

    def buffer(data, target=None):
        ba.extend(b"\0" * (-len(ba) % 4))
        offset = len(ba)
        ba.extend(data)
        item = {"buffer": 0, "byteOffset": offset, "byteLength": len(data)}
        if target:
            item["target"] = target
        views.append(item)
        return len(views) - 1

    def accessor(data, dim):
        data = np.asarray(data, dtype="<f4")
        a = {
            "componentType": 5126,
            "count": len(data),
            "type": dim,
            "bufferView": buffer(data.tobytes(), 34962),
        }
        if dim == "VEC3":
            a.update(min=data.min(axis=0).tolist(), max=data.max(axis=0).tolist())
        acc.append(a)
        return len(acc) - 1

    # Both buildings occupy the same city stream cell.
    cell = [-6, 0]
    horizontal_origin = np.array([cell[0] * 480 + 240, cell[1] * 480 + 240])
    children = []
    for info, (site, faces) in zip(BUILDINGS, model.faces.items()):
        assert site.startswith("CentralPlaza") == (info["osmWay"] == 494306232)
        pos = []
        nor = []
        t = []
        for tri, normal, mat, uv in faces:
            tri = tri.copy()
            tri[:, [0, 2]] -= horizontal_origin
            pos.extend(tri)
            nor.extend([normal] * 3)
            bounds = uvs[mat]
            t.extend(bounds[:2] + uv * bounds[2:])
        mesh = {
            "name": site,
            "primitives": [
                {
                    "attributes": {
                        "POSITION": accessor(pos, "VEC3"),
                        "NORMAL": accessor(nor, "VEC3"),
                        "TEXCOORD_0": accessor(t, "VEC2"),
                    },
                    "material": 0,
                }
            ],
        }
        meshes.append(mesh)
        children.append(len(nodes))
        nodes.append(
            {
                "name": site,
                "mesh": len(meshes) - 1,
                "extras": {
                    "osmWay": info["osmWay"],
                    "stationMetres": info["stationMetres"],
                },
            }
        )
    root = len(nodes)
    nodes.append(
        {
            "name": "Jingan_StreetPhotographs",
            "children": children,
            "translation": [
                float(horizontal_origin[0]),
                0,
                float(horizontal_origin[1]),
            ],
            "extras": {"streamCell": cell, "cellSize": 480},
        }
    )
    img_idx = buffer(image)
    ba.extend(b"\0" * (-len(ba) % 4))
    attribution = f"Photos by Livelikerw, Fayhoo and jiang-wen-jie. Adaptations {LICENSE}. Geometry registration based on Rob Li and © OpenStreetMap contributors."
    desc = {
        "asset": {
            "version": "2.0",
            "generator": "Shanghai Overdrive · registered historic elevations",
            "copyright": attribution,
        },
        "scene": 0,
        "scenes": [
            {
                "name": "新天地–静安寺 · 淮海中路历史建筑实拍立面",
                "nodes": [root],
                "extras": {
                    "license": LICENSE,
                    "licenseUrl": LICENSE_URL,
                    "cellSize": 480,
                    "elevationOf": [494306232, 372180397],
                },
            }
        ],
        "nodes": nodes,
        "meshes": meshes,
        "accessors": acc,
        "buffers": [{"byteLength": len(ba)}],
        "bufferViews": views,
        "images": [
            {
                "name": "淮海中路立面 · original and rectified source photographs",
                "bufferView": img_idx,
                "mimeType": "image/jpeg",
            }
        ],
        "textures": [{"sampler": 0, "source": 0}],
        "samplers": [
            {"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}
        ],
        "materials": [
            {
                "name": "Historic elevational photography",
                "pbrMetallicRoughness": {
                    "baseColorTexture": {"index": 0},
                    "roughnessFactor": 0.93,
                    "metallicFactor": 0,
                },
            }
        ],
    }
    j = json.dumps(desc, ensure_ascii=False, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    blob = (
        struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(ba))
        + struct.pack("<II", len(j), 0x4E4F534A)
        + j
        + struct.pack("<II", len(ba), 0x004E4942)
        + ba
    )
    (output / "jingan-photo-fronts.glb").write_bytes(blob)
    metadata = {
        "title": "淮海中路的两处实拍历史建筑街面",
        "license": LICENSE,
        "licenseUrl": LICENSE_URL,
        "credit": attribution,
        "photos": [
            {**s, "license": LICENSE, "licenseUrl": LICENSE_URL} for s in SOURCES
        ],
        "buildings": BUILDINGS,
        "registeredBase": {
            "title": "1960s JingAn area of Shanghai",
            "author": "Rob Li (LiBinZyu)",
            "source": MODELSOURCE,
            "license": "CC BY 4.0",
            "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
        },
        "footprintMap": "© OpenStreetMap contributors · https://www.openstreetmap.org/copyright",
        "modifications": "Cropped and perspective-corrected the original photographs, inpainted transient holiday decorations on repeated retail bays and removed traffic/bridge interference by sampling other visible parts of the same elevation, adjusted exposure and white balance, packed a shared JPEG atlas and UV-projected it onto the matched north and north-east building elevations. The curved corner, cornices, steps, hipped roof and tower setbacks use the original author footprint and floor counts with publicly documented roof forms. Roof colours, bay dimensions, height in metres and depths are estimated.",
        "output": {
            "sha256": sha256(blob).hexdigest(),
            "bytes": len(blob),
            "triangles": sum(len(faces) for faces in model.faces.values()),
            "materials": 1,
            "drawCalls": len(meshes),
            "streamCell": cell,
        },
    }
    (output / "jingan-photo-fronts-source.json").write_text(
        json.dumps(metadata, ensure_ascii=False, indent=2) + "\n"
    )
    print(json.dumps(metadata["output"]))


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--images", type=Path, required=True)
    p.add_argument("--output", type=Path, required=True)
    opts = p.parse_args()
    opts.output.mkdir(parents=True, exist_ok=True)
    photos = {}
    for s in SOURCES:
        data = (opts.images / s["file"]).read_bytes()
        if sha256(data).hexdigest() != s["sha256"]:
            raise ValueError(f"Wrong original image: {s['file']}. Download {s['url']}")
        photos[s["file"]] = Image.open(BytesIO(data)).convert("RGB")
    model = Fronts(photos)
    for name, rgb in {
        "stone": (174, 168, 154),
        "roof": (126, 119, 109),
        "canopy": (145, 129, 101),
        "tile": (111, 78, 66),
        "sandstone": (159, 139, 112),
        "step": (104, 103, 99),
        "metal": (88, 89, 86),
    }.items():
        model.pigment(name, rgb)
    central(model)
    bearn(model)
    export(model, opts.output)


if __name__ == "__main__":
    main()
