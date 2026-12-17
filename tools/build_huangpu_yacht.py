"""Furnish Vinish.Dev's CC BY 4.0 flybridge superyacht for the Huangpu.

Usage: python3 tools/build_huangpu_yacht.py [source.glb] [--gltfpack /path/to/gltfpack]
Uses gltfpack 1.3.0 for lossless triangle retention and mesh attribute compression.
Requires NumPy. The original GLB is fetched from its author if omitted.
Coordinates used for fitting are those of the published exterior in metres.
"""
import argparse
import hashlib
import json
import math
import struct
import subprocess
import tempfile
import urllib.request
from collections import defaultdict
from pathlib import Path

import numpy as np

SOURCE = 'https://vinish-models.pages.dev/yachts/superyacht.glb'
SOURCE_SHA = '0c186ae6f64e2489b1e847ac13bddcb182aefa386fbc23d2a6a80046b709109d'
OUT = Path(__file__).resolve().parents[1] / 'dist/assets/shanghai/vessels/yacht.glb'

# Separate finish groups share one mesh per finish even with hundreds of fittings.
class Fitout:
    def __init__(self):
        self.batches = defaultdict(lambda: [[],[],[],[]])

    def face(self, vertices, color, finish='interior'):
        pts,normals,colors,indices = self.batches[finish]
        cross=np.cross(np.subtract(vertices[1],vertices[0]), np.subtract(vertices[2],vertices[0]))
        if np.linalg.norm(cross)<1.e-8: return
        n=cross/np.linalg.norm(cross)
        rgb=np.array([int(color[i:i+2],16)/255 for i in (0,2,4)])
        linear=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
        c=np.rint(linear*255).astype('uint8')
        first=len(pts)
        pts.extend(vertices); normals.extend([n]*len(vertices)); colors.extend([c]*len(vertices))
        for i in range(1,len(vertices)-1): indices.extend((first,first+i,first+i+1))

    def band(self, lo, hi, color, finish='interior'):
        for i,a in enumerate(lo):
            j=(i+1)%len(lo)
            self.face([a,hi[i],hi[j],lo[j]],color,finish)

    def block(self, x,y,z,w,h,d, color, radius=0, bevel=0, finish='interior'):
        radius=min(w*.49,d*.49,radius)
        if radius:
            outline=[]
            for cx,cz,start in [(w/2-radius,-d/2+radius,-90),(w/2-radius,d/2-radius,0),
                                (-w/2+radius,d/2-radius,90),(-w/2+radius,-d/2+radius,180)]:
                for i in range(4):
                    a=math.radians(start+30*i)
                    outline.append((cx+radius*math.cos(a),cz+radius*math.sin(a)))
        else: outline=[(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]
        bevel=min(bevel,w*.10,h*.40,d*.10)
        def ring(height,inset):
            return [(x+px*(1-2*inset/w),height,z+pz*(1-2*inset/d)) for px,pz in outline]
        bottom=ring(y,bevel)
        top=ring(y+h,bevel)
        if bevel:
            lower=ring(y+bevel,0);upper=ring(y+h-bevel,0)
            self.band(bottom,lower,color,finish); self.band(lower,upper,color,finish);self.band(upper,top,color,finish)
        else:self.band(bottom,top,color,finish)
        self.face(bottom,color,finish); self.face(top[::-1],color,finish)

    def rod(self,a,b,r,color='b5aaa0',finish='metal',sides=8):
        a,b=np.array(a),np.array(b);axis=b-a
        if np.linalg.norm(axis)<1.e-5:return
        axis/=np.linalg.norm(axis)
        u=np.cross(axis,[1,0,0] if abs(axis[0])<.8 else [0,1,0]);u/=np.linalg.norm(u)
        v=np.cross(u,axis)
        circle=[r*(u*math.cos(i*2*math.pi/sides)+v*math.sin(i*2*math.pi/sides)) for i in range(sides)]
        lower=[a+c for c in circle];upper=[b+c for c in circle]
        self.band(lower,upper,color,finish)
        self.face(lower,color,finish);self.face(upper[::-1],color,finish)


def shell(f,base,top,back,front,topfront,width,upper_width):
    # Raked forward glazing and bevelled pilothouse corners follow the source
    # roof plates. Mullions break the dark solid band into real window openings.
    def perimeter(y,nose,beam):
        return [(-beam*.9,y,back),(beam*.9,y,back),(beam,y,back+.32),
                (beam,y,nose-3),(beam*.89,y,nose-1.15),(beam*.61,y,nose),
                (-beam*.61,y,nose),(-beam*.89,y,nose-1.15),(-beam,y,nose-3),(-beam,y,back+.32)]
    lo=perimeter(base,front,width); hi=perimeter(top,topfront,upper_width)
    def interp(t):return [tuple(np.add(p,(np.subtract(q,p)*t))) for p,q in zip(lo,hi)]
    sill=interp(.15); head=interp(.93)
    f.band(lo,sill,'d7d8d5'); f.band(head,hi,'dfe0dc')
    f.face(lo,'b89063');f.face(hi,'d9cbb4')
    for i in range(len(lo)):
        j=(i+1)%len(lo)
        a,b,c,d=map(np.array,(sill[i],sill[j],head[j],head[i]))
        count=max(1,round(np.linalg.norm(b-a)/1.63))
        for k in range(count):
            u=k/count;v=(k+1)/count
            left=a+(b-a)*u;right=a+(b-a)*v;ul=d+(c-d)*u;ur=d+(c-d)*v
            f.face([left,ul,ur,right],'d0e1df','glass')
            f.rod(left,ul,.052,'666863','metal')
        f.rod(a,b,.035,'8c8c86');f.rod(d,c,.042,'575e60')
    # Door pulls inside the two aft-facing sliding panels.
    for x in (-.15,.15):f.rod([x,base+.93,back-.075],[x,base+1.28,back-.075],.024)


def furniture():
    f=Fitout()
    wood='76503a'; oak='ad8662'; cream='ece3ce'; sage='849a96'; bronze='ab8b64'
    for spec in [(4.46,6.71,-11.94,10.75,8.05,3.21,3.00),
                 (7.05,9.35,-7.95,7.10,4.60,2.82,2.61),
                 (9.69,11.62,-2.96,4.86,3.27,2.35,2.15)]:
        shell(f,*spec)
    def rug(x,y,z,w,d):
        f.block(x,y,z,w,.025,d,'b2a18a',.12)
        f.block(x,y+.025,z,w-.12,.008,d-.12,'d2c5b3',.09)
    def chair(x,y,z,tone=cream,sgn=1,w=.57,side=0):
        f.rod((x,y,z),(x,y+.36,z),.067,bronze)
        f.block(x,y+.33,z,w,.15,.58,tone,.095,.035)
        if side:
            f.block(x+side*.245,y+.42,z,.11,.41,w,tone,.048,.025)
        else:
            f.block(x,y+.42,z+sgn*.245,w,.41,.11,tone,.048,.025)
    def couch(x,y,z,length,along=1,tone=cream):
        f.block(x,y,z,.86,.27,length,wood,.08,.025)
        for k in range(max(1,round(length/.85))):
            n=max(1,round(length/.85));zz=z-length/2+length*(k+.5)/n
            f.block(x,y+.27,zz,.82,.23,length/n-.025,tone,.075,.042)
            f.block(x+along*.32,y+.49,zz,.20,.38,length/n-.018,tone,.075,.044)
        for zz in (z-length/2,z+length/2):f.block(x,y+.33,zz,.86,.28,.11,tone,.045,.027)
    def table(x,y,z,w,d,height=.72,stone='d9c8ab'):
        for zz in [-.24,.24]:
            f.block(x,y,z+d*zz,w*.48,height-.08,.18,bronze,.055)
        f.block(x,y+height-.08,z,w,.08,d,stone,.14,.018)
    def vase(x,y,z):
        f.rod((x,y,z),(x,y+.27,z),.10,'a49077','interior',12)
        for dx,dz in [(-.16,-.07),(.10,-.11),(.02,.19),(.15,.05)]:
            f.rod((x,y+.12,z),(x+dx,y+.5,z+dz),.013,'536544','interior',5)
            f.block(x+dx,y+.47,z+dz,.115,.07,.11,'f3e8cb',.04)
    def bed(x,y,z,w,d):
        f.block(x,y,z,w,.28,d,wood,.12,.045)
        f.block(x,y+.28,z,w,.23,d,'eae1cf',.13,.065)
        f.block(x,y+.5,z-.25,w-.04,.10,d-.55,'dad2bf',.09,.035)
        f.block(x,y+.6,z-d*.20,w+.02,.033,.46,sage,.035)
        f.block(x,y+.26,z+d*.51,w+.17,.82,.13,'917155',.055)
        for dx in [-.24,.24]:f.block(x+w*dx,y+.51,z+d*.31,w*.43,.16,.44,cream,.13,.052)
        for dx in [-1,1]:
            xx=x+dx*(w/2+.21);f.block(xx,y+.14,z+d*.37,.37,.33,.45,oak,.04)
            f.rod((xx,y+.47,z+d*.37),(xx,y+.70,z+d*.37),.025,bronze)
            f.block(xx,y+.69,z+d*.37,.23,.16,.23,'ffdfaa',.10,finish='light')
    def bath(x,y,z):
        f.block(x,y,z,.72,.68,1.25,wood,.04)
        f.block(x,y+.68,z,.76,.07,1.3,'d6ccc0',.052)
        f.block(x,y+.75,z,.48,.1,.55,'fbf9ed',.16)
        f.block(x,y+.85,z,.31,.008,.40,'a1a49e',.14)
        f.rod((x+.24,y+.75,z),(x+.24,y+1.02,z),.025)
        f.rod((x+.24,y+1.02,z),(x+.05,y+1.02,z),.025)
    # Main deck: glazed aft saloon, dining amidships and separate forward suite.
    y=4.51
    f.block(0,y-.035,-1.9,5.75,.04,19.65,'b7946c',.4)
    rug(0,y+.01,-7.75,4.9,5.75)
    couch(1.95,y+.045,-7.7,3.55);couch(-1.90,y+.045,-7.0,2.42,-1,sage)
    table(.12,y+.045,-7.9,1.25,2.05,.43,'ede7d4');vase(.19,y+.48,-8.25)
    chair(-1.38,y+.045,-9.63,'ac886b',-1,.68)
    f.block(-2.64,y,-4.8,.48,.72,1.65,wood,.06)
    f.block(-2.82,y+.8,-4.8,.055,.84,1.55,'232e31',.02)
    table(.25,y,-2.0,1.3,2.6)
    for zz in (-2.83,-1.97,-1.11):
        for xx in (-.72,1.19):chair(xx,y,zz,'9f8066',1,.52,-1 if xx<0 else 1)
        for xx in (-.17,.61):
            f.rod((xx,y+.721,zz),(xx,y+.735,zz),.135,'f1ead9','interior',12)
    vase(.21,y+.72,-1.98)
    # Galley, bar, cooktop and upper-recessed appliances.
    f.block(-2.15,y,1.29,1.26,.82,2.95,wood,.06)
    f.block(-2.15,y+.82,1.29,1.32,.082,3,'d4ccb8',.08)
    for z in (.54,.99):f.block(-2.19,y+.902,z,.50,.018,.31,'282e30',.04)
    for zz in (2.05,2.28,2.5):f.rod((-1.17,y,zz),(-1.17,y+.61,zz),.05,bronze)
    f.block(-1.26,y+.60,2.23,.55,.10,.97,cream,.085,.025)
    f.block(0,y,3.17,5.92,2.13,.13,'ac8b67')
    bed(-.75,y,6.48,1.75,2.12);bath(2.22,y,5.92)
    # Short privacy screen between the vanity and sleeping area, leaving the passage clear.
    f.block(1.34,y,6.25,.12,2.05,2.30,oak,.02)
    f.block(2.22,y,4.12,.84,.11,.84,'d5cdba',.09)
    f.face([(1.81,y+.11,3.74),(1.81,y+1.98,3.74),(1.81,y+1.98,4.51),(1.81,y+.11,4.51)],'d0e1df','glass')
    # Panoramic upper lounge and second, separate cabin.
    y=7.10
    f.block(0,y-.025,-.48,4.86,.035,13.55,'b49273',.24)
    rug(0,y+.016,-4.80,4.17,3.77)
    couch(-1.84,y+.05,-4.76,2.7,-1); couch(1.85,y+.05,-4.76,2.7,1,'c2b29b')
    table(0,y+.05,-4.69,.85,1.55,.4);vase(0,y+.45,-4.33)
    f.block(0,y,0,5.1,2.1,.11,'947250')
    bed(-.38,y,2.04,1.62,2.02);bath(1.94,y,2.02)
    # Wheelhouse: three separate navigation screens, angular helm, wheel and pilot seats.
    y=9.74
    f.block(0,y,1.68,3.65,.87,.91,'655347',.20,.045)
    f.block(0,y+.87,1.68,3.76,.10,1.02,'303b3c',.16,.025)
    for x in (-.95,0,.95):
        f.block(x,y+.96,1.77,.70,.41,.12,'18282b',.045)
        f.block(x,y+1.01,1.698,.60,.29,.012,'689b9e',.02,finish='instrument')
        for d in (-.19,-.10,-.01,.08):f.block(x+d,y+.975,1.22,.036,.017,.05,'cbcab5')
    for x in (-.87,.87):chair(x,y,.29,'a78968',-1,.70)
    hub=np.array([-.82,y+.91,1.14])
    for k in range(12):
        p=hub+[.205*math.cos(k*math.pi/6),.205*math.sin(k*math.pi/6),0]
        q=hub+[.205*math.cos((k+1)*math.pi/6),.205*math.sin((k+1)*math.pi/6),0]
        f.rod(p,q,.023,'3f3935')
        if not k%4:f.rod(hub,p,.016)
    # Exposed aft terraces: permanent dining, wet bar, sunbeds, plunge pool, and companionways.
    couch(-2.65,4.44,-16.15,2.15,-1,'e5dac4')
    couch(1.94,4.44,-18.25,1.55,1,'e5dac4')
    table(0,4.45,-15.91,1.38,2.16,.69)
    for x in (-.98,.98):
        for z in (-16.48,-15.48):chair(x,4.46,z,'ac987a',side=-1 if x<0 else 1)
    table(-.15,7.19,-12.90,1.1,1.58)
    for x in (-1.13,.91):
        for z in (-13.40,-12.30):chair(x,7.19,z,'e9dfc6',side=-1 if x<0 else 1)
    f.block(.12,9.73,-9.29,2.0,.41,2.09,'d2c6aa',.32,.07)
    f.block(.12,10.14,-9.29,1.66,.035,1.76,'71b9ba',.24,finish='water')
    for x in (-1.49,1.49):f.block(x,9.76,-6.90,.65,.25,1.97,cream,.13,.07)
    for z,y0,y1,x in [(-17.65,4.42,7.16,2.93),(-14.25,7.18,9.70,2.48),(-8.6,9.68,12.0,-1.91)]:
        for k in range(9):f.block(x,y0+(y1-y0)*(k+1)/9-.075,z+k*.335,.68,.075,.36,oak,.018)
        for xx in (x-.29,x+.29):
            f.rod((xx,y0+.12,z-.10),(xx,y1-.09,z+2.72),.069,'d9d7d0')
        for k in (0,4,8):
            tread=y0+(y1-y0)*(k+1)/9
            f.rod((x+.34,tread-.08,z+k*.335),(x+.34,tread+.83,z+k*.335),.026)
        f.rod((x+.34,y0+(y1-y0)/9+.83,z-.10),(x+.34,y1+.83,z+2.77),.033)
    # Berth and salon fittings: fluted oak bulkhead, galley cabinetry, reading
    # cushions and a fully plumbed head, each placed below the actual deckhead.
    for z,level,span in [(3.08,4.51,2.8),(-.063,7.10,2.4)]:
        for j in range(17):
            x=-span+.105*j
            f.block(x,level+.13,z,.028,1.84,.037,'73543f')
    for xx in (-1.96,1.98):
        for z in (-8.5,-7.05):
            f.block(xx,5.01,z,.22,.30,.40,'97aca7' if z<-8 else 'b69e79',.07,.038)
    for z in (.27,1.12,1.99):
        f.block(-1.514,4.60,z,.02,.56,.77,'967253',.009)
        f.rod((-1.48,5.08,z-.13),(-1.48,5.08,z+.13),.012,bronze)
    for x,y,z in [(2.28,4.51,7.21),(1.87,7.10,3.13)]:
        f.block(x,y,z,.38,.34,.42,'f6efe0',.13,.055)
        f.block(x,y+.33,z-.04,.46,.09,.55,'f7f0df',.19,.027)
        f.block(x,y+.423,z-.07,.31,.01,.37,'c8cac0',.14)
        f.block(x,y+.32,z+.24,.38,.34,.16,'e3dfd4',.06)
    f.rod((2.54,4.77,4.16),(2.54,6.38,4.16),.022)
    f.rod((2.54,6.38,4.16),(2.31,6.38,4.16),.02)
    f.rod((2.31,6.37,4.16),(2.31,6.40,4.16),.10,'afa99a')
    # Vector chart symbology, compass and backlit throttle instruments.
    for xx in (-.95,0,.95):
        for zz in (-.18,-.04,.10):
            f.rod((xx+zz,10.77,1.681),(xx+zz,11.0,1.681),.004,'44767b','instrument',4)
        points=[(xx-.23,10.79,1.676),(xx-.09,10.86,1.676),(xx+.01,10.84,1.676),(xx+.12,10.95,1.676),(xx+.24,10.97,1.676)]
        for a,b in zip(points,points[1:]):f.rod(a,b,.008,'b6dfab','instrument',6)
    for x in (.59,.74):
        f.rod((x,10.70,1.23),(x,10.89,1.29),.025)
        f.block(x,10.87,1.29,.08,.075,.09,'46433f',.030)
    # Polished stern guardrails wrap the social deck; boarding gates stay open
    # at both quarters. Low bollards and ring buoys give the stern a real scale.
    for side in (-1,1):
        runs=[[(side*3.69,4.46,-18.80),(side*3.95,4.46,-16.6),(side*4.0,4.46,-13.4)],
              [(side*3.5,4.46,-19.65),(side*.77,4.46,-19.65)]]
        for run in runs:
            for a,b in zip(run,run[1:]):
                n=math.ceil(math.dist(a,b)/1.22)
                for k in range(n+1):
                    x,y,z=np.add(a,(np.subtract(b,a)*k/n));f.rod((x,y,z),(x,y+.88,z),.020)
                for h in (.43,.86):f.rod(np.add(a,(0,h,0)),np.add(b,(0,h,0)),.019 if h<.5 else .028)
        x=side*3.05;z=-19.15
        for zz in (z-.15,z+.15):
            f.rod((x,4.46,zz),(x,4.68,zz),.073)
            f.rod((x,4.68,zz),(x,4.71,zz),.090)
        ringcenter=np.array([side*2.08,4.97,-19.69])
        for i in range(16):
            a=i*math.pi/8;b=(i+1)*math.pi/8
            f.rod(ringcenter+[.29*math.cos(a),.29*math.sin(a),0],
                  ringcenter+[.29*math.cos(b),.29*math.sin(b),0],.059,
                  'e6dfce' if i%4==1 else 'b9613e','interior',8)
    for deck,left,right,lo,hi in [(6.58,-2.77,2.77,-11.25,5.9),(9.22,-2.43,2.43,-7.1,3.12),(11.46,-1.84,1.84,-2.53,2.13)]:
        for x in (left,right):
            f.block(x,deck,(lo+hi)/2,.036,.045,hi-lo,'ffda94',finish='light')
        for z in np.arange(lo+.7,hi,.95):
            for x in (-1.0,1.0):f.rod((x,deck-.012,z),(x,deck+.012,z),.05,'ffdf9d','light',8)
    return f


def build(source, out_path):
    if hashlib.sha256(source).hexdigest()!=SOURCE_SHA:
        raise ValueError('Unexpected source revision; verify the deckhouse fittings first')
    size=struct.unpack_from('<I',source,12)[0]
    doc=json.loads(source[20:20+size])
    data=bytearray(source[28+size:])
    def accessor(index):
        a=doc['accessors'][index]
        view=doc['bufferViews'][a['bufferView']]
        dtype=np.dtype({5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']])
        n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        return np.ndarray((a['count'],n),buffer=data,dtype=dtype,
                offset=view.get('byteOffset',0)+a.get('byteOffset',0),
                strides=(view.get('byteStride',n*dtype.itemsize),dtype.itemsize)).copy()
    def append(array,kind,component,target):
        while len(data)%4:data.append(0)
        view=len(doc['bufferViews'])
        raw=array.tobytes()
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=len(raw),target=target))
        data.extend(raw)
        item=dict(bufferView=view,count=len(array),componentType=component,type=kind)
        if component==5126:
            item.update(min=array.min(axis=0).tolist(),max=array.max(axis=0).tolist())
        if component==5121:item['normalized']=True
        doc['accessors'].append(item)
        return len(doc['accessors'])-1
    model=doc['meshes'][0]
    # Replace three solid white cabin blocks and their three opaque glass
    # wrappers, retaining the author's hull, lower portholes, roofs and fittings.
    for prim in model['primitives']:
        name=doc['materials'][prim['material']]['name']
        if name not in ('Gelcoat_White','Glass_Dark'):continue
        pos=accessor(prim['attributes']['POSITION'])
        idx=accessor(prim['indices']).reshape(-1,3)
        vertex,corner=np.unique(pos.round(4),axis=0,return_inverse=True)
        parent=list(range(len(vertex)))
        def root(i):
            while parent[i]!=i:
                parent[i]=parent[parent[i]]
                i=parent[i]
            return i
        for a,b,c in corner[idx]:
            parent[root(a)]=root(b);parent[root(b)]=root(c)
        groups=defaultdict(list)
        for face in idx:groups[root(corner[face[0]])].append(face)
        cabin_counts=[1920,1248,672] if name=='Gelcoat_White' else [684,488,304]
        keep=[faces for faces in groups.values() if len(faces) not in cabin_counts]
        assert sorted(len(faces) for faces in groups.values() if len(faces) in cabin_counts)==sorted(cabin_counts)
        prim['indices']=append(np.concatenate(keep).reshape(-1).astype('<u2'),'SCALAR',5123,34963)
    materials={
        'interior':('Yacht teak, stone and upholstery',.04,.62),
        'metal':('Yacht champagne metalwork',.54,.32),
        'glass':('Yacht panoramic marine glass',.14,.16),
        'light':('Yacht cabin lighting',.08,.32),
        'instrument':('Yacht navigation displays',.12,.26),
        'water':('Yacht spa water',.23,.16),
    }
    for finish,(vertices,normals,colors,indices) in furniture().batches.items():
        name,metal,rough=materials[finish]
        mat={'name':name,'doubleSided':True,'pbrMetallicRoughness':dict(metallicFactor=metal,roughnessFactor=rough)}
        if finish=='glass':
            mat['pbrMetallicRoughness']['baseColorFactor']=[.18,.31,.34,.44]
            mat['alphaMode']='BLEND'
        if finish=='light':mat['emissiveFactor']=[1.0,.59,.24]
        if finish=='instrument':mat['emissiveFactor']=[.11,.32,.36]
        mid=len(doc['materials']);doc['materials'].append(mat)
        attrs=dict(POSITION=append(np.float32(vertices),'VEC3',5126,34962),
                   NORMAL=append(np.float32(normals),'VEC3',5126,34962),
                   COLOR_0=append(np.column_stack((np.uint8(colors),np.full(len(colors),255,dtype=np.uint8))),'VEC4',5121,34962))
        assert len(vertices)<65536
        ix=append(np.uint16(indices),'SCALAR',5123,34963)
        model['primitives'].append(dict(attributes=attrs,indices=ix,material=mid,mode=4))
    doc['nodes'][0].update(name='浦江 · 三层飞桥游艇',translation=[0,-2.25,.81])
    doc['asset']['copyright']='Superyacht by Vinish.Dev, CC BY 4.0. Furnished interior and glazing modified for Shanghai Overdrive.'
    while len(data)%4:data.append(0)
    doc['buffers'][0]['byteLength']=len(data)
    text=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
    text+=b' '*((-len(text))%4)
    with out_path.open('wb') as out:
        out.write(struct.pack('<4sIIII',b'glTF',2,28+len(text)+len(data),len(text),0x4E4F534A))
        out.write(text);out.write(struct.pack('<II',len(data),0x004E4942));out.write(data)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',nargs='?',type=Path)
    parser.add_argument('--gltfpack',help='Use a local gltfpack 1.3.0 executable')
    args=parser.parse_args()
    raw=args.source.read_bytes() if args.source else urllib.request.urlopen(SOURCE,timeout=30).read()
    command=[args.gltfpack] if args.gltfpack else ['npx','--yes','gltfpack@1.3.0']
    OUT.parent.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory() as folder:
        full=Path(folder)/'furnished.glb'
        build(raw,full)
        subprocess.run([*command,'-i',str(full),'-o',str(OUT),'-cc','-ce','ext','-km','-kn'],check=True)
