"""Build the georeferenced ChangLe, HuaShan and South Xiangyang infill.

uv run --with pillow --with shapely --with numpy --with mapbox-earcut python tools/build_xiangyang_frontages.py
Requires meshoptimizer gltfpack on PATH. The survey is in the game's local metres.
"""
import hashlib
import json
import math
import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import LineString, Polygon
from shapely.ops import split, triangulate

from build_changle_frontages import hip, materials, tiled_face
from yanan_east_models import StreetMesh, add_wall, faces, fanlight, pane, png, rod

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/assets/streets/hengfu'
SURVEY = ROOT / 'tools/surveys/xiangyang-frontages.json'
SITES = {
    'apartment': ('襄阳公寓 · 襄阳南路254号', '襄阳南路'),
    'east': ('襄阳南路249–265、273号沿街住宅', '襄阳南路'),
    'west': ('永太直管公房 · 襄阳南路280–334号沿街住宅', '襄阳南路'),
    'taofen': ('长乐路325–337号联立式花园住宅 · 韬奋基金会', '长乐路'),
    'lilac': ('丁香花园3号楼 · 望云草堂', '华山路'),
}
CREDIT = 'assets/streets/hengfu/xiangyang-sources.json'


def finishes(m,site):
    materials(m, 'library')  # Shared clay tiles, roughcast, sashes and ironwork.
    if site in ('east','west'):
        # Calibrated against the non-canopy interiors of the roof polygons on
        # the 2026 municipal orthophoto. Street-view tiles read more weathered
        # than the terracotta on the deep, garden-set villas.
        base=(127,111,100) if site=='east' else (139,118,100)
        rows,cols=np.mgrid[:64,:64]
        shade=3*np.cos(cols*np.pi/4)-(rows%18<2)*8-(cols%8==0)*5
        pixels=np.uint8(np.clip(np.array(base)+shade[:,:,None],0,255))
        painted=png(Image.fromarray(pixels))
        image=m.materials['tiled slopes']['pbrMetallicRoughness']['baseColorTexture']['index']
        m.images={painted if index==image else data:index for data,index in m.images.items()}
    for mat, colour in [('buff roughcast','#c4af91'),('cream render','#c7bcaa'),('limestone','#c3b6a0'),('sanded putty','#bdb3a1'),
                        ('ochre render','#b7a588'),('dark fascia','#443d35'),('muted stripe','#b97655'),('sill','#ad9e88'),('washed sill','#cbc3b2'),
                        ('pale brick','#bfae95'),('shop metal','#474b48'),('timber','#624536'),
                        ('shade','#686a61'),('parapet','#a99d88'),
                        ('asphalt roof','#71716c'),('stair','#aaa397')]:
        m.material(mat,colour,rough=.43 if 'glass' in mat else .88)
    # A small authored texture represents the dark room, overcast reflection and
    # half-open interior curtains. It has no emissive map. Keep the clear painted
    # transoms in the texture too, so their colour survives reduction at road range.
    yy,xx=np.mgrid[0:72,0:64]
    albedo=np.array([106,115,111])[None,None,:]*(1.08-.40*yy[:,:,None]/71)
    curtain=(xx<8+yy*.085)|(xx>58-yy*.031)
    albedo=np.where(curtain[:,:,None],np.array([134,129,112])+6*np.cos(xx[:,:,None]*.85),albedo)
    glass=Image.fromarray(np.uint8(albedo))
    pen=ImageDraw.Draw(glass)
    pen.rectangle((0,0,63,71),outline='#867f6e',width=2)
    pen.line((31,1,31,70),fill='#a29882',width=2)
    pen.line((1,22,62,22),fill='#766e5d',width=2)
    m.material('shadow glass',texture=png(glass.quantize(colors=32)),rough=.40)
    # Interior glazing is sparse, deterministic and low luminance. Individual
    # homes share a finish; recesses, sills, opaque walls and awnings stay dark.
    m.material('window with linen shade','#7f7567',rough=.63,emissive='#413a30')
    m.material('shop display glass','#64655d',rough=.38,emissive='#44392a')
    for mat in m.materials.values():
        mat.pop('extras',None)


