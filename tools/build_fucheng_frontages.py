"""Extract Fucheng Rd and the Dongchang landing from the Shanghai PBF.

The optional height raster is WRI / Meta CHMv2, CC BY 4.0, 1321211021.tif.
Keep the original positions, including gates, stairs and bus platforms.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'tools/surveys'
FILE = OUT / 'fucheng-frontages.json'
FERRY = {10639412, 964420073, 964420074, 964420088, 964420103, 964420104}
PIERS = {165245201, 165245202, 165245204, 165245205, 165245207, 165245208,
         165246081, 165246084, 165246085}
BRIDGE = {964420075, 964420076, 964420084, 964420085, 964420086, 964420082,
          1167918418, 1168223631, 1168223632, 495006336, 495006337}
WALKS = {914661625, 914661626, 964420077, 964420079, 964420080, 964420081,
         964420083, 964420087, 964420092, 964420093, 964420094, 964420095,
         964420096, 964420097, 964420098, 964420101, 964420102, 964420106,
         964420107, 964420109, 964446753, 306811429, 964446763}
WAYS = FERRY | PIERS | BRIDGE | WALKS
STOPS = {10302136238, 12025294838, 12027874170, 530695728, 8496653324}


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')


def extract(path):
    import osmium
    mx = 111195 * math.cos(math.radians(31.226))
    ways, stops, services = {}, {}, {n: [] for n in STOPS}

    def project(n):
        return [round((n.lon-121.496)*mx, 3), round((31.226-n.lat)*111195, 3)]

    class Read(osmium.SimpleHandler):
        def node(self, n):
            if n.id in STOPS:
                stops[n.id] = [n.tags['name'], *project(n.location)]

        def way(self, w):
            if w.id in WAYS:
                ways[w.id] = [project(n) for n in w.nodes]

        def relation(self, r):
            if r.tags.get('route') not in ('bus', 'ferry'):
                return
            for m in r.members:
                if m.type == 'n' and m.ref in STOPS:
                    services[m.ref].append([r.id, r.tags.get('ref') or r.tags.get('name')])

    Read().apply_file(str(path), locations=True)
    assert ways.keys() == WAYS and stops.keys() == STOPS
    assert all(ways[i][0] == ways[i][-1] for i in FERRY)
    for a,b in [(1168223631,964420075), (964420075,964420076), (964420076,1167918418),
                (1167918418,495006337), (964420084,964420085), (964420085,964420086),
                (964420086,964420082), (1168223632,914661626)]:
        assert ways[a][-1] == ways[b][0]
    save(FILE, dict(source='© OpenStreetMap contributors, ODbL 1.0',
                    url='https://www.openstreetmap.org/copyright',
                    sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                    stops=stops, services=services, ways=ways))


def canopy(path):
    import rasterio
    from shapely import LineString, Polygon, box, union_all
    from build_zhiyang_canopy import sample_area
    tracks = {int(k): v for k,v in json.loads(FILE.read_bytes())['ways'].items()}
    tiles = ROOT/'dist/assets/city-world/tiles'
    planted, exclusions = [], []
    region = box(-319,-1440,711,-557)
    span = LineString([(-263,-1420), (-153,-1204), (-113,-1140), (6,-1012),
                       (167,-857), (321,-701), (383,-575)]).buffer(76)
    extension = LineString([(220,-812),(336,-709),(418,-740),(654,-793)]).buffer(46)
    extension = extension.union(LineString([(393,-920),(414,-740),(454,-682)]).buffer(44))
    for key in ('-1_-2','-1_-1','0_-2','0_-1'):
        tile = json.loads((tiles/(key+'.json')).read_bytes())
        planted.extend(tile['t'])
        for _, ring, _, _, holes, *_ in tile['b']:
            building = Polygon(ring, holes)
            if building.intersects(region):
                exclusions.append(building.buffer(3.3))
        for _, width, line, layer, kind, ref in tile['r']:
            if layer < 0:
                continue
            axis = LineString(line)
            if axis.intersects(region):
                verge = {1126658976:5.6, 12655537:9.2, 1255166880:9.2, 961322853:8.2,
                         961322851:5.3, 47283775:8.2, 47283776:9.1,
                         10639415:5.1, 164957801:5.1, 1126659001:6}
                exclusions.append(axis.buffer(width/2 + verge.get(ref,2.2)))
    planted.extend(json.loads((ROOT/'dist/assets/shanghai/residences/tomson-riviera.json').read_bytes())['garden']['trees'])
    exclusions.extend(LineString(tracks[i]).buffer(6 if i in BRIDGE else 2.67)
                      for i in (BRIDGE|WALKS) - {964420080,964420093,964420106})
    exclusions.extend([box(106,-858,333,-678),box(321,-733,370,-691),
                       box(375,-762,454,-685),box(642,-844,714,-775),
                       box(285,-676,375,-611),box(337,-952,392,-921),
                       Polygon([[19,-1027],[102,-1104],[206,-974],[133,-899]]),
                       box(305,-654,361,-588)])
    with rasterio.open(path) as ds:
        crowns = sample_area(ds, region.intersection(span.union(extension)).difference(union_all(exclusions)), planted)
    save(OUT/'fucheng-crowns.json',crowns)
    print(len(crowns), 'tree crowns')


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--pbf',type=Path)
    cli.add_argument('--canopy',type=Path)
    args=cli.parse_args()
    if args.pbf:
        extract(args.pbf)
    if args.canopy:
        canopy(args.canopy)
