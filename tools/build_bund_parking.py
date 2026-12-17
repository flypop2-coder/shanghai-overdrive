"""Build the photographed entrance and playable first aisle of the Bund floodwall garage."""
import hashlib
import json
import math
import random
import struct
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

from build_pudong_residences import ResidentialMesh
from bund_garage_art import garden_tiles, png, signage

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/assets/shanghai'
site = json.loads((ROOT/'src/bund-parking-layout.json').read_bytes())
origin = site['origin']
dx, dz = site['bankAxis']
vx, vz = dx/math.hypot(dx,dz), dz/math.hypot(dx,dz)
ux, uz = -vz, vx
bottom, ceiling = site['floor'], site['soffit']
L, F, R, B = site['room']
doorF, doorB = site['opening']
portal = site['portal']
face, throat, splay = L+portal['outerOffset'], L+portal['throatOffset'], portal['splay']
mouthF, mouthB = doorF-splay, doorB+splay
doorMid = (doorF+doorB)/2
limit = bottom+portal['clearance']
lintel = bottom+portal['lintelClearance']

survey = {
    'id':'bund-parking','name':'外滩停车库','district':'黄浦 · 外滩与苏州河','origin':[0,0],
    'address':'中山东一路49号，延安东路口信号台东侧','approach':site['driveway'],
    'sources':[
        {'title':'OpenStreetMap contributors · 外滩停车场进口服务道路，三节点原始线形，ODbL 1.0','url':'https://www.openstreetmap.org/way/178412241'},
        {'title':'OpenStreetMap contributors · 外滩停车库点位','url':'https://www.openstreetmap.org/node/1887593819'},
        {'title':'Sevenoaks School Foundation · 华尔道夫酒店附近停车库，到达指南第1页的进口、花箱、收费岛和入口正对面电子屏近照','url':'https://foundation.sevenoaksschool.org/wp-content/uploads/sites/7/2024/11/Parking-Waldorf-Hotel-%E5%8D%8E%E5%B0%94%E9%81%93%E5%A4%AB%E9%85%92%E5%BA%97%E9%99%84%E8%BF%91%E5%81%9C%E8%BD%A6%E5%BA%93.pdf'},
        {'title':'枫行视界，2019年自摄 · 49号门牌、禁令牌、入口的石材、收边和花箱侧面','url':'https://chejiahao.autohome.com.cn/info/3522250','images':['https://cjh2.autoimg.cn/youchuang/g2/M00/B2/AD/autohomecar__ChsEkFycpJuAFsi2AAFVaKawQcs76.jpeg','https://cjh2.autoimg.cn/youchuang/g2/M09/B2/AD/autohomecar__ChsEkFycpJuALUxjAAGsHYrPJJg79.jpeg']},
        {'title':'施玉青，2025年 · 外滩空箱式防汛墙人群荷载限值研究，图2、3、标准段现状及顶板梁网尺寸','url':'https://csdqyfh.ijournals.cn/csdqyfh/article/pdf/250039#page=2'},
        {'title':'高德地图 · 外滩停车库进口 POI','url':'https://www.amap.com/place/B0FFGN6MHN'},
        {'title':'上海市政府 · 外滩滨水区后续管理及空厢停车功能','url':'https://www.shanghai.gov.cn/nw9822/20200906/0001-9822_397500.html'},
        {'title':'上海市外滩风景区综合管理暂行规定第九条 · 空厢车库','url':'https://www.shanghai.gov.cn/xxzfgzwj/20210608/f92e05cdda3041dfbd6cfcf9950d38eb.html'},
        {'title':'地下空间与工程学报 · 上海外滩综合改造，图4防汛空厢剖面','url':'https://dxkjxb.cqu.edu.cn/CN/article/downloadArticleFile.do?attachType=PDF&id=10313'},
        {'title':'Esri World Imagery · 顶视核对服务道路、平台及建筑相对位置','url':'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9'},
        {'title':'上海市测绘院 · 影像上海2026，延安东路口四车道进口及江侧车行道边缘','url':'https://shanghai.tianditu.gov.cn/theme-image/index.html'}],
    'measurements':{
        'photoPostedClearanceM':portal['clearance'],
        'estimatedClearWidthM':round(doorB-doorF,2),
        'apronKerb':{'course':'bund-lujiazui','stationWorldXZ':site['apron']['kerb'],
                     'reference':'tools/surveys/bund-road-markings.json · riverApproach.rows.left',
                     'riseLengthM':site['apron']['riseLength'],
                     'note':'进口外缘按航片路缘裁切，服务道路中心线来自OSM。两侧翼宽和进库坡度依照片与游戏地形拟合。'},
        'typicalWallStudyM':{'segmentLength':21,'boxWidth':[12,15.5],'slabThickness':site['slabThickness'],'crossBeam':[.35,.70],'longitudinalBeam':[.25,.70],'granitePavingThickness':.025},
        'colours':'两组不同日期的照片对照。外部为暖灰褐横缝门楣、奶白大板、蓝黑标牌、米金门牌、黄黑限高杆。电子屏及花卉以2024指南照片为参照。'
    },
    'limits':'进口限高来自实拍标牌。洞宽及门廊比例按照片估计。实测工程论文提供外滩空厢标准断面，未取得49号室内完整实测图。库内第一排车位、管线、电子屏画面、植物及局部梁位为据图重建；可沿进口原路驶出。标牌和材质均自行绘制，未嵌入来源照片。'
}
mesh = ResidentialMesh(survey)


