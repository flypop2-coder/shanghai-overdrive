"""Register Renmin Road's two tubes and four one-way links.

Run after build_ring_underpass.py. Use --pbf shanghai.osm.pbf to refresh
the ODbL subset. The normal build uses just the local survey. Only street
and merge points are topology anchors. Projected portal locations, vertical
profiles and widths between anchors are estimates, in game metres.
"""
import argparse
import hashlib
import json
import math
import subprocess
from itertools import pairwise
from pathlib import Path
from build_xinjian import ASSETS, length, profile, save

SURVEY = ASSETS.parents[1]/'tools/surveys/renmin-ways.json'
EAST = 'renmin-pudong'
WEST = 'renmin-puxi'
H_IN = 'renmin-henan-in'
H_OUT = 'renmin-henan-out'
P_OUT = 'renmin-pucheng'
RING = 'renmin-ring'
BRANCHES = {
    EAST: (71310791,1123874584,49224800,178492984,178492989,1292578238,71316462),
    WEST: (71316465,49224795,178493001,178492993,1123874577,71310798),
    H_IN: (71310758,71310760), H_OUT: (71310803,71310746),
    P_OUT: (1298040500,71316469,71316443), RING: (71316450,),
}
SURFACE = (71310752,1064398308,49224804,40784677,1255166896,10211697)
CREDIT = 'https://www.openstreetmap.org/copyright'


def collect(pbf):
    import osmium
    wanted = {v for line in BRANCHES.values() for v in line} | set(SURFACE)
    ways = {}
    mx = 111195*math.cos(math.radians(31.226))

    class Extract(osmium.SimpleHandler):
        def way(self, w):
            if w.id not in wanted:
                return
            assert w.tags.get('oneway') == 'yes'
            assert w.tags['highway'] in ('secondary','secondary_link')
            ways[w.id] = dict(name=w.tags['name'], nodes=[n.ref for n in w.nodes],
                xy=[[round((n.lon-121.496)*mx,3),round((31.226-n.lat)*111195,3)] for n in w.nodes],
                lanes=int(w.tags.get('lanes','0')), covered=w.tags.get('tunnel')=='yes')
    Extract().apply_file(str(pbf),locations=True)
    assert ways.keys()==wanted,wanted-ways.keys()
    save(SURVEY,dict(source='© OpenStreetMap contributors, ODbL 1.0',url=CREDIT,
                     sha256=hashlib.sha256(pbf.read_bytes()).hexdigest(),ways=ways))


def frame(x,z,dx,dz):
    size=math.hypot(dx,dz)
    u,v=dx/size,dz/size
    def xy(s,d):
        return [round(x+s*u-d*v,3),round(z+s*v+d*u,3)]
    return xy


# Measured on 2025/26 SHYX along the four trench axes. The centre of the
# westbound Pudong ramp shifts almost a full lane from the raw OSM chord.
dongchang=frame(695,-805,1,-.31)
pucheng=frame(896,-947,-.393,-.919)
henan=frame(-1240,-547,1,-.23)
fujian=frame(-1468,-452,1,-.44)


