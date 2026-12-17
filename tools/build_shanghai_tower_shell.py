"""Rebuild the Shanghai Tower envelope in survey metres using numpy, Pillow and shapely.

The footprint is OSM way 165792123, expressed in the game's east/south axes
relative to (121.5012688, 31.2355537). Gensler's design paper, figures 2–4,
gives the twist, taper and double enclosure. The exact crown cut and internal
floor setbacks are estimates from the mapped roof and project photography.
"""

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from build_lujiazui_finishes import BUILD, Writer, office_lights, pbr, register_tile

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "dist/assets/shanghai/shanghai-tower.glb"
SLUG = "shanghai-tower"
PAPER = "https://www.gensler.com/uploads/document/242/file/Shanghai_Tower_Facade_Design_Process_11_10_2011.pdf"
PHOTOS = "https://www.gensler.com/projects/shanghai-tower"
LIGHTING = "https://na.traxon-ecue.com/project/shanghai-tower/"
OSM = "https://www.openstreetmap.org/way/165792123"
MEDIA = "https://www.deyicc.com/shdb/259.html"
CROWN_HEIGHT_M = 49.4
# Start at the V strike: the surveyed re-entrant lip is the media-light spine.
FOOT = np.array(
    [
        [-40.2, 32.7],
        [-28.2, 37.1],
        [-10.7, 40.6],
        [5.2, 40.4],
        [12.3, 39.4],
        [19.1, 37.9],
        [31.7, 34.5],
        [38.5, 31.2],
        [45.2, 27.9],
        [49.1, 23.2],
        [51.1, 17.2],
        [50.2, 12.3],
        [49.2, 7.3],
        [47, 3.2],
        [43.7, -2.7],
        [37.1, -14.9],
        [28.8, -30.1],
        [19.1, -42.5],
        [12.2, -50.9],
        [5.9, -55.1],
        [-0.6, -53.1],
        [-3.1, -51.3],
        [-8.1, -47.8],
        [-21.1, -36.9],
        [-39.1, -16],
        [-44.6, -6.4],
        [-51.5, 6],
        [-48.4, 13.5],
        [-44.4, 23.2],
        [-37.8, 25.5],
    ]
)


def perimeter():
    dense = []
    for i, a in enumerate(FOOT):
        b = FOOT[(i + 1) % len(FOOT)]
        unit = lambda x: x / np.linalg.norm(x)
        # Keep the two inside corners of the folded glazing crisp.
        t = (
            unit(b - FOOT[i - 1])
            * np.linalg.norm(b - a)
            * (0.12 if i in (0, 28, 29) else 1)
        )
        v = (
            unit(FOOT[(i + 2) % len(FOOT)] - a)
            * np.linalg.norm(b - a)
            * (0.12 if (i + 1) % len(FOOT) in (0, 28, 29) else 1)
        )
        for f in np.arange(12) / 12:
            dense.append(
                (2 * f**3 - 3 * f * f + 1) * a
                + (f**3 - 2 * f * f + f) * t
                + (-2 * f**3 + 3 * f * f) * b
                + (f**3 - f * f) * v
            )
    poly = np.vstack((dense, dense[0]))
    length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(poly, axis=0), axis=1))]
    return poly, length / length[-1]


PROFILE, STATIONS = perimeter()


def skin(u, y, offset=0):
    u, y = np.broadcast_arrays(np.asarray(u), np.asarray(y))
    x, z = [np.interp(u % 1, STATIONS, p) for p in PROFILE.T]
    f = np.clip((y - 45) / 560, 0, 1)
    angle = f * math.radians(120)
    scale = 0.979 * 0.5586**f + 0.021 * np.clip(1 - y / 45, 0, 1)
    adjusted = scale + offset / np.hypot(x, z)
    return np.stack(
        (
            (x * np.cos(angle) - z * np.sin(angle)) * adjusted,
            y,
            (x * np.sin(angle) + z * np.cos(angle)) * adjusted,
        ),
        axis=-1,
    )


def crown_top(u):
    # The folded end rises on the river-facing side. The opposite free edge
    # descends towards the southeast. The short return closes the V notch.
    return np.interp(
        u,
        [0, 0.045, 0.16, 0.30, 0.45, 0.64, 0.83, 0.94, 0.975, 1],
        [632, 631.3, 627.5, 619, 611, 603, 597.5, 594.5, 593.3, 632],
    )


