"""Road wheels, suspension and control hardware. All measurements are metres."""

import math
import numpy as np
from .geometry import BODY, D, FORK, FRONT, PI, REAR, TAU, point, unit_vector


def materials(model):
    for name, color, me, rough in [
        ("Tire compound", "#24282a", 0, 0.85),
        ("Recessed tread", "#131617", 0, 0.94),
        ("Sidewall moulding", "#323536", 0, 0.67),
        ("Black powder coat", "#222629", 0.38, 0.36),
        ("Dark wheel casting", "#32373a", 0.57, 0.31),
        ("Rim cut edge", "#8b9092", 0.79, 0.3),
        ("Brushed alloy", "#abb4ba", 0.78, 0.33),
        ("Machined rotor", "#a1a6a9", 0.85, 0.28),
        ("Rotor spider", "#4a4d50", 0.75, 0.42),
        ("Bolt stainless", "#bcc1c0", 0.8, 0.23),
        ("Bolt black", "#393b3b", 0.72, 0.36),
        ("Fork stanchion", "#adb6bc", 0.89, 0.16),
        ("Oil seal", "#141717", 0, 0.63),
        ("Control rubber", "#242728", 0.06, 0.68),
        ("Dashboard housing", "#292e31", 0.17, 0.44),
        ("Display glass", "#19343a", 0.42, 0.22),
        ("Reflector chrome", "#cad0d1", 0.9, 0.13),
        ("Brake caliper", "#4c4f51", 0.6, 0.32),
        ("Injection trim", "#353a3e", 0.13, 0.5),
        ("Textured inner panel", "#424649", 0.06, 0.61),
        ("Body seams", "#1d2122", 0.08, 0.47),
        ("Black seat vinyl", "#343637", 0.03, 0.55),
        ("Vinyl piping", "#535657", 0.05, 0.48),
        ("Graphite leather", "#686c6e", 0.04, 0.52),
        ("Chain plates", "#575d60", 0.72, 0.39),
        ("Copper headers", "#978063", 0.78, 0.34),
        ("Engine casting", "#656764", 0.62, 0.44),
        ("Engine covers", "#464b4b", 0.48, 0.36),
        ("Shock spring", "#414449", 0.65, 0.3),
        ("Badge metal", "#c2cacd", 0.77, 0.27),
        ("Red switch", "#ae3029", 0.15, 0.36),
    ]:
        model.mat(name, color, me, rough)
    model.mat("White headlamp LED", "#f0f1e8", 0.1, 0.23, glow=[1, 0.98, 0.92])
    model.mat("Position cool LED", "#e0f7fa", 0.08, 0.22, glow=[0.73, 0.95, 1])
    model.mat("Red tail lens", "#b01c24", 0.3, 0.23, glow=[0.33, 0.009, 0.012])
    model.mat("Red tail LED", "#ff4246", 0.16, 0.19, glow=[1, 0.037, 0.045])
    model.mat("Amber indicator", "#f89e38", 0.15, 0.23, glow=[0.66, 0.21, 0.03])
    model.mat("Smoked polycarbonate", "#72909e", 0.13, 0.18, alpha=0.4)


def tyre(model, s, h, rad, width, g):
    """Model the crowned radial tyre, bead, moulding and directional semi-slick grooves."""
    half = width / 2
    edge = rad - 0.036
    bead = rad - 0.082
    profile = [
        (-half * 0.84, bead),
        (-half * 0.98, bead + 0.014),
        (-half, edge - 0.004),
        (-half * 0.92, edge + 0.01),
        (-half * 0.73, rad - 0.01),
        (-half * 0.45, rad - 0.003),
        (0, rad),
        (half * 0.45, rad - 0.003),
        (half * 0.73, rad - 0.01),
        (half * 0.92, edge + 0.01),
        (half, edge - 0.004),
        (half * 0.98, bead + 0.014),
        (half * 0.84, bead),
    ]
    model.ring_around_axle(s, h, profile, "Tire compound", g, 88)
    for sign in [-1, 1]:
        for dist in [0.009, 0.015]:
            rr = bead + dist
            xx = half * 0.986 * sign
            model.ring_around_axle(
                s,
                h,
                [(xx, rr - 0.0009), (xx + sign * 0.0008, rr), (xx, rr + 0.0012), (xx - sign * 0.0007, rr)],
                "Sidewall moulding",
                g,
                72,
            )
    xs = np.array([0, 0.45, 0.73, 0.92, 1])
    rs = np.array([rad, rad - 0.003, rad - 0.01, edge + 0.01, edge - 0.004])
    for i in range(18):
        for sg in (-1, 1):
            base = TAU * i / 18 + (sg + 1) * 0.036
            start = 0.15 if i % 2 == 1 else 0.49
            pairs = []
            for t in np.linspace(0, 1, 8):
                xx = half * sg * (start + (0.93 - start) * t)
                radius = np.interp(abs(xx / half), xs, rs) + 0.00045
                d = base + 0.15 * t + 0.051 * math.sin(PI * t)
                ww = 0.0022 * (0.15 + 0.85 * math.sin(PI * (0.08 + 0.84 * t))) / radius
                pairs.append(
                    [point(s + radius * math.sin(d + w), h + radius * math.cos(d + w), xx) for w in [-ww, ww]]
                )
            model.patch(pairs, "Recessed tread", g)
    return bead


