"""Reproduce the two Shanghai heritage elevations from original, licensed photographs.

Place the three original JPGs (names and SHA256s in landmark-photo-inputs.json)
in --images. The matched course uses X/Z in metres from WGS84 121.496,31.226.
Requires Pillow, OpenCV, NumPy and shapely. The shared facade projection/GLB
texture utility is the game's existing build_jingan_photo_fronts.py.
"""

import argparse, json, math, struct, hashlib, importlib.util
from pathlib import Path
from io import BytesIO
import numpy as np
from PIL import Image

opts = argparse.ArgumentParser(description=__doc__)
opts.add_argument("--images", type=Path, required=True)
opts.add_argument("--output", type=Path, required=True)
opts.add_argument(
    "--library",
    type=Path,
    default=Path(__file__).with_name("build_jingan_photo_fronts.py"),
)
opts.add_argument(
    "--inputs",
    type=Path,
    default=Path(__file__).with_name("landmark-photo-inputs.json"),
)
args = opts.parse_args()
spec = importlib.util.spec_from_file_location("facade_tools", args.library)
lib = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lib)
inputs = json.loads(args.inputs.read_text())


def unit(x):
    return np.array(x) / np.linalg.norm(x)


def point3(p, y):
    return [p[0], y, p[1]]


def triangle_crop(model, key, source, pixels, reference_width):
    im = model.photos[source]
    xy = np.array(pixels, float) * im.width / reference_width
    lo = np.floor(xy.min(axis=0) - 1).astype(int)
    hi = np.ceil(xy.max(axis=0) + 1).astype(int)
    b = im.crop((*lo, *hi))
    b.thumbnail((500, 500), Image.Resampling.LANCZOS)
    model.tiles[key] = lib.photo_correction(np.asarray(b), 1.09, 1.02, 1.035)
    return (xy - lo) / (hi - lo)


