"""Rebuild the directed Xinjian crossing after updating the Shanghai city and street graphs.

python3 tools/build_xinjian.py [--pbf shanghai.osm.pbf]
The optional pyosmium refresh keeps only the OSM ways needed by the registration.
"""
import argparse
import hashlib
import json
import math
from itertools import pairwise
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT/'dist/assets'
SURVEY = ROOT/'tools/surveys/xinjian-ways.json'
WEST = (145007020, 1255166883, 145007016, 49219225)
EAST = (166332795, 1298040494, 49219226, 1298040493, 145007023)
ENTRY = (145007019, 49219232)
FEEDERS = (71316417, 964451989, 83429676)
SOUTH, NORTH, RAMP = 'xinjian-pudong', 'xinjian-hongkou', 'xinjian-dongyuhang'
IDS = (SOUTH, NORTH, RAMP)


def save(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':'))+'\n')


def collect(pbf):
    import osmium
    wanted = set(WEST+EAST+ENTRY+FEEDERS+(145007025,))
    ways = {}
    mx = 111195*math.cos(math.radians(31.226))

    class Survey(osmium.SimpleHandler):
        def way(self, w):
            if w.id not in wanted:
                return
            assert w.tags.get('oneway') == 'yes' and w.tags['highway'] not in ('construction', 'proposed')
            ways[w.id] = dict(name=w.tags['name'], nodes=[v.ref for v in w.nodes],
                              xy=[[round((n.lon-121.496)*mx, 3), round((31.226-n.lat)*111195, 3)] for n in w.nodes],
                              lanes=int(w.tags.get('lanes','0')), covered=w.tags.get('tunnel')=='yes')

    Survey().apply_file(str(pbf),locations=True)
    assert ways.keys()==wanted
    save(SURVEY, dict(source='© OpenStreetMap contributors, ODbL 1.0', url='https://www.openstreetmap.org/copyright',
                      sha256=hashlib.sha256(pbf.read_bytes()).hexdigest(), ways=ways))


def length(points):
    return sum(math.dist(p,q) for p,q in pairwise(points))


def separate(lines, opposite):
    # The coarse buried OSM chords approach within 6.8 m. They cannot
    # contain two independent 7.5 m decks. Keep the surveyed mouths fixed
    # and ease the east tube away along the right-hand normal, underground.
    def distance(x,z):
        def gap(p,q):
            u,v=q[0]-p[0],q[1]-p[1]
            t=max(0,min(1,((x-p[0])*u+(z-p[1])*v)/(u*u+v*v)))
            return math.hypot(x-p[0]-u*t,z-p[1]-v*t)
        return min(gap(a,b) for a,b in pairwise(opposite))
    out=[]
    for line in lines:
        points=[line[0]]
        for (x,z),(a,b) in pairwise(line):
            dx,dz=a-x,b-z
            size=math.hypot(dx,dz)
            count=math.ceil(size/14)
            for i in range(1,count+1):
                u,v=x+i*dx/count,z+i*dz/count
                points.append([u,v])
        out.append(points)
    points=out[0]+out[1][1:]
    shifts=[]
    for i,(x,z) in enumerate(points):
        above=length(points[:i+1])
        # The box sections near the shores share a dividing wall.
        wanted=9.1+2.9*min(1,max(0,(above-230)/140),max(0,(1540-above)/100))
        shifts.append(max(0,wanted-distance(x,z)))
    for i in range(1,len(points)-1):
        x,z=points[i]
        dx,dz=[b-a for a,b in zip(points[i-1],points[i+1])]
        amp=(shifts[i-1]+2*shifts[i]+shifts[i+1])/(4*math.hypot(dx,dz))
        points[i]=[round(x-amp*dz,3),round(z+amp*dx,3)]
    return points[:len(out[0])],points[len(out[0])-1:]


def profile(knots):
    # Estimated, continuous grades. Join ramps on a shared tangent before
    # beginning the steeper river descent. Values are game datum metres.
    rows=[]
    for (a,y,m),(b,h,n) in pairwise(knots):
        assert a<b
        count=math.ceil((b-a)/15)
        for i in range(count):
            t=i/count
            level=y+(h-y)*t*t*(3-2*t)+(b-a)*t*(1-t)*((1-t)*m-t*n)
            rows.append([round(a+t*(b-a),3),round(level,4)])
    rows.append([round(knots[-1][0],3),knots[-1][1]])
    return rows


