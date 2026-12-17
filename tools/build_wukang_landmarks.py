"""Build five registered Wukang Road landmarks. Run from the repo root:
uv run --with numpy --with shapely --with pillow --with mapbox-earcut python tools/build_wukang_landmarks.py --cache /tmp/wukang-inputs
The original mansion GLB and the licensed photographs are fetched on first use.
Use --only mansion to refresh the mansion and its existing navigation catalog entry.
"""
import argparse
import hashlib
import json
import math
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageStat
from shapely.geometry import Polygon
from yanan_east_models import StreetMesh, historic_glass, pane, png, add_wall
from bund_palace_hotel_model import Elevation
import wukang_mansion_model

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'dist/assets/streets/hengfu'
SURVEY = Path(__file__).parent / 'surveys/wukang-buildings.json'
MX = 111195 * math.cos(math.radians(31.226))
BAJIN = 'https://commons.wikimedia.org/wiki/File:Ba_Jin_house,_Shanghai.JPG'
MIDAN = 'https://commons.wikimedia.org/wiki/File:20260209_Midget_Apartments.jpg'
SHARE = 'https://creativecommons.org/licenses/by-sa/4.0/'
MAP = 'https://www.openstreetmap.org/way/'
ORTHO = 'https://map4.shanghai-map.net/arcgis/rest/services/shyx2026/MapServer'


def fetch(cache, name, url):
    path = cache / name
    if not path.is_file():
        subprocess.run(['curl', '-fLsS', '--retry', '2', '--max-time', '90', url, '-o', str(path)], check=True)
    return path


def world(lon, lat):
    return [(lon - 121.496) * MX, (31.226 - lat) * 111195]


def mansion(site, out, cache):
    return wukang_mansion_model.build(site, out, cache, fetch)


def render_chip(im,rect,reference):
    chip=texture_crop(im,rect,reference)
    mean=ImageStat.Stat(chip).mean
    return Image.blend(Image.new('RGB',chip.size,tuple(map(round,mean))),chip,.32)


def texture_crop(im, rect, reference):
    rx,ry=reference
    area=tuple(round(n*im.size[i%2]/(rx,ry)[i%2]) for i,n in enumerate(rect))
    return im.crop(area).resize((160,192), Image.Resampling.LANCZOS)


