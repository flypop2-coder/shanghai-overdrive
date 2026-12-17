"""Assemble both rolling wheels and the chassis around the 1.421 m wheelbase.

Wheel and steering node names are part of the game animation interface.
"""

import math
import numpy as np
from . import bodywork as road
from .hardware import bars, circle_outline, dash, fork, materials, plate, shock, wheel, wheel_arch
from .geometry import BODY, FORK, Model, PI, REAR, TAU, hull, point, trace, unit_vector


def sprocket(model):
    r = 0.106
    s = model.wb
    h = model.rr
    side = -0.092
    z = 40
    outer = [
        (
            r * (1 if i % 4 in (1, 2) else 0.944) * math.cos(TAU * i / (4 * z)),
            r * (1 if i % 4 in (1, 2) else 0.944) * math.sin(TAU * i / (4 * z)),
        )
        for i in range(z * 4)
    ]
    rings = [outer, circle_outline(0, 0, 0.025, 28)]
    for j in range(6):
        a = TAU * j / 6
        holes = [(0.043, -0.23), (0.076, -0.21), (0.086, 0.13), (0.070, 0.25), (0.042, 0.15)]
        rings.append([(rr * math.cos(a + dd), rr * math.sin(a + dd)) for rr, dd in holes])
    model.polygon(
        rings, lambda a, b: point(s + a, h + b, side), "Rotor spider", REAR, np.array([-1, 0, 0]), thick=0.005
    )
    for j in range(6):
        a = TAU * j / 6
        model.bolt(
            point(s + 0.037 * math.cos(a), h + 0.037 * math.sin(a), side - 0.004),
            [-1, 0, 0],
            0.005,
            "Bolt stainless",
            REAR,
        )
    # Roller-chain upper/lower runs and the wrap around both sprockets.
    front = point(0.817, 0.363, side)
    back = point(s, h, side)
    math.atan2((s - 0.817), (h - 0.363))
    d = back - front
    normal = unit_vector(np.array([0, d[2], -d[1]]))
    along = unit_vector(d)
    path = [front + normal * 0.038, back + normal * (r + 0.002)]
    for th in np.linspace(0, PI, 33)[1:]:
        path.append(back + (normal * math.cos(th) + along * math.sin(th)) * (r + 0.002))
    path.append(front - normal * 0.038)
    for th in np.linspace(PI, TAU, 21)[1:]:
        path.append(front + (normal * math.cos(th) + along * math.sin(th)) * 0.038)
    pts = np.asarray(path)
    length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    count = round(length[-1] / 0.016)
    positions = np.array(
        [np.interp(np.linspace(0, length[-1], count + 1), length, pts[:, k]) for k in range(3)]
    ).T
    for i in range(count):
        a, b = positions[i : i + 2]
        model.rod(a, b, 0.0033, "Chain plates", BODY, 6)
        if i % 2 == 0:
            model.tube([a + point(0, 0, -0.002), b + point(0, 0, -0.002)], 0.0035, "Rim cut edge", BODY, 6)
        model.bolt(a + point(0, 0, -0.0037), [-1, 0, 0], 0.0018, "Bolt stainless", BODY, False)