def point(u,y,v):
    return [origin[0]+ux*u+vx*v,y,origin[1]+uz*u+vz*v]


def quad(mat, corners, uv=None):
    mesh.quad(mat,*[point(*p) for p in corners],uv=uv)


def box(mat,u0,v0,u1,v1,y0,y1):
    ring=[point(u0,0,v0),point(u1,0,v0),point(u1,0,v1),point(u0,0,v1)]
    mesh.prism(mat,[(x,z) for x,_,z in ring],y0,y1)
    quad(mat,[(u0,y0,v0),(u0,y0,v1),(u1,y0,v1),(u1,y0,v0)])


def paint(mat,u0,v0,u1,v1,y=bottom+.014):
    quad(mat,[(u0,y,v0),(u1,y,v0),(u1,y,v1),(u0,y,v1)])


def tube(mat,a,b,r,segments=7):
    start,end=np.array(a),np.array(b)
    axis=end-start
    axis=axis/np.linalg.norm(axis)
    normal=np.cross(axis,[0,1,0] if abs(axis[1])<.9 else [1,0,0])
    normal=normal/np.linalg.norm(normal)
    side=np.cross(axis,normal)
    offsets=[r*(math.cos(i*2*math.pi/segments)*normal+math.sin(i*2*math.pi/segments)*side) for i in range(segments)]
    for i,p in enumerate(offsets):
        q=offsets[(i+1)%segments]
        quad(mat,[start+p,start+q,end+q,end+p])


mat=mesh.material
slab=mat('灰色混凝土梁顶','#60605c')
inside=mat('库内侧墙漫反射','#50564e')
base=mat('室内深色墙脚','#444a46')
white=mat('停车线及库内箭头','#d9d8c7')
yellow=mat('退色交通黄','#d5ab53')
rubber=mat('橡胶减速带及防撞条','#343532',rough=.94)
steel=mat('拉丝不锈钢','#888988',metal=.43,rough=.50)
rail=mat('深灰圆管扶手','#575753',metal=.32,rough=.58)
red=mat('消防给水管','#835651')
frame=mat('门框及灯具深灰包边','#505451')
lamp=mat('线性灯管','#d7d7c6',emissive='#c8c7ac')
pool=mat('入口顶灯罩','#b4b5a3')
teal=mat('收费道闸机身','#367371')
led=mat('车道指示灯','#9dd694',emissive='#689567')
vent=mat('风口阴影','#454440')
louver=mat('灰铜色百叶扇片','#767066',metal=.23)
glass=mat('值班窗口暖灰反光玻璃','#474d48',metal=.25,rough=.31)
ink=mat('库内灰绿色导向带','#2c4039')
mid=mat('门廊暖灰色砂岩','#8d8175')
ivory=mat('进口奶油色干挂面板','#d9cebb')
panelEdge=mat('蓝黑标牌侧缘','#262636')
flowerBox=mat('米白色预制花槽','#d3c8af')
cut=mat('花槽深凹扇纹','#7c775f')
asphalt_rng=np.random.default_rng(149)
aggregate=asphalt_rng.normal(0,3.4,(160,160))
aggregate+=np.where(asphalt_rng.uniform(size=aggregate.shape)>.965,8,0)
asphalt_pixels=np.uint8(np.clip(aggregate[:,:,None]+[81,80,75],0,255))
asphalt=mat('入口灰褐细粒沥青',texture=png(Image.fromarray(asphalt_pixels)),rough=.95)


