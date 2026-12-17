"""Build the two western historic Nanjing Rd department stores in game-world metres.

Pass --bake-plates with a directory containing the two checksummed CC0 originals
to rebuild the survey atlas. Ordinary builds use the checked-in atlas.
"""
import argparse
import hashlib
import json
import subprocess
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

from build_pudong_residences import ResidentialMesh
from nanjing_department_stores_model import CELL, facade, projective_crop, rectangle, strip

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'dist/assets/shanghai/huangpu/nanjing-west-heritage'
ATLAS = ROOT / 'tools/surveys/nanjing-west-heritage-plates.webp'
DAXIN, FOOD = 490270437, 490266387
PHOTOS = [
    ('The Sun Co., Ltd., Shanghai 20250501.jpg', 'a25167e31158189caf7c4d7e145c0818e7f542e5b0215f2501314c8e185e8165'),
    ('Shanghai First Foodhall 20250501.jpg', '7fb6900d285073af78c7c56f9529f3fd15b574a1622aea3b6b189ee8fd8a20c4'),
]
PLATES = [
    # Triplets of steel windows, pale brick piers and spandrels from Sun Co.
    (0, [(495,347),(567,349),(567,406),(495,405)]),
    (0, [(402,288),(472,286),(472,345),(401,346)]),
    # Sun Sun's dark metal windows and paired recessed plaster panels.
    (1, [(562,283),(618,270),(618,386),(554,401)]),
    (1, [(631,244),(694,233),(696,354),(630,368)]),
    # Original balustrade and limestone corbel heads above the top window row.
    (1, [(501,172),(550,154),(549,173),(500,191)]),
    (0, [(395,351),(401,351),(401,402),(394,402)]),
    # White crown with smaller steel sashes and crisp Art Deco fretwork.
    (0, [(494,34),(552,39),(553,99),(494,98)]),
    # Actual street-level display glazing, with pedestrian silhouettes excluded.
    (0, [(392,583),(476,583),(476,601),(392,601)]),
    (0, [(509,581),(574,581),(574,600),(509,600)]),
]