def bajin(site,out,cache):
    ring=site['ring']
    im=Image.open(fetch(cache, 'bajin-full.jpg', 'https://upload.wikimedia.org/wikipedia/commons/0/07/Ba_Jin_house%2C_Shanghai.JPG')).convert('RGB')
    mesh=StreetMesh(site)
    # Surface chips and green timber glazing are taken from this very house.
    dash=mesh.material('细卵石抹面',texture=png(render_chip(im,(380,238,407,263),(600,450))),rough=.96)
    leaf=mesh.material('巴金故居南立面 · 绿色木窗实拍',texture=png(texture_crop(im,(321,279,371,344),(600,450))),rough=.73)
    wood=mesh.material('瓶绿色木门框','#2f493f',rough=.83)
    white=mesh.material('泛白窗台、檐口','#ddd9ce',rough=.92)
    tile=mesh.material('红褐色瓦坡','#7a503d',rough=.9)
    mesh.prism(dash,ring,-.05,7.0)
    front=Elevation(ring[3],ring[2]);back=Elevation(ring[1],ring[0])
    sides=[Elevation(ring[0],ring[3]),Elevation(ring[2],ring[1])]
    # Bent gable profile is visible on the garden facade.
    profile=[(-.42,6.96),(1.03,8.92),(front.length*.5,11.1),(front.length-1.03,8.92),(front.length+.42,6.96)]
    for face in (front,back):
        for (s,y),(t,v) in zip(profile,profile[1:]):
            mesh.quad(dash,face.point(s,6.94),face.point(t,6.94),face.point(t,v),face.point(s,y))
        for f in (0,1):
            for i in range(4):
                x=face.length*(.147+i*.237); bot=(.28 if i in (1,2) else .63) if f==0 else 4.3
                height=2.74 if f==0 else 2.04
                pane(mesh,face,leaf,x,face.length*.168,bot,bot+height,.055,wood)
                face.trim(mesh,white,x-face.length*.091,x+face.length*.091,bot-.09,bot,.03,.15)
        # Semicircular divided loft window, fitted inside the south gable.
        mid=face.length*.5;radius=2.28;lo=7.91;glass=mesh.material('半圆花窗玻璃','#4a6059',rough=.5)
        for i in range(18):
            ang=i*math.pi/18;nxt=(i+1)*math.pi/18
            mesh.triangle(glass,face.point(mid,lo,.07),face.point(mid+radius*math.cos(ang),lo+1.62*math.sin(ang),.07),face.point(mid+radius*math.cos(nxt),lo+1.62*math.sin(nxt),.07))
        for x in [-1.6,-.8,0,.8,1.6]:
            face.trim(mesh,wood,mid+x-.04,mid+x+.04,lo,lo+1.62*math.sqrt(1-(x/radius)**2),.071,.11)
        face.trim(mesh,white,mid-radius-.08,mid+radius+.08,lo-.12,lo,.05,.16)
    for (s,y),(t,v) in zip(profile,profile[1:]):
        f0=front.point(s,y,.53);f1=front.point(t,v,.53)
        b0=back.point(front.length-s,y,.53);b1=back.point(front.length-t,v,.53)
        mesh.quad(tile,f0,b0,b1,f1)
        for a,b in [(f0,f1),(b0,b1)]:
            mesh.quad(white,(a[0],a[1]-.16,a[2]),(b[0],b[1]-.16,b[2]),b,a)
    for f in sides:
        for floor in (0,1):
            for i in range(3):
                pane(mesh,f,leaf,f.length*(i+.5)/3,1.3,.9+3.6*floor,2.9+3.6*floor,.045,wood)
    for i in range(3):
        front.trim(mesh,white,front.length*.28,front.length*.72,-.03,.08*(3-i),.17*i,.17*(i+1))
    mesh.write(out)
    return [dict(title='Ba Jin house, Shanghai.JPG',author='Jpbowen',license=SHARE,source=BAJIN,changes='Garden-facing window and pebbledash samples cropped from source, resized and embedded in this reconstruction; adaptations licensed CC BY-SA 4.0.'),
            dict(title='保护范围与建筑平面 · 上海市文化和旅游局',source='https://whlyj.sh.gov.cn/cmsres/1a/1a4769b5ccca4fe69f258cb217a463aa/d6ef3920b48ce0de4be34a048c978fd5.pdf#page=53'),
            dict(title='上海图书馆 · 武康路113号',source='https://data.library.sh.cn/entity/architecture/if3k5yb021u3c4vd')]