def build_motorcycle():
    model = Model("zx820rr", 0.300, 0.321, 1.421)
    materials(model)
    paint = model.mat("ZXMOTO Race Red", "#c40813", 0.27, 0.265, coat=0.95)
    model.mat("ZX dark red edging", "#9b111a", 0.27, 0.29, coat=0.65)
    model.mat("Fork anodized gold", "#ce9b32", 0.72, 0.25)
    model.mat("Mirror silver", "#a8c6d4", 0.91, 0.12)
    model.mat("Carbon aero", "#292e31", 0.34, 0.37)
    model.mat("Graphite frame", "#303239", 0.52, 0.35)
    model.mat("Radiator fins", "#4b5253", 0.72, 0.40)
    model.mat("Radiator mesh shadow", "#242a2b", 0.35, 0.6)
    model.mat("Machined swingarm", "#b5bdc1", 0.7, 0.33)
    model.mat("Coolant hose", "#262b2b", 0.02, 0.7)
    model.mat("Factory silencer aluminium", "#a6a3a0", 0.77, 0.32)
    model.mat("Bronze crank cover", "#908575", 0.68, 0.41)
    model.mat("Plate yellow", "#e9bc57", 0.12, 0.43)
    model.mat("Windscreen clear", "#abc2ca", 0.03, 0.13, alpha=0.31)
    model.mat("Tank knee grip", "#323435", 0.04, 0.68)
    model.mat("Seat suede", "#252729", 0.03, 0.70)
    road.road_materials(model)
    model.atlas_labels(
        [
            ("tank", "ZXMOTO", "#222324", None),
            ("side", "820RR", "#f3f2ed", None),
            ("tune", "RR  RACING", "#363636", None),
            ("tail", "ZX MOTO", "#ece8e5", None),
            ("dash", "N   000   01", "#b8ecf2", None),
            ("plate", "ZX  820 RR", "#172124", None),
            ("exhaust", "PERFORMANCE", "#353638", None),
            ("key", "Z", "#9ca2a4", None),
            ("swing", "RR", "#dfdbd7", None),
        ]
    )
    wheel(model, 0, model.rf, model.rf, 0.120, True)
    wheel(model, model.wb, model.rr, model.rr, 0.190, False)
    fork(model)
    # DOHC 818.8 cc transverse triple. All three exhaust primaries and collectors are modeled.
    model.loft(
        [
            (0.36, 0.065, 0.411, 0.565),
            (0.40, 0.141, 0.344, 0.614),
            (0.48, 0.170, 0.300, 0.650),
            (0.62, 0.172, 0.239, 0.627),
            (0.75, 0.163, 0.238, 0.567),
            (0.837, 0.123, 0.305, 0.469),
            (0.84, 0.071, 0.39, 0.455),
        ],
        "Engine casting",
        power=3.25,
        n=26,
    )
    model.loft(
        [
            (0.461, 0.113, 0.303, 0.364),
            (0.512, 0.142, 0.231, 0.337),
            (0.66, 0.144, 0.213, 0.33),
            (0.742, 0.086, 0.223, 0.336),
        ],
        "Engine covers",
        power=3.55,
    )
    for sg in [-1, 1]:
        model.beveled_plate(
            point(0.639, 0.455, sg * 0.167),
            [sg, 0, 0],
            [0, 0.03, -sg],
            0.132,
            0.113,
            "Bronze crank cover",
            n=52,
            power=2.18,
            depth=0.010,
        )
        model.beveled_plate(
            point(0.637, 0.454, sg * 0.170),
            [sg, 0, 0],
            [0, 0, -sg],
            0.108,
            0.089,
            "Bronze crank cover",
            n=48,
            power=2.3,
            depth=0.004,
        )
        for a in np.linspace(0, TAU, 10, endpoint=False):
            model.bolt(
                point(0.641 + 0.122 * math.cos(a), 0.453 + 0.106 * math.sin(a), sg * 0.173),
                [sg, 0, 0],
                0.0044,
                "Bolt stainless",
            )
    for idx, x in enumerate([-0.09, 0, 0.09]):
        model.tube(
            [point(0.545, 0.451, x), point(0.511, 0.537, x), point(0.477, 0.652, x)],
            0.053,
            "Engine casting",
            n=18,
        )
        for j in range(4):
            p = point(0.496 - j * 0.006, 0.565 + j * 0.017, x)
            model.rod(p, p + point(-0.002, 0.004), 0.055, "Engine covers", n=18)
        model.ball(point(0.464, 0.672, x), [0.060, 0.033, 0.059], "Engine covers", n=16, m=8)
        model.tube(
            [
                point(0.451, 0.599, x),
                point(0.388, 0.566, x),
                point(0.354, 0.474, x),
                point(0.358, 0.351, x),
                point(0.412, 0.265, x),
                point(0.552, 0.211, x * 0.71 + 0.032),
                point(0.750, 0.222, x * 0.38 + 0.084),
            ],
            [0.022, 0.0205, 0.02, 0.02, 0.021, 0.022, 0.024],
            "Copper headers",
            n=12,
            curves=5,
        )
        for sy, hh in [(0.451, 0.6), (0.530, 0.214), (0.65, 0.213)]:
            a = point(sy, hh, x if sy < 0.5 else x * 0.60 + 0.050)
            model.rod(a, a + point(0.007, -0.0005), 0.023, "Factory silencer aluminium", n=12)
    for sg in [-1, 1]:
        model.tube(
            [
                point(0.446, 0.654, sg * 0.134),
                point(0.362, 0.620, sg * 0.145),
                point(0.299, 0.529, sg * 0.143),
                point(0.298, 0.420, sg * 0.139),
            ],
            0.0125,
            "Coolant hose",
            curves=4,
        )
        model.tube(
            [
                point(0.699, 0.614, sg * 0.130),
                point(0.735, 0.672, sg * 0.157),
                point(0.695, 0.737, sg * 0.169),
            ],
            0.007,
            "Control rubber",
            curves=4,
        )
    # Keep engine castings inside the body. The side access port exposes the crank cover.
    for (part, mat), blocks in model.meshes.items():
        if part != BODY or mat not in (
            "Engine casting",
            "Engine covers",
            "Bronze crank cover",
            "Bolt stainless",
        ):
            continue
        for coords, _, normals, _ in blocks:
            inside = (
                (coords[:, 2] > 0.29) & (coords[:, 2] < 0.86) & (coords[:, 1] > 0.20) & (coords[:, 1] < 0.71)
            )
            coords[inside, 0] *= 0.765
            normals[inside, 0] /= 0.765
            normals[inside] /= np.maximum(np.linalg.norm(normals[inside], axis=1)[:, None], 1e-10)
    # Twin radiators/cooling stacks behind the side fairing.
    nor = unit_vector(point(-1, 0.24))
    right = np.array([1.0, 0, 0])
    vr = np.cross(nor, right)
    p = point(0.335, 0.508)
    for center, hw, hh in [(p, 0.173, 0.129), (point(0.355, 0.319), 0.133, 0.046)]:
        model.beveled_plate(center, nor, right, hw, hh, "Dashboard housing", n=24, power=5.5, depth=0.017)
        model.beveled_plate(
            center + nor * 0.003,
            nor,
            right,
            hw * 0.92,
            hh * 0.90,
            "Radiator mesh shadow",
            n=24,
            power=4.7,
            depth=0.002,
        )
        for j in np.arange(-hh * 0.83, hh * 0.84, 0.006):
            model.rod(
                center + nor * 0.007 + vr * j - right * hw * 0.88,
                center + nor * 0.007 + vr * j + right * hw * 0.88,
                0.0014,
                "Radiator fins",
                n=5,
            )
        for x in np.arange(-hw * 0.82, hw * 0.84, 0.018):
            model.rod(
                center + nor * 0.007 + right * x - vr * hh * 0.80,
                center + nor * 0.007 + right * x + vr * hh * 0.80,
                0.0009,
                "Radiator fins",
                n=4,
            )
    # Spar frame with the lower engine pivot and exposed rear subframe.
    frame = [
        (239, 126),
        (273, 128),
        (330, 148),
        (415, 150),
        (503, 155),
        (593, 133),
        (632, 118),
        (642, 127),
        (601, 164),
        (549, 189),
        (506, 210),
        (496, 218),
        (485, 295),
        (462, 336),
        (440, 334),
        (439, 305),
        (452, 256),
        (455, 218),
        (432, 202),
        (345, 178),
        (279, 159),
        (228, 149),
    ]
    for sg in [-1, 1]:
        f = lambda s, h: 0.138 + 0.028 * math.exp(-(((s - 0.7) / 0.3) ** 2))
        hull(model, sg, frame, f, "Graphite frame", thick=0.020)
        for xx, yy in [(462, 281), (479, 293), (477, 216), (495, 201), (458, 198), (325, 171), (610, 144)]:
            s, h = trace((xx, yy))
            model.bolt(
                point(s, h, sg * (f(s, h) + 0.002)),
                [sg, 0, 0],
                0.008 if yy > 260 else 0.0055,
                "Bolt stainless",
            )
        model.tube(
            [
                point(0.906, 0.635, sg * 0.102),
                point(1.05, 0.745, sg * 0.110),
                point(1.262, 0.831, sg * 0.104),
                point(1.474, 0.927, sg * 0.065),
            ],
            [0.019, 0.026, 0.023, 0.012],
            "Graphite frame",
            n=12,
            curves=3,
        )
        model.tube(
            [
                point(0.912, 0.588, sg * 0.121),
                point(1.081, 0.670, sg * 0.128),
                point(1.310, 0.850, sg * 0.098),
            ],
            0.018,
            "Graphite frame",
            n=12,
            curves=3,
        )
    shock(model, point(0.952, 0.384), point(0.843, 0.589), 0.027)
    # Aluminum swingarm castings, adjuster block, axle and the chain side.
    arm = [
        (470, 279),
        (501, 281),
        (544, 292),
        (605, 303),
        (679, 310),
        (716, 311),
        (726, 318),
        (719, 337),
        (688, 339),
        (649, 341),
        (592, 347),
        (545, 353),
        (500, 344),
        (464, 330),
        (449, 310),
        (450, 292),
    ]
    for sg in [-1, 1]:
        dp = lambda s, h: 0.094 + 0.037 * math.exp(-(((s - 0.96) / 0.29) ** 2))
        hull(
            model,
            sg,
            arm,
            dp,
            "Machined swingarm",
            holes=[[(587, 311), (639, 316), (631, 325), (599, 324)]],
            thick=0.021,
        )
        for x, y in [(474, 304), (679, 322), (709, 323)]:
            s, h = trace((x, y))
            model.bolt(
                point(s, h, sg * (dp(s, h) + 0.004)), [sg, 0, 0], 0.012 if x == 679 else 0.0075, "Bolt black"
            )
        model.side(
            sg,
            [(1.320, 0.294), (1.451, 0.286), (1.467, 0.311), (1.461, 0.333), (1.337, 0.337)],
            0.101,
            "Brushed alloy",
            round=1,
            thick=0.004,
        )
        model.rod(
            point(model.wb, model.rr, -0.111),
            point(model.wb, model.rr, 0.111),
            0.0134,
            "Bolt stainless",
            n=16,
        )
    sprocket(model)
    wheel_arch(model, model.wb, model.rr, 0.349, 0.088, [-92, 9], "Dashboard housing", BODY)
    model.side(
        -1,
        [(0.99, 0.413), (1.068, 0.449), (1.389, 0.455), (1.454, 0.431), (1.425, 0.427), (1.103, 0.412)],
        0.092,
        "Injection trim",
        round=1,
        thick=0.007,
    )
    road.fuel_tank(model)
    model.loft(
        [
            (0.196, 0.066, 0.731, 0.823),
            (0.253, 0.118, 0.707, 0.850),
            (0.405, 0.158, 0.683, 0.819),
            (0.581, 0.168, 0.654, 0.815),
            (0.758, 0.160, 0.685, 0.814),
            (0.885, 0.128, 0.710, 0.813),
            (0.962, 0.092, 0.744, 0.795),
        ],
        "Graphite frame",
        power=3.4,
        n=30,
    )

    for sg in [-1, 1]:
        kn = lambda s, h: (
            0.185 + 0.008 * math.exp(-(((s - 0.616) / 0.16) ** 2)) - 0.055 * max(0, (s - 0.710) / 0.25)
        )
        hull(
            model,
            sg,
            [
                (310, 150),
                (335, 146),
                (409, 151),
                (465, 150),
                (491, 144),
                (472, 162),
                (439, 177),
                (391, 172),
                (343, 166),
            ],
            kn,
            "Tank knee grip",
            thick=0.005,
        )
        # Fine diagonal anti-slip ribs on the lower knee insert.
        for i in range(16):
            s = 0.486 + i * 0.017
            h = 0.740 - 0.041 * (s - 0.51) / 0.28
            model.tube(
                [
                    point(s, h, sg * (kn(s, h) + 0.001)),
                    point(s + 0.010, h + 0.012, sg * (kn(s + 0.010, h + 0.012) + 0.001)),
                ],
                0.0013,
                "Injection trim",
                n=5,
            )
    road.seats(model)
    road.nose(model)
    road.side_fairings(model)
    model.loft(
        [
            (0.313, 0.096, 0.137, 0.183),
            (0.372, 0.125, 0.132, 0.185),
            (0.566, 0.127, 0.132, 0.184),
            (0.849, 0.128, 0.139, 0.183),
            (0.991, 0.096, 0.142, 0.178),
            (1.042, 0.055, 0.144, 0.166),
        ],
        "ZX dark red edging",
        n=30,
        power=4,
    )
    floor = []
    for ss, hh in [
        (0.321, 0.138),
        (0.36, 0.131),
        (0.52, 0.129),
        (0.74, 0.132),
        (0.94, 0.138),
        (1.046, 0.145),
    ]:
        ww = road.fairing_width(ss, hh)
        floor.append(
            [
                point(ss, hh, -ww),
                point(ss + 0.002, hh - 0.004, -ww * 0.72),
                point(ss + 0.002, hh - 0.006, 0),
                point(ss + 0.002, hh - 0.004, ww * 0.72),
                point(ss, hh, ww),
            ]
        )
    model.patch(floor, paint, out=point(0, -1))
    road.windscreen(model)
    # Front wheel guard and tapered fork-side protectors.
    wheel_arch(model, 0, model.rf, 0.329, 0.077, [-61, 57], paint)
    for sg in [-1, 1]:
        hull(
            model,
            sg,
            [
                (83, 225),
                (104, 216),
                (172, 214),
                (188, 223),
                (167, 247),
                (153, 289),
                (139, 312),
                (120, 319),
                (108, 306),
                (111, 277),
                (124, 236),
            ],
            lambda s, h: 0.076 - 0.012 * (h - 0.32),
            paint,
            thick=0.007,
            g=FORK,
        )
        for s, h in [(0, 0.307), (0.027, 0.372), (0.055, 0.427)]:
            model.bolt(point(s, h, sg * 0.077), [sg, 0, 0], 0.0044, "Bolt stainless", FORK)
        # Triangulated rearset mounts and the serrated rider/raised passenger footpegs.
        peg = [
            (458, 273),
            (484, 252),
            (515, 247),
            (546, 248),
            (541, 259),
            (510, 271),
            (488, 296),
            (476, 322),
            (458, 324),
            (456, 310),
            (470, 289),
        ]
        hole = [[(480, 285), (494, 266), (520, 255), (529, 255), (501, 277), (485, 290)]]
        hull(model, sg, peg, lambda s, h: 0.17, "Machined swingarm", holes=hole, thick=0.012)
        x = 0.215 * sg
        model.rod(point(0.874, 0.356, 0.161 * sg), point(0.874, 0.356, x), 0.009, "Brushed alloy", n=16)
        for band in range(5):
            model.rod(
                point(0.874, 0.356, (0.174 + band * 0.008) * sg),
                point(0.874, 0.356, (0.178 + band * 0.008) * sg),
                0.0102,
                "Bolt stainless",
                n=12,
            )
        model.tube(
            [
                point(0.960, 0.57, sg * 0.127),
                point(1.133, 0.541, sg * 0.160),
                point(1.211, 0.650, sg * 0.136),
            ],
            0.0105,
            "Brushed alloy",
            n=12,
        )
        model.rod(
            point(1.140, 0.543, 0.154 * sg), point(1.175, 0.572, 0.183 * sg), 0.0095, "Brushed alloy", n=14
        )
        model.tube(
            [
                point(0.884, 0.354, 0.165 * sg),
                point(0.831, 0.330, 0.190 * sg),
                point(0.783, 0.338, 0.191 * sg),
            ],
            0.005,
            "Brushed alloy",
            n=8,
            curves=3,
        )
        model.rod(
            point(0.783, 0.338, 0.181 * sg), point(0.783, 0.338, 0.203 * sg), 0.007, "Control rubber", n=12
        )
    # Right-side titanium silencer, with tapered dark outlet and three header tails.
    model.tube(
        [
            point(0.688, 0.221, 0.076),
            point(0.818, 0.208, 0.100),
            point(0.937, 0.232, 0.133),
            point(1.058, 0.307, 0.172),
            point(1.161, 0.374, 0.187),
        ],
        [0.029, 0.034, 0.033, 0.033, 0.034],
        "Copper headers",
        n=20,
        curves=4,
    )
    road.exhaust(model)
    for xx in [0.144, 0.183]:
        model.tube(
            [
                point(0.918, 0.239, xx),
                point(0.943, 0.262, xx),
                point(1.034, 0.316, xx + 0.007),
                point(1.057, 0.313, xx + 0.008),
            ],
            0.0035,
            "Fork stanchion",
            curves=3,
        )
    # Pillion tail lens and road-legal rear-plate bracket.
    for sg in [-1, 1]:
        model.tube(
            [
                point(1.385, 0.900, sg * 0.106),
                point(1.464, 0.944, sg * 0.073),
                point(1.56, 0.976, sg * 0.030),
            ],
            0.006,
            "Red tail LED",
            n=9,
            curves=3,
        )
    pn = point(1.563, 0.975)
    rearN = unit_vector(point(1, 0.24))
    model.beveled_plate(pn, rearN, right, 0.045, 0.012, "Dashboard housing", n=24, power=3.5, depth=0.006)
    model.beveled_plate(
        pn + rearN * 0.0025, rearN, right, 0.039, 0.006, "Red tail lens", n=24, power=3.2, depth=0.0013
    )
    model.beveled_plate(
        pn + rearN * 0.004, rearN, right, 0.030, 0.0023, "Red tail LED", n=18, power=2.7, depth=0.0007
    )
    model.tube(
        [
            point(1.292, 0.855),
            point(1.373, 0.816),
            point(1.572, 0.758),
            point(1.646, 0.735),
            point(1.675, 0.636),
        ],
        [0.018, 0.015, 0.013, 0.013, 0.008],
        "Dashboard housing",
        n=10,
        curves=3,
    )
    for sg in [-1, 1]:
        model.rod(
            point(1.619, 0.738, sg * 0.025), point(1.628, 0.732, sg * 0.114), 0.006, "Dashboard housing", n=9
        )
        model.beveled_plate(
            point(1.630, 0.730, sg * 0.116),
            point(1, 0.15),
            right,
            0.024,
            0.006,
            "Amber indicator",
            n=22,
            power=2.7,
            depth=0.005,
        )
    plate(model, 1.666, 0.666)
    model.tube(
        [point(1.651, 0.716), point(1.691, 0.624), point(1.739, 0.559), point(1.749, 0.547)],
        0.005,
        "Black powder coat",
        n=8,
        curves=2,
    )
    grip = bars(model)
    road.mirror(model)
    dash(model, 0.198, 0.925, 0.084, BODY)
    road.brakes(model)
    road.drivetrain(model)
    road.cockpit(model)
    return model, {
        "seat": point(1.043, 0.816),
        "grip": grip,
        "foot": point(0.874, 0.362, 0.198),
        "eye": point(0.623, 1.360),
    }