def assemble(ways):
    for ids in BRANCHES.values():
        for a,b in pairwise(ids):
            assert ways[a]['nodes'][-1]==ways[b]['nodes'][0]
    for a,b in ((71310760,49224800),(178492993,71310803),
                (178492989,1298040500),(1298040500,71316450)):
        assert ways[a]['nodes'][-1]==ways[b]['nodes'][0]
    assert ways[71316450]['nodes'][-1]==848698028
    paths={i:w['xy'] for i,w in ways.items()}

    def replace(k,at,stations,keep_start=True,keep_end=True):
        old=paths[k]
        paths[k]=(old[:1] if keep_start else [])+[at(*p) for p in stations]+(old[-1:] if keep_end else [])

    # A narrow public road runs along each outside wall. Keep all junction
    # nodes and begin the descent only after the painted traffic islands.
    replace(71316465,dongchang,[(178,-12.36),(163,-9.57),(148,-9.36),(119,-9.27),
        (91,-8.95),(64,-8.99),(38,-8.87),(12.56,-9.04)],keep_end=False)
    replace(71316462,dongchang,[(12.56,.89),(37,.66),(75,.61),(115,.25),(145,-.52),
        (162,-1.12),(174,-1.4),(186,-.83)],keep_start=False)
    paths[49224795]=[paths[71316465][-1],dongchang(-18,-8.91),dongchang(-46,-8.57),
                      dongchang(-85,-10.77),*paths[49224795][2:]]
    paths[1292578238]=[paths[1292578238][0],dongchang(-74,1.48),
                        dongchang(-38,.62),dongchang(-9,.79),paths[71316462][0]]
    # The ramp rising to Pucheng runs between the southbound and
    # northbound surface streets. A second arc remains underground.
    replace(71316443,pucheng,[(2.98,-.18),(18,-.01),(32,-.56),(48,-1.4),(61,-2.27),
        (72,-3.24),(80,-3.74),(88,-1.67)],keep_start=False)
    paths[71316469]=[paths[71316469][0],[713.45,-784.06],[765.71,-796.5],
        [813.92,-809.96],[830.7,-816.24],[847.15,-824.8],[859.14,-833.91],
        [870.61,-845.48],[880.71,-859.11],[888.14,-873.91],[894.34,-891.02],
        [897.48,-907.76],[897.65,-922.24],[896.52,-937.25],paths[71316443][0]]
    # Join the Ring running north, on a tangent at the existing box.
    paths[71316450]=[paths[71316450][0],[724.07,-793.46],[772.7,-807.57],
        [809.73,-818.53],[826.87,-824.63],[842.66,-832.8],[854.19,-841.25],
        [864.5,-851.48],[873.71,-864.06],[880.8,-877.97],[886.05,-894.76],
        [888.16,-909.14],[887.91,-924.91],[885.02,-940.86],
        [878.9,-958.31],[857.2,-1007.91],[849.43,-1027.16],
        [843.98,-1043.82],[840.61,-1059.8],[839.1,-1073.4],paths[71316450][-1]]

    # Henan South Road's ramps lie outside the main pair. The western
    # pair continues beneath the large surface intersection to Fujian.
    replace(71310746,henan,[(201.1,-16.01),(178,-17.29),(148,-18.51),(120,-18.88),
        (101,-18.61),(76,-17.45),(55,-16.18),(33,-15.1),(16,-14.15),(3,-13.74)],keep_start=False)
    replace(71310758,henan,[(19,10.81),(42,11.3),(61,11.61),(92,11.76),
        (131,11.77),(162,12.33),(184.44,12.92)],keep_end=False)
    paths[71310803]=[paths[71310803][0],[-960.21,-616.52],[-985.4,-617.32],
                      [-1008.87,-615.95],[-1029.41,-612.84],paths[71310746][0]]
    paths[71310760]=[paths[71310758][-1],[-1036.8,-581.59],
                      [-1014.24,-591.02],[-998.5,-599.19],paths[49224800][0]]
    replace(71310791,fujian,[(-81,23.3),(-64,15.86),(-42,8.96),(-21,5.17),(-5,3.13),
        (17,2.17),(47,2.06),(91,2.16),(140.56,2.39)],keep_end=False)
    replace(71310798,fujian,[(140.56,-6.47),(105,-6.48),(67,-6.35),(28,-6.2),
        (6,-5.32),(-12,-4.62),(-38,-3.43)],keep_start=False)
    # Four carriageways share the width of People's Road. The original
    # underground traces overlap the westbound exit as it climbs. Fit the
    # main boxes BETWEEN the exit and entry, tangent to the western portal.
    paths[1123874584]=[paths[71310791][-1],[-1305.76,-518.11],[-1273.57,-532.75],
        henan(-5,-2.15),henan(28,-2.16),henan(109,-2.21),henan(155,-1.61),
        henan(191,-.37),henan(224,.21),henan(244,1.02),paths[49224800][0]]
    paths[1123874577]=[paths[1123874577][0],henan(283,-2.93),henan(254,-6.18),
        henan(227,-7.96),henan(195,-8.77),henan(154,-10.09),henan(88,-11.03),
        henan(41,-11.13),henan(-4,-11.27),henan(-33,-10.93),
        [-1308.86,-526.74],paths[71310798][0]]

    # Keep the round shields clear of each other. Chord spacing is smallest
    # near either cut and cover box. Ease the two bores apart symmetrically.
    separate_bores(paths)
    links=[]

    def axis(key):
        pts=[]
        stations=[0]
        for k in BRANCHES[key]:
            path=paths[k]
            assert not pts or pts[-1]==path[0],(key,k)
            pts.extend(path[1:] if pts else path)
            stations.append(round(length(pts),3))
        return pts,stations

    def street(k,i):
        return dict(streetNode=ways[k]['nodes'][i])

    def main(key,s):
        return dict(route=key,s=s)

    def add(key,name,pts,knots,rows,cover,entry,exit,**details):
        total=round(length(pts),3)
        start,roof,leave,end=cover
        assert knots[-1][0]==total and rows[-1][0]==total
        assert 0<=start<=roof<leave<=end<=total
        title='人民路隧道 · '+name
        heights=profile(knots)
        limit=max(abs((t-y)/(b-a)) for (a,y),(b,t) in pairwise(heights))
        assert limit<.067,(key,limit)
        sections=[]
        if roof>0:
            sections.append([0,'ramp',rows[0][1],rows[0][2]])
        sections.append([roof,'tunnel',rows[1][1],rows[1][2]])
        if leave<total:
            sections.append([leave,'ramp',rows[-1][1],rows[-1][2]])
        link=dict(id=key,name=title,points=pts,length=total,sourceWayIds=BRANCHES[key],
                  stages=[[0,title]],sections=sections,heights=heights,navigationOneway=True,
                  underpasses=[dict(start=start,end=end,covered=[roof,leave],clearance=4.5)],
                  renmin=details,carriageway=dict(rows=[[s,-w,w,n,0,.21,.21,0] for s,w,n in rows]))
        link.update({'from':entry,'to':exit})
        links.append(link)

    east,(_,a,merge,_,_,fork,b,end)=axis(EAST)
    add(EAST,'福建南路往东昌路',east,
        [(0,.08,0),(104,.08,0),(124,-.44,-.052),(a,-6.44,-.035),(a+94,-8.27,0),
         (merge-64,-8.36,0),(merge,-8.36,0),(merge+96,-10.99,-.046),
         (merge+497,-28.86,-.031),(merge+804,-32.71,0),(merge+975,-32.28,.01),
         (fork-202,-21.22,.041),(fork,-11.38,.048),(b,-5.62,.04),
         (end-76,-.38,.052),(end-59,.08,0),(end,.08,0)],
        [(0,3.51,2),(119,3.33,2),(a,3.33,2),(merge-30,3.62,2),(merge+50,3.76,2),
         (fork-50,3.76,2),(b,3.63,2),(end-65,3.63,2),(end,3.51,2)],
        (104,a,b,end-59),street(71310791,0),street(71316462,-1),
        shield=[merge+109,fork-68],merge=merge,fork=fork)
    west,(_,c,_,_,branch,d,total)=axis(WEST)
    add(WEST,'东昌路往福建南路',west,
        [(0,.08,0),(41,.08,0),(60,-.45,-.052),(c,-5.64,-.038),(c+172,-13.87,-.047),
         (c+476,-27.3,-.037),(c+690,-32.52,0),(c+850,-32.41,.007),
         (branch-483,-28.03,.027),(branch-91,-10.42,.043),(branch,-8.32,0),
         (d-149,-8.32,0),(d,-6.53,.033),(total-80,-.30,.051),(total-58,.45,0),
         (total,.45,0)],
        [(0,3.51,2),(c,3.68,2),(c+95,3.76,2),(branch,3.76,2),
         (branch+64,3.62,2),(d,3.58,2),(total,3.54,2)],
        (41,c,d,total-58),street(71316465,0),main('huaihai-east',1098.21),
        shield=[c+68,branch-101],fork=branch)
    ent,(_,k,l)=axis(H_IN)
    add(H_IN,'河南南路进口',ent,
        [(0,.08,0),(46,.08,0),(63,-.36,-.05),(k,-6.21,-.043),(l-25,-8.36,0),(l,-8.36,0)],
        [(0,3.31,2),(51,2.36,1),(k,2.34,1),(l,2.29,1)],
        (46,k,l,l),street(71310758,0),main(EAST,merge),merge=merge)
    out,(_,k,l)=axis(H_OUT)
    outlet=round(l-94,3)
    add(H_OUT,'河南南路出口',out,
        [(0,-8.32,0),(43,-8.32,0),(k,-6.14,.049),(l-105,-.34,.055),
         (l-89,.08,0),(l,.08,0)],
        [(0,2.28,1),(44,2.42,1),(67,3.39,2),(k,3.4,2),(l,3.37,2)],
        (0,0,k,outlet),main(WEST,branch),street(71310746,-1),fork=branch)
    spur,(_,split,k,l)=axis(P_OUT)
    add(P_OUT,'浦城路出口',spur,
        [(0,-11.38,.048),(46,-9.21,.045),(66,-8.81,0),(split,-8.95,0),(k-123,-8.96,0),
         (k-55,-7.69,.029),(k,-4.97,.061),(l-26,-.48,.06),(l-16,.08,0),(l,.08,0)],
        [(0,3.51,2),(split,3.54,2),(split+34,2.37,1),(k,2.41,1),(l,2.32,1)],
        (0,0,k,l-20),main(EAST,fork),street(71316443,-1),fork=split)
    ring,(_,l)=axis(RING)
    add(RING,'接陆家嘴环路地道',ring,
        [(0,-8.95,0),(l*.42,-9.41,0),(l-86,-7.94,0),(l-24,-7.801,-.004),(l,-7.94,0)],
        [(0,2.33,1),(l,2.33,1)],(0,0,l,l),
        main(P_OUT,split),main('lujiazui-ring-north',248.193),merge=248.193)
    return links


