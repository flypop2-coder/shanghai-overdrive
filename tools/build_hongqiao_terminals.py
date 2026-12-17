"""Rebuild the Shanghai Hongqiao passenger buildings in local metres.
Run with shapely, numpy, mapbox-earcut and Pillow. --pbf refreshes the OSM survey (also requires osmium).
"""
import argparse
from io import BytesIO
import json
import math
from pathlib import Path
import subprocess

import mapbox_earcut
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import linemerge, nearest_points, unary_union

from build_pudong_residences import ResidentialMesh

ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'dist/assets/shanghai/hongqiao/hongqiao-terminals'
ORIGIN=[-15800,3250]
SOURCES={
    'map':'https://www.openstreetmap.org/copyright',
    'terminal2':'https://www.shairport.com/xwg/info_itemid_19528.html',
    'terminal1':'https://www.shanghaiairport.com/xwg/info_itemid_18913.html',
    'eastPlan':'https://www.archdaily.cn/cn/905771/shang-hai-hong-qiao-guo-ji-ji-chang-t1hang-zhan-lou-gai-zao-ji-jiao-tong-zhong-xin-gong-cheng-hua-jian-ji-tuan-hua-dong-jian-zhu-she-ji-yan-jiu-zong-yuan',
    'plan':'https://www.shanghaiairport.com/uploadfiles/2024/08/20240805170511033.pdf#page=15',
    'exterior':'https://commons.wikimedia.org/wiki/File:Facade_of_T2_of_SHA.JPG',
    'roofReference':'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9',
}
T1=93184730; T2=-21913345
IDS={T1:'T1',70364443:'railHall',449054625:'transferHall',71898265:'parking',101936681:'parking',
     590426959:'eastTransport',1576039982:'towerWest',1576039987:'towerSecondary',
     1576050065:'hotelNorth',1576050064:'hotelSouth',1576050058:'hotelWing',1576050067:'hotelWing',
     1443258835:'eastLounge',469610770:'businessTerminal',
     327473856:'hangar',327473860:'hangar',327613444:'hangar',328013621:'hangar',
     558909169:'railCanopy',558909171:'railCanopy',1443259951:'eastHotel'}
ALIAS=[70364442,1576050063,861029089,1576050066]
GRADE=.232
# The local plan axes follow the long edge of the T2 piers and rail platforms.
C=math.cos(.0467); S=math.sin(.0467)
def uv(x,z): return (C*(x+16344)-S*(z-3300), S*(x+16344)+C*(z-3300))
def world(u,v): return (-16344+C*u+S*v,3300-S*u+C*v)
def xyz(u,h,v): x,z=world(u,v); return x,h,z
def poly(ring): return Polygon([uv(x,z) for x,z in ring]).buffer(0)
def polys(g):
    if g.geom_type=='Polygon' and g.area>.002:yield g
    elif hasattr(g,'geoms'):
        for part in g.geoms:yield from polys(part)

class Envelope:
    """Use the same local-plane cuts on facade faces, roofs and collision solids."""
    def __init__(self,roads):
        self.bands=[]
        levels={0:(-.5,5.7),1:(3.2,12.0),2:(8.1,17.4),3:(13.2,22.6)}
        for k,(low,high) in levels.items():
            shapes=[LineString([uv(x,z) for x,z in pts]).buffer(width/2+.4,quad_segs=2)
                    for _,layer,width,pts in roads if layer==k]
            if shapes:self.bands.append((low,high,unary_union(shapes)))
        self.walls=[]
        self.masks={}
    def mask(self,lo,hi):
        band=tuple(i for i,(floor,top,p) in enumerate(self.bands) if floor<hi and top>lo)
        if band not in self.masks:self.masks[band]=unary_union([self.bands[i][2] for i in band])
        return self.masks[band]
    def intervals(self,lo,hi):
        cuts=sorted({lo,hi,*[y for a,b,_ in self.bands for y in (a,b) if lo<y<hi]})
        return zip(cuts,cuts[1:])
    def register(self,g,lo,hi):
        if g.is_empty:return
        combined=self.mask(lo,hi)
        intervals=self.intervals(lo,hi) if combined.intersects(g) else [(lo,hi)]
        for a,b in intervals:
            for p in polys(g.difference(self.mask(a,b))):
                if p.area<.18:continue
                def loop(r):
                    return [[round(x,2),round(z,2)] for x,z in [world(u,v) for u,v in list(r.coords)[:-1]]]
                self.walls.append([round(a,2),round(b,2),loop(p.exterior),[loop(r) for r in p.interiors]])