def rim(model, s, h, rad, half, g):
    """Build five curved cast spokes with tapered I sections and a machined rim lip."""
    w = half * 0.84
    rr = rad
    model.ring_around_axle(
        s,
        h,
        [
            (-w, rr - 0.018),
            (-w * 1.05, rr - 0.006),
            (-w * 1.02, rr + 0.004),
            (-w * 0.94, rr + 0.009),
            (w * 0.94, rr + 0.009),
            (w * 1.02, rr + 0.004),
            (w * 1.05, rr - 0.006),
            (w, rr - 0.018),
            (w * 0.7, rr - 0.024),
            (-w * 0.7, rr - 0.024),
        ],
        "Dark wheel casting",
        g,
        72,
    )
    n = 5
    hub = 0.042

    def spoke(theta, rad, x):
        return point(s + rad * math.sin(theta), h + rad * math.cos(theta), x)

    for j in range(n):
        th = TAU * j / n + 0.14
        for side in [1]:
            rows = []
            profile = [
                (0.13, 0, 0.02),
                (0.31, -0.015, 0.015),
                (0.54, 0.003, 0.0095),
                (0.76, 0.09, 0.0067),
                (0.89, 0.18, 0.0069),
                (1, 0.29, 0.0115),
            ]
            for frac, ang, t in profile:
                r = rr * frac
                phase = th + ang * side + 0.095 * frac
                thickness = half * (0.42 - 0.21 * frac)
                dx = half * 0.03
                outline = [
                    (-t * 0.75, -thickness),
                    (-t, -thickness * 0.7),
                    (-t, thickness * 0.7),
                    (-t * 0.75, thickness),
                    (t * 0.75, thickness),
                    (t, thickness * 0.7),
                    (t, -thickness * 0.7),
                    (t * 0.75, -thickness),
                ]
                rows.append([spoke(phase + a / max(0.02, r), r, dx + b) for a, b in outline])
            model.skin(rows, "Dark wheel casting", g)
    model.rod(point(s, h, -half * 0.9), point(s, h, half * 0.9), hub, "Dark wheel casting", g, 24)
    model.rod(point(s, h, -half * 0.92), point(s, h, half * 0.92), hub * 0.47, "Brushed alloy", g, 24)


def circle_outline(a, b, r, n=12):
    return [(a + math.cos(t) * r, b + math.sin(t) * r) for t in np.arange(n) * TAU / n]


def rotor(model, s, h, r, xx, sg, g):
    """Cut true perforations through the friction ring and spokes through its floating carrier."""
    nc = 7
    outer = [
        ((r + 0.0012 * math.cos(nc * 2 * t)) * math.cos(t), (r + 0.0012 * math.cos(nc * 2 * t)) * math.sin(t))
        for t in np.arange(96) * TAU / 96
    ]
    contours = [outer, circle_outline(0, 0, r * 0.68, 64)]
    for j in range(24):
        th = TAU * j / 24
        for k, frac in enumerate([0.76, 0.88]):
            t = th + k * 0.065
            contours.append(circle_outline(r * frac * math.cos(t), r * frac * math.sin(t), r * 0.02, 7))
    transform = lambda a, b: point(s + a, h + b, xx)
    model.polygon(contours, transform, "Machined rotor", g, np.array([sg, 0, 0]), thick=0.0033)
    carrier = [
        (
            r * (0.63 + 0.13 * math.cos(nc * t)) * math.cos(t),
            r * (0.63 + 0.13 * math.cos(nc * t)) * math.sin(t),
        )
        for t in np.arange(70) * TAU / 70
    ]
    side_panel = [carrier, circle_outline(0, 0, r * 0.2, 22)]
    for j in range(nc):
        a = (j + 0.5) * TAU / nc
        sh = [(0.33, -0.103), (0.5, -0.195), (0.58, -0.112), (0.47, 0.11), (0.33, 0.12)]
        side_panel.append([(r * fr * math.cos(a + da), r * fr * math.sin(a + da)) for fr, da in sh])
    model.polygon(
        side_panel,
        lambda a, b: point(s + a, h + b, xx - 0.002 * sg),
        "Rotor spider",
        g,
        np.array([sg, 0, 0]),
        thick=0.004,
    )
    for j in range(nc):
        t = TAU * j / nc
        rr = r * 0.72
        pt = point(s + rr * math.cos(t), h + rr * math.sin(t), xx + 0.0011 * sg)
        model.bolt(pt, [sg, 0, 0], r * 0.037, "Bolt stainless", g, False)


