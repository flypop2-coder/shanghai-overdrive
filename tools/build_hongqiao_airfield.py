"""Build the Hongqiao airfield from X-Plane Gateway 107152 and Shanghai OSM.

uv run --with 'shapely>=2.1' --with osmium python tools/build_hongqiao_airfield.py ZSSS_Scenery_Pack.zip out --pbf shanghai.osm.pbf
The ZIP also works with the distributed airfield-source.zip. Omit --pbf to
rebuild the Gateway-derived pavement, lights, stands, signs and metadata alone.
"""
import argparse
import gzip
import hashlib
import math
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from shapely import constrained_delaunay_triangles, make_valid
from shapely.geometry import LineString, Polygon
from shapely.ops import polygonize, unary_union

from build_pvg_airfield import TILE, convert, encode, point, surfaces

BOUNDARY = 21913346
REFERENCE = {
    '18L/36R': (3400, 45, 'asphalt'), '18R/36L': (3300, 60, 'concrete'),
}
SOURCE = 'https://gateway.x-plane.com/airports/ZSSS/show'
PLAN = 'https://www.shanghaiairport.com/uploadfiles/2024/08/20240805170511033.pdf#page=15'
RESURFACING = 'https://www.gzw.sh.gov.cn/shgzw_zxzx_gqdt/20221020/d8b19af89649459ba7400bb63c8e3bc2.html'


def profile(runway, displacements):
    length, width, finish = REFERENCE[runway['ref']]
    a,b = runway['a'],runway['b']
    surveyed = math.dist(a,b)
    if abs(surveyed-length)>30 or runway['width'] != width:
        raise ValueError(f"Published dimensions disagree with {runway['ref']}")
    # Map projection and survey precision may add a few metres to the length.
    # Retain the surveyed centre and bearing, and register the official length.
    mid = [(x+y)/2 for x,y in zip(a,b)]
    direction = [(y-x)/surveyed for x,y in zip(a,b)]
    runway.update(referenceLength=length,finish=finish,thresholdOffsets=displacements,
                  a=[round(m-d*length/2,3) for m,d in zip(mid,direction)],
                  b=[round(m+d*length/2,3) for m,d in zip(mid,direction)])


def runway_bed(r):
    a,b=r['a'],r['b']
    u=[(y-x)/math.dist(a,b) for x,y in zip(a,b)]
    first=[x-r['overruns'][0]*d for x,d in zip(a,u)]
    last=[x+r['overruns'][1]*d for x,d in zip(b,u)]
    return LineString([first,last]).buffer(r['width']/2+7.5,cap_style='flat')


def single_owner(areas,runways):
    # Runways, exits, stands and infields are all drivable/walkable. Preserve
    # the higher-priority finish exactly once in every intersection.
    claimed=unary_union([runway_bed(r) for r in runways])
    result={}
    for code in (35,31,27,1,50,2):
        if code not in areas:
            continue
        result[code]=areas[code].difference(claimed)
        claimed=claimed.union(areas[code])
    if areas.keys()-result.keys():
        raise ValueError(f"Unmapped pavement finish: {areas.keys()-result.keys()}")
    return result


