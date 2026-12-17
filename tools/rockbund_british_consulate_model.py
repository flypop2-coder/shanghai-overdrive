"""The former British Consulate and Consul's residence at 33 Zhongshan East 1st Road.

The drawing references and measured horizontal frames are in the accompanying JSON.
Generate with python tools/build_pudong_residences.py --only rockbund-british-consulate.
Then run node tools/compress_circuit_models.mjs "$PWD/dist/assets/shanghai/huangpu/rockbund-british-consulate.glb".
"""
from io import BytesIO
from math import cos, hypot, pi, sin
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw, ImageFont

from suzhou_rowing_club_model import Frame, masonry


def png(image):
    data = BytesIO()
    image.save(data, "PNG", optimize=True)
    return data.getvalue()


def dressed_render():
    """Lime-render horizontal rustication with staggered faint block joints."""
    rng = Random(811)
    image = Image.new("RGB", (256, 256))
    painter = ImageDraw.Draw(image)
    for j in range(8):
        start = j * 32
        for k in range(-1, 4):
            x = k * 96 + j % 2 * 48
            tone = rng.choice([-3, -2, -1, 0, 1, 2, 3])
            painter.rectangle((x, start, x + 95, start + 31),
                              fill=tuple(c + tone for c in (202, 189, 171)))
            painter.line((x, start, x, start + 31), fill=(181, 169, 152))
        painter.rectangle((0, start, 255, start+2), fill=(126, 116, 104))
        painter.line((0, start + 3, 255, start + 3), fill=(228, 216, 196))
    return png(image)


def roof_covering(gray):
    """Continuous courses of overlapping Chinese pan-and-cover tile, in sRGB."""
    rng = Random(427 if gray else 287)
    im = Image.new("RGB", (256, 256))
    p = ImageDraw.Draw(im)
    base = (102, 103, 99) if gray else (100, 89, 77)
    count = 16 if gray else 12
    for col in range(count):
        left = round(col * 256 / count)
        right = round((col + 1) * 256 / count)
        for row in range(-1, 17):
            top = row * 16 + (col % 2) * 5
            shade = rng.randint(-7, 7)
            for x in range(left, right):
                t = (x - left) / (right - left)
                curve = round(13 * cos(t * 2 * pi) - 5 * sin(t * 2 * pi))
                color = tuple(c + shade + curve for c in base)
                p.line((x, top, x, top + 15), fill=color)
                p.point((x, top + 15), fill=tuple(c - 13 for c in color))
    return png(im)


def sash_image(warm=False, doors=False):
    """A joinery/diffuse atlas in front of the actual geometric reveals."""
    w, h = 96, 168
    im = Image.new("RGB", (w, h))
    p = ImageDraw.Draw(im)
    frame = (96, 79, 62) if doors else (70, 61, 53)
    for y in range(h):
        for x in range(w):
            if warm:
                v = (x / w) * 9 - 9 * y / h
                b = (116, 103, 85)
            else:
                reflection=12*sin(x/22+y/38)+5*sin(x/7-y/23)
                v = max(0, 23 - 31 * y / h) + reflection
                b = (92, 102, 109)
            im.putpixel((x, y), tuple(round(c + v) for c in b))
    p.rectangle((0, 0, w - 1, h - 1), outline=frame, width=4)
    for x in (24, 48, 72):
        a = 2 if x == 48 else 1
        p.rectangle((x - a, 2, x + a, h - 2), fill=frame)
    for y in (28, 55, 87, 119, 145):
        p.line((0, y, w, y), fill=frame, width=4 if y == 55 else 2)
    if doors:
        for left in (3, 49):
            p.rectangle((left, 119, left + 43, 164), fill=(104, 87, 66))
            p.rectangle((left + 4, 125, left + 38, 157), outline=(136, 117, 89), width=2)
            p.rectangle((left + 7, 128, left + 35, 154), outline=(77, 67, 54))
    return png(im)


