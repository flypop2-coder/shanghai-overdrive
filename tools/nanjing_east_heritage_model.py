"""Original survey-based facades on the five mapped Nanjing Road East footprints.

Run this module directly to bake the GLB and matching stepped collision roofs.
Photographic sources in the adjacent JSON are visual references only.
"""
import json
import math
from io import BytesIO
from pathlib import Path
import random
import subprocess

from PIL import Image, ImageDraw, ImageFont
import mapbox_earcut
import numpy as np
from shapely.geometry import Point, Polygon
from shapely.geometry.polygon import orient

from build_pudong_residences import ResidentialMesh
from bund_palace_hotel_model import Elevation, arch, pediment

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "dist/assets/shanghai/huangpu/nanjing-east-heritage.json"
UV = [(0, 1), (1, 1), (1, 0), (0, 0)]
CELL = 192


def png(im):
    stream = BytesIO()
    im.save(stream, format="PNG", optimize=True)
    return stream.getvalue()


def images(mesh):
    # Kiln variation and mortar at brick dimensions, with no photographic imagery.
    for name, base in (("red brick", (165, 99, 78)), ("blue brick", (132, 133, 123))):
        im = Image.new("RGB", (192, 192), tuple(v-20 for v in base))
        d, rng = ImageDraw.Draw(im), random.Random(33)
        for row in range(16):
            for col in range(-1, 6):
                x = 32*col+16*(row % 2)
                shift = rng.randrange(-7, 8)
                d.rectangle((x+1, 12*row+1, x+31, 12*row+11), fill=tuple(v+shift for v in base))
        mesh.material(name, rough=.94, texture=png(im))

    # Compact paired texture atlases for glass and its room-light mask. Mullions,
    # transoms, reflected cornices and interior shop volumes stay sharp at street level.
    atlas, night = (Image.new("RGB", (3*CELL, 2*CELL)) for _ in range(2))
    for i in range(6):
        shop = i in (3, 4)
        dim = i == 0 or i == 2
        im = Image.new("RGB", (CELL, CELL))
        lit = Image.new("RGB", im.size)
        d, n = ImageDraw.Draw(im), ImageDraw.Draw(lit)
        for y in range(CELL):
            top, bot = ((113, 122, 122), (42, 44, 40)) if not shop else ((92, 92, 80), (71, 62, 52))
            t = y/CELL
            d.line((0, y, CELL, y), fill=tuple(int(a+(b-a)*t) for a,b in zip(top, bot)))
        for k in range(-1, 4):
            x = k*62+12
            d.polygon([(x, 78), (x+52, 57), (x+52, 133), (x, 144)], fill=(76, 78, 73) if dim else (100, 102, 90))
            for y in (87, 105, 119):
                d.line([(x+2, y), (x+48, y-18)], fill=(96, 97, 86), width=2)
        if shop:
            # Ceiling coves, vertical reveals, a rear display and foreground counter.
            for k in range(5):
                x = k*42+3
                d.rectangle((x,40,x+32,139), fill=(103+k*4, 89+k*4, 70+k*4))
                d.rectangle((x+3,50,x+29,119), fill=(88,75,64))
                for y in (65, 89, 111):
                    d.line((x+4,y,x+29,y), fill=(204,180,135), width=2)
                    n.line((x+4,y,x+29,y), fill=(105,76,47), width=2)
            d.polygon([(0,144),(115,127),(191,135),(191,157),(0,174)], fill=(119,107,90))
            d.line((0,143,116,126,191,135), fill=(177,158,131), width=2)
            n.rectangle((0,30,191,34),fill=(144,111,73))
            if i == 4:
                # The flagship's open showroom differs from the smaller shop bays.
                d.rectangle((1,37,190,156),fill=(130,119,102))
                d.rectangle((11,53,179,110),fill=(159,151,132))
                for x in (29,97,159):
                    d.ellipse((x-13,62,x+10,82),fill=(136,127,107))
                    d.line((x,85,x,103),fill=(115,106,91),width=3)
                d.polygon([(3,128),(62,116),(126,124),(71,141)],fill=(189,171,140))
                d.line((14,128,14,152),fill=(81,75,64),width=4)
                d.line((101,130,101,149),fill=(81,75,64),width=4)
                n.rectangle((8,52,181,109),fill=(75,58,39))
        elif i == 1:
            n.rectangle((3, 3, 188, 188), fill=(68, 55, 38))
        frame = (75,62,47) if i in (2,4) else (48,48,44)
        d.rectangle((1,1,CELL-2,CELL-2), outline=frame, width=5)
        for x in ([63,128] if shop or i == 2 else [94]):
            d.rectangle((x-1,0,x+2,CELL-1), fill=frame)
            n.rectangle((x-1,0,x+2,CELL-1), fill=0)
        d.rectangle((0,45,CELL,48), fill=frame)
        n.rectangle((0,45,CELL,48), fill=0)
        n.rectangle((0,0,CELL-1,CELL-1), outline=0, width=5)
        pos = ((i % 3)*CELL, (i//3)*CELL)
        atlas.paste(im, pos)
        night.paste(lit, pos)
    mesh.material("street glazing", metal=.14, rough=.32, texture=png(atlas),
                  emissive="#ffdfb8", emissive_texture=png(night))

    # Original billboard art, split across mapped corner facets to form one
    # uninterrupted curved display. Individual campaigns change frequently.
    for name, colours in (("corner landscape", ((89,149,144),(68,105,91),(53,79,78))),
                          ("mall display", ((133,65,76),(67,54,73),(42,49,63)))):
        poster=Image.new("RGB",(448,384),(190,204,192) if name=="corner landscape" else (52,42,51))
        art=ImageDraw.Draw(poster)
        for layer,col in enumerate(colours):
            curve=[(x,round(107+layer*64+48*math.sin(x/69+.83*layer)+
                            22*math.cos(x/40+2.8*layer))) for x in range(0,452,4)]
            art.polygon([*curve,(448,384),(0,384)],fill=col)
        art.line([(42,338),(138,338)],fill=(238,231,208),width=3)
        art.line([(42,349),(102,349)],fill=(227,223,200),width=2)
        encoded=png(poster)
        mesh.material(name,rough=.38,texture=encoded,emissive="#929080",emissive_texture=encoded)



def palette(mesh):
    finishes = {"ivory":"#d9d0bc", "limestone":"#b9ad96", "granite":"#a7a69e",
                "umber":"#9f7865", "sand":"#b5a693", "brick trim":"#a46853",
                "shadow":"#554e47", "steel":"#656766", "roof":"#77746a", "slate":"#655e55",
                "copper":"#85705a", "atrium glass":"#899c9c", "display":"#41494c"}
    for key, value in finishes.items():
        mesh.material(key, value, metal=.16 if key in ("steel","copper","atrium glass") else 0,
                      rough=.34 if key=="atrium glass" else .81)
    images(mesh)


def inset(points, distance):
    return exterior(Polygon(points).buffer(-distance, join_style=2))


def exterior(polygon):
    return list(orient(polygon, sign=-1).exterior.coords)[:-1]


def fronts(ring):
    return [Elevation(a, b) for a,b in zip(ring, ring[1:]+ring[:1])]


def body(mesh, ring, lo, hi, mat):
    mesh.walls(mat, ring, lo, hi)
    mesh.cap("roof", ring, hi)
    mesh.site["walls"].append([round(lo,2),round(hi,2),
                               [[round(x,3),round(z,3)] for x,z in ring], []])


def strip(mesh, f, mat, y, h, depth=.2):
    f.trim(mesh, mat, 0, f.length, y, y+h, .005, depth)


def panel(mesh, f, x, y, w, h, variant, depth=.07):
    col, row = variant % 3, variant // 3
    l, r, t, b = (col+.015)/3, (col+.985)/3, (row+.015)/2, (row+.985)/2
    f.face(mesh, "street glazing", x-w/2, x+w/2, y, y+h, depth,
           [(l,b),(r,b),(r,t),(l,t)])


def bays(f, spacing):
    count = max(1,round(f.length/spacing))
    step = f.length/count
    return [(step*(i+.5),step) for i in range(count)]


def brick(mesh, f, mat, hi):
    f.face(mesh,mat,0,f.length,0,hi,.012,[(0,0),(f.length/1.44,0),(f.length/1.44,hi/1.12),(0,hi/1.12)])


def fanlight(mesh, f, x, y, half, rise, frame):
    steps = 10
    for i in range(steps):
        a,b = i*math.pi/steps, (i+1)*math.pi/steps
        def pt(angle, factor, depth):
            return f.point(x+half*factor*math.cos(angle), y+rise*factor*math.sin(angle),depth)
        mesh.triangle("shadow", f.point(x,y,.084),pt(a,1,.084),pt(b,1,.084))
        if i % 2:
            mesh.triangle("copper", f.point(x,y,.09),pt(a-.022,1,.09),pt(a+.022,1,.09))
    arch(mesh,f,frame,x,y,half,.12,.019,.23,rise=rise,pieces=10)


def sign(mesh,f,label,x,y,w,h,bg=(55,49,43),fg=(221,212,190),d=.18):
    # English names here are confirmed occupants or building identity.
    name="lettering · "+label
    if name not in mesh.materials:
        im=Image.new("RGB",(512,80),bg)
        draw=ImageDraw.Draw(im)
        font=ImageFont.load_default(size=48)
        draw.text((256,40),label,font=font,fill=fg,anchor="mm")
        mesh.material(name,rough=.66,texture=png(im))
    f.face(mesh,name,x-w*.5,x+w*.5,y,y+h,d,UV)


def historic_houses(mesh, b, grey):
    ring=b["ring"]
    eave=12.45 if grey else 13.55
    body(mesh,ring,0,eave,"granite" if grey else "umber")
    front=fronts(ring)
    for k,f in enumerate(front):
        street = k <= (3 if grey else 2)
        brick(mesh,f,"blue brick" if grey else "red brick",eave-.11)
        for y,h,depth in ((3.73,.18,.30),(7.31,.12,.17),(10.69,.15,.25),(eave-.3,.28,.36)):
            strip(mesh,f,"ivory",y,h,depth)
        for j,(x,s) in enumerate(bays(f,4.1 if street else 5.0)):
            half=.34*s if street else .27*s
            if street:
                panel(mesh,f,x,.16,s*.77,3.05,3+j%2)
                f.trim(mesh,"limestone",x-half-.28,x-half-.02,.10,3.77,.02,.24)
                if grey:
                    fanlight(mesh,f,x,3.02,half,.40,"brick trim")
            else:
                panel(mesh,f,x,1.02,s*.49,1.76,0)
            for level,y in enumerate((4.33,8.26) if grey else (4.28,8.76)):
                height=2.47 if grey else (2.53 if level==0 else 3.03)
                panel(mesh,f,x,y,half*2,height,1 if (j+3*level+k)%9==1 else 0)
                f.trim(mesh,"ivory" if not grey else "brick trim",x-half-.12,x+half+.12,
                       y-.14,y+.01,.045,.25)
                if grey:
                    for jamb in (x-half-.16,x+half):
                        f.face(mesh,"brick trim",jamb,jamb+.16,y,y+height,.11)
                if grey or level==1:
                    fanlight(mesh,f,x,y+height,half,.30 if grey else .70,
                             "brick trim" if grey else "ivory")
                if grey and level==1 and street and j%3==1 and s>3.6:
                    f.trim(mesh,"shadow",x+half-.06,x+half+.57,y+.28,y+.88,.055,.41)
                    for slat in range(4):
                        f.face(mesh,"steel",x+half,x+half+.49,y+.34+.11*slat,y+.38+.11*slat,.414)
            if not grey and street:
                left=x-s*.5
                f.trim(mesh,"limestone",left+.10,left+.42,3.96,12.47,.03,.25)
                f.trim(mesh,"ivory",left+.02,left+.52,12.28,12.70,.03,.34)
        if grey and street and f.length>8:
            # Stepped masonry dormers with arched caps projecting through the slate roof.
            for x,p in bays(f,8.25):
                w=min(2.1,p*.27)
                f.trim(mesh,"brick trim",x-w,x+w,12.46,14.69,-.97,.13)
                f.trim(mesh,"ivory",x-w-.12,x+w+.12,14.54,14.77,-.50,.27)
                panel(mesh,f,x,12.74,1.74,1.67,2,.15)
                fanlight(mesh,f,x,14.40,1.02,.51,"ivory")
                # Dormer cheeks and the arched roof close the crown behind the stone coping.
                fanlight(mesh,f,x,14.68,w,.57,"ivory")
                arch(mesh,f,"ivory",x,14.68,w+.04,.17,-.95,.24,rise=.61,pieces=12)
                rim=[f.point(a,0,d)[::2] for a,d in ((x-w,-.95),(x+w,-.95),(x+w,.13),(x-w,.13))]
                mesh.site["walls"].append([12.45,15.36,[[round(px,3),round(pz,3)] for px,pz in rim],[]])
        if not grey and street:
            strip(mesh,f,"ivory",12.68,.80,.18)
            for x,s in bays(f,6.3):
                if f.length<8 or int(x//6.3)%2==0:
                    for rail in range(4):
                        at=x-.91+rail*.48
                        f.face(mesh,"shadow",at,at+.18,12.90,13.29,.184)
    if grey:
        inner=inset(ring,2.25)
        # Inset can change the number of vertices at concave corners. Build roof
        # courses from the exact polygon difference so the courtyard remains open.
        border=Polygon(ring).boundary
        points=np.asarray([*ring,*inner],dtype=np.float64)
        indices=mapbox_earcut.triangulate_float64(points,np.asarray([len(ring),len(points)],dtype=np.uint32))
        for ia,ib,ic in indices.reshape(-1,3):
            vertices=[(x,12.45+1.35*min(1,border.distance(Point(x,z))/2.22),z)
                      for x,z in points[[ia,ib,ic]]]
            mesh.triangle("slate",*vertices)
        mesh.cap("roof",inner,13.8)
        for i in range(1,6):
            rim=inset(ring,.45*i)
            mesh.site["walls"].append([round(12.45+.27*(i-1),2),round(12.45+.27*i,2),
                                       [[round(x,3),round(z,3)] for x,z in rim],[]])
        f=front[1]
        for y in (7.39,10.72):
            f.trim(mesh,"ivory",.08,f.length-.08,y,y+.24,.05,.63)
            for x,s in bays(f,.42):
                f.trim(mesh,"limestone",x-.07,x+.07,y+.19,y+.72,.43,.53)
            f.trim(mesh,"ivory",.08,f.length-.08,y+.68,y+.77,.42,.62)
    else:
        f=front[1]
        pediment(mesh,f,"ivory",f.length/2,13.30,min(2.7,f.length/2),.71,-.70,.24)


def jialing(mesh,b):
    # The restitution report explicitly specifies 8, 10 and 13 floors north to south.
    ring=b["ring"]; f=fronts(ring)[2]
    def south_part(start):
        quad=[f.point(s,0,d)[::2] for s,d in [(start,-60),(start,60),(85,60),(85,-60)]]
        return exterior(Polygon(ring).intersection(Polygon(quad)))
    def height(n): return 7.2+(n-2)*3.55+.55
    tiers=[(ring,0,8),(south_part(f.length*.43),8,10),(south_part(f.length*.75),10,13)]
    for outline,n0,n1 in tiers:
        low=0 if not n0 else height(n0)
        top=height(n1)
        body(mesh,outline,low,top,"sand")
        for side,face in enumerate(fronts(outline)):
            if face.length<2:continue
            if n0==0:
                face.face(mesh,"granite",0,face.length,0,7.21,.015)
                strip(mesh,face,"shadow",6.8,.31,.10)
            strip(mesh,face,"limestone",top-.46,.20,.14)
            for j,(x,s) in enumerate(bays(face,3.25)):
                if n0==0:
                    panel(mesh,face,x,.51,s*(.78 if side==1 else .56),5.89,5)
                for level in range(max(n0,2),n1):
                    y=7.2+(level-2)*3.55+.40
                    panel(mesh,face,x,y,s*.57,2.01,1 if (level*7+j*3+side)%13==2 else 0)
                    face.face(mesh,"limestone",x-.31*s,x+.31*s,y-.08,y+.02,.13)
                if j%3!=1:
                    axis=x-s*.5+.06
                    face.trim(mesh,"limestone",axis,axis+.18,max(low+.02,7.17),top+.23,.021,.18)
        if n0==0:
            fac=fronts(outline)[1]
            sign(mesh,fac,"ICBC",fac.length/2,3.37,4.4,.64,bg=(101,98,90),fg=(41,36,33),d=.16)


def hardware(mesh, b):
    ring=b["ring"]
    lower=23.8
    body(mesh,ring,0,lower,"umber")
    for k,f in enumerate(fronts(ring)):
        corner=k in range(4,8)
        if corner:
            f.face(mesh,"display",0,f.length,8.15,18.5,.075)
            for y in (8.12,18.45):
                strip(mesh,f,"copper",y,.11,.16)
        for j,(x,s) in enumerate(bays(f,4.7)):
            panel(mesh,f,x,.20,s*.76,4.18,4)
            f.trim(mesh,"limestone",x-.5*s,x-.5*s+.47,.03,5.26,.03,.30)
            if not corner:
                panel(mesh,f,x,6.31,s*.73,14.95,2)
                for y in (9.7,13.62,17.39):
                    f.face(mesh,"copper",x-s*.37,x+s*.37,y,y+.28,.125)
                f.trim(mesh,"umber",x-.49*s,x-.39*s,5.83,23.59,.03,.21)
        for y,h,d in ((4.77,.36,.28),(5.45,.22,.26),(22.65,.31,.17)):
            strip(mesh,f,"limestone" if y<6 else "umber",y,h,d)
        if corner:
            rise=1.55 if k in (5,6) else .78
            f.trim(mesh,"umber",0,f.length,lower,lower+rise,-.85,.02)
    fac=fronts(ring)[5]
    sign(mesh,fac,"HUAWEI",fac.length/2,19.35,fac.length*.94,1.27)
    sign(mesh,fronts(ring)[3],"HUAWEI",10,4.14,5.0,.66)
    corners=fronts(ring)[4:8]
    total=sum(f.length for f in corners); distance=0
    for f in corners:
        lo,hi=distance/total,(distance+f.length)/total
        f.face(mesh,"corner landscape",0,f.length,8.20,18.44,.10,[(lo,1),(hi,1),(hi,0),(lo,0)])
        distance+=f.length
    sub=inset(ring,5.75)
    for lo,hi,o in ((lower,27.83,sub),(27.83,32.4,inset(sub,3.38))):
        body(mesh,o,lo,hi,"umber")
        for f in fronts(o):
            for j,(x,s) in enumerate(bays(f,3.74)):
                panel(mesh,f,x,lo+.40,s*.62,2.63,2)
            strip(mesh,f,"limestone",hi-.34,.14,.16)


def mall(mesh,b):
    ring=b["ring"]
    main=34.3
    body(mesh,ring,0,main,"ivory")
    for k,f in enumerate(fronts(ring)):
        corner=k in (1,2,5,6)
        for j,(x,s) in enumerate(bays(f,5.05)):
            if not corner:
                panel(mesh,f,x,.28,s*.79,5.0,4)
                for row in range(1,6):
                    panel(mesh,f,x,5.2+row*4.48,s*.69,3.43,5)
                    if row<5:
                        f.face(mesh,"limestone",x-s*.37,x+s*.37,8.72+row*4.48,9.02+row*4.48,.08)
                f.trim(mesh,"ivory",x-.49*s,x-.34*s,5.35,32.50,.03,.37)
        if corner:
            wid=f.length*.71
            panel(mesh,f,f.length/2,.25,wid,5.64,4)
            fanlight(mesh,f,f.length/2,5.80,wid*.50,2.18,"limestone")
            # One poster over each chamfer, aligned even when the map bisects it.
            sides=fronts(ring)
            start=1 if k<=2 else 5
            pair=sides[start:start+2]; length=sum(side.length for side in pair)
            lo=(0 if k==start else pair[0].length)/length
            hi=lo+f.length/length
            f.face(mesh,"mall display",0,f.length,12.3,29.61,.09,[(lo,1),(hi,1),(hi,0),(lo,0)])
        strip(mesh,f,"limestone",7.75,.28,.26)
        strip(mesh,f,"limestone",32.2,.31,.36)
        strip(mesh,f,"ivory",33.70,.58,.44)
    fac=fronts(ring)[4]
    sign(mesh,fac,"NEW ONE",fac.length*.60,6.2,10.5,1.0,bg=(107,98,82),fg=(247,241,221))
    # Mapped complex with a retractable glass central atrium; the central seam,
    # curved paired leaves and orthogonal framing are visible from above.
    f=fronts(ring)[9]
    poly=Polygon(ring)
    c=poly.centroid
    half_l, half_w=32.5,17.5
    def p(u,v):
        x=c.x+f.dx*u-f.dz*v; z=c.y+f.dz*u+f.dx*v
        return x,main+.12+5.30*(1-(v/half_w)**2),z
    for j in range(10):
        left=-half_l+j*2*half_l/10; right=left+2*half_l/10
        for t in range(8):
            a=-half_w+t*half_w/4; b=a+half_w/4
            mesh.quad("atrium glass",p(left,a),p(right,a),p(right,b),p(left,b))
            def above(u,v):
                x,y,z=p(u,v);return x,y+.077,z
            mesh.quad("steel",above(left,a),above(left+.15,a),above(left+.15,b),above(left,b))
            mesh.quad("steel",above(left,a),above(right,a),above(right,a+.11),above(left,a+.11))
            if j in (0,9):
                u=left if j==0 else right
                x,h,z=p(u,a); xx,hh,zz=p(u,b)
                mesh.quad("atrium glass",(x,main,z),(xx,main,zz),(xx,hh,zz),(x,h,z))
    # Record narrow roof bands so landing queries follow the barrel vault.
    for i in range(32):
        a=-half_w+i*half_w/16; b=a+half_w/16
        strip_ring=[p(u,v)[::2] for u,v in ((-half_l,a),(half_l,a),(half_l,b),(-half_l,b))]
        h=p(0,(a+b)/2)[1]
        mesh.site["walls"].append([main,round(h,2),[[round(x,3),round(z,3)] for x,z in strip_ring],[]])
    # Verify the roof insert and its supports never spill over any public street.
    assert all(poly.contains(Point(p(u,v)[::2])) for u in (-half_l,half_l) for v in (-half_w,half_w))


def build(mesh,site):
    palette(mesh)
    site["walls"]=[]
    for b in site["buildings"]:
        if b["id"]=="w378107150": hardware(mesh,b)
        elif b["id"]=="w378107236": mall(mesh,b)
        elif b["id"]=="w1196704492": jialing(mesh,b)
        else: historic_houses(mesh,b,b["id"]=="w380339993")


if __name__=="__main__":
    site=json.loads(SITE.read_text())
    mesh=ResidentialMesh(site)
    build(mesh,site)
    mesh.write(SITE.with_suffix(".glb"))
    subprocess.run(["node",str(ROOT/"tools/compress_circuit_models.mjs"),str(SITE.with_suffix(".glb"))],check=True)
    SITE.write_text(json.dumps(site,ensure_ascii=False,indent=2)+"\n")
