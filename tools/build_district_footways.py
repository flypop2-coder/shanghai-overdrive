"""Build ground-level pavements from OSM sidewalk axes, side tags and mapped areas.
Run with the matching Shanghai PBF after updating district widths and city tiles.
Widths without a measurement are visual estimates. Private roads still cut entrances.
"""
import argparse
from collections import Counter, defaultdict
import gzip
from itertools import pairwise
import json
import math
import subprocess
import tempfile
from pathlib import Path

import osmium
import shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.strtree import STRtree

from build_city_network import project
from build_course_scenery import ROAD_WIDTH, number
from build_district_road_sections import district_polygons, way_sections
from build_district_clearance import decoded_buildings
from build_shared_city_tiles import parts
from survey_width_ranges import street_intervals, width_at

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'dist/assets'
SIZE = 1024
MOTOR = set(ROAD_WIDTH) - {'cycleway', 'footway', 'pedestrian', 'raceway'}
DEFAULT_WALK = 1.8
GROUND_LEVEL = .08  # Same ground mesh datum as src/street-elevation.js.


def polygon(rings):
    return shapely.make_valid(Polygon(rings[0], rings[1:]))


def union(items):
    return shapely.union_all(items, grid_size=.01)


def ground(tags):
    return all(tags.get(k, 'no') in ('no', '', '0') for k in ('bridge', 'tunnel', 'covered', 'indoor', 'layer', 'level'))


