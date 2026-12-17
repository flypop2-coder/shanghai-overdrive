"""ZXMOTO 820RR road homologation. Shaped against the standard red motorcycle's
parallel side elevation, front photography, and manufacturer's detail photos.
Coordinates are metres, measured aft from the front axle. No reference photo is packaged.
"""

import math
import numpy as np
from .hardware import circle_outline
from .geometry import (
    BODY,
    FORK,
    FRONT,
    PI,
    TAU,
    hull,
    interpolate_sections,
    point,
    round_corners,
    unit_vector,
)


PAINT = "ZXMOTO Race Red"
DARK = "ZX dark red edging"
CARBON = "Carbon aero"
BLACK = "Body seams"
ALLOY = "Brushed alloy"


def road_materials(model):
    model.mat("Headlamp optical lens", "#d4e5ec", 0.045, 0.09, alpha=0.21, coat=0.95)
    model.mat("Disc wear band", "#858b8d", 0.76, 0.44)
    model.mat("Caliper forged alloy", "#727774", 0.66, 0.48)
    model.mat("Projector bowl edges", "#d0d8d8", 0.87, 0.17)
    model.mat("Headlamp prism", "#c0c8d2", 0.59, 0.27)
    model.mat("Liner rubber", "#1a1c20", 0.045, 0.63)
    model.mat("Graphite seat side", "#2a2c30", 0.025, 0.54)
    model.mat("Saddle seam thread", "#7d7772", 0.02, 0.7)
    model.mat("Silencer end cap", "#292a2a", 0.32, 0.34)
    model.mat("Adjuster cobalt", "#1a4990", 0.64, 0.22)
    model.mat("Ram air throat", "#12171b", 0.13, 0.59)
    model.mat("Road TFT display", "#ffffff", 0.04, 0.3)
    model.materials["Road TFT display"]["pbrMetallicRoughness"]["baseColorTexture"] = {"index": 3}
    model.materials["Road TFT display"]["emissiveTexture"] = {"index": 3}
    model.materials["Road TFT display"]["emissiveFactor"] = [0.28, 0.28, 0.28]
    model.mat("TFT pixel glass", "#102728", 0.13, 0.14, coat=0.5)
    model.mat("Etched case lettering", "#73716e", 0.56, 0.4)
    model.mat(CARBON, "#292c2d", 0.12, 0.45, coat=0.10)
    model.mat("Seat suede", "#313235", 0.02, 0.79)
    model.mat("Factory silencer aluminium", "#c1bfbb", 0.83, 0.35)
    model.mat("Windscreen clear", "#e1e5e6", 0.0, 0.10, alpha=0.105, coat=0.75)


def photo_coordinates(xy):
    return ((xy[0] - 205.0) / 352.0, (503.0 - xy[1]) / 352.0)


def outline(sg, pts, dep):
    return [point(s, h, sg * dep(s, h)) for s, h in [photo_coordinates(x) for x in pts]]


def side_panel(model, sg, pts, dep, mat, holes=(), thickness=0.006):
    def old(pts):
        return [(146 + s * 376, 433 - h * 376) for s, h in map(photo_coordinates, pts)]

    hull(model, sg, old(pts), dep, mat, [old(pts) for pts in holes], thickness)


def orient(model, rings, mat, out):
    model.patch([list(r) + [r[0]] for r in rings], mat, out=out)


def conform_decal(model, sg, key, center, wide, high, width, roll=0):
    sc, hc = center
    x0, y0, x1, y1 = model.labels[key]
    pts = []
    uv = []
    for v in np.linspace(0, 1, 4):
        for u in np.linspace(0, 1, 17):
            s = sc - (u - 0.5) * wide * sg
            h = hc + (v - 0.5) * high + roll * (s - sc)
            pts.append(point(s, h, sg * (width(s, h) + 0.0009)))
            uv.append((x0 + (x1 - x0) * u, y1 + (y0 - y1) * v))
    model.add(BODY, "Printed markings", pts, model.grid(4, 17), outside=point(0, 0, sg), uv=uv)


def fuel_tank(model):
    # Distinct lower scoop, flat logo band, outer shoulder and slightly peaked central crown.
    stations = [
        (0.268, 0.048, 0.834, 0.868),
        (0.331, 0.120, 0.789, 0.910),
        (0.430, 0.183, 0.759, 0.936),
        (0.539, 0.198, 0.742, 0.959),
        (0.651, 0.208, 0.730, 0.975),
        (0.715, 0.203, 0.738, 0.970),
        (0.792, 0.190, 0.752, 0.948),
        (0.856, 0.157, 0.765, 0.914),
        (0.905, 0.113, 0.773, 0.868),
        (0.932, 0.071, 0.801, 0.840),
    ]
    flank = np.array(
        [
            (0, 0.62),
            (0.055, 0.72),
            (0.16, 0.81),
            (0.27, 0.865),
            (0.38, 0.916),
            (0.55, 0.980),
            (0.64, 1.0),
            (0.74, 0.976),
            (0.81, 0.928),
            (0.89, 0.81),
            (0.945, 0.66),
            (0.983, 0.38),
            (1.0, 0),
        ]
    )
    near = interpolate_sections(stations, 4)

    def width(s, h):
        wd, lo, hi = [np.interp(s, near[:, 0], near[:, j]) for j in (1, 2, 3)]
        frac = np.clip((h - lo) / (hi - lo), 0, 1)
        return wd * np.interp(frac, flank[:, 0], flank[:, 1]) - 0.022 * np.exp(
            -(((s - 0.812) / 0.115) ** 2) - ((frac - 0.20) / 0.23) ** 2
        )

    for sign in [-1, 1]:
        for fs in [flank[:7, 0], flank[6:, 0]]:
            rows = []
            for ss, wd, lo, hi in near:
                rows.append([point(ss, lo + (hi - lo) * f, sign * width(ss, lo + (hi - lo) * f)) for f in fs])
            model.patch(rows, PAINT, out=point(0, 0.38, sign))
        # The real fuel tank has a small outer access panel around its front and a central crown.
        q = []
        for ss, hh in [
            (0.339, 0.899),
            (0.406, 0.907),
            (0.473, 0.911),
            (0.505, 0.902),
            (0.52, 0.867),
            (0.539, 0.833),
            (0.556, 0.803),
        ]:
            q.append(point(ss, hh, sign * (width(ss, hh) + 0.00045)))
        model.tube(q, 0.0015, "ZX dark red edging", n=6, curves=4)
        conform_decal(model, sign, "tank", (0.574, 0.901), 0.128, 0.020, width, 0.13)
    norm = unit_vector(point(-0.12, 1))
    axis = point(0, 0, 1)
    # Keyless ignition is in front of the filler.
    p = point(0.405, 0.933)
    for off, w, mat in [
        (0, 0.0315, "Liner rubber"),
        (0.004, 0.028, "Bolt black"),
        (0.006, 0.018, "Graphite frame"),
    ]:
        model.beveled_plate(p + norm * off, norm, axis, w, w, mat, n=40, power=2, depth=0.0026)
    model.decal(p + norm * 0.008, axis, point(1, 0.12), 0.022, 0.014, "key")
    p = point(0.645, 0.9764)
    for off, ra, ma in [(0, 0.0427, "Brushed alloy"), (0.0016, 0.033, "Liner rubber"), (0.003, 0.028, ALLOY)]:
        model.beveled_plate(p + norm * off, norm, axis, ra, ra, ma, n=44, power=2, depth=0.002)
    for theta in np.linspace(0, TAU, 6, endpoint=False):
        model.bolt(
            p + point(0.036 * math.sin(theta), 0.002, 0.036 * math.cos(theta)), norm, 0.0026, "Bolt black"
        )
    model.beveled_plate(
        p + norm * 0.0045, norm, axis, 0.015, 0.009, "Dashboard housing", n=20, power=3.2, depth=0.001
    )
    return width


