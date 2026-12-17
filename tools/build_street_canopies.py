"""Recover roadside canopy positions/heights from WRI/Meta CHMv2 and Shanghai OSM.
Pass downloaded CHM v2 quadkey GeoTIFFs, the OSM survey DB, game frames and assets.
"""

import argparse
import json
import math
import sqlite3
from pathlib import Path

import cv2
import numpy as np
import rasterio
import shapely
from rasterio.features import rasterize
from rasterio.transform import Affine, from_bounds
from rasterio.warp import Resampling, reproject, transform_bounds
from shapely.geometry import LineString, box

LON, LAT = 121.496, 31.226
MZ = 111195
MX = MZ * math.cos(math.radians(LAT))
TILE = 224
PX = 1.4
PAD = 12
SIZE = round(TILE / PX) + 2 * PAD


def sample(ds, x, z):
    # Raster grid is north-up in longitude/latitude and +Z grows south in game metres.
    left = x * TILE - PAD * PX
    top = z * TILE - PAD * PX
    dst = from_bounds(
        LON + left / MX,
        LAT - (top + SIZE * PX) / MZ,
        LON + (left + SIZE * PX) / MX,
        LAT - top / MZ,
        SIZE,
        SIZE,
    )
    rgba = np.zeros((SIZE, SIZE), np.uint8)
    bounds = box(left, top, left + SIZE * PX, top + SIZE * PX)
    for src, cover in ds:
        if not cover.intersects(bounds):
            continue
        reproject(
            rasterio.band(src, 1),
            rgba,
            src_nodata=255,
            dst_nodata=0,
            dst_crs="EPSG:4326",
            dst_transform=dst,
            init_dest_nodata=False,
            resampling=Resampling.bilinear,
        )
    return rgba, left, top, bounds