def palette(mesh):
    def mat(key, value, **kwargs):
        return mesh.material(key, value, **kwargs)

    with Image.open(Path(__file__).parent / "surveys/rockbund-consulate-joinery.jpg") as image:
        joinery = mesh.material("Office • photographed sash / hardwood blinds • ScareCriterion12",
                                texture=png(image), rough=.66, metal=.04)
    mesh.materials[joinery]["extras"] = {"credit": mesh.site["photoJoinery"]}
    panel=Image.new("RGB",(320,320),(172,165,151))
    pen=ImageDraw.Draw(panel)
    for text,y,size in [("PATEK PHILIPPE",139,32),("GENEVE",177,19)]:
        pen.text((160,y),text,anchor="mt",font=ImageFont.load_default(size=size),fill=(102,82,49))
    pen.line((47,209,273,209),fill=(110,94,68),width=2)
    return {
        "joinery": joinery,
        "plaque": mesh.material("Residence • Maison lettering in the east loggia", texture=png(panel), rough=.76),
        "render": mesh.material("Office • lime render and ruled ashlar", texture=dressed_render(), rough=.9),
        "bricks": mesh.material("Residence • warm grey running bond", texture=masonry((144,139,127),(177,166,148),57), rough=.93),
        "red": mesh.material("Residence • red brick voussoirs", texture=masonry((163,102,72),(169,134,109),81), rough=.89),
        "edge": mat("Carved limestone, window hoods and stair kerbs", "#cdbfa8", rough=.88),
        "shadow": mat("Recesses and stone undercut", "#a99b88", rough=.90),
        "plinth": mesh.material("Plinth • finely coursed granite", texture=masonry((157,151,137),(140,134,120),30), rough=.91),
        "paving": mesh.material("Veranda • weathered grey stone flags", texture=masonry((159,151,137),(126,120,110),3), rough=.91),
        "slate": mesh.material("Offices • butterfly pantile", texture=roof_covering(True), rough=.85),
        "brown_tile": mesh.material("Residence • brown tiled roof", texture=roof_covering(False), rough=.86),
        "rim": mat("Ridge, flashing, roof troughs and downpipes", "#69665e", rough=.72, metal=.16),
        "wood": mat("Painted teak sash / shutters", "#504b42", rough=.70),
        "glass": mesh.material("Historic shaded window panes", texture=sash_image(), metal=.17, rough=.41),
        "warm": mesh.material("Interior rooms with lamp light", texture=sash_image(True), emissive="#30291f", rough=.48),
        "door": mesh.material("Glazed double leaf entry", texture=sash_image(True, True), emissive="#241e16", rough=.55),
        "sky": mat("North-light roof glazing", "#949f9c", rough=.36, metal=.20),
        "hedge": mat("Clipped garden hedge", "#5d7055", rough=.97),
        "lamp": mat("Door lantern • frosted amber", "#dfc8a0", emissive="#bd9559", rough=.44)
    }


def wall(f, material, x0, x1, low, high, v=0):
    if x1 > x0 and high > low:
        f.wall(material, x0, x1, low, high, v)


def horizontal(f, material, a, b, back, front, y, scale=2.4):
    pts = [(a,y,back),(a,y,front),(b,y,front),(b,y,back)]
    f.quad(material, *pts, uv=[(u/scale,v/scale) for u,_,v in pts])


def block(f, mat, a, b, back, front, low, high):
    """An actual balustrade sill, pier or moulding. Keep the wall finish at a metric repeat."""
    if "baseColorTexture" not in f.m.materials[mat]["pbrMetallicRoughness"]:
        f.box(mat, a, b, back, front, low, high)
        return
    wall(f, mat, a, b, low, high, front)
    rev = f.sub(0, back, (-1,0), (0,-1))
    wall(rev, mat, -b, -a, low, high)
    for side in (a,b):
        end = f.sub(side, front, (0,-1), (1 if side == b else -1,0))
        wall(end, mat, 0, front-back, low, high)
    horizontal(f, mat, a, b, back, front, high)


def turning(f, mat, x, v, profile, sides=6):
    angles = [2*pi*i/sides+pi/sides for i in range(sides)]
    for (y0,r0),(y1,r1) in zip(profile,profile[1:]):
        for i,t in enumerate(angles):
            s=angles[(i+1)%sides]
            f.quad(mat, (x+r0*cos(t),y0,v+r0*sin(t)),(x+r1*cos(t),y1,v+r1*sin(t)),
                   (x+r1*cos(s),y1,v+r1*sin(s)),(x+r0*cos(s),y0,v+r0*sin(s)))


def balustrade(f, m, a, b, v, low, height=.77, radius=.105, spacing=.38):
    if b <= a:
        return
    block(f,m["edge"],a,b,v-.13,v+.13,low,low+.115)
    block(f,m["edge"],a-.035,b+.035,v-.147,v+.147,low+height-.12,low+height)
    count=max(2,round((b-a)/spacing))
    profile=[(low+.11,radius*.85),(low+height*.33,radius*.60),
             (low+height*.56,radius*1.16),(low+height-.12,radius*.57)]
    for i in range(count):
        turning(f,m["edge"],a+(i+.5)*(b-a)/count,v,profile,4 if radius < .09 else 5)


