"""Century Avenue bus bay, sidewalks and planting. Run in shanghai-overdrive:
python tools/build_century_corridor.py shanghai.osm.pbf 1321211021.tif
The survey geometry uses east/south metres. No imagery is redistributed.
"""
import argparse
from hashlib import sha256
import json
import math
from pathlib import Path
import subprocess

import osmium
import rasterio
from shapely import LineString, Point, Polygon, box, union_all, get_parts
from shapely.ops import nearest_points
from build_zhiyang_canopy import BASE, LON, LAT, MX, MZ, SURVEY, sample_area

PLATFORM, STOP = 9107842807, 8955354776
PATHS = (166602827, 1300190768, 965047348, 1300193612)
X, Z = 877.7, -1225.3
LENGTH = math.hypot(1208.7-X, -1108.4-Z)
DX, DZ = (1208.7-X)/LENGTH, (-1108.4-Z)/LENGTH


def at(s,d):
    return [round(X+DX*s-DZ*d,3), round(Z+DZ*s+DX*d,3)]


def slab(start,end,a,b):
    return Polygon([at(start,a),at(start,b),at(end,b),at(end,a)])


def pieces(geom,minimum=1):
    return [p for p in get_parts(geom) if p.geom_type=='Polygon' and p.area>minimum]


def outline(poly):
    def ring(r):
        return [[round(x,3),round(z,3)] for x,z in list(r.coords)[:-1]]
    return [ring(poly.exterior),*[ring(r) for r in poly.interiors]]


def read(source):
    points,paths,services={},{},[]

    class Filter(osmium.SimpleHandler):
        def node(self,n):
            if n.id in (PLATFORM,STOP):
                points[n.id]=[round((n.lon-LON)*MX,2),round((LAT-n.lat)*MZ,2)]
                assert n.tags.get('name')=='世纪大道浦东南路'
                if n.id==PLATFORM:
                    assert n.tags.get('shelter')=='yes'

        def way(self,w):
            if w.id not in PATHS:
                return
            assert w.tags.get('highway')=='footway'
            paths[w.id]=[[round((n.lon-LON)*MX,2),round((LAT-n.lat)*MZ,2)] for n in w.nodes]

        def relation(self,r):
            if r.tags.get('route')!='bus':
                return
            if not any(m.type=='n' and m.ref in (STOP,PLATFORM) for m in r.members):
                return
            services.append([r.id,r.tags.get('ref'),r.tags.get('to')])

    Filter().apply_file(str(source),locations=True)
    assert set(paths)==set(PATHS)
    assert len(points)==2
    return points,paths,services


