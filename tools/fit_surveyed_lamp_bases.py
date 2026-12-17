"""Move estimated ground lamps out of widened Shanghai carriageways, keeping their original bank."""
import argparse
import gzip
import json
import math
from pathlib import Path
import struct
import subprocess

import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree

from build_local_street_network import ROOT, Survey, read
from local_carriageway_clearance import edge_points, swept_ribbons
from survey_width_ranges import width_at


def foot(x,z,ux,uz,height):
    # Same .40 x .40 bracket and anisotropic mast scale as fixtureGeometry().
    half=.2*height/10
    return Polygon([(x+i*half*ux-j*.2*uz,z+i*half*uz+j*.2*ux)
                    for i,j in ((-1,-1),(-1,1),(1,1),(1,-1))])


def register(assets,pbf,apply,inventories=('central','route')):
    evidence=read(ROOT/'tools/surveys/district-road-observations.json')['ways']
    ranges=read(ROOT/'tools/surveys/district-road-sections.json').get('widthRanges',{})
    axes, records, tiles = [], [], {}
    for path in (assets/'city-world/tiles').glob('*_*.json'):
        tile=read(path); tiles[path.stem]=tile
        for _,width,pts,layer,style,way in tile['r']:
            if not layer and not style and len(pts)>1:
                axes.append(LineString(pts)); records.append((way,width))
    streets=STRtree(axes)
    published=STRtree([line for line,(w,_) in zip(axes,records) if str(w) in evidence])
    owners=[row for row in records if str(row[0]) in evidence]
    files={}; candidates=[]
    for filename,fmt,origin in [('central','<hhhBBBB',4096),('route','<iihBBBB',0)]:
        path=assets/f'shanghai/{filename}-street-lamps.bin'
        if filename not in inventories or not path.is_file():continue
        raw=bytearray(path.read_bytes()); row=struct.Struct(fmt)
        files[path]=(raw,row,origin)
        for i,(xx,zz,y,angle,h,old,flags) in enumerate(row.iter_unpack(raw[8:])):
            # Retain mapped fixtures, suspended lights and elevated structures.
            if flags & 36 or not -1<=y<=6:continue
            x,z=xx/4,zz/4-origin; p=Point(x,z); rad=angle*math.pi/128
            ux,uz=math.cos(rad),math.sin(rad)
            for j in published.query(p,predicate='dwithin',distance=28):
                way,wide=owners[j]; line=published.geometries[j]
                projected=line.interpolate(line.project(p))
                spec=ranges.get(str(way))
                w=width_at(spec,projected.coords[0]) if spec else wide
                # The outreach points towards the associated carriageway. Do
                # not steal an intersecting street's poles, or a median lamp.
                dx,dz=projected.x-x,projected.y-z; dist=math.hypot(dx,dz)
                if w>old/4+.20 and dist<w/2+.3 and dx*ux+dz*uz>.72*max(1,dist):
                    candidates.append((path,i,way,p,ux,uz,w,h/10));break
    if not candidates:return []
    nearby_ids={records[j][0] for _,_,_,p,*_ in candidates
                for j in streets.query(p,predicate='dwithin',distance=50)}
    args=['node',str(ROOT/'tools/district-clearance-surfaces.mjs')]
    raw=json.loads(subprocess.check_output(args,cwd=ROOT,input=json.dumps(list(nearby_ids)).encode()))
    roadbed=[shapely.make_valid(Polygon(zip(xz[::2],xz[1::2]))) for _,*xz in raw]
    graph=read(assets/'local-streets/network.json')
    affected={way for _,_,way,*_ in candidates}
    for i,e in enumerate(graph['edges']):
        if graph['ways'][e[2]][0] not in affected:continue
        coords=edge_points(graph,e)
        profile=graph.get('clearances',{}).get(str(i))
        if not profile:
            profile=[[0,-e[3]/2,e[3]/2],[LineString(coords).length,-e[3]/2,e[3]/2]]
        _,faces=swept_ribbons(coords,profile)
        roadbed.extend(faces)
    asphalt=STRtree(roadbed)
    floors=json.loads(gzip.decompress((assets/'city-world/district-footways.json.gz').read_bytes()))['tiles']
    cells={(int(p.x//1024)+dx,int(p.y//1024)+dz) for _,_,_,p,*_ in candidates
           for dx in (-1,0,1) for dz in (-1,0,1)}
    walks=[];obstacles=[]
    for x,z in cells:
        key=f'{x}_{z}'
        for poly in floors.get(key,[[]])[0]:
            rs=[[(x*1024+v[i]/20,z*1024+v[i+1]/20) for i in range(0,len(v),3)] for v in poly]
            walks.append(shapely.make_valid(Polygon(rs[0],rs[1:])))
        tile=tiles.get(key,{})
        rings=[(rr,holes) for h,rr,base,_,holes,*_ in tile.get('b',[]) if base<2.4 and h>.4]
        for rr,holes in [*rings,*tile.get('w',[]),*tile.get('g',[])]:
            obstacles.append(shapely.make_valid(Polygon(rr,holes)))
    survey=Survey(set());survey.apply_file(str(pbf),locations=True)
    obstacles.extend(survey.fences)
    walk=STRtree(walks);block=STRtree(obstacles)
    report=[];modified=set()
    for path,i,way,p,ux,uz,width,h in candidates:
        base=foot(p.x,p.y,ux,uz,h)
        own=shapely.union_all(asphalt.geometries.take(asphalt.query(p,predicate='dwithin',distance=24)))
        if not own.intersects(base):continue
        nearby=shapely.union_all(walk.geometries.take(walk.query(p,predicate='dwithin',distance=18)))
        choices=[]
        for along in (0,1,-1,2,-2,4,-4,7,-7,11,-11):
            for step in range(1,33):
                out=step*.25
                x=round((p.x-ux*out-uz*along)*4)/4
                z=round((p.y-uz*out+ux*along)*4)/4
                pad=foot(x,z,ux,uz,h);distance=own.distance(pad)
                if distance<.44 or block.query(pad.buffer(.15),predicate='intersects').size:continue
                paved=nearby.covers(pad.buffer(.035))
                # Prefer the closest available public walking surface. When the
                # map only has a verge, keep the fixture on the clear outer bank.
                choices.append((not paved,math.hypot(x-p.x,z-p.y),x,z,distance))
                if paved or nearby.is_empty:break
        if not choices:raise ValueError(f'No clear outer bank for {path.name}/{i} on way {way}')
        unpaved,shift,x,z,clearance=min(choices)
        buf,stride,origin=files[path]; at=8+i*stride.size
        _,_,floor,angle,height,_,flags=stride.unpack_from(buf,at)
        # At the registered sidewalks, the lowest visible bracket is 4–5 cm
        # above the mast origin and the curb top is about 21 cm above datum zero.
        if not unpaved:floor=2
        stride.pack_into(buf,at,round(x*4),round((z+origin)*4),floor,angle,height,round(width*4),flags)
        report.append({'file':path.name,'row':i,'way':way,'from':[p.x,p.y],'to':[x,z],
                       'onPaving':not unpaved,'shiftM':round(shift,3),'baseClearanceM':round(clearance,3)})
        modified.add(path)
    if apply:
        for path in modified:
            stage=path.with_suffix('.bin.tmp');stage.write_bytes(files[path][0]);stage.replace(path)
    return report


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pbf',type=Path,required=True)
    parser.add_argument('--assets',type=Path,default=ROOT/'dist/assets')
    parser.add_argument('--write',action='store_true')
    parser.add_argument('--report',type=Path)
    args=parser.parse_args();report=register(args.assets,args.pbf,args.write)
    if args.report:args.report.write_text(json.dumps(report,indent=2)+'\n')
    print(f'{len(report)} reconstructed street lamp bases')
