"""Build sparse street-level corrections against the rendered Shanghai driving lanes.

Run from the game directory with Python 3 and Shapely 2. Generic footprints,
collidable exteriors and roadside props use the same corrections in both scenes.
The original building IDs, courtyards and unrelated levels are retained.
"""
import gzip
import json
import subprocess
import argparse
from pathlib import Path
from shapely import STRtree, make_valid, union_all
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import nearest_points

assets = Path('dist/assets')
target = Path('src/drivable-clearance.json')


def read(path):
    raw = path.read_bytes()
    return json.loads(gzip.decompress(raw) if path.suffix == '.gz' else raw)


def round_ring(ring):
    return [[round(x, 2), round(z, 2)] for x, z in list(ring.coords)[:-1]]


def pieces(shape, kind):
    if shape.is_empty:
        return []
    if shape.geom_type == kind:
        return [shape]
    return [p for g in getattr(shape, 'geoms', []) for p in pieces(g, kind)]


def point_key(p):
    # Source coordinates are decimal metres. Match JavaScript Math.round.
    import math
    return ','.join(str(math.floor(v * 100 + .5)) for v in p[:2])


def shape_key(identity, ring):
    return str(identity) + '/' + point_key(ring[0]) + '/' + str(len(ring))


class LaneSurvey:
    def __init__(self):
        strips = json.loads(subprocess.check_output(['node', 'tools/drivable-strips.mjs']))
        self.quads, self.heights = [], []
        for _, main, bank in strips:
            for rows in (main, bank):
                for a, b in zip(rows, rows[1:]):
                    if not a or not b or None in a or None in b:
                        continue
                    poly = Polygon([a[:2], a[2:4], b[2:4], b[:2]])
                    if poly.area < .01:
                        continue
                    self.quads.append(poly if poly.is_valid else make_valid(poly))
                    self.heights.append((min(a[4], b[4]), max(a[4], b[4])))
        self.index = STRtree(self.quads)

    def overlap(self, shape, low, high):
        hits = self.index.query(shape, predicate='intersects')
        return [i for i in hits if low < self.heights[i][1] + 2.35 and high > self.heights[i][0] + .09]

    def envelope(self, hits):
        return union_all([self.quads[i] for i in hits])


def build(check=False):
    roads = LaneSurvey()
    floors, shells, fences, trees = {}, {}, {}, {}
    seen = set()
    def shell(row):
        h, ring, base, _, holes, identity = row[:6]
        if len(ring) < 3:
            return
        # The S20 route extract lost the layer=3 station's lower floor. Reuse
        # the alignment already present on the same OSM object in city streaming.
        if identity == 460289574:
            floors[str(identity)] = 10.9
            return
        key = shape_key(identity, ring)
        check = (key,base,h)
        if check in seen:
            return
        seen.add(check)
        footprint = Polygon(ring, holes)
        if not footprint.is_valid:
            footprint = make_valid(footprint)
        hits = roads.overlap(footprint,base,h)
        if not hits:
            return
        cut = roads.envelope(hits)
        if footprint.intersection(cut).area < .06:
            return
        # Include adjacent road quads so a rounding/chord seam cannot leave
        # a finger of facade in the next station. Keep the remaining plan intact.
        cut = roads.envelope(roads.overlap(footprint.buffer(.45),base,h)).buffer(.30,join_style='mitre')
        remaining = sorted(pieces(footprint.difference(cut),'Polygon'), key=lambda p:-p.area)
        shells[key]=[[round_ring(p.exterior),*[round_ring(r) for r in p.interiors]] for p in remaining if p.area>.12]

    def trees_along(rows):
        for x,z,*_ in rows:
            key=point_key((x,z))
            if key in trees:
                continue
            p=Point(x,z)
            if not roads.overlap(p,0,1.5):
                continue
            # Test the trunk at car height. Branches may still shade a lane.
            bed=roads.envelope(roads.overlap(p.buffer(34),0,1.5)).buffer(.55)
            q=nearest_points(p,bed.boundary)[1]
            if q.distance(p)<26:
                trees[key]=[round(q.x,2),round(q.y,2)]

    def fences_along(rows):
        for typ,points,h,layer,*_ in rows:
            key=shape_key(typ,points)
            if key in fences or len(points)<2:
                continue
            base=layer*5.45 if layer>0 else .12
            line=LineString(points)
            hits=roads.overlap(line,base,base+h)
            if not hits:
                continue
            # Keep guards along traffic islands and the centre divider. Only a
            # transverse fence/wall crossing a driving lane blocks through traffic.
            bad=[]
            for i in hits:
                q=roads.quads[i]
                if q.geom_type!='Polygon':continue
                corners=list(q.exterior.coords)
                if len(corners)!=5:continue
                dx=corners[2][0]+corners[3][0]-corners[0][0]-corners[1][0]
                dz=corners[2][1]+corners[3][1]-corners[0][1]-corners[1][1]
                for part in pieces(line.intersection(q),'LineString'):
                    a,b=part.coords[0],part.coords[-1]
                    lx,lz=b[0]-a[0],b[1]-a[1]
                    if (dx*lx+dz*lz)**2 < .84**2*(dx*dx+dz*dz)*(lx*lx+lz*lz):
                        bad.append(q)
                        break
            if bad:
                clipped=line.difference(union_all(bad).buffer(.07))
                fences[key]=[[[round(x,2),round(z,2)] for x,z in p.coords] for p in pieces(clipped,'LineString') if p.length>.18]
    for path in sorted((assets/'routes').glob('*/city.json')):
        city=read(path)
        for h,base,ring,style,holes,i,*_ in city['buildings']:
            shell([h,ring,base,style,holes,i])
        fences_along(city.get('barriers',[]))
    for path in sorted((assets/'routes').glob('*/canopy.json')):
        trees_along(read(path)['crowns'])
    for path in sorted((assets/'city-world/tiles').glob('*_*.json')):
        tile=read(path)
        for row in tile.get('b',[]):shell(row)
        trees_along(tile.get('t',[]))
    for path in ['shanghai/yanan/corridor.json.gz','streets/hengfu/blocks.json.gz']:
        data=read(assets/path)
        for row in data['rows']:shell(row)
        trees_along(data.get('crowns',[]))
    fixtures={}
    samples=json.loads(subprocess.check_output(['node','tools/drivable-strips.mjs','--fixtures']))
    for road,kind,x,z,(cx,base,cz),corners in samples:
        outline=Polygon(corners)
        if not roads.overlap(outline,base,base+1.6):
            continue
        # Include all adjoining arms, especially where survey.openAt is true.
        # Put the complete fixture, including shelter posts and bench, on land.
        anchor=Point(cx,cz)
        radius=max(anchor.distance(Point(p)) for p in corners)
        bed=roads.envelope(roads.overlap(anchor.buffer(36),base,base+1.6)).buffer(radius+.20)
        destination=nearest_points(anchor,bed.boundary)[1]
        fixtures[road+'/'+kind+'/'+point_key((x,z))]=[round(destination.x-cx,2),round(destination.y-cz,2)]
    result=dict(floors=floors,shells=shells,fences=fences,trees=trees,fixtures=fixtures)
    if check:
        if result != read(target):
            raise SystemExit('The lane survey has changed. Regenerate '+str(target)+'.')
    else:
        target.write_text(json.dumps(result,sort_keys=True,separators=(',',':'))+'\n')
    print({k:len(v) for k,v in result.items()})
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true',help='compare against the saved survey without writing')
    build(parser.parse_args().check)
