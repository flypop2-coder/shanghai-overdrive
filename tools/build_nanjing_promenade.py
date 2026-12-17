"""Rebuild the pedestrian precinct from the checked-in OSM survey and public design plans.
Run from the game root with shapely, numpy, mapbox-earcut and Pillow installed.
"""
import gzip
import json
import math
from io import BytesIO
from pathlib import Path

import mapbox_earcut
import numpy as np
from PIL import Image
from shapely.affinity import scale
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

from bund_central_arcade_model import ground as arcade_frame, street_panels, scanned_street_trees
from build_pudong_residences import ResidentialMesh
from bund_palace_hotel_model import roof_ring
from nanjing_department_street import granite_grain
from nanjing_department_stores_model import png

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'dist/assets'
OUT = ASSETS / 'shanghai/huangpu'
SURVEY = json.loads((ROOT / 'tools/surveys/nanjing-promenade.json').read_text())
AXIS = LineString(SURVEY['axis'])
AREA = {int(k): Polygon(v) for k,v in SURVEY['areas'].items()}
SITE = dict(id='nanjing-promenade', name='南京路步行街 · 从西藏中路到外滩', origin=[-1725,-1425],
            district='黄浦 · 南京东路', navigationDistrict='黄浦 · 南京东路', role='public-space', radius=1200, replaceIds=[])
Y = .083
WALLS, FIXTURES = [], []


def polygons(shape):
    if shape.is_empty:
        return
    if shape.geom_type == 'Polygon':
        yield shape
    elif hasattr(shape, 'geoms'):
        for part in shape.geoms:
            yield from polygons(part)


def frame(s):
    p = AXIS.interpolate(s)
    a,b = AXIS.interpolate(max(0,s-.5)),AXIS.interpolate(min(AXIS.length,s+.5))
    dx,dz = b.x-a.x,b.y-a.y
    length = math.hypot(dx,dz)
    return p.x,p.y,dx/length,dz/length


def locate(s,d):
    x,z,tx,tz=frame(s)
    return x-tz*d,z+tx*d


def band(a,b,d,e):
    stations=np.linspace(a,b,max(2,math.ceil((b-a)/7)+1))
    return Polygon([locate(s,d) for s in stations]+[locate(s,e) for s in reversed(stations)]).buffer(0)


def ring3(r):
    return [[round(x,3),round(z,3)] for x,z in list(r.coords)[:-1]]


def surface(mesh, mat, shape, uv, level=Y):
    for p in polygons(shape):
        if p.area<.001:
            continue
        rings=[p.exterior,*p.interiors]
        pts=np.asarray([v for r in rings for v in list(r.coords)[:-1]],dtype=np.float64)
        ends=np.cumsum([len(r.coords)-1 for r in rings],dtype=np.uint32)
        for indices in mapbox_earcut.triangulate_float64(pts,ends).reshape(-1,3):
            a,b,c=pts[indices]
            if (b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]):
                b,c=c,b
            mesh.triangle(mat,*[(x,level,z) for x,z in (a,b,c)],uv=[uv(*v) for v in (a,b,c)])


def projected(x,z):
    s=AXIS.project(Point(x,z)); ox,oz,tx,tz=frame(s)
    return s,(x-ox)*-tz+(z-oz)*tx


def stone_uv(x,z):
    # Stable metre-scale coursing through the small bends of the street.
    return ((x*.957-z*.290)/4.80,(x*.290+z*.957)/3.68)


