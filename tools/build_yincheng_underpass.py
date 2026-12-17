"""Register both Middle Yincheng underpasses after build_ring_underpass.py.

Use --pbf shanghai.osm.pbf for a fresh extract. The normal offline build
reads the checked-in ODbL survey. All levels and cross-sections here are
estimates. Keep the frontage roads in the surface graph on both sides.
"""
import argparse
import hashlib
import json
import math
from itertools import pairwise
from pathlib import Path

from build_xinjian import ASSETS, length, profile, save

SURVEY = ASSETS.parents[1]/'tools/surveys/yincheng-underpass.json'
SOUTH = 'yincheng-south'
NORTH = 'yincheng-north'
WAYS = {SOUTH: (71316421, 71316404, 71316407), NORTH: (71316424, 71316409, 71316426)}


def collect(pbf):
    import osmium
    wanted = set(WAYS[NORTH]+WAYS[SOUTH])
    mx = 111195*math.cos(math.radians(31.226))
    ways = {}

    class Survey(osmium.SimpleHandler):
        def way(self, w):
            if w.id not in wanted:
                return
            assert w.tags.get('oneway') == 'yes' and w.tags['name'] == '银城中路地道'
            ways[w.id] = dict(name=w.tags['name'], nodes=[n.ref for n in w.nodes],
                xy=[[round((n.lon-121.496)*mx, 3), round((31.226-n.lat)*111195, 3)] for n in w.nodes],
                covered=w.tags.get('tunnel') == 'yes')

    Survey().apply_file(str(pbf), locations=True)
    assert ways.keys() == wanted
    save(SURVEY, dict(source='© OpenStreetMap contributors, ODbL 1.0',
        url='https://www.openstreetmap.org/copyright', sha256=hashlib.sha256(pbf.read_bytes()).hexdigest(),
        ways=ways))


def link(ways, key):
    north = key == NORTH
    entry, tube, exitway = [ways[i] for i in WAYS[key]]
    assert tube['covered'] and not entry['covered'] and not exitway['covered']
    for a,b in pairwise((entry,tube,exitway)):
        assert a['nodes'][-1] == b['nodes'][0] and a['xy'][-1] == b['xy'][0]
    # The OSM lines come as close as 6 m to the neighbouring 3-lane
    # carriageway. At each fork use the line between the visible edges of
    # the cut in the 2024/26 orthophotos. Preserve all four street nodes.
    if north:
        approach = [entry['xy'][0],[341.41,-1218.64],[337.95,-1238.52],[334.67,-1259.05],
            [331.51,-1278.22],[328.12,-1298.37],[326.32,-1310.74],[324.56,-1322.54],
            [323.92,-1334.17],[324.11,-1346.62],[324.98,-1359.48]]
        # The east service road is a three-lane carriageway. Ease the
        # cut westward so its raised kerb never enters the innermost lane.
        approach = [[round(x-shift,3),z] for (x,z),shift in zip(approach,
            [0,1.04,1.57,1.47,1.35,1.32,1.31,1.25,1.18,1.12,1.08])]
        leave = [tube['xy'][-1],[364.48,-1579.01],[368.48,-1592.15],[373.82,-1606.23],
            [380.08,-1619.08],[386.76,-1631.32],[394.44,-1642.61],[402.12,-1652.67],
            [412.68,-1664.23],[423.55,-1675.04],[434.91,-1685.56],[449.2,-1697.76],
            exitway['xy'][-1]]
    else:
        approach = entry['xy']
        leave = [[313.55,-1366.93],[312.34,-1355.18],[311.78,-1344.02],[311.58,-1330.11],
            [312.02,-1318.27],*exitway['xy'][5:]]
    inner = [approach[-1],*tube['xy'][1:-1],leave[0]]
    pts = approach+inner[1:]+leave[1:]
    enter = round(length(approach),3)
    exit = round(length(approach+inner[1:]),3)
    total = round(length(pts),3)
    start = 26 if north else 43
    end = round(exit+(116 if north else 119),3)
    bottom = round((enter+exit)/2,3)
    vertical = profile([(0,.08,0),(start,.08,0),(start+22,-.517,-.053),
        (enter,-5.89,-.031),(bottom,-7.66,0),(exit,-5.42,.041),
        (end-20,-.45,.053),(end,.08,0),(total,.08,0)])
    half = [(0,3.43,2),(enter,3.46,2),(enter+39,3.64,2),
            (exit-38,3.64,2),(exit,3.46,2),(end,3.43,2)]
    if not north:
        half += [(total-22,4.76,3)]
    half.append((total,*half[-1][1:]))
    title = '银城中路地道 · '+('往陆家嘴环路' if north else '往花园石桥路')
    road = dict(id=key,name=title,length=total,points=pts,sourceWayIds=WAYS[key],
        stages=[[0,title]],navigationOneway=True,heights=vertical,
        sections=[[0,'ramp',3.43,2],[enter,'tunnel',3.46,2],[exit,'ramp',3.46,2]],
        # Pedestrians use the surface streets, not the ramp dividers.
        carriageway=dict(rows=[[s,-w,w,n,0,.21,.21,0] for s,w,n in half],
                         walkWidths=[[[0,0],[total,0]] for _ in range(2)]),
        yinchengUnderpass=True,underpasses=[dict(start=start,end=end,covered=[enter,exit],clearance=4.5)])
    road.update({'from':dict(streetNode=entry['nodes'][0]),'to':dict(streetNode=exitway['nodes'][-1])})
    return road