def church(model):
    # Cross-shaped town-survey footprint. u is the longitudinal eastward
    # direction; v is southward. The river road lies north and west of it.
    site = "Union_Church_Suzhou_Creek"
    ring = np.array(
        [
            [-1168.3, -2124.1],
            [-1164.1, -2122.5],
            [-1165.7, -2118.2],
            [-1155.3, -2114.4],
            [-1153.6, -2119.3],
            [-1149.3, -2117.8],
            [-1146.3, -2126.5],
            [-1150.5, -2128.2],
            [-1147.4, -2136.9],
            [-1157.3, -2141.0],
            [-1160.8, -2131.6],
            [-1164.9, -2133.2],
        ]
    )
    u = unit(ring[8] - ring[9])
    v = np.array([-u[1], u[0]])
    origin = ring[10]

    def pos(x, z):
        return origin + u * x + v * z

    def mat(name, im, quad, w, h, ref):
        model.sample(
            name, im, quad, w, h, ref, exposure=1.08, sat=1.08, gain=(1.03, 1.01, 0.99)
        )

    front = "church-3.jpg"
    rear = "church-4.jpg"
    fr = 579
    # Each visible masonry face is rectified independently. Only wall/roof
    # pixels are retained; road, passengers, and the surrounding sky are omitted.
    mat(
        "west_end",
        front,
        [(373, 463), (523, 465), (532, 624), (371, 629)],
        475,
        437,
        fr,
    )
    mat(
        "north_end",
        front,
        [(96, 491), (181, 473), (182, 628), (102, 626)],
        330,
        407,
        fr,
    )
    mat(
        "rose_end",
        rear,
        [(657, 297), (958, 340), (1002, 623), (656, 622)],
        455,
        401,
        1100,
    )
    west_uv = triangle_crop(
        model, "west_gable", front, [(376, 465), (523, 465), (462, 344)], fr
    )
    north_uv = triangle_crop(
        model, "north_gable", front, [(94, 493), (181, 474), (152, 335)], fr
    )
    rose_uv = triangle_crop(
        model, "rose_gable", rear, [(657, 297), (959, 341), (796, 44)], 1100
    )
    mat(
        "masonry",
        rear,
        [(478, 359), (550, 377), (551, 461), (479, 445)],
        240,
        240,
        1100,
    )
    mat("flank", rear, [(472, 365), (551, 376), (552, 602), (472, 603)], 252, 441, 1100)
    mat("roof", rear, [(399, 165), (543, 207), (513, 324), (427, 301)], 285, 200, 1100)
    mat("entry", front, [(184, 472), (251, 465), (248, 626), (181, 629)], 219, 357, fr)
    mat(
        "towerfront",
        front,
        [(278, 461), (360, 477), (367, 628), (276, 630)],
        205,
        357,
        fr,
    )
    mat(
        "bellwest",
        front,
        [(277, 361), (356, 382), (361, 444), (277, 448)],
        251,
        217,
        fr,
    )
    mat(
        "bellnorth",
        front,
        [(185, 385), (249, 359), (248, 442), (183, 454)],
        231,
        207,
        fr,
    )
    mat(
        "upperbell",
        front,
        [(305, 264), (328, 273), (326, 315), (304, 310)],
        101,
        122,
        fr,
    )
    mat(
        "redbrick",
        rear,
        [(361, 500), (377, 499), (378, 595), (363, 598)],
        50,
        160,
        1100,
    )
    for name, rgb in {
        "stone": (167, 157, 145),
        "cill": (155, 136, 119),
        "dark": (83, 82, 83),
        "spire": (61, 66, 76),
        "metal": (70, 72, 74),
        "floor": (131, 128, 122),
    }.items():
        model.pigment(name, rgb)
    wall_y = 8.9
    roof_y = 15.6
    # Face ordering follows the outward wall normal of the mapped compound.
    gables = {
        (8, 9): ("west_end", "north_gable", north_uv),
        (11, 0): ("west_end", "west_gable", west_uv),
        (2, 3): ("rose_end", "rose_gable", rose_uv),
        (5, 6): ("west_end", "west_gable", west_uv),
    }
    # The footprint was authored in opposite winding to our facade surface.
    for i in range(len(ring)):
        j = (i + 1) % len(ring)
        a = ring[i]
        b = ring[j]
        if (i, j) in gables:
            main, upper, uv = gables[i, j]
            model.wall(site, a, b, 0, wall_y, main)
            model.surface(
                site,
                [point3(a, wall_y), point3(b, wall_y), point3((a + b) / 2, roof_y)],
                upper,
                uv,
            )
            # Pale masonry skew-backs stand proud of both edges of every gable.
            for pl in [a, b]:
                t = unit((a + b) / 2 - pl)
                model.ledge(site, [pl, pl + t * 0.43], wall_y, 0.24, 0.22, "stone")
        else:
            model.wall(site, a, b, 0.06, wall_y, "flank")
        model.wall(site, a, b, 0.04, 0.64, "stone", 0.035)
    # Intersect the two real pitched roof volumes at a single continuous ridge,
    # avoiding protruding hidden triangles or opaque photo cutouts.
    # Ends of the transverse ridge and the north/south ridge use footprint
    # corners directly, preserving rotation and local asymmetry.
    middle = pos(5.46, 4.38)
    for first, last, prev, next_ in [
        (8, 9, 7, 10),
        (11, 0, 10, 1),
        (2, 3, 1, 4),
        (5, 6, 4, 7),
    ]:
        a, b = ring[first], ring[last]
        middle_end = (a + b) / 2
        k, l = ring[prev], ring[next_]
        for end, inner in [(a, k), (b, l)]:
            model.surface(
                site,
                [
                    point3(end, wall_y),
                    point3(inner, wall_y),
                    point3(middle, roof_y),
                    point3(middle_end, roof_y),
                ],
                "roof",
                normal=(0, 1, 0),
            )
    # Square-to-octagonal bell tower in the street corner of the cross. The
    # tower's 33 m overall height is documented by Tongji. Storey splits and
    # setback distances are estimated from the photograph.
    center = pos(-1.65, -2.08)

    def sq(rad):
        return [
            center + u * x + v * z
            for x, z in [(rad, -rad), (-rad, -rad), (-rad, rad), (rad, rad)]
        ]

    def octa(rx):
        return [
            center + u * (rx * math.cos(t)) + v * (rx * math.sin(t))
            for t in [math.radians(22.5 - 45 * i) for i in range(8)]
        ]

    def sides(points, y0, y1, mats):
        for i, a in enumerate(points):
            model.wall(
                site, a, points[(i + 1) % len(points)], y0, y1, mats[i % len(mats)]
            )

    def bevel(a, y0, b, y1, mat):
        for i, p in enumerate(a):
            j = (i + 1) % len(a)
            normal = np.r_[
                ((a[i] + a[j]) / 2 - center)[0], 0.22, ((a[i] + a[j]) / 2 - center)[1]
            ]
            model.surface(
                site,
                [
                    point3(a[i], y0),
                    point3(a[j], y0),
                    point3(b[j], y1),
                    point3(b[i], y1),
                ],
                mat,
                normal=normal,
            )

    l = sq(2.30)
    sides(l, 0, 9.0, ["entry", "towerfront", "masonry", "towerfront"])
    sides(l, 9.0, 15.7, ["bellnorth", "bellwest", "bellnorth", "bellwest"])
    for h in (9.05, 15.65):
        model.ledge(site, l + l[:1], h, 0.17, 0.23, "cill")
    x = octa(2.49)
    y = octa(1.91)
    bevel(x, 15.72, y, 18.65, "roof")
    sides(y, 18.65, 21.12, ["upperbell", "redbrick"])
    bevel(y, 21.12, octa(2.11), 21.48, "dark")
    bot = octa(2.10)
    tip = point3(center, 32.82)
    for i, a in enumerate(bot):
        b = bot[(i + 1) % len(bot)]
        n = (a + b) * 0.5 - center
        model.surface(
            site,
            [point3(a, 21.47), point3(b, 21.47), tip],
            "spire",
            [(0, 1), (1, 1), (0.5, 0)],
            normal=[n[0], 0.2, n[1]],
        )
    model.slab(
        site,
        [
            center + o
            for o in [
                (0.035, -0.035),
                (-0.035, -0.035),
                (-0.035, 0.035),
                (0.035, 0.035),
            ]
        ],
        32.77,
        33.0,
        "metal",
        "metal",
    )
    model.cap(site, ring, 0.055, "floor")