def ownership():
    street=unary_union([AREA[i] for i in (160023915,160023918,160023919,900252576)])
    limits=street.union(AREA[137191767])
    sections=json.loads((ROOT/'tools/surveys/district-road-sections.json').read_text())
    widths={i:sections['profiles'][j][0]/10 for i,j in sections['ways'].items()}
    roads=unary_union([LineString(line).buffer(widths.get(str(i),6)/2+.04,cap_style='flat')
                       for i,name,line in SURVEY['streets']])
    protected=[Polygon([arcade_frame(a,b) for a,b in panel]) for *_,panel in street_panels()]
    arcade=json.loads((OUT/'bund-central-arcade.json').read_text())
    for e in arcade['streetEntrances']:
        lo,hi=e['across']
        for (a,_),(b,_) in zip(e['profile'],e['profile'][1:]):
            ring=[(a,lo),(b,lo),(b,hi),(a,hi)]
            protected.append(Polygon([arcade_frame(*(uv if e['axis']=='u' else uv[::-1])) for uv in ring]))
    for x in range(-3,0):
        for z in (-2,-1):
            tile=ASSETS/f'city-world/tiles/{x}_{z}.json'
            for h,r,base,_,holes,*_ in json.loads(tile.read_text())['b']:
                if base<2 and h>3:
                    p=Polygon(r,holes).buffer(0)
                    if p.intersects(limits): protected.append(p)
    walks=json.loads(gzip.decompress((ASSETS/'city-world/district-footways.json.gz').read_bytes()))
    for key,cell in walks['tiles'].items():
        x,z=(int(t)*1024 for t in key.split('_'))
        if not box(x,z,x+1024,z+1024).intersects(limits): continue
        for loops in [*cell[0],*[p for _,p in (cell[2] if len(cell)>2 else [])]]:
            rings=[[(x+r[i]/20,z+r[i+1]/20) for i in range(0,len(r),3)] for r in loops]
            p=Polygon(rings[0],rings[1:]).buffer(0)
            if p.intersects(limits): protected.append(p)
    old=json.loads((OUT/'nanjing-department-stores.json').read_text())['pedestrianStreet']
    (x,z),(a,b)=old['frame']['origin'],old['frame']['along']
    tx,tz=(a-x)/math.hypot(a-x,b-z),(b-z)/math.hypot(a-x,b-z)
    def world(r): return [(x+s*tx-d*tz,z+s*tz+d*tx) for s,d in r]
    retained=unary_union([Polygon(world(r['outline']),[world(h) for h in r['holes']]) for r in old['floorRegions']])
    mask=unary_union([roads,retained,*protected])
    return street.difference(mask), AREA[137191767].difference(mask.union(street)), roads


def finish(mesh,name,color,texture,rough=.72):
    mat=mesh.material(name,color,rough=rough,texture=texture)
    mesh.materials[mat]['extras']={'walkSurface':'paving'}
    return mat


def prismatic(mesh,mat,shape,low,high,solid=False):
    for p in polygons(shape):
        if p.area<.002: continue
        outer=ring3(p.exterior)
        mesh.walls(mat,outer,low,high)
        mesh.cap(mat,outer,high,[ring3(h) for h in p.interiors])
        if solid: WALLS.append([round(low,3),round(high,3),outer,[]])


def rect(s,d,width,depth):
    x,z,tx,tz=frame(s)
    return Polygon([(x+tx*a-tz*(d+b),z+tz*a+tx*(d+b)) for a,b in
                    [(-width/2,-depth/2),(width/2,-depth/2),(width/2,depth/2),(-width/2,depth/2)]])


