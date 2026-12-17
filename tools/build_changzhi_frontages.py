"""Fit pedestrian areas to the same split roads and mitres as the game.

Run extract_changzhi_axes.mjs first when refreshing the OSM network.
Optional CHMv2 crowns come from 1321211021.tif, WRI / Meta, CC BY 4.0.
Geometry is in local metres (east, south). Do not embed image tiles.
"""
import argparse
import json
import math
from pathlib import Path
import subprocess

from shapely import LineString, Polygon, Point, box, union_all, get_parts

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'tools/surveys'
ASSETS = ROOT / 'dist/assets'
SMP = ASSETS / 'shanghai/hongkou/sinar-mas-plaza.json'


def read_geometry():
    script = """
import {changzhiAxes,officeMouth} from './src/changzhi-road.js';
import {cruiseJunctions,cruiseArms} from './src/changzhi-junctions.js';
import {lion,lionEast,lionWest,lionJoin} from './src/changzhi-site.js';
import {eastDamingPoint,eastDamingSection} from './src/north-bund-road.js';
import {stationStairs,stationPlan} from './src/magnolia-station.js';
import {play} from './src/playground-site.js';
import {hotelKerb} from './src/w-drive.js';
import {worksAreas} from './src/cruise-block.js';
import {loadNetwork} from './tools/audit_local_street_network.mjs';
const roads={};
for(const [k,a]of changzhiAxes){
  const stations=[...new Set([...a.knots,...a.breaks])].sort((x,y)=>x-y);
  const ends=stations.map(s=>{
    const {left,right}=a.section(s);
    return [s,a.at(s,left),a.at(s,right)];
  });
  roads[k]={lo:a.lo,hi:a.hi,ends};
}
const daming=[],northWalk=[];
for(let s=0;s<=470;s+=2){
  const {left,right}=eastDamingSection(s);
  const at=u=>{const {x,z}=eastDamingPoint(s,u);return [x,z];};
  daming.push([at(left),at(right)]);
  if(s<=454)northWalk.push([at(left),at(left-6.44)]);
}
const cuts=[...stationStairs.map(e=>e.cut),stationPlan.court.cut,stationPlan.passage.cut,stationPlan.ring.hotel.cut];
// The old paved site boundary bypassed the retail entrance between
// exits 2 and 3. Register the whole apron before cutting out the stairs.
const northSquare=play.path([[-144,-2.7],[-29,-2.3],[7,-2.1],[9,16.7],[-39,31.22],
  [-86.229,36.78],[-123.56,24.951],[-143.17,16.9]]);
const plaza=lion.path([[-162,-34],[-121,-67],[-104,-75],[2,-75],[16,-73],[17,4],[12,14],[-152,14]]);
const keepOut=stationStairs.map(e=>e.face.rect(-10,-6,10,9));
const twins=[lionEast,lionWest,lionJoin,lion.rect(-17.58,-17.22,10.38,6.1)];
const masts=cruiseArms.map(m=>m.at(m.s+.5*m.sign,m.mast));
// The north end straddles two tiles. Xinjian has two converging
// southbound ways. Both must cut the same verge before kerbs are added.
const {main,graph}=loadNetwork('dist/assets/');
main.local=graph;
const northWays=[145007007,145007009,145007012,145007015,176150317,53672341];
const borders=[];
for(const [i,[,,w]] of graph.data.edges.entries()){
  if(!northWays.includes(graph.data.ways[w][0]))continue;
  const r=main.road('local-'+i),n=Math.ceil(r.length/1.5);
  borders.push(Array.from({length:n+1},(_,j)=>{
    const s=j*r.length/n;
    return r.roadEdges(s).map(u=>{const {x,z}=r.at(s,u);return [x,z];});
  }));
}
const apron=stationStairs[0].at.path([[-91,-5],[-74,-4],[-65,-7],[-51,-7],[-55,29],
  [-36,89],[-28,94],[6,115],[60,129],[110,112],[123,58],[137,57],[147,161],[131,164],
  [122,163],[-29,171],[-47,164],[-66,107],[-80,59]]);
console.log(JSON.stringify({roads,daming,northWalk,cuts,plaza,twins,junctions:cruiseJunctions,keepOut,masts,
  officeMouth,northSquare,hotelKerb,worksAreas,apron,borders,northWays}));
"""
    return json.loads(subprocess.check_output(
        ['node','--input-type=module','-e',script],cwd=ROOT))


def pieces(g,kind):
    if g.is_empty:
        return
    if g.geom_type == kind:
        yield g
    elif hasattr(g,'geoms'):
        for p in get_parts(g):
            yield from pieces(p,kind)


def coords(line):
    return [[round(x,3),round(z,3)] for x,z in line.coords]


