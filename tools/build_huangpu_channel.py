"""Bake Huangpu water-only reaches and a downstream axis from the game's OSM survey.

Run from the repository root with pyosmium and Shapely 2:
python tools/build_huangpu_channel.py /path/to/shanghai-20261129.osm.pbf
Input attribution: © OpenStreetMap contributors, ODbL 1.0. Coordinates match
flight-water.json (east/south metres), which also provides islands and quays.
"""
import argparse
import json
import math
from pathlib import Path

import osmium
import shapely
from shapely.geometry import LineString, Point, Polygon, box

from build_course_scenery import local
from build_flight_water import RIVERBANKS
from build_shared_city_tiles import parts

# Connected, digitised upstream to downstream. The second way enters the
# Yangtze; the bank polygons terminate the water mask at that confluence.
AXIS_WAYS = (47088277, 262965848)


class Survey(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.factory = osmium.geom.WKBFactory()
        self.axis = {}
        self.banks = {}

    def way(self, way):
        if way.id in AXIS_WAYS:
            if way.tags.get('waterway') != 'river' or way.tags.get('name') != '黄浦江':
                raise ValueError(f'Check source axis {way.id}')
            self.axis[way.id] = list(local(shapely.from_wkb(self.factory.create_linestring(way))).coords)

    def area(self, area):
        ident = area.orig_id() * (1 if area.from_way() else -1)
        if ident in RIVERBANKS:
            self.banks[ident] = shapely.make_valid(local(shapely.from_wkb(self.factory.create_multipolygon(area))))


def encode_ring(ring, x, z):
    last = (10*x,10*z)
    result = []
    for px,pz in list(ring.coords)[:-1]:
        point = round(px*10), round(pz*10)
        if not result or point != last:
            result.extend((point[0]-last[0], point[1]-last[1]))
            last = point
    return result


def build(pbf):
    source = Survey()
    source.apply_file(str(pbf), locations=True, idx='flex_mem')
    coordinates = list(source.axis[AXIS_WAYS[0]])
    for ident in AXIS_WAYS[1:]:
        pts = source.axis[ident]
        if pts[0] != coordinates[-1]:
            raise ValueError('Disconnected downstream axis')
        coordinates += pts[1:]
    axis = LineString(coordinates)
    ids = [i for i,g in source.banks.items() if g.intersection(axis).length>25]
    if 71118583 not in ids or 8002009 in ids:
        raise ValueError('Unexpected Suzhou–Huangpu mouth')
    main = shapely.union_all([source.banks[i] for i in ids],grid_size=.02)
    # The upstreammost OSM water area is shared with Hengliaojing. Cut it at
    # the start of the Huangpu centreline with a cross-section through its banks.
    a,b = coordinates[:2]
    dx,dz = (b[0]-a[0])/math.dist(a,b),(b[1]-a[1])/math.dist(a,b)
    upstream = Polygon([(a[0]+dx*t-dz*n, a[1]+dz*t+dx*n)
                        for t,n in [(0,-10000),(0,10000),(-10000,10000),(-10000,-10000)]])
    main = main.difference(upstream.intersection(source.banks[8002753]))
    # Match the extant render survey before simplifying tile-local boundary data.
    survey = json.loads(Path('dist/assets/city-world/flight-water.json').read_bytes())
    size = survey['size']
    selected = []
    shoreline_zone = main.buffer(400)
    for key, polygons in survey['tiles'].items():
        x,z = (int(v)*size for v in key.split('_'))
        tile = box(x,z,x+size,z+size)
        if shoreline_zone.intersects(tile):
            for outer,holes in polygons:
                wet = shapely.make_valid(Polygon(outer,holes))
                if shoreline_zone.intersects(wet):
                    selected.append(wet)
    # Use the existing centimetre-rounded water edges. The narrow buffer merely
    # reconciles shoreline rounding/simplification; it also avoids tiny overlay
    # slivers between the two generations of city polygons.
    full_water = shapely.union_all(selected,grid_size=.1)
    water = full_water.intersection(main.buffer(.5))
    water = water.simplify(.55,preserve_topology=True)
    l,t,r,b = water.bounds
    tiles = {}
    for ix in range(math.floor((l-3)/size),math.floor((r+3)/size)+1):
        for iz in range(math.floor((t-3)/size),math.floor((b+3)/size)+1):
            x,z = ix*size,iz*size
            # Retain a little of the next tile to make edge tolerance independent
            # of the side from which an exact 1024 m boundary is approached.
            patch = water.intersection(box(x-3,z-3,x+size+3,z+size+3))
            rings=[]
            for polygon in parts(patch,'Polygon'):
                if polygon.area<.18:
                    continue
                shell = encode_ring(polygon.exterior,x,z)
                if len(shell)>=6:
                    holes=[encode_ring(h,x,z) for h in polygon.interiors]
                    rings.append([shell,*[h for h in holes if len(h)>=6]])
            if rings:
                tiles[f'{ix}_{iz}'] = rings
    # The confluence and adjoining pieces must be united first: a cross-section
    # of a named OSM way is not a physical bank. Close sub-metre seams between older adjacent OSM outlines
    # introduced by clipping/rounding, and leave out unsurveyed terminal mouths.
    atlas = box(*json.loads(Path('dist/assets/city-world/ground.json').read_bytes())['extent'])
    ends = [Point(coordinates[0])]
    for span in parts(axis.intersection(main),'LineString'):
        if span.length>1:
            ends.append(Point(span.coords[-1]))
    mouth = max(ends,key=lambda pt:axis.project(pt))
    supported = main.buffer(2).difference(Point(coordinates[0]).buffer(800)).difference(mouth.buffer(1000))
    wet_bank = full_water.buffer(1.25,quad_segs=2).buffer(-1.25,quad_segs=2).boundary
    edges = wet_bank.intersection(supported).difference(atlas.boundary.buffer(1))
    confirmed=[]
    def report(segment):
        if len(segment)<2:
            return
        line=LineString(segment).simplify(.85)
        if line.length<3:
            return
        pts=list(line.coords)
        values=[]
        a=b=0
        for x,z in pts:
            c,d=round(x*10),round(z*10)
            if not values or (c,d)!=(a,b):
                values.extend((c-a,d-b))
                a,b=c,d
        if len(values)>=4:
            confirmed.append(values)
    for edge in parts(edges,'LineString'):
        segment=[]
        for a,b in zip(edge.coords,list(edge.coords)[1:]):
            # A local scenery tile occasionally stops immediately next to an
            # unsurveyed side basin. Do not make that artificial straight edge
            # into a wall, even if it only covers a fraction of the tile.
            tile_cut=any(abs(a[k]-round(a[k]/size)*size)<.26 and abs(b[k]-a[k])<.26 for k in [0,1])
            if tile_cut:
                report(segment)
                segment=[]
            else:
                if not segment: segment=[a]
                segment.append(b)
        report(segment)
    # Classify a mouth only where another drawn water surface actually abuts
    # the named main channel. Eroding the combined wet footprint removes small
    # discrepancies between its banks and the complete OSM land/water boundary.
    # Expand back to both ends of each open mouth so shared corner vertices on
    # the adjoining river get the same tide as the main channel.
    wet_interior = full_water.buffer(-1.6,quad_segs=2)
    junctions = main.boundary.intersection(wet_interior)
    confluences = []
    for opening in parts(junctions,'LineString'):
        if opening.length<4.5: continue
        nearby = full_water.intersection(opening.buffer(335)).difference(main)
        for branch in parts(nearby,'Polygon'):
            if branch.area<20 or branch.distance(opening)>.25: continue
            # A harbour across a strip of dry land must remain unaffected.
            if branch.intersection(opening.buffer(1.8)).area<5: continue
            cover = branch.buffer(.8,quad_segs=2).simplify(.38)
            datum = [list(q) for q in [cover.exterior.coords,*[hole.coords for hole in cover.interiors]]]
            mouths = list(opening.simplify(.4).coords)
            def path(points):
                values=[]
                px=pz=0
                for x,z in points:
                    nx,nz=round(x*10),round(z*10)
                    if values and (nx,nz)==(px,pz): continue
                    values.extend((nx-px,nz-pz))
                    px,pz=nx,nz
                return values
            confluences.append([path(mouths),*[path(q[:-1]) for q in datum]])
    coords = [[round(x,1),round(z,1)] for x,z in coordinates]
    return {'size':size,'axis':coords,'tiles':tiles,'ways':AXIS_WAYS,'banks':sorted(ids),'banksXZ':confirmed,'confluences':confluences}


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path)
    parser.add_argument('--out',type=Path,default=Path('src/huangpu-channel.json'))
    args = parser.parse_args()
    result = build(args.pbf)
    args.out.write_text(json.dumps(result,separators=(',',':'))+'\n')
    print(f"{len(result['axis'])} axis points; {len(result['tiles'])} wet tiles; {args.out.stat().st_size} bytes")
