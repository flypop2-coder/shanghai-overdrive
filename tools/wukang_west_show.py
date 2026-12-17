"""Lay out the temporary Huaihai West Road gathering on its actual divided carriageways."""
import math
import gzip
import json
from pathlib import Path
import random

import osmium
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

# East from Anshun Road, turn through the Huashan junction, west to Anshun.
# Each leg follows a complete directed OSM way. The north and south carriageways
# have distinct centre lines and traffic only circulates in the mapped direction.
SOUTH = (1073705841, 1226118463, 682286684)
NORTH = (1074722380, 66393995)
LOOP = (*SOUTH, 66394032, 657297355, 444342352, *NORTH, 1073705815)
PROJECT_X = 111195 * math.cos(math.radians(31.226))

def xy(node):
    return ((node.lon-121.496)*PROJECT_X, (31.226-node.lat)*111195)

class Survey(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.roads, self.access, self.points, self.trees = {}, [], [], []
    def node(self,n):
        loc = n.location
        if not (121.417<loc.lon<121.435 and 31.197<loc.lat<31.207) or not len(n.tags): return
        p = Point(xy(loc))
        if n.tags.get('natural')=='tree':
            self.trees.append(p.buffer(.37))
        elif n.tags.get('public_transport') or n.tags.get('highway')=='bus_stop':
            self.points.append((p,18))
        elif n.tags.get('highway') in ('crossing','traffic_signals') or n.tags.get('railway')=='subway_entrance':
            self.points.append((p,13))
        elif n.tags.get('entrance') or n.tags.get('barrier') in ('gate','lift_gate'):
            self.points.append((p,2.1))
    def way(self,w):
        ns=w.nodes
        if len(ns)<2 or not ns[0].location.valid() or not (121.410<ns[0].lon<121.443 and 31.188<ns[0].lat<31.215):return
        road=w.tags.get('highway')
        if not road or w.tags.get('tunnel')=='yes' or w.tags.get('layer','0') not in ('0',''):return
        pts=[xy(p) for p in ns if p.location.valid()]
        if len(pts)<2:return
        line=LineString(pts)
        if w.id in LOOP:
            assert w.tags.get('oneway')!='-1'
            self.roads[w.id]={'line':line,'xy':pts,'start':ns[0].ref,'end':ns[-1].ref,'name':w.tags.get('name')}
        else:
            self.access.append((line,road,w.tags.get('footway'),w.tags.get('area')))

def build_west(pbf, obstacles, paved, parked, people, signs, routes, signals, helpers):
    pose, rectangle, make_circuit = helpers
    survey=Survey()
    survey.apply_file(pbf,locations=True,idx='flex_mem')
    assert set(survey.roads)==set(LOOP)
    # South half-width from the district road inventory. The opposite side
    # is a separate OSM way. Leave about 1.8 m of the outside cycle lane open.
    exhibition=(*SOUTH, NORTH[0])
    half_width={SOUTH[0]:4.0,SOUTH[1]:4.45,SOUTH[2]:4.45,NORTH[0]:6.0}
    offset=half_width[SOUTH[-1]]-2.98
    for i, way in enumerate(LOOP):
        part=survey.roads[way]
        assert part['end']==survey.roads[LOOP[(i+1)%len(LOOP)]]['start']
        part['lane']=[-2.01 if way in SOUTH else -.65 if way in NORTH else 0,0]
    circuit = make_circuit('huaihai-west',[(i,1) for i in LOOP],survey.roads)
    motion=LineString([*circuit['points'],circuit['points'][0]])
    circuit['length']=round(motion.length,2)
    for station in range(math.ceil(motion.length)):
        p,h=pose(motion,station,0)
        swept=rectangle(p,h,5.3,2.12)
        if len(obstacles[0].query(swept,predicate='intersects')):
            raise ValueError(('Huaihai parade overlaps a wall',station,p))
    assert motion.difference(paved.buffer(.35)).length < 1.2, 'Huaihai parade leaves real road pavement'
    circuit['ways']=list(LOOP)
    routes.append(circuit)
    axes=unary_union([survey.roads[i]['line'] for i in exhibition])
    band=axes.buffer(12)
    cuts=[p.buffer(radius) for p,radius in survey.points if p.distance(axes)<15]
    # Protect side streets, crosswalks and drives. A footway parallel to the
    # kerb is usable walking space; a crossing or perpendicular alley is not.
    for line,kind,footway,area in survey.access:
        if not band.intersects(line) or area=='yes' or footway=='sidewalk':continue
        if kind in ('footway','path','pedestrian','steps','cycleway') and footway!='crossing':
            for pts in [line.coords,list(reversed(line.coords))]:
                a,b=Point(pts[0]),Point(pts[1])
                if a.distance(axes)<11 and abs(b.distance(axes)-a.distance(axes))>.5*max(.2,a.distance(b)):
                    cuts.append(a.buffer(1.65))
            continue
        radius=3.4 if kind in ('service','residential') else 2 if footway=='crossing' else 6.5
        cuts.append(line.intersection(band).buffer(radius))
    verges=json.loads(Path('src/huaihai-west-verges.json').read_text())
    tree_pits=[Point(x,z).buffer(.88) for x,z,*_ in verges['trees']]
    gates=STRtree([*cuts,*survey.trees,*tree_pits,*[Polygon(r) for r in verges['beds']]])
    def clear(geom):
        return not any(len(t.query(geom,predicate='intersects')) for t in (*obstacles,gates))
    # Put the player in a reserved display space with the same lateral
    # clearance as the exhibits. The live lane and cycle lane stay open.
    featured=survey.roads[SOUTH[-1]]['line']
    for distance in range(115,190):
        p,h=pose(featured,distance,offset)
        spawn_clear=rectangle(p,h,15,2.32)
        if clear(spawn_clear) and spawn_clear.distance(motion)>1.2:break
    else:raise ValueError('No clear arrival bay on Huaihai West')
    spawn={'way':SOUTH[-1],'point':p, 'lane':round(offset,2),'heading':round(h,5)}
    rng=random.Random(20250102)
    held=[]
    for way in exhibition:
        line=survey.roads[way]['line']
        kerb=half_width[way]
        live_lane=survey.roads[way]['lane'][0]
        aisle=LineString([pose(line,s,live_lane)[0] for s in [*range(0,int(line.length),3),line.length]]).buffer(1.25)
        for s in range(13,int(line.length)-12,7):
            site=s+rng.uniform(-.35,.35)
            p,h=pose(line,site,kerb-2.98)
            hull=rectangle(p,h,5.40,2.18)
            if not clear(hull.buffer(.18)) or hull.intersects(spawn_clear) or hull.intersects(aisle) or hull.distance(motion)<1.2:continue
            parked.append(dict(x=p[0],z=p[1],y=.035,heading=round(h,4),way=way))
            held.append(hull)
    assert len(held)>68, ('Insufficient safe exhibition spaces',len(held))
    westhulls=unary_union(held)
    assert sum(p.area for p in held)-westhulls.area<.01
    assert motion.distance(westhulls)>1.2
    assert all(motion.distance(o)>1 for o in held)
    # Fit each spectator and the whole shoe corridor to the rendered
    # sidewalk triangles. Avoid sloped crossing ramps and private forecourts.
    pavement=json.loads(gzip.decompress(Path('dist/assets/streets/hengfu/pavements.json.gz').read_bytes()))
    size=pavement['size']; patches=[]
    for tx,tz,walks,*_ in pavement['cells']:
        x,z=tx*size,tz*size
        if not band.intersects(box(x,z,x+size,z+size)):continue
        for rings in walks:
            contours=[[(x+dx/10,z+dz/10) for dx,dz in zip(raw[::2],raw[1::2])] for raw in rings]
            patches.append(Polygon(contours[0],contours[1:]))
    footway=unary_union(patches).buffer(.06)
    crowd=[]
    def free(shape):
        return footway.covers(shape) and clear(shape) and not any(shape.intersects(other) for other in crowd)
    # Reserve long, one-person routes first along the outer half of the
    # pavement. Gaps at gates and junctions divide the routes naturally.
    for way in SOUTH:
        line=survey.roads[way]['line']
        half=half_width[way]
        walk_width=4.67 if way==SOUTH[0] else 4.77
        path=[]
        def end_path():
            if len(path)<12:return
            surface=LineString(path).buffer(.46)
            if not free(surface):return
            p=path[0]
            people.append(dict(x=p[0],y=.156,z=p[1],heading=0,action='run',path=list(path),way=way))
            crowd.append(surface)
        for s in range(9,int(line.length)-8,2):
            p,_=pose(line,s,half+walk_width-1.18)
            link=LineString([path[-1],p]).buffer(.47) if path else Point(p).buffer(.47)
            if not free(link) or len(path)>=32:
                end_path();path=[]
            if not path and not free(Point(p).buffer(.48)):continue
            path.append(p)
        end_path()
        for s in range(11,int(line.length)-8,5):
            site=s+rng.uniform(-1,1)
            p,h=pose(line,site,half+rng.uniform(.78,1.80))
            body=Point(p).buffer(.50)
            if not free(body):continue
            action=rng.choice(['photo','selfie','watch','chat','photo','walk'])
            slot=dict(x=p[0],y=.156,z=p[1],action=action,heading=round(h-math.pi/2,4),way=way)
            if action=='chat':
                b,_=pose(line,site+1.52,half+1.23)
                twin=Point(b).buffer(.5)
                if not free(twin):continue
                yaw=math.atan2(b[0]-p[0],p[1]-b[1])
                slot.update(partnerId=len(people)+1,heading=round(yaw,4))
                people.extend([slot,dict(x=b[0],z=b[1],y=.156,action='chat',way=way,
                                         heading=round(yaw+math.pi,4),partnerId=len(people))])
                crowd.extend((body,twin));continue
            if action=='walk':
                track=[p]
                for d in range(2,23,2):
                    if site+d>line.length-9:break
                    b,_=pose(line,site+d,half+1.45)
                    if not free(LineString([track[-1],b]).buffer(.46)):break
                    track.append(b)
                if len(track)>4:
                    slot['path']=track
                    crowd.append(LineString(track).buffer(.49))
                else:slot['action']='watch'
            if action=='selfie':slot['heading']=round(h+math.pi/2,4)
            people.append(slot);crowd.append(body)
    for s in [distance-9,distance+32,featured.length-42]:
        for t in range(12):
            p,h=pose(featured,s+t,half_width[SOUTH[-1]]+2.3)
            body=Point(p).buffer(.73)
            if free(body):
                signs.append(dict(x=p[0],y=.156,z=p[1],heading=round(h+math.pi/2,4),zone='west'));crowd.append(body);break
    # The four signalised approaches in the exhibit street use the real
    # junction positions. Each stop is tied to its own directional station.
    for i,(way,node) in enumerate([(SOUTH[0],-1),(SOUTH[1],-1),(NORTH[0],-1),(NORTH[1],-1)]):
        line=survey.roads[way]['line']
        at=line.length-12
        p,h=pose(line,at,half_width.get(way,6)+0.42)
        stop,_=pose(line,at,survey.roads[way]['lane'][0])
        key='west-'+str(i)
        # Permanent junction fixtures come from the district renderer.
        signals.append(dict(key=key,phase=(21+i*16)%68,x=p[0],z=p[1],heading=round(h,4)))
        circuit['signals'].append(dict(s=round(motion.project(Point(stop)),2),key=key))
    return spawn
