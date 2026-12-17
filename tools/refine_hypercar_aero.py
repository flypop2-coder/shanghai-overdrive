"""Build the Senna's two radiator intakes and the Vision GT's rear air tunnels.

Use the attributed game GLBs from git revision ccd9a1b0 as inputs.
python tools/refine_hypercar_aero.py {senna,visiongt} source.glb output.glb
Requires NumPy and Pillow. Meshes are in the game's unrotated, metre-scale frame.
"""
import argparse
from collections import Counter
import io
import json
from math import cos, pi, sin
from pathlib import Path
import struct

import numpy as np
from PIL import Image


TYPES = {5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}
DIMS = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}


def transform(node):
    if 'matrix' in node:
        return np.asarray(node['matrix']).reshape(4,4).T
    x,y,z,w = node.get('rotation',(0,0,0,1))
    mat = np.eye(4)
    mat[:3,:3] = np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
                           [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
                           [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])*node.get('scale',(1,1,1))
    mat[:3,3] = node.get('translation',(0,0,0))
    return mat


class Asset:
    def __init__(self, path):
        raw = path.read_bytes()
        length = struct.unpack_from('<I',raw,12)[0]
        self.j = json.loads(raw[20:20+length])
        self.data = bytearray(raw[28+length:28+length+self.j['buffers'][0]['byteLength']])
        self.parts = []
        def visit(index,parent):
            node = self.j['nodes'][index]
            matrix = parent @ transform(node)
            if 'mesh' in node:
                self.parts.append((node,matrix,self.j['meshes'][node['mesh']]))
            for child in node.get('children',[]):
                visit(child,matrix)
        for index in self.j['scenes'][self.j.get('scene',0)]['nodes']:
            visit(index,np.eye(4))

    def read(self, index):
        a = self.j['accessors'][index]
        v = self.j['bufferViews'][a['bufferView']]
        dtype = np.dtype(TYPES[a['componentType']])
        n = DIMS[a['type']]
        arr = np.ndarray((a['count'],n), dtype=dtype, buffer=self.data,
                         offset=v.get('byteOffset',0)+a.get('byteOffset',0),
                         strides=(v.get('byteStride',dtype.itemsize*n),dtype.itemsize)).copy()
        if a.get('normalized'):
            return np.maximum(-1, arr.astype(float)/np.iinfo(dtype).max)
        return arr

    def worldview(self, prim, matrix):
        pos = self.read(prim['attributes']['POSITION'])
        return pos @ matrix[:3,:3].T + matrix[:3,3], self.read(prim['indices']).reshape(-1,3)

    def view(self,data):
        self.data.extend(bytes(-len(self.data)%4))
        offset = len(self.data)
        self.data.extend(data)
        views = self.j['bufferViews']
        views.append(dict(buffer=0,byteOffset=offset,byteLength=len(data)))
        return len(views)-1

    def accessor(self,values,component,kind,limits=False):
        data = np.asarray(values,dtype=TYPES[component]).reshape(-1,DIMS[kind])
        entry = dict(componentType=component,type=kind,count=len(data),bufferView=self.view(data.tobytes()))
        self.j['bufferViews'][entry['bufferView']]['target']=34963 if kind=='SCALAR' else 34962
        if limits:
            entry.update(min=data.min(0).tolist(),max=data.max(0).tolist())
        self.j['accessors'].append(entry)
        return len(self.j['accessors'])-1

    def indices(self,faces):
        return self.accessor(faces,5125 if np.max(faces)>65535 else 5123,'SCALAR')

    def texture(self,name,img,repeat=True):
        out = io.BytesIO()
        img.save(out,format='PNG',optimize=True)
        images,textures,samplers = (self.j.setdefault(key,[]) for key in ('images','textures','samplers'))
        images.append(dict(name=name,mimeType='image/png',bufferView=self.view(out.getvalue())))
        params = dict(wrapS=10497 if repeat else 33071,wrapT=10497 if repeat else 33071,magFilter=9729,minFilter=9987)
        if params not in samplers:
            samplers.append(params)
        textures.append(dict(source=len(images)-1,sampler=samplers.index(params)))
        return len(textures)-1

    def material(self,name,color,metal,rough,spec=.35):
        entry = dict(name=name,doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[*color,1],
                     metallicFactor=metal,roughnessFactor=rough),
                     extensions={'KHR_materials_specular':{'specularFactor':spec}})
        used = self.j.setdefault('extensionsUsed',[])
        if 'KHR_materials_specular' not in used:
            used.append('KHR_materials_specular')
        self.j['materials'].append(entry)
        return len(self.j['materials'])-1

    def add(self,name,mesh):
        parts = []
        for material,(vertices,faces,uv) in mesh.groups.items():
            pos = np.asarray(vertices,dtype=float)
            tri = np.asarray(faces)
            area = np.cross(pos[tri[:,1]]-pos[tri[:,0]],pos[tri[:,2]]-pos[tri[:,0]])
            valid=np.linalg.norm(area,axis=1)>1e-12
            used,packed=np.unique(tri[valid],return_inverse=True)
            tri=packed.reshape(-1,3)
            pos=pos[used]
            area=area[valid]
            normal = np.zeros_like(pos)
            for i in range(3):
                np.add.at(normal,tri[:,i],area)
            normal /= np.maximum(1e-12,np.linalg.norm(normal,axis=1)[:,None])
            attrs = {'POSITION':self.accessor(pos,5126,'VEC3',True),'NORMAL':self.accessor(normal,5126,'VEC3')}
            if uv:
                coords=np.asarray(uv)[used]
                attrs['TEXCOORD_0'] = self.accessor(coords,5126,'VEC2')
                if 'normalTexture' in self.j['materials'][material]:
                    # The grille UVs are a planar projection. Derive the
                    # tangent and its handedness from that exact projection.
                    edge1,edge2=pos[tri[:,1]]-pos[tri[:,0]],pos[tri[:,2]]-pos[tri[:,0]]
                    d1,d2=coords[tri[:,1]]-coords[tri[:,0]],coords[tri[:,2]]-coords[tri[:,0]]
                    det=d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]
                    scale=np.divide(1.,det,out=np.zeros_like(det),where=np.abs(det)>1e-9)[:,None]
                    tu=(edge1*d2[:,1,None]-edge2*d1[:,1,None])*scale
                    tv=(edge2*d1[:,0,None]-edge1*d2[:,0,None])*scale
                    tangents=np.zeros_like(pos)
                    bitangents=np.zeros_like(pos)
                    for corner in range(3):
                        np.add.at(tangents,tri[:,corner],tu)
                        np.add.at(bitangents,tri[:,corner],tv)
                    tangents-=normal*(tangents*normal).sum(1)[:,None]
                    tangents/=np.maximum(1e-12,np.linalg.norm(tangents,axis=1)[:,None])
                    hand=np.where((np.cross(normal,tangents)*bitangents).sum(1)<0,-1.,1.)
                    attrs['TANGENT']=self.accessor(np.column_stack([tangents,hand]),5126,'VEC4')
            parts.append(dict(material=material,attributes=attrs,indices=self.indices(tri)))
        self.j['meshes'].append(dict(name=name,primitives=parts))
        self.j['nodes'].append(dict(name=name,mesh=len(self.j['meshes'])-1))
        self.j['scenes'][self.j.get('scene',0)]['nodes'].append(len(self.j['nodes'])-1)

    def save(self,path):
        # The static vehicle rig has no skins, morphs or clips. Compact only
        # the unused index buffers / attributes left by the material splits.
        prims=[p for m in self.j['meshes'] for p in m['primitives']]
        attrs=sorted({i for p in prims for i in (p['indices'],*p['attributes'].values())})
        attr_map={old:new for new,old in enumerate(attrs)}
        self.j['accessors']=[self.j['accessors'][i] for i in attrs]
        for p in prims:
            p['indices']=attr_map[p['indices']]
            p['attributes']={k:attr_map[i] for k,i in p['attributes'].items()}
        refs=self.j['accessors']+self.j.get('images',[])
        views=sorted({item['bufferView'] for item in refs})
        packed=bytearray()
        for i in views:
            v=self.j['bufferViews'][i]
            start=v.get('byteOffset',0)
            packed.extend(bytes(-len(packed)%4))
            v['byteOffset']=len(packed)
            packed.extend(self.data[start:start+v['byteLength']])
        view_map={old:new for new,old in enumerate(views)}
        self.j['bufferViews']=[self.j['bufferViews'][i] for i in views]
        for item in refs:
            item['bufferView']=view_map[item['bufferView']]
        self.data=packed
        self.j['buffers'][0]['byteLength'] = len(self.data)
        self.data.extend(bytes(-len(self.data)%4))
        doc = json.dumps(self.j,separators=(',',':')).encode()
        doc += b' '*(-len(doc)%4)
        path.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(doc)+len(self.data))+
                         struct.pack('<I4s',len(doc),b'JSON')+doc+
                         struct.pack('<I4s',len(self.data),b'BIN\0')+self.data)


