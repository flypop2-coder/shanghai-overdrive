"""Build the spectator banks and paddock lake from the Shanghai 2026-11-29 OSM extract.

Run with NumPy, Pillow, Shapely and mapbox-earcut. The matching cropped ways are
in tools/surveys. The race renderer supplies the lake polygons and the terrain.
"""

import hashlib
import io
import json
import math
import struct
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from build_pudong_residences import ResidentialMesh
from poly_one56_model import scan_leaves, tree

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist/assets/routes/shanghai-circuit"
WAYS = {
    int(i): row
    for i, row in json.loads(
        (ROOT / "tools/surveys/circuit-infield-footprints.json").read_text()
    ).items()
}
TRACK = json.loads((OUT / "track.json").read_text())
RACING_LINE = LineString(TRACK["points"])
ORIGIN = TRACK["siteOrigin"]
GROUPS = []
LABELS = {}
site = dict(
    id="sic-infield",
    name="Shanghai circuit spectator banks and paddock",
    origin=ORIGIN,
    district="Shanghai International Circuit",
)


class SiteMesh(ResidentialMesh):
    def face(self, material, points, indices, uv):
        local = material if "/" in material else self.group + "/" + material
        self.materials.setdefault(local, self.materials[local.split("/", 1)[1]])
        super().face(local, points, indices, uv)


g = SiteMesh(site)


def section(key, name, ids):
    g.group = key
    GROUPS.append(
        dict(id="sic-" + key, name=name, roots=[len(GROUPS)], replaceIds=list(ids))
    )


def png(im):
    b = io.BytesIO()
    im.save(b, format="PNG", optimize=True)
    return b.getvalue()


for name, color, metal, rough in [
    ("concrete", "#aaa9a3", 0, 0.91),
    ("underdeck", "#797a77", 0, 0.93),
    ("steel", "#adb6b6", 0.31, 0.55),
    ("dark-steel", "#576065", 0.27, 0.64),
    ("membrane", "#f1e8c9", 0.08, 0.83),
    ("membrane-fold", "#ece0c3", 0.07, 0.82),
    ("roof-metal", "#a9b4be", 0.38, 0.54),
    ("glass", "#5c8189", 0.42, 0.22),
    ("glass-deep", "#456770", 0.33, 0.27),
    ("glass-light", "#80a2a6", 0.32, 0.24),
    ("pier", "#b8b3a2", 0, 0.84),
    ("fascia", "#d4d7d2", 0.19, 0.57),
    ("soil", "#798753", 0, 0.92),
    ("shore", "#a39d82", 0, 0.89),
    ("timber", "#927646", 0, 0.88),
    ("walkway", "#beb7a7", 0, 0.92),
    ("trunk", "#756147", 0, 1),
]:
    g.material(name, color, metal, rough)
