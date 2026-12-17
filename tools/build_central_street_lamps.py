"""Build a compact road-light inventory for Huangpu, Hongkou and Lujiazui subdistrict.

Run with the Shanghai OSM PBF and the built game's dist/assets directory.
Shanghai's DG/TJ08-2182 table 4.3.3 guides pole spacing, height and outreach where
OSM has no lamp coordinates. This is a reconstruction, not a measured lamp census.
"""
import argparse
from collections import Counter, defaultdict
from dataclasses import dataclass
import json
import math
from pathlib import Path
import struct
import subprocess

import osmium
from shapely import make_valid
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.strtree import STRtree
from build_roadside_survey import LON, LAT, MX, MZ, ROAD_WIDTH
from build_district_road_sections import way_sections

TOOLS = Path(__file__).resolve().parent
DISTRICTS = ('371650', '398351', '12867312')
PROFILES = ((7.0, 25.0), (9.0, 28.5), (10.0, 32.5))


def project(lon, lat):
    return (lon - LON) * MX, (LAT - lat) * MZ


def number(text, default):
    try:
        return float(str(text).removesuffix('m').strip())
    except ValueError:
        return default


@dataclass
class Road:
    id: int
    line: LineString
    width: float
    layer: int
    direction: int
    tier: int
    lit: bool


class Streets(osmium.SimpleHandler):
    def __init__(self, areas, widths):
        super().__init__()
        self.areas, self.widths = areas, widths
        self.extent = MultiPolygon([p for region in areas for p in region.geoms]).bounds
        self.roads, self.recorded = [], []

    def in_bounds(self, p, margin=50):
        l, t, r, b = self.extent
        return l-margin <= p[0] <= r+margin and t-margin <= p[1] <= b+margin

    def node(self, n):
        if n.tags.get('highway') != 'street_lamp' or not n.location.valid():
            return
        p = project(n.location.lon, n.location.lat)
        if self.in_bounds(p):
            self.recorded.append((n.id, Point(p), number(n.tags.get('height'), 0)))

    def way(self, w):
        t = w.tags
        kind = t.get('highway', '').removesuffix('_link')
        if kind not in ROAD_WIDTH or kind in ('pedestrian','raceway') or t.get('area')=='yes':
            return
        if any(t.get(key) in ('no','private','customers','delivery') for key in ('motor_vehicle','vehicle','access')):
            return
        if t.get('tunnel') in ('yes','building_passage','avalanche_protector') or t.get('covered')=='yes':
            return
        if kind=='service' and (t.get('service') or not t.get('name') and t.get('lit')!='yes'):
            return
        layer = round(number(t.get('layer'), 1 if t.get('bridge')=='yes' else 0))
        if layer < 0: return
        points = [project(n.lon,n.lat) for n in w.nodes if n.location.valid()]
        if len(points)<2 or not any(self.in_bounds(p) for p in points): return
        line = LineString(points)
        if line.length < 1 or not any(line.intersects(a) for a in self.areas): return
        tagged=number(t.get('width:carriageway') or t.get('width'), 0)
        width=self.widths.get(w.id) or tagged or number(t.get('lanes'), 0)*3.25 or ROAD_WIDTH[kind]
        width=min(55,max(2.6,width))
        flag=t.get('oneway')
        direction=-1 if flag=='-1' else int(flag in ('yes','1','true') or
          flag is None and (kind=='motorway' or t.get('junction')=='roundabout'))
        tier=2 if kind in ('motorway','trunk','primary') or width>=13.2 else (
            0 if kind in ('service','living_street','residential') and width<7 else 1)
        self.roads.append(Road(w.id,line,width,layer,direction,tier,t.get('lit')!='no'))


