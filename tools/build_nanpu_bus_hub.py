"""Bake the Puxi bus hub and Blue Garden from surveyed platform rings and aerial traces."""
from pathlib import Path
from io import BytesIO
import json
import math
import random
import subprocess
import numpy as np
import mapbox_earcut
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import LineString, Polygon, Point
from shapely.ops import unary_union
from build_pudong_residences import ResidentialMesh
from build_shared_landmarks import register_surveyed_buildings
from suzhou_rowing_club_model import Frame

ROOT=Path(__file__).resolve().parents[1]
ASSETS=ROOT/'dist/assets'
SURVEY=json.loads((ROOT/'tools/surveys/nanpu-bus-hub.json').read_bytes())
OUT=ASSETS/'shanghai/huangpu'
ID='nanpu-bus-hub'
NAME='南浦大桥公交枢纽 · 蓝调花园'
ORIGIN=[139,1765]
mesh=ResidentialMesh(dict(id=ID,name=NAME,origin=ORIGIN))
frame=Frame(mesh,(0.,0.),(1.,0.),(0.,1.))


def png(im):
    b=BytesIO();im.save(b,format='PNG',optimize=True);return b.getvalue()


def branch_texture():
    # Independent sprigs with real gaps around the silhouette of a broad crown.
    im=Image.new('RGBA',(256,192));d=ImageDraw.Draw(im);rng=random.Random(55)
    for k in range(20):
        x,y=rng.gauss(124,35),rng.gauss(92,19);a=k*math.tau/20;r=rng.uniform(37,64)
        end=(x+math.cos(a)*r,y+math.sin(a)*r*.6);d.line((x,y,*end),fill='#514637',width=2)
        for j in range(42):
            u=rng.uniform(.05,1.2);cx=x+(end[0]-x)*u+rng.gauss(0,11);cy=y+(end[1]-y)*u+rng.gauss(0,10)
            h=rng.uniform(4,10);w=rng.uniform(2,6);v=rng.randrange(-20,26)
            tone=(77+v,109+v,64+v//2,255)
            d.polygon([(cx-w,cy+2),(cx-w*.65,cy-h*.4),(cx+2,cy-h),
                       (cx+w,cy-h*.36),(cx+w*.65,cy+1)],fill=tone)
    return png(im)


def sign_texture():
    im=Image.new('RGB',(256,320),'#e3dfd1');d=ImageDraw.Draw(im)
    fonts=['/System/Library/Fonts/STHeiti Medium.ttc','/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc']
    face=next(f for f in fonts if Path(f).exists())
    for txt,y,h,c in [('南浦大桥',37,44,'#fff9eb'),('公共汽车',93,28,'#334c53')]:
        if y==37:d.rectangle((0,0,256,73),fill='#325758')
        d.text((128,y),txt,font=ImageFont.truetype(face,h),fill=c,anchor='mm')
    for k in range(6):
        y=129+k*28;d.line((35,y,220,y),fill='#91a5a0',width=2);d.ellipse((46,y-4,54,y+4),fill='#51837d')
    return png(im)


def label_texture():
    im=Image.new('RGBA',(512,128));d=ImageDraw.Draw(im);font=ImageFont.truetype(next(f for f in ['/System/Library/Fonts/STHeiti Medium.ttc','/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'] if Path(f).exists()),99)
    d.text((256,58),'蓝调花园',font=font,fill='#dbddd3',stroke_width=1,anchor='mm');return png(im)


M={k:mesh.material(k,c,rough=.84) for k,c in {'砾灰场坪':'#4f514d','车位引导线':'#beaf78','站台边沿':'#a8a497','站台铺面':'#a29e93','候车棚顶':'#96978c','棚顶卷边':'#8d948c','立柱和椅脚':'#596663','木条座面':'#967d60','树干':'#5c5147','园路':'#aea99b','草坪':'#405b37','耐候钢花池':'#794e37','下沉绿岛':'#3f573c','蓝紫花序':'#9794b2','灰岩':'#8d9083','车体':'#c5ccbf','公交绿带':'#347b78','车窗':'#45585a','车轮':'#363b3b'}.items()}
for k in ['砾灰场坪','站台铺面','园路','草坪']:mesh.materials[M[k]]['extras']={'walkSurface':'paving'}
leaf=mesh.material('染井吉野樱与落叶乔木 · 绿叶',texture=branch_texture(),rough=.96);mesh.materials[leaf].update(alphaMode='MASK',alphaCutoff=.45)
board=mesh.material('枢纽站牌正面',texture=sign_texture(),rough=.78)
label=mesh.material('花园入口字标',texture=label_texture(),rough=.85);mesh.materials[label].update(alphaMode='MASK',alphaCutoff=.5)
lamp=mesh.material('候车棚下线灯','#cecec0',emissive='#c5b48f',rough=.70)


# Fine aggregate, paving flecks and lawn blades use metric UVs; no aerial
# imagery is redistributed. The two tiling materials occupy one draw each.
for key,lawn in [('草坪',True),('砾灰场坪',False)]:
    rng=np.random.default_rng(951 if lawn else 154)
    base=np.array([208,216,204] if lawn else [224,222,220]);noise=rng.normal(0,6 if lawn else 3,(192,192,1))
    under=Image.fromarray(np.uint8(np.clip(base+noise,0,255)));d=ImageDraw.Draw(under)
    if lawn:
        for _ in range(1800):
            x,y=rng.integers(0,192,size=2);value=int(rng.integers(165,222));d.line((x,y,x+1,y-2),fill=(value,value+5,value-4))
    idx=mesh.images.setdefault(png(under),len(mesh.images));mesh.materials[M[key]]['pbrMetallicRoughness']['baseColorTexture']={'index':idx}


def local(a,b):
    dx,dz=b[0]-a[0],b[1]-a[1];l=math.hypot(dx,dz)
    return Frame(mesh,a,(dx/l,dz/l),(-dz/l,dx/l)),l


def plate(poly,mat,y,base=None,side=None):
    if poly.is_empty:return
    if poly.geom_type!='Polygon':
        for part in poly.geoms:plate(part,mat,y,base,side)
        return
    if mat in [M['草坪'],M['砾灰场坪']]:
        rings=[list(r.coords)[:-1] for r in (poly.exterior,*poly.interiors)]
        coords=np.array([q for ring in rings for q in ring]);ends=np.cumsum([len(r)for r in rings],dtype=np.uint32)
        for ids in mapbox_earcut.triangulate_float64(coords,ends).reshape(-1,3):
            a,b,c=coords[ids];order=[a,c,b] if (b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]) else [a,b,c]
            mesh.triangle(mat,*[(x,y,z)for x,z in order],uv=[((x-139)/2.7,(z-1765)/2.7)for x,z in order])
    else:mesh.cap(mat,poly.exterior.coords,y,[r.coords for r in poly.interiors])
    if base is not None:
        for ring in [poly.exterior,*poly.interiors]:mesh.walls(side or mat,ring.coords,base,y)


