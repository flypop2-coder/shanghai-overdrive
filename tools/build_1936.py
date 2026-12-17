"""Bake the December 1936 game plan, metres east/south, WGS84 121.496E 31.226N.

uv run --with pyproj --with pyshp --with shapely python tools/build_1936.py /tmp/era-sources
Source rasters consulted (not redistributed): Shanghai city topographical map,
1936, 1:31580, Academia Sinica Shanghai_31580_1936. Sheet 15, cols 27441-44
rows 13388-92 for South City and Pudong. The smaller lanes and setbacks
cannot be resolved in that sheet. Geometry of blocks beyond the hand traces
uses a NEARBY YEAR proxy. Years of names are not construction dates.
"""
import io,json,zipfile,urllib.request,gzip,re,sys,math,collections
from pathlib import Path
import shapefile,shapely as sh,pyproj
from shapely.ops import split
import woosung_1936 as lower
import kiangwan_1936 as civic
import zikawei_1936 as zikawei
import lunghwa_1936 as lunghwa

root=Path(__file__).resolve().parents[1]
cache=Path(sys.argv[1])
cache.mkdir(exist_ok=True,parents=True)
def dataset(key,n=1,select=''):
    name=f'dbData_ID-{key}_No-{n:02}.zip'
    path=cache/name
    if not path.exists():
        path.write_bytes(urllib.request.urlopen('https://www.virtualshanghai.net/Asset/Source/'+name,timeout=100).read())
    with zipfile.ZipFile(path) as z:
        stem=next(s[:-4] for s in z.namelist() if s.endswith('.shp') and select in s and '__MACOSX' not in s)
        return shapefile.Reader(**{k:io.BytesIO(z.read(stem+'.'+k)) for k in ('shp','dbf','shx')})

lonlat=pyproj.Transformer.from_crs(32651,4326,always_xy=True).transform
def point(x,y):
    lon,lat=lonlat(x,y)
    return round((lon-121.496)*95085),round((31.226-lat)*111195)
def parts(sr):
    p=sr.shape
    for a,b in zip(p.parts,list(p.parts[1:])+[len(p.points)]):
        yield [point(*q) for q in p.points[a:b]]
def pack(coords):
    return [round(x) for p in coords for x in p]
extent=(-15600,-19300,10340,7230)
water=[]
bounds=sh.box(*extent).buffer(1200)
def append_water(poly):
    if poly.geom_type!='Polygon' or poly.area<120:return
    # The run-time index takes solid rings. Split at each island, leaving
    # land dry instead of emitting both hole and shell as flooded polygons.
    if poly.interiors:
        c=sh.Polygon(poly.interiors[0]).representative_point()
        u,v,U,V=poly.bounds
        for part in split(poly,sh.LineString([(u-1,c.y),(U+1,c.y)])).geoms:
            append_water(part)
    else:
        water.append(pack(poly.exterior.coords[:-1]))
base=[]
for sr in dataset(201):
    for shape in sh.get_parts(sh.geometry.shape(sr.shape.__geo_interface__)):
        rings=[[point(*q) for q in r.coords] for r in [shape.exterior,*shape.interiors]]
        g=sh.Polygon(rings[0],rings[1:]).buffer(0).intersection(bounds).simplify(2)
        if g.is_empty:continue
        if g.geom_type=='Polygon' and g.bounds[1]>4900 and g.bounds[0]<-4270 and g.bounds[2]>-3720:
            g=lunghwa.fit_harbour(g,sh)
        if g.bounds[1]<-6800:base.append(g)
        for poly in sh.get_parts(g):append_water(poly)
extra=sh.union_all([sh.LineString(p).buffer(w/2,cap_style='flat',join_style='bevel') for w,p in lower.canals])
for g in sh.get_parts(extra.difference(sh.union_all(base)).simplify(.7)):append_water(g)
# The survey misses the waterways on both sides of Zikawei.
# Clip the ends to the existing bank before creating the water mesh.
tributaries=sh.union_all([sh.LineString(p).buffer(w/2,quad_segs=3,join_style="round") for w,p in zikawei.channels+lunghwa.channels])
south_water=sh.union_all([sh.Polygon(list(zip(p[::2],p[1::2]))).buffer(0) for p in water if min(p[::2])< -2550 and max(p[1::2])>1800])
for stream in sh.get_parts(tributaries.difference(south_water).simplify(.62)):append_water(stream)
rails=[]
for sr in dataset(203):
    for p in parts(sr):
        for line in sh.get_parts(sh.LineString(p).intersection(bounds).simplify(3)):
            if line.length>40: rails.append(pack(line.coords))

