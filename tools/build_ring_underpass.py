"""Register the east Ring underpass after build_xinjian.py.

Refresh the source ways with --pbf shanghai.osm.pbf. Dimensions on the two
boxes use the operator's same-direction two-lane section. For reproduction
without pyosmium only the committed ODbL extract is needed.
"""
import argparse
import hashlib
import json
import math
from itertools import pairwise
from pathlib import Path
from build_xinjian import ASSETS, length, profile, save

SURVEY = ASSETS.parents[1]/'tools/surveys/ring-underpass.json'
SOUTH = 'lujiazui-ring-south'
NORTH = 'lujiazui-ring-north'
WEST = 'lujiazui-ring-dongtai'
SLIP = 'lujiazui-ring-xinjian'
BRANCHES = {
    SOUTH: (71316455, 71316435, 71316432, 71316429),
    NORTH: (71316437, 71316439, 1298040495, 71316453, 166332797, 83429674),
    WEST: (289722808,), SLIP: (49219234,)
}
# Reinstate surface streets omitted where the race map shows the reverse
# carriageway but the local graph has no directed edges for that pavement.
FEEDERS = (1255166877,1192417715,289722805,40784677,1292578237,40784418,666886089)


def collect(pbf):
    import osmium
    wanted = {i for ways in BRANCHES.values() for i in ways} | {40784465, 10211715, *FEEDERS}
    ways = {}
    mx = 111195*math.cos(math.radians(31.226))

    class Survey(osmium.SimpleHandler):
        def way(self, w):
            if w.id not in wanted:
                return
            assert w.tags.get('oneway') == 'yes' and w.tags.get('highway') == 'secondary'
            ways[w.id] = dict(name=w.tags['name'], nodes=[v.ref for v in w.nodes],
                xy=[[round((n.lon-121.496)*mx, 3), round((31.226-n.lat)*111195, 3)] for n in w.nodes],
                lanes=int(w.tags.get('lanes', '0')), covered=w.tags.get('tunnel') == 'yes')

    Survey().apply_file(str(pbf), locations=True)
    assert ways.keys() == wanted
    save(SURVEY, dict(source='© OpenStreetMap contributors, ODbL 1.0',
         url='https://www.openstreetmap.org/copyright', sha256=hashlib.sha256(pbf.read_bytes()).hexdigest(), ways=ways))