def crown_campaigns():
    """Three original masks in one texture. All strokes are drawn in screen space."""
    size = (1024, 512)
    artwork = [Image.new("L", size) for _ in range(3)]

    def stroke(channel, bounds, path, width):
        left, top, right, bottom = bounds
        points = [
            (round((left + (right - left) * x) * size[0]),
             round((top + (bottom - top) * y) * size[1]))
            for x, y in path
        ]
        ImageDraw.Draw(artwork[channel]).line(points, fill=255, width=width, joint="curve")

    # 上海, hand lettered with open counters for the several metres between
    # a stroke and the next in the low-resolution physical dot array.
    first = (0.17, 0.22, 0.45, 0.78)
    second = (0.49, 0.22, 0.82, 0.78)
    for path in [
        [(0.49, 0.01), (0.49, 0.89)],
        [(0.49, 0.40), (0.87, 0.40)],
        [(0.05, 0.91), (0.96, 0.91)],
    ]:
        stroke(0, first, path, 23)
    for path in [
        [(0.075, 0.11), (0.19, 0.20)],
        [(0.04, 0.39), (0.155, 0.47)],
        [(0.07, 0.89), (0.21, 0.64)],
        [(0.48, 0.01), (0.40, 0.16), (0.30, 0.28)],
        [(0.42, 0.15), (0.93, 0.15)],
        [(0.46, 0.34), (0.35, 0.77), (0.92, 0.77)],
        [(0.44, 0.33), (0.85, 0.33), (0.80, 0.84), (0.76, 0.95), (0.64, 0.93)],
        [(0.25, 0.55), (0.99, 0.55)],
        [(0.56, 0.395), (0.66, 0.47)],
        [(0.535, 0.605), (0.635, 0.68)],
    ]:
        stroke(0, second, path, 15)

    # Condensed numerals mark the architectural height, with curved shoulders
    # and open terminals that remain distinct from a seven-segment readout.
    glyphs = [
        [(0.89, 0.11), (0.71, 0.05), (0.45, 0.06), (0.27, 0.15),
         (0.13, 0.36), (0.09, 0.62), (0.14, 0.83), (0.33, 0.95), (0.61, 0.96),
         (0.82, 0.87), (0.90, 0.70), (0.84, 0.55), (0.67, 0.44),
         (0.41, 0.43), (0.14, 0.55)],
        [(0.09, 0.12), (0.33, 0.05), (0.66, 0.05), (0.84, 0.13),
         (0.89, 0.27), (0.82, 0.39), (0.63, 0.49), (0.38, 0.49)],
        [(0.51, 0.49), (0.73, 0.52), (0.87, 0.63), (0.89, 0.79),
         (0.77, 0.90), (0.56, 0.96), (0.29, 0.95), (0.07, 0.87)],
        [(0.09, 0.18), (0.27, 0.07), (0.50, 0.04), (0.74, 0.07),
         (0.87, 0.19), (0.89, 0.34), (0.80, 0.48), (0.15, 0.88),
         (0.11, 0.94), (0.91, 0.94)],
    ]
    for left, path in zip([0.18, 0.405, 0.405, 0.63], glyphs):
        stroke(1, (left, 0.19, left + 0.19, 0.77), path, 27)

    # Side view of a Shanghai white magnolia: broad, round-tipped tepals
    # enclose a cup. Luminance separates their overlapping surfaces.
    def petal(start, curves, tone):
        shape = [np.array(start)]
        for c1, c2, end in curves:
            a = shape[-1]
            b, c, d = map(np.asarray, (c1, c2, end))
            for t in np.linspace(0, 1, 29)[1:]:
                shape.append((1-t)**3*a + 3*t*(1-t)**2*b + 3*t*t*(1-t)*c + t**3*d)
        ImageDraw.Draw(artwork[2]).polygon([tuple(p * size) for p in shape], fill=tone)

    stroke(2, (0, 0, 1, 1), [(.579,.91),(.536,.84),(.506,.763),(.491,.671)], 11)
    petal((.488,.69), [((.404,.57),(.386,.31),(.408,.183)), ((.43,.077),(.493,.12),(.511,.245)), ((.544,.44),(.524,.62),(.488,.69))], 154)
    petal((.505,.69), [((.484,.49),(.496,.24),(.563,.138)), ((.61,.072),(.634,.166),(.621,.31)), ((.603,.47),(.573,.599),(.505,.69))], 197)
    petal((.501,.715), [((.553,.554),(.613,.364),(.683,.288)), ((.741,.239),(.738,.337),(.687,.473)), ((.63,.615),(.572,.70),(.501,.715))], 177)
    petal((.51,.755), [((.439,.724),(.385,.63),(.337,.487)), ((.298,.368),(.272,.315),(.294,.289)), ((.337,.244),(.416,.313),(.459,.425)), ((.498,.527),(.521,.665),(.51,.755))], 249)
    petal((.511,.765), [((.572,.744),(.620,.697),(.648,.612)), ((.681,.516),(.69,.441),(.735,.416)), ((.688,.383),(.617,.413),(.568,.493)), ((.514,.582),(.50,.700),(.511,.765))], 237)
    petal((.510,.748), [((.472,.675),(.449,.552),(.454,.464)), ((.45,.367),(.419,.314),(.429,.30)), ((.494,.302),(.553,.376),(.563,.475)), ((.575,.590),(.548,.698),(.510,.748))], 218)

    return Image.merge("RGB", artwork).resize((512, 256), Image.Resampling.LANCZOS)


