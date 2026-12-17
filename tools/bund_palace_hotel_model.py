"""Reconstruct the Palace Hotel on its mapped outline. Coordinates and dimensions are metres."""
import hashlib
import io
import os
import struct
import urllib.request
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

SHANGHAI = Path(__file__).resolve().parents[1] / "dist/assets/shanghai"


class Elevation:
    """Local frame on one clockwise footprint edge; depth increases towards the street."""
    def __init__(self, a, b):
        self.a = a
        self.length = math.dist(a, b)
        self.dx = (b[0] - a[0]) / self.length
        self.dz = (b[1] - a[1]) / self.length

    def point(self, s, y, depth=0):
        return (self.a[0] + self.dx*s - self.dz*depth, y,
                self.a[1] + self.dz*s + self.dx*depth)

    def face(self, mesh, mat, a, b, bottom, top, out=0, uv=None):
        mesh.quad(mat, self.point(a,bottom,out), self.point(b,bottom,out),
                  self.point(b,top,out), self.point(a,top,out), uv)

    def trim(self, mesh, mat, a, b, bottom, top, near, far):
        def ring(depth):
            return [self.point(a,0,depth)[::2], self.point(b,0,depth)[::2]]
        mesh.prism(mat, ring(near) + ring(far)[::-1], bottom, top)


def png(im):
    stream = io.BytesIO()
    im = im.copy()
    im.info.clear()
    im.save(stream, format="PNG", optimize=True)
    return stream.getvalue()


def photo(mesh, address):
    atlas = Image.open(SHANGHAI / "bund-frontages.webp").convert("RGB")
    rec = json.loads((SHANGHAI / "bund-atlas.json").read_text())["walls"][address]
    x, y, X, Y = rec["uv"]
    w,h = atlas.size
    img = atlas.crop((round(x*w),round((1-Y)*h),round(X*w),round((1-y)*h)))
    # Ground-to-roof wash and selected windows are tinted by the photo itself.
    # This suppresses unlit black glazing and prevents a uniformly luminous facade.
    mask = Image.new("RGB", img.size)
    reduced = img.convert("RGB").resize((96,128))
    lit = Image.new("RGB", reduced.size)
    for j in range(128):
        high = .26 + .34 * (1-j/128) + .22*math.exp(-((j-55)/16)**2)
        for i in range(96):
            c = reduced.getpixel((i,j))
            lamp = (.47 + .53*math.cos((i/96-.04)*math.pi*(4 if address == "19" else 5))**4)
            val = max(0,(sum(c)/3-36)) * high * lamp
            lit.putpixel((i,j),tuple(min(255,round(val*k)) for k in (1.32,.97,.59)))
    mask.paste(lit.resize(img.size,Image.Resampling.BILINEAR))
    name = "East elevation · " + address
    mesh.material(name, rough=.88, texture=png(img), emissive="#ffffff", emissive_texture=png(mask))
    source=next(s for s in mesh.site["sources"] if "license" in s)
    mesh.materials[name]["extras"]={"photograph":source}
    return name


def photo_face(mesh, face, mat, h, breaks, floors, depth):
    # Integrate reveals into the photographic surface. At street level jambs cast
    # across the image plane; there is no second coplanar rectangle behind them.
    for l,r in zip(breaks,breaks[1:]):
        for b,t in zip(floors,floors[1:]):
            pts=[(l,b),(r,b),(r,t),(l,t)]
            mesh.quad(mat,*(face.point(u*face.length,v*h,depth(u,v)) for u,v in pts),
                      uv=[(u,1-v) for u,v in pts])


def roof_ring(mesh, mat, cx, cz, profiles, sides, angle=0, ribs=None):
    def ring(radius):
        return [(cx+radius*math.cos(angle+2*math.pi*k/sides),
                 cz+radius*math.sin(angle+2*math.pi*k/sides)) for k in range(sides)]
    for (lo,r),(hi,R) in zip(profiles,profiles[1:]):
        mesh.walls(mat,ring(r),lo,hi,ring(R))
        if ribs:
            for k in range(0,sides,3):
                theta=angle+2*math.pi*k/sides
                def p(rad,y,off):
                    return (cx+(rad+.026)*math.cos(theta+off),y,cz+(rad+.026)*math.sin(theta+off))
                mesh.quad(ribs,p(r,lo,-.012),p(r,lo,.012),p(R,hi,.012),p(R,hi,-.012))
    mesh.cap(mat,ring(profiles[-1][1]),profiles[-1][0])