def extract(ways,nodes):
    rows={i:(tags,p) for i,tags,p in ways}
    records=[{'id':i,'type':kind,'name':rows[i][0].get('name',''),'ring':rows[i][1][:-1]} for i,kind in IDS.items()]
    t2=linemerge([LineString(rows[i][1]) for i in ALIAS[:2]])
    if not t2.is_ring:raise ValueError('T2 multipolygon boundary is not closed')
    records.append({'id':T2,'name':'2号航站楼','type':'T2','ring':list(t2.coords)[:-1]})
    gate=[]
    for i,t,p in nodes:
        if t.get('aeroway')=='gate' and t.get('ref','').isdigit():
            gate.append({'node':i,'ref':t['ref'],'point':p,'terminal':'T1' if p[0]>-15200 else 'T2'})
    gate.sort(key=lambda g:int(g['ref']))
    footprints=unary_union([Polygon(b['ring']).buffer(15) for b in records])
    roads=[]
    widths={'trunk':11,'trunk_link':7,'primary':10,'primary_link':7,'secondary':7,'tertiary':7,'residential':6,'service':4,'unclassified':6}
    for i,t,p in ways:
        cls=t.get('highway'); layer=int(t.get('layer','0'))
        if cls not in widths or layer<0 or t.get('tunnel') or len(p)<2:continue
        width=widths[cls]
        if t.get('lanes','').isdigit():width=max(width,int(t['lanes'])*3.5+1)
        line=LineString(p).intersection(footprints)
        for seg in getattr(line,'geoms',[line]):
            if seg.geom_type=='LineString' and seg.length>.2:
                roads.append([i,layer,width,[[round(x,2),round(z,2)] for x,z in seg.coords]])
    return {'id':BASE.name,'name':'上海虹桥国际机场 · 航站楼与交通枢纽','origin':ORIGIN,'sources':SOURCES,
            'attribution':'Mapped geometry © OpenStreetMap contributors, ODbL. Original architectural reconstruction; reference photos are not embedded.',
            'limits':'T2 main hall maximum height 45m, concourse 18m and level datums from official acceptance. Roof profiles, T1 roof heights, glazing, jet bridge extension, airlines at the stands and unnamed tower proportions are estimated; public visitor-side exterior only.',
            'replaceIds':list(IDS)+[T2]+ALIAS,'mappedBuildings':records,'clearances':roads,'gates':gate,'eastTower':
                next(p for _,t,p in nodes if t.get('tower:type')=='aircraft_control' and p[0]>-15000)}

def survey_pbf(path):
    import osmium
    sx=111195*math.cos(math.radians(31.226))
    def xy(n):return [round((n.lon-121.496)*sx,2),round((31.226-n.lat)*111195,2)]
    class Survey(osmium.SimpleHandler):
        def __init__(self):super().__init__();self.ways=[];self.nodes=[]
        def way(self,w):
            if w.id in IDS or w.id in ALIAS or (w.tags.get('highway') and len(w.nodes)>1 and
                w.nodes[0].location.valid() and 121.29<w.nodes[0].lon<121.36 and 31.169<w.nodes[0].lat<31.22):
                self.ways.append((w.id,dict(w.tags),[xy(n.location) for n in w.nodes if n.location.valid()]))
        def node(self,n):
            if 121.31<n.location.lon<121.35 and 31.18<n.location.lat<31.205 and (n.tags.get('aeroway')=='gate' or n.tags.get('tower:type')=='aircraft_control'):
                self.nodes.append((n.id,dict(n.tags),xy(n.location)))
    s=Survey();s.apply_file(path,locations=True)
    return extract(s.ways,s.nodes)

def png(image):
    b=BytesIO();image.save(b,format='PNG',optimize=True);return b.getvalue()