# The source line tails miss the two junction vertices by a few metres.
# Tie only those endpoints. The south terminus lies *inside* the yard,
# west of the station approaches on sheet Shanghai_31580_1936 16/54884/26783.
for path in rails:
    lunghwa.fit_rail(path)
    # The two surveys put the Woosung permanent way and Xinshi Road
    # on one centreline for 368 m, then cross a creek on the same deck.
    # Trace the rail west of Xinshi, crossing on land before the fork.
    if -5595 in path and -6025 in path:
        a=path.index(-5595)-1
        assert path[a:a+6]==[-2025,-5595,-1829,-6025,-1761,-6272]
        path[a:a+6]=[-2049,-5595,-2007,-5696,-1870,-6030,-1810,-6174,-1782,-6284,-1757,-6425]
    if path[:2]==[-3566,4271]:path[:2]=[-3567,4275]
    if path[:2]==[-5409,-3429]:path[:2]=[-5380,-3426]
    if path[-2:]==[-498,1888]:path[-2:]=[-685,2063]
rails.append(lower.rail)

# 1936 municipal newspaper usage, and widths estimated between curbs.
# Physical widths in this layer are not presented as cadastral dimensions.
widths={**{n:15 for n in '爱多亚路 霞飞路 静安寺路 南京路 法兰西外滩 虞洽卿路 北四川路 北西藏路 海格路 贝当路 大西路 福煦路'.split()},
        **{n:12 for n in '乍浦路桥 四川路桥 北苏州路 苏州路 广东路 九江路 江西路 四川路 北京路 熙华德路 外马路 法华民国路 百老汇路 法大马路 赫德路 河南路 福建路 杨树浦路 江湾路 华德路 平凉路'.split()},
        '黄浦滩路':23,'福开森路':8,'福州路':13,'外白渡桥':11.2,'南京路':14,'霞飞路':16}
names={'NORTH SOOCHOW ROAD':'北苏州路','ROUTE DE L\'ARSENAL':'制造局路','NORTH SZECHUEN ROAD':'北四川路','BUND ROAD':'黄浦滩路'}
streets={}
streetbook=collections.defaultdict(collections.Counter)
names.update({'EWO ROAD':'怡和路','NORTH YUNNAN ROAD':'北云南路',
 'CHINSHA ROAD':'金沙路','PINGTING ROAD':'平定路','PINGLIANG ROAD':'平凉路',
 'LUNGCHANG ROAD':'隆昌路','SOUTH TIENDONG ROAD':'南天潼路','ZHOUJIAZUI LU':'周家嘴路',
 'LIANGSHAN ROAD':'梁山路','RANGOON ROAD':'仰光路','EAST YALU ROAD':'东鸭绿路',
 'WONGSHING ROAD':'黄兴路','ZHOUJIAPAI LU':'周家牌路','QUAI DE FRANCE (PONTON)':'法兰西外滩码头',
 'WUCHOW ROAD 199 LONG':'梧州路199弄','YOCHOW ROAD 171 LONG':'岳州路171弄',
 'SZECHUEN ROAD LANE 126':'四川路126弄','CHAOFOONG ROAD 475 LONG':'兆丰路475弄',
 'TUNGCHOW ROAD':'通州路','TANGSHAN ROAD 216 LONG':'唐山路216弄',
 'TUNGCHOW ROAD 84 LONG':'通州路84弄','WUCHOW ROAD 295 LI':'梧州路295弄',
 'WARD ROAD 226 LONG':'华德路226弄','WARD ROAD 640 LONG':'华德路640弄',
 'EAST YUHANG ROAD 595 LONG':'东余杭路595弄',})
