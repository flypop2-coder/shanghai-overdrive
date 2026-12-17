"""Register street-facing models and their arrivals in the common city catalog."""
import argparse
import gzip
import hashlib
import json
from collections import defaultdict
from pathlib import Path

import shapely
from shapely.geometry import LineString, Point, Polygon, box

assets = Path('dist/assets')
directory = assets / 'streets/hengfu'
catalog = assets / 'city-world/landmarks/catalog.json'


def read(path):
    raw = path.read_bytes()
    return json.loads(gzip.decompress(raw) if path.suffix == '.gz' else raw)


def district_shells():
    # A survey GLB can replace a previously imagery-derived shell under a
    # different identifier. Use actual ground walls, never a group bounding box.
    footprints = []
    for path in [directory/'blocks.json.gz', directory/'huashan-blocks.json.gz', assets/'shanghai/yanan/corridor.json.gz']:
        for _, ring, base, _, holes, ident, *_ in read(path)['rows']:
            if base < 1:
                footprints.append((ident,Polygon(ring,holes)))
    for file in (directory/'buildings').glob('*.*.json.gz'):
        x,z = map(int,file.name.split('.')[0].split('_'))
        def decode(deltas):
            dx,dz=x*10240,z*10240
            coords=[]
            for i in range(0,len(deltas),2):
                dx+=deltas[i]; dz+=deltas[i+1]
                coords.append([dx/10,dz/10])
            return coords
        for ident,_,base,_,rings,*_ in read(file)['rows']:
            if base < 1:
                footprints.append((ident,Polygon(decode(rings[0]),[decode(r) for r in rings[1:]])))
    return [i for i,p in footprints], shapely.STRtree([p for i,p in footprints])


def align_frontage_paving(entries):
    # Half-decimetre quantization can leave slivers of sidewalk inside a newly
    # registered door or party wall. Refit only affected walk polygons in place.
    walls = shapely.union_all([Polygon(r,h) for e in entries for base,_,r,h in e['walls'] if base<.5])
    path = directory/'pavements.json.gz'
    data = read(path)
    size = data['size']
    changed = False
    for cell in data['cells']:
        x,z = cell[0]*size,cell[1]*size
        tile = box(x,z,x+size,z+size)
        if not walls.intersects(tile):
            continue
        solid = walls.intersection(tile)
        kept = []
        for rings in cell[2]:
            def decode(r):
                return [(x+a/10,z+b/10) for a,b in zip(r[::2],r[1::2])]
            geom = shapely.make_valid(Polygon(decode(rings[0]),[decode(h) for h in rings[1:]]))
            if geom.intersection(solid).area<.0001:
                kept.append(rings)
                continue
            changed = True
            for part in shapely.get_parts(geom.difference(solid.buffer(.09)).intersection(tile)):
                if part.geom_type!='Polygon' or part.area<.08:
                    continue
                def encode(loop):
                    values = []
                    for a,b in list(loop.coords)[:-1]:
                        point=[round((a-x)*10),round((b-z)*10)]
                        if values[-2:]!=point:
                            values.extend(point)
                    return values
                fitted = [encode(q) for q in [part.exterior,*part.interiors]]
                if len(fitted[0])>=6:
                    kept.append([r for r in fitted if len(r)>=6])
        cell[2] = kept
    if changed:
        raw = json.dumps(data,separators=(',',':'),ensure_ascii=False).encode()
        path.write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))


def register(axes_path):
    axes = defaultdict(list)
    for way,name,pts in read(axes_path):
        axes[name].append((way,LineString(pts)))
    data = read(catalog)
    entries = {e['id']:e for e in data['entries']}
    roads = []
    for course in read(assets/'routes/catalog.json'):
        key = course['id']
        track = read(assets/('track.json' if key=='bund-lujiazui' else f'routes/{key}/track.json'))
        roads.append((key,set(track.get('osmWays',())),LineString(track['points'])))
    for link in read(assets/'city-world/network.json')['links']:
        roads.append((link['id'],set(link.get('sourceWayIds',())),LineString([p[:2] for p in link['points']])))
    ids, tree = district_shells()
    frontages = []
    files = [*sorted(directory.glob('*-entries.json')), assets/'shanghai/yanan/huashan-frontages-entries.json']
    for file in files:
        for e in read(file):
            previous = entries.get(e['id'],{})
            historic = not (e.get('street') or e.get('arrival'))
            if historic and previous.get('arrival'):
                e['arrival'] = previous['arrival']
            else:
                street = e.get('street') or e.get('arrival',{}).get('street') or ('武康路' if 'wukang-' in e['id'] else '襄阳北路' if e['id'].endswith('-church') else '长乐路')
                if e.get('arrival'):
                    arrival = e['arrival']
                else:
                    center = Point(e['center'])
                    i,line = min(axes[street],key=lambda row:row[1].distance(center))
                    point = line.interpolate(max(3,min(line.length-3,line.project(center))))
                    arrival = {'way':i,'street':street,'point':[round(point.x,2),round(point.y,2)]}
                point = Point(arrival['point'])
                candidates = [(route.distance(point),key) for key,ways,route in roads if arrival['way'] in ways]
                if candidates and min(candidates)[0] < 14:
                    arrival['course'] = min(candidates)[1]
                e['arrival'] = arrival
            if not historic:
                frontages.append(e)
                walls = shapely.union_all([Polygon(r,h) for base,top,r,h in e['walls'] if base<1])
                extra = set()
                for j in tree.query(walls,predicate='intersects'):
                    other = tree.geometries[j]
                    if other.area>2 and walls.intersection(other).area>.84*other.area:
                        extra.add(ids[j])
                e['replaceIds'] = sorted(set(e['replaceIds']) | extra)
            if e.get('kind')=='huashan-frontage':
                e['credit']='assets/streets/hengfu/frontage-sources.html#yanan'
            if e['id'] == 'hengfu-sta-campus':
                donor = entries.pop('yuyuan-changle-huashan-site-2',None)
                if donor:
                    e['replacesNative'] = {'url':donor['url'],'roots':donor['roots']}
                    e['replaceIds'] = sorted(set(e['replaceIds']) | set(donor['replaceIds']))
                else:
                    e['replacesNative'] = previous['replacesNative']
            e['revision'] = hashlib.sha256((Path('dist')/e['url']).read_bytes()).hexdigest()[:12]
            entries[e['id']] = e
    align_frontage_paving(frontages)
    data['entries'] = list(entries.values())
    catalog.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('axes',type=Path)
    register(parser.parse_args().axes)
