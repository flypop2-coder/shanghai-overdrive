"""Rebuild the Willow Garden paths and the surrounding additional canopies.

Uses the local Shanghai OpenStreetMap extract and Meta/WRI high resolution
canopy-height data (tile 1321211021). The primary paths are survey geometry.
The wooden bridge, vegetation gaps and ornamental pond limits are visual
interpretations of the 2024/25/26 SHYX views. No aerial images are shipped.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import osmium
import rasterio
from shapely import LineString, Polygon, Point, box, union_all
from build_zhiyang_canopy import BASE, SURVEY, LON, LAT, MX, MZ, sample_area

REFS = [47280147, 165592613, 165592618, 1300193610, 1300193614]
FILE = SURVEY / 'century-willow.json'


def survey(source, dataset):
    outlines = {}

    class Paths(osmium.SimpleHandler):
        def way(self, way):
            if way.id in REFS:
                assert way.tags.get('leisure') == 'park' or way.tags.get('highway') == 'footway'
                outlines[way.id] = [[round((n.lon-LON)*MX, 2), round((LAT-n.lat)*MZ, 2)] for n in way.nodes]

    Paths().apply_file(str(source), locations=True)
    assert set(outlines) == set(REFS)
    park = outlines.pop(REFS[0])[:-1]
    # Development axis of the two long, parallel footways, looking SE.
    p = outlines[165592613]
    a, b = p[4], p[1]
    length = math.dist(a, b)
    tx, tz = (b[0]-a[0])/length, (b[1]-a[1])/length

    def at(s, d):
        return [round(a[0]+tx*s-tz*d, 2), round(a[1]+tz*s+tx*d, 2)]

    def corridor(s, d, end, width):
        return Polygon([at(s,d),at(end,d),at(end,width),at(s,width)])

    # The two ends and the copper-red, two-bend crossing are visible in
    # different survey years. Tree cover hides much of the actual bank.
    pond = [at(*q) for q in [
        (4,-4.7),(4,-15.9),(5.8,-17.8),(23.1,-17.8),(27.2,-17.2),
        (34,-15.1),(42,-15.2),(47.8,-17.3),(55.7,-16.9),(63.2,-17.8),
        (73.9,-16.7),(85,-15.6),(95.8,-17.3),(98.55,-15.6),(98.55,-5.1),
        (95.9,-3.8),(91.1,-4.3),(83.8,-4.1),(74.5,-6.9),(65,-7.4),
        (59.4,-5.4),(52.5,-4.25),(45,-5.6),(40,-4.1),(35.5,-3.5),
        (23.6,-4.8),(21,-3.9),(5.3,-3.9)
    ]]
    bridge = [at(40.54,-.45),[694.25,-1330.58],[703.8,-1339.16],[708.16,-1341.04],
              [718.69,-1337.49],[727.65,-1330.05],[737.01,-1316.78],[742.42,-1311.99]]
    extra = [[at(18,-11.3),at(30,-11.3)], [at(30,-11.3),at(30,-.35)],
             [at(95.8,-10.1),at(102.8,-10.1)]]
    land = Polygon(park)
    gaps = [corridor(-2,-24,111,2.6)]
    tile = json.loads((BASE.parent/'dist/assets/city-world/tiles/0_-2.json').read_text())
    for _, width, line, grade, style, way, *_ in tile['r']:
        if grade < 0 or len(line)<2:
            continue
        gaps.append(LineString(line).buffer(width*.5+(1.87 if style==0 else 1.35)))
    gaps.extend(Polygon(r).buffer(2.55) for _,r,*_ in tile['b'] if len(r)>=3)
    # Keep the garden clear of the south walk and the traffic islands.
    local = land.buffer(-2.2).intersection(box(583,-1395,793,-1266))
    area = local.difference(union_all([g for g in gaps if local.intersects(g)]))
    existing = tile['t'] + json.loads((SURVEY/'century-crowns.json').read_text())
    chosen = [p for p in existing if area.distance(Point(*p[:2]))<12]
    peaks = sample_area(dataset,area,chosen)
    stems = [c for c in peaks if 4.3 <= c[2] <= 22.4]
    # Additional repeated crowns along the southeast planting strip. Only
    # fill breaks in a visible row; these positions are estimates.
    inferred = []
    for s in range(-46,132,7):
        for d in [7.35, -31.5]:
            x,z = at(s,d)
            if not area.contains(Point(x,z)):
                continue
            if any(math.hypot(x-u,z-v)<6.6 for u,v,*_ in chosen+stems+inferred):
                continue
            h = 7.42+1.54*math.cos(.38*s+.4*d)
            inferred.append([x,z,round(h,1),round(.702*h,1)])
    print('OSM extent m2',round(land.area),'pond m2',round(Polygon(pond).area),
          'peak estimates',len(stems),'row infill',len(inferred))
    print('trees in pond', [p for p in existing if Polygon(pond).contains(Point(*p[:2]))])
    return dict(src=dict(park=REFS[0], sha256=hashlib.sha256(source.read_bytes()).hexdigest(),
                         paths='OpenStreetMap contributors — ODbL 1.0',
                         heights='Meta and WRI CHMv2 1321211021 — CC BY 4.0',
                         notes='Paths via OSM. Pond limits and wooden deck layout estimated from SHYX 2024/25/26.'),
                park=park, paths=outlines, pond=pond, axis=[a,b], bridge=bridge,
                links=extra, peaks=stems, inferred=inferred)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path)
    parser.add_argument('height')
    parser.add_argument('--out',type=Path,default=FILE)
    args=parser.parse_args()
    with rasterio.open(args.height) as ds:
        data=survey(args.pbf,ds)
    args.out.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