def interior_finish(w):
    conf = BUILD[SLUG]
    office = pbr("Occupied offices, sky gardens and hotel behind the outer wall",
                 SLUG, "inner-glass", depth=0.49, photoEstimated=True)
    register_tile(w, office, "sh", conf["color"], (conf["cols"]/4, conf["floors"]/4), .86)
    # Keep the ordinary tenant pattern. Place the Shanghai lobbies and hotel
    # in their own documented zones in the same texture as those suites.
    base, occupied = office_lights(dict(conf, style="office"), inner=True)
    atlas = np.array(base)
    h, width = atlas.shape[:2]
    u = (np.arange(width) + .5) / width
    height = (1 - (np.arange(h) + .5) / h) * 632
    pane = np.minimum((u*conf["cols"]) % 1, 1-(u*conf["cols"]) % 1)
    aperture = (.18+.82*np.clip((pane-.035)/.15, 0, 1))[None, :]

    def room(level, depth, centre, breadth, colour, hotel=False):
        rows = np.flatnonzero((height >= level) & (height <= level+depth))
        a = (u-centre+.5) % 1 - .5
        arc = np.clip((breadth/2 - np.abs(a)) * 650, 0, 1)[None, :]
        z = ((height[rows] - level) / depth)[:, None]
        if hotel:
            # A warm bedside lamp beside a curtained floor-to-ceiling bay.
            drape = .57+.43*np.exp(-((a-breadth*.10)/(breadth*.25))**2)
            light = (.61+.36*np.exp(-((z-.48)/.29)**2))*drape
        else:
            # Light on the back wall, soffit and stone parapet of the atrium.
            light = .69+.28*np.exp(-((z-.77)/.17)**2)+.14*np.exp(-((z-.16)/.10)**2)
        patch = np.minimum(255, (arc*light*aperture)[:, :, None]*colour).astype("uint8")
        atlas[rows] = np.maximum(atlas[rows], patch)

    # Three sky gardens occupy the broad spaces between the two walls. Draw
    # partial arcs aligned with each rotating lobe, keeping the corners dark.
    for level, depth, breadth, colour in [
        (102, 7.4, .15, [229,209,166]), (173, 7.0, .13, [214,199,161]),
        (239, 8.3, .17, [232,223,192]), (316, 8.1, .15, [253,203,138]),
        (469, 8.7, .14, [255,205,142]),
    ]:
        corners = skin(STATIONS[np.array([0,10,19])*12], level)
        for i, (x, _, z) in enumerate(corners):
            centre = (-math.atan2(z,x)/math.tau) % 1
            room(level, depth, centre, breadth, np.asarray(colour)*[1,.86,.93][i])

    rng = np.random.default_rng(8610198)
    for floor in range(86, 99):
        count = 13 if floor < 95 else 12
        for suite in range(count):
            if rng.random() < .66:
                continue
            centre = (suite+.5)/count + .009*math.sin(floor*.51)
            warmth = rng.uniform(.80,1.0)*np.array([255,197,128])
            room(399+(floor-86)*4.57, 3.65, centre, rng.uniform(.027,.049), warmth, hotel=True)
    office["emissiveTexture"] = w.tex(w.texture("Inner glazing, sky lobby and hotel lights",
                                                Image.fromarray(atlas), quality=92))
    office["emissiveFactor"] = [.95,.93,.89]
    office["extras"]["lujiazui"].update(occupiedBayFraction=occupied, skyLobbyFloors=[22,37,52,68,101],
                                        guestRoomFloors=[86,98])
    return office