def midan(site,out,cache):
    ring=site['ring'];mesh=StreetMesh(site)
    photo_url='https://www.shanghaisights.com/media/wukang-north/midan-exterior-2026-v1.webp'
    im=Image.open(fetch(cache,'midan-big.webp',photo_url)).convert('RGB')
    grey=mesh.material('灰色水泥拉毛',texture=png(render_chip(im,(333,47,355,68),(680,453))),rough=.91)
    ivory=mesh.material('浅色压顶及线脚','#c8c1b0',rough=.88)
    metal=mesh.material('深色金属窗框','#3e403b',rough=.76)
    glass=historic_glass(mesh,'密丹公寓钢窗',(71,80,78),(57,60,57),(.24,.49,.74),(.34,.69))
    # The source camera faces the cut-off corner. Rectify only its four upper
    # floors; omit cars, visitors and the signal pole in the street-level photo.
    points=[(293,34),(282,354),(389,354),(373,34)]
    quad=[u*im.size[0]/680 if axis==0 else u*im.size[1]/453 for pt in points for axis,u in enumerate(pt)]
    rect=im.transform((256,640),Image.Transform.QUAD,quad,Image.Resampling.BICUBIC)
    principal=mesh.material('密丹公寓街角 · 2026 年实景立面',texture=png(rect),rough=.86)
    shop=mesh.material('首层木饰店面','#875436',rough=.83)
    roof=mesh.material('屋顶灰毡','#6f716b',rough=.95)
    mesh.prism(grey,ring,-.08,16.5)
    mesh.cap(roof,ring,16.51)
    edges=[Elevation(p,ring[(i+1)%len(ring)]) for i,p in enumerate(ring)]
    nose=edges[0];w=nose.length
    nose.face(mesh,principal,0,w,3.33,16.20,.04,uv=[(0,1),(1,1),(1,0),(0,0)])
    nose.trim(mesh,ivory,.17*w,.83*w,3.26,3.4,.03,.23)
    nose.face(mesh,shop,w*.09,w*.91,.25,2.77,.05)
    for i in range(3):
        nose.face(mesh,glass,w*(.13+.25*i),w*(.35+.25*i),.38,2.45,.10)
    nose.trim(mesh,metal,.06*w,.94*w,2.74,3.22,.07,.32)
    # The photograph has a projecting flower box at the first dwelling window.
    nose.trim(mesh,ivory,.23*w,.77*w,4.17,4.42,.06,.32)
    for i,e in enumerate(edges):
        e.trim(mesh,ivory,-.03,e.length+.03,16.30,16.60,-.05,.28)
        if i==0:continue
        bays=max(1,int(round(e.length / 3.55)))
        for bay in range(bays):
            s=e.length*(bay+.5)/bays;width=min(1.75,e.length*.65/bays)
            for floor in range(1,5):
                bottom=3.55+(floor-1)*3.08
                pane(mesh,e,glass,s,width,bottom+.47,bottom+2.26,.06,metal)
                e.trim(mesh,ivory,s-width*.55,s+width*.55,bottom+.31,bottom+.48,.04,.21)
            if i in (1,6):
                e.trim(mesh,ivory,s-.13,s+.13,4.17,13.01,.01,.14)
            e.face(mesh,metal,s-width*.52,s+width*.52,.28,2.67,.04)
            e.face(mesh,glass,s-width*.44,s+width*.44,.45,2.45,.07)
    mesh.write(out)
    return [dict(title='20260209 Midget Apartments.jpg',source=MIDAN,author='Windmemories',license=SHARE,
                 resizedSource=photo_url,changes='Rectified central upper facade and pebble render sample, street-level pedestrians excluded. Adaptations CC BY-SA 4.0.'),
            dict(title='密丹公寓街角实景、原设计与平面',source='https://www.shanghaisights.com/zh/places/midan-apartments/'),
            dict(title='徐汇区人民政府新闻办公室、文旅局供图',source='https://paper.people.com.cn/rmrb/images/2024-05/08/09/rmrb2024050809.pdf')]