def rings(g):
    return [[coords(p.exterior)[:-1], *[coords(h)[:-1] for h in p.interiors if Polygon(h).area>.01]]
            for p in pieces(g,'Polygon') if p.area>.001]


def strip(rows):
    return Polygon([a for a,b in rows]+[b for a,b in rows[::-1]]).buffer(0)


def entry_gardens(planting,road,entrances):
    """Rounded contours fitted to the landscaped part of the south court.

    The block is used for temporary markets as well. The open floor between
    these beds stays available for the permanent east-west walking route.
    """
    outlines=[
        [(-238.97,-2741.32),(-238.46,-2740.06),(-232.46,-2739.93),
         (-220.39,-2741.23),(-216.22,-2743.82),(-219.8,-2743.79),(-238.66,-2742.18)],
        [(-254.26,-2720.85),(-251.86,-2718.39),(-241.68,-2719.63),(-228.92,-2733.61),
         (-230.99,-2734.11),(-238.73,-2726.11),(-243.14,-2724.07),(-249.48,-2724.36)],
        [(-208.82,-2734.82),(-207.626,-2740.24),(-202.7,-2743.388),(-197.9,-2743.07),
         (-187.85,-2724.295),(-193.76,-2720.19),(-196.07,-2718.86),(-203.47,-2723.44),(-208.4,-2729.8)],
        [(-186.81,-2746.05),(-186.45,-2750.48),(-182.33,-2754.9),
         (-174.13,-2754.21),(-170.6,-2747.73),(-179.93,-2741.41),(-184.67,-2742.89)],
        [(-250.34,-2698.194),(-245.77,-2703.23),(-239.45,-2700.24),(-235.53,-2694.71),
         (-249.12,-2688.236),(-252.65,-2690.17)],
    ]
    gardens=[]
    for i,ring in enumerate(outlines):
        r=[.61,.99,1.39,1.26,2.54][i]
        p=Polygon(ring).buffer(-r).buffer(r,quad_segs=5).difference(road.buffer(.66))
        assert p.geom_type=='Polygon' and p.area>18 and not p.intersects(entrances)
        gardens.append(p.simplify(.056))
    rows=[]
    for b in [planting,*gardens]:
        top=b.buffer(-.24,join_style='mitre')
        assert top.geom_type=='Polygon' and top.area>12
        rows.append([coords(b.exterior)[:-1],coords(top.exterior)[:-1]])
    (OUT/'magnolia-beds.json').write_text(json.dumps(rows,separators=(',',':'))+'\n')