def stone(name,tint,sizes):
    # One course per repeat. The shadow and bevel are baked at their real metric spacing.
    w,h=160,80
    rng=np.random.default_rng(1949 if sizes[1]>.45 else 1949+1)
    grain=rng.normal(0,1.7,(h,w))+rng.normal(0,.70,(h,w))
    grain[0,:]-=32;grain[1,:]-=16;grain[-1,:]+=5
    grain[:,0]-=16;grain[:,1]-=7;grain[:,-1]+=4
    rgb=np.uint8(np.clip(np.array(tint)[None,None,:]+grain[:,:,None],0,255))
    return mat(name,texture=png(Image.fromarray(rgb)),rough=.83),sizes


fascia=stone('门头灰褐石板·横缝及磨边',(103,94,85),(1.82,.32))
cheek=stone('浅米色石板·暖色颗粒及大板接缝',(198,187,170),(1.28,.58))
jamb=stone('洞口内侧灰白石板',(154,150,138),(1.12,.56))
art,rects=signage()
signMat=mat('停车标志手绘图集','#ffffff',texture=art,rough=.68)
screenMat=mat('蓝色导向显示屏','#c9cede',texture=art,emissive='#7991c1',emissive_texture=art)


def facePanel(surface,u,a,b,y0,y1):
    material,(tw,th)=surface
    quad(material,[(u,y0,a),(u,y1,a),(u,y1,b),(u,y0,b)],[(a/tw,-y0/th),(a/tw,-y1/th),(b/tw,-y1/th),(b/tw,-y0/th)])


def sign(key,u,a,b,y0,y1,emitting=False):
    x0,t0,x1,t1=rects[key]
    quad(screenMat if emitting else signMat,[(u,y0,a),(u,y1,a),(u,y1,b),(u,y0,b)],[(x1,t1),(x1,t0),(x0,t0),(x0,t1)])


# The enclosed floor receives less skylight as distance from the photographed mouth increases.
w,h=170,640
v,u=np.mgrid[0:h,0:w];u=L+(R-L)*u/(w-1);v=F+(B-F)*v/(h-1)
fall=np.zeros_like(u)
for light in range(-28,35,7):
    for lane in (4.9,11.8):
        fall+=.16*np.exp(-((u-lane)/2.6)**2-((v-light)/3.5)**2)
entry=.57*np.exp(-((u-L)/5.7)**2-((v-doorMid)/4.2)**2)
occlusion=np.minimum(1,np.minimum((u-L)/1.8,(R-u)/1.8))*.16+.76
for cu,cv in site['columns']:
    occlusion-=.25*np.exp(-((u-cu)/.8)**2-((v-cv)/1.1)**2)
baseLight=(.62+fall+entry)*occlusion+np.random.default_rng(49).normal(0,.012,u.shape)
rgb=np.uint8(np.clip(baseLight[:,:,None]*[70,74,69],0,255))
floor=mat('车库地坪 · 天光衰减和顶灯光池',texture=png(Image.fromarray(rgb)),rough=.77)
quad(floor,[(L,bottom,F),(R,bottom,F),(R,bottom,B),(L,bottom,B)],[(0,0),(1,0),(1,1),(0,1)])

# The existing promenade's paving covers the cast lid. The cited structural study specifies
# a 180 mm plate with 700 mm total-depth ribs, in a standard 21 m longitudinal segment.
box(slab,L-.29,F-.32,R+.29,B+.32,ceiling,ceiling+site['slabThickness'])
ribs=site['ribs']
ribBottom=ceiling+site['slabThickness']-ribs['overallDepth']
for u in ribs['longitudinalU']:
    half=ribs['longWidth']/2
    box(slab,u-half,F,u+half,B,ribBottom,ceiling)
ribStations={F,B}
for i in range(math.ceil((B-F)/ribs['segmentLength'])):
    for offset in ribs['crossOffsets']:
        v=F+ribs['segmentLength']*i+offset
        if F<v<B: ribStations.add(v)