aliases={'仰光路':'龙江路','东鸭绿路':'长阳路','黄浦滩路':'中山东一路','法兰西外滩':'中山东二路','南京路':'南京东路','静安寺路':'南京西路',
 '霞飞路':'淮海中路','福开森路':'武康路','爱多亚路':'延安东路','福煦路':'延安中路',
 '虞洽卿路':'西藏中路','北四川路':'四川北路','海格路':'华山路','贝当路':'衡山路',
 '百老汇路':'大名路','东百老汇路':'东大名路','法大马路':'金陵东路','法华民国路':'人民路',
 '敏体尼荫路':'西藏南路','吕班路':'重庆南路','迈尔西爱路':'茂名南路','蒲石路':'长乐路',
 '浦东路':'浦东大道、浦东南路','其昌栈大街':'钱仓路','春江码头通道':'陆家嘴路一带'}
aliases.update({'西渡通道':'歇浦路一带','海高路':'花山路一带','吴淞外马路':'淞浦路','同济南路':'同泰北路、同济支路','炮台湾路':'淞宝路',
                '南市河路':'淞滨路南侧','北市河路':'淞滨路北侧','东高通道':'浦东北路一带'})
aliases.update(civic.aliases)
aliases.update(zikawei.aliases)
aliases.update(lunghwa.aliases)
aliases.update({'车站前路':'中山南路','车站后路':'瞿溪路'})
def road(n,p,w=None,detail=False):
    if len(p)<2:return
    line=sh.LineString(p) if detail else sh.LineString(p).simplify(.9)
    if line.length<1:return
    key=line.normalize().wkb
    if key in streets and streets[key][0]!='街巷':return
    streets[key]=(n,w or widths.get(n,6 if n.endswith(('弄','巷','里')) or n=='街巷' else 9),line)

for sr in dataset(200,2):
    r=sr.record
    if r.NAME in ('WATER (NO STREET)','BOUNDARY (NO STREET)'):continue
    if 1936<(r.NSTART or 0)<2100 or 1780<(r.NEND or 0)<=1936:continue
    n=names.get(r.NAME,r.OCN or '')
    if not n or re.search('[a-zA-Z?？]',n):n='街巷'
    for path in parts(sr):
        if n=='协和路' and path[0][1]<-7600:continue
        if n=='定海路':
            # The geocoder extends to the landing. Keep the last 44 m for
            # the foot approach, not for cars in the middle of the pontoon.
            path=[(5632,-5299) if abs(x-5663)+abs(z+5267)<3 else (x,z) for x,z in path]
        road(n,path)
        if n!='街巷' and r.NAME and '?' not in r.NAME:
            streetbook[n][(r.NAME,r.NCN or '')]+=sh.LineString(path).length

