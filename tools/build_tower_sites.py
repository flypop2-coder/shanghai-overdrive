"""Build the three Lujiazui tower precincts from Shanghai OSM and WRI/Meta CHMv2.

Usage: python tools/build_tower_sites.py --pbf shanghai.osm.pbf --canopy 1321211021.tif
The checked-in extracts let the game run without external map requests.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

OUT = Path(__file__).parent / 'surveys'
WAYS = {165367182, 961638131, 961638132, 961638133, 961638134, 961638135,
        961656408, 961656409, 961656405, 961656406, 520629578, 328910842, 520629580, 961638147, 961638140, 961638149, 961638148,
        167061959, 961638127, 961638128, 961638129, 961638130, 961638142, 961638143,
        961638141, 961638144, 961638145, 967281057, 967281058, 961634158,
        961634150, 961634149, 961634155, 961634156, 961634157, 961634159,
        961634153, 961634154, 961634151, 961638137, 961638138, 165986855, 165986853,
        165591946, 167061751, 167061741, 167061743, 167061748, 167061753, 167061758,
        965081084, 965081080, 965081077, 965081078, 957451688}
SURVEY = OUT/'tower-sites.json'


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n')


def extract(path):
    import osmium
    mx = 111195 * math.cos(math.radians(31.226))
    ways, stops = {}, {}
    nodes = {1489404187, 11069276033, 4677450141}

    class Survey(osmium.SimpleHandler):
        def node(self, n):
            if n.id in nodes:
                stops[n.id] = [n.tags['name'], round((n.location.lon-121.496)*mx, 2),
                              round((31.226-n.location.lat)*111195, 2)]

        def way(self, w):
            if w.id in WAYS:
                ways[w.id] = [[round((n.lon-121.496)*mx, 2), round((31.226-n.lat)*111195, 2)] for n in w.nodes]

    Survey().apply_file(str(path), locations=True)
    assert ways.keys() == WAYS and stops.keys() == nodes
    save(SURVEY, dict(source='© OpenStreetMap contributors, ODbL 1.0',
                      url='https://www.openstreetmap.org/copyright',
                      sha256=hashlib.sha256(path.read_bytes()).hexdigest(), stops=stops, ways=ways))


def plant(path):
    import rasterio
    from shapely import LineString, Polygon, Point, box, union_all
    from build_zhiyang_canopy import sample_area

    ways = {int(i): p for i, p in json.loads(SURVEY.read_text())['ways'].items()}
    data = OUT.parents[1]/'dist/assets/city-world/tiles'
    tiles = [json.loads((data/f'0_-{n}.json').read_text()) for n in (1, 2)]
    plots = [box(381,-1320,420,-1190),box(423,-1348,560,-1320),
             box(473,-1322,500,-1280),box(527,-1321,564,-1285),
             box(480,-1212,492,-1178),box(539,-1210,564,-1168),
             box(375,-1133,479,-1118),box(376,-1109,391,-1062),
             box(382,-1051,398,-990),box(426,-1004,565,-985),
             box(546,-1120,582,-1079),box(552,-1037,585,-997),
             box(602,-1248,625,-1194),box(609,-1157,629,-1136),
             box(756,-1196,797,-1090),box(631,-1288,736,-1246),
             box(667,-1054,751,-1041),Polygon(ways[965081084]).buffer(-1.2)]
    keep = union_all(plots)
    gaps = [box(378,-1093,399,-1083),box(553,-1082,560,-1015),
            Polygon([[668,-1049],[736,-1071],[748,-1067],[745,-1054],[672,-1030]]),
            Point(774,-1213).buffer(21),box(753,-1196,767,-1153),
            LineString([[765,-1196],[777,-1126],[765,-1082]]).buffer(3.1),
            LineString([[613,-1151],[624,-1132],[637,-1138],[653,-1139]]).buffer(3),
            LineString([[622,-1276],[653,-1234]]).buffer(5),
            box(431,-1058,456,-976),box(516,-1107,563,-1053)]
    prior = json.loads((OUT/'ring-approach-crowns.json').read_text())
    for tile in tiles:
        prior.extend(tile['t'])
        gaps.extend(Polygon(r,h).buffer(3.5) for _,r,_,_,h,i,*_ in tile['b'] if i != 957451688)
        gaps.extend(LineString(line).buffer(w/2+(3 if kind==0 else 1.5))
                    for _,w,line,layer,kind,*_ in tile['r'] if layer>=0)
    gaps.extend(LineString(ways[i]).buffer(5.5) for i in [328910842,520629580,961638147,
                961638140,961638149,961638128,961638129,961638143,961638142,961634150,961634155,167061751])
    with rasterio.open(path) as ds:
        rows = sample_area(ds, keep.difference(union_all(gaps)), prior)
        # West of Jin Mao the shallow roof gardens, both voids and
        # their approach paths must remain free of new trunks.
        courts = [box(351.9, -1281.6, 379.8, -1256.2),
                  box(386.6, -1210.6, 413.4, -1182.2),
                  box(365, -1309, 389, -1283)]
        paths = [LineString(ways[i]).buffer(3.4) for i in
                 (961638131, 961638132, 961638133, 961638134, 961638135, 961656408, 961656409)]
        park = Polygon(ways[165367182]).buffer(-2)
        reserve = union_all(gaps + courts + paths)
        extra = sample_area(ds, park.difference(reserve), prior+rows)
    save(OUT/'tower-groves.json', rows)
    save(OUT/'passage-groves.json', extra)
    print(len(rows),'crowns and',len(extra),'around the courtyards')


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--pbf', type=Path)
    cli.add_argument('--canopy', type=Path)
    args = cli.parse_args()
    if args.pbf:
        extract(args.pbf)
    if args.canopy:
        plant(args.canopy)