def seats(model):
    # Dish the rider cushion, then pipe and double-stitch its side bands. Inner and
    # outer tail wings enclose actual air channels, with unobstructed through views.
    stations = interpolate_sections(
        [
            (0.845, 0.052, 0.780, 0.813),
            (0.883, 0.116, 0.766, 0.819),
            (0.955, 0.144, 0.762, 0.816),
            (1.034, 0.139, 0.767, 0.817),
            (1.115, 0.127, 0.781, 0.830),
            (1.183, 0.123, 0.802, 0.851),
            (1.238, 0.116, 0.831, 0.882),
            (1.267, 0.072, 0.849, 0.902),
        ],
        4,
    )
    for sy in [-1, 1]:
        rows = []
        side = []
        seam = []
        for s, w, low, high in stations:
            top = lambda f: high + 0.006 * math.sin(f * PI) - 0.012 * f**3
            rows.append([point(s, top(f), w * sy * f) for f in np.linspace(0, 1, 13)])
            side.append(
                [
                    point(s, top(1), w * sy),
                    point(s, high - 0.023, w * 1.015 * sy),
                    point(s, low + 0.004, w * 0.947 * sy),
                    point(s, low, w * 0.77 * sy),
                ]
            )
            seam.append(point(s, top(0.91) + 0.0004, w * 0.91 * sy))
        model.patch(rows, "Seat suede", out=point(0, 1))
        model.patch(side, "Graphite seat side", out=point(0, 0, sy))
        stitch(model, seam)
    core = [
        (1.230, 0.052, 0.835, 0.871),
        (1.279, 0.072, 0.858, 0.908),
        (1.362, 0.064, 0.897, 0.950),
        (1.455, 0.052, 0.930, 0.964),
        (1.520, 0.044, 0.953, 0.970),
        (1.555, 0.021, 0.968, 0.978),
    ]
    model.loft(core, "Liner rubber", power=3.5, n=24, interp=3)
    aft = interpolate_sections(
        [
            (1.253, 0.065, 0.894, 0.927),
            (1.284, 0.111, 0.904, 0.966),
            (1.319, 0.116, 0.925, 0.982),
            (1.398, 0.103, 0.944, 0.990),
            (1.465, 0.078, 0.957, 0.994),
            (1.510, 0.051, 0.966, 0.988),
        ],
        4,
    )
    for sy in [-1, 1]:
        roof = []
        side = []
        edge = []
        for s, w, low, high in aft:

            def top(f):
                return high - 0.012 * f**2.8

            roof.append([point(s, top(f), w * sy * f) for f in np.linspace(0, 1, 13)])
            side.append(
                [
                    point(s, top(1), w * sy),
                    point(s, high - 0.026, w * 0.99 * sy),
                    point(s, low + 0.006, w * 0.90 * sy),
                    point(s, low, w * 0.62 * sy),
                ]
            )
            edge.append(point(s, top(0.94), w * 0.94 * sy))
        model.patch(roof, "Graphite seat side", out=point(0, 1))
        model.patch(side, "Seat suede", out=point(0, 0, sy))
        stitch(model, edge)
        # Upper ledge curls into the outside lip; opening is forked around the pillion cushion.
        stations = [
            (1.102, 0.123, 0.766, 0.003),
            (1.187, 0.147, 0.789, 0.015),
            (1.253, 0.161, 0.824, 0.031),
            (1.295, 0.166, 0.875, 0.044),
            (1.328, 0.160, 0.925, 0.055),
            (1.358, 0.155, 0.948, 0.051),
            (1.432, 0.133, 0.962, 0.043),
            (1.510, 0.084, 0.976, 0.033),
            (1.567, 0.042, 0.986, 0.024),
        ]
        rings = []
        for s, wd, yy, b in interpolate_sections(stations, 3):
            rings.append(
                [point(s, yy + 0.006, sg * sy) for sg in (wd - b, wd - b * 0.48)]
                + [
                    point(s, yy + 0.004, wd * sy),
                    point(s, yy - 0.001, (wd + 0.002) * sy),
                    point(s, yy - 0.019, (wd - 0.005) * sy),
                    point(s, yy - 0.021, (wd - 0.013) * sy),
                    point(s, yy - 0.010, (wd - 0.015) * sy),
                    point(s, yy - 0.001, (wd - b) * sy),
                ]
            )
        model.skin(rings, PAINT)
        low = []
        inside = []
        for s, outer, inner, top, base in interpolate_sections(
            [
                (1.225, 0.146, 0.109, 0.813, 0.783),
                (1.278, 0.158, 0.120, 0.837, 0.805),
                (1.338, 0.159, 0.118, 0.869, 0.842),
                (1.400, 0.133, 0.104, 0.902, 0.873),
                (1.476, 0.096, 0.073, 0.946, 0.920),
                (1.533, 0.054, 0.041, 0.970, 0.953),
                (1.575, 0.024, 0.01, 0.980, 0.973),
            ],
            3,
        ):
            low.append(
                [
                    point(s, top, outer * sy),
                    point(s, base + 0.007, (outer - 0.003) * sy),
                    point(s, base, (outer - 0.012) * sy),
                    point(s, base, inner * sy),
                    point(s, top - 0.006, inner * sy),
                    point(s, top - 0.002, (outer - 0.014) * sy),
                ]
            )
            inside.append(
                [
                    point(s, top, outer * sy),
                    point(s, top + 0.001, (outer - 0.009) * sy),
                    point(s, top - 0.005, inner * sy),
                ]
            )
        model.skin(low, PAINT)
        model.patch(inside, "Liner rubber", out=point(0, 1))
        # Split saddle front upright molded nose, central silver inset badge.
    model.beveled_plate(
        point(1.288, 0.936),
        unit_vector(point(-1, 0.18)),
        point(0, 0, 1),
        0.054,
        0.028,
        "Liner rubber",
        n=32,
        power=3.2,
        depth=0.006,
    )
    model.decal(point(1.281, 0.937), [1, 0, 0], [0, 1, 0.1], 0.029, 0.016, "key")
    strap = []
    for ss in [1.388, 1.400, 1.412]:
        wid = np.interp(ss, aft[:, 0], aft[:, 1])
        high = np.interp(ss, aft[:, 0], aft[:, 3])
        strap.append(
            [point(ss, high - 0.012 * abs(f) ** 2.8 + 0.002, wid * f) for f in np.linspace(-1, 1, 21)]
        )
    model.patch(strap, "Liner rubber", out=point(0, 1))


def stitch(model, points):
    q = np.array(points)
    length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    axis = np.arange(0.002, length[-1] - 0.003, 0.0074)
    for u in axis:
        pts = np.array([[np.interp(t, length, q[:, k]) for k in range(3)] for t in [u, u + 0.0039]])
        model.rod(pts[0], pts[1], 0.00056, "Saddle seam thread", n=5)


