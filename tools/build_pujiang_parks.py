"""Rebuild central green and cruise terminal paths and estimated canopy samples.

Pass WRI / Meta CHMv2 tile 1321211021.tif. OSM-derived metric coordinates
are taken directly from the game tiles to keep shore and walking masks aligned.
"""
import argparse
import json
from pathlib import Path

import rasterio
from shapely import LineString, Point, Polygon, union_all
from build_zhiyang_canopy import SURVEY, sample_area

assets = Path(__file__).resolve().parents[1]/'dist/assets'


def write(name, data):
    (SURVEY/(name+'.json')).write_text(json.dumps(data, separators=(',', ':'))+'\n')


def tile(key):
    return json.loads((assets/f'city-world/tiles/{key}.json').read_text())


def green(ds):
    streets = json.loads((assets/'shanghai/districts.json').read_text())['streets']
    sites = {i: s for _, s, _, i, *_ in streets['areas']}
    widths = {40779571:2,40779578:5.1,40779580:2.8,40779586:3.7,40779597:2.8,40779598:3,
              40779599:2,40779600:2,40779673:2.9,144724513:3,144724520:2.6,144724522:4,
              166544772:3.6,166545280:4,188703980:3.3,188703982:2,188703984:2.8,
              307118707:2.35,1467947083:2.6,1467947087:3.2}
    paths = {i:[widths[i],s] for _,s,_,_,i,*_ in streets['lines'] if i in widths}
    assert paths.keys() == widths.keys()
    # Two intermediate points in the source survey are absent from the simplified tile.
    paths[144724520][1] += [[468.8,-1552.8],[482.2,-1572.8]]
    # 4470914092 is the lift entrance. Route around the shaft's north wall.
    paths[144724513][1][3:4] = [[387.9,-1507.6],[390,-1506.7],[390,-1510.6],
                              [392,-1511.5],[396,-1511.7]]
    # The last shared node with 166332796 is on the overhead span. Stop at
    # the ground sidewalk and take the adjoining stair to reach the deck.
    paths[144724522][1].pop()
    plazas = {i:sites[i] for i in [40779655,144724514,167049142,167049143]}
    t = tile('0_-2')
    lake = next(r for r,h in t['w'] if r[0]==[502.6,-1571.6])
    structures = {i:r for _,r,_,_,_,i,*_ in t['b'] if i in
                  [165168178,165168179,165168180,166544770,166545281,167049144]}
    park = Polygon(sites[40779542])
    gaps = [Polygon(lake).buffer(1.45), Point(565,-1539).buffer(18)]
    # Yincheng Middle Road follows the western edge. Overhanging crowns
    # on this side can have their peak as much as four metres over the kerb.
    gaps.append(LineString(sites[40779542][-1:]+sites[40779542][:5]).buffer(4.12))
    gaps += [Polygon(s).buffer(1.8) for s in [*plazas.values(),*structures.values()]]
    gaps += [LineString(s).buffer(w/2+1.12) for w,s in paths.values()]
    gaps += [LineString([[609.5,-1456.2],[614.4,-1448.3]]).buffer(3)]
    trees = sample_area(ds, park.buffer(-1.3).difference(union_all(gaps)), t['t'])
    print('green',park.area,'lake',Polygon(lake).area,'trees',len(trees))
    assert trees
    write('lujiazui-green',dict(park=sites[40779542],lake=lake,structures=structures,
                               plazas=plazas,paths=paths,trees=trees))


def wharf(ds):
    west, east = tile('-1_-3'), tile('0_-3')
    outline = next(r for _,r,_,_,_,i,*_ in west['b'] if i==656626143)
    runner = [[-179.5,-2521.1],[-143.1,-2538.2],[-14.2,-2600.3],[-5.6,-2604.5],
              [-.1,-2610.3],[2.2,-2612.75],[9.2,-2616.1]]
    links = [[[-202.9,-2582.6],[-189,-2589],[-159,-2599],[-143,-2607],[-135,-2616],[-133,-2629],[-133,-2642],[-127,-2657]],
             [[-122.3,-2548.2],[-130,-2565],[-140,-2575],[-152,-2591],[-159,-2599]],
             [[-188.8,-2516.7],[-193,-2524.7],[-197,-2532],[-195,-2547],[-200.5,-2555.1],[-193,-2572],[-189,-2589]],
             [[-142,-2538.7],[-146,-2547],[-146.4,-2559],[-151,-2578],[-164,-2588],[-177,-2580],[-185,-2573],[-193,-2572],[-200.5,-2555.1]],
             [[-44,-2624],[-74,-2624],[-100,-2629],[-133,-2642]],
             [[-108,-2632],[-100,-2645],[-96,-2651],[-91,-2655]]]
    park = Polygon([[-193,-2516],[-193,-2582],[-167,-2609],[-163,-2659],[-122,-2678],
                    [-109,-2635],[-82,-2630],[-38,-2632],[-8,-2653],[14,-2679],
                    [21,-2679],[21,-2624],[-14,-2602],[-143,-2537]])
    gaps = [Polygon(outline).buffer(2.4),LineString(runner).buffer(3.4),
            LineString([[-190,-2536],[-152,-2555]]).buffer(11.4)]
    gaps += [LineString(s).buffer(3.4) for s in links]
    gaps += [Polygon(s).buffer(2) for t in [east,west] for _,s,*_ in t['b']]
    old = [p for p in json.loads((SURVEY/'north-bund-canopy.json').read_text())['crowns'] if p[0]< -176]
    trees = sample_area(ds,park.difference(union_all(gaps)),west['t']+east['t']+old)
    print('wharf',len(trees))
    assert trees
    write('matrix-quay',dict(outline=outline,runner=runner,links=links,trees=trees))


if __name__ == '__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('raster')
    with rasterio.open(cli.parse_args().raster) as ds:
        green(ds)
        wharf(ds)
