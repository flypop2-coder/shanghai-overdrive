"""Register Shanghai's vehicle stop lines on the game's drivable graph.

python tools/build_traffic_stop_survey.py /path/to/shanghai-20261129.osm.pbf
Requires pyosmium and Shapely. Existing measured stop bars take precedence.
The OSM snapshot is the same one used for the street graph (see its SHA256).
"""
import argparse
from bisect import bisect_right
from collections import defaultdict
import hashlib
import json
import math
from pathlib import Path

import osmium
from shapely.geometry import LineString, Point

ROOT = Path(__file__).resolve().parents[1]
ASSET = ROOT / 'dist/assets'
SURVEY = ROOT / 'tools/surveys'
SCALE = 111195
ORIGIN = (121.496, 31.226)
METRES_LON = SCALE * math.cos(math.radians(ORIGIN[1]))


def read(path):
    return json.loads(path.read_bytes())


def projected(loc):
    return ((loc.lon-ORIGIN[0])*METRES_LON, (ORIGIN[1]-loc.lat)*SCALE)


def unpack(deltas):
    points = []
    x = z = 0
    for dx, dz in zip(deltas[::2], deltas[1::2]):
        x += dx
        z += dz
        points.append((x/10,z/10))
    return LineString(points)


def tangent(line, s):
    lo, hi = line.interpolate(max(0, s-.65)), line.interpolate(min(line.length, s+.65))
    dx, dz = hi.x-lo.x, hi.y-lo.y
    span = math.hypot(dx,dz) or 1
    return dx/span, dz/span


def active_tag(tags):
    return (tags.get('highway')=='traffic_signals' or tags.get('crossing')=='traffic_signals' or
            tags.get('crossing:signals')=='yes') and tags.get('traffic_signals') not in {
                'blinker','emergency','tram','bus','railway','ramp_meter','blink_mode'}


class SignalWays(osmium.SimpleHandler):
    """Only vehicle ways connected by OSM node identity own new signals."""
    def __init__(self, wanted):
        super().__init__()
        self.wanted = wanted
        self.nodes = {}
        self.arms = defaultdict(list)
        self.raw = {}

    def node(self, n):
        if active_tag(n.tags) and n.location.valid():
            self.nodes[n.id] = (*projected(n.location), n.tags.get('traffic_signals:direction'))

    def way(self, way):
        t = way.tags
        road_class = t.get('highway')
        if not road_class or road_class.removesuffix('_link') not in {
            'trunk','primary','secondary','tertiary','residential','unclassified','living_street','service'}:
            return
        if any(t.get(k, '') not in ('', '0', 'no') for k in ('layer','bridge','tunnel','covered')):
            return
        if t.get('access') in ('private','no','military') or t.get('motor_vehicle')=='no' or t.get('service') in ('parking_aisle','driveway'):
            return
        signals = [(i,n.ref) for i,n in enumerate(way.nodes) if n.ref in self.nodes]
        if not signals or len(way.nodes)<2 or not all(n.location.valid() for n in way.nodes):
            return
        try:
            width = float(t.get('width','').strip(' m'))
        except ValueError:
            try:
                width = 3.25*int(t.get('lanes',''))
            except ValueError:
                width = 6.5
        width = max(3,min(40,width))
        points = [projected(n.location) for n in way.nodes]
        line = LineString(points)
        distances = [0]
        for p,q in zip(points,points[1:]):
            distances.append(distances[-1]+math.dist(p,q))
        if not line.length:
            return
        if way.id in self.wanted:
            self.raw[way.id] = line
        one = t.get('oneway','')
        name = t.get('name:zh',t.get('name',''))
        for i,node in signals:
            for sign in (-1,1):
                if not 0<=i-sign<len(points):
                    continue
                dx,dz = tangent(line, max(0,min(line.length,distances[i]-.85*sign)))
                legal = not (sign<0 and one in ('yes','1','true') or sign>0 and one=='-1')
                self.arms[node].append((way.id,distances[i],sign,dx*sign,dz*sign,width,legal,name))