def nose(model):
    # Separate forward fairing skin and its sharp flange at the top of the intake.
    # The rubber throat really opens forward, with black baffles 80 mm behind the lip.
    cross = np.array(
        [
            [0, 0.060, 0.112, 0.178, 0.212],
            [0.00, 0.056, 0.110, 0.167, 0.201],
            [0, 0.044, 0.092, 0.147, 0.180],
            [0, 0.035, 0.078, 0.123, 0.164],
            [0, 0.032, 0.075, 0.114, 0.155],
        ]
    )
    z = np.array(
        [
            [-0.095, -0.115, -0.103, -0.075, -0.035],
            [-0.085, -0.097, -0.081, -0.044, 0.012],
            [-0.031, -0.033, -0.004, 0.031, 0.075],
            [0.061, 0.066, 0.079, 0.107, 0.144],
            [0.066, 0.073, 0.098, 0.148, 0.223],
        ]
    )
    h = np.array(
        [
            [0.778, 0.765, 0.780, 0.801, 0.824],
            [0.799, 0.791, 0.812, 0.837, 0.856],
            [0.849, 0.847, 0.861, 0.877, 0.891],
            [0.919, 0.921, 0.923, 0.918, 0.914],
            [0.923, 0.928, 0.941, 0.967, 0.994],
        ]
    )
    for sy in [-1, 1]:
        # Preserve a highlight at the two character lines; the panels meet at a tangent or crisp fold as on the cowl.
        for lo, hi in [(0, 2), (2, 4)]:
            grid = [[point(z[j, k], h[j, k], cross[j, k] * sy) for k in range(lo, hi + 1)] for j in range(5)]
            rows = []
            grid = np.asarray(grid)
            for j in range(4):
                for v in np.linspace(0, 1, 4, endpoint=False):
                    rows.append((1 - v) * grid[j] + v * grid[j + 1])
            rows.append(grid[-1])
            model.patch(rows, PAINT, out=unit_vector(point(-1, 0.65, sy * 0.27)))
        # Return underneath the crown's leading edge into the separate optical/air housings.
        rows = []
        for k in range(5):
            zz = z[0, k]
            yy = h[0, k]
            xx = cross[0, k]
            rows.append(
                [
                    point(zz, yy, xx * sy),
                    point(zz + 0.002, yy - 0.004, xx * sy),
                    point(zz + 0.012, yy - 0.008, xx * sy),
                    point(zz + 0.024, yy - 0.006, xx * sy),
                ]
            )
        model.patch(rows, DARK, out=point(-1, -1))
        # Side cheek (whole panel and triangular rider-facing cutaway copied from the parallel elevation).
        cheek = [
            (170, 242),
            (177, 222),
            (194, 196),
            (218, 172),
            (275, 138),
            (316, 126),
            (326, 133),
            (317, 141),
            (282, 154),
            (256, 176),
            (242, 199),
            (239, 210),
            (249, 220),
            (286, 233),
            (311, 238),
            (308, 250),
            (263, 264),
            (223, 258),
            (190, 262),
            (176, 261),
        ]

        def width(s, yy):
            return np.interp(
                s,
                [-0.112, -0.089, -0.03, 0.04, 0.14, 0.28, 0.353],
                [0.108, 0.176, 0.195, 0.204, 0.187, 0.134, 0.111],
            ) - 0.18 * max(0, yy - 0.83)

        side_panel(model, sy, cheek, width, PAINT, thickness=0.012)
        under = outline(
            sy, [(171, 244), (177, 260), (190, 262), (218, 258), (249, 258), (269, 255), (300, 249)], width
        )
        model.patch(
            [
                [p, p + point(0.009, -0.006, -sy * 0.010), p + point(0.036, -0.010, -sy * 0.046)]
                for p in under
            ],
            DARK,
            out=point(-0.35, -1),
        )
    # Pentagonal central plenum. Closed back is substantially recessed from open bell mouth.
    contour = [
        (-0.060, 0.774),
        (-0.044, 0.769),
        (0, 0.777),
        (0.044, 0.769),
        (0.060, 0.774),
        (0.057, 0.736),
        (0.048, 0.708),
        (0, 0.697),
        (-0.048, 0.708),
        (-0.057, 0.736),
    ]
    loops = []
    for d, scale, dy in [
        (0, 1.0, 0),
        (0.010, 1.0, 0),
        (0.028, 0.89, 0.002),
        (0.073, 0.65, 0.012),
        (0.112, 0.63, 0.015),
    ]:
        loops.append(
            [
                point(-0.098 + d - 0.012 * abs(x / 0.06), 0.74 + (yy - 0.74) * scale + dy, x * scale)
                for x, yy in contour
            ]
        )
    orient(model, loops, "Ram air throat", point(-1, 0))
    model.polygon(
        [[(x, yy) for x, yy in contour]],
        lambda x, yy: point(0.010, 0.74 + (yy - 0.74) * 0.62 + 0.015, x * 0.64),
        "Radiator mesh shadow",
        out=point(-1, 0),
    )
    for x in np.linspace(-0.024, 0.024, 7):
        model.rod(point(0.004, 0.736, x), point(0.004, 0.765, x), 0.001, "Ram air throat", n=5)
    for sy in [-1, 1]:

        def f(x, y):
            return -0.141 + 0.510 * (x - 0.057) + 0.63 * (x - 0.057) ** 2 + 0.17 * (y - 0.752)

        # Polycarbonate housings wrap around the corner, with individual polished reflector facets.
        outer = [
            (0.051, 0.765),
            (0.071, 0.769),
            (0.198, 0.812),
            (0.206, 0.809),
            (0.199, 0.779),
            (0.174, 0.738),
            (0.146, 0.718),
            (0.088, 0.707),
            (0.059, 0.711),
        ]
        contour = round_corners(outer, 1)
        cx = 0.130
        cy = 0.755
        rout = lambda t, inset: [
            point(
                f(cx + (x - cx) * t, cy + (y - cy) * t) + inset, cy + (y - cy) * t, (cx + (x - cx) * t) * sy
            )
            for x, y in contour
        ]
        orient(
            model,
            [
                rout(1.10, 0.009),
                rout(1.08, -0.0002),
                rout(1.0, -0.002),
                rout(0.953, 0.0045),
                rout(0.916, 0.015),
                rout(0.884, 0.030),
            ],
            BLACK,
            unit_vector(point(-1, 0, sy * 0.5)),
        )
        cutout = rout(0.884, 0.03)
        model.add(
            BODY,
            "Ram air throat",
            cutout,
            [(0, j, j + 1) for j in range(1, len(cutout) - 1)],
            outside=point(-1, 0),
        )
        # Single trapezoidal projector with real recessed optics, not two dot headlights.
        lamp = np.array(
            [
                (0.082, 0.755),
                (0.103, 0.762),
                (0.173, 0.787),
                (0.169, 0.764),
                (0.153, 0.735),
                (0.146, 0.729),
                (0.105, 0.725),
                (0.094, 0.731),
            ]
        )
        lamp = round_corners(lamp, 1)
        lc = lamp.mean(axis=0)

        def bowl(t, deep):
            return [point(f(*pt) + deep, pt[1], pt[0] * sy) for pt in lc + (lamp - lc) * t]

        rings = [
            bowl(1.0, 0.009),
            bowl(0.972, 0.008),
            bowl(0.87, 0.016),
            bowl(0.645, 0.026),
            bowl(0.32, 0.032),
        ]
        for j in range(len(lamp)):
            nb = (j + 1) % len(lamp)
            model.patch(
                [[ring[j], ring[nb]] for ring in rings],
                "Projector bowl edges" if j % 3 == 0 else "Headlamp prism",
                out=unit_vector(point(-1, 0, sy * 0.5)),
            )
        for t in np.linspace(0.16, 0.88, 11):
            x = 0.098 + t * 0.057
            y = 0.737 + 0.015 * t
            model.tube(
                [
                    point(f(x, y) + 0.024, y, sy * x),
                    point(f(x + 0.004, y + 0.006) + 0.021, y + 0.006, sy * (x + 0.004)),
                    point(f(x + 0.007, y + 0.016) + 0.020, y + 0.016, sy * (x + 0.007)),
                ],
                0.00065,
                "Reflector chrome",
                n=5,
            )
        n = unit_vector(point(-1, 0.16, sy * 0.46))
        op = point(f(0.136, 0.752) + 0.024, 0.752, 0.136 * sy)
        model.beveled_plate(op, n, [1, 0, 0], 0.012, 0.008, "Headlamp prism", n=22, power=2.4, depth=0.003)
        model.beveled_plate(
            op + n * 0.0012, n, [1, 0, 0], 0.0056, 0.0038, "White headlamp LED", n=18, power=2.2, depth=0.001
        )
        lens = rout(0.95, 0.0008)
        cen = np.mean(lens, axis=0) + point(-0.0024, 0.002)
        model.add(
            BODY,
            "Headlamp optical lens",
            lens + [cen],
            [(j, (j + 1) % len(lens), len(lens)) for j in range(len(lens))],
            outside=n,
        )
        # Narrow smoked eyebrow is separate from the headlamp and incised into the painted lip.
        brow = [
            (0.067, 0.790),
            (0.081, 0.798),
            (0.186, 0.843),
            (0.191, 0.841),
            (0.177, 0.827),
            (0.084, 0.790),
        ]

        def face(poly, mat, offset):
            model.polygon(
                [round_corners(poly, 1)],
                lambda x, y: point(f(x, y) + offset, y, x * sy),
                mat,
                out=n,
                thick=0.0016,
            )

        face(brow, BLACK, -0.002)
        face(
            [(0.083, 0.796), (0.095, 0.800), (0.177, 0.834), (0.170, 0.827), (0.096, 0.798)],
            "Smoked polycarbonate",
            -0.0037,
        )
        face(
            [(0.081, 0.789), (0.100, 0.795), (0.177, 0.824), (0.169, 0.823), (0.095, 0.795)],
            "Smoked polycarbonate",
            -0.0038,
        )
        dl = [
            (0.090, 0.752),
            (0.094, 0.741),
            (0.101, 0.731),
            (0.112, 0.729),
            (0.143, 0.734),
            (0.152, 0.738),
            (0.166, 0.753),
            (0.175, 0.773),
        ]
        model.tube(
            [point(f(x, y) + 0.0058, y, x * sy) for x, y in dl], 0.00145, "Position cool LED", n=6, curves=3
        )
        # Shell bridge above/below optic to ensure the two lamp assemblies meet the cowl in 3-D.
        bands = []
        for x in np.linspace(0.051, 0.204, 20):
            frac = (x - 0.051) / 0.153
            yy = 0.765 + 0.046 * frac
            bands.append(
                [
                    point(f(x, yy), yy, sy * x),
                    point(f(x, yy) - 0.001, yy + 0.003, sy * x),
                    point(f(x, yy) + 0.010, yy + 0.010 + 0.011 * frac, sy * x),
                    point(f(x, yy) + 0.030, yy + 0.026, sy * x),
                ]
            )
        model.patch(bands, PAINT, out=unit_vector(point(-1, 0.54, sy * 0.3)))
        # Lower wing: paired airfoil sections broaden and curl downward toward the shoulder.
        station = [
            (-0.119, 0.694, 0.039, 0.072, 0.694),
            (-0.098, 0.701, 0.064, 0.141, 0.696),
            (-0.058, 0.713, 0.104, 0.217, 0.701),
            (0.004, 0.721, 0.143, 0.269, 0.685),
            (0.061, 0.711, 0.172, 0.301, 0.644),
            (0.129, 0.685, 0.191, 0.307, 0.599),
            (0.191, 0.657, 0.205, 0.285, 0.558),
            (0.235, 0.628, 0.205, 0.254, 0.572),
            (0.252, 0.610, 0.205, 0.222, 0.590),
        ]
        shape = [
            (0, 0.003, 0, 0.000),
            (0.42, 0.000, 0.012, 0.002),
            (0.66, -0.002, 0.048, 0.003),
            (0.713, -0.002, 0.108, 0.005),
            (0.75, -0.002, 0.20, 0.005),
            (0.99, 0, 0.97, 0.002),
            (1, 0.005, 1.0, 0),
            (0.997, 0.012, 1.02, -0.001),
            (0.73, 0.014, 0.20, -0.005),
            (0.62, 0.013, 0.04, -0.005),
            (0.3, 0.012, 0, -0.005),
            (0, 0.011, 0, -0.005),
        ]
        rows = []
        for ss, hi, inner, outer, lo in interpolate_sections(station, 4):
            w = outer - inner
            rows.append(
                [
                    point(ss + dz, hi + (lo - hi) * slope + offset, (inner + f * w) * sy)
                    for f, dz, slope, offset in shape
                ]
            )
        for i, j, k in [
            (0, 4, point(0, 1, 0.14 * sy)),
            (4, 7, point(0, 0.3, sy)),
            (7, 11, point(0, -1, sy * 0.36)),
        ]:
            model.patch([r[i : j + 1] for r in rows], CARBON, out=k)
        model.patch([[r[-1], r[0]] for r in rows], CARBON, out=point(0, 0, -sy))
        # The flat shelf extends to the centreline under the plenum; on the real bike the two wings read as one span.
        chin = [
            [
                point(-0.110, 0.696, 0),
                point(-0.112, 0.691, 0.055 * sy),
                point(-0.115, 0.691, 0.084 * sy),
                point(-0.104, 0.704, 0.111 * sy),
            ],
            [
                point(-0.079, 0.700, 0),
                point(-0.080, 0.699, 0.055 * sy),
                point(-0.080, 0.702, 0.095 * sy),
                point(-0.063, 0.713, 0.139 * sy),
            ],
            [
                point(-0.035, 0.705, 0),
                point(-0.037, 0.704, 0.060 * sy),
                point(-0.031, 0.709, 0.096 * sy),
                point(-0.009, 0.713, 0.147 * sy),
            ],
        ]
        model.patch(chin, "Liner rubber", out=point(0, 1))