def wheel(model, s, h, rad, width, front):
    """The brake disc rolls with the hub. The caliper and hose belong to the front fork or chassis."""
    g = FRONT if front else REAR
    half = width / 2
    bead = tyre(model, s, h, rad, width, g)
    rim(model, s, h, bead, half, g)
    placements = [-1, 1] if front else [-1] if front else [1]
    for sg in placements:
        r = 0.16 if front else 0.11
        xx = sg * (half * 0.99 + 0.005)
        rotor(model, s, h, r, xx, sg, g)
        t = 0.225 if front else 0.81
        xx = sg * (half + 0.014)
        pt = point(s + r * math.cos(t), h + r * math.sin(t), xx)
        if not front:
            model.ball(pt, [0.016, r * 0.22, r * 0.27], "Brake caliper", FORK if front else BODY, n=14, m=8)
        for quarter in [-1, 1]:
            bt = pt + point(0.015 * quarter, 0.014 * quarter, sg * 0.014)
            model.bolt(bt, [sg, 0, 0], 0.0042, "Bolt stainless", FORK if front else BODY)
        if front:
            cable = [
                pt,
                point(s + 0.045, h + 0.16, xx + 0.006 * sg),
                point(s + 0.115, h + 0.31, xx + 0.01 * sg),
                point(s + 0.165, h + 0.48, xx * 0.7),
            ]
            model.tube(cable, 0.0034, "Control rubber", FORK, 7, 3)
    model.rod(point(s, h, -half - 0.015), point(s, h, half + 0.015), 0.013, "Fork stanchion", g, 12)


def wheel_arch(model, s, h, r, half, angles, mat, g=FORK, prof=None):
    """Wrap the mudguard in a concave, double-skinned shell with a narrow returned edge."""
    angles = np.asarray(angles)
    rings = []
    for angle in np.linspace(angles[0], angles[-1], 29):
        f = (angle - angles[0]) / (angles[-1] - angles[0])
        w = half * (0.78 + 0.22 * math.sin(PI * f))
        if prof:
            w *= prof(f)
        ring = []
        for t in np.linspace(-1, 1, 17):
            rv = r + 0.012 * (1 - t * t) - 0.016 * abs(t) ** 3
            ring.append(point(s + rv * math.sin(D(angle)), h + rv * math.cos(D(angle)), w * t))
        for t in np.linspace(1, -1, 17):
            rv = r + 0.012 * (1 - t * t) - 0.016 * abs(t) ** 3 - 0.004
            ring.append(point(s + rv * math.sin(D(angle)), h + rv * math.cos(D(angle)), w * t))
        rings.append(ring)
    model.skin(rings, mat, g)


def spring(model, a, b, r, tr, mat, turns=9, g=BODY):
    d = b - a
    u = unit_vector(d)
    e1 = unit_vector(np.cross(u, np.eye(3)[np.argmin(np.abs(u))]))
    e2 = np.cross(u, e1)
    path = [
        a + t * d + r * (e1 * math.cos(TAU * turns * t) + e2 * math.sin(TAU * turns * t))
        for t in np.linspace(0, 1, int(turns * 15) + 1)
    ]
    model.tube(path, tr, mat, g, 7)


def shock(model, a, b, r, g=BODY):
    d = b - a
    model.rod(a, b, r * 0.5, "Fork stanchion", g, 12)
    model.rod(a + d * 0.08, a + d * 0.65, r * 0.71, "Black powder coat", g, 16)
    spring(model, a + d * 0.23, b - d * 0.14, r, 0.0036, "Shock spring", 8, g)
    for t in [0.2, 0.84]:
        model.rod(a + t * d, a + (t + 0.035) * d, r * 1.2, "Brushed alloy", g, 14)


def fork(model):
    """Place the tapered fork legs, stanchions, seals, lower bridge and axle bolts on the steering node."""
    rad = model.rf
    foot = 0.083
    upper = 0.117
    for sg in (-1, 1):
        bottom = point(0.009, rad - 0.015, foot * sg)
        top = point(0.195, 0.895, upper * sg)
        d = top - bottom
        p = lambda t: bottom + t * d
        model.rod(bottom, p(0.18), 0.025, "Engine covers", FORK, 20)
        model.rod(p(0.09), p(0.37), 0.021, "Fork stanchion", FORK, 22)
        model.rod(p(0.34), p(1.0), 0.03, "Fork anodized gold", FORK, 24)
        for t in [0.34, 0.375, 0.78, 0.9]:
            model.rod(p(t), p(t + 0.015), 0.031, "Oil seal" if t == 0.34 else "Fork anodized gold", FORK, 20)
        model.bolt(bottom + point(0, 0.007, sg * 0.02), [sg, 0, 0], 0.012, "Bolt stainless", FORK)
    for t, h in [(0.65, 0.69), (0.96, 0.876)]:
        if t > 0.9:
            continue
        s = 0.009 + 0.195 * t
        model.rod(point(s, h, -upper), point(s, h, upper), 0.022, "Brushed alloy", FORK, 16)


