"""Normandie Apartments, reconstructed against the 2019 conservation elevations and May 2025 photographs."""
import io
import json
import math
import struct

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from shapely.geometry import LineString, Polygon

from yanan_east_models import StreetMesh, add_wall


ARCHIVE = 'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-016/48ef28e3e7ba4fe0be0c65e1c45c74d8.glb'
AUTHOR = 'https://sketchfab.com/3d-models/wukang-building-48ef28e3e7ba4fe0be0c65e1c45c74d8'
SOUTH = 'https://upload.wikimedia.org/wikipedia/commons/2/22/Wukang_Mansion_20250504-3.jpg'
WEST = 'https://upload.wikimedia.org/wikipedia/commons/9/9e/Wukang_Mansion_20250504-1.jpg'
DOOR = 'https://upload.wikimedia.org/wikipedia/commons/9/98/Wukang_Mansion_20250504-2.jpg'
DISTRICT = 'https://www.xuhui.gov.cn/zfjg_qzfbm_fgj_bmdt/20230128/509539.html'
ELEVATIONS = 'https://sghexport.shobserver.com/html/toutiao/2021/04/27/418852.html'
NIGHT = 'https://export.shobserver.com/baijiahao/html/753757.html'
ARCADE_DEPTH = 2.32
ARCADE_SOFFIT = 3.65


def jpeg(im, quality=92):
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=quality, subsampling=0)
    return buf.getvalue()


def rectified(im, guide_size, corners, size):
    points = [value * im.size[i % 2] / guide_size[i % 2] for i, value in enumerate(corners)]
    return im.transform(size, Image.Transform.QUAD, points, Image.Resampling.BICUBIC)


def photograph_materials(mesh, south, west, door):
    # Sample one unobstructed brick field on the side of the first light well. Remove
    # the slow exposure gradient and match its median to the photographed street front.
    field = rectified(west, (960, 640), (341,347, 337,410, 377,416, 382,354), (160,256))
    front = rectified(south, (800,533), (343,155, 343,172, 372,176, 372,159), (96,56))
    median = np.median(np.array(front), axis=(0,1))
    grain = np.asarray(field, dtype=float) - np.asarray(field.filter(ImageFilter.GaussianBlur(24)), dtype=float)
    tile = Image.fromarray(np.uint8(np.clip(median + grain * .84, 0, 255)))
    strip = Image.new('RGB', (320,256))
    strip.paste(tile); strip.paste(ImageOps.mirror(tile), (160,0))
    brick = Image.new('RGB', (320,512)); brick.paste(strip); brick.paste(ImageOps.flip(strip), (0,256))
    mesh.material('清水红砖', texture=jpeg(brick), rough=.94)
    # Aggregate from the clear pier between the prow windows. Scored joints
    # and the keystone are modelled separately in relief.
    aggregate = rectified(door,(960,1440),(671,1121,671,1155,687,1156,687,1121),(72,128))
    speckle = np.asarray(aggregate,dtype=float)-np.asarray(aggregate.filter(ImageFilter.GaussianBlur(12)),dtype=float)
    stone_grain=np.random.default_rng(1924).normal(0,.75,(*speckle.shape[:2],1))
    wash = np.array([151,150,144])+np.clip(speckle*.30,-3.6,3.6)+stone_grain
    mesh.material('水刷石',texture=jpeg(Image.fromarray(wash.astype('uint8'))),rough=.91)

    # Only the actual openings become textures. Each maps once onto its recessed
    # casement. Four glass/curtain variations all retain the source's fine steel bars.
    corners = [(343.7,289.3, 343.5,319.3, 372.3,322.0, 372.4,292.0),
               (343.8,233.1, 343.6,263.1, 372.5,265.3, 372.5,236.2),
               (343.7,178.3, 343.8,206.0, 372.4,208.9, 372.4,181.4),
               (343.5,415.7, 343.4,441.7, 373.2,441.7, 373.2,416.4)]
    pane_size = (144,160)
    panes = Image.new('RGB', (4 * pane_size[0], pane_size[1]))
    emission = Image.new('RGB', panes.size)
    for idx, quad in enumerate(corners):
        pane = rectified(south, (800,533), quad, pane_size)
        toned=np.asarray(pane,dtype=float)
        # Correct the recess exposure before the game lights the surface again.
        toned=np.clip(255*(toned/255)**.84,0,255).astype('uint8')
        panes.paste(Image.fromarray(toned), (idx * pane.width,0))
        luminance = np.asarray(pane.convert('L'), dtype=float)
        # Steel glazing bars stay black in an occupied room. The image-based mask
        # follows the irregular original bars and curtains on each of the four panes.
        floor, ceiling = np.percentile(luminance, (8,76))
        light = np.clip((luminance-floor) / max(ceiling-floor, 1), 0, 1)**1.30
        x = np.linspace(0,1,pane.width)[None,:]
        light *= .72 + .25*np.sin((x*.63+idx*.22)*math.pi)**2
        lamp = Image.fromarray(np.uint8(light[:,:,None] * np.array([244,190+idx*5,133+idx*4])))
        emission.paste(lamp, (idx * pane.width,0))
    albedo = jpeg(panes)
    mesh.material('武康旧式钢窗玻璃', texture=albedo, metal=.11, rough=.53)
    mesh.material('武康住宅亮灯钢窗玻璃', texture=albedo, metal=.11, rough=.53,
                  emissive='#e7b988', emissive_texture=jpeg(emission))
    transom=rectified(door,(960,1440),(550,1248,550,1300,647,1300,647,1248),(256,150))
    mesh.material('转角门廊券窗及金属门牌',texture=jpeg(transom),rough=.75)
    shopfront=rectified(door,(960,1440),(180,1220,178,1278,242,1279,243,1220),(192,174))
    mesh.material('北侧近天井内的木饰橱窗',texture=jpeg(shopfront),rough=.67,
                  emissive='#ac8b62',emissive_texture=jpeg(shopfront))
    display_material(mesh)