for v in sorted(ribStations):
    half=ribs['crossWidth']/2
    box(slab,L,max(F,v-half),R,min(B,v+half),ribBottom,ceiling)

for a,b,c,d in [(R,F,R+.29,B),(L,F-.32,R,F),(L,B,R,B+.32)]:
    box(inside,a,b,c,d,bottom,ceiling)
    box(base,a-.012,b-.012,c+.012,d+.012,bottom,bottom+.34)
# Indirect light varies in height and along the aisle. The opposite wall reads in
# shadow from the sunny street, with brighter patches close to individual fixtures.
wall_v,wall_y=np.mgrid[0:384,0:64]
wall_v=F+(B-F)*wall_v/383
wall_y=bottom+(ceiling-bottom)*wall_y/63
wash=.44+.17*np.exp(-((wall_y-1.68)/.82)**2)
for pos in range(-28,35,7):
    wash+=.19*np.exp(-((wall_v-pos)/2.3)**2-((wall_y-2.35)/.81)**2)
wall_pixels=np.uint8(np.clip(wash[:,:,None]*[104,109,100],0,255))
wallFinish=mat('库内墙面间接照度及灯带反射',texture=png(Image.fromarray(wall_pixels)),rough=.88)
def indoor_face(u,a,b):
    quad(wallFinish,[(u,bottom,a),(u,ceiling,a),(u,ceiling,b),(u,bottom,b)],[(0,(a-F)/(B-F)),(1,(a-F)/(B-F)),(1,(b-F)/(B-F)),(0,(b-F)/(B-F))])
indoor_face(R-.004,F,B)
box(ink,R-.025,F,R-.008,B,1.50,1.75)
for v in range(-30,35,4):
    box(base,R-.029,v,R-.021,v+.013,bottom+.37,ceiling)

# Deep cream-coloured returns flare towards the pavement. The sign spans extend beyond
# the opening onto solid facing. Do not put a rectangular pier inside the photographed flare.
for lo,hi,end,edge,inner in [(F-.32,mouthF,mouthF,doorF,F-.32),(mouthB,B+.32,mouthB,doorB,B+.32)]:
    ring=[(face,inner),(face,end),(throat,edge),(throat,inner)]
    mesh.prism(ivory,[(point(u,0,v)[0],point(u,0,v)[2]) for u,v in ring],bottom,3.995)
    facePanel(cheek,face-.004,lo,hi,bottom,lintel)
    facePanel(fascia,face-.005,lo,hi,lintel,3.995)
    # The splayed jamb is already a face of the stone volume. Its panel finish
    # sits a few millimetres towards the opening so both surfaces cannot fight.
    reveal=.006 if end<doorMid else -.006
    quad(jamb[0],[(face,bottom,end+reveal),(face,lintel,end+reveal),(throat,lintel,edge+reveal),(throat,bottom,edge+reveal)],[(0,0),(0,-(lintel-bottom)/.56),(1,-(lintel-bottom)/.56),(1,0)])
    indoor_face(throat+.002,min(inner,edge),max(inner,edge))
    box(base,throat, min(inner,edge),throat+.013,max(inner,edge),bottom,bottom+.29)

box(mid,face,mouthF,throat,mouthB,lintel,3.995)
facePanel(fascia,face-.005,mouthF,mouthB,lintel,3.995)
# The opaque slab extends to the outward facing stone head, with a drip lip at its top.
box(mid,face-.035,F-.32,L-.285,B+.32,3.945,4.025)
box(frame,face+.08,mouthF,throat,mouthB,lintel-.025,lintel)

for key,lo,hi in [('left',-17.52,-14.65),('name',-22.58,-18.58),('entry',-24.81,-23.31),('right',-29.37,-25.61)]:
    box(panelEdge,face-.12,lo,face,hi,3.015,3.905)
    sign(key,face-.122,lo+.016,hi-.016,3.032,3.891)
box(mid,face-.07,-22.46,face-.014,-21.90,2.762,2.975)
sign('49',face-.073,-22.45,-21.91,2.769,2.969)
sign('tariff',face-.018,mouthB+.36,mouthB+1.04,bottom+.50,lintel+.03)

