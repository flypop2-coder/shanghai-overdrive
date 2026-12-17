"""Derive supplemental water from the existing OSM street atlas (Shapely 2).

Run after rebuilding the flight-water or street-map layers. Only add surfaces
outside the original 3D neighbourhoods. Do not replace the registered river
banks. Output cells follow exactly the same convention as flight-water.json.
"""
from pathlib import Path
from collections import Counter
import gzip
import json

import shapely
from shapely.geometry import box, Polygon

assets = Path(__file__).resolve().parents[1] / 'dist/assets'
world = assets / 'city-world'


def polygons(shape):
    if shape.is_empty:
        return
    if shape.geom_type == 'Polygon':
        yield shape
    elif hasattr(shape, 'geoms'):
        for part in shape.geoms:
            yield from polygons(part)


def path(ring):
    return [[round(x, 1), round(z, 1)] for x, z in list(ring.coords)[:-1]]


def build():
    wet = json.loads((world / 'flight-water.json').read_bytes())
    size = wet['size']
    base = json.loads((world / 'tiles/index.json').read_bytes())
    original = set(map(tuple, base['tiles']))
    extent = json.loads((world / 'ground.json').read_bytes())['extent']
    atlas = json.loads((assets / 'street-map/index.json').read_bytes())
    detail = next(level for level in atlas['levels'] if level['id'] == 'detail')
    assert detail['size'] == 2 * size and base['size'] == size
    cells, counts = {}, Counter()
    for x, z in sorted(map(tuple, detail['tiles'])):
        source = None
        for i in (2*x, 2*x+1):
            for j in (2*z, 2*z+1):
                l, t = i*size, j*size
                if (i, j) in original or not (extent[0] <= l < extent[2] and extent[1] <= t < extent[3]):
                    continue
                if source is None:
                    tile = json.loads((assets / f'street-map/detail/{x}_{z}.json').read_bytes())
                    source = shapely.union_all([shapely.make_valid(Polygon(r, holes)) for r, *holes in tile['w']])
                key = f'{i}_{j}'
                patch = source.intersection(box(l, t, l+size, t+size))
                if patch.is_empty:
                    continue
                prior = wet['tiles'].get(key)
                if prior:
                    # Avoid a second sliver on the surveyed river margin.
                    bank = shapely.union_all([shapely.make_valid(Polygon(r, holes)) for r, holes in prior])
                    patch = shapely.union_all([p for p in polygons(patch) if not p.intersects(bank)])
                shapes = sorted(polygons(shapely.set_precision(patch, .1)), key=lambda p:p.bounds)
                rows = [[path(p.exterior), [path(h) for h in p.interiors]] for p in shapes if p.area >= .55]
                if rows:
                    cells[key] = rows
                    counts['cells'] += 1
                    counts['polygons'] += len(rows)
    data = dict(size=size, counts=dict(counts), tiles=cells,
                source='© OpenStreetMap contributors, ODbL 1.0. See street-map/index.json')
    text = json.dumps(data, separators=(',', ':'), ensure_ascii=False).encode()
    (world / 'blocks/water.json.gz').write_bytes(gzip.compress(text, compresslevel=9, mtime=0))
    print(counts)


if __name__ == '__main__':
    build()