def furniture(mesh,m,street,road):
    # Project the actual Henan crossroad, independent of polygon vertex ordering.
    def station(name):
        pts=[AXIS.intersection(LineString(l)) for _,n,l in SURVEY['streets'] if n==name]
        return min(AXIS.project(p) for p in pts if p.geom_type=='Point' and not p.is_empty)
    east_start=station('河南中路')
    def valid(s,d,r):
        floor=Point(locate(s,d)).buffer(r)
        return street.covers(floor) and floor.distance(road)>1
    def lamp(s,d,eastern):
        x,z=locate(s,d)
        if eastern:
            roof_ring(mesh,m['iron'],x,z,[(Y,.23),(.23,.21),(1.6,.152),(6.90,.110),(7.22,.108)],14)
            # The narrow opal blade is recessed in the head of the multifunction pole.
            roof_ring(mesh,m['light'],x,z,[(6.78,.111),(7.08,.111)],14)
        else:
            roof_ring(mesh,m['bronze'],x,z,[(Y,.22),(.24,.21),(.55,.15),(4.88,.089)],12)
            roof_ring(mesh,m['light'],x,z,[(4.65,.12),(4.78,.41),(4.86,.48)],18)
            roof_ring(mesh,m['metal'],x,z,[(4.84,.50),(4.91,.59),(4.97,.51),(5.04,.10)],18)
        WALLS.append([Y,4.8,ring3(Point(x,z).buffer(.16,quad_segs=3).exterior),[]])
        FIXTURES.append(['铸铁灯柱' if eastern else '老街碟灯',round(s,2),d])
    for s in np.arange(21,east_start-8,24):
        if valid(s,-3.45,.6): lamp(s,-3.45,False)
    # Thirty centre-line cast-iron poles are documented for the extension.
    # Divide available block lengths, leaving each through-road entirely open.
    slots=[s for s in np.arange(east_start+5,AXIS.length-4,.5) if valid(s,0,.7)]
    for k in range(30):
        target=slots[int((k+.5)*len(slots)/30)]
        lamp(target,0,True)
    for s in np.arange(30,AXIS.length-12,32):
        east=s>east_start
        d=4.0 if east else -3.45
        bench=rect(s,d,2.85,.82)
        if not street.covers(bench.buffer(.75)) or bench.distance(road)<4:continue
        if any(abs(f[1]-s)<2.6 and abs(f[2]-d)<1.3 for f in FIXTURES):continue
        prismatic(mesh,m['metal'],rect(s,d,2.30,.47),Y,.39)
        for offset in np.linspace(-.35,.35,8):
            prismatic(mesh,m['wood'],rect(s,d+offset,2.85,.086),.39,.47)
        WALLS.append([Y,.47,ring3(bench.exterior),[]]); FIXTURES.append(['木条长椅',round(s,2),d])
    # 1882 Square is the north-west corner of Jiangxi Road.
    s=station('江西中路')
    candidates=[(s-i,-j) for i in np.arange(6,20,.5) for j in np.arange(8,3,-.5)]
    st,d=next((st,d) for st,d in candidates if valid(st,d,1.5))
    x,z=locate(st,d)
    roof_ring(mesh,m['iron'],x,z,[(Y,.37),(.38,.32),(.65,.20),(4.5,.09),(4.95,.18)],16)
    roof_ring(mesh,m['light'],x,z,[(4.94,.12),(5.03,.23),(5.26,.27),(5.43,.14),(5.47,.035)],18)
    WALLS.append([Y,4.94,ring3(Point(x,z).buffer(.28,quad_segs=4).exterior),[]])
    prismatic(mesh,m['metal'],rect(st+1.0,d,1.08,.72),Y,.61,True)
    for a,b,v,w in [(-.58,0,.80,.71),(0,.58,.71,.80)]:
        coords=[]
        for u,depth,h in [(a,-.36,v),(a,.36,v+.115),(b,.36,w+.115),(b,-.36,w)]:
            xx,zz=locate(st+1.0+u,d+depth);coords.append((xx,h,zz))
        mesh.quad(m['bronze'],*coords)
    FIXTURES.append(['1882广场弧光灯与铜书',round(st,2),d])


