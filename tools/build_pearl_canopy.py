"""Sample WRI/Meta CHMv2 1321211021.tif within the Pearl Tower entrance
and plaza planting strips. The same raster window and licence as Zhiyang."""
import argparse
import json
import rasterio
from shapely import Polygon, LineString, Point, box, union_all
from build_zhiyang_canopy import BASE, SURVEY, sample_area

# Approximate planted zones screened against the city's 2026 orthophoto.
# Exclude roofs, elevated garden terraces, the tower base and station plaza.
PLANTING = [
    [(-219,-1817),(-126,-1817),(-133,-1801),(-140,-1777),(-222,-1776)],
    [(-212,-1770),(-135,-1764),(-113,-1711),(-83,-1697),(-98,-1660),(-150,-1692),(-217,-1726)],
    [(-217,-1710),(-147,-1679),(-124,-1651),(-163,-1627),(-220,-1625)],
    [(-96,-1684),(-64,-1695),(-41,-1673),(-42,-1636),(-66,-1652),(-86,-1660)],
    [(-16,-1810),(34,-1804),(55,-1764),(48,-1701),(23,-1709),(-13,-1728)],
    [(66,-1683),(82,-1716),(130,-1769),(132,-1738),(84,-1685)],
    [(70,-1674),(100,-1682),(131,-1657),(110,-1647),(74,-1658)],
    [(153,-1652),(214,-1628),(232,-1668),(253,-1669),(224,-1605),(167,-1622)],
    [(92,-1599),(118,-1596),(139,-1587),(121,-1579),(92,-1587)],
    [(148,-1589),(167,-1593),(194,-1577),(146,-1567)],
    [(30,-1501),(42,-1530),(89,-1540),(106,-1510),(103,-1482),(71,-1472),(49,-1497)],
    [(-152,-1559),(-105,-1571),(-92,-1549),(-145,-1527)],
    [(-204,-1542),(-166,-1557),(-151,-1523),(-194,-1503)],
]


def pearl(dataset):
    assets = BASE.parent/'dist/assets'
    data = [json.loads((assets/f'city-world/tiles/{i}_-2.json').read_text()) for i in (-1,0)]
    streets = json.loads((assets/'shanghai/districts.json').read_text())['streets']
    gaps = [Point(6.9531,-1573.6093).buffer(67)]
    for tile in data:
        gaps.extend(Polygon(r,h).buffer(2.5) for _,r,_,_,h,*_ in tile['b'])
        gaps.extend(LineString(line).buffer(w/2+2) for _,w,line,layer,*_ in tile['r'] if layer>=0)
    gaps.extend(LineString(line).buffer(w/2+1.5) for _,line,w,bridge,*_ in streets['lines']
                if any(-250<x<285 and -1850<z<-1400 for x,z in line) and bridge>=0)
    area = union_all([Polygon(p) for p in PLANTING]).difference(union_all(gaps))
    return sample_area(dataset,area,[p for tile in data for p in tile['t']])


def century(dataset, pearl_trees):
    """Median strips, Century Bridge approaches and Lujiazui Central Green."""
    assets = BASE.parent/'dist/assets'
    tile = json.loads((assets/'city-world/tiles/0_-2.json').read_text())
    streets = json.loads((assets/'shanghai/districts.json').read_text())['streets']
    greens = [Polygon(r,h).buffer(0) for r,h in tile['g']]
    greens += [Polygon(p) for p in [
        [(280,-1456),(306,-1444),(304,-1383),(283,-1389)],
        [(328,-1433),(373,-1421),(381,-1372),(338,-1375)],
        [(400,-1492),(530,-1431),(537,-1408),(422,-1459)],
        [(305,-1547),(330,-1621),(341,-1606),(325,-1534)],
        [(269,-1546),(302,-1524),(301,-1513),(253,-1533)],
        [(127,-1517),(155,-1507),(166,-1500),(147,-1451),(120,-1455)],
        [(89,-1609),(108,-1612),(144,-1598),(124,-1578),(90,-1582)],
    ]]
    gaps = [Polygon(r,h).buffer(3) for _,r,_,_,h,*_ in tile['b']]
    gaps += [Polygon(r,h).buffer(2) for r,h in tile['w']]
    gaps += [LineString(line).buffer(w/2+2) for _,w,line,layer,*_ in tile['r'] if layer>=0]
    gaps += [LineString(line).buffer(9 if id in (104439072,520629581) else w/2+1.65)
             for _,line,w,bridge,id in streets['lines']
             if any(50<x<690 and -1800<z<-1270 for x,z in line) and bridge>=0]
    gaps += [Point(201,-1569).buffer(24),Point(391,-1508).buffer(8),
             Point(267,-1522).buffer(8),Point(227,-1471).buffer(7),
             Point(385,-1527).buffer(8),Point(112,-1638).buffer(13)]
    area = union_all(greens).intersection(box(94,-1750,660,-1360)).difference(union_all(gaps))
    return sample_area(dataset,area,tile['t']+pearl_trees)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('raster')
    with rasterio.open(cli.parse_args().raster) as ds:
        trees = pearl(ds)
        east = century(ds,trees)
        assert east
        (SURVEY/'century-crowns.json').write_text(json.dumps(east,separators=(',',':'))+'\n')
        print(len(east),'estimated crowns along the avenue and in Lujiazui Central Green')
    assert trees
    (SURVEY/'pearl-crowns.json').write_text(json.dumps(trees,separators=(',',':'))+'\n')
    print(len(trees),'estimated crowns around the Oriental Pearl entrance')
