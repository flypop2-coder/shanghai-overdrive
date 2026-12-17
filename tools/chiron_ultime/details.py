"""Super Sport wheels, fender apertures, rear airbrake, W16 and longtail assemblies."""

import json
import math
import subprocess
from math import pi, sin, cos
import numpy as np
from PIL import Image, ImageDraw


def unit(v):
    return v / np.linalg.norm(v)


def srgb(vals):
    v = np.array(vals, dtype=float) / 255
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4).tolist()


def add_super_sport_details(car, tops, holes):
    # Rotational parts are generated in vehicle coordinates and then assigned
    # locally to each spinning wheel. Caliper castings belong to separate uprights.
    def lathe_x(key, mi, profile, n=72):
        hub = car.hubs[key]
        sg = np.sign(hub[0])
        v = []
        faces = []
        for axial, r in profile:
            for i in range(n):
                th = 2 * pi * i / n
                v.append(hub + np.array([sg * axial, r * cos(th), r * sin(th)]))
        for j in range(len(profile) - 1):
            for i in range(n):
                a = j * n + i
                b = j * n + (i + 1) % n
                c = b + n
                d = a + n
                faces.extend(
                    [[a, b, c], [a, c, d]] if sg > 0 else [[a, c, b], [a, d, c]]
                )
        car.gen(key, mi, v, faces)

    def fan_decal(key, mi, ax, h, r, n=48):
        sg = np.sign(h[0])
        v = [h + np.array([sg * ax, 0.0, 0.0])]
        uv = [[0.5, 0.5]]
        f = []
        for i in range(n):
            a = 2 * pi * i / n
            u, vv = -sin(a) * sg, cos(a)
            v.append(h + [sg * ax, r * vv, r * sin(a)])
            uv.append([0.5 + 0.5 * u, 0.5 - 0.5 * vv])
            f.append([0, 1 + i, 1 + (i + 1) % n])
        car.gen(key, mi, v, f if sg > 0 else np.array(f)[:, ::-1], uv)

    def face_path(g, mi, steps, profile, quarter):
        # Cross sections follow the changing radius and small dish of each cast spoke.
        v = []
        f = []
        M = len(profile)
        for theta, rad, width, ax in steps:
            for side, depth in profile:
                th = theta + side * width / rad
                v.append(quarter(ax + depth, rad * cos(th), rad * sin(th)))
        for j in range(len(steps) - 1):
            for i in range(M):
                a = j * M + i
                b = j * M + (i + 1) % M
                c = b + M
                d = a + M
                f.extend([[a, b, c], [a, c, d]])
        f.extend([[i + 2, i + 1, 0] for i in range(M - 2)])
        j = (len(steps) - 1) * M
        f.extend([[j, j + i + 1, j + i + 2] for i in range(M - 2)])
        car.gen(g, mi, v, f)

    def hollow(g, m, axis, rx, ry, profile, ctr, n=36):
        # Tube sections run rectangular or elliptical in the plane normal to the axis.
        root = np.array(ctr)
        a = np.array(axis, float)
        a /= np.linalg.norm(a)
        ref = np.array([0, 1, 0]) if abs(a[1]) < 0.85 else np.array([0, 0, 1])
        ex = unit(np.cross(ref, a))
        ey = np.cross(a, ex)
        v = []
        f = []
        for along, scale in profile:
            for i in range(n):
                ang = 2 * pi * i / n
                v.append(
                    root + along * a + scale * (rx * cos(ang) * ex + ry * sin(ang) * ey)
                )
        for j in range(len(profile) - 1):
            for i in range(n):
                a0 = j * n + i
                b = j * n + (i + 1) % n
                c = b + n
                d = a0 + n
                f.extend([[a0, b, c], [a0, c, d]])
        car.gen(g, m, v, f)

    def grid_patch(group, mi, nu, nv, fn, uvfn=None):
        v = []
        uv = []
        f = []
        for j in range(nv + 1):
            for i in range(nu + 1):
                u = i / nu
                w = j / nv
                pt = fn(u, w)
                v.append(pt)
                if uvfn:
                    uv.append(uvfn(u, w, pt))
        for j in range(nv):
            for i in range(nu):
                a = j * (nu + 1) + i
                b = a + 1
                c = b + nu + 1
                d = c - 1
                f.extend([[a, b, c], [a, c, d]])
        car.gen(group, mi, v, f, uv if uvfn else None)

    # Drilled carbon ceramic rotors. Four concentric bands of holes are drawn with
    # a dark recessed lip and different rotation at each radius.
    rot_img = Image.new("RGB", (384, 384), (108, 108, 106))
    dd = ImageDraw.Draw(rot_img)
    for ring in range(8, 185, 4):
        v = 105 + (ring % 9)
        dd.ellipse(
            (192 - ring, 192 - ring, 192 + ring, 192 + ring),
            outline=(v, v, v - 1),
            width=1,
        )
    for rad, count, phase in (
        (110, 22, 0),
        (128, 25, 0.08),
        (149, 28, 0.05),
        (169, 32, 0.12),
    ):
        for i in range(count):
            th = i * 2 * pi / count + phase
            xx = 192 + rad * cos(th)
            yy = 192 + rad * sin(th)
            dd.ellipse(
                (xx - 3, yy - 3, xx + 3, yy + 3),
                fill=(66, 68, 67),
                outline=(139, 139, 134),
            )
            dd.ellipse((xx - 2, yy - 2, xx + 1, yy + 1), fill=(37, 39, 39))
    car.materials[car.rotor]["pbrMetallicRoughness"]["baseColorFactor"] = [1, 1, 1, 1]
    car.pbrtex(car.rotor, rot_img, "Cross-drilled ceramic braking faces")
    # Very fine rubber emboss on the exterior sidewall. Factory dark rubber with
    # raised lettering remains legible only from close range.
    sidewall = car.mat("Cup 2 moulded sidewall", [1, 1, 1], 0.035, 0.77)
    sw = Image.new("RGB", (640, 640), (33, 34, 35))
    ds = ImageDraw.Draw(sw)
    for rad, color in [
        (313, (43, 43, 43)),
        (308, (41, 42, 42)),
        (293, (40, 41, 42)),
        (267, (36, 37, 38)),
    ]:
        ds.ellipse((320 - rad, 320 - rad, 320 + rad, 320 + rad), outline=color, width=2)
    font = car.trim_fonts("Arial Bold.ttf", 16)

    def text_arc(canvas, phrase, rad, start, step):
        for i, ch in enumerate(phrase):
            a = start + i * step
            im = Image.new("RGBA", (42, 34))
            dw = ImageDraw.Draw(im)
            dw.text((21, 16), ch, anchor="mm", fill=(56, 58, 60, 255), font=font)
            im = im.rotate(-a * 180 / pi, Image.Resampling.BICUBIC)
            canvas.paste(
                im, (int(320 + rad * sin(a) - 21), int(320 - rad * cos(a) - 17)), im
            )

    text_arc(sw, "MICHELIN", 287, -0.84, 0.074)
    text_arc(sw, "PILOT SPORT CUP 2", 287, 1.68, 0.061)
    car.pbrtex(sidewall, sw, "Michelin Pilot Sport Cup 2 sidewall sculpture")
    for key, h in car.hubs.items():
        sg = np.sign(h[0])
        front = key[0] == "F"
        r = h[1]
        half = 0.1425 if front else 0.1775
        rim = 0.257 if front else 0.271
        mi = car.navyW if front else car.blueW
        profile = [
            (-half + 0.024, rim - 0.004),
            (-half + 0.003, rim + 0.011),
            (-half - 0.002, r * 0.87),
            (-half + 0.015, r * 0.954),
            (-half + 0.030, r * 0.99),
            (-half + 0.048, r),
            (0, r),
            (half - 0.048, r),
            (half - 0.030, r * 0.99),
            (half - 0.012, r * 0.962),
            (half + 0.003, r * 0.894),
            (half + 0.004, r * 0.837),
            (half, rim + 0.004),
            (half - 0.015, rim - 0.003),
        ]
        lathe_x(key, car.tire, profile, 72)
        # Sidewall annulus bulges slightly off the shoulder.
        v = []
        f = []
        uv = []
        n = 96
        for rr, ax in [
            (rim + 0.003, half + 0.001),
            (r * 0.83, half + 0.008),
            (r * 0.89, half + 0.006),
            (r * 0.953, half - 0.011),
        ]:
            for j in range(n):
                th = j * 2 * pi / n
                v.append(h + [sg * ax, rr * cos(th), rr * sin(th)])
                uv.append(
                    [0.5 - 0.5 * sg * rr / r * sin(th), 0.5 - 0.5 * rr / r * cos(th)]
                )
        for row in range(3):
            for j in range(n):
                a = row * n + j
                b = row * n + (j + 1) % n
                c = b + n
                d = a + n
                f.extend([[a, b, c], [a, c, d]] if sg < 0 else [[a, c, b], [a, d, c]])
        car.gen(key, sidewall, v, f, uv)
        lip = half + 0.010
        lathe_x(
            key,
            mi,
            [
                (half - 0.106, rim * 0.89),
                (half - 0.06, rim * 0.96),
                (lip - 0.012, rim * 0.966),
                (lip, rim * 0.987),
                (lip - 0.002, rim),
                (lip - 0.018, rim * 1.010),
            ],
            80,
        )
        lathe_x(
            key,
            car.pin,
            [
                (lip + 0.0008, rim * 0.975),
                (lip + 0.0019, rim * 0.981),
                (lip + 0.0008, rim * 0.986),
            ],
            96,
        )
        capr = 0.070 if front else 0.074
        lathe_x(
            key,
            mi,
            [
                (half - 0.06, 0.018),
                (half - 0.056, capr * 1.18),
                (half - 0.026, capr * 1.40),
                (lip - 0.055, capr * 1.56),
                (lip - 0.048, capr),
                (lip - 0.046, 0.01),
            ],
            72,
        )
        fan_decal(key, car.cap, lip - 0.044, h, capr)
        cast = [
            (-1, -0.025),
            (-1, -0.005),
            (-0.72, 0.001),
            (0.72, 0.001),
            (1, -0.005),
            (1, -0.025),
            (0.45, -0.033),
            (-0.45, -0.033),
        ]

        def wheelpt(ax, y, z):
            return h + [sg * ax, y, z]

        for spoke in range(10):
            th = 2 * pi * spoke / 10
            steps = [
                (th, capr * 1.02, 0.021, lip - 0.055),
                (th, capr * 1.37, 0.016, lip - 0.050),
                (th, capr * 1.85, 0.011, lip - 0.036),
                (th, rim * 0.78, 0.0092, lip - 0.019),
                (th, rim * 0.956, 0.012, lip - 0.007),
            ]
            face_path(key, mi, steps, cast, wheelpt)
        # Wheels spin around axle X. This UV projected backplate shows the actual
        # rotation of the cross-drilled holes, visible through the slender spokes.
        rr = 0.209 if front else 0.20
        ra = half - 0.075
        fan_decal(key, car.rotor, ra, h, rr)
        lathe_x(
            key,
            car.silver,
            [(ra - 0.014, rr * 0.997), (ra, rr), (ra + 0.0001, rr * 0.985)],
            72,
        )
        lathe_x(
            key,
            car.carb,
            [(ra + 0.001, 0.087), (ra + 0.009, 0.08), (ra + 0.009, 0.004)],
            48,
        )
        # Captive fasteners around the edge of the detachable rim flange.
        for j in range(20):
            t = j * pi / 10
            rh = rim * 0.922
            pos = h + np.array([sg * (lip - 0.016), rh * cos(t), rh * sin(t)])
            hollow(
                key,
                car.metal,
                [sg, 0, 0],
                0.0026,
                0.0026,
                [(-0.002, 1), (0, 1), (0.0004, 0.35)],
                pos,
                6,
            )
    # Continuous carbon honeycomb set deep behind openings, with each cell seam
    # lit on its upper edge. Geometric grilles remain in front of the interior.
    honey = car.mat("Deep hexagonal air-duct core", [1, 1, 1], 0.24, 0.57)
    diag = Image.new("RGB", (256, 222), (21, 23, 25))
    dg = ImageDraw.Draw(diag)
    rad = 42.6667
    for ix in range(-2, 6):
        for j in range(-3, 7):
            cx = ix * 64
            cy = j * 74 + (ix % 2) * 37
            pts = [
                (cx + rad * cos(i * pi / 3), cy + rad * sin(i * pi / 3))
                for i in range(6)
            ]
            dg.line(pts + [pts[0]], fill=(54, 58, 61), width=3)
            dg.line(pts[:3], fill=(75, 80, 82), width=2)
    car.pbrtex(honey, diag, "Dark hexagonal intake cells")

    def front_inset(u, v):
        y = 0.14 + 0.431 * v
        w = np.interp(
            v,
            [0, 0.14, 0.55, 0.73, 0.90, 1],
            [0.136, 0.145, 0.184, 0.183, 0.134, 0.035],
        )
        x = (2 * u - 1) * w
        return [x, y, -2.28 + 0.09 * abs(x)]

    def hu(u, v, p):
        return [p[0] / 0.083, p[1] / 0.080]

    grid_patch("Body", honey, 16, 15, front_inset, hu)
    for s in [-1, 1]:

        def opening(u, v):
            x = 0.23 + 0.67 * u
            xx = (x - 0.23) / 0.67
            bottom = 0.125 + 0.04 * xx
            top = 0.43 - 0.084 * xx - 0.06 * xx**5
            y = bottom + (top - bottom) * v
            return [s * x, y, -2.166 + 0.225 * xx**1.9]

        grid_patch("Body", honey, 23, 8, opening, hu)

    # SS full width black tail aperture and matching side cooling stacks ahead of
    # it. Its recessed cross-section follows the longtail taper in both axes.
    def rounded_polygon(points, r=0.025):
        a = np.array(points, float)
        v = []
        for i, pt in enumerate(a):
            a0 = a[i - 1]
            a1 = a[(i + 1) % len(a)]
            inward = a0 - pt
            outward = a1 - pt
            s = pt + unit(inward) * min(r, np.linalg.norm(inward) * 0.26)
            e = pt + unit(outward) * min(r, np.linalg.norm(outward) * 0.26)
            for f in np.linspace(0, 1, 6):
                v.append((1 - f) ** 2 * s + 2 * f * (1 - f) * pt + f * f * e)
        return np.array(v)

    def solid_faces(poly, holes=[]):
        loops = [poly] + list(holes)
        flat = np.vstack(loops)
        bound = np.uint32(np.cumsum([len(q) for q in loops]))
        js = "import fs from 'node:fs'; const {default:earcut}=await import(process.argv[1]); const a=JSON.parse(fs.readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(earcut(a[0],a[1],2)));"
        buf = json.dumps([flat.flatten().tolist(), bound[:-1].astype(int).tolist()])
        ix = np.array(
            json.loads(
                subprocess.check_output(
                    ["node", "--input-type=module", "-e", js, car.earcut_uri],
                    input=buf.encode(),
                )
            )
        ).reshape(-1, 3)
        return flat, ix

    def zpanel(x, y):
        return (
            2.345 - 0.235 * (abs(x) / 0.972) ** 2.75 - 0.042 * ((y - 0.416) / 0.32) ** 2
        )

    def cover_surface(group, mi, poly, holes, depth, uvfn=None):
        flat, faces = solid_faces(poly, holes)
        vs = []
        fs = []
        uv = []

        def split(a, b, c, level=0):
            lengths = np.array(
                [np.linalg.norm(a - b), np.linalg.norm(b - c), np.linalg.norm(c - a)]
            )
            if lengths.max() > 0.14 and level < 5:
                ind = lengths.argmax()
                a, b, c = [(a, b, c), (b, c, a), (c, a, b)][ind]
                d = (a + b) / 2
                split(a, d, c, level + 1)
                split(d, b, c, level + 1)
                return
            ix = len(vs)
            fs.append([ix, ix + 1, ix + 2])
            for q in (a, b, c):
                x, y = q
                vs.append([x, y, zpanel(x, y) + depth])
                uv.append(uvfn(x, y) if uvfn else [0, 0])

        for ix in faces:
            split(*flat[ix])
        car.gen(group, mi, vs, fs, uv if uvfn else None)

    def ringwall(shape, scales, mi):
        ctr = shape.mean(0)
        N = len(shape)
        v = []
        f = []
        for scale, depth in scales:
            for xx, yy in ctr + (shape - ctr) * scale:
                v.append([xx, yy, zpanel(xx, yy) + depth])
        for i in range(len(scales) - 1):
            for j in range(N):
                a = i * N + j
                b = i * N + (j + 1) % N
                c = b + N
                d = a + N
                f.extend([[a, b, c], [a, c, d]])
        car.gen("Body", mi, v, f)

    def inside_pts(x, y, poly):
        inside = np.zeros(np.broadcast(x, y).shape, bool)
        x0, y0 = poly[-1]
        for x1, y1 in poly:
            if y1 != y0:
                inside ^= ((y0 > y) != (y1 > y)) & (
                    x < (x1 - x0) * (y - y0) / (y1 - y0) + x0
                )
            x0, y0 = x1, y1
        return inside

    def lattice(poly):
        # Each shared wall is made once and clips against the overhanging aperture.
        # Recess cells have both a cut edge and a darker angled inner face.
        lo = poly.min(0)
        hi = poly.max(0)
        R = 0.0176
        H = R * math.sqrt(3)
        x0 = math.floor(lo[0] / (1.5 * R))
        x1 = math.ceil(hi[0] / (1.5 * R))
        y0 = math.floor(lo[1] / H) - 1
        y1 = math.ceil(hi[1] / H) + 1
        cx, cy = np.indices((x1 - x0 + 1, y1 - y0 + 1)).reshape(2, -1)
        cx += x0
        cy += y0
        xx = cx * 1.5 * R
        yy = (cy + (cx % 2) * 0.5) * H
        segments = []
        for n in range(3):
            u0 = xx + R * cos(n * pi / 3)
            v0 = yy + R * sin(n * pi / 3)
            u1 = xx + R * cos((n + 1) * pi / 3)
            v1 = yy + R * sin((n + 1) * pi / 3)
            ox = (u0 + u1) * 0.5
            oy = (v0 + v1) * 0.5
            mask = inside_pts(ox, oy, poly)
            for x0_, y0_, x1_, y1_ in zip(u0[mask], v0[mask], u1[mask], v1[mask]):
                tang = unit(np.array([x1_ - x0_, y1_ - y0_]))
                norm = np.array([-tang[1], tang[0]]) * 0.00145
                segments.append((np.array([x0_, y0_]), np.array([x1_, y1_]), norm))
        v = []
        f = []
        for a, b, n in segments:
            ix = len(v)
            arr = [a - n, b - n, a, b, a + n, b + n]
            for k, (x, y) in enumerate(arr):
                v.append([x, y, zpanel(x, y) - (0.047 if k in [2, 3] else 0.050)])
            f.extend(
                [
                    [ix, ix + 1, ix + 3],
                    [ix, ix + 3, ix + 2],
                    [ix + 2, ix + 3, ix + 5],
                    [ix + 2, ix + 5, ix + 4],
                ]
            )
        car.gen("Body", car.mesh, v, f)

    outer = rounded_polygon(
        [
            (-0.966, 0.553),
            (-0.940, 0.640),
            (-0.87, 0.673),
            (-0.64, 0.665),
            (0, 0.685),
            (0.64, 0.665),
            (0.87, 0.673),
            (0.94, 0.640),
            (0.966, 0.553),
            (0.932, 0.255),
            (0.861, 0.165),
            (0.709, 0.154),
            (0.64, 0.23),
            (0.42, 0.265),
            (0, 0.287),
            (-0.42, 0.265),
            (-0.64, 0.23),
            (-0.709, 0.154),
            (-0.861, 0.165),
            (-0.932, 0.255),
        ],
        0.051,
    )
    center_port = rounded_polygon(
        [
            (-0.505, 0.324),
            (-0.455, 0.308),
            (0, 0.316),
            (0.455, 0.308),
            (0.505, 0.324),
            (0.541, 0.350),
            (0.515, 0.452),
            (0.479, 0.551),
            (0.436, 0.579),
            (0, 0.589),
            (-0.436, 0.579),
            (-0.479, 0.551),
            (-0.515, 0.452),
            (-0.541, 0.350),
        ],
        0.032,
    )
    side = rounded_polygon(
        [
            (0.546, 0.357),
            (0.609, 0.338),
            (0.681, 0.361),
            (0.708, 0.438),
            (0.759, 0.485),
            (0.879, 0.488),
            (0.920, 0.519),
            (0.923, 0.575),
            (0.903, 0.6),
            (0.635, 0.616),
            (0.563, 0.581),
        ],
        0.033,
    )
    vent_shapes = [center_port, side, side * np.array([-1, 1])]
    nozzles = []
    for sg in (-1, 1):
        for y, x in [(0.251, 0.796), (0.394, 0.817)]:
            nozzles.append(
                np.array(
                    [
                        [sg * x + 0.086 * cos(a), y + 0.067 * sin(a)]
                        for a in np.arange(32) * pi / 16
                    ]
                )
            )
    cover_surface("Body", car.carb, outer, vent_shapes + nozzles, 0)
    smoke = car.mat("Recessed radiator shadow", srgb([11, 14, 15]), 0, 0.89)
    for shape in vent_shapes:
        ringwall(
            shape,
            [(1, 0.0003), (0.98, -0.0015), (0.91, -0.013), (0.93, -0.048)],
            car.carb,
        )
        cover_surface("Body", smoke, shape, [], -0.060)
        lattice(shape)

    # Pair of fine illuminated LED strips with a dark channel between them. The
    # light blade wraps under the buttresses into both upper corners.
    def band_y(x):
        return 0.655 + 0.011 * (1 - (x / 0.945) ** 2) - 0.021 * (abs(x) / 0.945) ** 4.5

    def band_z(x):
        return zpanel(x, band_y(x)) + 0.006

    def blade(mi, lo, hi, advance):
        def surface(u, v):
            x = (2 * u - 1) * 0.932
            taper = 1 - 0.62 * (abs(x) / 0.932) ** 7
            return [
                x,
                band_y(x) + (lo + (hi - lo) * v) * taper,
                band_z(x) + (advance + 0.002 * sin(pi * v)) * taper,
            ]

        grid_patch("Body", mi, 80, 4, surface)

    blade(car.carb, -0.024, 0.021, 0.000)
    blade(car.tail, -0.0105, -0.005, 0.004)
    blade(car.tail, -0.001, 0.008, 0.005)
    # Machined EB sign above the light blade. Lettering is positively oriented
    # to a following driver's view.
    mark = car.mat("Molsheim wing badge", [1, 1, 1], 0.62, 0.25)
    im = Image.new("RGBA", (180, 104), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    dr.text(
        (92, 48),
        "EB",
        fill=(149, 168, 181, 255),
        font=car.trim_fonts("Arial Bold.ttf", 65),
        anchor="mm",
        stroke_width=2,
        stroke_fill=(72, 87, 99, 255),
    )
    car.pbrtex(mark, im, "Machined EB monogram")
    car.materials[mark]["alphaMode"] = "MASK"
    car.materials[mark]["alphaCutoff"] = 0.41
    grid_patch(
        "Body",
        mark,
        3,
        1,
        lambda u, v: [(u - 0.5) * 0.126, 0.701 + 0.060 * (1 - v), 2.273],
        lambda u, v, p: [u, v],
    )

    # W16 valve covers in the two exposed openings. Common deck normals follow
    # the rearward pitch. Retained engine block and plenums remain underneath.
    engineLabel = car.mat("Machined W16 1600 cap plates", [1, 1, 1], 0.54, 0.31)
    mp = Image.new("RGB", (320, 144), (155, 159, 162))
    dp = ImageDraw.Draw(mp)
    for y in range(144):
        k = 156 + int(11 * cos((y - 30) * pi / 141))
        dp.line((0, y, 320, y), fill=(k, k + 2, k + 3))
    dp.rounded_rectangle((9, 9, 311, 134), radius=18, outline=(80, 86, 89), width=3)
    dp.text(
        (160, 58),
        "1600",
        font=car.trim_fonts("Arial Italic.ttf", 49),
        fill=(54, 60, 65),
        anchor="mm",
    )
    dp.text(
        (160, 103),
        "BUGATTI",
        font=car.trim_fonts("Arial Bold.ttf", 20),
        fill=(57, 62, 67),
        anchor="mm",
    )
    car.pbrtex(engineLabel, mp, "W16 engraved covers")
    engineBlack = car.mat(
        "W16 black signature cam covers", srgb([29, 38, 48]), 0.37, 0.315
    )
    gasket = car.mat("W16 cast housings and gaskets", srgb([42, 44, 46]), 0.41, 0.43)

    def crown(z, side):
        return 1.068 - 0.21 * (z - 0.88) - 0.010 * (abs(side) ** 2.4)

    for sg in (-1, 1):

        def upper(u, v):
            side = 2 * u - 1
            z = 0.59 + 0.651 * v
            w = np.interp(
                v,
                [0, 0.12, 0.6, 0.83, 0.94, 0.979, 1],
                [0.060, 0.086, 0.101, 0.113, 0.100, 0.068, 0.039],
            )
            return [
                sg * (0.258 + w * side),
                crown(z, side) - 0.027 * max(0, (v - 0.915) / 0.085) ** 1.6,
                z,
            ]

        grid_patch("Body", engineBlack, 14, 25, upper)
        # Descending machined flanks join the cap to the donor W16 block.
        for side in (0, 1):

            def flank(u, v):
                x, yy, z = upper(side, u)
                return [
                    x + sg * (2 * side - 1) * 0.012 * v,
                    yy - (0.10 + 0.075 * u) * v,
                    z,
                ]

            grid_patch("Body", gasket, 22, 3, flank)
        for end in (0, 1):
            grid_patch(
                "Body",
                engineBlack,
                14,
                6,
                lambda u, v: [
                    sg * 0.258 + (upper(u, end)[0] - sg * 0.258) * (1 - 0.38 * v),
                    upper(u, end)[1] - v * (0.11 + 0.055 * end),
                    upper(u, end)[2] - 0.038 * v * end,
                ],
            )

        # The two silver nose caps seen from behind are cut to an octagonal outline
        # with gently curved shoulders. The centre rib continues onto each cap.
        def endplate(u, v):
            z = 0.995 + 0.194 * v
            s = 2 * u - 1
            w = np.interp(
                v,
                [0, 0.16, 0.34, 0.71, 0.92, 1],
                [0.041, 0.079, 0.091, 0.086, 0.065, 0.043],
            )
            x = sg * (0.258 + s * w)
            return [x, crown(z, s * 0.73) + 0.005, z]

        grid_patch("Body", car.silver, 12, 14, endplate)
        for rr in (-1, 1):

            def edging(u, v):
                x, y, z = endplate(0 if rr < 0 else 1, u)
                return [x + rr * sg * 0.0015 * v, y - 0.005 * v, z]

            grid_patch("Body", car.silver, 12, 1, edging)

        # Continuous upper rib runs from under the roof to the machined plate.
        def cap_rib(u, v):
            z = 0.66 + 0.329 * v
            w = 0.029 * (1 - 0.18 * v)
            x = sg * (0.258 + (2 * u - 1) * w)
            return [x, crown(z, 0.22) + 0.007 + 0.0035 * (1 - (u * 2 - 1) ** 2), z]

        grid_patch("Body", engineBlack, 4, 18, cap_rib)

        def engraving(u, v):
            z = 0.991 + 0.161 * v
            x = sg * (0.258 + (2 * u - 1) * 0.027 * (1 - 0.13 * v))
            return [x, crown(z, 0.22) + 0.0105 + 0.002 * (1 - (2 * u - 1) ** 2), z]

        grid_patch(
            "Body",
            engineLabel,
            4,
            7,
            engraving,
            lambda u, v, p: [u if sg > 0 else 1 - u, v],
        )
        for sx in (-1, 1):
            z = 0.965
            xx = sg * (0.258 + 0.067 * sx)
            y = crown(z, 0.66) + 0.004
            hollow(
                "Body",
                car.silver,
                [0, 1, 0],
                0.006,
                0.006,
                [(0, 1), (0.003, 1), (0.004, 0.51)],
                (xx, y, z),
                9,
            )

    # Side-by-side exhausts on the donor car were removed. On Super Sport the
    # four throats stand vertically, clear of the central high-efficiency diffuser.
    for s in (-1, 1):
        for yy, xx in [(0.252, 0.796), (0.393, 0.817)]:
            z = zpanel(xx, yy) + 0.020
            hollow(
                "Body",
                car.carb,
                [s * 0.13, 0.026, 1],
                0.094,
                0.075,
                [(-0.116, 1.16), (-0.025, 1.19), (0, 1.11), (0.003, 1.04)],
                (s * xx, yy, z),
                36,
            )
            hollow(
                "Body",
                car.silver,
                [s * 0.13, 0.026, 1],
                0.076,
                0.059,
                [(-0.086, 1.035), (-0.020, 1.04), (0.003, 1), (0.004, 0.88)],
                (s * xx, yy, z + 0.003),
                40,
            )
            hollow(
                "Body",
                car.shadow,
                [s * 0.13, 0.026, 1],
                0.076,
                0.059,
                [(0.006, 0.885), (-0.081, 0.842), (-0.085, 0.008)],
                (s * xx, yy, z + 0.003),
                40,
            )

    # Sculpted venturi exit increases in height toward the tail; six fences
    # retain individual air gaps when viewed from chase-camera height.
    def throat(u, v):
        x = (u * 2 - 1) * 0.736
        return [
            x,
            0.10 + 0.155 * v * v + 0.038 * (1 - (x / 0.736) ** 2) * v,
            1.52 + 0.812 * v - 0.055 * (abs(x) / 0.736) ** 2,
        ]

    grid_patch("Body", car.carb, 24, 13, throat)
    for xx in [-0.65, -0.40, -0.16, 0.16, 0.40, 0.65]:

        def vane(u, v):
            z = 1.58 + 0.728 * u
            x = xx + 0.019 * np.sign(xx) * u
            yt = 0.116 + 0.139 * u * u
            return [x + 0.0025 * v, yt - v * (0.015 + 0.074 * u), z]

        grid_patch("Body", car.carb, 8, 1, vane)
    # Curved airbrake in its slightly deployed handling position. The upper shell
    # and the blue-on-carbon inscription have different materials on one airfoil.
    spoiler = car.mat("L’Ultime airbrake upper shell", srgb([44, 127, 182]), 0.46, 0.27)
    under = car.mat("Number 500 airbrake underside", [1, 1, 1], 0.22, 0.4)
    wingim = Image.new("RGB", (640, 256), (28, 37, 47))
    dw = ImageDraw.Draw(wingim)
    dw.text(
        (320, 119),
        "#500",
        fill=(61, 116, 158),
        font=car.trim_fonts("SnellRoundhand.ttc", 135),
        anchor="mm",
        stroke_width=2,
        stroke_fill=(57, 107, 150),
    )
    car.pbrtex(under, wingim, "Hand-scripted underside number 500")

    def wing(u, v, lower=False):
        a = u * 2 - 1
        span = abs(a)
        ch = 0.401 - 0.058 * span**3
        z = 1.835 + 0.104 * (1 - a * a) + v * ch
        y = (
            0.819
            + 0.046 * (1 - a * a)
            + 0.053 * v
            + 0.014 * sin(v * pi)
            - (0.015 * sin(v * pi) + 0.008 if lower else 0)
        )
        return [a * 0.858, y, z]

    grid_patch("Body", spoiler, 36, 12, wing)
    grid_patch(
        "Body", under, 36, 10, lambda u, v: wing(u, v, True), lambda u, v, p: [u, v]
    )
    for e in [0, 1]:
        grid_patch("Body", car.carb, 26, 1, lambda u, v: wing(u, e, v))
        grid_patch("Body", car.carb, 7, 1, lambda v, w: wing(e, v, w))
    for s in (-1, 1):
        hollow(
            "Body",
            car.silver,
            [0, 0.92, -0.26],
            0.017,
            0.017,
            [(-0.07, 1), (0.105, 1)],
            (s * 0.505, 0.786, 2.086),
            12,
        )
        hollow(
            "Body",
            car.carb,
            [0, 0.92, -0.26],
            0.028,
            0.025,
            [(-0.09, 1), (0.002, 1), (0.008, 0.70)],
            (s * 0.505, 0.786, 2.086),
            16,
        )
    # Front fenders discharge the air pressure over the wheels through nine holes
    # each. Sample the original painted outer surface for each of the 16 bevel
    # vertices; the holes in that same surface were actually cut above.
    query = np.vstack([p.pos[p.faces] for p in tops])
    ql = query.min(1)
    qh = query.max(1)

    def height(x, z):
        ids = np.where(
            (ql[:, 0] <= x + 1e-7)
            & (qh[:, 0] >= x - 1e-7)
            & (ql[:, 2] <= z + 1e-7)
            & (qh[:, 2] >= z - 1e-7)
            & (qh[:, 1] > 0.65)
        )[0]
        ys = []
        for q in query[ids]:
            T = np.column_stack(
                [q[1, [0, 2]] - q[0, [0, 2]], q[2, [0, 2]] - q[0, [0, 2]]]
            )
            if abs(np.linalg.det(T)) < 1e-11:
                continue
            d = np.linalg.solve(T, np.array([x, z]) - q[0, [0, 2]])
            if d.min() > -1e-4 and d.sum() < 1.0001:
                ys.append(q[0, 1] + d @ (q[1:, 1] - q[0, 1]))
        return max(ys) if ys else 0.78

    for xc, zc in holes:
        n = 16
        v = []
        f = []
        for rr, dep in [
            (0.0217, 0.0004),
            (0.0206, -0.001),
            (0.018, -0.014),
            (0.015, -0.025),
            (0.0004, -0.026),
        ]:
            for i in range(n):
                a = i * 2 * pi / n
                xx = xc + rr * cos(a)
                zz = zc + rr * sin(a)
                v.append([xx, height(xx, zz) + dep, zz])
        for j in range(4):
            for i in range(n):
                a = j * n + i
                b = j * n + (i + 1) % n
                c = b + n
                d = a + n
                f.extend([[a, b, c], [a, c, d]])
        car.gen("Body", car.shadow, v, f)
    # Shipping badges: plate bolted to the deep intake and matching tricolour on
    # the two mirror nacelles. The left mirror follows the opening driver's door.
    plate = car.mat("Chiron Super Sport tail identification", [1, 1, 1], 0.13, 0.45)
    img = Image.new("RGB", (512, 174), (31, 35, 40))
    dp = ImageDraw.Draw(img)
    dp.rounded_rectangle((2, 2, 509, 171), 6, outline=(62, 66, 71), width=3)
    dp.text(
        (258, 69),
        "Chiron",
        font=car.trim_fonts("SnellRoundhand.ttc", 78),
        fill=(203, 211, 220),
        anchor="mm",
        stroke_width=1,
    )
    dp.text(
        (263, 126),
        "S U P E R   S P O R T",
        font=car.trim_fonts("Arial Bold Italic.ttf", 23),
        fill=(206, 218, 224),
        anchor="mm",
    )
    car.pbrtex(plate, img, "Chiron Super Sport rear plate")
    grid_patch(
        "Body",
        plate,
        1,
        1,
        lambda u, v: [(u - 0.5) * 0.350, 0.362 + 0.129 * (1 - v), 2.314],
        lambda u, v, p: [u, v],
    )
    tricolour = car.mat("French flag mirror inlay", [1, 1, 1], 0.27, 0.25)
    img = Image.new("RGB", (96, 16), "white")
    dd = ImageDraw.Draw(img)
    dd.rectangle((0, 0, 31, 16), fill=(27, 57, 112))
    dd.rectangle((64, 0, 96, 16), fill=(170, 40, 46))
    car.pbrtex(tricolour, img, "French tricolour mirror flash")
    for sg in [-1, 1]:
        grid_patch(
            "DriverDoor" if sg < 0 else "Body",
            tricolour,
            6,
            1,
            lambda u, v: [
                sg * (1.075 + 0.012 * sin(pi * u)),
                0.889 + 0.013 * v,
                -0.833 + 0.086 * u,
            ],
            lambda u, v, p: [u, v],
        )

    # Longtail quarter extensions bridge the real donor wings to the Super Sport
    # air exits. Both surfaces share the same curved terminal sections as the
    # rear surround, so no view through the bumper is possible from the side.
    def outer_at_height(y):
        hits = []
        for a, b in zip(outer, np.roll(outer, -1, axis=0)):
            if (a[1] > y) != (b[1] > y):
                hits.append(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]))
        return max(hits) if hits else 0.84

    for sg in [-1, 1]:

        def quarter_ext(u, v):
            y = 0.160 + 0.558 * v
            xstart = np.interp(
                y,
                [0.16, 0.18, 0.25, 0.32, 0.41, 0.50, 0.59, 0.68, 0.718],
                [0.829, 0.89, 0.952, 0.971, 0.977, 0.965, 0.951, 0.937, 0.92],
            )
            if y <= 0.622:
                xend = outer_at_height(max(0.163, min(0.62, y)))
            else:
                xend = np.interp(
                    y,
                    [0.622, 0.654, 0.684, 0.718],
                    [outer_at_height(0.622), 0.899, 0.871, 0.835],
                )
            z0 = 1.829
            zend = zpanel(xend, y) + 0.001
            x = xstart + (xend - xstart) * u + 0.012 * sin(u * pi)
            return [sg * x, y, z0 + (zend - z0) * u]

        mi = car.paint[0 if sg < 0 else 1]

        def luv(u, v, p):
            uz = (p[2] + 2.3655) / 4.731
            return [uz if sg < 0 else 1 - uz, 1 - p[1] / 1.212]

        grid_patch("Body", mi, 17, 19, quarter_ext, luv)
        # Two shallow carbon outlets complete the pressure relief behind each rear
        # arch. They sit on the curved side emergency exit rather than floating.
        for row in range(2):
            y0 = 0.385 + row * 0.079

            def side_slit(u, v):
                u0 = 0.53 + u * 0.377
                mh = 0.017 * (sin(0.14 * pi + 0.73 * pi * u))
                yy = y0 + 0.025 * u + v * mh
                p = quarter_ext(u0, (yy - 0.160) / 0.558)
                p[0] += sg * 0.0024
                return p

            grid_patch("Body", car.shadow, 8, 2, side_slit)

    # Upper bridge carries the signature above the full-width red light and joins
    # the return surfaces consistently under the active wing.
    def tail_bridge(u, v):
        x = (2 * u - 1) * 0.926
        ax = abs(x) / 0.926
        yb = band_y(x) + 0.013
        yt = 0.765 - 0.038 * ax**2
        return [
            x,
            yb + (yt - yb) * v,
            band_z(x) - 0.007 - 0.116 * v - 0.031 * v * v - 0.010 * ax * v,
        ]

    for sg in [-1, 1]:

        def side_band(u, v):
            u0 = 0.5 * u + (0.5 if sg > 0 else 0)
            return tail_bridge(u0, v)

        grid_patch(
            "Body",
            car.paint[0 if sg < 0 else 1],
            27,
            7,
            side_band,
            lambda u, v, p: [
                (p[2] + 2.3655) / 4.731 if sg < 0 else 1 - (p[2] + 2.3655) / 4.731,
                1 - p[1] / 1.212,
            ],
        )
    grid_patch(
        "Body",
        mark,
        6,
        2,
        lambda u, v: [
            (u - 0.5) * 0.115,
            0.736 - 0.042 * v,
            band_z((u - 0.5) * 0.115)
            - 0.007
            - 0.116 * (0.57 - 0.45 * v)
            - 0.031 * (0.57 - 0.45 * v) ** 2
            + 0.005,
        ],
        lambda u, v, p: [u, v],
    )
    # Delicate, separated grooves in the four low profile tyres; these remain
    # visible as the car steers and on the airborne side of an open wheelhouse.
    groove = car.mat("Cup 2 tread channels", srgb([17, 19, 20]), 0.005, 0.85)
    calmark = car.mat("Sport caliper lettering", [1, 1, 1], 0.07, 0.49)
    img = Image.new("RGBA", (256, 64), (0, 0, 0, 0))
    dw = ImageDraw.Draw(img)
    dw.text(
        (128, 32),
        "B U G A T T I",
        font=car.trim_fonts("Arial Bold.ttf", 26),
        fill=(204, 206, 209, 255),
        anchor="mm",
    )
    car.pbrtex(calmark, img, "Bugatti brake calliper marking")
    car.materials[calmark].update(alphaMode="MASK", alphaCutoff=0.36)
    for key, h in car.hubs.items():
        sg = np.sign(h[0])
        half = 0.1425 if key[0] == "F" else 0.1775
        rr = h[1]
        for across in [-0.53, -0.20, 0.19, 0.52]:
            at = across * half
            lathe_x(
                key,
                groove,
                [(at - 0.0018, rr + 0.0003), (at + 0.0018, rr + 0.0003)],
                64,
            )
        # Lettering follows the fixed caliper, not the rolling wheel.
        if key[0] == "F":
            ax = 0.963
            zc = -1.240
            yy = 0.363
        else:
            ax = 0.923
            zc = 1.132
            yy = 0.43

        def label(u, v):
            return [sg * (ax + 0.001), yy + 0.12 * (0.5 - u), zc + 0.021 * (v - 0.5)]

        grid_patch(
            key + "Brake",
            calmark,
            1,
            1,
            label,
            lambda u, v, p: [u if sg < 0 else 1 - u, 1 - v],
        )
