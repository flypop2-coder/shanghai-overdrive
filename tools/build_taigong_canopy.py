"""Estimate tree crowns around the Taitong ferry and the split cycle bridge."""
import argparse
import json
import subprocess
from pathlib import Path
import rasterio
from shapely import LineString, Polygon, union_all
from build_zhiyang_canopy import SURVEY, sample_area


def crowns(ds):
    root=Path(__file__).resolve().parents[1]
    t=json.loads((root/'dist/assets/city-world/tiles/0_-3.json').read_text())
    paths=json.loads(subprocess.check_output(['node','--input-type=module','-e',
        """import {bridgeRuns,cycleAccess,quayWalk,approaches} from './src/taigong-site.js';
        console.log(JSON.stringify([...bridgeRuns,cycleAccess,quayWalk,approaches[1]]))"""],cwd=root))
    park=Polygon([[310,-2195],[401,-2222],[457,-2244],[469,-2237],[473,-2237],[493,-2230],
        [524,-2249],[533,-2260],[617,-2280],[656,-2286],[658,-2243],[545,-2210],[518,-2204],
        [406,-2169],[318,-2139]])
    gaps=[Polygon(s).buffer(1.4) for _,s,*_ in t['b']]
    gaps.extend(LineString(s).buffer(3.42 if j!=2 else 4.59) for j,s in enumerate(paths))
    gaps.extend(LineString(s).buffer(w/2+1.85) for _,w,s,layer,*_ in t['r'] if layer>=0)
    gaps.extend([Polygon([[472,-2229],[477,-2230],[491,-2221],[492,-2194],[476,-2194]]),
                 Polygon([[533,-2235],[556,-2248],[549,-2274],[565,-2273],[585,-2240],[551,-2222]])])
    return sample_area(ds,park.difference(union_all(gaps)),t['t'])


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('raster')
    with rasterio.open(cli.parse_args().raster) as ds:
        rows=crowns(ds)
    assert rows
    (SURVEY/'taigong-crowns.json').write_text(json.dumps(rows,separators=(',',':'))+'\n')
    print(len(rows),'estimated crowns')