def raw_stops(pbf, wanted, widths, stops, axes):
    # A way may split at the stop line or at a downstream pedestrian crossing.
    # Spatial ownership catches the same existing bar on its neighbouring way.
    bars=defaultdict(list)
    def remember(x,z,dx,dz,phase,scramble):
        cell=(math.floor(x/32), math.floor(z/32))
        bars[cell].append((x,z,dx,dz,phase,scramble))
    def overlapping(x,z,dx,dz):
        cx,cz=math.floor(x/32),math.floor(z/32)
        for col in range(cx-1,cx+2):
            for row in range(cz-1,cz+2):
                for px,pz,tx,tz,phase,scramble in bars[col,row]:
                    if tx*dx+tz*dz<.92:
                        continue
                    along=(px-x)*dx+(pz-z)*dz
                    across=(px-x)*dz-(pz-z)*dx
                    if abs(across)<2.45 and abs(along)<26:
                        return phase,scramble
    for way,axis in axes.items():
        for s,sign,phase,scramble,_ in stops[way]:
            p=axis.interpolate(s)
            dx,dz=tangent(axis,s)
            remember(p.x,p.y,dx*sign,dz*sign,phase,scramble)
    replaced_nodes=set()
    reader = SignalWays(wanted)
    reader.apply_file(str(pbf),locations=True,idx='flex_mem')
    groups = {}
    cells = defaultdict(list)
    def root(n):
        while n in groups:
            n=groups[n]
        return n
    # Group the multiple connected lanes of a divided junction by the two
    # actual street names. Nearby independent pedestrian crossings stay separate.
    for n, arms in sorted(reader.arms.items()):
        x,z,_ = reader.nodes[n]
        names = {a[-1] for a in arms if a[-1]}
        cell = (math.floor(x/48),math.floor(z/48))
        if len(names)<2:
            continue
        for di in (-1,0,1):
            for dj in (-1,0,1):
                for m,other,px,pz in cells[(cell[0]+di,cell[1]+dj)]:
                    if len(names & other)>=2 and math.hypot(px-x,pz-z)<48 and root(n)!=root(m):
                        groups[root(n)]=root(m)
        cells[cell].append((n,names,x,z))
    by_group = defaultdict(list)
    for n,arms in reader.arms.items():
        for arm in arms:
            by_group[root(n)].append((n,arm))
    supplemental=[]
    for group, members in by_group.items():
        # Reuse the neighbouring phase when the same junction already has a
        # measured stop, including stops belonging to a different source way.
        clock = group % 9
        scramble = 0
        # All approaches to the same divided crossing share an axis reference.
        # A bend on a street running near 45 degrees must not flip the axis.
        _,major=max(members,key=lambda member:member[1][5])
        ax,az=major[3:5]
        axis_phase=0 if abs(ax)>=abs(az) else 34
        known=[]
        for _,(way,s,sign,dx,dz,width,legal,name) in members:
            for station,travel,phase,sc,_ in stops.get(way,()):
                if travel==sign and 0<=(s-station)*sign<52:
                    known.append((abs(s-station),phase,sc,dx,dz))
        if known:
            _,phase,scramble,ax,az=min(known)
            clock=phase%34
            axis_phase=phase-clock
        for n,(way,s,sign,dx,dz,width,legal,name) in members:
            if way not in wanted or not legal:
                continue
            x,z,direction=reader.nodes[n]
            if direction=='forward' and sign<0 or direction=='backward' and sign>0:
                continue
            if any(travel==sign and -2 <= (s-s0)*sign < 50 for s0,travel,*_ in stops[way]):
                replaced_nodes.add((round(x,2),round(z,2)))
                continue
            line=reader.raw[way]
            if any(m!=n and any(a[0]==way and a[2]==sign for a in reader.arms[m])
                   and 0 < (s-line.project(Point(reader.nodes[m][:2])))*sign < 52 for m in {row[0] for row in members}):
                continue
            others=[widths.get(a[0],a[5])*.5 for a in reader.arms[n] if abs(a[3]*dz-a[4]*dx)>.48]
            shift=max(others,default=1.3)+2.3
            stop=s-sign*shift
            if stop<0 or stop>line.length:
                continue
            cp=line.interpolate(stop)
            dx,dz=tangent(line,stop)
            mx,mz=dx*sign,dz*sign
            replaced_nodes.add((round(x,2),round(z,2)))
            if overlapping(cp.x,cp.y,mx,mz):
                continue
            aligned=abs(dx*ax+dz*az)>=abs(dx*az-dz*ax)
            phase=clock+(axis_phase if aligned else 34-axis_phase)
            remember(cp.x,cp.y,mx,mz,phase,scramble)
            supplemental.append([round(cp.x,2),round(cp.y,2),round(dx*sign,5),round(dz*sign,5),
                                 round(widths.get(way,width),2),phase,scramble,round(x,2),round(z,2)])
            # Keep all stations on their own coordinate system. The measured
            # survey often simplified the OSM line prior to measuring stations.
            stops[way].append((stop,sign,phase,scramble,len(supplemental)-1))
    return reader.raw,supplemental,sorted(replaced_nodes)


