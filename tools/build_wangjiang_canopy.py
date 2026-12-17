"""WRI / Meta CHMv2 canopy estimates for the bankside lawns at Wangjiang 5.

Use the same tile and geographic frame as build_taigong_canopy.py. Cull
crowns along the new paths on both survey layers, including the existing
ferry trees. Keep each tree in a single streaming group.
"""
import argparse
import json
import subprocess
from pathlib import Path
import rasterio
from shapely import LineString, Point, Polygon, union_all
from build_zhiyang_canopy import SURVEY, sample_area
from build_taigong_canopy import crowns


def resurvey(ds):
    root = Path(__file__).resolve().parents[1]
    roads = json.loads((root/'dist/assets/city-world/tiles/0_-3.json').read_text())
    data = json.loads(subprocess.check_output(['node','--input-type=module','-e',
        """import {station as p,ridePath,jogPath,bankPath,stationWalk,gardenRooms} from './src/river-culture-sites.js';
        console.log(JSON.stringify({outer:p.rect(-135,-25,30,34),rooms:[p.rect(-3,-5,19,13),...gardenRooms],
            paths:[ridePath,jogPath,bankPath,stationWalk,p.path([[-32,-24],[-7,1],[0,1]]),p.path([[16.5,2],[30.3,3.2],[47.7,-24.4]])]}))"""],cwd=root))
    clear = [LineString(r).buffer(3.05 if i < 3 else 2.1) for i,r in enumerate(data['paths'])]
    clear.extend(Polygon(r).buffer(1.25) for r in data['rooms'])
    clear.extend(LineString(r).buffer(w/2+1.55) for _,w,r,l,*_ in roads['r'] if l>=0)
    clear.extend(Polygon(r).buffer(1.4) for _,r,*_ in roads['b'])
    gaps = union_all(clear)
    area = Polygon(data['outer'])
    near = []
    east = []
    for tree in crowns(ds):
        x,z,*_ = tree
        if area.buffer(12).contains(Point(x,z)) and gaps.contains(Point(x,z)):
            continue
        (near if area.contains(Point(x,z)) else east).append(tree)
    near.extend(sample_area(ds, area.difference(gaps), roads['t'] + near + east))
    # The height grid has a long low/empty patch under the trees along
    # Binjiang Avenue. Pick individual centres in the 2026 imagery there,
    # and estimate heights from the same planting row to the east.
    groups = [(8.4, [(261,-2126),(274,-2126),(283,-2126),(291,-2132),(298,-2136),(308,-2136),
                     (318,-2140),(328,-2144),(337,-2146),(346,-2150),(355,-2150),(363,-2155)]),
              (6.7, [(251,-2127),(267,-2121),(281,-2134),(296,-2141),(305,-2144),(312,-2147),
                     (321,-2150),(328,-2152),(338,-2156),(346,-2159),(354,-2160),(362,-2163)]),
              (8.1, [(337,-2165),(342,-2171),(346,-2176),(339,-2177),(338,-2183),(342,-2189),
                     (321,-2183),(310,-2180),(304,-2180),(297,-2172),(292,-2168),(282,-2163),
                     (278,-2157),(261,-2165),(251,-2160),(240,-2154),(342,-2184),(331,-2179)])]
    for h,centres in groups:
        for x,z in centres:
            if gaps.contains(Point(x,z)) or any((x-u)**2+(z-v)**2<23 for u,v,*_ in near+east):
                continue
            near.append([x,z,round(h+((x-z)%5)*.38,1),round(h*.89,1)])
    return sorted(near),east


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('raster')
    with rasterio.open(cli.parse_args().raster) as ds:
        west,east=resurvey(ds)
    assert west and east
    for name,rows in [('wangjiang',west),('taigong',east)]:
        (SURVEY/(name+'-crowns.json')).write_text(json.dumps(rows,separators=(',',':'))+'\n')
        print(name,len(rows))
