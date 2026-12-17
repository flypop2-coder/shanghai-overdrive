"""Build the georeferenced landmarks along East Yan'an Road.

From the repository root:
uv run --with pillow --with numpy --with mapbox-earcut python tools/yanan_east_models.py
All reference photos remain with their publishers. These meshes and textures are drawn
from the mapped footprints, published elevations, conservation records and photographs.
"""
import argparse
import hashlib
import json
import math
import subprocess
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from build_pudong_residences import ResidentialMesh
from bund_palace_hotel_model import Elevation, arch

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/assets/shanghai/yanan'
SURVEY = Path(__file__).with_name('surveys') / 'yanan-east-buildings.json'
GUIDE = 'https://lhsr.sh.gov.cn/cmsres/47/47d40e75dc9f43afb9fc8fa1a5bdf488/c0450514c2a40f3bd24b3c89fb948ce3.pdf'


class StreetMesh(ResidentialMesh):
    def face(self,material,points,indices,uv):
        # Solid window reveals, lintels and roof returns sometimes use the same
        # textured stone as a main face. Supply metric UVs on those small faces too.
        if uv is None and 'baseColorTexture' in self.materials[material]['pbrMetallicRoughness']:
            normal=np.cross(np.subtract(points[1],points[0]),np.subtract(points[2],points[0]))
            main=int(np.argmax(np.abs(normal)))
            if main==1:
                uv=[((x-self.origin[0])/5,(z-self.origin[1])/5) for x,y,z in points]
            else:
                axis=2 if main==0 else 0
                uv=[((p[axis]-self.origin[1 if axis==2 else 0])/4.7,1-p[1]/6.1) for p in points]
        super().face(material,points,indices,uv)


def png(image):
    stream = BytesIO()
    image.save(stream, 'PNG', optimize=True)
    return stream.getvalue()


def faces(ring):
    return [Elevation(a, b) for a,b in zip(ring, ring[1:]+ring[:1])]


def center(ring):
    return tuple(sum(p[i] for p in ring)/len(ring) for i in (0,1))


def circle(x, z, radius, n=12, angle=0):
    return [(x+radius*math.cos(angle-i*2*math.pi/n), z+radius*math.sin(angle-i*2*math.pi/n)) for i in range(n)]


def scaled(ring, sx, sz=None, origin=None):
    ox,oz=origin or center(ring)
    return [(ox+(x-ox)*sx, oz+(z-oz)*(sx if sz is None else sz)) for x,z in ring]


def block(mesh, mat, face, a,b, back,front, low,high):
    face.trim(mesh,mat,a,b,low,high,back,front)


def round_post(mesh, material, x,z,low,high,r0,r1=None,n=10):
    base=circle(x,z,r0,n)
    top=circle(x,z,r1 if r1 is not None else r0,n)
    mesh.walls(material,base,low,high,top)
    mesh.cap(material,top,high)


def rod(mesh, mat, a,b, width, sides=4):
    v=np.subtract(b,a)
    if np.linalg.norm(v) < .001:
        return
    v=v/np.linalg.norm(v)
    t=np.cross(v,[0,1,0] if abs(v[1])<.85 else [0,0,1])
    t=t/np.linalg.norm(t)*width/2
    q=np.cross(v,t)
    rims=[[p+t*math.cos(i*2*math.pi/sides)+q*math.sin(i*2*math.pi/sides)
           for i in range(sides)] for p in (np.asarray(a),np.asarray(b))]
    for i in range(sides):
        j=(i+1)%sides
        mesh.quad(mat,rims[0][i],rims[0][j],rims[1][j],rims[1][i])


def pane(mesh, edge, mat, x,w,low,high, depth=.045, frame=None):
    left,right=x-w/2,x+w/2
    textured='baseColorTexture' in mesh.materials[mat]['pbrMetallicRoughness']
    edge.face(mesh,mat,left,right,low,high,depth,
              uv=[(0,1),(1,1),(1,0),(0,0)] if textured else None)
    if frame:
        # Flat sash faces avoid six-sided geometry on subpixel muntins. The structural
        # sills, columns and outer reveals on the prominent elevations are actual solids.
        for s in (left,x,right):
            edge.face(mesh,frame,s-.045,s+.045,low,high,depth+.026)
        y=low+.70*(high-low)
        edge.face(mesh,frame,left,right,y-.045,y+.045,depth+.026)


def fanlight(mesh, edge, glass, surround, sash, x, w,low,spring,rise,depth=.08):
    radius=w/2
    pane(mesh,edge,glass,x,w,low,spring,depth,sash)
    for k in range(14):
        theta,k1=k*math.pi/14,(k+1)*math.pi/14
        a=edge.point(x,spring,depth)
        b=edge.point(x+radius*math.cos(theta),spring+rise*math.sin(theta),depth)
        c=edge.point(x+radius*math.cos(k1),spring+rise*math.sin(k1),depth)
        textured='baseColorTexture' in mesh.materials[glass]['pbrMetallicRoughness']
        uv=[(.5,.57),(.5+.47*math.cos(theta),.57-.48*math.sin(theta)),
            (.5+.47*math.cos(k1),.57-.48*math.sin(k1))] if textured else None
        mesh.triangle(glass,a,b,c,uv=uv)
    for k in range(1,6):
        angle=k*math.pi/6
        rod(mesh,sash,edge.point(x,spring,depth+.02),
            edge.point(x+radius*math.cos(angle),spring+rise*math.sin(angle),depth+.02),.065)
    arch(mesh,edge,surround,x,spring,radius,.20,depth,depth+.16,rise=rise,pieces=14)
    for s in (x-radius,x+radius):
        block(mesh,surround,edge,s-.17,s+.17,depth-.01,depth+.16,low,spring)


def wallskin(mesh,ring,low,high,material,repeat,roof):
    for edge in faces(ring):
        uv=[(0,1),(edge.length/repeat,1),(edge.length/repeat,0),(0,0)]
        edge.face(mesh,material,0,edge.length,low,high,uv=uv)
    mesh.cap(roof,ring,high)


