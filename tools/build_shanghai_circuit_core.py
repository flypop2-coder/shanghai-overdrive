"""Rebuild the Shanghai main-straight complex from the OSM part survey and track datum.

Run from any directory with NumPy, Pillow and mapbox-earcut. All artwork is generated
here; Tilke, Baosteel and circuit photographs are used as visual references only.
"""
from collections import defaultdict
import hashlib
import io
import json
import math
from pathlib import Path
import random
import struct
import tempfile

import mapbox_earcut
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from build_pudong_residences import ResidentialMesh

TOOLS = Path(__file__).resolve().parent
OUT = TOOLS.parent / 'dist/assets/routes/shanghai-circuit'
TRACK = json.loads((OUT/'track.json').read_text())
WAYS = json.loads((TOOLS/'surveys/shanghai-circuit-main-straight.json').read_text())['ways']
SITE = TRACK['siteOrigin']
GROUND = .45
SCALE = np.array([111195*math.cos(math.radians(TRACK['origin'][1])), -111195])
ref = np.asarray(WAYS['107371135']['ring'])
origin = (ref[3] - TRACK['origin']) * SCALE
axis = (ref[2] - ref[3]) * SCALE
axis /= np.linalg.norm(axis)
across = np.array([axis[1], -axis[0]])
site = {'name':'上海国际赛车场主直道建筑群','id':'shanghai-circuit','origin':SITE,'district':'Jiading'}
mesh = ResidentialMesh(site)

def outline(way):
    plan = (np.asarray(WAYS[str(way)]['ring']) - ref[3]) * SCALE
    return np.column_stack([plan@axis, plan@across])

def extents(way):
    ring = outline(way)
    return *ring.min(axis=0), *ring.max(axis=0)

def png(img):
    f = io.BytesIO(); img.save(f, format='PNG', optimize=True); return f.getvalue()

def seat_texture():
    # Six tileable colour fields. Each seat has a pressed back, rolled edge and
    # dark gap to the adjacent seat; not a flat stripe of stand-block colour.
    img = Image.new('RGB',(1024,384),'#786e63'); d=ImageDraw.Draw(img)
    rng=random.Random(461)
    palette=[(180,43,45),(217,146,32),(230,191,68),(211,208,183),(160,62,55)]
    for band,main in enumerate([0,1,2,3,1,0]):
        for i in range(32):
            x=i*32;y=band*64
            selected=main if rng.random()<.8 else rng.randrange(len(palette))
            col=palette[selected]; shift=rng.randrange(-12,8)
            color=lambda delta:tuple(max(0,min(255,v+shift+delta)) for v in col)
            d.rectangle((x,y,x+31,y+63), fill=(102,99,94))
            d.rounded_rectangle((x+3,y+2,x+30,y+60),radius=6,fill=(70,67,63))
            d.rounded_rectangle((x+2,y+2,x+28,y+52),radius=6,fill=color(-36))
            d.rounded_rectangle((x+3,y+3,x+27,y+44),radius=5,fill=color(0))
            d.line((x+6,y+5,x+24,y+5),fill=color(19),width=2)
            d.arc((x+5,y+15,x+25,y+42),start=25,end=145,fill=color(-13),width=1)
            d.line((x+7,y+50,x+23,y+50),fill=color(-25),width=1)
    return png(img.resize((1024,512),Image.Resampling.LANCZOS))

