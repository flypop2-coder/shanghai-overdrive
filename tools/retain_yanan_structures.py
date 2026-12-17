"""Re-register the 4 legacy interchange landmarks. Input must be the original release.
Obtain original.glb from repository commit 7a584b3 at dist/assets/routes/yanan-central/site.glb.
Run sample_yanan_asphalt.mjs first to obtain the game surface triangles and registered piers.
Usage: python3 retain_yanan_structures.py original.glb faces.json track.json output.glb [report.json]
"""
from collections import defaultdict,Counter
from pathlib import Path
import hashlib,json,math,struct,sys

class SurfaceMap:
    def __init__(self, records):
        self.grid=defaultdict(list)
        for tag,*v in records:
            a,b,c=(v[i:i+3] for i in (0,3,6))
            dx=b[0]-a[0]; dz=b[2]-a[2]; ex=c[0]-a[0]; ez=c[2]-a[2]; det=dx*ez-dz*ex
            if abs(det)<.00001: continue
            face=(a,dx,dz,ex,ez,det,b[1]-a[1],c[1]-a[1],tag)
            for x in range(math.floor(min(v[::3])/24),math.floor(max(v[::3])/24)+1):
                for z in range(math.floor(min(v[2::3])/24),math.floor(max(v[2::3])/24)+1):
                    self.grid[x,z].append(face)

    def levels(self,x,z):
        hits=[]
        for a,dx,dz,ex,ez,det,dy,ey,tag in self.grid.get((math.floor(x/24),math.floor(z/24)),[]):
            px=x-a[0];pz=z-a[2]
            u=(px*ez-pz*ex)/det;v=(dx*pz-dz*px)/det
            if min(u,v,1-u-v)>=-.00001:hits.append((a[1]+u*dy+v*ey,tag))
        return hits

def components(pos, faces):
    # Each original quad has its own flat-normal corners. Weld only for grouping.
    parents=list(range(len(faces)));last={}
    def find(i):
        while i!=parents[i]:
            parents[i]=parents[parents[i]];i=parents[i]
        return i
    for j,t in enumerate(faces):
        for i in t:
            k=pos[i]
            if k in last:parents[find(j)]=find(last[k])
            last[k]=j
    groups=defaultdict(list)
    for j,t in enumerate(faces):groups[find(j)].append(t)
    return list(groups.values())