def opening(f,m,body,a,b,y0,y1,x,width,sill,spring,rise,depth=.19,style="window",
            frame=None,stone=True,light=False,photo=None):
    """A panel with a real hole, jamb and intrados. No wall closes an open loggia."""
    x0,x1=x-width/2,x+width/2
    wall(f,body,a,x0,y0,y1)
    wall(f,body,x1,b,y0,y1)
    wall(f,body,x0,x1,y0,sill)
    casing = frame or m["edge"]
    n = 14 if rise >= .8 else 10 if rise >= .4 else 6 if rise else 1
    arc = [(x + width*.5*cos(pi*i/n), spring+rise*sin(pi*i/n)) for i in range(n+1)]
    if not rise: arc=[(x1,spring),(x0,spring)]
    textured = "baseColorTexture" in f.m.materials[body]["pbrMetallicRoughness"]
    for (u,v),(s,t) in zip(arc,arc[1:]):
        pts=[(u,v,0),(s,t,0),(s,y1,0),(u,y1,0)]
        f.quad(body,*pts,uv=[(i/2.4,h/2.4) for i,h,_ in pts] if textured else None)
        f.quad(m["shadow"],(s,t,0),(u,v,0),(u,v,-depth),(s,t,-depth))
    for edge in (x0,x1):
        f.quad(m["shadow"],(edge,sill,0),(edge,spring,0),(edge,spring,-depth),(edge,sill,-depth))
    if stone:
        if rise:
            for i in range(n):
                t0,t1=pi*i/n,pi*(i+1)/n
                def point(t,rad,h,projection):
                    return (x+rad*cos(t),spring+h*sin(t),projection)
                wedge = [(point(t0,width/2,rise,.035)),(point(t1,width/2,rise,.035)),
                         point(t1,width/2+.14,rise+.17,.088),point(t0,width/2+.14,rise+.17,.088)]
                f.quad(casing,*wedge,uv=[(0,0),(.2,0),(.2,.16),(0,.16)] if "baseColorTexture" in f.m.materials[casing]["pbrMetallicRoughness"] else None)
            if frame != m["red"]:
                f.quad(casing,(x-.105,spring+rise-.055,.10),(x+.105,spring+rise-.055,.10),
                       (x+.16,spring+rise+.24,.12),(x-.16,spring+rise+.24,.12))
        else:
            block(f,casing,x0-.12,x1+.12,-.015,.14,spring,spring+.14)
        if style != "open":
            for e in (x0,x1):
                block(f,casing,e-.047,e+.047,-.045,.085,sill,spring)
    if style == "open":
        return
    if not rise or style != "door":
        block(f,m["edge"],x0-.13,x1+.13,-depth,.18,sill-.10,sill+.018)
    glass=m["door"] if style=="door" else m["warm"] if light else m["glass"]
    u0,u1=0,1
    if photo is not None:
        glass=m["joinery"]
        u0,u1=(photo*128+1.5)/384,((photo+1)*128-1.5)/384
    f.quad(glass,(x0,sill,-depth),(x0,spring,-depth),(x1,spring,-depth),(x1,sill,-depth),
           uv=[(u0,1),(u0,0),(u1,0),(u1,1)])
    if rise:
        fanlight = glass if photo is None else m["joinery"]
        for i,(s,t) in enumerate(arc[1:]):
            u,v=arc[i]
            tu=lambda z: (2*128+9+(z-x0)/width*39)/384 if photo is not None else (z-x0)/width
            tv=lambda z: .89-(z-spring)/rise*.27 if photo is not None else 1-(z-spring)/rise
            f.m.triangle(fanlight,f.p(x,spring,-depth),f.p(u,v,-depth),f.p(s,t,-depth),
                         uv=[(tu(x),tv(spring)),(tu(u),tv(v)),(tu(s),tv(t))])
        block(f,m["wood"],x0,x1,-depth,-depth+.04,spring-.048,spring+.04)
        if width>1.4 and rise>.45 and photo is None:
            for k in (1,2,3):
                t=k*pi/4
                f.rod(m["wood"],(x,spring,-depth+.03),(x+width*.5*cos(t),spring+rise*sin(t),-depth+.03),.038)
    if photo is None:
        block(f,m["wood"],x-.025,x+.025,-depth,-depth+.044,sill,spring)


def belt(f,m,a,b,y,front=0):
    block(f,m["shadow"],a,b,front-.012,front+.16,y-.19,y-.11)
    block(f,m["edge"],a-.04,b+.04,front-.025,front+.24,y-.11,y+.043)


def cornice(f,m,a,b,y):
    for h0,h1,out,mat in [(-.46,-.34,.12,"shadow"),(-.34,-.20,.24,"edge"),(-.20,-.12,.33,"shadow"),(-.12,0,.41,"edge"),(0,.075,.45,"rim")]:
        block(f,m[mat],a-out*.78,b+out*.78,-.02,out,y+h0,y+h1)
    step=.51
    for i in range(int((b-a)/step)):
        x=a+(i+.5)*step
        f.quad(m["edge"],(x-.092,y-.485,.199),(x-.092,y-.343,.199),
               (x+.092,y-.343,.199),(x+.092,y-.485,.199))
        f.quad(m["shadow"],(x-.092,y-.485,.065),(x-.092,y-.485,.199),
               (x+.092,y-.485,.199),(x+.092,y-.485,.065))


def staircase(f,m,center,width,v0,top,n=6):
    run=.33
    for i in range(n):
        far=v0+(n-i)*run; near=far-run
        block(f,m["paving"],center-width/2,center+width/2,near,far,.03,top*(i+1)/n)
        block(f,m["edge"],center-width/2,center+width/2,far-.055,far,.02+top*(i+1)/n-.035,.023+top*(i+1)/n)
    for edge in [center-width/2-.12,center+width/2+.12]:
        f.rod(m["edge"],(edge,.29,v0+n*run),(edge,top+.27,v0),.24)


