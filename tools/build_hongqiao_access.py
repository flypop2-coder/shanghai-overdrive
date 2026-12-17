"""Register the public Hongqiao terminal approaches, preserving published local road IDs.
Run from the game root with the Shanghai OSM PBF (osmium, shapely, numpy).
"""
import argparse
from collections import defaultdict
from heapq import heappop, heappush, heapify
from itertools import pairwise
import json
import subprocess
import math
from pathlib import Path

from shapely.geometry import LineString, Point, box
from build_local_street_network import ROOT, Survey, direction, ground_way, project, read, write
from build_course_scenery import ROAD_WIDTH

ASSETS=ROOT/'dist/assets'
TILES=ASSETS/'city-world/tiles'
SURVEYS=ROOT/'tools/surveys'
STOPS=[('T1',10689587,(-14563.69,3422.69)),('T2',183941702,(-16441.83,3669.23))]
REGION=(-19650,-2100,-10200,7650)
class AirportSurvey(Survey):
    def __init__(self): super().__init__(set())
    def way(self,w):
        if not w.tags.get('highway'): return
        for n in w.nodes:
            if not n.location.valid():return
            x,z=project(n.lon,n.lat)
            if REGION[0]<x<REGION[2] and REGION[1]<z<REGION[3]:
                self.needed.add(w.id)
                super().way(w)
                return


def road_layer(t):
    return int(t.get('layer') or (1 if t.get('bridge') in ('yes','viaduct') else 0))


def permitted(t,w):
    # Under an open terminal canopy is still the public ground kerb. Exclude
    # tunnels, private service drives, construction and controlled airside roads.
    check=dict(t)
    if check.get('highway') in ('trunk','trunk_link'):check['highway']='primary'
    if check.get('covered')=='yes' and road_layer(t)==0:check.pop('covered')
    if check.get('bridge') in ('yes','viaduct') and 0<=road_layer(t)<=3:
        check.pop('bridge')
        check.pop('layer',None)
    if check.get('layer')=='-1' and not check.get('tunnel'):check.pop('layer')
    return ground_way(check,w)


def routes(s,anchors):
    forwards=defaultdict(list);backwards=defaultdict(list)
    for w,(ns,t) in s.ways.items():
        if not permitted(t,w) or w in s.viaways: continue
        for a,b in pairwise(ns):
            if a in s.blocked or b in s.blocked:continue
            cost=math.dist(s.coords[a],s.coords[b])*(4 if road_layer(t)!=0 else 1)
            for u,v,in_dir in [(a,b,1),(b,a,2)]:
                if direction(t)&in_dir:
                    forwards[u].append((v,w,cost));backwards[v].append((u,w,cost))
    def path(start,initial,reverse):
        graph=backwards if reverse else forwards
        heap=[(0,start,initial)];dist={(start,initial):0};parents={}
        while heap:
            length,n,prev=heappop(heap)
            if length!=dist[n,prev]:continue
            if n in anchors:break
            for m,w,cost in graph[n]:
                before,after=(w,prev) if reverse else (prev,w)
                if any(before==frm and ((rule.startswith('no_') and after==to) or
                       (rule.startswith('only_') and after!=to)) for frm,to,rule in s.restrictions.get(n,[]) if not rule.endswith('u_turn')):continue
                d=length+cost
                if d<dist.get((m,w),math.inf):
                    parents[m,w]=n,prev;dist[m,w]=d;heappush(heap,(d,m,w))
        else: raise ValueError('No public route to the city from '+str(start))
        result=[]
        while (n,prev) in parents:
            m,w=parents[n,prev]; result.append((prev,min(n,m),max(n,m)));n,prev=m,w
        return result
    selected=set()
    for _,wid,point in STOPS:
        ns=s.ways[wid][0]
        a,b=min(pairwise(ns),key=lambda pair:LineString([s.coords[n] for n in pair]).distance(Point(point)))
        selected.update(path(a,wid,True));selected.update(path(b,wid,False))
        selected.add((wid,min(a,b),max(a,b)))
    return selected