def display_material(mesh):
    # Occupied and shuttered displays sit behind the physical window frames.
    # No tenant branding is assigned to spaces obscured in the reference.
    w,h=176,192
    atlas=Image.new('RGB',(4*w,h)); glow=Image.new('RGB',atlas.size)
    yy,xx=np.mgrid[:h,:w]
    for k in range(4):
        ceiling=np.exp(-((yy/h-.17)/.19)**2)
        reflection=np.exp(-((xx/w*.79+yy/h*.22-.43-k*.05)/.18)**2)
        base=np.array([47,46,42] if k!=3 else [51,58,57])
        tint=base+ceiling[:,:,None]*[27,20,15]+reflection[:,:,None]*[17,22,23]
        img=Image.fromarray(np.uint8(tint))
        spill=(.14+.37*ceiling+.12*(1-yy/h))*np.ones((h,w)) if k!=3 else np.zeros((h,w))
        mask=Image.fromarray(np.uint8(spill[:,:,None]*[191,144,92]))
        for target,em in ((img,False),(mask,True)):
            draw=ImageDraw.Draw(target)
            for x in (13,64,145):
                draw.line((x,10,x,h-8),fill=(5,4,3) if em else (63,59,50),width=2)
            if k==3:
                for y in range(34,h-12,6):
                    draw.line((7,y,w-6,y),fill=(2,2,2) if em else (70,74,71))
                continue
            draw.line((19,24,w-21,24),fill=(235,202,147) if em else (181,172,145),width=2)
            # Reset the seed for the light mask so it follows each display.
            rng=np.random.default_rng(1924+k)
            for level in (103,146):
                draw.rectangle((17,level,w-16,level+3),fill=(108,77,45) if em else (110,92,70))
                x=21
                while x<w-24:
                    width=int(rng.integers(3,11)); height=int(rng.integers(5,18))
                    hue=[(101,85,69),(138,121,94),(69,80,78),(128,109,88)][int(rng.integers(4))]
                    colour=tuple(round(c*.60) for c in hue) if em else hue
                    draw.rectangle((x,level-height,x+width,level-2),fill=colour)
                    x+=width+int(rng.integers(3,12))
        atlas.paste(img,(k*w,0)); glow.paste(mask,(k*w,0))
    mesh.material('骑楼内橱窗陈列',texture=jpeg(atlas),rough=.56,metal=.08,
                  emissive='#ffd19c',emissive_texture=jpeg(glow))


def original_mouldings(source):
    """Recover three complete component meshes from the straight facade of the CC BY 4.0 original."""
    raw = source.read_bytes()
    size, = struct.unpack_from('<I', raw, 12)
    doc = json.loads(raw[20:20+size]); data = raw[28+size:]
    def values(index):
        acc = doc['accessors'][index]; view = doc['bufferViews'][acc['bufferView']]
        dtype = np.dtype({5123:'<u2',5125:'<u4',5126:'<f4'}[acc['componentType']])
        width = {'SCALAR':1,'VEC3':3}[acc['type']]
        return np.ndarray((acc['count'],width), dtype=dtype, buffer=data,
                          offset=view.get('byteOffset',0)+acc.get('byteOffset',0),
                          strides=(view.get('byteStride', dtype.itemsize*width), dtype.itemsize))
    cuts = {'baluster':(12, (9.8,-27.07,13.29), (10.6,-26.43,14.9), 180),
            'corbel':(15, (8.45,28.73,10.8), (9.7,29.36,13.45), 52),
            'key':(1, (8.2,26.4,7.8), (9.25,27.2,9.1), 36)}
    parts = {}
    for name, (slot, low, high, count) in cuts.items():
        prim = next(p for m in doc['meshes'] for p in m['primitives'] if p['material']==slot)
        vertices = values(prim['attributes']['POSITION']); indices = values(prim['indices']).reshape(-1,3)
        inside = np.all((vertices>=low)&(vertices<=high), axis=1)
        selected = indices[inside[indices].all(axis=1)]
        if len(selected) != count:
            raise ValueError('Unexpected original component for '+name)
        points, tri = np.unique(vertices[selected].reshape(-1,3),axis=0,return_inverse=True)
        relative = (points-points.min(axis=0)) / np.ptp(points,axis=0)
        if name=='key':
            relative[:,1]=.5+(relative[:,1]-.5)*(.64+.36*relative[:,2])
        # Original OBJ axes are outward, along facade, up. The mesh vertices are
        # measured in this frame and stamped at the registered facade stations.
        parts[name] = (relative[:,[1,2,0]].tolist(), tri.reshape(-1,3).tolist())
    return parts


