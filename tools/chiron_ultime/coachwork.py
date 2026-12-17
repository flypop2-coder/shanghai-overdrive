"""Reference-aligned Chiron bodywork, livery, cabin and operating assemblies."""

from dataclasses import replace
from math import pi, sin, cos
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from .gltf import Asset, Prim, Output, component_labels, putmat
from .details import add_super_sport_details


def unit(a):
    return a / np.linalg.norm(a)


def center(p):
    return (p.max(0) + p.min(0)) * 0.5


def short(p):
    return p.name.split("/")[-2]


def prepare(work):
    a = Asset(work / "digious-opt.glb")
    mats = a.j["materials"]
    tir = [p for p in a.prims if mats[p.material]["name"] == "tyre.004"]
    f1, f2 = [center(p.pos) for p in tir if short(p) != "Cube.039"]
    lr = f2 - f1
    lr[1] = 0
    lr = unit(lr)
    if lr[0] < 0:
        lr *= -1
    # Exterior assembly is pitched & rolled by the original artist. Build an
    # orthonormal basis from all four wheel centers, correcting the parked stance.
    rear = tir[0].pos
    if short(tir[0]) != "Cube.039":
        rear = next(p.pos for p in tir if short(p) == "Cube.039")
    mid = center(rear)
    r1, r2 = [center(rear[m]) for m in ((rear - mid) @ lr < 0, (rear - mid) @ lr > 0)]
    f0 = (f1 + f2) / 2
    r0 = (r1 + r2) / 2
    down = unit(np.cross((f2 - f1) if f2[0] > f1[0] else (f1 - f2), f0 - r0))
    up = -down if down[1] < 0 else down
    left = unit(np.cross(f0 - r0, up))
    back = unit(np.cross(left, up))
    basis = np.array([left, up, back]).T

    def raw(v):
        return (v - f0) @ basis

    actual = [
        p
        for p in a.prims
        if short(p) == "Plane.028"
        and mats[p.material]["name"]
        in (
            "BLUE.002",
            "NAVY",
            "Mirrors",
            "silver_door_strip.004",
            "black_strip.004",
            "WHEEL_CURB.004",
        )
    ]
    skin = raw(np.vstack([p.pos for p in actual]))
    rear_z = raw(r0)[2]
    zmin, zmax = skin[:, 2].min(), skin[:, 2].max()
    # Wheels/shell should share the physical tyre diameter and remain circular.
    ratio = 2.711 / rear_z
    d = 0.98
    zpre = [zmin, -d, d, rear_z - d, rear_z + d, zmax]
    zpost = [
        -2.3655,
        -1.423 - d * ratio,
        -1.423 + d * ratio,
        1.288 - d * ratio,
        1.288 + d * ratio,
        2.3655,
    ]
    xratio = 1.0915 / max(abs(skin[:, 0].min()), skin[:, 0].max())
    ymax = skin[:, 1].max()
    yratio = (1.212 - 0.35) / ymax

    def transform(p):
        v = raw(p.pos)
        slopes = np.diff(zpost) / np.diff(zpre)
        which = np.clip(np.searchsorted(zpre[1:], v[:, 2]), 0, len(slopes) - 1)
        sz = slopes[which]
        z = np.asarray(zpost)[which] + (v[:, 2] - np.asarray(zpre)[which]) * sz
        pos = np.column_stack([v[:, 0] * xratio, 0.35 + v[:, 1] * yratio, z])
        n = None
        if p.normal is not None:
            n = (p.normal @ basis) / np.column_stack(
                [np.full(len(v), xratio), np.full(len(v), yratio), sz]
            )
            n /= np.maximum(1e-12, np.linalg.norm(n, axis=1, keepdims=True))
        return Prim(p.material, p.name, pos, n, p.faces, {})

    return transform


def srgb(vals):
    v = np.array(vals, dtype=float) / 255
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4).tolist()


def components(p):
    lab = component_labels(p.pos, p.faces)
    order = np.argsort(lab)
    _, count = np.unique(lab[order], return_counts=True)
    for ix in np.split(order, np.cumsum(count)[:-1]):
        f = p.faces[ix]
        v = p.pos[np.unique(f)]
        yield f, v.min(0), v.max(0)