def make_materials(w):
    office = interior_finish(w)
    glass = pbr(
        "Laminated low-iron exterior glazing",
        SLUG,
        "outer-glass",
        frontGlassAlpha=0.53,
        metal=0.47,
        rough=0.19,
    )
    glass.update(alphaMode="BLEND")
    glass["pbrMetallicRoughness"]["baseColorFactor"][3] = 0.53
    # A low-contrast unitized four-bay module. Mipmaps average the thin
    # horizontal gaskets at long distance while keeping the silver reflection.
    yy, xx = np.mgrid[:256, :256]
    u = xx / 64
    v = yy / 64
    edge = lambda t: np.abs((t + 0.5) % 1 - 0.5)
    seams = (
        np.exp(-((edge(u) / 0.023) ** 2)) * 0.11
        + np.exp(-((edge(v) / 0.018) ** 2)) * 0.09
    )
    bow = 0.018 * np.sin(u * math.tau + 0.13) * np.cos(v * math.tau)
    c = np.array([159, 176, 183])[None, None, :] * (1 - seams + bow)[:, :, None]
    tile = w.texture(
        "Outer low-e pane and structural silicone",
        Image.fromarray(c.astype("uint8")),
        quality=96,
    )
    glass["pbrMetallicRoughness"]["baseColorTexture"] = w.tex(tile, (36, 34))
    # Small deflections of the insulating pane bend the reflected sky across
    # each bay. Their normals average down into the curved facade at distance.
    nx = .024*np.sin(u*math.tau)*np.sin(v*math.pi)**2
    ny = .015*np.sin(v*math.tau)*np.sin(u*math.pi)**2
    normal = np.stack((nx,ny,np.sqrt(1-nx*nx-ny*ny)), axis=-1)
    normal_tile = w.texture("Outer insulated pane optical deflection",
                            Image.fromarray(np.rint((normal+1)*127.5).astype("uint8")), "PNG")
    glass["normalTexture"] = dict(w.tex(normal_tile, (36, 34)), scale=.78)
    glass["doubleSided"] = False
    crown = json.loads(json.dumps(glass))
    crown["name"] = "Zone nine glazed windscreen with addressable media dots"
    crown["extras"]["lujiazui"].update(role="crown-media", programmeMasks="Shanghai / 632 / magnolia")
    crown["emissiveTexture"] = w.tex(w.texture("Crown video artwork (three original masks)",
                                                crown_campaigns(), "PNG"), uv=1)
    crown["emissiveFactor"] = [0, 0, 0]
    led = pbr(
        "Recessed RGBAW tube bank along the V strike",
        SLUG,
        "spiral-light",
        color0=(123, 136, 142),
        metal=0.63,
        rough=0.35,
        emit=(0.025, 0.036, 0.044),
    )
    mullion = pbr(
        "Inside crown wind-screen struts and rim",
        SLUG,
        "crown-frame",
        color0=(108, 128, 134),
        metal=0.59,
        rough=0.42,
    )
    mech = pbr(
        "Set-back mechanical and observation floors",
        SLUG,
        "service-floor",
        color0=(76, 92, 104),
        metal=0.35,
        rough=0.51,
    )
    reveal = pbr(
        "Silver-backed folded glazing at the V strike",
        SLUG,
        "fold-glass",
        color0=(104, 135, 157),
        metal=0.62,
        rough=0.23,
    )
    # The three adjoining faces share the same survey UV. The video crosses
    # the lip of the folded glazing at a constant physical width as it tapers.
    for m in (led, reveal):
        m["pbrMetallicRoughness"]["baseColorTexture"] = w.tex(tile, (36, 34))
    return [glass, office, led, crown, mullion, mech, reveal]