def materials(m):
    def mat(name,color,metal=0,rough=.75,**kw): return m.material(name,color,metal,rough,**kw)
    a={key:mat(name,c,k,r) for key,name,c,k,r in [
        ('wall','预制墙板','#a9b2b1',.08,.80),('edge','铝合金包边','#c2c8c6',.26,.46),
        ('dark','阴影收口','#505b5d',.26,.64),('white','铝镁锰屋面','#d8d7ca',.18,.72),
        ('reed','金属直立锁边','#b5b8ad',.21,.62),('rubber','廊桥端部风琴罩','#41484a',.01,.87),
        ('blue','采光顶深色镀膜玻璃','#647c82',.23,.35),('steel','桁架与拉杆','#9da7a6',.27,.51),
        ('ground','运行层墙体','#7a8484',.04,.79),('clad','石色陶板','#c2bdae',.04,.76)]}
    # The frit, mullions and dim interiors are authored at real panel scale. A
    # separate emissive mask keeps mullions, spandrels and vacant bays dark.
    glass=Image.new('RGB',(256,96));glow=Image.new('RGB',glass.size)
    da,db=ImageDraw.Draw(glass),ImageDraw.Draw(glow)
    for x in range(256):
        v=(x%32)/32;panel=x//32; tone=(.84,.95,.90,1.00,.96,.87,1.03,.93)[panel]
        for y in range(96):
            stripe=math.sin(math.pi*v)*5
            lum=(1-y/96)*23+stripe
            glass.putpixel((x,y),tuple(int(t*tone+lum) for t in (67,85,91)))
    for j in range(8):
        x=32*j
        if j in (1,2,5):
            db.rectangle((x+3,13,x+29,74),fill=(53,46,33));db.rectangle((x+3,15,x+29,17),fill=(100,85,63))
        da.rectangle((x,0,x+1,96),fill='#89918e');da.line((x+2,0,x+2,96),fill='#3c4b50')
    for h in (0,34,93):
        da.rectangle((0,h,255,h+1),fill='#87918f');db.rectangle((0,h,255,h+1),fill=0)
    a['glass']=mat('客运大厅玻璃幕墙','#ffffff',.17,.39,texture=png(glass),emissive='#b5a58b',emissive_texture=png(glow))
    return a

def panels(m,mat,g,h,tex=False):
    """Triangulate the true outline in plan, including holes. h may be a roof function."""
    if not g.is_empty:
        heights=[h(*v) if callable(h) else h for p in polys(g) for v in p.exterior.coords]
        if heights:
            mask=m.envelope.mask(min(heights)-.01,max(heights)+.01)
            if not mask.is_empty and mask.intersects(g):g=g.difference(mask)
    for p in polys(g):
        rings=[p.exterior,*p.interiors];vs=np.asarray([v for r in rings for v in list(r.coords)[:-1]],dtype='float64')
        ends=np.cumsum([len(r.coords)-1 for r in rings],dtype='uint32')
        for tri in mapbox_earcut.triangulate_float64(vs,ends).reshape(-1,3):
            a,b,c=vs[tri]
            if (b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]):b,c=c,b
            pts=[xyz(u,h(u,v) if callable(h) else h,v) for u,v in (a,b,c)]
            m.triangle(mat,*pts,uv=[(u/12,v/5) for u,v in (a,b,c)] if tex else None)

def facade(m,mat,g,lo,hi,texture=False):
    for p in polys(g):
        for loop in [p.exterior,*p.interiors]:
            start=0
            for a,b in zip(loop.coords,list(loop.coords)[1:]):
                length=math.dist(a,b)
                if length<.003:continue
                y0=lo(*a) if callable(lo) else lo;y1=lo(*b) if callable(lo) else lo
                Y0=hi(*a) if callable(hi) else hi;Y1=hi(*b) if callable(hi) else hi
                if Y0<=y0 and Y1<=y1:continue
                segment=LineString([a,b]);mn=min(y0,y1);mx=max(Y0,Y1)
                intervals=m.envelope.intervals(mn,mx) if m.envelope.mask(mn,mx).intersects(segment) else [(mn,mx)]
                for bottom,top in intervals:
                    mask=m.envelope.mask(bottom,top)
                    kept=segment.difference(mask) if not mask.is_empty and mask.intersects(segment) else segment
                    for line in getattr(kept,'geoms',[kept]):
                        if line.geom_type!='LineString' or line.length<.002:continue
                        l,r=line.coords[0],line.coords[-1]
                        A,B=math.dist(a,l)/length,math.dist(a,r)/length
                        ll=max(bottom,y0*(1-A)+y1*A);lr=max(bottom,y0*(1-B)+y1*B)
                        hl=min(top,Y0*(1-A)+Y1*A);hr=min(top,Y0*(1-B)+Y1*B)
                        if hl<=ll and hr<=lr:continue
                        pts=[xyz(l[0],ll,l[1]),xyz(r[0],lr,r[1]),xyz(r[0],hr,r[1]),xyz(l[0],hl,l[1])]
                        m.quad(mat,*pts,uv=[((start+length*A)/18,ll/4.1),((start+length*B)/18,lr/4.1),
                                          ((start+length*B)/18,hr/4.1),((start+length*A)/18,hl/4.1)] if texture else None)
                start+=length

