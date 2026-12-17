"""Rebuild the Shanghai circuit's mapped spectator and service facilities.

Requires numpy, Pillow, mapbox-earcut and shapely 2. The compact survey is in
track-local metres (east/south) and contains the original OSM way/node IDs.
Source imagery is used for inspection only. The exported mesh has one root
per independent group and one primitive per material within each group.
"""
from collections import defaultdict
import hashlib
import io
import json
import math
from pathlib import Path
import random
import struct

from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union
from build_pudong_residences import ResidentialMesh

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'dist/assets/routes/shanghai-circuit'
DATA = json.loads((ROOT/'tools/surveys/shanghai-circuit-perimeter.json').read_text())
ORIGIN = json.loads((OUT/'track.json').read_text())['siteOrigin']
mesh = ResidentialMesh({'id':'sic-perimeter','name':'上海国际赛车场 · 公共和勤务设施',
                        'origin':[0,0],'district':'Shanghai International Circuit'})
groups = {}
active = ''
palette = {}
def group(key, name):
    global active
    active = key
    return groups.setdefault(key, {'id':key,'name':name,'replaceIds':[]})

def mat(key):
    full = active+'|'+key
    if full not in mesh.materials:
        color,metal,rough=palette[key]
        mesh.material(full, color, metal, rough)
    return full

palette.update({
 'paving':('#b8b5ac',0,.89),'border':('#cbc8bd',0,.82),'road':('#47484a',0,.95),
 'loading':('#99978d',0,.93),'white':('#dedacc',0,.8),'red':('#b54842',0,.78),
 'glass':('#527078',.33,.29),'darkglass':('#344a53',.37,.28),'steel':('#657278',.42,.55),
 'aluminum':('#b5bcb9',.38,.44),'soffit':('#555957',.15,.72),'roof':('#c2c4bd',.17,.72),
 'darkroof':('#686c6b',.17,.76),'wall':('#d1ccc1',.02,.86),'brick':('#aba191',0,.9),
 'rubber':('#303132',0,.94),'green':('#68754e',0,.98),'hedge':('#526b45',0,.98),
 'yellow':('#d5bb6a',.05,.72),'blue':('#5f7487',.36,.39),
 'black':('#353d40',.34,.37),'silver':('#a0a5a6',.33,.38),'pearl':('#d9d8d0',.32,.37),
 'paint-red':('#944a48',.32,.39),'concrete':('#adaa9e',0,.9),'solar':('#3b505a',.32,.31),
 'water':('#576f64',.28,.28)})
def unit(x,z):
    n=math.hypot(x,z) or 1
    return x/n,z/n

