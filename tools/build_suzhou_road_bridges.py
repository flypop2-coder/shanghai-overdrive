"""Bake the three Suzhou Creek bridges in metres, using the adjacent offline bridge survey.

Run with Pillow, NumPy and mapbox-earcut. Asphalt and its markings belong to the
roads. Both sidewalks, kerbs, the visible soffit and all river elevations belong
to the bridge. The scalar grade convention is shared with the driving surface.
"""
import hashlib
import io
import json
import math
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
import numpy as np

from build_pudong_residences import ResidentialMesh

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/assets/shanghai/bridges'
SPEC = OUT / 'bridges.json'


def png(im):
    b=io.BytesIO()
    im.save(b,format='PNG',optimize=True)
    return b.getvalue()


def stone_texture(seed, color, flecks):
    rng=np.random.default_rng(seed)
    grain=rng.normal(0,1.85,(128,128,1)) + (rng.random((128,128,1))>.971)*flecks
    rgb=np.clip(np.array(color)[None,None,:]+grain,0,255).astype('uint8')
    return png(Image.fromarray(rgb))


def bridge_name(text,color,bg):
    fonts=('/System/Library/Fonts/STHeiti Medium.ttc','/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
           'C:/Windows/Fonts/msyh.ttc')
    font=ImageFont.truetype(next(f for f in fonts if Path(f).exists()),86)
    im=Image.new('RGB',(512,128),bg)
    draw=ImageDraw.Draw(im)
    # Keep the separate carved characters in the spaced arrangement of the real names.
    for i,c in enumerate(text): draw.text((94+i*108,60),c,font=font,fill=color,anchor='mm')
    return png(im)