def half_hip(f,mat,edge,x0,x1,v0,v1,y,top):
    """Hipped roof of a single wing, with tile UVs following the fall on each slope."""
    width,length=x1-x0,v1-v0
    inset=min(width,length)*.47
    a,b,c,d=[(x,y,v) for x,v in [(x0,v0),(x1,v0),(x1,v1),(x0,v1)]]
    if width>=length:
        r=(x0+inset,top,(v0+v1)/2);s=(x1-inset,top,(v0+v1)/2)
        faces=[(a,b,s,r),(d,r,s,c),(a,r,d),(b,c,s)]
    else:
        r=((x0+x1)/2,top,v0+inset);s=((x0+x1)/2,top,v1-inset)
        faces=[(a,r,s,d),(b,c,s,r),(a,b,r),(d,s,c)]
    for face in faces:
        # At the short hips the base is not always the first pair of vertices.
        base=[p for p in face if p[1]==y];p0,p1=base[:2]
        length=hypot(p1[0]-p0[0],p1[2]-p0[2]);dx,dz=(p1[0]-p0[0])/length,(p1[2]-p0[2])/length
        uv=[((u*dx+v*dz)/2.2,((v-p0[2])*dx-(u-p0[0])*dz)/2.6) for u,_,v in face]
        if len(face)==4:f.quad(mat,*face,uv=uv)
        else:f.m.triangle(mat,*(f.p(*p) for p in face),uv=uv)
    for corner in [a,b,c,d]:
        near=min((r,s),key=lambda p:hypot(corner[0]-p[0],corner[2]-p[2]))
        f.rod(edge,corner,near,.14)
    f.rod(edge,r,s,.18)


def stack(f,m,x,v,low,high,w,mat):
    block(f,mat,x-w/2,x+w/2,v-.41,v+.41,low,high-.23)
    for y,ext,h in [(high-.43,.05,.09),(high-.25,.12,.10),(high-.14,.08,.14)]:
        block(f,m["edge"],x-w/2-ext,x+w/2+ext,v-.41-ext,v+.41+ext,y,y+h)
    block(f,m["rim"],x-w*.33,x+w*.33,v-.24,v+.24,high,high+.012)


def bays(a,b,n):
    width=(b-a)/n
    for i in range(n):
        left=a+i*width
        yield i,left,left+width,left+width/2


def office_wings(g,m,a,b,n,top=11.68,arches=True):
    """Four bays to each side of the five garden arches on the east elevation."""
    wall(g,m["plinth"],a,b,.02,1.02)
    for i,left,right,x in bays(a,b,n):
        w=min(1.5,(right-left)*.55)
        opening(g,m,m["render"],left,right,1.02,5.82,x,w,1.78,4.45,0,photo=0)
        opening(g,m,m["render"],left,right,5.82,top,x,w,6.64,9.11,.74 if arches else 0,photo=1)
        for h0,h1 in [(1.8,4.44),(6.66,9.1)]:
            for sign in (-1,1):
                u=x+sign*(w*.5+.028)
                v=u+sign*.195
                g.quad(m["joinery"],(u,h0,-.09),(u,h1,-.09),(v,h1,.13),(v,h0,.13),
                       uv=[(.70,.98),(.70,.02),(.812,.02),(.812,.98)])
        balustrade(g,m,x-w/2,x+w/2,.024,6.58,.59,.064,.235)
        # Keystone and cornice over the square-headed lower sash.
        g.quad(m["edge"],(x-.085,4.41,.11),(x+.085,4.41,.11),
               (x+.16,4.75,.12),(x-.16,4.75,.12))
        for j in (-2,-1,1,2):
            x1=x+j*w*.205
            x2=x+j*w*.315
            g.quad(m["shadow"],(x1,4.59,.025),(x1+.017,4.59,.025),
                   (x2+.017,4.99,.025),(x2,4.99,.025))
        if i%2==0:
            block(g,m["rim"],x-.17,x+.17,.015,.032,.54,.72)
    belt(g,m,a,b,5.79)
    cornice(g,m,a,b,top)


def office_loggia(g,m,a,b,top=11.68,bridge_bay=None):
    base,landing=1.11,5.83
    width=(b-a)/5
    back=g.sub(0,-2.22,(1,0),(0,1))
    wall(g,m["plinth"],a,b,.02,base)
    horizontal(g,m["paving"],a,b,-2.24,0,base)
    horizontal(g,m["paving"],a,b,-2.24,.08,landing)
    horizontal(g,m["edge"],a,b,-2.24,0,landing-.22)
    for i,left,right,x in bays(a,b,5):
        opening(g,m,m["render"],left,right,base,landing,x,width*.76,base,3.46,1.06,.41,"open",stone=True)
        opening(back,m,m["render"],left,right,base,landing,x,1.74,base+.01,3.64,.32,.16,"door",photo=1)
        landing_exit = i==bridge_bay
        opening(g,m,m["render"],left,right,landing,top,x,width*.67,landing if landing_exit else 6.58,9.45,0,.30,"open")
        upper=g.sub(0,-.94,(1,0),(0,1))
        opening(upper,m,m["render"],left,right,landing,top,x,1.52,landing if landing_exit else 6.34,9.52,0,photo=1)
        if not landing_exit:
            balustrade(g,m,x-width*.345,x+width*.345,-.025,6.35,.75,.073,.27)
        for u in [x-.98,x+.98]:
            block(g,m["edge"],u-.07,u+.07,-.05,.10,6.30,9.63)
        block(g,m["edge"],x-1.05,x+1.05,-.035,.18,9.54,9.72)
    belt(g,m,a,b,5.81)
    cornice(g,m,a,b,top)


