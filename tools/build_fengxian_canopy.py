"""Extract the campus landscape's crown-height peaks after the Fengxian scene and roads are built.

Run with the WRI/Meta CHMv2 Shanghai quadkey 1321211032 GeoTIFF. Road, sports,
building and water masks come from the shipped game geometry. No orthophoto is embedded.
"""
import argparse
from collections import defaultdict
import json
import math
from pathlib import Path

import cv2
import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.transform import Affine, from_bounds
from rasterio.warp import reproject, Resampling
import shapely
from shapely.geometry import LineString, Point, Polygon

from build_course_scenery import LON, LAT, MX, MZ
import fengxian_ortho as ortho

ASSETS = Path(__file__).resolve().parents[1] / 'dist/assets'
read = lambda path: json.loads(path.read_bytes())


def build(source, campus, imagery_path=None):
    outlines = [Polygon(campus['boundary']), *(Polygon(b['ring']) for b in campus['buildings'])]
    area = shapely.union_all(outlines).buffer(165)
    xmin, zmin, xmax, zmax = area.bounds
    left, top = math.floor(xmin), math.floor(zmin)
    w, h = math.ceil(xmax)-left, math.ceil(zmax)-top
    transform = Affine(1, 0, left, 0, 1, top)
    height = np.zeros((h, w), dtype='uint8')
    with rasterio.open(source) as src:
        reproject(rasterio.band(src, 1), height, src_nodata=255, dst_nodata=0, dst_crs='EPSG:4326',
                  dst_transform=from_bounds(LON+left/MX, LAT-(top+h)/MZ, LON+(left+w)/MX, LAT-top/MZ,w,h),
                  resampling=Resampling.bilinear)
    if height.max() < 6:
        raise ValueError('Missing CHMv2 samples across the Fengxian campus')

    tile_dir = ASSETS / 'city-world/tiles'
    blocked = [Polygon(b['ring']).buffer(1.5) for b in campus['buildings']]
    for surface in campus['surfaces']:
        if surface['kind'] not in ('grass','lawn','garden','green','meadow','planting'):
            blocked.append(Polygon(surface['ring']).buffer(1))
    for path in campus['paths']:
        blocked.append(LineString(path['points']).buffer(path['width']/2+.75))
    # Main gate forecourt and its colonnade, south of the vehicle entrance.
    blocked.append(Polygon([(18342,33326),(18402,33318),(18413,33371),(18353,33380)]))
    for tx in range(left//1024-1,(left+w)//1024+2):
        for tz in range(top//1024-1,(top+h)//1024+2):
            f = tile_dir/f'{tx}_{tz}.json'
            if not f.exists():
                continue
            tile = read(f)
            for _,ring,base,_,holes,*_ in tile['b']:
                if base < 12:
                    blocked.append(Polygon(ring,holes).buffer(1.5))
            for _,width,points,level,style,*_ in tile['r']:
                if level>=0:
                    blocked.append(LineString(points).buffer(width/2 + (1 if style==0 else .55)))
            blocked.extend(Polygon(r,holes).buffer(.7) for r,holes in tile['w'])
            blocked.extend(Point(t[:2]).buffer(4.5) for t in tile['t'])
    usable = rasterize([(area,1),*((g,0) for g in blocked if not g.is_empty)],
                       out_shape=(h,w),transform=transform,fill=0,dtype='uint8')
    leafy, turf, roof_colors = ortho.cover(ortho.image(imagery_path),campus,usable,transform,left,top)
    smoothed = cv2.GaussianBlur(height.astype('float32'), (9,9), 1.8)
    neighborhood = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13,13))
    peaks = ((smoothed>=4.4) & (smoothed>=cv2.dilate(smoothed,neighborhood)-.025) & (usable==1)).astype('uint8')
    _,_,_,centres = cv2.connectedComponentsWithStats(peaks)
    spread = cv2.distanceTransform((smoothed>=3).astype('uint8'),cv2.DIST_L2,3)
    candidates = []
    for px,py in centres[1:]:
        i,j = round(px),round(py)
        if not peaks[j,i] or spread[j,i]<1.7:
            continue
        high = float(height[j,i])
        width = min(12.5, .88*high, 1.85*float(spread[j,i])+1.2)
        candidates.append([left+i+.5, top+j+.5, round(min(27, high),1), round(max(3.2,width),1)])
    # Newer imagery resolves individual crowns in close rows and low wooded gardens.
    # Sample only textured foliage where the independent height raster also indicates a tree.
    for j in range(4,h-4,6):
        for i in range(4,w-4,6):
            ys,xs=np.where(leafy[j:j+6,i:i+6] & (usable[j:j+6,i:i+6]>0) & (height[j:j+6,i:i+6]>=3))
            if not len(xs): continue
            # Choose the closest canopy pixel to the centre of this 6 m cell.
            k=np.argmin((xs-2.5)**2+(ys-2.5)**2)
            x,z=i+xs[k],j+ys[k]
            high=float(height[z,x])
            candidates.append([left+x+.5,top+z+.5,high,round(min(9.5,max(3.1,high*.81)),1)])
    cells,occupied = defaultdict(list),defaultdict(list)
    for x,z,high,width in sorted(candidates,key=lambda row:(-row[2],row[0],row[1])):
        a,b = int(x//12),int(z//12)
        if any(math.hypot(x-u,z-v) < .49*(width+other) for i in range(a-1,a+2)
               for j in range(b-1,b+2) for u,v,other in occupied[i,j]):
            continue
        cells[f'{int(x//1024)}_{int(z//1024)}'].append([x,z,high,width])
        occupied[a,b].append([x,z,width])
    return {'source':'WRI/Meta High Resolution Canopy Height Maps v2, quadkey 1321211032, CC BY 4.0',
            'sourceUrl':'https://registry.opendata.aws/dataforgood-fb-forestsv2/',
            'method':'Crown peaks and heights inferred from CHMv2 on a one-metre grid. Mapped roadways, footways, playing surfaces, building footprints and water are excluded.',
            'imagery':ortho.SOURCE,'lawns':turf,'roofs':roof_colors,'cells':dict(sorted(cells.items()))}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('raster',type=Path)
    parser.add_argument('--orthophoto',type=Path,help='Reuse an image in the registration documented by fengxian_ortho.py')
    args = parser.parse_args()
    result = build(args.raster,read(ASSETS/'shanghai/fengxian-campus.json'),args.orthophoto)
    (ASSETS/'shanghai/fengxian-canopy.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
    print(sum(map(len,result['cells'].values())), 'crown peaks')