def collect_osm(pbf,out,stands,hard_surface):
    import osmium
    class Boundary(osmium.SimpleHandler):
        def __init__(self):
            super().__init__()
            self.members=set()
        def relation(self,r):
            if r.id==BOUNDARY:
                self.members={m.ref for m in r.members if m.role=='outer' and m.type=='w'}
    class Survey(osmium.SimpleHandler):
        def __init__(self,edges):
            super().__init__()
            self.edges=edges
            self.boundary=[]
            self.grass=[]
            self.buildings=[]
        def way(self,w):
            if w.id in self.edges:
                self.boundary.append(LineString([point(n.lat,n.lon) for n in w.nodes]))
            if w.tags.get('building') and len(w.nodes)>=4:
                n=w.nodes[0]
                if n.location.valid() and 121.30<n.lon<121.36 and 31.16<n.lat<31.23 and w.is_closed():
                    self.buildings.append(make_valid(Polygon([point(n.lat,n.lon) for n in w.nodes])))
            elif w.tags.get('landuse')=='grass' and len(w.nodes)>=4:
                n=w.nodes[0]
                if n.location.valid() and 121.30<n.lon<121.36 and 31.16<n.lat<31.23:
                    self.grass.append((w.id,make_valid(Polygon([point(n.lat,n.lon) for n in w.nodes]))))
    ids=Boundary();ids.apply_file(str(pbf))
    survey=Survey(ids.members)
    survey.apply_file(str(pbf),locations=True,idx='flex_mem')
    boundary=unary_union(list(polygonize(survey.boundary)))
    if boundary.is_empty:raise ValueError('OSM Hongqiao airport perimeter missing')
    parts=[(way,grass.intersection(boundary)) for way,grass in survey.grass]
    valid=[(way,g) for way,g in parts if g.area>20]
    tiles={}
    for poly in surfaces(unary_union([g for _,g in valid]).simplify(.20).difference(hard_surface)):
        for tri in constrained_delaunay_triangles(poly).geoms:
            a,b,c=[(round(x*10),round(z*10)) for x,z in tri.exterior.coords[:3]]
            ix=int((a[0]+b[0]+c[0])//(TILE*30));iz=int((a[1]+b[1]+c[1])//(TILE*30))
            winding=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
            if winding==0:continue
            ring=(a,c,b) if winding>0 else (a,b,c)
            tiles.setdefault((ix,iz),[]).extend(v for x,z in ring for v in (x-ix*TILE*10,z-iz*TILE*10))
    result={'source':'© OpenStreetMap contributors, ODbL 1.0; Shanghai extract, 2026-12-11',
            'url':f'https://www.openstreetmap.org/relation/{BOUNDARY}','ways':[way for way,_ in valid],
            'tiles':[[ix,iz,coords] for (ix,iz),coords in sorted(tiles.items())]}
    (out/'airfield-infields.json.gz').write_bytes(gzip.compress(encode(result),mtime=0))
    # The T2 hall relation crosses two OSM ways, sharing a way with the airport boundary.
    class Terminal(osmium.SimpleHandler):
        def __init__(self):
            super().__init__()
            self.edges=[]
        def way(self,w):
            if w.id in (70364442,1576050063):
                self.edges.append(LineString([point(n.lat,n.lon) for n in w.nodes]))
    hall=Terminal();hall.apply_file(str(pbf),locations=True,idx='flex_mem')
    obstacles=unary_union([*survey.buildings,*list(polygonize(hall.edges))])
    parking=assign_aircraft(stands,obstacles)
    (out/'parking.json').write_bytes(encode(parking))


def assign_aircraft(stands,buildings):
    from shapely import affinity
    from survey_pvg_parking import SHAPES
    assignments={}; footprints=[]
    def rank(s):
        return int.from_bytes(hashlib.sha256(('ZSSS/'+s['ref']).encode()).digest()[:4],'big')
    for stand in sorted(stands,key=lambda s:(s['type']!='gate',rank(s))):
        if stand['operation']!='airline' or stand['size'] not in ('C','D','E','F'):
            continue
        n=rank(stand)
        if n%100 >= (80 if stand['type']=='gate' else 42):continue
        narrow='a320' if stand['airlines']=='ces' or n%5<3 else 'b738'
        preferred=narrow if stand['size'] not in ('E','F') or n%5 else ('a359' if n%2 else 'b77w')
        for kind in dict.fromkeys([preferred,narrow]):
            body=affinity.translate(affinity.rotate(SHAPES[kind],stand['heading'],origin=(0,0)),*stand['point'])
            if buildings.distance(body)<2.5 or any(body.distance(other)<7.5 for other in footprints):continue
            assignments[stand['ref']]=kind;footprints.append(body);break
    return dict(sorted(assignments.items()))


def build(source,out,pbf=None):
    with ZipFile(source) as archive:
        inputs={k.rsplit('/',1)[-1]:archive.read(k) for k in archive.namelist()
                if k.rsplit('/',1)[-1] in ('apt.dat','README.txt','COPYING')}
    dat=inputs['apt.dat'].decode()
    if not any(line.startswith('1 ') and ' ZSSS ' in line for line in dat.splitlines()):
        raise ValueError('Expected ZSSS Scenery Gateway airport')
    # Keep the OSM lawns clear of the calibrated Gateway pavement edges. A
    # 7 cm height separation disappears in the aerial camera's far depth range.
    hard_surface=[]
    def prepare(areas,runways):
        hard_surface.append(unary_union([*areas.values(),*[runway_bed(r) for r in runways]]))
        return single_owner(areas,runways)
    base,geometry=convert(dat,runway_profile=profile,paved_regions=prepare)
    meta={k:base[k] for k in ('bounds','tileSize','runways','stands','windsocks','fixtures','signCount','linearFeatures')}
    meta.update(name='上海虹桥国际机场 ZSSS',sceneName='虹桥国际机场 · 跑道、滑行道与机坪',
                source='X-Plane Scenery Gateway #107152, UA835, 2025-06-29; GPL-2.0-or-later',
                airportSource=SOURCE,sourceArchive='airfield-source.zip',
                infields={'file':'airfield-infields.json.gz','source':'© OpenStreetMap contributors, ODbL 1.0',
                          'sourceURL':f'https://www.openstreetmap.org/relation/{BOUNDARY}'},
                labels=[[-14608,3313,'T1'],[-16448,3362,'T2']],
                references=[PLAN,RESURFACING,SOURCE],
                fleet='按航站楼边界、机位等级及翼尖间距摆放的代表性涂装，非实时航班。',
                limits='机坪、标线及灯光采用公开模拟场景；源数据与现实更新之间可能存在差异。')
    out.mkdir(parents=True,exist_ok=True)
    (out/'airfield.json').write_bytes(encode(meta))
    (out/'airfield-geometry.json.gz').write_bytes(gzip.compress(encode(geometry),mtime=0))
    if pbf:collect_osm(pbf,out,meta['stands'],hard_surface[0])
    for f in ('build_pvg_airfield.py','build_hongqiao_airfield.py','survey_pvg_parking.py'):
        inputs[f]=Path(__file__).with_name(f).read_bytes()
    inputs['BUILD.txt']=(f'X-Plane Scenery Gateway #107152, UA835. GPL-2.0-or-later.\n{SOURCE}\n'
        'Run: uv run --with "shapely>=2.1" python build_hongqiao_airfield.py airfield-source.zip out\n'
        'Independent infield data: OpenStreetMap, ODbL; add --with osmium before python and --pbf shanghai.osm.pbf after out.\n').encode()
    with ZipFile(out/'airfield-source.zip','w') as z:
        for name,data in sorted(inputs.items()):z.writestr(ZipInfo(name),data,compress_type=ZIP_DEFLATED,compresslevel=9)
    print(meta['bounds'],len(meta['stands']),meta['linearFeatures'],meta['signCount'])


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source',type=Path);cli.add_argument('out',type=Path)
    cli.add_argument('--pbf',type=Path)
    args=cli.parse_args();build(args.source,args.out,args.pbf)