def plate_image(text, small='', garages=False):
    W,H = (1024,256) if garages else (2048,128)
    img=Image.new('RGB',(W,H),'#313b3d' if garages else '#d4d5cf')
    draw=ImageDraw.Draw(img)
    fonts=['/System/Library/Fonts/STHeiti Medium.ttc','/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc']
    font_path=next((p for p in fonts if Path(p).exists()),'DejaVuSans.ttf')
    if garages:
        for num in range(40):
            cellx=(num%10)*102+1; celly=(num//10)*64
            draw.text((cellx+51,celly+33),f'{num+1:02}',font=ImageFont.truetype(font_path,42),fill='#eae7da',anchor='mm')
            draw.rectangle((cellx+13,celly+54,cellx+88,celly+56),fill='#c69f4c')
    else:
        f=ImageFont.truetype(font_path,91)
        for i,c in enumerate(text):
            draw.text((W*(i+.5)/len(text),H*.51),c,font=f,fill='#a32c30',anchor='mm')
    return png(img)

def glass_image():
    # Repeating neutral green office glazing, spandrels and partially shaded
    # offices. Glazing gets additional real mullions on the circular towers.
    img=Image.new('RGB',(512,256)); d=ImageDraw.Draw(img); rng=random.Random(29)
    for r in range(4):
        for c in range(8):
            x,y=64*c,64*r;offset=rng.randint(-10,9)
            for j in range(64):
                f=1-j/63
                d.line((x,y+j,x+63,y+j),fill=tuple(int(v+offset+f*16) for v in (47,84,88)))
            d.rectangle((x,y+43,x+63,y+56),fill=(46+offset,70+offset,72+offset))
            if rng.random()<.4:d.rectangle((x+5,y+15,x+59,y+31),fill=(85+offset,102+offset,100+offset))
            d.rectangle((x,y,x+1,y+63),fill='#a2aaa8');d.rectangle((x,y+60,x+63,y+63),fill='#566563')
    return png(img)

pal={
 'concrete':('#a7a59d',.01,.87),'steps':('#c4c3b8',0,.88),'steel':('#8e9aa0',.40,.5),
 'silver':('#c8cbca',.4,.39),'soffit':('#888c8e',.16,.68),'dark':('#384044',.12,.65),
 'red':('#b62e30',.24,.5),'gold':('#c9b458',.16,.57),'rubber':('#272c30',.03,.83),
 'pitGrey':('#c6c9c3',.04,.72),
 'lamp':('#efe8d5',.05,.38),'signal':('#8b2023',.06,.39),
 'deck':('#959b96',.11,.70),'worktop':('#63878c',.19,.43)
}
for name,(col,metal,rough) in pal.items():mesh.material(name,col,metal,rough)
mesh.material('cup seats',texture=seat_texture())
mesh.material('glazing',texture=glass_image(),metal=.24,rough=.35)
mesh.material('pit legend',texture=plate_image('上海国际赛车场'))
mesh.material('garage numbers',texture=plate_image('',garages=True))
groups=[];group=None; primitive_groups=[]; collected=[]

def begin(slug,name,ids):
    global group
    if group is not None:
        collected.append(mesh.batches);mesh.batches=defaultdict(lambda:({},[],[]))
    group={'id':slug,'name':name,'replaceIds':ids};groups.append(group)

def pt(u,y,v):
    return (origin[0]+axis[0]*u+across[0]*v,y+GROUND,origin[1]+axis[1]*u+across[1]*v)

def face(mat, points, uv=None):
    points=[pt(*p) for p in points]
    if len(points)==3:mesh.triangle(mat,*points,uv=uv)
    else:mesh.quad(mat,*points,uv=uv)

def box(mat,u0,u1,v0,v1,y0,y1):
    a,b,c,d=[(u,y0,v) for u,v in [(u0,v0),(u1,v0),(u1,v1),(u0,v1)]]
    A,B,C,D=[(p[0],y1,p[2]) for p in (a,b,c,d)]
    for pts in [(a,b,c,d),(A,D,C,B),(a,A,B,b),(b,B,C,c),(c,C,D,d),(d,D,A,a)]:face(mat,pts)

def rod(mat,a,b,r,n=6):
    a,b=np.asarray(a),np.asarray(b);h=b-a; h=h/np.linalg.norm(h)
    side=np.cross(h,[0,1,0] if abs(h[1])<.9 else [1,0,0]);side/=np.linalg.norm(side)
    other=np.cross(h,side); ang=np.arange(n+1)*math.tau/n
    ring=r*(np.cos(ang)[:,None]*side+np.sin(ang)[:,None]*other)
    for v,w in zip(ring,ring[1:]):face(mat,[a+v,b+v,b+w,a+w])

def ribbon(mat,ring,y0,y1,repeat=1,vt=1):
    uv=mat=='glazing'
    for i,(a,b) in enumerate(zip(ring,np.roll(ring,-1,axis=0))):
        face(mat,[(a[0],y0,a[1]),(b[0],y0,b[1]),(b[0],y1,b[1]),(a[0],y1,a[1])],
             [(i*repeat,vt),((i+1)*repeat,vt),((i+1)*repeat,0),(i*repeat,0)] if uv else None)

def terrace():
    # Survey A's straight front edge and 36.9 m-deep bowl. Two stacked decks
    # share part of their plan; the open middle fascia houses the press suites.
    u0,v0,u1,v1=extents(1372574254)
    for tier,(front,back,low,high,rows) in enumerate([(v0+.6,20.0,2.75,13.2,21),(12.4,v1,13.9,25.1,24)]):
        dv=(back-front)/rows; dy=(high-low)/rows; blocks=22; bw=(u1-u0)/blocks
        face('concrete',[(u0,low-1,front),(u1,low-1,front),(u1,high-.38,back),(u0,high-.38,back)])
        for row in range(rows):
            z=front+dv*row; y=low+row*dy
            face('steps',[(u0,y,z),(u1,y,z),(u1,y,z+dv),(u0,y,z+dv)])
            face('concrete',[(u0,y,z+dv),(u1,y,z+dv),(u1,y+dy,z+dv),(u0,y+dy,z+dv)])
            for j in range(blocks):
                a=u0+j*bw+.88;b=u0+(j+1)*bw-.88
                band=(j*3+int((row+(.43*j%4))/7))%6
                uv=[(a/16,(band+.88)/6),(b/16,(band+.88)/6),(b/16,(band+.05)/6),(a/16,(band+.05)/6)]
                face('cup seats',[(a,y+.31,z+.16),(b,y+.31,z+.16),(b,y+.39,z+.56),(a,y+.39,z+.56)],uv)
                face('cup seats',[(a,y+.39,z+.56),(b,y+.39,z+.56),(b,y+.63,z+.66),(a,y+.63,z+.66)],uv)
                # Gaps in terrace fronts provide access behind the upper stands.
                if row in (2,11) and j%3==1:
                    face('rubber',[(b-1.6,y+.01,z),(b,y+.01,z),(b,y+.01,z+dv),(b-1.6,y+.01,z+dv)])
        for j in range(1,blocks):
            u=u0+j*bw
            rod('steel',(u,low+.85,front),(u,high+.85,back),.055)
            for k in [0, .35,.7,1]:rod('steel',(u,low+k*(high-low),front+k*(back-front)),(u,low+.88+k*(high-low),front+k*(back-front)),.046)
        for u in [u0,u1]:
            face('concrete',[(u,.15,front),(u,low,front),(u,high,back),(u,.15,back)])
        box('silver',u0,u1,front-.18,front+.10,low-.60,low-.18)
    box('concrete',u0,u1,-.4,.45,0,2.7)
    # A broad dark ribbon of suites divides both bowls in the Tilke photograph.
    face('glazing',[(u0,11.7,13.2),(u1,11.7,13.2),(u1,13.35,13.2),(u0,13.35,13.2)],[(0,1),(28,1),(28,.06),(0,.06)])
    for z,y in [(36,24.5),(47.0,11.2),(44,19.2)]:box('concrete',u0,u1,z-1,z+2.0,y-.48,y)
    for i,u in enumerate(np.linspace(u0+.7,u1-.7,27)):
        box('concrete',u-.43,u+.43,37,38.5,0,29.9)
        if i%2==0:
            rod('steel',(u,14,38.2),(u,29.8,44.5),.20)
        if i%3==1:
            # Stacked, switchback exterior stair flights beneath the cantilever.
            for floor in range(4):
                direction=(-1)**floor
                for k in range(15):
                    pos=u-.5 + direction*(k*.41-2.9)
                    box('steps',pos-.22,pos+.22,39.3+floor%2*2.2,41.35+floor%2*2.2,floor*2.9+k*.193-.13,floor*2.9+k*.193+.06)
            box('concrete',u-3.55,u+3.5,39,43.5,5.4,5.72)
    for wid in (1372574252,1372574253):
        ring=outline(wid);ribbon('red',ring,.15,29.75)
        for y in [3.9,9.6,15.3,21,26.7]:ribbon('red',np.mean(ring,axis=0)+(ring-np.mean(ring,axis=0))*1.008,y,y+.10)

def cap_with_holes(material, outer, holes,h,down=False):
    rings=[outer,*holes]; xy=np.vstack(rings);ends=np.cumsum([len(r) for r in rings],dtype='uint32')
    for ids in mapbox_earcut.triangulate_float64(xy,ends).reshape(-1,3):
        q=[(u,h(v),v) for u,v in xy[ids]]
        face(material,q[::-1] if down else q)

def canopy():
    u0,v0,u1,v1=extents(1371942058)
    ring=np.array([(u0,v0),(u1,v0),(u1,v1),(u0,v1)])
    # Openings and their coloured reveals are documented by the architect.
    # Their individual radii and positions are a deterministic photographic reconstruction.
    holes=[];rng=random.Random(148)
    for i in range(23):
        for j in range(3):
            if rng.random()<.18:continue
            x=u0+7.5+i*14.25+rng.uniform(-2.5,2.5);z=v0+7.4+j*15.7+rng.uniform(-2.6,2.6)
            r=rng.choice([.63,.92,1.24,1.6,1.95])
            ang=np.arange(18)*math.tau/18;holes.append(np.stack([x+np.cos(ang)*r,z+np.sin(ang)*r],axis=1))
    upper=lambda v:35-.063*(v-v0)
    lower=lambda v:upper(v)-.94
    cap_with_holes('silver',ring,holes,upper);cap_with_holes('soffit',ring,holes,lower,True)
    for i,(a,b) in enumerate(zip(ring,np.roll(ring,-1,axis=0))):
        face('silver',[(a[0],lower(a[1]),a[1]),(b[0],lower(b[1]),b[1]),(b[0],upper(b[1]),b[1]),(a[0],upper(a[1]),a[1])])
    for k,r in enumerate(holes):
        color=['red','gold','dark','gold'][k%4];o=np.mean(r,axis=0)
        for a,b in zip(r,np.roll(r,-1,axis=0)):
            c=o+(b-o)*1.15;d=o+(a-o)*1.15
            face(color,[(p[0],lower(p[1])-.018,p[1]) for p in (a,b,c,d)])
            face(color,[(a[0],lower(a[1]),a[1]),(b[0],lower(b[1]),b[1]),(b[0],upper(b[1]),b[1]),(a[0],upper(a[1]),a[1])])
    for i in range(23):
        u=i*(u1-u0)/22+u0
        box('steel',u-.27,u+.27,35.75,37.1,24.55,lower(36))
        if i%2==0:box('dark',u-.6,u+.6,v0+.78,v0+1.3,lower(v0)-.5,lower(v0)-.02)

def wing(bridge_id,tower_id):
    a,z0,b,z1=extents(bridge_id);cx=(a+b)/2
    # The aerofoil continues over the rear of the grandstand to the red piers.
    # This is the mapped 137–139 m span, including the landward segment.
    mid=(z0+z1)/2;span=(z1-z0)/2
    def skin(z):return .2+5.05*max(0,1-((z-mid)/span)**2)**.78
    ring=np.array([(z,29.75+skin(z)) for z in np.linspace(z0,z1,86)]+[(z,29.75-skin(z)) for z in np.linspace(z1,z0,86)])
    def eye(m,rx,ry,ex=0.65):
        th=np.linspace(0,math.tau,64,endpoint=False)
        return np.column_stack([m+rx*np.sign(np.cos(th))*abs(np.cos(th))**ex,29.75+ry*np.sign(np.sin(th))*abs(np.sin(th))**ex])
    # Main glazed lens and two tapering side vents pass through the silver frame.
    glazing=eye(mid,37.6,3.44,.62)
    windows=[glazing,eye(mid-45.8,5.8,1.29,.81),eye(mid+45.8,5.8,1.29,.81)]
    xy=np.vstack([ring,*windows]);ends=np.cumsum([len(p) for p in [ring,*windows]],dtype='uint32')
    faces=mapbox_earcut.triangulate_float64(xy,ends).reshape(-1,3)
    for u,inside in [(a,.24),(b,-.24)]:
        for ix in faces:face('silver',[(u,y,z) for z,y in xy[ix]])
        for win in windows:
            for (z,y),(zz,yy) in zip(win,np.roll(win,-1,axis=0)):
                face('dark',[(u,y,z),(u,yy,zz),(u+inside,yy,zz),(u+inside,y,z)])
        for i in range(32):
            z1_,y1=glazing[i];z2_,y2=glazing[i+1];lo1=59.5-y1;lo2=59.5-y2
            # First/last strips have a coincident pair where the lens closes.
            quad=[(u+inside,lo1,z1_),(u+inside,lo2,z2_),(u+inside,y2,z2_),(u+inside,y1,z1_)]
            uv=[(p[2]/17,(p[1]-26.3)/7.4) for p in quad]
            if i==0:
                face('glazing',[quad[j] for j in (0,1,2)],[uv[j] for j in (0,1,2)])
            elif i==31:
                face('glazing',[quad[j] for j in (0,1,3)],[uv[j] for j in (0,1,3)])
            else:
                face('glazing',quad,uv)
        for z in np.arange(mid-35.5,mid+35.5,2.8):
            half=3.44*(max(0,1-(abs(z-mid)/37.6)**(2/.62)))**(.62/2)
            face('steel',[(u+inside*.65,29.75-half,z),(u+inside*.65,29.75-half,z+.085),(u+inside*.65,29.75+half,z+.085),(u+inside*.65,29.75+half,z)])
        for z in np.arange(mid-29,mid+29,6.4):
            rod('worktop',(u+inside*.4,27.3,z),(u+inside*.4,32.15,z+4.1),.18,5)
    for (z,y),(zz,yy) in zip(ring,np.roll(ring,-1,axis=0)):
        face('silver' if y>29.75 else 'soffit',[(a,y,z),(b,y,z),(b,yy,zz),(a,yy,zz)])
    turret=outline(tower_id);centre=turret.mean(axis=0)
    for lo,hi,radius in [(.0,3.35,.92),(3.35,22.55,1),(22.55,29.75,.84)]:
        shaped=centre+(turret-centre)*radius
        ribbon('glazing',shaped,lo,hi,.40,(hi-lo)/8)
        for y in np.arange(lo+.42,hi,1.56):
            rim=centre+(shaped-centre)*1.011
            ribbon('steel',rim,y,y+.11)
        for i in range(0,len(shaped),2):
            x,z=shaped[i];rod('steel',(x,lo,z),(x,hi,z),.068,5)
        ribbon('silver',shaped,hi-.17,hi+.14)
        for q,r in zip(shaped,np.roll(shaped,-1,axis=0)):
            face('deck',[(centre[0],hi,centre[1]),(q[0],hi,q[1]),(r[0],hi,r[1])])
    rod('steel',(cx,34.7,mid),(cx,37.25,mid),.034,6)

def pits():
    a,v,b,w=extents(1371944279)
    # Concrete working level below a *set-back* continuous hospitality gallery.
    # Leave the open bays genuinely recessed and provide rear walls and floors.
    # The paddock elevation also has working bays and a glazed upper facade.
    box('pitGrey',a,b,v+.6,v+.95,.05,4.76)
    box('silver',a,b,v-1.85,v+.2,4.5,4.72)
    box('deck',a,b,v,w,.03,.15)
    box('concrete',a-.25,b+.25,v-.38,w+.7,4.76,5.48)
    box('pitGrey',a,b,v,w-2.8,11.56,12)
    box('soffit',a,b,v,w-.2,5.48,5.8)
    span=(b-a)/40
    for i in range(40):
        left=a+i*span;right=left+span
        box('pitGrey',left,left+.5,v,w,.13,4.79)
        opened=i%9 in (1,2)
        wall=w-(9.2 if opened else .55)
        box('rubber',left+.52,right-.07,wall-.11,wall,.16,4.57)
        if opened:
            box('concrete',left+.85,right-.35,wall+.1,w-.55,.17,.21)
            box('dark',left+.85,left+1.65,wall+.4,wall+2.7,.22,1.25)
        for y in np.arange(.5 if not opened else 3.5,4.58,.35):
            face('steel',[(left+.54,y,wall+.03),(right-.09,y,wall+.03),(right-.09,y+.032,wall+.03),(left+.54,y+.032,wall+.03)])
        box('lamp',left+1.7,right-.8,w-.65,w-.18,4.57,4.63)
        # Bay-number boards are an original, neutral wayfinding treatment.
        u=(i%10)*.1;vt=(i//10)*.25
        face('garage numbers',[(left+1.05,3.54,w+.02),(left+.48,3.54,w+.02),(left+.48,4.23,w+.02),(left+1.05,4.23,w+.02)],[(u,vt+.24),(u+.10,vt+.24),(u+.10,vt),(u,vt)])
        if i%3==1:box('red',left+.2,left+.42,w+.08,w+.39,.35,1.15)
        rear=v+.55
        if i%4==0:
            face('glazing',[(left+.85,.12,rear),(right-.58,.12,rear),(right-.58,3.8,rear),(left+.85,3.8,rear)],[(0,.94),(.55,.94),(.55,.08),(0,.08)])
            box('steel',left+3.56,left+3.65,rear-.04,rear,.12,3.8)
        else:
            face('deck',[(left+.75,.12,rear),(right-.28,.12,rear),(right-.28,3.9,rear),(left+.75,3.9,rear)])
            for ry in (.58,1.30,2.03,2.76,3.49):
                box('steel',left+.8,right-.35,rear-.05,rear,ry,ry+.044)
        if i%4==2:
            rod('silver',(left+.32,.08,v-.73),(left+.32,4.53,v-1.48),.14,8)
    box('pitGrey',b-.35,b,v,w,.05,4.78)
    for z in [v+.16,w-2.95]:
        face('glazing',[(a,5.6,z),(b,5.6,z),(b,11.56,z),(a,11.56,z)],[(0,1),(22,1),(22,0),(0,0)])
        for y in [6.0,8.45,10.95]:box('steel',a,b,z-.13,z+.13,y,y+.13)
        for x in np.arange(a+.5,b,4.05):box('steel',x,x+.10,z-.10,z+.10,5.62,11.6)
    for x in [a,b]:
        face('glazing',[(x,5.6,v),(x,5.6,w-2.95),(x,11.56,w-2.95),(x,11.56,v)],[(0,1),(2,1),(2,0),(0,0)])
    # Expansion joints across the pale roof terrace and service accesses.
    for x in np.arange(a+1.8,b,2.4):
        face('deck',[(x,12.02,v+.2),(x+.025,12.02,v+.2),(x+.025,12.02,w-3.0),(x,12.02,w-3.0)])
    for z in [v+5,v+12,w-7]:
        face('deck',[(a,12.022,z),(b,12.022,z),(b,12.022,z+.036),(a,12.022,z+.036)])
    for wid in range(1371944280,1371944286):
        ring=outline(wid);ribbon('glazing',ring,12,15.85,1.4,.65)
        xmin,zmin,xmax,zmax=extents(wid)
        box('silver',xmin-.14,xmax+.14,zmin-.14,zmax+.14,15.83,16)
        for y in [12.3,14.3]:ribbon('steel',ring,y,y+.08)
    for x in np.arange(a+3,b-3,4.8):
        rod('steel',(x,12,w-3.2),(x,13,w-3.2),.052,5)
    for y in [12.5,13.0]:box('steel',a,b,w-3.25,w-3.15,y,y+.065)
    c=(a+b)/2
    box('silver',c-16.6,c+16.6,w-3.70,w-3.38,12.07,15.24)
    face('pit legend',[(c-16.45,12.13,w-3.34),(c+16.45,12.13,w-3.34),(c+16.45,15.17,w-3.34),(c-16.45,15.17,w-3.34)],[(1,1),(0,1),(0,0),(1,0)])
    face('pit legend',[(c-16.45,12.13,w-3.73),(c+16.45,12.13,w-3.73),(c+16.45,15.17,w-3.73),(c-16.45,15.17,w-3.73)],[(0,1),(1,1),(1,0),(0,0)])
    # Pit wall stations are spaced along the concrete island, with overhead
    # equipment canopies facing the garages and solid track-facing backs.
    z=-28.5
    box('concrete',a-1,b+1,z-.31,z+.31,.02,1.02)
    for i in range(11):
        x=a+12+i*27.2
        box('dark',x,x+5.8,z-1.65,z-.30,.31,.48)
        box('dark',x,x+5.8,z-1.9,z+.06,2.1,2.26)
        for xx in [x+.12,x+5.66]:rod('steel',(xx,.45,z-.4),(xx,2.1,z-.4),.045,6)
        for j in range(3):box('worktop',x+.45+j*1.6,x+1.65+j*1.6,z-.62,z-.42,1.04,1.59)

def gantry():
    p=(TRACK['points'][0]-origin)@axis+TRACK['startFinishOffsetMetres']+5.4
    z=(TRACK['points'][0]-origin)@across
    for v in [z-10.4,z+12.9]:
        box('steel',p-.23,p+.23,v-.22,v+.22,0,8.18)
    for y in (7.23,8.18):rod('silver',(p,y,z-10.4),(p,y,z+12.9),.1,8)
    for v in np.arange(z-10.4,z+11.8,1.55):
        rod('steel',(p,7.27,v),(p,8.15,v+1.45),.065,6)
    for i in range(5):
        v=z-1.96+i*.8
        box('rubber',p-.36,p+.27,v-.28,v+.28,6.05,7.3)
        for y in [6.36,6.91]:
            rod('signal',(p-.38,y,v),(p-.41,y,v),.187,14)
            # Closed dull red lens with black bezel; start lights do not stay lit throughout a lap.
            lens=[(p-.411,y+.167*math.cos(j*math.tau/14),v+.167*math.sin(j*math.tau/14)) for j in range(14)]
            for j in range(1,len(lens)-1):face('signal',[lens[0],lens[j],lens[j+1]])

def write():
    # Each landmark is a selectable/cullable root; materials and textures are
    # shared across roots. Use the same little-endian GLB packer as the city.
    collected.append(mesh.batches)
    merged={}
    for idx,batches in enumerate(collected):
        for (mat,uv),record in batches.items():
            key=f'{idx}::{mat}';mesh.materials[key]=mesh.materials[mat]
            merged[key,uv]=record;primitive_groups.append(idx)
    mesh.batches=merged
    with tempfile.TemporaryDirectory() as scratch:
        path=Path(scratch)/'core.glb';mesh.write(path);raw=path.read_bytes()
    jsonend=20+struct.unpack_from('<I',raw,12)[0]
    d=json.loads(raw[20:jsonend]);base_count=len(pal)+4
    ps=d['meshes'][0]['primitives'];d['meshes']=[];d['nodes']=[]
    mat_ids={m['name']:i for i,m in enumerate(d['materials'][:base_count])}
    for i,g in enumerate(groups):
        primitives=[p for p,idx in zip(ps,primitive_groups) if idx==i]
        xyz=[d['accessors'][p['attributes']['POSITION']] for p in primitives]
        mn=np.min([s['min'] for s in xyz],axis=0);mx=np.max([s['max'] for s in xyz],axis=0)
        g.update(roots=[i],bounds=[round(float(v),3) for v in (mn[0]+SITE[0],mn[2]+SITE[1],mx[0]+SITE[0],mx[2]+SITE[1])],
                 triangles=sum(d['accessors'][p['indices']]['count']//3 for p in primitives))
        for p in primitives:p['material']=mat_ids[d['materials'][p['material']]['name']]
        d['meshes'].append({'name':g['name'],'primitives':primitives});d['nodes'].append({'name':g['name'],'mesh':i})
    d['materials']=d['materials'][:base_count]
    for m in d['materials']:m.pop('extras',None)
    d['scenes']=[{'nodes':list(range(len(groups)))}]
    header=json.dumps(d,ensure_ascii=False,separators=(',',':')).encode();header+=b' '*(-len(header)%4)
    glb=struct.pack('<4sII',b'glTF',2,20+len(header)+len(raw)-jsonend)+struct.pack('<I4s',len(header),b'JSON')+header+raw[jsonend:]
    (OUT/'grand-prix-core.glb').write_bytes(glb)
    manifest={'name':site['name'],'origin':SITE,'coordinateSystem':'GLB metres east/up/south relative to track.siteOrigin',
              'groups':groups,'sha256':hashlib.sha256(glb).hexdigest(),'groundLevel':GROUND,
              'sources':[
                {'title':'© OpenStreetMap contributors · 17 mapped main-straight building and roof outlines, ODbL','url':'https://www.openstreetmap.org/way/107371135'},
                {'title':'OSM · pit building and surveyed rooftop hospitality sections','url':'https://www.openstreetmap.org/way/156328694'},
                {'title':'Tilke Engineers & Architects · Shanghai circuit, architectural portfolio p.32 (section, lantern apertures, glass bridges)','url':'https://tilke.de/wp-content/uploads/2025/05/2025-Tilke-Portfolio-Architecture-LQ-1.pdf'},
                {'title':'Shanghai Municipal Administration of Culture and Tourism · race control tower, administration tower and twin red columns','url':'https://www.meet-in-shanghai.net/cn/tourist-attraction/shanghai-international-circuit-tourist-attraction-114342/'},
                {'title':'FIA · Chinese GP official media kit and circuit description','url':'https://www.fia.com/sites/default/files/media_kit_-_chinese_gp.pdf'},
                {'title':'Toyota Gazoo Racing WEC photograph · pit terrace, six roof pavilions, glazed cylinder and window structure','url':'https://formula1-data.com/media/20911'}],
              'accuracy':'Source footprint geometry, building-part elevations and circuit alignment are mapped. Roof apertures, seat blocks, cladding divisions, temporary screens, garage numbering and gantry equipment are visual reconstructions. This is an original reconstruction, not circuit CAD.'}
    (OUT/'grand-prix-core.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__':
    begin('sic-main-stand','A 看台 · 双层坐席、虹柱与灯笼天棚',[107371135,1371942058,1372574252,1372574253,1372574254])
    terrace();canopy()
    begin('sic-east-airbridge','东侧跨线建筑与管理塔',[1371942059,1371943623]);wing(1371942059,1371943623)
    begin('sic-west-airbridge','西侧跨线建筑与控制塔',[1371942060,1371943624]);wing(1371942060,1371943624)
    begin('sic-pit-building','维修工作楼与车库',[156328694,1371944279,*range(1371944280,1371944286)]);pits()
    begin('sic-start-gantry','发车信号灯架',[]);gantry()
    write()
