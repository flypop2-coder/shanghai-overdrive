"""Rebuild the first row of buildings on Wukang, Changle and North Xiangyang roads.

Supply the Shanghai OSM extract, Overture buildings GeoParquet, CNBH GeoTIFF
and 3D-GloBFP shapefile. --cache holds derived survey input and municipal
orthophoto tiles for measuring roof colours and canopy position (no raster is
distributed). Re-run after changing road widths or the registered landmarks.
"""
import argparse
import concurrent.futures
import gzip
import hashlib
import io
import subprocess
import json
import math
from collections import Counter
from pathlib import Path

import numpy as np
import osmium
import pyarrow.parquet as pq
import rasterio
import shapely
from PIL import Image
from pyproj import Transformer
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

from build_course_scenery import LON, LAT, MX, MZ, PALETTE, ROAD_WIDTH, local, number
from build_shared_city_tiles import shell
from build_yanan_corridor import compact_tags, building_heights, raster_height, NON_ROOMS
from build_night_building_uses import building_use, NAMES

NAMES_ROAD = {'武康路', '长乐路', '襄阳北路'}
EXTENT = box(121.430, 31.196, 121.476, 31.229)
ASSETS = Path('dist/assets')
OUT = ASSETS / 'streets/hengfu'
RES = .3515625 / 2**16


def read(path):
    return json.loads(path.read_bytes())


def parts(geometry):
    return [p for p in shapely.get_parts(geometry) if p.geom_type == 'Polygon' and p.area >= 1]


class Inventory(osmium.SimpleHandler):
    def __init__(self, extent=EXTENT):
        super().__init__()
        self.extent = extent
        self.factory = osmium.geom.WKBFactory()
        self.axes, self.streets, self.blocks, self.open, self.shops, self.trees = [], [], [], [], [], []

    def node(self, node):
        t = node.tags
        if not (t.get('shop') or t.get('amenity') in ('restaurant', 'cafe', 'bar') or t.get('natural') == 'tree'):
            return
        if self.extent.covers(Point(node.location.lon, node.location.lat)):
            p = local(Point(node.location.lon, node.location.lat))
            (self.trees if t.get('natural') == 'tree' else self.shops).append([p.x, p.y])

    def way(self, way):
        t = way.tags
        if t.get('highway') not in ROAD_WIDTH or t.get('tunnel') or number(t.get('layer'), 0) != 0:
            return
        try:
            geo = shapely.from_wkb(self.factory.create_linestring(way))
        except (RuntimeError, ValueError, osmium.InvalidLocationError):
            return
        if not self.extent.intersects(geo):
            return
        pts = list(local(geo).coords)
        if t.get('name') in NAMES_ROAD:
            self.axes.append([way.id, t['name'], pts])
        if t['highway'] not in ('cycleway','footway','pedestrian') and t.get('service') not in ('driveway','parking_aisle'):
            self.streets.append([way.id, number(t.get('width'), ROAD_WIDTH[t['highway']]), pts])

    def area(self, area):
        t = dict(area.tags)
        building = t.get('building') or t.get('building:part')
        park = t.get('leisure') == 'park' or t.get('natural') == 'water' or t.get('landuse') == 'construction'
        if (not building or building == 'no') and not park:
            return
        try:
            geo = shapely.from_wkb(self.factory.create_multipolygon(area))
            if not self.extent.intersects(geo):
                return
            for poly in parts(shapely.make_valid(local(geo))):
                if building and building != 'no':
                    self.blocks.append([area.orig_id() * (1 if area.from_way() else -1), poly.wkb_hex, t])
                elif park:
                    self.open.append(poly.wkb_hex)
        except (RuntimeError, ValueError, osmium.InvalidLocationError):
            return


def survey(args):
    path = args.cache/'inventory.json.gz'
    if path.exists():
        return json.loads(gzip.decompress(path.read_bytes()))
    inv = Inventory()
    inv.apply_file(str(args.pbf), locations=True, idx='flex_mem')
    data = {key:getattr(inv,key) for key in ('axes','streets','blocks','open','shops','trees')}
    path.write_bytes(gzip.compress(json.dumps(data, ensure_ascii=False).encode(), mtime=0))
    return data


