"""北京东路旁木质观景台。岸线、商铺外轮廓和相邻咨询亭共用游戏米制坐标。"""
from bisect import bisect_right
from functools import lru_cache
import io
import json
import math
import random

import numpy as np
from PIL import Image, ImageDraw


SOURCES = (
    ('Klopfer Martin Design Group · Shanghai Bund · 建成项目与沿江照片',
     'https://www.klopfermartin.com/projects/shanghai-bund'),
    ('设计单位现场照片 · 木板方向、横向石带、斜坡和带坐沿的花池',
     'https://images.squarespace-cdn.com/content/v1/63090ece5d79f54f7b96b1be/6cf4ab31-000a-4d08-98ac-21a43cb5df2c/2_Shanghai-Bund_Klopfer-Martin-Design-Group_World-expo_-waterfront-walkway.jpg'),
    ('Expedia 目的地实拍 · 木坐沿、常绿修剪矮篱和玫红色花境',
     'https://images.trvl-media.com/place/180026/103476ea-ae74-4851-8a75-d31112323f73.jpg'),
    ('2010年现场探访 · 外滩观光隧道口旁五级木台阶', 'https://expo2010.sina.com.cn/services/tourism/p/20100802/072712348.shtml'),
    ('东方早报记者苗奥 · 2010年7月22日木阶全景，灰褐木面与灰石翼墙上的横向栏杆',
     'https://i1.sinaimg.cn/dy/expo2010/news/roll/2010-08-02/U3911P1T1D20805381F23DT20100802072729.jpg'),
    ('新民晚报 · 2019-01-23 城市随笔记载巴劳木铺地', 'https://xmwb.xinmin.cn/resfile/2019-01-23/A20/A20.pdf'),
    ('新民晚报 · 北京东路、上海清算所对面、赛百味楼上的观景位置', 'https://www.shobserver.com/wx/detail.do?id=910627'),
    ('上海黄浦 · 观景平台下的沿街店面、玻璃橱窗、朝向', 'https://www.thepaper.cn/newsDetail_forward_24831172'),
    ('上海市规划和自然资源局 · 滨江三级步行空间设计', 'https://ghzyj.sh.gov.cn/ghgs/20191231/0032-174998.html'),
    ('上海市测绘院 · 2026 上海影像，核对屋面边界、花池与石带', 'https://map4.shanghai-map.net/arcgis/rest/services/shyx2026/MapServer'),
    ('Esri World Imagery · 复核花池位置、屋面纵向分区', 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9'),
    ('OpenStreetMap · 下层商铺的实际占地', 'https://www.openstreetmap.org/way/160033736'),
    ('OpenStreetMap · 中山东一路351号沿街地下通道', 'https://www.openstreetmap.org/way/519819882'),
    ('OpenStreetMap · 北端街侧停车场出口', 'https://www.openstreetmap.org/way/178412238'),
)


def hardwood():
    """A repeat is 1.12 m across eight boards and 4.64 m along the grain."""
    count = 512
    y, x = np.mgrid[0:count, 0:count]
    board = x // 64
    edge = np.minimum(x % 64, 63 - x % 64)
    rng = np.random.default_rng(351365)
    offsets = rng.integers(0, count, size=8)
    joint = (y + offsets[board]) % count
    joint = np.minimum(joint, count-joint)
    phase = y * math.tau / count
    grain = (x + 2.7*np.sin(phase+board*1.7)
             + 1.1*np.sin(phase*3+board*.64))
    fibres = (1.4*np.sin(grain*1.63) + 2.2*np.sin(grain*.55+np.sin(phase))
              + np.sin(grain*2.88) + rng.normal(0, 1.15, x.shape))
    tone = np.array([-3.5, 4.1, -5.4, 1.9, -3.3, 3.5, -.5, 4.8])[board]
    tone = tone + fibres + 1.2*np.sin(grain*.09+phase)
    # A narrow deep joint and softer bevel either side retain their fractional
    # coverage in the mipmaps. The worn board edges are only a few mm wide.
    tone += np.interp(edge,[0,1,2,3,4,31],[-81,-54,-29,-12,0,0])
    tone += np.where(x % 64 == 4, 2, 0)
    tone += np.where(joint == 0, -54, np.where(joint == 1,-12,0))
    screws = (np.minimum(abs(x % 64-9), abs(x % 64-54))**2
              + (joint-3)**2) < 2
    tone += np.where(screws, -12, 0)
    rgb = np.clip(np.array([137,130,123]) + tone[:, :, None], 0, 255)
    output = io.BytesIO()
    Image.fromarray(rgb.astype('uint8')).quantize(112, dither=Image.Dither.NONE).save(
        output, format='PNG', optimize=True)
    return output.getvalue()


def flower_tile(ctx):
    """Original azalea-like pink and scarlet summer bedding above the shops."""
    from bund_planting import ground_tile
    im = Image.open(io.BytesIO(ground_tile('hedge'))).convert('RGB')
    draw = ImageDraw.Draw(im)
    width, height = im.size
    rand = random.Random(351)
    for _ in range(890):
        x, y = rand.random()*width, rand.random()*height
        colour = rand.choice(('#a53140', '#b6344b', '#c75065', '#ae2838', '#a24953'))
        for j in range(4):
            angle = j*math.pi/2 + x*.2
            xx, yy = x+math.cos(angle)*1.5, y+math.sin(angle)*1.5
            draw.ellipse((xx-1.55, yy-1.55, xx+1.55, yy+1.55), fill=colour)
        draw.point((x, y), fill='#d79883')
    return ctx.png(im.quantize(128, dither=Image.Dither.NONE))


def display_glazing(ctx):
    """Depth behind the large neutral shop windows visible from Zhongshan Road."""
    w,h=384,144
    y,x=np.mgrid[:h,:w]
    v=y/(h-1)
    tint=np.stack([np.interp(v,[0,.25,.55,1],channel) for channel in
                   ((101,90,64,62),(109,95,68,64),(108,94,66,59))],axis=2)
    tint+=(2.2*np.cos(x*math.tau/w)+np.sin(3*x*math.tau/w+y*.08))[:,:,None]
    im=Image.fromarray(tint.astype('uint8'))
    draw=ImageDraw.Draw(im)
    # A shallow reflected cornice, a few ceiling lights and shop fittings.
    # The physical glazing bars and recessed door reveal are separate meshes.
    draw.polygon([(0,26),(119,29),(168,26),(222,30),(384,26),(384,29),
                  (222,33),(169,29),(119,32),(0,29)],fill=(99,101,94))
    for cx in (30,82,141,217,278,335):
        draw.ellipse((cx-3,20,cx+3,22),fill=(145,137,119))
    draw.rectangle((17,65,88,97),fill=(59,59,52))
    draw.rectangle((25,70,80,81),fill=(105,101,83))
    draw.line((18,92,88,92),fill=(114,99,77),width=2)
    draw.polygon([(113,100),(172,96),(172,115),(113,119)],fill=(93,80,63))
    draw.line((112,99,172,95),fill=(141,126,99),width=2)
    draw.rectangle((225,65,354,94),fill=(72,68,58))
    for cy in (74,87):
        draw.line((230,cy,348,cy),fill=(119,104,80),width=1)
        for cx in range(237,347,8):
            draw.rectangle((cx,cy-5,cx+3,cy-1),fill=(104+cx%14,98,84))
    for cx in (15,102,180,213,360):
        draw.line((cx,32,cx,120),fill=(71,75,70),width=2)
    return ctx.png(im.quantize(105, dither=Image.Dither.NONE))


def build_timber_terrace(ctx):
    if getattr(ctx.mesh, 'bund_timber_built', False):
        return
    info = json.loads((ctx.ROOT/'bund-info.json').read_bytes())
    ring = info['retainedPoly'][0][0]
    west = [ring[9], *ring[:4]]
    east = list(reversed(ring[4:9]))

    def station(point):
        lo, hi = 0., ctx.length
        for _ in range(40):
            s = (lo+hi)/2
            x, _, z = ctx.at(s, 0, 0)
            a, _, b = ctx.at(s, 1, 0)
            if (point[0]-x)*(b-z) - (point[1]-z)*(a-x) > 0:
                lo = s
            else:
                hi = s
        return (lo+hi)/2

    east_knots = list(map(station, east))
    north, south = east_knots[0],east_knots[-1]
    west_knots = list(map(station, west))
    # On the map both ends of the building cut obliquely across the shoreline.
    def along(s):
        return west_knots[0] + (s-north)/(south-north)*(west_knots[-1]-west_knots[0])

    def from_west(v):
        return north + (v-west_knots[0])/(west_knots[-1]-west_knots[0])*(south-north)

    @lru_cache(maxsize=None)
    def edges(s):
        v = along(s)
        wx = float(np.interp(v, west_knots, [p[0] for p in west]))
        wz = float(np.interp(v, west_knots, [p[1] for p in west]))
        # Interpolate on the straight edges of the existing granite triangles.
        i = max(0, min(len(ctx.floor_sections)-2, bisect_right(ctx.floor_sections, s)-1))
        a, b = ctx.floor_sections[i:i+2]
        p = ctx.at(a, ctx.width(a), 0)
        r = ctx.at(b, ctx.width(b), 0)
        t = (s-a)/(b-a)
        x, z = p[0]+t*(r[0]-p[0]), p[2]+t*(r[2]-p[2])
        return x, z, wx-x, wz-z

    def pt(s, q, y):
        x, z, dx, dz = edges(s)
        return x+q*dx, y, z+q*dz

    def width_at(s):
        return math.hypot(*edges(s)[2:])

    floor = float(ctx.crest['mainLevel'])
    top = floor+1.25
    street = float(info['floorY'])
    grain = hardwood()
    wood = ctx.mat('观景台纵铺巴劳木 · 木纹与错缝', '#b2aea9', 'timber', texture=grain, rough=.80)
    riser = ctx.mat('巴劳木踏步踢板与花箱竖板', '#786c61', 'barrier', texture=grain, rough=.82)
    bench = ctx.mat('木花池坐沿 · 暗棕木条', '#80756a', 'barrier', texture=grain, rough=.75)
    cheek = ctx.mat('木坡之间深灰花岗石收边', '#737573', 'paving', texture=ctx.dressed, rough=.82)
    bloom = ctx.mat('北京东路平台绯红时花', '#ffffff', 'barrier', texture=flower_tile(ctx), rough=.94)
    panel=Image.new('RGB',(192,112),(206,205,202))
    seams=ImageDraw.Draw(panel)
    seams.line((0,0,0,111),fill=(163,163,160))
    seams.line((0,111,191,111),fill=(142,141,140))
    shops = ctx.mat('观光台街侧商铺 · 暖灰金属挂板', '#a6a5a2', 'barrier',
                    texture=ctx.png(panel),rough=.68, metal=.18)
    trim = ctx.mat('沿街商铺框料 · 炭灰粉末涂装', '#444642', 'barrier', rough=.56, metal=.24)
    panes = ctx.mat('沿街橱窗 · 烟灰玻璃', '#b2b4ac', 'barrier',
                    texture=display_glazing(ctx),rough=.33,metal=.11)
    header = ctx.mat('店内透出的暖色高窗', '#aaa49a', rough=.67, emissive='#40372c')
    for material in (wood, bench, cheek):
        ctx.mesh.materials[material]['doubleSided'] = False

    def face(material, points, kind='stone'):
        if kind == 'wood-top':
            uv = [(q*width_at(s)/1.12, s/4.64) for s,q,y in points]
        elif kind == 'across':
            uv = [(y/1.12, s/4.64) for s,q,y in points]
        elif kind == 'upright':
            uv = [(s/1.12, y/4.64) for s,q,y in points]
        elif kind == 'end-board':
            uv = [(q*width_at(s)/1.12, y/4.64) for s,q,y in points]
        elif material==panes:
            uv = [(s/7.3,(head-.52-y)/(head-.52-street-curb)) for s,q,y in points]
        elif kind == 'leaves' or material==shops:
            # Dominant-axis projection preserves the leaf scale and horizontal
            # panel joints on the short end returns as well as the street front.
            local=[(s,q*width_at(s),y) for s,q,y in points]
            p0,p1,p2=np.array(local[:3])
            normal=np.abs(np.cross(p1-p0,p2-p0))
            axes=[i for i in (0,1,2) if i!=normal.argmax()]
            repeat=(1.25,1.25) if kind=='leaves' else (1.42,.87)
            uv=[(p[axes[0]]/repeat[0],p[axes[1]]/repeat[1]) for p in local]
        else:
            uv = [(s/3, (q*width_at(s)-y)/3) for s,q,y in points]
        verts = [pt(*p) for p in points]
        if len(verts)==3:
            ctx.mesh.triangle(material,*verts,uv=uv)
        else:
            ctx.mesh.quad(material,*verts,uv=uv)

    def lid(mat, a, b, l, r, y, kind):
        face(mat, [(a,l,y),(a,r,y),(b,r,y),(b,l,y)], kind)

    def side(mat, a, b, q, y0, y1, kind='stone'):
        face(mat, [(a,q,y0),(b,q,y0),(b,q,y1),(a,q,y1)], kind)

    def box(mat, a, b, l, r, y0, y1, topmat=None, kind='upright'):
        side(mat,a,b,l,y0,y1,kind)
        side(mat,b,a,r,y0,y1,kind)
        for s, q0, q1 in ((a,l,r),(b,r,l)):
            face(mat,[(s,q0,y0),(s,q1,y0),(s,q1,y1),(s,q0,y1)],
                 'end-board' if kind=='upright' else kind)
        lid(topmat or mat,a,b,l,r,y1,'wood-top' if kind=='upright' else kind)

    # The 2026 image and Esri both show continuous cross-bands between the
    # board fields. The five timber tiers occur near the 351 tunnel frontage.
    z_bands = (-1827., -1817., -1806.7, -1796.8, -1786.9, -1776.9,
               -1766.4, -1755.1, -1744.4, -1735.7)
    divisions = [north,*map(ctx.s_at,z_bands),south]
    stairs_at = (ctx.s_at(-1754.8),ctx.s_at(-1744.6))
    half_band = .145
    cuts = {north,south,*stairs_at,*[from_west(v) for v in west_knots[1:-1]],
            *(s for s in ctx.floor_sections if north<s<south)}
    for s in divisions[1:-1]:
        cuts.update((s-half_band,s+half_band))
    ordered = sorted(cuts)
    q_cuts = [0,.028,.101,.174,.247,.320,.393,1.]
    toe, crown = q_cuts[1],q_cuts[-2]

    def profile(row):
        if stairs_at[0]<=row<=stairs_at[1]:
            return 'steps',0.,1.
        for v in divisions[1:-1]:
            if abs(row-v)<half_band:
                return 'band',v-half_band,v+half_band
        i=max(0,min(len(divisions)-2,bisect_right(divisions,row)-1))
        return 'slope',divisions[i],divisions[i+1]

    def level(mode,s,q,index):
        kind,a,b = mode
        if kind=='steps':
            return floor + .25*min(5,max(0,index))
        t = min(1., q/crown)
        if kind=='band':
            low=.105
        else:
            low=.19*max(0.,min(1.,(s-a)/(b-a)))
        return floor+(1-t)*low+(top-floor)*t

    previous=None
    for a,b in zip(ordered,ordered[1:]):
        mode=profile((a+b)/2)
        is_band=mode[0]=='band'
        for i,(l,r) in enumerate(zip(q_cuts,q_cuts[1:])):
            yl=level(mode,a,l,i); yr=level(mode,a,r,i)
            zl=level(mode,b,l,i); zr=level(mode,b,r,i)
            material = cheek if is_band else wood
            face(material, [(a,l,yl),(a,r,yr),(b,r,zr),(b,l,zl)],
                 'stone' if is_band else 'wood-top')
            if mode[0]=='steps' and i in (1,2,3,4,5):
                side(riser,a,b,l,yl-.25,yl,'across')
            if previous and mode!=previous:
                # Close each change of profile with the corresponding granite
                # cheek. A rise on one side can reverse along a tread.
                old0=level(previous,a,l,i); old1=level(previous,a,r,i)
                d0=yl-old0;d1=yr-old1
                if d0*d1 < -.000001:
                    t=d0/(d0-d1); pivot=(a,l+(r-l)*t,yl+(yr-yl)*t)
                    face(ctx.granite,[(a,l,old0),pivot,(a,l,yl)])
                    face(ctx.granite,[pivot,(a,r,old1),(a,r,yr)])
                elif abs(d0)+abs(d1)>.0001:
                    if abs(d0)<.00001:
                        face(ctx.granite,[(a,l,yl),(a,r,old1),(a,r,yr)])
                    elif abs(d1)<.00001:
                        face(ctx.granite,[(a,l,old0),(a,r,yr),(a,l,yl)])
                    else:
                        face(ctx.granite,[(a,l,old0),(a,r,old1),(a,r,yr),(a,l,yl)])
        if mode[0]!='steps':
            face(ctx.granite,[(a,0,floor),(b,0,floor),(b,0,level(mode,b,0,0)),(a,0,level(mode,a,0,0))])
        previous=mode

    # At the north end the exposed frontage stops at the parking exit. At the
    # south end the shared wall is inside the visitor-centre structure.
    mode=profile(north+.01)
    for i,(l,r) in enumerate(zip(q_cuts,q_cuts[1:])):
        face(shops,[(north,l,street),(north,r,street),(north,r,level(mode,north,r,i)),
                    (north,l,level(mode,north,l,i))])

    # Miao Ao's street-level photo shows a stone cheek and horizontal rail on
    # one side of the seating steps. Its ends stop short of both walking lines.
    wing=stairs_at[1]+.10
    qfront,qback=.057,.348
    box(ctx.granite,wing-.105,wing+.105,qfront,qback,floor,top+.09,kind='stone')
    for q in (qfront+.008,(qfront+qback)/2,qback-.008):
        ctx.beam(ctx.metal,pt(wing,q,top+.09),pt(wing,q,top+.95),.034,6)
    for dy,radius in ((.29,.014),(.45,.014),(.61,.014),(.77,.014),(.95,.040)):
        ctx.beam(ctx.metal,pt(wing,qfront,top+dy),pt(wing,qback,top+dy),radius,7)

    # Constrain the shop fronts to their actual west outline. Existing signs
    # for individual addresses belong to the city's street-furniture layer.
    # The marked no. 351 entrance stays open under the deck to the inside bend.
    portal=from_west(station((-947.45,-1747.65)))
    half_portal=1.54
    door_a, door_b = portal-half_portal,portal+half_portal
    wall_knots=[north,*[from_west(v) for v in west_knots[1:-1]],south]
    ordinary=[north]
    for edge in (*wall_knots[1:-1],door_a,door_b,south):
        ordinary.append(edge)
    ordinary=sorted(set(ordinary))
    obstructions=[]
    def wall_extent(a,b,q):
        outer_stations=[a,*[k for k in wall_knots if a<k<b],b]
        inner_stations=[a,*[k for k in east_knots if a<k<b],b]
        outer=[pt(s,q,0)[::2] for s in outer_stations]
        inner=[(np.interp(s,east_knots,[p[0] for p in east]),
                np.interp(s,east_knots,[p[1] for p in east])) for s in reversed(inner_stations)]
        return [[round(x,3),round(z,3)] for x,z in (*outer,*inner)]

    # The collision roof is below every walking surface, so the same body
    # blocks street traffic and sound without blocking a person on a tread.
    for a,b,q in ((north,door_a,1.),(door_a,door_b,.54),(door_b,south,1.)):
        obstructions.append([street,round(floor-.12,3),wall_extent(a,b,q),[]])

    curb=.12
    head=street+2.90
    for a,b in zip(ordinary,ordinary[1:]):
        is_portal=door_a-.001<=(a+b)/2<=door_b+.001
        side(shops,a,b,1.,head,top)
        side(trim,a,b,1.004,head-.08,head)
        if is_portal:
            continue
        span=b-a
        openings=max(1,round(span/6.2))
        for j in range(openings):
            sa=a+span*j/openings;sb=a+span*(j+1)/openings
            if sb-sa<.6:
                side(shops,sa,sb,1.,street,head)
                continue
            jamb=min(.26,(sb-sa)*.075)
            left,right=sa+jamb,sb-jamb
            side(shops,sa,left,1.,street,head);side(shops,right,sb,1.,street,head)
            for ss in (left,right):
                face(trim,[(ss,1.,street),(ss,.989,street),(ss,.989,head),(ss,1.,head)])
            side(trim,left,right,.989,street,street+curb)
            side(panes,left,right,.986,street+curb,head-.52)
            side(header,left,right,.986,head-.52,head-.20)
            side(trim,left,right,.989,head-.20,head)
            for y in (head-.52,head-.21):
                side(trim,left,right,.99,y,y+.053)
            for v in np.linspace(left,right,max(3,round((right-left)/1.48)+1)):
                side(trim,v-.031,v+.031,.991,street+curb,head-.17)
            mid=(left+right)/2
            for door in (mid-.14,mid+.14):
                ctx.beam(ctx.steel,pt(door,.993,street+.89),pt(door,.993,street+1.24),.015,5)

    # Draw a real covered entrance (floor, soffit, reveals, rear wall) where
    # the OSM underground passage turns. The lateral sidewalks remain public.
    lid(ctx.tile,door_a,door_b,.54,1.015,street+.017,'stone')
    side(trim,door_a,door_b,.54,street,head)
    for ss in (door_a,door_b):
        face(shops,[(ss,.54,street),(ss,1.,street),(ss,1.,head),(ss,.54,head)])
    face(shops,[(door_a,1.,head),(door_a,.54,head),(door_b,.54,head),(door_b,1.,head)])

    # The 2026 official photograph of the adjacent 341 frontage shows a low
    # silver rail with a round top and slender parallel horizontals on the roof.
    for a,b in zip(wall_knots,wall_knots[1:]):
        side(shops,a,b,1.,top,top+.16)
        lid(ctx.granite,a,b,.991,1.009,top+.16,'stone')
    for offset,radius in ((.36,.015),(.53,.015),(.69,.015),(.85,.015),(.99,.040)):
        ctx.round_rail(ctx.steel if offset==.99 else ctx.rods,
                       [pt(s,.994,top+offset) for s in wall_knots],radius,6)
    for s in np.linspace(north+.19,south-.19,round((south-north)/1.72)+1):
        ctx.beam(ctx.steel,pt(s,.994,top+.16),pt(s,.994,top+.98),.032,5)

    # Two independent orthophotos resolve three islands: one group north,
    # one longer three-part bed, and one near the south end of the wood area.
    boxes=((-1796.8,-1785.45,23.55,29.95),(-1776.70,-1754.65,23.2,30.25),
           (-1744.20,-1737.05,23.25,30.35))
    planter_records=[]
    for index,(za,zb,ue,uw) in enumerate(boxes):
        a,b=ctx.s_at(za),ctx.s_at(zb)
        mid=(a+b)/2; width=width_at(mid)
        l=max(crown+.065,(ue-ctx.width(mid))/width)
        r=min(.949,(uw-ctx.width(mid))/width)
        inset=.13/width
        box(riser,a,b,l,r,top,top+.52,bench)
        # Actual benches are part of the planter edge. A broad wooden cap,
        # recessed toe and vertical battens have independent, legible profiles.
        box(riser,a+.26,b-.26,l-.37/width,l,top+.075,top+.37)
        box(riser,a+.16,b-.16,l-.48/width,l+.09/width,top+.37,top+.43,bench)
        box(bloom,a+.12,b-.12,l+inset,r-inset,top+.518,top+.66,kind='leaves')
        bands=(((.13,.76),),((.09,.34),(.58,.93)),((.16,.86),))[index]
        for lo,hi in bands:
            aa=a+(b-a)*lo;bb=a+(b-a)*hi
            u0=l+(r-l)*.29;u1=r-(r-l)*.115
            low=top+.63;high=top+(1.15 if index!=2 else 1.)
            # Eight clipped corners and a slight shoulder above a dark base:
            # box hedges have a continuous silhouette, unlike individual balls.
            d=.18; qd=.18/width
            roof=[(aa+d,u0),(aa,u0+qd),(aa,u1-qd),(aa+d,u1),
                  (bb-d,u1),(bb,u1-qd),(bb,u0+qd),(bb-d,u0)]
            center=(aa+bb)/2; uc=(u0+u1)/2
            inner=[(s+math.copysign(.095,center-s),q+math.copysign(.09/width,uc-q)) for s,q in roof]
            for j in range(len(roof)):
                k=(j+1)%len(roof)
                (s0,q0),(s1,q1)=roof[j],roof[k]
                face(ctx.foliage,[(s0,q0,low),(s1,q1,low),(s1,q1,high-.13),(s0,q0,high-.13)],'leaves')
                face(ctx.foliage,[(s0,q0,high-.13),(s1,q1,high-.13),(*inner[k],high),(*inner[j],high)],'leaves')
                face(ctx.foliage,[(*inner[j],high),(*inner[k],high),(center,uc,high+.012)],'leaves')
        planter_records.append({'shoreZ':[za,zb],'riverOffsetMetres':[ue,uw],
                                'ring':[[round(x,3),round(z,3)] for x,_,z in
                                        (pt(a,l,0),pt(a,r,0),pt(b,r,0),pt(b,l,0))]})

    # All validation points are on actual walkable tops, sampled clear of
    # risers and the benches. Testing in reverse verifies descent and the seam.
    center=sum(stairs_at)/2
    walk=[pt(center,-.08,floor),pt(center,toe*.5,floor)]
    for i in range(1,6):
        walk.append(pt(center,(q_cuts[i]+q_cuts[i+1])/2,floor+.25*i))
    walk.append(pt(center,.58,top))
    ctx.paths['北京东路木看台五级踏步']=walk
    s=ctx.s_at(-1811.)
    mode=profile(s)
    ctx.paths['北京东路木看台斜坡']=[pt(s,-.065,floor)]+[
        pt(s,q,level(mode,s,q,0)) for q in np.linspace(0,.66,15)]
    ctx.paths['北京东路木看台滨江通道']=[pt(s,.401,top) for s in np.linspace(north+1.4,south-1.4,80)]
    ctx.site['timberTerrace']={
        'name':'北京东路南侧 · 外滩观光隧道街侧商铺屋顶木看台',
        'shoreStationMetres':[round(north,3),round(south,3)],
        'shopSourceWay':'160033736','shopWalls':obstructions,'roofPlanters':planter_records,
        'clearances':{'streetFloorY':street,'promenadeY':floor,'upperTimberY':top,'carParkExitWay':'178412238',
                      'tunnelEntranceWay':'519819882'},
        'basis':'两套正射对位屋面边界、横向分格和三组矩形花池。项目实拍确定纵向巴劳木板、交替坡面与石隔带、花台木坐沿和修剪绿篱。记者现场记录隧道口附近五级木台阶。沿街商铺与341号服务亭按同一外轮廓分段。',
        'estimates':'五级台阶的精确起讫、踏面高宽、各坡度、店面开间、局部绿化高度及花期配色均为结合影像的重建估算；商铺地面、屋面标高沿用相邻实拍的游戏标高。'
    }
    urls={ref['url'] for ref in ctx.site['sources']}
    ctx.site['sources'].extend({'name':name,'url':url} for name,url in SOURCES if url not in urls)
    ctx.mesh.bund_timber_built=True