class Bridge:
    def __init__(self,data):
        self.site=data
        self.north,self.south=data['axis']; self.length=math.dist(self.north,self.south)
        self.dx=(self.south[0]-self.north[0])/self.length
        self.dz=(self.south[1]-self.north[1])/self.length
        cx,cz=[round((a+b)/2,3) for a,b in zip(self.north,self.south)]
        data['position']=[cx,0,cz]
        self.m=ResidentialMesh(dict(id=data['id'],name=data['name'],origin=[cx,cz],district='Suzhou Creek bridges'))
        self.kind=data['id'].split('-')[0]
        self.w=data['width']/2; self.c=data['carriagewayWidth']/2
        self.skew=data['skew']
        self.palette()
        self.beam()
        self.walks()
        self.furniture()

    def palette(self):
        m=self.m
        # Hand-tinted cast concrete, stone coping, wet foundations and darker return soffits.
        rgb={'zhapu':(191,177,154),'sichuan':(193,185,167),'henan':(204,181,148)}[self.kind]
        self.facing=m.material('历史桥身 · 矿物表面',texture=stone_texture(19,rgb,-10),rough=.9,
                               emissive='#30251a')
        row,col=np.mgrid[0:64,0:128]; v=row/63; u=col/127
        wash=(.18+.56*np.exp(-((v-.88)/.46)**2))*(.64+.36*np.cos(2*np.pi*u)**2)
        for center in (0,1): wash+=.30*np.exp(-((u-center)/.12)**2-((v-.50)/.56)**2)
        lamp=np.array((245,160,85) if self.kind!='sichuan' else (251,154,112))
        mask=Image.fromarray(np.uint8(np.clip(wash[:,:,None]*lamp,0,255)))
        self.flood=m.material('河侧梁腹 · 隐藏灯具反射',color='#c1b39d',rough=.89,
                              emissive='#fff1da',emissive_texture=png(mask))
        self.cap=m.material('磨石压顶与线脚','#c4b49b',rough=.77,emissive='#32271b')
        self.reveal=m.material('灰砂岩 · 窗口和檐线阴影','#998a75',rough=.85)
        self.soffit=m.material('拱底与横隔梁','#857e70',rough=.92,emissive='#4b2d18')
        # A UV footprint for the illuminated intrados. Zhapu's floodlights are
        # submerged at the pier caps; the beam itself carries no hanging lamps.
        across=2*v-1
        if self.kind=='sichuan':
            intensity=.07+.80*np.exp(-((np.sin(u*3*np.pi)/.52)**2)-((np.abs(across)-.78)/.23)**2)
            tint=(246,175,123)
        else:
            intensity=.17+.39*np.abs(across)**1.8+.42*np.abs(2*u-1)**2.7
            tint=(255,255,255) if self.kind=='zhapu' else (255,178,104)
        projection=Image.fromarray(np.uint8(np.clip(intensity[:,:,None]*np.array(tint),0,255)))
        self.intrados=m.material('桥腹 · 承台投光' if self.kind=='zhapu' else '桥腹 · 梁底洗光',
                                 '#978f80',rough=.93,emissive='#eae4d3',emissive_texture=png(projection))
        if self.kind=='zhapu':m.materials[self.intrados]['extras']={'suzhouFloodlight':'zhapu-soffit'}
        self.edge_paint=m.material('人行道临车面 · 旧黄缘石','#bca153',rough=.90)
        self.waterline=m.material('浸水混凝土','#665f51',rough=.96)
        self.paving=m.material('人行道板 · 火烧花岗石',texture=stone_texture(87,(153,148,138),-17),rough=.93)
        self.joint=m.material('铺装灰缝和伸缩缝','#69665d',rough=.93)
        self.iron=m.material('铸铁及深色金属','#383a36',metal=.23,rough=.61)
        self.brass=m.material('铜质镶边与底座','#8a7856',metal=.28,rough=.58)
        self.lens=m.material('暖色灯罩','#ded9c4',rough=.40,emissive='#ffdda0')
        self.wash=m.material('桥腹连续藏灯','#c7b28e',rough=.66,emissive='#ffe1b0')
        self.sign=m.material('桥名石刻',texture=bridge_name(self.site['name'],
                             '#8c3430' if self.kind=='zhapu' else '#504333',tuple(rgb)),rough=.88)

    def y(self,s):
        # The road profile is in absolute projected station metres, including its approaches.
        rows=self.site['profile']
        if s<=rows[0][0]:return rows[0][1]
        for (lo,a),(hi,b) in zip(rows,rows[1:]):
            if s<=hi: return a+(b-a)*(s-lo)/(hi-lo)
        return rows[-1][1]

    def pos(self,x,y,s):
        return (self.north[0]+self.dz*x+self.dx*s,y,self.north[1]-self.dx*x+self.dz*s)

    def rel(self,x,y,s):
        return (x,self.y(s)+y,s)

    def quad(self,mat,points,textured=False):
        p=[self.pos(*q) for q in points]
        uv=None
        if textured:
            # Use the dominant 2D projection so grain does not stretch over curved flanks.
            n=np.abs(np.cross(np.subtract(points[1],points[0]),np.subtract(points[2],points[0])))
            keep=[i for i in range(3) if i!=int(n.argmax())]
            uv=[(q[keep[0]]/1.7,q[keep[1]]/1.7) for q in points]
        self.m.quad(mat,*p,uv=uv)

    def box(self,mat,x0,x1,s0,s1,bottom,top,road=False):
        def level(x,y,s):return self.rel(x,y,s) if road else (x,y,s)
        def ring(y):return [level(x,y,s)for x,s in ((x0,s0),(x1,s0),(x1,s1),(x0,s1))]
        low,high=ring(bottom),ring(top)
        for i in range(4):
            j=(i+1)%4
            self.quad(mat,[low[i],high[i],high[j],low[j]],mat==self.facing)
        self.quad(mat,high[::-1],mat==self.facing)
        self.quad(mat,low,mat==self.facing)

    def lathe(self,mat,x,s,rings,sides=12,elongation=1,phase=0):
        def ring(y,rad):
            return [(x+rad*math.cos(t),y,s+rad*elongation*math.sin(t))
                    for t in [phase+2*math.pi*i/sides for i in range(sides)]]
        for (lo,r),(hi,R) in zip(rings,rings[1:]):
            a,b=ring(lo,r),ring(hi,R)
            for i in range(sides):
                j=(i+1)%sides
                self.quad(mat,[a[i],b[i],b[j],a[j]],mat==self.facing)
        last=ring(*rings[-1])
        for i in range(1,sides-1):
            pts=[last[0],last[i+1],last[i]]
            self.m.triangle(mat,*(self.pos(*q) for q in pts),
                            uv=[(q[0]/1.7,q[2]/1.7) for q in pts] if mat==self.facing else None)

    def tube(self,mat,p,q,r,segments=6):
        a=np.array(p);b=np.array(q);u=b-a
        if np.linalg.norm(u)<.00001:return
        u/=np.linalg.norm(u);v=np.cross(u,[0.,1.,0.] if abs(u[1])<.88 else [0.,0.,1.]);v/=np.linalg.norm(v)
        w=np.cross(u,v)
        offsets=[r*(v*math.cos(2*math.pi*i/segments)+w*math.sin(2*math.pi*i/segments)) for i in range(segments)]
        for v1,v2 in zip(offsets,offsets[1:]+offsets[:1]):
            self.quad(mat,[a+v1,a+v2,b+v2,b+v1])

    def beam(self):
        # The mapped bridge includes short end slabs. The surveyed water spans
        # retain their published ratios within the actual skewed abutment envelope.
        spans=self.site['mainSpans']
        mapped=sum(spans) if self.kind=='zhapu' else self.length
        start=(self.length-mapped)/2
        breaks=[start]
        for span in spans:breaks.append(breaks[-1]+mapped*span/sum(spans))
        self.breaks=breaks
        for i,(a,b) in enumerate(zip(breaks,breaks[1:])):
            step=max(9,round((b-a)/1.3))
            land_opening=self.kind=='henan' and i in (0,len(spans)-1)
            deep=1.19 if land_opening else 2.96 if self.kind=='henan' else 2.23
            # Exposed curve is the intrados of a variable-depth beam. The opening
            # is clear throughout the carriageway instead of a decorative arch on a solid box.
            def levels(u):
                curve=1-math.sqrt(max(0,1-(2*u-1)**2))
                return -.79-deep*.73*curve
            for n in range(step):
                t=n/step;u=(n+1)/step;sa=a+(b-a)*t;sb=a+(b-a)*u
                lo,hi=levels(t),levels(u)
                for side in (-1,1):
                    x=side*self.w; inn=side*(self.w-.33)
                    aa=sa+self.skew*x;bb=sb+self.skew*x
                    for mat,y0,y1,Y0,Y1,dep in [
                        (self.facing,lo+.17,hi+.17,-.22,-.22,0),
                        (self.cap,lo,hi,lo+.17,hi+.17,.045),
                        (self.reveal,lo+.25,hi+.25,lo+.31,hi+.31,.012),
                        (self.cap,-.29,-.29,-.13,-.13,.09),
                        (self.wash,-.27,-.27,-.237,-.237,.097)]:
                        xx=x+side*dep
                        pts=[self.rel(xx,y0,aa),self.rel(xx,y1,bb),self.rel(xx,Y1,bb),self.rel(xx,Y0,aa)]
                        if mat==self.facing:
                            uv=[(t,1),(u,1),(u,0),(t,0)]
                            self.m.quad(self.flood,*(self.pos(*q) for q in (pts if side==-1 else pts[::-1])),
                                        uv=uv if side==-1 else uv[::-1])
                        else:
                            self.quad(mat,pts if side==-1 else pts[::-1])
                    self.quad(self.reveal,[self.rel(x+side*.045,lo,aa),self.rel(inn,lo+.025,sa+self.skew*inn),
                                           self.rel(inn,hi+.025,sb+self.skew*inn),self.rel(x+side*.045,hi,bb)])
                x0,x1=-self.w+.32,self.w-.32
                corners=[self.rel(x0,lo+.035,sa+self.skew*x0),self.rel(x1,lo+.035,sa+self.skew*x1),
                         self.rel(x1,hi+.035,sb+self.skew*x1),self.rel(x0,hi+.035,sb+self.skew*x0)]
                self.m.quad(self.intrados,*(self.pos(*p) for p in corners),uv=[(t,0),(t,1),(u,1),(u,0)])
                # Slim waterproof deck substrate is below the active asphalt.
                self.quad(self.soffit,[self.rel(-self.w,-.18,sa-self.w*self.skew),self.rel(-self.w,-.18,sb-self.w*self.skew),
                                       self.rel(self.w,-.18,sb+self.w*self.skew),self.rel(self.w,-.18,sa+self.w*self.skew)])
            for side in (-1,1):
                for j in range(1,round((b-a)/3.2)):
                    s=a+(b-a)*j/round((b-a)/3.2)
                    if self.kind=='sichuan':
                        # Raised rectangular spandrel frames beneath the coping,
                        # visible on both elevations in the postal museum photo.
                        x=side*(self.w+.035);st=s+x*self.skew
                        h0=levels((s-a)/(b-a))+.27
                        for opening in (-1,1):
                            ss=st+opening*.47
                            self.quad(self.cap,[self.rel(x,h0,ss),self.rel(x,h0,ss+.052),
                                               self.rel(x,-.34,ss+.052),self.rel(x,-.34,ss)])
                        self.quad(self.cap,[self.rel(x,h0,st-.47),self.rel(x,h0,st+.52),
                                            self.rel(x,h0+.052,st+.52),self.rel(x,h0+.052,st-.47)])
            if self.kind=='zhapu':
                # V-shaped recessed panels fan out from the pointed cutwaters.
                for side in (-1,1):
                    x=side*(self.w+.059)
                    for t,direction in [(a,1),(b,-1)]:
                        if t==breaks[0] or t==breaks[-1]:continue
                        base=t+x*self.skew
                        self.quad(self.reveal,[self.rel(x,-.39,base+direction*3.05),
                                               self.rel(x,-.39,base+direction*3.16),
                                               self.rel(x,-1.57,base+direction*.64),
                                               self.rel(x,-1.57,base+direction*.56)])
        for i,s in enumerate(breaks):
            end=i==0 or i==len(breaks)-1
            if end:self.abutment(s)
            else:self.pier(s,i)
        if start>0:
            for a,b in ((0,start),(breaks[-1],self.length)):
                self.box(self.facing,-self.w,self.w,a,b,-.80,-.17,True)

    def abutment(self,s):
        for dx in (-1,1):
            x0,x1=sorted((dx*(self.w-1.15),dx*(self.w+.10)))
            st=s+self.skew*(x0+x1)/2
            self.box(self.waterline,x0,x1,st-1.1,st+1.1,-3.45,self.y(st)-.70)
        # Abutment return, behind the end of the last opening.
        pts=[self.rel(x,-.64,s+x*self.skew) for x in (-self.w,self.w)]
        self.quad(self.soffit,[(pts[0][0],-3.45,pts[0][2]),(pts[1][0],-3.45,pts[1][2]),pts[1],pts[0]])

    def pier(self,s,index):
        w=self.w
        # Hexagonal cutwaters protrude past both river elevations. The short
        # chine at the waterline and the vertical battered face are separate sections.
        def outline(width,h,tip):
            return [(x,s+x*self.skew+ds) for x,ds in [(-width-tip,0),(-width,-h),(width,-h),(width+tip,0),(width,h),(-width,h)]]
        def band(mat,w0,h0,t0,w1,h1,t1,low,high):
            a=outline(w0,h0,t0);b=outline(w1,h1,t1)
            for i in range(len(a)):
                j=(i+1)%len(a)
                self.quad(mat,[(a[i][0],low(a[i][1]),a[i][1]),(b[i][0],high(b[i][1]),b[i][1]),
                               (b[j][0],high(b[j][1]),b[j][1]),(a[j][0],low(a[j][1]),a[j][1])],mat==self.facing)
        base=lambda _: -2.85
        wet=lambda _: -.05
        underside=lambda s:self.y(s)-.83
        band(self.waterline,w,.98,1.0,w,.98,1.0,base,wet)
        band(self.facing,w,.98,1.0,w,.76,.22,wet,underside)
        for side in (-1,1):
            x=side*w;st=s+x*self.skew; top=self.y(st)
            if self.kind=='zhapu':
                # Battered ashlar cap with a distinct waterline and two rock
                # courses, carried all the way around the pointed triangular nose.
                for y0,y1,scale in [(-.15,.04,1),(.04,.21,.95)]:
                    def point(ds,tip,y):return (x+side*tip*scale,y,st+ds*scale)
                    for ds in (-1,1):
                        self.quad(self.waterline,[point(0,1.19,y0),point(ds*1.09,.05,y0),
                                                  point(ds*1.02,.04,y1),point(0,1.12,y1)])
                pts=[(x+side*1.1,-.07,st),(x,top-.43,st),(x,top-2.4,st-1.38),(x,top-2.4,st+1.38)]
                self.m.triangle(self.cap,*(self.pos(*pts[j]) for j in (0,1,2)))
                self.m.triangle(self.cap,*(self.pos(*pts[j]) for j in (1,0,3)))
            else:
                tall=self.kind=='sichuan' or index in (2,3)
                self.pylon(x,st,tall)

    def pylon(self,x,st,tall):
        y=self.y(st);sign=1 if x>0 else -1; x-=sign*.22
        if self.kind=='sichuan':
            # Long plain stone obelisks, with a small black globe suspended
            # over the original triangular metal framing, as seen at street level.
            self.lathe(self.facing,x,st,[(y-1.89,1.04),(y-.18,.92),(y+.06,.89),
                       (y+.17,.78),(y+1.47,.63),(y+1.64,.51),(y+3.98,.36),
                       (y+5.06,.31)],4,1.04,math.pi/4)
            self.lathe(self.cap,x,st,[(y+1.48,.66),(y+1.63,.64)],4,1.04,math.pi/4)
            self.lathe(self.facing,x,st,[(y+5.05,.311),(y+5.65,.263),(y+5.76,.14)],4,1.04,math.pi/4)
            for a in (0,math.pi/2,math.pi,3*math.pi/2):
                vx,vz=math.sin(a)*.31,math.cos(a)*.31
                self.tube(self.iron,(x+vx,y+3.64,st+vz),(x+vx,y+5.36,st+vz),.031)
                self.tube(self.iron,(x+vx,y+5.36,st+vz),(x,y+6.25,st),.028)
            for h in (4.06,5.08):
                self.lathe(self.iron,x,st,[(y+h,.40),(y+h+.043,.40)],4,1,math.pi/4)
            for direction in (-1,1):
                xx=x+direction*.326
                for branch in (-1,1):
                    # Wrought-iron scroll under the open-sided pyramidal cap.
                    pts=[(xx,y+4.11+.54*u,st+branch*.26*(1-math.cos(u*math.pi/2))) for u in np.linspace(0,1,7)]
                    for a,b in zip(pts,pts[1:]):self.tube(self.iron,a,b,.021)
            self.lathe(self.iron,x,st,[(y+6.18,.042),(y+6.31,.058),(y+6.37,.14),
                       (y+6.46,.211),(y+6.59,.23),(y+6.72,.184),(y+6.80,.085),(y+6.82,.023)],12)
            return
        # Ribbed tapering bridge stanchion, floral impost, fluted stone stem and
        # five bronze-caged lamps of the main Henan piers. The shore lamps are shorter.
        top=8.37 if tall else 5.49
        self.lathe(self.facing,x,st,[(y-2.38,1.25),(y-2.14,1.16),(y-.47,.86),
                   (y-.31,.94),(y-.08,.94),(y+.04,.83),(y+1.05,.79),
                   (y+1.28,.69),(y+1.42,.61),(y+top-.91,.33),(y+top-.62,.35)],8,1.02,math.pi/8)
        # Flutes follow the taper of the stone shaft, alternating light arrises
        # and narrow shadow channels around all eight facets of the column.
        for k in range(8):
            theta=k*math.pi/4; vx,vz=math.cos(theta),math.sin(theta)
            for off in (-.074,.074):
                def flute(radius,h):return (x+vx*radius-vz*off,y+h,st+vz*radius+vx*off)
                self.tube(self.reveal,flute(.555,1.55),flute(.310,top-1.00),.024)
        for sign2 in (-1,1):
            self.tube(self.cap,(x+sign*.74,y-1.8,st+sign2*.47),(x+sign*.67,y-.35,st+sign2*.32),.065)
        # Small stone rosettes and scrolling tendrils at the pier head.
        xface=x+sign*.84
        for k in range(7):
            angle=2*math.pi*k/7
            dz,dy=.125*math.cos(angle),.125*math.sin(angle)
            self.tube(self.cap,(xface,y-.16,st),(xface+sign*.03,y-.16+dy,st+dz),.046)
        for side in (-1,1):
            segments=[(xface,y-.15+.12*math.sin(i*math.pi/5),st+side*(.15+.06*i)) for i in range(6)]
            for a,b in zip(segments,segments[1:]): self.tube(self.cap,a,b,.036)
        for h,r in [(1.36,.65),(top-.70,.41),(top-.53,.39)]:
            self.lathe(self.cap,x,st,[(y+h,r),(y+h+.09,r+.015)],8,1,math.pi/8)
        def lamp(xx,zz,base,size):
            rings=[(0,.10),(.08,.18),(.15,.17),(.19,.22),(.52,.255),(.66,.20),(.72,.21)]
            shell=[(base+a*size,r*size)for a,r in rings]
            self.lathe(self.iron,xx,zz,shell[:3],8)
            self.lathe(self.lens,xx,zz,shell[2:],8)
            for a in range(0,8,2):
                th=a*math.pi/4
                self.tube(self.iron,(xx+.18*size*math.cos(th),base+.13*size,zz+.18*size*math.sin(th)),
                          (xx+.21*size*math.cos(th),base+.70*size,zz+.21*size*math.sin(th)),.021)
            self.lathe(self.iron,xx,zz,[(base+.68*size,.25*size),(base+.76*size,.245*size),
                  (base+.86*size,.11*size),(base+.98*size,.044*size),(base+1.04*size,.02)],8)
        base=y+top
        self.lathe(self.brass,x,st,[(base-.64,.22),(base-.29,.25),(base+.32,.145),
                                   (base+.60,.105)],12)
        if tall:
            for k in range(4):
                a=2*math.pi*k/4; vx,vz=math.cos(a),math.sin(a)
                for d0,d1,rise0,rise1 in ((.14,.47,-.33,-.23),(.47,.61,-.23,.03)):
                    self.tube(self.iron,(x+vx*d0,base+rise0,st+vz*d0),
                              (x+vx*d1,base+rise1,st+vz*d1),.061,8)
                lamp(x+vx*.61,st+vz*.61,base,.87)
        lamp(x,st,base+.56,1.04 if tall else .92)

    def ribbon(self,mat,x0,x1,h0,h1,a,b):
        self.quad(mat,[self.rel(x0,h0,a),self.rel(x0,h0,b),self.rel(x1,h1,b),
                       self.rel(x1,h1,a)],mat in (self.facing,self.paving))

    def walks(self):
        n,s=self.site['approachWalk']
        for side in (-1,1):
            inner=side*self.c; outer=side*self.w; cc=side*(self.c+.17)
            a=self.skew*outer; b=self.length+a
            # Individual sidewalk return lengths use the projecting OSM footways on Sichuan.
            side_key='east' if side==1 else 'west'
            lo,hi=self.site.get('sidewalkStations',{}).get(side_key,[a-n,b+s])
            stations=sorted(set(np.linspace(lo,hi,math.ceil((hi-lo)/1.75)+1))|{a,b})
            y=lambda station,dx,h:self.rel(dx,h,station)
            for k,(l,r) in enumerate(zip(stations,stations[1:])):
                if r-l<.006:continue
                approach=(r<=a+.001 or l>=b-.001)
                self.ribbon(self.paving,cc,outer,.145,.176,l,r)
                self.ribbon(self.cap,inner,cc,.138,.145,l,r)
                curb=self.edge_paint if self.kind in ('zhapu','sichuan') and not approach else self.reveal
                self.quad(curb,[y(l,inner,-.08),y(r,inner,-.08),y(r,inner,.14),y(l,inner,.14)])
                self.ribbon(self.joint,cc,outer,.149,.18,l,l+.017)
                for frac in (.36,.70):
                    seam=cc+(outer-cc)*frac
                    self.ribbon(self.joint,seam,seam+side*.012,.146+.031*frac,.146+.031*frac,l,r)
                # Outside the waterside structure the walk lands on the embankment.
                if approach:continue
                if self.kind=='henan': pheight=1.08; thick=.36
                elif self.kind=='sichuan':pheight=1.15;thick=.37
                else:pheight=1.04;thick=.34
                edge=outer-side*.11; inside=edge-side*thick
                for mat,low,high,t in [(self.reveal,.16,.29,.035),(self.facing,.29,pheight,0),
                      (self.cap,pheight,pheight+.058,.026),(self.cap,pheight+.058,pheight+.155,.068)]:
                    v,w=edge+side*t,inside-side*t
                    self.quad(mat,[y(l,v,low),y(r,v,low),y(r,v,high),y(l,v,high)],mat==self.facing)
                    self.quad(mat,[y(r,w,low),y(l,w,low),y(l,w,high),y(r,w,high)],mat==self.facing)
                    self.ribbon(mat,v,w,high,high,l,r)
                if self.kind=='sichuan' and k%2==0:
                    self.quad(self.reveal,[y(l,inside-side*.004,.30),y(l+.02,inside-side*.004,.30),
                                           y(l+.02,inside-side*.004,pheight-.12),y(l,inside-side*.004,pheight-.12)])
            # Stone plaques face both passers-by at the rail ends and boats at midspan.
            for st,face in ((a+3.1,-1),(b-3.1,-1),((a+b)/2,1)):
                thick={'henan':.36,'sichuan':.37,'zhapu':.34}[self.kind]
                x=outer-side*(.103 if face==1 else .118+thick)
                width=2.70 if face==1 else 2.38
                lo,high=(.56,.95) if face==-1 else (.46,.98)
                seq=[self.rel(x,lo,st-width/2),self.rel(x,lo,st+width/2),
                     self.rel(x,high,st+width/2),self.rel(x,high,st-width/2)]
                if side*face>0:seq=seq[::-1]
                # U follows the viewer's right on either face.
                if side*face>0:uv=[(1,0),(0,0),(0,1),(1,1)]
                else:uv=[(0,1),(1,1),(1,0),(0,0)]
                self.m.quad(self.sign,*(self.pos(*q)for q in seq),uv=uv)

    def furniture(self):
        if self.kind=='zhapu':
            nav=self.m.material('通航标志灯 · 红色航灯','#842f25',emissive='#b83d29')
            # River-side signal box visible below the central span in the elevation photograph.
            for side in (-1,1):
                x=side*(self.w+.16);s=self.length/2;y=self.y(s)-.64
                self.box(self.iron,x-.07,x+.07,s-.39,s+.39,y-.10,y+.12)
                for sign in (-1,1):
                    xx=x+side*.077; z=s+sign*.205
                    self.quad(nav,[(xx,y-.048,z-.050),(xx,y-.048,z+.050),
                                   (xx,y+.066,z+.050),(xx,y+.066,z-.050)])
            for side in (-1,1):
                x=side*(self.c-1.62); start,end=3.3,self.length-3.3
                bays=round((end-start)/2.45); pitch=(end-start)/bays
                for k in range(bays+1):
                    s=start+pitch*k
                    self.lathe(self.iron,x,s,[(self.y(s)+.012,.27),(self.y(s)+.064,.26),
                        (self.y(s)+.076,.207),(self.y(s)+.187,.105)],4,1,math.pi/4)
                    self.box(self.iron,x-.063,x+.063,s-.066,s+.066,.06,.52,True)
                    self.lathe(self.brass,x,s,[(self.y(s)+.515,.069),(self.y(s)+.55,.062)],8)
                for k in range(bays):
                    b=start+k*pitch
                    for h in (.11,.39):
                        self.box(self.iron,x-.021,x+.021,b,b+pitch,h,h+.031,True)
                    for i in range(7):
                        center=b+(i+.5)*pitch/7; r=pitch/7*.38
                        # Narrow two-sided cast sections, joined into the characteristic low loops.
                        outer=[];inner=[]
                        for ang in (math.pi,math.pi*.75,math.pi/2,math.pi*.25,0):
                            outer.append((center+r*math.cos(ang),.43+r*math.sin(ang)))
                            inner.append((center+(r-.022)*math.cos(ang),.43+(r-.022)*math.sin(ang)))
                        outer=[(center-r,.13)]+outer+[(center+r,.13)]
                        inner=[(center-r+.022,.13)]+inner+[(center+r-.022,.13)]
                        for j in range(len(outer)-1):
                            coords=[outer[j],outer[j+1],inner[j+1],inner[j]]
                            self.quad(self.iron,[self.rel(x,h,s)for s,h in coords])
        if self.kind=='henan':
            for side in (-1,1):
                for s in (2.2,self.length-2.2):
                    x=side*self.w
                    self.pylon(x,s+x*self.skew,False)
        # Road joints intersect the sidewalks only; the engine owns driving surface detail.
        for side in (-1,1):
            for s in self.breaks[1:-1]:
                o=side*self.w;station=s+o*self.skew
                self.ribbon(self.joint,side*self.c,o-side*.45,.151,.178,station-.016,station+.016)


