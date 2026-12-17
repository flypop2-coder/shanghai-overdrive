"""WRI/Meta CHMv2, tile 1321211021. Estimate crowns around the Ring approaches."""
import argparse
import json
import rasterio
from shapely import LineString, Polygon, box, union_all
from build_zhiyang_canopy import BASE, SURVEY, sample_area


def extract(dataset):
    assets=BASE.parent/'dist/assets/city-world'
    tiles=[json.loads((assets/f'tiles/0_{i}.json').read_text()) for i in [-2,-1]]
    east=LineString([[604,-975],[662,-984],[791,-1023],[831,-1030]])
    reach=east.buffer(63).union(LineString([[867,-960],[825,-1225]]).buffer(55))
    # Retain the landscaped setback running alongside the SWFC, but not
    # the tower footprint, service lanes, steps or roof-level returns.
    reach=reach.union(box(758,-1196,798,-1058))
    gaps=[box(583,-1023,670,-929)]
    for tile in tiles:
        gaps.extend(Polygon(r,h).buffer(3.1) for _,r,_,_,h,*_ in tile['b'])
        gaps.extend(LineString(line).buffer(w/2+(2.48 if kind==0 else 1.52))
                    for _,w,line,layer,kind,*_ in tile['r'] if layer>=0)
    # Remove portals and the striped separation between the two exit lanes.
    gaps.extend(LineString(r['points']).buffer(7.16)
                for r in json.loads((assets/'network.json').read_text())['links'] if 'ringUnderpass' in r)
    gaps.extend([LineString([[798,-1028],[829,-1058],[856,-1003]]).buffer(9),
                 LineString([[595,-983],[667,-997],[775,-1030],[818,-1054]]).buffer(9)])
    return sample_area(dataset,reach.difference(union_all(gaps)),tiles[0]['t']+tiles[1]['t'])


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('canopy')
    with rasterio.open(parser.parse_args().canopy) as ds:
        rows=extract(ds)
    (SURVEY/'ring-approach-crowns.json').write_text(json.dumps(rows,separators=(',',':'))+'\n')
    print(len(rows))