def path(points,w):return LineString(points).buffer(w/2,quad_segs=6,cap_style='round',join_style='round')


def bench(f,s,t):
    for i in range(4):f.box(M['木条座面'],s-1.18,s+1.18,t+i*.104,t+.09+i*.104,.86,.936)
    for x in (s-.86,s+.86):f.box(M['立柱和椅脚'],x-.047,x+.047,t+.035,t+.366,.4,.87)


def canopy():
    poly=Polygon(SURVEY['roof'][1]);plate(poly,M['候车棚顶'],4.18,3.96,M['棚顶卷边'])
    for i,(x,z) in enumerate(list(poly.exterior.coords)[:-1]):
        if i%2:continue
        pole=Point(x,z);inner=poly.representative_point();dist=pole.distance(inner)
        cx=x+.32*(inner.x-x)/dist;cz=z+.32*(inner.y-z)/dist
        frame.box(M['立柱和椅脚'],cx-.09,cx+.09,cz-.09,cz+.09,.2,3.98)
    # The staggered modules are visible even when viewed from the upper spiral.
    diag,_=local((60,1752),(69,1740))
    for i in range(-10,100):
        a,b=diag.xz(-55,i*1.38),diag.xz(88,i*1.38)
        seam=LineString([a,b]).intersection(poly.buffer(-.12))
        if not seam.is_empty:plate(seam.buffer(.024,cap_style='flat'),M['棚顶卷边'],4.196)
    for ds in (0,1,2,3):
        x,z=[(67,1755),(79,1770),(85,1783),(92,1793)][ds];f,_=local((x,z),(x+5,z-6))
        f.box(lamp,-2.25,2.25,-.10,.10,3.91,3.95);bench(f,0,.1)


