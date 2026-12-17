"""CHMv2 canopy peaks at the east end of Dongcheng Road. Source tile 1321211021."""
import argparse
import json
import subprocess

import rasterio
from shapely import LineString, Polygon, union_all
from build_zhiyang_canopy import BASE, SURVEY, sample_area


def extract(ds):
    layout = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
      import {huaneng as h,energyLoop,energyBack,financeLoop,walkLines} from './src/dongcheng-site.js';
      const bounds=[h.rect(-16,-78,74,14),[[724,-1610],[801,-1666],[840,-1580],[769,-1540]]];
      console.log(JSON.stringify({bounds,walks:walkLines,lanes:[energyLoop,energyBack,financeLoop]}));
    """], cwd=BASE.parent))
    tile = json.loads((BASE.parent/'dist/assets/city-world/tiles/0_-2.json').read_text())
    site = union_all([Polygon(p) for p in layout['bounds']])
    gaps = [LineString(p).buffer(2.19) for p in layout['walks']]
    gaps.extend(LineString(p).buffer(3.5) for p in layout['lanes'])
    gaps.extend(Polygon(r).buffer(2.3) for _, r, *_ in tile['b'])
    gaps.extend(LineString(r).buffer(w/2+1.48) for _, w, r, level, *_ in tile['r'] if level >= 0)
    return sorted(sample_area(ds, site.difference(union_all(gaps)), tile['t']))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('canopy')
    with rasterio.open(parser.parse_args().canopy) as data:
        crowns = extract(data)
    (SURVEY/'dongcheng-crowns.json').write_text(json.dumps(crowns, separators=(',', ':'))+'\n')
    print(len(crowns))