class Front:
    """Facade station in metres. A circular station follows the street corner at every depth."""
    def __init__(self, a, b, center=None):
        self.a = np.array(a, dtype=float); self.b = np.array(b, dtype=float); self.center = center
        if center is None:
            difference = self.b-self.a; self.length = math.hypot(*difference)
            self.dx,self.dz = difference/self.length
        else:
            d1,d2 = self.a-center, self.b-center
            self.radius=math.hypot(*d1); self.start=math.atan2(d1[1],d1[0])
            self.length = self.radius * ((self.start-math.atan2(d2[1],d2[0])) % (2*math.pi))

    def point(self, s, y, depth=0):
        if self.center is None:
            return (self.a[0]+self.dx*s-self.dz*depth, y, self.a[1]+self.dz*s+self.dx*depth)
        angle=self.start-s/self.radius
        return (self.center[0]+(self.radius+depth)*math.cos(angle),y,
                self.center[1]+(self.radius+depth)*math.sin(angle))

    def stations(self, a, b):
        n = max(1,math.ceil(abs(b-a)/.52)) if self.center is not None else 1
        return [a+(b-a)*i/n for i in range(n+1)]

    def rim(self, a, b, depth):
        return [self.point(s,0,depth)[::2] for s in self.stations(a,b)]

    def field(self, mesh, material, a,b, lo,hi, depth=0, uv=None):
        if b<=a+.0001 or hi<=lo+.0001:
            return
        if material=='清水红砖':
            uv=(a/4.1,-lo/7.3,b/4.1,-hi/7.3)
        if material=='水刷石':
            uv=(a/1.55,-lo/2.4,b/1.55,-hi/2.4)
        stations=self.stations(a,b)
        for s,t in zip(stations,stations[1:]):
            tex=None
            if uv:
                u,v,U,V=uv
                l=u+(U-u)*(s-a)/(b-a); r=u+(U-u)*(t-a)/(b-a)
                tex=[(l,v),(r,v),(r,V),(l,V)]
            mesh.quad(material,self.point(s,lo,depth),self.point(t,lo,depth),
                      self.point(t,hi,depth),self.point(s,hi,depth),tex)

    def band(self, mesh, material, a,b, lo,hi, near,far):
        """Closed moulding, slab or rail with a true underside and end returns."""
        ss=self.stations(a,b)
        for s,t in zip(ss,ss[1:]):
            for (y,d),(Y,D) in zip([(lo,far),(hi,far),(hi,near),(lo,near)],
                                    [(hi,far),(hi,near),(lo,near),(lo,far)]):
                mesh.quad(material,self.point(s,y,d),self.point(t,y,d),self.point(t,Y,D),self.point(s,Y,D))
        for s in (a,b):
            mesh.quad(material,self.point(s,lo,near),self.point(s,lo,far),self.point(s,hi,far),self.point(s,hi,near))


def plan(site):
    p=np.array(site['ring'])
    # A tangent circle fitted to the four surveyed prow vertices has 8 cm RMS
    # error. This also restores the missing tangency between the two long walls.
    south=p[16]-p[17]; south/=np.linalg.norm(south)
    west=p[0]-p[1]; west/=np.linalg.norm(west)
    normals=np.array([[-south[1],south[0]],[-west[1],west[0]]]); radius=3.675
    center=np.linalg.solve(normals,[normals[0]@p[17]-radius,normals[1]@p[0]-radius])
    south_start,west_end=center+radius*normals
    bow=Front(west_end,south_start,center); main=Front(south_start,p[16]); tipwing=Front(p[1],west_end)
    shell=[tuple(west_end),*map(tuple,p[1:17]),*bow.rim(bow.length,0,0)[:-1]]
    # The south elevation drawing shows fifteen straight modules. The two north
    # light wells interrupt a four-, three- and five-module frontage facing Wukang Rd.
    public=[(main,15,'south'),(bow,3,'bow'),(tipwing,4,'west'),
            (Front(p[5],p[4]),3,'west'),(Front(p[11],p[10]),5,'west')]
    return p,shell,public


def stamp(mesh, front, part, material, s,lo,width,height,near,far):
    vertices,triangles=part
    points=[front.point(s+(x-.5)*width, lo+y*height, near+d*(far-near)) for x,y,d in vertices]
    for a,b,c in triangles:
        mesh.triangle(material,points[a],points[b],points[c])


def set_finishes(mesh):
    colours={'石线脚':'#a9a79f','檐下石雕':'#85857f','灰缝':'#6c6d67',
             '窗洞暗面':'#514943','钢窗框':'#343d3b','锻铁':'#383b37','窗上砖楣':'#925e50','砖楣勾缝':'#9e7767',
             '百叶边框':'#95665f','百叶背板':'#654640','百叶折片':'#a37770','灰顶':'#545650',
             '屋面卷材接缝':'#60615a','骑楼铺地':'#767672','骑楼内墙':'#aaa9a1','铺面深色金属':'#423f39','雨水管':'#686967',
             '花箱':'#685549','叶阴':'#3b4c35','叶面':'#586943','花瓣':'#ad6879'}
    for name,colour in colours.items():
        mesh.material(name,colour,rough=.62 if name in ('锻铁','钢窗框') else .88,
                      emissive='#483d2e' if name=='骑楼内墙' else None)
    mesh.material('骑楼店面玻璃','#68665d',metal=.18,rough=.37,emissive='#69513c')
    mesh.material('骑楼覆顶乳白灯','#cdc5aa',rough=.63,emissive='#edc58f')


def glass(mesh, f, s,w,lo,hi,depth,seed,lit=False):
    v=seed%4
    uv=((v+.018)/4,.989,(v+.982)/4,.011)
    f.field(mesh,'武康住宅亮灯钢窗玻璃' if lit else '武康旧式钢窗玻璃',s-w/2,s+w/2,lo,hi,depth,uv)