def volume(m,mat,g,lo,hi,tex=False):
    facade(m,mat,g,lo,hi,tex);panels(m,mat,g,hi,tex)

def slabs(m,a,p,start,end):
    """Ground, spandrels and upper waiting-hall glazing, separated by height."""
    facade(m,a['ground'],p,start,min(end,start+3.9))
    if end>start+3.9:
        facade(m,a['edge'],p,start+3.9,start+4.18)
        facade(m,a['glass'],p,start+4.18,end-.5,True)
        facade(m,a['edge'],p,end-.5,end)

def ribbed_roof(m,a,p,height,along,glazing=True):
    lo,zt,hi,zb=p.bounds;start,end=(zt,zb) if along=='v' else (lo,hi)
    for j in range(math.floor(start/12),math.ceil(end/12)):
        b=j*12;c=min(end,b+12)
        cut=box(lo-1,b,hi+1,c) if along=='v' else box(b,zt-1,c,zb+1)
        part=p.intersection(cut)
        panels(m,a['white'],part,height)
        rib=box(lo-1,b,hi+1,b+.13) if along=='v' else box(b,zt-1,b+.13,zb+1)
        panels(m,a['reed'],p.intersection(rib),lambda u,v:height(u,v)+.045)
    if glazing:
        # Raised linear rooflights terminate before the eaves.
        inner=p.buffer(-4.2,join_style='mitre')
        if not inner.is_empty:
            u,v,uu,vv=inner.bounds
            for k in range(math.ceil((u+4)/21),math.floor((uu-3)/21)+1):
                window=inner.intersection(box(21*k,v,21*k+2.9,vv))
                panels(m,a['blue'],window,lambda x,z:height(x,z)+.18)

def tube(m,material,start,end,width=.22):
    a=np.array(start);b=np.array(end);t=b-a; t=t/np.linalg.norm(t)
    s=np.cross(t,[0,1,0] if abs(t[1])<.88 else [1,0,0]);s*=width/(2*np.linalg.norm(s));v=np.cross(t,s)
    ends=[[c+s+v,c+s-v,c-s-v,c-s+v] for c in [a,b]]
    for i in range(4):m.quad(material,ends[0][i],ends[0][i-1],ends[1][i-1],ends[1][i])

def glyphs(m,gates):
    # DejaVu and Arial both suffice for the ASCII airport name and gate numbers.
    font=next(Path(p) for p in ['/System/Library/Fonts/Supplemental/Arial Bold.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'] if Path(p).exists())
    big=ImageFont.truetype(str(font),51);small=ImageFont.truetype(str(font),28)
    zh='/System/Library/Fonts/STHeiti Medium.ttc'
    labels=[g['ref'] for g in gates]+['T1','T2','SHA']
    atlas=Image.new('RGBA',(1024,512));d=ImageDraw.Draw(atlas);regions={}
    for i,l in enumerate(labels):
        u=i%12*82;v=i//12*58
        d.rectangle([u,v,u+77,v+54],fill='#273035');d.text((u+39,v+26),l,font=big,anchor='mm',fill='#f4d875')
        regions[l]=(u/1024,v/512,(u+78)/1024,(v+55)/512)
    if Path(zh).exists():
        d.text((512,404),'上海虹桥国际机场',font=ImageFont.truetype(zh,54),fill='#c72429',anchor='mm')
    d.text((512,455),'SHANGHAI HONGQIAO INTERNATIONAL AIRPORT',font=small,fill='#bb2a30',anchor='mm')
    regions['title']=(0,369/512,1,480/512)
    tex=png(atlas)
    mat=m.material('虹桥屋顶标识与登机口号',texture=tex,emissive='#4d4136',emissive_texture=tex,rough=.61)
    m.materials[mat].update(alphaMode='MASK',alphaCutoff=.2)
    return mat,regions