# Hanging black and yellow 1.9 m clearance bar, with slim suspension rods and separate lens.
barU=face+.108
for v in (mouthF+.32,mouthB-.32):
    tube(steel,(barU,limit+.057,v),(barU,lintel,v),.012,5)
n=22
for k in range(n):
    a=mouthF+.17+(mouthB-mouthF-.34)*k/n
    b=mouthF+.17+(mouthB-mouthF-.34)*(k+1)/n
    tube(yellow if k%2==0 else rubber,(barU,limit+.0325,a),(barU,limit+.0325,b),.0325,8)

# One recessed booth on the driver's left, horizontal grille on the opposite cheek.
# Both remain outside the shared clear-width at the throat.
for v,side in [(doorB,1),(doorF,-1)]:
    end=throat+site['boothReturnLength']
    box(ivory,throat,v+side*.03,end,v+side*.42,bottom,lintel)
    vb=v+side*.017
    start,stop=throat+.13,end-.18
    quad(frame,[(start,1.33,vb),(stop,1.33,vb),(stop,2.32,vb),(start,2.32,vb)])
    vb-=side*.008
    start+=.055;stop-=.055
    quad(glass if side==1 else vent,[(start,1.39,vb),(stop,1.39,vb),(stop,2.25,vb),(start,2.25,vb)])
    if side==1:
        for t in (1/3,2/3):
            u=start+(stop-start)*t
            box(steel,u-.015,vb-.01,u+.015,vb+.01,1.38,2.26)
        box(ivory,start-.095,v-.08,stop+.095,v+.015,1.28,1.35)
    else:
        for j in range(11):
            y=1.39+j*.078
            quad(louver,[(start,y,vb-.008),(stop,y,vb-.008),(stop,y+.040,vb+.028),(start,y+.040,vb+.028)])
for v in [doorB-.73,doorF+.73]:
    box(pool,face+.36,v-.25,face+.74,v+.25,lintel-.044,lintel)
    box(lamp,face+.42,v-.19,face+.67,v+.19,lintel-.052,lintel-.045)

# LED on the wall beyond the turn. Its face is shaded and independently emissive.
box(frame,R-.14,doorMid-2.56,R-.025,doorMid+2.56,1.47,2.79)
sign('screen',R-.143,doorMid-2.49,doorMid+2.49,1.55,2.72,True)
for i,(_,v) in enumerate(site['columns']):
    sign('bay'+str(i),R-.036,v-.97,v+.97,1.85,2.44)

# Reuse the same surveyed kerb, rises and diagonals that the running game uses
# for tyre height. The OSM service centreline starts inside the public lanes.
triangles=json.loads(subprocess.check_output([
    'node','--input-type=module','-e',
    "import {bundParkingApron} from './src/bund-parking.js'; process.stdout.write(JSON.stringify(bundParkingApron));"
],cwd=ROOT))
for corners in triangles:
    mesh.triangle(asphalt,*corners,uv=[((x-origin[0])/.92,(z-origin[1])/.92) for x,_,z in corners])
# Drain laid just above the continuous threshold at the street side.
grille=mat('沟篦电镀铁条','#797873',metal=.38)
box(rubber,face-.12,mouthF+.05,face+.14,mouthB-.05,bottom+.008,bottom+.017)
for i in range(6):
    a=mouthF+.07+(mouthB-mouthF-.14)*i/6
    b=mouthF+.07+(mouthB-mouthF-.14)*(i+1)/6-.015
    for j in range(3):
        box(grille,face-.093+.073*j,a,face-.073+.073*j,b,bottom+.017,bottom+.023)
    for k in range(4):
        v=a+(b-a)*k/4
        paint(grille,face-.092,v,face+.078,v+.019,bottom+.024)

# Exterior speed hump and cast-iron municipal access cover, aligned to the diagonal approach.
def roadlocal(u,v):
    # Centre and normal of the last straight approach, expressed in the garage basis.
    x,z=site['driveway'][1]
    bu,bv=(x-origin[0])*ux+(z-origin[1])*uz,(x-origin[0])*vx+(z-origin[1])*vz
    theta=math.atan2(doorMid-bv,face-bu)
    return (face+u*math.cos(theta)-v*math.sin(theta), doorMid+u*math.sin(theta)+v*math.cos(theta))