def sash(mesh, face, mats, a, b, bot, top, depth=.04):
    w=b-a
    face.face(mesh,mats["glass"],a,b,bot,top,depth)
    for center in [(a+b)/2]:
        face.trim(mesh,mats["sash"],center-.042,center+.042,bot,top,depth,depth+.095)
    face.trim(mesh,mats["sash"],a,b,top-.26*(top-bot)-.04,top-.26*(top-bot)+.04,depth,depth+.10)
    face.trim(mesh,mats["stone"],a-.12,b+.12,bot-.12,bot+.04,depth-.02,depth+.20)
    for x in (a,b):
        face.trim(mesh,mats["frame"],x-.075,x+.075,bot,top,depth-.015,depth+.10)
    face.trim(mesh,mats["frame"],a,b,top-.015,top+.12,depth-.015,depth+.10)


def arch(mesh, face, material, center, spring, radius, band, near, far, rise=None, pieces=12):
    rise=radius if rise is None else rise
    for k in range(pieces):
        left,right=(k*math.pi/pieces,(k+1)*math.pi/pieces)
        def pt(t,offset,d):
            return face.point(center+(radius+offset)*math.cos(t),spring+(rise+offset)*math.sin(t),d)
        mesh.quad(material,pt(left,0,far),pt(left,band,far),pt(right,band,far),pt(right,0,far))
        mesh.quad(material,pt(left,band,far),pt(left,band,near),pt(right,band,near),pt(right,band,far))
        mesh.quad(material,pt(left,0,near),pt(left,0,far),pt(right,0,far),pt(right,0,near))


def pediment(mesh,face,mat,mid,y,half,rise,near,far):
    for sign in (-1,1):
        seq=[(mid+sign*half,y),(mid,y+rise),(mid,y+rise+.15),(mid+sign*half,y+.14)]
        mesh.quad(mat,*(face.point(x,h,far) for x,h in seq))
        mesh.quad(mat,face.point(mid+sign*half,y+.14,near),face.point(mid,y+rise+.15,near),
                  face.point(mid,y+rise+.15,far),face.point(mid+sign*half,y+.14,far))
    face.trim(mesh,mat,mid-half-.08,mid+half+.08,y-.11,y+.02,near,far+.04)


def masonry_texture(kind):
    w,h=256,256
    col,light,shade = ((203,191,170),(214,204,185),(186,172,151)) if kind=="tile" else (
        (163,109,84),(175,121,95),(147,98,77))
    im=Image.new("RGB",(w,h),col)
    d=ImageDraw.Draw(im)
    # Dimensionally small glazed bricks with slight differences between kiln batches.
    for j in range(16):
        for i in range(-1,9):
            x=i*32+(j%2)*16; y=j*16
            t=math.sin(i*12.31+j*8.6)*.15
            c=tuple(round(v+(5 if t>0 else -5)*abs(math.sin(i*2.3+j))) for v in col)
            d.rectangle((x,y,x+31,y+15),fill=c)
            d.line((x,y,x+31,y),fill=shade)
            d.line((x,y+1,x,y+15),fill=shade)
            d.line((x+1,y+1,x+30,y+1),fill=light)
    return png(im)


def textured_wall(mesh, face, mat, floor, top, start=0, end=None, depth=0, scale=(3.4,1.6)):
    end=face.length if end is None else end
    a,b=start/scale[0],end/scale[0]
    v0,v1=-floor/scale[1],-top/scale[1]
    face.face(mesh,mat,start,end,floor,top,depth,[(a,v0),(b,v0),(b,v1),(a,v1)])


