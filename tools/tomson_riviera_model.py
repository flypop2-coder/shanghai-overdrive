"""Tomson Riviera exterior, using the seven rings in the site survey.

The two single-apartment river towers have mirrored corner glazing. Each of
the wider two-apartment towers has a central balcony pier. The roof tiers and
double-height upper terraces follow the river elevation in the site references.
"""
from io import BytesIO
import math
from pathlib import Path
import random

import mapbox_earcut
import numpy as np
from PIL import Image, ImageDraw, ImageOps


def window_tiles(punched):
    """Original eight-storey apartment glazing and its separate occupancy mask."""
    width = 512
    period = width // 8
    rng = random.Random(14419 if punched else 37130)
    base = Image.new("RGB", (width, width))
    glow = Image.new("RGB", base.size, (0, 0, 0))
    paint, light = ImageDraw.Draw(base), ImageDraw.Draw(glow)
    for floor in range(8):
        for bay in range(8):
            x, y = period * bay, period * floor
            stone = rng.randrange(-4, 5)
            paint.rectangle((x, y, x + 63, y + 63), fill=(197 + stone, 184 + stone, 161 + stone))
            if punched:
                # Aluminium cladding joints are much less prominent than the windows.
                paint.line((x, y + 2, x + 63, y + 2), fill=(172, 161, 145))
                paint.line((x, y, x, y + 63), fill=(178, 167, 149))
                ax, bx, ay, by = x + 5, x + 58, y + 11, y + 47
            else:
                ax, bx, ay, by = x + 1, x + 62, y + 2, y + 57
            pane = rng.choice([(67, 77, 76), (83, 96, 94), (79, 87, 82),
                               (72, 91, 94), (91, 98, 90), (99, 103, 94)])
            for line in range(ay, by + 1):
                shade = round(7 - 17 * (line - ay) / (by - ay))
                paint.line((ax, line, bx, line), fill=tuple(c + shade for c in pane))
            if rng.random() < .51:
                span = rng.randint(6, 21)
                start = ax + 2 if rng.getrandbits(1) else bx - span
                for col in range(span):
                    fold = round(9 * math.sin(col * 1.1) + 4 * math.sin(col * .46))
                    paint.line((start+col, ay+1, start+col, by-1),
                               fill=(130+fold, 128+fold, 111+fold))
            middle = (ax + bx) // 2
            if rng.random() < .115:
                warm = rng.choice([(212, 161, 95), (178, 146, 102), (188, 177, 151)])
                start = ax + 1 if rng.getrandbits(1) else middle + 1
                light.rectangle((start, ay+3, start+(bx-ax)//2-2, by-2), fill=warm)
                # Sheers and half-closed blinds break up occupied panes after dark.
                for row in range(ay+5, by, 5):
                    light.line((start, row, start+(bx-ax)//2-2, row),
                               fill=tuple(round(c*.68) for c in warm))
            paint.rectangle((ax, ay, bx, by), outline=(69, 70, 62), width=1)
            paint.line((middle, ay, middle, by), fill=(151, 144, 123), width=2)
            paint.line((ax, ay + (by-ay)*.26, bx, ay + (by-ay)*.26), fill=(125, 125, 111))
    buffers = []
    for image in (base, glow):
        data = BytesIO()
        image.save(data, "PNG", optimize=True)
        buffers.append(data.getvalue())
    return buffers


def finishes(mesh):
    window, rooms = window_tiles(False)
    stone, inset = window_tiles(True)
    return {
        "window": mesh.material("Tomson smoked residential glass", "#ffffff", .37, .31, "#d9b994",
                                texture=window, emissive_texture=rooms),
        "punched": mesh.material("Tomson champagne panels and punched windows", "#ffffff", .18, .54,
                                 "#c8a888", texture=stone, emissive_texture=inset),
        "stone": mesh.material("Tomson pale limestone", "#cbbfa7", .04, .72),
        "metal": mesh.material("Tomson amber aluminium", "#c0a580", .43, .42),
        "edge": mesh.material("Tomson light balcony edges", "#dcd0b7", .22, .52),
        "bronze": mesh.material("Tomson dark bronze", "#5e564d", .53, .39),
        "roof": mesh.material("Tomson roof slate and plant screens", "#716e64", .18, .71),
        "trim": mesh.material("Tomson recessed warm lighting", "#bfaa81", .18, .55, "#ffd389"),
        "dome": mesh.material("Tomson rotunda glass", "#96a6a2", .48, .23),
        "plant": mesh.material("Tomson planted garden beds", "#516746", 0, .93),
        "water": mesh.material("Tomson courtyard pools", "#527b7b", .33, .22),
    }


def pairs(points):
    return zip(points, points[1:] + points[:1])


def positive(ring):
    return ring if sum(a[0]*b[1]-b[0]*a[1] for a,b in pairs(ring)) > 0 else ring[::-1]


def between(a, b, t):
    return (a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1]))


def scale(ring, factor, center):
    return [between(center, p, factor) for p in ring]


def xyz(point, y):
    return (point[0], y, point[1])


def panel(mesh, mat, a, b, low, high, uv=None):
    mesh.quad(mat, xyz(a,low), xyz(a,high), xyz(b,high), xyz(b,low), uv=uv)


def deck(mesh, mat, a, b, aa, bb, y):
    # a,b run along the outside edge in positive map-ring order.
    mesh.quad(mat, xyz(a,y), xyz(aa,y), xyz(bb,y), xyz(b,y))


def textured(mesh, mat, a, b, low, high, along, storey, ground, seed=0):
    length = math.dist(a,b)
    u, v = along/13 + .125*seed, (ground - low)/(8*storey) + .125*seed
    top = v-(high-low)/(8*storey)
    panel(mesh, mat, a, b, low, high,
          [(u,v),(u,top),(u+length/13,top),(u+length/13,v)])


def tiled_walls(mesh, mat, ring, low, high, step, datum, shift=0):
    along = 0
    for a,b in pairs(positive(ring)):
        textured(mesh, mat, a, b, low, high, along, step, datum, shift)
        along += math.dist(a,b)


def pillar(mesh, mat, center, width, depth, low, high):
    x,z = center
    ring = [(x-width/2,z-depth/2),(x+width/2,z-depth/2),
            (x+width/2,z+depth/2),(x-width/2,z+depth/2)]
    mesh.walls(mat, ring, low, high)


class Frontage:
    """The long straight river-facing edge sets the axes of each measured tower."""
    def __init__(self, ring):
        self.ring = positive(ring)
        a,b = max(pairs(ring), key=lambda edge: math.dist(*edge))
        if a[1]>b[1]:
            a,b=b,a
        length = math.dist(a,b)
        self.front = length
        self.x, self.z = between(a,b,.5)
        self.east, self.south = (b[0]-a[0])/length, (b[1]-a[1])/length
        coords = [self.local(p) for p in ring]
        self.left = min(u for u,q in coords)
        self.right = max(u for u,q in coords)
        self.depth = max(q for u,q in coords)

    def local(self, p):
        x,z = p[0]-self.x, p[1]-self.z
        return (self.east*x+self.south*z, self.south*x-self.east*z)

    def world(self, u, q):
        return (self.x+self.east*u+self.south*q, self.z+self.south*u-self.east*q)

    def recessed(self, point):
        u,q = self.local(point)
        return self.world(u*.931, 2.45+q*.855)

    def oval(self, center_u, q, width, depth, radius):
        # Rounded rectangular loggia, with long straight sides and radiused ends.
        ring=[]
        for i,(sx,sz) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
            cx = center_u+sx*(width/2-radius)
            cz = q+sz*(depth/2-radius)
            for j in range(5):
                rad=(i+j/4)*math.pi/2
                ring.append(self.world(cx+radius*math.cos(rad),cz+radius*math.sin(rad)))
        return positive(ring)


def sections(frame, single, outside):
    """Separate balcony openings from the stone piers and the rounded bays."""
    for a,b in pairs(frame.ring):
        u,q=frame.local(a)
        v,r=frame.local(b)
        if max(abs(q),abs(r)) < .08 and abs(v-u)>16:
            if single:
                breaks=[-.38,.37] if outside<0 else [-.37,.38]
            else:
                breaks=[-.27,-.018,.018,.27]
            cuts=sorted([0,1]+[(x*frame.front-u)/(v-u) for x in breaks])
            for lo,hi in zip(cuts,cuts[1:]):
                aa,bb=between(a,b,lo),between(a,b,hi)
                mid=frame.local(between(aa,bb,.5))[0]/frame.front
                if single:
                    part = "terrace" if -.37 < mid < .37 else ("window" if mid*outside>0 else "punched")
                else:
                    part = "metal" if abs(mid)<.018 else ("terrace" if abs(mid)<.27 else "punched")
                yield aa,bb,part
            continue
        cross,depth=(u+v)/2,(q+r)/2
        if single:
            # The flanking towers turn their curved, flush glass bays outwards.
            part = "window" if cross*outside>4 and depth<14 else "punched"
            if cross*outside < -8 and depth<11:
                part = "terrace"
        else:
            part = "terrace" if abs(cross)>13 and depth<8.5 else "punched"
            if abs(cross)>16 and 8.5<=depth<18:
                part="window"
        if depth>frame.depth*.90 and abs(u-v)<2.1:
            part="metal"
        yield a,b,part


def balcony(mesh, m, a, b, inner_a, inner_b, y, rail=True):
    panel(mesh,m["edge"],a,b,y-.37,y)
    deck(mesh,m["stone"],a,b,inner_a,inner_b,y)
    deck(mesh,m["stone"],inner_a,inner_b,a,b,y-.37)
    aa,bb=between(a,inner_a,.05),between(b,inner_b,.05)
    panel(mesh,m["trim"],aa,bb,y-.56,y-.37)
    # The amber strip is visible from the river and lights the soffit below it.
    da,db=between(a,inner_a,.26),between(b,inner_b,.26)
    deck(mesh,m["trim"],da,db,aa,bb,y-.376)
    if not rail:
        return
    ca,cb=between(a,inner_a,.058),between(b,inner_b,.058)
    panel(mesh,m["metal"],ca,cb,y+.04,y+.23)
    panel(mesh,m["bronze"],ca,cb,y+.93,y+1.003)
    # Open space below the handrail leaves the room glazing visible at eye level.
    span = math.dist(ca,cb)
    posts = max(1,round(span/2.0))
    for i in range(posts):
        lo,hi=max(0,(i+.5)/posts-.036/span),min(1,(i+.5)/posts+.036/span)
        panel(mesh,m["bronze"],between(ca,cb,lo),between(ca,cb,hi),y+.23,y+.94)


def tower(mesh, m, building, seed):
    shape=Frontage(building["ring"])
    single=building["kind"]=="river"
    height, levels = building["height"], building["levels"]
    datum=5.1
    rise=(height-6.2-datum)/(levels-2)
    regular=levels-9
    shoulder=datum+regular*rise
    ring=shape.ring
    inset=[shape.recessed(p) for p in ring]
    tiled_walls(mesh,m["window"],inset,.32,datum,rise,datum,seed)
    mesh.prism(m["stone"],ring,.05,.35)
    mesh.cap(m["roof"],ring,shoulder)
    skin=list(sections(shape,single,building.get("outerSide",0)))
    along=0
    for idx,(a,b,part) in enumerate(skin):
        aa,bb=shape.recessed(a),shape.recessed(b)
        length=math.dist(a,b)
        if length>4.8:
            columns=max(1,round(length/5))
            for j in range(columns):
                pillar(mesh,m["stone"],between(a,b,(j+.5)/columns),.57,.72,.35,datum)
        panel(mesh,m["metal"],a,b,datum-.24,datum)
        deck(mesh,m["stone"],a,b,aa,bb,datum)
        if part=="terrace":
            textured(mesh,m["window"],aa,bb,datum,shoulder,along,rise,datum,seed)
            for floor in range(regular):
                balcony(mesh,m,a,b,aa,bb,datum+floor*rise)
            if skin[idx-1][2]!="terrace":
                panel(mesh,m["stone"],aa,a,datum,shoulder)
            if skin[(idx+1)%len(skin)][2]!="terrace":
                panel(mesh,m["stone"],b,bb,datum,shoulder)
        elif part=="metal":
            panel(mesh,m["metal"],a,b,datum,shoulder)
        else:
            textured(mesh,m[part],a,b,datum,shoulder,along,rise,datum,seed)
        along+=length

    # The side wings stop below the duplex crown. Larger, double-height
    # landings and the narrow colonnaded loggia interrupt the regular slabs.
    width=shape.right-shape.left
    focus=(shape.right+shape.left)/2
    crown_width=width*(.92 if single else .82)
    depth=shape.depth*(.69 if single else .64)
    q=depth/2+.8
    center=shape.world(focus,q)
    upper=shape.oval(focus,q,crown_width,depth,4.1)
    upper_glass=scale(upper,.937,center)
    loggia=height-5.15
    tiled_walls(mesh,m["window"],upper_glass,shoulder,loggia,rise,datum,seed+1)
    for u in ([-crown_width*.28,crown_width*.28] if single else [-crown_width*.32,0,crown_width*.32]):
        pillar(mesh,m["stone"],shape.world(focus+u,1.18),.85,1.13,shoulder,loggia)
    for from_shoulder in (0,2,4):
        y=shoulder+from_shoulder*rise
        # The upper galleries have a deeper fascia and extend around both ends.
        for (a,b),(aa,bb) in zip(pairs(upper),pairs(upper_glass)):
            balcony(mesh,m,a,b,aa,bb,y,rail=from_shoulder!=4)
    lid=scale(upper,1.026,center)
    mesh.prism(m["metal"],lid,loggia-.34,loggia)
    glass_ring=scale(upper,.89,center)
    tiled_walls(mesh,m["window"],glass_ring,loggia,height-1.55,4.9,loggia,seed+3)
    for a,b in pairs(upper):
        count=max(1,round(math.dist(a,b)/2.45))
        for i in range(count):
            pillar(mesh,m["edge"],between(a,b,(i+.5)/count),.39,.44,loggia,height-1.40)
    # Thin bands and a flared lip produce the continuous shallow cap in the
    # owner's night photographs. The interior windows retain individual lights.
    lip=scale(upper,1.072,center)
    mesh.walls(m["bronze"],upper,height-1.57,height-1.38,lip)
    mesh.walls(m["trim"],lip,height-1.38,height-.83)
    mesh.walls(m["edge"],lip,height-.83,height-.75)
    mesh.walls(m["metal"],lip,height-.75,height-.42,scale(upper,1.042,center))
    mesh.prism(m["roof"],scale(upper,1.042,center),height-.42,height-.30)
    screen=shape.oval(focus,q+1.1,crown_width*.47,depth*.44,1.0)
    mesh.prism(m["roof"],screen,height-.30,height)


def plaza_buildings(mesh, m, building):
    ring=positive(building["ring"])
    kind,height=building["kind"],building["height"]
    base=.12
    eave=7.6 if kind=="lobby" else height-.4
    mesh.prism(m["stone"],ring,base,.85)
    tiled_walls(mesh,m["window"],ring,.85,eave,3.5,.85)
    for a,b in pairs(ring):
        span=math.dist(a,b)
        if span>5:
            panels=max(1,round(span/4.3))
            for i in range(panels):
                pillar(mesh,m["stone"],between(a,b,i/panels),.48,.62,.85,eave)
    mesh.prism(m["stone"],ring,eave-.52,eave+.02)
    if kind!="lobby":
        garden=kind=="club"
        top=scale(ring,.965,tuple(sum(p[i] for p in ring)/len(ring) for i in (0,1)))
        mesh.prism(m["plant"] if garden else m["roof"],top,eave+.03,height)
        return
    cx,cz,radius=building["dome"]
    cxz=(cx,cz)
    wall_top = 9.8
    def round_ring(radius):
        return [(cx+radius*math.cos(i*math.tau/32),cz+radius*math.sin(i*math.tau/32)) for i in range(32)]
    drum=round_ring(radius)
    tiled_walls(mesh,m["window"],drum,eave,wall_top,2.35,eave)
    mesh.walls(m["stone"],round_ring(radius+.25),wall_top-.32,wall_top)
    apex=height
    for i in range(32):
        a,b=drum[i],drum[(i+1)%len(drum)]
        for j in range(5):
            t0,t1=j/5,(j+1)/5
            r0,r1=math.cos(t0*math.pi/2),math.cos(t1*math.pi/2)
            y0=wall_top+(apex-wall_top)*math.sin(t0*math.pi/2)
            y1=wall_top+(apex-wall_top)*math.sin(t1*math.pi/2)
            p,q=between(cxz,a,r0),between(cxz,b,r0)
            pp,qq=between(cxz,a,r1),between(cxz,b,r1)
            # Narrow amber joints articulate the radial glass panels.
            p2,q2=between(p,q,.055),between(pp,qq,.055)
            if j<4:
                mesh.quad(m["dome"],xyz(p,y0),xyz(pp,y1),xyz(qq,y1),xyz(q,y0))
                mesh.quad(m["metal"],xyz(p,y0+.015),xyz(p2,y0+.015),xyz(q2,y1+.015),xyz(pp,y1+.015))
                panel(mesh,m["metal"],pp,qq,y1,y1+.04)
            else:
                mesh.triangle(m["dome"],xyz(p,y0),xyz(cxz,y1),xyz(q,y0))
                mesh.triangle(m["metal"],xyz(p,y0+.015),xyz(p2,y0+.015),xyz(cxz,y1+.015))


def gallery(mesh, m, a, b):
    length=math.dist(a,b)
    nx,nz=-(b[1]-a[1])/length, (b[0]-a[0])/length
    def rail(p, side):
        return (p[0]+1.65*side*nx,p[1]+1.65*side*nz)
    canopy=[rail(a,-1),rail(b,-1),rail(b,1),rail(a,1)]
    mesh.prism(m["stone"],canopy,3.65,3.96)
    mesh.cap(m["roof"],canopy,3.98)
    for side in (-1,1):
        count=max(1,round(length/4.8))
        for i in range(count+1):
            pillar(mesh,m["stone"],rail(between(a,b,i/count),side),.37,.37,.12,3.65)


def png_bytes(image):
    buf=BytesIO()
    image.save(buf,"PNG",optimize=True)
    return buf.getvalue()


def landscape_finishes(mesh):
    library=Path(__file__).resolve().parents[1]/"dist/assets/streets"
    granite=Image.open(library/"granite-paving.webp").resize((256,256),Image.Resampling.LANCZOS)
    light=ImageOps.grayscale(granite)
    setts=ImageOps.colorize(light, black="#4e4a43", white="#e1d6c5")
    # This is the game's CC0 photogrammetric tree. Combine adjacent scan slices
    # so the GLB carries nine layers instead of eighteen for every planting.
    source=Image.open(library/"canopy-layers.webp").convert("RGBA")
    # The source atlas bakes self-shadow into its RGB. Restore its mid-tones
    # before the game's directional lights shade the new three-dimensional crown.
    r,g,b,a=source.split()
    source=Image.merge("RGBA",(r.point(lambda v:min(255,12+1.31*v)),
                               g.point(lambda v:min(255,17+1.34*v)),
                               b.point(lambda v:min(255,8+1.19*v)),a))
    step=source.width//6
    tile=160
    leaves=Image.new("RGBA",(tile*3,tile*3))
    for axis in range(3):
        for layer in range(3):
            crown=Image.new("RGBA",(step,step))
            for i in range(2):
                col=2*layer+i
                crown.alpha_composite(source.crop((col*step,axis*step,(col+1)*step,(axis+1)*step)))
            leaves.paste(crown.resize((tile,tile),Image.Resampling.LANCZOS),(tile*layer,tile*axis))
    foliage=mesh.material("Tomson scanned garden foliage","#ffffff",0,.88,texture=png_bytes(leaves))
    mesh.materials[foliage].update(alphaMode="MASK",alphaCutoff=.27)
    stone=png_bytes(setts)
    rng=np.random.default_rng(9126)
    turf=np.zeros((160,160,3),dtype=np.uint8)
    noise=rng.normal(0,4.2,(160,160))
    for i,v in enumerate((101,119,79)):
        turf[:,:,i]=np.clip(v+noise,0,255)
    return {"lawn":mesh.material("Tomson garden grass","#ffffff",0,.96,
                                  texture=png_bytes(Image.fromarray(turf))),
            "setts":mesh.material("Tomson dressed entrance setts","#faf6ee",0,.82,texture=stone),
            "promenade":mesh.material("Tomson warm garden paving","#d9b9a1",0,.82,texture=stone),
            "leaves":foliage,"bark":mesh.material("Tomson garden trunks","#655242",0,.91)}


def floor_skin(mesh, material, rings, y, repeat):
    points=np.array([p for ring in rings for p in ring],dtype=np.float64)
    ends=np.cumsum([len(ring) for ring in rings],dtype=np.uint32)
    triangles=mapbox_earcut.triangulate_float64(points,ends).reshape(-1,3)
    for ids in triangles:
        a,b,c=points[ids]
        if (b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]):
            b,c=c,b
        # Align courses with the block instead of the north/south map axes.
        uv=[((p[0]*.74+p[1]*.673)/repeat,(p[1]*.74-p[0]*.673)/repeat) for p in (a,b,c)]
        mesh.triangle(material,xyz(a,y),xyz(b,y),xyz(c,y),uv)