for i in range(14):
    a=-3.36+i*.48
    for j,(x0,x1,h0,h1) in enumerate([(-.29,-.13,.008,.055),(-.13,.13,.055,.055),(.13,.29,.055,.008)]):
        vertices=[]
        for x,v,y in ((x0,a,h0),(x1,a,h1),(x1,a+.475,h1),(x0,a+.475,h0)):
            u,v=roadlocal(-5.12+x,v)
            vertices.append((u,bottom+y,v))
        quad(yellow if i%2 else rubber,vertices)
cover=mat('铸铁井盖与铸纹','#66665f',metal=.21)
u,v=roadlocal(-2.67,.7)
for k in range(24):
    a,b=2*math.pi*k/24,2*math.pi*(k+1)/24
    mesh.triangle(cover,point(u,bottom+.021,v),point(u+.36*math.cos(a),bottom+.021,v+.36*math.sin(a)),point(u+.36*math.cos(b),bottom+.021,v+.36*math.sin(b)))
for offset in [-.20,-.10,0,.10,.20]:
    reach=math.sqrt(.3**2-offset**2)
    paint(grille,u-reach,v+offset,u+reach,v+offset+.012,bottom+.024)

# A freestanding P arrow and a slim turquoise one-car sign, positioned off the driving line.
u,v=-24.92,-40.18
for side in (-1,1):
    for z in (v-.54,v+.54):
        tube(rail,(u+side*.28,.59,z),(u,1.57,z),.025,5)
sign('direction',u-.14,v-.51,v+.51,.87,1.47)
islandU,islandF,islandEnd,islandB=site['island']
v=(islandF+islandB)/2
box(base,islandU,islandF,islandEnd,islandB,bottom,bottom+.11)
u=islandU+.23
box(teal,u,v-.20,u+.30,v+.20,bottom+.11,bottom+1.15)
sign('island',u-.003,v-.17,v+.17,bottom+.17,bottom+1.09)
box(led,u-.006,v-.105,u,v+.105,bottom+1.11,bottom+1.135)
# A pair of short photographed traffic cones leaves the centre of the entry clear.
coneU=islandEnd-.16
for v in (doorF+.32,doorB-.29):
    box(rubber,coneU-.12,v-.12,coneU+.12,v+.12,bottom,bottom+.07)
    for j,(r0,r1) in enumerate([(.125,.10),(.10,.074),(.074,.048)]):
        a=bottom+.07+j*.16
        for k in range(8):
            ang0,ang1=k*math.pi/4,(k+1)*math.pi/4
            quad(red if j!=1 else white,[(coneU+r*math.cos(t),y,v+r*math.sin(t)) for r,y,t in [(r0,a,ang0),(r0,a,ang1),(r1,a+.16,ang1),(r1,a+.16,ang0)]])

u,v=roadlocal(2.36,-.04)
arrow=[(-.38,-.75),(-.06,-.75),(-.06,.19),(.31,.19),(-.23,.89),(-.77,.19),(-.38,.19)]
mesh.cap(white,[point(u+x,0,v+z)[::2] for x,z in arrow],bottom+.024)

# Native lofted flower heads and pollarded branches. Seasonal placement follows the
# arrival photograph: burgundy roof shrubs behind the rail, pale fluted pots at street level.
rng=random.Random(49)
soil=mat('深色栽植土','#4a443a')
hedgeArt,sprigArt,bloomArt=garden_tiles()
hedge=mat('修剪灌木·细叶与暗红枝梢',texture=hedgeArt,rough=.93)
redHedge=mat('修剪红叶·嫩梢',color='#f1bdae',texture=hedgeArt,rough=.93)
sprig=mat('枝梢和垂叶·透空',texture=sprigArt,rough=.94)
bloom=mat('街边时花·重叠红苞叶',texture=bloomArt,rough=.90)
bark=mat('修剪小乔木枝干','#716a5a')