class Mesh:
    def __init__(self):
        self.groups = {}

    def surface(self,material,vertices,faces,uv=None):
        pos,tri,coords = self.groups.setdefault(material,([],[],[]))
        base = len(pos)
        pos.extend(vertices)
        tri.extend(tuple(base+i for i in face) for face in faces)
        if uv is not None:
            coords.extend(uv)

    def rings(self,material,rings,reverse=False):
        n = len(rings[0])
        tris = []
        for row in range(len(rings)-1):
            for j in range(n):
                a = row*n+j
                b = row*n+(j+1)%n
                tris.extend(((a,b,b+n),(a,b+n,a+n)))
        self.surface(material,np.concatenate(rings),[t[::-1] for t in tris] if reverse else tris)


def perforations(a):
    # A repeat covers 32 mm. The colour and tangent-space normal share a
    # smooth raised rim. Mipmaps keep the fine grille stable during a pass.
    size = 256
    y,x = np.mgrid[0:size,0:size]/size
    p = np.stack((x*4,y*4*np.sqrt(3)),axis=-1)
    period = np.array([1,np.sqrt(3)])
    d1 = np.abs((p+period/2)%period-period/2)
    d2 = np.abs(p%period-period/2)
    def hex_distance(q):
        return np.maximum(q[:,:,0],q[:,:,0]*.5+q[:,:,1]*np.sqrt(3)/2)
    radius = np.minimum(hex_distance(d1),hex_distance(d2))
    height = np.clip((radius-.355)/.105,0,1)
    metal = (89 + 44*height + 7*np.cos(31*x+13*y)).astype('uint8')
    rgba = np.stack([metal,metal+2,metal+3,(255*np.clip((radius-.344)*30,0,1)).astype('uint8')],axis=-1)
    base = a.texture('Senna_perforated_wire',Image.fromarray(rgba))
    du = np.roll(height,-1,axis=1)-np.roll(height,1,axis=1)
    dv = np.roll(height,-1,axis=0)-np.roll(height,1,axis=0)
    normal = np.stack((-du,dv,np.full_like(du,.55)),axis=-1)
    normal /= np.linalg.norm(normal,axis=-1)[:,:,None]
    detail = a.texture('Senna_rolled_wire_normals',Image.fromarray(np.uint8(127.5+127.5*normal)))
    index = a.material('Senna_RadiatorWire',(.32,.34,.35),.56,.48,.46)
    entry = a.j['materials'][index]
    entry.update(alphaMode='MASK',alphaCutoff=.43,normalTexture={'index':detail,'scale':.60})
    entry['pbrMetallicRoughness']['baseColorTexture'] = {'index':base}
    return index


