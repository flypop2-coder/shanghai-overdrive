"""Bake the Garden Bridge steelwork and footways against the existing Shanghai road frame.

Run with NumPy, Pillow, mapbox-earcut and the game's npm dependencies. The checked-in
pier is the levelled, indexed cutwater from Taikonaut's 2007 public model. No photo
from the archive, lighting contractor or road authority is republished as a texture.
"""
import hashlib
import io
import json
import math
import struct
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from build_pudong_residences import ResidentialMesh


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/assets/shanghai/bridges'
LAYOUT = json.loads((ROOT / 'src/waibaidu-bridge-layout.json').read_text())
PIER = json.loads((ROOT / 'tools/surveys/waibaidu-original-pier.json').read_text())
X, Y, Z = np.eye(3)
BRIDGE = 'waibaidu-bridge'


def png(array):
    im = array if isinstance(array, Image.Image) else Image.fromarray(np.uint8(array))
    buffer = io.BytesIO()
    im.save(buffer, 'PNG', optimize=True)
    return buffer.getvalue()


def timber():
    # Plank ends, grain and fasteners are in real-world repeating UV metres.
    w, h = 384, 256
    y, x = np.mgrid[:h, :w]
    rng = np.random.default_rng(1907)
    phase = y * .96 + 1.3 * np.sin(x * .047) + 2.2 * np.sin(x * .017 + y * .09)
    grain = 2.9 * np.sin(phase) + 1.65 * np.cos(phase * 3.2) + rng.normal(0, 1.8, (h,w))
    row = y // 32
    grain += np.array([3,-2,5,0,-3,2,1,-1])[row] + np.where(y % 32 < 2, -26, 0)
    for sx in (18, w - 18):
        r = np.hypot(x - sx, (y + 16) % 32 - 16)
        grain[r < 1.4] -= 33
    return png(np.clip(np.array([132,120,102]) + grain[:,:,None], 0, 255))


def riveted_cover():
    # A strip across a 0.5-m plate, tiling every 0.62 m along the member.
    # The heads are just centimetres across and mip down to plain steel at distance.
    yy,xx=np.mgrid[:128,:96]
    rng=np.random.default_rng(17)
    tone=rng.normal(0,1.15,xx.shape)
    tone+=np.where((xx>6)&(xx<89),2,-3)
    for rx in (8,87):
        for ry in (8,40,72,104):
            dx,dy=xx-rx,yy-ry
            radius=np.hypot(dx,dy)
            tone+=np.where(radius<3.8,9-.11*radius**2-3.9*(dx+dy),0)
            tone-=np.where((radius>=3.6)&(radius<4.3),10,0)
    return png(np.clip(np.array([133,140,144])+tone[:,:,None],0,255))


def inscription():
    # On the actual rusticated tablet the bridge name is on the right, with the
    # smaller year on the left. The central attached column is geometry. Keep
    # all the stone joints between the raised letters visible through alpha.
    im=Image.new('RGBA',(384,512),(0,0,0,0))
    dr=ImageDraw.Draw(im)
    candidates=['/System/Library/Fonts/Supplemental/Songti.ttc',
                '/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc',
                '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc']
    fontfile=next(p for p in candidates if Path(p).exists())
    for words,xx,y0,spacing,size in [('外白渡桥',296,80,105,77),('一九〇七年',89,244,44,37)]:
        font=ImageFont.truetype(fontfile,size)
        for i,char in enumerate(words):
            y=y0+i*spacing
            dr.text((xx+2,y+3),char,font=font,fill='#69553a',anchor='mm',stroke_width=1)
            dr.text((xx,y),char,font=font,fill='#cbac68',anchor='mm')
    return png(im)