class Gltf:
    def __init__(self, filename):
        b=Path(filename).read_bytes(); n=struct.unpack_from('<I',b,12)[0]
        self.doc=json.loads(b[20:20+n]);blob=b[28+n:]
        self.views=[blob[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']] for v in self.doc['bufferViews']]
    def fmt(self,i):
        a=self.doc['accessors'][i]
        return '<'+{'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]*{5121:'B',5123:'H',5126:'f'}[a['componentType']]
    def get(self,i):
        a=self.doc['accessors'][i];view=self.views[a['bufferView']];o=a.get('byteOffset',0);fmt=self.fmt(i)
        return list(struct.iter_unpack(fmt,view[o:o+a['count']*struct.calcsize(fmt)]))
    def put(self,i,rows):
        a=self.doc['accessors'][i];view=self.doc['bufferViews'][a['bufferView']]
        assert not a.get('byteOffset') and not view.get('byteStride')
        self.views[a['bufferView']]=b''.join(struct.pack(self.fmt(i),*r) for r in rows)
        a['count']=len(rows)
        for key,fn in [('min',min),('max',max)]:
            if key in a:a[key]=[fn(c) for c in zip(*rows)]
    def save(self, filename):
        b=bytearray()
        for v,row in zip(self.doc['bufferViews'],self.views):
            b.extend(bytes(-len(b)%4));v.update(byteOffset=len(b),byteLength=len(row));b.extend(row)
        self.doc['buffers'][0]['byteLength']=len(b);b.extend(bytes(-len(b)%4))
        j=json.dumps(self.doc,separators=(',',':'),ensure_ascii=False).encode();j+=b' '*(-len(j)%4)
        Path(filename).write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(j)+len(b),len(j),0x4e4f534a)+j+struct.pack('<I4s',len(b),b'BIN\0')+b)

def bounds(points):
    return [[fn(c) for c in zip(*points)] for fn in (min,max)]
def centre(lo,hi):return [(a+b)/2 for a,b in zip(lo,hi)]
def register_dragon_pier(gltf, metal, mark, xoff, zoff, surfaces, mounted_piers):
    """Find the closest full support footprint under the same upper viaduct.
    The catalogue's landmark point lies inside three lower carriageways on this game map.
    Only the PM109 shell and gold relief move; the separately modelled sign stays fixed.
    """
    position=metal['attributes']['POSITION']
    vertices=gltf.get(position)
    old_x,old_z=mark['x']-xoff,mark['z']-zoff
    selected=[i for i,(x,_,z) in enumerate(vertices) if math.hypot(x-old_x,z-old_z)<3.2]
    lo,hi=bounds([vertices[i] for i in selected]);assert len(selected)>1200 and abs(hi[1]-31.9)<.001
    radius=max(math.hypot(vertices[i][0]-old_x,vertices[i][2]-old_z) for i in selected)+.12
    upper,way=max(surfaces.levels(mark['x'],mark['z']),key=lambda v:v[0])
    circle=[(0,0)]+[(r*math.cos(k*math.pi/16),r*math.sin(k*math.pi/16)) for r in (radius*.5,radius) for k in range(32)]
    def touches_lower_lanes(x,z):
        if any(math.hypot(x-a,z-b)<radius+1 for a,_,b in mounted_piers):return True
        for ix in range(math.floor((x-radius)/24),math.floor((x+radius)/24)+1):
            for iz in range(math.floor((z-radius)/24),math.floor((z+radius)/24)+1):
                for point,dx,dz,ex,ez,det,dy,ey,_ in surfaces.grid.get((ix,iz),[]):
                    if min(point[1],point[1]+dy,point[1]+ey)>=upper-1.4 or max(point[1],point[1]+dy,point[1]+ey)<-.6: continue
                    px=x-point[0];pz=z-point[2]
                    u=(px*ez-pz*ex)/det;v=(dx*pz-dz*px)/det
                    if min(u,v,1-u-v)>=0:return True
                    for (a,b,ux,uz) in [(0,0,dx,dz),(0,0,ex,ez),(dx,dz,ex-dx,ez-dz)]:
                        ox,oz=px-a,pz-b
                        t=max(0,min(1,(ox*ux+oz*uz)/max(.000001,ux*ux+uz*uz)))
                        if (ox-t*ux)**2+(oz-t*uz)**2<radius**2:return True
        return False
    for _,ix,iz in sorted((i*i+j*j,i,j) for i in range(-64,65) for j in range(-64,65)):
        sx,sz=.5*ix,.5*iz
        x,z=mark['x']+sx,mark['z']+sz
        if not any(w==way for h,w in surfaces.levels(x,z)) or touches_lower_lanes(x,z):continue
        levels=[]
        for rx,rz in circle:
            cover=[h for h,w in surfaces.levels(x+rx,z+rz) if w==way]
            if not cover:break
            levels.append(min(cover))
        else:break
    else:raise ValueError('No clear support footprint for PM109')
    # Preserve the original ground plinth, radial scale, and vertex normals
    # under the vertical registration transform.
    top=min(levels)-1.15
    scale=(top-lo[1])/(hi[1]-lo[1])
    normal=metal['attributes']['NORMAL'];ns=gltf.get(normal)
    for i in selected:
        x,y,z=vertices[i]
        vertices[i]=(x+sx,lo[1]+(y-lo[1])*scale,z+sz)
        a,b,c=ns[i];y=b/scale;ln=math.sqrt(a*a+y*y+c*c)
        if ln:ns[i]=(a/ln,y/ln,c/ln)
    gltf.put(position,vertices);gltf.put(normal,ns)
    return {'from':[mark['x'],hi[1],mark['z']],'to':[mark['x']+sx,top,mark['z']+sz],
            'upperWay':way,'deckY':min(levels),'envelopeRadius':radius,'movedVertices':len(selected)}

def audit(src,faces_path,track_path,out):
    gltf=Gltf(src);d=gltf.doc
    track=json.loads(Path(track_path).read_bytes());origin=track['siteOrigin']
    sampled=json.loads(Path(faces_path).read_bytes());surface=SurfaceMap(sampled['triangles']); piers=sampled['deckPiers']
    report={};exclusions=[]
    materials=d['materials']
    for node in d['nodes']:
        if not node['name'].endswith('立交'):continue
        base,metal,label=d['meshes'][node['mesh']]['primitives']
        assert [materials[p['material']]['name'] for p in (base,metal,label)]==['base','metal','labels']
        pos=gltf.get(base['attributes']['POSITION']);rgb=gltf.get(base['attributes']['COLOR_0'])
        indices=gltf.get(base['indices']);indices=[i for (i,) in indices]
        faces=[tuple(indices[i:i+3]) for i in range(0,len(indices),3)]
        groups=components(pos,faces)
        xoff=origin[0]+node['translation'][0];zoff=origin[1]+node['translation'][2]
        sign=centre(*bounds(gltf.get(label['attributes']['POSITION'])))
        kept=[];bases=[];caps=[];stats=Counter()
        # Original interchange generator emits individual 6-sided pillars and rectangular caps.
        for g in groups:
            lo,hi=bounds([pos[i] for f in g for i in f]);p=centre(lo,hi);rgb0=rgb[g[0][0]][:3]
            if math.dist(sign,p)<.25:
                assert len(g)==12
                kept.extend(g);stats['signFaces']+=len(g)
            elif len(g)==12 and rgb0==(107,116,112) and lo[1]==0:
                bases.append((p,lo,hi,g))
            elif len(g)==12 and rgb0==(70,78,78) and .9<hi[1]-lo[1]<.96:
                caps.append((p,lo,hi,g))
        assert len(caps)==len(bases) and stats['signFaces']==12
        offsets={}
        for center,lo,hi,g in bases:
            cx,_,cz=center;wx=cx+xoff;wz=cz+zoff
            cap=min(caps,key=lambda a:math.hypot(cx-a[0][0],cz-a[0][2]))
            assert math.hypot(cx-cap[0][0],cz-cap[0][2])<.01
            source=cap[2][1]+1.2
            hits=surface.levels(wx,wz)
            elevated=[v for v in hits if v[0]>=3.2]
            reason=None
            if not elevated:reason='noSupportingDeck'
            else:
                target,way=min(elevated,key=lambda v:abs(v[0]-source))
                # An old shaft on a present-day lower carriageway cannot be kept.
                foot={(pos[i][0]+xoff,pos[i][2]+zoff) for f in g for i in f}
                foot.add((wx,wz))
                if any( -.7<y<target-1.6 for x,z in foot for y,_ in surface.levels(x,z)):reason='lowerTraffic'
                elif any(math.hypot(x-wx,z-wz)<3.3 and abs(y-target)<1.8 for x,y,z in piers):reason='existingPier'
                # A transverse cap may not hang out into another adjacent road's airspace.
                else:
                    contact=[]
                    rim={(pos[i][0]+xoff,pos[i][2]+zoff) for f in cap[3] for i in f}
                    for x,z in rim:
                        near=[h for h,_ in surface.levels(x,z) if abs(h-target)<.75]
                        if near:contact.append(min(near,key=lambda y:abs(y-target)))
                    if len(contact)<len(rim)/2:reason='capOutsideDeck'
            if reason:
                stats[reason]+=1
                exclusions.append([node['name'],round(wx,2),round(wz,2),reason])
                continue
            # The road surface owns its 0.94/1.15 m side fascia; meet its underside.
            soffit=target-(.94 if isinstance(way,str) else 1.15)
            delta=soffit-cap[2][1]
            for comp in [g,cap[3]]:
                for i in set(i for f in comp for i in f):
                    if pos[i][1]>0:offsets[i]=delta
                kept.extend(comp)
            stats['keptPiers']+=1
        oldIds=sorted(set(i for t in kept for i in t));new={old:i for i,old in enumerate(oldIds)}
        for attr,index in base['attributes'].items():
            rows=gltf.get(index);data=[rows[i] for i in oldIds]
            if attr=='POSITION':data=[(x,y+offsets.get(i,0),z) for i,(x,y,z) in zip(oldIds,data)]
            gltf.put(index,data)
        gltf.put(base['indices'],[(new[i],) for t in kept for i in t])
        stats.update(beforeBaseFaces=len(faces),afterBaseFaces=len(kept),sourcePiers=len(bases))
        report[node['name']]=dict(stats)
        if node['name']=='延安东路立交':
            feature=next(m for m in track['landmarks'] if 'PM109' in m['name'])
            report[node['name']]['PM109']=register_dragon_pier(gltf,metal,feature,xoff,zoff,surface,piers)
    assert len(report)==4
    gltf.save(out)
    return {'interchanges':report,'excludedPiers':exclusions}
if __name__=='__main__':
    receipt=audit(*sys.argv[1:5]); print(json.dumps(receipt['interchanges'],ensure_ascii=False))
    if len(sys.argv)>5:Path(sys.argv[5]).write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
