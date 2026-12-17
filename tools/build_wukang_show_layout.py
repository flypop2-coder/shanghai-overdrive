"""Place the event in metres on the shared Wukang Road survey.

uv run --with shapely --with osmium python tools/build_wukang_show_layout.py shanghai.osm.pbf
"""
import gzip
import json
import math
import random
import subprocess
import sys
from bisect import bisect_right
from wukang_west_show import build_west
from collections import Counter
from pathlib import Path

import osmium
from shapely import STRtree, make_valid
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

ASSETS = Path('dist/assets')
OUT = ASSETS/'streets/hengfu'
RNG = random.Random(113)
def read(p): return json.loads(p.read_bytes())
def dist(a,b): return math.dist(a,b)
def lerp(a,b,t): return [v+(w-v)*t for v,w in zip(a,b)]
def xy(p): return [round(p.x,2),round(p.y,2)]
def heading(a,b): return round(math.atan2(b[0]-a[0],a[1]-b[1]),4)
def pose(line,s,offset):
    a=line.interpolate(max(0,s-.65)); b=line.interpolate(min(line.length,s+.65))
    p=line.interpolate(s); h=math.atan2(b.x-a.x,a.y-b.y)
    return [round(p.x+math.cos(h)*offset,2),round(p.y+math.sin(h)*offset,2)],h
def rect(pt,h,length,width):
    return Polygon([(pt[0]+a*math.sin(h)+b*math.cos(h),pt[1]-a*math.cos(h)+b*math.sin(h))
        for a,b in [(-length/2,-width/2),(-length/2,width/2),(length/2,width/2),(length/2,-width/2)]])
def near(tree,shape): return len(tree.query(shape,predicate='intersects'))>0

net=json.loads(subprocess.check_output(['node','tools/wukang_show_routes.mjs']))
roads=net['roads']; spine=net['spine']; survey=read(Path('tools/surveys/hengfu-streets.json'))
for road in roads.values():road['line']=LineString(road['xy'])
axis=unary_union([roads[i]['line'] for i in spine])
bounds=unary_union([box(-7080,2400,-6175,2860),*[r['line'] for r in roads.values()]]).buffer(40).bounds
extent=box(*bounds)
blocks=json.loads(gzip.decompress((OUT/'blocks.json.gz').read_bytes()))
manifest=read(Path('src/wukang-building-tiles.json'))
district_replace=set()
opaque=[]
def unpack_ring(deltas,i,j):
    x,z=i*10240,j*10240
    points=[]
    for dx,dz in zip(deltas[::2],deltas[1::2]):
        x+=dx;z+=dz;points.append((x/10,z/10))
    return points
for key,version in manifest.items():
    i,j=map(int,key.split('_'))
    if not extent.intersects(box(i*1024-240,j*1024-240,(i+1)*1024+240,(j+1)*1024+240)):continue
    layer=json.loads(gzip.decompress((OUT/f'buildings/{key}.{version}.json.gz').read_bytes()))
    district_replace.update(layer['remove'])
    for building,top,base,style,rings,tags in layer['rows']:
        district_replace.add(building)
        if base>=2.6:continue
        shell,*holes=[unpack_ring(r,i,j) for r in rings]
        opaque.append(Polygon(shell,holes))
opaque.extend(Polygon(r[1],r[4]) for r in blocks['rows'] if r[2]<2.6 and r[5] not in district_replace)
catalog=read(ASSETS/'city-world/landmarks/catalog.json')['entries']
replace={r[5] for r in blocks['rows']} | set(blocks['suppressed']) | district_replace
trees=[Point(x,z) for x,z,*_ in blocks['crowns']]
omitted=set(map(tuple,blocks['replacedCrowns']))
street_parts=[]
for e in catalog:
    if not extent.intersects(box(*e['bounds'])):continue
    walls=e.get('walls',[])
    if walls:
        replace.update(e.get('replaceIds',[]))
        opaque.extend(Polygon(row[2],row[3]) for row in walls if row[0]<2.6)
for i in range(math.floor(bounds[0]/1024),math.floor(bounds[2]/1024)+1):
    for j in range(math.floor(bounds[1]/1024),math.floor(bounds[3]/1024)+1):
        file=ASSETS/f'city-world/tiles/{i}_{j}.json'
        if not file.exists():continue
        tile=read(file)
        opaque.extend(Polygon(r[1],r[4]) for r in tile['b'] if r[5] not in replace and r[2]<2.6)
        trees.extend(Point(x,z) for x,z,*_ in tile.get('t',[]) if (x,z) not in omitted)
        for kind,width,pts,level,style,way in tile['r']:
            if level==style==0 and len(pts)>1:
                street_parts.append(LineString(pts).buffer(width/2,cap_style='flat',join_style='round'))