def separate_bores(paths):
    """Use adjacent surveyed traces to resolve small buried plan conflicts."""
    from shapely.geometry import LineString
    left=(49224795,178493001,178492993)
    right=(49224800,178492984,178492989)
    def axis(ids):
        return LineString([pt for i in ids for pt in paths[i]])
    guides=[axis(left),axis(right)]
    for k,ids in enumerate((left,right)):
        guide=guides[k]
        opposite=guides[1-k]
        offset=0
        for i in ids:
            part=LineString(paths[i])
            result=[]
            n=math.ceil(part.length/12)
            for q in range(n+1):
                loc=part.length*q/n
                s=offset+loc
                p=part.interpolate(loc)
                near=opposite.interpolate(opposite.project(p))
                dist=p.distance(near)
                ease=min(1,s/95,(guide.length-s)/95)
                amplitude=max(0,15.65-dist)*ease*.5/max(dist,.01)
                result.append([round(v+amplitude*(v-w),3)
                               for v,w in zip(p.coords[0],near.coords[0])])
            paths[i]=result
            offset+=part.length


def fit_surface(ways,streets):
    """Keep the two through lanes distinct from the adjacent exit.

    The generic width for way 71310752 included the ramp. The same
    decimetre polyline has to reach physics and both visual map tiles.
    Only its intermediate vertices move. In particular the Henan South
    junction and the node at the far end of the merge are fixed.
    """
    key=71310752
    path=[ways[key]['xy'][0],henan(251,-4.34),henan(211,-6.51),
          henan(165,-7.18),henan(113,-8.18),henan(80,-8.49),henan(48,-8.62),
          henan(29,-9.16),henan(12,-10.73),ways[key]['xy'][-1]]
    xy=[[round(v*10) for v in p] for p in path]
    owner,=[i for i,w in enumerate(streets['ways']) if w[0]==key]
    street,=[e for e in streets['edges'] if e[2]==owner]
    assert streets['nodes'][street[0]][:2]==xy[0] and streets['nodes'][street[1]][:2]==xy[-1]
    street[3:]=[73,*[v-u for a,b in pairwise(xy[:-1]) for u,v in zip(a,b)]]
    streets['ways'][owner][3]=2
    # Full width of the short, four-lane eastbound throat after the merge.
    exit_row,=[i for i,w in enumerate(streets['ways']) if w[0]==1123874583]
    turn,=[e for e in streets['edges'] if e[2]==exit_row]
    streets['ways'][exit_row][3]=4
    turn[3]=136
    restore_edges(streets)


