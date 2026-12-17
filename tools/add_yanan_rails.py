"""Fit non-drivable concrete parapets to independent native interchange decks.
Use the original GLB to identify where the source had barriers; all output positions
and grades come from the replacement road edges sampled by sample_yanan_asphalt.mjs.
Usage: python3 add_yanan_rails.py original.glb retained.glb edges.json track.json output.glb
"""
from collections import defaultdict,Counter
from pathlib import Path
import json,math,sys
from retain_yanan_structures import Gltf

CELL=20
def cells(x0,z0,x1,z1):
    for i in range(math.floor(x0/CELL),math.floor(x1/CELL)+1):
        for k in range(math.floor(z0/CELL),math.floor(z1/CELL)+1):yield (i,k)
def box(poly):
    return min(p[0] for p in poly),min(p[1] for p in poly),max(p[0] for p in poly),max(p[1] for p in poly)
def clip(poly,a,b,sgn):
    out=[]
    for i,p in enumerate(poly):
        q=poly[(i+1)%len(poly)]; ux=b[0]-a[0]; uz=b[1]-a[1]
        u=sgn*(ux*(p[1]-a[1])-uz*(p[0]-a[0]));v=sgn*(ux*(q[1]-a[1])-uz*(q[0]-a[0]))
        if u>=0:out.append(p)
        if (u>0>v) or (v>0>u):out.append((p[0]+u/(u-v)*(q[0]-p[0]),p[1]+u/(u-v)*(q[1]-p[1])))
    return out
def grid_add(grid,poly,what):
    for key in cells(*box(poly)):grid[key].append(what)
def footprint(a,b,own=False):
    dx=b[0]-a[0];dz=b[2]-a[2];n=math.hypot(dx,dz);tx=dx/n;tz=dz/n
    # Buffer the full thickness of the barrier and the reachable opening on either side.
    inside,outside,brim=(.12,.37,.01) if own else (-.65,1.15,.8)
    return [(p[0]+w*p[3]+dl*tx,p[2]+w*p[4]+dl*tz) for p,w,dl in [(a,inside,-brim),(a,outside,-brim),(b,outside,brim),(b,inside,brim)]]
def safety(a,b,way,faces,grid):
    sweep=footprint(a,b);skirt=footprint(a,b,True)
    sx=a[0];sz=a[2];vx=b[0]-sx;vz=b[2]-sz;dd=vx*vx+vz*vz
    for i in set(i for k in cells(*box(sweep)) for i in grid.get(k,[])):
        tag,tri,hx,hz,origin,sgn=faces[i]
        polygon=skirt if tag==way else sweep
        for j,p in enumerate(tri):
            polygon=clip(polygon,p,tri[(j+1)%3],sgn)
            if not polygon:break
        if not polygon:continue
        delta=[a[1]+(b[1]-a[1])*((x-sx)*vx+(z-sz)*vz)/dd-(hx*x+hz*z+origin) for x,z in polygon]
        # Do not add a barrier near a lane crossing at this height, or directly
        # beneath an upper vehicle whose underbody might come into contact.
        if max(delta)>-1.4 and min(delta)<2.6:return False
    return True

def original_rails(file,index,offset):
    p=file.doc['meshes'][index]['primitives'][0];pos=file.get(p['attributes']['POSITION']);col=file.get(p['attributes']['COLOR_0']);ids=[i for i, in file.get(p['indices'])];lines=[];grid=defaultdict(list);seen=set()
    for j in range(0,len(ids),3):
        f=ids[j:j+3]
        if col[f[0]][:3]!=(133,144,141):continue
        pts=sorted(set((pos[i][0]+offset[0],pos[i][2]+offset[1]) for i in f))
        if len(pts)!=2 or tuple(pts) in seen:continue
        seen.add(tuple(pts));(x,z),(qx,qz)=pts;dx=qx-x;dz=qz-z;dd=dx*dx+dz*dz
        if dd<.1:continue
        line=(x,z,dx,dz,dd);idx=len(lines);lines.append(line)
        grid_add(grid,[(min(x,qx)-3,min(z,qz)-3),(max(x,qx)+3,max(z,qz)+3)],idx)
    return (lines,grid)
def reference(a,b,old):
    lines,grid=old
    dx=b[0]-a[0];dz=b[2]-a[2];length=math.hypot(dx,dz)
    # Sample both ends plus the centre; an unrelated perpendicular ramp does not qualify.
    for t in (0,.5,1):
        x=a[0]+dx*t;z=a[2]+dz*t
        for i in grid.get((math.floor(x/CELL),math.floor(z/CELL)),[]):
            rx,rz,ux,uz,dd=lines[i]
            if abs(dx*ux+dz*uz)<length*math.sqrt(dd)*.95:continue
            f=min(1,max(0,((x-rx)*ux+(z-rz)*uz)/dd))
            if math.hypot(x-rx-f*ux,z-rz-f*uz)<2.75:break
        else:return False
    return True