# The address geocoder omits bridge decks. Connect the matched historic
# quays; zero bridge links across the Huangpu. The Bund road ends at the bend.
traces=[
('外白渡桥',11.2,[-1035,-2041,-985,-2231]),
('乍浦路桥',10,[-1247,-2192,-1236,-2298]),
('四川路桥',13,[-1424,-2158,-1438,-2269]),
('河南路桥',10,[-1678,-1952,-1706,-2033]),
('山西路桥',7,[-1881,-1785,-1895,-1852]),
('老闸桥',9,[-2093,-1784,-2073,-1854]),
('浙江路桥',10,[-2314,-1906,-2310,-1966]),
('西藏路桥',12,[-2700,-1759,-2744,-1833]),
# Short interruptions at the quays of Hongkew Creek and Yangtzepoo
# Creek. Keep the banks separate everywhere except the road crossings.
('百老汇桥',11,[-551,-2533,-526,-2548]),
('熙华德路桥',10,[-697,-2687,-679,-2698]),
('汉璧礼路桥',9,[-794,-2914,-776,-2924]),
('汤恩路桥',8,[-1018,-3538,-1004,-3555]),
('天通庵路桥',8,[-2247,-4475,-2231,-4489]),
('杨树浦路桥',11,[3328,-3380,3363,-3402]),
('平凉路桥',9,[2931,-4036,2953,-4051]),
('华德路桥',9,[2532,-4712,2556,-4726]),
('斜土路',9,[-3148,2541,-3111,2527]),
('斜徐路',9,[-2608,1731,-2605,1740]),
('肇嘉浜桥',8,[-3479,2299,-3479,2266]),
# South City. Control points on the former wall, old canal and western end
# of the French Bund take precedence over the scanned sheet at joins.
('中华路',13,[-320,-121,-253,22,-174,271,-180,384,-182,555,-215,680,-206,784,-263,908,-437,970,-606,984,-752,973,-1012,1054,-1109,1037,-1262,968,-1458,829,-1502,716,-1511,691,-1525,644,-1532,614,-1540,542,-1563,481,-1591,397,-1586,370,-1594,343,-1626,254]),
('方浜路',8,[-1664,117,-1550,55,-1424,-29,-1317,-114,-1128,-142,-997,-203,-718,-242,-544,-252,-358,-241,-176,-244,-118,-254]),
('福佑路',7,[-1241,-574,-1212,-451,-898,-463,-710,-466,-552,-438,-473,-429]),
('昼锦路',6,[-1360,-367,-1212,-451,-1128,-142,-1063,232,-988,444]),
('安仁街',6,[-662,-601,-660,-467,-639,-254,-631,182]),
('旧校场路',6,[-965,-616,-947,-460,-906,-215,-880,88]),
('河南南路',10,[-1143,-595,-1082,-370,-997,-203,-944,47,-906,239,-849,497,-775,735,-752,973,-705,1195,-646,1618,-598,2060]),
('大境路',7,[-1707,-12,-1536,-107,-1360,-367,-1397,-499]),
('小北门路',6,[-1504,-456,-1360,-367,-1317,-114]),
('肇嘉浜路',10,[-1662,655,-1540,542,-1267,339,-1063,232,-906,239,-631,182,-491,189,-347,233,-174,271,-34,300,175,210,275,152]),
('学院路',7,[-1532,614,-1216,555,-988,444,-729,406,-631,182]),
('文庙路',6,[-1458,829,-1186,694,-1045,612,-849,497,-729,406,-688,639]),
('蓬莱路',7,[-1262,968,-1072,892,-917,818,-669,787,-688,639,-562,579,-415,582,-215,680]),
('大南门路',6,[-752,973,-669,787,-554,704,-562,579,-557,361,-347,233]),
('外马路',11,[-68,-187,77,2,192,151,349,350,473,600,564,868,588,1032,542,1197,423,1329,239,1455,106,1570,-109,1750,-324,1903]),
# Reconnect the two edges of the South yard separately. Do not send
# vehicles through the passenger platforms. Approaches are estimated.
('车站前路',11,[-324,1903,-589,2136,-872,2378,-1056,2618]),
('车站后路',8,[-733,1949,-827,2030,-986,2166,-1035,2218]),
('中山南路',13,[-68,-187,63,-29,205,104,354,234,500,453,593,669,662,895,669,1021,604,1200,541,1350,417,1597,343,1738,106,1916,-243,2166,-567,2457,-879,2788]),
('老太平码头街',7,[-180,384,145,300,192,151,205,104]),
('董家渡路',8,[-606,984,-447,1026,-262,1044,-144,1189,75,1261,239,1455,417,1597]),
('南车站路',10,[-752,973,-577,1194,-324,1218,-144,1189,-251,1460,-298,1585,-324,1903,-340,2152,-567,2457]),
('陆家浜路',12,[-1804,1412,-1709,1447,-1424,1321,-1272,1276,-1021,1251,-705,1195,-577,1194]),
('斜桥路',9,[-1725,772,-1736,1046,-1804,1412]),
('西藏南路',11,[-1660,685,-1584,894,-1424,1321,-1264,1588,-1172,1865,-1035,2218,-879,2788]),
('大林路',7,[-1725,772,-1543,968,-1262,968]),
# West gate to Pont Ste Catherine. The 1936 itinerary is better
# constrained here than the first hand trace (EFTW 5, sections 8-10).
('方斜路',11,[-1458,829,-1551,887,-1605,913,-1628,946,-1637,1007,-1651,1025,-1670,1041,-1710,1095,-1723,1123,-1726,1132,-1730,1149,-1729,1180,-1696,1309,-1694,1334,-1696,1355,-1714,1374,-1751,1408,-1804,1412]),
('斜土路',10,[-1531,1905,-1172,1865,-833,1737,-646,1618,-332,1605,-298,1585,-62,1662,106,1916]),
('普育路',7,[-1272,1276,-1264,1588,-1172,1865,-733,1949,-589,2136]),
('半淞园路',8,[-1554,1841,-1393,2293,-1035,2218,-872,2378,-567,2457]),
# East bank: traced road to the ferry, southern arc and main eastward road.
('浦东路',9,[1024,-1954,1129,-1744,1341,-1396,1454,-996,1551,-592,1638,-353,1795,-6,1909,263,1988,594,1987,939,1969,1115,1860,1370,1698,1662,1547,2072,1375,2428,1085,2858,814,3519,486,4345]),
('浦东路',9,[1024,-1954,1297,-2044,1622,-2094,1923,-2120,2700,-2124,3100,-2190,3556,-2321,4070,-2528,5188,-3060,6240,-3670]),
# Ferry streets on the east bank, cinder trunk road and warehouse lanes.
# https://www.kankanews.com/detail/ZGwkD7laj2x
# https://m.thepaper.cn/newsDetail_forward_15708778
# Names ending 通道 describe approximate pedestrian/yard approaches.
('东昌路',8,[433,-543,515,-642,722,-729,926,-798,1265,-897,1454,-996]),
('春江码头通道',6,[-392,-1776,-343,-1714,-290,-1540]),
('其昌栈大街',7,[1367,-2294,1355,-2207,1297,-2044]),
('横街',5,[1248,-2228,1355,-2207,1526,-2208]),
('塘桥渡口通道',6,[882,1659,1004,1683,1118,1656]),
('庆宁寺通道',7,[6200,-4757,6324,-4576,6342,-4192,6240,-3670]),
('冰厂田路',5,[660,-477,901,-603,1190,-668]),
('陆家渡路',6,[784,-335,972,-492,1190,-668,1551,-592]),
('街巷',6,[-290,-1540,-63,-1613,275,-1700,539,-1806,1024,-1954]),
('烂泥渡路',6,[-290,-1540,-238,-1353,91,-1057,385,-754,515,-642,660,-477,784,-335]),
('东岸栈道',6,[784,-335,1096,124,1308,669,1311,1007,1235,1349,1460,1428,1860,1370]),
('浦东塘路',7,[1454,-996,1660,-1164,2159,-1252,3023,-1500,3301,-1441]),
('浦东塘路',7,[1638,-353,1888,-399,2112,-472,2628,-711,3023,-1500]),
('东岸栈道',6,[1235,1349,1118,1656,975,1864,743,2334,406,2923,814,3519])]
for n,w,path in lower.roads:road(n,path,w)
for n,w,path in zikawei.roads+lunghwa.roads:road(n,path,w,detail=True)
for n,w,path in civic.connections(list(streets.values()),sh):road(n,path,w,detail=True)
for n,w,path in traces:road(n,list(zip(path[::2],path[1::2])),w)