class Tower:
    def __init__(self):
        self.w = Writer(
            {
                "asset": {
                    "version": "2.0",
                    "generator": "Shanghai Overdrive / Shanghai Tower shell survey",
                },
                "scene": 0,
                "scenes": [{"nodes": [0]}],
                "nodes": [{"name": SLUG, "mesh": 0}],
                "meshes": [{"name": "Shanghai Tower"}],
            }
        )
        self.w.doc["materials"] = make_materials(self.w)
        self.parts = [[] for _ in self.w.doc["materials"]]

    def grid(self, material, verts, uv):
        v = np.array(verts)
        h, n, _ = v.shape
        indices = np.arange(h * n).reshape(h, n)
        a, b, c, d = (
            s.ravel()
            for s in (
                indices[:-1, :-1],
                indices[:-1, 1:],
                indices[1:, 1:],
                indices[1:, :-1],
            )
        )
        tris = np.stack((a, b, c, a, c, d), axis=1).reshape(-1, 3)
        self.parts[material].append((v.reshape(-1, 3), uv.reshape(-1, 2), tris))

    def shell(self, us, bottom, top, rows, material, offset=0):
        u, f = np.meshgrid(us, np.linspace(0, 1, rows))
        y = bottom + f * (top - bottom)
        verts = skin(u, y, offset)
        self.grid(material, verts, np.stack((u, 1 - y / 632), axis=-1))

    def inner(self, low, high, radius, material):
        u, y = np.meshgrid(np.linspace(0, 1, 81), [low, high])
        angle = -math.tau * u
        self.grid(
            material,
            np.stack((np.cos(angle) * radius, y, np.sin(angle) * radius), axis=-1),
            np.stack((u, 1 - y / 632), axis=-1),
        )

    def build(self):
        # Sample the return profile itself as well as the rest of each unitized
        # elevation. Keeping the same stations from foot to tip prevents cracks.
        us = np.unique(
            np.round(np.r_[np.linspace(0, 1, 161), STATIONS[::12], 0.975], 10)
        )
        top = crown_top(us)
        # Gensler calls this asymmetric notch the V strike. The opaque tube
        # housing is bounded by two hard glass folds, not a rounded curtain-wall
        # continuation across the notch. Splitting the primitives gives each
        # return its own surface normal in the near and distant silhouettes.
        fold = np.searchsorted(us, round(STATIONS[-13], 10))
        # The media operator quotes 49.4 m of developed screen height. Mount
        # the last rows down the sloped windscreen, following its free edge.
        media_sill = top - CROWN_HEIGHT_M
        self.shell(us[: fold + 1], 0, media_sill[: fold + 1], 109, 0)
        self.shell(us[fold:], 0, media_sill[fold:], 109, 6)
        for u in [STATIONS[-13], 0.998]:
            uu = np.array([u, u + 0.0015])
            self.shell(uu, 0.3, crown_top(uu) - CROWN_HEIGHT_M, 109, 4, 0.11)
        self.shell(us, media_sill, top, 13, 3)
        self.shell(us, top - 0.40, top, 2, 4, 0.025)
        # The city-scale visible light is a narrow strip of tubes on the single
        # return immediately beside the notch. Its profile follows the twist.
        tube_us = np.linspace(0.981, 0.995, 6)
        self.shell(tube_us, 4, crown_top(tube_us) - CROWN_HEIGHT_M, 113, 2, 0.20)
        for u in np.linspace(0, 1, 49, endpoint=False):
            uu = np.array([u, u + 0.0018])
            self.shell(uu, 587.4, crown_top(uu) - 0.25, 6, 4, -0.68)
        for i, (lo, hi, r) in enumerate(
            [
                (0, 91, 33.9),
                (91, 172, 31.9),
                (172, 251, 29.7),
                (251, 327, 27.7),
                (327, 400, 25.8),
                (400, 471, 24.0),
                (471, 536, 22.4),
                (536, 583.4, 20.6),
                (583.4, 588.0, 18.2),
            ]
        ):
            band = 0 if i == 0 else 1.75
            if band:
                self.inner(lo, lo + band, r - 0.35, 5)
            self.inner(lo + band, hi, r, 1)
        # Mechanical roof is recessed below the rising and falling wind screen.
        u, v = np.meshgrid(np.linspace(0, 1, 81), [0.001, 1])
        r = v * 18.2
        self.grid(
            5,
            np.stack(
                (np.cos(-u * math.tau) * r, v * 0 + 588, np.sin(-u * math.tau) * r),
                axis=-1,
            ),
            np.stack((u, v), axis=-1),
        )
        return self.finish()

    def finish(self):
        for mid, parts in enumerate(self.parts):
            pos = np.vstack([a for a, _, _ in parts])
            uv = np.vstack([b for _, b, _ in parts])
            indices = []
            start = 0
            for v, _, i in parts:
                indices.append(i + start)
                start += len(v)
            idx = np.vstack(indices)
            tri = pos[idx]
            fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
            # The shell's clockwise perimeter and upward station order generate
            # outward faces. The recessed roof's triangle normals point up.
            roof = (
                np.all(np.isclose(tri[:, :, 1], 588), axis=1) & (fn[:, 1] < 0)
                if mid == 5
                else np.zeros(len(tri), bool)
            )
            idx[roof] = idx[roof, ::-1]
            fn[roof] *= -1
            norm = np.zeros_like(pos)
            for k in range(3):
                np.add.at(norm, idx[:, k], fn)
            # Smooth duplicated texture seam vertices without averaging normals
            # between independent mesh parts or materials at unequal positions.
            _, rev = np.unique(np.round(pos, 5), axis=0, return_inverse=True)
            shared = np.zeros((int(max(rev)) + 1, 3))
            np.add.at(shared, rev, norm)
            norm = shared[rev]
            norm /= np.maximum(np.linalg.norm(norm, axis=1, keepdims=True), 1e-10)
            w = self.w
            attrs = {
                "POSITION": w.field(pos.astype("<f4"), "position"),
                "NORMAL": w.field(np.rint(norm * 32767).astype("<i2"), "normal"),
                "TEXCOORD_0": w.field(
                    np.rint(np.clip(uv, 0, 1) * 65535).astype("<u2"), "UV"
                ),
            }
            if mid == 3:
                cap_uv = np.column_stack((uv[:, 0], (crown_top(uv[:, 0]) - pos[:, 1]) / CROWN_HEIGHT_M))
                attrs["TEXCOORD_1"] = w.field(np.rint(np.clip(cap_uv, 0, 1) * 65535).astype("<u2"), "UV")
            w.ext.add("KHR_mesh_quantization")
            w.doc["meshes"][0]["primitives"].append(
                {
                    "attributes": attrs,
                    "indices": w.field(idx.ravel().astype("<u2"), "indices"),
                    "material": mid,
                }
            )
        self.w.doc["asset"]["extras"] = {
            "title": "Shanghai Tower, Pudong",
            "geodeticOrigin": [121.5012688, 31.2355537],
            "heightMetres": 632,
            "facadeDesignControl": {
                "referenceLevel": 45,
                "upperLevel": 605,
                "upperScale": 0.5586,
                "turnDegrees": 120,
            },
            "attribution": "Shanghai Overdrive. Map registration and folded base plan © OpenStreetMap contributors (ODbL). Prior landmark adaptation Shanghai Tower by NanoRay (CC BY 4.0).",
            "referenceURLs": [
                PAPER,
                PHOTOS,
                LIGHTING,
                OSM,
                "https://www.openstreetmap.org/way/1573423826",
            ],
            "finishReferences": [
                {"credit": "Gensler, facade geometry and two glass enclosures", "url": PAPER},
                {"credit": "Gensler, finished tower photographs", "url": PHOTOS},
                {"credit": "Traxon e:cue, installed crown video dots and RGBAW media tubes", "url": LIGHTING},
                {"credit": "Advertising media inventory, Shanghai Tower screen dimensions and installation photo", "url": MEDIA},
                {"credit": "Shanghai Tower, sky lobbies and three sky gardens per level", "url": "https://www.shanghaitower.com/skylobby.html"},
                {"credit": "J Hotel, floor 101 lobby at 469 metres", "url": "https://www.jhotel-shanghai.com/en/shanghai-hotel-fine-dining/lobby-lounge/"},
                {"credit": "J Hotel, guestrooms and suites on levels 86–98", "url": "https://www.jhotel-shanghai.com/en/shanghai-luxury-hotel-rooms-and-suites/"},
                {"credit": "Lujiazui photographed from the Bund on June 21, 2024", "url": "https://commons.wikimedia.org/wiki/File:20240621_Lujiazui_seen_from_the_Bund.jpg"},
                {"credit": "Daytime skyline photographed from the Bund on April 17, 2026", "url": "https://commons.wikimedia.org/wiki/File:Pudong_Skyline_from_The_Bund_20260417.jpg"},
                {"credit": "Mapped footprint", "url": OSM},
                {"credit": "Mapped crown", "url": "https://www.openstreetmap.org/way/1573423826"},
            ],
            "nightMedia": {
                "developedCrownMetres": [157.2, CROWN_HEIGHT_M], "vStrikeWidthMetres": 16.4,
                "installationCrownDotsApprox": 7200, "installationMediaTubesApprox": 15000,
                "programme": "Original game artwork and timing. Screen cut and dot alignment are estimated.",
            },
            "reconstruction": "Gensler design parameters with a smoothed surveyed base. Sash details, crown slope and recessed inner bays are approximations from public imagery. Original drawn textures.",
        }
        return self.w.bytes()


if __name__ == "__main__":
    DEST.write_bytes(Tower().build())