def hailun_fit(pts, east):
    # The mapped local lanes run as close as 6.8 m to the ramp centre.
    # Ease the two axes toward the centre of the shelter. Preserve all
    # street nodes and both surveyed headwalls. Distances from the fork.
    xy=pts[::-1] if east else pts
    out=[xy[0]]
    for j in range(1,len(xy)-1):
        x,z=xy[j]
        s=length(xy[:j+1])
        if east:
            offset=.71*min(1,s/45,(166.14-s)/36)
        else:
            offset=1.29*min(1,s/34,(170.88-s)/34)
        dx,dz=[b-a for a,b in zip(xy[j-1],xy[j+1])]
        f=(-1 if east else 1)*offset/math.hypot(dx,dz)
        out.append([round(x+dz*f,3),round(z-dx*f,3)])
    out.append(xy[-1])
    return out[::-1] if east else out


def compile_links(ways):
    def join(ids):
        points=[]
        for i in ids:
            xy=ways[i]['xy']
            assert not points or points[-1]==xy[0]
            points.extend(xy[1:] if points else xy)
        return points
    for w in (145007020,145007023):
        ways[w]['xy']=hailun_fit(ways[w]['xy'],w==145007023)
    # Match the open cut to the gap in the central reserve, between way
    # 958766049 and 1108464058. The raw chord exits on the northbound
    # surface road. Ease the bend into the slot before the two paths fork.
    ways[145007016]['xy'][-6:]=[[537.5,-1830.25],[537.91,-1818.31],
        [535.72,-1806.12],[531.39,-1794.86],[525.62,-1785.43],[518.445,-1777.078]]
    ways[49219225]['xy'][:4]=[ways[145007016]['xy'][-1],[513.089,-1771.902],
        [505.662,-1764.824],[491.349,-1752.594]]
    west=join(WEST)
    ways[49219226]['xy'],ways[1298040493]['xy']=separate([ways[i]['xy'] for i in EAST[2:4]],west)
    junction=round(length(join(WEST[:2])),3)
    links=[]
    for key,ids,title in [(SOUTH,WEST,'新建路隧道 · 往陆家嘴'),(NORTH,EAST,'新建路隧道 · 往北外滩'),(RAMP,ENTRY,'新建路隧道 · 东余杭路进口')]:
        line=join(ids)
        total=round(length(line),3)
        mouth=round(length(join(ids[:next(i for i,k in enumerate(ids) if ways[k]['covered'])])),3)
        ramp=key==RAMP
        end=total if ramp else round(length(join(ids[:-1])),3)
        if key==SOUTH:
            start=34
            knots=[(0,.08,0),(start,.08,0),(start+17,-.38,-.055),(mouth,-6.48,-.028),(mouth+58,-7.36,0),(junction-110,-7.36,0),(junction,-7.36,0),
                   (junction+112,-10.46,-.046),(1250,-31.6,0),(1430,-31.3,.004),(end-165,-14,.051),
                   (end,-5.32,.054),(total-14,-.33,.052),(total,.08,0)]
        elif key==NORTH:
            start=round(length(join(ids[:1]))-9,3)
            knots=[(0,.08,0),(start,.08,0),(mouth,-7.1,-.042),(720,-21.6,-.041),
                   (1230,-31.6,0),(1380,-31.1,.008),(1780,-14.5,.04),(1980,-9.8,0),
                   (end,-6.89,.03),(total-41,-.37,.053),(total-24,.08,0),(total,.08,0)]
        else:
            start=12
            knots=[(0,.08,0),(start,.08,0),(start+16,-.38,-.057),(mouth,-5.05,-.057),(total-84,-6.86,-.058),(total-68,-7.36,0),(total,-7.36,0)]
        half=2.32 if ramp else 3.75
        lanes=1 if ramp else 2
        sections=[[0,'ramp',half,lanes],[mouth,'tunnel',half,lanes]]
        if not ramp:
            sections.append([end,'ramp',half,lanes])
        # No exit to Tangshan during reconstruction. 1541333131 is proposed.
        tube=dict(start=start,end=total if ramp else total-(24 if key==NORTH else 2),covered=[mouth,end],clearance=4.5)
        link=dict(id=key,name=title,points=line,length=total,sourceWayIds=ids,
                  stages=[[0,title]],sections=sections,heights=profile(knots),
                  navigationOneway=True,underpasses=[tube],xinjian=dict(limit=40,postedHeight=4.3),
                  carriageway=dict(rows=[[0,-half,half,lanes,0,.25,.25,0]]))
        link['from']=dict(streetNode=ways[ids[0]]['nodes'][0])
        link['to']=dict(route=SOUTH,s=junction) if ramp else dict(streetNode=ways[ids[-1]]['nodes'][-1])
        if key==SOUTH:
            link['xinjian'].update(merge=junction,shield=[820,1858])
        if key==NORTH:
            link['xinjian'].update(shield=[668,1706])
        links.append(link)
    return links