# The address index breaks off at the north end of Range Road. The
# plotted outward run of tram 11 supplies the missing centre line up
# to Hongkew Park, including the extra-settlement continuation.
for row in dataset(228,select='itinr_All_Lines'):
    r=row.record
    if r.NUM_LIGNE!='EATW 11' or str(r.id) not in ('6','7','8','9'):continue
    for path in parts(row):
        if str(r.id)=='6':path=path[1:]
        road('北四川路',path,12)
road('吕班路',[(-2735,535),(-2746,537),(-2756,538)],12)
# Short lane mouths abutting the main road were missing from the
# geocoder. Include a crossing tail to force an exact topology split.
for n,xy,street in [('街巷',(-2623,622),'萨坡赛路'),('华德路640弄',(1544,-4132),'华德路'),('街巷',(-969,-852),'天主堂街')]:
    pt=sh.Point(xy)
    r=min((g for k,w,g in streets.values() if k==street),key=pt.distance)
    link=r.interpolate(r.project(pt))
    assert 8<pt.distance(link)<12
    road(n,[xy,(link.x+(link.x-xy[0])*.025,link.y+(link.y-xy[1])*.025)],5)

# Split all geometric intersections once, so map picking, traffic and the
# collision index are built from the exact same centre lines.
# Separate bridge and approach geometry. A kilometre-long causeway must
# not acquire parapets and lose its frontage for a single narrow creek.
channels=sh.union_all([sh.Polygon(list(zip(p[::2],p[1::2]))).buffer(0) for p in water])
sh.prepare(channels)
def through_creeks(path):
    if path.length<48 or not channels.intersects(path):return path.coords
    coords=[]
    for start,end in zip(path.coords,path.coords[1:]):
        seg=sh.LineString([start,end])
        coords.append(start)
        if seg.length<48:continue
        ds=[]
        for section in sh.get_parts(seg.intersection(channels)):
            if section.length<1:continue
            for pt in (section.coords[0],section.coords[-1]):
                d=seg.project(sh.Point(pt))
                if 2<d<seg.length-2:ds.append(d)
        last=0
        for d in sorted(ds):
            if d-last>2:
                coords.append(seg.interpolate(d).coords[0])
                last=d
    return [*coords,path.coords[-1]]