walls=STRtree([make_valid(p) for p in opaque])
trunks=STRtree([p.buffer(.36) for p in trees])
pavement=unary_union([*street_parts,Polygon(survey['junctions']['47451483']['pavement'])])
# The local extract includes service entrances and foot access lanes that do
# not form part of the motor-navigation network. Leave their mouths clear.
class Access(osmium.SimpleHandler):
    def __init__(self):
        super().__init__();self.factory=osmium.geom.WKBFactory();self.gaps=[]
    @staticmethod
    def local(lon,lat):return [(lon-121.496)*111195*math.cos(math.radians(31.226)),(31.226-lat)*111195]
    def node(self,n):
        if not (n.tags.get('entrance') or n.tags.get('barrier') in ('gate','lift_gate')):return
        p=Point(self.local(n.location.lon,n.location.lat))
        if axis.distance(p)<9:self.gaps.append(p.buffer(1.25))
    def way(self,w):
        if w.tags.get('highway') not in ('service','footway','path','pedestrian','steps'):return
        n=w.nodes
        if len(n)<2 or not n[0].location.valid() or not (121.42<n[0].lon<121.45 and 31.19<n[0].lat<31.22):return
        pts=[self.local(v.lon,v.lat) for v in n if v.location.valid()]
        if len(pts)<2:return
        line=LineString(pts)
        if line.distance(axis)>10:return
        if w.tags.get('footway')=='sidewalk':return
        # Exclude parallel footpaths only where their endpoint actually turns
        # towards the carriageway, to keep the rest of that sidewalk usable.
        for i in [0,-1]:
            p=Point(pts[i])
            if axis.distance(p)>8:continue
            other=Point(pts[1 if i==0 else -2])
            if abs(axis.distance(p)-axis.distance(other))>.4*max(1,p.distance(other)):
                self.gaps.append(LineString([p,other]).intersection(axis.buffer(11)).buffer(2.0 if w.tags['highway']=='service' else .85))
access=Access()
access.apply_file(sys.argv[1],locations=True,idx='flex_mem')
doors=STRtree(access.gaps)
source_axes={}
for way,row in survey['roads'].items():
    a=[];x=z=0;raw=row[0]
    for dx,dz in zip(raw[::2],raw[1::2]):
        x+=dx/10;z+=dz/10;a.append([x,z])
    source_axes[int(way)]=(LineString(a),[v/10 for v in row[1]])
def closed_curb(road,p,margin):
    axis,cuts=source_axes[road['way']];s=axis.project(Point(p))
    return any(a-margin<s<b+margin for a,b in zip(cuts[::2],cuts[1::2]))

def make_circuit(name,legs,source_roads=roads):
    segments=[]
    for road_id,direction in legs:
        road=source_roads[road_id];line=road['line'];l=line.length
        # Keep the live lane inside the parked display row. The bidirectional
        # north block retains one unobstructed through lane each way.
        offset=road['lane'][int(direction<0)]
        if road_id in spine:offset=1.28 if road_id==spine[0] else -1.35
        profile=road.get('laneProfile',[])
        stations=[row[0] for row in profile]
        def lane_point(s):
            lane=offset
            if stations:
                i=max(0,bisect_right(stations,s)-1)
                a,b=profile[i],profile[min(i+1,len(profile)-1)]
                mix=(s-a[0])/(b[0]-a[0]) if b[0]>a[0] else 0
                j=1+int(direction<0)
                lane=a[j]+(b[j]-a[j])*mix
            return pose(line,s,lane)[0]
        # Constant-width boundaries can change abruptly at connected ways.
        # The adjoining cubic transition removes this lateral discontinuity.
        inset=min(7.8,l*.18)
        knots=[inset,l-inset];s=0
        for a,b in zip(road['xy'],road['xy'][1:]):
            s+=dist(a,b)
            if inset+1<s<l-inset-1:knots.append(s)
        knots=sorted(set(knots+[s for s in stations if inset<s<l-inset]))
        coords=[]
        for a,b in zip(knots,knots[1:]):
            count=math.ceil((b-a)/8)
            coords.extend(lane_point(a+(b-a)*i/count) for i in range(count))
        coords.append(lane_point(knots[-1]))
        if direction<0:coords.reverse()
        segments.append(coords)
    points=[]
    for i,coords in enumerate(segments):
        points.extend(coords)
        end=coords[-1];prev=coords[-2];nxt=segments[(i+1)%len(segments)];start=nxt[0]
        a=lerp(end,prev,-dist(end,start)*.36/max(.01,dist(end,prev)))
        b=lerp(start,nxt[1],-dist(end,start)*.36/max(.01,dist(start,nxt[1])))
        for j in range(1,10):
            t=j/10;points.append(lerp(lerp(lerp(end,a,t),lerp(a,b,t),t),lerp(lerp(a,b,t),lerp(b,start,t),t),t))
    # Trim tiny heading discontinuities at original OSM polyline vertices.
    smoothed=[]
    for i,p in enumerate(points):
        a,b=points[i-1],points[(i+1)%len(points)]
        trim=min(2.4,dist(a,p)*.35,dist(b,p)*.35)
        if trim==0:continue
        left=lerp(p,a,trim/dist(p,a));right=lerp(p,b,trim/dist(p,b))
        smoothed.extend([left,lerp(lerp(left,p,.5),lerp(p,right,.5),.5)])
    ring=LineString([*smoothed,smoothed[0]]).simplify(.055)
    pts=[[round(x,2),round(z,2)] for x,z in list(ring.coords)[:-1]]
    return dict(id=name,points=pts,signals=[])

