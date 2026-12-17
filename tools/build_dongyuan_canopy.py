"""WRI/Meta CHMv2 tree centres in the Dongyuan–Yincheng block, tile 1321211021."""
import argparse
import json
import subprocess
import rasterio
from shapely import LineString, Polygon, union_all
from build_zhiyang_canopy import BASE, SURVEY, sample_area


def extract(ds):
    local = json.loads(subprocess.check_output(['node','--input-type=module','-e', """
        import {innerPaths,bank,azia,innerFoot,northFoot,annex,aziaLoop,sideLane,bankLoop} from './src/dongyuan-site.js';
        import {boulevard as p} from './src/ring-north-site.js';
        console.log(JSON.stringify({pavement:innerFoot.concat(northFoot.slice(1)),walks:[...innerPaths.slice(2),aziaLoop,sideLane,bankLoop],
          exclude:[bank.rect(14,2,42,25),azia.rect(11,0,46,29),annex.rect(-4,-1,37,51),p.rect(93,16,118,23)]}));
        """], cwd=BASE.parent))
    block = Polygon(local['pavement']).buffer(1.5)
    gaps = [Polygon(r) for r in local['exclude']]
    gaps.extend(LineString(w).buffer(4.2) for w in local['walks'])
    gaps.append(LineString(local['pavement']).buffer(2.4))
    trees = []
    for key in ('0_-2','0_-3'):
        tile = json.loads((BASE.parent/f'dist/assets/city-world/tiles/{key}.json').read_text())
        gaps.extend(Polygon(r).buffer(2.75) for _,r,*_ in tile['b'])
        gaps.extend(LineString(r).buffer(w/2+1.85) for _,w,r,l,*_ in tile['r'] if l>=0)
        trees.extend(tile['t'])
    # The north garden lies under the tall towers' shadows. Supplement
    # the sparse height grid using visible 2026 crown centres along the wall.
    visible = json.loads(subprocess.check_output(['node','--input-type=module','-e', """
        import {boulevard as p} from './src/ring-north-site.js';
        console.log(JSON.stringify(p.path([
          [158,83],[168,85],[181,82],[197,81],[206,79],[216,76],[164,96],[177,90],[188,96],[199,93],[208,90],[217,94],
          [155,110],[168,112],[179,106],[217,125],[213,145],[212,158],[210,175],[207,187],[203,197],[200,205],
          [187,210],[176,212],[160,212],[151,213],[139,213],[127,212],[123,190],[123,174],[123,156],[122,129],
          [32,222],[42,222],[87,218],[96,218],[106,218],[16,130],[24,126],[32,125],[40,122],[51,124],
          [60,120],[72,122],[79,129],[88,126],[95,130],[103,125],[68,72],[69,86],[67,52],[75,99],[103,100],
          [125,100],[145,81],[145,67],[145,51],[144,29],[24,26],[40,28],[51,28],[15,87],[14,74],[15,62],[15,50],
          [174,27],[190,29],[201,31],[215,29],[216,46],[216,62],[194,54],[172,62],[161,45],[164,70]])));
        """], cwd=BASE.parent))
    from shapely import Point
    area = block.difference(union_all(gaps))
    found = sample_area(ds,area,trees)
    print('measured',len(found))
    for i,(x,z) in enumerate(visible):
        if area.contains(Point(x,z)) and all((u-x)**2+(v-z)**2>32 for u,v,*_ in found+trees):
            found.append([round(x,1),round(z,1),round(6.4+(i%8)*.52,1),round(5.6+(i%7)*.39,1)])
    return sorted(found)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('canopy')
    with rasterio.open(parser.parse_args().canopy) as data:
        crowns = extract(data)
    (SURVEY/'dongyuan-crowns.json').write_text(json.dumps(crowns,separators=(',',':'))+'\n')
    print(len(crowns))