src=list(streets.values())
lines=[s[2] for s in src]
tree=sh.STRtree(lines)
roads=[]
for line in sh.get_parts(sh.union_all(lines)):
    if line.length<1:continue
    i=tree.nearest(line.interpolate(.45,normalized=True))
    n,w,_=src[i]
    # The Garden Bridge mesh and quadratic approaches are parameterised
    # on the entire 196 m survey line, including both dry abutments.
    coords=pack(line.coords if n=='外白渡桥' else through_creeks(line))
    if coords[:2]==coords[-2:]:continue
    roads.append([n,w,0,*coords])
roads.sort()

# Virtual Shanghai 219 / 220, joint 1935 census. FC keys with an A
# suffix are separate source geometries. ID_ENTITY is a database key,
# not an original plate number. Do not invent 1936 population counts.
def coords(p):return list(zip(p[::2],p[1::2]))
limits=[]
blocks=[]
for district,source in enumerate((220,219)):
    polygons=[]
    for row in dataset(source):
        poly=sh.union_all([sh.Polygon(p).buffer(0) for p in parts(row)])
        if poly.is_empty:continue
        assert poly.geom_type=='Polygon' and not poly.interiors
        polygons.append(poly)
        blocks.append([district,row.record[0],pack(poly.exterior.coords[:-1])])
    area=sh.union_all(polygons)
    assert area.geom_type=='Polygon' and not area.interiors
    limits.append(pack(area.exterior.coords[:-1]))
assert len(blocks)==317

# Select public gardens and documented green parcels still present in
# 1936. The source includes later parks and early gardens since redeveloped.
# Hongkew's original parcel record ends at a change in use. The park
# itself is attested in 1936. Its older outline is a proxy for the grounds.
# https://www.shhk.gov.cn/qyfwy/030002/030002002/030002002005/20250215/74e3afa7-144b-422c-9f5d-1608d530d89c.html
park_names={'HONGKEW PARK':'虹口公园','KOUKAZA PARK':'顾家宅公园','WAYSIDE PARK':'汇山公园',
 'KIAOCHOW PARK':'胶州公园','STUDLEY PARK':'舟山公园','JORDAN PARK':'乔敦公园',
 'CHINESE PUBLIC GARDEN':'华人公园','HUANGPU GONGYUAN':'外滩公园',
 'POINT GARDEN':'周家嘴公园','HARDOON GARDEN':'爱俪园','DINGXIANG HUAYUAN':'丁香花园',
 'PAHSIENJAO CEMETERY':'八仙桥公墓','BUBBLING WELL ROAD CEMETERY':'静安寺路公墓',
 'PAUL BRUNAT SQUARE':'宝昌公园','JESSFIELD PARK':'兆丰公园'}
parks=[]
for row in dataset(206):
    r=row.record
    if r.S_NAME not in park_names or not (0<r.START<=1936) or (0<r.END<=1936 and r.S_NAME!='HONGKEW PARK'):continue
    for points in parts(row):
        poly=sh.Polygon(points).buffer(0)
        if poly.area>300:parks.append([park_names[r.S_NAME],pack(poly.simplify(1).exterior.coords[:-1])])

# The generalized park parcel cuts off Koukaza's eastern grounds.
# Fit the early plan's east lobe to the 1936 street grid, retaining the
# Route Voyron entrance. JILA 73(5), pp.454,456, I-FX, figs. 1, 2.
# https://www.jstage.jst.go.jp/article/jila/73/5/73_5_453/_pdf/-char/ja
koukaza=next(path for name,path in parks if name=='顾家宅公园')
edge=next(i for i in range(2,len(koukaza),2) if koukaza[i-2:i+2]==[-2862,870,-2962,599])
koukaza[edge:edge]=[-2912,733,-2903,724,-2891,668,-2891,641,-2948,637]