def corner_apartment(site,out,cache):
    ring=site['ring'];mesh=StreetMesh(site)
    kempton=site['key']=='kempton';h=site['height']
    wall=mesh.material('开普敦 · 水泥砂浆' if kempton else '国富门 · 米灰抹面',
                       '#beb8aa' if kempton else '#c4bdb2',rough=.93)
    shade=mesh.material('水刷石基座','#989487',rough=.89)
    sash=mesh.material('深色钢窗及店面框','#484944',rough=.77)
    light=mesh.material('水泥窗缘、压顶','#cfcac0',rough=.9)
    strip=mesh.material('国富门窗间毛面粉刷','#9f9e98',rough=.91)
    glass=historic_glass(mesh,'衡复街区 · 钢窗玻璃',(86,94,91),(50,54,50),(.24,.50,.76),(.35,.72))
    roof=mesh.material('老公寓灰顶','#8e8982' if not kempton else '#9a6752',rough=.95)
    mesh.prism(wall,ring,-.12,h)
    mesh.cap(roof,ring,h+.015)
    # The survey is counterclockwise; local positive depth points outdoors.
    def face(i):
        return Elevation(ring[(i+1)%len(ring)],ring[i])
    def window(e,s,w,low,hi,depth=0):
        e.trim(mesh,shade,s-w*.50,s+w*.50,low-.04,hi+.07,depth,depth+.04)
        e.face(mesh,glass,s-w*.46,s+w*.46,low+.08,hi-.07,depth+.055,
               uv=[(0,1),(1,1),(1,0),(0,0)])
        e.trim(mesh,light,s-w*.52,s+w*.52,low-.12,low+.03,depth+.02,depth+.16)
    for i in range(len(ring)):
        e=face(i);span=e.length
        # The rear party wall has no windows or shop openings.
        shared=(i==0 if kempton else i==5)
        e.trim(mesh,light,0,span,h-.17,h+.02,-.02,.10)
        if shared or span<1.7:continue
        e.face(mesh,shade,0,span,.04,3.11,.015)
        count=max(1,round(span/4.0))
        for j in range(count):
            s=span*(j+.5)/count;w=min(3.6,.84*span/count)
            e.face(mesh,sash,s-w*.5,s+w*.5,.2,2.72,.04)
            e.face(mesh,glass,s-w*.45,s+w*.45,.37,2.55,.06,uv=[(0,1),(1,1),(1,0),(0,0)])
        e.trim(mesh,sash,0,span,2.7,2.99,.02,.14)
        if kempton and i==1:
            # The archived original elevation has three portholes, three
            # vertically aligned window bands in relief, and a stairwell slit.
            for floor in range(3):
                lo=3.92+3.36*floor
                for station,width in ((.32,.13),(.58,.255),(.84,.14)):
                    window(e,span*station,span*width,lo+.25,lo+1.72,.13 if station==.58 else .02)
                s=span*.13;cy=lo+1.02;radius=.30
                for k in range(18):
                    a=2*math.pi*k/18;b=2*math.pi*(k+1)/18
                    def pt(rad,ang,dep):return e.point(s+rad*math.cos(ang),cy+rad*math.sin(ang),dep)
                    mesh.triangle(sash,e.point(s,cy,.12),pt(radius,a,.12),pt(radius,b,.12))
                    mesh.quad(light,pt(radius,a,.14),pt(radius,b,.14),pt(radius+.13,b,.14),pt(radius+.13,a,.14))
            for s in (.425,.732):
                e.trim(mesh,light,span*s-.12,span*s+.12,3.35,h+.18,.02,.28)
            continue
        floors=3 if kempton else 4;pitch=(h-3.25)/floors
        for floor in range(floors):
            lo=3.25+floor*pitch
            if not kempton:e.face(mesh,strip,0,span,lo+.66,lo+2.35,.034)
            for j in range(count):
                s=span*(j+.5)/count;w=min(3.3,span*.63/count)
                window(e,s,w,lo+.88,lo+2.29,.045)
                if not kempton and i in (1,2) and floor in (1,2):
                    e.trim(mesh,shade,s-w*.57,s+w*.57,lo+.34,lo+.48,.05,.7)
                    for z in (.53,1.1):
                        e.trim(mesh,sash,s-w*.57,s+w*.57,lo+z,lo+z+.048,.66,.71)
                    for off in np.linspace(-w*.54,w*.54,6):
                        e.trim(mesh,sash,s+off-.025,s+off+.025,lo+.46,lo+1.1,.67,.72)
    mesh.write(out)
    return [dict(title='徐汇区房管局修缮记录、1947 年上海行号路图录定位及城建档案原始立面',
                 source='https://sghexport.shobserver.com/html/baijiahao/2024/01/22/1239744.html'),
            dict(title='徐汇区政协 · 走进武康，看遍万国',source='https://m.thepaper.cn/baijiahao_5052684')]