def bough(mesh, mat, a, b, ra, rb):
    low=[(a[0]+ra*math.cos(i*math.tau/6),a[2]+ra*math.sin(i*math.tau/6)) for i in range(6)]
    top=[(b[0]+rb*math.cos(i*math.tau/6),b[2]+rb*math.sin(i*math.tau/6)) for i in range(6)]
    mesh.walls(mat,low,a[1],b[1],top)


def planting(mesh, m, record, shrub):
    x,z,h,w=record
    angle=(x*.42+z*.6)%math.tau
    cosine,sine=math.cos(angle),math.sin(angle)
    ground=.14
    def point(u,y,v):
        return (x+w*(u*cosine-v*sine),ground+h*y,z+w*(v*cosine+u*sine)*.95)
    for axis in range(3):
        for layer in range(3):
            k=(layer+.5)/3
            if axis==0:
                corners=[(-.5,0,k-.5),(.5,0,k-.5),(.5,1,k-.5),(-.5,1,k-.5)]
            elif axis==1:
                corners=[(k-.5,0,.5),(k-.5,0,-.5),(k-.5,1,-.5),(k-.5,1,.5)]
            else:
                corners=[(-.5,k,.5),(.5,k,.5),(.5,k,-.5),(-.5,k,-.5)]
            u0,u1=(layer+.006)/3,(layer+.994)/3
            top=(axis+.006)/3
            base=(axis+(.55 if shrub and axis<2 else .994))/3
            mesh.quad(m["leaves"],*[point(*p) for p in corners],
                      uv=[(u0,base),(u1,base),(u1,top),(u0,top)])
    if shrub:
        return
    root=point(0,0,0)
    fork=point(.027,.37,.014)
    bough(mesh,m["bark"],root,fork,h*.022,h*.016)
    bough(mesh,m["bark"],fork,point(-.05,.74,.005),h*.016,h*.004)
    bough(mesh,m["bark"],fork,point(.18,.65,.12),h*.012,h*.003)
    bough(mesh,m["bark"],fork,point(-.12,.60,-.16),h*.012,h*.003)