def bus(f,length=11.6):
    # Two parked vehicles, outside the public carriageways. Black glazing
    # is split at the door leaves and narrow pillars; the roof carries HVAC.
    f.box(M['车体'],-length/2,length/2,-1.22,1.22,.63,3.30)
    f.box(M['候车棚顶'],-2.1,1.2,-.76,.76,3.30,3.62)
    for side in (-1,1):
        v=side*1.226
        for k in range(7):
            x=-5.38+k*1.55;f.wall(M['车窗'],x,x+1.45,1.75,2.99,v)
        f.wall(M['公交绿带'],-5.76,5.76,.9,1.25,v+side*.002)
        for x in (-3.18,3.43):
            for i in range(14):
                a=i*math.tau/14;b=(i+1)*math.tau/14
                f.tri(M['车轮'],(x,.72,side*1.24),(x+.52*math.cos(a),.72+.52*math.sin(a),side*1.24),(x+.52*math.cos(b),.72+.52*math.sin(b),side*1.24))
    for end in (-5.806,5.806):f.quad(M['车窗'],(end,1.62,-1.08),(end,1.62,1.08),(end,2.95,1.08),(end,2.95,-1.08))


platforms=[]
yard=Polygon(SURVEY['yard']);plate(yard,M['砾灰场坪'],.158)
for i,g in SURVEY['platforms']:
    p=Polygon(g) if len(g)>2 else path(g,2.6);platforms.append(p)
    plate(p,M['站台铺面'],.394,.158,M['站台边沿'])
    coords=list(p.minimum_rotated_rectangle.exterior.coords);a,b=max(zip(coords,coords[1:]),key=lambda pair:math.dist(*pair));f,l=local(a,b)
    for v in [-.1,.1]:
        offset=LineString([f.xz(1,v),f.xz(l-1,v)]);plate(offset.buffer(.052,cap_style='flat'),M['车位引导线'],.406)
for _,g in SURVEY['service']:
    line=LineString(g)
    if line.length<20:continue
    for side in (-1,1):
        stripe=line.offset_curve(side*1.63).buffer(.055,cap_style='flat').intersection(yard.buffer(-.65)).difference(unary_union(platforms))
        plate(stripe,M['车位引导线'],.179)
for _,(x,z) in SURVEY['stops']:
    # OSM stop points are boarding locations on platform edges. Step the
    # sign just inside the nearest island, leaving bus and pedestrian clearance.
    p=min(platforms,key=lambda ring:ring.distance(Point(x,z)));c=p.centroid; anchor=Point(x,z)
    v=p.buffer(-.39);anchor=v.exterior.interpolate(v.exterior.project(anchor))
    f,_=local((anchor.x,anchor.y),(anchor.x+.60,anchor.y-.80));f.box(M['立柱和椅脚'],-.055,.055,-.055,.055,.394,2.58);f.box(M['棚顶卷边'],-.35,.35,-.064,.064,1.41,2.52)
    for v in [-.068,.068]:f.quad(board,(-.34,1.43,v),(.34,1.43,v),(.34,2.5,v),(-.34,2.5,v),uv=[(0,1),(1,1),(1,0),(0,0)])
canopy()
for a in [(86.5,1747.0),(100.9,1716.7)]:
    f,_=local(a,(a[0]+.6,a[1]-.8));bus(f)

