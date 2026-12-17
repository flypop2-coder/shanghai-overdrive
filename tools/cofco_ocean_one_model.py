"""Ocean One at the Dongchang Road ferry. Geometry is in the game's survey frame."""
from io import BytesIO
import math
from pathlib import Path
from random import Random

import mapbox_earcut
import numpy as np
from PIL import Image, ImageDraw, ImageFont


def mix(a, b, t):
    return tuple(x + (y-x)*t for x, y in zip(a, b))


def center(ring):
    return tuple(sum(p[i] for p in ring)/len(ring) for i in (0, 1))


def area(ring):
    return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(ring,ring[1:]+ring[:1]))


def raised(p, y):
    return (p[0], y, p[1])


def ellipse(c, rx, rz, segments=32):
    return [(c[0]+rx*math.cos(i*math.tau/segments), c[1]+rz*math.sin(i*math.tau/segments))
            for i in range(segments)]


def png(image):
    out = BytesIO()
    image.save(out, format="PNG", optimize=True)
    return out.getvalue()


def glazing(crown):
    """An original repeating eight-bay/six-storey panel. No photographs are distributed."""
    rng = Random(581 if crown else 503)
    width, height = 40, 46
    backing = (118,133,137) if crown else (198,202,199)
    wall = Image.new("RGB", (8*width,6*height), backing)
    night = Image.new("RGB", wall.size)
    draw, lamp = ImageDraw.Draw(wall), ImageDraw.Draw(night)
    for row in range(6):
        for column in range(8):
            x, y = column*width, row*height
            left, right = x+(1 if crown else 3), x+width-(1 if crown else 3)
            top, bottom = y+(2 if crown else 5), y+height-(3 if crown else 7)
            bright = rng.choice((-10,-5,0,0,3,8,12))
            base = (72,91,98) if crown else (94,111,114)
            for yy in range(top,bottom+1):
                tint = bright+round(10*(bottom-yy)/(bottom-top))
                draw.line((left,yy,right,yy),fill=tuple(n+tint for n in base))
            split = x + (23 if column%3 else 17)
            if rng.random() < .35:
                # Sheers and partially drawn blinds break up the reflection in the residential glass.
                span = rng.randint(4,13)
                for xx in range(left,left+span):
                    shade = rng.choice((143,145,146,148))
                    draw.line((xx,top,xx,bottom), fill=(shade,shade+3,shade+2))
            glow = rng.random()
            if glow < (.065 if crown else .11):
                lit = (169,142,99) if glow < .054 else (117,125,117)
                lamp.rectangle((left+1,top+1,right-1,bottom-1),fill=lit)
                if column%2:
                    lamp.rectangle((left,top,split-1,bottom),fill=(15,17,18))
            for image_draw, ink in ((draw,(131,142,142) if crown else (167,174,171)),
                                    (lamp,(0,0,0))):
                image_draw.line((split,top,split,bottom),fill=ink)
                image_draw.line((left,top+8,right,top+8),fill=ink)
            if crown:
                draw.line((x,y+height-1,x+width,y+height-1),fill=(118,134,137))
            else:
                draw.line((x,y+height-4,x+width,y+height-4),fill=(171,176,172))
    return png(wall), png(night)


def stone_panels():
    tile = Image.new("RGB",(100,96),(201,202,194))
    draw = ImageDraw.Draw(tile)
    for y in (0,48):
        draw.line((0,y,99,y),fill=(173,177,170))
        x = 25 if y else 75
        draw.line((x,y,x,y+47),fill=(172,177,172))
    return png(tile)