def gardens(mesh, m, garden):
    finishes=landscape_finishes(mesh)
    for key,y,repeat in (("lawn",.054,3.2),("setts",.085,2.75),("promenade",.13,2.1)):
        for rings in garden[key]:
            floor_skin(mesh,finishes[key],rings,y,repeat)
    for rings in garden["bridges"]:
        mesh.walls(m["metal"],rings[0],.25,.42)
        floor_skin(mesh,finishes["promenade"],rings,.42,2.1)
    for outer,*holes in garden["islands"]:
        mesh.prism(m["edge"],outer,.088,.29)
        center=tuple(sum(p[i] for p in outer)/len(outer) for i in (0,1))
        mesh.cap(m["plant"],scale(outer,.94,center),.31,holes)
    for rings in garden["driveKerbs"]:
        for ring in rings:
            mesh.walls(m["edge"],ring,.085,.19)
        mesh.cap(m["edge"],rings[0],.19,rings[1:])
    for outer,*holes in garden["beds"]:
        mesh.walls(m["edge"],outer,.12,.23)
        mesh.cap(m["plant"],outer,.23,holes)
    for ring,*holes in garden["pondlet"]:
        mesh.prism(m["stone"],ring,.31,.53)
        center=tuple(sum(p[i] for p in ring)/len(ring) for i in (0,1))
        mesh.cap(m["water"],scale(ring,.86,center),.54,holes)
    for outer,*holes in garden["hedges"]:
        mesh.walls(m["plant"],outer,.11,.70)
        mesh.cap(m["plant"],outer,.70,holes)
    for key,shrub in (("trees",False),("shrubs",True)):
        for record in garden[key]:
            planting(mesh,finishes,record,shrub)