def plaza(mesh,m,plaza):
    # Register the designer's plan against the north street and the two oblique southern edges.
    tx,tz=.9739,-.2271
    def point(s,d):return (-2000+tx*s-tz*d,-1280+tz*s+tx*d)
    def coords(x,z):return ((x+2000)*tx+(z+1280)*tz,-(x+2000)*tz+(z+1280)*tx)
    def footprint(points):return Polygon([point(s,d) for s,d in points])
    corners=[(-68,-5),(77,-5),(76,7),(68,15),(65,21),(54,25),(43,33),
                     (31,37),(15,43),(0,47),(-9,42),(-27,30),(-42,18)]
    # Calibrate the plan-derived depth against the published 4,100 m² of ceramic paving.
    lo,hi=1.,1.3
    for _ in range(18):
        f=(lo+hi)/2
        floor=footprint([(u,(v+5)*f-5) for u,v in corners]).intersection(plaza)
        if floor.area<4100: lo=f
        else: hi=f
    # One texture for thousands of small ceramic triangles, filtering naturally at distance.
    v,u=np.mgrid[:720,:1600]; x=u/1600*155-75; z=v/720*78-5
    rng=np.random.default_rng(202310)
    row=np.floor(z/.43).astype(int);col=np.floor(x/.55+.5*(row%2)).astype(int)
    phases=.5+.24*np.sin(x*.103+z*.078)+.18*np.cos(z*.218-x*.034)+.13*np.sin(x*.049-z*.159)
    rngfield=rng.uniform(-.115,.115,(205,305))
    tri=((x/.55+.5*(row%2))%1 > (z/.43)%1)
    index=np.clip(np.rint((phases+rngfield[row%205,col%305]+np.where(tri,.055,-.055))*11),0,11)/11
    palette=np.array([[112,126,157],[139,150,178],[165,175,197],[195,201,214],[217,220,222]])
    colors=np.stack([np.interp(index,np.linspace(0,1,5),palette[:,k]) for k in range(3)],axis=2)
    spine=np.abs(z-(24-.11*x))
    colors=np.where((spine<1.35)[:,:,None],[215,215,207],colors)
    stream=BytesIO(); Image.fromarray(colors.astype('uint8')).save(stream,'JPEG',quality=90)
    mosaic=finish(mesh,'世纪广场 · 菱形与三角陶砖','#ffffff',stream.getvalue(),.57)
    # Recessed points pick out the fan after dark, leaving the stone itself unlit.
    emission=np.zeros_like(colors,dtype='uint8')
    pearls=(np.mod(x+z*.42,2.7)<.16) & (np.mod(z,1.42)<.16)
    emission[pearls]=[188,196,251]
    emission[(spine<.17)]=[130,140,176]
    image=BytesIO();Image.fromarray(emission).save(image,'PNG',optimize=True)
    mesh.materials[mosaic]['emissiveFactor']=[.68,.65,.98]
    mesh.materials[mosaic]['emissiveTexture']={'index':mesh.images.setdefault(image.getvalue(),len(mesh.images))}
    surface(mesh,mosaic,floor,lambda x,z:((coords(x,z)[0]+75)/155,(coords(x,z)[1]+5)/78))
    # Raised landscaped islands retain an open perimeter path and a clear view of the mosaic.
    plant=[footprint(r) for r in [
        [(-39,24),(-25,32),(-9,47),(0,54),(12,54),(7,62),(-2,67),(-16,53),(-30,41)],
        [(6,62),(25,49),(44,41),(50,40),(53,49),(42,57),(17,65)],
        [(61,48),(73,41),(78,34),(82,48),(79,53),(62,57)]]]
    plant=unary_union(plant).intersection(plaza.buffer(-1.15)).difference(floor.buffer(.9))
    surface(mesh,m['plaza'],plaza.difference(floor.union(plant)),stone_uv)
    grass=mesh.material('世纪广场 · 坡地草本','#526445',rough=.98)
    for garden in polygons(plant):
        prismatic(mesh,m['metal'],garden,Y,.26)
        peak=garden.representative_point()
        inner=scale(garden,xfact=.77,yfact=.70,origin=(peak.x,peak.y))
        mesh.walls(grass,ring3(garden.exterior),.26,1.12,ring3(inner.exterior))
        mesh.cap(grass,ring3(inner.exterior),1.12)

    # The published west elevation shows a narrow stage plinth, an overhanging
    # flared steel shell pierced by a triangular opening, and a planted top deck.
    ring=[(54,26),(60,24),(70,27),(74,34),(71,41),(61,46),(53,42),(50,34)]
    hull=footprint(ring)
    def section(f,drift):
        return [point(62+(s-62)*f+drift,35+(d-35)*f) for s,d in ring]
    foot=section(.70,0); lip=section(.93,-.4); crown=section(1.06,.35)
    prismatic(mesh,m['metal'],Polygon(foot),Y,4.3,True)
    mesh.walls(m['mirror'],foot,4.3,4.85,lip)
    for i,(a,b) in enumerate(zip(lip,lip[1:]+lip[:1])):
        A,B=crown[i],crown[(i+1)%len(crown)]
        def face(u,v):
            x=a[0]*(1-u)+b[0]*u;z=a[1]*(1-u)+b[1]*u
            xx=A[0]*(1-u)+B[0]*u;zz=A[1]*(1-u)+B[1]*u
            return (x*(1-v)+xx*v,4.85+v*7.45,z*(1-v)+zz*v)
        if i in (0,6):
            # Glazed reveal within the mirror. Triangles meet at the aperture's
            # edges so that there is no shiny sheet across it.
            q,r,t=face(.21,.79),face(.84,.79),face(.68,.30)
            mesh.quad(m['mirror'],face(0,0),face(0,1),q,t)
            mesh.quad(m['mirror'],face(0,1),face(1,1),r,q)
            mesh.quad(m['mirror'],face(1,1),face(1,0),t,r)
            mesh.triangle(m['mirror'],face(0,0),t,face(1,0))
            mesh.triangle(m['glass'],q,r,t)
        else:
            mesh.quad(m['mirror'],face(0,0),face(0,1),face(1,1),face(1,0))
    WALLS.append([4.3,12.30,crown,[]])
    mesh.cap(m['deck'],crown,12.30)
    upper=section(1.04,.35)
    rail=mesh.material('万花筒 · 铜色露台栏杆','#957352',metal=.48,rough=.53)
    for i,a in enumerate(upper):
        b=upper[(i+1)%len(upper)]
        bar=LineString([a,b]).buffer(.046,cap_style='flat')
        prismatic(mesh,rail,bar,13.30,13.36)
        count=math.ceil(math.dist(a,b)/.27)
        for j in range(count):
            u=j/count; x=a[0]*(1-u)+b[0]*u;z=a[1]*(1-u)+b[1]*u
            mesh.prism(rail,[(x-.025,z-.025),(x+.025,z-.025),(x+.025,z+.025),(x-.025,z+.025)],12.30,13.32)
    for u,v in [(54,30),(60,27),(69,30),(70,36),(63,40)]:
        planter=footprint([(u-1.0,v-.62),(u+1.0,v-.62),(u+1.0,v+.62),(u-1.0,v+.62)])
        prismatic(mesh,rail,planter,12.3,12.74)
        mesh.cap(grass,ring3(planter.buffer(-.09).exterior),12.82)
    stage=footprint([(47,26),(54,25),(60,28),(60,37),(53,41),(46,36)])
    prismatic(mesh,m['wood'],stage,Y,.39,True)
    # Terraced seating faces the open square across the shallow scalloped southern rim.
    line=LineString([point(s,d) for s,d in [(-22,35),(-10,45),(0,51),(12,49),(25,44),(39,39)]])
    for j in range(5):
        edge=line.offset_curve(1.1*j)
        ledge=edge.buffer(.56,cap_style='flat',join_style='round').intersection(plaza).difference(floor)
        prismatic(mesh,m['wood'],ledge,Y,.23+j*.255,True)
    # Tree centres follow the retained southern belt and the north row on the site plan.
    trees=[]
    for u,v in [(-44,19),(-35,27),(-29,35),(-21,41),(-15,47),(-8,52),(-2,59),(7,59),
                (16,57),(24,53),(31,49),(40,48),(46,44),(49,51),(57,50),(66,52),(75,46),
                (-40,1),(-22,-1),(-2,-1),(21,-1),(40,-1)]:
        x,z=point(u,v)
        if plaza.covers(Point(x,z).buffer(.65)) and not hull.buffer(2).contains(Point(x,z)):
            trees.append([x,z,7.8+1.7*math.sin(u*.8)**2,5.0+1.5*math.cos(v)**2])
    return round(floor.area,1),trees