def lyceum(model):
    # The audience doors face diagonally across the Maoming Road / Changle Road
    # crossing (photo EXIF compass 55.289 degrees toward the building).
    site = "Lyceum_Theatre_Corner"
    west = np.array([-3829.0, 352.7])
    east = np.array([-3814.6, 364.9])
    u = unit(east - west)
    out = np.array([-u[1], u[0]])
    mid = (east + west) / 2

    def loc(s, depth=0):
        return mid + u * s + out * depth

    source = "lyceumfull-1.jpg"
    ref = 1100

    def sample(name, quad, w, h):
        model.sample(name, source, quad, w, h, ref, exposure=1.025, sat=1.04)

    sample("arcade", [(437, 223), (701, 229), (704, 409), (430, 409)], 686, 455)
    sample("shopentry", [(452, 475), (697, 476), (694, 553), (451, 561)], 613, 215)
    sample("name", [(449, 409), (699, 410), (703, 450), (446, 451)], 620, 102)
    sample("cornerbrick", [(477, 239), (507, 240), (505, 318), (477, 317)], 92, 199)
    model.tiles["cornerbrick"] = np.tile(model.tiles["cornerbrick"], (4, 4, 1))
    sample("sidewindow", [(720, 253), (741, 264), (742, 397), (719, 403)], 110, 240)
    for k, rgb in {
        "stone": (183, 171, 151),
        "trim": (196, 188, 168),
        "bronze": (83, 76, 65),
        "roof": (90, 91, 86),
        "base": (135, 126, 109),
    }.items():
        model.pigment(k, rgb)
    # Photo-backed 3D entrance portal; frontal width is estimated between the two
    # photographed limestone corner quoins. The existing author-supplied 17.73m
    # shell and mapped chamfer supply the integration plane.
    hw = 6.91
    model.wall(site, loc(-hw), loc(hw), 0.08, 4.39, "shopentry", 0.36)
    model.wall(site, loc(-hw), loc(hw), 4.39, 6.79, "name", 0.35)
    model.wall(site, loc(-hw), loc(hw), 6.79, 16.25, "arcade", 0.34)
    model.wall(site, loc(-hw), loc(hw), 16.25, 17.6, "stone", 0.34)
    for first, last in [(-9.44, -hw), (hw, 9.44)]:
        model.wall(site, loc(first), loc(last), 0.05, 17.6, "cornerbrick", 0.28)
        model.wall(
            site, loc(first + 0.5), loc(last - 0.5), 8.0, 14.0, "sidewindow", 0.32
        )
        model.wall(site, loc(first), loc(last), 0.05, 4.3, "stone", 0.31)
    # A real cantilevered entrance canopy and multiple courses provide depth
    # when the car approaches the corner instead of looking straight at it.
    model.ledge(site, [loc(-7.56, 0.35), loc(7.56, 0.35)], 4.6, 1.52, 0.22, "bronze")
    for h, d, w, mat in [
        (6.72, 0.3, 0.19, "trim"),
        (16.21, 0.46, 0.24, "trim"),
        (16.54, 0.57, 0.14, "bronze"),
        (17.58, 0.37, 0.12, "stone"),
    ]:
        model.ledge(site, [loc(-9.4, 0.31), loc(9.4, 0.31)], h, d, w, mat)
    for s in (-6.56, 6.54):
        for i in range(12):
            width = 0.32 if i % 2 else 0.54
            model.wall(
                site,
                loc(s - width / 2),
                loc(s + width / 2),
                6.87 + i * 0.765,
                7.57 + i * 0.765,
                "trim",
                0.37,
            )

    # Both returns face public streets. The corner facade continues in red brick
    # and limestone, while its recessed side windows use the theatre photograph.
    # These side bay spacings are estimates rather than additional survey points.
    for start, end in [
        (np.array([-3828.8, 326.6]), west),
        (east, np.array([-3781.4, 356.8])),
    ]:
        vec = unit(end - start)
        span = np.linalg.norm(end - start)
        n = max(3, round(span / 4.7))
        for i in range(n):
            a = start + (end - start) * i / n
            b = start + (end - start) * (i + 1) / n
            model.wall(site, a, b, 0.07, 17.62, "cornerbrick", 0.39)
            model.wall(site, a, b, 0.07, 3.81, "stone", 0.405)
            model.wall(
                site, a + vec * 0.75, b - vec * 0.75, 5.08, 11.15, "sidewindow", 0.414
            )
            model.ledge(site, [a + vec * 0.59, b - vec * 0.59], 5.1, 0.51, 0.16, "trim")
        model.ledge(site, [start, end], 16.30, 0.64, 0.2, "trim")
    # Shallow entrance fan entirely within the corner between the two curbs.
    model.pigment("paving", (132, 128, 119))
    model.cap(
        site,
        [west, east, loc(7.8, 5.3), loc(0, 7.35), loc(-7.6, 5.25)],
        0.071,
        "paving",
    )