class Frame:
    def __init__(self,x,z,dx=1,dz=0):
        self.x,self.z=x,z; self.dx,self.dz=unit(dx,dz)
    def p(self,u,v):
        return self.x+self.dx*u-self.dz*v,self.z+self.dz*u+self.dx*v
    def ring(self,u,v,w,d):
        return [self.p(u+a*w/2,v+b*d/2) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    def slab(self,key,u,v,w,d,lo,hi):
        mesh.prism(mat(key),self.ring(u,v,w,d),lo,hi)
    def sheet(self,key,u,v,w,d,y):
        mesh.cap(mat(key),self.ring(u,v,w,d),y)
def polygon_objects(g):
    if g.is_empty:return
    if g.geom_type=='Polygon':yield g
    elif hasattr(g,'geoms'):
        for part in g.geoms:yield from polygon_objects(part)
def cap(g,key,y):
    for p in polygon_objects(g):
        mesh.cap(mat(key),p.exterior.coords,y,[ring.coords for ring in p.interiors])
def shell(key,ring,lo,hi):
    mesh.walls(mat(key),ring,lo,hi)
def stripe(points,width,color,y):
    if len(points)>=2:
        cap(LineString(points).buffer(width/2,cap_style='flat',join_style='mitre'),color,y)
def axis_box(poly):
    a=list(poly.minimum_rotated_rectangle.exterior.coords)
    u=max(((b[0]-a[0],b[1]-a[1]) for a,b in zip(a,a[1:])),key=lambda p:math.hypot(*p))
    cen=poly.minimum_rotated_rectangle.centroid
    sides=sorted([math.dist(p,q) for p,q in zip(a,a[1:])])
    return Frame(cen.x,cen.y,*u),sides[-1],sides[0]
def post(x,z,y,r,h,key='steel',n=8):
    ring=[(x+r*math.cos(k*math.tau/n),z+r*math.sin(k*math.tau/n)) for k in range(n)]
    mesh.prism(mat(key),ring,y,y+h)
def sign(frame,u,v,y,width,height,title,back='#223139',ink='#f2f0dc'):
    key=active+'|sign '+title
    if key not in mesh.materials:
        im=Image.new('RGB',(512,128),back);d=ImageDraw.Draw(im)
        for name in ['/System/Library/Fonts/PingFang.ttc','/System/Library/Fonts/Hiragino Sans GB.ttc','/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc','DejaVuSans.ttf']:
            try:font=ImageFont.truetype(name,51);break
            except OSError:pass
        else:font=ImageFont.load_default(size=42)
        d.text((256,64),title,anchor='mm',font=font,fill=ink)
        buf=io.BytesIO();im.save(buf,format='PNG',optimize=True)
        mesh.material(key,texture=buf.getvalue())
    a,b=frame.p(u-width/2,v),frame.p(u+width/2,v)
    # UV (0,0) is top left in glTF, sign reads correctly from frame -v.
    mesh.quad(key,(b[0],y,b[1]),(b[0],y+height,b[1]),(a[0],y+height,a[1]),(a[0],y,a[1]),
              [(1,1),(1,0),(0,0),(0,1)])

def public_station():
    g=group('sic-metro-plaza','上海赛车场站 · 11号线及水景广场')
    s=DATA['station'];g['replaceIds'] += [s['way'],s['relation']]
    roof=Polygon(s['ring'],s['courts']).buffer(0)
    c=roof.centroid
    pad=Point(c.x,c.y).buffer(91,quad_segs=70)
    cap(pad,'border',.47)
    cap(pad.buffer(-3),'paving',.485)
    # The earth-covered central roof and four original open light wells.
    cap(roof.buffer(.75),'aluminum',4.98)
    cap(roof,'green',5.03)
    for wall in [s['ring'],*s['courts']]:
        shell('glass',wall,.55,4.85)
        path=LineString(wall)
        for j in range(max(1,round(path.length/3.8))):
            p=path.interpolate(j*3.8);post(p.x,p.y,.54,.085,4.4,n=4)
        shell('aluminum',wall,3.36,3.43)
    # The two photovoltaic arcs follow the outside of the perforated green roof.
    for k in range(132):
        a=k*math.tau/132; dx,dz=math.cos(a),math.sin(a)
        for radius in [48,54,60]:
            x,z=c.x+radius*dx,c.y+radius*dz
            if roof.buffer(-2.6).contains(Point(x,z)) and abs(dz)<.86:
                fr=Frame(x,z,-dz,dx)
                fr.sheet('solar',0,0,radius*math.tau/132-.23,5.6,5.09)
    fr=Frame(c.x,c.y,1,.085)
    fr.slab('aluminum',0,0,115,13,5.04,5.37)
    fr.slab('glass',0,0,114,5.4,5.37,6.35)
    fr.sheet('roof',0,0,113,5.7,6.37)
    for exit in DATA['entrances']:
        x,z=exit['point'];vx,vz=unit(x-c.x,z-c.y)
        f=Frame(x,z,vz,-vx)
        # All eight portals have their own geotag and numbered concrete threshold.
        for j in range(4):f.slab('border',0,1.75-j*.41,5.5,.45,.49,.6+j*.11)
        f.slab('darkglass',0,-1.1,4.5,.15,.9,3.38)
        for u in (-2.46,2.46):
            for j in range(9):
                y=.54+j*.36;off=2.1*(1-(j/9)**1.65)
                f.slab('aluminum',u,off,.27,.55,y,y+.37)
        f.slab('darkroof',0,.0,6.2,3.9,3.79,4.02)
        sign(f,0,1.87,3.05,4.25,.63,'上海赛车场   '+str(exit['exit'])+'号口')
    # Four tapered planted dividers are visible between the actual paved sectors.
    for vx,vz in [(-1,-.094),(1,.088),(-.235,-.973),(.240,.971)]:
        f=Frame(c.x,c.y,vx,vz)
        land=[f.p(u,v) for u,v in [(99,-1.1),(199,-7.8),(199,7.8),(99,1.1)]]
        mesh.prism(mat('border'),land,.50,.69)
        cap(Polygon(land).buffer(-.45),'green',.70)
    g['osmNodes']=[e['node'] for e in DATA['entrances']]
    return c

def south_gates():
    g=group('sic-park-south','南入口地面停车区')
    # These outdoor gates lie on the measured entrance roads off Yining Road.
    # The paired one-way gates leave both carriageways open to game traffic.
    for e in DATA['vehicleGates']:
        x,z=e['point']
        f=Frame(x,z,*e['normal'])
        for side in [-1,1]:
            u=side*(e['width']/2+.42)
            f.slab('aluminum',u,0,.69,.84,.49,1.52)
            f.slab('red',u,-.12,.24,.26,1.52,4.59)
            for j in range(3):f.slab('white',u,-.12,.255,.28,1.68+j*.95,2.15+j*.95)
            f.slab('steel',u,0,.73,.88,1.47,1.56)
    g['gateNodes']=[e['node'] for e in DATA['vehicleGates']]

def park_car(f,u,v,rng):
    key=rng.choices(['pearl','silver','black','blue','paint-red'],[43,22,22,10,3])[0]
    ring=f.ring(u,v,1.83,4.28)
    mesh.prism(mat(key),ring,.65,1.35)
    corners=f.ring(u,v-.12,1.63,2.65);top=f.ring(u,v+.10,1.43,1.56)
    mesh.walls(mat('darkglass'),corners,1.35,1.92,top)
    mesh.cap(mat(key),top,1.92)
def parking(c):
    # Preserve the surface lots actually visible in the 2024 orthophoto. The
    # circular plaza has concentric bays; the northern sectors are car parking,
    # the southern half of the plaza is open paved event space.
    circular={157423079,157423080,157423081,157423082}
    for lot in DATA['parking']:
        poly=Polygon(lot['ring']).buffer(0);x,z=poly.centroid.coords[0]
        if lot['way'] in circular:key,name='sic-metro-plaza','上海赛车场站 · 11号线及水景广场'
        else:
            loc='west' if x< -240 else 'south' if z>475 else 'north' if z< -650 else 'east'
            key,name='sic-park-'+loc,{'west':'西侧环道停车区','south':'南入口地面停车区','north':'北侧环道停车区','east':'东侧环道停车区'}[loc]
        g=group(key,name);g.setdefault('parkingWays',[]).append(lot['way'])
        cap(poly,'border',.45);cap(poly.buffer(-.5),'paving' if lot['way'] in circular or z>450 else 'loading',.475)
        inner=poly.buffer(-4)
        if lot['way'] in circular:
            if z>c.y:continue
            for row,r in enumerate([105,110.4,124,129.4,143,148.4,162,167.4,181,186.4,200]):
                n=round(math.tau*r/2.72)
                for k in range(n):
                    a=math.tau*k/n;co,si=math.cos(a),math.sin(a)
                    x,z=c.x+r*co,c.y+r*si
                    if not inner.contains(Point(x,z)):continue
                    f=Frame(x,z,-si,co)
                    stripe([f.p(-1.3,-2.45),f.p(-1.3,2.45)],.11,'white',.49)
                    if (k*7+row*11)%23==0:park_car(f,0,0,random.Random(k+99*row))
            continue
        f,w,d=axis_box(poly)
        # Busy event sections retain a generous central drive aisle and margins;
        # the large southern apron west of the rows remains open to pedestrians.
        if lot['way']==1173719771:continue
        rng=random.Random(lot['way'])
        for row in range(int(d//16)):
            v=-d/2+8+16*row
            for flip in (-1,1):
                for j in range(int(w//2.8)):
                    u=-w/2+j*2.8
                    parking_v=v+flip*2.64
                    if not inner.contains(Point(f.p(u,parking_v))):continue
                    f.sheet('white',u,parking_v,.12,5.05,.495)
                    if j%18>2 and (row*3+j+(flip+1))%14==0:
                        park_car(f,u+1.31,parking_v,rng)
        if w>75 and d>18:
            for u in [-w*.31,0,w*.31]:
                x,z=f.p(u,0)
                if inner.contains(Point(x,z)):
                    post(x,z,.48,.13,7.6)
                    f.slab('steel',u,0,.23,3.4,7.95,8.1)
                    for v in [-1.18,1.18]:f.slab('soffit',u,v,.5,1.17,7.85,7.99)

KART_BUILDINGS={157211254,157211255,157211256,164317393,164317417,164317421,164317423,329189203}

def buildings():
    for b in DATA['buildings']:
        way=b['way']
        # These three volumes have higher-detail FlightGear counterparts in the shared published model.
        if way in {156965158,156965175,164317417}:continue
        p=Polygon(b['ring']).buffer(0)
        x,z=p.centroid.coords[0]
        kart=way in KART_BUILDINGS
        if kart:g=group('sic-kart','上赛卡丁车世界 · 赛道及勤务区')
        else:
            key='west' if x< -160 else 'south' if z>330 else 'north' if z< -420 else 'east'
            name={'west':'西侧园区','south':'南侧广场','north':'北侧园区','east':'东侧园区'}[key]
            g=group('sic-services-'+key,name+' · 服务建筑')
        g['replaceIds'].append(way)
        small=p.area<285
        # Low detached amenities and full-size halls have distinct façades.
        h=3.9 if small else (6.5 if kart else min(b['height'],9.5))
        h=max(3,h); ring=list(p.exterior.coords)
        cap(p.buffer(.4,join_style='mitre'),'concrete',.56)
        shell('brick' if small else 'wall',ring,.48,h)
        roof_overhang=.35 if small else .48
        roof=p.buffer(roof_overhang,join_style='mitre')
        for poly in polygon_objects(roof):shell('aluminum',poly.exterior.coords,h,h+.26)
        cap(roof,'roof',h+.27)
        if not small:
            cap(roof.buffer(-.42),'darkroof',h+.28)
            inner=p.buffer(-3)
            if not inner.is_empty and p.area>550:
                xf,w,d=axis_box(p)
                for u in [-w*.25,0,w*.25]:
                    if inner.contains(Polygon(xf.ring(u,0,2.7,1.3))):
                        xf.slab('aluminum',u,0,2.7,1.3,h+.29,h+.88)
                        xf.sheet('soffit',u,0,2.15,.95,h+.89)
        for a,bp in zip(ring,ring[1:]):
            w=math.dist(a,bp)
            if w<5:continue
            f=Frame((a[0]+bp[0])/2,(a[1]+bp[1])/2,bp[0]-a[0],bp[1]-a[1])
            outside=1 if not p.contains(Point(f.p(0,.12))) else -1
            offset=outside*.055
            levels=2 if h>7.5 else 1
            for floor in range(levels):
                y=1.35+floor*3.6
                for i in range(max(1,int(w//5.8))):
                    count=max(1,int(w//5.8));span=w/count
                    mid=-w/2+span*(i+.5)
                    f.slab('glass' if (way+i)%4 else 'darkglass',mid,offset,min(4.6,span*.7),.12,y,min(y+1.7,h-.4))
            if kart and w>20:
                for i in range(1,int(w//8)):
                    u=-w*.5+8*i
                    f.slab('soffit',u,outside*.13,4.8,.09,.62,2.91)
                    for y in [1.19,1.79,2.39]:
                        f.slab('aluminum',u,outside*.19,4.75,.04,y,y+.06)
                f.slab('roof',0,outside*1.1,w*.93,2.3,3.35,3.51)
            if way==410741464 and w>24:
                sign(f,0,outside*.16,2.15,13,.65,'F1 ACCREDITATION')

def kart_world():
    g=group('sic-kart','上赛卡丁车世界 · 赛道及勤务区')
    lines=[LineString(i['line']) for i in DATA['kart']]
    g['courseWays']=[i['way'] for i in DATA['kart']]
    race=unary_union([line.buffer(4.1,quad_segs=3) for line in lines])
    cap(race.buffer(.38),'white',.51)
    cap(race,'road',.52)
    # Kerbs follow the outside of the mapped driving surfaces at corners. Clip
    # them against all alternative configurations, keeping junctions clear.
    outside=race.buffer(1.05).difference(race.buffer(.27))
    for j in range(1,len(DATA['kart'][0]['line'])-1):
        a,p,b=DATA['kart'][0]['line'][j-1:j+2]
        d0=unit(p[0]-a[0],p[1]-a[1]);d1=unit(b[0]-p[0],b[1]-p[1])
        cross=d0[0]*d1[1]-d0[1]*d1[0]
        if abs(cross)<.16:continue
        vx,vz=unit(d0[0]+d1[0],d0[1]+d1[1]);s=1 if cross>0 else -1
        f=Frame(p[0],p[1],vx,vz)
        for k in range(-2,3):
            kerb=Polygon(f.ring(k*1.68,s*4.74,1.68,2.12)).intersection(outside)
            cap(kerb,'red' if (k+j)%2 else 'white',.555)
    a,b=DATA['kart'][0]['line'][:2];f=Frame(a[0],a[1],b[0]-a[0],b[1]-a[1])
    for j in range(2):
        for i in range(12):
            f.sheet('white' if (i+j)%2 else 'rubber',j*.65,-3.58+i*.65,.65,.65,.545)
    # Tyre stacks protect the returns on the tight, shared part of the circuit.
    for p in race.buffer(2).interiors:
        edge=LineString(p)
        for j in range(0,int(edge.length),5):
            if (j//28)%3:continue
            a=edge.interpolate(j);b=edge.interpolate(j+2.1)
            f=Frame(a.x,a.y,b.x-a.x,b.y-a.y)
            f.slab('rubber',0,0,2.0,.73,.52,1.09)
    e=Frame(-220,-425,1,.43)
    sign(e,0,0,2.65,14,1.38,'上赛卡丁车世界')
    for u in [-5.7,5.7]:
        x,z=e.p(u,0);post(x,z,.5,.12,3.55)

def smooth(loop,iterations=2):
    for _ in range(iterations):
        loop=[(p[0]*t+q[0]*(1-t),p[1]*t+q[1]*(1-t))
              for p,q in zip(loop,loop[1:]+loop[:1]) for t in [.75,.25]]
    return loop

def porsche():
    group('sic-pec','上海保时捷体验中心 · 驾驶中心及操控场')
    def surveyed(pts):
        # Source image extents, independent of downloadable imagery at runtime.
        return [(-760+px*680/880,-1040+py*580/641) for px,py in pts]
    def yard(points,key,y):
        cap(Polygon(smooth(surveyed(points))),'%s'%key,y)
    def road(points,width):
        loop=smooth(surveyed(points))
        stripe(loop+[loop[0]],width+.42,'border',.509)
        stripe(loop+[loop[0]],width,'road',.525)
    center=surveyed([(149,427)])[0]
    f=Frame(*center,.50,.867)
    f.slab('concrete',0,0,98,34,.49,.83)
    f.slab('darkglass',0,0,88,27,.83,9.9)
    for v in [-13.7,13.7]:
        f.slab('aluminum',0,v,89,.31,5.55,5.8)
        for i in range(-42,43,4):
            f.slab('steel',i,v,.16,.22,.84,9.94)
    f.slab('aluminum',4,0,100,32.0,10.1,10.66)
    f.slab('roof',4,0,99.6,31.7,10.66,10.77)
    for v in [-12.6,12.6]:
        for u in [40,52]:
            x,z=f.p(u,v);post(x,z,.54,.24,9.7,n=8)
    # The higher north volume overhangs its recessed glass lobby and continues
    # the silver screen past the deck. The photograph shows two ribbon levels.
    f.slab('aluminum',-32,0,25.6,31.4,3.65,16.2)
    for v in [-15.74,15.74]:
        for y in [5.02,9.2]:
            f.slab('glass',-32,v,23.5,.13,y,y+2.72)
            for i in range(7):f.slab('aluminum',-42.6+i*3.5,v*1.006,.13,.16,y,y+2.75)
        sign(f,-32,v*1.009,13.45,16,1.64,'PORSCHE','#9ba4a7','#a32624')
    for side in [-1,1]:
        # Ground-to-balcony exterior ramp has a continuous sloping deck.
        u0,u1=-23.4,3.5; va,vb=side*14,side*16.4
        a,b,c,d=[f.p(u,v) for u,v in [(u0,va),(u0,vb),(u1,vb),(u1,va)]]
        mesh.quad(mat('concrete'),(a[0],5.05,a[1]),(b[0],5.05,b[1]),(c[0],.59,c[1]),(d[0],.59,d[1]))
        mesh.quad(mat('aluminum'),(b[0],5.05,b[1]),(b[0],6.1,b[1]),(c[0],1.64,c[1]),(c[0],.59,c[1]))
    # Sealed dynamic pad, launch/braking straights and the adjoining handling course.
    yard([(161,357),(290,292),(467,238),(498,255),(483,276),(405,307),(340,347),(320,380),(363,444),(351,471),(282,492),(243,471)],'loading',.504)
    road([(170,354),(198,334),(296,297),(443,249),(486,237),(508,263),(509,296),(487,342),(466,393),(438,416),(408,424),(391,446),(372,470),(318,495),(264,502),(227,469)],8.6)
    road([(370,360),(399,322),(445,300),(484,280),(491,296),(467,365),(451,393),(421,412),(384,401)],6.4)
    road([(501,226),(564,211),(625,187),(703,139),(762,112),(805,112),(826,134),(826,164),(808,187),(783,188),(753,165),(718,155),(686,184),(640,225),(608,258),(610,288),(588,308),(550,310),(538,290),(533,257)],9)
    yard([(549,225),(591,208),(604,221),(590,248),(585,282),(569,296),(549,290),(553,264)],'water',.505)
    yard([(384,350),(406,322),(436,308),(444,324),(458,353),(456,372),(440,389),(410,391),(389,380)],'hedge',.505)
    for pts in [[(211,348),(470,258)],[(217,356),(475,264)]]:
        stripe(surveyed(pts),.17,'white',.538)
    # Pale winding low-friction test lanes visually distinct from black handling asphalt.
    skid=smooth(surveyed([(624,254),(655,212),(696,169),(737,155),(750,179),(738,194),(716,186),(714,202),(730,215),(705,228),(689,248),(676,241),(685,207),(665,208),(651,238)]))
    stripe(skid+[skid[0]],4.8,'concrete',.533)

def write():
    path=OUT/'grand-prix-perimeter.glb'
    # Millimetre quantization can merge two vertices on a clipped kerb edge.
    for _,_,indices in mesh.batches.values():
        indices[:]=[v for a,b,c in zip(indices[::3],indices[1::3],indices[2::3])
                    if a!=b and a!=c and b!=c for v in (a,b,c)]
    mesh.write(path)
    data=path.read_bytes()
    n=struct.unpack_from('<I',data,12)[0]
    doc=json.loads(data[20:20+n]);chunk=data[20+n:]
    previous=doc['meshes'][0]['primitives']
    primitives=defaultdict(list)
    shared={}; materials=[]
    for prim in previous:
        material=doc['materials'][prim['material']].copy()
        key,material['name']=material['name'].split('|',1)
        material.pop('extras',None)
        identity=json.dumps(material,sort_keys=True)
        if identity not in shared:
            shared[identity]=len(materials);materials.append(material)
        prim['material']=shared[identity]
        primitives[key].append(prim)
    doc['materials']=materials;doc['meshes']=[];doc['nodes']=[]
    for key,g in groups.items():
        items=primitives[key]
        if not items:raise ValueError('No geometry for '+key)
        i=len(doc['nodes'])
        doc['nodes'].append({'name':g['name'],'mesh':i,'extras':{'id':key}})
        doc['meshes'].append({'name':g['name'],'primitives':items})
        pos=[doc['accessors'][item['attributes']['POSITION']] for item in items]
        g['bounds']=[math.floor(min(p['min'][0] for p in pos)+ORIGIN[0]),math.floor(min(p['min'][2] for p in pos)+ORIGIN[1]),
                     math.ceil(max(p['max'][0] for p in pos)+ORIGIN[0]),math.ceil(max(p['max'][2] for p in pos)+ORIGIN[1])]
        g['roots']=[i]
        g['triangles']=sum(doc['accessors'][p['indices']]['count']//3 for p in items)
    doc['scenes']=[{'nodes':list(range(len(groups)))}]
    header=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode('utf8')
    header+=b' '*(-len(header)%4)
    raw=struct.pack('<4sII',b'glTF',2,20+len(header)+len(chunk))+struct.pack('<I4s',len(header),b'JSON')+header+chunk
    path.write_bytes(raw)
    sources=[
        {'name':'OpenStreetMap contributors · building, lot, kart course and metro geotags, November 2026 extract','url':'https://www.openstreetmap.org/#map=16/31.3390/121.2168','license':'ODbL 1.0','licenseUrl':'https://www.openstreetmap.org/copyright'},
        {'name':'上海市测绘院 · 天地图上海 2024 正射影像（位置与场地材质参照）','url':'https://map4.shanghai-map.net/arcgis/rest/services/shyx2024/MapServer'},
        {'name':'赛事官方导览图','url':'https://english.shanghai.gov.cn/assets/Download/Shanghai%20International%20Circuit%20Map.pdf'},
        {'name':'Tilke Kartworld Shanghai design portfolio','url':'https://tilke.de/wp-content/uploads/2024/12/2024-Portfolio.pdf#page=85'},
        {'name':'上海市政府：汽车文化节及卡丁车线路资料','url':'https://english.shanghai.gov.cn/en-SportsEvents/20240412/7066f53ff2e34185b18a3a20bc41cf48.html'},
        {'name':'Porsche Experience Center Shanghai · official center gallery','url':'https://pec-shanghai.cn/cn/page/zhongxin'},
        {'name':'上海保时捷体验中心 · 设计方建筑实景','url':'https://www.archina.com/index.php?a=show&g=works&id=15622&m=index'},
        {'name':'上海保时捷体验中心 · 嘉定区','url':'https://english.jiading.gov.cn/2018-08/16/c_710075.htm'}]
    from urllib.parse import quote
    for e in sorted(DATA['entrances'],key=lambda d:d['exit']):
        sources.append({'name':'上海赛车场站 '+str(e['exit'])+' 号口实景','url':'https://commons.wikimedia.org/wiki/File:'+quote(e['ref'].replace(' ','_'))})
    manifest={'version':1,'siteOrigin':ORIGIN,'groups':list(groups.values()),'sources':sources,
              'sha256':hashlib.sha256(raw).hexdigest(),
              'accuracy':'Building and parking outlines, kart centerlines and exit positions use OSM. Porsche test areas were placed with 2024 orthophotos. Building elevations, roofs, parked cars and fixtures are visual reconstructions. No official as-built CAD was available.'}
    path.with_suffix('.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print('Perimeter groups',len(groups),'triangles',sum(g['triangles'] for g in groups.values()),'bytes',len(raw))

if __name__=='__main__':
    parking(public_station())
    south_gates()
    kart_world()
    buildings()
    porsche()
    write()