def boundary_loops(points,faces):
    # Canonical vertices merge the seam where two original UV islands meet.
    unique, inverse = np.unique(np.round(points,5),axis=0,return_inverse=True)
    triangles = inverse[faces]
    edges = Counter(tuple(sorted((int(i),int(j)))) for f in triangles for i,j in zip(f,np.roll(f,-1)))
    adj = {}
    for (i,j),count in edges.items():
        if count == 1:
            adj.setdefault(i,[]).append(j)
            adj.setdefault(j,[]).append(i)
    first = min(adj)
    loop = [first]
    nxt = adj[first][0]
    while nxt != first:
        last = loop[-1]
        loop.append(nxt)
        nxt = next(i for i in adj[nxt] if i != last)
    return unique[loop]


def senna(a):
    materials = a.j['materials']
    wire = perforations(a)
    lip = a.material('Senna_IntakeCarbonLip',(.016,.019,.020),.23,.38,.32)
    throat = a.material('Senna_IntakeShroud',(.007,.008,.009),.06,.67,.19)
    radiator = a.material('Senna_RadiatorCore',(.018,.022,.022),.36,.59,.22)
    arch = next(m for m in materials if m.get('name')=='Grey')
    arch['pbrMetallicRoughness'] = dict(baseColorFactor=[.012,.014,.015,1],metallicFactor=.01,roughnessFactor=.85)
    for node,matrix,mesh in a.parts:
        if node.get('name') != 'Body':
            continue
        for prim in mesh['primitives']:
            if materials[prim['material']]['name'] != 'material':
                continue
            pos,faces = a.worldview(prim,matrix)
            center = pos[faces].mean(1)
            target = (np.abs(center[:,0])>.65)&(center[:,2]>.54)&(center[:,2]<.81)
            for side,suffix in [(-1,'L'),(1,'R')]:
                selected = faces[target & (side*center[:,0]>0)]
                if not 7 <= len(selected) <= 20:
                    raise ValueError('Unexpected Senna radiator topology')
                mouth = boundary_loops(pos,selected)
                mid = (mouth.min(0)+mouth.max(0))/2
                inward = np.array([-.13*side,-.14,1])
                def section(depth,scale):
                    return mid + (mouth-mid)*scale + depth*inward
                part = Mesh()
                part.rings(lip,[mouth,section(.003,.978),section(.011,.960)])
                part.rings(throat,[section(.011,.96),section(.045,.892),section(.094,.837)])
                grille = section(.047,.888)
                # Preserve scene units for the pitched wire rather than stretching
                # a texture over an arbitrary bounding rectangle.
                n = len(grille)
                tris = [(0,i,i+1) for i in range(1,n-1)]
                if np.cross(grille[1]-grille[0],grille[2]-grille[0])[2]>0:
                    tris=[t[::-1] for t in tris]
                uv = np.column_stack([grille[:,0],-grille[:,1]])/.032
                part.surface(wire,grille,tris,uv)
                back = section(.095,.84)
                part.surface(throat,back,tris)
                # Vertical flattened radiator tubes sit behind the perforations.
                for k in range(1,14):
                    x=mid[0]+(k/14-.5)*.21
                    hits=[]
                    for p,q in zip(back,np.roll(back,-1,axis=0)):
                        if (p[0]<=x<q[0]) or (q[0]<=x<p[0]):
                            hits.append(p+(x-p[0])/(q[0]-p[0])*(q-p))
                    if len(hits)==2:
                        p,q=hits;off=np.array([.002,0,0]);lift=np.array([0,0,-.006])
                        part.surface(radiator,[p-off+lift,p+off+lift,q+off+lift,q-off+lift],[(0,1,2),(0,2,3)])
                a.add('Senna_SideRadiator_'+suffix,part)
            prim['indices'] = a.indices(faces[~target])