def measurements(t,existing):
    name=t.get('name:zh') or t.get('name') or ('机场连接匝道' if t['highway'].endswith('_link') else '连接道路')
    flags=direction(t)
    lanes=int(t['lanes']) if t.get('lanes','').isdigit() else max(1,round(existing/3.4)) if existing else 2
    lanes=max(lanes,2 if flags==3 else 1)
    forward=int(t['lanes:forward']) if t.get('lanes:forward','').isdigit() else (lanes if flags==1 else (lanes+1)//2) if flags&1 else 0
    back=max(1,lanes-forward) if flags&2 else 0
    if t.get('lanes:backward','').isdigit():back=int(t['lanes:backward'])
    width=float(t['width'].split()[0]) if t.get('width','').replace('.','').isdigit() else (
        max(forward+back,1)*(3.5 if t['highway'].startswith('trunk') else 3.25)+.6 if t.get('lanes') else existing or ROAD_WIDTH.get(t['highway'],7.0))
    return name,forward,back,round(width,1)


def register_decks(s,used,sections,grades,profiles):
    ways={w for w in used if s.ways[w][1].get('bridge') in ('yes','viaduct')}
    adjacent=defaultdict(list); limits={};road_nodes=set()
    # All way profiles share a single height at their common OSM endpoints.
    for w in used:
        ns,t=s.ways[w]
        if w not in ways:road_nodes.update(ns);continue
        for n in ns:
            h=.08+max(1,road_layer(t))*5.2
            limits[n]=min(limits.get(n,math.inf),h)
        for a,b in pairwise(ns):
            d=math.dist(s.coords[a],s.coords[b])*.055
            adjacent[a].append((b,d));adjacent[b].append((a,d))
    for n in road_nodes.intersection(limits): limits[n]=.08
    heap=[(h,n) for n,h in limits.items()];heapify(heap)
    while heap:
        h,n=heappop(heap)
        if limits[n]!=h:continue
        for m,d in adjacent[n]:
            if h+d<limits[m]:
                limits[m]=h+d;heappush(heap,(h+d,m))
    for w in sorted(ways):
        if str(w) in sections['ways']:continue
        ns,t=s.ways[w];f,b,width=profiles[w]
        lane=round(100*(width-.6)/max(1,f+b)); margins=round(100*width)-(f+b)*lane
        profile=[f,b,margins//2,margins-margins//2,1,*[lane]*(f+b)]
        if profile not in sections['profiles']:sections['profiles'].append(profile)
        axis=[];grade=[];dist=0;last=None
        for n in ns:
            x,z=[round(v*5) for v in s.coords[n]]
            if (x,z)==last:continue
            if last:
                dx,dz=x-last[0],z-last[1];dist+=math.hypot(dx,dz)/5;axis.extend((dx,dz))
            else:axis.extend((x,z))
            grade.extend((round(dist*10),round(limits[n]*100)));last=x,z
        sections['ways'][str(w)]=[sections['profiles'].index(profile),axis]
        grades[str(w)]=grade
    return ways


def lines(shape):
    if shape.geom_type=='LineString' and shape.length>.05:yield shape
    elif hasattr(shape,'geoms'):
        for g in shape.geoms:yield from lines(g)


def complete_neighbour_decks(new,used,sections,index):
    # Expanding the city tile inventory also exposes the adjacent ends of older
    # viaducts. Continue each cut of an existing painted road through the new cells.
    decks={**read(SURVEYS/'district-bridge-decks.json')['ways'],**sections['ways']}
    neighbours={(x+i,z+j) for x,z in new for i,j in ((0,1),(0,-1),(-1,0),(1,0))}-new
    road_specs={};seams=defaultdict(list);size=index['size']
    for x,z in neighbours:
        path=TILES/f'{x}_{z}.json'
        if not path.exists():continue
        for r in read(path)['r']:
            w=r[5]
            if r[4] or str(w) not in decks or w in used:continue
            road_specs[w]=r
            for px,pz in [r[2][0],r[2][-1]]:
                if px%size==0 or pz%size==0:seams[w].append((px,pz))
    added=0
    for x,z in sorted(new):
        path=TILES/f'{x}_{z}.json';tile=read(path)
        cell=box(x*size,z*size,(x+1)*size,(z+1)*size)
        for w,spec in sorted(road_specs.items()):
            d=decks[str(w)][1];a,b=d[:2];coords=[(a/5,b/5)]
            for dx,dz in zip(d[2::2],d[3::2]):
                a+=dx;b+=dz;coords.append((a/5,b/5))
            for g in lines(LineString(coords).intersection(cell)):
                points=[[round(a,1),round(b,1)] for a,b in g.coords]
                for i in (0,-1):
                    q=min(seams[w],key=lambda p:math.dist(p,points[i]),default=None)
                    if q and math.dist(q,points[i])<1.2:points[i]=list(q)
                if len(set(map(tuple,points)))>1:
                    tile['r'].append([*spec[:2],points,*spec[3:]]);added+=1
        write(path,tile)
    index['counts']['r']+=added


def build(s):
    path=ASSETS/'local-streets/network.json';net=read(path)
    if net['source'].get('hongqiaoTerminalAccess'):return
    nodes={row[2]:i for i,row in enumerate(net['nodes'])}
    selected=routes(s,set(nodes))
    used={w for w,_,_ in selected}; ways={r[0]:i for i,r in enumerate(net['ways'])}
    names={name:i for i,name in enumerate(net['names'])}
    tiles={}; idx=read(TILES/'index.json');size=idx['size'];cells=set(map(tuple,idx['tiles']))
    widths={}; rank={}; owners=defaultdict(set)
    for w in sorted(used):
        ns,t=s.ways[w]; x0,z0,x1,z1=LineString([s.coords[n] for n in ns]).bounds
        for i in range(math.floor(x0/size),math.floor(x1/size)+1):
            for j in range(math.floor(z0/size),math.floor(z1/size)+1):owners[i,j].add(w)
    for key in owners:
        fn=TILES/f'{key[0]}_{key[1]}.json'
        tile=read(fn) if fn.is_file() else {k:[] for k in ('b','r','w','g','a','t')}
        for r in tile['r']:
            if r[5] in used:
                widths[r[5]]=r[1];rank[r[5]]=r[0]
        tiles[key]=tile
    profiles={}; split=set(nodes)
    hits=defaultdict(set)
    for w,a,b in selected:
        hits[a].add(w);hits[b].add(w)
    split.update(n for n,ws in hits.items() if len(ws)>1 or n in s.restrictions)
    existing={ (net['ways'][w][0],net['nodes'][a][2],net['nodes'][b][2]) for a,b,w,*_ in net['edges'] }
    new_count=0
    def node(n):
        if n not in nodes:
            x,z=s.coords[n];nodes[n]=len(net['nodes']);net['nodes'].append([round(x*10),round(z*10),n])
        return nodes[n]
    for w in sorted(used):
        ns,t=s.ways[w];name,f,b,width=measurements(t,widths.get(w))
        r=rank.get(w,2 if t['highway'] in ('trunk','primary') else 1 if t['highway'] in ('secondary','tertiary') else 0)
        if name not in names:names[name]=len(net['names']);net['names'].append(name)
        if w not in ways:
            ways[w]=len(net['ways']);net['ways'].append([w,names[name],(r<<2)|direction(t),f,b])
        profiles[w]=(f,b,width)
        seq=[]
        def emit(seq):
            if len(seq)<2:return False
            u,v=seq[0],seq[-1]
            if (w,u,v) in existing:return False
            xy=[tuple(round(coord*10) for coord in s.coords[n]) for n in seq]
            coords=[value for (ax,az),(bx,bz) in pairwise(xy[:-1]) for value in (bx-ax,bz-az)]
            net['edges'].append([node(u),node(v),ways[w],round(width*10),*coords])
            return True
        for a,b in pairwise(ns):
            if (w,min(a,b),max(a,b)) not in selected:
                new_count+=emit(seq);seq=[];continue
            if seq and a in split:new_count+=emit(seq);seq=[]
            if not seq:seq=[a]
            seq.append(b)
        new_count+=emit(seq)
    oldturns=set(map(tuple,net['turns']))
    for n,rs in s.restrictions.items():
        if n not in nodes:continue
        for prev,nxt,rule in rs:
            if not ({prev,nxt}&used) or prev not in ways:continue
            only=rule.startswith('only_')
            if nxt not in ways and not only:continue
            row=(nodes[n],ways[prev],ways.get(nxt,-1),4 if only and rule.endswith('u_turn') else 2 if only else 3 if rule.endswith('u_turn') else 1)
            if row not in oldturns:net['turns'].append(list(row));oldturns.add(row)
    elevated=read(SURVEYS/'elevated-road-sections.json');grades=read(SURVEYS/'elevated-road-grades.json')
    bridges=register_decks(s,used,elevated,grades,profiles)
    write(SURVEYS/'elevated-road-grades.json',grades);write(SURVEYS/'elevated-road-sections.json',elevated)
    original_cells=cells.copy()
    total=0
    for (i,j),ws in sorted(owners.items()):
        tile=tiles[i,j];before=len(tile['r']);tile['r']=[r for r in tile['r'] if r[5] not in ws or r[4]!=0]
        boundary=box(i*size,j*size,(i+1)*size,(j+1)*size)
        for w in sorted(ws):
            ns,t=s.ways[w];parts=lines(LineString([s.coords[n] for n in ns]).intersection(boundary))
            for geom in parts:
                xy=[[round(x,1),round(z,1)] for x,z in geom.coords]
                if len(set(map(tuple,xy)))<2:continue
                tile['r'].append([net['ways'][ways[w]][2]>>2,profiles[w][2],xy, max(0,road_layer(t)),0,w])
        if before or tile['r']:
            total+=len(tile['r'])-before;cells.add((i,j))
            write(TILES/f'{i}_{j}.json',tile)
    idx['tiles']=[list(k) for k in sorted(cells)];idx['counts']['r']+=total
    complete_neighbour_decks(cells-original_cells,used,elevated,idx)
    write(TILES/'index.json',idx)
    net['source']['hongqiaoTerminalAccess']={'extract':'https://download.openstreetmap.fr/extracts/asia/china/shanghai.osm.pbf',
      'source':'© OpenStreetMap contributors, ODbL 1.0','ways':sorted(used),'graded':sorted(bridges),'addedEdges':new_count,
      'heightBasis':'Meter-scaled geometry reconstructed from OSM layer and level transitions. Maximum transition slope 5.5%.',
      'terminals':{'T1':10689587,'T2':183941702}}
    write(path,net)
    refresh_audit()
    print(f'{new_count} routable edges, {len(used)} ways, {len(bridges)} bridges, {total} additional rendered road fragments')


def refresh_audit():
    path=ASSETS/'local-streets/survey.json'
    previous=read(path)
    subprocess.run(['node',str(ROOT/'tools/audit_local_street_network.mjs'),str(ASSETS),str(path)],cwd=ROOT,check=True)
    report=read(path)
    # The earlier full swept-volume audit belongs to its original network hash.
    # Keep that result separately from current whole-network connectivity.
    if previous.get('geometryVerification') and 'geometryVerification' not in report:
        report['previousGeometryVerification']={'networkSHA256':previous['networkSHA256'],
            'result':previous['geometryVerification']}
    elif 'previousGeometryVerification' in previous:
        report['previousGeometryVerification']=previous['previousGeometryVerification']
    report['hongqiaoTerminalAccess']={'source':report['source']['hongqiaoTerminalAccess'],
      'validation':'tests/hongqiao-airport-access.test.js checks navigation in both directions, shared deck heights and the painted OSM axes at 12 m intervals.'}
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf');args=parser.parse_args()
    survey=AirportSurvey();survey.apply_file(args.pbf,locations=True);build(survey)