def build(db, ds, frames, asset):
    r = np.array(json.loads(frames.read_text()))[::2]
    line = LineString(r[:, 1:3])
    covered = line.simplify(3).buffer(58, quad_segs=3)
    # The primary race carriageway includes both sides of the Bund and any
    # offset between mapped through-lane centrelines. Do not root trees there.
    left = list(
        zip(r[:, 1] - r[:, 4] * (r[:, 6] - 0.60), r[:, 2] + r[:, 3] * (r[:, 6] - 0.60))
    )
    right = list(
        zip(r[:, 1] - r[:, 4] * (r[:, 7] + 0.60), r[:, 2] + r[:, 3] * (r[:, 7] + 0.60))
    )
    from shapely.geometry import Polygon

    pavement = shapely.make_valid(Polygon(left + right[::-1]))
    keys = set()
    for x, z in r[:, 1:3]:
        i, j = math.floor(x / TILE), math.floor(z / TILE)
        for a in range(i - 1, i + 2):
            for b in range(j - 1, j + 2):
                keys.add((a, b))
    shapely.prepare(pavement)
    shapely.prepare(covered)
    candidates = []
    existing = []
    for i, j in sorted(keys):
        if not covered.intersects(
            box(i * TILE, j * TILE, (i + 1) * TILE, (j + 1) * TILE)
        ):
            continue
        h, x, z, tile = sample(ds, i, j)
        smooth = cv2.GaussianBlur(h.astype("float32"), (7, 7), 1.1)
        transform = Affine(PX, 0, x, 0, PX, z)
        shapes = [(covered, 1), (pavement, 0)]
        a, b, c, d = tile.bounds
        for typ, blob, val in db.execute(
            'select kind,geom,data from boxes join features using(id) where hi>=? and lo<=? and bottom>=? and top<=? and kind in ("building","water","road","tree")',
            (a, c, b, d),
        ):
            g = shapely.from_wkb(blob)
            m = json.loads(val)
            if typ == "tree":
                if g.x // TILE == i and g.y // TILE == j and covered.covers(g):
                    ix, iy = int((g.x - x) / PX), int((g.y - z) / PX)
                    if 0 <= ix < SIZE and 0 <= iy < SIZE:
                        existing.append([g.x, g.y, max(4.8, float(h[iy, ix])), 0, 1])
            elif typ == "building" and m[1] < 2.5:
                shapes.append((g.buffer(0.45, quad_segs=1), 0))
            elif typ == "water":
                shapes.append((g, 0))
            elif typ == "road" and m[3] in (0, 1, 2, 3):
                shapes.append(
                    (g.buffer(m[1] / 2 + 0.35, cap_style="flat", quad_segs=2), 0)
                )
        allowed = rasterize(
            shapes, out_shape=h.shape, transform=transform, dtype="uint8"
        )
        best = np.where(allowed > 0, smooth, 0)
        maximum = cv2.dilate(best, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
        mask = ((best >= 5.0) & (best >= maximum - 0.025)).astype("uint8")
        _, labels, stats, centroids = cv2.connectedComponentsWithStats(mask, 8)
        inside = (
            cv2.distanceTransform((smooth > 3.1).astype("uint8"), cv2.DIST_L2, 3) * PX
        )
        for idx, (cx, cy) in enumerate(centroids[1:], 1):
            ix, iy = round(cx), round(cy)
            if not (PAD <= ix < SIZE - PAD and PAD <= iy < SIZE - PAD):
                continue
            if not allowed[iy, ix] or best[iy, ix] < 5:
                continue
            tx, tz = x + (ix + 0.5) * PX, z + (iy + 0.5) * PX
            height = min(29.0, float(h[iy, ix]))
            if height < 4 or inside[iy, ix] < 1.6:
                continue
            crown = min(13.0, max(3.2, min(height * 0.90, inside[iy, ix] * 1.9 + 2)))
            candidates.append([tx, tz, height, crown, 0])
    # Recorded OSM trunks take precedence over a local maximum inferred from crown cover.
    grid = {}
    out = []
    for x, z, h, w, exact in sorted(existing, key=lambda v: (v[0], v[1])) + sorted(
        candidates, key=lambda v: -v[2]
    ):
        i, j = math.floor(x / 7), math.floor(z / 7)
        h = min(h, 29)
        w = w or min(11, max(3.3, h * 0.68))
        if pavement.covers(shapely.Point(x, z)):
            continue
        if any(
            (x - xx) ** 2 + (z - zz) ** 2 < (2.2 if exact else 0.46 * (w + ww)) ** 2
            for a in range(i - 2, i + 3)
            for b in range(j - 2, j + 3)
            for xx, zz, ww in grid.get((a, b), [])
        ):
            continue
        grid.setdefault((i, j), []).append((x, z, w))
        out.append([round(x, 1), round(z, 1), round(h, 1), round(float(w), 1), exact])
    path = asset / "routes" / frames.stem / "canopy.json"
    path.write_text(
        json.dumps(
            {
                "crowns": out,
                "source": "WRI/Meta High Resolution Canopy Height Maps v2 (CC BY 4.0); OpenStreetMap contributors (ODbL 1.0). Crown peaks are inferred from satellite data; OSM mapped trunks have flag 1.",
            },
            separators=(",", ":"),
        )
        + "\n"
    )
    print(frames.stem, len(out), sum(v[4] for v in out), flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("database", type=Path)
    p.add_argument("frames", type=Path)
    p.add_argument("asset", type=Path)
    p.add_argument("tiffs", type=Path, nargs="+")
    args = p.parse_args()
    ds = []
    for f in args.tiffs:
        t = rasterio.open(f)
        l, b, r, n = transform_bounds(t.crs, "EPSG:4326", *t.bounds)
        ds.append(
            (t, box((l - LON) * MX, (LAT - n) * MZ, (r - LON) * MX, (LAT - b) * MZ))
        )
    with sqlite3.connect(args.database) as db:
        for f in sorted(args.frames.glob("*.json")):
            build(db, ds, f, args.asset)
    for t, _ in ds:
        t.close()
