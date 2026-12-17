"""Build the STIEI Fengxian campus plan in Shanghai game metres.

Usage: python tools/build_fengxian_campus.py /path/to/shanghai.osm.pbf
Only the traced vectors ship. The reference photos, orthophotos and student
manual are not texture assets. The aerial survey uses x east, z south; a
survey coordinate (0,0) corresponds to game (17700,32550).
"""
import argparse
import json
from math import cos, floor, pi, sin
from pathlib import Path

import osmium
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

from build_city_network import project

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = (17700, 32550)
BOUNDARY = 538414881
OBS = json.loads((ROOT / 'tools/surveys/fengxian-campus.json').read_text())


def absolute(points):
    return [[round(x + ORIGIN[0], 2), round(z + ORIGIN[1], 2)] for x, z in points]


def ring(points):
    return points[:-1] if points[0] == points[-1] else points


def compile_campus(pbf):
    grounds = [absolute(contour) for contour in OBS['grounds']]
    buildings, surfaces, paths, boundary = [], [], [], []
    named = OBS['osmBuildings']

    class Campus(osmium.SimpleHandler):
        def way(self, way):
            tags = way.tags
            oid = way.id
            if not (str(oid) in named or oid == BOUNDARY or tags.get('highway') or oid in (538415988,538422821)):
                return
            if not way.nodes or not way.nodes[0].location.valid():
                return
            lon, lat = way.nodes[0].lon, way.nodes[0].lat
            if not (121.679 < lon < 121.705 and 30.92 < lat < 30.934):
                return
            points = [[round(q, 2) for q in project(n.lon,n.lat)] for n in way.nodes if n.location.valid()]
            if len(points) < 2:
                return
            if oid == BOUNDARY:
                boundary.extend(ring(points))
            elif str(oid) in named:
                kind, name, floors, height = named[str(oid)]
                item = dict(id=oid, kind=kind, name=name, floors=floors, height=height, ring=ring(points))
                if kind == 'library':
                    item['external'] = True
                buildings.append(item)
            elif oid in (538415988, 538422821):
                kind = 'football' if oid == 538415988 else 'courts'
                surfaces.append(dict(id=oid, kind=kind, name='西侧足球场' if kind=='football' else '室外篮球场', ring=ring(points)))
            elif oid in OBS['mappedPaths']:
                if tags.get('area') == 'yes':
                    surfaces.append(dict(id=oid, kind='paving', ring=ring(points), mapped=True))
                else:
                    paths.append(dict(mappedWay=oid, kind='walk', name=tags.get('name', ''), points=points,
                                      width=2.0 if tags.get('highway') in ('path','footway') else 4.5))
    Campus().apply_file(str(pbf), locations=True, idx='flex_mem')
    assert boundary and len(buildings) == len(named)
    for item in OBS['additionalBuildings']:
        entry = dict(item, ring=absolute(item['ring']))
        if 'holes' in item:
            entry['holes'] = [absolute(hole) for hole in item['holes']]
        buildings.append(entry)
    assert all(Polygon(b['ring'], b.get('holes', [])).is_valid for b in buildings)
    area = unary_union([Polygon(r) for r in grounds]).buffer(12)
    roads = []
    xmin, zmin, xmax, zmax = area.bounds
    for x in range(floor(xmin/1024),floor(xmax/1024)+1):
        for z in range(floor(zmin/1024),floor(zmax/1024)+1):
            tile = ROOT/f'dist/assets/city-world/tiles/{x}_{z}.json'
            for rank,width,points,grade,style,way in json.loads(tile.read_text())['r']:
                if grade == 0 and style == 0:
                    line = LineString(points)
                    if line.intersects(area):
                        roads.append(line.buffer(width/2+.22, cap_style='flat'))
    def coords(poly):
        return [[round(x,2),round(z,2)] for x,z in poly.coords[:-1]]
    # Some older OSM walls meet the shared city's estimated asphalt edge.
    # Register the last few decimetres to the same paved face used for driving.
    motor_surface = unary_union(roads)
    for b in buildings:
        walls = Polygon(b['ring'], b.get('holes',[]))
        if not walls.intersects(motor_surface):
            continue
        fitted = walls.difference(motor_surface)
        if fitted.geom_type!='Polygon' or fitted.area < .78*walls.area:
            raise ValueError(f"Substantial road or building conflict at {b['id']}")
        b['ring'] = coords(fitted.exterior)
        if fitted.interiors:
            b['holes'] = [coords(h) for h in fitted.interiors]
    footprint = unary_union([Polygon(b['ring'], b.get('holes',[])) for b in buildings])
    occupied = unary_union([footprint.buffer(.15), motor_surface])
    for item in OBS['surfaces']:
        shape = Polygon(absolute(item['ring'])).difference(occupied)
        for part in getattr(shape,'geoms',[shape]):
            if part.geom_type!='Polygon' or part.area<2:
                continue
            entry = dict(item,ring=coords(part.exterior))
            if part.interiors:
                entry['holes'] = [coords(h) for h in part.interiors]
            surfaces.append(entry)
    for item in OBS['paths']:
        line = LineString(absolute(item['points']))
        free = line.difference(occupied.buffer(item['width']/2+.1))
        for piece in getattr(free, 'geoms', [free]):
            if piece.geom_type == 'LineString' and piece.length >= 3:
                points = [[round(x,2),round(z,2)] for x,z in piece.coords]
                paths.append(dict(item, points=points))
    tracks = [dict(item, center=absolute([item['center']])[0]) for item in OBS['tracks']]
    for t in tracks:
        ux, uz = t['axis']
        def oval(r):
            points = []
            for sign, start in [(1,0),(-1,pi)]:
                for k in range(25):
                    a = start + pi*k/24
                    along = sign*t['straight']/2 + sin(a)*r
                    across = cos(a)*r
                    points.append([round(t['center'][0]+ux*along+uz*across,2),
                                   round(t['center'][1]+uz*along-ux*across,2)])
            return points
        inner = oval(t['radius']-t['lanes']*t['laneWidth'])
        sports = unary_union([Polygon(s['ring']) for s in surfaces if s['kind']=='football'])
        margins = Polygon(inner).difference(sports)
        for piece in getattr(margins,'geoms',[margins]):
            if piece.geom_type=='Polygon' and piece.area>1:
                surfaces.insert(0,dict(kind='infield',ring=coords(piece.exterior),
                                       holes=[coords(h) for h in piece.interiors]))
        surfaces.insert(1,dict(kind='track',name=t['name'],ring=oval(t['radius']),
                               holes=[inner]))
    return dict(boundary=boundary, grounds=grounds, origin=list(ORIGIN), buildings=sorted(buildings,key=lambda b:str(b['id'])),
                surfaces=surfaces, paths=paths, tracks=tracks, sources=OBS['sources'],
                notes=OBS['notes'], replacesRoadWays=[])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path)
    data = compile_campus(parser.parse_args().pbf)
    target = ROOT / 'dist/assets/shanghai/fengxian-campus.json'
    target.write_text(json.dumps(data, ensure_ascii=False, separators=(',',':'))+'\n')
    print(len(data['buildings']), 'buildings;', len(data['surfaces']), 'surfaces;',len(data['paths']),'paths')