class Edge:
    def __init__(self, a, b, clockwise=False):
        self.a = a
        self.length = math.dist(a,b)
        self.t = tuple((b[i]-a[i])/self.length for i in (0,1))
        self.n = (-self.t[1],self.t[0]) if clockwise else (self.t[1],-self.t[0])
        self.clockwise = clockwise

    def point(self, along, outward=0):
        return tuple(self.a[i] + along*self.t[i] + outward*self.n[i] for i in (0,1))

    def ring(self, start, end, inner, outer):
        return [self.point(start,inner),self.point(end,inner),
                self.point(end,outer),self.point(start,outer)]

    def face(self, mesh, mat, start, end, low, high, distance=0, tile=None):
        p, q = self.point(start,distance), self.point(end,distance)
        corners = [raised(p,low),raised(p,high),raised(q,high),raised(q,low)]
        uv = None
        if tile:
            repeat_x, repeat_y, shift_u, reference = tile
            u0, u1 = shift_u+start/repeat_x, shift_u+end/repeat_x
            v0, v1 = (reference-low)/repeat_y, (reference-high)/repeat_y
            uv = [(u0,v0),(u0,v1),(u1,v1),(u1,v0)]
        if self.clockwise:
            corners.reverse()
            if uv:
                uv.reverse()
        mesh.quad(mat,*corners,uv=uv)


def balcony_stack(mesh, m, edge, start, end, bottom, floors, pitch, crown_at):
    """The slab nose, side returns and rail sit in front of a recessed shaded bay."""
    projection = .95
    edge.face(mesh,m["lobby"],start+.04,end-.04,bottom,bottom+floors*pitch,.019,
              tile=(8*2.34,6*pitch,.36,bottom))
    for floor in range(floors):
        sill = bottom + floor*pitch
        if sill > crown_at + .2:
            projection = .66
        a, b = edge.point(start), edge.point(end)
        c, d = edge.point(end,projection), edge.point(start,projection)
        mesh.quad(m["stone"],raised(a,sill),raised(b,sill),raised(c,sill),raised(d,sill))
        mesh.quad(m["shade"],raised(d,sill-.19),raised(c,sill-.19),raised(b,sill-.19),raised(a,sill-.19))
        edge.face(mesh,m["stone"],start,end,sill-.20,sill,projection)
        # Toned glass guard with real open air above the handrail. The facade stays visible behind it.
        edge.face(mesh,m["guard"],start+.06,end-.06,sill+.14,sill+.91,projection-.06)
        edge.face(mesh,m["rail"],start,end,sill+.91,sill+.98,projection-.05)
        for foot, tip in ((a,d),(b,c)):
            mesh.quad(m["stone"],raised(foot,sill-.20),raised(foot,sill),raised(tip,sill),raised(tip,sill-.20))
            mesh.quad(m["guard"],raised(foot,sill+.14),raised(foot,sill+.91),raised(tip,sill+.91),raised(tip,sill+.14))


def glazed_bay(mesh,m,edge,crown,roof,pitch):
    """Convex end of an upper wing, cantilevered above the flat panelled end wall."""
    outline=[edge.point(0),edge.point(edge.length)]
    steps=8
    curve=[edge.point(edge.length*k/steps, .2+1.06*math.sin(math.pi*k/steps))
           for k in range(steps+1)]
    outline.extend(reversed(curve))
    mesh.cap(m["shade"],outline,crown)
    mesh.cap(m["roof"],outline,roof+.10)
    for k,(a,b) in enumerate(zip(curve,curve[1:])):
        face=Edge(a,b,edge.clockwise)
        uv=(8*2.08,6*pitch,.47+k*edge.length/(steps*8*2.08),5.15)
        face.face(mesh,m["crown"],0,face.length,crown,roof,tile=uv)
        face.face(mesh,m["metal"],0,face.length,roof-.25,roof+.10,.015)
        if k%2==0:
            face.face(mesh,m["rail"],0,.05,crown,roof,.02)
    for end,p in ((0,curve[0]),(edge.length,curve[-1])):
        face=Edge(edge.point(end),p)
        face.face(mesh,m["crown"],0,face.length,crown,roof,tile=(16,6*pitch,0,5.15))


def viewing_spine(mesh,m,ridge,thickness,height):
    """A pair of bright mullion piers separates the west-facing balcony stacks."""
    for a,b in ((-thickness,-.45),(.45,thickness)):
        profile=ridge.ring(a,b,-.36,1.08)
        mesh.prism(m["stone"],profile,.85,height-.68)
        inset=ridge.ring(a+.10,b-.10,-.24,.95)
        mesh.prism(m["metal"],inset,height-.68,height-.19)
        ridge.face(mesh,m["trim"],a+.16,a+.25,5.15,height-.76,1.115)
    ridge.face(mesh,m["crown"],-.47,.47,4.65,height-.62,.58,
               tile=(6,21.5,.33,4.65))