def assemble(ways):
    # Preserve the original topology even where the survey chords cross
    # the edge of a neighbour. Intermediate control points follow the gaps
    # in the 2026 imagery between the park, Xinjian and the east frontage.
    for ids in BRANCHES.values():
        for a, b in pairwise(ids):
            assert ways[a]['nodes'][-1] == ways[b]['nodes'][0]
    assert ways[71316432]['nodes'][-1] == ways[289722808]['nodes'][0]
    assert ways[166332797]['nodes'][-1] == ways[49219234]['nodes'][0]
    ways[71316455]['xy'] = [ways[71316455]['xy'][0], [675.37,-1642.9], [683.16,-1630.83],
        [688.51,-1618.17],[694.01,-1606.68],[702.77,-1589.58],[712.52,-1570.84],
        [720.4,-1556.09],[728.27,-1540.28],[736.51,-1521.28],[743.18,-1504.46]]
    ways[71316435]['xy'][0] = ways[71316455]['xy'][-1]
    ways[71316435]['xy'][-1] = [823.8,-1173.45]
    ways[71316432]['xy'] = [[823.8,-1173.45],[824.62,-1148.07],[826.07,-1105.97],[826.89,-1087.49]]
    ways[71316429]['xy'][0] = ways[289722808]['xy'][0] = ways[71316432]['xy'][-1]
    ways[71316437]['xy'] = [ways[71316437]['xy'][0],[646.02,-978.86],[658.93,-984.76],
        [685.96,-992.79],[708.97,-999.61],[736,-1007.64],[752.13,-1012.43],
        [768.26,-1017.29],ways[71316437]['xy'][-1]]
    ways[71316453]['xy'] = [[772.97,-1469.20],[764.52,-1491.05],[757.24,-1510.18],[754.73,-1516.43]]
    ways[1298040495]['xy'][-1] = ways[71316453]['xy'][0]
    ways[166332797]['xy'] = [ways[71316453]['xy'][-1],[749.81,-1528.78],[742.55,-1545.55],
        [733.84,-1563.12],[725.89,-1578.02],[715.45,-1598.09],[705,-1618.7],ways[166332797]['xy'][-1]]
    # The mapped west ramp joins the smoothed Bund course at the beginning
    # of the three-lane turn, beyond the striped gore. The second connector
    # joins the northbound Xinjian road before its descent.
    ways[289722808]['xy'] += [[808.78,-1047.64]]
    ways[49219234]['xy'] = [ways[49219234]['xy'][0],[692.25,-1639.62],[687.7,-1645.04],[684.35,-1650.13]]
    ways[83429674]['xy'][1:2] = [[692.63,-1646.15],[688.19,-1656.15],[683.65,-1666.1]]
    links = []
    def axis(key):
        pts = []
        stations = [0]
        for i in BRANCHES[key]:
            line = ways[i]['xy']
            assert not pts or pts[-1] == line[0]
            pts.extend(line[1:] if pts else line)
            stations.append(round(length(pts),3))
        return pts, stations

    def link(key, name, pts, knots, rows, entry, exit, cover=None, **details):
        total = round(length(pts),3)
        assert knots[-1][0] == total
        title = '陆家嘴环路地道 · '+name
        sections = [[0,'ramp',rows[0][1],rows[0][2]]]
        main = dict(id=key,name=title,points=pts,length=total,sourceWayIds=BRANCHES[key],
            stages=[[0,title]],sections=sections,heights=profile(knots),navigationOneway=True,
            ringUnderpass=details,carriageway=dict(rows=[[s,-w,w,n,0,.21,.21,0] for s,w,n in rows]))
        main.update({'from':entry,'to':exit})
        if cover:
            start,enter,leave,end = cover
            sections.extend([[enter,'tunnel',3.44,2],[leave,'ramp',3.36,2]])
            main['underpasses'] = [dict(start=start,end=end,covered=[enter,leave],clearance=4.5)]
        links.append(main)

    def street(i, k):
        return dict(streetNode=ways[i]['nodes'][k])

    south, (_, a, b, fork, end) = axis(SOUTH)
    link(SOUTH,'往浦城路',south,
        [(0,.08,0),(39,.08,0),(58,-.49,-.055),(a,-5.83,-.032),(a+99,-7.48,0),
         (b-104,-7.68,0),(b,-5.16,.052),(fork-3,-.32,.056),(fork+11,.08,0),(end,.08,0)],
        [(0,3.36,2),(a,3.36,2),(a+44,3.66,2),(b-44,3.66,2),(b,3.31,2),
         (fork,3.51,1),(fork+19,2.08,1),(end,2.08,1)],
        street(71316455,0),street(71316429,-1),(39,a,b,fork+11),fork=fork)
    north, (_, c, merge, d, _, split, finish) = axis(NORTH)
    link(NORTH,'往东城路',north,
        [(0,.45,0),(33,.45,0),(55,-.21,-.055),(c,-5.67,-.04),
         (merge,-7.94,0),(d-110,-7.69,0),(d,-5.29,.051),(d+85,-.46,.056),
         (d+104,.08,0),(finish,.08,0)],
        [(0,3.43,2),(c,3.47,2),(c+50,3.65,2),(d-61,3.65,2),(d,3.32,2),
         (split,3.38,1),(split+15,2.11,1),(finish,2.11,1)],
        street(71316437,0),street(83429674,-1),(33,c,d,d+104),fork=split,renminJoin=merge)
    west, (_, total) = axis(WEST)
    # The west ramp shares the Pucheng exit asphalt up to the striped
    # nose. Fit its climb between that fork and the higher Ring carriageway.
    link(WEST,'往东泰路',west,[(0,-.17,.045),(7,.065,.021),(11,.142,.022),
        (15,.25,.031),(20,.383,.021),(26,.45,0),(total,.45,0)],
        [(0,2.12,1),(total,2.12,1)],dict(route=SOUTH,s=fork),dict(route='bund-lujiazui',s=11309))
    slip, (_, total) = axis(SLIP)
    link(SLIP,'接新建路隧道',slip,[(0,.08,0),(total,.022,-.008)],
        [(0,2.02,1),(total,2.02,1)],dict(route=NORTH,s=split),dict(route='xinjian-hongkou',s=234))
    return links