def register(local,links,ways,source):
    refs={row[2]:i for i,row in enumerate(local['nodes'])}
    owners={row[0]:i for i,row in enumerate(local['ways'])}
    def node(way,index):
        key=way['nodes'][index]
        if key not in refs:
            refs[key]=len(local['nodes'])
            local['nodes'].append([*[round(t*10) for t in way['xy'][index]],key])
        return refs[key]
    # Hailun Road retains its old station numbers and address. The incoming
    # branch is the third shape point, not the preceding signal junction.
    ref=1584759584
    way=ways[145007025]
    n=node(way,way['nodes'].index(ref))
    if not any(n in e[:2] for e in local['edges']):
        candidates=[]
        for i,(a,b,w,_,*delta) in enumerate(local['edges']):
            if local['ways'][w][0]!=145007025:
                continue
            pts=[local['nodes'][a][:2]]
            for dx,dz in zip(delta[::2],delta[1::2]):
                pts.append([pts[-1][0]+dx,pts[-1][1]+dz])
            for j,p in enumerate(pts):
                if math.dist(p,local['nodes'][n][:2])<1:
                    candidates.append((str(i),length(pts[:j+1])/10))
        (index,s),=candidates
        cuts=local['interiorJunctions'].setdefault(index,[])
        if not any(row[0]==n for row in cuts):
            cuts.append([n,round(s,5)])
            cuts.sort(key=lambda r:r[1])
    for key in FEEDERS:
        way=ways[key]
        a,b=node(way,0),node(way,-1)
        if key in owners:
            assert any(e[:3]==[a,b,owners[key]] for e in local['edges'])
            continue
        w=len(local['ways'])
        lanes=way['lanes']
        local['ways'].append([key,local['names'].index(way['name']),5,lanes,0])
        pts=[[round(t*10) for t in p] for p in way['xy']]
        local['edges'].append([a,b,w,33*lanes,*[y-x for p,q in pairwise(pts[:-1]) for x,y in zip(p,q)]])
    local['ports']=[p for p in local['ports'] if local['main'][p[1]] not in IDS]
    for link in links:
        if link['id'] not in local['main']:
            local['main'].append(link['id'])
        m=local['main'].index(link['id'])
        for side,i in [('from',0),('to',-1)]:
            if 'streetNode' not in link[side]:
                continue
            n=refs[link[side]['streetNode']]
            dm=math.ceil(link['length']*10) if i else 0
            error=round(10*math.dist(local['nodes'][n][:2],[10*x for x in link['points'][i]]))
            assert error<=10
            local['ports'].append([n,m,dm,8,error])
    local['source']['xinjian']=dict(sha256=source,license='ODbL 1.0',url='https://www.openstreetmap.org/copyright')


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--pbf',type=Path)
    args=parser.parse_args()
    if args.pbf:
        collect(args.pbf)
    source=json.loads(SURVEY.read_text())
    ways={int(k):v for k,v in source['ways'].items()}
    links=compile_links(ways)
    files=[ASSETS/name for name in ('city-world/network.json','local-streets/network.json','street-map/street-names.json')]
    city,streets,names=[json.loads(path.read_text()) for path in files]
    city['links']=[l for l in city['links'] if l['id'] not in IDS]+links
    register(streets,links,ways,source['sha256'])
    for l in links:
        names['roads'][l['id']]=l['stages']
        print(l['id'],l['length'],l['underpasses'][0]['covered'])
    for f,obj in zip(files,[city,streets,names]):
        save(f,obj)


if __name__=='__main__':
    main()