class ChironModel:
    def __init__(self, work, packer, font_dir, earcut_uri):
        self.work = work
        self.packer = packer
        self.font_dir = font_dir
        self.earcut_uri = earcut_uri
        self.tr = prepare(work)
        self.high = Asset(work / "digious-high.glb")
        self.light = Asset(work / "digious-light.glb")
        self.old = Asset(work / "old.glb")
        self.materials = []
        self.out = Output("Vehicle", self.materials)
        self.meta = json.loads((work / "old.json").read_text())
        self.pivot = np.array(self.meta["driverCabin"]["pivot"])
        self.out.door_pivot = self.pivot
        self.hubs = {
            k: np.array(v)
            for k, v in {
                "FL": [-0.87, 0.3491, -1.423],
                "FR": [0.87, 0.3491, -1.423],
                "RL": [-0.832, 0.366, 1.288],
                "RR": [0.832, 0.366, 1.288],
            }.items()
        }
        self.metal = self.mat(
            "Polished aluminium jewellery", srgb([198, 207, 211]), 0.87, 0.19
        )
        self.navyW = self.mat(
            "Atlantic Blue forged front spokes", srgb([43, 59, 73]), 0.64, 0.255
        )
        self.blueW = self.mat(
            "French Racing Blue forged rear spokes", srgb([87, 153, 191]), 0.56, 0.255
        )
        self.pin = self.mat(
            "French Racing Blue pinstripe", srgb([108, 170, 199]), 0.61, 0.24
        )
        self.carb = self.mat(
            "Satin clear-coated carbon", srgb([32, 37, 40]), 0.24, 0.33
        )
        self.mesh = self.mat(
            "Anodised air duct honeycomb", srgb([53, 55, 57]), 0.46, 0.40
        )
        self.shadow = self.mat("Deep duct interior", srgb([24, 26, 28]), 0.10, 0.57)
        self.silver = self.mat(
            "Engine machined aluminium", srgb([171, 178, 180]), 0.68, 0.31
        )
        self.glass = self.mat(
            "Laminated glass", srgb([118, 151, 163]), 0.12, 0.104, 0.20
        )
        self.mirror = self.mat("Mirror silver", srgb([183, 196, 201]), 0.92, 0.077)
        self.head = self.mat(
            "Four-element headlight guides",
            srgb([198, 218, 231]),
            0.21,
            0.18,
            emit=[0.32, 0.39, 0.46],
        )
        self.headcase = self.mat(
            "Projector smoked lens", srgb([118, 143, 152]), 0.26, 0.12, 0.13
        )
        self.tail = self.mat(
            "Chiron continuous red light blade",
            srgb([168, 12, 18]),
            0.13,
            0.19,
            emit=[0.29, 0.002, 0.001],
        )
        self.badgered = self.mat("Bugatti oval enamel", srgb([162, 29, 31]), 0.35, 0.22)
        self.paint = []
        for sg, tag in [(-1, "left"), (1, "right")]:
            m = self.mat(
                "L’Ultime " + tag + " Atlantic Blue to French Racing Blue",
                [1, 1, 1],
                0.45,
                0.265,
            )
            self.pbrtex(
                m,
                self.painttex(sg < 0),
                "L’Ultime " + tag + " factory journey lettering",
            )
            self.paint.append(m)
        self.leather = self.mat(
            "Deep Blue semi-aniline leather", srgb([45, 56, 67]), 0.04, 0.56
        )
        self.seats = self.mat(
            "Blue carbon-fibre woven seat centres", srgb([73, 89, 97]), 0.08, 0.69
        )
        self.tire = self.mat(
            "Michelin Pilot Sport Cup 2 rubber", srgb([33, 34, 36]), 0.02, 0.80
        )
        self.rotor = self.mat("Carbon ceramic rotor", srgb([120, 122, 121]), 0.48, 0.52)
        # Cap face artwork is authored on a flat, solid enamel medallion.
        self.cap = self.mat("L’Ultime enamel wheel centres", [1, 1, 1], 0.42, 0.27)
        img = Image.new("RGB", (256, 256), (41, 54, 62))
        dr = ImageDraw.Draw(img)
        dr.ellipse((13, 13, 243, 243), outline=(107, 159, 179), width=6)
        dr.text(
            (126, 111),
            "EB",
            font=self.trim_fonts("Didot.ttc", 94),
            anchor="mm",
            fill=(192, 204, 205),
            stroke_width=1,
        )
        dr.text(
            (128, 180),
            "500",
            font=self.trim_fonts("SnellRoundhand.ttc", 43),
            anchor="mm",
            fill=(199, 212, 215),
        )
        self.pbrtex(self.cap, img, "500 EB enamel centre caps")

    def mat(self, name, col, m, r, alpha=1, emit=None):
        return putmat(self.materials, name, col, m, r, alpha, emit, True)

    def pbrtex(self, m, image, name):
        i = self.out.add_texture(image, name)
        self.materials[m]["pbrMetallicRoughness"]["baseColorTexture"] = {"index": i}

    def add(self, g, m, p, f):
        if not len(f):
            return
        move = (
            -self.pivot
            if g == "DriverDoor"
            else -self.hubs[g[:2]]
            if g[:2] in self.hubs
            else None
        )
        self.out.piece(g, m, p, f, move)

    def gen(self, g, m, v, f, uv=None, norm=None):
        if not len(f):
            return
        p = Prim(
            m,
            "crafted",
            np.array(v, float),
            norm,
            np.array(f, int),
            {"TEXCOORD_0": np.array(uv, float)} if uv is not None else {},
        )
        self.add(g, m, p, p.faces)

    def packed(self):
        stage = self.work / "stage.glb"
        target = self.work / "chiron.glb"
        b = self.out.build(
            self.hubs,
            {
                "license": "CC BY 4.0",
                "title": self.meta["vehicle"],
                "author": "Digious Solutions, syn and Shanghai Overdrive",
                "source": "https://sketchfab.com/3d-models/bugatti-chiron-2017-sports-car-3d-model-e32199afbe6b47ff98a695495e450bf8",
                "contributors": [
                    "Digious Solutions – Chiron 2017 exterior",
                    "syn – Chiron Sport interior",
                    "Shanghai Overdrive – Super Sport bodywork and L’Ultime details",
                ],
            },
        )
        Path(stage).write_bytes(bytes(b))

        subprocess.run(
            [self.packer, "-i", stage, "-o", target, "-noq", "-kn", "-km", "-ke"],
            check=True,
            stdout=subprocess.DEVNULL,
        )

    def trim_fonts(self, f, size):
        return ImageFont.truetype(str(self.font_dir / f), size)

    def painttex(self, left):
        w, h = 1536, 448
        xx = np.arange(w) / w
        rgb = np.array(
            [
                np.interp(xx, [0, 0.21, 0.37, 0.61, 0.79, 1], a)
                for a in (
                    [18, 24, 24, 37, 39, 42],
                    [32, 47, 64, 103, 128, 132],
                    [52, 73, 96, 147, 179, 185],
                )
            ]
        ).T
        img = Image.fromarray(np.tile(np.uint8(rgb)[None, :, :], (h, 1, 1)))
        dr = ImageDraw.Draw(img)
        # Paintwork tapers forward into a dense, hand-lettered band of the places
        # associated with the Chiron's development, launches and speed records.
        if not left:
            img = img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            dr = ImageDraw.Draw(img)
        records = [
            (0.215, 0.777, "Château Saint Jean", 15),
            (0.30, 0.742, "Genève", 18),
            (0.355, 0.762, "Paul Ricard", 20),
            (0.425, 0.758, "Molsheim", 28),
            (0.515, 0.776, "Monza", 18),
            (0.575, 0.746, "Cape Town", 19),
            (0.63, 0.764, "Goodwood", 17),
            (0.303, 0.650, "Ehra-Lessien", 18),
            (0.365, 0.661, "Grand Tour", 22),
            (0.455, 0.675, "Chantilly", 27),
            (0.548, 0.682, "Sicilia", 24),
            (0.616, 0.658, "Le Mans", 17),
            (0.327, 0.572, "Alsace", 19),
            (0.379, 0.592, "Wolfsburg", 20),
            (0.47, 0.577, "Circuit Paul Ricard", 22),
            (0.563, 0.57, "Pikes Peak", 20),
            (0.634, 0.578, "Monterey", 21),
            (0.337, 0.502, "Cape Town", 21),
            (0.415, 0.494, "Nürburgring", 21),
            (0.505, 0.486, "Molsheim", 24),
            (0.598, 0.473, "Bonneville", 20),
            (0.373, 0.410, "Château Saint Jean", 17),
            (0.50, 0.408, "Genève", 23),
            (0.58, 0.40, "Le Mans", 19),
            (0.407, 0.334, "Grand Prix", 20),
            (0.50, 0.339, "Courchevel", 18),
            (0.58, 0.333, "Ehra-Lessien", 16),
        ]
        for i, (x, y, txt, size) in enumerate(records):
            # Each painted signature follows the direction of the corresponding panel.
            font = self.trim_fonts("SnellRoundhand.ttc", size)
            px = (
                int(x * w) if left else int((1 - x) * w - dr.textlength(txt, font=font))
            )
            dr.text(
                (px, (1 - y / 1.212) * h),
                txt,
                font=font,
                fill=(55 + i % 4 * 6, 103 + i % 3 * 7, 128 + i % 4 * 7),
                anchor="lm",
            )
        return img


