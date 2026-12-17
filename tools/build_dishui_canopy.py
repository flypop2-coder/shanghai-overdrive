"""Fill the flanking groves in front of Music Gate from CHMv2 quadkey 1321211021."""
import argparse
import json
import rasterio
from shapely import LineString, Polygon, box, union_all
from build_zhiyang_canopy import BASE, SURVEY, sample_area


def groves(dataset):
    tile = json.loads((BASE.parent/'dist/assets/city-world/tiles/0_-3.json').read_text())
    green = union_all([Polygon(r, h).buffer(0) for r,h in tile['g']])
    exclusions = [Polygon([(44,-2691),(71,-2706),(97,-2700),(107,-2685),
                           (111,-2662),(62,-2632),(52,-2650),(51,-2670)])]
    exclusions += [LineString(path).buffer(w/2+1.1) for _,w,path,layer,*_ in tile['r'] if layer>=0]
    exclusions += [Polygon(r,holes).buffer(2) for _,r,_,_,holes,*_ in tile['b']]
    exclusions.append(LineString([(20.6,-2631.4),(42,-2640.5),(59.7,-2647.1),(76,-2651.7),
                        (86.2,-2657.4),(97,-2660.4),(111,-2667.8),(128,-2673.4),
                        (147,-2678.3),(166.6,-2687.4),(180.5,-2689.5)]).buffer(2.3))
    area = green.intersection(box(20,-2750,232,-2620)).difference(union_all(exclusions))
    return sample_area(dataset,area,tile['t'])


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('raster')
    with rasterio.open(parser.parse_args().raster) as ds:
        result=groves(ds)
    assert result
    (SURVEY/'dishui-crowns.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
    print(len(result),'additional crowns')