def build(source,height):
    points,paths,services=read(source)
    route=json.loads(subprocess.check_output(['node',BASE/'century_corridor.mjs']))
    roads=union_all([Polygon(row['left']+row['right'][::-1]).buffer(0)
                      for row in route['lines'] if len(row['left'])>1])
    junctions=[Polygon(j['boundary']) for j in route['junctions']]
    assert all(p.is_valid for p in junctions)
    asphalt=union_all([roads,*junctions,Polygon(route['serviceMouth'])])
    crossing=union_all([LineString([a,b]).buffer(w/2+.75)
                        for j in route['junctions'] for a,b,w in j['crossings']])
    # Restrict the light-coloured granite to actual landing areas. Continuous
    # slightly recessed pavement still supports the seams between layers.
    landings=[]
    for group in route['landings']:
        ground=[]
        for ring in group:
            ground.extend(outline(p.simplify(.055)) for p in
                          pieces(Polygon(ring).difference(asphalt.buffer(.04)),.75))
        landings.append(ground)
    bays=slab(122.9,151.2,6.18,9.65).difference(roads.buffer(.11))
    bay=max(pieces(bays),key=lambda p:p.area)
    platform=at(136.82,7.91)
    assert bay.contains(Point(platform))
    assert math.dist(platform,points[PLATFORM])<3
    walkWidths={166602827:6.75,1300190768:5.88,965047348:3.54,1300193612:5.1}
    walks=union_all([LineString(line).buffer(walkWidths[k]/2,cap_style='square',join_style='mitre')
                     for k,line in paths.items()])
    blocks,existing=[],[]
    for name in ['0_-2','1_-2','1_-1']:
        tile=json.loads((BASE.parent/f'dist/assets/city-world/tiles/{name}.json').read_text())
        existing+=tile['t']
        for height_m,outline2D,foot,_,holes,*_ in tile['b']:
            if foot<5 and height_m>1.1 and len(outline2D)>=3:
                p=Polygon(outline2D,holes).buffer(0)
                if p.intersects(box(760,-1380,1320,-1010)):
                    blocks.append(p)
    structures=union_all(blocks)
    # Strips either side of the service lanes. Boundaries of the open
    # corners, green breaks and two wide lawns are visual estimates from
    # the SHYX 2024/25/26 layers; the CHM supplies canopy positions below.
    gardens=[
        slab(-18,323,-40.9,-28.4),slab(-14,323,-27.7,-21.1),
        slab(-7,331,5.25,13.25),slab(-17,334,12.6,18.25),
        slab(4,303,-48.9,-42.58),slab(0,74,19.85,26.5),
        Polygon([[988,-1150],[1003,-1149],[1168,-1093],[1179,-1086],[1156,-1081],
                 [1063,-1089],[1012,-1102],[1001,-1118]]),
        Polygon([[834.9,-1296.15],[851.03,-1294.71],[885.83,-1278.63],[888.86,-1272.17],
                 [843.43,-1273.44]]),
        Polygon([[810.45,-1313],[816.42,-1315],[825.69,-1286.05],[820.4,-1283.69],[814.84,-1284.25]]),
        Polygon([[817.7,-1215.51],[832.14,-1215.8],[839.26,-1181],[834.18,-1174.1],[821.11,-1176.1]]),
        Polygon([[858.7,-1210.47],[870.11,-1206.1],[869.28,-1192.88],[851.6,-1199.65]]),
        Polygon([[1229.6,-1145.17],[1239.15,-1152],[1310.9,-1129.2],[1305.7,-1113.7],
                 [1253.6,-1124.18]]),
    ]
    treesNear=[p for p in existing if 756<p[0]<1329 and -1410<p[1]<-992]
    shelves=union_all([asphalt.buffer(.565),walks.buffer(.25),bay.buffer(.84),
                       structures.buffer(1.5),crossing,slab(114.57,156,3.1,13.6)])
    turf=union_all(gardens).difference(shelves)
    turf=turf.buffer(-.49).buffer(.49,quad_segs=3).simplify(.094)
    lawn=pieces(turf,4)
    planting=union_all(lawn).buffer(-.21).difference(asphalt.buffer(1.69))
    # The older tree dataset stores the canopy centre. Some of those
    # centres overhang a walk or shelter. Fit the trunk back inside a bed.
    overhang=union_all([walks.buffer(.35),bay.buffer(.68)])
    fixed=[p for p in treesNear if not overhang.contains(Point(*p[:2]))]
    moved=[]
    for row in treesNear:
        if row in fixed:
            continue
        x,z,h,w=row[:4]
        root=Point(x,z)
        candidates=planting.difference(union_all([
            Point(u,v).buffer(4.13) for u,v,*_ in fixed if math.hypot(u-x,v-z)<25]))
        if candidates.is_empty:
            continue
        q=nearest_points(root,candidates)[1]
        if root.distance(q)>22:
            continue
        a,b=round(q.x,2),round(q.y,2)
        diameter=round(min(w,1.3*roads.distance(q)+1.45),1)
        fixed.append([a,b,h,diameter])
        moved.append([x,z,a,b,diameter])
    treesNear=fixed
    print('moved',len(moved))
    crowns=sample_area(height,planting,treesNear)
    # Include only stable tall crowns. Set the small verge-tree widths
    # by the available space above the closest lane.
    trees=[]
    for x,z,h,w in crowns:
        d=Point(x,z).distance(roads)
        if d>1.85 and h>=4.8:
            trees.append([x,z,h,min(w,round(d*1.58+1.06,1))])
    pavement=pieces(walks.difference(asphalt.buffer(.024)).simplify(.028))
    print('landings',list(map(len,landings)),'surface m2',round(sum(p.area for p in lawn)),
          'polygons',len(lawn),'trees',len(trees),'bay',round(bay.area),'buses',services)
    return dict(src=dict(paths='OpenStreetMap contributors — ODbL 1.0',
                         sha256=sha256(source.read_bytes()).hexdigest(),
                         trees='Meta and WRI CHMv2 1321211021 — CC BY 4.0',
                         notes='Planting zones are interpretations of SHYX 2024/25/26. '
                               'Cut to the actual road edges, no aerial photographs included.'),
                paths=paths,nodes=points,buses=services,platform=platform,bay=outline(bay),moved=moved,
                landings=landings,walks=[outline(p) for p in pavement],
                lawns=[outline(p) for p in lawn],trees=trees)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path)
    parser.add_argument('height')
    parser.add_argument('--out',type=Path,default=SURVEY/'century-corridor.json')
    args=parser.parse_args()
    with rasterio.open(args.height) as heights:
        result=build(args.pbf,heights)
    args.out.write_text(json.dumps(result,separators=(',',':'),ensure_ascii=False)+'\n')