def bake(directory):
    originals = []
    for name, digest in PHOTOS:
        data = (directory / name).read_bytes()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError('Unexpected source image: ' + name)
        originals.append(ImageOps.exif_transpose(Image.open(BytesIO(data))).convert('RGB'))
    atlas = Image.new('RGB', (3 * CELL[0], 3 * CELL[1]))
    for i, (source, corners) in enumerate(PLATES):
        atlas.paste(projective_crop(originals[source], 960, corners),
                    ((i % 3) * CELL[0], (i // 3) * CELL[1]))
    atlas.save(ATLAS, 'WEBP', quality=92, method=6)

def encoded(im, fmt):
    stream = BytesIO()
    im.save(stream, fmt, **({'quality': 91} if fmt == 'JPEG' else {'optimize': True}))
    return stream.getvalue()

def finishes(mesh):
    m = {key: mesh.material(label, color, metal, rough) for key, label, color, metal, rough in [
        ('brick','Daxin tan glazed brick', '#a89577', .03, .64),
        ('stone','Sun Sun cream limestone', '#c2b29b', .03, .81),
        ('pale','Carved off-white cornice', '#d8ccb4', .01, .75),
        ('roof','Weathered flat roofs', '#77746a', 0, .95),
        ('recess','Shop recess shadow', '#403e37', 0, .86),
        ('base','Polished black granite', '#343633', .15, .37),
        ('iron','Dark bronze window frames', '#403f38', .36, .55),
        ('shop','Shopfront glazing', '#53605e', .32, .29),
        ('emerald','Bailian canopy enamel', '#214a40', .16, .47),
        ('red','Sun Sun blade enamel', '#a23730', .12, .52),
    ]}
    atlas = Image.open(ATLAS).convert('RGB')
    mask = Image.new('RGB', atlas.size)
    draw = ImageDraw.Draw(mask)
    # Localized perimeter lighting at Daxin and spill from a few Foodhall windows.
    for i in range(4):
        x, y = i % 3 * CELL[0], i // 3 * CELL[1]
        if i < 2:
            for a,b in ((9,67),(90,148),(172,230)):
                draw.line([(x+a,y+14),(x+a,y+198),(x+b,y+198)],fill=(112,87,55),width=3)
        elif i == 2:
            draw.rectangle((x+43,y+29,x+207,y+162), fill=(18,17,13))
    m['photo'] = mesh.material('Sun Co and Sun Sun · surveyed window bays', rough=.74,
                               texture=encoded(atlas, 'JPEG'), emissive='#d9bf91',
                               emissive_texture=encoded(mask,'PNG'))
    m['spill'] = mesh.material('Shop display lighting', '#c5b295', rough=.57,emissive='#b29870')
    m['ribbon'] = mesh.material('Cornice concealed luminaires','#c3b8a3',rough=.8,emissive='#bf9662')
    return m

def plate(mesh,f,m,index,left,right,bottom,top,depth=.012):
    x, y = index%3, index//3
    uv = [((x+u)/3,(y+v)/3) for u,v in ((.014,.992),(.986,.992),(.986,.008),(.014,.008))]
    f.face(mesh,m['photo'],left,right,bottom,top,depth,uv)

def ring_of(poly):
    return [list(c) for c in list(poly.exterior.coords)[:-1]]

def add_wall(walls,poly,bottom,top):
    walls.append([round(bottom,3),round(top,3),[[round(x,3),round(z,3)] for x,z in ring_of(poly)],[]])

def deck(mesh,m,poly,bottom,top,wall='stone'):
    ring=ring_of(poly);mesh.walls(m[wall],ring,bottom,top);mesh.cap(m['roof'],ring,top)

def plaque(mesh,m,key,word,english,bg,vertical=False):
    # The enamel blade and fascia are legible even when approached on foot.
    size=(176,768) if vertical else (1024,144)
    image=Image.new('RGB',size,bg)
    paint=ImageDraw.Draw(image)
    font_candidates = ['/System/Library/Fonts/STHeiti Medium.ttc',
                       '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc']
    font_path=next((p for p in font_candidates if Path(p).exists()),None)
    if not font_path:
        raise RuntimeError('A Chinese typeface is required to render the department-store plaques.')
    def center(text,w,h,line):
        font=ImageFont.truetype(font_path,line)
        a,b,c,d=paint.textbbox((0,0),text,font=font)
        paint.text((w-(a+c)/2,h-(b+d)/2),text,font=font,fill='#f3ebd9')
    if vertical:
        for i,char in enumerate(word): center(char,88,59+i*89,73)
        center(english,88,720,19)
    else:
        center(word,512,48,70);center(english,512,110,30)
    m[key]=mesh.material(key,rough=.53,texture=encoded(image,'PNG'),emissive='#a78e75',
                         emissive_texture=encoded(image,'PNG'))

def put_sign(mesh,f,mat,left,right,bottom,top,depth):
    f.face(mesh,mat,left,right,bottom,top,depth,[(0,1),(1,1),(1,0),(0,0)])

def storefront(mesh,f,m,left,right,depth,index,photographed=False):
    # Inset entrances and display boxes. Neutral shop fittings avoid inventing brands.
    w=right-left
    f.face(mesh,m['shop'],left,right,.22,4.16,depth)
    if photographed:
        plate(mesh,f,m,7+int(index%4==0),left+.07,right-.07,.48,3.50,depth+.011)
    for x in (left+.12,left+w*.5,right-.12):
        f.trim(mesh,m['iron'],x-.043,x+.043,.2,4.16,depth,depth+.075)
    f.face(mesh,m['base'],left,right,.04,.30,depth+.025)
    d=depth+.06
    f.face(mesh,m['iron'],left,right,2.99,3.07,d)
    if index%3 and not photographed:
        f.face(mesh,m['spill'],left+w*.1,left+w*.32,1.02,2.15,d+.014)
        f.face(mesh,m['base'],left+w*.06,left+w*.40,.48,.74,d+.022)

def service(mesh,f,m,height,bottom,spacing,rows):
    n=max(1,round(f.length/spacing))
    for j in range(n):
        mid=f.length*(j+.5)/n
        for floor in range(rows):
            y=bottom+(height-bottom)*(floor+.22)/rows
            w=min(1.75,f.length/n*.55)
            f.face(mesh,m['shop'],mid-w/2,mid+w/2,y,y+(height-bottom)/rows*.56,.02)

def daxin(mesh,m,ring,walls):
    poly=Polygon(ring)
    deck(mesh,m,poly,0,34.25,'brick')
    add_wall(walls,poly,0,34.25)
    for i in range(len(ring)):
        f=facade(ring,i)
        if i==7:
            service(mesh,f,m,33,4.5,4.8,7)
            continue
        n=max(1,round(f.length/5.3))
        for j in range(n):
            a,b=f.length*j/n,f.length*(j+1)/n
            storefront(mesh,f,m,a,b,.027,j,True)
            for row in range(7):
                low=4.65+row*4.10
                plate(mesh,f,m,(i+j//3)%2,a+.095,b-.095,low,low+4.10)
            f.trim(mesh,m['brick'],a-.09,a+.09,4.65,34.16,-.02,.21)
            if i in (3,6,8) and j%3==0:
                f.trim(mesh,m['brick'],a-.16,a+.16,4.65,35.02,-.04,.34)
        strip(mesh,f,m['pale'],4.55,1.14,.27)
        strip(mesh,f,m['ribbon'],4.37,1.17,.055)
        strip(mesh,f,m['pale'],34.20,.23,.45)
        # Small open fretwork parapet (it silhouettes against the sky).
        count=max(2,round(f.length/1.5))
        for j in range(count):
            a=f.length*j/count
            f.trim(mesh,m['pale'],a,a+.13,34.22,35.02,-.22,.04)
        f.trim(mesh,m['pale'],0,f.length,34.91,35.07,-.23,.055)
    # The crown rises only over the rounded Nanjing Rd/Xizang Rd corner.
    corner=Point(ring[2])
    raised=poly.intersection(corner.buffer(17.0,quad_segs=8))
    deck(mesh,m,raised,34.23,38.70,'brick'); add_wall(walls,raised,34.25,38.70)
    crown=raised.buffer(-.76,join_style=2)
    deck(mesh,m,crown,38.70,41.68,'pale'); add_wall(walls,crown,38.70,42.30)
    for form,lo,hi in ((raised,34.55,38.24),(crown,38.96,41.35)):
        rr=ring_of(form)
        for i in range(len(rr)):
            f=facade(rr,i)
            n=max(1,round(f.length/2.3))
            if f.length < 1:continue
            for j in range(n):
                a=f.length*j/n; b=f.length*(j+1)/n
                plate(mesh,f,m,6 if form is crown else 1,a+.06,b-.06,lo,hi,.018)
                f.trim(mesh,m['pale'] if form is crown else m['brick'],
                       a-.07,a+.07,lo-.10,hi+.1,-.02,.14)
            strip(mesh,f,m['pale'],hi+.16,.11,.12)
    rr=ring_of(crown)
    for j in range(len(rr)):
        f=facade(rr,j)
        if f.length>1.2:
            f.trim(mesh,m['pale'],0,min(.55,f.length*.36),41.67,42.30,-.3,.04)
    for edge,at in ((3,.69),(8,.38)):
        f=facade(ring,edge); x=f.length*at
        f.trim(mesh,m['emerald'],x-1.10,x+1.10,10.5,30.65,.19,.52)
        put_sign(mesh,f,m['Bailian vertical plaque'],x-1.08,x+1.08,10.55,30.57,.525)
    for edge in (1,2):
        f=facade(ring,edge)
        f.trim(mesh,m['emerald'],0,f.length,4.57,5.99,.10,.25)
        put_sign(mesh,f,m['No.1 Shopping Center'],0,f.length,4.60,5.94,.255)

def pavilion(mesh,m,f,center,depth,w,base,height,tiers):
    lo=base
    for _ in range(tiers):
        hi=lo+height/tiers
        rr=rectangle(f,center-w/2,center+w/2,depth+w/2,depth-w/2)
        mesh.prism(m['pale'],rr,lo,lo+.19)
        for edge in range(4):
            side=facade(rr,edge)
            for pos in (0,w*.5):
                side.trim(mesh,m['pale'],pos,pos+.23,lo+.18,hi-.25,-.23,0)
                side.trim(mesh,m['stone'],pos-.03,pos+.26,hi-.54,hi-.27,-.28,.06)
            side.trim(mesh,m['pale'],0,w,hi-.31,hi-.12,-.30,.095)
            strip(mesh,side,m['pale'],hi,.22,.13)
        lo=hi;w*=.77

def foodhall(mesh,m,ring,walls):
    poly=Polygon(ring);arcade=[]
    for i in (0,1,2,3,7):
        f=facade(ring,i)
        arcade.append(Polygon(rectangle(f,-3,f.length+3,.25,-2.05)))
    core=poly.difference(unary_union(arcade))
    deck(mesh,m,core,0,4.83,'recess');add_wall(walls,core,0,4.83)
    deck(mesh,m,poly,4.83,24.55);add_wall(walls,poly,4.83,24.55)
    # Pavement remains traversable behind the structural columns.
    rr=ring_of(core)
    for i in range(len(rr)):
        f=facade(rr,i)
        if f.length<2: continue
        n=max(1,round(f.length/4.1))
        for j in range(n):storefront(mesh,f,m,f.length*j/n,f.length*(j+1)/n,.024,j)
    for i in range(len(ring)):
        f=facade(ring,i)
        if i in (4,5,6):
            service(mesh,f,m,24,5.1,4.2,4);continue
        n=max(1,round(f.length/4.05))
        for j in range(n):
            a,b=f.length*j/n,f.length*(j+1)/n
            c=Polygon(rectangle(f,a,a+.53,0,-.71))
            mesh.prism(m['stone'],ring_of(c),0,4.83);add_wall(walls,c,0,4.83)
            f.trim(mesh,m['base'],a-.03,a+.56,.05,.37,-.72,.03)
            f.trim(mesh,m['pale'],a-.11,a+.65,4.32,4.75,-.75,.13)
            for row in range(4):
                y=5.25+row*4.42
                plate(mesh,f,m,2+(i+j//4)%2,a+.18,b-.18,y,y+4.42)
            for dx in (.06,.18,.32):
                f.trim(mesh,m['pale'],a+dx-.036,a+dx+.036,5.07,22.99,0,.19)
            f.trim(mesh,m['stone'],a-.03,a+.49,22.21,22.94,.06,.49)
            f.trim(mesh,m['pale'],a-.09,a+.54,22.84,23.07,.03,.67)
            plate(mesh,f,m,4,a+.24,b-.20,23.34,24.13,.36)
        for y,d,t in ((5.12,.25,.20),(23.15,.73,.20),(24.24,.42,.15),(24.55,.54,.22)):
            strip(mesh,f,m['pale'],y,d,t)
        if i in (1,3,7):
            x=f.length/2
            f.trim(mesh,m['red'],x-4.65,x+4.65,4.04,5.05,-.03,.27)
            put_sign(mesh,f,m['Shanghai First Foodhall'],x-4.60,x+4.60,4.07,5.01,.275)
    # Corner sign follows the east-facing chamfer, avoiding the Nanjing road clearance.
    f=facade(ring,2);x=f.length*.51
    f.trim(mesh,m['red'],x-.52,x+.52,5.13,24.95,.13,.58)
    put_sign(mesh,f,m['First Foodhall blade'],x-.50,x+.50,5.18,24.90,.585)
    upper=poly.buffer(-4.7,join_style=2);deck(mesh,m,upper,24.55,27.9,'stone')
    add_wall(walls,upper,24.55,27.9)
    rr=ring_of(upper)
    for i in range(len(rr)):
        f=facade(rr,i); service(mesh,f,m,27.87,24.62,3.62,1)
        strip(mesh,f,m['pale'],27.90,.32,.24)
    front=facade(ring,1)
    for x,w,h,tiers in ((3.0,2.3,2.4,1),(front.length/2,6.3,7.75,2),(front.length-3.0,2.3,2.4,1)):
        pavilion(mesh,m,front,x,-8.4,w,27.9,h,tiers)
        add_wall(walls,Polygon(rectangle(front,x-w/2,x+w/2,-8.4+w/2,-8.4-w/2)),27.9,27.9+h)

def site_for(rings):
    commons='https://commons.wikimedia.org/wiki/File:'
    return {
        'id':'nanjing-west-heritage','name':'南京路步行街 · 大新公司与新新公司',
        'address':'黄浦区南京东路830号、720号','district':'Huangpu · Nanjing Road',
        'navigationDistrict':'黄浦 · 南京东路','origin':[-2351,-1251],'radius':1400,
        'arrival':{'point':[-2471.8,-1192.74],'way':1074771169,'street':'西藏中路'},
        'replaceIds':[DAXIN,FOOD],
        'buildings':[
            {'id':f'w{DAXIN}','name':'大新公司（第一百货商业中心A馆）','ring':rings[DAXIN],
             'height':42.3,'floors':9,'features':'西南圆角、逐级退台、竖向窗组、冠部镂空女儿墙、百联绿色竖招及临街雨棚。'},
            {'id':f'w{FOOD}','name':'新新公司（上海市第一食品商店）','ring':rings[FOOD],
             'height':35.65,'floors':6,'features':'南侧切角和骑楼、四排窗间凹板与竖向壁柱、顶层退台、中部双层方亭、切角竖招。'},
        ],
        'sources':[
            {'title':'© OpenStreetMap contributors · Daxin footprint','url':f'https://www.openstreetmap.org/way/{DAXIN}'},
            {'title':'© OpenStreetMap contributors · Sun Sun footprint','url':f'https://www.openstreetmap.org/way/{FOOD}'},
            {'title':'上海市住房和城乡建设管理委员会 · 第一百货修缮','url':'https://zjw.sh.gov.cn/cmsres/a3/a38ec693b6e74f419476d4674d280e4d/413cd54e039256f208332f9bf135e60c.pdf#page=56'},
            {'title':'上海市人民政府新闻办 · 第一百货建筑照明','url':'https://www.shio.gov.cn/TrueCMS/shxwbgs/ywts/content/28cd87a4-f5b8-4c60-8d7d-34875c4a96e2.html'},
            {'title':'文汇报 · 南京路四大百货公司 · 历史建筑图及照片','url':'https://whb-oss.oss-cn-shanghai.aliyuncs.com/zhuzhan/xinwen/20220325/456639.html'},
            {'title':'宾夕法尼亚大学建筑设计学院 · 大新公司历史立面、42.3米高度','url':'https://www.design.upenn.edu/sites/default/files/uploads/news/Exhibition-The%20Rise%20of%20Modernity%2CThe%20First%20of%20Chinese%20Architects%20from%20the%20University%20of%20Pennsylvania.pdf#page=79'},
            *[{'title':name,'url':commons+name.replace(' ','_'),'author':'Suicasmo',
               'license':'CC0 1.0','date':'2025-05-01','sha256':digest} for name,digest in PHOTOS],
            {'title':'First Foodhall (2024) · wider corner reference','url':commons+'Shanghai_First_Food_Hall_(2024).jpg'},
            {'title':'First Shopping Center (2022) · Xizang Rd elevation','url':commons+'No.1_Shopping_Center-20220828.jpg'}
        ],
        'accuracy':'两栋楼采用底图真实占地。大新九个地上楼层及42.3米总高有公开记录。可见沿街窗间墙据2025年现场照片作透视校正；主立面构件和层次按照历史图及照片重建。新新公司屋顶方亭高度、各退台进深、骑楼净空及背街立面均为图像估值。未取得竣工测绘或商店室内扫描。',
    }

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bake-plates',type=Path);opts=parser.parse_args()
    if opts.bake_plates: bake(opts.bake_plates)
    tile=json.loads((ROOT/'dist/assets/city-world/tiles/-3_-2.json').read_text())
    rings={b[5]:b[1] for b in tile['b'] if b[5] in (DAXIN,FOOD)}
    site=site_for(rings);mesh=ResidentialMesh(site);m=finishes(mesh)
    plaque(mesh,m,'No.1 Shopping Center','第一百货商业中心','NO.1 SHOPPING CENTER','#23483d')
    plaque(mesh,m,'Bailian vertical plaque','第一百货商业中心','BAILIAN','#23483d',True)
    plaque(mesh,m,'Shanghai First Foodhall','上海市第一食品商店','SHANGHAI FIRST FOODHALL','#973a32')
    plaque(mesh,m,'First Foodhall blade','第一食品商店','SHANGHAI','#a03c34',True)
    walls=[];daxin(mesh,m,rings[DAXIN],walls);foodhall(mesh,m,rings[FOOD],walls)
    site['walls']=walls
    path=BASE.with_suffix('.glb');mesh.write(path)
    subprocess.run(['node',str(ROOT/'tools/compress_circuit_models.mjs'),str(path)],check=True)
    BASE.with_suffix('.json').write_text(json.dumps(site,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__':
    main()