def mix(a,b,t):return tuple(x+(y-x)*t for x,y in zip(a,b))
def run(oldfile,basefile,sample,trackfile,outfile):
    original=Gltf(oldfile);out=Gltf(basefile)
    track=json.loads(Path(trackfile).read_bytes());sceneorigin=track['siteOrigin']; marks={m['name']:m for m in track['landmarks'] if m['kind']=='interchange'}
    samples=json.loads(Path(sample).read_bytes())
    grid=defaultdict(list);faces=[]
    for tag,*v in samples['triangles']:
        (x,y,z),(ex,ey,ez),(fx,fy,fz)=(v[i:i+3] for i in (0,3,6))
        dx=ex-x;dz=ez-z;ux=fx-x;uz=fz-z;det=dx*uz-dz*ux
        if abs(det)<.000001:continue
        hx=((ey-y)*uz-(fy-y)*dz)/det;hz=(dx*(fy-y)-ux*(ey-y))/det
        tri=((x,z),(ex,ez),(fx,fz));idx=len(faces);faces.append((tag,tri,hx,hz,y-hx*x-hz*z,1 if det>0 else -1));grid_add(grid,tri,idx)
    for node in out.doc['nodes']:
        mark=marks.get(node['name'])
        if not mark:continue
        index=node['mesh'];xoff=sceneorigin[0]+node['translation'][0];zoff=sceneorigin[1]+node['translation'][2]; old=original_rails(original,index,(xoff,zoff)); runs=[];seen=set();length=0;stats=Counter()
        for name,way,a,b in samples['edges']:
            if name!=node['name']:continue
            d=math.hypot(b[0]-a[0],b[2]-a[2]);count=math.ceil(d/2.75)
            start=None;last=None
            for i in range(count):
                p=mix(a,b,i/count);q=mix(a,b,(i+1)/count)
                key=tuple(sorted(tuple(round(c,2) for c in e[:3]) for e in (p,q)))
                if key in seen:continue
                seen.add(key)
                inside=all(math.hypot(e[0]-mark['x'],e[2]-mark['z'])<mark['modeledRadiusMeters'] and e[1]>3.2 for e in (p,q))
                safe=inside and reference(p,q,old) and safety(p,q,way,faces,grid)
                if safe:
                    stats['qualified']+=1
                    if start is None:start=p
                    last=q
                if (not safe or i==count-1) and start is not None:
                    # Avoid isolated single-post fragments at a taper.
                    span=math.hypot(last[0]-start[0],last[2]-start[2])
                    if span>=2.8:runs.append((start,last));length+=span
                    start=None
        # Vertices at neighbouring sections are identical. Omit the bulkhead on
        # touching sections; a sealed end is present at each actual break.
        def key(p):return tuple(round(c,3) for c in p[:3])
        ends=Counter(key(r) for pair in runs for r in pair)
        p=out.doc['meshes'][index]['primitives'][0]
        positions=out.get(p['attributes']['POSITION']);normals=out.get(p['attributes']['NORMAL']);colors=out.get(p['attributes']['COLOR_0']);indices=out.get(p['indices'])
        def quad(verts,color):
            a,b,c,_=verts;u=[j-i for i,j in zip(a,b)];v=[j-i for i,j in zip(a,c)]
            nx=u[1]*v[2]-u[2]*v[1];ny=u[2]*v[0]-u[0]*v[2];nz=u[0]*v[1]-u[1]*v[0];ln=math.sqrt(nx*nx+ny*ny+nz*nz)
            if ln<.000001:return
            off=len(positions);positions.extend(verts);normals.extend([(nx/ln,ny/ln,nz/ln)]*4);colors.extend([(*color,255)]*4);indices.extend((off+i,) for i in (0,1,2,0,2,3))
        def ring(p):
            x,y,z,nx,nz=p
            # The inside lip sits 18 mm outside the existing carriageway fascia.
            return [(x-xoff+w*nx,y+h,z-zoff+w*nz) for w,h in ((.018,0),(.065,.82),(.305,.82),(.335,-1.0))]
        for a,b in runs:
            pa,pb=ring(a),ring(b)
            for k,color in enumerate(((123,128,127),(155,157,152),(91,95,96))):
                quad([pa[k],pa[k+1],pb[k+1],pb[k]],color)
            if ends[key(a)]==1:quad([pa[0],pa[1],pa[2],pa[3]],(113,118,117))
            if ends[key(b)]==1:quad([pb[3],pb[2],pb[1],pb[0]],(113,118,117))
        assert len(positions)<65535
        for k,rows in [('POSITION',positions),('NORMAL',normals),('COLOR_0',colors)]:
            out.put(p['attributes'][k],rows)
        out.put(p['indices'],indices)
        print(node['name'],len(runs),'sections',round(length,1),'metres')
    out.save(outfile)
if __name__=='__main__':run(*sys.argv[1:6])
