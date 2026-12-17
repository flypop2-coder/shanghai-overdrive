"""Clip real small-river shores to Shanghai's rendered surface water (OSM, ODbL)."""
import argparse
import gzip
import json
from pathlib import Path

import osmium
import shapely
from shapely.geometry import Polygon, box
from build_course_scenery import local
from build_shared_city_tiles import parts
from build_flight_water import RIVERBANKS


class Waterways(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.factory=osmium.geom.WKBFactory()
        self.water=[]
        self.main=[]

    def area(self,area):
        t=area.tags
        ident=area.orig_id()*(1 if area.from_way() else -1)
        if ident in RIVERBANKS or t.get('name') in ('黄浦江','长江'):
            dest=self.main
        elif t.get('water') in ('river','stream','canal') or t.get('waterway')=='riverbank':
            dest=self.water
        else:
            return
        try:
            dest.append(shapely.make_valid(local(shapely.from_wkb(self.factory.create_multipolygon(area)))))
        except (osmium.InvalidLocationError, RuntimeError):
            return


def build(pbf):
    osm=Waterways()
    osm.apply_file(str(pbf),locations=True,idx='flex_mem')
    assets=Path('dist/assets/city-world')
    water=json.loads((assets/'flight-water.json').read_bytes())
    rendered=shapely.union_all([shapely.make_valid(Polygon(r,h)) for tile in water['tiles'].values() for r,h in tile])
    atlas=box(*json.loads((assets/'ground.json').read_bytes())['extent'])
    # Take boundaries after union to discard artificial cross-sections where the
    # survey splits one waterway into several parts. Exclude map crop edges.
    coast=rendered.buffer(.7,quad_segs=2).buffer(-.7,quad_segs=2).boundary
    selected=shapely.union_all(osm.water).buffer(1.5).difference(shapely.union_all(osm.main).buffer(2))
    lines=coast.intersection(selected).difference(atlas.boundary.buffer(2))
    paths=[]
    for line in parts(lines,'LineString'):
        if line.length < 2: continue
        dx=dz=0
        row=[]
        for x,z in line.simplify(.35).coords:
            a,b=round(x*10),round(z*10)
            if not row or a!=dx or b!=dz:row.extend((a-dx,b-dz))
            dx,dz=a,b
        if len(row)>=4: paths.append(row)
    raw=json.dumps(sorted(paths),separators=(',',':')).encode()
    (assets/'creek-shores.json.gz').write_bytes(gzip.compress(raw,mtime=0))
    print('mappable banks',len(paths),'length metres',round(lines.length))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path)
    build(parser.parse_args().pbf)