# Match the 1936 itinerary to the geometry of the street rather than
# marking the whole street by name. Keep the route numbers so that cars
# cannot depart on unrelated tracks at a crossing.
paths=[sh.LineString(coords(p[3:])) for p in roads]
path_index=sh.STRtree(paths)
tram_lines=collections.defaultdict(list)
halts={}
def service(s):
    prefix,number=s.split(' ')
    return {'EATW':'英电','EFTW':'法电','EAEFTW':'联运'}[prefix]+number
for row in dataset(228,select='itinr_All_Lines'):
    r=row.record
    if r.NUM_LIGNE.split(' ')[0] not in ('EATW','EFTW','EAEFTW'):continue
    name=service(r.NUM_LIGNE)
    for path in parts(row):
        if len(path)<2 or sh.LineString(path).length<.5:continue
        tram_lines[name].append(sh.LineString(path))
        for loc,station in [(path[0],r.ARRET_DEP),(path[-1],r.ARRET_ARRI)]:
            if not station:continue
            key=next((k for k in halts if math.dist(k,loc)<14),loc)
            halts.setdefault(key,[station,set()])[1].add(name)
services={}
for name,sections in sorted(tram_lines.items()):
    line=sh.union_all(sections)
    corridor=sh.buffer(line,4.5)
    indices=[]
    for i in sorted(path_index.query(corridor,predicate='intersects').tolist()):
        p=paths[i]
        if p.length<7 and p.distance(line)>1.1:continue
        if p.intersection(corridor).length<.68*p.length:continue
        roads[i][2]=1
        roads[i][1]=max(roads[i][1],10)
        indices.append(i)
    services[name]=indices
rails_index=sh.STRtree([p for i,p in enumerate(paths) if roads[i][2]])
stops=[]
for xy,(name,lines_served) in halts.items():
    pt=sh.Point(xy)
    g=rails_index.geometries[rails_index.nearest(pt)]
    if g.distance(pt)>14:continue
    pos=g.interpolate(g.project(pt))
    stops.append([round(pos.x),round(pos.y),name,sorted(lines_served)])
book={}
for n,pairs in streetbook.items():
    latin,modern=pairs.most_common(1)[0][0]
    if n in aliases:modern=aliases[n]
    if modern==n or re.search('[a-zA-Z?？]',modern):modern=''
    if n in ('街巷','戈登路支路'):continue
    book[n]=[latin,modern]
for n,modern in aliases.items():book.setdefault(n,['',modern])
poi=[]
for sr in dataset(204):
    r=sr.record
    if not 0<r.START<=1936 or 0<r.END_<=1936:continue
    if not r.CHINESE or '?' in r.CHINESE:continue
    x,y=point(*sr.shape.points[0])
    if not sh.box(*extent).contains(sh.Point(x,y)):continue
    if r.CHINESE in ('上海大廈','外白渡橋','外灘公園','國際飯店','跑馬場','上海跑馬場','永安公司','先施公司','大新公司','新新公司'):continue
    # Aurore on Avenue Dubail already held the natural history collection.
    if r.CHINESE=='自然歷史博物館' and x==-6056 and y==3675:continue
    poi.append([x,y,r.CHINESE,r.START])
plan=dict(limits=limits,blocks=blocks,parks=parks,book=book,services=services,halts=stops,roads=roads,water=water,rail=rails,poi=poi,year=1936,
    attribution='ENP-China Project · Christian Henriot / Isabelle Durand / Benoît Maréchal · Virtual Shanghai 200, 201, 203, 204, 206, 228 · CC BY 4.0. Census blocks 219 & 220 · CC0. Reprojected, redated, simplified and redrawn.')
blob=gzip.compress(json.dumps(plan,ensure_ascii=False,separators=(',',':')).encode(),mtime=0)
(root/'dist/assets/shanghai/shanghai-1936.json.gz').write_bytes(blob)
print('roads',len(roads),'hydro',len(water),'rail',len(rails),'poi',len(poi),'bytes',len(blob))