class Inventory(osmium.SimpleHandler):
    def __init__(self, boundary, updated=()):
        super().__init__()
        self.scope = boundary.buffer(24)
        self.bounds = self.scope.bounds
        self.profiles = way_sections()
        self.width_ranges = json.loads((ROOT/'tools/surveys/district-road-sections.json').read_bytes()).get('widthRanges',{})
        self.observed = json.loads((ROOT/'tools/surveys/district-road-observations.json').read_bytes())['ways']
        self.roads, self.widths = [], []
        self.frontage_roads = {}
        self.fences=[]
        self.paths, self.crossings, self.extra_masks = [], [], []
        self.frontages = []
        self.flush_walks = []
        self.updated = set(updated)
        self.updated_areas = []

    def within(self, x, z):
        a,b,c,d = self.bounds
        return a <= x <= c and b <= z <= d

    def node(self, node):
        if node.tags.get('highway') == 'crossing' and node.location.valid():
            p = project(node.location.lon, node.location.lat)
            if self.within(*p): self.crossings.append(Point(p))

    def way(self, way):
        t = way.tags
        kind = t.get('highway', '').removesuffix('_link')
        area = t.get('area:highway')
        fence=t.get('barrier') in ('wall','retaining_wall','fence','hedge','guard_rail','railings','city_wall')
        parking=t.get('amenity')=='parking' and t.get('parking','surface') in ('surface','street_side','lane')
        if not (kind or area or fence or parking) or not ground(t) or len(way.nodes)<2: return
        if not all(n.location.valid() for n in way.nodes): return
        pts = [project(n.lon,n.lat) for n in way.nodes]
        if not any(self.within(*p) for p in pts): return
        line = LineString(pts)
        if line.length < .25 or not self.scope.intersects(line): return
        if fence:
            self.fences.append(line)
            self.extra_masks.append(line.buffer(.18))
        if parking and way.is_closed() and len(pts)>=4:
            self.extra_masks.append(polygon([pts]))
        if not (kind or area): return
        if way.is_closed() and (area or t.get('area') == 'yes') and len(pts)>=4:
            surface = polygon([pts])
            if area == 'footway' or (kind == 'footway' and t.get('footway')=='sidewalk'):
                self.paths.append((way.id, surface, 0))
            elif area in MOTOR or area in ('traffic_island','cycleway') or kind in MOTOR:
                self.extra_masks.append(surface)
            return
        if t.get('footway') == 'crossing' or t.get('cycleway') == 'crossing':
            self.crossings.append(line)
            return
        if t.get('footway') == 'sidewalk' and kind in ('footway', 'path', 'pedestrian'):
            self.paths.append((way.id, line, number(t.get('width'),DEFAULT_WALK)))
            return
        if kind not in MOTOR: return
        profile = self.profiles.get(way.id)
        w = profile[0]/10 if profile else number(t.get('width'),ROAD_WIDTH[kind])
        width_range = self.width_ranges.get(str(way.id))
        if width_range:
            for part, width in street_intervals(line, width_range):
                self.road(way.id,t,kind,part,width,profile)
        else:
            self.road(way.id,t,kind,line,w,profile)

    def road(self, way, t, kind, line, w, profile):
        self.roads.append(line); self.widths.append(w)
        if way in self.updated:
            # A change of width can also move the corner return or stop line
            # of a side street. Include the full intersecting road mouth.
            self.updated_areas.append(line.buffer(max(40,w/2+12)))
        if t.get('access') in ('private','no') or kind=='motorway': return
        if (profile and t.get('name') and kind in ('primary','secondary','tertiary','residential','unclassified')
                and t.get('sidewalk')!='no' and t.get('foot') not in ('no','private')):
            sides = []
            for side in ('left', 'right'):
                value = t.get('sidewalk:'+side, t.get('sidewalk:both', t.get('sidewalk','')))
                # A separately mapped axis owns this side. A one-sided tag
                # explicitly rules out inferring a walk on the opposite side.
                opposite = 'left' if side == 'right' else 'right'
                sides.append(value not in ('no','none','separate',opposite))
            self.frontage_roads[len(self.roads)-1] = (way, *sides)
        # In east/south game coordinates OSM right is the positive GEOS offset.
        record = self.observed.get(str(way),{})
        recorded = record.get('sidewalk')
        for i,(side, sign) in enumerate([('left',-1), ('right',1)]):
            marked = t.get('sidewalk:'+side,t.get('sidewalk:both', t.get('sidewalk','')))
            if not recorded and marked not in ('yes','both',side): continue
            width = recorded[i] if recorded else number(t.get('sidewalk:'+side+':width',t.get('sidewalk:both:width',t.get('sidewalk:width'))),DEFAULT_WALK)
            if width <= 0: continue
            outer = line.buffer(sign*(w/2+width), single_sided=True, join_style='round')
            self.frontages.append((way,outer))
            flush = record.get('flushWalk')
            if flush and flush['side'] == side:
                self.flush_walks.append((int(flush['color'][1:],16), outer))
        for connection in record.get('pedestrianLinks',()):
            axes=LineString([project(lon,lat) for lon,lat in connection['points']])
            strip=axes.buffer(connection['width']/2,cap_style='flat')
            self.frontages.append((way,strip))
            self.flush_walks.append((int(connection['color'][1:],16),strip))
            if way in self.updated:
                self.updated_areas.append(strip.buffer(6))