class GardenBridge:
    def __init__(self):
        north, south = np.array(LAYOUT['axis'])
        self.cx, self.cz = (north+south)/2
        self.length = np.linalg.norm(south-north)
        self.dx, self.dz = (south-north)/self.length
        self.c = LAYOUT['roadWidth']/2
        self.w = self.c+LAYOUT['sidewalkWidth']
        self.xtruss = LAYOUT['trussSpacing']/2
        self.lower = LAYOUT['bottomChordY']
        self.deck_y = LAYOUT['deckY']
        self.span = LAYOUT['spanLength']
        self.height = LAYOUT['topChordHeights']
        self.gap = LAYOUT['bearingGap']
        self.panel = self.span/(len(self.height)-1)
        self.site = {'id':BRIDGE,'name':'外白渡桥 · 两跨铆接钢桁架','district':'苏州河桥梁','origin':[self.cx,self.cz]}
        self.m = ResidentialMesh(self.site)
        m = self.m.material
        self.steel = m('铆接钢材 · 银灰色保护漆','#82898c',metal=.28,rough=.65,emissive='#77573f')
        self.web = m('构件腹板 · 遮蔽面','#596369',metal=.22,rough=.70,emissive='#291f18')
        self.angle = m('轧制翼缘及热铆节点板','#92999b',metal=.27,rough=.65,emissive='#8b613d')
        self.head = m('圆头铆钉、螺帽与灯夹具','#606a6d',metal=.28,rough=.62)
        self.wash = m('上弦侧面 · 琥珀色洗光','#909596',metal=.21,rough=.66,emissive='#b98245')
        self.transverse = m('横联与拱托 · 暖白色反照','#858c8d',metal=.24,rough=.63,emissive='#8b7760')
        self.lamp = m('桥面白色投光灯透镜','#c8c9bf',rough=.46,emissive='#fff0cc')
        self.rails = m('人行道铁栏及低位护栏','#4a4e50',metal=.23,rough=.68,emissive='#3e3023')
        self.wood = m('外挑木栈道 · 顺板纹和固定钉',texture=timber(),rough=.90)
        self.granite = m('桥堍花岗石','#b5b3a7',rough=.91,emissive='#322c24')
        self.joint = m('石缝、桥底和橡胶支座','#5d6060',rough=.89)
        self.curb = m('桥缘磨石','#a4a099',rough=.89)
        self.yellow = m('临车行道黄色缘石','#b8a040',rough=.86)
        self.piermat = m('河心圆头混凝土墩','#837e74',rough=.95,emissive='#4f3a2a')
        self.tablet = m('鎏金桥名及建造年份',texture=inscription(),metal=.22,rough=.64)
        self.m.materials[self.tablet].update(alphaMode='MASK',alphaCutoff=.45)
        self.cover = m('上弦封板铆钉双排',texture=riveted_cover(),metal=.26,rough=.64,emissive='#9f7241')

        # Floodlit external members change colour together. The road lamps and
        # interior portal soffits retain their own warm-white output.
        for mat in (self.steel,self.angle,self.wash,self.cover):
            self.m.materials[mat]["extras"] = {"suzhouFloodlight":"garden-steel"}

    def world(self, p):
        x, y, s = p
        return (self.cx+self.dz*x+self.dx*s, y, self.cz-self.dx*x+self.dz*s)

    def quad(self, mat, a,b,c,d,uv=None):
        self.m.quad(mat, *(self.world(p) for p in (a,b,c,d)), uv=uv)

    def tri(self, mat, a,b,c):
        self.m.triangle(mat, self.world(a),self.world(b),self.world(c))

    def prism(self, mat, a,b, e,f, ends=True):
        """Solid prismatic member; e and f are half-section vectors."""
        a,b=np.asarray(a),np.asarray(b)
        ring=[e+f,-e+f,-e-f,e-f]
        for i,k in enumerate(ring):
            n=ring[(i+1)%4]
            self.quad(mat,a+k,a+n,b+n,b+k)
        if ends:
            self.quad(mat,*(a+p for p in ring[::-1]))
            self.quad(mat,*(b+p for p in ring))

    def box(self, mat, x0,x1, y0,y1, s0,s1):
        x,s=(x0+x1)/2,(s0+s1)/2
        self.prism(mat,(x,y0,s),(x,y1,s), X*((x1-x0)/2), Z*((s1-s0)/2))

    def flat_bar(self,mat,a,b,width,normal):
        # Flat straps need the physical silhouette of a strip with air between
        # adjoining straps. Both faces share one two-sided quad on mobile.
        a,b=np.asarray(a),np.asarray(b)
        r=np.cross(normal,b-a)
        r*=width/(2*np.linalg.norm(r))
        self.quad(mat,a-r,a+r,b+r,b-r)

    def channel(self, mat, a,b, breadth,depth, outward=X):
        a,b=np.array(a),np.array(b)
        v=b-a
        v=v/np.linalg.norm(v)
        n=outward-outward.dot(v)*v
        n/=np.linalg.norm(n)
        q=np.cross(v,n)
        self.prism(mat,a,b,n*.022,q*(depth/2),ends=False)
        for j in (-1,1):
            r=q*j*(depth/2-.022)
            self.prism(mat,a+r,b+r,n*(breadth/2),q*.022,ends=False)

    def laced(self, a,b, breadth,depth, face, *, plane=X, pitch=.40):
        # A built-up member has two open faces, paired angles and diagonal
        # flat battens. Keep the holes and shadows visible when viewed on foot.
        a,b=np.array(a),np.array(b)
        length=np.linalg.norm(b-a)
        v=(b-a)/length
        n=plane-v*(plane@v)
        n/=np.linalg.norm(n)
        q=np.cross(v,n)
        steps=max(1,round(length/pitch))
        # Longitudinal angles and diagonal lacing can be seen on the four
        # exposed sides of the verticals. The approaching driver sees straight
        # through both front faces instead of meeting a solid rectangular web.
        surfaces=[(n,q,breadth,depth)]
        if plane is not Y:
            surfaces.append((q,n,depth,breadth))
        for normal,width_dir,thickness,width in surfaces:
            for side in (-1,1):
                offset=side*normal*(thickness/2)
                for j in (-1,1):
                    e=offset+width_dir*j*(width/2-.028)
                    self.flat_bar(face,a+e,b+e,.056,normal)
                p=a+offset-width_dir*width*.41
                for i in range(1,steps+1):
                    r=a+offset+(b-a)*i/steps+width_dir*width*.41*(1 if i%2 else -1)
                    self.flat_bar(face,p,r,.035,normal)
                    p=r

    def rivet(self, x,y,s,side,r=.023):
        # Domed heads placed on the joint plates. Small fasteners on the timber
        # are baked instead. Neither is as large as a distant structural bolt.
        center=np.array((x,y,s))
        outer=center+X*side*r*.52
        ring=[center+Y*(r*math.cos(a*math.pi/3))+Z*(r*math.sin(a*math.pi/3)) for a in range(6)]
        for i,p in enumerate(ring):
            self.tri(self.head,p,ring[(i+1)%6],outer)

    def gusset(self,x,y,s,side,upper):
        # Flared cover plates lie on either face of each panel point.
        h=1 if not upper else -1
        for facing in (-1,1):
            xx=x+facing*.285
            uv=[(-.41,-.10),(.40,-.10),(.51,.13),(.24,.48),(-.26,.48),(-.49,.14)]
            pts=[(xx,y+h*v,s+u) for u,v in uv]
            for j in range(1,len(pts)-1):
                self.tri(self.angle,pts[0],pts[j],pts[j+1])
            for row in range(2):
                for ds in (-.31,-.11,.11,.31):
                    self.rivet(xx+facing*.005,y+h*(.035+.16*row),s+ds,facing)

    def side(self,x,side,z0):
        low=[np.array((x,self.lower,z0+i*self.panel)) for i in range(12)]
        top=[p+Y*h for p,h in zip(low,self.height)]
        self.channel(self.steel,low[0],low[-1],.49,.39)
        for i in range(11):
            a,b=top[i:i+2]
            # End posts and upper chord have continuous cover plates along both
            # faces. The slimmer lower and diagonal members preserve transparency.
            self.channel(self.angle if i in (0,10) else self.wash,a,b,.56,.48)
            v=(b-a)/np.linalg.norm(b-a)
            q=np.cross(v,X)
            lip=side*X*.248
            repeats=np.linalg.norm(b-a)/.62
            uv=[(0,0),(0,repeats),(1,repeats),(1,0)]
            self.quad(self.cover,a+lip-q*.205,b+lip-q*.205,b+lip+q*.205,a+lip+q*.205,uv)
            if i in (0,10):
                # The broad outer face of each sloping end post is prominent
                # through the driver's windshield.
                e=q*(.48/2+.0015)
                self.quad(self.cover,a+e-X*.279,b+e-X*.279,b+e+X*.279,a+e+X*.279,uv)
        for i in range(1,11):
            self.laced(low[i],top[i],.42,.32,self.steel)
            self.gusset(x,low[i][1],low[i][2],side,False)
            self.gusset(x,top[i][1],top[i][2],side,True)
        # 1977 elevation: only the inner seven panels carry full X bracing.
        # The neighbouring panel at either end has one diagonal to the chord.
        for i in range(1,10):
            if i<9:
                self.laced(top[i],low[i+1],.32,.255,self.steel,pitch=.43)
            if i>1:
                self.laced(low[i],top[i+1],.32,.255,self.steel,pitch=.43)
        for end in (0,11):
            s=low[end][2]
            self.box(self.web,x-.38,x+.38,.66,1.16,s-.30,s+.30)
            self.box(self.angle,x-.48,x+.48,.59,.70,s-.39,s+.39)

    def portals(self,z0):
        for i in range(1,11):
            s=z0+i*self.panel
            y=self.lower+self.height[i]
            bottom=y-LAYOUT['portalBeamDepth']
            l,r=-self.xtruss,self.xtruss
            for alt in (y,bottom):
                self.prism(self.transverse,(l,alt,s),(r,alt,s),Z*.155,Y*.055)
            for side in (-1,1):
                z=s+.125*side
                n=27
                for j in range(n):
                    a=(l+(r-l)*j/n,bottom+.045 if j%2==0 else y-.045,z)
                    b=(l+(r-l)*(j+1)/n,bottom+.045 if j%2 else y-.045,z)
                    self.flat_bar(self.transverse,a,b,.055,Z)
            # The 2009 restoration returned curved knee braces to the portals.
            # Two concentric quarter-arcs form an open, riveted haunch on each side.
            for side in (-1,1):
                for radius in (1.58,1.79):
                    ctr=self.xtruss-radius
                    previous=None
                    for j in range(10):
                        t=(math.pi/2)*j/9
                        center=np.array((side*(ctr+radius*math.cos(t)),bottom-radius+radius*math.sin(t),s))
                        radial=np.array((side*math.cos(t),math.sin(t),0.))
                        ring=[center+Z*off+radial*depth for off,depth in
                              ((-.082,-.048),(.082,-.048),(.082,.048),(-.082,.048))]
                        if previous:
                            for k in range(4):
                                n=(k+1)%4
                                self.quad(self.transverse,previous[k],previous[n],ring[n],ring[k])
                        previous=ring
                for j in (2,5,8,11):
                    t=(math.pi/2)*j/12
                    def knee(rad):
                        return (side*(self.xtruss-rad+rad*math.cos(t)),bottom-rad+rad*math.sin(t),s)
                    self.flat_bar(self.angle,knee(1.58),knee(1.79),.085,Z)
                if i in (1,4,7,10):
                    self.box(self.web,side*4.94-.13,side*4.94+.13,bottom+.07,bottom+.21,s-.17,s+.17)
                    self.box(self.lamp,side*4.94-.09,side*4.94+.09,bottom+.055,bottom+.074,s-.125,s+.125)
            # Gusseted end connections of each transverse lattice frame are
            # broad enough to be seen from the road on the street-level images.
            for side in (-1,1):
                for face in (-1,1):
                    xx=side*(self.xtruss-.03); zz=s+face*.162
                    self.quad(self.angle,(xx,y+.014,zz),(xx-side*.48,y+.014,zz),
                              (xx-side*.34,bottom+.08,zz),(xx,bottom-.16,zz))
                    for dx,dy in ((.10,.12),(.32,.12),(.12,.43)):
                        x=xx-side*dx; v=y-dy; tip=(x,v,zz+face*.018)
                        for k in range(6):
                            a=k*math.pi/3; b=(k+1)*math.pi/3
                            self.tri(self.head,(x+.026*math.cos(a),v+.026*math.sin(a),zz),
                                     (x+.026*math.cos(b),v+.026*math.sin(b),zz),tip)
            if i<10:
                nexty=self.lower+self.height[i+1]
                for side in (-1,1):
                    # Upper lateral system lies along the changing chord profile.
                    a=(side*self.xtruss,y+.10,s)
                    b=(-side*self.xtruss,nexty+.10,s+self.panel)
                    self.laced(a,b,.124,.19,self.transverse,plane=Y,pitch=.63)

    def floors(self):
        start,end=-self.length/2,self.length/2
        h=self.deck_y
        # The road and all paint are owned by the gameplay road. The darker
        # structural slab sits below it at the old GLB's measured top level.
        self.box(self.web,-self.c,self.c,h-.20,h,start,end)
        for sign in (-1,1):
            inner,outer=self.c*sign,self.w*sign
            prev=None
            for s,y in [(start,h),(start+2.28,h+.16),(end-2.28,h+.16),(end,h)]:
                if prev:
                    t,v=prev
                    a,b=(inner,v,t),(outer,v,t)
                    c,d=(outer,y,s),(inner,y,s)
                    uv=[(abs(x)/3.6,z/1.17) for x,_,z in (a,b,c,d)]
                    self.quad(self.wood,a,b,c,d,uv=uv)
                    self.quad(self.web,b,c,(outer,y-.30,s),(outer,v-.30,t))
                    # A narrow bevel keeps the yellow kerb inside the walk.
                    ri=inner+sign*.18
                    self.quad(self.curb,a,(ri,v,t),(ri,y,s),d)
                    self.quad(self.yellow,(inner,h-.075,t),a,d,(inner,h-.075,s))
                prev=s,y
            hrail=h+.16
            self.channel(self.steel,(outer,h-.17,start),(outer,h-.17,end),.19,.30)
            for y in (hrail+.12,hrail+.89,hrail+1.05):
                self.prism(self.rails,(outer,y,start),(outer,y,end),X*.034,Y*.037)
            sections=round(self.length/1.55)
            step=self.length/sections
            for i in range(sections+1):
                s=start+i*step
                self.box(self.rails,outer-.036,outer+.036,hrail-.08,hrail+1.07,s-.035,s+.035)
                if i==sections:continue
                for k in range(1,8):
                    zs=s+step*k/8
                    self.flat_bar(self.rails,(outer,hrail+.11,zs),(outer,hrail+.92,zs),.024,X)
            # Lower geometric rail along the traffic side of the main truss.
            q=(self.xtruss+.35)*sign
            length=2*self.span+self.gap
            s0=-length/2
            for y in (hrail+.17,hrail+.77):
                self.prism(self.rails,(q,y,s0),(q,y,-s0),X*.032,Y*.040)
            for i in range(45):
                s=s0+length*i/44
                self.box(self.rails,q-.038,q+.038,hrail-.01,hrail+.79,s-.03,s+.03)
                if i<44:
                    nexts=s+length/44
                    self.flat_bar(self.rails,(q,hrail+.17,s),(q,hrail+.77,nexts),.031,X)
                    self.flat_bar(self.rails,(q,hrail+.77,s),(q,hrail+.17,nexts),.031,X)
        for k,s in enumerate([-self.gap/2-self.span,-self.gap/2,self.gap/2,self.gap/2+self.span]):
            self.box(self.web,-self.xtruss-.12,self.xtruss+.12,h-.54,h-.20,s-.15,s+.15)
        for zs in [-self.gap/2-self.span, self.gap/2]:
            # Longitudinal stringers and the tapered brackets beneath the
            # cantilever footway, between the floor-beam seats in the section.
            for x in np.linspace(-self.c*.80,self.c*.80,5):
                self.channel(self.web,(x,h-.29,zs),(x,h-.29,zs+self.span),.21,.21)

            for i in range(12):
                s=zs+i*self.panel
                for side in (-1,1):
                    heel=side*(self.xtruss+.08); toe=side*(self.w-.08)
                    for face in (-1,1):
                        self.tri(self.web,(heel,h-.54,s+face*.055),(toe,h-.19,s+face*.055),
                                 (heel,h-.19,s+face*.055))
                self.channel(self.web,(-self.xtruss,h-.36,s),(self.xtruss,h-.36,s),.18,.36,Z)
                for side in (-1,1):
                    self.channel(self.web,(side*self.xtruss,.65,s),(side*self.w,h-.22,s),.12,.16,Z)

    def piers(self):
        v=np.asarray(PIER['vertices'])
        # Retain the curved nose, individual bearing pads and the indexed faces
        # of the public pier. The project water level and existing road datum
        # govern the exposed concrete height, independently of the old scene.
        body=.845
        y=np.interp(v[:,1],[0,body,1],[-5.04,.28,.63])
        points=np.column_stack(((v[:,0]-.5)*19.24,y,(v[:,2]-.5)*2.42))
        for a,b,c in points[np.array(PIER['indices']).reshape(-1,3)]:
            self.tri(self.piermat,a,b,c)
        for sign in (-1,1):
            z=(self.span+self.gap/2)*sign
            self.box(self.piermat,-self.w-.14,self.w+.14,-4.6,.62,min(z-.76*sign,z+4.1*sign),max(z-.76*sign,z+4.1*sign))
            self.box(self.granite,-self.w-.10,self.w+.10,.57,.74,min(z-.68*sign,z+3.2*sign),max(z-.68*sign,z+3.2*sign))
            for side in (-1,1):
                self.stone_marker(side,z,sign)

    def stone_marker(self,side,z,end):
        # The granite monument presents its longer face to the pavement.
        # Bridgehead photographs show recessed name tablets, a straight lintel
        # and rusticated flank returns. Keep the model outboard of the footway.
        x=side*(self.w+.49)
        center=z+end*1.96
        h=self.deck_y+.10
        def block(material,wx,base,top,depth,offset=0,yshift=0):
            self.box(material,x+offset-wx/2,x+offset+wx/2,h+base+yshift,h+top+yshift,center-depth/2,center+depth/2)
        block(self.joint,.84,0,2.82,3.55)
        for i in range(13):
            s0=center-1.81
            y0=h+i*.214
            dividers=[0, .85 if i%2==0 else 1.49, 2.71 if i%2==0 else 2.16, 3.62]
            for a,b in zip(dividers,dividers[1:]):
                self.box(self.granite,x-.45,x+.45,y0,y0+.205,s0+a,s0+b-.008)
        block(self.granite,.97,2.77,2.91,3.71)
        block(self.granite,.94,2.91,3.00,3.69)
        face=-side
        plane=x+face*.457
        p=[(plane,h+.36,center-.74),(plane,h+.36,center+.74),
           (plane,h+2.41,center+.74),(plane,h+2.41,center-.74)]
        uv=[(0,1),(1,1),(1,0),(0,0)] if face==-1 else [(1,1),(0,1),(0,0),(1,0)]
        self.quad(self.tablet,*p,uv=uv)
        for t in (center-.76,center,center+.76):
            # Three engaged half-round shafts divide the two inscribed fields.
            cx=plane
            for i in range(7):
                a=-math.pi/2+math.pi*i/7
                b=a+math.pi/7
                def column(ang,level):
                    return (cx+face*.067*math.cos(ang),level,t+.067*math.sin(ang))
                self.quad(self.granite,column(a,h+.35),column(b,h+.35),column(b,h+2.39),column(a,h+2.39))
            for base,top,w in ((.28,.38,.17),(2.38,2.49,.18)):
                self.box(self.granite,plane-.093,plane+.093,h+base,h+top,t-w/2,t+w/2)
        for base,top,w in ((.18,.33,.96),(2.46,2.55,.92),(2.59,2.68,1.0)):
            self.box(self.granite,plane-.11,plane+.11,h+base,h+top,center-w,center+w)
        for i in range(19):
            t=center-.88+i*(1.76/18)
            self.box(self.granite,plane-.078,plane+.078,h+2.55,h+2.60,t-.026,t+.026)

    def make(self):
        self.floors()
        self.piers()
        for z0 in (-self.span-self.gap/2,self.gap/2):
            self.side(-self.xtruss,-1,z0)
            self.side(self.xtruss,1,z0)
            self.portals(z0)

    def save(self):
        glb=OUT/(BRIDGE+'.glb')
        self.m.write(glb)
        raw=glb.read_bytes()
        g=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
        primitives=g['meshes'][0]['primitives']
        access=g['accessors']
        tris=sum(access[p['indices']]['count']//3 for p in primitives)
        acc=[access[p['attributes']['POSITION']] for p in primitives]
        box=[round(self.cx+min(a['min'][0] for a in acc),3),round(self.cz+min(a['min'][2] for a in acc),3),
             round(self.cx+max(a['max'][0] for a in acc),3),round(self.cz+max(a['max'][2] for a in acc),3)]
        # Compression only repacks original buffers. The helper checks a bitwise
        # round trip using the runtime decoder before writing the final model.
        subprocess.run(['node', str(ROOT/'tools/compress_circuit_models.mjs'),str(glb)],check=True)
        data={
            'id': BRIDGE, 'name':'外白渡桥', 'file': glb.name, 'geoId':'osm/way/815631996',
            'course':'waibaidu', 'roadIds':[27498117], 'axis':LAYOUT['axis'],
            'position':[round(self.cx,6),0,round(self.cz,6)], 'bounds':box,
            'carriagewayWidth':LAYOUT['roadWidth'], 'trussCentreSpacing':LAYOUT['trussSpacing'],
            'mainSpans':[self.span,self.span], 'panelsPerSpan':len(self.height)-1,
            'upperChordHeights':self.height, 'deckTop':self.deck_y,'roadSurface':LAYOUT['roadY'],
            'midPier': 'Taikonaut 原模型子网格434/436/438/440，归一化、扶正、按现有河面标高配准。',
            'sourceMeshTriangles': len(PIER['indices'])//3,
            'rootReplacement':{'url':'assets/routes/north-suzhou/site.glb','root':4,'oldOffsetY':-.80},
            'sources': [
                {'name':"Taikonaut (中国太空人), The Bund Waibaidu Bridge (外白渡桥), 2007",
                 'url':PIER['model'],'assetSha256':PIER['upstreamSha256'],'terms':PIER['license'],
                 'use':'河中墩原始三维形体。用于含新钢桁架、步道和构件的组合游戏场景。'},
                {'name':'上海市档案馆，外白渡桥1905设计图、1977大修图、1907通车及2008年移桥照片',
                 'url':'https://www.shda.gov.cn/archives/gdxw/202601/t20260120_76430.html',
                 'use':'两跨桥身，不等高上弦、每孔11节、端斜杆、非全跨X腹杆及层级。'},
                {'name':'岳贵平、黄慷、张春雷、陈诚，上海市政工程设计研究总院，外白渡桥船移大修保护工程设计（上），2009',
                 'url':'https://doc.xuehai.net/b1ddf795ae8994a953c8c2695.html',
                 'use':'维修设计确定两孔各52.178米、机动车道宽11.2米。'},
                {'name':'亚太地区世界遗产培训与研究中心，上海外白渡桥保护性重建',
                 'url':'https://www.whitr-ap.org/index.php?classid=1536&newsid=2291&t=show',
                 'use':'修复后的弧形托架、两侧3.6米人行道、木铺板、花岗岩桥名牌。'},
                {'name':'上海路政，2017年钢桁架损伤修复构件图及节点对照',
                 'url':'https://m.thepaper.cn/newsDetail_forward_1699577',
                 'use':'核对桥跨端部的单斜杆、内侧双斜杆、竖杆和连接方式。'},
                {'name':'上海发布、上海交警，2020年12月现场正反方向照片',
                 'url':'https://sghexport.shobserver.com/html/toutiao/2020/12/19/317208.html',
                 'use':'银灰漆、桥门拱托、门楣及车道屏的相对位置、花岗石碑和路缘。'},
                {'name':'上海罗曼科技，外白渡桥景观照明工程实景',
                 'url':'https://www.shluoman.cn/api/cases_des.html?id=12&si=0',
                 'use':'外侧上弦琥珀色，内侧横向钢构暖白，局部灯光的亮度层次。'},
                {'name':'上海市绿化和市容管理局，苏州河沿岸景观照明总体方案，桥梁章节',
                 'url':'https://lhsr.sh.gov.cn/cmsres/63/636d378a0a1c4fef8055404d6de146b5/175809662d8b869d9659d520bb429e7b.pdf',
                 'use':'普通夜景的桥腹、上弦与步道照明。'},
                {'name':'《新民晚报》方毓强，徐家基题写的桥名铭牌（采访与近照，2009-04-02）',
                 'url':'https://news.sina.cn/sa/2009-04-02/detail-ikknscsk4645397.d.html',
                 'use':'桥名位于右列，建造年份一九〇七年位于左列，两列间为附柱；本资产用替代字形重排。'},
                {'name':'上海交通大学建筑文化遗产保护国际研究中心 · 2009修缮横断面',
                 'url':'https://ahc.sjtu.edu.cn/show.aspx?flag=3&info_id=431&info_lb=62',
                 'use':'纵梁、横梁与外挑人行道支托关系。'},
                {'name':'静安区融媒体中心 · 现场夜景航拍',
                 'url':'https://www.jingan.gov.cn/rmtzx/003008/003008003/20231215/ff13f554-60bd-4443-9e8f-8e3706215995.html',
                 'use':'可变色钢桁架与不变的道路照明；色序时长为游戏近似。'},
                {'name':'OpenStreetMap contributors','url':'https://www.openstreetmap.org/way/815631996','license':'ODbL 1.0',
                 'use':'项目既有桥板与车道轴线配准。'}],
            'limitations':'全桥钢构横向定位沿用既有赛道。非顶部节点高、板厚、灯位、花岗石碑侧面和铆钉间距按档案图与照片估读。未获完整现状竣工BIM或逐件实测。游戏水位和道路标高控制露出水面的墩高。',
            'sha256':hashlib.sha256(glb.read_bytes()).hexdigest(),'triangles':tris,
            'draws':len(primitives),'bytes':glb.stat().st_size}
        (OUT/(BRIDGE+'.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
        print(f"{glb.name}: {data['bytes']:,} bytes, {tris:,} triangles, {data['draws']} draws")


if __name__ == '__main__':
    bridge=GardenBridge()
    bridge.make()
    bridge.save()