def window(m,f,s,w,low,high,illuminated=False):
    glass='window with linen shade' if illuminated else 'shadow glass'
    pane(m,f,glass,s,w,low,high,.034,'sash' if illuminated else None)
    a,b=s-w*.55,s+w*.55
    f.face(m,'washed sill',a,b,low-.105,low-.013,.12)
    m.quad('washed sill',f.point(a,low-.013,.12),f.point(b,low-.013,.12),
           f.point(b,low-.013,.005),f.point(a,low-.013,.005))


def pitched(m,ring,edge,eaves,rise):
    """Gable roof with a shared longitudinal ridge on terraced plots."""
    poly=Polygon(ring)
    tangent=np.array([edge.dx,edge.dz]);normal=np.array([-edge.dz,edge.dx])
    ds=np.array(ring) @ normal
    middle=(ds.max()+ds.min())/2;half=max(.1,(ds.max()-ds.min())/2)
    origin=np.array(poly.centroid.coords[0]);origin+=(middle-np.dot(origin,normal))*normal
    ridge=LineString([origin-140*tangent,origin+140*tangent])
    def level(p):
        return eaves+rise*max(0,1-abs(np.dot(p,normal)-middle)/half)
    for portion in split(poly,ridge).geoms:
        for cell in triangulate(portion):
            if not portion.covers(cell.representative_point()):continue
            pts=list(cell.exterior.coords)[:3]
            tiled_face(m,[(x,level((x,z)),z) for x,z in pts])
    for a,b in zip(ring,ring[1:]+ring[:1]):
        points=[a];d1,d2=np.dot(a,normal)-middle,np.dot(b,normal)-middle
        if d1*d2<0:points.append(np.array(a)+(np.array(b)-a)*d1/(d1-d2))
        points.append(b)
        for p,q in zip(points,points[1:]):
            if max(level(p),level(q))<eaves+.01:continue
            a,b=(p[0],eaves,p[1]),(q[0],eaves,q[1])
            c,d=(q[0],level(q),q[1]),(p[0],level(p),p[1])
            m.triangle('cream render',a,b,c)
            m.triangle('cream render',a,c,d)


def address_atlas(m,plots):
    # Municipal house numbers keep their surveyed positions even as tenants change.
    font=ImageFont.load_default(size=32)
    stride=64;image=Image.new('RGB',(256,2**math.ceil(math.log2(stride*len(plots)))),'#38564e')
    draw=ImageDraw.Draw(image)
    for index,p in enumerate(plots):
        y=index*stride
        draw.rectangle((4,y+4,251,y+59),outline='#d7d5c2',width=2)
        draw.text((128,y+31),p['address'],font=font,fill='#e4e4d8',anchor='mm')
    m.material('house numbers',texture=png(image.quantize(colors=8)),rough=.76)
    return [(i*stride/image.height,(i+1)*stride/image.height) for i in range(len(plots))]


def shop_details(m,f,num,h):
    span=f.length
    if num==288:
        # No. 288-2: brick piers, timber casements in a recessed central strip,
        # a broad graphite fascia and an outdoor condenser above the shop.
        brick=Image.new('RGB',(48,48),'#9f6350')
        draw=ImageDraw.Draw(brick)
        for row in range(6):
            y=row*8
            draw.line((0,y,48,y),fill='#827366')
            for x in range((row%2)*8,48,16):
                draw.line((x,y,x,y+7),fill='#827366')
        m.material('brick piers',texture=png(brick),rough=.92)
        for a,b in ((0,.20*span),(.80*span,span)):
            f.face(m,'brick piers',a,b,0,h,.10,uv=[(0,h/1.35),((b-a)/1.35,h/1.35),((b-a)/1.35,0),(0,0)])
        f.trim(m,'dark fascia',0,span,2.37,3.04,.12,.25)
        f.trim(m,'shade',.05,span-.05,3.04,3.12,.06,.39)
        f.trim(m,'washed sill',span*.26,span*.26+.79,3.12,3.62,.04,.27)
        for j in range(4):
            f.face(m,'shade',span*.26+.05,span*.26+.74,3.17+j*.09,3.192+j*.09,.277)
    elif num==259:
        # The photographed shallow striped fabric valance stays behind the kerb.
        f.face(m,'washed sill',.16,span-.16,2.40,2.67,.113)
        for j in range(1,8):
            x=.18+(span-.36)*j/8
            f.face(m,'muted stripe',x-.032,x+.032,2.40,2.67,.12)
    if num==255:
        f.trim(m,'shop metal',.14,.19,2.86,2.93,0,.40)
        f.trim(m,'washed sill',.125,.205,2.40,2.82,.08,.39)