def aperture(mesh,f,wall,a,b,low,top,s,w,lo,hi,seed,lit=False):
    left,right=s-w/2,s+w/2
    for l,r,y,Y in [(a,left,low,top),(right,b,low,top),(left,right,low,lo),(left,right,hi,top)]:
        f.field(mesh,wall,l,r,y,Y)
    for l,r,y,Y in [(left,left,lo,hi),(right,right,hi,lo),(left,right,hi,hi),(right,left,lo,lo)]:
        mesh.quad('窗洞暗面',f.point(l,y),f.point(r,Y),f.point(r,Y,-.18),f.point(l,y,-.18))
    glass(mesh,f,s,w,lo,hi,-.17,seed,lit)
    f.band(mesh,'石线脚',left-.09,right+.09,lo-.13,lo-.035,-.10,.14)


def arch(mesh,f,s,width,open_passage,center_door):
    a,b=s-width/2,s+width/2
    spring=1.76; rise=1.61; radius=width*.355; shell=.60 if open_passage else .24
    # The spandrel follows the inner arch all the way through the outer wall.
    # The recessed rear window can be seen from the adjacent arcade bays.
    for l,r in [(a,s-radius),(s+radius,b)]:
        f.band(mesh,'水刷石',l,r,-.035,spring,-shell,0)
        f.band(mesh,'水刷石',l,r,spring,ARCADE_SOFFIT,-shell,0)
        f.band(mesh,'石线脚',l,r,spring-.045,spring+.055,-.03,.07)
        for y in (.40,1.03):
            f.field(mesh,'灰缝',l,r,y,y+.018,.008)
    def pt(angle,y_offset=0,x_offset=0,depth=0):
        return f.point(s+(radius+x_offset)*math.cos(angle),spring+(rise+y_offset)*math.sin(angle),depth)
    for i in range(14):
        theta=math.pi*(1-i/14); nxt=math.pi*(1-(i+1)/14)
        x=s+radius*math.cos(theta); X=s+radius*math.cos(nxt)
        mesh.quad('水刷石',pt(theta),pt(nxt),f.point(X,ARCADE_SOFFIT),f.point(x,ARCADE_SOFFIT))
        mesh.quad('檐下石雕',pt(theta,depth=-shell),pt(nxt,depth=-shell),pt(nxt),pt(theta))
        mesh.quad('石线脚',pt(theta,depth=.018),pt(nxt,depth=.018),pt(nxt,.055,.052,.018),pt(theta,.055,.052,.018))
        if i in (2,5,9,12):
            # Scored stone blocks fan out from the springing and key.
            mesh.quad('灰缝',pt(theta,.06,.055,.011),pt(theta+.009,.06,.055,.011),
                      pt(theta+.009,.42,.43,.011),pt(theta,.42,.43,.011))
    for x in (s-radius,s+radius):
        mesh.quad('檐下石雕',f.point(x,0,-shell),f.point(x,0),f.point(x,spring),f.point(x,spring,-shell))
    if open_passage:
        f.band(mesh,'骑楼内墙',a,b,ARCADE_SOFFIT-.10,ARCADE_SOFFIT,-ARCADE_DEPTH-.63,-.56)
        f.band(mesh,'骑楼铺地',a,b,-.08,.025,-ARCADE_DEPTH-.09,.06)
        shop(mesh,f,a,b,-ARCADE_DEPTH,center_door)
        f.band(mesh,'骑楼覆顶乳白灯',s-.13,s+.13,ARCADE_SOFFIT-.135,ARCADE_SOFFIT-.095,-1.42,-1.20)
    else:
        # The west photographs show arched, glazed infill with a divided fanlight.
        f.field(mesh,'窗洞暗面',a,b,0,ARCADE_SOFFIT,-.20)
        span=radius*1.96
        glass(mesh,f,s,span,.53,spring,-.175,3)
        for i in range(14):
            left=i*math.pi/14; right=(i+1)*math.pi/14
            mesh.triangle('骑楼店面玻璃',f.point(s,spring,-.17),pt(left,depth=-.17),pt(right,depth=-.17))
        for i in range(1,8):
            t=math.pi*i/8
            mesh.quad('钢窗框',f.point(s-.022,spring,-.15),f.point(s+.022,spring,-.15),
                      pt(t-.015,depth=-.15),pt(t+.015,depth=-.15))
        f.band(mesh,'石线脚',s-span/2-.035,s+span/2+.035,.40,.53,-.02,.085)
        f.band(mesh,'钢窗框',s-radius,s+radius,spring-.027,spring+.027,-.18,-.145)


def shop(mesh,f,a,b,depth,center_door=False,wooden=False):
    s=(a+b)/2; width=b-a
    half=width*(.46 if center_door else .405); l,r=s-half,s+half
    for L,R,Y,H in ((a,l,.02,ARCADE_SOFFIT),(r,b,.02,ARCADE_SOFFIT),(l,r,.02,.27),(l,r,2.91,ARCADE_SOFFIT)):
        f.field(mesh,'骑楼内墙',L,R,Y,H,depth-.01)
    back=depth-(.16 if center_door else .43)
    f.band(mesh,'骑楼内墙',l-.025,l+.025,.23,2.94,back,depth)
    f.band(mesh,'骑楼内墙',r-.025,r+.025,.23,2.94,back,depth)
    f.band(mesh,'窗洞暗面',l,r,2.88,2.92,back,depth)
    f.band(mesh,'石线脚',l-.04,r+.04,.21,.27,back,depth+.08)
    k=(int(s/width)+2)%4
    f.field(mesh,'骑楼内橱窗陈列',l,r,.25,2.91,back,((k+.015)/4,.995,(k+.985)/4,.005))
    if center_door:
        f.field(mesh,'转角门廊券窗及金属门牌',l,r,1.04,2.89,back+.025,(.005,.995,.995,.005))
    if wooden:
        f.field(mesh,'北侧近天井内的木饰橱窗',l,r,.62,2.89,back+.025,(.005,.995,.995,.005))
    for x in (l,s,r):
        f.band(mesh,'铺面深色金属',x-.033,x+.033,.08,2.94,depth+.03,depth+.09)
    for y in (.30,2.11,2.92):
        f.band(mesh,'铺面深色金属',l,r,y-.035,y+.035,depth+.035,depth+.082)
    if center_door:
        f.band(mesh,'石线脚',l-.11,r+.11,.055,.12,depth+.045,depth+.21)