def build(raster):
    data=read_geometry()
    mall=json.loads(SMP.read_bytes())
    tile=json.loads((ASSETS/'city-world/tiles/-1_-3.json').read_bytes())
    street,zone=[],[]
    for key,road in data['roads'].items():
        sections=road['ends']
        surface=[(a,b) for s,a,b in sections]
        if int(key)==1323408310:
            # Each branch at the shared tip of the loop has its own
            # normal. Build the union instead of inverting the overlap.
            loop=union_all([strip(surface[i-1:i+1]) for i in range(1,len(surface))])
            inner=max((Polygon(h) for h in loop.interiors),key=lambda p:p.area)
            planting=inner.buffer(-2.09).buffer(1.32,quad_segs=4).simplify(.042)
            assert planting.geom_type=='Polygon' and planting.area>75
            # The two traffic streams share a wide paved fan beyond
            # the end of the triangular island. This is also the part
            # used by a driver continuing around the loop a second time.
            drive_surface=Polygon(loop.exterior).union(Polygon(data['officeMouth'])).difference(planting)
            assert drive_surface.geom_type=='Polygon' and len(drive_surface.interiors)==1
            street.append(drive_surface)
        else:
            street.append(strip(surface))
        rows=[(a,b) for s,a,b in sections if road['lo']-.002<=s<=road['hi']+.002]
        verge=12.4 if int(key) in (1068447146,35422924,53672154,71521593) else 6.55
        zone.append(strip(rows).buffer(verge,quad_segs=3))
    street.append(strip(data['daming']))
    hotel=Polygon(data['hotelKerb'])
    assert hotel.is_valid
    street.append(hotel)
    zone.append(strip(data['northWalk']))
    site=union_all([Polygon(r) for r in data['worksAreas']])
    apron=Polygon(data['apron'])
    assert apron.is_valid
    zone.append(apron)
    street.extend(strip(row).simplify(.014) for row in data['borders'])
    field=box(-570,-3148,42,-2540)
    # Preserve minor public drives. Private garage ramps are represented by
    # their street mouths only, with the landings at footway level.
    for rank,w,line,layer,style,way,*_ in tile['r']:
        if str(way) in data['roads'] or way in data['northWays'] or way==168993860 or layer or style:
            continue
        axis=LineString(line)
        if axis.intersects(field):
            # At a service crossing the directly draped road and the
            # sidewalk must overlap slightly after float32 rounding.
            street.append(axis.buffer(w/2-.045,cap_style='flat',join_style='mitre'))
    ramps=[]
    aprons=[]
    for j in data['junctions']:
        c=Polygon(j['boundary'])
        assert c.is_valid,j['name']
        street.append(c)
        zone.append(c.buffer(8,quad_segs=4))
        for a,b,w in j['crossings']:
            ramps.append(LineString([a,b]).buffer(w/2+1.22,quad_segs=6))
            for near,far in [(a,b),(b,a)]:
                dx=(near[0]-far[0])/math.dist(a,b)
                dz=(near[1]-far[1])/math.dist(a,b)

                def p(u,v):
                    return (near[0]+u*dx-v*dz,near[1]+u*dz+v*dx)

                apron=Polygon([p(-.87,-w*.5-1.1),p(-.87,w*.5+1.1),
                               p(2.61,w*.5+1.1),p(2.61,-w*.5-1.1)])
                aprons.append((apron,near,dx,dz,w))
    road=union_all(street).buffer(0)
    area=union_all(zone).intersection(field)
    area=union_all([area,Polygon(data['plaza']),Polygon(data['northSquare']),
                    Polygon(mall['ground']).buffer(2.35)])
    entrances=union_all([Polygon(q).buffer(.036,join_style='mitre') for q in data['cuts']])
    entry_gardens(planting,road,entrances)
    base=area.difference(road).difference(entrances).difference(site).buffer(0)
    # Remove centimetre-wide slivers at miter joints. A small recess permits
    # the exposed kerb to be installed entirely on the pedestrian side.
    base=base.buffer(-.054,join_style='mitre').buffer(.054,join_style='mitre').simplify(.012)
    kerb=road.buffer(.117,quad_segs=2).boundary.intersection(area.buffer(-1.8)).difference(union_all(ramps))
    edges=[coords(p.simplify(.044)) for p in pieces(kerb,'LineString') if p.length>1.02]
    # Triangulate only after the ramp polygons have been cut out. Raising
    # a vertex of a block-length polygon would tilt the entire footway.
    slopes=[]
    for patch,p,dx,dz,w in aprons:
        def at(s,d):
            return p[0]+dx*s-dz*d,p[1]+dz*s+dx*d

        # Subdivide at the break-of-slope lines. The wings rise back to
        # kerb height on the two diagonal edges of the centre trapezoid.
        inside=base.intersection(patch)
        strips=[]
        for s,t in [(-.88,.11),(.11,2.24),(2.24,2.62)]:
            widths=[w*.5+max(0,min(1,(u-.11)/2.13))*1.06 for u in [s,t]]
            v,r=widths
            strips.append(Polygon([at(s,-v),at(s,v),at(t,r),at(t,-r)]))
            for side in [-1,1]:
                d=side*(w*.5+1.11)
                strips.append(Polygon([at(s,v*side),at(s,d),at(t,d),at(t,r*side)]))
        for strip_piece in strips:
            for poly in rings(inside.intersection(strip_piece)):
                slopes.append([poly,p,dx,dz,w])
        base=base.difference(patch)
    result=dict(walk=rings(base),kerbs=edges,ramps=slopes)
    (OUT/'magnolia-drive.json').write_text(json.dumps(rings(drive_surface)[0],separators=(',',':'))+'\n')
    path=OUT/'changzhi-walks.json'
    path.write_text(json.dumps(result,separators=(',',':'))+'\n')
    print(len(result['walk']),'walk polygons,',len(edges),'kerb runs,',len(slopes),'ramp faces')
    if raster:
        import rasterio
        from build_zhiyang_canopy import sample_area
        exclude=[road.buffer(2.85),entrances.buffer(4.8),site.buffer(1.12),*ramps]
        exclude.extend(Polygon(s).buffer(2) for s in data['keepOut']+data['twins'])
        exclude.extend(Point(x,z).buffer(2.8) for x,z in data['masts'])
        exclude.extend(Polygon(p,h).buffer(2.9) for _,p,_,_,h,*_ in tile['b']
                       if Polygon(p,h).intersects(field))
        region=area.buffer(5.13).difference(union_all(exclude))
        with rasterio.open(raster) as src:
            crowns=sample_area(src,region,tile['t'])
        path=OUT/'changzhi-crowns.json'
        path.write_text(json.dumps(crowns,separators=(',',':'))+'\n')
        print(len(crowns),'estimated crowns')


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--canopy',type=Path)
    build(cli.parse_args().canopy)