def connected_faces(points,faces):
    unique,inverse = np.unique(np.round(points,4),axis=0,return_inverse=True)
    parents = list(range(len(unique)))
    def root(i):
        while parents[i] != i:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i
    for x,y,z in inverse[faces]:
        a = root(x)
        parents[root(y)] = a
        parents[root(z)] = a
    labels = np.array([root(x) for x in inverse[faces[:,0]]])
    return [np.flatnonzero(labels==i) for i in np.unique(labels)]


def rounded_ring(x,y,rx,ry,z,exponent,side):
    ring = []
    for angle in np.arange(64)*2*pi/64:
        c,s = cos(angle),sin(angle)
        px = x + rx*np.sign(c)*abs(c)**exponent
        py = y + ry*np.sign(s)*abs(s)**exponent
        # The outer shoulders of the halo sweep towards the nose at the top.
        ring.append((side*px,py,z-.10*((px-x)/rx)**2-.19*(py-y)))
    return np.asarray(ring)


def coated_transom(asset,part,material):
    # Xiaomi's 2021 product wordmark, mirrored by Wikimedia Commons as
    # "Xiaomi New Font wordmark print version.svg". The source is credited
    # in visiongt.json. This small mask retains the original rounded letters.
    mask=Image.open(Path(__file__).parent/'vehicle-art'/'xiaomi-wordmark-mask.png')
    mark=Image.new('RGBA',mask.size,'white')
    mark.putalpha(mask)
    tex=asset.texture('Xiaomi_wordmark',mark,repeat=False)
    m=asset.j['materials'][material]
    m.update(alphaMode='MASK',alphaCutoff=.42)
    m['pbrMetallicRoughness']['baseColorTexture']={'index':tex}
    # Subdivide horizontally so the foil follows the curvature of the bridge.
    vertices,uv,faces=[],[],[]
    for i in range(9):
        u=i/8
        x=(u-.5)*.272
        for v in (1,0):
            y=.697+(.5-v)*.068
            z=2.4724-.062*x*x
            vertices.append((x,y,z))
            uv.append((u,v))
        if i:
            k=i*2
            faces.extend([(k-2,k,k+1),(k-2,k+1,k-1)])
    part.surface(material,vertices,faces,uv)


