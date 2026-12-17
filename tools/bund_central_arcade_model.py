"""The four heritage buildings and the glazed crossing of the two Shashi lanes.

Build with build_pudong_residences.py --only bund-central-arcade. Ground rings use
world metres. The local axes below follow the surveyed Nanjing and Shashi frontages.
Photographic patch bounds and credits are in bund-central-arcade.json.
"""

import json
import io
import math
from pathlib import Path

import mapbox_earcut
import numpy as np
from PIL import Image
from shapely.geometry import Polygon
from shapely.ops import unary_union

from bund_palace_hotel_model import Elevation, arch, png


ORIGIN = (-1260, -1530)
ANG = math.atan2(-0.308, 0.9514)
C, S = math.cos(ANG), math.sin(ANG)


def ground(u, v):
    return (ORIGIN[0] + C * u - S * v, ORIGIN[1] + S * u + C * v)


def local(x, z):
    return (
        C * (x - ORIGIN[0]) + S * (z - ORIGIN[1]),
        -S * (x - ORIGIN[0]) + C * (z - ORIGIN[1]),
    )


def xyz(u, v, h):
    x, z = ground(u, v)
    return (x, h, z)


def ring_of(poly):
    return list(poly.exterior.coords)[:-1]


def jpeg(image):
    data = io.BytesIO()
    image.convert("RGB").save(data, "JPEG", quality=92, optimize=True)
    return data.getvalue()


def clockwise(ring):
    return ring[::-1] if Polygon(ring).exterior.is_ccw else ring


def wall_frame(mesh, ring, material, lo, hi, depth):
    inside = Polygon(ring)
    rim = [
        ring_of(inside.buffer(width, join_style="mitre", mitre_limit=2))
        for width in (0, depth, depth, 0)
    ]
    levels = (lo, lo + 0.065, hi - 0.055, hi)
    for a, b, h, j in zip(rim, rim[1:], levels, levels[1:]):
        # Existing chamfers retain their own small return face instead of a square corner.
        if len(a) == len(b):
            mesh.walls(material, a, h, j, b)
        else:
            mesh.walls(material, b, h, j)
    # The cap is an annulus, so open yards and glass roofs remain visible.
    if depth > 0:
        mesh.cap(material, rim[1], hi, [ring])


def picture(mesh, face, name, a, b, low, high, out=0.035):
    spec = mesh.site["atlas"]
    x, y, w, h = spec["patches"][name]
    width, height = spec["dimensions"]
    uv = [
        ((x + w * u) / width, (y + h * v) / height)
        for u, v in [(0, 1), (1, 1), (1, 0), (0, 0)]
    ]
    face.face(mesh, "Restored elevations", a, b, low, high, out, uv)


def post(mesh, face, mat, u, y0, y1, radius, depth):
    # The Ionic columns stand free of the two-storey Midland loggia.
    for lo, hi, scale in [
        (y0, y0 + 0.24, 1.34),
        (y0 + 0.24, y0 + 0.41, 1.16),
        (y0 + 0.41, y1 - 0.40, 0.91),
        (y1 - 0.40, y1 - 0.25, 1.10),
        (y1 - 0.25, y1 - 0.13, 1.28),
        (y1 - 0.13, y1, 1.45),
    ]:
        sides = [
            face.point(
                u + radius * scale * math.cos(i * math.tau / 10),
                lo,
                depth + radius * scale * math.sin(i * math.tau / 10),
            )[::2]
            for i in range(10)
        ]
        mesh.prism(mat, sides, lo, hi)


def glazed(mesh, f, u, wide, bot, top, lit=False, divisions=2):
    a, b = u - wide / 2, u + wide / 2
    f.face(mesh, "Warm room" if lit else "Recess glass", a, b, bot, top, 0.036)
    for j in range(divisions + 1):
        x = a + wide * j / divisions
        f.face(mesh, "Dark bronze", x - 0.035, x + 0.035, bot, top, 0.086)
    f.face(
        mesh,
        "Dark bronze",
        a,
        b,
        top - (top - bot) * 0.31 - 0.045,
        top - (top - bot) * 0.31 + 0.045,
        0.09,
    )
    f.trim(
        mesh, "Stone nosings", a - 0.09, b + 0.09, bot - 0.10, bot + 0.035, 0.015, 0.20
    )