def sign(m,mat,tiles,label,a,b,h,top):
    l,t,r,d=tiles[label]
    m.quad(mat,(a[0],h,a[1]),(b[0],h,b[1]),(b[0],top,b[1]),(a[0],top,a[1]),uv=[(l,d),(r,d),(r,t),(l,t)])

def main_hall(m,a,signs,labels,t1,t2):
    # The narrow ends curve around the landside access road. The broad
    # clerestories stand above the lower podium, preserving the historic tower.
    u,v=t1.centroid.coords[0]
    center=poly([[-14730,3132],[-14403,3115],[-14395,3191],[-14634,3203],[-14619,3425],[-14721,3432]])
    main=t1.intersection(center);low=t1.difference(main)
    for p,top in [(main,19.1),(low,13.4)]:
        m.envelope.register(p,GRADE,top+.65)
        slabs(m,a,p,GRADE,top)
        def h(x,z):return top+.65+1.65*(.5+.5*math.cos((z-v)/16))
        facade(m,a['clad'],p,top,h);ribbed_roof(m,a,p,h,'v',False)
        roof=p.buffer(-4)
        if not roof.is_empty:
            l,t,r,b=roof.bounds
            for row in range(math.floor(t/19),math.ceil(b/19)):
                lane=roof.intersection(box(l,row*19,r,row*19+1.8))
                panels(m,a['blue'],lane,lambda x,z:h(x,z)+.24)
    # Landside glazed facade retains the long horizontal apron and an open curb under it.
    side=poly([[-14635,3290],[-14624,3289],[-14618,3418],[-14630,3418]])
    def edge(x,z):return 11.7+.038*(x-u)
    facade(m,a['edge'],side,lambda x,z:edge(x,z)-.48,edge);panels(m,a['white'],side,edge)
    m.envelope.register(side,10.8,11.8)
    # T2 as one mapped concourse with the 270 x 108 m main roof above its podium.
    hall=t2.intersection(box(-110,-134,10,136)); transfer=t2.intersection(box(-400,-140,-110,140))
    pier=t2.difference(hall.union(transfer))
    for p,top in [(hall,32.9),(transfer,20.0),(pier,16.7)]:
        slabs(m,a,p,GRADE,top)
        if p is hall:
            def h(x,z):return 45-11.3*min(1,((z-1)/135)**2)-.65*max(0,(x+110)/120)
        elif p is transfer:
            def h(x,z):return 22+3.7*(1-min(1,abs(z)/85))
        else:
            def h(x,z):return 17.62+.38*math.cos(z*math.pi/96)
        if p is hall:
            for z in range(-136,136,8):
                step=p.intersection(box(-111,z,11,z+8))
                if not step.is_empty:m.envelope.register(step,GRADE,h(-50,z+4))
        else:m.envelope.register(p,GRADE,18 if p is pier else 23)
        facade(m,a['edge'],p,top,h);ribbed_roof(m,a,p,h,'v',p is not pier)
    # Distinct airside rooflights down both fingers and triangular skylights at the roots.
    for q in (-268,270):
        for x in (160,212,265,318):
            win=pier.intersection(box(x-15,q-2.7,x+15,q+2.7))
            panels(m,a['blue'],win,18.17)
        tri=Polygon([(52,q-20),(52,q+20),(108,q)])
        panels(m,a['blue'],tri.intersection(pier),18.17)
    # Name of the airport, above the glazed approach and airside hall.
    sign(m,signs,labels,'title',world(-110.22,-31),world(-110.22,31),38.0,44.55)
    sign(m,signs,labels,'title',world(10.22,29),world(10.22,-29),37.7,44.0)
    a1=world(*uv(-14634.8,3351)); b1=world(*uv(-14636.6,3319))
    sign(m,signs,labels,'title',a1,b1,18.8,22.25)