def pediment(mesh,f,s,w,base):
    l,r=s-w/2,s+w/2; peak=base+.42
    mesh.triangle('水刷石',f.point(l,base,.12),f.point(r,base,.12),f.point(s,peak,.12))
    for a,b,y,Y in ((l,s,base,peak),(s,r,peak,base)):
        mesh.quad('石线脚',f.point(a,y,.26),f.point(b,Y,.26),f.point(b,Y+.075,.26),f.point(a,y+.075,.26))
        mesh.quad('石线脚',f.point(a,y+.075,.26),f.point(b,Y+.075,.26),f.point(b,Y+.075,.02),f.point(a,y+.075,.02))
    f.band(mesh,'石线脚',l-.065,r+.065,base-.12,base+.012,.02,.29)


def rail(mesh,f,a,b,y,depth,height,returns=False):
    top=y+height; mat='锻铁'
    for level,w in ((y+.11,.035),(y+.23,.027),(top-.115,.031),(top,.045)):
        f.band(mesh,mat,a,b,level,level+w,depth-.022,depth+.022)
    n=max(1,round((b-a)/.18))
    for j in range(n+1):
        x=a+(b-a)*j/n
        f.field(mesh,mat,x-.018,x+.018,y+.095,top+.025,depth)
    # Narrow, linked lozenges sit under the handrail in the 2025 close-up.
    for j in range(n):
        x=a+(b-a)*(j+.5)/n; h=(b-a)/n*.46
        for l,r,lo,hi in [(x-h,x,top-.13,top-.035),(x,x+h,top-.035,top-.13)]:
            mesh.quad(mat,f.point(l,lo,depth+.016),f.point(r,hi,depth+.016),
                      f.point(r,hi+.017,depth+.016),f.point(l,lo+.017,depth+.016))
    if returns:
        for s in (a,b):
            for level in (y+.13,top):
                f.band(mesh,mat,s-.022,s+.022,level,level+.04,.012,depth+.02)
            for d in np.linspace(.05,depth,5):
                f.band(mesh,mat,s-.017,s+.017,y+.11,top,d-.014,d+.014)


def louver(mesh,f,s,y,w=.94):
    h=.58; a,b=s-w/2,s+w/2
    f.band(mesh,'百叶边框',a,b,y,y+h,-.015,.49)
    f.field(mesh,'百叶背板',a+.036,b-.036,y+.034,y+h-.035,.494)
    for j in range(7):
        lo=y+.053+j*.069
        mesh.quad('百叶折片',f.point(a+.04,lo,.512),f.point(b-.04,lo,.512),
                  f.point(b-.04,lo+.035,.496),f.point(a+.04,lo+.035,.496))


def brick_lintel(mesh,f,s,w,hi):
    # A slightly cambered lintel of soldier bricks is visible over the middle-floor sash.
    lo=hi+.01; n=15
    for k in range(n):
        l=s+w*(k/n-.5); r=l+w/n
        y=lo+.065*(1-(2*k/n-1)**2); Y=lo+.065*(1-(2*(k+1)/n-1)**2)
        mesh.quad('窗上砖楣',f.point(l,y,.011),f.point(r,Y,.011),f.point(r,Y+.14,.011),f.point(l,y+.14,.011))
        if k:
            f.field(mesh,'砖楣勾缝',l-.006,l+.006,y,y+.14,.017)


def flowers(mesh,f,s,y,w,d,seed):
    rng=np.random.default_rng(seed); f.band(mesh,'花箱',s-w/2,s+w/2,y,y+.15,d-.20,d+.02)
    for i in range(round(w*19)):
        x=s+rng.uniform(-w*.52,w*.52); dep=d+rng.uniform(-.19,.06); Y=y+rng.uniform(.17,.38)
        for sign in (-1,1):
            length=rng.uniform(.04,.12)*sign; z=rng.uniform(-.08,.08)
            mesh.triangle('叶面' if i%3 else '叶阴',f.point(x,Y-.12,dep),f.point(x+length,Y+.06,dep+z),f.point(x-length*.3,Y,dep+.035))
        if i%3==0:
            mesh.triangle('花瓣',f.point(x-.034,Y+.05,dep),f.point(x+.038,Y+.043,dep),f.point(x,Y+.10,dep+.02))


