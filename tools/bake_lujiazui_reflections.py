"""Bake angular skyline profiles from the game's surveyed Shanghai footprints.
Run from the project root with NumPy, Pillow and Shapely 2.
"""

import json
from pathlib import Path
import numpy as np
from PIL import Image
from shapely import make_valid, union_all
from shapely.geometry import Polygon, Point, box

ASSETS = Path(__file__).resolve().parents[1] / "dist/assets"
DISTRICT = ASSETS / "shanghai"
ANGLES, LEVELS, COLUMNS = 256, 5, 4


def read(path):
    return json.loads(path.read_text())


def bake():
    survey, city = read(DISTRICT / "districts.json"), read(ASSETS / "city.json")
    water = [make_valid(Polygon(ring)) for ring in city["water"]]
    river = (
        union_all([p for p in water if p.area > 150000])
        .buffer(5, quad_segs=2)
        .buffer(-4.98, quad_segs=2)
    )
    land = next(
        p
        for p in box(-1250, -3450, 2800, 400).difference(river).geoms
        if p.contains(Point(500, -1062))
    )
    elevations = read(ASSETS.parent.parent / "src/lujiazui-elevations.json")
    buildings = [{**b, **elevations.get(b["id"], {})} for b in survey["buildings"]]
    edges = []
    targets = {}
    owners = {}
    for b in buildings:
        key = b.get("parent", b["id"])
        for poly in b["poly"]:
            p = Polygon(poly[0]).representative_point()
            in_pudong = land.covers(p)
            if in_pudong:
                owners[b["id"]] = key
            h = max(b["h"], b.get("apex", 0))
            if in_pudong and (key not in targets or targets[key][2] < h):
                targets[key] = (p.x, p.y, h)
            if h < 5 or b.get("covered"):
                continue
            ring = poly[0]
            for a, c in zip(ring, ring[1:] + ring[:1]):
                edges.append([*a, c[0] - a[0], c[1] - a[1], h, key])
    # Imported landmark envelopes participate in neighbours' reflections too.
    # Exclude a tower's own parent and all siblings when tracing from inside it.
    az = (np.arange(ANGLES) + 0.5) * 2 * np.pi / ANGLES - np.pi
    rx, rz = np.cos(az), np.sin(az)
    data = np.array([e[:5] for e in edges])
    groups = np.array([e[5] for e in edges])
    atlas = np.zeros(
        ((len(targets) + COLUMNS - 1) // COLUMNS * LEVELS, ANGLES * COLUMNS, 3),
        dtype=np.uint8,
    )
    lookup = {}
    for slot, (key, (x, z, height)) in enumerate(targets.items()):
        lookup[key] = [slot, round(height, 2)]
        near = (np.hypot(data[:, 0] - x, data[:, 1] - z) < 950) & (groups != key)
        a, b, dx, dz, h = data[near].T
        a, b = a - x, b - z
        den = rx[:, None] * dz - rz[:, None] * dx
        with np.errstate(divide="ignore", invalid="ignore"):
            dist = (a * dz - b * dx) / den
            part = (a * rz[:, None] - b * rx[:, None]) / den
        hits = (part >= 0) & (part <= 1) & (dist > 3) & (dist < 950)
        for level in range(LEVELS):
            angles = np.where(
                hits, np.arctan2(h - height * level / (LEVELS - 1), dist), -np.pi / 2
            )
            idx = np.argmax(angles, axis=1)
            top = angles[np.arange(ANGLES), idx]
            depth = np.where(top > -np.pi / 2, dist[np.arange(ANGLES), idx], 950)
            row = atlas[
                slot // COLUMNS * LEVELS + level,
                (slot % COLUMNS) * ANGLES : (slot % COLUMNS + 1) * ANGLES,
            ]
            row[:, 0] = np.rint(255 * (0.5 + top / np.pi))
            row[:, 1] = np.rint(255 * np.minimum(1, depth / 950))
    Image.fromarray(atlas).save(DISTRICT / "pudong-reflections.png", optimize=True)
    (DISTRICT / "pudong-reflections.json").write_text(
        json.dumps(
            {
                "columns": COLUMNS,
                "levels": LEVELS,
                "rows": atlas.shape[0],
                "buildings": {i: lookup[key] for i, key in owners.items()},
            },
            separators=(",", ":"),
        )
        + "\n"
    )


if __name__ == "__main__":
    bake()