def shop(mesh, f, u, width, index, arched=False):
    a, b = u - width / 2, u + width / 2
    # Stone surrounds are thick at the sill, with doors and shop glazing set behind the lintel.
    f.face(mesh, "Shop interior", a, b, 0.20, 4.55, 0.022)
    glazed(mesh, f, u, width - 0.11, 0.32, 3.75, False, 3)
    # The window photograph sits behind the bronze mullions. Use different
    # cuts of unlettered display glass for shopfronts without a surveyed sign.
    left = (index % 3) * 0.13
    f.face(
        mesh,
        "Display window",
        a + 0.08,
        b - 0.08,
        0.34,
        3.58,
        0.059,
        [(left, 0.98), (left + 0.72, 0.98), (left + 0.72, 0.03), (left, 0.03)],
    )
    for x in (a, b):
        f.trim(mesh, "Dressed piers", x - 0.18, x + 0.18, 0.10, 4.60, -0.035, 0.26)
    f.trim(mesh, "Bronze transom", a, b, 3.58, 3.82, 0.03, 0.15)
    if arched:
        spring, rad = 3.65, width * 0.48
        for k in range(12):
            t, q = k * math.pi / 12, (k + 1) * math.pi / 12
            mesh.triangle(
                "Recess glass",
                f.point(u, spring, 0.04),
                f.point(u + rad * math.cos(q), spring + 1.38 * math.sin(q), 0.04),
                f.point(u + rad * math.cos(t), spring + 1.38 * math.sin(t), 0.04),
            )
        arch(
            mesh,
            f,
            "Dressed piers",
            u,
            spring,
            rad,
            0.23,
            0.04,
            0.27,
            rise=1.38,
            pieces=12,
        )
        for k in (1, 2, 3):
            a1 = k * math.pi / 4
            p = f.point(u + rad * 0.06 * math.cos(a1), spring + 0.03, 0.08)
            q = f.point(
                u + rad * 0.96 * math.cos(a1), spring + 1.34 * math.sin(a1), 0.08
            )
            mesh.quad(
                "Dark bronze",
                p,
                q,
                (q[0], q[1] + 0.055, q[2]),
                (p[0], p[1] + 0.055, p[2]),
            )


def pilaster(mesh, f, x, top, width=0.55):
    f.trim(
        mesh,
        "Dressed piers",
        x - width / 2,
        x + width / 2,
        4.5,
        top - 0.35,
        -0.06,
        0.21,
    )
    f.trim(
        mesh,
        "Stone nosings",
        x - width * 0.69,
        x + width * 0.69,
        top - 0.46,
        top - 0.16,
        0.03,
        0.35,
    )
    f.trim(
        mesh,
        "Stone nosings",
        x - width * 0.62,
        x + width * 0.62,
        4.55,
        4.90,
        0.04,
        0.28,
    )


def loggia(mesh, f, span, mid):
    wide = min(19.2, span - 2.3)
    a, b = mid - wide / 2, mid + wide / 2
    picture(mesh, f, "midlandLoggia", a, b, 10.0, 18.0, 0.035)
    for j in range(5):
        u = a + wide * j / 4
        post(mesh, f, "Dressed piers", u, 10.04, 18.0, 0.36, 0.52)
        if j < 4:
            pitch = wide / 4
            u0, u1 = u + 0.39, u + pitch - 0.39
            for y in (10.08, 13.8):
                picture(mesh, f, "midlandRailing", u0, u1, y + 0.10, y + 0.97, 0.57)
                f.trim(
                    mesh,
                    "Stone nosings",
                    u0 - 0.04,
                    u1 + 0.04,
                    y - 0.13,
                    y + 0.12,
                    -0.02,
                    0.89,
                )
    f.trim(mesh, "Stone nosings", a - 0.6, b + 0.6, 18.03, 18.43, -0.04, 1.0)
    return a, b