class Aerial:
    def __init__(self, cache, bounds):
        l,t,r,b = bounds
        self.cache = cache
        (a,c),(d,e) = [self.pixel(x,z) for x,z in ((l,t),(r,b))]
        self.x, self.y = a//256,c//256
        self.rgb = np.zeros(((e//256-self.y+1)*256,(d//256-self.x+1)*256,3),dtype='uint8')

    @staticmethod
    def pixel(x,z):
        return np.floor((LON+x/MX+180)/RES).astype(int), np.floor((90-LAT+z/MZ)/RES).astype(int)

    def load(self, zone):
        tiles = []
        for i in range(self.rgb.shape[1]//256):
            for j in range(self.rgb.shape[0]//256):
                a,b=self.x+i,self.y+j
                x=((a*256*RES-180)-LON)*MX
                z=(LAT-(90-b*256*RES))*MZ
                if zone.intersects(box(x,z,x+256*RES*MX,z+256*RES*MZ)):
                    tiles.append((i,j,a,b))
        def tile(item):
            i,j,a,b = item
            f=self.cache/f'ortho18-{a}-{b}.jpg'
            if not f.exists():
                for host in ('map4', 'map2', 'map4'):
                    url=f'https://{host}.shanghai-map.net/arcgis/rest/services/shyx2026/MapServer/tile/18/{b}/{a}'
                    result=subprocess.run(['curl','-fsSL','--max-time','18','--retry','1',url],capture_output=True)
                    if result.returncode:continue
                    try:Image.open(io.BytesIO(result.stdout)).verify()
                    except OSError:continue
                    f.write_bytes(result.stdout)
                    break
                if not f.exists():return  # No roof colour is inferred without imagery.
            self.rgb[j*256:(j+1)*256,i*256:(i+1)*256]=np.asarray(Image.open(f).convert('RGB'))
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            list(pool.map(tile,tiles))

    def sample(self,x,z):
        i,j=self.pixel(x,z)
        return self.rgb[np.clip(j-self.y*256,0,self.rgb.shape[0]-1),np.clip(i-self.x*256,0,self.rgb.shape[1]-1)]

    def roof(self,poly):
        inside=poly.buffer(-1.8)
        if inside.is_empty: return None
        l,t,r,b=inside.bounds
        x,z=np.meshgrid(np.arange(l,r,1.35),np.arange(t,b,1.35))
        mask=shapely.contains_xy(inside,x,z)
        rgb=self.sample(x[mask],z[mask]).astype(float)
        # Reject nearby foliage, deep shade and specular highlights.
        rgb=rgb[(rgb.min(axis=1)>36)&(rgb.max(axis=1)<232)&(rgb[:,1]<1.05*rgb[:,0]+2)]
        if len(rgb)<12: return None
        q1,mid,q3=np.percentile(rgb,[25,50,75],axis=0)
        if max(q3-q1)>55:return None
        return '#%02x%02x%02x'%tuple(np.rint(mid).astype(int))


def polygons_for_roads(inv,area,edge_dir,widths,junctions):
    groups=[Polygon(j['pavement']) for j in junctions.values() if j.get('pavement')]
    for ident,default,pts in inv['streets']:
        line=LineString(pts)
        if area.intersects(line):
            groups.append(line.buffer(widths.get(ident,default)/2,cap_style='flat',join_style='mitre',mitre_limit=2))
    for file in sorted(edge_dir.glob('*.json')):
        last=None
        for _,x,z,tx,tz,y,l,r,ground in read(file):
            edge=((x-tz*l,z+tx*l),(x-tz*r,z+tx*r))
            if ground and last and area.intersects(Point(x,z)):
                groups.append(Polygon([*last,edge[1],edge[0]]).buffer(0))
            last=edge if ground else None
    return unary_union(groups)


def canopy_rows(inv, axis, road, blocks, historical, aerial, bounds):
    obstacles=unary_union([historical.buffer(.42), *(Polygon(r[1],r[4]).buffer(.42) for r in blocks if r[2]<3)])
    trees=[]
    grid={}
    def add(x,z,height,diameter):
        cell=(int(x//8),int(z//8))
        for i in range(cell[0]-1,cell[0]+2):
            for j in range(cell[1]-1,cell[1]+2):
                if any(math.hypot(x-a,z-b)<5.6 for a,b in grid.get((i,j),[])):return
        if obstacles.contains(Point(x,z)) or road.distance(Point(x,z))<.32:return
        trees.append([round(x,2),round(z,2),round(height,1),round(diameter,1)])
        grid.setdefault(cell,[]).append((x,z))
    for way,name,pts in inv['axes']:
        line=LineString(pts)
        for side in (-1,1):
            run=[]
            def finish():
                if len(run)<4:return
                # Individual trunks cannot be seen under joined crowns. Space those
                # estimates inside the continuous observed row; keep real gaps.
                count=max(1,round(len(run)/8.4))
                for k in range(count):
                    i=min(len(run)-1,int((k+.5)*len(run)/count))
                    x,z,cover=run[i]
                    diameter=min(8.6,max(4.4,len(run)/count*.73+cover))
                    add(x,z,diameter*.9+3.6,diameter)
            for s in np.arange(.5,line.length,.99):
                a=line.interpolate(max(0,s-1));b=line.interpolate(min(line.length,s+1));p=line.interpolate(s)
                dx,dz=b.x-a.x,b.y-a.y
                length=math.hypot(dx,dz)
                if length<.01:continue
                nx,nz=-dz*side/length,dx*side/length
                # Intersect the actual kerb including its widening at junction mouths.
                cast=LineString([(p.x,p.y),(p.x+nx*16,p.y+nz*16)])
                hit=cast.intersection(road)
                pieces=[g for g in shapely.get_parts(hit) if g.geom_type=='LineString' and g.distance(p)<.9]
                end=max((max(p.distance(Point(q)) for q in g.coords) for g in pieces),default=16)
                clear=end<13.3
                x,z=p.x+nx*(end+.72),p.y+nz*(end+.72)
                if clear and not obstacles.contains(Point(x,z)):
                    d=np.array([-2.,-1.,0.,1.,2.])
                    xx,zz=np.meshgrid(d,d)
                    sample=aerial.sample(x+nx*xx-dz/length*zz,z+nz*xx+dx/length*zz).astype(float)
                    red,green,blue=sample[:,:,0],sample[:,:,1],sample[:,:,2]
                    foliage=(green>red*1.025+2)&(green>blue*1.075+2)&(green>34)
                    cover=foliage.mean()
                    clear=cover>=.29
                else:clear=False
                if clear:run.append((x,z,cover))
                else:
                    finish();run=[]
            finish()
    # Match both representations of the former tree inventory. Keep every
    # off-corridor tree and park tree outside of the measured curb strips.
    originals=[]
    for file in (ASSETS/'routes').glob('*/canopy.json'):originals+=read(file).get('crowns',[])
    l,t,r,b=bounds
    for i in range(math.floor(l/1024),math.floor(r/1024)+1):
        for j in range(math.floor(t/1024),math.floor(b/1024)+1):
            f=ASSETS/f'city-world/tiles/{i}_{j}.json'
            if f.exists():originals+=read(f).get('t',[])
    omitted=set()
    for x,z,*_ in originals:
        p=Point(x,z)
        if p.distance(axis)<13.3 and p.distance(road)<3.8:
            omitted.add((x,z))
    return {'crowns':trees,'replacedCrowns':sorted(omitted)}


def build(args):
    args.cache.mkdir(parents=True,exist_ok=True)
    OUT.mkdir(parents=True,exist_ok=True)
    inv=survey(args)
    axis=unary_union([LineString(row[2]) for row in inv['axes']])
    street_survey=read(Path('tools/surveys/hengfu-streets.json'))
    intersections=street_survey.get('junctions',{})
    # At the six-road junction, the opposing blocks remain in clear view
    # well beyond the first row of buildings along Wukang Road itself.
    zone=unary_union([axis.buffer(85), *(Polygon(j['pavement']).buffer(150)
                        for j in intersections.values() if j.get('pavement'))])
    # Start with the pavement widths actually present in the common city tiles.
    bounds=zone.bounds
    ranges=[range(math.floor(bounds[i]/1024),math.floor(bounds[i+2]/1024)+1) for i in range(2)]
    widths,old={},{}
    for x in ranges[0]:
        for z in ranges[1]:
            tile=ASSETS/f'city-world/tiles/{x}_{z}.json'
            if not tile.exists():continue
            data=read(tile)
            for _,width,_,layer,style,way in data['r']:
                if layer==style==0:widths[way]=width
            for h,r,b,s,holes,ident,*extra in data['b']:
                old[ident]=(h,b,s,Polygon(r,holes))
    sections=street_survey['sections']
    widths.update({int(i):spec['width'] for i,spec in sections.items()})
    road=polygons_for_roads(inv,zone.buffer(25),args.edges,widths,intersections)
    protected=road.buffer(.28)
    # Preserve ground footprints for sound, walls, walking and rendering together.
    blocks=[(i,shapely.from_wkb(bytes.fromhex(raw)),t) for i,raw,t in inv['blocks']]
    blocks=[row for row in blocks if zone.intersects(row[1])]
    mapped=shapely.STRtree([p for i,p,t in blocks]); suppressed=set()
    parks=shapely.STRtree([shapely.from_wkb(bytes.fromhex(raw)) for raw in inv['open']])
    open_land=unary_union(parks.geometries.take(parks.query(zone,predicate='intersects')))
    part_tree=shapely.STRtree([p for i,p,t in blocks if t.get('building:part') not in (None,'no')])
    shops=shapely.STRtree([Point(p) for p in inv['shops']])
    aerial=Aerial(args.cache,zone.bounds)
    aerial.load(zone.buffer(8))
    by_height=building_heights(args.heights,zone)
    donors=set()
    for f in OUT.glob('*-entries.json'):
        donors.update(i for e in read(f) for i in e.get('replaceIds',[]))
    known=read(ASSETS/'city-world/landmarks/catalog.json')['entries']
    for e in known:
        if not e.get('nativeSite') and e.get('url','').endswith('.glb'):donors.update(e.get('replaceIds',[]))
    named_walls=[Polygon(w[2],w[3]) for f in OUT.glob('*-entries.json') for e in read(f) for w in e['walls'] if w[0]<1]
    historical=unary_union(named_walls)
    rows,imagery_ids,stats=[],[],Counter()
    def emit(ident,poly,t,sensor=False):
        if t.get('location')=='underground' or number(t.get('layer'),0)<0:return
        base=number(t.get('min_height'),number(t.get('building:min_level'),0)*3.05)
        p=poly
        if base<4.5 and p.intersects(protected):
            p=p.difference(protected)
            stats['trimmedCandidates']+=1
        fragments=[g for g in parts(p) if g.area>=8 and g.area>=.015*poly.area]
        if not fragments:
            if not sensor:suppressed.add(ident)
            return
        tags=compact_tags(t)
        kind=t.get('building') or t.get('building:part') or 'yes'
        use=building_use(t)
        if use:tags['occupancy']=NAMES[use]
        tags['use']=kind
        if kind in NON_ROOMS:tags['unoccupied']=True
        floors=t.get('building:levels','')
        if floors.isdecimal() and 0<int(floors)<=120:tags['levels']=max(1,int(floors)-int(number(t.get('building:min_level'),0)))
        top=number(t.get('height') or t.get('building:height'),0)
        source='OSM height'
        if top<=base:
            measured=by_height(poly) if base==0 and kind not in NON_ROOMS else None
            if measured and (not tags.get('levels') or 2.5<measured/tags['levels']<5.3):
                top,source=measured,'GloBFP'
            elif tags.get('levels'):
                top,source=base+tags['levels']*3.10+tags.get('rise',0),'OSM floors'
            else:
                ring,holes=shell(poly)
                h=raster_height(ds,proj,ring,holes) if base==0 else None
                if h:top,source=h,'CNBH'
                elif ident in old:top,source=max(base+1,old[ident][0]),'existing'
                else:top,source=base+(3.2 if kind in NON_ROOMS else 8.8),'estimate'
        tags['heightSource']=source
        if colour:=aerial.roof(poly):
            tags.setdefault('roofTint',colour)
        # Store the wall index only if an actual mapped business lies on this
        # frontage. Detached garden and lane houses retain their residential base.
        for g in fragments:
            ring,holes=shell(g)
            if len(ring)<3:continue
            facades=dict(tags,hengfu=True,frontage=poly.distance(axis)<25)
            nearby=shops.geometries.take(shops.query(g.buffer(2.8)))
            frontage=[]
            if len(nearby) and base<1:
                for j,a in enumerate(ring):
                    edge=LineString([a,ring[(j+1)%len(ring)]])
                    if edge.length>2 and edge.distance(axis)<20 and any(edge.distance(shop)<5 for shop in nearby):
                        frontage.append(j)
            if frontage:facades['shopWalls']=frontage
            rows.append([round(top,2),ring,base,PALETTE.get(kind,0),holes,ident,facades])
            stats[source]+=1
            if 'roofTint' in facades:stats['roofColors']+=1
            if 'levels' in facades:stats['levels']+=1
            if frontage:stats['mappedStorefronts']+=len(frontage)
    with rasterio.open(args.raster) as ds:
        proj=Transformer.from_crs(4326,ds.crs,always_xy=True)
        for ident,p,t in blocks:
            if ident not in donors and historical.intersection(p).area > .75*p.area:
                suppressed.add(ident)
                continue
            if not t.get('building:part') and len(h:=part_tree.query(p,predicate='intersects')):
                within=[o for o in part_tree.geometries.take(h) if p.buffer(.5).covers(o.representative_point())]
                if within and unary_union(within).intersection(p).area>.84*p.area:
                    suppressed.add(ident);continue
            emit(ident,p,t)
        candidates=pq.read_table(args.overture,columns=['id','geometry','bbox','sources']).to_pylist()
        accepted=[]
        for c in candidates:
            lon=c['bbox']['xmin'];lat=c['bbox']['ymin']
            if not EXTENT.covers(Point(lon,lat)) or c['sources'][0]['dataset']=='OpenStreetMap':continue
            for p in parts(shapely.make_valid(local(shapely.from_wkb(c['geometry'])))):
                if p.area<28 or not zone.intersects(p) or open_land.intersection(p).area>.07*p.area:continue
                if p.intersection(road).area>.035*p.area or historical.intersects(p):continue
                near=mapped.geometries.take(mapped.query(p.buffer(.8)))
                if any(p.distance(g)<.6 or p.intersection(g).area>.08*min(p.area,g.area) for g in near):continue
                accepted.append((c['id'],p))
        added=set()
        index=shapely.STRtree([p for _,p in accepted])
        for j,(gid,p) in enumerate(accepted):
            if any(i in added and p.intersection(accepted[i][1]).area>.12*min(p.area,accepted[i][1].area) for i in index.query(p)):continue
            ident=(1<<48)+int.from_bytes(hashlib.blake2s(gid.encode(),digest_size=6).digest(),'big')
            if not aerial.roof(p) and by_height(p) is None:continue
            before=len(rows);emit(ident,p,{},True)
            if len(rows)>before:
                added.add(j);imagery_ids.append([ident,gid])
    # Legacy areas sometimes carried a full outline already superseded by OSM
    # parts. Never remove a registered detailed model while reconciling those.
    ids={r[5] for r in rows}
    geo=[Polygon(r[1],r[4]) for r in rows if r[2]<1]
    tree=shapely.STRtree(geo)
    for i,(_,base,_,p) in old.items():
        if i in ids|donors or base>4.5 or not zone.intersects(p) or p.area<1:continue
        if historical.intersection(p).area > .75*p.area:
            suppressed.add(i)
            continue
        hits=tree.query(p,predicate='intersects')
        if len(hits) and unary_union(tree.geometries.take(hits)).intersection(p).area>.78*p.area:suppressed.add(i)
    stats.update(roadWays=len(inv['axes']),mappedBuildings=len(set(i for i,_,_ in blocks)),imageryBuildings=len(imagery_ids),renderedParts=len(rows))
    result={'rows':rows,'suppressed':sorted(suppressed),'imageryIds':imagery_ids,'stats':dict(stats)}
    result.update(canopy_rows(inv,axis,road,rows,historical,aerial,zone.bounds))
    stats['streetTrees']=len(result['crowns'])
    result['stats']=dict(stats)
    (OUT/'blocks.json.gz').write_bytes(gzip.compress(json.dumps(result,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
    args.cache.joinpath('clearance.wkb').write_bytes(road.wkb)
    args.cache.joinpath('axes.json').write_text(json.dumps(inv['axes'],ensure_ascii=False))
    print(dict(stats),flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    for key in ('pbf','overture','heights','raster','edges','cache'):parser.add_argument('--'+key,type=Path,required=True)
    build(parser.parse_args())