def office_roof(f,m):
    # Each hip, the separate western flat court roof and the central roof light
    # are visible from the Garden Bridge and from the X2. The 1922 replacement
    # proposal was never built and is not used here.
    horizontal(f,m["paving"],-21.24,21.24,-44.6,-.22,10.66)
    wall(f.sub(0,-20,(-1,0),(0,-1)),m["render"],-21.15,21.15,10.64,11.72)
    half_hip(f,m["slate"],m["rim"],-21.61,21.61,-20.0,.40,11.72,14.10)
    for sign in (-1,1):
        side=sorted([sign*11.4,sign*21.58])
        half_hip(f,m["slate"],m["rim"],*side,-32.2,-10.20,11.67,13.50)
    horizontal(f,m["paving"],-21.3,21.3,-44.6,-20.0,10.74)
    # Roof-terrace parapets flank the smaller transverse hip on the west side.
    for left,right in [(-21.35,-10.40),(10.40,21.35)]:
        for v in [-44.5,-32.4]:
            block(f,m["edge"],left,right,v-.11,v+.11,10.73,11.25)
        for u in [left,right]:
            block(f,m["edge"],u-.10,u+.10,-44.5,-32.4,10.73,11.25)
    half_hip(f,m["slate"],m["rim"],-13.8,13.8,-44.5,-31.3,11.49,13.04)
    # Across the old inner light well is the restored barrel light.
    x0,x1,v0,v1=-7.1,7.1,-30.25,-23.65
    block(f,m["edge"],x0-.20,x1+.20,v0-.18,v1+.18,10.70,11.34)
    for j in range(6):
        a,b=j*pi/6,(j+1)*pi/6
        def pt(x,t):
            return (x,11.35+1.31*sin(t),(v0+v1)/2+(v1-v0)/2*cos(t))
        f.quad(m["sky"],pt(x0,a),pt(x0,b),pt(x1,b),pt(x1,a))
        for i in range(9):
            u=x0+(x1-x0)*i/8
            f.rod(m["rim"],pt(u,a),pt(u,b),.045)
    for u,w,high in [(-15.35,1.60,14.75),(-6.25,.69,14.61),(6.35,.72,14.60),(15.22,1.57,14.76)]:
        stack(f,m,u,-9.8,13.10,high,w,m["render"])
    for u,v,w in [(-15.9,-31.0,.93),(-7.0,-32.6,.85),(7.2,-31.4,.83),(15.9,-30.8,1.04)]:
        stack(f,m,u,v,10.70,14.02,w,m["render"])


