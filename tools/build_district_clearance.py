"""Register ground-level facades and roadside furniture against the actual public road beds.

Run at the repository root with Python 3, pyosmium, Shapely 2 and the Shanghai
OSM extract used for the city tiles. Corrections are applied after the main
course and neighbourhood surveys, so native races and city streaming agree.
"""
import argparse
from collections import Counter
from itertools import chain, pairwise
import json
from pathlib import Path
import subprocess
import tempfile

import numpy as np
import osmium
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import nearest_points

from build_drivable_clearance import read, pieces, point_key, shape_key
from build_city_network import project
from build_local_street_network import CLOSED, NO_MOTOR, car_access
from build_district_road_sections import district_polygons
from local_carriageway_clearance import edge_points

ASSETS = Path('dist/assets')
TARGET = Path('src/district-clearance.json')
MOTOR = {'motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street','service'}


class Survey(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.roads, self.passages, self.upper = set(), set(), set()
        self.gates = []

    def node(self, node):
        # Preserve mapped barriers at controlled entrances and railway crossings.
        if (node.tags.get('barrier') in CLOSED or node.tags.get('railway') == 'level_crossing') and node.location.valid():
            self.gates.append(Point(project(node.location.lon, node.location.lat)))

    def building(self, obj, identity):
        t = obj.tags
        if 'building' not in t and 'building:part' not in t:
            return
        if (t.get('railway') == 'station' and t.get('building') == 'transportation'
                or t.get('building') in ('roof', 'carport', 'bridge')
                or t.get('amenity') == 'fuel' and t.get('layer') == '1'
                or t.get('layer', '0') in ('1','2','3','4','5')):
            self.upper.add(identity)

    def relation(self, obj):
        self.building(obj, -obj.id)

    def way(self, obj):
        self.building(obj, obj.id)
        t = obj.tags
        if (t.get('highway','').removesuffix('_link') not in MOTOR or car_access(t) in NO_MOTOR
                or t.get('area') == 'yes' or t.get('indoor') == 'yes' or t.get('location') == 'underground'
                or t.get('layer','0') != '0' or t.get('tunnel','no') not in ('no','building_passage')
                or t.get('service') in ('parking_aisle','driveway','drive-through','emergency_access')):
            return
        self.roads.add(obj.id)
        if t.get('covered') == 'yes' or t.get('tunnel') == 'building_passage':
            self.passages.add(obj.id)


def decoded_buildings():
    root = ASSETS/'streets/hengfu/buildings'
    for tile, revision in read(Path('src/wukang-building-tiles.json')).items():
        tx,tz = map(int,tile.split('_'))
        for identity, height, base, style, loops, tags in read(root/(tile+'.'+revision+'.json.gz'))['rows']:
            rings = []
            for deltas in loops:
                x,z = tx*10240,tz*10240
                ring = []
                for dx,dz in zip(deltas[::2],deltas[1::2]):
                    x+=dx; z+=dz
                    ring.append([x/10,z/10])
                rings.append(ring)
            yield [height,rings[0],base,style,rings[1:],identity,tags]


def scene_rows():
    rows, crowns, water = [], {}, []
    def trees(points):
        for row in points:
            crowns[point_key(row)] = row[:2]
    for file in sorted((ASSETS/'city-world/tiles').glob('*_*.json')):
        tile = read(file)
        rows.extend(tile['b'])
        trees(tile.get('t',[]))
        water.extend(Polygon(ring,holes) for ring,holes in tile['w'] if len(ring)>=3)
    # The Bund native race keeps a legacy OpenMapTiles frontage outside the
    # two detailed waterfront windows. Its metre-rounded rings differ from
    # the corresponding city tiles; register the actual displayed outlines.
    legacy = read(ASSETS/'city-world/building-uses.json.gz')['legacy']
    waterfront = read(ASSETS/'shanghai/districts.json')
    info = read(ASSETS/'shanghai/bund-info.json')
    for building in waterfront['buildings']:
        if building.get('covered') and not building.get('front'): continue
        oid = building['id']
        identity = int(oid[1:]) * (-1 if oid.startswith('r') else 1)
        polygons = info['retainedPoly'] if oid==info['sourceBuildingId'] else building['poly']
        for outer,*holes in polygons:
            rows.append([building['h'],outer,building.get('base',.08),0,holes,identity])
    windows = waterfront['bounds']
    for i,(h,base,ring) in enumerate(read(ASSETS/'city.json')['buildings']):
        if len(ring)<3: continue
        x,z = (sum(p[k] for p in ring)/len(ring) for k in (0,1))
        if not any(w<=x<=e and n<=z<=s for w,n,e,s in windows):
            rows.append([h,ring,base,0,[],legacy[i][0]])
    for file in sorted((ASSETS/'routes').glob('*/city.json')):
        for h,base,ring,style,holes,identity,*_ in read(file)['buildings']:
            rows.append([h,ring,base,style,holes,identity])
    for file in sorted((ASSETS/'routes').glob('*/canopy.json')):
        trees(read(file)['crowns'])
    for path in ('shanghai/yanan/corridor.json.gz','streets/hengfu/blocks.json.gz','streets/hengfu/huashan-blocks.json.gz'):
        overlay = read(ASSETS/path)
        rows.extend(overlay['rows']); trees(overlay.get('crowns',[]))
    rows.extend(decoded_buildings())
    sites = read(Path(__file__).parent/'surveys/subsurface-building-sites.json')['sites']
    surface = []
    for row in rows:
        site = sites.get(str(row[5]))
        if site is None:
            surface.append(row)
        else:
            for wing in site['aboveGround']:
                outer,*holes = wing['rings']
                surface.append([wing['height'],outer,0,0,holes,wing['id']])
    return surface,crowns,water


def registered(rows, course):
    # The older survey may split a parcel before it reaches this pass.
    by_key = {}
    for h,outer,base,_,holes,identity,*_ in rows:
        base = max(base,course['floors'].get(str(identity),base))
        if base>=2.36 or h<=.10:
            continue
        for rings in course['shells'].get(shape_key(identity,outer),[[outer,*holes]]):
            key = shape_key(identity,rings[0])
            variants = by_key.setdefault(key,[])
            if rings not in variants:
                variants.append(rings)
    # Pieces of a multipart building can share an ID, first vertex and vertex
    # count. Applying the other piece's local offsets folds a whole wall across
    # the street. Only ambiguous shells need a longer coordinate-based key.
    for key,variants in by_key.items():
        identity = int(key.split('/',1)[0])
        for rings in variants:
            suffix = '#' + '|'.join(';'.join(map(point_key,loop)) for loop in rings) if len(variants)>1 else ''
            yield key+suffix,identity,rings[0],rings[1:]


def cut_rings(polygon, source):
    original = {tuple(p):i for i,p in enumerate(chain.from_iterable(source))}
    dx,dz = source[0][0]
    def encode(coords):
        result = []
        for x,z in list(coords)[:-1]:
            xy = (round(x,2),round(z,2))
            index = original.get(xy)
            result.append(index if index is not None else [round((xy[0]-dx)*100),round((xy[1]-dz)*100)])
        return result
    return [[encode(p.exterior.coords),*[encode(r.coords) for r in p.interiors]]
            for p in sorted(pieces(polygon,'Polygon'),key=lambda p:-p.area) if p.area>.10]


def registered_shape(components, source):
    points=list(chain.from_iterable(source))
    x,z=source[0][0]
    shapes=[]
    for poly in components:
        loops=[[points[p] if isinstance(p,int) else (x+p[0]/100,z+p[1]/100)
                for p in ring] for ring in poly]
        shapes.append(shapely.make_valid(Polygon(loops[0],loops[1:])))
    return shapely.union_all(shapes)


def register_fences(course, area, index, roads, directions, gates):
    """Trim only transverse rail segments entering an ordinary driving lane."""
    patches = {}
    checked = set()
    entrances = shapely.STRtree(gates)
    for path in sorted((ASSETS/'routes').glob('*/city.json')):
        for kind,points,height,layer,*_ in read(path).get('barriers',[]):
            if layer or height <= .1 or len(points)<2:
                continue
            for line in course['fences'].get(shape_key(kind,points), [points]):
                key = shape_key(kind,line)
                if key in checked: continue
                checked.add(key)
                if not area.intersects(LineString(line)): continue
                retained, changed = [], False
                for a,b in pairwise(line):
                    segment = LineString([a,b])
                    if segment.length < .005: continue
                    dx,dz = b[0]-a[0],b[1]-a[1]
                    cuts = []
                    for i in index.query(segment,predicate='intersects'):
                        vx,vz = directions[i]
                        if (dx*vx+dz*vz)**2 >= .75**2 * (vx*vx+vz*vz) * segment.length**2:
                            continue
                        contact = segment.intersection(roads[i])
                        # A wall grazing the gutter, or a real barrier at a
                        # restricted access node, stays in its mapped place.
                        if contact.length < .40 or len(entrances.query(contact,predicate='dwithin',distance=4)):
                            continue
                        cuts.append(roads[i])
                    if cuts:
                        changed = True
                        visible = segment.difference(shapely.union_all(cuts).buffer(.10))
                        segments = sorted(pieces(visible,'LineString'),key=lambda g:segment.project(Point(g.coords[0])))
                    else:
                        segments = [segment]
                    for part in segments:
                        coords = [[round(x,2),round(z,2)] for x,z in part.coords]
                        if retained and retained[-1][-1]==coords[0]: retained[-1].extend(coords[1:])
                        else: retained.append(coords)
                if changed:
                    patches[key] = [r for r in retained if LineString(r).length>.18]
    return patches


def public_drive_envelopes(network, allowed, zone):
    # The navigation mesh keeps a continuous usable strip around an edge,
    # including its endpoints and bends. Locally authored street areas can
    # replace individual background quads, especially around Wukang Mansion.
    # Preserve those established lanes when they cross a district boundary.
    data = read(network)
    polygons, ways = [], []
    for edge in data['edges']:
        way = data['ways'][edge[2]][0]
        if way not in allowed: continue
        points = edge_points(data,edge)
        if len(points)<2: continue
        axis = LineString(points)
        if not zone.intersects(axis): continue
        swept = axis.buffer(edge[3]/20+.025,quad_segs=8).intersection(zone)
        if not swept.is_empty:
            polygons.append(swept)
            ways.append(way)
    return polygons,ways


def register(pbf, network):
    survey = Survey(); survey.apply_file(str(pbf))
    regions = district_polygons()
    precinct = read(ASSETS/'streets/hengfu/pavements.json.gz')['survey']
    zone = Point(precinct['center']).buffer(precinct['radius']+20)
    shapely.prepare(zone)
    # Trees shifted away from a road must still clear nearby parcels on the
    # other side of the administrative line, including frontages set back from it.
    area = shapely.union_all([*regions.values(),zone])
    shapely.prepare(area)
    for region in regions.values(): shapely.prepare(region)
    drive, drive_ids = public_drive_envelopes(network,survey.roads,zone)
    raw = json.loads(subprocess.check_output(['node','tools/district-clearance-surfaces.mjs'],
                                            input=json.dumps(sorted(survey.roads)).encode()))
    roads,ids,directions = [],[],[]
    for way,*xz in raw:
        surface = Polygon(zip(xz[::2],xz[1::2]))
        if not surface.is_valid: surface = shapely.make_valid(surface)
        if surface.area>.01 and area.intersects(surface):
            roads.append(surface); ids.append(way)
            # sideStreet writes left A, left B, right B, right A.
            if len(xz)==8:
                ax,az,bx,bz,cx,cz,dx,dz = xz
                directions.append((bx+cx-ax-dx,bz+cz-az-dz))
            else:
                directions.append((0,0))
    rendered_faces = len(roads)
    roads.extend(drive); ids.extend(drive_ids); directions.extend([(0,0)]*len(drive))
    roads = np.array(roads,dtype=object)
    index = shapely.STRtree(roads)
    del raw
    course = read(Path('src/drivable-clearance.json'))
    rows,crowns,ponds = scene_rows()
    shells,solids = {},[]
    previous = read(TARGET) if TARGET.exists() else {}
    count = Counter(); after = 0; worst = 0; total = 0
    for sig,identity,outer,holes in registered(rows,course):
        f = shapely.make_valid(Polygon(outer,holes))
        if f.is_empty or not area.intersects(f): continue
        total += 1
        hits = index.query(f,predicate='intersects')
        if not len(hits): solids.append(f); continue
        mask = shapely.union_all(roads[hits])
        overlap = f.intersection(mask).area
        if overlap < .02:
            solids.append(f); continue
        # Include the edge furniture clearance of 0.25 m. A façade coping
        # or window sill can project 0.15 m beyond the mapped footprint.
        nearby = index.query(f.buffer(.30),predicate='intersects')
        cut = shapely.union_all(roads[nearby]).buffer(.25,quad_segs=3,join_style='mitre')
        remaining = shapely.set_precision(f.difference(cut),.01)
        components = cut_rings(remaining,[outer,*holes])
        covered = identity in survey.upper or any(ids[j] in survey.passages for j in hits)
        old = previous.get('shells',{}).get(sig)
        if old and old[0]==int(covered) and old[1]!=components:
            # Keep a registered facade through incidental centimetre rounding
            # of a tessellated street. Recheck the original footprint against
            # the actual road, including its edge furniture clearance.
            retained = registered_shape(old[1],[outer,*holes])
            if (not retained.is_empty and not remaining.is_empty and retained.distance(mask)>.22
                    and retained.hausdorff_distance(remaining)<.03
                    and retained.symmetric_difference(remaining).area<max(.25,remaining.length*.004)):
                components=old[1]
                remaining=retained
        # For an actual upper storey, railway station, canopy or mapped
        # covered passage, keep its entire roof and exterior above the opening.
        shells[sig] = [int(covered), components]
        solids.extend(pieces(remaining,'Polygon'))
        after += remaining.intersection(mask).area > .02
        worst = max(worst,overlap)
        for rid,region in regions.items():
            if region.intersects(f): count[rid]+=1
    # For moving a tree or a fixture, a road in another renderer still counts.
    # Include all retained major ground lanes even where their source way has
    # been replaced by the main course and the background emits no asphalt.
    relocation = list(roads)
    for _,main,bank in json.loads(subprocess.check_output(['node','tools/drivable-strips.mjs'])):
        for stations in (main,bank):
            for a,b in zip(stations,stations[1:]):
                if not a or not b or None in a or None in b or min(a[4],b[4])>2 or max(a[4],b[4])<-.3: continue
                f=Polygon([a[:2],a[2:4],b[2:4],b[:2]])
                if f.area>.01: relocation.append(shapely.make_valid(f))
    static = np.array([*relocation,*solids,*ponds],dtype=object)
    occupied = shapely.STRtree(static)
    def safe_spot(p,radius,limit):
        obstacles = static[occupied.query(p.buffer(limit+radius+1),predicate='intersects')]
        local = shapely.union_all([shapely.make_valid(o) for o in obstacles]).buffer(radius+.20)
        if not local.covers(p): return p
        out = nearest_points(p,local.boundary)[1]
        return out if p.distance(out)<limit else None
    trees, fixtures = {},{}
    for key,coordinates in crowns.items():
        p = Point(course['trees'].get(key,coordinates))
        if not area.intersects(p) or not len(index.query(p.buffer(.17),predicate='intersects')): continue
        out = safe_spot(p,.22,22)
        old = previous.get('trees',{}).get(key)
        if old and out and Point(old).distance(out)<.025 and not occupied.query(Point(old).buffer(.22),predicate='intersects').size:
            trees[key]=old
        else:
            trees[key]=[round(out.x,2),round(out.y,2)] if out else None
    fixture_rows = json.loads(subprocess.check_output(['node','tools/drivable-strips.mjs','--fixtures']))
    for road,kind,x,z,(cx,h,cz),corners in fixture_rows:
        key=road+'/'+kind+'/'+point_key([x,z])
        dx,dz=course['fixtures'].get(key,[0,0])
        p=Point(cx+dx,cz+dz)
        if not area.intersects(p) or h<-.2 or h>1.3: continue
        footprint=Polygon([(px+dx,pz+dz) for px,pz in corners])
        if not len(index.query(footprint,predicate='intersects')): continue
        radius=max(p.distance(Point(v)) for v in footprint.exterior.coords)
        dest=safe_spot(p,radius,24)
        if dest: fixtures[key]=[round(dest.x-cx,2),round(dest.y-cz,2)]
    fences=register_fences(course,area,index,roads,directions,survey.gates)
    result={'shells':shells,'trees':trees,'fixtures':fixtures,'fences':fences}
    print(dict(roadWays=len(set(ids)), roadFaces=rendered_faces, publicDrivingEdges=len(drive), testedShells=total, conflictShapes=len(shells),
               regionCounts=dict(count), documentedOverhangs=sum(r[0] for r in shells.values()),
               after=after, largestIntersectionM2=round(worst,2), trees=len(trees), fixtures=len(fixtures), transverseFences=len(fences)))
    assert not after
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pbf',type=Path,required=True)
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--network',type=Path,default=ASSETS/'local-streets/network.json')
    args=parser.parse_args(); result=register(args.pbf,args.network)
    if args.check:
        if read(TARGET)!=result: raise SystemExit('Stale district carriageway registration')
    else:
        with tempfile.NamedTemporaryFile('w',dir=TARGET.parent,delete=False) as staging:
            staging.write(json.dumps(result,sort_keys=True,separators=(',',':'))+'\n')
        staged_path = Path(staging.name)
        staged_path.chmod(0o644)
        staged_path.replace(TARGET)