def windscreen(model):
    # At the base the cover follows the top of the head cowl, with shallow double curvature.
    out = []
    for v in np.linspace(0, 1, 20):
        row = []
        for u in np.linspace(-1, 1, 29):
            w = 0.145 + 0.020 * math.sin(v * PI) - 0.018 * v
            zz = 0.067 + 0.150 * v + 0.099 * u * u - 0.025 * v * u * u
            yy = 0.925 + 0.235 * v - 0.052 * u * u - 0.044 * v * u * u
            row.append(point(zz, yy, u * w))
        out.append(row)
    model.patch(out, "Windscreen clear", out=unit_vector(point(-0.8, 0.6)))
    for j in [0, -1]:
        model.tube([r[j] for r in out[:13]], 0.0027, BLACK, n=7)
    model.tube(out[0], 0.0034, BLACK, n=8)
    model.tube(out[-1], 0.00155, "Headlamp optical lens", n=6)
    for row in [3, 7, 11]:
        for j in [0, -1]:
            model.bolt(out[row][j], unit_vector(point(-0.5, 0.8)), 0.003, "Bolt black")


def fairing_width(s, h):
    # Three crisp fairing stampings: shoulder, main gill plane, and a recessed lower belly.
    ds = np.interp(
        s,
        [-0.11, 0.04, 0.18, 0.37, 0.57, 0.71, 0.86, 1.02],
        [0.153, 0.186, 0.194, 0.205, 0.201, 0.184, 0.162, 0.124],
    )
    upper = 0.731 - 0.214 * s
    knee = 0.447 - 0.37 * (s - 0.48)
    return (
        ds
        + 0.019 * np.exp(-(((h - upper) / 0.042) ** 2))
        - 0.028 * np.clip((0.47 - h) / 0.15, 0, 1)
        - 0.021 * np.exp(-(((h - knee) / 0.084) ** 2))
    )


