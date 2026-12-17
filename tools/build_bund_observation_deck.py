"""Reconstruct the west-bank floodwall crest, two plazas and their public approaches.

The adjacent JSON holds survey vertices, image references and positional uncertainty.
Uses the same game-space, metre-scale GLB writer as the neighbouring buildings.
"""
import io
import json
import math
from pathlib import Path
import struct
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw

from build_pudong_residences import ResidentialMesh
from bund_planting import ground_tile, spray_tile
from bund_bridge_approach import build_bridge_approach
from bund_lower_gardens import build_lower_gardens
from bund_memorial import build_memorial
from bund_timber_terrace import build_timber_terrace

ROOT = Path(__file__).resolve().parents[1]/'dist/assets/shanghai'
SURVEY = ROOT/'bund-observation-deck.json'
site = json.loads(SURVEY.read_bytes())
mesh = ResidentialMesh(site)
rng = np.random.default_rng(49012)
bank = np.asarray(site['bank'])
stations = np.r_[0, np.cumsum(np.linalg.norm(np.diff(bank,axis=0),axis=1))]
widths = np.asarray(site['widthProfile'])
length = stations[-1]
walk = {}
crest = site['crest']
garage = json.loads((ROOT.parents[2]/'src/bund-parking-layout.json').read_bytes())
garage_axis = np.array(garage['bankAxis'])/math.hypot(*garage['bankAxis'])


def png(image):
    out = io.BytesIO()
    image.save(out,format='PNG',optimize=True)
    return out.getvalue()