routes=[make_circuit(name,legs) for name,legs in net['circuits'].items()]
lines={r['id']:LineString([*r['points'],r['points'][0]]) for r in routes}
mobility=unary_union([l.buffer(1.12) for l in lines.values()])
parking=[];people=[];signals=[];signs=[];occupied=[]
spawn=dict(road='local-5084',s=91,lane=2.51)
spawn_pt,spawn_heading=pose(roads[spawn['road']]['line'],spawn['s'],spawn['lane'])
spawn_clear=rect(spawn_pt,spawn_heading,14,2.25)
# The five actual crossing patterns are registered in the previous Wukang survey.
# Only the Huaihai arm intersects eastbound parade traffic. The second crossing
# is a temporary event-only crossing on the straight Ba Jin frontage.
def add_signal(key,bar,temporary):
    a,b=bar;l=LineString(bar)
    for r in routes:
        path=lines[r['id']];hit=path.intersection(l)
        if hit.is_empty:continue
        assert hit.geom_type=='Point',(key,r['id'])
        r['signals'].append({'s':round((path.project(hit)-(5 if temporary else 6))%path.length,2),'key':key})
    # The light is offset along the kerb, one metre away from the wait spot.
    h=heading(a,b);x=a[0]+1.5*math.cos(h);z=a[1]+1.5*math.sin(h)
    signal=dict(key=key,x=round(x,2),z=round(z,2),heading=round(h+math.pi/2,4),phase=11 if temporary else 34,crossing=bar,temporary=temporary)
    signals.append(signal);return signal

# Both waiting positions lie on the flat pavement behind the measured kerbs.
mansion=add_signal('mansion',[[-5952.44,2224.45],[-5944.43,2238.51]],False)
for s in range(235,267):
    r=roads['local-5083']
    left=pose(r['line'],s,-r['width']/2-1.2)[0];right=pose(r['line'],s,r['width']/2+1.2)[0]
    if any(near(tree,LineString([left,right]).buffer(.8)) for tree in [walls,trunks,doors]):continue
    market=add_signal('bajin',[left,right],True);break
else:raise ValueError('No safe temporary crossing')
for light in signals:
    light['crossing']=[[round(v,2) for v in p] for p in light['crossing']]
    a,b=light['crossing'];h=heading(a,b)
    # Two ranks are staggered along the stripes. Crossers have different
    # lateral lines and never walk head-on into each other.
    for n in range(2):
        shift=(n-.5)*1.15
        start,end=(a,b) if n==0 else (b,a)
        path=[[round(v+dx,2),round(w+dz,2)] for (v,w) in [start,end]
              for dx,dz in [(math.cos(h)*shift,math.sin(h)*shift)]]
        if any(near(t,LineString(path).buffer(.34)) for t in (walls,trunks)):continue
        people.append(dict(x=path[0][0],y=.14,z=path[0][1],heading=heading(*path),action='wait',signalKey=light['key'],crossing=path[1]))
        occupied.extend(Point(q).buffer(.52) for q in path)