def existing_pavement(assets, areas):
    """Read the game kerb widths; use its building and water envelopes to keep the base clear."""
    widths, obstacles = defaultdict(Counter), []
    for path in (assets/'city-world'/'tiles').glob('*.json'):
        if path.stem=='index': continue
        gx,gz=map(int,path.stem.split('_'))
        tile=Polygon.from_bounds(gx*1024,gz*1024,(gx+1)*1024,(gz+1)*1024)
        if not any(tile.intersects(a) for a in areas): continue
        payload=json.loads(path.read_bytes())
        for rank,width,line,layer,style,way,*_ in payload['r']:
            if style in (0,1) and width>0 and len(line)>1:
                widths[way][width]+=LineString(line).length
        parts=[(row[1],row[4]) for row in payload['b'] if row[2]<2 and row[0]-row[2]>1.6]
        for shell,holes in [*parts,*payload['w']]:
            if len(shell)<3: continue
            poly=Polygon(shell,[h for h in holes if len(h)>2])
            obstacles.append(poly if poly.is_valid else make_valid(poly))
    return {way:scores.most_common(1)[0][0] for way,scores in widths.items()},STRtree(obstacles)


class Alignments:
    """Select only a matching, parallel OSM carriageway when streets and flyovers cross."""
    def __init__(self, assets):
        courses=json.loads(subprocess.check_output(['node',str(TOOLS/'lamp-road-alignments.mjs'),str(assets)]))
        self.routes=defaultdict(list)
        for c in courses:
            lines=[LineString([(s[0],s[1]),(s[2],s[3])]) for s in c['segments']]
            tree=STRtree(lines)
            for opposing,ways in [(False,c['ways']),(True,c['opposing'])]:
                for way in ways: self.routes[way].append((tree,c['segments'],opposing))

    def kerb(self, road, p, nx, nz, recorded, baseline, y):
        closest=math.inf
        result=(baseline.x,baseline.y,y,nx,nz)
        for tree,segments,opposing in self.routes.get(road.id,[]):
            i=tree.nearest(p)
            ax,az,bx,bz,ya,yb,left,right,left2,right2,reserved=segments[i]
            if opposing:
                if left2 is None: continue
                left,right=left2,right2
            length=math.hypot(bx-ax,bz-az)
            if length < .01: continue
            tx,tz=(bx-ax)/length,(bz-az)/length
            if abs(nx*tx+nz*tz)>.42: continue
            along=max(0,min(length,(p.x-ax)*tx+(p.y-az)*tz))
            x,z=ax+along*tx,az+along*tz
            distance=math.hypot(p.x-x+tz*(left+right)/2,p.y-z-tx*(left+right)/2)
            if distance>=closest or distance>max(11,(right-left)*.65): continue
            closest=distance
            if reserved:
                result=None
                continue
            side=1 if tx*nz-tz*nx>0 else -1
            ground=ya+(yb-ya)*along/length
            edge=right if side>0 else left
            if recorded:
                original=(baseline.y-z)*tx-(baseline.x-x)*tz
                if side*(original-edge)>.32:
                    result=(baseline.x,baseline.y,ground,-tz*side,tx*side)
                    continue
            kerb=edge+side*.8
            result=(x-tz*kerb,z+tx*kerb,ground,-tz*side,tx*side)
        return result

    def deck_height(self, road, point):
        height=.05+5.45*road.layer
        distance=math.inf
        for tree,segments,opposing in self.routes.get(road.id,[]):
            i=tree.nearest(point)
            x,z,xx,zz,ya,yb,l,r,ll,rr,_=segments[i]
            if opposing:
                if ll is None: continue
                l,r=ll,rr
            dx,dz=xx-x,zz-z
            span=math.hypot(dx,dz)
            if span<.01: continue
            t=max(0,min(1,((point.x-x)*dx+(point.y-z)*dz)/(span*span)))
            gap=math.hypot(point.x-x-dx*t+dz*(l+r)/(2*span),point.y-z-dz*t-dx*(l+r)/(2*span))
            if gap<min(distance,(r-l)/2+7):
                distance,height=gap,ya+t*(yb-ya)
        return height


def nearby(catalog,x,z,radius):
    for i in range(math.floor((x-radius)/24),math.floor((x+radius)/24)+1):
        for j in range(math.floor((z-radius)/24),math.floor((z+radius)/24)+1):
            yield from catalog.get((i,j),())


def illuminance(catalog,x,z,y):
    lux=0
    for _,_,floor,nx,nz,h,_,xp,zp,across,peak in nearby(catalog,x,z,43):
        if abs(floor-y)>2.8: continue
        dx,dz=x-xp,z-zp
        a=(dx*nx+dz*nz)/across
        b=(dz*nx-dx*nz)/(h*2.95)
        lux+=peak*max(0,1-a*a-b*b)**2
    return lux