def service_elevation(mesh,f,m):
    span=f.length
    textured_wall(mesh,f,m["tile"],0,32)
    for lo,hi,dep in ((0,.45,.13),(4.97,5.31,.22),(10.72,10.97,.14),(15.47,15.64,.15),
                      (20.37,20.68,.24),(20.80,21.05,.24),(29.85,30.12,.16),(31.71,32.03,.20)):
        f.trim(mesh,m["stone"] if lo<5.4 else m["clay"],0,span,lo,hi,-.04,dep)
    count=max(1,round(span/5.35)); pitch=span/count
    for i in range(count):
        mid=pitch*(i+.5)
        sash(mesh,f,m,mid-.61,mid+.61,1.04,3.63)
        half=min(1.46,pitch*.28)
        for lo,hi in ((6.02,9.02),(11.38,14.65),(16.18,19.35),(21.77,24.70),(26.14,29.29)):
            sash(mesh,f,m,mid-half,mid+half,lo,hi)


def cupola(mesh,center,base,radius,m,angle=math.pi/8):
    x,z=center; n=8
    roof_ring(mesh,m["stone"],x,z,[(base,radius*1.01),(base+.28,radius*1.03),
              (base+.46,radius*.94),(base+2.52,radius*.94),(base+2.68,radius*1.04),
              (base+2.90,radius*1.05)],n,angle)
    verts=[(x+radius*.94*math.cos(angle+2*math.pi*k/n),z+radius*.94*math.sin(angle+2*math.pi*k/n))
           for k in range(n)]
    for i in range(n):
        f=Elevation(verts[(i+1)%n],verts[i])
        mid=f.length/2; wr=min(.36,mid*.53)
        f.face(mesh,m["sash"],mid-wr,mid+wr,base+.64,base+1.78,.025)
        for k in range(10):
            def p(theta):
                return f.point(mid+wr*math.cos(theta),base+1.78+wr*math.sin(theta),.025)
            mesh.triangle(m["sash"],f.point(mid,base+1.78,.025),p(k*math.pi/10),p((k+1)*math.pi/10))
        arch(mesh,f,m["stone"],mid,base+1.78,wr,.12,.01,.12)
        for k in (mid-wr,mid+wr):
            f.trim(mesh,m["stone"],k-.072,k+.072,base+.55,base+1.80,.01,.13)
    cap=base+2.9
    shape=[(0,1.04),(.10,1.06),(.22,.97),(.64,.84),(1.16,.77),(1.6,.73),
           (1.72,.76),(2.03,.67),(2.32,.47),(2.5,.19),(2.57,.09)]
    roof_ring(mesh,m["copper"],x,z,[(cap+y,radius*r) for y,r in shape],24,angle,m["seam"])
    roof_ring(mesh,m["metal"],x,z,[(cap+2.56,.1),(cap+2.81,.075),(cap+3.09,.026)],8)


def prepared_photo(mesh, material_name, key, transform):
    """The checked-in GLB embeds the prepared plate; fresh checkouts can also bake from Commons."""
    spec=mesh.site[key]
    path=SHANGHAI / "huangpu" / (mesh.site["id"]+".glb")
    source_dir=os.environ.get("SHANGHAI_PHOTO_CACHE")
    original=Path(source_dir)/spec["file"] if source_dir else None
    if not (original and original.is_file()) and path.exists():
        glb=path.read_bytes()
        length=struct.unpack_from("<I",glb,12)[0]; doc=json.loads(glb[20:20+length])
        cached=next((m for m in doc["materials"] if m["name"]==material_name),None)
        if cached:
            tex=cached["pbrMetallicRoughness"]["baseColorTexture"]["index"]
            view=doc["bufferViews"][doc["images"][doc["textures"][tex]["source"]]["bufferView"]]
            start=28+length+view.get("byteOffset",0)
            return Image.open(io.BytesIO(glb[start:start+view["byteLength"]])).copy()
    if original and original.is_file():
        raw=original.read_bytes()
    else:
        request=urllib.request.Request(spec["url"],headers={"User-Agent":"Shanghai-Overdrive asset builder/1.0"})
        with urllib.request.urlopen(request,timeout=70) as response:
            raw=response.read()
    if hashlib.sha256(raw).hexdigest()!=spec["sha256"]:
        raise ValueError("Unexpected photograph bytes for "+spec["title"])
    return transform(raw)