def public_elevation(mesh,f,count,side,parts,walls):
    pitch=f.length/count
    for j in range(count):
        a=j*pitch; b=(j+1)*pitch; s=(a+b)/2; is_nose=side=='bow'; open_passage=side!='west'
        balcony=(side=='south' and j in (1,7,13)) or (is_nose and j==1)
        arch(mesh,f,s,pitch,open_passage,is_nose and j==1)
        stamp(mesh,f,parts['key'],'石线脚',s,3.25,.40,.53,-.015,.19)
        if open_passage:
            for l,r in [(a,s-pitch*.355),(s+pitch*.355,b)]:
                add_wall(walls,f.rim(l,r,0)+f.rim(r,l,-.60),0,ARCADE_SOFFIT)
        aperture(mesh,f,'水刷石',a,b,ARCADE_SOFFIT,6.75,s,min(2.02,pitch*.57),4.19,5.89,3)
        for lo in (4.38,5.10,5.78):
            for l,r in ((a,s-min(2.02,pitch*.57)/2),(s+min(2.02,pitch*.57)/2,b)):
                f.field(mesh,'灰缝',l,r,lo,lo+.022,.007)
        for x in (a+.22,b-.22):
            stamp(mesh,f,parts['corbel'],'檐下石雕',x,5.43,.27,1.32,-.01,.43)
        # The third-storey terrace has solid panels over the piers, turned stone
        # balusters between them and a continuous coping. Upper levels have ironwork.
        f.band(mesh,'水刷石',a,b,6.64,6.86,-.025,.54)
        f.band(mesh,'石线脚',a,b,6.86,6.97,-.015,.66)
        f.band(mesh,'石线脚',a,b,6.97,7.10,.53,.67)
        f.band(mesh,'石线脚',a,b,7.63,7.75,.47,.71)
        panel=.17*pitch
        for l,r in ((a,a+panel),(b-panel,b)):
            f.band(mesh,'水刷石',l,r,7.08,7.65,.48,.65)
        n=max(3,round((pitch-2*panel)/.31))
        for k in range(n):
            x=a+panel+(k+.5)*(pitch-2*panel)/n
            stamp(mesh,f,parts['baluster'],'石线脚',x,7.09,.23,.56,.46,.69)
        aperture(mesh,f,'清水红砖',a,b,6.75,10.40,s,min(2.12,pitch*.60),7.05,9.46,j+1,
                 lit=(j+(3 if side=='west' else 0))%9==6)
        if not balcony: pediment(mesh,f,s,min(2.54,pitch*.78),9.61)
        if (is_nose and j!=1) or (side=='south' and j in (1,4,10,12)):
            flowers(mesh,f,s,7.42,min(1.55,pitch*.48),.42,171+j)
        if (side=='south' and j in (0,3,5,9,11,14)) or (side=='west' and j in (0,2)):
            l=a+.04; r=a+.42
            f.field(mesh,'清水红砖',l,r,6.97,23.53,.15)
            for x,d,D in ((l,0.,.15),(r,.15,0.)):
                mesh.quad('窗上砖楣',f.point(x,6.97,d),f.point(x,6.97,D),
                          f.point(x,23.53,D),f.point(x,23.53,d))
        for k,(low,top) in enumerate(((10.40,13.76),(13.76,17.12),(17.12,20.48),(20.48,23.84))):
            lo=low+(.11 if balcony else .65); hi=top-.55
            seed=j*13+k*7+(21 if side=='west' else 0)
            lit = (is_nose and k==3 and j in (1,2)) or (not is_nose and seed%14 in (2,5))
            aperture(mesh,f,'清水红砖',a,b,low,top,s,min(2.04,pitch*.60),lo,hi,seed,lit)
            brick_lintel(mesh,f,s,min(2.04,pitch*.60)+.06,hi)
            if balcony:
                half=min(1.34,pitch*.40); depth=.76
                f.band(mesh,'檐下石雕',s-half,s+half,low-.19,low-.07,-.02,depth)
                f.band(mesh,'石线脚',s-half-.04,s+half+.04,low-.08,low+.04,-.02,depth+.07)
                for x in (s-half+.17,s+half-.17):
                    stamp(mesh,f,parts['corbel'],'檐下石雕',x,low-.62,.21,.53,-.01,.49)
                rail(mesh,f,s-half+.055,s+half-.055,low+.045,depth-.015,.78,True)
                if (is_nose and k>=2) or (side=='south' and j==1 and k==2):
                    flowers(mesh,f,s,low+.60,1.72,depth-.065,405+j+k)
        for lower in (7.72,10.98,14.34,17.70,21.06):
            # The red louvred condenser screens are mounted on the brick piers.
            # Adjacent bays share one pier. The centre of the rounded prow stays clear.
            louver(mesh,f,b-.09,lower,min(.95,pitch*.25))
        rail(mesh,f,a,b,23.90,.88,.83)
        aperture(mesh,f,'水刷石',a,b,23.84,27.75,s,min(2.13,pitch*.62),23.98,26.69,seed+3,lit=seed%11==2)
        for x in (a+.22,b-.22):
            stamp(mesh,f,parts['corbel'],'檐下石雕',x,23.02,.24,.72,0,.60)
        for h in (24.28,26.02,26.80,27.04):
            for l,r in [(a,s-min(2.13,pitch*.62)/2),(s+min(2.13,pitch*.62)/2,b)]:
                f.field(mesh,'石线脚',l,r,h,h+.045,.028)
        # Parapet panels and actual projected dentils keep the double top cornice
        # legible from the street below, including around the circular return.
        f.field(mesh,'水刷石',a,b,27.74,30.00)
        f.band(mesh,'石线脚',a+.18,b-.18,28.42,28.52,-.035,.08)
        f.band(mesh,'石线脚',a+.18,b-.18,29.64,29.75,-.035,.08)
        for x in (a+.17,b-.17):
            f.band(mesh,'石线脚',x-.055,x+.055,28.45,29.72,0,.085)
        for k in range(4):
            x=a+(k+.5)*pitch/4
            f.band(mesh,'檐下石雕',x-.105,x+.105,27.45,27.77,.02,.34)
        if side=='south' and j in (0,5,10,14):
            f.band(mesh,'雨水管',a+.075,a+.145,.12,23.12,.015,.118)
    for lo,hi,near,far,material in ((23.69,23.83,-.03,.86,'檐下石雕'),(23.83,23.96,-.03,.99,'石线脚'),
                                    (27.70,27.89,-.03,.44,'檐下石雕'),(27.89,28.04,-.03,.56,'石线脚'),
                                    (28.04,28.13,-.03,.38,'檐下石雕'),(29.90,30.0,-.20,.15,'石线脚')):
        f.band(mesh,material,0,f.length,lo,hi,near,far)