def register(local, links, ways, source, tile):
    refs = {row[2]:i for i,row in enumerate(local['nodes'])}
    owners = {row[0]:i for i,row in enumerate(local['ways'])}
    for key in FEEDERS:
        way = ways[key]
        ends = []
        for i in [0,-1]:
            node = way['nodes'][i]
            if node not in refs:
                refs[node]=len(local['nodes'])
                local['nodes'].append([*[round(v*10) for v in way['xy'][i]],node])
            ends.append(refs[node])
        if key in owners:
            assert any(e[:3]==ends+[owners[key]] for e in local['edges'])
            continue
        owners[key]=len(local['ways'])
        local['ways'].append([key,local['names'].index(way['name']),5,way['lanes'],0])
        pts=[[round(v*10) for v in p] for p in way['xy']]
        width=max(40,33*way['lanes'])
        local['edges'].append([*ends,owners[key],width,*[y-x for p,q in pairwise(pts[:-1]) for x,y in zip(p,q)]])
    # OSM r16529759. The direct northbound approach has through movement
    # only. The advance right slip lies on a different way.
    turn=[refs[8836021696],owners[666886089],owners[1217052980],2]
    if turn not in local['turns']:
        local['turns'].append(turn)
        local['turns'].sort()
    # Move only the inner approach bends, with both surveyed street nodes
    # held fixed. Apply the same edit to tyre physics and the visual tile.
    for i, shifts in [(40784465,[(0,0),(-1.42,.61),(-1.29,.67),(-1.27,.64),(-1.15,.52),
                                 (-.55,.27),(-.36,.15),(0,0)]),
                       (10211715,[(0,0)]*4+[(.35,0),(.72,0),(.9,0),(.79,0),(.52,0),(.18,0)]+[(0,0)]*4)]:
        path=ways[i]['xy']
        assert len(path)==len(shifts), (i,len(path))
        pts=[[round(10*(v+dv)) for v,dv in zip(p,delta)] for p,delta in zip(path,shifts)]
        edge,=[e for e in local['edges'] if e[2]==owners[i]]
        assert local['nodes'][edge[0]][:2]==pts[0] and local['nodes'][edge[1]][:2]==pts[-1]
        edge[4:]=[y-x for p,q in pairwise(pts[:-1]) for x,y in zip(p,q)]
        row,=[r for r in tile['r'] if r[5]==i]
        row[2]=[[x/10,z/10] for x,z in pts]
    local['ports']=[p for p in local['ports'] if local['main'][p[1]] not in BRANCHES]
    for link in links:
        if link['id'] not in local['main']:
            local['main'].append(link['id'])
        j=local['main'].index(link['id'])
        for label,i in [('from',0),('to',-1)]:
            if 'streetNode' not in link[label]:
                continue
            node=refs[link[label]['streetNode']]
            dm=math.ceil(link['length']*10) if i else 0
            error=round(10*math.dist(local['nodes'][node][:2],[10*x for x in link['points'][i]]))
            assert error<=10
            local['ports'].append([node,j,dm,round(link['heights'][i][1]*100),error])
    local['source']['ringUnderpass']=dict(sha256=source,license='ODbL 1.0',url='https://www.openstreetmap.org/copyright')


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--pbf',type=Path)
    args=parser.parse_args()
    if args.pbf:
        collect(args.pbf)
    source=json.loads(SURVEY.read_text())
    ways={int(k):v for k,v in source['ways'].items()}
    links=assemble(ways)
    files=[ASSETS/name for name in ('city-world/network.json','local-streets/network.json',
                                     'street-map/street-names.json','city-world/tiles/0_-2.json')]
    city,streets,names,tile=[json.loads(path.read_text()) for path in files]
    city['links']=[l for l in city['links'] if l['id'] not in BRANCHES]+links
    register(streets,links,ways,source['sha256'],tile)
    for item in links:
        names['roads'][item['id']]=item['stages']
        print(item['id'],item['length'],item.get('underpasses'),item['ringUnderpass'])
    for f,obj in zip(files,[city,streets,names,tile]):
        save(f,obj)


if __name__=='__main__':
    main()
