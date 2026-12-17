"""Convert the GPL ZSPD airport layout into lightweight metre-based game geometry.

Usage: uv run --with 'shapely>=2.1' python tools/build_pvg_airfield.py ZSPD_Scenery_Pack.zip OUTPUT_DIR
The public Scenery Gateway pack is #107148. No X-Plane runtime objects are required.
"""

import argparse
import gzip
import itertools
import json
import math
from collections import defaultdict
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from shapely import constrained_delaunay_triangles, make_valid, union_all
from shapely.geometry import Polygon

ORIGIN = 121.496, 31.226
SCALE = 111195 * math.cos(math.radians(ORIGIN[1])), 111195
TILE = 850


def point(lat, lon):
    return [(float(lon) - ORIGIN[0]) * SCALE[0], (ORIGIN[1] - float(lat)) * SCALE[1]]


def rounded(p):
    return [round(x, 2) for x in p]


def surfaces(g):
    if g.is_empty:
        return
    if g.geom_type == "Polygon":
        yield g
    elif hasattr(g, "geoms"):
        for item in g.geoms:
            yield from surfaces(item)


def curve_segment(a, b):
    p, handle, _ = a
    q, next_handle, _ = b
    if not handle and not next_handle:
        return [q]
    c = handle or p
    d = [2 * z - h for z, h in zip(q, next_handle)] if next_handle else q

    def tessellate(a, b, c, d, level):
        chord = math.dist(a, d)
        if level == 8 or (
            math.dist(a, b) + math.dist(b, c) + math.dist(c, d) - chord < 0.055
            and chord < 120
        ):
            return [d]

        def mid(a, b):
            return [(u + v) * 0.5 for u, v in zip(a, b)]

        e, f, g = mid(a, b), mid(b, c), mid(c, d)
        h, i = mid(e, f), mid(f, g)
        j = mid(h, i)
        return tessellate(a, e, h, j, level + 1) + tessellate(j, i, g, d, level + 1)

    return tessellate(p, c, d, q, 0)