def write_lamps(source, assets):
    admin=json.loads((TOOLS/'surveys'/'central-shanghai-boundaries.json').read_bytes())['districts']
    areas=[MultiPolygon([Polygon(p[0],p[1:]) for p in admin[id]['polygons']]) for id in DISTRICTS]
    corners=json.loads((TOOLS/'surveys'/'district-junction-aprons.json').read_bytes())
    aprons=STRtree([Polygon(row['pavement'],row['holes']).buffer(.55) for row in corners])
    widths, obstacles=existing_pavement(assets,areas)
    widths.update({way:row[0]/10 for way,row in way_sections().items()})
    ways=Streets(areas,widths)
    ways.apply_file(str(source),locations=True,idx='flex_mem')
    roads=ways.roads
    lines=STRtree([r.line for r in roads])
    profiles=Alignments(assets)
    owned=json.loads((TOOLS/'surveys'/'north-bund-road.json').read_bytes())
    custom=set(owned['ways'])|{owned['huangpuFrontage']['way']}
    # The common deck generator keeps these short crossings over Hongkou Port at street height.
    low_spans=set(sum(json.loads((TOOLS.parent/'src'/'hongkou-bridges.json').read_bytes()).values(),[]))
    poles, catalog, seen = [], defaultdict(list), [Counter() for _ in areas]
    served=[set() for _ in areas]

    def insert(index,s,side,recorded=None,height=0):
        r=roads[index]
        if not r.lit or r.id in custom: return
        p=r.line.interpolate(s)
        region=next((i for i,a in enumerate(areas) if a.covers(p)),None)
        if region is None: return
        a=r.line.interpolate(max(0,s-1.1)); b=r.line.interpolate(min(r.line.length,s+1.1))
        length=a.distance(b)
        if length < .01: return
        nx,nz=(a.y-b.y)/length,(b.x-a.x)/length
        if recorded is not None: side=1 if (recorded.x-p.x)*nx+(recorded.y-p.y)*nz>=0 else -1
        nx*=side; nz*=side
        base=Point(p.x+nx*(r.width*.5+.76),p.y+nz*(r.width*.5+.76))
        if recorded is not None and p.distance(recorded)>r.width*.5+.2:
            base=recorded
        surface=.08 if r.id in low_spans else .05+5.45*r.layer
        pose=profiles.kerb(r,p,nx,nz,recorded is not None,base,surface)
        if pose is None: return
        x,z,y,nx,nz=pose
        point=Point(x,z)
        if y<2 and len(aprons.query(point,predicate='intersects')):
            # The measured stop-line approach can be wider than the upstream way.
            # Follow the same side's normal to its flared curb, including base clearance.
            for step in range(1,25):
                probe=Point(x+.5*step*nx,z+.5*step*nz)
                if not len(aprons.query(probe,predicate='intersects')):
                    point=probe
                    x,z=point.x,point.y
                    break
            else: return
        if y<2 and r.id not in low_spans and len(obstacles.query(point,predicate='intersects')): return
        h=height if 3.5<=height<=16 else PROFILES[r.tier][0]
        suspended=False
        for j in lines.query(point,predicate='dwithin',distance=28):
            other=roads[j]
            if j==index: continue
            gap=point.distance(other.line)
            if recorded is None and other.layer==r.layer and gap<other.width*.5+.15: return
            if other.layer>r.layer and gap<other.width*.5-.25:
                headroom=profiles.deck_height(other,point)-1.28-y
                if 3.15<headroom<h+.3:
                    h=headroom
                    suspended=True
        cell=(math.floor(x/24),math.floor(z/24))
        for xx,zz,yy,ux,uz,old_h,*_ in nearby(catalog,x,z,18):
            if abs(yy-y)>2: continue
            dx,dz=x-xx,z-zz
            distance=math.hypot(dx,dz)
            if distance<1.6: return
            if recorded is not None: continue
            # Parallel frontages can have two distinct banks. Reject adjoining
            # ends of the same bank, allowing the separate curb of a service lane.
            same_bank=-nx*ux-nz*uz>.4 and abs(dx*nx+dz*nz)<3.45
            if distance<(min(17.6,min(h,old_h)*1.8) if same_bank else 4.25): return
        reach=.45 if suspended else 2.06*h/10
        aim=reach+min(r.width*.28,h*.7)
        across=max(h*1.12,min(h*1.8,r.width*.72+2))
        peak=(13.5,20,25)[r.tier]
        catalog[cell].append((x,z,y,-nx,-nz,h,r.tier,x-nx*aim,z-nz*aim,across,peak))
        # Azimuth points from mast to the traffic lane. Projected coordinates are
        # packed in quarter metres; Z is offset to include Hongkou's northern tip.
        angle=round(math.atan2(-nz,-nx)*128/math.pi)%256
        flags=r.tier+(4 if recorded is not None else 0)+region*8+(32 if suspended else 0)
        poles.append((round(x*4),round((z+4096)*4),round(y*10),angle,round(h*10),round(r.width*4),flags))
        seen[region]['mapped' if recorded is not None else 'estimated']+=1
        if suspended: seen[region]['underDeck']+=1
        served[region].add(r.id)
        return True

    for _,p,height in sorted(ways.recorded,key=lambda item:item[0]):
        candidates=[(abs(p.distance(roads[i].line)-roads[i].width/2),int(i))
            for i in lines.query(p,predicate='dwithin',distance=30)
            if p.distance(roads[i].line)<=roads[i].width/2+5.5 and roads[i].layer==0]
        if candidates:
            _,i=min(candidates)
            insert(i,roads[i].line.project(p),1,p,height)

    runs=[]
    for i,r in sorted(enumerate(roads),key=lambda pair:(-pair[1].tier,pair[1].id)):
        if not r.lit or r.id in custom or r.line.length<10: continue
        paired=r.width>=(16.5 if r.direction else 13.2)
        count=max(1,math.floor(r.line.length/PROFILES[r.tier][1]+.5))
        a,b=r.line.coords[0],r.line.coords[-1]
        # When OSM changes the direction of a two-way centreline, a single bank of
        # poles stays on the same kerb. One-way carriageways use the driver's right.
        ordering=(b[0]-a[0]) if abs(b[0]-a[0])>abs(b[1]-a[1]) else (b[1]-a[1])
        side=r.direction or (1 if ordering>=0 else -1)
        runs.append((i,r,side,count))
        for n in range(count):
            station=(n+.5)*r.line.length/count
            insert(i,station,side)
            if paired: insert(i,station,-side)
    # Recheck the traffic surface between the heads. An intersecting carriageway,
    # a building, or the underside of a viaduct can consume the first-choice site.
    for i,r,side,count in runs:
        step=r.line.length/(2*count)
        for n in range(1,2*count):
            s=n*step
            p=r.line.interpolate(s)
            y=profiles.deck_height(r,p) if r.id in profiles.routes else r.layer*5.45
            if illuminance(catalog,p.x,p.y,y)>=(5.5,7,8)[r.tier]: continue
            found=False
            for offset in (0,-3.4,3.4):
                ss=min(r.line.length-1.3,max(1.3,s+offset))
                for bank in (-side,side):
                    if insert(i,ss,bank):
                        found=True;break
                if found: break
    poles.sort(key=lambda p:(p[1]//768,p[0]//768,p[1],p[0]))
    destination=assets/'shanghai'/'central-street-lamps.bin'
    with destination.open('wb') as f:
        f.write(struct.pack('<4sI',b'SHL1',len(poles)))
        for pole in poles: f.write(struct.pack('<hhhBBBB',*pole))
    for i,id in enumerate(DISTRICTS):
        print(admin[id]['name'],seen[i],len(served[i]),'ways')
    print(len(poles),'street standards,',destination.stat().st_size,'bytes')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf',type=Path)
    parser.add_argument('assets',type=Path)
    args=parser.parse_args()
    write_lamps(args.pbf,args.assets.resolve())
    from fit_surveyed_lamp_bases import register
    register(args.assets.resolve(),args.pbf,True,('central',))