def side_fairings(model):
    front = [
        (172, 263),
        (197, 249),
        (219, 244),
        (247, 249),
        (293, 260),
        (355, 277),
        (415, 292),
        (456, 303),
        (468, 307),
        (461, 323),
        (455, 342),
        (461, 360),
        (479, 401),
        (486, 411),
        (525, 414),
        (548, 423),
        (567, 444),
        (567, 449),
        (343, 455),
        (312, 456),
        (311, 429),
        (308, 383),
        (303, 355),
        (293, 338),
        (276, 320),
        (247, 301),
        (221, 284),
        (192, 275),
    ]
    vents = [
        [(324, 310), (331, 307), (340, 309), (375, 339), (373, 347), (365, 344)],
        [(359, 305), (368, 301), (374, 302), (402, 326), (399, 334), (391, 333)],
        [(345, 433), (355, 401), (364, 389), (383, 380), (378, 392), (363, 422), (355, 433)],
        [
            (404, 376),
            (412, 368),
            (430, 361),
            (445, 359),
            (450, 361),
            (447, 373),
            (436, 383),
            (424, 388),
            (414, 387),
            (406, 382),
        ],
    ]
    shoulder = [
        (191, 257),
        (221, 242),
        (252, 232),
        (285, 230),
        (318, 235),
        (349, 241),
        (375, 251),
        (411, 264),
        (459, 280),
        (493, 295),
        (486, 301),
        (463, 311),
        (447, 312),
        (408, 301),
        (353, 281),
        (307, 268),
        (264, 259),
        (232, 257),
        (210, 269),
    ]
    wid = lambda s, h: (
        fairing_width(s, h)
        + np.interp(s, [-0.05, 0.10, 0.40, 0.62, 0.82], [0.000, 0.014, 0.027, 0.030, 0.013])
        + 0.008 * np.tanh((h - (0.743 - 0.24 * s)) / 0.019)
    )
    deck = lambda s, h: fairing_width(s, h) + 0.0035
    for sy in [-1, 1]:
        side_panel(model, sy, front, fairing_width, PAINT, vents, 0.006)
        side_panel(model, sy, shoulder, wid, PAINT, thickness=0.009)
        for idx, pts in enumerate(vents):
            rim = np.asarray(list(map(photo_coordinates, pts)))
            rim = round_corners(rim, 1)
            cent = rim.mean(axis=0)
            skin = []
            for depth, sz, ds, dy in [
                (0, 1, 0, 0),
                (0.004, 0.99, 0.001, 0),
                (0.017, 0.94, 0.004, 0.001),
                (0.034, 0.91, 0.010, 0.004),
            ]:
                points = cent + (rim - cent) * sz
                skin.append([point(s + ds, h + dy, sy * (fairing_width(s, h) - depth)) for s, h in points])
            orient(model, skin, "ZX dark red edging" if idx < 3 else "Liner rubber", point(-0.3, 0, sy))
            if idx in (0, 1):
                # Inner lip at the downstream gill edge and recessed cooling louvers (actual openings).
                ring = rim[:]
                pts = []
                for s, h in ring:
                    pts.append(point(s + 0.005, h + 0.002, sy * (fairing_width(s, h) - 0.021)))
                model.tube(pts + [pts[0]], 0.0014, "Liner rubber", n=5)
        fold = []
        for xy in [
            (172, 263),
            (192, 275),
            (221, 284),
            (247, 301),
            (276, 320),
            (293, 338),
            (303, 355),
            (308, 383),
            (312, 455),
        ]:
            s, h = photo_coordinates(xy)
            xx = fairing_width(s, h)
            fold.append(
                [
                    point(s, h, sy * xx),
                    point(s + 0.0013, h - 0.002, sy * (xx - 0.007)),
                    point(s + 0.013, h - 0.004, sy * (xx - 0.043)),
                    point(s + 0.028, h + 0.002, sy * (xx - 0.066)),
                ]
            )
        model.patch(fold, PAINT, out=point(-1, 0, sy * 0.25))
        # Long upper shoulder roll is visible from above and joins the fork cutaway.
        band = []
        for xy in [
            (191, 257),
            (221, 242),
            (252, 232),
            (285, 230),
            (318, 235),
            (349, 241),
            (375, 251),
            (411, 264),
            (459, 280),
            (493, 295),
        ]:
            s, h = photo_coordinates(xy)
            ww = wid(s, h)
            band.append(
                [
                    point(s, h, ww * sy),
                    point(s - 0.002, h + 0.003, (ww - 0.013) * sy),
                    point(s + 0.002, h + 0.002, (ww - 0.043) * sy),
                    point(s + 0.012, h - 0.005, (ww - 0.073) * sy),
                ]
            )
        model.patch(band, PAINT, out=point(0, 1))
        for i in range(3):
            path = [
                (323 + i * 12, 246 + i * 3),
                (329 + i * 12, 244 + i * 3),
                (338 + i * 12, 246 + i * 3),
                (332 + i * 12, 249 + i * 3),
                (323 + i * 12, 249 + i * 3),
            ]
            side_panel(model, sy, path, lambda s, h: wid(s, h) + 0.0014, BLACK, thickness=0.0014)
        side_panel(
            model,
            sy,
            [(311, 456), (311, 438), (333, 434), (366, 434), (545, 424), (567, 444), (567, 449)],
            deck,
            PAINT,
            thickness=0.004,
        )
        for px in [(459, 298), (458, 363), (353, 444), (481, 417), (321, 447)]:
            s, h = photo_coordinates(px)
            w = wid if px[1] < 320 else fairing_width
            model.bolt(point(s, h, sy * (w(s, h) + 0.0009)), point(0, 0, sy), 0.0041, "Bolt stainless")
        conform_decal(model, sy, "side", photo_coordinates((290, 279)), 0.15, 0.023, fairing_width, 0.16)