def existing_surfaces(blocks, width_ranges):
    """Keep authored intersections, relief, parks and detailed street plans as owners."""
    track=json.loads((ASSETS/'track.json').read_bytes())
    garage=json.loads((ROOT/'src/bund-parking-layout.json').read_bytes())
    occupied=[polygon([r]) for r in track['portalSurface']['holes']]
    occupied.append(LineString(garage['driveway']).buffer(garage['width']/2+1.4))
    # A more detailed frontage can stand closer to the curb than its city
    # fallback. Both the regional race and the common city use these owners.
    for file in ['shanghai/yanan/corridor','streets/hengfu/blocks','streets/hengfu/huashan-blocks']:
        owners=json.loads(gzip.decompress((ASSETS/(file+'.json.gz')).read_bytes()))
        for h,ring,base,_,holes,*_ in owners['rows']:
            if base<2 and h>.3:occupied.append(polygon([ring,*holes]))
    for h,ring,base,_,holes,*_ in decoded_buildings():
        if base<2 and h>.3:occupied.append(polygon([ring,*holes]))
    for path in sorted((ASSETS/'routes').glob('*/junctions.json')):
        d=json.loads(path.read_bytes())
        for tile in d['tiles']:
            for rings in tile[2]+tile[3]:
                occupied.append(polygon([[p[:2] for p in r] for r in rings]))
    wk=json.loads(gzip.decompress((ASSETS/'streets/hengfu/pavements.json.gz').read_bytes()))
    for tx,tz,walks,edges,corners,ramps,*_ in wk['cells']:
        for rings, stride in [(walks,2),(corners,2),(ramps,3)]:
            for region in rings:
                occupied.append(polygon([[(tx*wk['size']+r[i]/10,tz*wk['size']+r[i+1]/10)
                     for i in range(0,len(r),stride)] for r in region]))
    for j in json.loads((ROOT/'tools/surveys/district-junction-aprons.json').read_bytes()):
        occupied.append(polygon([j['pavement'],*j.get('holes',[])]))
    registered = json.loads((ROOT/'tools/surveys/district-junctions.json').read_bytes())
    for row in registered['roads'].values():
        for _,x,z,ax,az,bx,bz in row[4] if len(row)>4 else []:
            curve=[((x+ax*(1-t)**2+bx*t*t)/10,(z+az*(1-t)**2+bz*t*t)/10) for t in (0,.25,.5,.75,1)]
            occupied.append(Polygon([(x/10,z/10),*curve]))
    # Include tapered widths and joined end caps from the game mesh as well
    # as the raw road buffers, especially at skewed intersections.
    quads=json.loads(subprocess.run(['node','tools/district-clearance-surfaces.mjs'],
        cwd=ROOT,input=json.dumps(list(way_sections())),stdout=subprocess.PIPE,text=True,check=True).stdout)
    occupied.extend(polygon([list(zip(r[1::2],r[2::2]))]) for r in quads)
    for x,z in blocks:
        path=ASSETS/f'city-world/tiles/{x}_{z}.json'
        if not path.exists(): continue
        d=json.loads(path.read_bytes())
        for h,ring,base,_,holes,*_ in d['b']:
            if base<2 and h>.3: occupied.append(polygon([ring,*holes]))
        for ring,holes in d['w']+d['g']:
            occupied.append(polygon([ring,*holes]))
        # Include the actual rendered ways as a second guard against the
        # small positional differences between the matched map extracts.
        for _,width,pts,layer,style,*source in d['r']:
            if layer==0 and style==0 and len(pts)>1:
                line = LineString(pts)
                spec = width_ranges.get(str(source[0])) if source else None
                if spec:
                    # Exact joined quads already cover each taper. The fallback
                    # centreline mask must not extend its widest end into the narrow block.
                    for part, _ in street_intervals(line,spec):
                        low = min(width_at(spec,xy) for xy in part.coords)
                        occupied.append(part.buffer(low/2+.035, cap_style='flat'))
                else:
                    occupied.append(line.buffer(width/2+.035,cap_style='flat'))
    return occupied


def compile_paths(inv):
    out = list(inv.frontages)
    tree = STRtree(inv.roads)
    for way, geometry, width in inv.paths:
        if not width:
            out.append((way,geometry)); continue
        width=max(.8,min(8,width))
        path=geometry.buffer(width/2,cap_style='round')
        # Fill the gap up to the curb only alongside a genuinely parallel
        # carriageway. A footpath in a garden keeps its mapped alignment.
        pieces=[]
        for a,b in pairwise(geometry.coords):
            segment=LineString([a,b]); length=segment.length
            if length<.1: continue
            mid=segment.interpolate(.5,normalized=True)
            best=None
            for idx in tree.query(mid.buffer(25)):
                road=inv.roads[idx]; dist=road.distance(mid); w=inv.widths[idx]
                if dist < w/2-.3 or dist > w/2+width/2+3.2: continue
                st=road.project(mid)
                f=road.interpolate(max(0,st-1)); g=road.interpolate(min(road.length,st+1))
                dot=abs((b[0]-a[0])*(g.x-f.x)+(b[1]-a[1])*(g.y-f.y))/(length*(f.distance(g) or 1))
                if dot < .92: continue
                if best is None or dist<best[0]: best=dist,road
            if best:
                road=best[1]
                p,q=[road.interpolate(road.project(Point(v))).coords[0] for v in (a,b)]
                filler=Polygon([a,b,q,p])
                if filler.is_valid and filler.area>.05: pieces.append(filler)
        out.append((way,union([path,*pieces])))
    return out