def office(f,m):
    lim,inner=21.17,7.27
    office_wings(f,m,-lim,-inner,4)
    office_wings(f,m,inner,lim,4)
    middle=f.sub(0,-.80,(1,0),(0,1))
    office_loggia(middle,m,-inner,inner)
    for sign in (-1,1):
        ret=f.sub(sign*inner,0,(0,-1),(-sign,0))
        wall(ret,m["render"],0,.81,1.04,11.57)
        wall(ret,m["plinth"],0,.81,.025,1.04)
        side=f.sub(sign*lim,0,(0,-1),(sign,0))
        office_wings(side,m,0,11.83,4)
        # Recessed north/south verandas, shoulders and western extension.
        office_loggia(side.sub(0,-.22,(1,0),(0,1)),m,11.83,30.08,11.50,1 if sign==-1 else None)
        office_wings(side,m,30.08,44.65,4,10.73,False)
        for v in [-.20,-11.7,-30.2,-44.4]:
            side.rod(m["rim"],(-v,.34,.12),(-v,11.12,.12),.085)
    # The western entrance is a separate columned elevation rather than a
    # mirrored garden elevation (UK National Archives WORK 55/18).
    west=f.sub(0,-44.62,(-1,0),(0,-1))
    inner_w=9.17
    for a,b in [(-lim,-inner_w),(inner_w,lim)]:
        wall(west,m["plinth"],a,b,.02,1.02)
        for i,left,right,x in bays(a,b,3):
            center=i==1
            opening(west,m,m["render"],left,right,1.02,5.82,x,1.80 if center else 1.25,
                    1.03 if center else 1.75,4.45,0,photo=2)
            opening(west,m,m["render"],left,right,5.82,11.51,x,1.78,6.64,9.71,0,photo=2 if center or i==0 else 1)
            block(west,m["edge"],x-1.17,x+1.17,.04,.29,9.83,10.02)
        belt(west,m,a,b,5.8)
        cornice(west,m,a,b,11.53)
        # The parapet is visible from the entrance drive above the eaves.
        for i,left,right,x in bays(a,b,3):
            balustrade(west,m,left+.16,right-.16,-.02,11.53,.65,.078,.31)
            block(west,m["edge"],left-.15,left+.15,-.16,.13,11.53,12.22)
    wall(west,m["plinth"],-inner_w,inner_w,.02,1.11)
    lower=west.sub(0,-.79,(1,0),(0,1))
    rear=west.sub(0,-1.93,(1,0),(0,1))
    for sign in (-1,1):
        return_wall=west.sub(sign*inner_w,0,(0,-1),(-sign,0))
        wall(return_wall,m["render"],0,.80,1.1,5.80)
        wall(return_wall,m["render"],0,1.95,5.8,11.52)
    for i,left,right,x in bays(-inner_w,inner_w,5):
        opening(lower,m,m["render"],left,right,1.11,5.80,x,1.63,1.12 if i==2 else 1.83,
                4.05,.49,.17,"door" if i==2 else "window",photo=1)
        opening(rear,m,m["render"],left,right,5.8,11.48,x,1.63,6.66,9.65,0,photo=1)
    horizontal(west,m["paving"],-inner_w,inner_w,-1.95,.24,5.80)
    horizontal(west,m["paving"],-inner_w,inner_w,-.81,.20,1.11)
    for i in range(1,5):
        u=-inner_w+i*2*inner_w/5
        turning(west,m["edge"],u,-.10,[(5.80,.25),(6.05,.26),(6.17,.19),(10.39,.145),(10.55,.25),(10.76,.27)],10)
    balustrade(west,m,-inner_w,inner_w,.10,5.79,.85,spacing=.40)
    wall(west,m["render"],-inner_w,inner_w,10.69,11.52)
    cornice(west,m,-inner_w,inner_w,11.52)
    for i,left,right,x in bays(-inner_w,inner_w,4):
        balustrade(west,m,left+.14,right-.14,-.03,11.52,.65,.078,.31)
        block(west,m["edge"],left-.15,left+.15,-.17,.14,11.52,12.22)
    belt(west,m,-inner_w,inner_w,5.79)
    for u in [-1.72,1.72]:
        for v in [.34,2.08]:
            turning(west,m["edge"],u,v,[(1.09,.23),(1.28,.25),(1.40,.18),(5.24,.15),(5.51,.26)],10)
    block(west,m["edge"],-2.16,2.16,-.81,2.46,5.51,5.80)
    for u in [-1.98,1.98]:
        block(west,m["edge"],u-.14,u+.14,2.14,2.41,5.80,6.64)
    balustrade(west,m,-1.84,1.84,2.27,5.80,.81)
    staircase(west,m,0,3.62,2.15,1.10)
    # The two flights run parallel into the east terrace, at either end of
    # its front balustrade. They are not a stair across the entire frontage.
    block(f,m["plinth"],-10.8,10.8,-1.01,2.70,.03,1.10)
    block(f,m["paving"],-10.86,10.86,-1.0,2.75,1.10,1.15)
    balustrade(f,m,-8.0,8.0,2.66,1.15,.74,spacing=.38)
    for u in (-9.52,9.52):
        staircase(f,m,u,2.53,2.70,1.15)
    # Low garden beds are on the lawn side of the building. The mapped park
    # already owns the lawn and the large trees.
    for sign in [-1,1]:
        a,b=sorted([sign*11.6,sign*20.3])
        block(f,m["plinth"],a,b,.36,1.40,.03,.18)
        block(f,m["hedge"],a+.04,b-.04,.40,1.35,.17,.65)
    office_roof(f,m)


def along_edge(f,a,b):
    du=b[0]-a[0];dv=b[1]-a[1]
    length=hypot(du,dv)
    return f.sub(*a,(du/length,dv/length),(dv/length,-du/length)),length


def residence_window(g,m,left,right,x,upper,light,arched=False):
    width=min(1.74,(right-left)*.60)
    low,high,sill,spring=(5.54,10.42,6.30,8.88) if upper else (.86,5.54,1.54,4.05)
    opening(g,m,m["bricks"],left,right,low,high,x,width,sill,spring,.60 if arched else .20,
            frame=m["red"] if not upper or arched else m["edge"],light=light)
    if upper and arched:
        balustrade(g,m,x-width/2,x+width/2,.03,6.19,.57,.064,.235)