def stone_texture(joints):
    # Original granite, 3 m per repeat. The aligned flags continue through the grey bands.
    noise=np.random.default_rng(27102)
    size=384
    yy,xx=np.indices((size,size))
    grit=noise.normal(0,4.3,(size,size))
    crystals=noise.random((size,size))
    grit+=np.where(crystals<.036,-12,np.where(crystals>.963,8,0))
    if joints=='tread':
        # A continuous cut-stone nosing has joints across the flight, never along the nose.
        edge=xx%128
        grit+=np.where(edge==0,-32,np.where(edge==1,-8,0))
    elif joints:
        tones=noise.normal(0,2.5,(4,3))
        grit+=tones[yy//96,xx//128]
        edge=np.minimum(xx%128,yy%96)
        grit+=np.where(edge==0,-37,np.where(edge==1,-9,np.where(edge==2,3,0)))
    arr=np.clip(np.array((164,165,160))+grit[:,:,None],0,255).astype(np.uint8)
    return png(Image.fromarray(arr).quantize(colors=128))


def warning_texture():
    # Raised stainless studs sit directly in the same neutral granite as the approach.
    size=96
    yy,xx=np.indices((size,size))
    x=(xx+.5)/size-.5;y=(yy+.5)/size-.5
    r=np.hypot(x,y)
    grit=np.random.default_rng(231).normal(0,3.8,(size,size))
    relief=np.sqrt(np.maximum(0,1-(r/.21)**2))
    stud=124+relief*26+(-x-y)*105
    color=np.where(r<.21,stud,np.where(r<.233,112,161+grit))
    return png(Image.fromarray(np.uint8(np.clip(color,0,255)),mode='L'))


def flood_texture(damp):
    # A 12.8 × 4 m field: large facing blocks, cut joints, leaching in the
    # weather-exposed courses, rough aggregate and deposits at the lower datum.
    w,h=1024,320
    yy,xx=np.mgrid[:h,:w]
    row=(yy//53).astype(int)
    offsets=np.array([0,71,19,96,53,121,31])[row]
    joint=(xx+offsets)%170
    grain=rng.normal(0,5 if damp else 6,(h,w))
    broad=2.7*np.sin(xx/47+yy/39)+1.8*np.cos(xx/29-yy/67)
    variation=np.sin(np.floor((xx+offsets)/170)*12.37+row*7.33)*4.5
    flecks=np.where(grain>9,6,-.2)
    stain=np.zeros_like(grain)
    for x in rng.uniform(0,w,48):
        width=rng.uniform(1.4,6.0); intensity=rng.uniform(5,15)
        stain+=intensity*np.exp(-((xx-x)/width)**2)*(.3+.7*np.cos(.009*yy+rng.uniform(0,3))**2)
    seam=np.where((yy%53<=1)|(joint<=1),-25,np.where((yy%53==2)|(joint==2),8,0))
    base_color=np.array([99,104,91] if damp else [157,154,144])
    values=base_color+(grain+broad+variation+flecks-stain+seam)[:,:,None]
    return png(Image.fromarray(np.clip(values,0,255).astype(np.uint8)).quantize(colors=176))


def mat(name, color, kind=None, **opts):
    key=mesh.material(name,color,**opts)
    if kind:walk[key]=kind
    return key


flagstone=stone_texture(True)
dressed=stone_texture(False)
# The source photograph is already sunlit. Calibrating the diffuse reflectance
# in the game's daylight keeps the horizontal flags near sRGB 178,178,174.
tile=mat('滨江浅灰花岗石 · 对缝板','#a1a3a4','paving',texture=flagstone,rough=.86)
courses=mat('滨江横向深灰石带','#777b7c','paving',texture=flagstone,rough=.84)
step=mat('花岗岩踏步磨面','#767a78','paving',rough=.84)
stair_stone=stone_texture('tread')
step_top=mat('荔枝面灰花岗石梯面','#9a9c9b','paving',texture=stair_stone,rough=.85)
step_face=mat('花岗石踢面','#858988','paving',texture=stair_stone,rough=.77)
nosing=mat('踏步边缘双道防滑槽','#535754','paving',rough=.85)
granite=mat('观景护栏芝麻灰花岗石','#9a9d9c','barrier',texture=dressed,rough=.81)
quay_facing=mat('背水面 · 灰花岗石分块饰面','#bdc0c3','barrier',texture=flagstone,rough=.82)
quay_plinth=mat('背水面 · 深灰石脚','#979b9d','barrier',texture=dressed,rough=.85)
shadow=mat('挑台下缘凹缝','#626663',rough=.83)
flood=mat('防汛墙石材','#dbd8cc','barrier',texture=flood_texture(False))
wet=mat('潮痕与石缝','#b9bcb0',rough=.46,texture=flood_texture(True))
metal=mat('深色镀锌栏杆','#3b3d3c','barrier',metal=.28,rough=.40)
rods=mat('观景护栏六道横杆','#484a48',metal=.28,rough=.43)
steel=mat('拉丝不锈钢楼梯扶手','#c0c2c0','barrier',metal=.28,rough=.30)
glass=mat('外滩灯乳白色罩','#e4e2d6',rough=.52,emissive='#ffdeb1')
lantern=mat('外滩灯石墨色灯杆与灯帽','#42433f',metal=.28,rough=.46)
floral=mat('冬季花墙 · 角堇与三色堇','#ffffff','barrier',texture=ground_tile('viola'))
foliage=mat('修剪绿篱 · 深橄榄绿','#ffffff','barrier',texture=ground_tile('hedge'))
silverleaf=mat('花墙草本 · 灰绿叶丛','#ffffff','barrier',texture=ground_tile('silver'))
gravel=mat('陈毅广场树池 · 浅色砾石','#ffffff','barrier',texture=ground_tile('gravel'))
bark=mat('小乔木枝干 · 灰褐','#777367')
leaf=mat('树冠细枝和披针叶','#ffffff',texture=spray_tile())
spikes=mat('金鱼草 · 鲑粉至玫瑰红花序','#ffffff',texture=spray_tile(spikes=True))
for cutout in (leaf,spikes):
    mesh.materials[cutout].update(alphaMode='MASK',alphaCutoff=.43)
frame=mat('花墙压顶、竖肋与树池 · 棕褐烤漆','#5b4440',metal=.22,rough=.55)
ribbon=mat('花墙黄铜色曲线','#ad9e74',metal=.26,rough=.48)
ceramic=mat('白玉兰花瓣 · 暖象牙白','#dfd9c5',rough=.54)
blush=mat('白玉兰花萼 · 胭脂粉','#c7a4a1',rough=.60)
fan_rim=mat('风扇防护圈与灰石护脚','#969794',metal=.2,rough=.54)
fan_cover=mat('风扇浅弧形半透明防护罩','#bac8c4',metal=.06,rough=.24)
mesh.materials[fan_cover]['alphaMode']='BLEND'
mesh.materials[fan_cover]['pbrMetallicRoughness']['baseColorFactor'][3]=.22
base=mat('挡墙与座凳基座','#9d9a90','barrier')
bulb=mat('地埋洗墙灯','#cebf9b',emissive='#ffd6a4')
apron=mat('广场浅灰混拼','#9d9e9d','paving',texture=flagstone)
dark=mat('排水沟铸铁盖','#555650')
inlays=mat('楼梯上下口提示钉','#999b99',texture=warning_texture(),rough=.74)
textured=[tile,courses,apron]
# The deck has a separate fascia and soffit. A two-sided top plane paints
# its own shadow-map texels in stripes in the runner's near-field sunlight.
for top_material in (*textured,step_top,nosing):
    mesh.materials[top_material]['doubleSided']=False


def at(s,u,y):
    k=max(0,min(len(bank)-2,int(np.searchsorted(stations,s,side='right')-1)))
    t=(s-stations[k])/(stations[k+1]-stations[k]); q=bank[k]+t*(bank[k+1]-bank[k])
    # Averaged corner bearings give continuously joined offsets at every OSM vertex.
    def tangent(j):
        f=bank[min(len(bank)-1,j+1)]-bank[max(0,j-1)]
        return f/np.linalg.norm(f)
    f=(1-t)*tangent(k)+t*tangent(k+1);f/=np.linalg.norm(f)
    return (q[0]-u*f[1],y,q[1]+u*f[0])


def s_at(z):return float(np.interp(z,bank[:,1],stations))
def width(s):return float(np.interp(at(s,0,0)[2],widths[:,0],widths[:,1]))
def h(s):
    z = np.interp(s,stations,bank[:,1])
    return float(np.interp(z,[crest['southStartZ'],crest['southEndZ']],[crest['mainLevel'],crest['southLevel']]))


def garage_end(v):
    # Cut precisely where the landward wall meets the surveyed parking facade.
    low,high=s_at(-1100),s_at(-995)
    for _ in range(30):
        mid=(low+high)/2
        x,_,z=at(mid,width(mid),0)
        if np.dot([x-garage['origin'][0],z-garage['origin'][1]],garage_axis) > v:low=mid
        else:high=mid
    return (low+high)/2


garage_span=(garage_end(garage['room'][3]+.32),garage_end(garage['room'][1]-.32))


def landward_wall(a,b,w0,w1,y0,y1):
    breaks=[a,*[s for s in garage_span if a<s<b],b]
    for start,end in zip(breaks,breaks[1:]):
        over_garage=garage_span[0] < (start+end)/2 < garage_span[1]
        bottom=garage['soffit']+.12 if over_garage else .51
        u0,u1=w0 if start==a else width(start),w1 if end==b else width(end)
        t0,t1=y0 if start==a else h(start),y1 if end==b else h(end)
        def face(material,lo0,lo1,hi0,hi1):
            corners=[(start,u0,lo0),(end,u1,lo1),(end,u1,hi1),(start,u0,hi0)]
            quad(material,corners,[(s/3.54,(y-.51)/2.08) for s,_,y in corners])
        if over_garage:
            face(quay_facing,bottom,bottom,t0,t1)
        else:
            foot0,foot1=min(bottom+.22,t0-.12),min(bottom+.22,t1-.12)
            face(quay_plinth,bottom,bottom,foot0,foot1)
            face(quay_facing,foot0,foot1,t0-.11,t1-.11)
            face(quay_plinth,t0-.11,t1-.11,t0,t1)


# Fig. 3 of Shi Yuqing's survey gives 21 m per standard box and a 1.50 m
# projection on a 4.85 m radius. The middle and southern plazas break that rhythm.
BOX_LENGTH=21.0
BAY_RADIUS=4.85
BAY_DEPTH=1.50
BAY_HALF=math.sqrt(2*BAY_RADIUS*BAY_DEPTH-BAY_DEPTH**2)
# Chainage from the surveyed northern shore vertex. The blank runs beside the
# landing, monument and signal station have a straight river edge in the aerial.
s_reference=s_at(-1973.06)
bay_centres=np.asarray([s_reference+s for s in (
    110.3,124.3,*(145.5+j*BOX_LENGTH for j in range(5)),312.3,329.2,
    *(411.7+j*BOX_LENGTH for j in range(11)),640.4,
    *(658.2+j*BOX_LENGTH for j in range(12)),911.0,935.6,
) if s_reference+s<length-BAY_HALF])
public_stairs={
    '陈毅广场东南大阶梯':(-1606.4,6.2,.53,17,8.4,2.3,8),
    '北侧花墙步道':(-1715.2,8.6,.53,17,9.5,1.8,9),
    '金融广场北端踏步':(-1393.5,6.4,.53,16,8.8,1.75,8),
}
circle_angles=np.linspace(-math.asin(BAY_HALF/BAY_RADIUS),math.asin(BAY_HALF/BAY_RADIUS),9)
shore_sections={0.,length,*stations,*[s+BAY_RADIUS*math.sin(a) for s in bay_centres for a in circle_angles],
                s_at(crest['southStartZ']),s_at(crest['southEndZ'])}
band_phase=s_reference+12.


def band_width(k):return .319 if k%2==0 else .195


def deck_sections():
    sections={*shore_sections,*np.arange(0,length,2.5),*[s_at(z) for z,_ in widths]}
    for z,span,*_ in public_stairs.values():
        sections.update(s_at(z)+d for d in (-span/2,0,span/2))
    for k in range(math.floor(-band_phase/5.25),math.ceil((length-band_phase)/5.25)+1):
        c=band_phase+k*5.25
        sections.update((c-band_width(k),c+band_width(k)))
    return sorted(s for s in sections if 0<=s<=length)


floor_sections=deck_sections()


def bay(s):
    i=int(np.searchsorted(bay_centres,s))
    d=min((abs(s-c) for c in bay_centres[max(0,i-1):i+1]),default=BAY_RADIUS)
    if d>=BAY_HALF:return 0.0
    return math.sqrt(BAY_RADIUS**2-d**2)-(BAY_RADIUS-BAY_DEPTH)


def quad(material,coords,uv=None):
    mesh.quad(material,*(at(*p) for p in coords),uv=uv)


def strip(material,s0,s1,a,b,c,d,y0,y1):
    ends=[(s0,a,y0),(s1,b,y1),(s1,d,y1),(s0,c,y0)]
    if material in textured:ends.reverse()
    uv=[(u/3,s/3) for s,u,_ in ends] if material in textured else None
    quad(material,ends,uv)


def side(material,s0,s1,u0,u1,base0,base1,top0,top1):
    quad(material,[(s0,u0,base0),(s1,u1,base1),(s1,u1,top1),(s0,u0,top0)])


def box(material,s,u,y,wide,depth,height):
    p=[at(s+v,u+w,y) for v,w in [(-depth/2,-wide/2),(depth/2,-wide/2),(depth/2,wide/2),(-depth/2,wide/2)]]
    ring=[(x,z) for x,_,z in p]
    mesh.prism(material,ring,y,y+height)


def lathe(material,center,sections,edges=8):
    x,y,z=center
    rings=[[(x+r*math.cos(i*2*math.pi/edges),y+height,z+r*math.sin(i*2*math.pi/edges)) for i in range(edges)] for height,r in sections]
    for a,b in zip(rings,rings[1:]):
        for i in range(edges):mesh.quad(material,a[i-1],a[i],b[i],b[i-1])
    mesh.cap(material,[(a,c) for a,_,c in rings[-1]],y+sections[-1][0])


def beam(material,p,q,r,sides=4):
    a,b=np.array(p),np.array(q)
    t=b-a;t/=np.linalg.norm(t);v=np.cross(t,[0,1,0] if abs(t[1])<.96 else [1,0,0]);v/=np.linalg.norm(v)
    w=np.cross(t,v)
    points=[(v*math.cos(i*2*math.pi/sides)+w*math.sin(i*2*math.pi/sides))*r for i in range(sides)]
    for i in range(sides):mesh.quad(material,a+points[i-1],a+points[i],b+points[i],b+points[i-1])


def stone_walls(s0,s1,u0,u1,bottom0,bottom1,t0,t1):
    p=[(s0,u0,bottom0),(s1,u1,bottom1),(s1,u1,t1),(s0,u0,t0)]
    quad(flood,p,[(s/12.8,1-y/4) for s,_,y in p])


def stone_face(material,points):
    # Choose the two axes of the local face, so grain keeps its scale on the sloping piers.
    a,b,c=np.asarray(points[:3])
    normal=np.abs(np.cross(b-a,c-a))
    axes=[i for i in range(3) if i!=np.argmax(normal)]
    uv=[(p[axes[0]]/3,p[axes[1]]/3) for p in points]
    if len(points)==3:mesh.triangle(material,*(at(*p) for p in points),uv=uv)
    else:quad(material,points,uv)


def round_rail(material,points,radius,sides):
    # Shared rings keep thin rods smooth around the curved bays without a separate
    # cylinder and two coincident end caps at each survey vertex.
    p=np.asarray(points)
    tangents=np.gradient(p,axis=0)
    tangents/=np.linalg.norm(tangents,axis=1)[:,None]
    right=np.cross(tangents,(0.,1.,0.))
    valid=np.flatnonzero(np.linalg.norm(right,axis=1)>.015)
    for i in np.flatnonzero(np.linalg.norm(right,axis=1)<=.015):
        right[i]=right[valid[np.argmin(abs(i-valid))]]
    right/=np.linalg.norm(right,axis=1)[:,None]
    up=np.cross(tangents,right)
    angles=np.arange(sides)*math.tau/sides
    normals=right[:,None,:]*np.cos(angles)[None,:,None]+up[:,None,:]*np.sin(angles)[None,:,None]
    positions=p[:,None,:]+normals*radius-np.asarray((mesh.origin[0],0,mesh.origin[1]))
    vertex_data=np.concatenate((np.round(positions,3),np.round(normals,5)),axis=2)
    _,verts,faces=mesh.batches[material,False]
    start=len(verts)
    verts.extend(map(tuple,vertex_data.reshape(-1,6).tolist()))
    for ring in range(len(p)-1):
        first=start+ring*sides
        for i in range(sides):
            j=(i+1)%sides
            faces.extend((first+i,first+j,first+i+sides,first+j,first+j+sides,first+i+sides))


def pier(s):
    # The stone cheek follows the lean of the metal posts, with a dressed cap at the top.
    y=h(s);u=-bay(s)
    profile=[(.005,0),(.005,.21),(.35,1.055),(.38,1.10),(.82,1.10),(.84,1.075),(.84,0)]
    a=s-.32;b=s+.32
    for (v,z),(v1,z1) in zip(profile,profile[1:]):
        stone_face(granite,[(a,u+v,y+z),(b,u+v,y+z),(b,u+v1,y+z1),(a,u+v1,y+z1)])
    for t in (a,b):
        def vertex(i):
            v,z=profile[i];return (t,u+v,y+z)
        for i in range(1,len(profile)-1):
            points=[vertex(0),vertex(i),vertex(i+1)]
            mesh.triangle(granite,*(at(*p) for p in points),uv=[(p[1]/3,p[2]/3) for p in points])


def lamp(s,u):
    y=h(s);p=at(s,u,y)
    lathe(lantern,p,[(1.10,.130),(1.145,.130),(1.205,.093),(3.81,.072),
                     (3.94,.085),(4.055,.130)],8)
    lathe(glass,p,[(4.046,.116),(4.29,.151),(4.58,.183),(4.70,.184)],10)
    lathe(lantern,p,[(4.685,.213),(4.714,.230),(4.766,.207),(4.827,.147),(4.858,.068),(4.865,.012)],12)
    for angle in (0,math.pi/2,math.pi,3*math.pi/2):
        dx,dz=math.cos(angle),math.sin(angle)
        beam(lantern,(p[0]+.117*dx,y+4.048,p[2]+.117*dz),
             (p[0]+.184*dx,y+4.690,p[2]+.184*dz),.010)


def plant_card(material,root,direction,wide,height,lean=0):
    x,y,z=root;dx,dz=math.cos(direction),math.sin(direction)
    lx,lz=-dz*lean,dx*lean
    mesh.quad(material,(x-dx*wide/2,y,z-dz*wide/2),(x+dx*wide/2,y,z+dz*wide/2),
              (x+dx*wide/2+lx,y+height,z+dz*wide/2+lz),
              (x-dx*wide/2+lx,y+height,z-dz*wide/2+lz),uv=[(0,1),(1,1),(1,0),(0,0)])


def treetop(s,u,y):
    # Narrow, exposed forked trunks and individual shoots silhouetted against the sky.
    x,_,z=at(s,u,y);phase=(s*.719)%math.tau;scale=.94+.13*math.sin(s*1.42)
    for j in range(4):
        phi=phase+j*math.tau/4+.21*math.sin(s*.89+j);dx,dz=math.cos(phi)*scale,math.sin(phi)*scale
        rise=scale*(1+.19*math.sin(phi*3+s))
        root=(x+.10*dx,y,z+.10*dz)
        joint=(x+.21*dx-.035*dz,y+.59*rise,z+.21*dz+.035*dx)
        crotch=(x+.43*dx,y+1.13*rise,z+.43*dz)
        beam(bark,root,joint,.039*scale,4);beam(bark,joint,crotch,.028*scale,4)
        for sign in (-1,1):
            tip=(crotch[0]+dx*.20-dz*sign*.22,crotch[1]+(.37+.11*sign)*rise,crotch[2]+dz*.20+dx*sign*.22)
            beam(bark,crotch,tip,.016*scale,3)
            plant_card(leaf,(tip[0]-.10*dx,tip[1]-.20*scale,tip[2]-.10*dz),phi+sign*.77,
                       (.83+.15*sign)*scale,(.98+.16*math.sin(phi))*rise,sign*.20)
        plant_card(leaf,(crotch[0],crotch[1]-.16*rise,crotch[2]),phi+1.53,.80*scale,1.05*rise,-.13)


def shrub(s,u,y,along,across,height,material):
    # A clipped mound has a rounded shoulder, and individual leaves keep their world scale.
    tiers=[]
    for elevation,radius in ((0,.96),(.36,1),(.72,.84),(.94,.51),(1,.17)):
        ring=[]
        for j in range(9):
            phi=j*math.tau/9+s*.031;irregular=1+.055*math.sin(j*3.2+s)
            ring.append((s+math.cos(phi)*along*radius*irregular,u+math.sin(phi)*across*radius*irregular,y+height*elevation))
        tiers.append(ring)
    for lower,upper in zip(tiers,tiers[1:]):
        for j in range(len(lower)):
            points=[lower[j-1],lower[j],upper[j],upper[j-1]]
            quad(material,points,[(ss/1.29,uu/1.29-yy*.65) for ss,uu,yy in points])
    top=tiers[-1]
    for j in range(1,len(top)-1):
        points=(top[0],top[j],top[j+1]);mesh.triangle(material,*(at(*p) for p in points),uv=[(ss/1.29,uu/1.29-yy*.65) for ss,uu,yy in points])


def railing_post(s,edge=0,inland=1):
    # Two steel cheeks lean across the width of the parapet. Their feet are
    # close to the river, while the common top rail is within reach of a walker.
    y=h(s)
    profile=[(.115,.215),(.205,.215),(.505,.997),(.423,.997)]
    for offset in (-.029,.029):
        a=s+offset-.009;b=s+offset+.009
        for t in (a,b):
            quad(metal,[(t,edge+inland*u,y+z) for u,z in profile])
        for i in (1,3):
            u,z=profile[i];v,w=profile[(i+1)%4]
            quad(metal,[(a,edge+inland*u,y+z),(b,edge+inland*u,y+z),
                        (b,edge+inland*v,y+w),(a,edge+inland*v,y+w)])
    box(metal,s,edge+inland*.167,y+.208,.183,.138,.019)


def quay_railing(nodes,edge_at,inland=1):
    # Six slim tubes beneath a substantially larger tubular handrail in the
    # district's 2025 close-up. Stand-offs follow the inclined steel support.
    data=[(s,edge_at(s),h(s)) for s in nodes]
    cross=[(.008,-.006),(.008,.18),(.028,.216),(.296,.216),(.316,.192),(.316,-.006)]
    for (s,u,y),(t,v,z) in zip(data,data[1:]):
        for (x,low),(x1,high) in zip(cross,cross[1:]):
            stone_face(granite,[(s,u+inland*x,y+low),(t,v+inland*x,z+low),
                                (t,v+inland*x1,z+high),(s,u+inland*x1,y+high)])
    for height in (.307,.440,.573,.706,.839,.957,1.032):
        handrail=height==1.032
        offset=.15+(height-.216)*.385
        round_rail(metal if handrail else rods,
                   [at(s,u+inland*offset,y+height) for s,u,y in data],
                   .069 if handrail else .016,10 if handrail else 5)


def build_deck():
    # The stone inlays and stair heads use the same vertices as the adjacent deck.
    for a,b in zip(floor_sections,floor_sections[1:]):
        w0,w1=width(a),width(b); y0,y1=h(a),h(b)
        e0,e1=-bay(a),-bay(b)
        middle=(a+b)/2
        k=round((middle-band_phase)/5.25)
        in_band=abs(middle-band_phase-k*5.25)<band_width(k)
        strip(courses if in_band else tile,a,b,e0,e1,w0,w1,y0,y1)
        stone_walls(a,b,0,0,-.3,-.3,y0-.20,y1-.20)
        stone_walls(a,b,e0,e1,y0-.20,y1-.20,y0,y1)
        if abs(e0)+abs(e1)>.01:
            def lip(s,e,y):
                # Recessed drip groove and a sloping underside at the rounded projection.
                f=min(1,-e/.35)
                return [(s,e,y-.20),(s,e+f*.056,y-.25),(s,e+f*.056,y-.31),
                        (s,e+f*.016,y-.335),(s,e+f*.016,y-.415),(s,0,y-.415+.13*e)]
            left,right=lip(a,e0,y0),lip(b,e1,y1)
            for i,material in enumerate((step,shadow,shadow,step,base)):
                quad(material,[left[i],right[i],right[i+1],left[i+1]])
        def highwater(s):
            return .46+.15*math.sin(s*.042)+.08*math.cos(s*.17)+.035*math.sin(s*1.32)
        p=[(a,-.018,-.29),(b,-.018,-.29),(b,-.018,highwater(b)),(a,-.018,highwater(a))]
        quad(wet,p,[(s/9.1,1-y/4) for s,_,y in p])
        landward_wall(a,b,w0,w1,y0,y1)
    # Straight panels need few mesh rings. Include crest grade breaks and keep
    # all nine rings of each circular bay, even when a survey vertex is nearby.
    rail_nodes=sorted({round(s,3) for s in shore_sections if 0<=s<=length})
    quay_railing(rail_nodes,lambda s:-bay(s))
    piers=[]
    for nominal in np.arange(s_reference+15.8,length-.9,BOX_LENGTH):
        nearest=min(bay_centres,key=lambda c:abs((c+BAY_HALF+.32)-nominal),default=None)
        s=nearest+BAY_HALF+.32 if nearest is not None and abs(nearest+BAY_HALF+.32-nominal)<7 else nominal
        if piers and s-piers[-1]<10:continue
        piers.append(s)
        pier(s);lamp(s,.58-bay(s))
    for s in np.arange(.50,length-.4,2.10):
        if all(abs(s-p)>.42 for p in piers):railing_post(s,-bay(s))
    # Land-side parapets flank the planted garden and the park. At the stair
    # mouths, accessible ramps and plaza approaches their rail terminates.
    for z0,z1 in ((-1899,-1862),(-1688,-1620),(-1539,-1498)):
        start,end=s_at(z0),s_at(z1)
        nodes=sorted({start,end,*[v for v in stations if start<v<end],*np.arange(start+4,end,4)})
        quay_railing(nodes,width,-1)
        for s in np.arange(start+.12,end,2.10):railing_post(s,width(s),-1)

def magnolia(s,u,y,r,tilt,bud=False):
    # A bud is a narrow folded cup. An open ceramic magnolia has a projecting
    # midrib on each petal, with blush at the calyx and ivory at the tips.
    root=at(s,u,y);n=3 if bud else 6
    for i in range(n):
        phi=tilt+i*math.tau/n+.075*math.sin(i*3.2+tilt)
        dx,dy=math.cos(phi),math.sin(phi)
        if bud:dx,dy=dx*.32+.20,dy*.32+.77
        def petal(length,breadth,rise):
            return at(s+r*(dx*length-dy*breadth),u+r*rise,y+r*(dy*length+dx*breadth))
        half=.27 if bud else .37
        lower=[petal(.33,k*half*.52,.13) for k in (-1,1)]
        shoulder=[petal(.68,k*half,.24) for k in (-1,1)]
        lip=[petal(.89,k*half*.70,.26) for k in (-1,1)]
        tip=petal(.98,0,.30);ridge=petal(.64,.035,.34)
        mesh.triangle(blush,root,*lower)
        mesh.quad(ceramic,lower[0],shoulder[0],ridge,lower[1]);mesh.triangle(ceramic,ridge,shoulder[1],lower[1])
        mesh.quad(ceramic,shoulder[0],lip[0],tip,ridge);mesh.quad(ceramic,ridge,tip,lip[1],shoulder[1])


def fan_dome(s,u,y,tilt):
    radius=.246;tip=at(s,u+.138,y)
    def point(phi,r,forward):
        return at(s+r*math.cos(phi),u+forward,y+r*math.sin(phi))
    count=18
    for i in range(count):
        a,b=math.tau*i/count,math.tau*(i+1)/count
        mesh.quad(fan_rim,point(a,radius,0),point(b,radius,0),point(b,radius-.012,.012),point(a,radius-.012,.012))
        inner_a,inner_b=point(a,radius*.69,.097),point(b,radius*.69,.097)
        mesh.quad(fan_cover,point(a,radius-.012,.013),point(b,radius-.012,.013),inner_b,inner_a)
        mesh.triangle(fan_cover,inner_a,inner_b,tip)
    # The dark blade and hub remain visible through the shallow, unlit cover.
    blade=[(-.85,-.04),(-.83,.09),(.82,.05),(.88,-.06)]
    coords=[]
    for a,b in blade:
        coords.append(at(s+radius*(a*math.cos(tilt)-b*math.sin(tilt)),u+.035,
                         y+radius*(a*math.sin(tilt)+b*math.cos(tilt))))
    mesh.quad(lantern,*coords)


def flowerwall(z0,z1,level,section):
    start,end=s_at(z0),s_at(z1)
    finance=section=='finance'
    # The Finance wall is reported at 166 m. Keep its south end clear of the ramp.
    # Chen Yi's 190 m² of display fill about 60 m between the statue and the stair.
    if finance:start=end-166.0
    display_start=max(start,end-60.0) if section=='chen' else start
    plaza_north,plaza_south=s_at(-1388),s_at(-1218)
    def ground(s):
        if not finance:return level
        return .545+.74*min(1,max(0,(s-plaza_north)/15),max(0,(plaza_south-s)/13))
    top=4.585 if finance else 4.095
    def boundary(s):
        station=s-display_start
        curve=.06*math.sin(.31*station+.45)+.04*math.cos(.53*station-.2)
        return (0,.20+curve,.42-.064*math.sin(.26*station+.6),.68+curve*.9,1)
    def point(s,f,extra=0):
        y0=ground(s)+.19
        return (s,width(s)+.73-.29*f+extra,y0+(top-y0)*f)
    def stone_skirt(a,b):
        points=[(a,width(a)+.93,ground(a)+.009),(b,width(b)+.93,ground(b)+.009),
                (b,width(b)+.73,ground(b)+.20),(a,width(a)+.73,ground(a)+.20)]
        quad(fan_rim,points)
    def crest(a,b,cap_height):
        ua,ub=width(a),width(b)
        quad(foliage,[(a,ua+.45,cap_height),(b,ub+.45,cap_height),(b,ub-.73,cap_height),(a,ua-.73,cap_height)],
             [(a/1.3,0),(b/1.3,0),(b/1.3,1),(a/1.3,1)])
        side(base,a,b,ua-.73,ub-.73,h(a),h(b),cap_height,cap_height)
    # Evergreen coping continues beside the plaza. Keep the second bay and the
    # northern shoulder unornamented as in the street view of the Chen Yi stair.
    if section=='border' or start<display_start:
        limit=end if section=='border' else display_start
        for a in np.arange(start,limit,1.65):
            b=min(limit,a+1.65);crest(a,b,4.095)
            ya=3.7+.13*math.sin(a*.72)+.09*math.cos(a*1.1)
            yb=3.7+.13*math.sin(b*.72)+.09*math.cos(b*1.1)
            p=[(a,width(a)+.025,ya),(b,width(b)+.025,yb),(b,width(b)+.45,4.095),(a,width(a)+.45,4.095)]
            quad(foliage,p,[(s/1.25,1-y) for s,_,y in p])
        if section=='border':return
    # The real curves cross several individual planting bays. Their physical relief
    # survives the long view; leaf scale remains constant as the face changes height.
    plants=(foliage,floral,silverleaf,foliage)
    for a in np.arange(display_start,end,.97):
        b=min(end,a+.97);fa,fb=boundary(a),boundary(b)
        for i,plant in enumerate(plants):
            mid_a=(fa[i]+fa[i+1])/2;mid_b=(fb[i]+fb[i+1])/2
            outer_a=.042+.012*math.sin(a*1.2+i*1.8);outer_b=.042+.012*math.sin(b*1.2+i*1.8)
            for aa,bb,ac,bc,la,lb,ha,hb in ((fa[i],fb[i],mid_a,mid_b,0,0,outer_a,outer_b),
                                              (mid_a,mid_b,fa[i+1],fb[i+1],outer_a,outer_b,0,0)):
                coords=[point(a,aa,la),point(b,bb,lb),point(b,bc,hb),point(a,ac,ha)]
                quad(plant,coords,[(s/.92,-y/.92) for s,_,y in coords])
        for i in range(1,4):
            p=[point(a,fa[i]-.004,.058),point(b,fb[i]-.004,.058),point(b,fb[i]+.004,.058),point(a,fa[i]+.004,.058)]
            quad(ribbon,p)
        crest(a,b,top-.006)
        ua,ub=width(a),width(b)
        side(frame,a,b,ua+.47,ub+.47,top-.065,top-.065,top+.026,top+.026)
        strip(frame,a,b,ua+.47,ub+.47,ua+.29,ub+.29,top+.026,top+.026)
        stone_skirt(a,b)
        if section=='chen':
            # Low rust-coloured trough beside the Chen Yi panels has pale mineral mulch.
            outer=1.30+.12*math.sin((a-display_start)*.20)
            next_outer=1.30+.12*math.sin((b-display_start)*.20)
            side(frame,a,b,ua+outer,ub+next_outer,level,level,level+.165,level+.165)
            p=[(a,ua+.73,level+.16),(b,ub+.73,level+.16),(b,ub+next_outer,level+.16),(a,ua+outer,level+.16)]
            quad(gravel,p,[(s/1.05,u/1.05) for s,u,_ in p])
    panels=max(1,round((end-display_start)/13.0))
    for index,s in enumerate(np.linspace(display_start+.10,end-.10,panels+1)):
        for j in range(5):
            a=s+(j-2)*.069-.022;b=a+.044
            quad(frame,[point(a,0,.075),point(b,0,.075),point(b,1,.075),point(a,1,.075)])
        for sign in (-1,1):
            if (index==0 and sign<0) or (index==panels and sign>0):continue
            lift=.09*math.sin(index*1.46+sign)
            locations=((.34,.72+lift),(.94,.70+lift),(1.46,.75+lift*.7),(2.07,.81+lift*.5))
            branch=[point(s+sign*dist,f,.09) for dist,f in ((.11,.64+lift*.73),*locations)]
            for p,q in zip(branch,branch[1:]):beam(frame,at(*p),at(*q),.023,3)
            for j,(distance,f) in enumerate(locations):
                fs=s+sign*distance;offset=(.075 if j%2==0 else -.066)
                p=point(fs,f,.09);q=point(fs+sign*.08,f+offset,.10)
                beam(frame,at(*p),at(*q),.012,3)
                magnolia(*q,.195 if j==0 else .165 if j==1 else .13,sign*.57+j,bud=j>1)
    for index,s in enumerate(np.arange(display_start+1.6,end-.8,3.22)):
        f=(.33,.50,.73,.46)[index%4]+.038*math.sin(s*.5)
        _,u,y=point(s,f,.095);fan_dome(s,u,y,.61*math.sin(index*1.7))
        # Grilles sit flush in the paving and catch light only through their lens.
        lens_u=width(s)+(1.29 if finance else 1.53);floor=ground(s)
        box(lantern,s,lens_u,floor+.002,.17,.21,.008)
        box(bulb,s,lens_u,floor+.011,.106,.144,.004)
    for i,s in enumerate(np.arange(display_start+2.6,end-1,4.6 if finance else 6.2)):
        if finance:treetop(s,width(s)-.27,top-.006)
        elif i%2==0:
            shrub(s,width(s)+1.02,level+.16,.42,.21,.24,foliage)


def stairs(z,span,bottom,risers,run,landing,mid,upper_offset=0,top=None):
    s=s_at(z);w=width(s)+upper_offset;top=h(s) if top is None else top
    tread=(run-landing)/(risers-1)
    rise=(top-bottom)/risers
    front=w+run
    a=s-span/2;b=s+span/2
    junction=[u for u in floor_sections if a<=u<=b]
    levels=[]
    for j in range(risers):
        y=bottom+rise*(j+1)
        back=front-(landing if j+1==mid else tread)
        # A shallow dressed bevel is a continuous foot surface right to the riser.
        stone_face(step_face,[(a,front,y-rise),(b,front,y-rise),(b,front,y-.008),(a,front,y-.008)])
        stone_face(step_top,[(a,front,y-.008),(b,front,y-.008),(b,front-.014,y),(a,front-.014,y)])
        # These two inset grooves share the tread perimeter instead of floating on top.
        cuts=(front-.014,front-.039,front-.047,front-.072,front-.080,back)
        for k,(near,far) in enumerate(zip(cuts,cuts[1:])):
            material=nosing if k in (1,3) else step_top
            if j+1<risers:
                stone_face(material,[(a,near,y),(b,near,y),(b,far,y),(a,far,y)])
                continue
            # The plaza turns sharply at the finance stair. On the final tread
            # the upper edge follows the surveyed wall, widening up to 1.82 m.
            for st,en in zip(junction,junction[1:]):
                left,right=width(st),width(en)
                outer0,outer1=max(left,near),max(right,near)
                inner0,inner1=(left,right) if k==4 else (max(left,far),max(right,far))
                ends=[(st,outer0,y),(en,outer1,y)]
                if outer1-inner1>.0002:ends.append((en,inner1,y))
                if outer0-inner0>.0002:ends.append((st,inner0,y))
                if len(ends)>=3:stone_face(material,ends)
        for st in (a,b):
            quad(base,[(st,front,bottom),(st,back,bottom),(st,back,y),(st,front,y)])
            if j+1==risers and width(st)<back-.002:
                stone_face(step_face,[(st,back,bottom),(st,width(st),bottom),(st,width(st),y),(st,back,y)])
        levels.append((front,back,y));front=back
    # Flat banks of round warning studs leave the full stair width passable.
    for edge,y in ((w-.55,top+.006),(w+run+.18,bottom+.017)):
        corners=[(a+.17,edge,y),(b-.17,edge,y),(b-.17,edge+.28,y),(a+.17,edge+.28,y)]
        quad(inlays,corners,[((ss-a)/.070,(u-edge)/.070) for ss,u,_ in corners])
    if risers>=8:
        land_start,land_end,land_y=levels[mid-1]
        entry=w+run+tread+.17;exit_u=w-.28
        shape=[(entry,bottom+.76),(entry,bottom+.818),(entry-.017,bottom+.862),(entry-.067,bottom+.888),
               (w+run+tread,bottom+.888),(land_start,land_y+.888),(land_end+tread,land_y+.888),
               (levels[-1][0],top+.888),(exit_u+.067,top+.888),(exit_u+.017,top+.862),
               (exit_u,top+.818),(exit_u,top+.76)]
        for st in (s-span/2+.12,s+span/2-.12):
            round_rail(steel,[at(st,u,y) for u,y in shape],.029,9)
            # Anchor each upright on the physical tread below it. Across the
            # intermediate landing the rail has zero longitudinal grade.
            anchors=shape[4:8]
            for j,((u,y),(v,high)) in enumerate(zip(anchors,anchors[1:])):
                count=math.ceil((u-v)/1.55)
                for t in np.linspace(0,1,count+1)[:-1 if j<2 else None]:
                    p=u+(v-u)*t
                    foot=next((level for near,far,level in levels if far-.001<=p<=near+.001),bottom if p>w else top)
                    grip=y+(high-y)*t
                    lathe(steel,at(st,p,foot),[(0,.063),(.021,.063)],8)
                    beam(steel,at(st,p,foot+.021),at(st,p,grip-.019),.024,7)
    return [at(s,w+run+.65,bottom),*[at(s,near-.10,y) for near,far,y in levels],at(s,w-.55,top)]


def ramp(z0,z1,span,reverse=False):
    s0,s1=s_at(z0),s_at(z1); profile=[]
    for a in np.arange(s0,s1,2.5):
        b=min(s1,a+2.5)
        def height(s):
            f=np.clip((s-s0-2.0)/(s1-s0-4.0),0.,1.)
            return .545+(h(s)-.545)*(1-f if reverse else f)
        y0,y1=height(a),height(b);u=width(a);v=width(b)
        strip(tile,a,b,u,v,u+span,v+span,y0,y1)
        side(base,a,b,u+span,v+span,.51,.51,y0,y1)
        beam(steel,at(a,u+span-.13,y0+.86),at(b,v+span-.13,y1+.86),.047,6)
        beam(steel,at(a,u+span-.13,y0),at(a,u+span-.13,y0+.86),.04,6)
        profile.append(at(a,u+span*.47,y0))
    topstation=s0+.85 if reverse else s1-.85
    profile.append(at(s1,width(s1)+span*.47,height(s1)))
    profile=profile[::-1] if reverse else profile
    profile[-1]=at(topstation,width(topstation)+span*.47,h(topstation))
    profile.append(at(topstation,width(topstation)-.6,h(topstation)))
    return profile


def financial_square():
    # Middle terrace and broad, low street-side stair visible in the plan and photographs.
    z0,z1=-1388,-1218;s0,s1=s_at(z0),s_at(z1)
    for a in np.arange(s0,s1,3):
        b=min(s1,a+3);u,v=width(a),width(b)
        def terrace(s):return 18.5*min(1,max(0,(s-s0)/15),max(0,(s1-s)/13))
        da,db=terrace(a),terrace(b)
        def elev(d):return .545+.74*d/18.5
        y0,y1=elev(da),elev(db)
        strip(apron,a,b,u,v,u+da,v+db,y0,y1)
        for j in range(4):
            u0,u1=u+da+.36*j,v+db+.36*j
            t0,t1=y0-(y0-.545)*j/4,y1-(y1-.545)*j/4
            strip(step,a,b,u0,u1,u0+.36,u1+.36,t0,t1)
            side(step,a,b,u0+.36,u1+.36,t0-(y0-.545)/4,t1-(y1-.545)/4,t0,t1)
    flowerwall(-1377,-1227,1.285,'finance')


def finance_pavilion():
    """ECADI's 2025 vent-shaft retrofit: fan stairs behind a cantilevered convex display."""
    x,z=-925.1,-1309.6
    media=Image.new('RGB',(512,96),'#425e78')
    brush=ImageDraw.Draw(media)
    # Original river-and-silk artwork sized for the 180 degree west-facing display.
    for row in range(96):
        t=row/95; col=tuple(round(a*(1-t)+b*t) for a,b in zip((53,77,103),(98,137,144)))
        brush.line((0,row,511,row),fill=col)
    for k,color in enumerate(('#9eb9b1','#d3b686','#d2c9a2','#e7d6b8','#8badaf','#66879e')):
        pts=[(u,58+13*math.sin(u*.017+k*.23)+10*math.sin(u*.033+k*.40)+k*2) for u in range(-3,517,3)]
        brush.line(pts,fill=color,width=3)
    for u in range(0,513,4):
        hgt=6+int(abs(math.sin(u*.029)*math.sin(u*.17))*13)
        brush.rectangle((u,43-hgt,u+2,43),fill='#778e9a')
    texture=png(media)
    led=mat('外滩金融广场弧面显示屏 · 浦江图案','#d6d8d2',texture=texture,emissive='#7b877d',emissive_texture=texture)
    alloy=mat('金融广场拉丝金属檐口','#ae9f83',metal=.23,rough=.57)
    panels=mat('亭身弧形玻璃','#5a6d72','barrier',metal=.28,rough=.36)
    def point(angle,radius,y):return(x+radius*math.cos(angle),y,z+radius*math.sin(angle))
    def sector(mat_,a,b,r0,r1,h):
        mesh.quad(mat_,point(a,r0,h),point(b,r0,h),point(b,r1,h),point(a,r1,h))
    for a,b in zip(np.linspace(0,2*math.pi,65),np.linspace(0,2*math.pi,65)[1:]):
        mid=(a+b)/2
        # The service core recedes behind the screen; vertical mullions face the square.
        mesh.quad(panels,point(a,3.15,.53),point(b,3.15,.53),point(b,3.15,3.03),point(a,3.15,3.03))
        if int(a*10)%3==0:beam(alloy,point(a,3.18,.54),point(a,3.18,3.03),.058)
        if math.cos(mid)<.12:
            v=(a-math.pi*.46)/(math.pi*1.08);w=(b-math.pi*.46)/(math.pi*1.08)
            mesh.quad(led,point(a,5.55,2.52),point(b,5.55,2.52),point(b,5.55,6.12),point(a,5.55,6.12),uv=[(v,1),(w,1),(w,0),(v,0)])
            for bot,top in ((2.45,2.55),(6.12,6.23)):
                mesh.quad(alloy,point(a,5.61,bot),point(b,5.61,bot),point(b,5.61,top),point(a,5.61,top))
            sector(alloy,a,b,3.15,5.61,2.46)
            sector(alloy,a,b,.1,5.61,6.2)
        else:
            # Lower east face and fan stairs toward the upper river walk.
            for j in range(6):
                r0=3.16+j*.43;r1=r0+.43;y=1.59-j*.175
                sector(step,a,b,r0,r1,y)
                mesh.quad(base,point(a,r1,y-.176),point(b,r1,y-.176),point(b,r1,y),point(a,r1,y))
            mesh.quad(alloy,point(a,3.15,1.2),point(b,3.15,1.2),point(b,3.15,5.96),point(a,3.15,5.96))
            sector(alloy,a,b,.1,3.15,5.96)
    # Return the cantilever soffit into the enclosed service core at both ends.
    for angle in (15*math.pi/32,49*math.pi/32):
        mesh.quad(alloy,point(angle,3.15,2.46),point(angle,5.55,2.46),point(angle,5.55,6.20),point(angle,3.15,6.20))
    # Stainless curved approach/seat built into the low retaining edge north of the pavilion.
    for a,b in zip(np.linspace(3.35,5.91,39),np.linspace(3.35,5.91,39)[1:]):
        sector(step,a,b,9.35,9.85,1.00)
        mesh.quad(base,point(a,9.35,.53),point(b,9.35,.53),point(b,9.35,1),point(a,9.35,1))


def park_edges():
    for bed in site['parks']:
        coords=bed['ring']
        # Stone garden borders follow actual lawn outlines and leave the mapped park paths open.
        for a,b in zip(coords,coords[1:]):
            dx,dz=b[0]-a[0],b[1]-a[1];l=math.hypot(dx,dz)
            if l<.05:continue
            nx,nz=-dz/l*.085,dx/l*.085
            mesh.prism(base,[(a[0]+nx,a[1]+nz),(b[0]+nx,b[1]+nz),(b[0]-nx,b[1]-nz),(a[0]-nx,a[1]-nz)],.02,.25)


def signal_station_frontage():
    # KMDG's photograph looking north from the signal station shows recessed
    # louvres below a bronze-grey band. Two strips on the roof are also visible
    # in the orthophoto, with clear pedestrian gaps between them.
    graphite=mat('信号台北 · 水平金属挂板','#534e49','barrier',metal=.18,rough=.67)
    blades=mat('滨江空厢 · 百叶片','#73716b',metal=.21,rough=.63)
    shade=mat('滨江空厢 · 通风暗槽','#2e302f',rough=.91)
    start=s_at(site['signalSquare']['frontageStartZ'])
    end=garage_span[0]
    for a in np.arange(start,end,2.1):
        b=min(end,a+2.1)
        ua,ub=width(a)+.055,width(b)+.055
        for j in range(5):
            bot=2.73+.305*j;top=min(4.03,bot+.291)
            side(graphite,a,b,ua,ub,bot,bot,top,top)
    for a in np.arange(start+1.2,end-5,12.5):
        b=min(a+8.35,end-.8)
        ua,ub=width(a),width(b)
        side(shade,a,b,ua+.038,ub+.038,.88,.88,2.74,2.74)
        for y in np.arange(.96,2.68,.21):
            quad(blades,[(a,ua+.04,y+.13),(b,ub+.04,y+.13),
                         (b,ub+.17,y+.024),(a,ua+.17,y+.024)])
        for s in (a,(a+b)/2,b):box(graphite,s,width(s)+.08,.86,.13,.082,1.89)
    for z0,z1 in site['signalSquare']['roofBeds']:
        start,end=s_at(z0),s_at(z1)
        knots=np.linspace(start,end,math.ceil((end-start)/1.1)+1)
        for a,b in zip(knots,knots[1:]):
            ua,ub=width(a),width(b);y=h(a)
            for d in (-1.17,-.29):
                stone_face(quay_plinth,[(a,ua+d,y),(b,ub+d,y),(b,ub+d,y+.33),(a,ua+d,y+.33)])
            quad(foliage,[(a,ua-1.14,y+.37),(b,ub-1.14,y+.37),(b,ub-.32,y+.37),(a,ua-.32,y+.37)],
                 [(a/1.7,0),(b/1.7,0),(b/1.7,.49),(a/1.7,.49)])
            stone_face(quay_plinth,[(a,ua-1.23,y+.35),(b,ub-1.23,y+.35),
                                    (b,ub-1.13,y+.35),(a,ua-1.13,y+.35)])
        rail_knots=sorted({start,end,*[v for v in stations if start<v<end],*np.arange(start+2.1,end,2.1)})
        quay_railing(rail_knots,width,-1)
        for s in rail_knots:railing_post(s,width(s),-1)


def signal_station_square():
    # Orthophotography shows six strips either side of the garage access.
    # The easternmost southern strip is entirely paved. Its neighbours have
    # discrete tree openings. Their trunks and crowns use the city's tree scan.
    paver=mat('信号台广场 · 芝麻灰深色铺装带','#83847e','paving',texture=flagstone)
    trim=mat('信号台广场 · 浅灰收边','#aaa9a2','paving')
    soil=mat('树穴覆土','#47473c')
    grate=mat('树池铸铁篦条','#555850',metal=.16,rough=.79)
    for row in site['signalSquare']['rows']:
        x,z=row['start']
        dx,dz=np.subtract(row['end'],row['start'])
        length=math.hypot(dx,dz);tx,tz=dx/length,dz/length
        half=row['width']/2
        def point(s,u,y):return (x+tx*s+tz*u,y,z+tz*s-tx*u)
        def rect(material,s0,s1,u0,u1,y,tex=False):
            if s1<=s0 or u1<=u0:return
            coords=[(s0,u0),(s1,u0),(s1,u1),(s0,u1)]
            mesh.quad(material,*(point(s,u,y) for s,u in coords),
                      uv=[(s/2.4,u/2.4) for s,u in coords] if tex else None)
        level=.566
        for edge in (-half,half-.12):rect(trim,0,length,edge,edge+.12,level)
        rect(trim,0,.12,-half+.12,half-.12,level)
        rect(trim,length-.12,length,-half+.12,half-.12,level)
        start=.12
        for station in row['treeStations']:
            a,b=station-.86,station+.86
            rect(paver,start,a,-half+.12,half-.12,level,True)
            for left,right in ((-half+.12,-.86),(.86,half-.12)):
                rect(paver,a,b,left,right,level,True)
            rect(soil,a,b,-.86,.86,level-.005)
            for u in np.linspace(-.83,.83,16):
                for lo,hi in ((a,station-.24),(station+.24,b)) if abs(u)<.28 else ((a,b),):
                    rect(grate,lo,hi,u-.024,u+.024,level+.004)
            for s in (a+.17,b-.17):rect(grate,s-.03,s+.03,-.86,.86,level+.005)
            start=b
        rect(paver,start,length-.12,-half+.12,half-.12,level,True)


def save():
    path=ROOT/'bund-observation-deck.glb'
    # Sub-millimetre coincident endpoints disappear at the exporter's millimetre
    # precision. Drop the collapsed triangle while retaining its nondegenerate neighbour.
    for _,vertices,indices in mesh.batches.values():
        faces=np.asarray(indices).reshape(-1,3)
        xyz=np.array([v[:3] for v in vertices])[faces]
        keep=np.linalg.norm(np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0]),axis=1)>1e-9
        indices[:]=faces[keep].ravel().tolist()
    mesh.write(path)
    raw=path.read_bytes();n=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+n]);binary=raw[20+n:]
    prims=doc['meshes'][0]['primitives']
    # Tag only surfaces used by walkers in glTF extras. Decorative leaves, lamps,
    # drainage slots and groove strips need no traversal by the walking solver.
    doc['meshes']=[];doc['nodes']=[]
    groups={'paving':'踏面与通行面','timber':'木平台与木踏面','barrier':'护栏与挡墙',None:'灯具和绿植细部'}
    for kind,name in groups.items():
        subset=[p for p in prims if walk.get(doc['materials'][p['material']]['name'])==kind]
        if not subset:continue
        idx=len(doc['meshes'])
        doc['meshes'].append({'name':kind or 'details','primitives':subset})
        node={'name':name,'mesh':idx}
        if kind:node['extras']={'walkSurface':kind}
        doc['nodes'].append(node)
    doc['scenes'][0]['nodes']=list(range(len(doc['nodes'])))
    doc['asset']['copyright']='Original reconstruction. Shoreline and garden footprints © OpenStreetMap contributors, ODbL 1.0.'
    head=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode();head+=b' '*(-len(head)%4)
    path.write_bytes(struct.pack('<4s4I',b'glTF',2,20+len(head)+len(binary),len(head),0x4e4f534a)+head+binary)
    subprocess.run(['node',str(Path(__file__).with_name('compress_circuit_models.mjs')),str(path)],check=True)
    xs=[v for p in prims for v in (doc['accessors'][p['attributes']['POSITION']]['min'][0],doc['accessors'][p['attributes']['POSITION']]['max'][0])]
    zs=[v for p in prims for v in (doc['accessors'][p['attributes']['POSITION']]['min'][2],doc['accessors'][p['attributes']['POSITION']]['max'][2])]
    site['bounds']=[round(x,3) for x in (min(xs),min(zs),max(xs),max(zs))]
    site['bankLengthMetres']=round(length,1)
    site['walkPaths']={k:[[round(x,3),round(y,3),round(z,3)] for x,y,z in vs] for k,vs in paths.items()}
    SURVEY.write_text(json.dumps(site,ensure_ascii=False,indent=2)+'\n')
    # Keep photo references, collision profiles and QA paths out of the initial mobile JS.
    layout = {key: site[key] for key in ('bank', 'widthProfile', 'crest')}
    layout.update(signalTreeRows=site['signalSquare']['rows'], parkTrees=site['parkCanopy']['crowns'])
    (ROOT.parents[2]/'src/bund-promenade-layout.json').write_text(
        json.dumps(layout, ensure_ascii=False, separators=(',', ':'))+'\n')