def terraces(m,plots,walls,east):
    addresses=address_atlas(m,plots)
    for index,p in enumerate(plots):
        ring=p['outline'];n=p['levels'];fs=faces(ring);num=int(p['address'])
        # The street-facing edge is the west face of the odd houses and the
        # east face of the even houses. Shared party walls have no glazing.
        direction=-1 if east else 1
        candidates=[f for f in fs if -direction*f.dz>.68]
        front=max(candidates,key=lambda f:f.length)
        backs=[f for f in fs if direction*f.dz>.70 and f.length>2.30]
        h=3.35+(n-1)*2.88;mat=['sanded putty','cream render','ochre render'][(num//8)%3]
        m.walls(mat,ring,0,h);pitched(m,ring,front,h,1.02);add_wall(walls,ring,0,h)
        for f in [front,*backs]:
            opening=max(1,int(f.length/3.05))
            for j in range(opening):
                span=f.length/opening;s=(j+.5)*span
                for floor in range(1,n):
                    low=3.35+(floor-1)*2.88+.60
                    lit=(num//2+floor*7+j*11)%13==3
                    window(m,f,s,min(span*.66,2.0),low,low+1.79,lit)
                if f is front:
                    glass='shop display glass' if (num//2+j)%5<2 else 'shadow glass'
                    width=span*.86
                    pane(m,f,glass,s,width,.18,2.68,.045,'shop metal')
                    # Recessed storefront lintel and doorway jambs contrast
                    # with the flush plaster of the upper private dwellings.
                    for jamb in (s-width*.5,s+width*.5):
                        f.face(m,'washed sill',jamb-.065,jamb+.065,.17,2.69,.071)
                    stile=s+width*.19
                    f.face(m,'shop metal',stile-.055,stile+.055,.18,2.68,.082)
                    f.trim(m,'sill',s-width*.55,s+width*.55,2.76,3.00,0,.15)
                else:
                    window(m,f,s,min(span*.52,1.55),.64,2.43)
            f.trim(m,'soffit',0,f.length,h-.12,h+.025,0,.13)
        shop_details(m,front,num,h)
        s=.38;lo,hi=addresses[index]
        front.face(m,'house numbers',s-.19,s+.19,2.09,2.24,.121,
                   uv=[(0,hi),(1,hi),(1,lo),(0,lo)])


def apartment(m,p,walls):
    ring=p['outline'];h=18.6
    m.prism('cream render',ring,0,h);add_wall(walls,ring,0,h)
    m.cap('asphalt roof',ring,h+.01)
    for i,f in enumerate(faces(ring)):
        count=max(2,round(f.length/3.30));bw=f.length/count
        for j in range(count):
            for k in range(6):
                bottom=k*3.10+.66
                window(m,f,(j+.5)*bw,bw*.61,bottom,bottom+1.93,(i+j*3+k*5)%17==4)
        for y in (3.06,15.45,18.36):
            f.trim(m,'washed sill',0,f.length,y,y+.12,0,.14)
        # The long balconies look into the L-shaped recess. Keep their rail
        # and projecting slab within the two flanking wings of the building.
        if i in (2,3):
            for k in range(1,6):
                y=k*3.10
                f.trim(m,'limestone',.45,f.length-.45,y-.19,y,-.015,.82)
                f.trim(m,'sanded putty',.45,f.length-.45,y,y+.55,.65,.82)
                f.face(m,'shade',.48,f.length-.48,y+.28,y+.43,.826)
                for k0 in range(1,int(f.length/.86)):
                    s=.48+.86*k0
                    if s<f.length-.45:f.face(m,'limestone',s-.05,s+.05,y+.28,y+.44,.833)
                f.trim(m,'washed sill',.45,f.length-.45,y+.65,y+.78,.61,.84)
                for s in (.52,f.length-.52):
                    f.trim(m,'limestone',s-.07,s+.07,y,y+.78,.02,.81)
        if i in (1,4):
            # Outdoor condensers are attached beneath a subset of windows in
            # the street photograph, a scale cue against the long balcony bands.
            for k in (1,3,4):
                box=bw*.5
                f.trim(m,'sill',box-.39,box+.39,k*3.1+.18,k*3.1+.61,.05,.31)
                for n in range(4):
                    f.face(m,'shade',box-.28,box+.27,k*3.1+.24+n*.074,k*3.1+.264+n*.074,.316)
        if i not in (2,3):
            for s in (.30,f.length-.30):
                f.trim(m,'limestone',s-.13,s+.13,2.84,h+.32,0,.13)
        f.trim(m,'parapet',0,f.length,h,h+.28,-.13,.01)


def chimney(m,e,s,depth,y,top,width=1.0):
    e.trim(m,'limestone',s-width*.5,s+width*.5,y,top,depth-width*.37,depth+width*.37)
    e.trim(m,'parapet',s-width*.58,s+width*.58,top-.02,top+.12,depth-width*.44,depth+width*.44)


def facade_gable(m,e,s,w,y,rise):
    left,right=s-w*.5,s+w*.5
    a=e.point(left,y,.08);b=e.point(right,y,.08);c=e.point(s,y+rise,.08)
    m.triangle('cream render',a,b,c)
    for dx in (-.31,0,.31):
        tall=rise*(1-abs(dx)*2)
        e.face(m,'timber',s+w*dx-.09,s+w*dx+.09,y,y+tall,.115)
    for x in (left,right):
        rod(m,'timber',e.point(x,y,.16),e.point(s,y+rise,.16),.16)
    # Cross-gable slopes return into the main roof beyond their intersection.
    depth=w*.64
    back=e.point(s,y+rise,-depth)
    tiled_face(m,[e.point(left,y,.12),c,back,e.point(left,y,-depth)])
    tiled_face(m,[c,e.point(right,y,.12),e.point(right,y,-depth),back])


def round_veranda(m,e,s,w,y,flat=False):
    """Segmental front and covered floor, with visible space between the posts."""
    depth=w*.28
    profile=[e.point(s+w*.5*math.cos(i*math.pi/12),0,.03+depth*math.sin(i*math.pi/12)) for i in range(13)]
    ring=[(p[0],p[2]) for p in profile]
    m.prism('stair',ring,.03,.24)
    m.prism('washed sill',ring,y-.18,y)
    if not flat:
        m.walls('cream render',ring,y+.02,y+.78)
        m.cap('washed sill',ring,y+.80)
    for k in (1,6,11):
        x,z=ring[k];m.prism('limestone',[(x-.12,z-.12),(x-.12,z+.12),(x+.12,z+.12),(x+.12,z-.12)],.20,y-.18)


def villas(m,plots,walls,lilac):
    for idx,p in enumerate(plots):
        ring=p['outline'];fs=faces(ring);h=7.28 if lilac else 7.20
        m.walls('buff roughcast' if not lilac else 'cream render',ring,0,h)
        hip(m,ring,h,3.14 if lilac else 3.38);add_wall(walls,ring,0,h)
        e=max((f for f in fs if f.dx>.55 and f.length>7),key=lambda f:f.length)
        for j,f in enumerate(fs):
            if f.length<2.55:continue
            count=max(1,round(f.length/3.65))
            for i in range(count):
                x=(i+.5)*f.length/count;w=min(1.66,f.length/count*.57)
                window(m,f,x,w,.87,2.98)
                window(m,f,x,w,4.36,6.47,(i+5*j+idx)%18==8)
            f.trim(m,'soffit',0,f.length,h-.13,h+.04,0,.23)
        if lilac:
            # The archival image of no.3 shows a broad one-storey curved
            # portico, a wide half-timber gable and a bank of shallow arches.
            facade_gable(m,e,e.length*.52,e.length*.58,h,3.72)
            round_veranda(m,e,e.length*.47,e.length*.64,3.84,True)
            fanlight(m,e,'shadow glass','washed sill','timber',e.length*.47,e.length*.32,.24,2.23,.58,.06)
            for s in (.19,.76):chimney(m,e,e.length*s,-3.2,h,11.00,.92)
        else:
            # Two occupied floors and the usable attic behind twin gables are
            # the three residential levels in the municipal conservation guide.
            e.trim(m,'washed sill',.15,e.length-.15,3.19,3.36,0,.13)
            for t in (.20,.80):
                w=min(5.8,e.length*.33)
                facade_gable(m,e,e.length*t,w,h,2.76)
                window(m,e,e.length*t,w*.28,h+.20,h+1.23)
            for t in (.41,.59):round_veranda(m,e,e.length*t,min(3.6,e.length*.17),3.57)
            for s in (.32,.68):chimney(m,e,e.length*s,-4.1,h,11.26,.96)


def build():
    plan=json.loads(SURVEY.read_text())
    entries=[]
    for key,(name,street) in SITES.items():
        plots=plan[key];points=np.concatenate([p['outline'] for p in plots]);lo=points.min(axis=0);hi=points.max(axis=0)
        origin=np.round((lo+hi)/2,3).tolist();sid='hengfu-xiangyang-'+key
        district='上海 · 衡复历史文化风貌区';site={'id':sid,'name':name,'district':district,'origin':origin}
        m=StreetMesh(site);finishes(m,key);walls=[]
        if key=='apartment':apartment(m,plots[0],walls)
        elif key in ('east','west'):terraces(m,plots,walls,key=='east')
        else:villas(m,plots,walls,key=='lilac')
        m.materials={n:mat for n,mat in m.materials.items() if any(batch==n for batch,_ in m.batches)}
        # Compute actual extents including the roof and porch projections.
        vertices=np.array([v[:3] for _,verts,_ in m.batches.values() for v in verts])
        lo=vertices.min(axis=0)[[0,2]]+origin
        hi=vertices.max(axis=0)[[0,2]]+origin
        path=OUT/('xiangyang-'+key+'.glb')
        with tempfile.TemporaryDirectory() as tmp:
            raw=Path(tmp)/path.name;m.write(raw)
            subprocess.run([shutil.which('gltfpack') or 'gltfpack','-i',str(raw),'-o',str(path),'-cc','-kn','-km','-ke','-vp','13','-vt','11','-vn','8'],check=True,stdout=subprocess.DEVNULL)
        margin=.03
        entries.append({'id':sid,'name':name,'street':street,'kind':'hengfu-landmark','role':'building',
          'url':'assets/streets/hengfu/'+path.name,'revision':hashlib.sha256(path.read_bytes()).hexdigest()[:12],
          'district':district,'center':origin,'position':[origin[0],0,origin[1]],
          'bounds':[round(lo[0]-margin,2),round(lo[1]-margin,2),round(hi[0]+margin,2),round(hi[1]+margin,2)],
          'radius':670,'replaceIds':[p['way'] for p in plots],'walls':walls,'credit':CREDIT})
    (OUT/'xiangyang-entries.json').write_text(json.dumps(entries,ensure_ascii=False,separators=(',',':'))+'\n')


if __name__=='__main__':
    build()