def visiongt(a):
    carbon = a.material('VGT_DiffuserCarbon',(.012,.015,.017),.16,.50,.26)
    trim = a.material('VGT_SatinAeroTrim',(.019,.022,.023),.24,.38,.28)
    airbox = a.material('VGT_ShadowedPlenum',(.003,.0038,.0044),.02,.86,.09)
    duct = a.material('VGT_AeroTunnelLining',(.009,.011,.012),.12,.63,.18)
    core = a.material('VGT_DuctCore',(.032,.034,.034),.12,.68,.14)
    py,px = np.mgrid[:128,:128]/128
    woven = (125+12*np.cos(2*pi*4*py)+6*np.cos(2*pi*3*px)*np.cos(2*pi*2*py)).astype('uint8')
    core_texture=a.texture('VGT_deep_core',Image.fromarray(np.stack([woven]*3,axis=-1)))
    a.j['materials'][core]['pbrMetallicRoughness']['baseColorTexture']={'index':core_texture}
    guides=a.material('VGT_RecessedGuide',(.018,.020,.021),.17,.57,.23)
    badge = a.material('VGT_TransomLettering',(.52,.54,.52),.59,.33,.46)
    mats = a.j['materials']
    for node,matrix,mesh in a.parts:
        if node.get('name') != 'Chassis':
            continue
        for p in list(mesh['primitives']):
            name=mats[p['material']]['name']
            if name not in ('accent','Weave_2x2','shine','material'):
                continue
            if name == 'material':
                m=mats[p['material']]
                m['emissiveFactor']=[.91,.008,.012]
                m['pbrMetallicRoughness'].update(baseColorFactor=[.78,.006,.009,1],metallicFactor=.03,roughnessFactor=.29)
                continue
            pos,faces = a.worldview(p,matrix)
            mask = np.zeros(len(faces),dtype=bool)
            obsolete = np.zeros(len(faces),dtype=bool)
            for indices in connected_faces(pos,faces):
                v = pos[np.unique(faces[indices])]
                lo,hi = v.min(0),v.max(0)
                if (name=='Weave_2x2' and lo[2]>1.40 and hi[2]>2.04 and
                    .295<lo[1]<.335 and .37<hi[1]<.398 and hi[0]-lo[0]>.65):
                    # This detached shelf pierced the replacement duct. Its
                    # lower surface is now part of the continuous tunnel wall.
                    obsolete[indices]=True
                    continue
                if name=='accent':
                    target=lo[2]>1.28 and hi[2]>1.82 and .40<lo[1] and hi[1]<.60
                elif name=='Weave_2x2':
                    target=lo[2]>.56 and hi[2]>1.85 and max(abs(lo[0]),abs(hi[0]))<1.025 and hi[1]<.83
                else:
                    target=lo[2]>1.39 and hi[2]>2.23
                if target:
                    mask[indices]=True
            if mask.any() or obsolete.any():
                if mask.any():
                    m = trim if name=='shine' else carbon
                    attributes={key:value for key,value in p['attributes'].items() if key not in ('TANGENT','TEXCOORD_0')}
                    mesh['primitives'].append(dict(p,material=m,attributes=attributes,indices=a.indices(faces[mask])))
                keep=~(mask|obsolete)
                if not keep.any():
                    mesh['primitives'].remove(p)
                else:
                    p['indices']=a.indices(faces[keep])
    for sign,suffix in [(-1,'L'),(1,'R')]:
        part=Mesh()
        sections=[(.430,.435,.445,.205,2.158,.62),(.430,.437,.426,.188,2.105,.64),
                  (.446,.443,.385,.164,1.925,.73),(.465,.449,.314,.132,1.744,.81)]
        rings=[rounded_ring(*sec,sign) for sec in sections]
        part.rings(duct,rings[:3],sign<0)
        part.rings(airbox,rings[2:],sign<0)
        back=rings[-1]
        tris=[(0,i,i+1) for i in range(1,len(back)-1)]
        part.surface(core,back,tris if sign>0 else [f[::-1] for f in tris],back[:,:2]/.038)
        # In the rear view the pair of narrow guide lips sit immediately below
        # the transom, above the open lower section of each diffuser channel.
        for y,z in [(.512,1.862),(.537,1.898)]:
            vertices=[]
            faces=[]
            for k in range(25):
                u=k/24
                ease=sin(u*pi)**.5
                x=sign*(.195+u*.53)
                height=y-.012*(2*u-1)**2
                vertices.extend([(x,height-.003*ease,z-.02),(x,height+.001*ease,z+.013*ease),
                                 (x,height+.004*ease,z-.008)])
                if k:
                    for col in (0,1):
                        i=(k-1)*3+col
                        faces.extend([(i,i+3,i+4),(i,i+4,i+1)])
            part.surface(guides,vertices,faces)
        a.add('VGT_RearTunnel_'+suffix,part)
    bridge=Mesh()
    # The bulkhead closes the two bays behind the guides, including sight
    # lines towards the axles from low and oblique camera positions.
    bridge.surface(airbox,[(-.905,.215,1.609),(.905,.215,1.609),(.905,.648,1.575),
                            (-.905,.648,1.575)],[(0,1,2),(0,2,3)])
    # Two low pressed ribs pick up light along the existing centre divider.
    for side in (-1,1):
        vertices=[]
        faces=[]
        for i in range(22):
            u=i/21
            y=.275+.25*u
            z=2.314-.146*u
            for j in range(7):
                t=j/6
                x=side*.028+(t-.5)*.022*sin(pi*u)**.55
                vertices.append((x,y,z-.004+.008*sin(pi*t)*sin(pi*u)))
            if i:
                for j in range(6):
                    k=(i-1)*7+j
                    faces.extend([(k,k+1,k+8),(k,k+8,k+7)])
        bridge.surface(trim,vertices,faces)
    coated_transom(a,bridge,badge)
    a.add('VGT_RearBridge',bridge)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('car',choices=['senna','visiongt'])
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    model=Asset(args.source)
    if any(n.get('name','').startswith(('VGT_RearTunnel_','Senna_SideRadiator_')) for n in model.j['nodes']):
        parser.error('The input already includes the rebuilt intakes.')
    (senna if args.car=='senna' else visiongt)(model)
    model.save(args.output)