def restore_edges(streets):
    # A simplified chord leaves up to half a metre of unsupported tyres
    # along the Pucheng exit. Keep every intermediate edge point on both
    # sides of the tile seam and in the marking survey.
    from shapely.geometry import LineString,box
    keys={71310752,40784677,40784417,49224804,1064398307,1064398308}
    links={k:{} for k in keys}
    for a,b,i,w,*ds in streets['edges']:
        k=streets['ways'][i][0]
        if k not in keys:
            continue
        assert a not in links[k]
        line=[streets['nodes'][a][:2]]
        for u,v in zip(ds[::2],ds[1::2]):
            x,z=line[-1]
            line.append([x+u,z+v])
        links[k][a]=(b,line)
    file=SURVEY.with_name('district-junction-index.json')
    survey=json.loads(file.read_text())
    paths={}
    for k,edges in links.items():
        start,=edges.keys()-{b for b,line in edges.values()}
        poly=[]
        while start in edges:
            start,points=edges.pop(start)
            poly.extend(points)
        assert not edges
        poly.append(streets['nodes'][start][:2])
        row=survey['roads'][str(k)]
        assert row[0][:2]==poly[0]
        row[0]=poly[0]+[v-u for a,b in pairwise(poly) for u,v in zip(a,b)]
        paths[k]=LineString(poly)
    save(file,survey)
    for i,j in ((0,-1),(0,-2),(-1,-1),(-2,-1)):
        file=ASSETS/f'city-world/tiles/{i}_{j}.json'
        tile=json.loads(file.read_text())
        for row in tile['r']:
            k=row[5]
            if k==1123874583:
                row[1]=13.6
            if k not in paths:
                continue
            strip=paths[k].intersection(box(i*10240,j*10240,(i+1)*10240,(j+1)*10240))
            assert strip.geom_type=='LineString'
            if k==71310752:
                row[1]=7.3
            row[2]=[[round(x/10,1),round(z/10,1)] for x,z in strip.coords]
        save(file,tile)


