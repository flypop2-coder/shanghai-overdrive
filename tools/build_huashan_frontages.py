"""Register mapped facades and the remaining South Xiangyang sidewalk sections.

Inputs: Shanghai OSM 2026-11-29, Che et al. 3D-GloBFP sheet 2435,
Wu et al. CNBH10m, and the current course decks (tools/drivable-strips.mjs).
The earlier Wukang district and the authored Yan'an buildings keep priority.
"""
import argparse
import gzip
import json
import math
from collections import Counter, defaultdict
from itertools import pairwise
from pathlib import Path

import rasterio
import shapely
from pyproj import Transformer
from shapely.geometry import LineString, Point, Polygon, box

from build_course_scenery import PALETTE, local, number
from build_hengfu_blocks import Aerial, Inventory, parts
from build_wukang_district import roof_axis
from build_night_building_uses import NAMES, building_use
from build_shared_city_tiles import shell
from build_wukang_pavements import AREA, Inventory as StreetInventory, sections
from build_yanan_corridor import NON_ROOMS, building_heights, compact_tags, raster_height

ASSETS = Path('dist/assets')
OUT = ASSETS / 'streets/hengfu'
NAMES_ROAD = {'长乐路', '华山路', '襄阳南路', '延安西路', '延安中路', '延安东路'}
EXTENT = box(121.426, 31.189, 121.4755, 31.234)


def read(file):
    raw = file.read_bytes()
    return json.loads(gzip.decompress(raw) if file.suffix == '.gz' else raw)


def write(file, data):
    raw = json.dumps(data, separators=(',', ':'), ensure_ascii=False, allow_nan=False).encode()
    file.write_bytes(gzip.compress(raw, mtime=0) if file.suffix == '.gz' else raw + b'\n')


def earlier():
    strong, ground = set(), []
    for file in [OUT/'blocks.json.gz', ASSETS/'shanghai/yanan/corridor.json.gz']:
        data = read(file)
        strong.update(data['suppressed'])
        for _, ring, base, _, holes, ident, *_ in data['rows']:
            strong.add(ident)
            if base < 1:
                ground.append(Polygon(ring, holes))
    # Detailed district tiles are authoritative throughout the older survey area.
    for file in (OUT/'buildings').glob('*.*.json.gz'):
        data = read(file)
        strong.update(data['remove'])
        strong.update(row[0] for row in data['rows'])
    return strong, shapely.STRtree(ground)


def paved_spans(streets, rows, axes):
    sections_at = sections(streets, rows)
    sampled, depths = [], []
    for ident, name, _ in axes:
        if name != '襄阳南路':
            continue
        nodes = streets.roads[ident][0]
        for a, b in pairwise(nodes):
            choices = sections_at.get((min(a,b),max(a,b)))
            if not choices:
                continue
            _, _, row, width, walk = min(choices)
            line = LineString([streets.coords[a], streets.coords[b]])
            sampled.append(line)
            depths.append((row,width,walk))
    return shapely.STRtree(sampled), depths


def tile_data(zone, samples, depths, surveyed_width):
    originals, carriageways, pedestrians, extended = {}, [], [], []
    surveyed = set()
    profiles = read(Path('tools/surveys/district-road-sections.json'))
    heritage = read(Path('tools/surveys/hengfu-streets.json'))['sections']
    left,top,right,bottom = zone.bounds
    for tx in range(math.floor(left/1024)-1,math.floor(right/1024)+2):
        for tz in range(math.floor(top/1024)-1,math.floor(bottom/1024)+2):
            file = ASSETS / f'city-world/tiles/{tx}_{tz}.json'
            if not file.exists():
                continue
            data = read(file)
            for item in data['b']:
                originals[item[5]] = item
            for rank, width, points, level, style, way in data['r']:
                if level != 0 or style not in (0,4) or len(points)<2:
                    continue
                line = LineString(points)
                if not zone.intersects(line):
                    continue
                if style == 4:
                    pedestrians.append(line.buffer(width/2,cap_style='flat'))
                    continue
                profile = profiles['ways'].get(str(way))
                if profile is not None:
                    width = profiles['profiles'][profile][0]/10
                if str(way) in heritage:
                    width = heritage[str(way)]['width']
                for a,b in pairwise(points):
                    seg = LineString([a,b])
                    mid = seg.interpolate(.5,normalized=True)
                    match = samples.nearest(mid)
                    in_survey = way in surveyed_width['ways'] and match is not None and mid.distance(samples.geometries[match]) < 1.2
                    effective = width
                    if in_survey:
                        row, measured, depth = depths[match]
                        if way == surveyed_width['way'] and mid.y <= surveyed_width['south'][2]:
                            effective = measured
                        # Sidewalk polygons follow the road actually drawn. Narrower or
                        # asymmetric clearance in the earlier district already owns its kerbs.
                        if not AREA.covers(seg):
                            extended.append(seg.buffer(effective/2+depth,cap_style='flat'))
                            surveyed.add(row)
                    carriageways.append(seg.buffer(effective/2,cap_style='square' if not in_survey else 'flat',join_style='round'))
    return originals, shapely.union_all(carriageways), shapely.union_all(pedestrians), shapely.union_all(extended), surveyed