def corinthian_column(f,m,x,v,low,high,r=.22):
    profile=[(low,r*1.37),(low+.13,r*1.30),(low+.24,r*1.06),(low+.41,r),
             (high-.55,r*.87),(high-.48,r*1.12),(high-.37,r*.98),(high-.13,r*1.47)]
    turning(f,m["edge"],x,v,profile,12)
    # A ring of paired cut acanthus leaf silhouettes under the abacus.
    for i in range(8):
        a=i*pi/4
        root=(x+r*cos(a),high-.48,v+r*sin(a))
        tip=(x+r*1.48*cos(a),high-.23,v+r*1.48*sin(a))
        lo=(x+r*1.18*cos(a-.28),high-.36,v+r*1.18*sin(a-.28))
        hi=(x+r*1.18*cos(a+.28),high-.36,v+r*1.18*sin(a+.28))
        f.tri(m["edge"],root,lo,tip);f.tri(m["shadow"],root,tip,hi)
    block(f,m["edge"],x-r*1.47,x+r*1.47,v-r*1.47,v+r*1.47,high-.15,high)


def brick_portico(g,m):
    # The restored southern entrance has two round brick arches under its low
    # tiled roof, and a carved round-headed stone doorway at the back.
    p = g.sub(0,2.42,(1,0),(0,1));w=3.07; spring=3.36; sill=.88
    for i,a,b,x in bays(-w,w,2):
        opening(p,m,m["red"],a,b,sill,5.06,x,2.36,sill,spring,1.15,.34,"open",frame=m["red"])
    for sign in (-1,1):
        side=g.sub(w*sign,0,(0,1),(sign,0))
        opening(side,m,m["red"],0,2.42,sill,5.06,1.22,1.67,sill,3.37,.86,.27,"open",frame=m["red"])
    for x in (-w+.26,0,w-.26):
        corinthian_column(p,m,x,.115,.90,spring+.025,.18)
    block(g,m["paving"],-w-.07,w+.07,-.04,2.58,.035,sill)
    block(p,m["edge"],-w-.11,w+.11,-2.43,.16,4.99,5.15)
    half_hip(g,m["brown_tile"],m["rim"],-w-.23,w+.23,-.12,2.64,5.15,5.75)
    staircase(g,m,0,5.27,2.58,sill,5)


RESIDENCE = [(-10.2,-25.5),(13.8,-26.2),(14.6,0),(3.4,.4),(1.7,3.3),
             (-6.2,3.2),(-8.2,-.2),(-14.6,0),(-15.1,-19.2),(-10.1,-19.3)]


def residence(f,m):
    upper=10.49
    # Join the recessed facades behind the bow and verandas. At a convex
    # corner, two parallel offsets end on different lines; the masonry
    # returns meet along the bisector, behind the line of the veranda piers.
    back_walls=[]
    for i,p in enumerate(RESIDENCE):
        a,b=RESIDENCE[i-1],RESIDENCE[(i+1)%len(RESIDENCE)]
        na=(- (p[1]-a[1]),p[0]-a[0]); nb=(- (b[1]-p[1]),b[0]-p[0])
        na=tuple(n/hypot(*na) for n in na); nb=tuple(n/hypot(*nb) for n in nb)
        depth=1.76/(1+na[0]*nb[0]+na[1]*nb[1])
        back_walls.append(f.xz(p[0]+(na[0]+nb[0])*depth,p[1]+(na[1]+nb[1])*depth))
    f.m.prism(m["shadow"],back_walls,.85,10.43)
    for idx,a in enumerate(RESIDENCE):
        b=RESIDENCE[(idx+1)%len(RESIDENCE)];g,length=along_edge(f,a,b)
        wall(g,m["plinth"],0,length,.02,.86)
        count=[5,7,3,1,2,1,2,5,1,2][idx]
        for i,left,right,x in bays(0,length,count):
            # On the surviving garden elevation the bevelled central bay and
            # the south return are supported on square stone piers below.
            if idx==1 and i==3:
                opening(g,m,m["bricks"],left,right,.86,5.54,x,2.22,.87,3.44,.94,.25,"door")
            elif idx in (2,3,4,5,6) or (idx==1 and i>1):
                aperture=(right-left)*.69
                opening(g,m,m["bricks"],left,right,.86,5.54,x,aperture,.86,4.39,
                        .30 if idx==4 and i==1 else 0,.38,"open")
                behind=g.sub(0,-1.53,(1,0),(0,1))
                if idx==2 and i==1:
                    wall(behind,m["bricks"],left,right,.86,5.54)
                    a0,a1=x-aperture*.5,x+aperture*.5
                    behind.quad(m["plaque"],(a0,1.01,.014),(a0,4.31,.014),(a1,4.31,.014),(a1,1.01,.014),
                                uv=[(0,1),(0,0),(1,0),(1,1)])
                else:
                    opening(behind,m,m["bricks"],left,right,.86,5.54,x,aperture*.75,.88,4.27,
                            .12,.15,"door",light=(i+idx)%4==0)
                horizontal(g,m["paving"],left,right,-1.56,0,.865)
                horizontal(g,m["edge"],left,right,-1.55,0,5.26)
            else:
                residence_window(g,m,left,right,x,False,(i+idx)%6==0)
            if idx==2:
                w=min((right-left)*.71,2.62)
                opening(g,m,m["bricks"],left,right,5.54,10.42,x,w,6.27,9.10,.85 if i==0 else .25,
                        frame=m["red"] if i==0 else m["edge"])
                balustrade(g,m,x-w/2,x+w/2,.03,5.85,.61,.069,.25)
                if i>0:
                    for end in (left,right):
                        if abs(end-length)>.05:
                            wall(g,m["red"],end,end+.20,5.92,8.89,.033)
            elif idx==1 and i==4:
                opening(g,m,m["bricks"],left,right,5.54,10.42,x,1.66,5.58,8.78,.36,.20,"door")
            else:
                residence_window(g,m,left,right,x,True,(idx*3+i)%9==0,arched=(idx in (1,6) and i==0))
        block(g,m["edge"],-.06,length+.06,-.01,.18,.83,.97)
        belt(g,m,0,length,5.55)
        wall(g,m["red"],0,length,5.76,5.83,.04)
        cornice(g,m,0,length,upper)
        wall(g,m["red"],0,length,9.92,10.04,.03)
        if idx in (0,1,2,6,7):
            # Alternating long and short sandstone quoins against the grey brick.
            for end in (0,length):
                for j in range(22):
                    y=.98+j*.415
                    span=.45 if j%2 else .31
                    lo,hi=(end,end+span) if end==0 else (end-span,end)
                    wall(g,m["edge"],lo,hi,y,y+.37,.063)
        if idx==1:
            portal=g.sub(length*.5,0,(1,0),(0,1))
            brick_portico(portal,m)
        if idx in (1,7):
            g.rod(m["rim"],(.30,.31,.102),(.30,10.35,.102),.087)

    # The southern and eastern wings have different hip ridges. A small,
    # faceted roof turns over the east bow instead of a square tower.
    half_hip(f,m["brown_tile"],m["rim"],-15.28,14.98,-19.56,.40,10.54,13.71)
    half_hip(f,m["brown_tile"],m["rim"],-10.59,14.38,-26.53,-11.27,10.52,13.61)
    apex=(-2.47,11.83,-.31)
    for i in [3,4,5]:
        a,b=RESIDENCE[i],RESIDENCE[i+1]
        A=(a[0],10.55,a[1]+.16);B=(b[0],10.55,b[1]+.16)
        f.m.triangle(m["brown_tile"],f.p(*A),f.p(*B),f.p(*apex),
                     uv=[(u/2.2,v/2.6) for u,_,v in [A,B,apex]])
        f.rod(m["rim"],A,apex,.125)
    for u,v in [(-9.25,-10.3),(6.5,-10.35),(-6.5,-21.0),(9.20,-20.85)]:
        stack(f,m,u,v,11.18,14.34,.90,m["bricks"])