crossings=unary_union([LineString(s['crossing']).buffer(5) for s in signals])
waiting=unary_union(occupied)
exhibit_y=.141
for road_id in spine:
    road=roads[road_id];l=road['line'];w=road['width']
    for station in range(12,int(l.length)-9,37):
        s=station+RNG.uniform(-.72,.72);p,h=pose(l,s,w/2-1.23)
        hull=rect(p,h,5.3,2.12)
        if closed_curb(road,p,5.3) or any(hull.intersects(g) for g in [crossings,mobility,spawn_clear]):continue
        if near(doors,hull.buffer(.5)) or near(walls,hull) or near(trunks,hull):continue
        parking.append(dict(x=p[0],z=p[1],y=round(road['y']+.01,3),heading=round(h,4),road=road_id))
parked=unary_union([rect([p['x'],p['z']],p['heading'],5.3,2.12) for p in parking])
def available(road,p,g):
    return not(closed_curb(road,p,1.1) or near(walls,g) or near(trunks,g) or near(doors,g) or
        g.intersects(pavement) or g.intersects(crossings) or any(g.intersects(o) for o in occupied))
# This 55 m stretch south of Hunan Road has a continuous inner footway.
# Keep a clear 1.22 m pedestrian aisle behind the groups. The outer part of
# the walk can accommodate friends sharing a photo or talking in a semicircle.
gallery=roads[spawn['road']]
aisle=LineString([pose(gallery['line'],s,gallery['width']/2+2.86)[0]
                  for s in range(95,151)]).buffer(.61)
