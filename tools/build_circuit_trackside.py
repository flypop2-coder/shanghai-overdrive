"""Rebuild the Grand Prix track furniture and outdoor surfaces, in metres.

The survey uses the FIA circuit sheet to locate numbered light panels and the
2024 municipal orthophoto to trace ground types. No aerial pixels are shipped.
Run from any directory with numpy, Pillow, shapely and mapbox-earcut installed.
"""
from io import BytesIO
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union

from build_pudong_residences import ResidentialMesh

ROOT = Path(__file__).resolve().parents[1]
COURSE = ROOT / 'dist/assets/routes/shanghai-circuit'
track = json.loads((COURSE/'track.json').read_text())
city = json.loads((COURSE/'city.json').read_text())
details = track['circuitDetails']
survey = json.loads((ROOT/'tools/surveys/shanghai-circuit-trackside.json').read_text())
mesh = ResidentialMesh({'id':'sic-trackside','name':'上海国际赛车场 · 赛道表面与设施',
                        'district':'Shanghai International Circuit','origin':track['siteOrigin']})
points = np.array(track['points'])
distances = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
length = distances[-1]


def point(s):
    s %= length
    return np.array([np.interp(s, distances, column) for column in points.T])


def pose(s, lane, y):
    tang = point(s+2)-point(s-2)
    tx, tz = tang / np.linalg.norm(tang)
    x, z = point(s)
    return (x-tz*lane, y, z+tx*lane)


def png(im):
    out = BytesIO()
    im.save(out, 'PNG')
    return out.getvalue()


def surface_texture(base, variation, lawn=False):
    rng = np.random.default_rng(31)
    size = 256
    speckle = rng.normal(0, variation, (size,size))
    if lawn:
        tuft = rng.normal(0, 3, (128,256)).astype('float32')
        speckle += np.asarray(Image.fromarray(tuft).resize((size,size), Image.Resampling.BILINEAR))
        speckle += np.sin(np.arange(size)[:,None]*2*math.pi/size)*4
    return png(Image.fromarray(np.uint8(np.clip(np.array(base) + speckle[:,:,None],0,255))))


grass = mesh.material('Mown course turf', texture=surface_texture([106,128,80],5,True))
apron = mesh.material('Weathered escape asphalt',texture=surface_texture([113,113,108],5))
gravel = mesh.material('CC0 gravel aggregate','#d2be9e',texture=png(Image.open(COURSE/'gravel.webp').convert('RGB')))
metal = mesh.material('Galvanized uprights','#939997',.29,.55)
foot = mesh.material('Concrete footings','#aaa79c')
frame = mesh.material('Board rear housing','#40464a',.2,.53)
paint = mesh.material('Grid white paint','#f1eee1')
yellow = mesh.material('Grid position guide','#f1c553')
fence_tile = Image.new('RGBA',(96,96))
pen = ImageDraw.Draw(fence_tile)
for i in range(-96,193,24):
    pen.line((i,0,i+96,96),fill=(145,150,144,255),width=2)
    pen.line((i,0,i-96,96),fill=(145,150,144,255),width=2)
wire = mesh.material('Galvanized chain link',texture=png(fence_tile))
mesh.materials[wire].update(alphaMode='MASK',alphaCutoff=.25)
atlas = Image.new('RGB',(512,384),'#292e31')
pen = ImageDraw.Draw(atlas)
try:
    font = ImageFont.truetype('Arial Bold.ttf',24)
except OSError:
    font = ImageFont.load_default(size=24)
for n, _, _ in survey['panels']:
    x,y = ((n-1)%4)*128, ((n-1)//4)*72
    pen.rounded_rectangle([x+3,y+3,x+125,y+68],3,fill='#202426',outline='#575d5e',width=2)
    for j in range(11,54,5):
        for i in range(10,91,5):
            pen.point((x+i,y+j),fill='#5c5c50')
    pen.rectangle([x+90,y+38,x+123,y+64],fill='#dddcd4')
    pen.text((x+107,y+51),str(n),font=font,fill='#252a2c',anchor='mm')
panel = mesh.material('FIA marshal LED panels and station numbers',texture=png(atlas))


def geo(pixel):
    u,v = pixel
    west,south,east,north = survey['extent']
    lon,lat = west+(east-west)*u/940, north-(north-south)*v/712
    return ((lon-121.496)*111195*math.cos(math.radians(31.226)),(31.226-lat)*111195)


def polygons(shape):
    if shape.geom_type=='Polygon':
        if shape.area>1:
            yield shape
    elif hasattr(shape,'geoms'):
        for g in shape.geoms:
            yield from polygons(g)


def cover(kind, polygon, y, repeat):
    # Triangulate once with holes; UVs follow world metres across polygon edges.
    import mapbox_earcut
    for shape in polygons(polygon):
        rings = [np.asarray(r.coords)[:-1] for r in (shape.exterior,*shape.interiors)]
        verts = np.concatenate(rings)
        ends = np.cumsum([len(x) for x in rings],dtype=np.uint32)
        for i,j,k in mapbox_earcut.triangulate_float64(verts,ends).reshape(-1,3):
            a,b,c = verts[i],verts[j],verts[k]
            if (b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]):
                b,c = c,b
            corners = (a,b,c)
            mesh.triangle(kind,*[(x,y,z) for x,z in corners],[(round(x/repeat,4),round(z/repeat,4)) for x,z in corners])