build_deck()
flowerwall(-1707,-1615,.53,'chen')
flowerwall(-1549,-1490,.53,'border')
financial_square()
finance_pavilion()
paths={name:stairs(*settings) for name,settings in public_stairs.items()}
paths['临江无障碍坡道']=ramp(-1601,-1555,3.35)
paths['金融广场南侧缓坡']=ramp(-1225,-1176,3.0,True)
signal_station_square()
signal_station_frontage()
# Sample the public upper walkway over the garage and down to the ferry-side
# joint; both the navigation check and avatar use the rendered sloping surface.
paths['气象信号台上层江堤']= [at(s,5.3,h(s)) for s in np.linspace(s_at(-1081),length-.65,42)]
park_edges()
build_timber_terrace(sys.modules[__name__])
build_lower_gardens(sys.modules[__name__])
build_bridge_approach(sys.modules[__name__])
build_memorial(sys.modules[__name__])
# Continue the bridge approach along the stone crest, then turn off at the
# first timber tread. Include the shared endpoints in both walking profiles.
park_joint = paths['外白渡桥南堍经黄浦公园至外滩江堤'][-1]
timber_joint = paths['北京东路木看台五级踏步'][0]
end_station = s_at(timber_joint[2])
crest_route = [at(s, min(6.0, width(s)/2), h(s)) for s in np.arange(4, end_station, 4)]
paths['黄浦公园至木看台的堤顶步道'] = [park_joint, *crest_route, at(end_station, 6, h(end_station)), timber_joint]
save()