def tower(mesh, m, item):
    form, h, count, ring = item["form"],item["height"],item["levels"],item["ring"]
    # These cuts follow the crease in each mapped plan. From the river the east towers
    # read as two staggered glass shoulders attached to a single bright central spine.
    if form == "east":
        cuts, high, balcony, blind = (1,6), (h-14.6,h-4.4), {0,1,5,9,12}, {2,3,4,13,14}
    elif form == "river":
        cuts, high, balcony, blind = (2,9), (h-4.6,h-8.0), {0,2,3,5,9}, {4,6,7,10}
    else:
        cuts, high, balcony, blind = (4,11), (h-3.6,h-4.5), {1,3,4,6,10}, {2,5,7,9,12}
    first, last = cuts
    wing = [ring[first:last+1],ring[last:]+ring[:first+1]]
    pitch = (max(high)-5.15)/(count-1)
    crown = h-(30.5 if form=="east" else 23 if form=="river" else 16.5)
    clock = area(ring) < 0
    mesh.prism(m["stone"],ring,.15,.85)
    for i,(a,b) in enumerate(zip(ring,ring[1:]+ring[:1])):
        edge = Edge(a,b,clock)
        end = edge.length
        top = high[0] if first<=i<last else high[1]
        uv = (8*2.48,6*pitch,(i*17%43)/8,5.15)
        if end < 2.7:
            edge.face(mesh,m["stone"],0,end,.85,top)
        else:
            edge.face(mesh,m["lobby"],0,end,.85,4.72,tile=(16,20,i*.35,4.72))
            edge.face(mesh,m["stone"],0,end,4.72,5.15)
            if i in blind:
                edge.face(mesh,m["panels"],0,end,5.15,crown,tile=(5.8,5.2,0,5.15))
            else:
                edge.face(mesh,m["flats"],0,end,5.15,crown,tile=uv)
            if i in balcony and end>10:
                # White frames and recessed terraces continue through the centre of
                # each wing. The smoky curtain wall is concentrated towards its tip.
                break_a,break_b=end*.25,end*.73
                edge.face(mesh,m["crown"],0,break_a,crown,top-.36,tile=uv)
                edge.face(mesh,m["flats"],break_a,break_b,crown,top-.36,tile=uv)
                edge.face(mesh,m["crown"],break_b,end,crown,top-.36,tile=uv)
            else:
                edge.face(mesh,m["crown"],0,end,crown,top-.36,tile=uv)
            edge.face(mesh,m["rail"],0,end,top-.36,top)
            if i not in blind and end >= 6.4:
                # Vertical casing is part of the cladding. It continues past the occupied floor plates.
                for u in ([.23,end-.42] if end>19 else [.20]):
                    edge.face(mesh,m["metal"],u,u+.24,5.15,top,.045)
            if i in balcony and end>=5.2:
                stacks = 2 if end>29 else 1
                for stack in range(stacks):
                    mid = (stack+.52)*end/stacks
                    width = min(7.4,.54*end/stacks)
                    # Keep the casing and the re-entrant corner outside the stack of balconies.
                    levels = max(1,math.floor((top-5.15)/pitch+.12))
                    balcony_stack(mesh,m,edge,mid-width/2,mid+width/2,5.15,levels,pitch,crown)
        bays=(2,13) if form=="east" else (4,10) if form=="river" else (2,5)
        if i in bays:
            glazed_bay(mesh,m,edge,crown,top,pitch)
    # Seal each roof separately, and only enclose the crease above the lower wing.
    join = Edge(ring[first],ring[last])
    join.face(mesh,m["crown"],0,join.length,min(high),max(high),
              tile=(8*2.48,6*pitch,0,5.15))
    for outline,roof in zip(wing,high):
        mesh.cap(m["roof"],outline,roof)
        c = center(outline)
        ridge = Edge(ring[first],ring[last])
        a = (c[0]-ridge.t[0]*2.6,c[1]-ridge.t[1]*2.6)
        e = Edge(a,(a[0]+ridge.t[0]*5.2,a[1]+ridge.t[1]*5.2))
        plant = e.ring(0,5.2,-2.05,2.05)
        mesh.prism(m["metal"],plant,roof,roof+1.05)
        for strip in range(5):
            mesh.prism(m["shade"],e.ring(.35+strip*.91,.63+strip*.91,-1.72,1.72),roof+1.05,roof+1.14)
    if form == "east":
        # East elevation of both high-rise wings has a smooth projecting silver shaft
        # with occasional dark belt joints and a narrow, higher, capped crown.
        c = mix(ring[6],ring[7],.43)
        drum = ellipse(c,2.45,3.28,24)
        mesh.prism(m["alloy"],drum,.7,h-1.0)
        for n in range(6,count,7):
            y = 5.15+pitch*n
            mesh.walls(m["shade"],ellipse(c,2.49,3.32,24),y,y+.58)
        roof_shaft = ellipse(c,2.35,3.15,24)
        mesh.prism(m["stone"],roof_shaft,h-1.0,h-.28)
        mesh.prism(m["rail"],ellipse(c,.095,.095,8),h-.28,h)
        # The paired inner piers of the kink are visible from the river and the courtyard;
        # the broader rounded service core on the other side is visible from the street.
        side=Edge(ring[0],ring[1],clock)
        tip=ring[1]
        front=Edge(tip,tuple(tip[j]+side.t[j] for j in (0,1)),clock)
        viewing_spine(mesh,m,front,1.8,h-.74)
    elif form == "river":
        c=center([ring[i] for i in (6,7,8,9)])
        top = high[0]
        core=[mix(c,ring[i],.83) for i in (6,7,8,9)]
        mesh.prism(m["metal"],core,top,h-.65)
        mesh.prism(m["roof"],[mix(c,p,.88) for p in core],h-.65,h)
        at=mix(ring[1],ring[2],.81)
        facing=Edge(at,ring[2],clock)
        viewing_spine(mesh,m,facing,1.12,high[0]+1.05)
    else:
        for keys,roof in (((0,1,12,13),high[1]),((7,8,9,10),high[0])):
            pts=[ring[i] for i in keys]; c=center(pts)
            mesh.prism(m["metal"],[mix(c,p,.70) for p in pts],roof,h-.3)
            mesh.prism(m["roof"],[mix(c,p,.65) for p in pts],h-.3,h)