def gallery(f_office,f_house,m):
    # The publicly documented raised link is visible in the Maison exterior.
    # The central bend under the existing tree canopy is interpolated.
    start=f_house.xz(14.315,-9.36)
    end=f_office.xz(-21.13,-17.305)
    elbow=(start[0]+(end[0]-start[0])*.54+1.0,
           start[1]+(end[1]-start[1])*.54)
    walls=[]
    for a,b in ((start,elbow),(elbow,end)):
        length=hypot(b[0]-a[0],b[1]-a[1])
        along=((b[0]-a[0])/length,(b[1]-a[1])/length)
        g=Frame(f_office.m,a,along,(along[1],-along[0]))
        half=1.12;level=5.63
        block(g,m["paving"],-.018,length+.018,-half,half,5.29,level)
        walls.append([5.29,level, [g.xz(x,y) for x,y in [(0,-half),(length,-half),(length,half),(0,half)]],[]])
        segments=max(2,round(length/3.2))
        for side in (-1,1):
            v=side*(half-.10)
            for i,left,right,x in bays(0,length,segments):
                balustrade(g,m,left+.13,right-.13,v,level,.78,.09,.36)
            for i in range(segments+1):
                x=length*i/segments
                block(g,m["red"],x-.15,x+.15,v-.16,v+.16,level,level+.80)
                block(g,m["edge"],x-.185,x+.185,v-.185,v+.185,level+.79,level+.86)
        for i in range(1,segments,2):
            x=length*i/segments
            for v in [-.83,.83]:
                turning(g,m["edge"],x,v,[(.12,.22),(.32,.24),(.48,.18),(4.97,.15),(5.27,.26)],8)
                walls.append([0,5.29,[g.xz(x+d,v+e) for d,e in [(-.18,-.18),(.18,-.18),(.18,.18),(-.18,.18)]],[]])
    return walls


def frames(mesh):
    office_frame=Frame(mesh,(-1098.45,-2041.70),(.383946266,.923355438),(.923355438,-.383946266))
    house_frame=Frame(mesh,(-1106.85,-2105.35),(.401358633,.915920983),(.915920983,-.401358633))
    return office_frame,house_frame


def build(mesh,site):
    m=palette(mesh)
    main,home=frames(mesh)
    office(main,m)
    residence(home,m)
    gallery(main,home,m)