def plant(path, routes):
    """Canopy peaks from WRI/Meta CHMv2 tile 1321211021 (CC BY 4.0)."""
    import rasterio
    from shapely import LineString, Polygon, union_all
    from build_zhiyang_canopy import sample_area

    tiles = json.loads((ASSETS/'city-world/tiles/0_-2.json').read_text())
    green = json.loads((SURVEY.parent/'lujiazui-green.json').read_text())
    previous = tiles['t'] + green['trees']
    for survey in ('ring-approach-crowns', 'tower-groves', 'passage-groves',
                   'xinjian-crowns', 'century-crowns'):
        previous.extend(json.loads((SURVEY.parent/(survey+'.json')).read_text()))
    plots = union_all([
        Polygon([(319,-1539),(329,-1608),(398,-1698),(456,-1698),
                 (387,-1580),(369,-1522),(334,-1520)]),
        Polygon([(289,-1376),(345,-1376),(360,-1303),(348,-1242),(307,-1242)])
    ])
    # Exclude the new alignments in place of the four superseded flat
    # approaches. Reserve the surface streets and park paths independently.
    removed = set(WAYS[NORTH]+WAYS[SOUTH])
    gaps = [LineString(road['points']).buffer(4.27) for road in routes]
    gaps.extend(Polygon(r,h).buffer(3) for _,r,_,_,h,*_ in tiles['b'])
    gaps.extend(LineString(line).buffer(w/2+1.15)
                for _,w,line,layer,kind,way,*_ in tiles['r'] if layer>=0 and way not in removed)
    gaps.extend(LineString(line).buffer(2.4) for _,line in green['paths'].values())
    with rasterio.open(path) as ds:
        rows = sample_area(ds, plots.difference(union_all(gaps)), previous)
    save(SURVEY.parent/'yincheng-median-crowns.json', rows)
    print(len(rows), 'additional crowns')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--pbf',type=Path)
    parser.add_argument('--canopy',type=Path)
    args = parser.parse_args()
    if args.pbf:
        collect(args.pbf)
    raw = json.loads(SURVEY.read_text())
    ways = {int(k):v for k,v in raw['ways'].items()}
    paths = [ASSETS/k for k in ('city-world/network.json','local-streets/network.json','street-map/street-names.json')]
    city,g,names = [json.loads(p.read_text()) for p in paths]
    refs = {row[2]:i for i,row in enumerate(g['nodes'])}
    city['links'] = [l for l in city['links'] if l['id'] not in WAYS]
    g['ports'] = [p for p in g['ports'] if g['main'][p[1]] not in WAYS]
    for key in WAYS:
        route = link(ways,key)
        city['links'].append(route)
        names['roads'][key] = route['stages']
        if key not in g['main']:
            g['main'].append(key)
        for side,i in [('from',0),('to',-1)]:
            node = refs[route[side]['streetNode']]
            error = round(10*math.dist(g['nodes'][node][:2],[10*v for v in route['points'][i]]))
            assert error<=8
            g['ports'].append([node,g['main'].index(key),math.ceil(route['length']*10) if i else 0,8,error])
        print(key,route['length'],route['underpasses'][0])
    g['source']['yinchengUnderpass'] = dict(sha256=raw['sha256'],license='ODbL 1.0',url=raw['url'])
    if args.canopy:
        plant(args.canopy, [r for r in city['links'] if r['id'] in WAYS])
    for path,data in zip(paths,[city,g,names]):
        save(path,data)


if __name__ == '__main__':
    main()
