"""Measure roadside canopy and hedge runs in the Shanghai municipal orthophoto.
Usage: python tools/survey_huaihai_west_verges.py shanghai.osm.pbf orthophoto-cache
Only coordinates and dimensions are distributed. Individual trunks below merged
crowns and hedge heights are estimates. The carriageway median is excluded.
"""
import gzip
import json
import math
import sys
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from build_hengfu_blocks import Aerial
from wukang_west_show import Survey, SOUTH, NORTH

def load(p):
    return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())

pbf, cache=sys.argv[1:]
base=Path('dist/assets/streets/hengfu')
survey=Survey()
survey.apply_file(pbf,locations=True,idx='flex_mem')
axes=unary_union([survey.roads[i]['line'] for i in (*SOUTH,*NORTH)])
coverage=axes.buffer(20)
aerial=Aerial(Path(cache),coverage.bounds)
aerial.load(coverage)
buildings=[]
for key,rev in load(Path('src/wukang-building-tiles.json')).items():
    tx,tz=map(int,key.split('_'))
    for _,_,bottom,_,rings,_ in load(base/f'buildings/{key}.{rev}.json.gz')['rows']:
        if bottom>3:continue
        contours=[]
        for raw in rings:
            points=np.array(raw).reshape(-1,2).cumsum(axis=0)/10+np.array([tx,tz])*1024
            contours.append(points)
        p=Polygon(contours[0],contours[1:])
        if coverage.intersects(p):buildings.append(p)
walls=unary_union(buildings)
road_clear=unary_union([l.buffer(2.0 if k in ('service','path','footway') else 4.1)
    for l,k,f,area in survey.access if f!='sidewalk' and k not in ('cycleway','pedestrian') and coverage.intersects(l)])
existing=[(x,z) for x,z,*_ in load(base/'blocks.json.gz')['crowns']]
for tx in range(-8,-5):
    for tz in [2,3]:
        tile=Path(f'dist/assets/city-world/tiles/{tx}_{tz}.json')
        if tile.exists():existing.extend((x,z) for x,z,*_ in load(tile).get('t',[]))
trees=[]; beds=[]
def runs(mask):
    start=None
    for i,on in enumerate([*mask,False]):
        if on and start is None:start=i
        if not on and start is not None:
            yield start,i
            start=None

for way in (*SOUTH,*NORTH):
    line=survey.roads[way]['line'];half=4 if way==SOUTH[0] else 4.45 if way in SOUTH else 6
    stations=np.arange(5,line.length-5,.8)
    pts=np.array([line.interpolate(s).coords[0] for s in stations])
    direction=np.gradient(pts,axis=0);direction/=np.linalg.norm(direction,axis=1)[:,None]
    normals=direction[:,[1,0]]*[-1,1]
    offsets=np.arange(.58,9.3,.55)
    samples=pts[:,None,:]+normals[:,None,:]*(half+offsets[None,:,None])
    rgb=aerial.sample(samples[:,:,0],samples[:,:,1]).astype(float)
    red,green,blue=rgb.transpose(2,0,1)
    vegetation=(green>red*1.055)&(green>blue*1.12)&(green>38)
    def point(i,offset):return np.round(pts[i]+normals[i]*(half+offset),2).tolist()
    # Only anchor a trunk where green coverage is visible over the pavement.
    near=vegetation[:,:8]
    for a,b in runs(near.sum(axis=1)>=4):
        length=(b-a)*.8
        if length<3.15:continue
        for f in (np.arange(max(1,round(length/9)))+.5)/max(1,round(length/9)):
            i=min(b-1,a+int(f*(b-a)));depth=offsets[:8][near[i]].mean()
            x,z=point(i,depth);p=Point(x,z)
            if walls.distance(p)<1.25 or road_clear.distance(p)<1 or any(math.hypot(x-X,z-Z)<4.5 for X,Z in existing):continue
            size=min(7.1,max(3.2,length*.72))
            trees.append([x,z,round(3.1+size*.56,1),round(size,1)])
            existing.append((x,z))
    # Beds occupy the back edge of the sidewalk. Only spans with a continuous
    # band of green pixels several metres wide are emitted.
    far=vegetation[:,9:]
    for a,b in runs(far.sum(axis=1)>=5):
        if b-a<6:continue
        idx=[*range(a,b,3),b-1]
        inner=[];outer=[]
        for i in dict.fromkeys(idx):
            off=offsets[9:][far[i]]
            inner.append(point(i,off[0]+.15));outer.append(point(i,off[-1]-.15))
        area=shapely.make_valid(Polygon([*inner,*reversed(outer)])).difference(walls.buffer(.14)).difference(road_clear)
        for part in shapely.get_parts(area):
            if part.geom_type!='Polygon' or part.area<5:continue
            part=part.simplify(.24);ring=[[round(x,1),round(z,1)] for x,z in part.exterior.coords[:-1]]
            if len(ring)>=3:beds.append(ring)
out=Path('src/huaihai-west-verges.json')
out.write_text(json.dumps(dict(trees=trees,beds=beds),separators=(',',':'))+'\n')
print(len(trees),'tree crowns',len(beds),'roadside planted strips')