def frontage_sides(inv,blocks):
    """Infer the narrow public frontage between a parallel ground facade and curb.
    This is secondary to mapped sidewalk axes/widths. Long setbacks, fenced sites
    and intervals interrupted by vehicle entrances must remain open.
    """
    tree = STRtree(inv.roads)
    fences=STRtree(inv.fences)
    result = []
    seen=set()
    for tx,tz in blocks:
        path=ASSETS/f'city-world/tiles/{tx}_{tz}.json'
        if not path.exists():continue
        for height,ring,base,_,holes,identity,*_ in json.loads(path.read_bytes())['b']:
            if height<4.5 or base>.5:continue
            footprint=polygon([ring,*holes])
            for a,b in pairwise([*ring,ring[0]]):
                key=(identity,*sorted((tuple(a),tuple(b))))
                if key in seen:continue
                seen.add(key)
                dx,dz=b[0]-a[0],b[1]-a[1]; length=math.hypot(dx,dz)
                if not 4<=length<=75:continue
                if any(abs(a[k]-b[k])<.08 and abs(a[k]-round(a[k]/SIZE)*SIZE)<.1 for k in (0,1)):continue
                mid=Point((a[0]+b[0])/2,(a[1]+b[1])/2)
                nearest=[]
                for idx in tree.query(mid,predicate='dwithin',distance=25):
                    if idx not in inv.frontage_roads:continue
                    axis=inv.roads[idx]; half=inv.widths[idx]/2
                    gap=axis.distance(mid)-half
                    if not .95<=gap<=3.8:continue
                    pa=axis.interpolate(axis.project(Point(a)));pb=axis.interpolate(axis.project(Point(b)))
                    da,db=pa.distance(Point(a))-half,pb.distance(Point(b))-half
                    span=pa.distance(pb)
                    if not (.85<=min(da,db) and max(da,db)<=4.4 and span>.9*length):continue
                    vx,vz=pb.x-pa.x,pb.y-pa.y
                    if abs(dx*vx+dz*vz)<.97*span*length:continue
                    st=axis.project(mid); before=axis.interpolate(max(0,st-.5)); after=axis.interpolate(min(axis.length,st+.5))
                    closest=axis.interpolate(st)
                    offset=(after.x-before.x)*(mid.y-closest.y)-(after.y-before.y)*(mid.x-closest.x)
                    way,left,right=inv.frontage_roads[idx]
                    if not (right if offset>0 else left):continue
                    toward=Point(mid.x+.12*(closest.x-mid.x),mid.y+.12*(closest.y-mid.y))
                    if footprint.covers(toward):continue
                    panel=Polygon([a,b,pb.coords[0],pa.coords[0]])
                    if panel.is_valid and not len(fences.query(panel,predicate='intersects')):
                        nearest.append((gap,way,panel))
                if nearest:
                    _,way,panel=min(nearest,key=lambda r:r[0]);result.append((way,panel))
    return result


def historical_walks(tiles):
    existing = {}
    for key,cell in tiles.items():
        tops = [*cell[0], *[poly for _,poly in (cell[2] if len(cell)>2 else [])]]
        x,z = (int(v)*SIZE for v in key.split('_'))
        regions = []
        for loops in tops:
            rings = [[(x+r[i]/20,z+r[i+1]/20) for i in range(0,len(r),3)] for r in loops]
            regions.append(polygon(rings))
        existing[key] = union(regions)
    return existing


