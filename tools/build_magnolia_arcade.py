"""Open the retail street in the lower and upper west podium.

Coordinates are metres in the local grid of station gate 2, oriented along
East Changzhi Road. Station widths and the roof trace were fitted to the
2026 SHYX roof/openings and HMA and SOM's public views. The thickness of
the arcades, floor levels and terrace stairs are estimates.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

from shapely.geometry import Polygon, LineString
from build_magnolia_station import axis

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'dist/assets/shanghai/hongkou/sinar-mas-plaza.json'
OUT = ROOT / 'tools/surveys/magnolia-arcade.json'
CATALOG = ROOT / 'dist/assets/city-world/landmarks/catalog.json'
local = axis(-162.692, -2912.798, .909, -.417)

# East, south, total width at grade. Points progress south-westwards.
STATIONS = [
    (-82, 12, 16.42), (-97.21, 19.03, 15.47), (-106.6, 23.95, 15.61),
    (-117.3, 28.25, 15.34), (-129.4, 33.55, 18.16), (-143.2, 39.65, 18.442),
    (-153.43, 45.726, 18.19), (-159.32, 52.173, 17.01), (-166.05, 58.48, 18.64),
    (-171.964, 68.419, 17.524), (-175.51, 78.143, 14.566),
    (-177.691, 85.726, 10.411), (-177.81, 96.255, 8.574),
]


def round_xy(p):
    return [round(x, 4) for x in p]


def hotel_passage(ring):
    """HMA's ground-level view through the arcade behind the glass stair.

    Fit the two mouths to the mapped hotel recess and the first-floor
    retail street. The ceiling height, curved returns and covered length
    between the visible mouths are inferred.
    """
    frame=axis(-436.8,-2767.7,82.4,-45.1)
    def path(coords):
        return [frame(x,z) for x,z in coords]
    west=path([(101.21,46.76),(104.028,52.086),(106.955,57.605),
               (109.728,61.517),(113.448,65.712),(117.725,69.245),
               (121.193,71.194),(125.061,72.409)])
    east=path([(114.352,46.068),(116.829,50.297),(118.548,52.298),
               (120.615,53.877),(123.181,55.287),(128.075,57.247)])
    shell=Polygon(ring)
    fan=Polygon(west+east[::-1])
    remaining=shell.difference(fan)
    ceiling=shell.intersection(fan)
    assert remaining.is_valid and len(remaining.geoms)==2
    assert ceiling.geom_type=='Polygon' and ceiling.area>165
    def points(line):
        return [round_xy(p) for p in line.coords]
    return dict(west=points(LineString(west).intersection(shell)),
                east=points(LineString(east).intersection(shell)),
                ceiling=points(ceiling.exterior)[:-1], soffit=4.372,
                ground=[points(s.exterior)[:-1] for s in remaining.geoms])


def populate():
    # Interpolate the centrelines before measuring any offsets: both sides
    # must meet the same normal for each arch and connecting bridge.
    rows = []
    for i, p in enumerate(STATIONS[:-1]):
        prev, end, q = STATIONS[max(0, i-1)], STATIONS[i+1], STATIONS[min(i+2, len(STATIONS)-1)]
        for j in range(5):
            t = j/5
            rows.append([b+(c-a)*t*.5+(2*a-5*b+4*c-d)*t*t*.5+
                         (-a+3*b-3*c+d)*t*t*t*.5 for a,b,c,d in zip(prev,p,end,q)])
    rows.append(STATIONS[-1])
    sections, s = [], 0
    for i, (x,z,w) in enumerate(rows):
        a,b = rows[max(i-1,0)], rows[min(i+1,len(rows)-1)]
        dx,dz = b[0]-a[0], b[1]-a[1]
        size = math.hypot(dx,dz)
        if i:
            s += math.hypot(x-a[0],z-a[1])
        sections.append([round(s,4),round_xy(local(x,z)),round_xy(local(x+dz*w/2/size,z-dx*w/2/size)),
                         round_xy(local(x-dz*w/2/size,z+dx*w/2/size)),round(w,4)])
    return sections


def model():
    data = json.loads(SOURCE.read_bytes())
    rows = populate()
    gap = Polygon([p[2] for p in rows]+[p[3] for p in reversed(rows)])
    assert gap.is_valid
    shapes = [Polygon(b['ring']) for b in data['buildings']]
    foot = LineString(p[1] for p in rows)
    assert min(shapes[i].distance(foot) for i in (0,9)) > 6.5
    parts = {}
    for i in (3,7):
        solid = shapes[i].difference(gap)
        assert solid.is_valid and len(solid.geoms)==2
        parts[i] = []
        for face in sorted(solid.geoms,key=lambda p:-p.area):
            assert face.area > 260 and not face.interiors
            ring = face.simplify(.067,preserve_topology=True)
            parts[i].append([round_xy(p) for p in list(ring.exterior.coords)[:-1]])
    # The slim northern return is three storeys and has a planted roof,
    # visible behind gate 3. The high court wing ends on the other bank.
    north_garden = parts[7].pop()
    return dict(rows=rows, parts=parts, garden=north_garden, hotel=hotel_passage(parts[3][0]))


def walls(site, contours):
    rows=[]
    parts=contours['parts']
    hotel=contours['hotel']
    for i,b in enumerate(site['buildings']):
        for j,ring in enumerate(parts.get(str(i), [b['ring']])):
            base=b.get('base',0)
            if i==3 and j==0:
                base=hotel['soffit']
                rows.extend([0,base,part,[]] for part in hotel['ground'])
            rows.append([base, b['height'], ring, b.get('holes',[])])
    return rows


def sync_catalog():
    source = json.loads(SOURCE.read_bytes())
    cat = CATALOG.read_text()
    entry = next(e for e in json.loads(cat)['entries'] if e['id']==source['id'])
    encode = lambda obj: json.dumps(obj,ensure_ascii=False,separators=(',',':'))
    # Leave all unrelated asset registrations byte for byte unchanged.
    old = encode(entry)
    assert cat.count(old)==1
    entry['walls']=walls(source,json.loads(OUT.read_bytes()))
    entry['revision']=hashlib.sha256(SOURCE.with_suffix('.glb').read_bytes()).hexdigest()[:12]
    CATALOG.write_text(cat.replace(old,encode(entry)))


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sync-catalog',action='store_true',
        help='Use after rebuilding the matching sinar-mas-plaza.glb')
    if parser.parse_args().sync_catalog:
        sync_catalog()
    else:
        OUT.write_text(json.dumps(model(),separators=(',',':'))+'\n')