def wash_material(mesh, name, colour, brick=False):
    # A constant, warm exterior fixture below each bay. Interior apertures have
    # their own opaque geometry and are never brightened by this facade texture.
    w,h=128,256
    yy,xx=np.mgrid[:h,:w]
    x=xx/(w-1); y=1-yy/(h-1)
    grain=np.random.default_rng(1934).normal(0,1.6,(h,w))
    if brick:
        rows=(yy//3).astype(int)
        joints=(yy%3==0)|((xx+3*(rows%2))%7==0)
        shade=grain*.54-joints*4.4
    else:
        shade=grain*.40-((yy%38==0)|(xx%64==0))*4.8
    base=np.clip(np.array(tuple(bytes.fromhex(colour[1:])))[None,None,:]+shade[:,:,None],0,255)
    beam=np.exp(-((x-.5)/(.11+.23*y))**2)
    ledges=.15*np.exp(-((np.mod(y*3.94+.01,1)-.10)/.14)**2)
    strength=.17+.64*beam*(.92-.27*y)+.22*np.exp(-((y-.94)/.045)**2)+ledges
    if '中汇' in name:
        strength*=.73
    lit=(strength[:,:,None]*np.array([246,203,143])[None,None,:]).clip(0,255)
    return mesh.material('延安泛光 · '+name,'#ffffff',rough=.83,
                         texture=png(Image.fromarray(base.astype('uint8'))),
                         emissive='#f4c791',emissive_texture=png(Image.fromarray(lit.astype('uint8'))))


def masonry(mesh,name,colour,rough=.8):
    return mesh.material(name,colour,rough=rough)


def historic_glass(mesh,name,base,frame,vertical,horizontal):
    # These casements are identified individually in the street and conservation
    # photos. A small repeating texture resolves secondary glazing bars up close,
    # while the primary mullion, reveals and masonry sills remain geometry.
    size=(128,160);w,h=size
    yy,xx=np.mgrid[:h,:w]
    depth=.68+.32*(1-yy/h)+.105*np.cos((xx/w)*math.pi)
    colour=np.uint8(np.clip(np.array(base)[None,None,:]*depth[:,:,None],0,255))
    albedo=Image.fromarray(colour);d=ImageDraw.Draw(albedo)
    rough=Image.new('RGB',size,(255,99,162));r=ImageDraw.Draw(rough)
    shadow=tuple(round(a*.65) for a in frame);light=tuple(min(255,round(a*1.08)) for a in frame)
    for d2,col,sh in ((d,frame,shadow),(r,(255,209,32),(255,190,40))):
        d2.rectangle((0,0,w-1,h-1),outline=col,width=4)
        d2.rectangle((4,4,w-5,h-5),outline=sh,width=2)
        for u in vertical:
            s=round(u*(w-1))
            d2.rectangle((s-1,4,s+1,h-5),fill=col)
        for v in horizontal:
            y=round(v*(h-1))
            d2.rectangle((4,y-1,w-5,y+1),fill=col)
    for v in horizontal:
        y=round(v*(h-1));d.line((4,y-1,w-5,y-1),fill=light)
    mat=mesh.material(name,'#ffffff',metal=.58,rough=.85,texture=png(albedo))
    pixels=png(rough);index=mesh.images.setdefault(pixels,len(mesh.images))
    mesh.materials[mat]['pbrMetallicRoughness']['metallicRoughnessTexture']={'index':index}
    return mat


def lantern(mesh,name,base,emissive,inside=False):
    return mesh.material(('延安室内 · ' if inside else '延安泛光 · ')+name,base,rough=.55,emissive=emissive)


def belt(mesh, ring, material, y, thickness, depth, sides=None):
    for i,edge in enumerate(faces(ring)):
        if sides is None or i in sides:
            block(mesh,material,edge,0,edge.length,-.05,depth,y,y+thickness)


def add_wall(walls, ring, low, high, holes=()):
    def rounded(points):return [[round(x,3),round(z,3)] for x,z in points]
    walls.append([round(low,3),round(high,3),rounded(ring),[rounded(r) for r in holes]])


# Path strokes in a square are sufficient for the three freestanding characters.
# They are independent tubes on a steel frame, so the sky and building show through.
STROKES={
    '大':[[(.08,.61),(.93,.61)],[(.54,.91),(.49,.56),(.40,.35),(.13,.10)],[(.51,.56),(.69,.31),(.91,.11)]],
    '世':[[(.06,.61),(.94,.61)],[(.23,.87),(.23,.16),(.93,.16)],[(.47,.92),(.47,.39),(.72,.39),(.72,.88)]],
    '界':[[(.18,.91),(.82,.91),(.82,.56),(.18,.56),(.18,.91)],[(.19,.73),(.82,.73)],[(.5,.88),(.5,.57),(.31,.43),(.09,.34)],[(.50,.55),(.68,.43),(.93,.34)],[(.37,.40),(.37,.23),(.26,.07)],[(.65,.40),(.65,.07)]],
    '中':[[(.13,.71),(.88,.71),(.88,.33),(.13,.33),(.13,.71)],[(.51,.90),(.51,.08)]],
    '汇':[[(.13,.85),(.27,.74)],[(.08,.59),(.23,.51)],[(.13,.15),(.28,.40)],[(.89,.83),(.39,.83),(.39,.15),(.93,.15)]],
    '厦':[[(.91,.88),(.2,.88),(.19,.5),(.16,.3),(.06,.13)],[(.28,.75),(.85,.75)],[(.57,.74),(.50,.67)],[(.36,.64),(.8,.64),(.8,.41),(.36,.41),(.36,.64)],[(.37,.53),(.80,.53)],[(.49,.40),(.32,.28)],[(.42,.32),(.8,.32),(.65,.18),(.30,.08)],[(.42,.28),(.62,.15),(.90,.07)]]
}


def glyphs(mesh,edge,mat,text,s,level,size,depth,vertical=False):
    for n,char in enumerate(text):
        for points in STROKES[char]:
            coords=[edge.point(s+(0 if vertical else n*1.08)*size+x*size,
                               level+(y-(n*1.11 if vertical else 0))*size,depth) for x,y in points]
            for a,b in zip(coords,coords[1:]):
                rod(mesh,mat,a,b,size*.102,5)


def railing(mesh, edge, start,end, floor, depth, rail, cross=False):
    span=end-start
    if span < .20:
        return
    count=max(1,round(span/(1.08 if cross else .49)))
    height=.88
    for y in (floor+.16,floor+height):
        rod(mesh,rail,edge.point(start,y,depth),edge.point(end,y,depth),.10)
    for i in range(count+1):
        x=start+span*i/count
        rod(mesh,rail,edge.point(x,floor+.1,depth),edge.point(x,floor+height,depth),.10)
        if cross and i<count:
            right=x+span/count
            for lo,hi in ((.18,.78),(.78,.18)):
                rod(mesh,rail,edge.point(x,floor+lo,depth),edge.point(right,floor+hi,depth),.064)


def cast_baluster(mesh):
    # Turned balusters are roughly half a metre apart on the long street balconies.
    # A cutout retains the open air between the shafts without a cylinder per finial.
    # The handrail, fascia, underside and end returns are separate physical surfaces.
    size=(64,128);image=Image.new('RGBA',size);d=ImageDraw.Draw(image)
    half=[(0,14),(7,14),(10,8),(25,8),(34,5),(44,5),(58,9),(66,12),(75,12),
          (84,8),(95,5),(107,5),(113,8),(117,12),(127,12)]
    profile=[(32-w,y) for y,w in half]+[(32+w,y) for y,w in reversed(half)]
    d.polygon(profile,fill=(191,179,147,255))
    d.line([(32-w+2,y) for y,w in half],fill=(220,207,170,255),width=3)
    d.line([(32+w-2,y) for y,w in half],fill=(149,137,115,255),width=3)
    material=mesh.material('延安泛光 · 大世界街面瓶形栏杆','#ffffff',rough=.67,
                           texture=png(image),emissive='#a88249')
    mesh.materials[material].update(alphaMode='MASK',alphaCutoff=.44)
    return material


def stone_balcony(mesh,e,start,end,level,parts,depth=.57):
    trim,lamp,baluster=parts
    if end-start<.80:return
    block(mesh,trim,e,start,end,-.03,depth+.10,level-.13,level+.15)
    block(mesh,trim,e,start,end,depth-.12,depth+.12,level+.86,level+1.01)
    repeats=max(2,round((end-start)/.48))
    e.face(mesh,baluster,start,end,level+.13,level+.88,depth,
           uv=[(0,1),(repeats,1),(repeats,0),(0,0)])
    for s in (start+.06,end-.06):
        block(mesh,trim,e,s-.085,s+.085,-.02,depth+.11,level+.13,level+.98)
    rod(mesh,lamp,e.point(start,level+1.015,depth+.06),e.point(end,level+1.015,depth+.06),.072)


def great_world(mesh, rings, walls):
    ring,towerbase=rings
    plaster=wash_material(mesh,'大世界 · 檐下洗墙与米黄粉刷','#c9bd9f')
    limestone=masonry(mesh,'大世界 · 米白拉毛水泥线脚','#d4c7a8')
    pier=masonry(mesh,'大世界 · 柱墩和颗粒石基座','#989187')
    dark=masonry(mesh,'大世界 · 深色阳台底与屋面','#625f59')
    sash=masonry(mesh,'大世界 · 深色木窗框','#4e4940',.55)
    glass=historic_glass(mesh,'大世界 · 门扇细木格玻璃',(83,94,88),(122,110,87),
                         (.20,.50,.80),(.17,.32,.59,.79))
    storefront=lantern(mesh,'大世界 · 连续首层商铺玻璃','#4d5554','#746c52',True)
    warm=lantern(mesh,'大世界 · 门厅与廊内灯','#64655b','#a38962',True)
    gold=lantern(mesh,'大世界 · 檐口小灯与暖白塔环','#dcc88c','#d7a561')
    rail=masonry(mesh,'大世界 · 奶油色铸铁与石栏','#c5b79a',.56)
    red=lantern(mesh,'大世界 · 屋顶红橙字','#be4529','#ff5624')
    baluster=cast_baluster(mesh)
    # OSM maps the entrance hexagon as a building *inside* the main footprint.
    # Cut its three shared street faces out of the mass so the real open balcony
    # and its three upper levels can be seen from below and from the overpass.
    body=ring[1:20]+[towerbase[3],towerbase[2]]
    wallskin(mesh,body,0,18.38,plaster,5.15,dark)
    add_wall(walls,body,0,18.38)
    street={3,4,5,6,13,14,15,16,17}
    exposed=(4,5,6,7,8,9,11,12,13,14,15,16)
    for y,t,d in [(4.35,.30,.42),(8.82,.27,.27),(13.08,.27,.27),(17.64,.28,.35),(18.18,.45,.56)]:
        belt(mesh,body,limestone,y,t,d)
    for i,edge in enumerate(faces(ring)):
        length=edge.length
        if length<5.8 or i in (0,19,20):
            continue
        bays=max(1,round(length/(4.5 if i in street else 4.3)))
        bay=length/bays
        if i in street:
            edge.face(mesh,pier,0,length,0,4.31,.014)
        for j in range(bays):
            s=(j+.5)*bay
            if i in street:
                block(mesh,pier,edge,j*bay-.22,j*bay+.22,0,.26,.12,4.30)
                pane(mesh,edge,storefront if i in (4,14) else glass,s,bay*.79,.57,3.36,.043,sash)
                block(mesh,sash,edge,s-.46*bay,s+.46*bay,0,.34,3.45,4.08)
            for f,y in enumerate((5.28,9.59,13.82)):
                w=bay*(.51 if i in street else .45)
                pane(mesh,edge,glass,s,w,y,y+2.32,.057,sash)
                if i in exposed:
                    block(mesh,limestone,edge,s-w*.54,s+w*.54,.04,.20,y-.15,y+.02)
                    edge.face(mesh,limestone,s-w*.55,s+w*.55,y+2.31,y+2.44,.105)
                    if i in street:
                        for side in (-1,1):
                            edge.face(mesh,limestone,s+side*w/2-.075,s+side*w/2+.075,y,y+2.41,.17)
                            rod(mesh,gold,edge.point(s+side*w*.52,y+2.41,.19),edge.point(s,y+2.77,.19),.11)
                        edge.face(mesh,limestone,s-.12,s+.12,y+2.38,y+2.72,.20)
            if i in street and j in (0,bays-1):
                block(mesh,limestone,edge,j*bay,j*bay+.44,0,.23,4.65,17.64)
        if i in street and length>8:
            for y in (4.63,8.99,13.40,18.41):
                rod(mesh,gold,edge.point(0,y,.44),edge.point(length,y,.44),.08)
            if i in (4,14):
                for j in range(0,bays,4):
                    start=j*bay+.18;end=min((j+4)*bay,length)-.22
                    for y in (4.64,8.97,13.26):
                        stone_balcony(mesh,edge,start,end,y,(limestone,gold,baluster))
                stone_balcony(mesh,edge,.18,length-.18,18.51,(limestone,gold,baluster),.23)
                # The near-corner roof of both street elevations carries a separate sign.
                start=(1.6 if i==4 else length-13.3)
                glyphs(mesh,edge,red,'大世界',start,19.40,3.05,-.35)
                for s in (start+.4,start+4.5,start+8.6):
                    rod(mesh,sash,edge.point(s,18.52,-.42),edge.point(s,22.18,-.64),.11)
    cx,cz=center(towerbase)
    # The independently traced entrance hexagon is the tower's plan anchor. The
    # main U-shaped footprint has a matching indentation there.
    mesh.prism(pier,towerbase,0,.38)
    add_wall(walls,towerbase,0,18.64)
    for f,(bottom,top) in enumerate(((.38,4.46),(4.63,8.75),(8.99,13.04),(13.30,18.36))):
        for x,z in scaled(towerbase,.87):
            round_post(mesh,limestone,x,z,bottom,top,.33,.29)
        for e in faces(scaled(towerbase,.63)):
            pane(mesh,e,warm if f in (0,1) else glass,e.length/2,e.length*.90,bottom+.16,top-.27,0,sash)
        if f:
            for e in faces(towerbase):railing(mesh,e,0,e.length,bottom+.05,-.02,rail,True)
        mesh.prism(limestone,scaled(towerbase,1.035),top,top+.24)
        belt(mesh,scaled(towerbase,1.035),gold,top+.22,.075,.08)
    angle=math.atan2(towerbase[0][1]-cz,towerbase[0][0]-cx)
    tiers=[(18.60,25.88,4.95),(26.38,33.41,3.94),(33.91,40.07,3.13),
           (40.54,44.15,2.45),(44.55,48.37,1.71)]
    for i,(lo,hi,r) in enumerate(tiers):
        corners=circle(cx,cz,r,6,angle)
        mesh.prism(limestone,scaled(corners,1.080),lo-.21,lo+.16)
        for k in range(6):
            theta=angle-k*math.pi/3
            # A pair of columns at each of the six corners. Their separation lets
            # the viewer see through all five tiers from the viaduct.
            for delta in (-.085,.085):
                x=cx+(r-.27)*math.cos(theta+delta);z=cz+(r-.27)*math.sin(theta+delta)
                rad=max(.13,.065*r)
                round_post(mesh,limestone,x,z,lo+.14,hi-.18,rad,rad*.89,9)
                round_post(mesh,gold,x,z,lo+.10,lo+.48,rad*1.18,rad,9)
                round_post(mesh,limestone,x,z,hi-.38,hi-.08,rad,rad*1.34,9)
        for e in faces(corners):
            railing(mesh,e,.13,e.length-.13,lo+.20,-.13,rail,True)
            if i<3:
                # The upper arcade frieze is pierced between the paired columns.
                arch(mesh,e,limestone,e.length/2,hi-.68,e.length*.35,.11,-.19,.08,rise=.48,pieces=8)
        rim=scaled(corners,1.11)
        mesh.prism(limestone,rim,hi-.09,hi+.22)
        belt(mesh,rim,gold,hi+.20,.11,.09)
        add_wall(walls,corners,lo,hi+.27)
    round_post(mesh,limestone,cx,cz,48.40,50.1,1.82,.95,14)
    round_post(mesh,rail,cx,cz,50.1,52.0,.95,.44,14)
    round_post(mesh,sash,cx,cz,52.0,55.3,.11,.035,8)


def flat_plan(edge,x0,x1,d0,d1):
    return [edge.point(s,0,d)[::2] for s,d in ((x0,d0),(x1,d0),(x1,d1),(x0,d1))]


def ionic_column(mesh,edge,material,x,bottom,top,radius):
    cx,_,cz=edge.point(x,0,.48)
    # The register describes attached half- and quarter-columns. The backs of
    # these flutes lie inside the corresponding stone reveals.
    block(mesh,material,edge,x-radius*1.3,x+radius*1.3,.21,.48+radius,bottom,bottom+.29)
    for y,hi,r,R in ((bottom+.27,bottom+.53,radius*1.24,radius),
                       (top-.64,top-.40,radius*.86,radius*1.08)):
        round_post(mesh,material,cx,cz,y,hi,r,R,16)
    def flutes(y,r):
        return [(cx+r*(1 if i%2 else .947)*math.cos(i*math.pi/18),y,
                 cz+r*(1 if i%2 else .947)*math.sin(i*math.pi/18)) for i in range(36)]
    lower=flutes(bottom+.46,radius);upper=flutes(top-.59,radius*.835)
    for i in range(36):
        j=(i+1)%36
        mesh.quad(material,lower[i],upper[i],upper[j],lower[j])
    block(mesh,material,edge,x-1.26*radius,x+1.26*radius,.12,.55+radius,top-.12,top+.12)
    for side in (-1,1):
        mid=x+side*radius*.92
        points=[]
        for k in range(14):
            t=k/13*math.pi*1.70
            r=.23*(1-.70*k/13)
            points.append(edge.point(mid+side*r*math.cos(t),top-.29+r*math.sin(t),.51+radius))
        for a,b in zip(points,points[1:]):rod(mesh,material,a,b,.105,5)


def hall_portal(mesh,edge,mats):
    L=edge.length
    stone,limestone,frame,glass,foyer,gilding=mats
    left,right=.5,L-.5; step=(right-left)/3
    # The two middle levels share a single tall compositional register.
    for k in range(3):
        x=left+(k+.5)*step
        pane(mesh,edge,foyer,x,step*.59,.73,3.72,.13,frame)
        block(mesh,stone,edge,x-step*.38,x+step*.38,.08,.32,3.77,4.03)
        fanlight(mesh,edge,glass,limestone,frame,x,step*.62,5.41,10.25,1.47,.13)
        block(mesh,limestone,edge,x-step*.34,x+step*.34,.09,.38,5.12,5.37)
        railing(mesh,edge,x-step*.30,x+step*.30,5.31,.36,frame)
        for q in (-.18,.18):
            pane(mesh,edge,glass,x+q*step,1.02,15.04,16.37,.08,frame)
    for i in range(4):
        x=left+i*step
        block(mesh,stone,edge,x-.64,x+.64,0,.37,4.73,13.46)
        ionic_column(mesh,edge,limestone,x,4.95,13.29,.48 if i in (1,2) else .44)
    for y,t,d in ((4.43,.31,.58),(13.35,.30,.60),(13.65,.21,.74),
                  (14.08,.15,.43),(16.86,.32,.59),(17.23,.23,.74)):
        block(mesh,limestone,edge,0,L,.04,d,y,y+t)
    for k in range(29):
        s=(k+.5)*L/29
        block(mesh,stone,edge,s-.115,s+.115,.31,.56,13.96,14.14)
    # Relief fascia above each of the three protected niches: paired volutes
    # and a central boss between the main architrave and the attic course.
    for k in range(3):
        mid=left+(k+.5)*step
        for sign in (-1,1):
            pts=[edge.point(mid+sign*u*step,14.35+.14*math.sin(2*math.pi*u/.38),.14)
                 for u in np.linspace(.03,.39,10)]
            for a,b in zip(pts,pts[1:]):rod(mesh,limestone,a,b,.10,5)
        for i in range(8):
            phi=i*math.pi/4
            a=edge.point(mid+math.cos(phi)*.09,14.37+math.sin(phi)*.09,.18)
            b=edge.point(mid+math.cos(phi)*.25,14.37+math.sin(phi)*.25,.18)
            rod(mesh,limestone,a,b,.12,5)
    for y in (4.71,13.87,17.46):
        rod(mesh,gilding,edge.point(0,y,.57),edge.point(L,y,.57),.082)
    for k in range(5):
        # Approach steps terminate at the real porch instead of the traffic lane.
        block(mesh,stone,edge,.45,L-.45,.12,.77+(5-k)*.30,k*.135,(k+1)*.135)


def concert_hall(mesh,rings,walls):
    ring,=rings
    tile=wash_material(mesh,'音乐厅 · 泰山砖与拱廊外部投光','#b6ad9a',True)
    stone=wash_material(mesh,'音乐厅 · 暖灰花岗石基座','#b7b4a4')
    limestone=masonry(mesh,'音乐厅 · 灰白檐部与爱奥尼克柱','#d5ceba')
    light=lantern(mesh,'音乐厅 · 暖白檐下投光','#c8be9f','#a48a60')
    glass=historic_glass(mesh,'音乐厅 · 历保深色木窗玻璃',(79,89,86),(93,87,72),
                         (.26,.50,.74),(.16,.39,.64,.82))
    frame=masonry(mesh,'音乐厅 · 古铜细窗格','#544f43',.51)
    foyer=lantern(mesh,'音乐厅 · 门厅与演出入口','#746d5a','#a28862',True)
    roof=masonry(mesh,'音乐厅 · 屋面石与防水层','#878077')
    slate=masonry(mesh,'音乐厅 · 礼堂红褐色金属屋面','#857169',.65)
    louver=masonry(mesh,'音乐厅 · 新馆屋顶遮屏百叶','#9e9d91',.63)
    wallskin(mesh,ring,0,4.45,stone,4.3,roof)
    wallskin(mesh,ring,4.45,17.24,tile,4.6,roof)
    add_wall(walls,ring,0,17.24)
    for y,t,d in ((.48,.14,.14),(4.28,.28,.37),(13.62,.24,.32),(16.89,.20,.34),(17.14,.25,.48)):
        belt(mesh,ring,limestone,y,t,d)
    edges=faces(ring);street_front=edges[12]
    for idx,edge in enumerate(edges):
        L=edge.length
        if idx in (5,12):
            hall_portal(mesh,edge,(stone,limestone,frame,glass,foyer,light))
            continue
        if L<6:continue
        n=max(1,round(L/5.90));bay=L/n
        for i in range(n):
            s=(i+.5)*bay
            if idx in (2,10) and i%3==1:
                block(mesh,limestone,edge,s-.51*bay,s-.51*bay+.45,0,.23,4.64,13.61)
            # Most long hall walls are masonry. Pairs follow the foyer and gallery;
            # a high recessed panel marks the enclosed part of the auditorium.
            opaque=idx in (2,10) and n//3<=i<n//3+2
            if opaque:
                block(mesh,roof,edge,s-bay*.32,s+bay*.32,.02,.08,5.62,12.42)
                block(mesh,tile,edge,s-bay*.30,s+bay*.30,.085,.10,5.78,12.27)
            else:
                for dx in (-.17,.17):
                    for y in (5.9,9.65):
                        pane(mesh,edge,glass,s+dx*bay,bay*.218,y,y+1.93,.06,frame)
            if idx in (2,10):
                for dx in (-.16,.16):
                    pane(mesh,edge,glass,s+dx*bay,bay*.19,14.76,16.14,.06,frame)
            if idx in (3,8,11,13) or idx in (2,10) and i%4==0:
                pane(mesh,edge,foyer if idx in (3,8,13) else glass,s,bay*.45,.69,3.09,.08,frame)
    # Profiles are traced in the normal/chainage frame of the current north portal.
    # Its red-brown auditorium roof occupies the northern half of the roof; the
    # plant and raised south volume are separate and lower at their junction.
    plan=flat_plan(street_front,-3.9,22.8,-5.8,-36.6)
    mesh.walls(slate,plan,17.23,17.82)
    ridge=(22.8-3.9)/2
    for side in (-3.9,22.8):
        pts=[street_front.point(s,y,d) for s,y,d in (
            (side,17.81,-5.8),(side,17.81,-36.6),(ridge,19.54,-36.6),(ridge,19.54,-5.8))]
        mesh.quad(slate,*pts)
        for k in range(1,21):
            d=-5.8-k*30.8/21
            rod(mesh,slate,street_front.point(side,17.84,d),street_front.point(ridge,19.57,d),.075)
    for d in (-5.8,-36.6):
        mesh.triangle(slate,street_front.point(-3.9,17.82,d),street_front.point(22.8,17.82,d),street_front.point(ridge,19.54,d))
    add_wall(walls,plan,17.24,18.4)
    upper=flat_plan(street_front,-8.5,18.5,-39.4,-62)
    wallskin(mesh,upper,17.26,20.92,tile,5.4,roof)
    belt(mesh,upper,limestone,20.85,.31,.30)
    add_wall(walls,upper,17.24,21.16)
    for e in faces(upper):
        for s in np.arange(1.1,e.length-.7,1.71):
            pane(mesh,e,louver,s,1.11,18.26,19.88,.045,frame)
    for s in (-5.0,2.0,10.8):
        unit=flat_plan(street_front,s,s+3.9,-42,-46)
        mesh.prism(louver,unit,20.94,21.72)
        for e in faces(unit):
            for y in (21.12,21.36,21.60):
                e.face(mesh,frame,.16,e.length-.16,y,y+.065,.02)


def chung_wai(mesh,rings,walls):
    ring,=rings
    brick=wash_material(mesh,'中汇 · 红色清水砖扶壁','#8c5b4d',True)
    cream=wash_material(mesh,'中汇 · 米色石材与石灰面','#cbc4ae')
    stone=masonry(mesh,'中汇 · 花岗石门厅及横向腰线','#b8b2a2')
    shadow=masonry(mesh,'中汇 · 内庭与屋面','#77756a')
    sash=masonry(mesh,'中汇 · 灰钢窗框','#535650',.55)
    glass=historic_glass(mesh,'中汇 · 细钢窗带玻璃',(82,93,91),(98,103,98),
                         (.25,.50,.75),(.28,.74))
    skylight=mesh.material('中汇 · 采光顶夹丝玻璃','#79817c',.31,.48)
    foyer=lantern(mesh,'中汇 · 银行门厅','#515850','#887a60',True)
    brass=masonry(mesh,'中汇 · 暗铜立体字与入口门扇','#a08b61',.46)
    glow=lantern(mesh,'中汇 · 暖色照明挑檐','#b9ad94','#8a7557')
    edges=faces(ring);front=edges[4]
    levels=[0,5.25,9.28,13.32,17.36,21.40,25.44,29.48,33.52]
    wallskin(mesh,ring,0,levels[1],cream,4.5,stone)
    wallskin(mesh,ring,levels[1],levels[-1],brick,4.7,shadow)
    add_wall(walls,ring,0,levels[-1])
    for y in (.62,1.31,2.01,2.73,3.46,4.17):
        for edge in edges:
            edge.face(mesh,stone,0,edge.length,y,y+.060,.024)
    for j,edge in enumerate(edges):
        L=edge.length
        mid_arc=j in (3,4,5)
        count=(3 if j==4 else (1 if mid_arc else max(1,round(L/4.55))))
        pitch=L/count
        for i in range(count):
            x=(i+.5)*pitch
            if j==3:
                fanlight(mesh,edge,foyer,stone,sash,x,L*.56,.44,2.91,1.31,.08)
            else:
                pane(mesh,edge,foyer if j in (1,2,6) else glass,x,pitch*(.67 if mid_arc else .73),.67,3.25,.065,sash)
            # Recessed black steel windows and continuous pale spandrels are set
            # between tall brick pilasters on the north arc. On the long flanks
            # the horizontal ribbon windows are wider and subdivide into three.
            if j in (0,1,2,4):
                left,right=x-pitch*.44,x+pitch*.44
                edge.face(mesh,stone,left,right,5.25,33.47,.035)
            if j in (3,5):
                # Broad uninterrupted red masonry cheeks flank the pale three-bay
                # north bow. A small vertical side window sits beyond each cheek.
                for f in range(1,8):
                    lo,hi=levels[f],levels[f+1]
                    p=L*(.13 if j==3 else .87)
                    pane(mesh,edge,glass,p,.84,lo+.96,hi-.82,.075,sash)
                continue
            for f in range(1,8):
                lo,hi=levels[f],levels[f+1]
                w=pitch*(.70 if mid_arc else .84)
                pane(mesh,edge,glass,x,w,lo+.84,hi-.72,.08,sash)
                if not mid_arc:
                    for dx in (-.25,.25):
                        edge.face(mesh,sash,x+dx*w-.035,x+dx*w+.035,lo+.84,hi-.72,.112)
                edge.face(mesh,stone,x-w/2-.07,x+w/2+.07,lo+.73,lo+.86,.12)
            if j in (0,2) and i%4==0:
                block(mesh,brick,edge,i*pitch-.39,i*pitch+.39,.01,.25,5.18,33.9)
        if j in (3,4,5):
            block(mesh,stone,edge,0,L,.03,.74,33.16,33.94)
        if j in (0,1,2):
            for y in (5.12,29.05,33.38):
                block(mesh,stone,edge,0,L,.01,.23,y,y+.25)
    add_wall(walls,ring,33.52,33.90)
    # The conservation record counts the bank's occupiable body separately
    # from its three setback tower sections and the two higher water tanks.
    xc=front.length/2
    def setback(half,front_d,back):
        pts=((-.70*half,front_d),(.70*half,front_d),(half,front_d-2.1),
             (half,back+.7),(.83*half,back),(-.83*half,back),
             (-half,back+.7),(-half,front_d-2.1))
        return [front.point(xc+x,0,d)[::2] for x,d in pts]
    tiers=[(33.49,40.24,11.15,-.25,-19.5),(40.24,46.72,8.51,-.83,-16.35),
           (46.72,53.43,6.58,-1.44,-13.75),(53.43,58.73,4.72,-2.73,-12.31),
           (58.73,63.00,3.04,-3.58,-10.82)]
    for t,(low,high,half,fd,back) in enumerate(tiers):
        body=setback(half,fd,back)
        wallskin(mesh,body,low,high,brick,3.85,shadow);add_wall(walls,body,low,high)
        for i,e in enumerate(faces(body)):
            if e.length<2.6:continue
            if i in (0,2,6):
                for x in (e.length*.10,e.length*.90):
                    block(mesh,stone,e,x-.30,x+.30,.01,.28,low,high+.12)
            if t in (1,2,3) and i in (2,6):
                pane(mesh,e,glass,e.length*.49,.72,low+1.93,low+3.2,.11,sash)
        belt(mesh,body,stone,high-.14,.19,.13)
    # The current heritage photograph shows a short equipment mast above the
    # stepped water tank. The long historical flagpole is a different condition.
    small=setback(1.66,-4.74,-9.3)
    mesh.prism(stone,small,63.0,64.60)
    for e in faces(small):
        if e.length>1.5:
            block(mesh,sash,e,e.length*.39,e.length*.61,0,.09,63.18,64.42)
    cx,cz=center(small)
    round_post(mesh,stone,cx,cz,64.58,66.10,.82,.40)
    round_post(mesh,sash,cx,cz,66.09,69.32,.065,.025,7)
    for s in (xc-2.34,xc+2.34):
        block(mesh,stone,front,s-.34,s+.34,-.41,.06,33.40,47.01)
    # Art Deco ribs run up through the successive setbacks and terminate at
    # different heights. They tie the tower together across the horizontal ledges.
    for index,(low,high,half,fd,_) in enumerate(tiers):
        for sign in (-1,1):
            for offset,width in ((min(half-1,2.25),.48),(half*.68,.23)):
                s=xc+sign*offset
                block(mesh,stone,front,s-width/2,s+width/2,fd-.015,fd+.22,low-.01,high+.07)
        if index<3:
            b=setback(half,fd,-12)
            for i in (1,7):
                e=faces(b)[i]
                pane(mesh,e,glass,e.length*.49,.61,low+2.48,low+3.81,.055,sash)
    glyphs(mesh,front,brass,'中汇大厦',xc-1.27,43.99,2.57,.15,True)
    block(mesh,glow,front,.17,front.length-.17,.10,.83,33.60,33.79)
    # The archival ground plan and the municipal ortho show two courtyard roofs.
    # Clerestories are inset from the parapet, with translucent roof panes.
    for x0,x1,d0,d1 in ((-4.9,9.8,-24.9,-37.6),(-12.1,8.1,-47.4,-64.5)):
        curb=flat_plan(front,x0,x1,d0,d1)
        mesh.prism(stone,curb,33.52,34.05)
        mesh.cap(skylight,scaled(curb,.966),34.085)
        for x in np.arange(x0+.7,x1,.98):
            rod(mesh,stone,front.point(x,34.10,d0-.10),front.point(x,34.10,d1+.10),.085)


def curtain_wall(mesh,perimeter):
    # One continuous map wraps the actual footprint. Every row is a floor and
    # each lit run represents a contiguous office suite. Opaque aluminium,
    # mechanical floors, mullions, closed offices and parapets emit nothing.
    modules=round(perimeter/1.43)
    px,sy=12,22; w,h=modules*px,36*sy
    base=Image.new('RGB',(w,h)); lights=Image.new('RGB',(w,h))
    surface=Image.new('RGB',(w,h)); d=ImageDraw.Draw(base); e=ImageDraw.Draw(lights); orm=ImageDraw.Draw(surface)
    occupied={
        0:[(.07,.18),(.42,.67)],1:[(.09,.16),(.43,.61)],2:[(.48,.58)],4:[(.32,.44)],
        6:[(.76,.87)],7:[(.78,.89)],9:[(.02,.17)],10:[(.03,.19)],
        13:[(.43,.68)],14:[(.46,.66)],15:[(.51,.59)],17:[(.11,.22)],
        19:[(.63,.86)],20:[(.69,.81)],23:[(.22,.47)],24:[(.24,.39)],
        28:[(.05,.19),(.66,.76)],29:[(.065,.16)],32:[(.43,.61)],33:[(.45,.57)]}
    for level in range(36):
        y=h-(level+1)*sy
        slit=.28 if level<2 else (.49 if level<27 else .84)
        band=round(sy*(1-slit))
        for b in range(modules):
            left=b*px; right=left+px-1
            strip=round(4.5*math.sin(2*math.pi*(b+.5)/modules-.8)+2*math.cos(4*math.pi*b/modules))
            # Broad, quiet glazing. Reflections follow the viewer through the
            # runtime material; the atlas only adds the visible edge/spandrel.
            glass=(86+strip,99+strip,104+strip)
            clad=(103+strip,115+strip,118+strip) if level>=27 else (174+strip,181+strip,181+strip)
            d.rectangle((left,y,right,y+sy-1),fill=clad)
            orm.rectangle((left,y,right,y+sy-1),fill=(255,187,178))
            top=y+max(1,band//2);bottom=y+sy-(band-band//2)-1
            d.rectangle((left,top,right,bottom),fill=glass)
            orm.rectangle((left,top,right,bottom),fill=(255,88,146))
            d.line((left,top,left,bottom),fill=(75+strip,84+strip,87+strip))
            join=(80,91,94) if level>=27 else (146,153,153)
            d.line((left,y,left,top-1),fill=join)
            d.line((left,y,right,y),fill=join)
            d.line((left,top,right,top),fill=(63+strip,74+strip,79+strip))
            if level in occupied and any(lo<=(b+.5)/modules<hi for lo,hi in occupied[level]):
                tint=(144,136,108) if level<3 else (130,133,123)
                e.rectangle((left+1,top+1,right,bottom),fill=tuple(round(v*.68) for v in tint))
                e.line((left+2,top+2,right-1,top+2),fill=tint)
                if b%5 in (0,4):
                    e.rectangle((left+px-3,top+3,right,bottom),fill=tuple(round(v*.38) for v in tint))
    mat=mesh.material('延安室内 · 港陆连排办公玻璃与银灰铝挂板',metal=.75,rough=.83,
                      texture=png(base),emissive='#b2aca0',emissive_texture=png(lights))
    data=png(surface)
    texture_index=mesh.images.setdefault(data,len(mesh.images))
    mesh.materials[mat]['pbrMetallicRoughness']['metallicRoughnessTexture']={'index':texture_index}
    return mat


def wrapped(mesh, ring, low,high, mat, u, floor_low,floor_high, roof, recessed=None):
    for i,e in enumerate(faces(ring)):
        material=recessed if recessed and 1<=i<=6 else mat
        e.face(mesh,material,0,e.length,low,high,uv=[(u[i],1-floor_low/36),(u[i+1],1-floor_low/36),
               (u[i+1],1-floor_high/36),(u[i],1-floor_high/36)])
    mesh.cap(roof,ring,high)


def harbour_ring(mesh,rings,walls):
    podium,tower=rings
    metal=masonry(mesh,'港陆 · 哑光银灰金属压顶','#acb3b1',.46)
    roof=masonry(mesh,'港陆 · 屋面板与设备层','#68716f',.78)
    frame=masonry(mesh,'港陆 · 深灰铝框','#626d6e',.45)
    glass=mesh.material('港陆 · 竖向冠部镀膜玻璃','#59686c',.53,.29)
    shadow_glass=mesh.material('港陆 · 两道空中凹槽背面烟灰玻璃','#354044',.19,.49)
    lobby=lantern(mesh,'港陆 · 二层通高入口','#636a65','#8a876d',True)
    edge_light=lantern(mesh,'港陆 · 顶冠窄边洗光','#afbab6','#858b79')
    level=[0,5.10,9.58,14.05,18.35,22.43]+[22.43+(f-5)*3.66 for f in range(6,37)]
    def mapping(ring):
        cumulative=[0]
        for e in faces(ring):cumulative.append(cumulative[-1]+e.length)
        return cumulative[-1],[s/cumulative[-1] for s in cumulative]
    per,u=mapping(tower)
    _,podium_u=mapping(podium)
    facade=curtain_wall(mesh,per)
    wrapped(mesh,podium,0,level[5],facade,podium_u,0,5,roof)
    add_wall(walls,podium,0,level[5])
    ce=center(tower)
    recess=[];core=[]
    for i,(x,z) in enumerate(tower):
        dep={1:.06,2:.25,3:.38,4:.43,5:.40,6:.18}.get(i,0)
        recess.append((x+(ce[0]-x)*dep,z+(ce[1]-z)*dep))
        offset={0:.09,1:.19,2:.25,3:.27,4:.26,5:.24,6:.19,7:.15}.get(i,.075)
        core.append((x+(ce[0]-x)*offset,z+(ce[1]-z)*offset))
    for lower,upper,ring in ((5,17,tower),(17,21,recess),(21,22,tower),
                             (22,26,recess),(26,27,tower),(27,36,core)):
        wrapped(mesh,ring,level[lower],level[upper],facade,u,lower,upper,roof,
                recessed=shadow_glass if ring is recess else None)
        add_wall(walls,ring,level[lower],level[upper])
        if lower in (21,26):
            # Slabs bridge the deep openings in front of the setback curtainwall.
            mesh.cap(roof,ring,level[lower])
            belt(mesh,ring,metal,level[lower]-.15,.30,.13,sides=range(1,7))
        if ring is recess:
            for j,e in enumerate(faces(ring)):
                if 1<=j<=6:
                    for x in np.arange(.28,e.length-.16,1.58):
                        rod(mesh,frame,e.point(x,level[lower],.06),e.point(x,level[upper],.06),.10)
    for j,e in enumerate(faces(podium)):
        if j in (0,3,4,11,21) and e.length>6:
            n=max(2,round(e.length/2.15));pitch=e.length/n
            for i in range(n):
                pane(mesh,e,lobby,(i+.5)*pitch,pitch*.955,.32,5.28,.041,frame)
            block(mesh,metal,e,0,e.length,-.1,1.33,5.32,5.64)
    # Upper glazing rises into a curved, asymmetric crown. The section facing
    # the broad round street corner crests at the mast; its opposite edge drops.
    base_tip=tower[4];delta=np.subtract(base_tip,ce);delta=delta/np.linalg.norm(delta)
    side=np.array([-delta[1],delta[0]])
    def crest(pt):
        direction=np.subtract(pt,ce)
        return 147.4+.42*float(np.dot(delta,direction))-.010*float(np.dot(side,direction))**2
    ceiling=[]
    for e in faces(core):
        divisions=max(1,math.ceil(e.length/1.7))
        for j in range(divisions):
            a,b=e.length*j/divisions,e.length*(j+1)/divisions
            A=e.point(a,0)[::2];B=e.point(b,0)[::2]
            ya,yb=crest(A),crest(B);ceiling.append(e.point(a,ya))
            mesh.quad(glass,e.point(a,level[36]),e.point(b,level[36]),e.point(b,yb),e.point(a,ya))
            # Light travels along the edge. Vertical folds remain neutral in daylight.
            rod(mesh,metal,e.point(a,level[27],.095),e.point(a,ya,.095),.16)
            rod(mesh,edge_light,e.point(a,ya,.04),e.point(b,yb,.04),.25)
    for A,B in zip(ceiling,ceiling[1:]+ceiling[:1]):
        mesh.triangle(roof,A,B,(ce[0],crest(ce),ce[1]))
    add_wall(walls,core,level[36],147.9)
    x,z=base_tip
    top=crest(base_tip)
    # The slender vertical rib is visible in both large sky-slots. It meets
    # the crown at the front instead of balancing a centered pole on a flat roof.
    foot=scaled(tower,.064,origin=base_tip)
    mesh.prism(frame,foot,level[5],top)
    mesh.walls(metal,foot,top,top+1.9,scaled(foot,.63))
    round_post(mesh,metal,x+.38*(ce[0]-x)/18,z+.38*(ce[1]-z)/18,top+1.5,178,.32,.07)


def cotton_exchange(mesh,rings,walls):
    ring,=rings
    wall=wash_material(mesh,'纱布交易所 · 米灰水刷石','#bbb9ac')
    stone=masonry(mesh,'纱布交易所 · 浅灰斧剁石和檐部','#c8c6b9')
    seam=masonry(mesh,'纱布交易所 · 石缝与窗洞侧壁','#918e81')
    roof=masonry(mesh,'纱布交易所 · 内庭屋面','#767772')
    glass=historic_glass(mesh,'纱布交易所 · 灰绿钢窗玻璃',(113,127,115),(161,165,149),
                         (.32,.66),(.25,.56,.79))
    skylight=mesh.material('纱布交易所 · 内庭采光顶玻璃','#7b8980',.31,.44)
    frame=masonry(mesh,'纱布交易所 · 浅灰钢窗框','#adafa2',.53)
    gate=masonry(mesh,'纱布交易所 · 哑光装饰铜门','#7b6a4c',.53)
    entry=lantern(mesh,'纱布交易所 · 侧门厅','#626359','#736f58',True)
    trim=lantern(mesh,'纱布交易所 · 檐与门楼小投光','#b2ae98','#897b5d')
    edges=faces(ring);front=edges[4]
    wallskin(mesh,ring,0,15.48,wall,4.2,roof)
    add_wall(walls,ring,0,15.48)
    for y,t,d in ((.32,.16,.13),(5.50,.29,.42),(5.90,.15,.53),(13.25,.31,.42),
                  (13.63,.26,.56),(15.21,.20,.40),(15.46,.19,.51)):
        belt(mesh,ring,stone,y,t,d)
    for idx,e in enumerate(edges):
        n=max(1,round(e.length/4.78));bay=e.length/n
        if e.length<5:continue
        side=idx in (0,4,5)
        for k in range(n):
            x=(k+.5)*bay
            if idx==4 and abs(x-e.length*.55)<5.72:
                continue
            pane(mesh,e,glass,x,bay*.54,.63,2.50,.06,frame)
            pane(mesh,e,glass,x,bay*.55,3.44,4.89,.06,frame)
            for y in (6.46,10.05):
                w=bay*.61
                pane(mesh,e,glass,x,w,y,y+2.38,.07,frame)
                for s in (x-w*.55,x+w*.55):
                    block(mesh,stone,e,s-.075,s+.075,.03,.17,y-.17,y+2.49)
                block(mesh,stone,e,x-w*.58,x+w*.58,.02,.23,y-.16,y+.05)
                edge_head=y+2.48
                block(mesh,stone,e,x-w*.57,x+w*.57,.04,.29,edge_head,edge_head+.11)
            if idx in (0,4):
                pane(mesh,e,glass,x,bay*.42,14.04,14.86,.06,frame)
            if side:
                block(mesh,stone,e,k*bay,k*bay+.28,.02,.29,6.04,13.24)
                if idx in (0,4):
                    for y in (1.11,2.03,2.92,3.80,4.67):
                        e.face(mesh,seam,k*bay,k*bay+.80,y,y+.038,.042)
        if side:
            for y in (5.85,13.49):
                for x in np.arange(.22,e.length-.14,.51):
                    block(mesh,stone,e,x-.10,x+.10,.13,.46,y-.20,y+.01)
    L=front.length;m=L*.55;w=5.86
    # Projecting central bay, its tall bronze doors and the narrow windows to
    # either side are visible immediately off the start line on the elevated road.
    block(mesh,stone,front,m-w,m+w,-.08,.63,.10,15.59)
    block(mesh,seam,front,m-1.96,m+1.96,.65,.74,.46,3.62)
    pane(mesh,front,entry,m,3.28,.51,3.47,.77,gate)
    for side in (-1,1):
        x=m+side*1.46
        rod(mesh,gate,front.point(x,.53,.81),front.point(x,3.40,.81),.09,6)
        for k in range(5):
            pos=m+side*(.25+.27*k)
            rod(mesh,gate,front.point(pos,.58,.84),front.point(pos,3.39,.84),.064,5)
        for k in range(10):
            a=2*math.pi*k/10;b=2*math.pi*(k+1)/10
            rod(mesh,gate,front.point(m+side*.77+.43*math.cos(a),1.89+.43*math.sin(a),.87),
                front.point(m+side*.77+.43*math.cos(b),1.89+.43*math.sin(b),.87),.076,5)
        for sx,r in ((m+side*2.27,.32),(m+side*4.78,.24)):
            cx,_,cz=front.point(sx,0,.80)
            round_post(mesh,stone,cx,cz,.38,5.30,r,r*.86,14)
            round_post(mesh,stone,cx,cz,.32,.55,r*1.26,r,14)
            block(mesh,stone,front,sx-r*1.23,sx+r*1.23,.63,1.18,5.12,5.41)
            for q in (-1,1):
                tip=sx+q*r*.84
                rod(mesh,seam,front.point(tip,5.06,1.09),front.point(tip+q*.14,5.21,1.09),.11)
        pane(mesh,front,glass,m+side*3.62,1.07,.64,2.68,.73,frame)
        # A deep incised stone arch over a rectangular opening on each return.
        for y in (6.45,10.08):
            pane(mesh,front,glass,m+side*4.57,1.05,y,y+2.28,.71,frame)
            for d in (-1,1):
                rod(mesh,seam,front.point(m+side*4.57+d*.40,y+2.54,.77),
                    front.point(m+side*4.57+d*1.0,y+3.22,.77),.087)
    for y in (3.73,4.50):
        block(mesh,stone,front,m-1.89,m+1.89,.72,.96,y,y+.13)
    # The upper oriel changes plane twice. Window panes, jambs and lintels
    # therefore keep their own orientation when seen obliquely from the road.
    oriel=[front.point(m+s,0,d)[::2] for s,d in ((-2.38,.65),(-1.57,1.59),(1.57,1.59),
                                                   (2.38,.65),(2.38,.50),(-2.38,.50))]
    mesh.prism(stone,oriel,6.04,13.33)
    for e in faces(oriel)[:3]:
        for y in (6.42,9.87):
            pane(mesh,e,glass,e.length/2,e.length*.70,y,y+2.43,.055,frame)
    for y in (6.03,9.72,13.17):belt(mesh,oriel,stone,y,.20,.16)
    for y,t,d in ((5.57,.30,1.15),(5.92,.18,1.32),(13.33,.36,1.02),
                  (13.73,.25,1.28),(15.35,.34,1.08)):
        block(mesh,stone,front,m-w-.15,m+w+.15,.48,d,y,y+t)
    for k in range(25):
        x=m-w+(k+.5)*2*w/25
        block(mesh,stone,front,x-.102,x+.102,.72,1.25,13.86,14.15)
    for side in (-1,1):
        pane(mesh,front,glass,m+side*3.91,1.28,14.36,15.36,.68,frame)
        # Both lower cornice returns stop below the central broken pediment.
        left,right=sorted((m+side*w,m+side*2.72))
        block(mesh,stone,front,left,right,.62,1.17,15.80,16.20)
    mesh.triangle(stone,front.point(m-w,16.07,.74),front.point(m+w,16.07,.74),front.point(m,18.41,.74))
    for side in (-1,1):
        for dy,diameter in ((0,.23),(.24,.18)):
            rod(mesh,stone,front.point(m+side*w,16.08+dy,1.13),front.point(m,18.42+dy,1.13),diameter,5)
    # The sixth storey extends behind the street parapet rather than producing
    # another identical window row above the double-height entrance.
    upper=scaled(ring,.79);wallskin(mesh,upper,15.48,18.27,wall,3.6,roof)
    belt(mesh,upper,stone,18.18,.22,.18);add_wall(walls,upper,15.48,18.40)
    for e in faces(upper):
        for x in np.arange(2.1,e.length-1.0,3.62):
            pane(mesh,e,glass,x,1.35,16.15,17.40,.05,frame)
    # South-west corner: an octagonal lantern supports a ribbed low dome.
    # A broader shape at the cornice helps the cylinder emerge from the street wing.
    cx,cz=-1266.30,-798.05
    angle=math.atan2(ring[1][1]-cz,ring[1][0]-cx)
    octagon=circle(cx,cz,4.44,8,angle)
    mesh.prism(stone,octagon,15.38,16.60);add_wall(walls,octagon,15.38,21.71)
    mesh.prism(seam,circle(cx,cz,3.21,16,angle),16.47,20.74)
    for k,(x,z) in enumerate(circle(cx,cz,3.82,8,angle)):
        round_post(mesh,stone,x,z,16.62,20.58,.27,.22,10)
        round_post(mesh,stone,x,z,20.43,20.71,.29,.38,10)
    for e in faces(octagon):
        fanlight(mesh,e,glass,stone,frame,e.length*.50,e.length*.56,17.10,19.02,.68,-.46)
    mesh.prism(stone,scaled(octagon,1.04),20.61,21.01)
    profile=[(21.01,4.05),(21.36,4.02),(22.02,3.85),(22.74,3.40),(23.44,2.58),
             (23.95,1.57),(24.24,.53)]
    for (y,r),(Y,R) in zip(profile,profile[1:]):
        a,b=circle(cx,cz,r,24,angle),circle(cx,cz,R,24,angle)
        mesh.walls(stone,a,y,Y,b)
        for k in range(0,24,3):
            rod(mesh,trim,(a[k][0],y+.02,a[k][1]),(b[k][0],Y+.02,b[k][1]),.085)
    round_post(mesh,gate,cx,cz,24.23,24.78,.37,.20)
    round_post(mesh,gate,cx,cz,24.74,27.76,.07,.023,7)
    # The 2026 aerial shows a longitudinal top light within the inner roof.
    ridge=[(-1265.45,-848.70),(-1259.57,-849.70),(-1254.13,-829.62),(-1260.04,-828.43)]
    mesh.prism(seam,ridge,18.30,18.63)
    mesh.cap(skylight,scaled(ridge,.94),18.66)
    for y in (5.85,13.77):
        rod(mesh,trim,front.point(0,y,.49),front.point(L,y,.49),.08)


MODELS={'dashijie':great_world,'concert-hall':concert_hall,'harbour-ring':harbour_ring,
        'chung-wai':chung_wai,'cotton-exchange':cotton_exchange}


def closest_station(track, anchor):
    best=None
    station=0
    for A,B in zip(track,track[1:]):
        dx,dz=B[0]-A[0],B[1]-A[1];sq=dx*dx+dz*dz
        if not sq:continue
        t=max(0,min(1,((anchor[0]-A[0])*dx+(anchor[1]-A[1])*dz)/sq))
        point=[A[0]+t*dx,A[1]+t*dz]
        distance=math.dist(anchor,point)
        if best is None or distance<best[0]:
            best=distance,station+t*math.sqrt(sq),point
        station+=math.sqrt(sq)
    return best


def build(selected):
    sites=json.loads(SURVEY.read_text())
    course=ROOT/'dist/assets/routes/yanan-central'
    city=json.loads((course/'city.json').read_text())
    rings_by_id={b[5]:b[2] for b in city['buildings']}
    track=json.loads((course/'track.json').read_text())['points']
    OUT.mkdir(exist_ok=True,parents=True)
    for key,make in MODELS.items():
        if selected and selected!=key:continue
        record=sites[key];ids=record['ids'];rings=[rings_by_id[i] for i in ids]
        points=[p for r in rings for p in r]
        bounds=[min(p[0] for p in points),min(p[1] for p in points),max(p[0] for p in points),max(p[1] for p in points)]
        origin=[round((bounds[0]+bounds[2])/2,2),round((bounds[1]+bounds[3])/2,2)]
        slug='yanan-east-'+key
        site={'id':slug,'name':record['name'],'district':'黄浦 · 延安东路','address':record['address'],
              'origin':origin,'replaceIds':ids,'bounds':bounds,'walls':[],
              'floors':record['floors'],'lighting':record['lighting'],'accuracy':record['accuracy'],
              'sources':list(record['sources'])}
        site['sources'] += [
            {'name':'上海市测绘院 · 2026年上海影像','url':'https://map4.shanghai-map.net/arcgis/rest/services/shyx2026/MapServer','use':'真实地块和当前主楼、转角及屋顶布局。影像用于比对。'},
            {'name':'上海市绿化和市容管理局 · 延安高架路沿线景观照明专项设计','url':GUIDE+'#page=43','use':'沿线景观照明设计，文化建筑常态照明与节庆分级。'}]
        for oid in ids:
            site['sources'].append({'name':'OpenStreetMap contributors · 建筑轮廓','url':f'https://www.openstreetmap.org/way/{oid}',
                                    'use':'2026-11-29 上海 OSM 数据，建筑轮廓或独立建筑部件。ODbL 1.0。'})
        distance,station,point=closest_station(track,origin)
        site['arrival']={'point':[round(v,2) for v in point],'street':'延安高架路（延安东路段）',
                         'courseMeters':round(station,1),'distanceToBuildingCenter':round(distance,1)}
        mesh=StreetMesh(site)
        make(mesh,rings,site['walls'])
        vertices=[v for _,vv,_ in mesh.batches.values() for v in vv]
        assert all(math.isfinite(f) for v in vertices for f in v),slug
        site['bounds']=[round(min(v[0] for v in vertices)+origin[0],2),
                        round(min(v[2] for v in vertices)+origin[1],2),
                        round(max(v[0] for v in vertices)+origin[0],2),
                        round(max(v[2] for v in vertices)+origin[1],2)]
        site['geometry']={'heightMeters':round(max(v[1] for v in vertices),2),
                          'triangles':sum(len(f)//3 for _,_,f in mesh.batches.values()),
                          'primitives':len(mesh.batches),'floorCountBasis':'以上资料逐栋标注；屋顶构筑物与房屋层数分开。'}
        path=OUT/(slug+'.glb')
        mesh.write(path)
        subprocess.run(['node',str(Path(__file__).with_name('compress_circuit_models.mjs')),str(path)],check=True)
        site['sha256']=hashlib.sha256(path.read_bytes()).hexdigest()
        (OUT/(slug+'.json')).write_text(json.dumps(site,ensure_ascii=False,separators=(',',':'))+'\n')


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--only',choices=MODELS)
    build(cli.parse_args().only)