def build(pbf, report, retained=None, updated=(), keep_grades=False):
    regions=district_polygons(); boundary=union(list(regions.values()))
    a,b,c,d=boundary.bounds
    blocks=[(x,z) for x in range(math.floor(a/SIZE),math.floor(c/SIZE)+1)
            for z in range(math.floor(b/SIZE),math.floor(d/SIZE)+1)
            if boundary.intersects(box(x*SIZE,z*SIZE,(x+1)*SIZE,(z+1)*SIZE))]
    inv=Inventory(boundary,updated); inv.apply_file(str(pbf),locations=True)
    previous = json.loads(gzip.decompress(retained.read_bytes()))['tiles'] if retained else {}
    existing = historical_walks(previous)
    changed = STRtree(inv.updated_areas)
    entries=compile_paths(inv); tagged=len(entries)
    entries.extend(frontage_sides(inv,blocks))
    shapes=[g for _,g in entries]; candidates=STRtree(shapes)
    exclusions=existing_surfaces(blocks,inv.width_ranges)+inv.extra_masks
    exclusions.extend(line.buffer(w/2+.035,cap_style='flat') for line,w in zip(inv.roads,inv.widths))
    # Preserve existing modelled tree beds and waterfront promenades when
    # laying roadside walks. Other roads retain their mapped end mouths.
    cuts=STRtree(exclusions); crossings=STRtree(inv.crossings)
    flush_index=STRtree([g for _,g in inv.flush_walks])
    untouched=set(); zones={}; used=defaultdict(set); mapped=defaultdict(set); inferred=defaultdict(set); areas=Counter()
    for tx,tz in blocks:
        x,z=tx*SIZE,tz*SIZE
        cell=box(x,z,x+SIZE,z+SIZE); pad=cell.buffer(8,join_style='mitre')
        hits=candidates.query(pad,predicate='intersects')
        key=f'{tx}_{tz}'
        if not len(hits) and key not in previous: continue
        roadbed=union([exclusions[i].intersection(pad) for i in cuts.query(pad,predicate='intersects')])
        walk=union([shapes[i].intersection(pad) for i in hits]).intersection(boundary).difference(roadbed)
        walk=union([p for p in parts(walk,'Polygon') if p.area>=.5]).simplify(.07,preserve_topology=True)
        patch = None
        if retained:
            patch = union([changed.geometries[i].intersection(pad) for i in changed.query(pad,predicate='intersects')])
            neighbours = [existing[k] for ix in range(tx-1,tx+2) for iz in range(tz-1,tz+2)
                          if (k:=f'{ix}_{iz}') in existing]
            old = union([g.intersection(pad) for g in neighbours if g.intersects(pad)])
            # Different OSM extracts can de-register previously mapped
            # streets outside the studied corridor. Keep their surveyed kerbs.
            walk = union([p for shape in (old.difference(patch),walk.intersection(patch))
                          for p in parts(shape,'Polygon') if p.area>.02])
        if walk.is_empty: continue
        near=union([inv.crossings[i] for i in crossings.query(pad,predicate='intersects')])
        # Continue the slope through the same global contour on both sides of
        # a tile boundary. Its low lip is 2 cm above the adjoining mapped ground street.
        ramp_inner=near.buffer(1.1,quad_segs=4); ramp_outer=near.buffer(2.7,quad_segs=4)
        top=[]; edges=[]; flush_top=[]
        def encode(p):
            px, pz=p[:2]; dist=3 if near.is_empty else near.distance(Point(px,pz))
            u=min(1,max(0,(dist-1.1)/1.6))
            return [round((px-x)*20),round((pz-z)*20),round(1000*(GROUND_LEVEL+.016+.115*u))]
        def ring(coords):
            out=[]
            for p in coords:
                v=encode(p)
                if not out or v[:2]!=out[-1][:2]:out.append(v)
            return out
        if patch is not None and not patch.intersects(cell):
            if key not in previous: continue
            if keep_grades: untouched.add(key)
            top, edges, *extra = previous[key]
            flush_top = extra[0] if extra else []
            # Keep every XY coordinate, including historic curb ramps and
            # cross-tile edges. Rebase the heights onto the shared ground mesh.
            for path in ([] if keep_grades else [r for poly in top for r in poly]+edges):
                for i in range(0,len(path),3):
                    path[i+2]=encode((x+path[i]/20,z+path[i+1]/20))[2]
        else:
            # A painted school walking strip is flush with the street. Avoid
            # adding a raised granite kerb between its users and the carriageway.
            raised=walk
            for idx in flush_index.query(pad,predicate='intersects'):
                color,mask=inv.flush_walks[idx]
                for poly in parts(raised.intersection(mask).intersection(cell),'Polygon'):
                    if poly.area<.12: continue
                    loops=[]
                    for loop in [poly.exterior,*poly.interiors]:
                        pts=ring(loop.coords)[:-1]
                        if len(pts)>=3:
                            loops.append([v for px,pz,_ in pts for v in (px,pz,round(1000*(GROUND_LEVEL+.016)))])
                    if loops: flush_top.append([color,loops])
                raised=raised.difference(mask)
            for band in [raised.difference(ramp_outer),raised.intersection(ramp_outer.difference(ramp_inner)),raised.intersection(ramp_inner)]:
                for p in parts(band.intersection(cell),'Polygon'):
                    if p.area<.12: continue
                    rings=[ring(r.coords)[:-1] for r in [p.exterior,*p.interiors]]
                    if len(rings[0])>=3:top.append([[c for point in r for c in point] for r in rings if len(r)>=3])
            for edge in [raised.boundary.difference(ramp_outer),raised.boundary.intersection(ramp_outer.difference(ramp_inner)),raised.boundary.intersection(ramp_inner)]:
                for line in parts(edge.intersection(cell),'LineString'):
                    points=ring(line.coords)
                    if len(points)>=2: edges.append([c for p in points for c in p])
        if not top and not flush_top:continue
        zones[key]=[top,edges,flush_top] if flush_top else [top,edges]
        for district,region in regions.items():
            clip=region.intersection(cell)
            if clip.is_empty:continue
            visible=walk.intersection(clip)
            areas[district]+=visible.area
            for i in hits:
                if visible.intersection(shapes[i]).area>.15:
                    used[district].add(entries[i][0])
                    (mapped if i<tagged else inferred)[district].add(entries[i][0])
    data={'size':SIZE,'units':20,'tiles':zones,
        'source':'© OpenStreetMap contributors, Shanghai 2026-11-29, ODbL 1.0',
        'widthBasis':'Mapped sidewalks and widths, municipal sections, or estimates between parallel roadside walls and kerbs.',
        'municipal':'https://www.jingan.gov.cn/govxxgk/JA0/2024-06-05/b5736290-e20b-4536-86c1-55daa3b042ef.html'}
    path=ASSETS/'city-world/district-footways.json.gz'
    graded=subprocess.run(['node','tools/grade_footway_ramps.mjs'],cwd=ROOT,
        input=json.dumps(data,separators=(',',':')).encode(),capture_output=True,check=True).stdout
    if untouched:
        # Leave the already graded meshes outside the changed corridors byte
        # identical; the global solver may otherwise round an unrelated ramp.
        output=json.loads(graded)
        for key in untouched: output['tiles'][key]=previous[key]
        graded=json.dumps(output,separators=(',',':'),ensure_ascii=False).encode()
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as staging:
        staging.write(gzip.compress(graded,mtime=0))
    staged_path = Path(staging.name)
    staged_path.chmod(0o644)
    staged_path.replace(path)
    stats={k:{'sourceWays':len(v),'mappedWays':len(mapped[k]),'frontageWays':len(inferred[k]),'areaSqM':round(areas[k])} for k,v in used.items()}
    result={'districts':stats,'tiles':len(zones),'source':'OpenStreetMap Shanghai, 2026-11-29','registeredWays':len(set.union(*used.values())),'dataBytes':path.stat().st_size}
    print(json.dumps(result)); report.write_text(json.dumps(result,indent=2)+'\n')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path); parser.add_argument('--report',type=Path,required=True)
    parser.add_argument('--retain-footways',type=Path,help='Preserve existing geometry away from the specified updated way IDs')
    parser.add_argument('--updated-ways',type=Path,help='JSON array of ways surveyed with this extract')
    parser.add_argument('--keep-existing-grades',action='store_true',help='Retain finished elevations in unaffected tiles')
    args=parser.parse_args()
    if bool(args.retain_footways)!=bool(args.updated_ways):
        parser.error('--retain-footways and --updated-ways must be supplied together')
    build(args.pbf,args.report,args.retain_footways,json.loads(args.updated_ways.read_bytes()) if args.updated_ways else (),args.keep_existing_grades)
