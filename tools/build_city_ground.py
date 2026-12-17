"""Project the original Sentinel-2 scenes once for the connected Shanghai map."""
import argparse
import json
import math
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject

from build_route_atlas import ORIGIN, SCALE

def build(assets, tifs):
    catalog = json.loads((assets / 'routes/catalog.json').read_text())
    box = [min(r['extent'][i] for r in catalog) for i in (0, 1)]
    box += [max(r['extent'][i] for r in catalog) for i in (2, 3)]
    left, top = (4096 * math.floor(v / 4096) for v in box[:2])
    right, bottom = (4096 * math.ceil(v / 4096) for v in box[2:])
    width, height = (right-left)//24, (bottom-top)//24
    transform = from_bounds(ORIGIN[0]+left/SCALE[0], ORIGIN[1]-bottom/SCALE[1],
                            ORIGIN[0]+right/SCALE[0], ORIGIN[1]-top/SCALE[1], width, height)
    rgb = np.zeros((3, height, width), dtype=np.uint8)
    for path in tifs:
        with rasterio.open(path) as image:
            for i, dest in enumerate(rgb):
                reproject(rasterio.band(image, i+1), dest, src_nodata=0, dst_nodata=0,
                          dst_transform=transform, dst_crs='EPSG:4326', init_dest_nodata=False,
                          num_threads=2, resampling=Resampling.bilinear)
    folder = assets/'city-world'
    folder.mkdir(exist_ok=True)
    Image.fromarray(rgb.transpose(1, 2, 0)).save(folder/'shanghai.webp', quality=83, method=5)
    (folder/'ground.json').write_text(json.dumps(dict(extent=[left, top, right, bottom],
        image='shanghai.webp', attribution='Contains modified Copernicus Sentinel data 2026',
        scenes=[t.stem for t in tifs]), ensure_ascii=False)+'\n')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('assets', type=Path)
    parser.add_argument('tifs', nargs='+', type=Path)
    args = parser.parse_args()
    build(args.assets, args.tifs)