def assemble(car):
    holes = [
        (sg * (0.732 + row * 0.058), -1.595 + col * 0.079 + row * 0.016)
        for sg in (-1, 1)
        for row in range(3)
        for col in range(3)
    ]

    def cutplanes(p, faces, planes):
        # Keep indices and original smooth normals on unbroken panels.
        data = np.column_stack([p.pos, p.normal, *p.attrs.values()])
        tri = p.pos[faces]
        signed = np.stack([tri @ v[:3] + v[3] for v in planes], axis=-1)
        outside = np.any(signed.max(1) < -1e-8, axis=1)
        inside = np.all(signed.min(1) >= -1e-8, axis=1)
        remain = faces[outside]
        full = faces[inside & ~outside]
        done = [[], []]
        for f in faces[~outside & ~inside]:
            poly = data[f]
            for n in planes:
                d = poly[:, :3] @ n[:3] + n[3]
                if d.min() >= -1e-8:
                    continue
                if d.max() <= 1e-8:
                    for k in range(1, len(poly) - 1):
                        done[0] += [poly[0], poly[k], poly[k + 1]]
                    poly = []
                    break
                inn = []
                ext = []
                for j, b in enumerate(poly):
                    aa = poly[j - 1]
                    v = d[j - 1]
                    w = d[j]
                    if (v > 0) != (w > 0):
                        m = aa + (b - aa) * v / (v - w)
                        inn.append(m)
                        ext.append(m)
                    (inn if w >= 0 else ext).append(b)
                for k in range(1, len(ext) - 1):
                    done[0] += [ext[0], ext[k], ext[k + 1]]
                if len(inn) < 3:
                    poly = []
                    break
                poly = np.array(inn)
            for k in range(1, len(poly) - 1):
                done[1] += [poly[0], poly[k], poly[k + 1]]

        def derived(a):
            a = np.array(a)
            attrs = {}
            i = 6
            for k, v in p.attrs.items():
                width = v.shape[1]
                attrs[k] = a[:, i : i + width]
                i += width
            n = a[:, 3:6].copy()
            n /= np.maximum(1e-12, np.linalg.norm(n, axis=1, keepdims=True))
            return Prim(
                p.material,
                "partition",
                a[:, :3],
                n,
                np.arange(len(a)).reshape(-1, 3),
                attrs,
            )

        return [
            [(p, f)] + ([(cv, cv.faces)] if a and (cv := derived(a)) else [])
            for f, a in zip([remain, full], done)
        ]

    def paint_sides(p, f, grp):
        if not len(f):
            return
        c = p.pos[f].mean(1)
        x, y, z = c.T
        ax = np.abs(x)
        aero = (
            ((z > 1.82 + 0.17 * (1 - np.minimum(1, ax))) & (y < 0.652 - 0.025 * ax))
            | ((z < -1.76) & (y < 0.202 + 0.015 * ax))
            | ((ax > 0.74) & (y < 0.240) & (z > -0.99) & (z < 1.68))
        )
        car.add(grp, car.carb, p, f[aero])
        f = f[~aero]
        if not len(f):
            return
        for i, mask in enumerate(
            (p.pos[f][:, :, 0].mean(1) < 0, p.pos[f][:, :, 0].mean(1) >= 0)
        ):
            if not mask.any():
                continue
            uv = np.column_stack(
                [(p.pos[:, 2] + 2.3655) / 4.731, 1 - p.pos[:, 1] / 1.212]
            )
            if i == 1:
                uv[:, 0] = 1 - uv[:, 0]
            p2 = replace(p, attrs={"TEXCOORD_0": uv})
            car.add(grp, car.paint[i], p2, f[mask])

    # Shell partition follows the sewn outer panel. The windshield quarter-light
    # and the stationary roof rail are separate mesh islands in the exterior.
    outline = [
        (-0.999, 0.735),
        (-0.832, 0.302),
        (-0.735, 0.240),
        (-0.04, 0.23),
        (0.251, 0.372),
        (0.345, 0.602),
        (0.335, 0.868),
        (-0.70, 0.884),
    ]
    doorplanes = [np.array([-1, 0, 0, -0.66])]
    for (z, y), (ze, ye) in zip(outline, outline[1:] + outline[:1]):
        doorplanes.append(
            np.array([0, ze - z, -(ye - y), -(ze - z) * y + (ye - y) * z])
        )

    def separate(p, faces, m):
        if not len(faces):
            return
        for i, entries in enumerate(cutplanes(p, faces, doorplanes)):
            group = ["Body", "DriverDoor"][i]
            for pp, f in entries:
                if m == "paint":
                    paint_sides(pp, f, group)
                else:
                    car.add(group, m, pp, f)

    def radial_cut(p):
        tri = p.pos[p.faces]
        low = tri.min(1)
        hi = tri.max(1)
        used = np.zeros(len(tri), bool)
        spares = []
        for x, z in holes:
            r = 0.021
            test = (
                (hi[:, 0] > x - r)
                & (low[:, 0] < x + r)
                & (hi[:, 2] > z - r)
                & (low[:, 2] < z + r)
                & (hi[:, 1] > 0.68)
            )
            if not test.any():
                continue
            planes = [np.array([0, 1, 0, -0.68])]
            for theta in np.arange(16) * 2 * pi / 16:
                u, v = cos(theta), sin(theta)
                planes.append(np.array([-u, 0, -v, r + u * x + v * z]))
            sliced = cutplanes(p, p.faces[test & ~used], planes)[0]
            spares += sliced
            used |= test
        return [(p, p.faces[~used])] + spares

    tops = []

    def retain(p, ma, ob, lowquality):
        if (
            ob in ("Cube.039", "Cube.046", "Cube.048", "Cylinder.027", "Plane.013")
            or "Studio_Lights" in ma
            or ma == "material"
            or ma in ["Root", "exhaust"]
        ):
            return
        if ob in ("Cylinder.033", "Cylinder.034"):
            return  # dedicated Super Sport spoiler below
        if ob in [
            "Plane.014",
            "Icosphere",
            "Icosphere.001",
            "Cube.029",
            "Cube.028",
            "Cube.027",
        ]:
            return
        if ma == "black":
            return  # removed studio dark shell seen in topology as deformed casting backing
        if (ma in ["GRILL.004", "red_glass", "breaks", "silver_trim"]) != lowquality:
            return
        p = car.tr(p)
        f = p.faces
        if ob == "Plane.028":
            ctr = p.pos[f].mean(1)
            ax = np.abs(ctr[:, 0])
            yy = ctr[:, 1]
            zz = ctr[:, 2]
            replace_tail = (
                (ax < 0.965)
                & (yy < 0.66)
                & (zz > 1.91 + 0.14 * (1 - np.minimum(1, ax) ** 2))
                & ((ax < 0.59) | (p.normal[f].mean(1)[:, 2] > 0.40))
            )
            f = f[~replace_tail]
        if ob == "Plane.028":
            if ma in ["BLUE.002", "NAVY"]:
                # Mirror nacelles and their bases pivot with the door. The detachable side
                # windows have their own welded components and never carry the windshield.
                tri = p.pos[f]
                mir = (
                    (tri[:, :, 0].max(1) < -0.865)
                    & (tri[:, :, 2].min(1) > -0.875)
                    & (tri[:, :, 2].max(1) < -0.69)
                    & (tri[:, :, 1].min(1) > 0.85)
                )
                paint_sides(p, f[mir], "DriverDoor")
                if ma == "BLUE.002":
                    tops.append(p)
                    for pp, ff in radial_cut(replace(p, faces=f[~mir])):
                        separate(pp, ff, "paint")
                else:
                    separate(p, f[~mir], "paint")
            elif ma == "front_window.004":
                for ff, lo, hi in components(p):
                    car.add(
                        "DriverDoor" if hi[0] < -0.40 and hi[2] > 0.1 else "Body",
                        car.glass,
                        p,
                        ff,
                    )
            elif ma == "Mirrors":
                for ff, lo, hi in components(p):
                    car.add("DriverDoor" if hi[0] < 0 else "Body", car.mirror, p, ff)
            elif ma == "black_strip.004":
                for ff, lo, hi in components(p):
                    car.add("DriverDoor" if hi[0] < 0 else "Body", car.carb, p, ff)
            elif ma == "silver_door_strip.004":
                c = p.pos[f].mean(1)
                dark = (np.abs(c[:, 0]) > 0.5) & (c[:, 1] > 0.35)
                car.add("Body", car.carb, p, f[dark])
                car.add("Body", car.navyW, p, f[~dark])
            else:
                car.add(
                    "Body",
                    car.carb
                    if ma not in ["black_vent.004", "black_side_vent"]
                    else car.shadow,
                    p,
                    f,
                )
            return
        mp = {
            "GRILL.004": car.mesh,
            "glass_front.004": car.headcase,
            "reflective_coat.004": car.silver,
            "Trim.004": car.carb,
            "headlight_glass.004": car.headcase,
            "headlight_square.004": car.head,
            "silver_door_strip.004": car.metal,
            "ENGINE": car.leather,
            "red_glass": car.tail,
            "silver_trim": car.carb,
            "breaks": car.tail,
            "red.002": car.badgered,
        }
        if ma in mp:
            car.add("Body", car.navyW if ob == "Plane.026" else mp[ma], p, f)

    for a, loq in [(car.high, False), (car.light, True)]:
        for p in a.prims:
            retain(p, a.j["materials"][p.material]["name"], short(p), loq)
    # Populate the openable cockpit with the actual modelled controls, seat
    # bolsters, headrests and door cards, and retain the established player fit.
    cabin_parts = {
        (p.name.split("/")[-1], car.old.j["materials"][p.material]["name"]): p
        for p in car.old.prims
    }
    for i, group, source_material, material in [
        (0, "Body", "Satin blue carbon", car.carb),
        (3, "Body", "Machined aluminium", car.silver),
        (7, "Body", "Deep Blue leather", car.leather),
        (8, "Body", "Woven seat inserts", car.seats),
        (15, "DriverDoor", "Deep Blue leather", car.leather),
        (13, "DriverDoor", "Machined aluminium", car.metal),
    ]:
        p = cabin_parts[(group, source_material)]
        if i == 15:
            car.add("DriverDoor", material, p, p.faces)
            continue
        for f, lo, hi in components(p):
            c = (lo + hi) / 2
            if i == 13:
                if -0.845 < c[0] < -0.40:
                    car.add("DriverDoor", material, replace(p, attrs={}), f)
            elif i in (7, 8):
                if c[2] > -1.15 and hi[2] < 0.56 and c[1] > 0.23:
                    car.add("Body", material, replace(p, attrs={}), f)
            elif (
                max(abs(lo[0]), abs(hi[0])) < 0.845
                and lo[1] > 0.25
                and lo[2] > -1.39
                and hi[2] < 0.55
                and hi[1] < 1.17
            ):
                car.add("Body", material, replace(p, attrs={}), f)
    # Restore all four sculpted caliper castings. The wheel and disc spin together
    # while each caliper stays on its steering upright.
    for p in car.old.prims:
        if car.old.j["materials"][p.material]["name"] == "French Racing calipers":
            key = short(p)[-2:]
            car.add(key + "Brake", car.carb, replace(p, attrs={}), p.faces)

    add_super_sport_details(car, tops, holes)
    car.packed()
