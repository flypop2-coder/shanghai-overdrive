"""People's Square Museum exterior, metres. The long south colonnade faces local +Z.
Footprints and survey references live beside the GLB. All material images are drawn here.
"""
from io import BytesIO
from math import cos, hypot, pi, sin
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

TAU = 2 * pi


def png(image):
    out = BytesIO()
    image.save(out, "PNG")
    return out.getvalue()


def cladding(drum=False, motif=False):
    """One repeat of jointed granite, with optional recessed bronze-vessel fret relief."""
    size = 256
    y, x = np.mgrid[:size, :size]
    rg = np.random.default_rng(420 if drum else 731)
    slab = rg.normal(0, 3.5 if drum else 2.2, (4, 4))
    tone = slab[y // 64, x // 64] + rg.normal(0, 2.3, (size, size))
    seam = (y % 64 == 0) | (x % 64 == 0)
    tone[seam] -= 33
    tone[(y % 64 == 1) | (x % 64 == 1)] += 8
    base = [194, 182, 172] if drum else [164, 147, 138]
    image = Image.fromarray(np.uint8(np.clip(np.array(base) + tone[:, :, None], 0, 255)))
    if motif:
        # Draw a continuous, bilaterally symmetric meander as relief shadows + highlights.
        pen = ImageDraw.Draw(image)
        for cell in range(2):
            for flip in (-1, 1):
                for points in [
                    [(2,8),(58,8),(58,17),(23,17),(23,34),(49,34),(49,25),(34,25)],
                    [(3,27),(13,27),(13,48),(54,48),(54,69),(32,69),(32,58),(45,58)],
                    [(4,52),(5,83),(18,94),(56,94),(56,116),(10,116),(10,104),(41,104)],
                    [(21,55),(21,78),(45,78)], [(60,124),(8,124)],
                ]:
                    line = [(cell*128+64+flip*i, j*2) for i,j in points]
                    pen.line([(i+1,j+1) for i,j in line], fill=(199,182,168), width=5)
                    pen.line(line,fill=(165,147,134) if drum else (139,120,111),width=3)
    return png(image)


def uplights():
    y,x=np.mgrid[0:128,0:256]
    depth=y/127
    offset=np.abs(x/255-.5)
    beam=np.exp(-((offset/(.10+.53*(1-depth)))**2))
    # Broad overlapping wash near the cornice, tighter and brighter at the fixture.
    strength=np.clip(.65+.29*beam*(.38+.62*depth)+.055*(1-depth),0,1)
    return png(Image.fromarray(np.uint8(strength[:,:,None]*np.array([253,222,171]))))


def glazing():
    y,x=np.mgrid[0:128,0:256]
    # Restrained bands of sky above the darker reflected plaza and recessed mullion shadows.
    t=.12+.75*(1-y/127)+.065*np.cos(x/256*2*pi)
    t+=.04*np.sin((x*1.3+y*.17)/18)
    img=np.array([28,42,40])+t[:,:,None]*np.array([60,76,77])
    im=Image.fromarray(np.uint8(img)); d=ImageDraw.Draw(im)
    for col in range(0,256,64):
        d.line((col,0,col,127),fill=(62,65,56),width=2)
        d.line((col+2,0,col+2,127),fill=(99,104,93),width=1)
    for row in (0,64):
        d.line((0,row,255,row),fill=(65,65,55),width=2)
    return png(im)


def signage(words, english, stone=False):
    im = Image.new("RGB", (640, 104), "#a79483" if stone else "#3c3934")
    d = ImageDraw.Draw(im)
    font_files = ("/System/Library/Fonts/Supplemental/Songti.ttc",
                  "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc",
                  "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc")
    fpath = next((p for p in font_files if Path(p).is_file()), None)
    if not fpath:
        raise RuntimeError("Install a CJK TrueType font listed in signage() to render the museum inscription.")
    f = ImageFont.truetype(fpath, 50)
    latin = ImageFont.truetype(fpath, 18)
    color = "#574234" if stone else "#d2c5a2"
    d.text((320,34)," ".join(words),anchor="mm",font=f,fill=color)
    d.text((320,81)," ".join(english),anchor="mm",font=latin,fill=color)
    return png(im.resize((512, 128), Image.Resampling.LANCZOS))


def rect(x0,z0,x1,z1):
    return [(x0,z0),(x1,z0),(x1,z1),(x0,z1)]


def circle(radius, n=112):
    return [(radius*cos(i*TAU/n), radius*sin(i*TAU/n)) for i in range(n)]


def rotate(x,z,angle):
    return x*cos(angle)+z*sin(angle), z*cos(angle)-x*sin(angle)


def build(mesh, site):
    ox,oz = site["origin"]
    k = hypot(.798,.603)
    c,s = .798/k,.603/k

    def pos(x,y,z):
        return (ox+c*x+s*z, y, oz-s*x+c*z)

    def worldring(ring):
        return [(ox+c*x+s*z,oz-s*x+c*z) for x,z in ring]

    def quad(m,pts,uv=None):
        mesh.quad(m,*(pos(*p) for p in pts),uv)

    def prism(m,ring,low,high):
        mesh.prism(m,worldring(ring),low,high)

    def box(m,x0,z0,x1,z1,lo,hi):
        prism(m,rect(x0,z0,x1,z1),lo,hi)

    def top(m,ring,height,holes=()):
        mesh.cap(m,worldring(ring),height,[worldring(h) for h in holes])

    def shell(m,ring,lo,hi,xscale=8,yscale=4,one_high=False):
        if not mesh.materials[m]["pbrMetallicRoughness"].get("baseColorTexture"):
            mesh.walls(m,worldring(ring),lo,hi)
            return
        u = 0
        for (x,z),(xx,zz) in zip(ring,ring[1:]+ring[:1]):
            v = u+hypot(xx-x,zz-z)/xscale
            t,b=(0,1) if one_high else (-hi/yscale,-lo/yscale)
            quad(m,[(x,lo,z),(x,hi,z),(xx,hi,zz),(xx,lo,zz)],[(u,b),(u,t),(v,t),(v,b)])
            u=v

    def clad(ring,lo,hi,material=None,cap=None):
        shell(stone if material is None else material,ring,lo,hi)
        top(stonecap if cap is None else cap,ring,hi)

    stone=mesh.material("细凿花岗岩方座","#ffffff",.02,.84,"#674324",cladding())
    drum=mesh.material("圆鼎通体浅暖石板","#ffffff",.02,.79,"#a87a4d",cladding(True))
    litdrum=mesh.material("圆鼎隐式泛光照明","#ffffff",.02,.79,"#e7ac68",cladding(True),uplights())
    litrelief=mesh.material("圆鼎四面青铜器纹花岗岩","#ffffff",.02,.80,"#e7ac68",cladding(True,True),uplights())
    relief=mesh.material("仿古青铜纹样石刻带","#ffffff",.02,.82,"#78502e",cladding(False,True))
    stonecap=mesh.material("花岗岩压顶和转角","#b8a697",.03,.78,"#624220")
    edge=mesh.material("倒角铜棕收边","#887766",.14,.61,"#4b3520")
    soffit=mesh.material("鼎内檐深色石底","#786d62",.05,.88)
    roof=mesh.material("屋面防水层和铅板","#686660",.07,.83)
    copper=mesh.material("十字屋面铜绿拼板","#768274",.23,.74)
    glass=mesh.material("中庭青绿色低反射玻璃","#3d5659",.43,.29,"#514530")
    tallglass=mesh.material("入口中庭层叠玻璃反射","#ffffff",.26,.34,"#796647",glazing(),uplights())
    frames=mesh.material("深铜窗棂","#635c4e",.29,.5)
    pale=mesh.material("石兽汉白玉","#d8d8c8",0,.78,"#493c26")
    paver=mesh.material("暖灰踏步石","#b2a295",.02,.86)
    pavement=mesh.material("广场切割石铺装","#d2c9c1",.02,.94,texture=cladding(True))
    shade=mesh.material("檐下深灰铜隔栅","#413d39",.08,.84)
    eye=mesh.material("石刻凹处包浆","#969385",.02,.84)
    water=mesh.material("东西两侧叠水池","#537571",.30,.25,"#494323")
    hedge=mesh.material("花坛黄杨及草坪","#526244",0,1)
    flowers=mesh.material("南广场时令花带","#914c41",0,.98)
    sign=mesh.material("北入口题名","#ffffff",.08,.75,"#806346",signage("上海博物馆","SHANGHAI MUSEUM",True))
    store=mesh.material("博物馆商店檐下铜字","#ffffff",.12,.68,"#695b41",signage("上海博物馆商店","SHANGHAI MUSEUM STORE"))

    def paving(x0,z0,x1,z1,y):
        pts=[(x0,y,z0),(x0,y,z1),(x1,y,z1),(x1,y,z0)]
        quad(pavement,pts,[(x/6,z/3.4) for x,_,z in pts])
    # The broad forecourt is original drawn jointed stone, with an inset darker border.
    box(edge,-65.75,45.14,65.75,56.55,.014,.025)
    paving(-65.55,45.17,65.55,56.35,.031)
    # Lower exhibition rooms. Both entrances have a recess, preserving the central axis.
    base=rect(-40.4,-39.8,40.4,41.8)
    clad(base,.05,1.1)
    for side in (-1,1):
        x0,x1=sorted([side*6.8,side*40.4])
        clad(rect(x0,-39.5,x1,40.5),1.1,5.3)
        x0,x1=sorted([side*8.3,side*37.6])
        clad(rect(x0,-36.3,x1,37.2),5.3,10.55)
        shell(relief,rect(x0-.04,-36.34,x1+.04,37.24),9.9,10.49,4.8,1,True)
        # Three inset, unglazed blind panels on each northern ground-floor wing.
        for j in range(3):
            mid=side*(12.5+10.4*j)
            box(edge,mid-4.45,-39.61,mid+4.45,-39.5,1.24,4.52)
            clad(rect(mid-4.29,-39.66,mid+4.29,-39.61),1.34,4.38)
        # A second, interrupted band of flush stone on the blind northern upper gallery.
        for j in range(6):
            mid=side*(10.6+4.7*j)
            box(edge,mid-1.29,-36.38,mid+1.29,-36.31,7.08,7.22)
            box(stonecap,mid-1.29,-36.38,mid+1.29,-36.31,8.24,8.35)
        # The east and west shop/lecture wings extend 25 m beyond the square base.
        a,b=sorted([side*39.7,side*65.5])
        clad(rect(a,12.3,b,40.6),.8,7.0)
        top(paver,rect(a+.55,12.85,b-.55,40.0),7.03)
        for z in (13.4,38.0):
            box(glass,a+1.1,z,b-1.1,z+1.55,7.03,7.18)
            for j in range(7):
                x=a+1.1+j*(b-a-2.2)/6
                box(frames,x-.045,z,x+.045,z+1.55,7.18,7.23)
        for j in range(1,4):
            x=a+j*(b-a)/4
            box(edge,x-.04,15.1,x+.04,37.8,7.03,7.07)
        box(edge,a+.7,26.7,b-.7,26.77,7.03,7.07)

    # Raised core, curtain glazing behind the openings, and slender supports below the overhang.
    body=rect(-27,-26.8,27,26.8)
    clad(body,5,16.4)
    for angle in (0,pi/2,pi,3*pi/2):
        def rpoint(x,y,z):
            xx,zz=rotate(x,z,angle)
            return (xx,y,zz)
        def rb(mat,x0,z0,x1,z1,lo,hi):
            prism(mat,[rotate(x,z,angle) for x,z in rect(x0,z0,x1,z1)],lo,hi)
        def rampanel(m,x0,x1,z,lo,hi):
            quad(m,[rpoint(x0,lo,z),rpoint(x1,lo,z),rpoint(x1,hi,z),rpoint(x0,hi,z)],
                 [(0,1),(1,1),(1,0),(0,0)])
        rampanel(tallglass,-8,8,27.05,1.12,16)
        for i in range(-4,5):
            rb(frames,2*i-.07,27.05,2*i+.07,27.16,1.1,16.05)
        for yy in (3.9,7.2,10.5,13.65):
            rb(frames,-8,27.05,8,27.16,yy,yy+.12)
        for side in (-1,1):
            x=side*8.7
            ring=[rotate(a,b,angle) for a,b in rect(x-.86,26.9,x+.86,34)]
            clad(ring,1.1,16.5)
            rb(edge,x-1.04,26.8,x+1.04,34.1,15.05,16.6)
            # Narrow end of the pier is carved, as seen from People's Square.
            sidept=[rpoint(x-.64,4.5,34.02),rpoint(x+.64,4.5,34.02),
                    rpoint(x+.64,14.85,34.02),rpoint(x-.64,14.85,34.02)]
            quad(relief,sidept,[(0,4),(1,4),(1,0),(0,0)])

    # The drum is a real overhanging annulus with a visible underside and inner parapet.
    # At its four datums the stone band carries a short area of low-contrast ornamental relief.
    n=120
    outer=circle(39.95,n)
    inner=circle(37.9,n)
    top(soffit,outer,15.48,[circle(24,n)])
    shell(litdrum,outer,15.48,22.85,8.35,4.3,True)
    shell(edge,circle(39.98,n),15.47,15.64)
    shell(drum,circle(39.98,n),22.85,23.33)
    top(stonecap,circle(39.98,n),23.33,[inner])
    shell(soffit,inner,22.86,23.34)
    top(roof,inner,22.87)
    for angle in (0,pi/2,pi,3*pi/2):
        radius=39.984
        for i in range(10):
            a=angle-.18+i*.036
            b=a+.036
            pts=[(radius*sin(a),16.75,radius*cos(a)),(radius*sin(b),16.75,radius*cos(b)),
                 (radius*sin(b),21.38,radius*cos(b)),(radius*sin(a),21.38,radius*cos(a))]
            t=(pi/2-angle)%TAU
            u=(t-(a-angle))*39.95/8.35
            v=(t-(b-angle))*39.95/8.35
            low=(22.85-16.75)/(22.85-15.48)
            high=(22.85-21.38)/(22.85-15.48)
            quad(litrelief,pts,[(u,low),(v,low),(v,high),(u,high)])

    # Four ears: solid radial depth, hollow centre, recessed concentric reveal, cut stone seams.
    def arch(angle):
        def arcpt(i,f,t,depth):
            a=pi*i/40
            x=8.0*f*cos(a)
            yy=21.7+7.8*t*sin(a)
            xx,zz=rotate(x,32.5+depth,angle)
            return (xx,yy,zz)
        profiles=[(1,1,-1.55),(1,1,1.55),(.90,.91,1.55),
                  (.88,.89,1.28),(.73,.73,1.28),(.68,.69,1.54),(.66,.67,1.54),
                  (.66,.67,-1.55),(1,1,-1.55)]
        mats=[stonecap,stonecap,edge,soffit,edge,stonecap,soffit,stonecap]
        for i in range(40):
            for (a,b,m) in zip(profiles,profiles[1:],mats):
                quad(m,[arcpt(i,*a),arcpt(i+1,*a),arcpt(i+1,*b),arcpt(i,*b)])
            if i%4==0 and i>0:
                quad(edge,[arcpt(i,.905,.915,1.557),arcpt(i+.085,.905,.915,1.557),
                           arcpt(i+.085,.999,.999,1.557),arcpt(i,.999,.999,1.557)])
    for j in range(4):
        arch(j*pi/2)

    # Green cross-shaped plant roof, rounded corners below it, central square well and glazed dome.
    rounded=[]
    for i,(cx,cz,angle) in enumerate(((15.8,15.8,0),(-15.8,15.8,pi/2),
                                        (-15.8,-15.8,pi),(15.8,-15.8,1.5*pi))):
        for j in range(8):
            a=angle+j*(pi/2)/7
            rounded.append((cx+7.3*cos(a),cz+7.3*sin(a)))
    clad(rounded,22.87,24.22)
    cross=[(-16.2,-23.4),(16.2,-23.4),(16.2,-16.2),(23.4,-16.2),(23.4,16.2),
           (16.2,16.2),(16.2,23.4),(-16.2,23.4),(-16.2,16.2),(-23.4,16.2),
           (-23.4,-16.2),(-16.2,-16.2)]
    shell(drum,cross,24.22,25.68,8,4)
    well=rect(-7.25,-7.25,7.25,7.25)
    top(copper,cross,25.68,[well])
    shell(edge,well,24.25,25.68)
    top(stonecap,well,24.27)
    for x in (-15,-11,-8.0,8.0,11,15):
        box(roof,x-.018,-22.8,x+.018,22.8,25.68,25.71)
    for x,z in [(-13,-15),(13,15),(-13,8),(15,-8),(0,-16)]:
        box(edge,x-.55,z-.78,x+.55,z+.78,25.68,26.05)
        box(stonecap,x-.6,z-.8,x+.6,z+.8,26.05,26.18)
    def domept(i,j,raise_by=0):
        a=j*TAU/32
        r=6.44*cos(i*pi/2/6)
        return (r*cos(a),24.45+2.95*sin(i*pi/2/6)+raise_by,r*sin(a))
    for i in range(6):
        for j in range(32):
            if i==5:
                mesh.triangle(glass,pos(*domept(i,j)),pos(*domept(i+1,j)),pos(*domept(i,j+1)))
            else:
                quad(glass,[domept(i,j),domept(i+1,j),domept(i+1,j+1),domept(i,j+1)])
            if i<5:
                quad(frames,[domept(i,j,.04),domept(i+.1,j,.04),domept(i+.1,j+1,.04),domept(i,j+1,.04)])
            if j%2==0 and i<5:
                quad(frames,[domept(i,j,.045),domept(i+1,j,.045),domept(i+1,j+.055,.045),domept(i,j+.055,.045)])

    # Actual south frontage: stepped rectangular openings, recessed shop windows and an open entry.
    for side in (-1,1):
        left,right=sorted([side*7.7,side*65.6])
        ring=rect(left,41.65,right,45.1)
        clad(ring,5.78,7.4)
        shell(relief,rect(left-.01,41.63,right+.01,45.12),6.78,7.31,4.2,1,True)
        for cx in (9,17,25,33,40.5,64.6):
            x=side*cx
            clad(rect(x-.94,41.7,x+.94,45.08),.8,5.79)
            clad(rect(x-1.43,42.1,x+1.43,45.08),5.06,5.8)
            clad(rect(x-1.89,42.1,x+1.89,45.08),5.52,5.82)
        # Recessed relief and glass behind each of the four sculptural portals.
        for center in (12.8,20.8,28.9,36.7):
            x=center*side
            box(shade,x-2.06,40.53,x+2.06,40.68,1.1,5.04)
            box(frames,x-1.79,40.67,x+1.79,40.73,1.25,4.83)
            box(glass,x-1.67,40.73,x+1.67,40.78,1.34,4.65)
            for j in (-1,0,1):
                xx=x+j*1.08
                box(frames,xx-.042,40.78,xx+.042,40.81,1.32,4.7)
            box(frames,x-1.66,40.78,x+1.66,40.81,3.35,3.42)
        # Broad open storefront behind the extended end of the arcade.
        start,end=sorted([side*42.2,side*63.35])
        quad(tallglass,[(start,1.2,40.67),(end,1.2,40.67),(end,5.63,40.67),(start,5.63,40.67)],[(0,1),(1,1),(1,0),(0,0)])
        for j in range(8):
            x=start+(end-start)*j/7
            box(frames,x-.055,40.67,x+.055,40.77,1.2,5.66)
        box(frames,start,40.7,end,40.79,3.67,3.77)
        if side==-1:
            quad(store,[(start+2,3.83,40.84),(end-2,3.83,40.84),(end-2,5.21,40.84),(start+2,5.21,40.84)],[(0,1),(1,1),(1,0),(0,0)])
        for j in range(6):
            height=(j+1)*.18
            box(paver,left,45.05,right,49.05-j*.46,0,height)
    # Stone lintels and the square glass canopy at the central doors, visible from both approaches.
    for direction in (-1,1):
        front=direction*43.0
        back=direction*27.7
        for x in (-4.9,4.9):
            clad(rect(x-.49,front-.5,x+.49,front+.5),1.1,5.8)
        box(stonecap,-5.65,front-.58,5.65,front+.58,5.23,6.18)
        z0,z1=sorted([back,front])
        box(glass,-4.8,z0,4.8,z1,5.19,5.32)
        for x in (-4.8,-2.4,0,2.4,4.8):
            box(frames,x-.055,z0,x+.055,z1,5.31,5.40)
        for j in range(7):
            z=z0+j*(z1-z0)/6
            box(frames,-4.8,z-.055,4.8,z+.055,5.31,5.4)
        portalz=front+direction*.61
        x0,x1=(-4.45*direction,4.45*direction)
        quad(sign,[(x0,5.29,portalz),(x1,5.29,portalz),(x1,6.10,portalz),(x0,6.10,portalz)],[(0,1),(1,1),(1,0),(0,0)])
    box(paver,-7.6,41.8,7.6,55.7,.02,1.0)
    paving(-7.6,41.8,7.6,55.69,1.007)
    for j in range(5):
        box(paver,-7.6,55.69,7.6,58.3-j*.48,.02,(j+1)*.19)
    # Sunken forecourt north of the building. The game has a continuous ground plane;
    # shallow terraces depict the descending reveals without placing visible surfaces below it.
    for side in (-1,1):
        a,b=sorted([side*9.6,side*32.2])
        box(paver,a,-57,b,-40,.02,.75)
        box(hedge,a+.4,-56.6,b-.4,-40.45,.75,1.04)
        for x in (a,b):
            box(stonecap,x-.17,-57,x+.17,-40,.74,1.18)
    for j in range(7):
        # Higher along the outer forecourt, descending toward the north door.
        z1=-39.5-j*.53
        y=.22+j*.14
        box(paver,-9.5,-58.4,9.5,z1,.02,y)
        paving(-9.49,-58.39,9.49,z1,y+.004)
    for side in (-1,1):
        x=side*9.38
        for j in range(6):
            z=-58.2+j*2.84
            box(edge,x-.07,z-.06,x+.07,z+.06,1.05,1.78)
        box(edge,x-.065,-58.18,x+.065,-43.95,1.75,1.83)
    # Narrow end pools beside the square base, segmented into stepped spill edges.
    for side in (-1,1):
        left,right=sorted([side*40.6,side*47.6])
        box(paver,left,-2.3,right,6.5,.08,.51)
        for j in range(4):
            a=left+.23+(right-left-.46)*j/4
            b=left+.23+(right-left-.46)*(j+1)/4
            y=.57+.12*(3-j if side>0 else j)
            box(water,a,-2.08,b,6.28,.51,y)
        a,b=sorted([side*9.8,side*39.8])
        box(paver,a,52.7,b,55.3,.02,.42)
        box(hedge,a+.15,52.85,b-.15,55.15,.42,.63)
        box(flowers,a+.35,53.6,b-.35,54.4,.63,.69)
        # Dense beds form low varied silhouettes; short rows leave the paved access clear.
        rng=np.random.default_rng(32)
        for j in range(96):
            x,zp=rng.uniform(a+.45,b-.45),rng.uniform(53.03,54.94)
            h=.633+.12*rng.random()
            prism(flowers if j%3 else hedge,[(x-.15,zp),(x,zp-.17),(x+.15,zp),(x,zp+.16)],.62,h)
    

    # Eight individually proportioned stone guardians have toes, haunches, chest, mane and muzzle.
    def oval(mat,x,y,z,rx,ry,rz,tilt=0,n=10):
        def p(i,j):
            a=pi*(i/6-.5);b=j*TAU/n
            dy=ry*sin(a);dz=rz*cos(a)*sin(b)
            return (x+rx*cos(a)*cos(b),y+dy*cos(tilt)-dz*sin(tilt),z+dy*sin(tilt)+dz*cos(tilt))
        for i in range(6):
            for j in range(n):
                pts=[p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)]
                if i==0:
                    mesh.triangle(mat,pos(*pts[0]),pos(*pts[1]),pos(*pts[2]))
                elif i==5:
                    mesh.triangle(mat,pos(*pts[0]),pos(*pts[1]),pos(*pts[3]))
                else:
                    quad(mat,pts)
    for side in (-1,1):
        for i,cx in enumerate((12.3,20.1,27.9,35.7)):
            x=side*cx;z=48.2
            box(stonecap,x-1.57,z-1.56,x+1.57,z+1.56,0,1.2)
            box(edge,x-1.43,z-1.43,x+1.43,z+1.43,1.2,1.39)
            box(pale,x-1.29,z-1.28,x+1.29,z+1.35,1.39,1.57)
            standing=i in (1,2)
            oval(pale,x,2.44,z-.23,.55,.78 if standing else .89,.93,.24)
            for hand in (-1,1):
                xx=x+hand*.40
                oval(pale,xx,2.07,z-.56,.38,.50,.53)
                oval(pale,xx,2.14,z+.52,.19,.56,.2,-.13)
                oval(pale,xx,1.69,z+.67,.22,.13,.31)
            tall=.14 if i in (0,3) else 0
            oval(pale,x,2.96+tall,z+.37,.56,.81,.54,-.32)
            oval(pale,x,3.56+tall,z+.62,.53,.50,.58,-.14)
            # Frontally visible nose and mouth and the fall of the stone mane.
            oval(pale,x,3.42+tall,z+1.04,.29,.17,.25)
            oval(eye,x,3.46+tall,z+1.25,.108,.052,.057,0,8)
            oval(eye,x,3.30+tall,z+1.20,.13,.017,.025,0,8)
            for hand in (-1,1):
                oval(pale,x+hand*.39,3.88+tall,z+.44,.18,.15,.13,-.23,8)
                oval(pale,x+hand*.25,3.63+tall,z+1.01,.14,.09,.11,0,8)
                oval(eye,x+hand*.25,3.61+tall,z+1.10,.07,.033,.04,0,8)
                if i in (1,3):
                    oval(pale,x+hand*.51,2.9,z-.15,.20,.34,.59,-.48,8)
            oval(pale,x,2.53,z-1.02,.16,.43,.19,-.42,8)
            if i in (0,2):
                for j in range(7):
                    a=pi*j/6
                    oval(pale,x+.44*cos(a),3.43+tall+.37*sin(a),z+.25,.18,.18,.2,0,8)