# Ground paths follow the light paving on the south pocket park and the red
# loop on the north lawn. The two road-separated lawns are distinct polygons.
gardens=[Polygon(g) for _,g in SURVEY['greens']]
walks=[]
for i,points in enumerate(SURVEY['paths']):
    # One pass of Chaikin rounding keeps the bends inside the traced corridor.
    smooth=[points[0]]
    for a,b in zip(points,points[1:]):
        for t in (.25,.75):smooth.append((a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t))
    smooth.append(points[-1]);poly=path(smooth,3.4 if i<2 else 2.8)
    walks.append(poly.intersection(gardens[1 if i<2 else 0].buffer(-.45)))
for g in gardens:plate(g.buffer(-.2),M['草坪'],.174)
# The northern path broadens into a russet drop-shaped court enclosing a
# planted island, visible on the south-east side of the aerial lawn.
def traced(points):return Polygon([(15+x/3.2,1655+z/3.2) for x,z in points]).buffer(0)
court=traced([(480,139),(489,156),(502,170),(529,180),(551,178),(574,176),(591,176),(605,188),(590,196),(568,205),(553,220),(536,232),(513,244),(496,239),(485,227),(480,209),(480,186)])
island=traced([(495,184),(511,193),(527,197),(542,196),(544,204),(536,214),(523,218),(510,217),(502,211),(497,201)])
plate(court.difference(island),M['耐候钢花池'],.20);plate(island,M['下沉绿岛'],.49,.17,M['耐候钢花池'])
for i,walk in enumerate(walks):plate(walk,M['园路'] if i<2 else M['耐候钢花池'],.204)
# Corten fascias low enough to see across, and planting that follows the
# flowing island edges rather than the rectangular bounding box of the park.
walk=unary_union(walks[:2]);beds=gardens[1].buffer(-2.7).intersection(walk.buffer(1.34)).difference(walk.buffer(.14))
plate(beds,M['下沉绿岛'],.385,.18,M['耐候钢花池'])
rng=random.Random(1991)
for i in range(520):
    lx,lz,rx,rz=beds.bounds;x=rng.uniform(lx,rx);z=rng.uniform(lz,rz)
    if not beds.contains(Point(x,z)):continue
    h=rng.uniform(.19,.49);rad=rng.uniform(.08,.17)
    for a in [0,math.pi*.37,math.pi*.76]:
        dx,dz=rad*math.cos(a),rad*math.sin(a)
        mesh.triangle(M['蓝紫花序'],(x-dx,.38,z-dz),(x+dx,.38,z+dz),(x+dx*.3,.39+h,z+dz*.3))
# Low hydrangea/verbena mounds and exposed boulders along the planting strip.
for ix in range(85):
    x=rng.uniform(beds.bounds[0],beds.bounds[2]);z=rng.uniform(beds.bounds[1],beds.bounds[3]);p=Point(x,z)
    if not beds.buffer(-.12).contains(p):continue
    rad=rng.uniform(.24,.53);h=rng.uniform(.4,.78);mat=M['灰岩'] if ix%6==0 else M['下沉绿岛']
    for j in range(7):
        a=j*math.tau/7;b=(j+1)*math.tau/7
        mesh.triangle(mat,(x+rad*math.cos(a),.39,z+rad*math.sin(a)),(x+.14*rad,h+.30,z),
                      (x+rad*math.cos(b),.39,z+rad*math.sin(b)))
# Garden name letters as photographed by Huangpu, standing in the planted strip.
f,_=local((145,1837),(147,1835.9));f.quad(label,(-2.9,.46,0),(2.9,.46,0),(2.9,1.80,0),(-2.9,1.80,0),uv=[(0,1),(1,1),(1,0),(0,0)])