def gate_bridges(m,a,signs,tiles,gates,t1,t2):
    for g in gates:
        p=Point(uv(*g['point']));shell=t1 if g['terminal']=='T1' else t2
        base=nearest_points(p,shell.exterior)[1]; q=np.array(base.coords[0]);target=np.array(p.coords[0])
        direction=target-q
        if np.linalg.norm(direction)<4:
            # A gate tagged on the outside wall starts at the wall. Follow its
            # local perpendicular, selected by an exterior containment check.
            line=shell.exterior;station=line.project(base)
            aa=line.interpolate((station-.65)%line.length);bb=line.interpolate((station+.65)%line.length)
            direction=np.array([bb.y-aa.y,aa.x-bb.x]); direction/=max(.001,np.linalg.norm(direction))
            if shell.covers(Point(q+direction*2)):direction*=-1
            target=q+direction*18
        dx=target-q;length=np.linalg.norm(dx); dx/=length; perp=np.array([-dx[1],dx[0]])
        def point(u,h,d):s=q+dx*u+perp*d;return xyz(s[0],h,s[1])
        def deck(u1,u2,near,far,w,material,texture=False):
            for side in (-1,1):
                coords=[point(u1,near,side*w),point(u2,far,side*w),point(u2,far+2.55,side*w),point(u1,near+2.55,side*w)]
                m.quad(material,*coords,uv=[(0,1),((u2-u1)/13,1),((u2-u1)/13,0),(0,0)] if texture else None)
            m.quad(a['edge'],point(u1,near+2.55,-w),point(u1,near+2.55,w),point(u2,far+2.55,w),point(u2,far+2.55,-w))
            m.quad(a['dark'],point(u1,near,-w),point(u2,far,-w),point(u2,far,w),point(u1,near,w))
        # Attached glazed fixed bridge and narrower telescopic passenger tube.
        top=8.5 if g['terminal']=='T2' else 6.9
        hinge=max(4.4,length*.44); end=length+.85
        beam=LineString([q-dx*.16,q+dx*hinge]).buffer(1.72,cap_style='flat')
        m.envelope.register(beam,top,top+2.55)
        ends=LineString([q+dx*hinge,q+dx*(end+1.45)]).buffer(1.46,cap_style='flat')
        m.envelope.register(ends,5.14,top+2.4)
        deck(-.16,hinge,top,top,1.72,a['glass'],True)
        deck(hinge,end,top-.13,5.15,1.46,a['steel'])
        tube(m,a['wall'],point(hinge,.24,0),point(hinge,top+.07,0),.91)
        tube(m,a['dark'],point(end-2,.28,0),point(end-2,5.4,0),.47)
        deck(end,end+1.45,5.14,5.1,1.64,a['rubber'])
        m.quad(a['rubber'],point(end+1.45,5.1,-1.64),point(end+1.45,7.65,-1.64),point(end+1.45,7.65,1.64),point(end+1.45,5.1,1.64))
        u1,h1,v1=point(hinge-.6,0,-1.82);u2,h2,v2=point(hinge-3.1,0,-1.82)
        sign(m,signs,tiles,g['ref'],(u1,v1),(u2,v2),top+1,top+2.74)

def tower(m,a,p,h):
    x,z=p.centroid.coords[0];r=min(8,max(4.4,math.sqrt(p.area/math.pi)))
    profile=[(GRADE,.89),(h*.69,.74),(h*.77,1.08),(h*.82,1.05),(h*.89,1.23),(h*.95,1.08),(h*.97,1.10)]
    m.envelope.register(Point(x,z).buffer(r,quad_segs=2),GRADE,h)
    def perimeter(rad):return [world(x+rad*math.cos(i*math.pi/4),z+rad*math.sin(i*math.pi/4)) for i in range(8)]
    for i,((lo,n),(hi,nn)) in enumerate(zip(profile,profile[1:])):
        m.walls(a['glass'] if i==3 else a['wall'] if i==0 else a['edge'],perimeter(r*n),lo,hi,perimeter(r*nn))
    m.cap(a['white'],perimeter(r*1.1),h*.97)
    for i in (0,2,4,6):
        px,pz=perimeter(r*1.05)[i]; qx,qz=perimeter(r*1.23)[i]
        tube(m,a['steel'],(px,h*.82,pz),(qx,h*.89,qz),.18)
    tube(m,a['dark'],xyz(x,h*.97,z),xyz(x,h+1.2,z),.23)