def club(mesh,m,item,pool_ring):
    ring=item["ring"]; c=center(ring); h=item["height"]
    # Top-down photography confirms an open pool on the larger drum and a
    # separate smaller, truncated glass cone with a solid metal/glass roof.
    scale=.89 if item["form"]=="pool" else .80
    eave=[mix(c,p,scale) for p in ring]
    mesh.prism(m["paving"],[mix(c,p,1.06) for p in ring],.12,.38)
    mesh.walls(m["guard"],ring,.38,h,eave)
    for y in (1.35,h*.54,h-.32):
        t=(y-.38)/(h-.38)
        p=[mix(a,b,t) for a,b in zip(ring,eave)]
        mesh.walls(m["metal"],[mix(c,a,1.004) for a in p],y,y+.09)
    for i in range(len(ring)):
        j=(i+1)%len(ring)
        n=max(1,round(math.dist(ring[i],ring[j])/2.0))
        for k in range(n):
            s0=k/n; s1=s0+min(.025,.055/math.dist(ring[i],ring[j]))
            a,b=mix(ring[i],ring[j],s0),mix(ring[i],ring[j],s1)
            mesh.quad(m["rail"],raised(a,.38),raised(mix(c,a,scale),h),
                      raised(mix(c,b,scale),h),raised(b,.38))
    if item["form"]=="pool":
        # The pool has a straight edge and a concave end on the actual rooftop;
        # the circular line below belongs to the club, not the water itself.
        mesh.cap(m["paving"],eave,h,holes=[pool_ring])
        mesh.walls(m["stone"],pool_ring,h-.17,h)
        mesh.cap(m["water"],pool_ring,h-.16)
        for k in (3,6,15):
            at=mix(c,eave[k],.88)
            rim=ellipse(at,2.15,1.37,14)
            mesh.prism(m["paving"],rim,h-.17,h+.14)
            mesh.cap(m["leaf"],[mix(at,p,.84) for p in rim],h+.15)
    else:
        mesh.cap(m["roof"],eave,h)
        # Parallel seams describe the segmented sloped glazing and the metal roof.
        for i in range(1,8):
            radius=max(math.dist(c,p) for p in eave)
            dx=(i-4)*radius*.22
            dz=.83*math.sqrt(max(0,radius**2-dx**2))
            a=(c[0]+dx-.035,c[1]-dz); b=(c[0]+dx+.035,c[1]-dz)
            mesh.quad(m["metal"],raised(a,h+.012),raised(b,h+.012),
                      raised((b[0],c[1]+dz),h+.012),raised((a[0],c[1]+dz),h+.012))


