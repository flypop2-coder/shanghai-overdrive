"""WRI/Meta canopy heights flanking the Xinjian surface approaches, tile 1321211021."""
import argparse
import json
import rasterio
from shapely import LineString, Polygon, union_all
from build_zhiyang_canopy import BASE, SURVEY, sample_area


def extract(dataset):
    tile=json.loads((BASE.parent/'dist/assets/city-world/tiles/-1_-4.json').read_text())
    ways=json.loads((SURVEY/'xinjian-ways.json').read_text())['ways']
    north=LineString([[-550,-3632],[-490,-3599],[-440,-3559],[-382,-3482]])
    ramp=LineString(ways['145007019']['xy'])
    # Omit buildings, vehicle lanes, paths, crossings and the canopy roof.
    extent=north.buffer(54).union(ramp.buffer(32))
    gaps=[Polygon(r,h).buffer(2.5) for _,r,_,_,h,*_ in tile['b']]
    gaps.extend(LineString(line).buffer(w/2+(2.1 if k==0 else 1.1)) for _,w,line,l,k,*_ in tile['r'] if l>=0)
    gaps.extend([LineString([[-517,-3616],[-492,-3603],[-464,-3582]]).buffer(17),
                 north.buffer(12.8),ramp.buffer(6)])
    # 2026 surface works on the east side at Dongyuhang Road.
    gaps.append(Polygon([[-230,-3267],[-167,-3152],[-148,-3163],[-176,-3299]]))
    return sorted(sample_area(dataset,extent.difference(union_all(gaps)),tile['t']))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('canopy')
    with rasterio.open(parser.parse_args().canopy) as ds:
        rows=extract(ds)
    (SURVEY/'xinjian-crowns.json').write_text(json.dumps(rows,separators=(',',':'))+'\n')
    print(len(rows))