def prepare_nanjing(raw):
    img=Image.open(io.BytesIO(raw)).convert("RGB").resize((1024,820),Image.Resampling.LANCZOS)
    # Remove the photographed streetlamp, pedestrians at pavement height and foreground road.
    # Restore the unfinished strip of each shopfront from the window immediately above it.
    px=img.load()
    for y in range(502,820):
        for x in range(447,464):
            t=(x-446)/18
            px[x,y]=tuple(round(a+(b-a)*t) for a,b in zip(px[446,y],px[464,y]))
    for y in range(733,820):
        level=max(.54,1-(y-733)*.005)
        for x in range(1024):
            sample=px[x,732-min(25,(y-733)//3)]
            px[x,y]=tuple(round(v*level) for v in sample)
    return img.quantize(colors=256,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.FLOYDSTEINBERG)


def nanjing_photo(mesh):
    name="Nanjing Road facade · Supanut Arunoprayote · CC BY 4.0 · plate 1"
    im=prepared_photo(mesh,name,"nanjingPhoto",prepare_nanjing)
    reduced=im.convert("RGB").resize((208,164))
    emission=Image.new("RGB",reduced.size)
    for y in range(reduced.height):
        v=y/reduced.height
        for x in range(reduced.width):
            u=x/reduced.width; rgb=reduced.getpixel((x,y))
            intensity=.23 + .62*math.cos(math.pi*(u*8.6-.45))**6
            val=max(0,sum(rgb)/3-35)*intensity*(.77+.34*math.sin(v*math.pi))
            emission.putpixel((x,y),tuple(min(255,int(val*m)) for m in (1.52,1.05,.55)))
    mesh.material(name, rough=.84, texture=png(im), emissive="#ffffff",
                  emissive_texture=png(emission.resize((512,410),Image.Resampling.BILINEAR)))
    mesh.materials[name]["extras"]={"photograph":mesh.site["nanjingPhoto"]}
    return name


def north_front(mesh,f,m,photograph):
    # The 2025 frontal photograph covers the center nine bays. At 32 m eaves
    # the image's measured occupied width corresponds to 54 m of the 70 m frontage.
    width=54.0; margin=(f.length-width)/2
    cols=[0,.049,.059,.071,.144,.154,.167,.183,.251,.269,.281,.29,.367,.381,.392,.414,.441,
          .451,.487,.504,.553,.565,.583,.608,.621,.643,.727,.738,.753,.768,.824,.839,.857,
          .923,.94,.96,.98,1]
    levels=[0,.014,.047,.169,.194,.207,.219,.335,.35,.361,.372,.48,.496,.506,.52,.626,
            .645,.657,.674,.81,.824,.839,.855,.946,.965,.98,1]
    tiles=[(0,margin,.19,.19+margin/width),(margin,margin+width,0,1),
           (margin+width,f.length,.71,.71+margin/width)]
    def depth(u,v):
        paired=.374<u<.437 or .555<u<.621
        if (any(abs(u-k)<.012 for k in (.052,.164,.277,.389,.597,.75,.852,.958)) or paired) and .66<v<.966:
            return .36 if paired else .22
        if any(abs(v-k)<.009 for k in (.204,.36,.497,.646,.982)): return .22
        if u>.372 and u<.618 and v<.3: return .13
        return -.07
    for l,r,u0,u1 in tiles:
        xs=[u0]+[x for x in cols if u0<x<u1]+[u1]
        for a,b in zip(xs,xs[1:]):
            for bottom,top in zip(levels,levels[1:]):
                points=[(a,bottom),(b,bottom),(b,top),(a,top)]
                def loc(u,v):
                    return f.point(l+(r-l)*(u-u0)/(u1-u0),v*32,depth(u,v))
                mesh.quad(photograph,*(loc(u,v) for u,v in points),uv=[
                    (u,(693-(693-(147+7*u))*v)/730) for u,v in points])
    # Central formal entrance bay continues into the conspicuous skylit roof gable.
    def pt(x,y,z):
        u=x/913
        return f.point(margin+width*u,(693-y)*32/(693-150),z)
    outline=[(350,150),(350,69),(457,18),(564,70),(559,152)]
    for i in range(1,len(outline)-1):
        tri=(outline[0],outline[i],outline[i+1])
        mesh.triangle(photograph,*(pt(x,y,-.24) for x,y in tri),uv=[(x/913,y/730) for x,y in tri])
    for p,q in zip(outline,outline[1:]):
        mesh.quad(m["clay"],pt(*p,-.24),pt(*p,-4.18),pt(*q,-4.18),pt(*q,-.24))
    mesh.quad(m["clay"],pt(350,150,-4.18),pt(350,69,-4.18),pt(564,70,-4.18),pt(559,152,-4.18))
    mesh.triangle(m["clay"],pt(350,69,-4.18),pt(457,18,-4.18),pt(564,70,-4.18))
    for y,dep in [(5.75,.22),(10.98,.16),(15.70,.16),(20.80,.32),(30.75,.26),(31.85,.36)]:
        f.trim(mesh,m["clay"] if y>6 else m["stone"],0,f.length,y-.1,y+.08,-.03,dep)
    for i in range(10):
        pos=margin+width*(i+.46)/10
        if abs(pos-f.length/2)<6.2: continue
        smallroof=1.15
        for sign in (-1,1):
            mesh.quad(m["clay"],f.point(pos+sign*smallroof,32,-1.7),f.point(pos,32.76,-1.7),
                      f.point(pos,32.76,-2.8),f.point(pos+sign*smallroof,32,-2.8))
    # Remount the three-dimensional cornice consoles; the photograph supplies the carvings.
    for u in (.052,.162,.278,.39,.588,.748,.854,.952):
        mid=margin+width*u
        f.trim(mesh,m["clay"],mid-.43,mid+.43,20.43,20.75,.1,.37)
        f.trim(mesh,m["clay"],mid-.32,mid+.32,20.12,20.43,.09,.28)


def corner_material(mesh):
    name="Octagonal return elevation · Suicasmo · CC0 · plate 1"
    def prepare(raw):
        im=ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
        w,h=im.size
        quad=[(247,191),(261,600),(313,600),(294,184)]
        coords=tuple(v for x,y in quad for v in (x*w/427,y*h/640))
        return im.transform((128,704),Image.Transform.QUAD,coords,Image.Resampling.BICUBIC)
    plate=prepared_photo(mesh,name,"cornerPhoto",prepare)
    em=plate.convert("RGB").resize((64,192),Image.Resampling.LANCZOS)
    pixels=em.load()
    for y in range(em.height):
        for x in range(em.width):
            glow=.25+.60*(abs((x+.5)/em.width*2-1)**1.5)
            val=max(0,sum(pixels[x,y])/3-37)*glow
            pixels[x,y]=tuple(min(255,round(val*k)) for k in (1.46,1.06,.62))
    mesh.material(name,texture=png(plate),rough=.86,emissive="#ffffff",emissive_texture=png(em))
    mesh.materials[name]["extras"]={"photograph":mesh.site["cornerPhoto"]}
    return name


def corner_front(mesh, f, m, photograph, left, right, total):
    # Three full bays turn the projecting corner across the short mapped chords.
    lo,hi=left/total*3,right/total*3
    cuts=[lo]+[i for i in range(1,4) if lo<i<hi]+[hi]
    for a,b in zip(cuts,cuts[1:]):
        phase=math.floor((a+b)/2)
        x0=a-phase; x1=b-phase
        start=(a-lo)/(hi-lo)*f.length; end=(b-lo)/(hi-lo)*f.length
        f.face(mesh,photograph,start,end,0,32,.01,[(x0,1),(x1,1),(x1,0),(x0,0)])
    for y in (5.75,10.98,15.70,20.80,30.75,31.85):
        f.trim(mesh,m["stone"] if y<6 else m["clay"],0,f.length,y-.10,y+.11,-.025,.19)


def build(mesh,site):
    item=site["buildings"][0]
    ring=item["ring"]; height=item["height"]
    m={k:mesh.material(name,c,metal,rough) for k,name,c,metal,rough in [
        ("stone","Pale buff carved stone","#c2ae90",0,.83),("clay","Terracotta hood mouldings","#a66e55",0,.84),
        ("frame","Brick jambs and dressings","#96654e",0,.83),("sash","Dark stained timber","#49372b",0,.78),
        ("glass","Brown sash glazing","#454b46",.23,.31),
        ("metal","Bronzed storefront metal","#51473b",.31,.54),("copper","Patinated copper roofs","#507d75",.38,.64),
        ("seam","Folded copper roof seams","#628a7b",.29,.66),("roof","Rooftop terrace paving","#a17d68",0,.91),
        ("plant","Terrace evergreens","#4d6350",0,.92)]}
    for k in ("brick","tile"):
        m[k]=mesh.material("Facing "+k, texture=masonry_texture(k),rough=.86)
    main_photo=photo(mesh,"19")
    north_photo=nanjing_photo(mesh)
    curved_photo=corner_material(mesh)
    for i,a in enumerate(ring):
        f=Elevation(a,ring[(i+1)%len(ring)])
        if i==16:
            xs=[0,.05,.08,.15,.19,.22,.32,.39,.42,.45,.49,.54,.60,.64,.79,.83,.87,.91,.97,1]
            ys=[0,.15,.173,.184,.20,.297,.308,.322,.451,.469,.483,.615,.624,.64,.66,.754,.766,.785,.913,.925,.945,.962,.985,1]
            def depth(u,v):
                if .94<=v<=.985: return .2
                if .03<u<.08 or .43<u<.50 or .87<u<.97:
                    return .23 if .65<v<.94 else .065
                if any(abs(v-y)<.008 for y in (.18,.312,.468,.625,.76)): return .19
                return -.11 if .19<u<.38 or .60<u<.82 else 0
            photo_face(mesh,f,main_photo,height,xs,ys,depth)
        elif i==27:
            north_front(mesh,f,m,north_photo)
        elif i in range(17,27) or i in range(28,35):
            start,end=(17,27) if i<27 else (28,35)
            lengths=[math.dist(ring[k],ring[(k+1)%len(ring)]) for k in range(start,end)]
            left=sum(lengths[:i-start])
            corner_front(mesh,f,m,curved_photo,left,left+f.length,sum(lengths))
        elif f.length>4:
            service_elevation(mesh,f,m)
        else:
            textured_wall(mesh,f,m["brick"],0,height)
    mesh.cap(m["roof"],ring,height)
    for i in (15,16,17,26,27):
        f=Elevation(ring[i],ring[(i+1)%len(ring)])
        f.trim(mesh,m["stone"],0,f.length,height-.06,height+.42,-.21,.065)
    cupola(mesh,(-1021,-1641.15),height,3.65,m)
    cupola(mesh,(-1095.7,-1625.65),height,2.89,m)
    # Above the southern end of the river face: a small arcade and a separate lantern.
    east=Elevation(ring[16],ring[17])
    c=east.point(2.55,0,-2.4)[::2]
    cupola(mesh,c,height,1.93,m)
    for x in (0.65,2.64,4.64):
        east.trim(mesh,m["stone"],x-.26,x+.26,height+.4,height+1.46,-.70,-.42)
    for x in (1.65,3.65):
        arch(mesh,east,m["stone"],x,height+1.39,.75,.20,-.72,-.40,rise=.78)
    # Terraced restaurant, parapets, pots and tables on the long eastern roof deck.
    north=Elevation(ring[27],ring[28])
    for pos in (11,22,33,44,55):
        for inward in (2.15,7.2):
            cx,cz=north.point(pos,0,-inward)[::2]
            roof_ring(mesh,m["stone"],cx,cz,[(height,.34),(height+.67,.43)],8)
            roof_ring(mesh,m["plant"],cx,cz,[(height+.57,.36),(height+.96,.51),(height+1.30,.26)],8)
        for x in (pos+3.5,pos+5.9):
            cx,cz=north.point(x,0,-4.3)[::2]
            roof_ring(mesh,m["metal"],cx,cz,[(height+.02,.22),(height+.08,.23),
                      (height+.09,.065),(height+.77,.065),(height+.79,.42),(height+.84,.42)],8)
    north.trim(mesh,m["roof"],11.6,55.8,height,height+1.37,-14.3,-10.4)
    north.trim(mesh,m["stone"],11.36,56.04,height+1.28,height+1.53,-14.52,-10.16)