def courts_and_roof(mesh,p,shell):
    # Both north courts stay open to the sky. At their backs the long bands of
    # service glazing and the gallery slabs are visible between the brick wings.
    for i in (1,2,3,5,6,7,8,9,11,12,13,14,15):
        f=Front(p[i+1],p[i]); width=f.length; gallery=i in (2,6)
        rear=11<=i<=15
        ground='水刷石'; f.field(mesh,ground,0,width,-.04,3.73)
        bays=max(1,round(width/(2.65 if gallery else 4.3))); pitch=width/bays
        for j in range(bays):
            for k,(low,hi) in enumerate(((3.73,6.75),(6.75,10.40),(10.40,13.76),(13.76,17.12),
                                         (17.12,20.48),(20.48,23.84),(23.84,27.75))):
                wall='水刷石' if k in (0,6) or gallery else '清水红砖'
                if width<2.15 or (rear and i in (12,14)):
                    f.field(mesh,wall,j*pitch,(j+1)*pitch,low,hi)
                else:
                    w=min(pitch*.91,2.5) if gallery else min(1.42,pitch*.55)
                    aperture(mesh,f,wall,j*pitch,(j+1)*pitch,low,hi,(j+.5)*pitch,w,low+.68,hi-.50,j+k+i,
                             lit=(i+j*3+k*5)%17==3)
            if gallery:
                for y in (6.75,10.40,13.76,17.12,20.48,23.84):
                    f.band(mesh,'檐下石雕',j*pitch,(j+1)*pitch,y-.13,y+.05,0,.26)
        f.field(mesh,'水刷石',0,width,27.75,30)
        f.band(mesh,'石线脚',0,width,29.89,30,-.15,.10)
    # The floor of the roof lies below the solid parapet. There is no cap stretched
    # over either of the two cut-ins or over the top of the parapet.
    mesh.cap('灰顶',shell,28.74)
    poly=Polygon(shell)
    inner=list(poly.buffer(-.20,join_style='mitre').exterior.coords)[:-1]
    mesh.walls('檐下石雕',inner,28.73,29.98)
    mesh.cap('石线脚',shell,29.985,holes=[inner])
    roof=poly.buffer(-.24,join_style='mitre')
    axis=p[16]-p[17]; axis/=np.linalg.norm(axis); inward=np.array([axis[1],-axis[0]])
    for offset in np.arange(1.15,35,1.18):
        start=p[17]+inward*offset
        line=LineString([start-axis*20,start+axis*95]).intersection(roof)
        lines=list(line.geoms) if line.geom_type=='MultiLineString' else [line]
        for segment in lines:
            if segment.is_empty or segment.geom_type!='LineString':
                continue
            a,b=np.array(segment.coords)[[0,-1]]
            edge=[a,b,b+inward*.035,a+inward*.035]
            mesh.quad('屋面卷材接缝',*((x,28.752,z) for x,z in edge))

    # The small six-sided roof service head is present in material 4 of the
    # registered original. Its top is level with the foreground parapet.
    anchors=np.array([[4.4,-32.1,1],[8.9,29.1,1],[-30.5,31.9,1]])
    transform=np.linalg.solve(anchors,p[[18,16,11]])
    old=[(-7.7967,2.2800),(-6.1863,4.0253),(-2.6278,4.0253),
         (-2.6269,-3.7970),(-6.9111,-3.7970),(-7.7880,-2.9903)]
    head=np.array([[x,z,1] for x,z in old])@transform
    mesh.prism('檐下石雕',head.tolist(),28.74,29.94)
    cap=list(Polygon(head).buffer(.075,join_style='mitre').exterior.coords)[:-1]
    mesh.prism('灰顶',cap,29.91,30.)


