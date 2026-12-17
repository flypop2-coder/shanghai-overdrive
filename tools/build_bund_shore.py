"""Extract the actual water/land interface from the tiled Shanghai water survey.

Both the position of the water sounds and the wave return against a quay come
from this boundary. Joining polygons before cutting the study area eliminates
the internal edges of the streaming tiles (including the Huangpu/Suzhou mouth).
"""
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
from shapely import contains_xy
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'dist/assets'
SURVEY = (-4500, -3350, 2050, 1850)
IMAGE_ORIGIN = (-1680, -2296)
IMAGE_SIZE = (1024, 1280)
PIXEL = 2


def river_bank():
    source = json.loads((ASSETS / 'city-world/flight-water.json').read_bytes())
    region = box(*SURVEY)
    tiles = []
    for key, items in source['tiles'].items():
        i, j = map(int, key.split('_'))
        scale = source['size']
        if region.buffer(450).intersects(box(i*scale, j*scale, (i+1)*scale, (j+1)*scale)):
            tiles.extend(Polygon(outer, holes).buffer(0) for outer, holes in items)
    polygons = unary_union(tiles)
    river = next(poly for poly in polygons.geoms if poly.contains(Point(-630, -1450)))
    shore = river.boundary.intersection(region)
    return river, [line for line in shore.geoms if line.length > .1]


def channel_width(river, a, b):
    # Intersect the actual opposite bank on a cross-section normal to the quay.
    x,z = (a[0]+b[0])*.5, (a[1]+b[1])*.5
    dx,dz = b[0]-a[0], b[1]-a[1]
    length = math.hypot(dx,dz) or 1
    nx,nz = -dz/length, dx/length
    if not river.covers(Point(x+nx*.5,z+nz*.5)): nx,nz=-nx,-nz
    cross = LineString([(x+.7*nx,z+.7*nz),(x+1000*nx,z+1000*nz)])
    hits = river.boundary.intersection(cross)
    if hits.is_empty: return 0
    return round(Point(x,z).distance(hits))


def write_lines(river, lines):
    flow = np.asarray(Image.open(ASSETS / 'shanghai/river-flow.png'))
    paths = []
    for line in lines:
        points = [[round(x,1),round(z,1)] for x,z in line.coords]
        previous = None
        for a,b in zip(points,points[1:]):
            x,z = (a[0]+b[0])/2, (a[1]+b[1])/2
            label = int(flow[int((z+4096)/8),int((x+6656)/8),3] > 192)
            if label != previous:
                paths.append([label,[a],[]])
                previous = label
            paths[-1][1].append(b)
            paths[-1][2].append(channel_width(river,a,b))
    source = {'attribution':'© OpenStreetMap contributors · ODbL 1.0',
              'bounds':SURVEY, 'imageOrigin':IMAGE_ORIGIN, 'imageSize':IMAGE_SIZE,
              'pixelMetres':PIXEL, 'rivers':['huangpu','suzhou'], 'paths':paths}
    (ROOT/'src/bund-shoreline.json').write_text(json.dumps(source, ensure_ascii=False,separators=(',',':'))+'\n')


def write_field(river, lines):
    width,height = IMAGE_SIZE
    x0,z0 = IMAGE_ORIGIN
    y,x = np.ogrid[:height,:width]
    water = contains_xy(river, x0+(x+.5)*PIXEL, z0+(y+.5)*PIXEL)
    nearest = np.full((height,width), 56.**2, np.float32)
    normals = np.zeros((height,width,2), np.float32)
    for line in lines:
        for (ax,az),(bx,bz) in zip(line.coords, list(line.coords)[1:]):
            dx,dz=bx-ax,bz-az
            length=dx*dx+dz*dz
            if not length: continue
            x1=max(0,math.floor((min(ax,bx)-56-x0)/PIXEL)); x2=min(width,math.ceil((max(ax,bx)+56-x0)/PIXEL))
            z1=max(0,math.floor((min(az,bz)-56-z0)/PIXEL)); z2=min(height,math.ceil((max(az,bz)+56-z0)/PIXEL))
            if x2<=x1 or z2<=z1: continue
            xs=x0+(np.arange(x1,x2)+.5)*PIXEL-ax
            zs=z0+(np.arange(z1,z2)[:,None]+.5)*PIXEL-az
            t=np.clip((xs*dx+zs*dz)/length,0,1)
            nx,nz=xs-dx*t,zs-dz*t
            squared=nx*nx+nz*nz
            current=nearest[z1:z2,x1:x2]
            closer=squared<current
            current[closer]=squared[closer]
            norm=np.maximum(np.sqrt(squared),1.e-6)
            normal=normals[z1:z2,x1:x2]
            normal[:,:,0][closer]=(nx/norm)[closer]; normal[:,:,1][closer]=(nz/norm)[closer]
    sign=np.where(water,1,-1)
    rgba=np.empty((height,width,3),np.uint8)
    rgba[:,:,0]=np.clip(np.rint((np.sqrt(nearest)*sign+8)*4),0,255)
    rgba[:,:,1:]=np.rint(127.5+127.5*normals*sign[:,:,None])
    Image.fromarray(rgba).save(ASSETS/'shanghai/bund-bank-field.png',optimize=True)


if __name__ == '__main__':
    river, lines = river_bank()
    write_lines(river, lines)
    write_field(river, lines)
