"""Project Shanghai's 2026 public imagery onto the campus survey's one-metre grid.

The build emits vector planting areas, roof colours and tree positions only.
An existing 1650 x 1250 reference image with the same registration can be reused.
"""
import concurrent.futures
from urllib.request import urlopen

import cv2
import numpy as np
from rasterio.features import shapes
from shapely.geometry import Polygon, shape
from shapely.ops import unary_union

from build_course_scenery import LON, LAT, MX, MZ

SOURCE = 'https://map4.shanghai-map.net/arcgis/rest/services/shyx2026/MapServer'
LEFT, TOP, WIDTH, HEIGHT = 17700, 32550, 1650, 1250


def image(path):
    if path:
        bgr = cv2.imread(str(path))
        if bgr is None or bgr.shape[:2] != (HEIGHT, WIDTH):
            raise ValueError('Expected a 1 m orthophoto from world (17700,32550), 1650 by 1250 pixels')
        return bgr
    level = 18
    step = 5.364418029785158e-6
    px = np.floor((180+LON+(LEFT+np.arange(WIDTH))/MX)/step).astype(int)
    py = np.floor((90-LAT+(TOP+np.arange(HEIGHT))/MZ)/step).astype(int)
    x0, y0 = px[0]//256, py[0]//256
    mosaic = np.empty(((py[-1]//256-y0+1)*256, (px[-1]//256-x0+1)*256, 3),'uint8')

    def fetch(cell):
        x,y=cell
        with urlopen(f'{SOURCE}/tile/{level}/{y}/{x}',timeout=30) as stream:
            data=cv2.imdecode(np.frombuffer(stream.read(),dtype='uint8'),cv2.IMREAD_COLOR)
        if data is None or data.shape[:2]!=(256,256):
            raise ValueError(f'Incomplete Shanghai image tile {x}/{y}')
        return x,y,data

    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        for x,y,tile in pool.map(fetch,((x,y) for x in range(x0,px[-1]//256+1) for y in range(y0,py[-1]//256+1))):
            mosaic[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256] = tile
    return mosaic[(py-y0*256)[:,None],(px-x0*256)[None,:]]


def cover(bgr,campus,usable,transform,left,top):
    h,w=usable.shape
    bgr=bgr[top-TOP:top-TOP+h,left-LEFT:left-LEFT+w]
    blue,green,red=cv2.split(bgr.astype('float32'))
    foliage=((green-red>4) & (green-blue>11) & (green>42)).astype('uint8')
    canopyTone=(cv2.GaussianBlur(foliage.astype('float32'),(7,7),1.8)>.57)
    # Crown texture separates wooded gardens from smooth playing fields and cut turf.
    light=cv2.cvtColor(bgr,cv2.COLOR_BGR2GRAY).astype('float32')
    deviation=np.abs(light-cv2.GaussianBlur(light,(11,11),2.5))
    leafy=canopyTone & (cv2.GaussianBlur(deviation,(13,13),3)>3.5)
    covermask=cv2.morphologyEx(foliage,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)))
    covermask=cv2.morphologyEx(covermask,cv2.MORPH_OPEN,np.ones((5,5),'uint8'))
    campusArea=unary_union([Polygon(r) for r in campus['grounds']])
    # Linework for roads, roofs, survey lawns and playing surfaces retains priority.
    survey=unary_union([Polygon(s['ring'],s.get('holes',[])) for s in campus['surfaces']])
    free=campusArea.difference(survey)
    turf=[]
    mask=covermask*usable
    for geo,_ in shapes(mask,mask=mask.astype(bool),transform=transform):
        part=shape(geo)
        if part.area<40: continue
        clipped=part.buffer(0).simplify(1.35).intersection(free)
        for g in getattr(clipped,'geoms',[clipped]):
            if g.geom_type=='Polygon' and g.area>=40:
                rings=[[[round(x,1),round(z,1)] for x,z in line.coords[:-1]] for line in [g.exterior,*g.interiors]]
                turf.append(rings)
    roof={}
    for b in campus['buildings']:
        if b.get('external'): continue
        ring=np.rint(np.array(b['ring'])-[left,top]).astype('int32')
        m=np.zeros((h,w),'uint8')
        cv2.fillPoly(m,[ring],1)
        for r in b.get('holes',[]):
            cv2.fillPoly(m,[np.rint(np.array(r)-[left,top]).astype('int32')],0)
        m=cv2.erode(m,np.ones((5,5),'uint8'))
        mask=(m>0) & (foliage==0)
        if mask.sum()<15:continue
        # A central trimmed sample suppresses skylights, eaves, and shade.
        rgb=np.median(bgr[mask],axis=0)[::-1].astype(int)
        roof[b['id']]=int((rgb[0]<<16) + (rgb[1]<<8) + rgb[2])
    return leafy,turf,roof