def main():
    survey=json.loads(SPEC.read_text())
    for site in survey['bridges']:
        bridge=Bridge(site)
        path=OUT/site['file']
        used={mat for mat,_ in bridge.m.batches}
        bridge.m.materials={key:value for key,value in bridge.m.materials.items() if key in used}
        bridge.m.write(path)
        subprocess.run(['node',str(ROOT/'tools/compress_circuit_models.mjs'),str(path)],check=True)
        vertices=[v for _,verts,_ in bridge.m.batches.values() for v in verts]
        x,_,z=site['position']
        site['bounds']=[round(x+min(v[0]for v in vertices),3),round(z+min(v[2]for v in vertices),3),
                        round(x+max(v[0]for v in vertices),3),round(z+max(v[2]for v in vertices),3)]
        site['credit']='© OpenStreetMap contributors (outline and alignment, ODbL). Original geometry, textures and lighting reconstruction; photographs used as references.'
        site['accuracy']='桥址、桥跨和横断面参照测绘与市政资料；绝对高程、细部尺寸、照明亮度、石材和装饰纹样按现场图估算。'
        site['revision']=hashlib.sha256(path.read_bytes()).hexdigest()[:12]
    SPEC.write_text(json.dumps(survey,ensure_ascii=False,indent=2)+'\n')


if __name__=='__main__': main()
