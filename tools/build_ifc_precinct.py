"""Extract Shanghai IFC, both skywalk thresholds and the four forecourts.

Use --pbf shanghai.osm.pbf for the ODbL linework and --canopy 1321211021.tif
for the WRI / Meta CHMv2 peaks (CC BY 4.0). No runtime requests for imagery.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

OUT = Path(__file__).parent/'surveys'
DATA = OUT/'ifc-precinct.json'
WAYS = {164968674, 423304682, 526005642, 164968677, 165166878, 964446779,
        166547298, 166777749, 166128034, 803292727, 964451995, 964446764,
        964446765, 964446766, 964446767, 964446768, 964446769, 964446770,
        964446771, 964446772, 964446773, 964446778, 964446780, 520629581,
        964446775, 165166864, 165166877, 964446774, 964446776, 964446777}


def save(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':'))+'\n')


def extract(path):
    import osmium
    mx = 111195*math.cos(math.radians(31.226))
    ways, gates = {}, {}

    class Survey(osmium.SimpleHandler):
        def node(self, n):
            if n.id in (13463724558, 10302136233):
                gates[n.id] = [round((n.location.lon-121.496)*mx, 3),
                               round((31.226-n.location.lat)*111195, 3)]

        def way(self, w):
            if w.id not in WAYS:
                return
            if w.id == 166547298:
                assert w.tags.get('indoor') == 'yes' and w.tags['highway'] == 'footway'
            ways[w.id] = [[round((n.lon-121.496)*mx, 3), round((31.226-n.lat)*111195, 3)]
                          for n in w.nodes]

    Survey().apply_file(str(path), locations=True)
    assert ways.keys() == WAYS
    assert ways[166547298][0] == ways[520629581][-1] == ways[526005642][15]
    assert ways[166547298][-1] == ways[526005642][20]
    assert len(gates) == 2
    # r12967274 consists of two closed outer rings with a shared edge.
    from shapely import Polygon, union_all
    outer = union_all([Polygon(ways.pop(i)) for i in (964446775,165166864)])
    assert outer.geom_type == 'Polygon' and not outer.interiors
    ways[-12967274] = list(outer.exterior.coords)
    save(DATA, dict(source='© OpenStreetMap contributors, ODbL 1.0',
                    url='https://www.openstreetmap.org/copyright',
                    sha256=hashlib.sha256(path.read_bytes()).hexdigest(), nodes=gates, ways=ways))


def plant(path):
    import rasterio
    from shapely import LineString, Polygon, Point, box, union_all
    from build_zhiyang_canopy import sample_area
    ways = {int(k): p for k,p in json.loads(DATA.read_text())['ways'].items()}
    tile = json.loads((OUT.parents[1]/'dist/assets/city-world/tiles/0_-2.json').read_text())
    previous = tile['t'][:]
    for name in ('pearl-crowns','century-crowns','yincheng-median-crowns'):
        previous.extend(json.loads((OUT/(name+'.json')).read_text()))
    lawns = union_all([box(38,-1486,135,-1454),box(44,-1448,54,-1356),
        box(53,-1320,197,-1293),box(194,-1292,222,-1275),box(218,-1251,303,-1201),
        box(273,-1309,303,-1241),box(273,-1374,296,-1317),
        box(141,-1503,207,-1485),box(264,-1447,298,-1412),
        Polygon(ways[964446777]).buffer(-1.1),box(54,-1296,163,-1275),
        box(93,-1268,110,-1248),box(177,-1302,188,-1286),
        box(172,-1260,201,-1253),box(204,-1249,217,-1226),
        Polygon([(44,-1244),(58,-1209),(64,-1213),(56,-1238)])])
    gaps = [Polygon(r,h).buffer(2.6) for _,r,_,_,h,*_ in tile['b']]
    gaps.extend(LineString(line).buffer(w/2+(2.3 if kind==0 else 1.6))
                for _,w,line,layer,kind,*_ in tile['r'] if layer>=0)
    gaps.extend([Point(93.15,-1482.85).buffer(22.8),box(93,-1520,125,-1483),
        box(206,-1286,248,-1247),box(269,-1385,293,-1312),
        box(251,-1278,304,-1261),box(58,-1332,105,-1305),
        Point(190.26,-1272.08).buffer(14.7)])
    with rasterio.open(path) as ds:
        rows = sample_area(ds, lawns.difference(union_all(gaps)), previous)
    save(OUT/'ifc-crowns.json',rows)
    print(len(rows),'IFC crowns')


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--pbf', type=Path)
    cli.add_argument('--canopy', type=Path)
    args = cli.parse_args()
    if args.pbf:
        extract(args.pbf)
    if args.canopy:
        plant(args.canopy)