def mapped(key):
    return unary_union([Polygon([geo(p) for p in ring]).buffer(0) for ring in survey[key]])


water_shapes = [Polygon(r).buffer(0) for r in city['water'] if len(r)>=3]
water = unary_union(water_shapes)
precinct = mapped('grassEnvelope').difference(water)
escapes = mapped('runoff').intersection(precinct)
cover(grass, precinct.difference(escapes), -.26, 11)
cover(apron, escapes, -.25, 5)
cover(apron, mapped('paddockApron').difference(water), -.052, 5)
for _, ring in details['gravel']:
    cover(gravel,Polygon(ring).buffer(0),.415,2.8)


def column(mat,x,z,side,lo,hi):
    r=side/2
    mesh.prism(mat,[(x-r,z-r),(x+r,z-r),(x+r,z+r),(x-r,z+r)],lo,hi)


for _, line in details['fences']:
    path = LineString(line)
    for i in range(math.ceil(path.length/5)+1):
        p=path.interpolate(min(path.length,5*i))
        column(metal,p.x,p.y,.083,.04,2.48)
    walked=0
    for (x,z),(xx,zz) in zip(line,line[1:]):
        run=math.hypot(xx-x,zz-z)
        mesh.quad(wire,(x,.12,z),(xx,.12,zz),(xx,2.42,zz),(x,2.42,z),
                  [(walked,0), (walked+run,0),(walked+run,2.3),(walked,2.3)])
        walked+=run


def stripe(mat,s1,s2,l1,l2):
    mesh.quad(mat,pose(s1,l1,.488),pose(s1,l2,.488),pose(s2,l2,.488),pose(s2,l1,.488))


rows=np.array(track['carriageway']['rows'])
edges=np.array(details['usableEdges'])
start=track['startFinishOffsetMetres']
for s in (0,start):
    left,right=(np.interp(s,rows[:,0],col) for col in rows.T[1:3])
    stripe(paint,s-.13,s+.13,left,right)

grid=[]
for i in range(28):
    s=(start-6-8*i)%length
    lane=-3.38 if i%2==0 else 3.38
    stripe(paint,s-.12,s,lane-1.38,lane+1.38)
    for l in (lane-1.38,lane+1.26):
        stripe(paint,s-1.25,s-.12,l,l+.12)
    stripe(yellow,s-1.42,s-.24,lane-.052,lane+.052)
    grid.append({'front':round(s,2),'lane':lane})
for n,s,side in survey['panels']:
    width = np.interp(s,edges[:,0],edges[:,1 if side<0 else 2])
    lane = width+side*3
    x,_,z=pose(s+.14,lane,0)
    column(foot,x,z,.47,-.04,.26)
    column(metal,x,z,.14,.26,2.82)
    lo,hi = lane-.72,lane+.72
    housing=[pose(a,b,0) for a,b in ((s,lo),(s,hi),(s+.19,hi),(s+.19,lo))]
    mesh.prism(frame,[(p[0],p[2]) for p in housing],2.52,3.34)
    u=((n-1)%4)*128;v=((n-1)//4)*72
    uv=[((u+q)/512,(v+r)/384) for q,r in ((2,70),(126,70),(126,2),(2,2))]
    mesh.quad(panel,pose(s-.012,lo,2.54),pose(s-.012,hi,2.54),pose(s-.012,hi,3.32),pose(s-.012,lo,3.32),uv)
mesh.write(COURSE/'site.glb')
track['startingGrid']=grid
(COURSE/'track.json').write_text(json.dumps(track,ensure_ascii=False,separators=(',',':'))+'\n')