def crown(u,y,v,ru,ry,rv,sides=15):
    # Connected, irregular rings give the clipped hedge a flat shoulder and individual crowns.
    rings=[]
    amounts=[(-.88,.46),(-.35,.94),(.29,1),(.78,.65)]
    for i,(height,radius) in enumerate(amounts):
        vertices=[]
        for k in range(sides):
            ang=2*math.pi*k/sides+.18*(i%2)
            size=radius*rng.uniform(.90,1.08)
            vertices.append((u+ru*size*math.cos(ang),y+ry*(height+rng.uniform(-.045,.045)),v+rv*size*math.sin(ang)))
        rings.append(vertices)
    for layer in range(3):
        for k in range(sides):
            j=(k+1)%sides
            scale=(ru+rv)*math.pi/.37
            material=redHedge if layer==2 else hedge
            quad(material,[rings[layer][k],rings[layer][j],rings[layer+1][j],rings[layer+1][k]],
                 [(scale*k/sides,layer*.48),(scale*(k+1)/sides,layer*.48),(scale*(k+1)/sides,(layer+1)*.48),(scale*k/sides,(layer+1)*.48)])
    for k in range(sides):
        tri=[(u,y+ry,v),rings[-1][k],rings[-1][(k+1)%sides]]
        mesh.triangle(redHedge,*[point(*p) for p in tri],uv=[((p[0]-u)/.37,(p[2]-v)/.37) for p in tri])


def spray(material,u,y,v,width,height,angle,lean=0):
    dx=math.cos(angle)*width/2;dz=math.sin(angle)*width/2
    shiftU=-math.sin(angle)*lean;shiftV=math.cos(angle)*lean
    quad(material,[(u-dx,y,v-dz),(u+dx,y,v+dz),(u+dx+shiftU,y+height,v+dz+shiftV),(u-dx+shiftU,y+height,v-dz+shiftV)],[(0,1),(1,1),(1,0),(0,0)])



top=4.03
railA,railB=F+.40,-11.7
for h,du,r in [(.13,.09,.011),(.27,.14,.012),(.40,.185,.012),(.54,.235,.012),(.69,.30,.042)]:
    tube(rail if h==.69 else steel,(face+.19+du,top+h,railA),(face+.19+du,top+h,railB),r,8)
for i in range(11):
    v=railA+(railB-railA)*i/10
    tube(rail,(face+.23,top+.008,v),(face+.49,top+.68,v),.043,6)
u=face+.99
box(mid,u-.26,railA,u+.78,railB,top,top+.14)
box(soil,u-.205,railA+.06,u+.71,railB-.06,top+.13,top+.155)
for i in range(8):
    v=railA+1.05+i*2.37
    crown(u+.15,top+.41,v,.56,.35,.85)
    crown(u+.30,top+.47,v+.20,.42,.33,.54)
    for k in range(11):
        angle=k*math.tau/11
        spray(sprig,u+.15+.44*math.cos(angle),top+.39,v+.69*math.sin(angle),.38,.30,angle+math.pi/2,.05)
for v in [-28.2,-23.55,-18.6,-13.55]:
    u=face+1.63
    tube(bark,(u,top+.14,v),(u+.04,top+1.04,v+.02),.06,7)
    for k in range(5):
        ang=k*2*math.pi/5+rng.uniform(-.30,.30)
        du,dv=math.cos(ang),math.sin(ang)
        root=(u+.03,top+.77,v+.016)
        fork=(u+.20*du,top+1.34,v+.25*dv)
        end=(u+.34*du,top+1.83+rng.random()*.18,v+.45*dv)
        tube(bark,root,fork,.038,5);tube(bark,fork,end,.022,5)
        tube(bark,fork,(end[0]+.14*dv,end[1]-.13,end[2]-.14*du),.012,5)
        for angle in (ang,ang+1.3):
            spray(sprig,end[0],end[1]-.24,end[2],.34,.36,angle,.035)

for u,v in [(face-1.05,mouthB+.83),(face-1.13,mouthB+2.56),(face-1.07,mouthF-1.32)]:
    box(flowerBox,u-.39,v-.64,u+.39,v+.64,bottom+.08,bottom+.67)
    box(flowerBox,u-.423,v-.68,u+.423,v+.68,bottom+.59,bottom+.714)
    box(base,u-.33,v-.59,u+.33,v+.59,bottom+.035,bottom+.08)
    paint(soil,u-.365,v-.60,u+.365,v+.60,bottom+.717)
    for k in range(4):
        for signV in (-1,1):
            points=[(u-.394,bottom+.17+(j/7)*.37,v+signV*(.030+k*.105+.23*math.sin(j/7*1.4))) for j in range(8)]
            for a,b in zip(points,points[1:]):
                quad(cut,[a,b,(b[0],b[1],b[2]+.017),(a[0],a[1],a[2]+.017)])
    for i in range(7):
        cv=v-.50+i*.164
        for j in (-1,1):
            cu=u+j*.15+rng.uniform(-.045,.045)
            spray(sprig,cu,bottom+.68,cv,.37,.24,rng.random()*math.pi,.05)
            spray(bloom,cu,bottom+.75,cv,.42,.23+rng.random()*.11,rng.random()*math.pi,.06)
            spray(bloom,cu,bottom+.76,cv,.35,.22,rng.random()*math.pi,.02)
    for j in range(5):
        cv=v-.54+.27*j
        spray(sprig,u-.40,bottom+.39,cv,.25,.36,math.pi*.5+.23*rng.random(),.08)