def write(source):
    ways={int(k):v for k,v in source['ways'].items()}
    links=assemble(ways)
    paths=[ASSETS/n for n in ('city-world/network.json','local-streets/network.json',
                              'street-map/street-names.json')]
    city,streets,names=[json.loads(f.read_text()) for f in paths]
    city['links']=[v for v in city['links'] if v['id'] not in BRANCHES]+links
    streets['ports']=[p for p in streets['ports'] if streets['main'][p[1]] not in BRANCHES]
    by_node={p[2]:i for i,p in enumerate(streets['nodes'])}
    for item in links:
        key=item['id']
        if key not in streets['main']:
            streets['main'].append(key)
        j=streets['main'].index(key)
        for label,i in [('from',0),('to',-1)]:
            node=item[label].get('streetNode')
            if not node:
                continue
            idx=by_node[node]
            gap=math.dist(streets['nodes'][idx][:2],[a*10 for a in item['points'][i]])
            assert gap<1,(node,gap)
            dm=math.ceil(item['length']*10) if i else 0
            streets['ports'].append([idx,j,dm,round(item['heights'][i][1]*100),round(gap*10)])
        names['roads'][key]=item['stages']
        print(key,item['length'],item['underpasses'][0],item['renmin'])
    streets['source']['renmin']=dict(sha256=source['sha256'],license='ODbL 1.0',url=CREDIT)
    fit_surface(ways,streets)
    for p,data in zip(paths,[city,streets,names]):
        save(p,data)
    # Intersect the same continuous splines and edge widths used at runtime.
    subprocess.run(['node',str(SURVEY.parents[1]/'build_renmin_joins.mjs')],check=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pbf',type=Path)
    args=parser.parse_args()
    if args.pbf:
        collect(args.pbf)
    write(json.loads(SURVEY.read_text()))