def export_layer(model, route, record):
    site = next(iter(model.faces))
    faces = model.faces[site]
    xz = np.vstack([t for t, *_ in faces])[:, [0, 2]]
    cell = np.floor(xz.mean(axis=0) / 480).astype("int32").tolist()
    offset = np.array(cell) * 480 + 240
    image, uvmap = lib.atlas(model.tiles)
    ba = bytearray()
    bv = []
    acc = []

    def add(data, target=None):
        ba.extend(b"\0" * (-len(ba) % 4))
        start = len(ba)
        ba.extend(data)
        b = {"buffer": 0, "byteOffset": start, "byteLength": len(data)}
        if target:
            b["target"] = target
        bv.append(b)
        return len(bv) - 1

    def attr(v, typ):
        a = np.array(v, dtype="<f4")
        info = {
            "type": typ,
            "count": len(a),
            "componentType": 5126,
            "bufferView": add(a.tobytes(), 34962),
        }
        if typ == "VEC3":
            info.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
        acc.append(info)
        return len(acc) - 1

    pos = []
    norm = []
    uv = []
    for tri, n, name, tc in faces:
        tri = tri.copy()
        tri[:, [0, 2]] -= offset
        pos.extend(tri)
        norm.extend([n] * 3)
        atlas = uvmap[name]
        uv.extend(atlas[:2] + tc * atlas[2:])
    prim = {
        "attributes": {
            "POSITION": attr(pos, "VEC3"),
            "NORMAL": attr(norm, "VEC3"),
            "TEXCOORD_0": attr(uv, "VEC2"),
        },
        "material": 0,
    }
    image_idx = add(image)
    ba.extend(b"\0" * (-len(ba) % 4))
    g = {
        "asset": {"version": "2.0", "copyright": record["credit"]},
        "scene": 0,
        "scenes": [
            {
                "name": record["title"],
                "nodes": [0],
                "extras": {
                    "osmReplacementIds": record["replaces"],
                    "license": "CC BY-SA 4.0",
                    "cellSize": 480,
                },
            }
        ],
        "nodes": [
            {
                "name": site,
                "mesh": 0,
                "translation": [float(offset[0]), 0, float(offset[1])],
                "extras": {
                    "streamCell": cell,
                    "cellSize": 480,
                    "osmWay": record["osmWay"],
                },
            }
        ],
        "meshes": [{"name": site, "primitives": [prim]}],
        "materials": [
            {
                "name": "Shanghai street-facing historical masonry",
                "pbrMetallicRoughness": {
                    "baseColorTexture": {"index": 0},
                    "roughnessFactor": 0.94,
                    "metallicFactor": 0,
                },
            }
        ],
        "textures": [{"source": 0, "sampler": 0}],
        "samplers": [
            {"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}
        ],
        "images": [{"mimeType": "image/jpeg", "bufferView": image_idx}],
        "accessors": acc,
        "bufferViews": bv,
        "buffers": [{"byteLength": len(ba)}],
    }
    j = json.dumps(g, ensure_ascii=False, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    data = (
        struct.pack("<4sII", b"glTF", 2, len(j) + len(ba) + 28)
        + struct.pack("<II", len(j), 0x4E4F534A)
        + j
        + struct.pack("<II", len(ba), 0x4E4942)
        + ba
    )
    out = args.output / route
    out.mkdir(parents=True, exist_ok=True)
    (out / "photo-landmarks.glb").write_bytes(data)
    record = {
        **record,
        "license": "CC BY-SA 4.0",
        "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
        "output": {
            "triangles": len(faces),
            "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(),
            "streamCell": cell,
        },
    }
    (out / "photo-landmarks.json").write_text(
        json.dumps(record, ensure_ascii=False, indent=2) + "\n"
    )
    print(route, record["output"], flush=True)


for route, config in inputs.items():
    images = {}
    for photo in config["photos"]:
        b = (args.images / photo["file"]).read_bytes()
        if hashlib.sha256(b).hexdigest() != photo["sha256"]:
            raise ValueError(photo["file"])
        images[photo["file"]] = Image.open(BytesIO(b)).convert("RGB")
    model = lib.Fronts(images)
    (church if route == "north-suzhou" else lyceum)(model)
    export_layer(model, route, config)