def exhaust(model):
    # Position and cross-section from the standard road muffler, including its folded polygonal faces,
    # a distinct carbon outlet cap, triangular hanger and the exhaust butterfly linkage.
    a = point(1.013, 0.300, 0.176)
    b = point(1.514, 0.598, 0.201)
    axis = b - a
    direction = unit_vector(axis)
    u = unit_vector(point(0, 0, 1) - direction * (direction @ point(0, 0, 1)))
    v = unit_vector(np.cross(direction, u))
    profile = [
        (0.72, 0.89),
        (0.96, 0.66),
        (1, 0.43),
        (1, -0.48),
        (0.70, -0.91),
        (0.22, -1),
        (-0.58, -0.93),
        (-0.91, -0.65),
        (-0.95, 0.46),
        (-0.70, 0.86),
        (-0.28, 1),
    ]
    profile = round_corners(profile, 1)

    def ring(t, w, h):
        return [a + axis * t + u * (xx * w) + v * (yy * h) for xx, yy in profile]

    metal = [
        (0.035, 0.038, 0.039),
        (0.076, 0.049, 0.049),
        (0.093, 0.058, 0.060),
        (0.125, 0.062, 0.065),
        (0.165, 0.065, 0.068),
        (0.747, 0.065, 0.071),
        (0.854, 0.064, 0.071),
        (0.868, 0.062, 0.070),
    ]
    for face in range(len(profile)):
        j = (face + 1) % len(profile)
        model.patch(
            [[r[face], r[j]] for r in [ring(*s) for s in metal]],
            "Factory silencer aluminium",
            out=u * profile[face, 0] + v * profile[face, 1],
        )
    cap = [
        (0.855, 0.064, 0.071),
        (0.866, 0.065, 0.071),
        (0.902, 0.063, 0.070),
        (0.958, 0.059, 0.065),
        (1.008, 0.051, 0.058),
    ]
    for j in range(len(profile)):
        k = (j + 1) % len(profile)
        model.patch(
            [[r[j], r[k]] for r in [ring(*s) for s in cap]],
            "Silencer end cap",
            out=u * profile[j, 0] + v * profile[j, 1],
        )
    mouth = []
    for t, sz, offset in [
        (1.008, 1, 0),
        (1.015, 0.93, 0),
        (1.017, 0.74, 0.002),
        (1.004, 0.69, 0.002),
        (0.969, 0.64, 0.002),
        (0.936, 0.64, 0.002),
    ]:
        mouth.append([p + v * offset for p in ring(t, 0.051 * sz, 0.058 * sz)])
    orient(model, mouth[:3], "Silencer end cap", direction)
    orient(model, mouth[2:], "Ram air throat", direction)
    r = mouth[-1]
    model.add(BODY, BLACK, r, [(0, i, i + 1) for i in range(1, len(r) - 1)], outside=direction)
    for t, w, h in [(0.142, 0.0635, 0.0668), (0.843, 0.065, 0.071)]:
        model.skin(
            [
                ring(t - 0.003, w, h),
                ring(t, w + 0.0013, h + 0.0012),
                ring(t + 0.004, w + 0.0013, h + 0.0012),
                ring(t + 0.006, w, h),
            ],
            "Brushed alloy",
            cap=False,
            outside=u,
        )
    for t in [0.169, 0.812]:
        for angle in [-0.66, 0.61]:
            p = a + t * axis + u * 0.062 + v * angle * 0.069
            model.bolt(p, u, 0.0031, "Bolt stainless")
    c = a + axis * 0.594 + u * 0.066
    model.decal(c, -axis, v, 0.147, 0.023, "tune")
    model.decal(c - 0.016 * v, -axis, v, 0.092, 0.008, "exhaust")
    hanger = [
        (1.244, 0.497),
        (1.247, 0.544),
        (1.318, 0.590),
        (1.349, 0.585),
        (1.356, 0.573),
        (1.308, 0.551),
        (1.284, 0.521),
    ]
    model.side(
        1,
        hanger,
        0.211,
        ALLOY,
        holes=[[(1.271, 0.529), (1.282, 0.552), (1.314, 0.567), (1.296, 0.546)]],
        thick=0.008,
    )
    model.bolt(point(1.336, 0.577, 0.217), [1, 0, 0], 0.007, "Bolt stainless")
    # Steel exhaust valve and its bracket/return spring.
    p = point(0.959, 0.260, 0.181)
    model.beveled_plate(
        p, [1, 0, 0], point(1, 0.30), 0.020, 0.017, "Bronze crank cover", n=28, power=2.4, depth=0.0054
    )
    model.tube(
        [p + point(-0.015, -0.006, 0.004), p + point(0.006, 0.002, 0.012), p + point(0.018, 0.023, 0.011)],
        0.0026,
        "Brushed alloy",
        n=8,
    )
    start = point(0.925, 0.247, 0.189)
    stop = point(1.003, 0.294, 0.193)
    ax = unit_vector(stop - start)
    side = unit_vector(np.cross(ax, point(0, 1)))
    up = unit_vector(np.cross(ax, side))
    pts = [
        start + (stop - start) * t + (side * math.cos(TAU * 13 * t) + up * math.sin(TAU * 13 * t)) * 0.0034
        for t in np.linspace(0, 1, 108)
    ]
    model.tube(pts, 0.0009, "Bolt stainless", n=5)


def cockpit(model):
    # The upper triple clamp is milled, with two actual lightening apertures.
    outer = [
        (-0.149, 0.183),
        (-0.140, 0.162),
        (-0.113, 0.154),
        (-0.080, 0.171),
        (-0.036, 0.171),
        (0, 0.159),
        (0.036, 0.171),
        (0.080, 0.171),
        (0.115, 0.154),
        (0.141, 0.163),
        (0.149, 0.185),
        (0.145, 0.205),
        (0.126, 0.215),
        (0.106, 0.216),
        (0.094, 0.210),
        (0.066, 0.206),
        (0.030, 0.228),
        (0.018, 0.239),
        (-0.017, 0.239),
        (-0.032, 0.229),
        (-0.067, 0.206),
        (-0.091, 0.210),
        (-0.109, 0.217),
        (-0.130, 0.213),
        (-0.145, 0.204),
    ]
    holes = [
        round_corners(
            [
                (sy * x, z)
                for x, z in [
                    (0.033, 0.182),
                    (0.066, 0.183),
                    (0.077, 0.188),
                    (0.066, 0.196),
                    (0.038, 0.203),
                    (0.026, 0.200),
                ]
            ],
            1,
        )
        for sy in (1, -1)
    ]
    up = unit_vector(point(-0.26, 1))
    model.polygon(
        [round_corners(outer, 1), *holes],
        lambda x, z: point(z, 0.891 + 0.14 * (z - 0.194), x),
        "Machined swingarm",
        FORK,
        out=up,
        thick=0.013,
    )
    for sy in [-1, 1]:
        p = point(0.195, 0.898, 0.117 * sy)
        model.beveled_plate(p, up, [1, 0, 0], 0.0225, 0.0225, "Fork anodized gold", FORK, 26, 2, 0.0035)
        model.beveled_plate(
            p + up * 0.002, up, [1, 0, 0], 0.0175, 0.0175, "Brushed alloy", FORK, 6, 2, 0.0025
        )
        model.beveled_plate(
            p + up * 0.0046, up, [1, 0, 0], 0.0085, 0.0085, "Adjuster cobalt", FORK, 14, 2, 0.0021
        )
        model.tube(
            [p + up * 0.0065 + point(-0.0035, 0, -0.001), p + up * 0.0065 + point(0.0035, 0, 0.001)],
            0.0008,
            "Etched case lettering",
            FORK,
            5,
        )
    p = point(0.209, 0.895)
    model.beveled_plate(p, up, [1, 0, 0], 0.014, 0.014, ALLOY, FORK, 6, 2, 0.0028)
    model.beveled_plate(p + up * 0.0023, up, [1, 0, 0], 0.007, 0.007, "Bolt black", FORK, 12, 2, 0.0024)
    # Counteract the legacy axle-centred front steering rig by keeping every control on the same existing pivot.
    reservoir = point(0.246, 0.892, 0.182)
    model.beveled_plate(reservoir, up, [1, 0, 0], 0.023, 0.015, "Dashboard housing", FORK, 20, 3.5, 0.012)
    for sy in [-1, 1]:
        model.bolt(reservoir + point(0, 0.002, sy * 0.015), up, 0.0021, "Bolt stainless", FORK)
    for sy in [-1, 1]:
        inner = point(0.245, 0.846, sy * 0.171)
        for i in range(3):
            p = inner + point(0.003 * i, 0.005 - i * 0.006, sy * 0.002)
            model.beveled_plate(
                p,
                unit_vector(point(0.25, 0.68, sy * 0.28)),
                [0, 0, 1],
                0.0046,
                0.0026,
                "Red switch" if i == 0 and sy == 1 else "Graphite frame",
                FORK,
                12,
                3.1,
                0.002,
            )
    # Brake reservoir and clutch cables follow the steering assembly and rubber clips.
    model.tube(
        [
            reservoir + point(0, -0.010),
            point(0.217, 0.839, 0.187),
            point(0.201, 0.792, 0.135),
            point(0.170, 0.777, 0.089),
        ],
        0.0035,
        "Coolant hose",
        FORK,
        8,
        4,
    )