def sidewalks(surface, road, ground):
    # Section averages stop at the wall wherever the building line narrows the walk.
    paving = surface.difference(AREA.buffer(.16)).difference(road.buffer(.08)).difference(ground)
    kerbs = road.buffer(.08).boundary.intersection(paving.buffer(.025))
    cells = defaultdict(lambda:[[],[],[],[],[],[]])
    for geometry,column in [(paving,0),(kerbs,1)]:
        for feature in shapely.get_parts(geometry):
            if feature.is_empty:
                continue
            l,t,r,b = feature.bounds
            for x in range(math.floor(l/256),math.floor(r/256)+1):
                for z in range(math.floor(t/256),math.floor(b/256)+1):
                    tile = box(x*256,z*256,(x+1)*256,(z+1)*256)
                    for part in shapely.get_parts(feature.intersection(tile).simplify(.055)):
                        def encode(coords):
                            result = []
                            for a,b in coords:
                                p = [round((a-256*x)*10),round((b-256*z)*10)]
                                if result[-len(p):]!=p:
                                    result.extend(p)
                            return result
                        if column!=1 and part.geom_type=='Polygon' and part.area>.25:
                            rings = [encode(list(q.coords)[:-1]) for q in [part.exterior,*part.interiors]]
                            if len(rings[0])>=6:
                                cells[x,z][column].append([q for q in rings if len(q)>=6])
                        elif column==1 and part.geom_type=='LineString' and part.length>.4:
                            cells[x,z][1].append(encode(part.coords))
    return [[x,z,*layers] for (x,z),layers in sorted(cells.items())], round(paving.area)


