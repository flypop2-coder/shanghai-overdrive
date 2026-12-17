"""CHMv2 crowns around the east junction of Yincheng and the ring (tile 1321211021)."""
import argparse
import json
import subprocess
import rasterio
from shapely import LineString, Polygon, Point, union_all
from build_zhiyang_canopy import BASE, SURVEY, sample_area


def extract(ds):
    layout = json.loads(subprocess.check_output(['node','--input-type=module','-e', """
        import {one,hang,jade,eastPaths,backDrive,parkingArc,driveLoop,roundCourt} from './src/yincheng-site.js';
        const bounds=[one.path([[-72,-65],[-34,-19],[-10,7],[12,7],[65,-40],[2,-127],[-32,-129]]),
          hang.path([[-40,-6],[-19,13],[74,15],[74,-71],[-45,-71]]),
          jade.path([[-6,17],[60,10],[66,-71],[10,-74],[-16,-27]])];
        console.log(JSON.stringify({bounds,walks:eastPaths,lanes:[backDrive,parkingArc,driveLoop],roundCourt,
          exclude:[one.rect(-23,-20,22,15),hang.rect(-1,-12,24,19),hang.rect(55,-62,87,12),
           jade.rect(-2,-1,43,12),hang.rect(-23,-20,2,8)]}));
        """], cwd=BASE.parent))
    clipped=union_all([Polygon(loop) for loop in layout['bounds']])
    gaps=[Polygon(p) for p in layout['exclude']]
    gaps.extend(LineString(p).buffer(2.15) for p in layout['walks'])
    gaps.extend(LineString(p).buffer(4.1) for p in layout['lanes'])
    gaps.append(Point(*layout['roundCourt']).buffer(7.9))
    trees=[]
    for key in ('0_-2','0_-3'):
        tile=json.loads((BASE.parent/f'dist/assets/city-world/tiles/{key}.json').read_text())
        gaps.extend(Polygon(r).buffer(2.2) for _,r,*_ in tile['b'])
        gaps.extend(LineString(r).buffer(w/2+1.25) for _,w,r,l,*_ in tile['r'] if l>=0)
        trees.extend(tile['t'])
    return sorted(sample_area(ds,clipped.difference(union_all(gaps)),trees))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('canopy')
    with rasterio.open(parser.parse_args().canopy) as data:
        crowns=extract(data)
    (SURVEY/'yincheng-crowns.json').write_text(json.dumps(crowns,separators=(',',':'))+'\n')
    print(len(crowns))