def bars(model):
    """Attach the cable runs, switchgear, brake reservoir, grips and clutch/brake levers to the clip-ons."""
    g = FORK
    spec = (0.265, 0.847, 0.29)
    s, h, w = spec
    for sg in [-1, 1]:
        pts = [
            point(0.212, 0.856, sg * 0.112),
            point(s - 0.017, h + 0.006, sg * 0.17),
            point(s + 0.018, h - 0.014, sg * w),
        ]
        model.tube(pts, 0.012, "Black powder coat", g, 14, 3)
        axis = unit_vector(pts[-1] - pts[-2])
        outer = pts[-1]
        inner = outer - 0.097 * axis
        model.rod(inner, outer, 0.018, "Control rubber", g, 20)
        for k in np.linspace(0.018, 0.086, 12):
            a = outer - axis * k
            model.rod(a, a + axis * 0.0015, 0.0185, "Oil seal", g, 14)
        model.rod(outer, outer + axis * 0.009, 0.015, "Bolt black", g, 12)
        housing = inner - axis * 0.01
        model.ball(housing, [0.026, 0.027, 0.023], "Dashboard housing", g)
        model.ball(
            housing + point(0.015, 0.012, -sg * 0.003),
            [0.009, 0.005, 0.006],
            "Red switch" if sg == 1 else "Control rubber",
            g,
        )
        model.tube(
            [
                housing + point(-0.01, -0.001, 0),
                inner + point(-0.04, -0.012, sg * 0.008),
                outer + point(-0.038, -0.022, -sg * 0.012),
                outer + point(-0.027, -0.029, sg * 0.004),
            ],
            0.004,
            "Brushed alloy",
            g,
            8,
            3,
        )
        model.ball(outer + point(-0.027, -0.029, sg * 0.004), [0.006, 0.006, 0.006], "Brushed alloy", g)
        model.tube(
            [
                housing,
                point(s - 0.083, h - 0.09, sg * 0.12),
                point(s - 0.091, h - 0.19, sg * 0.045),
                point(0.14, 0.72, sg * 0.047),
            ],
            0.0036,
            "Control rubber",
            g,
            7,
            4,
        )
        if sg == 1:
            model.ball(housing + point(-0.015, 0.032, -0.024), [0.018, 0.022, 0.018], "Injection trim", g)
    return point(s, h, w)


def dash(model, s, h, w, g=FORK):
    """Mount the bezelled full-colour road instrument panel on the fixed front fairing."""
    normal = unit_vector(point(0.62, 0.78))
    across = np.array([1.0, 0.0, 0.0])
    p = point(s, h)
    model.beveled_plate(p, normal, across, w, 0.041, "Dashboard housing", g, 24, 3.7, 0.013)
    model.beveled_plate(
        p + normal * 0.004, normal, across, w * 0.92, 0.033, "Display glass", g, 24, 3.5, 0.002
    )
    v = np.cross(normal, across)
    screen = p + normal * 0.0068
    ux = across * (w * 0.87)
    vy = v * 0.029
    model.add(
        g,
        "Road TFT display",
        [screen - ux - vy, screen + ux - vy, screen + ux + vy, screen - ux + vy],
        [(0, 1, 2), (0, 2, 3)],
        outside=normal,
        uv=[(0, 1), (1, 1), (1, 0), (0, 0)],
    )
    for i in range(4):
        center = p + normal * 0.007 + across * (w * 0.64 - i * 0.005) + v * 0.015
        model.beveled_plate(
            center, normal, across, 0.0018, 0.0012, "Position cool LED", g, 8, power=2.0, depth=0.0003
        )


def plate(model, s, h):
    """Build the street-legal bracket, plate border and printed plate."""
    normal = unit_vector(point(0.96, 0.14))
    right = np.array([1.0, 0.0, 0.0])
    p = point(s, h)
    model.beveled_plate(p, normal, right, 0.078, 0.034, "Dashboard housing", BODY, 24, 4.3, 0.003)
    model.beveled_plate(
        p + normal * 0.0015, normal, right, 0.073, 0.029, "Plate yellow", BODY, 24, 4.2, 0.001
    )
    model.decal(p + normal * 0.0028, right, np.cross(normal, right), 0.123, 0.033, "plate")