def build(args):
    streets = StreetInventory()
    streets.apply_file(str(args.pbf), locations=True,idx='flex_mem')
    axes = [[i,t['name'],[streets.coords[n] for n in ns]] for i,(ns,t) in streets.roads.items()
            if t.get('name') in NAMES_ROAD and not t.get('tunnel') and number(t.get('layer'),0)==0]
    write(args.axes, axes)
    axis = shapely.union_all([LineString(pts) for _,_,pts in axes]).intersection(local(EXTENT))
    zone = axis.buffer(85)
    shapely.prepare(zone)
    source = Inventory(EXTENT.buffer(.003))
    source.apply_file(str(args.pbf),locations=True,idx='flex_mem')
    strong, richer = earlier()
    maintained = read(Path('tools/surveys/wukang-road-sections.json'))['maintenance']
    # The entire southern end is present in the district schedule.
    supplement = read(Path('tools/surveys/huashan-frontages.json'))
    supplement['ways'] = {i for i,name,_ in axes if name=='襄阳南路'}
    sampled, depths = paved_spans(streets,maintained+supplement['maintenance'],axes)
    original, road, mapped_walk, surface, section_ids = tile_data(zone,sampled,depths,supplement)
    quads, heights = [], []
    for _, main, bank in read(args.decks):
        for strip in (main,bank):
            for a,b in pairwise(strip):
                if not a or not b or None in a or None in b or not zone.intersects(Point(a[0],a[1])):
                    continue
                p = Polygon([a[:2],a[2:4],b[2:4],b[:2]]).buffer(0)
                if not p.is_empty:
                    quads.append(p); heights.append((min(a[4],b[4]),max(a[4],b[4])))
    deck_index = shapely.STRtree(quads)
    road = shapely.union_all([road,*[p for p,(lo,hi) in zip(quads,heights) if hi < 1.8]])
    raw = [(i,shapely.from_wkb(bytes.fromhex(wkb)),tags) for i,wkb,tags in source.blocks]
    raw = [(i,p,t) for i,p,t in raw if zone.intersects(p) and t.get('location')!='underground' and number(t.get('layer'),0)>=0]
    def base(t):
        return number(t.get('min_height'),number(t.get('building:min_level'),0)*3.05)
    occupied = shapely.union_all([p for _,p,t in raw if base(t)<1] + [p for p in richer.geometries if surface.intersects(p)])
    cells, area = sidewalks(surface,road,occupied)
    reserved = shapely.union_all([road,mapped_walk]).buffer(.14)
    candidates = [p for i,p,t in raw if i not in strong and not AREA.covers(p.representative_point())]
    ortho_zone = shapely.union_all(candidates)
    args.ortho.mkdir(parents=True,exist_ok=True)
    aerial = Aerial(args.ortho,ortho_zone.bounds)
    aerial.load(ortho_zone)
    shops = shapely.STRtree([Point(v) for v in source.shops])
    by_height = building_heights(args.heights,zone)
    parts_index = shapely.STRtree([p for _,p,t in raw if t.get('building:part') and base(t)<1])
    rows, removed, stats = [],set(),Counter()
    with rasterio.open(args.raster) as raster:
        proj = Transformer.from_crs(4326,raster.crs,always_xy=True)
        for ident,p,t in raw:
            if ident in strong or AREA.covers(p.representative_point()):
                continue
            if not t.get('building:part'):
                hits = parts_index.geometries.take(parts_index.query(p,predicate='intersects'))
                if len(hits) and shapely.union_all(hits).intersection(p).area > .93*p.area:
                    removed.add(ident); continue
            peers = richer.geometries.take(richer.query(p,predicate='intersects'))
            if len(peers) and shapely.union_all(peers).intersection(p).area > .85*p.area:
                if ident in original: removed.add(ident)
                continue
            info = compact_tags(t)
            kind = t.get('building') or t.get('building:part') or 'yes'
            lo = base(t)
            floors = t.get('building:levels','')
            if floors.isdecimal() and 0<int(floors)<140:
                info['levels'] = max(1,int(floors)-int(number(t.get('building:min_level'),0)))
            if use := building_use(t):
                info['occupancy'] = NAMES[use]
            if kind in NON_ROOMS:
                info['unoccupied'] = True
            source_name = 'OSM height'
            h = number(t.get('height') or t.get('building:height'),0)
            if h<=lo:
                measured = by_height(p) if lo==0 else None
                if measured and ('levels' not in info or 2.5<measured/info['levels']<5.2):
                    h,source_name = measured,'GloBFP'
                elif 'levels' in info:
                    h,source_name = lo+info['levels']*(3.1 if info.get('occupancy') in ('home',None) else 3.65),'OSM floors'
                else:
                    value = raster_height(raster,proj,*shell(p)) if lo==0 and kind not in NON_ROOMS else None
                    if value:
                        h,source_name = value,'CNBH'
                    elif ident in original:
                        h,source_name = max(lo+1.2,original[ident][0]),'existing'
                    else:
                        h,source_name = lo+(3.2 if kind in NON_ROOMS else 8.8),'estimate'
            info.update(use=kind, footprintSource='OSM',heightSource=source_name)
            info.update(hengfu=True,frontage=axis.distance(p)<28)
            if not info.get('roofTint') and (color := aerial.roof(p)):
                info['roofTint'] = color
                stats['orthophoto roof colours'] += 1
            if not info.get('roof') and info.get('roofTint') and (ridge := roof_axis(aerial,p,h)):
                info.update(roof='gabled',bearing=ridge[0],rise=ridge[1],roofSurvey='ortho')
            poly = p.difference(reserved) if lo<2.4 else p
            hits = [quads[j] for j in deck_index.query(p,predicate='intersects')
                    if lo<heights[j][1]+2.5 and h>heights[j][0]+.12]
            if hits:
                poly = poly.difference(shapely.union_all(hits).buffer(.15))
            emitted = False
            for f in parts(poly):
                if f.area<max(6,.03*p.area): continue
                ring,holes = shell(f)
                if len(ring)<3: continue
                fragment = info.copy()
                if info['frontage'] and lo<1:
                    near_shops = shops.geometries.take(shops.query(f.buffer(4),predicate='intersects'))
                    if len(near_shops):
                        edges = [LineString([a,ring[(j+1)%len(ring)]]) for j,a in enumerate(ring)]
                        shop_walls = [j for j,e in enumerate(edges) if e.length>2 and e.distance(axis)<24 and
                                      any(e.distance(shop)<3 for shop in near_shops)]
                        if shop_walls:
                            fragment['shopWalls'] = shop_walls
                            stats['mapped storefront edges'] += len(shop_walls)
                rows.append([round(h,2),ring,lo,PALETTE.get(kind,0),holes,ident,fragment])
                emitted=True
            if not emitted:
                removed.add(ident);continue
            stats[source_name]+=1
            if info.get('levels'): stats['tagged floor counts']+=1
            if p.area-poly.area>.7: stats['street/deck clearance corrections']+=1
    report = {'buildings':len({r[5] for r in rows}),'heightAndGeometry':stats,'sidewalkAreaM2':area,
              'maintenanceRows':sorted(section_ids),'extent':list(EXTENT.bounds)}
    write(OUT/'huashan-blocks.json.gz',{'rows':rows,'suppressed':sorted(removed),'cells':cells,'survey':report})
    print(json.dumps(report,ensure_ascii=False))


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ('pbf','raster','heights','axes','decks','ortho'):
        parser.add_argument('--'+key,required=True,type=Path)
    build(parser.parse_args())