def convert(dat, *, runway_profile=None, paved_regions=None):
    tiles = defaultdict(lambda: defaultdict(list))
    pavement = defaultdict(list)
    runways, stands, fixtures, windsocks, signs = [], [], [], [], []
    limits = [math.inf, math.inf, -math.inf, -math.inf]
    line_count = 0

    def tile(p):
        x, z = [math.floor(v / TILE) for v in p]
        return (x, z), tiles[x, z]

    def local(key, p):
        return [round((v - n * TILE) * 10) for v, n in zip(p, key)]

    def face(poly, code):
        for tri in constrained_delaunay_triangles(poly).geoms:
            a, b, c = tri.exterior.coords[:3]
            middle = [(a[k] + b[k] + c[k]) / 3 for k in range(2)]
            key, t = tile(middle)
            # Positive Y faces in the x/east, z/south coordinate system.
            a, b, c = [local(key, p) for p in (a, b, c)]
            winding = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if not winding:
                continue
            if winding > 0:
                b, c = c, b
            t["floor"].extend([code, *a, *b, *c])

    current = None
    rings = []
    chain = []

    def finish_chain(closed):
        nonlocal chain
        if len(chain) < 2:
            chain = []
            return
        if closed:
            chain.append(chain[0])
        line = [chain[0][0]]
        stations = defaultdict(float)
        for a, b in itertools.pairwise(chain):
            path = [a[0], *curve_segment(a, b)]
            line.extend(path[1:])
            for style in a[2]:
                if not style:
                    continue
                run = stations[style]
                for p, q in itertools.pairwise(path):
                    length = math.dist(p, q)
                    if length < 0.02:
                        continue
                    key, t = tile([(x + y) * 0.5 for x, y in zip(p, q)])
                    if style < 100:
                        t["line"].extend(
                            [
                                style,
                                *local(key, p),
                                *local(key, q),
                                round((run % 120) * 10),
                            ]
                        )
                    else:
                        spacing = {
                            101: 15,
                            102: 32,
                            103: 3,
                            104: 3,
                            105: 15,
                            106: 3,
                        }.get(style, 15)
                        step = math.ceil(run / spacing) * spacing - run
                        while step < length:
                            lamp = [x + (y - x) * step / length for x, y in zip(p, q)]
                            t["light"].extend([style, *local(key, lamp)])
                            step += spacing
                    run += length
                stations[style] = run
        if current[0] == "110":
            rings.append(line)
        chain = []

    def flush():
        nonlocal rings
        if not rings:
            return
        if current[0] == "110":
            poly = make_valid(Polygon(rings[0], rings[1:]))
            pavement[int(current[1])].extend(surfaces(poly))
        rings = []

    for s in map(str.split, dat.splitlines()):
        if not s:
            continue
        code = s[0]
        if code in ("111", "112", "113", "114", "115", "116"):
            if not current or current[0] not in ("110", "120"):
                continue
            handle = code in ("112", "114", "116")
            chain.append(
                (
                    point(*s[1:3]),
                    point(*s[3:5]) if handle else None,
                    list(map(int, s[5 if handle else 3 :])),
                )
            )
            if code in ("113", "114", "115", "116"):
                finish_chain(code in ("113", "114"))
            continue
        flush()
        current = s
        if code == "120":
            line_count += 1
        elif code == "100":
            a, b = rounded(point(*s[9:11])), rounded(point(*s[18:20]))
            runway = {"ref": s[8] + "/" + s[17], "a": a, "b": b,
                      "width": float(s[1]), "surface": int(s[2]), "overruns": [float(s[12]), float(s[21])]}
            if runway_profile:
                runway_profile(runway, [float(s[11]), float(s[20])])
            else:
                runway["referenceLength"] = {"15":3400, "16L":3800, "16R":3800, "17L":4000, "17R":3400}[s[8]]
            runways.append(runway)
        elif code == "1300":
            stands.append(
                {
                    "ref": " ".join(s[6:]),
                    "point": rounded(point(*s[1:3])),
                    "heading": float(s[3]),
                    "type": s[4],
                }
            )
        elif code == "1301":
            stands[-1].update(size=s[1], operation=s[2], airlines=" ".join(s[3:]))
        elif code == "19":
            windsocks.append(rounded(point(*s[1:3])))
        elif code == "20":
            signs.append(
                [*rounded(point(*s[1:3])), float(s[3]), int(s[5]), "".join(s[6:])]
            )
        elif code == "21":
            fixtures.append([int(s[3]), *rounded(point(*s[1:3])), float(s[4])])
    flush()
    # Same-material overlaps on these authoring surfaces can reach across a
    # whole apron. Union before triangulating to eliminate Z fighting.
    areas = {code: union_all(polys) for code,polys in pavement.items()}
    if paved_regions:
        areas = paved_regions(areas, runways)
    for code, area in areas.items():
        for poly in surfaces(area):
            face(poly, code)
            for k in range(2):
                limits[k] = min(limits[k], poly.bounds[k])
                limits[k + 2] = max(limits[k + 2], poly.bounds[k + 2])
    for r in runways:
        for px, pz in (r["a"], r["b"]):
            for k, v in enumerate((px, pz)):
                limits[k] = min(limits[k], v - 130)
                limits[k + 2] = max(limits[k + 2], v + 130)
    metadata = {
        "name": "上海浦东国际机场 ZSPD",
        "source": "X-Plane Scenery Gateway #107148 / CaptainHachiman, 2025-06-24; GPL-2.0-or-later",
        "airportSource": "https://gateway.x-plane.com/airports/ZSPD/show",
        "sourceArchive": "airfield-source.zip",
        "infields": {
            "file": "airfield-infields.json.gz",
            "source": "© OpenStreetMap contributors",
            "license": "ODbL-1.0",
            "sourceURL": "https://www.openstreetmap.org/relation/19842271",
        },
        "bounds": [round(v) for v in limits],
        "tileSize": TILE,
        "runways": runways,
        "stands": stands,
        "windsocks": windsocks,
        "fixtures": fixtures,
        "signCount": len(signs),
        "linearFeatures": line_count,
        "references": [
            "https://www.shairport.com/xwg/info_itemid_19653.html",
            "https://www.shairport.com/mtjj/info_itemid_20355.html",
            "https://www.gzw.sh.gov.cn/cmsres/26/2610967ad794439c83f75783932e9161/68637cb7f0f9b4fa0f14a822b3a068db.pdf#page=22",
            "https://www.openstreetmap.org/relation/19842271",
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer",
        ],
    }
    return metadata, {
        "tiles": [[x, z, t] for (x, z), t in sorted(tiles.items())],
        "signs": signs,
    }


def encode(j):
    return json.dumps(j, separators=(",", ":"), ensure_ascii=False).encode()


def build(archive, output):
    with ZipFile(archive) as src:
        files = {
            x.rsplit("/", 1)[-1]: src.read(x)
            for x in src.namelist()
            if x.endswith(("apt.dat", "COPYING", "README.txt"))
        }
    meta, geometry = convert(files["apt.dat"].decode())
    output.mkdir(parents=True, exist_ok=True)
    (output / "airfield.json").write_bytes(encode(meta))
    (output / "airfield-geometry.json.gz").write_bytes(
        gzip.compress(encode(geometry), mtime=0)
    )
    # Distribute the exact preferred source, license, conversion code and
    # an invocation that can rebuild the derived game data from this archive.
    files["build_pvg_airfield.py"] = Path(__file__).read_bytes()
    files["BUILD.txt"] = (
        b'ZSPD Gateway 107148. Derived airside geometry: 2026-12-03. GPL-2.0-or-later.\nuv run --with "shapely>=2.1" python build_pvg_airfield.py airfield-source.zip out\n'
    )
    with ZipFile(output / "airfield-source.zip", "w") as dst:
        for name, content in files.items():
            dst.writestr(
                ZipInfo(name), content, compress_type=ZIP_DEFLATED, compresslevel=9
            )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("archive", type=Path)
    cli.add_argument("output", type=Path)
    args = cli.parse_args()
    build(args.archive, args.output)
