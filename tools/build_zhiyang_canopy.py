"""North Bund crowns from WRI/Meta CHMv2 (CC BY 4.0), tile 1321211021.tif.

Run with a local copy of the COG or a GDAL /vsicurl/ URL. Only one window
is needed. Positions describe estimated canopy peaks, not surveyed trunks.
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.windows import Window
from shapely import LineString, Polygon, box, contains_xy, prepare, union_all

BASE = Path(__file__).resolve().parent
SURVEY = BASE / 'surveys'
LON, LAT = 121.496, 31.226
MZ, MX = 111195, 111195 * math.cos(math.radians(LAT))


def canopy(dataset):
    tile = json.loads((BASE.parent/'dist/assets/city-world/tiles/0_-3.json').read_text())
    layout = json.loads((SURVEY/'zhiyang.json').read_text())
    park = union_all([Polygon(r, h).buffer(0) for r, h in tile['g']])
    park = park.intersection(box(375, -2865, 965, -2745))
    gaps = [Polygon(r, h).buffer(1.5) for r, h in tile['w']]
    gaps.extend(Polygon(r, h).buffer(1.7) for _, r, _, _, h, *_ in tile['b'])
    gaps.extend(LineString(line).buffer(w/2 + 1.2) for _, w, line, layer, *_ in tile['r'] if layer >= 0)
    for name, margin in [('track', 4.1), ('platform', 7.3), ('westWalk', 2.5), ('haiping', 3.2), ('garden', 2.1)]:
        gaps.append(LineString(layout[name]).buffer(margin))
    gaps.extend(LineString(line).buffer(2.5) for line in layout['links'])
    return sample_area(dataset, park.difference(union_all(gaps)), tile['t'])


def sample_area(dataset, area, existing):
    prepare(area)
    to_grid = Transformer.from_crs(4326, dataset.crs, always_xy=True)
    to_lonlat = Transformer.from_crs(dataset.crs, 4326, always_xy=True)
    west, north, east, south = area.bounds
    top, left = dataset.index(*to_grid.transform(LON+west/MX, LAT-north/MZ))
    bottom, right = dataset.index(*to_grid.transform(LON+east/MX, LAT-south/MZ))
    high = dataset.read(1, window=Window(left-8, top-8, right-left+17, bottom-top+17))
    # Smooth in each axis then thin local maxima on a disc of ~4 m radius.
    heights = np.minimum(high, 28).astype('float32')
    for axis in (0, 1):
        heights = sum(np.roll(heights, i-2, axis)*w/16 for i, w in enumerate([1,4,6,4,1]))
    peaks = heights > 4.3
    for i in range(-4, 5):
        for j in range(-4, 5):
            if i*i+j*j <= 16:
                peaks &= heights >= np.roll(heights, (i, j), (0, 1))
    # In broad interlocking crowns only a few local maxima survive. Fill in
    # at actual high pixels, with spacing tied to each pair of canopy widths.
    rows, cols = np.where(peaks | (heights>=6))
    t = dataset.transform
    lon, lat = to_lonlat.transform(t.c+t.a*(cols+left-7.5), t.f+t.e*(rows+top-7.5))
    xs, zs = np.round((lon-LON)*MX,1), np.round((LAT-lat)*MZ,1)
    indices = np.flatnonzero(contains_xy(area,xs,zs))
    ranks = heights[rows,cols]+30*peaks[rows,cols]
    roots = [(p[0],p[1],p[3] if len(p)>3 else 6) for p in existing]
    result = []
    for k in indices[np.argsort(-ranks[indices],kind='stable')]:
        x, z = float(xs[k]), float(zs[k])
        h = min(22, round(float(heights[rows[k],cols[k]]),1))
        w = round(min(11,h*.78),1)
        factor = .31 if peaks[rows[k],cols[k]] else .395
        if any(math.hypot(x-u,z-v)<max(4.2,(w+d)*factor) for u,v,d in roots):
            continue
        result.append([x,z,h,w])
        roots.append((x,z,w))
    return sorted(result)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('raster')
    with rasterio.open(cli.parse_args().raster) as ds:
        trees = canopy(ds)
    assert trees, 'Check raster bounds and units'
    (SURVEY/'zhiyang-crowns.json').write_text(json.dumps(trees,separators=(',',':'))+'\n')
    print(len(trees),'estimated crowns, heights',min(t[2] for t in trees),max(t[2] for t in trees))