def facilities(m,a,records):
    forms={rec['type']:poly(rec['ring']) for rec in records if rec['type'] in ('hotelNorth','hotelSouth')}
    for rec in records:
        kind=rec['type'];p=poly(rec['ring'])
        if kind in ('T1','T2'):continue
        if kind.startswith('tower'):
            tower(m,a,p,52 if kind=='towerWest' else 40);continue
        if kind=='hotelWing':
            p=p.difference(unary_union(list(forms.values())))
            if p.is_empty: continue
        if kind=='railCanopy':
            m.envelope.register(p,8.8,10.3)
            facade(m,a['edge'],p,8.8,10.3);panels(m,a['blue'],p,10.3)
            # Photovoltaic banks are broken into long tables over the north/south platforms.
            l,t,r,b=p.bounds
            for x in np.arange(l+4,r-3,5.8):
                panels(m,a['reed'],p.intersection(box(x,t,x+.28,b)),10.39)
            for z in np.arange(t+8,b,16):
                panels(m,a['reed'],p.intersection(box(l,z,r,z+.16)),10.40)
            continue
        if kind=='hangar':
            h=18.2 if p.area>6000 else 11.8
            m.envelope.register(p,GRADE,h+.65)
            facade(m,a['wall'],p,.20,h);l,t,r,b=p.bounds
            roof=lambda x,z:h+3.7*(1-min(1,((z-(b+t)/2)/((b-t)/2))**2))
            facade(m,a['edge'],p,h,roof);ribbed_roof(m,a,p,roof,'v',False)
            continue
        h={'railHall':31,'transferHall':22,'parking':17,'hotelNorth':41.5,'hotelSouth':36.8,
           'hotelWing':16.2,'eastLounge':10,'businessTerminal':10.5,'eastTransport':27,'eastHotel':31}[kind]
        start=7.7 if kind=='railHall' else GRADE
        m.envelope.register(p,start,h)
        slabs(m,a,p,start,h-1.2)
        roof=lambda x,z:h
        facade(m,a['edge'],p,h-1.2,h);ribbed_roof(m,a,p,roof,'u',kind in ('railHall','transferHall'))
        if kind.startswith('hotel') or kind in ('parking','eastHotel','railHall','eastTransport'):
            for floor in np.arange(5.8 if start<1 else 12,h-1,3.55 if kind!='railHall' else 7):
                facade(m,a['wall'],p.buffer(.14,join_style='mitre'),floor,floor+.44 if kind!='parking' else floor+.88)

def build(s):
    mesh=ResidentialMesh(s);mesh.envelope=Envelope(s['clearances']);m=materials(mesh);signs,labels=glyphs(mesh,s['gates'])
    buildings=s['mappedBuildings'];forms={r['type']:poly(r['ring']) for r in buildings}
    main_hall(mesh,m,signs,labels,forms['T1'],forms['T2'])
    gate_bridges(mesh,m,signs,labels,s['gates'],forms['T1'],forms['T2'])
    tower(mesh,m,Point(uv(*s['eastTower'])).buffer(6.3),46)
    facilities(mesh,m,buildings)
    s['walls']=mesh.envelope.walls
    mesh.write(BASE.with_suffix('.glb'))
    subprocess.run(['node','tools/compress_circuit_models.mjs',str(BASE.with_suffix('.glb'))],cwd=ROOT,check=True)
    lo,top,hi,bottom=unary_union([Polygon(b['ring']) for b in buildings]).bounds
    s['bounds']=[lo-40,top-5,hi+40,bottom+5];s['dimensions']={'terminal2HallHeight':45,'terminal2ConcourseHeight':18,'terminal2Departures':12,'terminal2Arrivals':5.5,'terminal2GateDeck':8.5}
    BASE.with_suffix('.json').write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n')

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--pbf');args=parser.parse_args()
    survey=survey_pbf(args.pbf) if args.pbf else json.loads(BASE.with_suffix('.json').read_text())
    build(survey)