def tree(x,z,h,r):
    f=Frame(mesh,(x,z),(1.,0.),(0.,1.));sx=rng.uniform(-.38,.38);sz=rng.uniform(-.31,.31)
    f.rod(M['树干'],(0,.14,0),(sx,h*.49,sz),.26)
    for i in range(6):
        a=math.tau*(i+rng.random()*.55)/6;l=r*rng.uniform(.40,.63)
        ex,ez=sx+l*math.cos(a),sz+l*math.sin(a);top=h*rng.uniform(.66,.89)
        f.rod(M['树干'],(sx,h*.40,sz),(ex*.58,h*.56,ez*.58),.13,.17)
        f.rod(M['树干'],(ex*.58,h*.56,ez*.58),(ex,top,ez),.075,.095)
        # Tilt individual sprays in different directions. This gives the crown
        # a horizontal silhouette from the road and a filled canopy from above.
        for j in range(3):
            b=a+j*math.pi/3+rng.uniform(-.24,.24);dx=math.cos(b)*r;dz=math.sin(b)*r
            tx=-dz*.44;tz=dx*.44;drop=r*(.78 if j==0 else .35)
            f.quad(leaf,(ex-dx-tx,top-drop,ez-dz-tz),(ex+dx-tx,top-drop,ez+dz-tz),
                   (ex+dx+tx,top+drop,ez+dz+tz),(ex-dx+tx,top+drop,ez-dz+tz),uv=[(0,1),(1,1),(1,0),(0,0)])
polys=unary_union(gardens); trees=[]
for x,z in SURVEY['trees']:
    in_yard=yard.buffer(1.4).contains(Point(x,z));point=Point(x,z)
    if not in_yard and not polys.buffer(-2.).contains(point):continue
    if in_yard and (point.distance(unary_union(platforms))<3.8 or point.distance(Polygon(SURVEY['roof'][1]))<3.7):continue
    if any(w.buffer(.7).contains(point) for w in walks):continue
    r=rng.uniform(2.,3.15);h=rng.uniform(4.6,7.45);tree(x,z,h,r);trees.append([x,z,round(h+r*.78+.2,3)])

file=OUT/(ID+'.glb');mesh.write(file)
subprocess.run(['node',str(ROOT/'tools/compress_circuit_models.mjs'),str(file)],check=True)
spec={'id':ID,'name':NAME,'origin':ORIGIN,'replaceIds':[SURVEY['roof'][0]],'buildings':[{'ring':SURVEY['roof'][1], 'walls':False}],
      'walls':[],'arrival':{'way':58149298,'point':[122.07,1793.73],'street':'半淞园路'},'navigationDistrict':'黄浦 · 南浦大桥','radius':2100,
      'treeTops':trees,'sources':[['上海市文旅局 · 南浦大桥枢纽站和樱花实拍','https://whlyj.sh.gov.cn/gqfc/20260304/6d5b74f47b1f4c76aafec5e920317296.html'],
      ['上海市绿化市容局 · 口袋公园名单、面积和区位','https://lhsr.sh.gov.cn/cmsres/2d/2df0f95a814948c38f0f4869e05d4f50/f71af3109f2e298aea3c5f5c4fcef8a3.pdf#page=3'],
      ['黄浦发布 · 改造后的实景与航拍','https://sghexport.shobserver.com/html/baijiahao/2020/09/17/263968.html'],
      ['OpenStreetMap · 场站雨棚及站台','https://www.openstreetmap.org/way/461901273'],['Esri World Imagery · 南浦枢纽地面与现状路径','https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9']],
      'notes':'五条站台和锯齿状雨棚来自公开地图；两片绿地边界、浅色与红色园路对照正射与黄浦发布航拍重建。树冠高度、枝叶、公交停放、钢板厚度、站牌内容及季相为游戏近似；绿叶为常态。'}
file.with_suffix('.json').write_text(json.dumps(spec,ensure_ascii=False,indent=2)+'\n')
catalog=ASSETS/'city-world/landmarks/catalog.json';doc=json.loads(catalog.read_bytes())
doc['entries']=register_surveyed_buildings(ASSETS,doc['entries'],json.loads((ASSETS/'shanghai/districts.json').read_bytes())['buildings'],{ID})
catalog.write_text(json.dumps(doc,ensure_ascii=False,separators=(',',':'))+'\n')