def mirror(model):
    # Measured road mirrors: flattened tapering stalk, polygon housing, smoked turn repeater window
    # on the front and silver mirror behind. Each remains mounted to the fixed fairing.
    for sy in [-1, 1]:
        path = interpolate_sections(
            [
                (0.097, 0.921, 0.159),
                (0.108, 0.930, 0.170),
                (0.129, 0.952, 0.200),
                (0.157, 0.979, 0.244),
                (0.172, 0.995, 0.267),
            ],
            4,
        )
        rows = []
        for j, (s, yy, x) in enumerate(path):
            k = j / (len(path) - 1)
            a = 0.013 - 0.005 * k
            b = 0.016 - 0.007 * k
            rows.append(
                [
                    point(s + math.sin(th) * a, yy + math.cos(th) * b, sy * x)
                    for th in np.linspace(0, TAU, 14, endpoint=False)
                ]
            )
        model.skin(rows, "Dashboard housing")
        model.beveled_plate(
            point(0.098, 0.924, 0.160 * sy),
            unit_vector(point(-0.78, 0.32, 0.46 * sy)),
            [1, 0, 0],
            0.021,
            0.014,
            BLACK,
            n=28,
            power=2.5,
            depth=0.007,
        )
        # Front housing climbs more sharply towards the outboard tip; inside and outside corners differ.
        xy = round_corners(
            [
                (0.263, 0.992),
                (0.276, 0.985),
                (0.299, 0.984),
                (0.348, 1.004),
                (0.370, 1.019),
                (0.382, 1.047),
                (0.372, 1.066),
                (0.354, 1.078),
                (0.311, 1.079),
                (0.291, 1.071),
                (0.273, 1.051),
            ],
            2,
        )
        c = xy.mean(axis=0)

        def surf(t, offset):
            return [
                point(0.173 + (x - 0.27) * 0.19 + (yy - 1.0) * 0.10 + offset, yy, x * sy)
                for x, yy in c + (xy - c) * t
            ]

        for scale, scale2, off, off2, mat in [
            (0.53, 0.85, -0.031, -0.025, "Dashboard housing"),
            (0.85, 1, -0.025, -0.012, "Dashboard housing"),
            (1, 1, -0.012, 0.002, BLACK),
            (1, 0.935, 0.002, 0.004, "Liner rubber"),
        ]:
            orient(
                model, [surf(scale, off), surf(scale2, off2)], mat, unit_vector(point(-0.35, 0.12, sy * 0.45))
            )
        for face, mat, normal in [
            (surf(0.56, -0.0313), "Dashboard housing", point(-1, 0)),
            (surf(0.92, 0.004), "Mirror silver", point(1, 0.05)),
        ]:
            p = np.mean(face, axis=0)
            model.add(
                BODY,
                mat,
                face + [p],
                [(i, (i + 1) % len(face), len(face)) for i in range(len(face))],
                outside=normal,
            )

        def repeatPoint(x, y, offset):
            return point(0.173 + (x - 0.27) * 0.19 + (y - 1.0) * 0.10 + offset, y, sy * x)

        window = round_corners(
            [
                (0.276, 1.005),
                (0.286, 1.005),
                (0.343, 1.020),
                (0.360, 1.031),
                (0.357, 1.036),
                (0.338, 1.034),
                (0.285, 1.016),
            ],
            2,
        )
        model.polygon(
            [window], lambda x, y: repeatPoint(x, y, -0.032), "Headlamp prism", out=point(-1, 0), thick=0.001
        )
        for k in np.linspace(0, 1, 17):
            x = 0.286 + 0.062 * k
            y = 1.011 + 0.020 * k
            model.tube(
                [repeatPoint(x, y, -0.0326), repeatPoint(x - 0.0014, y + 0.0032, -0.0326)],
                0.00047,
                "Projector bowl edges",
                n=4,
            )