# Interior services below the downstands, leaving the aisle free.
for u in (L+1.,R-1.6):
    box(steel,u,-30,u+.43,34,ribBottom-.25,ribBottom-.05)
    for v in range(-29,35,4):
        box(frame,u-.018,v,u+.448,v+.04,ribBottom-.265,ribBottom-.035)
tube(red,(R-2.55,ribBottom-.135,-30.5),(R-2.55,ribBottom-.135,34.5),.072,8)
for v in range(-28,35,7):
    for u in (4.9,11.8):
        box(frame,u-.15,v-1.01,u+.15,v+1.01,ribBottom-.105,ribBottom-.042)
        box(lamp,u-.095,v-.94,u+.095,v+.94,ribBottom-.116,ribBottom-.105)
for u,v in site['columns']:
    r=site['columnRadius']
    box(inside,u-r,v-r,u+r,v+r,bottom,ribBottom)
    box(base,u-r-.008,v-r-.008,u+r+.008,v+r+.008,bottom,1.42)
    for y in (.91,1.19):
        box(yellow,u-r-.014,v-r-.014,u+r+.014,v+r+.014,y,y+.092)
for i in range(15):
    v=-7.7+i*2.7
    paint(white,8.97,v,14.0,v+.09)
    if i<14:
        for k in (.43,1.50):
            box(rubber,13.40,v+k,13.63,v+k+.53,bottom,bottom+.11)
            box(yellow,13.42,v+k+.1,13.61,v+k+.21,bottom+.105,bottom+.13)
for v in (-6.,8.,22.):
    paint(white,5.02,v-1.22,5.15,v+.56)
    mesh.triangle(white,point(4.65,bottom+.016,v+.56),point(5.09,bottom+.016,v+1.34),point(5.52,bottom+.016,v+.56))

# Tag only movement surfaces and body-size obstacles. Decoration and sign plates
# should not create invisible ledges for the 1.80 m pedestrian or inflate their queries.
p=OUT/'bund-parking.glb'
mesh.write(p)
raw=p.read_bytes()
n=struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:20+n])
for material in doc['materials']:
    if material['name'] in (sprig,bloom):
        material.update(alphaMode='MASK',alphaCutoff=.43)
primitives=doc['meshes'][0]['primitives']
walkable={asphalt,floor,slab,inside,ivory,mid,rubber,flowerBox}
groups={True:[],False:[]}
for primitive in primitives:
    name=doc['materials'][primitive['material']]['name']
    groups[name in walkable].append(primitive)
doc['meshes']=[{'name':'地面和结构','primitives':groups[True]},{'name':'现场饰面与设施','primitives':groups[False]}]
doc['nodes']=[{'name':survey['name'],'children':[1,2]},{'name':'车库步行空间','mesh':0,'extras':{'walkSurface':'paving'}},{'name':'外滩停车库细部','mesh':1,'extras':{'walkSurface':False}}]
js=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
js+=b' '*(-len(js)%4)
raw=struct.pack('<4s4I',b'glTF',2,len(raw)+len(js)-n,len(js),0x4e4f534a)+js+raw[20+n:]
p.write_bytes(raw)
bounds=[doc['accessors'][pr['attributes']['POSITION']] for pr in primitives]
survey['bounds']=[min(a['min'][i] for a in bounds) for i in (0,2)]+[max(a['max'][i] for a in bounds) for i in (0,2)]
survey['sha256']=hashlib.sha256(raw).hexdigest()
(OUT/'bund-parking.json').write_text(json.dumps(survey,ensure_ascii=False,indent=2)+'\n')
