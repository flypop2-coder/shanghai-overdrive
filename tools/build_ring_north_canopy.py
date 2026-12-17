"""WRI/Meta CHMv2 tree centres in the Dongyuan–Baibu block, tile 1321211021."""
import argparse
import json
import subprocess
import rasterio
from shapely import LineString, Polygon, union_all
from build_zhiyang_canopy import BASE, SURVEY, sample_area


def extract(ds):
    local = json.loads(subprocess.check_output(['node','--input-type=module','-e', """
        import {pavement,walks,hotel,fox,dbs} from './src/ring-north-site.js';
        console.log(JSON.stringify({pavement,walks,exclude:[hotel.rect(-16,76,44,109),
          fox.rect(9,63,35,79),dbs.rect(9,50,40,66),fox.rect(8,-9,35,2)]}));
        """], cwd=BASE.parent))
    block = Polygon(local['pavement']).buffer(2)
    gaps = [Polygon(r) for r in local['exclude']]
    gaps.extend(LineString(w).buffer(4.2) for w in local['walks'])
    gaps.append(LineString(local['pavement']).buffer(2.4))
    trees = []
    for key in ('0_-2','0_-3'):
        tile = json.loads((BASE.parent/f'dist/assets/city-world/tiles/{key}.json').read_text())
        gaps.extend(Polygon(r).buffer(2.75) for _,r,*_ in tile['b'])
        gaps.extend(LineString(r).buffer(w/2+1.85) for _,w,r,l,*_ in tile['r'] if l>=0)
        trees.extend(tile['t'])
    return sorted(sample_area(ds,block.difference(union_all(gaps)),trees))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('canopy')
    with rasterio.open(parser.parse_args().canopy) as data:
        crowns = extract(data)
    (SURVEY/'ring-north-crowns.json').write_text(json.dumps(crowns,separators=(',',':'))+'\n')
    print(len(crowns))