def walking_routes(street,square):
    # Keep walkers on a single block. The mesh ownership masks already excised
    # roads, doorways and the older arcade, and the clearance allows lateral gait.
    safe=street.union(square).buffer(-.85).difference(
        unary_union([Polygon(ring) for base,top,ring,_ in WALLS if base<2]).buffer(.95))
    paths=[]
    for d in (-6.9,2.0,7.4):
        line=LineString([locate(min(s,AXIS.length),d) for s in np.arange(0,AXIS.length+4,4)])
        clip=line.intersection(safe)
        for part in getattr(clip,'geoms',[clip]):
            if part.geom_type!='LineString' or part.length<20:continue
            points=list(part.simplify(.08).coords)
            # Simplification at a tight street corner may leave a clipped path.
            if not safe.buffer(.01).covers(LineString(points)):points=list(part.coords)
            xy=[[round(x,2),round(z,2)] for x,z in points]
            paths.append({'side':-1 if d<0 else 1,'xy':xy})
    spec=ROOT/'tools/surveys/nanjing-walks.json'
    spec.write_text(json.dumps(paths,separators=(',',':'))+'\n')


def build():
    mesh=ResidentialMesh(SITE)
    grain=granite_grain(png)
    m={k:finish(mesh,n,c,grain) for k,n,c in [
        ('side','灰黑花岗石步道','#85817b'),('red','印度红花岗石金带','#805853'),('tram','细面石观光通道','#73726f'),
        ('gold','东拓 · 克拉麦里金石材','#d1bda0'),('inset','东拓 · 深色石材折线','#968977'),
        ('plaza','广场边缘花岗石','#bbada0'),('deck','露台防滑铺装','#8c8273')]}
    for k,n,c,metal,rough in [('iron','铸铁灯杆','#605b55',.42,.48),('bronze','拉丝古铜','#99764d',.65,.44),
                               ('metal','深灰金属底座','#595854',.45,.51),('wood','户外木饰面','#956e4f',.03,.71),
                               ('mirror','万花筒镜面不锈钢','#c9cdd1',.93,.13),('glass','万花筒深灰玻璃','#66767c',.38,.22)]:
        m[k]=mesh.material(n,c,metal,rough)
    m['light']=mesh.material('乳白灯罩','#ddd8c9',rough=.4,emissive='#ffdeb0')
    street,square,roads=ownership()
    east=street.intersection(AREA[900252576]);west=street.difference(east)
    belt=west.intersection(band(0,AXIS.length,-5.25,-1.05))
    tram=west.intersection(band(0,AXIS.length,-1.05,5.95)).difference(belt)
    surface(mesh,m['red'],belt,stone_uv);surface(mesh,m['tram'],tram,stone_uv)
    surface(mesh,m['side'],west.difference(belt.union(tram)),stone_uv)
    insets=[]
    for s in np.arange(AXIS.project(Point(-1489.66,-1505.85)),AXIS.length,16.2):
        for side in (-1,1):
            insets.append(LineString([locate(min(AXIS.length,s+a),side*d) for a,d in [(0,10),(2.6,7.4),(8.8,7.4)]]).buffer(.16,cap_style='flat',join_style='mitre'))
    lines=unary_union(insets).intersection(east)
    surface(mesh,m['gold'],east.difference(lines),stone_uv);surface(mesh,m['inset'],lines,stone_uv)
    mosaic,trees=plaza(mesh,m,square)
    furniture(mesh,m,street,roads)
    # The east extension has a planted central furniture zone; keep the crossing
    # approaches, the arcaded block's own trees and the entrance of each shop clear.
    for s in np.arange(1056,AXIS.length-10,18.8):
        x,z=locate(s,3.8)
        if street.covers(Point(x,z).buffer(1.6)) and all(abs(f[1]-s)>2 or abs(f[2]-3.8)>2 for f in FIXTURES):
            trees.append([x,z,6.3+.9*math.sin(s)**2,3.7+.8*math.cos(s)**2])
    mapped=[]
    for x in range(-3,0):
        for z in (-2,-1):
            mapped.extend(json.loads((ASSETS/f'city-world/tiles/{x}_{z}.json').read_text()).get('t',[]))
    trees=[r for r in trees if all(math.hypot(r[0]-a,r[1]-b)>2.5 for a,b,*rest in mapped)]
    library=ASSETS/'streets'; atlas=Image.open(library/'canopy-layers.webp').convert('RGBA')
    atlas.thumbnail((960,480),Image.Resampling.LANCZOS)
    leaves=mesh.material('南京路 · 扫描树冠','#d9e4d1',rough=.96,texture=png(atlas,224))
    mesh.materials[leaves].update(alphaMode='MASK',alphaCutoff=.39)
    bark=mesh.material('南京路 · 树干与分枝','#675d51',rough=.95)
    scanned_street_trees(mesh,trees,library,bark,leaves,lambda x,z,y:(x,y,z),Y)
    for x,z,h,w in trees:
        WALLS.append([Y,.85*h,ring3(Point(x,z).buffer(.14,quad_segs=3).exterior),[]])
    walking_routes(street,square)
    report={**SITE,'sources':SURVEY['sources'],'attribution':SURVEY['attribution'],
            'accuracy':'Street/square perimeters are mapped. Furniture stations, plaza contours and pavilion heights are scaled visual reconstructions. Shopfront survey is separate.',
            'length':round(AXIS.length,2),'mappedAreas':[160023915,160023918,160023919,900252576,137191767],
            'pavedArea':round(street.area,1),'plazaArea':round(square.area,1),'mosaicArea':mosaic,'fixtures':FIXTURES,'trees':[[round(v,2) for v in r] for r in trees],'walls':WALLS,
            'bounds':list(street.union(square).bounds),'arrival':{'street':'福建中路','way':178583162,'point':[-1912.96,-1297.47]}}
    (OUT/'nanjing-promenade.json').write_text(json.dumps(report,ensure_ascii=False,separators=(',',':'))+'\n')
    mesh.write(OUT/'nanjing-promenade.glb')
    print('Street / plaza / mosaic (m²)',street.area,square.area,mosaic,'fixtures',len(FIXTURES))


if __name__=='__main__':
    build()
