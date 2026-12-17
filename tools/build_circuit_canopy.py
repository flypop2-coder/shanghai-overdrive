"""Sample WRI/Meta CHMv2 across the venue and share crowns with the city tiles.

Usage: python tools/build_circuit_canopy.py /path/to/1321211020.tif
Requires rasterio, numpy, OpenCV and shapely. No source raster is embedded.
"""
from collections import defaultdict
from pathlib import Path
import json
import math
import sys

import cv2
import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.transform import from_origin, from_bounds
from rasterio.warp import reproject, Resampling
from shapely.geometry import Polygon, LineString, box

BASE = Path(__file__).resolve().parents[1]
ROUTE = BASE/'dist/assets/routes/shanghai-circuit'
TILES = BASE/'dist/assets/city-world/tiles'
read = lambda p: json.loads(p.read_bytes())


def write(p, data):
    p.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')


def sample(path):
    survey = read(BASE/'tools/surveys/shanghai-circuit-trackside.json')
    venue = Polygon(survey['venueBoundary']).buffer(12)
    left,top,right,bottom = venue.bounds
    w,h = math.ceil(right-left),math.ceil(bottom-top)
    mx = 111195*math.cos(math.radians(31.226))
    extent = [121.496+left/mx,31.226-(top+h)/111195,121.496+(left+w)/mx,31.226-top/111195]
    height = np.zeros((h,w),dtype='uint8')
    with rasterio.open(path) as src:
        reproject(rasterio.band(src,1),height,src_nodata=255,dst_nodata=0,dst_crs='EPSG:4326',
                  dst_transform=from_bounds(*extent,w,h),resampling=Resampling.bilinear)
    if height.max()<5: raise ValueError('No canopy height samples for the circuit extent')
    # OSM buildings, service roads, waters, and the independently modelled paddock gardens.
    city=read(ROUTE/'city.json')
    excluded=[Polygon(r).buffer(1.3) for _,base,r,*_ in city['buildings'] if base<4 and len(r)>2]
    excluded.extend(Polygon(r).buffer(.8) for r in city['water'] if len(r)>2)
    excluded.extend(LineString(row[1]).buffer(row[2]*.5+1) for row in city['roads'] if len(row[1])>1)
    excluded.append(LineString(read(ROUTE/'track.json')['points']).buffer(11))
    infield=read(ROUTE/'grand-prix-infield.json')
    excluded.append(box(*next(g['bounds'] for g in infield['groups'] if 'lake' in g['id'])))
    mask=rasterize([(venue,1),*((p,0) for p in excluded if not p.is_empty)],out_shape=(h,w),
                   transform=from_origin(left,top,1,-1),fill=0,dtype='uint8')
    smooth=cv2.GaussianBlur(height.astype('float32'),(7,7),1.5)
    maxima=cv2.dilate(smooth,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15)))
    peaks=((smooth>=5.5)&(smooth>=maxima-.025)&(mask>0)).astype('uint8')
    _,_,_,centers=cv2.connectedComponentsWithStats(peaks)
    tree_width=cv2.distanceTransform((smooth>3.1).astype('uint8'),cv2.DIST_L2,3)
    candidates=[]
    for px,py in centers[1:]:
        i,j=round(px),round(py)
        if mask[j,i] and peaks[j,i]:
            z=round(top+j+.5,1); x=round(left+i+.5,1)
            high=round(min(27,float(height[j,i])),1)
            width=round(max(3,min(12,high*.88,tree_width[j,i]*1.8+1.6)),1)
            candidates.append([x,z,high,float(width),0])
    tiles={}
    index=read(TILES/'index.json')
    size=index['size']; old_trees=0
    originals=[]
    for i,j in index['tiles']:
        if not venue.intersects(box(i*size,j*size,(i+1)*size,(j+1)*size)): continue
        p=TILES/f'{i}_{j}.json'
        tile=read(p)
        tiles[i,j]=tile
        old_trees+=len(tile['t'])
        originals.extend(tile['t'])
    # Both modes share a physical tree. Mapped trunks and the original route
    # canopy take precedence over new height-map candidates within the same crown.
    route=read(ROUTE/'canopy.json')
    rows=[]; buckets=defaultdict(list)
    def add(tree,spacing):
        x,z=tree[:2]; i,j=math.floor(x/12), math.floor(z/12)
        if any(math.hypot(x-a,z-b)<spacing for k in range(i-1,i+2) for l in range(j-1,j+2)
               for a,b in buckets[k,l]): return False
        buckets[i,j].append((x,z));rows.append(tree);return True
    for t in route['crowns']: add(t,1)
    from shapely.geometry import Point
    for row in originals:
        if venue.covers(Point(row[:2])):
            x,z=row[:2]
            if len(row)>2: add([x,z,*row[2:4],0],4)
            else: add([x,z,7,4.2,1],4)
    new=0
    for row in sorted(candidates,key=lambda r:(-r[2],r[0],r[1])):
        if add(row,11):
            key=math.floor(row[0]/size),math.floor(row[1]/size)
            tiles[key]['t'].append(row[:4])
            new+=1
    route['crowns']=rows
    route['source']='WRI/Meta CHMv2, CC BY 4.0, and © OpenStreetMap contributors, ODbL. Venue-wide crown peaks and heights are inferred from remote sensing, with mapped trees retained. Individual crowns in dense stands are generalized.'
    route['heightSource']='https://registry.opendata.aws/dataforgood-fb-forestsv2/'
    write(ROUTE/'canopy.json',route)
    if new:
        index['counts']['t']+=sum(len(t['t']) for t in tiles.values())-old_trees
        for (i,j),d in tiles.items():write(TILES/f'{i}_{j}.json',d)
        write(TILES/'index.json',index)
    print(f'{len(rows)} game crowns in the precinct, {new} new crown peaks shared with the city')


if __name__=='__main__':
    sample(sys.argv[1])