assert not any(near(obstacles,aisle) for obstacles in (trunks,walls,doors))
occupied.append(aisle)
# Relative longitudinal and transverse positions within each small party.
# The second and fourth parties include friends talking while a neighbour
# photographs the car. The other parties face the display at different angles.
clusters=[
    (103,[(0,.83,'selfie'),(.8,1.54,'watch'),(1.60,.66,'photo'),(2.64,1.33,'watch'),(3.66,.78,'photo')]),
    (113,[(0,1.37,'chat'),(1.19,.86,'chat'),(2.23,1.54,'photo'),(3.33,1.08,'selfie')]),
    (123,[(0,.83,'photo'),(.9,1.54,'watch'),(1.85,.75,'selfie'),(2.86,1.53,'chat'),(4.03,.96,'chat')]),
    (137,[(0,1.42,'photo'),(1.07,.75,'chat'),(2.20,1.41,'chat'),(3.28,.70,'selfie')]),
    (145,[(0,.81,'watch'),(.87,1.54,'selfie'),(1.8,.75,'photo'),(2.77,1.55,'watch'),(3.88,1.11,'photo')]),
]
for group,(approx,poses) in enumerate(clusters):
    for tweak in [0,-.7,.7,-1.5,1.5,-2.3,2.3,-3.1,3.1]:
        positions=[pose(gallery['line'],approx+tweak+ds,gallery['width']/2+depth)[0] for ds,depth,_ in poses]
        bodies=[Point(p).buffer(.43) for p in positions]
        if all(available(gallery,p,g) for p,g in zip(positions,bodies)) and all(
                a.disjoint(b) for i,a in enumerate(bodies) for b in bodies[i+1:]):break
    else:raise ValueError(('No room for spectator party',group))
    display=min(parking,key=lambda c:dist(positions[len(poses)//2],[c['x'],c['z']]))
    chats=[j for j,(_,_,act) in enumerate(poses) if act=='chat']
    for j,(p,(_,_,action)) in enumerate(zip(positions,poses)):
        slot=dict(x=p[0],y=exhibit_y,z=p[1],action=action,party=group)
        if action=='chat':
            partner=next(k for k in chats if k!=j)
            slot['partnerId']=len(people)-j+partner
            slot['heading']=heading(p,positions[partner])
        else:
            slot['heading']=heading(p,[display['x'],display['z']])+(math.pi if action=='selfie' else 0)
        people.append(slot)
    occupied.extend(bodies)
for road_id,first in [(spawn['road'],100),('local-5084',458)]:
    road=roads[road_id]
    sign=None
    for station in range(first,first+35):
        for side in (-1,1):
            p,h=pose(road['line'],station,side*(road['width']/2+1.5))
            g=Point(p).buffer(.79)
            if available(road,p,g):
                sign=dict(x=p[0],y=exhibit_y,z=p[1],heading=round(h+side*.38,4))
                occupied.append(g);break
        if sign:
            signs.append(sign);break

actions=['photo','chat','walk','watch','selfie','walk','chat','photo','walk','selfie','watch']
for road_id in spine:
    road=roads[road_id];l=road['line'];w=road['width'];section=survey['sections'][str(road['way'])]
    for side,depth in [(-1,section['walkLeft']),(1,section['walkRight'])]:
        station=7+RNG.uniform(0,3)
        while station<l.length-6:
            s=station;station+=RNG.uniform(4.2,8.8)
            action=RNG.choice(actions);offset=side*(w/2+RNG.uniform(.75,depth-.55))
            p,h=pose(l,s,offset);fp=Point(p).buffer(.49)
            if not available(road,p,fp):continue
            slot=dict(x=p[0],y=exhibit_y,z=p[1],heading=0,action=action)
            if action=='chat':
                b,h2=pose(l,s+1.3,offset+side*.23);g=Point(b).buffer(.49)
                if not available(road,b,g):continue
                slot['heading']=heading(p,b);slot['partnerId']=len(people)+1;people.append(slot)
                people.append(dict(x=b[0],y=exhibit_y,z=b[1],heading=heading(b,p),action='chat',partnerId=len(people)-1))
                occupied.extend([fp,g]);continue
            if action=='walk':
                longer_walk=int(s)%4==0
                paths=[]
                for direction in [1,-1]:
                    path=[p]
                    for j in range(1,39 if longer_walk else 13):
                        ss=s+direction*j*1.55
                        if not 2<ss<l.length-2:break
                        q,_=pose(l,ss,offset);g=LineString([path[-1],q]).buffer(.46)
                        if not available(road,q,g):break
                        path.append(q)
                    paths.append(path)
                path=max(paths,key=len)
                if len(path)>=4:
                    slot['path']=path;slot['heading']=heading(path[0],path[1])
                    if longer_walk and len(path)>=18:slot['action']='run'
                    occupied.append(LineString(path).buffer(.47))
                else:slot['action']='watch'
            if 'path' not in slot:
                # Spectators look towards a real display bay; selfie-takers turn
                # their backs to their car background and look into their phone.
                display=min(parking,key=lambda c:dist(p,[c['x'],c['z']]))
                slot['heading']=heading(p,[display['x'],display['z']])+(math.pi if slot['action']=='selfie' else 0)
            people.append(slot);occupied.append(fp)
for r in routes:
    r['length']=round(lines[r['id']].length,2);r['signals'].sort(key=lambda s:s['s'])
print('parking',len(parking),'people',dict(Counter(p['action'] for p in people)),'signs',signs)
print('signals',signals)
for id,l in lines.items():
    print(id,round(l.length),next(r['signals'] for r in routes if r['id']==id))
    for station in range(math.ceil(l.length)):
        p,h=pose(l,station,0)
        hull=rect(p,h,5.3,2.12)
        assert not near(walls,hull),(id,station,p,'vehicle body overlaps building')
        assert hull.disjoint(parked),(id,station,p,'display parking overlaps driving line')
    assert l.difference(pavement.buffer(.35)).length<1.2,(id,'lane departs paved area')
assert len(parking)>=18 and len(people)>=130 and len(signs)>=1
assert spawn_clear.disjoint(parked) and mobility.disjoint(parked)
assert all(s['signals'] for s in routes) and sum(p['action']=='wait' for p in people)>=2
spawn=build_west(sys.argv[1],(walls,trunks),pavement,parking,people,signs,routes,signals,(pose,rect,make_circuit))
# Bind the event to the exact game graph, including splits of an OSM way at junctions.
photo_corner=[-5943.99,2239.29]
frontage=next(e for e in catalog if e['id']=='hengfu-wukang-mansion')
prow=max((p for low,high,ring,holes in frontage['walls'] if low>=3 for p in ring),key=lambda p:p[1])
arrival=dict(way=1235082261,point=photo_corner,maximumDistance=13)
bindings=json.loads(subprocess.check_output(['node','tools/wukang_show_routes.mjs','--bind'],
    input=json.dumps([spawn,arrival,*[p for p in parking if 'way' in p]]).encode()))
spawn.update(bindings[0])
destination=dict(id='wukang-show-photo-corner',name='武康大楼街拍点',district='淮海中路 · 天平路口',
                 x=photo_corner[0],z=photo_corner[1],lookAt=prow,**bindings[1])
for p,binding in zip((p for p in parking if 'way' in p),bindings[2:]): p['road']=binding['road']
for i,p in enumerate(people):
    p.update(id=i,phase=round(RNG.random()*math.tau,3));p['heading']=round(p['heading'],4)
for i,p in enumerate(parking): p['id']=i
layout=dict(spawn=spawn,destination=destination,parking=parking,people=people,routes=routes,signals=signals,signs=signs)
print('West bays:',len(bindings)-2,'of',len(parking),'spawn:',spawn,'people:',Counter(p['action'] for p in people))
(OUT/'show-layout.json').write_text(json.dumps(layout,ensure_ascii=False,separators=(',',':'))+'\n')