def pool_edge(ring):
    # The registered planning map shows a curved, freeform reflecting pool.
    edge=[]
    for a,b in pairs(ring):
        edge.extend([between(a,b,.18),between(a,b,.82)])
    return edge


def court_sculpture(mesh, m, record):
    # A tapered dark plinth and two offset capstones are visible in the
    # developer's photograph of the water court, between its planted banks.
    x,z=record["point"]
    basalt=mesh.material("Tomson dark courtyard basalt","#464840",.13,.54)
    def block(scale,angle,dx=0,dz=0):
        return [(x+dx+scale*math.cos(angle+j*math.pi/2),
                 z+dz+scale*math.sin(angle+j*math.pi/2)) for j in range(4)]
    low=block(.93,.18)
    mesh.prism(basalt,low,.31,.46)
    high=block(.55,.18,.075,-.035)
    mesh.walls(basalt,low,.46,2.05,high)
    mesh.cap(basalt,high,2.05)
    shoulder=block(.68,.71,.04,-.10)
    mesh.walls(basalt,shoulder,2.05,2.32,block(.46,.48,.04,-.10))
    mesh.prism(basalt,block(.43,.30,-.19,-.035),2.31,2.74)
    mesh.prism(basalt,block(.29,-.03,.12,.08),2.70,2.96)
    # A pair of shallow stone ledges follows the inland bank of the basin.
    edge=pool_edge(record["steps"])
    edge=edge[:-2]
    for i,(a,b) in enumerate(zip(edge,edge[1:])):
        def inset(point,prev,nxt,width):
            length=math.dist(prev,nxt)
            return (point[0]-(nxt[1]-prev[1])*width/length,
                    point[1]+(nxt[0]-prev[0])*width/length)
        for w1,w2,height in ((-.18,.18,.59),(.18,.66,.44)):
            prev=edge[max(0,i-1)]
            nxt=edge[min(len(edge)-1,i+2)]
            aa,bb=inset(a,prev,b,w1),inset(b,a,nxt,w1)
            ca,cb=inset(a,prev,b,w2),inset(b,a,nxt,w2)
            deck(mesh,m["edge"],aa,bb,ca,cb,height)
            panel(mesh,basalt,ca,cb,.30,height)


def build(mesh, site):
    materials=finishes(mesh)
    for i,building in enumerate(site["buildings"]):
        if building["kind"] in ("river","inland"):
            tower(mesh,materials,building,i)
        else:
            plaza_buildings(mesh,materials,building)
    for a,b in site["galleries"]:
        gallery(mesh,materials,a,b)
    for outline in site["courtPools"]:
        ring=pool_edge(outline)
        mesh.prism(materials["edge"],ring,.18,.29)
        center=tuple(sum(p[i] for p in ring)/len(ring) for i in (0,1))
        mesh.cap(materials["water"],scale(ring,.963,center),.32)
    gardens(mesh,materials,site["garden"])
    court_sculpture(mesh,materials,site["garden"]["poolSculpture"])