def pack_for_mobile(path):
    # The common meshopt pass runs next. Fixed-point positions on a 1/768 m grid
    # and normalised byte normals avoid sending floating-point mantissas for
    # thousands of small sculpted details. UVs, indices and JPEGs stay lossless.
    raw=path.read_bytes(); length,=struct.unpack_from('<I',raw,12)
    doc=json.loads(raw[20:20+length]); source=raw[28+length:]
    channels={}
    for part in doc['meshes'][0]['primitives']:
        for kind in ('POSITION','NORMAL'):
            acc=doc['accessors'][part['attributes'][kind]]
            channels[acc['bufferView']]=(kind,acc)
    packed=bytearray(); scale=768
    for i,view in enumerate(doc['bufferViews']):
        start=view.get('byteOffset',0)
        payload=source[start:start+view['byteLength']]
        if i in channels:
            kind,acc=channels[i]
            vectors=np.frombuffer(payload,dtype='<f4').reshape(-1,3)
            if kind=='POSITION':
                integers=np.rint(vectors*scale)
                if np.abs(integers).max()>32767:
                    raise ValueError('Registered envelope exceeds the fixed-point range')
                arr=np.zeros((len(vectors),4),dtype='<i2'); arr[:,:3]=integers
                acc.update(componentType=5122,min=arr[:,:3].min(axis=0).tolist(),max=arr[:,:3].max(axis=0).tolist())
            else:
                arr=np.zeros((len(vectors),4),dtype='i1'); arr[:,:3]=np.rint(np.clip(vectors,-1,1)*127)
                acc.update(componentType=5120,normalized=True)
            payload=arr.tobytes(); view['byteStride']=arr.strides[0]
        view.update(byteOffset=len(packed),byteLength=len(payload))
        packed.extend(payload); packed.extend(bytes(-len(packed)%4))
    doc['nodes'][0]['scale']=[1/scale]*3
    doc['extensionsUsed']=['KHR_mesh_quantization']; doc['extensionsRequired']=['KHR_mesh_quantization']
    doc['buffers'][0]['byteLength']=len(packed)
    doc['asset']['copyright']='Mouldings and roof house adapted from jingjing-haili (CC BY 4.0). Photographic samples by Suicasmo (CC0). Footprint © OpenStreetMap contributors (ODbL).'
    doc['asset']['extras']={'originalModel':AUTHOR,'photographs':[SOUTH,WEST,DOOR],
                            'conservationElevations':ELEVATIONS,'nightReference':NIGHT,'built':1924,'surveyYear':2025}
    header=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    path.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(header)+len(packed),len(header),0x4e4f534a)
                     +header+struct.pack('<II',len(packed),0x004e4942)+packed)


def build(site,out,cache,fetch):
    mesh=StreetMesh(site); set_finishes(mesh)
    with (Image.open(fetch(cache,'mansion-full.jpg',SOUTH)) as south,
          Image.open(fetch(cache,'mansion-west-full.jpg',WEST)) as west,
          Image.open(fetch(cache,'mansion-door-full.jpg',DOOR)) as door):
        photograph_materials(mesh,south.convert('RGB'),west.convert('RGB'),ImageOps.exif_transpose(door).convert('RGB'))
    original=fetch(cache,'original.glb',ARCHIVE)
    parts=original_mouldings(original)
    p,shell,public=plan(site); walls=[]
    for f,n,side in public:
        public_elevation(mesh,f,n,side,parts,walls)
    courts_and_roof(mesh,p,shell)
    for a,b in ((4,1),(10,5)):
        f=Front(p[a],p[b]); shop(mesh,f,0,f.length,-.27,wooden=a==4)
        f.band(mesh,'檐下石雕',0,f.length,3.39,3.69,-.61,.04)
        if a==4:
            for y in np.arange(3.02,3.40,.068):
                f.band(mesh,'雨水管',.07,f.length-.07,y,y+.027,-.27,-.04)
            mesh.quad('檐下石雕',f.point(.16,2.89,.39),f.point(f.length-.16,2.89,.39),
                      f.point(f.length-.16,3.03,-.04),f.point(.16,3.03,-.04))
        # The lower shops bridge the court mouths. The residential galleries recede.
        add_wall(walls,f.rim(0,f.length,-.24)+f.rim(f.length,0,-.59),0,3.69)
    main,bow=public[0][0],public[1][0]
    outer=Polygon(shell)
    street_line=LineString(bow.rim(0,bow.length,0)+main.rim(0,main.length,0)[1:])
    core=outer.difference(street_line.buffer(ARCADE_DEPTH,cap_style='flat',join_style='round'))
    add_wall(walls,list(core.exterior.coords)[:-1],0,ARCADE_SOFFIT)
    add_wall(walls,shell,ARCADE_SOFFIT,30)
    site['walls']=walls
    mesh.write(out)
    pack_for_mobile(out)
    return [dict(title='武康大楼 · 1924 年、八层与三段式立面',source=DISTRICT),
            dict(title='上海图书馆 · 八层、30 米与南侧连续骑楼',source='https://data.library.sh.cn/entity/architecture/amknmwvk01qaykng'),
            dict(title='城建档案馆历史图纸、上海建筑装饰（集团）设计有限公司修缮立面图',source=ELEVATIONS),
            dict(title='Wukang building-武康大楼',author='jingjing-haili',license='https://creativecommons.org/licenses/by/4.0/',
                 source=AUTHOR,original=ARCHIVE,changes='Clipped one complete turned stone baluster, console and arcade keystone. Re-scaled them on the reconstructed facades and registered the six-sided rooftop service head.'),
            dict(title='Wukang Mansion 20250504-1.jpg',author='Suicasmo',source='https://commons.wikimedia.org/wiki/File:Wukang_Mansion_20250504-1.jpg',
                 license='https://creativecommons.org/publicdomain/zero/1.0/',changes='Rectified a brick field on the west light-well return.'),
            dict(title='Wukang Mansion 20250504-3.jpg',author='Suicasmo',source='https://commons.wikimedia.org/wiki/File:Wukang_Mansion_20250504-3.jpg',
                 license='https://creativecommons.org/publicdomain/zero/1.0/',changes='Rectified four individual steel casements and sampled the colour of the south brick spandrel.'),
            dict(title='Wukang Mansion 20250504-2.jpg · 转角骑楼、券窗及武康路近天井的橱窗',author='Suicasmo',source='https://commons.wikimedia.org/wiki/File:Wukang_Mansion_20250504-2.jpg',
                 license='https://creativecommons.org/publicdomain/zero/1.0/',changes='Cropped the clear section of the prow doorway, west shopfront and stone aggregate; street users were excluded.'),
            dict(title='徐汇区供图 · 武康大楼百周年蓝调时刻',source=NIGHT)]