g.material("leaves", texture=scan_leaves(), rough=0.9)
g.materials["leaves"].update(alphaMode="MASK", alphaCutoff=0.32, doubleSided=False)
for name, colors in [
    ("chairs-b", ["#815997", "#f4a629", "#c48eaf", "#647199"]),
    ("chairs-e", ["#aa7fb7", "#e8919b", "#c59ac8", "#c6819b"]),
    ("chairs-hk", ["#f7d05c", "#e5b34b", "#b44f42", "#eea55a"]),
]:
    # The top silhouette and the gaps between individual moulded shells are
    # cut into a repeating atlas. One quad draws an entire bank of chair backs.
    im = Image.new("RGBA", (512, 32))
    d = ImageDraw.Draw(im)
    for j in range(16):
        x = j * 32
        color = colors[(j * j + 3 * j // 5 + j // 3) % len(colors)]
        d.rounded_rectangle((x + 1, 3, x + 30, 31), radius=6, fill=color)
        d.line(
            (x + 4, 8, x + 6, 25, x + 25, 25, x + 27, 8),
            fill=(44, 43, 53, 122),
            width=1,
        )
        d.line((x + 8, 7, x + 23, 7), fill=(255, 255, 255, 110), width=1)
    g.material(name, texture=png(im))
    g.materials[name].update(alphaMode="MASK", alphaCutoff=0.46)


def flat(xz, y):
    return (xz[0], y, xz[1])


def points(i):
    return np.asarray(WAYS[i]["p"], dtype=float)


def ring(i):
    return list(map(tuple, points(i)[:-1]))


def rect(a, b, width):
    a, b = np.asarray(a), np.asarray(b)
    delta = b - a
    side = np.array([-delta[1], delta[0]]) * (width / (2 * np.linalg.norm(delta)))
    return [a + side, b + side, b - side, a - side]


def beam(mat, a, b, radius, n=5):
    a, b = np.array(a), np.array(b)
    axis = b - a
    length = np.linalg.norm(axis)
    if length < 0.015:
        return
    axis /= length
    u = np.cross(axis, [1.0, 0.0, 0.0] if abs(axis[1]) > 0.8 else [0.0, 1.0, 0.0])
    u *= radius / np.linalg.norm(u)
    v = np.cross(axis, u)
    shell = [
        u * math.cos(i * math.tau / n) + v * math.sin(i * math.tau / n)
        for i in range(n)
    ]
    for p, q in zip(shell, shell[1:] + shell[:1]):
        g.quad(mat, a + p, a + q, b + q, b + p)


def upright(p, a, b, r, mat="steel"):
    beam(mat, flat(p, a), flat(p, b), r, 6)


def guard(a, b, h, mat="steel", spacing=2.8):
    a, b = np.asarray(a), np.asarray(b)
    count = max(1, math.ceil(np.linalg.norm(b - a) / spacing))
    for t in np.arange(count) / count:
        p = a + (b - a) * t
        if mat == "timber":
            beam("timber", flat(p, h), flat(p, h + 1.02), 0.095, 4)
            beam("steel", flat(p, h + 1.02), flat(p, h + 1.065), 0.099, 4)
        else:
            upright(p, h, h + 1.02, 0.044, mat)
    rails = (
        [(0.23, 0.019), (0.44, 0.019), (0.65, 0.022), (0.83, 0.034)]
        if mat == "timber"
        else [(0.5, 0.026), (1.02, 0.052)]
    )
    for dy, r in rails:
        beam("steel", flat(a, h + dy), flat(b, h + dy), r, 4)


def sign(text):
    if text not in LABELS:
        im = Image.new("RGB", (512, 128), "#263846")
        dr = ImageDraw.Draw(im)
        dr.rectangle((0, 110, 512, 127), fill="#ae323d")
        font = (
            ImageFont.truetype("DejaVuSans.ttf", 76)
            if Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf").exists()
            else ImageFont.load_default(size=76)
        )
        dr.text((256, 55), text, font=font, anchor="mm", fill="#f6f5e8")
        key = "wayfinding " + text
        g.material(key, texture=png(im))
        LABELS[text] = key
    return LABELS[text]


def panel(a, b, low, high, texture, uvs=None):
    if (
        uvs is None
        and "baseColorTexture" in g.materials[texture]["pbrMetallicRoughness"]
    ):
        uvs = ((0, 1), (1, 1), (1, 0), (0, 0))
    g.quad(texture, flat(a, low), flat(b, low), flat(b, high), flat(a, high), uvs)


def seat_bank(a, b, c, d, tier, chair, label, section_index, lo=1.24):
    """A, B are the front ends, C, D directly behind them at the back."""
    a, b, c, d = map(np.asarray, (a, b, c, d))
    width = np.linalg.norm(b - a)
    depth = (np.linalg.norm(c - a) + np.linalg.norm(d - b)) / 2
    rows = max(8, round(depth / 0.86))
    rise = (tier - lo) / rows
    u = (b - a) / width
    for j in range(rows):
        t = j / rows
        a0, b0 = a + (c - a) * t, b + (d - b) * t
        a1, b1 = a + (c - a) * (t + 1 / rows), b + (d - b) * (t + 1 / rows)
        y = lo + j * rise
        g.quad("concrete", flat(a0, y), flat(b0, y), flat(b1, y), flat(a1, y))
        g.quad(
            "underdeck",
            flat(a1, y),
            flat(b1, y),
            flat(b1, y + rise),
            flat(a1, y + rise),
        )
        left = a0 * 0.78 + a1 * 0.22 + u * 0.81
        right = b0 * 0.78 + b1 * 0.22 - u * 0.81
        # seat bases project in front of the upright moulded chair backs.
        rear_l = left + (a1 - a0) * 0.46
        rear_r = right + (b1 - b0) * 0.46
        reps = np.linalg.norm(right - left) / (16 * 0.52)
        uv0 = ((j * 7 + section_index * 3) % 16) / 16
        uv = ((uv0, 1), (uv0 + reps, 1), (uv0 + reps, 0), (uv0, 0))
        g.quad(
            chair,
            flat(left, y + 0.27),
            flat(right, y + 0.27),
            flat(rear_r, y + 0.28),
            flat(rear_l, y + 0.28),
            uv,
        )
        panel(rear_l, rear_r, y + 0.26, y + 0.59, chair, uv)
    # The exposed stair stringers, back landings and cross braces show through
    # the open undercroft even from the service road.
    for front, rear in [(a, c), (b, d)]:
        g.quad(
            "underdeck",
            flat(front, lo),
            flat(rear, tier),
            flat(rear, tier - 0.45),
            flat(front, lo - 0.45),
        )
    g.quad(
        "underdeck",
        flat(a, lo - 0.3),
        flat(b, lo - 0.3),
        flat(d, tier - 0.3),
        flat(c, tier - 0.3),
    )
    for u0 in [0, 0.5]:
        rear = c + (d - c) * u0
        middle = (a + (b - a) * u0) * 0.4 + rear * 0.6
        upright(rear, 0, tier, 0.30, "concrete")
        upright(middle, 0, tier * 0.6, 0.25, "concrete")
        beam("dark-steel", flat(middle, 0.35), flat(rear, tier - 0.5), 0.11, 5)
    guard(c, d, tier)
    guard(a, b, lo)
    # Place a stair tower at regular aisle breaks facing the spectator concourse.
    if label:
        v = (c - a) / np.linalg.norm(c - a)
        back = c * 0.53 + d * 0.47
        out = back + v * 2.3
        landing = rect(out - u * 2.4, out + u * 2.4, 2.7)
        g.prism("concrete", landing, tier * 0.48 - 0.26, tier * 0.48)
        for q in landing[::2]:
            upright(q, 0, tier * 0.48, 0.18, "concrete")
        for j in range(14):
            p0 = out - u * 2.3 + v * (j * 0.27 + 1.3)
            g.prism(
                "concrete",
                rect(p0 - u * 0.78, p0 + u * 0.78, 0.28),
                max(0, tier * 0.48 * (1 - j / 14) - 0.23),
                tier * 0.48 * (1 - j / 14),
            )
        a0, b0 = out - u * 2.2 + v * 1.37, out + u * 2.2 + v * 1.37
        panel(a0, b0, tier * 0.48 + 0.1, tier * 0.48 + 1.18, sign(label))


def edges(poly):
    """Orient the long edges of a seating section using the actual racing line."""
    r = np.asarray(Polygon(poly).minimum_rotated_rectangle.exterior.coords[:-1])
    j = int(np.argmax(np.linalg.norm(np.roll(r, -1, axis=0) - r, axis=1)))
    a, b, d, c = [r[(j + i) % 4] for i in range(4)]
    if RACING_LINE.distance(Point((a + b) / 2)) > RACING_LINE.distance(
        Point((c + d) / 2)
    ):
        a, b, c, d = c, d, a, b
    return a, b, c, d


def banks_along(front, back, count, tier, chair, label):
    f, b = LineString(front), LineString(back)
    for j in range(count):
        f0, f1 = [
            np.asarray(f.interpolate(t / count, normalized=True).coords[0])
            for t in (j, j + 1)
        ]
        b0, b1 = [
            np.asarray(b.interpolate(t / count, normalized=True).coords[0])
            for t in (j, j + 1)
        ]
        seat_bank(f0, f1, b0, b1, tier, chair, label if j % 2 == 0 else "", j)


bstands = [156341844, 156341848, 156341851]
section("turn-one", "一号弯 B1、B2、B3 看台", bstands)
for idx, id in enumerate(bstands):
    poly = points(id)[:-1]
    if idx == 0:
        a, b, c, d = edges(poly)
        front = [a, b]
        back = [c, d]
    elif idx == 1:
        front = [poly[0], *poly[15:8:-1]]
        back = poly[1:9]
    else:
        front = [poly[0], *poly[11:6:-1]]
        back = poly[1:7]
    banks_along(
        front,
        back,
        [9, 6, 11][idx],
        [15.5, 9.1, 13.5][idx],
        "chairs-b",
        "B" + str(idx + 1),
    )

estands = [i for i in WAYS if 156974480 <= i <= 156974510]
section("turn-twelve", "十一至十三号弯 E 看台", estands)
for j, id in enumerate(estands):
    a, b, c, d = edges(ring(id))
    seat_bank(a, b, c, d, 8.7, "chairs-e", "E", j)


def lotus(outline, top, tip, mast):
    # Two conical dishes alternate elevations. The published survey supplies
    # the separate roof rims and mast tops. Shape and radial cables follow
    # Tilke's close-up at the rear of the hairpin stand.
    shape = Polygon(outline)
    center = np.array(mast)
    radius = math.sqrt(shape.area / math.pi)

    def point(angle, r, y):
        return flat(center + np.array([math.cos(angle), math.sin(angle)]) * r, y)

    seg = 36
    for j in range(seg):
        a = j * math.tau / seg
        b = (j + 1) * math.tau / seg
        for k, (r, dy) in enumerate([(0.1, -2.62), (0.4, -1.74), (0.72, -0.72)]):
            rr, dd = [(0.4, -1.74), (0.72, -0.72), (1, 0)][k]
            g.quad(
                "membrane" if j % 7 else "membrane-fold",
                point(a, r * radius, top + dy),
                point(a, rr * radius, top + dd),
                point(b, rr * radius, top + dd),
                point(b, r * radius, top + dy),
            )
        g.quad(
            "fascia",
            point(a, radius, top - 0.17),
            point(b, radius, top - 0.17),
            point(b, radius, top),
            point(a, radius, top),
        )
        if j % 3 == 0:
            beam(
                "steel", point(a, radius - 0.14, top), flat(center, tip - 0.8), 0.032, 4
            )
            beam(
                "steel",
                point(a, 0.16 * radius, top - 2.7),
                point(a, radius - 0.2, top - 0.13),
                0.057,
                4,
            )
    upright(center, 0, 8.8, 0.79, "underdeck")
    upright(center, 8.8, top - 2.25, 0.52, "fascia")
    upright(center, top - 2.76, top - 2.53, 1.55, "steel")
    upright(center, top - 2.6, tip - 0.7, 0.26, "fascia")
    upright(center, tip - 0.7, tip, 0.11, "fascia")


for label, stand, base in [("H", 1372223261, 156346102), ("K", 1372223262, 156346098)]:
    envelope = Polygon(ring(stand)).buffer(1.5)
    items = {
        i
        for i, r in WAYS.items()
        if r["t"].get("building:part")
        and len(r["p"]) > 3
        and envelope.covers(Polygon(ring(i)).representative_point())
    }
    portals = [i for i,row in WAYS.items() if row['t'].get('ref','').startswith(label)
               and row['t'].get('building:part') and len(row['p'])>3]
    section("hairpin-" + label.lower(), label + " 看台 · 荷叶张拉膜顶棚", sorted({stand,base,*items,*portals}))
    for i in portals:
        # The mapped H1–H12 vomitories lead from the concourse into the seating bowl.
        outline = ring(i)
        g.prism("concrete", outline, 7.72, 8.0)
        for q in outline[::2]:
            upright(q, .14, 7.72, .13, "concrete")
        a,b,c,d = edges(outline)
        panel(a,b,6.85,7.7,sign(WAYS[i]['t']['ref']))

    a, b, c, d = edges(ring(base))
    banks_along([a, b], [c, d], 16, 13.0, "chairs-hk", label)
    roofs = [i for i in items if WAYS[i]["t"].get("building:part") == "roof"]
    masts = [i for i in items if WAYS[i]["t"].get("roof:shape") == "cone"]
    assert len(roofs) == 13 and len(masts) == 13
    for i in sorted(roofs):
        poly = Polygon(ring(i))
        mast = min(
            masts, key=lambda j: Polygon(ring(j)).centroid.distance(poly.centroid)
        )
        lotus(
            ring(i),
            float(WAYS[i]["t"]["height"]),
            float(WAYS[mast]["t"]["height"]),
            Polygon(ring(mast)).centroid.coords[0],
        )


villas = [
    i
    for i, r in WAYS.items()
    if 156346090 <= i <= 156346205 and r["t"].get("height") == "5.5"
]
walls = [
    i
    for i, r in WAYS.items()
    if r["t"].get("building:part") == "yes"
    and r["t"].get("building:material") == "glass"
]
assert len(villas) == 26
# The city snapshot also contains nested OSM wall ways and roof relations.
# Remove each duplicate solid or one of its guessed-height roofs will rise above the pavilion.
covered = unary_union([Polygon(ring(i)) for i in villas])
replaced = set(villas)
for record in json.loads((OUT / "city.json").read_text())["buildings"]:
    footprint = Polygon(record[2])
    if footprint.area and covered.intersection(footprint).area > footprint.area * 0.96:
        replaced.add(record[5])
if 18896505 in replaced:
    replaced.add(-18896505)  # city tiles retain the OSM relation type for this roof
section("lake-pavilions", "围场湖 · 车队水榭与九曲步桥", sorted(replaced))


def glass_pavilion(id):
    roof = Polygon(ring(id))
    overlaps = sorted(
        ((roof.intersection(Polygon(ring(i))).area, i) for i in walls), reverse=True
    )
    if overlaps and overlaps[0][0] > 40:
        walls_ring = ring(overlaps[0][1])
    else:
        walls_ring = list(roof.buffer(-1.15, join_style="mitre").exterior.coords[:-1])
    # Top and underside of the oversailing metal roof are visible from both
    # the circuit and the walkways. The occupied floor stands on round piles.
    balcony = list(roof.buffer(0.27, join_style="mitre").exterior.coords[:-1])
    g.prism("concrete", balcony, 1.12, 1.53)
    outline = ring(id)
    inset = list(roof.buffer(-0.36, join_style="mitre").exterior.coords[:-1])
    if len(outline) == len(inset):
        # Match the inset corners to the mapped roof rather than depending on
        # GEOS' ring winding or start vertex. This bevel rounds the roof lip.
        inset = [min(inset, key=lambda q: math.dist(p, q)) for p in outline]
        g.walls("fascia", inset, 5.27, 5.47, outline)
        g.cap("underdeck", inset, 5.27)
    g.prism("roof-metal", outline, 5.47, 5.63)
    for i, (aa, bb) in enumerate(zip(walls_ring, walls_ring[1:] + walls_ring[:1])):
        a, b = np.array(aa), np.array(bb)
        n = max(1, round(np.linalg.norm(b - a) / 2.35))
        for j in range(n):
            p = a + (b - a) * j / n
            q = a + (b - a) * (j + 1) / n
            panel(
                p,
                q,
                1.53,
                5.46,
                ["glass", "glass-deep", "glass-light", "glass"][(i + j // 3) % 4],
            )
            upright(p, 1.53, 5.46, 0.042, "steel")
        for y in [2.43, 3.68, 4.73]:
            beam("steel", flat(a, y), flat(b, y), 0.045, 4)
    for i, (aa, bb) in enumerate(zip(balcony, balcony[1:] + balcony[:1])):
        a, b = np.array(aa), np.array(bb)
        if np.linalg.norm(a - b) < 1:
            continue
        for j in range(max(1, round(np.linalg.norm(a - b) / 4.2))):
            p = a + (b - a) * j / max(1, round(np.linalg.norm(a - b) / 4.2))
            upright(p, -0.35, 1.15, 0.19, "pier")
        guard(a, b, 1.53, "timber", spacing=2.8)


for id in villas:
    glass_pavilion(id)

# City.water already contains the two separate lake surfaces. Keep the
# geometries singular, trim the island outlines and land bridge approaches
# using the traced multipolygon members and individual bridge centre lines.
for id in (156346133, 156346160, 156346138, 156346189):
    g.walls("shore", ring(id), -0.30, 0.37)
    if id in (156346138, 156346189):
        g.cap("soil", ring(id), 0.374)
for id, row in WAYS.items():
    if row["t"].get("highway") != "footway":
        continue
    route = LineString(points(id))
    bridge = row["t"].get("bridge") == "yes"
    y = 1.0 if bridge else 0.41
    half = 1.08 if bridge else 1.15
    deck = list(
        route.buffer(half, cap_style="flat", join_style="mitre").exterior.coords[:-1]
    )
    if bridge:
        g.prism("concrete", deck, y - 0.20, y)
    else:
        g.cap("walkway", deck, y)
    if bridge:
        for side in (-1, 1):
            line = route.offset_curve(side * half)
            if line.geom_type != "LineString":
                continue
            for a, b in zip(line.coords, list(line.coords)[1:]):
                guard(a, b, y, "timber", 2.3)
            for s in np.arange(0.5, line.length, 4.3):
                upright(line.interpolate(s).coords[0], -0.40, 0.82, 0.13, "pier")

# Photographs show young broadleaf trees and clustered shrubs along the lake
# gardens. Restrict the plantings to mapped islands and keep the deck approaches clear.
paths = unary_union(
    [
        LineString(points(i)).buffer(2.35)
        for i, r in WAYS.items()
        if r["t"].get("highway") == "footway"
    ]
)
garden = unary_union(
    [Polygon(ring(i)).buffer(-1.05) for i in (156346138, 156346189)]
).difference(paths.union(covered.buffer(1.4)))
rng = np.random.default_rng(2094966)
planted = []
for island in sorted(getattr(garden, "geoms", [garden]), key=lambda p: p.area):
    if island.area < 12:
        continue
    xmin, zmin, xmax, zmax = island.bounds
    target = min(18, max(1, round(island.area / 49)))
    added = 0
    for attempt in range(target * 50):
        x, z = rng.uniform(xmin, xmax), rng.uniform(zmin, zmax)
        if not island.covers(Point(x, z)) or any(
            math.hypot(x - a, z - b) < 3.0 for a, b in planted
        ):
            continue
        height = (
            rng.uniform(1.25, 2.0) if rng.random() < 0.46 else rng.uniform(3.1, 5.1)
        )
        tree(
            g,
            g.group + "/leaves",
            g.group + "/trunk",
            (x, z, height, height * rng.uniform(0.68, 0.94)),
        )
        planted.append((x, z))
        added += 1
        if added == target:
            break


# Group independently streamable roots while sharing materials and images.
# The mesh writer batches by material; retain that batching inside each group.
def save():
    path = OUT / "grand-prix-infield.glb"
    g.write(path)
    raw = path.read_bytes()
    size = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20 : 20 + size])
    binary = raw[20 + size :]
    keys = list(g.materials)
    originals = [k for k in keys if "/" not in k]
    materials = [g.materials[k] for k in originals]
    for mat in materials:
        mat.pop("extras", None)
    batches = doc["meshes"][0]["primitives"]
    doc["nodes"] = []
    doc["meshes"] = []
    for group in GROUPS:
        key = group["id"][4:]
        members = []
        mins = []
        maxs = []
        for p in batches:
            source = keys[p["material"]]
            if not source.startswith(key + "/"):
                continue
            found = dict(p, material=originals.index(source.split("/", 1)[1]))
            members.append(found)
            ac = doc["accessors"][p["attributes"]["POSITION"]]
            mins.append(ac["min"])
            maxs.append(ac["max"])
        doc["nodes"].append({"name": group["name"], "mesh": len(doc["meshes"])})
        doc["meshes"].append({"name": group["name"], "primitives": members})
        low = np.min(mins, axis=0)
        high = np.max(maxs, axis=0)
        group["bounds"] = [
            round(low[0] + ORIGIN[0], 2),
            round(low[2] + ORIGIN[1], 2),
            round(high[0] + ORIGIN[0], 2),
            round(high[2] + ORIGIN[1], 2),
        ]
    doc["materials"] = materials
    doc["scenes"][0]["nodes"] = list(range(len(GROUPS)))
    header = json.dumps(doc, ensure_ascii=False, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    glb = (
        struct.pack("<4sII", b"glTF", 2, 20 + len(header) + len(binary))
        + struct.pack("<I4s", len(header), b"JSON")
        + header
        + binary
    )
    path.write_bytes(glb)
    info = {
        "name": "上海国际赛车场副看台与围场水榭",
        "siteOrigin": ORIGIN,
        "sha256": hashlib.sha256(glb).hexdigest(),
        "groups": GROUPS,
        "count": {
            "paddockPavilions": len(villas),
            "lotusCanopies": 26,
            "gardenPlantings": len(planted),
            "mappedFootbridges": sum(
                x["t"].get("bridge") == "yes" for x in WAYS.values()
            ),
        },
        "sources": [
            [
                "2026 F1 赛事导览图 · 看台及弯道位置",
                "https://www.coloma.it/images/F1E-China-2026-Circuit-Map.pdf",
            ],
            [
                "上海久事 · B/E 看台重建",
                "https://www.gzw.sh.gov.cn/shgzw_zxzx_gqdt/20240322/e33807ff64a14025ac8a02e350ecaa84.html",
            ],
            [
                "上海发布 · E 看台座椅及通道照片",
                "https://sh.people.com.cn/n2/2026/0312/c134768-41522121.html",
            ],
            [
                "Tilke 建筑实景图库 · 看台张拉膜、桅杆、湖上玻璃水榭",
                "https://www.racingcircuits.info/galleries/galleries-item.html?galAlbum=16",
            ],
            [
                "围场湖测绘线 · © OpenStreetMap contributors, ODbL 1.0",
                "https://www.openstreetmap.org/relation/2094966",
            ],
            [
                "H、K 看台顶棚和桅杆的测绘部件与高度",
                "https://www.openstreetmap.org/way/1372223261",
            ],
            [
                "Rico Cilliers · Tree Small 02 · CC0 树木扫描",
                "https://polyhaven.com/a/tree_small_02",
            ],
        ],
        "survey": "Original reconstruction from traced OSM footprints and mapped roof/pole heights in metres. B/E spectator banks, seat patterns, stair positions, facade divisions, cable thickness, and individual tree positions are interpreted from photographs, not construction drawings. The existing terrain renderer supplies the lake water.",
    }
    (OUT / "grand-prix-infield.json").write_text(
        json.dumps(info, indent=2, ensure_ascii=False) + "\n"
    )
    print("root bounds", [(x["id"], x["bounds"]) for x in GROUPS])


if __name__ == "__main__":
    save()