def road_sources(road):
    return set(road.get('sourceWayIds',road.get('osmWays',[]))) | set(road.get('opposingWayIds',[]))


def carriageway_contains(rows, stations, s, offset):
    i=max(0,bisect_right(stations,s)-1)
    a=rows[i]
    b=rows[min(i+1,len(rows)-1)]
    t=max(0,min(1,(s-a[0])/max(.01,b[0]-a[0])))
    left=a[1]+(b[1]-a[1])*t
    right=a[2]+(b[2]-a[2])*t
    # Survey axes and the route polylines are independently simplified. A
    # sub-lane tolerance covers that error without spanning a physical median.
    return left-1.25<=offset<=right+1.25


def local_axis(data,edge):
    a,b,_,_,*deltas=edge
    x,z,*_=data['nodes'][a]
    points=[(x/10,z/10)]
    for dx,dz in zip(deltas[::2],deltas[1::2]):
        x+=dx;z+=dz
        points.append((x/10,z/10))
    points.append(tuple(v/10 for v in data['nodes'][b][:2]))
    distinct=[p for i,p in enumerate(points) if not i or p!=points[i-1]]
    return LineString(distinct if len(distinct)>1 else points)


def register(pbf, output):
    graph=read(ASSET/'local-streets/network.json')
    with pbf.open('rb') as stream:
        if hashlib.file_digest(stream,'sha256').hexdigest()!=graph['source']['extractSHA256']:
            raise ValueError('Signal extract must match the local street graph snapshot')
    survey=read(SURVEY/'district-junctions.json')
    routes=read(ASSET/'city-world/network.json')['links']
    for desc in read(ASSET/'routes/catalog.json'):
        id=desc['id']
        file=ASSET/('track.json' if id=='bund-lujiazui' else f'routes/{id}/track.json')
        routes.append(dict(read(file),id=id))
    ways={i[0] for i in graph['ways']}
    for road in routes:
        ways.update(road_sources(road))
    widths={graph['ways'][e[2]][0]:e[3]/10 for e in graph['edges']}
    stops=defaultdict(list)
    axes={}
    for key, row in survey['roads'].items():
        way=int(key)
        if way in ways and len(row)>3 and row[3]:
            axes[way]=unpack(row[0])
            stops[way]=[(s/10,sign,phase,flag[0] if flag else 0,None) for s,sign,phase,*flag in row[3]]
    raw,heads,nodes=raw_stops(pbf, ways, widths, stops, axes)

    indexed=defaultdict(list)
    for way,lines in stops.items():
        for s,sign,phase,scramble,head in lines:
            axis=axes[way] if head is None else raw[way]
            point=axis.interpolate(s)
            dx,dz=tangent(axis,s)
            indexed[way].append((point,dx*sign,dz*sign,phase,scramble,head))

    used=set()
    def map_lines(axis,sources,max_error,legal):
        result=[]
        if axis.length<.10:
            return result
        for way in sorted(sources):
            for p,dx,dz,phase,scramble,head in indexed.get(way,()):
                s=axis.project(p)
                foot=axis.interpolate(s)
                if foot.distance(p)>max_error:
                    continue
                tx,tz=tangent(axis,s)
                dot=tx*dx+tz*dz
                # Reject transverse carriageways, overshoots past partial
                # source ways and endpoints of neighbouring local graph edges.
                if abs(dot)<.72 or abs((p.x-foot.x)*tx+(p.y-foot.y)*tz)>1.5:
                    continue
                entry=[round(s,1),1 if dot>0 else -1,phase,scramble]
                lateral=(p.x-foot.x)*-tz+(p.y-foot.y)*tx
                if not legal(*entry[:2],lateral):
                    # An OSM lens belongs to its source street even when the
                    # adjacent race carriageway cannot inherit its stop line.
                    if head is not None and legal(*entry[:2],None):
                        used.add(head)
                    continue
                if any(r[1]==entry[1] and abs(r[0]-s)<1 for r in result):
                    continue
                result.append(entry)
                if head is not None:
                    used.add(head)
        return sorted(result)
    local={}
    for i,edge in enumerate(graph['edges']):
        way=graph['ways'][edge[2]][0]
        if way not in indexed:
            continue
        permissions=graph['ways'][edge[2]][2]
        mapped=map_lines(local_axis(graph,edge),{way},1.8,
                         lambda s,sign,lateral: permissions & (1 if sign>0 else 2))
        if mapped:
            local[i]=mapped
    main={}
    for road in routes:
        if road['id'] in ('shanghai-circuit','circuit-pitlane'):
            continue
        axis=LineString([p[:2] for p in road['points']])
        sections=road.get('sections',[])
        profiles=road.get('carriageway',{}).get('rows',[])
        classes=[r[0] for r in sections]
        profile_at=[r[0] for r in profiles]
        banks=[(run,[r[0] for r in run]) for run in road.get('parallelRuns',[]) if run]
        ranges=road.get('carriageway',{}).get('ranges')
        def legal(s,sign,lateral):
            kind=sections[max(0,bisect_right(classes,s)-1)][1] if sections else 'street'
            if kind in ('elevated','highway','tunnel','circuit'):
                return False
            if any(u['start']<=s<=u['end'] for u in road.get('underpasses',[])):
                return False
            if not profiles or ranges and not any(a<=s<=b for a,b in ranges):
                return True
            row=profiles[max(0,bisect_right(profile_at,s)-1)]
            if row[3 if sign>0 else 4] and (lateral is None or carriageway_contains(profiles,profile_at,s,lateral)):
                return True
            return sign<0 and any(stations[0]<=s<=stations[-1] and (lateral is None or carriageway_contains(run,stations,s,lateral))
                                  for run,stations in banks)
        mapped=map_lines(axis,road_sources(road),34,legal)
        if mapped:
            main[road['id']]=mapped

    published={'source':'© OpenStreetMap contributors · 2026-11-29 · ODbL 1.0',
               'local':local,'routes':main,'heads':[h for i,h in enumerate(heads) if i in used],'signalNodes':nodes}
    output.write_text(json.dumps(published,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n')
    print(f"{len(local)} local edges, {sum(map(len,local.values()))} local stops, {len(published['heads'])} supplementary approaches")
    print({r['id']:len(main.get(r['id'],[])) for r in routes})


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path)
    parser.add_argument('--output',type=Path,default=ROOT/'src/traffic-stop-survey.json')
    args=parser.parse_args()
    register(args.pbf,args.output)