def drivetrain(model):
    for sy in [-1, 1]:
        # Stamped black triangular pivot plate, fastener bosses, weld seams and ankle guard.
        frameedge = [
            (0.237, 0.801, 0.142),
            (0.346, 0.780, 0.147),
            (0.557, 0.710, 0.162),
            (0.755, 0.652, 0.164),
            (0.818, 0.627, 0.164),
            (0.858, 0.551, 0.154),
            (0.854, 0.390, 0.151),
            (0.870, 0.370, 0.143),
        ]
        model.tube([point(s, h, x * sy) for s, h, x in frameedge], 0.0024, "Black powder coat", n=6, curves=3)
        panel = [
            (382, 254),
            (397, 245),
            (440, 240),
            (471, 243),
            (519, 253),
            (557, 244),
            (594, 227),
            (586, 241),
            (565, 263),
            (534, 277),
            (514, 278),
            (492, 268),
            (446, 256),
        ]
        dep = lambda s, h: (
            0.147 + 0.016 * math.exp(-(((s - 0.84) / 0.27) ** 2)) - 0.026 * max(0, (s - 0.95) / 0.3)
        )
        side_panel(model, sy, panel, dep, "Liner rubber", thickness=0.0032)
        for xy in [(494, 285), (499, 352), (521, 338), (640, 231)]:
            s, h = photo_coordinates(xy)
            d = 0.146 if s < 0.9 else 0.117
            p = point(s, h, sy * d)
            model.beveled_plate(
                p, [sy, 0, 0], point(1, 0), 0.010, 0.010, "Liner rubber", n=22, power=2, depth=0.0025
            )
            model.beveled_plate(
                p + point(0, 0, sy * 0.002),
                [sy, 0, 0],
                point(1, 0),
                0.0066,
                0.0066,
                "Bolt stainless",
                n=8,
                power=2,
                depth=0.0023,
            )
            model.beveled_plate(
                p + point(0, 0, sy * 0.003),
                [sy, 0, 0],
                point(1, 0),
                0.0029,
                0.0029,
                "Bolt black",
                n=6,
                power=2,
                depth=0.0011,
            )
        # Subtle bead along the actual tapering swing-arm casting rather than flat silver sheet.
        beads = [
            (0.889, 0.392, 0.128),
            (0.951, 0.392, 0.132),
            (1.088, 0.378, 0.127),
            (1.233, 0.361, 0.113),
            (1.336, 0.354, 0.102),
        ]
        model.tube([point(s, h, sy * x) for s, h, x in beads], 0.0032, "Machined swingarm", n=7, curves=4)
        plaque = [
            (1.248, 0.353),
            (1.305, 0.344),
            (1.315, 0.338),
            (1.303, 0.312),
            (1.295, 0.309),
            (1.263, 0.313),
            (1.255, 0.322),
        ]
        model.side(sy, plaque, 0.112, CARBON, round=1, thick=0.002)
        model.decal(point(1.282, 0.331, sy * 0.113), [0, 0.08, -sy], [0, 1, 0], 0.034, 0.011, "swing")
        # Machined rear axle slider, retain side-by-side slots both on the face and recessed returns.
        slider = [
            (1.350, 0.341),
            (1.369, 0.351),
            (1.449, 0.349),
            (1.472, 0.339),
            (1.483, 0.306),
            (1.464, 0.293),
            (1.365, 0.293),
            (1.342, 0.301),
        ]
        windows = [
            [(1.353, 0.313), (1.361, 0.337), (1.386, 0.339), (1.380, 0.313)],
            [(1.433, 0.334), (1.463, 0.334), (1.468, 0.313), (1.433, 0.311)],
        ]
        model.side(sy, slider, 0.1145, ALLOY, holes=windows, round=1, thick=0.006)
        for pts in windows:
            model.side(sy, pts, 0.108, "Liner rubber", thick=0.002)
        hub = point(1.421, model.rr, 0.119 * sy)
        for offset, size, mat, n in [
            (0, 0.023, "Brushed alloy", 24),
            (0.003, 0.019, "Bolt stainless", 6),
            (0.005, 0.010, "Bolt black", 20),
            (0.006, 0.006, "Liner rubber", 16),
        ]:
            model.beveled_plate(
                hub + point(0, 0, sy * offset),
                point(0, 0, sy),
                point(1, 0),
                size,
                size,
                mat,
                n=n,
                power=2,
                depth=0.0025,
            )
    # Recessed inlet header tanks and fins remain distinguishable in the opening behind the wheel.
    for sy in [-1, 1]:
        model.tube(
            [
                point(0.315, 0.394, 0.142 * sy),
                point(0.332, 0.471, 0.162 * sy),
                point(0.352, 0.546, 0.169 * sy),
                point(0.375, 0.609, 0.164 * sy),
            ],
            0.0083,
            "Radiator mesh shadow",
            n=7,
            curves=3,
        )
    for yy in [0.433, 0.500, 0.568]:
        s = 0.334 - 0.22 * (yy - 0.508)
        model.tube(
            [point(s, yy, -0.151), point(s - 0.002, yy, 0), point(s, yy, 0.151)],
            0.0017,
            "Graphite frame",
            n=5,
        )


def brakes(model):
    # Floating discs and non-rotating radial four-piston calipers must move independently.
    for sy in [-1, 1]:
        # The front ABS carrier sits inside the left friction disc and has radial through slots.
        if sy == -1:
            r = 0.087
            ctr = [circle_outline(0, 0, r, 82), circle_outline(0, 0, 0.058, 60)]
            for i in range(36):
                a = TAU * i / 36
                vtx = []
                for rad, delta in [(0.068, -0.030), (0.081, -0.030), (0.081, 0.030), (0.068, 0.030)]:
                    vtx.append((rad * math.cos(a + delta), rad * math.sin(a + delta)))
                ctr.append(vtx)
            model.polygon(
                ctr,
                lambda s, h: point(s, model.rf + h, sy * 0.0685),
                "Rotor spider",
                FRONT,
                out=point(0, 0, sy),
                thick=0.0018,
            )
        # Fine lathe lines and the matte swept faces on both sides of each rotor.
        for radius in [0.118, 0.127, 0.141, 0.151, 0.158]:
            xx = 0.0659 * sy
            model.ring_around_axle(
                0,
                model.rf,
                [(xx, radius - 0.0003), (xx + sy * 0.00028, radius), (xx, radius + 0.00034)],
                "Disc wear band",
                FRONT,
                80,
            )
        point(0.141, 0.334, sy * 0.078)
        shape = [
            (0.106, 0.288),
            (0.116, 0.289),
            (0.136, 0.303),
            (0.156, 0.330),
            (0.165, 0.353),
            (0.167, 0.373),
            (0.156, 0.386),
            (0.139, 0.383),
            (0.120, 0.370),
            (0.111, 0.352),
            (0.105, 0.326),
            (0.099, 0.310),
        ]
        model.side(sy, shape, 0.085, "Caliper forged alloy", round=2, g=FORK, thick=0.016)
        for ss, hh in [(0.117, 0.309), (0.147, 0.354)]:
            q = point(ss, hh, 0.088 * sy)
            model.beveled_plate(
                q, point(0, 0, sy), point(1, 0), 0.011, 0.013, "Brake caliper", FORK, 20, 2.3, 0.0028
            )
            model.bolt(q + point(0, 0, 0.003 * sy), point(0, 0, sy), 0.0042, "Bolt stainless", FORK)
        for dt in [-0.005, 0.004, 0.011]:
            model.tube(
                [
                    point(0.120 + dt, 0.323, sy * 0.087),
                    point(0.131 + dt, 0.346, sy * 0.089),
                    point(0.143 + dt, 0.362, sy * 0.0875),
                ],
                0.00115,
                "Brushed alloy",
                FORK,
                5,
                2,
            )
        model.tube(
            [
                point(0.159, 0.367, 0.075 * sy),
                point(0.172, 0.377, 0.072 * sy),
                point(0.164, 0.405, 0.070 * sy),
                point(0.136, 0.456, 0.080 * sy),
            ],
            0.0035,
            "Coolant hose",
            FORK,
            7,
            3,
        )
        model.bolt(point(0.163, 0.377, 0.079 * sy), point(0, 0, sy), 0.0042, "Bolt stainless", FORK)
    # Tank-side textured knee insert with the black micro-perforated top panel and its perimeter seam.
    for sy in [-1, 1]:
        width = lambda s, h: (
            0.159 + 0.017 * math.exp(-(((s - 0.82) / 0.17) ** 2)) - 0.034 * np.clip((s - 0.91) / 0.24, 0, 1)
        )
        pts = [
            (443, 248),
            (454, 239),
            (472, 238),
            (505, 239),
            (533, 239),
            (568, 231),
            (562, 242),
            (549, 254),
            (519, 264),
            (513, 267),
            (496, 260),
            (471, 254),
        ]
        side_panel(model, sy, pts, width, "Tank knee grip", thickness=0.003)
    # Rubber bellows, shift clevis, and lower toe lever to the left of the crankcase.
    p = point(0.861, 0.361, -0.191)
    q = point(0.811, 0.400, -0.174)
    model.rod(p, q, 0.0047, "Bolt stainless", n=9)
    model.tube(
        [q, point(0.789, 0.432, -0.164), point(0.772, 0.448, -0.154)], 0.0034, "Machined swingarm", n=6
    )
