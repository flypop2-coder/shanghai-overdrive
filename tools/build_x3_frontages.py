"""Lujiazui X3 block between Huayuan Shiqiao Rd, the Ring and Middle Yincheng.

Usage: python tools/build_x3_frontages.py --pbf shanghai.osm.pbf --canopy 1321211021.tif
The canopy raster is the WRI / Meta CHMv2 (2020s, CC BY 4.0). Only the
derived tree centres and sizes are distributed, not satellite imagery.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'tools/surveys'
DATA = OUT/'x3-frontages.json'
BUILDINGS = {135635393, 375966620, 446935274, 525374010, 525374011, 964446742, 964446750}
DRIVES = {964446743, 964446744, 964446745, 964446746, 964446747, 964446748,
          964446751, 965004708, 965004709, 965004710}
TREES = {965081062, 965081063, 965081064, 965081065, 965081066, 965081067}
WAYS = BUILDINGS | DRIVES | TREES | {729214975, 964446749, 961634157, 961634159}
STOPS = {1489404194, 1489404198, 1489404202, 10302173137, 10302136231}


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n')


def extract(path):
    import osmium
    mx = 111195 * math.cos(math.radians(31.226))
    ways, stops = {}, {}

    def project(n):
        return [round((n.lon-121.496)*mx, 3), round((31.226-n.lat)*111195, 3)]

    class Read(osmium.SimpleHandler):
        def node(self, n):
            if n.id in STOPS:
                assert n.tags.get('highway') == 'bus_stop'
                stops[n.id] = [n.tags['name'], *project(n.location)]

        def way(self, w):
            if w.id in WAYS:
                if w.id in DRIVES:
                    assert w.tags.get('highway') in ('service', 'footway')
                ways[w.id] = [project(n) for n in w.nodes]

    Read().apply_file(str(path), locations=True)
    assert WAYS == ways.keys() and STOPS == stops.keys()
    assert all(ways[i][0] == ways[i][-1] for i in BUILDINGS)
    assert ways[964446743][4] == ways[964446744][0]
    assert ways[965004709][1] == ways[965004708][0] == ways[965004708][-1]
    save(DATA, dict(source='© OpenStreetMap contributors, ODbL 1.0',
                    url='https://www.openstreetmap.org/copyright',
                    sha256=hashlib.sha256(path.read_bytes()).hexdigest(), stops=stops, ways=ways))


def canopy(path):
    import rasterio
    from shapely import LineString, Polygon, box, union_all
    from build_zhiyang_canopy import sample_area
    ways = {int(k): p for k, p in json.loads(DATA.read_text())['ways'].items()}
    previous = []
    for n in (1, 2):
        previous.extend(json.loads((ROOT/f'dist/assets/city-world/tiles/0_-{n}.json').read_text())['t'])
    for name in ('ifc-crowns','tower-groves','passage-groves'):
        previous.extend(json.loads((OUT/(name+'.json')).read_text()))
    block = Polygon(ways[729214975]).buffer(-4.3)
    frontages = union_all([block, box(402,-984,452,-974), box(467,-987,497,-980),
                           box(528,-986,551,-984)])
    gaps = [Polygon(ways[i]).buffer(2.6) for i in BUILDINGS]
    gaps.extend(LineString(ways[i]).buffer(3 if i==965004710 else 5.25) for i in DRIVES)
    gaps.extend([box(129,-1178,226,-1136), box(248,-1096,323,-1067),
                 box(245,-1162,309,-1136), box(311,-1143,318,-1096),
                 box(254,-1001,324,-955), box(182,-1106,207,-1075)])
    with rasterio.open(path) as ds:
        rows = sample_area(ds, frontages.difference(union_all(gaps)), previous)
    save(OUT/'x3-crowns.json',rows)
    print(len(rows), 'new tree crowns')


if __name__=='__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--pbf',type=Path)
    cli.add_argument('--canopy',type=Path)
    args=cli.parse_args()
    if args.pbf:
        extract(args.pbf)
    if args.canopy:
        canopy(args.canopy)