def build(cache, only=None):
    entries=[];sources=[]
    cache.mkdir(parents=True,exist_ok=True);OUTPUT.mkdir(parents=True,exist_ok=True)
    for row in json.loads(SURVEY.read_text()):
        if only and row['key']!=only:
            continue
        site=dict(row,ring=[world(*pt) for pt in row['ring']],id='hengfu-wukang-'+row['key'],district='上海 · 武康路')
        poly=Polygon(site['ring']);c=poly.centroid;site['origin']=[round(c.x,3),round(c.y,3)]
        out=OUTPUT/('wukang-'+row['key']+'.glb')
        citations={'mansion':mansion,'bajin':bajin,'midan':midan,'kempton':corner_apartment,'guofumen':corner_apartment}[row['key']](site,out,cache)
        subprocess.run(['node',str(ROOT/'tools/compress_circuit_models.mjs'),str(out)],check=True)
        cx,cz=site['origin'];walls=site.get('walls',[])
        if not walls:
            add_wall(walls,site['ring'],0,row['height'])
        # Bounds include the ground-floor arcade rim and upper roof overhang.
        entries.append(dict(id=site['id'],name=site['name'],kind='hengfu-landmark',role='building',
            url=str(out.relative_to(ROOT/'dist')),revision=hashlib.sha256(out.read_bytes()).hexdigest()[:12],
            district=site['district'],position=[cx,0,cz],center=[cx,cz],
            bounds=[round(v+d,2) for v,d in zip(poly.bounds,[-1.6,-1.6,1.6,1.6])],
            radius=520 if row['key']!='mansion' else 850,replaceIds=[row['osm']] if row.get('osm') else [],walls=walls))
        sources.append(dict(id=site['id'],name=site['name'],heightMeters=row['height'],map=MAP+str(row['osm']) if row.get('osm') else ORTHO,
            mapLicense='© OpenStreetMap contributors · ODbL 1.0' if row.get('osm') else 'Independent outline reconstructed using the 1947 parcel diagram and municipal 2026 orthophoto.',registration='WGS84, Shanghai city metre grid, checked against 2026 Shanghai municipal orthophoto.',
            imagery=ORTHO,references=citations,notes={
                'mansion':'主楼八层，高 30 米。依据区房管局及修缮设计立面重建圆弧转角、连续骑楼和两处天井。沿街砖色、钢窗和百叶以 2025 年 5 月照片核对。骑楼进深、构件尺寸及亮灯房间为按影像估算。',
                'bajin':'按建筑轮廓和正立面重建，南窗、抹面使用该房屋实拍取样；阁楼高和次要立面窗位按影像估计。',
                'kempton':'楼座为影像定位的近似轮廓。三层排窗、圆窗、中央凸出窗带按区房管局刊载的城建档案立面；层高和后立面为估算。',
                'guofumen':'楼座为影像定位的近似轮廓。转角钢窗、挑台和窗间横带依据区房管局修缮后实拍；墙面细部和高度按比例估算。',
                'midan':'街角主立面取自 2026 年 2 月实拍并矫正透视；高度、侧窗间距和屋面材料为估算。'
            }[row['key']]))
    for name,values in [('entries',entries),('sources',sources)]:
        file=OUTPUT/f'wukang-{name}.json'
        if only and file.is_file():
            replacements={v['id']:v for v in values}
            existing=json.loads(file.read_text())
            values=[replacements.pop(v['id'],v) for v in existing]+list(replacements.values())
        file.write_text(json.dumps(values,ensure_ascii=False,separators=(',',':'))+'\n')
    if only:
        # A model-only rebuild can refresh an existing destination in place.
        # Its already registered road, arrival point and routing data stay valid.
        catalog=OUTPUT.parents[1]/'city-world/landmarks/catalog.json'
        if catalog.is_file():
            data=json.loads(catalog.read_text())
            current=next((item for item in data['entries'] if item['id']==entries[0]['id']),None)
            if current:
                current.update(entries[0])
                catalog.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,required=True)
    parser.add_argument('--only',choices=[v['key'] for v in json.loads(SURVEY.read_text())])
    args=parser.parse_args()
    build(args.cache,args.only)