def walkway(mesh,m,pool,pavilion):
    a,b=center(pool["ring"]),center(pavilion["ring"])
    beam=Edge(a,b)
    near,far=17.0,beam.length-7.5
    mesh.prism(m["paving"],beam.ring(near,far,-2.05,2.05),4.25,4.62)
    for off in (-1.96,1.96):
        beam.face(mesh,m["guard"],near,far,4.62,6.85,off)
        for side in range(math.ceil((far-near)/2.9)+1):
            x=min(near+2.9*side,far-.09)
            beam.face(mesh,m["metal"],x,x+.08,4.62,6.9,off*1.004)
    mesh.prism(m["roof"],beam.ring(near,far,-2.04,2.04),6.85,7.04)
    for n in range(math.floor((far-near)/7.8)):
        d=near+3+n*7.8
        mesh.prism(m["stone"],beam.ring(d,d+.36,-.68,.68),.24,4.25)


def landscaping(mesh,m,ground,club):
    # The OSM driveway loop, court and buildings leave the surveyed central lawn
    # clear of both Yincheng Road and the passages leading to the glass halls.
    rng=Random(733)
    turf=Image.new("RGB",(96,96))
    turf.putdata([(77+d,99+d,70+d//2) for d in (rng.randint(-7,7) for _ in range(96*96))])
    grass=mesh.material("Ocean One | clipped landscape beds",rough=.95,texture=png(turf))
    for rings in ground["planting"]:
        flat=np.array([p for ring in rings for p in ring],dtype=np.float64)
        ends=np.cumsum([len(ring) for ring in rings],dtype=np.uint32)
        for i,j,k in mapbox_earcut.triangulate_float64(flat,ends).reshape(-1,3):
            a,b,c=flat[i],flat[j],flat[k]
            if (b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]):
                b,c=c,b
            pts=(a,b,c)
            mesh.triangle(grass,*(raised(v,.54) for v in pts),
                          uv=[((v[0]-280)/2.1,(v[1]+840)/2.1) for v in pts])
    ring=ground["court"]["ring"]
    middle=center(ring)
    side=Edge(ring[0],ring[1]);court=Edge(middle,(middle[0]+side.t[0],middle[1]+side.t[1]))
    mesh.prism(m["clay"],[mix(middle,p,1.10) for p in ring],.18,.49)
    mesh.cap(m["leaf"],ring,.51)
    for end in (-11.885,11.885):
        mesh.cap(m["stone"],court.ring(end-.035,end+.035,-5.485,5.485),.53)
    for v in (-5.485,-4.115,4.115,5.485):
        mesh.cap(m["stone"],court.ring(-11.885,11.885,v-.03,v+.03),.53)
    for u in (-6.40,6.40):
        mesh.cap(m["stone"],court.ring(u-.035,u+.035,-4.115,4.115),.53)
    mesh.cap(m["stone"],court.ring(-6.40,6.40,-.03,.03),.53)
    for v in (-5.98,5.98):
        mesh.prism(m["rail"],ellipse(court.point(0,v),.08,.08,8),.49,1.58)
    # A sparse net remains legible on mobile without an alpha-blended surface.
    for row in range(6):
        y=.61+row*.174;a,b=court.point(0,-5.98),court.point(0,5.98)
        mesh.quad(m["shade"],raised(a,y),raised(a,y+.03),raised(b,y+.03),raised(b,y))
    for n in range(-14,15):
        p,q=court.point(0,n*.409-.014),court.point(0,n*.409+.014)
        mesh.quad(m["shade"],raised(p,.58),raised(p,1.50),raised(q,1.50),raised(q,.58))
    # The garden-side photo shows low reddish hedges around the smaller cone,
    # with a break for the footbridge and the entry stairs.
    c=center(club["ring"])
    for start,finish in ((.10,1.54),(1.96,3.60),(4.45,6.05)):
        seg=[start+(finish-start)*i/10 for i in range(11)]
        curve=lambda radius, angles:[(c[0]+radius*math.cos(a),c[1]+radius*math.sin(a)) for a in angles]
        hedge=curve(12.3,seg)+curve(11.05,reversed(seg))
        mesh.prism(m["paving"],hedge,.24,.65)
        mesh.prism(m["hedge"],hedge,.65,1.16)


def sails(mesh,m,item):
    ring=item["ring"]; c=center(ring)
    mesh.prism(m["paving"],ellipse(c,9.9,7.7),.15,.37)
    pole=ellipse(c,.14,.14,12)
    mesh.prism(m["metal"],pole,.36,item["height"])
    # Small tensile shades rise from their outer corner posts towards the centre.
    for i in range(3):
        a=i*math.tau/3+.32
        p=(c[0]+8.3*math.cos(a),c[1]+6.7*math.sin(a))
        q=(c[0]+8.3*math.cos(a+1.25),c[1]+6.7*math.sin(a+1.25))
        mesh.prism(m["metal"],ellipse(p,.11,.11,8),.37,4.12)
        mesh.prism(m["metal"],ellipse(q,.11,.11,8),.37,3.02)
        mid=mix(c,mix(p,q,.5),.61)
        mesh.triangle(m["canvas"],raised(c,5.68),raised(p,4.05),raised(mid,3.0))
        mesh.triangle(m["canvas"],raised(p,4.05),raised(q,2.95),raised(mid,3.0))
        mesh.triangle(m["canvas"],raised(q,2.95),raised(c,5.68),raised(mid,3.0))


def plaque(mesh,m):
    # Stand between the surveyed entry and exit driveways, facing Yincheng Middle Road.
    wall=Edge((357.1,-867.5),(358.94,-856.35))
    mesh.prism(m["paving"],wall.ring(0,wall.length,-.35,.35),.27,1.54)
    mesh.prism(m["stone"],wall.ring(0,wall.length,-.38,.38),1.54,1.68)
    image=Image.new("RGB",(600,94),(158,148,125));d=ImageDraw.Draw(image)
    # Original, hand-drawn inscription of the public project name. It is a single small
    # texture on the gate so no system Chinese font or text mesh is shipped to the phone.
    glyphs = [
        [[(3,3),(13,3),(13,10),(3,10),(3,3)],[(8,0),(8,15)]],  # 中
        [[(1,3),(3,6)],[(6,2),(5,6)],[(1,7),(7,7)],[(4,1),(4,15)],
         [(4,8),(1,13)],[(4,8),(7,11)],[(10,0),(11,2)],[(8,3),(14,3),(14,9),(8,9)],
         [(8,6),(14,6)],[(8,3),(8,15),(11,13)],[(10,9),(11,12),(15,15)],[(14,10),(12,12)]],  # 粮
        None,
        [[(0,2),(3,4)],[(0,6),(3,7)],[(1,14),(4,9)],[(7,1),(5,5)],[(7,3),(15,3)],
         [(7,6),(15,6),(13,15),(11,15)],[(7,6),(5,12),(15,12)],[(4,9),(15,9)],
         [(9,7),(11,8)],[(9,10),(11,11)]],  # 海
        [[(4,1),(12,1),(12,6),(4,6),(4,1)],[(4,3.5),(12,3.5)],[(7,6.5),(8,8)],
         [(1,8),(15,8)],[(4,9.5),(12,9.5),(12,12),(4,12),(4,9.5)],[(8,12),(8,15),(6.5,15)],
         [(5,13),(2,15)],[(11,13),(14,15)]],  # 景
        [[(8,0),(8,5)],[(2,2),(14,2)],[(4,5),(12,5)],[(1,8),(1,6.5),(15,6.5),(14,8.5)],
         [(4,8.5),(12,8.5)],[(4,10),(12,10),(12,12),(4,12),(4,10)],[(5,12.7),(6.2,14)],
         [(11,12.7),(9.7,14)],[(2,15),(14,15)]],  # 壹
        [[(4,1),(12,1),(12,6),(4,6),(4,1)],[(1,8),(15,8)],[(6,8),(4,11),(12.5,11),
         (11.5,14.5),(10.4,15),(7,15)]],  # 号
    ]
    for i,glyph in enumerate(glyphs):
        ox,oy=125+i*50,6
        if glyph is None:
            d.ellipse((ox+17,oy+24,ox+23,oy+30),fill=(193,153,63))
            continue
        for dx,dy,color in ((1,2,(77,69,48)),(0,0,(219,174,77))):
            for line in glyph:
                d.line([(ox+round(x*2.65)+dx,oy+round(y*2.65)+dy) for x,y in line],
                       fill=color,width=3,joint="curve")
    fontpath=Path(__file__).resolve().parents[1]/"dist/assets/race-medium.ttf"
    font=ImageFont.truetype(str(fontpath),24)
    d.text((300,67),"OCEAN ONE",font=font,anchor="mm",fill=(80,72,56))
    mat=mesh.material("Ocean One | engraved entry lettering",texture=png(image),rough=.85)
    p,q=wall.point(1.4,.355),wall.point(wall.length-1.4,.355)
    mesh.quad(mat,raised(p,.52),raised(p,1.47),raised(q,1.47),raised(q,.52),
              uv=[(1,1),(1,0),(0,0),(0,1)])
    for s in (.38,wall.length-.38):
        mesh.prism(m["paving"],wall.ring(s-.38,s+.38,-.48,.48),.27,2.16)


def build(mesh, site):
    glaze,lamp=glazing(False); crown,upper_lamp=glazing(True)
    m={
        "flats": mesh.material("Ocean One | silver residential bays",metal=.16,rough=.47,
                               emissive="#d2b99a",texture=glaze,emissive_texture=lamp),
        "crown": mesh.material("Ocean One | glazed upper wings",metal=.29,rough=.39,
                               emissive="#d0bba6",texture=crown,emissive_texture=upper_lamp),
        "panels": mesh.material("Ocean One | pale alloy panel joints",metal=.28,rough=.53,texture=stone_panels()),
        "lobby": mesh.material("Ocean One | recessed entry glass",color="#b0beba",metal=.22,rough=.39,texture=crown),
        "stone": mesh.material("Ocean One | pale spandrels","#d5d5cc",.11,.70),
        "metal": mesh.material("Ocean One | satin aluminium","#b6babb",.46,.43),
        "alloy": mesh.material("Ocean One | spine silver","#c3c5c6",.26,.47),
        "trim": mesh.material("Ocean One | architectural slit lights","#abb5ae",.24,.52,emissive="#536c60"),
        "rail": mesh.material("Ocean One | brushed frames","#9aa6a6",.48,.43),
        "guard": mesh.material("Ocean One | smoky terrace glass","#718885",.34,.32),
        "shade": mesh.material("Ocean One | recessed joints","#64706d",.1,.70),
        "roof": mesh.material("Ocean One | roof membrane","#9ba9a6",.15,.70),
        "paving": mesh.material("Ocean One | pale court stone","#b9af99",.05,.85),
        "water": mesh.material("Ocean One | courtyard pool","#54898e",.29,.24),
        "leaf": mesh.material("Ocean One | pool planters","#5e7053",0,.95),
        "canvas": mesh.material("Ocean One | courtyard tensile canopy","#edeedf",.03,.83),
        "clay": mesh.material("Ocean One | tennis apron","#9a6c58",0,.92),
        "hedge": mesh.material("Ocean One | court hedges","#885d4d",0,.95),
    }
    items={b["form"]:b for b in site["buildings"]}
    for item in site["buildings"]:
        if item["form"] in ("river","east","north"):
            tower(mesh,m,item)
        elif item["form"]=="sails":
            sails(mesh,m,item)
        else:
            club(mesh,m,item,site["courtyard"]["pool"]["ring"])
    walkway(mesh,m,items["pool"],items["pavilion"])
    landscaping(mesh,m,site["courtyard"],items["pavilion"])
    plaque(mesh,m)