def elevations(mesh, site_no, ring, peak):
    base_height = [19.3, 16.4, 18.6, 28.9][site_no]
    skin = [
        "Midland ashlar",
        "Central grey ashlar",
        "Xinkang pale stone",
        "Overseas ashlar",
    ][site_no]
    mesh.prism(skin, ring, 0.08, base_height)
    # The high newer storeys sit behind the listed street facades, especially on Jiujiang Road.
    poly = Polygon(ring)
    step = [1.25, 0.32, 3.45, 1.0][site_no]
    upper = ring_of(poly.buffer(-step, join_style="mitre"))
    mesh.prism("Upper stone", upper, base_height, peak - 0.33)
    wall_frame(mesh, upper, "Granite coping", peak - 0.46, peak, 0.27)
    mesh.cap("Weathered roof", upper, peak - 0.22)
    for low, dep, thickness in [
        (4.57, 0.40, 0.25),
        (8.89, 0.22, 0.21),
        (base_height - 1.05, 0.32, 0.27),
        (base_height - 0.44, 0.68, 0.46),
    ]:
        wall_frame(mesh, ring, "Stone nosings", low, low + thickness, dep)
    ring = clockwise(ring)
    for edge, (a, b) in enumerate(zip(ring, ring[1:] + ring[:1])):
        f = Elevation(a, b)
        length = f.length
        if length < 2:
            continue
        u, v = local((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        # The NE chamfer carries the large glazed fanlight and grouped triplet. Its
        # picture continues across the three contiguous edges on the mapped corner.
        if site_no == 1 and u > 49 and v < -39 and length < 9:
            continue
        bays = max(1, round(length / [4.50, 5.15, 4.50, 4.17][site_no]))
        pitch = length / bays
        gallery = None
        if site_no == 0 and v < -43 and length > 37:
            gallery = loggia(mesh, f, length, length * 0.62)
        for i in range(bays):
            mid = pitch * (i + 0.5)
            shop(
                mesh,
                f,
                mid,
                pitch * 0.81,
                i + edge,
                (site_no in (0, 2) and length > 13 and i % 4 != 2),
            )
            if length < 3:
                continue
            window = mid
            span = pitch * 0.74
            floors = {
                0: [(5.4, 8.45), (9.65, 13.12), (13.78, 17.45)],
                1: [(5.13, 8.47), (9.31, 12.12), (12.71, 15.58)],
                2: [(5.52, 8.50), (9.38, 12.63), (13.56, 17.27)],
                3: [
                    (5.10, 8.26),
                    (9.34, 12.05),
                    (12.80, 15.47),
                    (16.03, 18.85),
                    (19.46, 22.24),
                    (22.88, 25.62),
                    (26.1, 28.05),
                ],
            }[site_no]
            for j, (bottom, top) in enumerate(floors):
                if gallery and gallery[0] - 0.5 < mid < gallery[1] + 0.5 and j >= 1:
                    continue
                if site_no == 1:
                    picture(
                        mesh,
                        f,
                        "centralBays",
                        mid - pitch * 0.46,
                        mid + pitch * 0.46,
                        bottom - 0.33,
                        top + 0.24,
                    )
                    f.trim(
                        mesh,
                        "Stone nosings",
                        mid - span / 2,
                        mid + span / 2,
                        bottom - 0.16,
                        bottom + 0.01,
                        0.02,
                        0.19,
                    )
                elif site_no == 3 and length > 5 and j < 6:
                    picture(
                        mesh,
                        f,
                        "huaqiaoBay",
                        mid - span / 2,
                        mid + span / 2,
                        bottom - 0.30,
                        top + 0.21,
                    )
                    f.trim(
                        mesh,
                        "Stone nosings",
                        mid - span / 2,
                        mid + span / 2,
                        bottom - 0.15,
                        bottom + 0.04,
                        0.03,
                        0.22,
                    )
                elif site_no == 2:
                    picture(
                        mesh,
                        f,
                        "xinkangSash",
                        window - span * 0.32,
                        window + span * 0.32,
                        bottom,
                        top,
                    )
                    f.trim(
                        mesh,
                        "Stone nosings",
                        window - span * 0.34,
                        window + span * 0.34,
                        bottom - 0.12,
                        bottom + 0.04,
                        0.04,
                        0.17,
                    )
                else:
                    glazed(
                        mesh,
                        f,
                        window,
                        span,
                        bottom,
                        top,
                        (j * 5 + i * 3 + edge) % 15 == 0,
                        2,
                    )
            if (
                i
                and not (gallery and gallery[0] - 1 < mid < gallery[1] + 1)
                and length > 7
            ):
                pilaster(
                    mesh,
                    f,
                    i * pitch,
                    base_height - 0.53,
                    width=0.37 if site_no == 3 else 0.52,
                )
            if site_no in (0, 2) and length > 10:
                f.trim(
                    mesh,
                    "Dressed piers",
                    mid - 0.18,
                    mid + 0.18,
                    base_height - 0.82,
                    base_height - 0.45,
                    0.16,
                    0.49,
                )
        if site_no == 3 and length > 20:
            for i in range(1, round((base_height - 4.7) / 0.60)):
                h = 4.7 + i * 0.60
                for k in (0.2, length - 1.5):
                    f.face(mesh, "Ashlar joints", k, k + 1.30, h, h + 0.046, 0.055)
    # Render the rounded/chamfered corner as a single continuous photographed elevation,
    # following the actual changes of direction rather than a flat rectangle over the corner.
    if site_no == 1:
        path = mesh.site["buildings"][1]["ring"][2:6]
        lens = [math.dist(a, b) for a, b in zip(path, path[1:])]
        total = sum(lens)
        run = 0
        for a, b, l in zip(path, path[1:], lens):
            f = Elevation(a, b)
            fwd = not Polygon(mesh.site["buildings"][1]["ring"]).exterior.is_ccw
            if not fwd:
                f = Elevation(b, a)
            x, y, w, h = mesh.site["atlas"]["patches"]["centralEntrance"]
            aw, ah = mesh.site["atlas"]["dimensions"]
            u0, u1 = run / total, (run + l) / total
            # Viewed from the street, the eastern edge is on the left.
            uv = [
                ((x + w * s) / aw, (y + h * t) / ah)
                for s, t in [(u0, 1), (u1, 1), (u1, 0), (u0, 0)]
            ]
            if not fwd:
                uv = [uv[1], uv[0], uv[3], uv[2]]
            f.face(mesh, "Restored elevations", 0, l, 4.16, peak - 0.2, 0.075, uv)
            f.face(mesh, "Shop interior", 0, l, 0.12, 4.17, 0.035)
            glazed(mesh, f, l / 2, l * 0.93, 0.30, 3.83, False, 2 if l > 4 else 1)
            if a == path[1]:
                picture(mesh, f, "centralPlaque", 0.04, l - 0.04, 3.07, 4.24, 0.119)
                picture(mesh, f, "eastDoor", 0.16, l - 0.16, 0.36, 3.07, 0.10)
            elif a == path[0]:
                picture(
                    mesh,
                    f,
                    "entranceNumber",
                    l * 0.55,
                    l * 0.55 + 0.52,
                    1.70,
                    1.98,
                    0.112,
                )
            run += l
    upper = clockwise(upper)
    for a, b in zip(upper, upper[1:] + upper[:1]):
        f = Elevation(a, b)
        if f.length < 2.8:
            continue
        if site_no == 1 and local(*a)[0] > 48 and local(*a)[1] < -39 and f.length < 9:
            continue
        stories = max(1, round((peak - base_height) / 3.55))
        stride = (peak - 0.6 - base_height) / stories
        bays = max(1, round(f.length / (4.1 if site_no == 2 else 4.65)))
        pitch = f.length / bays
        for i in range(bays):
            for j in range(stories):
                bottom = base_height + j * stride
                glazed(
                    mesh,
                    f,
                    pitch * (i + 0.5),
                    pitch * 0.66,
                    bottom + 0.42,
                    bottom + stride - 0.30,
                    (i + j * 3) % 14 == 3,
                    2,
                )
    return Polygon(upper)


def roof_plant(mesh, poly, peak):
    # Parapets, screened plant rooms and roof lanterns stay within the registered roof.
    for u, v, du, dv, dy in [
        (0, 0, 9, 5, 1.78),
        (-8, 3, 3.1, 1.5, 0.64),
        (5, -3, 2.6, 1.3, 0.56),
    ]:
        c = poly.centroid
        lu, lv = local(c.x, c.y)
        u += lu
        v += lv
        ring = [
            ground(u + x, v + z)
            for x, z in [
                (-du / 2, -dv / 2),
                (du / 2, -dv / 2),
                (du / 2, dv / 2),
                (-du / 2, dv / 2),
            ]
        ]
        if not poly.contains(Polygon(ring)):
            continue
        mesh.prism("Weathered roof", ring, peak - 0.23, peak + dy)
        for i in range(math.ceil(du)):
            x = u - du / 2 + (i + 0.5) * du / math.ceil(du)
            mesh.quad(
                "Roof ribs",
                xyz(x - 0.05, v - dv / 2, peak + dy + 0.03),
                xyz(x - 0.05, v + dv / 2, peak + dy + 0.03),
                xyz(x + 0.05, v + dv / 2, peak + dy + 0.03),
                xyz(x + 0.05, v - dv / 2, peak + dy + 0.03),
            )


def courtyard(mesh, site):
    # The eastern route bends alongside the taller neighbouring tower. The canopy
    # spans only the two lanes. The floor and roof each use one continuous domain.
    outline = Polygon(
        [
            (-48, -46),
            (47, -47.25),
            (59, -40),
            (58.8, 54),
            (53, 58),
            (-44, 59),
            (-48, 54),
        ]
    )
    shells = [
        Polygon([local(*p) for p in r])
        for r in [b["ring"] for b in site["buildings"]] + [site["adjacentTower"]]
    ]
    floor = outline.difference(unary_union(shells))
    # One georeferenced atlas gives the concentric and offset rings continuous joints across the crossing.
    size = 1024
    limits = (-49, -48, 64, 61)
    u, v = np.meshgrid(
        np.linspace(limits[0], limits[2], size, endpoint=False),
        np.linspace(limits[1], limits[3], size, endpoint=False),
    )
    r = np.hypot(u - 11.1, v + 4.95)
    band = np.zeros((size, size), dtype=bool)
    for radius in (2.1, 4.4, 6.7, 9.2, 12.1, 15.3):
        band |= abs(r - radius) < 0.16
    # Offset rings continue down the four arms. Their surveyed count is known,
    # while the exact centres and radii are estimated from the paving photographs.
    for k in range(1, 17):
        band |= (
            abs(np.hypot(u - 11.1 - 0.58 * k, v + 4.95 + 0.31 * k) - (15.3 + 2.52 * k))
            < 0.105
        )
    row = np.floor(v / 0.75)
    shifted = u + (row % 2) * 0.61
    joint = (v % 0.75 < 0.042) | (shifted % 1.22 < 0.043)
    shade = ((row * 37 + np.floor(shifted / 1.22) * 19) % 11 - 5) * 0.95 - joint * 12
    tones = (
        np.where(band[:, :, None], (143, 136, 124), (189, 181, 164)) + shade[:, :, None]
    )
    im = Image.fromarray(np.rint(tones).astype(np.uint8))
    tex = mesh.material(
        "Shashi lane fan paving",
        rough=0.93,
        texture=png(im.quantize(96).convert("RGB")),
    )
    mesh.materials[tex]["extras"] = {"walkSurface": "paving"}
    for p in [floor] if floor.geom_type == "Polygon" else floor.geoms:
        rings = [ring_of(p), *[list(r.coords)[:-1] for r in p.interiors]]
        points = np.array([pt for ring in rings for pt in ring], float)
        indices = mapbox_earcut.triangulate_float64(
            points, np.cumsum([len(r) for r in rings], dtype=np.uint32)
        )
        for tri in indices.reshape(-1, 3):
            pts = [points[k] for k in tri]
            mesh.triangle(
                tex,
                *[xyz(*q, 0.168) for q in pts],
                uv=[
                    (
                        (u - limits[0]) / (limits[2] - limits[0]),
                        (v - limits[1]) / (limits[3] - limits[1]),
                    )
                    for u, v in pts
                ],
            )
    boundary = Polygon(
        [
            (-48, -12.2),
            (6.2, -12.2),
            (6.0, -47.2),
            (18.4, -47.2),
            (18.6, -12.4),
            (58.4, -12.4),
            (58.2, 6.6),
            (36.3, 6.7),
            (36.6, 17.5),
            (16.6, 17.3),
            (15.6, 55.7),
            (0.1, 55.65),
            (1.5, 20.0),
            (-11.3, 20.1),
            (-12.5, 7.7),
            (-48, 8.4),
        ]
    )

    def elevation(u, v):
        # Vary both spring lines across the four unequal alleys, high at their crossing.
        mid = 11.8 if v < 0 else 9.0
        width = 7.1 if v < 0 else 8.3
        e = 17.75 + 3.8 * math.sqrt(max(0, 1 - ((u - mid) / width) ** 2))
        c = -2.2 if u < 10 else -1.5
        w = 10.6 if u < 10 else 11.0
        t = 17.65 + 4.15 * math.sqrt(max(0, 1 - ((v - c) / w) ** 2))
        return max(e, t) + 1.1 * math.exp(-(((u - 11) / 14) ** 2) - ((v + 3) / 15) ** 2)

    obs = set()
    du, dv = 2.18, 1.63
    for j in range(-30, 36):
        v = j * dv
        for i in range(-23, 29):
            u = (i + (j % 2) * 0.5) * du
            shift = du * (0.5 if j % 2 == 0 else -0.5)
            a, b = (u, v), (u + du, v)
            c, d = (u + shift, v + dv), (u + du + shift, v + dv)
            faces = [(a, b, c), (b, d, c)] if shift > 0 else [(a, b, d), (a, d, c)]
            for face in faces:
                poly = Polygon(face).intersection(boundary)
                if poly.geom_type != "Polygon" or poly.area < 0.003:
                    continue
                corners = ring_of(poly)
                pts = [xyz(x, z, elevation(x, z)) for x, z in corners]
                for k in range(1, len(pts) - 1):
                    mesh.triangle("Vault glazing", pts[0], pts[k], pts[k + 1])
                for p, q in zip(corners, corners[1:] + corners[:1]):
                    edge = tuple(
                        sorted(
                            (
                                tuple(round(t, 4) for t in p),
                                tuple(round(t, 4) for t in q),
                            )
                        )
                    )
                    if edge in obs or math.dist(p, q) < 0.045:
                        continue
                    obs.add(edge)
                    x, z = p
                    X, Z = q
                    length = math.dist(p, q)
                    w = 0.045
                    nx, nz = (Z - z) * w / length, (x - X) * w / length
                    lo, hi = elevation(*p), elevation(*q)
                    mesh.quad(
                        "Diagrid",
                        xyz(x + nx, z + nz, lo),
                        xyz(X + nx, Z + nz, hi),
                        xyz(X - nx, Z - nz, hi),
                        xyz(x - nx, z - nz, lo),
                    )
                    mesh.quad(
                        "Diagrid",
                        xyz(x, z, lo),
                        xyz(x, z, lo - 0.105),
                        xyz(X, Z, hi - 0.105),
                        xyz(X, Z, hi),
                    )
                    # One small linear LED diffuser per member, on the soffit.
                    if length > 0.9:
                        x0, z0 = x + 0.45 * (X - x), z + 0.45 * (Z - z)
                        x1, z1 = x + 0.57 * (X - x), z + 0.57 * (Z - z)
                        h0, h1 = (
                            lo + 0.45 * (hi - lo) - 0.113,
                            lo + 0.57 * (hi - lo) - 0.113,
                        )
                        mesh.quad(
                            "Vault diode",
                            xyz(x0 + nx * 0.58, z0 + nz * 0.58, h0),
                            xyz(x1 + nx * 0.58, z1 + nz * 0.58, h1),
                            xyz(x1 - nx * 0.58, z1 - nz * 0.58, h1),
                            xyz(x0 - nx * 0.58, z0 - nz * 0.58, h0),
                        )


def street_panels():
    for left, right, near, far in [
        (-48, 4.6, -57.1, -56.8),
        (4.6, 26.3, -56.8, -57.6),
        (26.3, 55, -57.6, -58.45),
    ]:
        top = -46.4
        plan = [(left, near - 9.25), (right, far - 9.25), (right, top), (left, top)]
        yield left,right,near,far,plan


def street_front(mesh, street, library):
    skin = Image.open(library / "granite-paving.webp").convert("L").resize((384, 384))
    pixels = np.asarray(skin, dtype=float)
    variation = (pixels - pixels.mean()) * 0.72
    stone = Image.fromarray(
        np.uint8(np.clip(variation[:, :, None] + [164, 151, 139], 0, 255))
    )
    paving = mesh.material(
        "East Nanjing granite flags", rough=0.88, texture=jpeg(stone)
    )
    mesh.materials[paving]["extras"] = {"walkSurface": "paving"}
    crossing = mesh.material("Shashi street connections", "#484643", rough=0.96)
    mesh.materials[crossing]["extras"] = {"walkSurface": "paving"}
    trim = mesh.material("Pale granite inlay", "#bcb8ad", rough=0.87)
    wood = mesh.material("Oiled timber slats", "#885d3c", rough=0.80)
    soil = mesh.material("Tree grate", "#4c4840", rough=0.91)
    bark = mesh.material("Scanned tree bark", "#63584a", rough=0.95)
    leaf_image = Image.open(library / "canopy-layers.webp").convert("RGBA")
    leaf_image.thumbnail((960, 480), Image.Resampling.LANCZOS)
    leaf_image = leaf_image.quantize(colors=224, method=Image.Quantize.FASTOCTREE)
    leaves = mesh.material(
        "Street tree foliage", "#e4ebdc", rough=0.96, texture=png(leaf_image)
    )
    mesh.materials[leaves].update(alphaMode="MASK", alphaCutoff=0.39)

    def slab(mat, x, z, width, depth, bottom, top):
        ring = [
            ground(x + u, z + v)
            for u, v in [
                (-width / 2, -depth / 2),
                (width / 2, -depth / 2),
                (width / 2, depth / 2),
                (-width / 2, depth / 2),
            ]
        ]
        mesh.prism(mat, ring, bottom, top)

    # Continue each surveyed pedestrian axis out to its connecting public
    # street. The carriageway panels sit below the existing road and paint.
    for entry in mesh.site["streetEntrances"]:
        cross = entry["across"]
        for step, ((start, lo), (end, hi)) in enumerate(
            zip(entry["profile"], entry["profile"][1:])
        ):
            plan = [
                (start, cross[0]),
                (end, cross[0]),
                (end, cross[1]),
                (start, cross[1]),
            ]
            if entry["axis"] == "v":
                plan = [(v, u) for u, v in plan]
            heights = [lo, hi, hi, lo]
            vertices = [xyz(x, z, y) for (x, z), y in zip(plan, heights)]
            if step == 0:
                mesh.quad(paving, *vertices, uv=[(x / 2.4, z / 2.4) for x, z in plan])
            else:
                mesh.quad(crossing, *vertices)

    # Follow the bend along OSM way 226657316. Stop short of moving traffic at
    # each end. The Shashi north portal joins the same stone level without a kerb.
    for left,right,near,far,plan in street_panels():
        mesh.quad(
            paving,
            *[xyz(x, z, 0.155) for x, z in plan],
            uv=[(x / 2.4, z / 2.4) for x, z in plan],
        )
        for offset in [-5.9, 4.05]:
            mesh.quad(
                trim,
                xyz(left, near + offset, 0.164),
                xyz(right, far + offset, 0.164),
                xyz(right, far + offset + 0.17, 0.164),
                xyz(left, near + offset + 0.17, 0.164),
            )

    for x, z in street["benches"]:
        slab(trim, x, z, 3.55, 0.80, 0.155, 0.515)
        for k in range(23):
            slab(wood, x - 1.57 + k * 0.141, z, 0.123, 0.74, 0.515, 0.606)

    for x,z,_,_ in street["trees"]:
        slab(soil, x, z, 1.25, 1.25, 0.155, 0.172)
        for k in range(7):
            dx = (k - 3) * 0.17
            slab(trim, x + dx, z, 0.023, 1.19, 0.172, 0.182)
    scanned_street_trees(mesh,street["trees"],library,bark,leaves,xyz,.17)


def scanned_street_trees(mesh,trees,library,bark,leaves,world_xyz,level):
    trunk = json.loads((library / "tree-trunk.json").read_bytes())
    trunk_points = np.asarray(trunk["p"]).reshape(-1, 3)
    for x,z,height,width in trees:
        angle = x * 0.41 + z * 0.67
        c, s = math.cos(angle), math.sin(angle)

        def scaled(pt):
            a, h, b = pt
            a = (a + trunk["origin"][0]) * width
            b = (b + trunk["origin"][1]) * width * 0.94
            return world_xyz(x + c * a + s * b, z - s * a + c * b, level + h * height)

        for tri in np.asarray(trunk["i"]).reshape(-1, 3):
            mesh.triangle(bark, *[scaled(trunk_points[i]) for i in tri])
        # Use the existing photogrammetry tree's two vertical image stacks.
        # Mid-depth layers retain the canopy shape even below the branches.
        for axis in [0, 1]:
            for layer in (0, 1, 2, 3, 4, 5):
                d = (layer + 0.5) / 6 - 0.5
                pts = (
                    [(-0.5, 0, d), (0.5, 0, d), (0.5, 1, d), (-0.5, 1, d)]
                    if axis == 0
                    else [(d, 0, 0.5), (d, 0, -0.5), (d, 1, -0.5), (d, 1, 0.5)]
                )
                uv = [
                    ((layer + a) / 6, (axis + b) / 3)
                    for a, b in [
                        (0.006, 0.995),
                        (0.994, 0.995),
                        (0.994, 0.005),
                        (0.006, 0.005),
                    ]
                ]
                mesh.quad(leaves, *[scaled(p) for p in pts], uv=uv)


def build(mesh, site):
    for name, color in [
        ("Midland ashlar", "#aaa492"),
        ("Central grey ashlar", "#96968c"),
        ("Xinkang pale stone", "#c7c4b6"),
        ("Overseas ashlar", "#b5ab96"),
        ("Upper stone", "#ccc5ae"),
        ("Dressed piers", "#a8a394"),
        ("Stone nosings", "#bdb7a4"),
        ("Granite coping", "#9b9789"),
        ("Ashlar joints", "#7e796c"),
        ("Weathered roof", "#82847f"),
    ]:
        mesh.material(name, color, rough=0.89)
    for name, color, metal, rough, emission in [
        ("Recess glass", "#384c54", 0.14, 0.32, None),
        ("Dark bronze", "#434646", 0.24, 0.54, None),
        ("Shop interior", "#2e3b3c", 0.04, 0.58, None),
        ("Bronze transom", "#71624d", 0.30, 0.43, "#704f2d"),
        ("Warm room", "#747b72", 0.12, 0.37, "#efc28e"),
        ("Roof ribs", "#a3a7a0", 0.25, 0.58, None),
        ("Diagrid", "#606a6d", 0.35, 0.48, None),
        ("Vault diode", "#cdaf83", 0.05, 0.5, "#ffd391"),
    ]:
        mesh.material(name, color, metal, rough, emission)
    glass = mesh.material("Vault glazing", "#9fc1c6", 0.09, 0.22)
    m = mesh.materials[glass]
    m["alphaMode"] = "BLEND"
    m["pbrMetallicRoughness"]["baseColorFactor"][3] = 0.22
    atlas = Path(__file__).parent / "surveys/bund-central-facade-atlas.jpg"
    material = mesh.material(
        "Restored elevations", rough=0.82, texture=atlas.read_bytes()
    )
    mesh.materials[material]["extras"] = {
        "photos": site["photos"],
        "license": site["atlas"]["license"],
    }
    streets = Path(__file__).resolve().parents[1] / "dist/assets/streets"
    showcase = Image.open(streets / "shanghai-store-glass.webp").convert("RGB")
    mask = (
        showcase.resize((128, 96), Image.Resampling.LANCZOS)
        .convert("L")
        .point(lambda v: min(255, max(0, v - 18) * 0.67))
        .convert("RGB")
    )
    mesh.material(
        "Display window",
        rough=0.46,
        texture=jpeg(showcase),
        emissive="#ffcf9e",
        emissive_texture=png(mask),
    )
    for k, b in enumerate(site["buildings"]):
        ring = clockwise(b["ring"])
        poly = elevations(mesh, k, ring, b["height"])
        roof_plant(mesh, poly, b["height"])
    courtyard(mesh, site)
    street_front(mesh, site["streetFront"], streets)
