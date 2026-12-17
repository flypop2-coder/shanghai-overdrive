"""Build the North Bund cruise offices, Music Gate, observation hall and public quay.
The surveyed outlines use the game's city coordinates. All textures are drawn here.
"""
import math
import random
from io import BytesIO
import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import LineString, Polygon


def png(image):
    out = BytesIO()
    image.save(out, format="PNG", optimize=True)
    return out.getvalue()


def exterior_ring(ring):
    # The mesh wall order expects a counter-clockwise polygon in the XZ plane.
    return ring if Polygon(ring).exterior.is_ccw else list(reversed(ring))


def facade_atlas(offices):
    width, height = 1024, 1024
    colour = Image.new("RGB", (width, height), (51, 72, 78))
    emission = Image.new("RGB", colour.size)
    pen, glow = ImageDraw.Draw(colour), ImageDraw.Draw(emission)
    tints = [(85, 99, 99), (86, 92, 93), (103, 134, 73), (121, 141, 81),
             (80, 113, 123), (114, 125, 100), (103, 96, 114)]
    regions, row = {}, 2
    for k, office in enumerate(offices):
        ring = exterior_ring(office["ring"])
        boundary = LineString(ring + [ring[0]])
        bays = round(boundary.length / (2.05 if k == 0 else 2.3))
        levels, cy = office["levels"], center(ring)[1]
        floor_px = 14
        bottom = row + levels * floor_px
        regions[office["id"]] = (row / height, bottom / height)
        for floor in range(levels):
            y = bottom - (floor + 1) * floor_px
            rng = random.Random(721 + 313 * k + floor * 37)
            # A switching circuit serves adjoining rooms. A lit suite carries
            # one colour temperature and a continuous ceiling behind several bays.
            group_end = 0
            for bay in range(bays):
                if bay == group_end:
                    group_end += rng.randint(2, 8)
                    occupied = rng.random() < (.48 if floor == 0 else .23)
                    lamp = rng.choice([(155, 140, 106), (121, 130, 125), (141, 122, 96)])
                x0, x1 = round(width * bay / bays), round(width * (bay + 1) / bays) - 1
                location = boundary.interpolate((bay + .5) / bays, normalized=True)
                land_side = location.y < cy - 4
                tone = int(7 * math.sin(8 * math.pi * bay / bays + .9 * k)
                           + 10 * floor / levels + 3 * math.cos(bay * .25))
                for j in range(floor_px):
                    v = int(4 * math.cos(math.pi * j / floor_px))
                    pen.line((x0, y+j, x1, y+j), fill=(54+tone+v, 77+tone+v, 84+tone+v))
                # Silver frit is only on the tower's street-facing elevation.
                if k == 0 and land_side:
                    amplitude = 1 + int(1.5 + 1.4 * math.sin(bay * .42 + floor * .38))
                    for dx in (3, 8, 13):
                        for dy in (4, 8, 12):
                            if x0 + dx + 1 < x1:
                                pen.line((x0+dx, y+dy, x0+dx+amplitude, y+dy), fill=(123, 141, 141))
                pen.line((x0, y, x1, y), fill=tints[k], width=2)
                pen.line((x0, y+2, x0, y+floor_px-1), fill=(52, 64, 66))
                if occupied:
                    glow.rectangle((x0+1, y+3, x1-1, y+floor_px-3),
                                   fill=tuple(round(.59 * ch) for ch in lamp))
                    glow.line((x0+1, y+3, x1-1, y+3), fill=lamp)
                    if bay % 3 == 1:
                        glow.rectangle((x0+3, y+9, x1-2, y+floor_px-3), fill=(32, 38, 36))
                if k == 0 and not land_side and floor >= 2 and floor % 2 == 0 and bay % 3 == 1:
                    # The river elevation has a much coarser field of white points.
                    glow.rectangle((x0+4, y+1, x0+6, y+3), fill=(219, 231, 228))
        row = bottom + 4
    return png(colour), png(emission), regions


def center(ring):
    c=Polygon(ring).centroid
    return c.x,c.y


def resized(ring, factor, dx=0, dz=0):
    x,z=center(ring)
    return [(x+(px-x)*factor+dx,z+(pz-z)*factor+dz) for px,pz in ring]


def beam(mesh, mat, a, b, radius):
    dx,dy,dz=(q-p for p,q in zip(a,b))
    length=math.hypot(dx,dy,dz)
    horiz=math.hypot(dx,dz)
    if length<.001:
        return
    u=(-dz/horiz,0,dx/horiz) if horiz>.001 else (1,0,0)
    v=(dy*u[2]/length,(dz*u[0]-dx*u[2])/length,-dy*u[0]/length)
    offsets=[tuple(radius*(math.cos(i*math.pi/3)*q+math.sin(i*math.pi/3)*r) for q,r in zip(u,v)) for i in range(6)]
    def at(p,i):
        return tuple(a+b for a,b in zip(p,offsets[i%6]))
    for i in range(6):
        mesh.quad(mat,at(a,i),at(a,i+1),at(b,i+1),at(b,i))


def cladding(mesh, glass, rings, atlas):
    reference = rings[0][1]
    lengths = [math.dist(p, reference[(i + 1) % len(reference)]) for i,p in enumerate(reference)]
    perimeter = sum(lengths)
    roof, base = rings[-1][0], rings[0][0]
    def texture_v(y):
        return atlas[1] + (atlas[0] - atlas[1]) * (y - base) / (roof - base)
    for (y0,lo),(y1,hi) in zip(rings,rings[1:]):
        u=0
        for i,p in enumerate(lo):
            j=(i+1)%len(lo)
            v=u+lengths[i]/perimeter
            mesh.quad(glass,(p[0],y0,p[1]),(hi[i][0],y1,hi[i][1]),
                      (hi[j][0],y1,hi[j][1]),(lo[j][0],y0,lo[j][1]),
                      [(u,texture_v(y0)),(u,texture_v(y1)),(v,texture_v(y1)),(v,texture_v(y0))])
            u=v


def pod_surfaces():
    # One authored atlas for all three venues; the architect's photographs
    # show luminous amber trefoils on the large mirror-glass drop at night.
    width, band = 512, 192
    colour, emission = Image.new("RGB", (width, band*3)), Image.new("RGB", (width, band*3))
    p, e = ImageDraw.Draw(colour), ImageDraw.Draw(emission)
    for r in range(7):
        y = r * 32 - 16
        for j in range(-1, 17):
            x = j * 32 + (r % 2) * 16
            tri = [(x,y), (x+32,y), (x+16,y+32)]
            inv = [(x+32,y), (x+48,y+32), (x+16,y+32)]
            for i, points in enumerate((tri, inv)):
                shade = int(18 * math.sin(j * 1.9 + r*.85 + 1.5*i))
                p.polygon(points, fill=(69+shade,82+shade,77+shade), outline=(128,142,145))
    def blade(x,y,angle,r):
        # Narrow root, rounded tip. The blades radiate from a single pin.
        shape=[(0,0),(.21,-.11),(.57,-.31),(.87,-.28),(1,-.09),
               (.95,.04),(.57,.15),(.19,.10)]
        return [(round(x+r*(a*math.cos(angle)-b*math.sin(angle))),
                 round(y+r*(a*math.sin(angle)+b*math.cos(angle)))) for a,b in shape]
    for j in range(-1,10):
        for r in range(4):
            x,y=60*j+29+(r%2)*28,18+46*r
            phase=j*.83+r*.56
            for k in range(3):
                points=blade(x,y,phase+math.tau*k/3,17)
                p.polygon(points,fill=(170,76,31),outline=(180,92,38))
                e.polygon(points,fill=(247,172,59))
    # The other pods are white enamel and blue rectangular panels with
    # recessed circular end glazing visible from both the plaza and street.
    p.rectangle((0,band,width,2*band-1),fill=(207,213,211))
    p.rectangle((0,2*band,width,3*band-1),fill=(68,148,185))
    colours=[(29,100,161),(71,160,189),(130,185,189),(196,166,57),(161,65,83),
             (37,76,126),(74,125,185),(137,163,157)]
    for i in range(34):
        x=(83*i)%width
        y=2*band+8+(37*i)%(band-30)
        w,h=15+(17*i)%42,8+(7*i)%24
        c=colours[(5*i+i//3)%len(colours)]
        p.rectangle((x,y,min(width-1,x+w),y+h),fill=c)
        if i%3:
            e.rectangle((x,y,min(width-1,x+w),y+h),fill=tuple(round(ch*.77) for ch in c))
    for band_id in (1,2):
        for x in (width//4,3*width//4):
            y=round(band*(band_id+.5))
            rx,ry=(51,67) if band_id==1 else (39,57)
            p.ellipse((x-rx-3,y-ry-3,x+rx+3,y+ry+3),fill=(151,162,161))
            p.ellipse((x-rx,y-ry,x+rx,y+ry),fill=(46,68,75),outline=(209,215,208),width=3)
            e.ellipse((x-rx,y-ry,x+rx,y+ry),fill=(21,30,32))
            for dx in range(-rx+10,rx,12):
                h=round((ry-3)*math.sqrt(max(0,1-(dx/(rx-2))**2)))
                p.line((x+dx,y-h,x+dx,y+h),fill=(79,92,92))
            for dy in range(-ry+12,ry,17):
                w=round((rx-3)*math.sqrt(max(0,1-(dy/(ry-2))**2)))
                p.line((x-w,y+dy,x+w,y+dy),fill=(80,96,97))
    for x in (37,210,293,466):
        p.ellipse((x-6,band+73,x+6,band+94),fill=(48,65,66),outline=(140,152,151))
    return png(colour),png(emission)


def gate_panels(lintel):
    cols,rows=(34,6) if lintel else (12,8)
    w,h=cols*12,rows*12
    day,night=Image.new("RGB",(w,h)),Image.new("RGB",(w,h))
    p,e=ImageDraw.Draw(day),ImageDraw.Draw(night)
    rng=random.Random(1981+lintel)
    for j in range(rows):
        for i in range(cols):
            x,y=i*12,j*12
            # A band of blue glass is let into both silver entrance fascias.
            glazed=lintel and 5 <= i < cols-4 and (j in (2,3) or (j in (1,4) and (i//3+j)%3==0))
            intensity=rng.randrange(-16,18)
            c=(91,114,132) if glazed else rng.choice([(175,185,187),(183,186,180),(163,166,159)])
            p.rectangle((x,y,x+11,y+11),fill=tuple(v+intensity for v in c))
            p.line((x,y,x+11,y),fill=(120,131,136))
            p.line((x,y,x,y+11),fill=(122,135,140))
            if glazed:
                p.line((x+2,y+11,x+10,y+1),fill=(101+intensity,123+intensity,135+intensity))
                e.rectangle((x+1,y+2,x+10,y+10),fill=(27,33,39))
    return png(day),png(night)


def boarding_hall(mesh,hall):
    # Scale the mapped water-drop plan on its true long axis. This preserves the
    # tapered northeast tip and the much broader round end of the actual hall.
    boundary=Polygon(hall["ring"])
    box=list(boundary.minimum_rotated_rectangle.exterior.coords)
    a,b=max(zip(box,box[1:]),key=lambda pair:math.dist(*pair))
    ux,uz=np.subtract(b,a)/math.dist(a,b)
    if ux<0:ux,uz=-ux,-uz
    vx,vz=-uz,ux
    coords=np.asarray(exterior_ring(hall["ring"]))
    along=coords@np.array([ux,uz])
    across=coords@np.array([vx,vz])
    cx=(along.min()+along.max())/2
    cz=(across.min()+across.max())/2
    def place(x,y,z):
        return ((cx+x)*ux+(cz+z)*vx,y,(cx+x)*uz+(cz+z)*vz)
    outline=LineString([(float((u-cx)*hall["length"]/np.ptp(along)),
                         float((v-cz)*hall["width"]/np.ptp(across))) for u,v in zip(along,across)]+
                       [(float((along[0]-cx)*hall["length"]/np.ptp(along)),
                         float((across[0]-cz)*hall["width"]/np.ptp(across)))])
    slices=[(10.0,.27),(10.55,.58),(11.6,.81),(13,.94),(14.2,.995),
            (16.7,1.),(20.5,.99),(23.7,.91),(26.2,.70),(27.55,.39),(28,.10)]
    count=64
    basis=[outline.interpolate(j/count,normalized=True) for j in range(count)]
    image=Image.new("RGB",(768,256))
    emission=Image.new("RGB",image.size)
    p,e=ImageDraw.Draw(image),ImageDraw.Draw(emission)
    for y in range(256):
        h=28-y/256*18
        for bay in range(64):
            x=bay*12
            tone=round(7*math.cos(bay*.64)+6*math.sin(bay*.24+h*.31))
            if h<14.3:
                c=(111+tone,135+tone,136+tone)
                f=round(108+22*math.sin(bay*.21+h*.53))
                night=(f,int(f*1.12),int(f*1.13))
            else:
                c=(57+tone,95+tone,105+tone)
                f=round(40+12*math.cos(bay*.33)+6*math.sin(bay*.22+h*.6))
                night=(f,int(f*1.12),int(f*1.20))
            if 14.3<h<15:
                c=(64,77,75); night=(26,27,24)
            if 16.1<h<16.75 and bay%17<10:
                c=(102,78,77);night=(89,57,55)
            p.line((x,y,x+11,y),fill=c)
            e.line((x,y,x+11,y),fill=night)
    for bay in range(64):
        x=12*bay
        p.line((x,0,x,255),fill=(47,63,70));e.line((x,0,x,255),fill=(22,28,30))
    for y in (14,37,62,90,120,150,179,203,229,248):
        p.line((0,y,767,y),fill=(53,69,75),width=2)
        e.line((0,y,767,y),fill=(24,32,33),width=2)
    glass=mesh.material("一滴水低反射玻璃与发光腹底","#edf3ee",.19,.31,"#ecf8fb",png(image),png(emission))
    silver=mesh.material("一滴水钢柱与腹带","#b4bdbd",.28,.42)
    core=mesh.material("一滴水登楼筒体","#91a49f",.23,.36,"#394139")
    def node(j,y,factor):
        q=basis[j%count]
        return place(q.x*factor,y,q.y*factor)
    for (lo,f),(hi,g) in zip(slices,slices[1:]):
        for j in range(count):
            u0,u1=j/count,(j+1)/count
            v0,v1=(28-lo)/18,(28-hi)/18
            mesh.quad(glass,node(j,lo,f),node(j,hi,g),node(j+1,hi,g),node(j+1,lo,f),
                      [(u0,v0),(u0,v1),(u1,v1),(u1,v0)])
    for y,f in (slices[0],slices[-1]):
        for j in range(count):
            mesh.triangle(glass,place(0,y,0),node(j,y,f),node(j+1,y,f),
                          [(.5,(28-y)/18),(j/count,(28-y)/18),((j+1)/count,(28-y)/18)])
    for x in (-26,-9,10,24):
        for side in (-1,1):
            beam(mesh,silver,place(x-1.15,0,side*6.1),place(x+1.25,12.5,side*8.65),.32)
    shaft=[(x,z) for x,_,z in [place(-8+3.4*math.cos(math.tau*i/16),0,
                                      3.2*math.sin(math.tau*i/16)) for i in range(16)]]
    mesh.prism(core,shaft,.02,11.55)


def paving_maps():
    width,height=768,512
    image=Image.new("RGB",(width,height),(164,166,164))
    pen=ImageDraw.Draw(image)
    rng=random.Random(7021)
    for row in range(32):
        for col in range(33):
            x=col*24-(row%2)*12
            y=row*16
            grey=rng.randrange(169,181)
            pen.rectangle((x,y,x+22,y+14),fill=(grey+2,grey+2,grey))
            pen.line((x+1,y+1,x+21,y+1),fill=(grey+4,grey+4,grey+2))
    # The district's night photographs show projected ripples ON the light
    # granite. The regular pavement joints belong to the daylight layer alone.
    yy,xx=np.indices((height,width))
    u=math.tau*xx/width
    v=yy/height
    wave=np.sin(5*u + 32*v + .70*np.sin(2*u-17*v))
    cross=.62*np.sin(3*u-47*v+.33*np.sin(u+17*v))
    caustic=np.exp(-13*(wave+cross)**2)
    wash=np.exp(-((v-.34)/.26)**2)*(.56+.44*np.cos(u-.4))**.8
    intensity=wash*(.26+.74*caustic)
    light=np.stack([8+intensity*28,11+intensity*91,13+intensity*139],axis=-1).astype("uint8")
    return png(image),png(Image.fromarray(light))


def foliage_maps():
    # Alpha-cut leaves keep the silhouette porous without modelling individual petals.
    width,height=256,256
    day=Image.new("RGBA",(width,height))
    night=Image.new("RGB",(width,height))
    p,e=ImageDraw.Draw(day),ImageDraw.Draw(night)
    rng=random.Random(8202)
    for band in range(2):
        y0=band*128
        for plant in range(2):
            x0=plant*128
            for i in range(1250):
                dx,dy=rng.uniform(-1,1),rng.uniform(-1,1)
                crown=(1-dy*dy)**.5 if abs(dy)<1 else 0
                if abs(dx)>crown*(.76+.15*math.sin(dy*9+plant*2)+.07*math.sin(dy*24)):
                    continue
                x,y=x0+64+dx*60,y0+64+dy*56
                shade=rng.randrange(-12,17)+int(7*dx-6*dy)
                leaf=(53+shade,85+shade,45+shade)
                # Top row is shrub/flower mixed planting, bottom row tree canopy.
                if band==0 and i>850 and dy<.1 and rng.random()<.52:
                    leaf=rng.choice([(164,73,90),(208,152,49),(176,169,121),(141,91,124)])
                p.ellipse((x-2.2,y-2.8,x+2.2,y+2.8),fill=(*leaf,255))
                e.ellipse((x-2.2,y-2.8,x+2.2,y+2.8),
                          fill=(17,36,31) if band==1 and dy<.08 else (30,29,19))
    return png(day),png(night)


def build_quay(mesh, survey):
    shore=np.asarray(survey["edge"])
    segments=np.diff(shore,axis=0)
    lengths=np.linalg.norm(segments,axis=1)
    ends=np.concatenate(([0.],np.cumsum(lengths)))
    length=ends[-1]
    unit=segments/lengths[:,None]
    # Orient +d toward the land. Mitered offsets meet on each mapped corner.
    normals=np.column_stack((unit[:,1],-unit[:,0]))
    joins=[normals[0]]
    for a,b in zip(normals,normals[1:]):
        joins.append((a+b)/(1+np.dot(a,b)))
    joins=np.asarray([*joins,normals[-1]])
    profile=np.asarray(survey["widthProfile"])
    grade=survey["grade"]
    def width(s):
        return float(np.interp(s/length,profile[:,0],profile[:,1]))
    def point(s,d,y=grade):
        s=max(0,min(length,s))
        i=min(int(np.searchsorted(ends,s,side="right"))-1,len(lengths)-1)
        t=(s-ends[i])/lengths[i]
        x,z=(1-t)*(shore[i]+d*joins[i])+t*(shore[i+1]+d*joins[i+1])
        return (float(x),y,float(z))
    def ring(s,d,dims):
        return [(x,z) for a,b in dims for x,_,z in [point(s+a,d+b)]]
    def box(mat,s,d,halfx,halfz,y0,y1):
        mesh.prism(mat,ring(s,d,[(-halfx,-halfz),(halfx,-halfz),(halfx,halfz),(-halfx,halfz)]),y0,y1)

    colour,lit=paving_maps()
    paving=mesh.material("滨江浅灰花岗石与蓝色水纹投影","#f2f2ef",.04,.86,"#c1edff",colour,lit)
    mesh.materials[paving]["extras"]={"walkSurface":"paving"}
    pier=mesh.material("码头混凝土岸壁","#817f74",.03,.85)
    metal=mesh.material("码头插拔式深色护栏","#343b3a",.28,.47)
    wood=mesh.material("滨江扶手与木座","#926046",.06,.55)
    pole=mesh.material("码头照明银灰高杆","#919996",.29,.43)
    lamp=mesh.material("码头工作灯灯面","#bec3ba",.04,.43,"#ffddb0")
    pin=mesh.material("堤岸侧壁点灯","#8d9e9b",.1,.53,"#b7deef")
    planter=mesh.material("滨江棕色花箱","#886557",.23,.60)
    soil=mesh.material("花箱种植土","#49483b",.03,.93)
    bark=mesh.material("沿岸乔木树干","#645347",.02,.88,"#3b3124")
    c,h=foliage_maps()
    leaves=mesh.material("滨江树冠与花境","#ffffff",.03,.90,"#c9e1ce",c,h)
    mesh.materials[leaves].update(alphaMode="MASK",alphaCutoff=.44)
    marking=Image.new("RGB",(64,32),(74,72,62))
    pixels=marking.load()
    for y in range(32):
        for x in range(64):
            if (x-y)%40<19: pixels[x,y]=(185,156,77)
    stripe=mesh.material("泊位黑黄标识","#eae6d9",.03,.72,texture=png(marking))
    stations=sorted(set([*map(float,ends),*(profile[:,0]*length),
                         *np.arange(0,length,8.),float(length)]))
    for s,t in zip(stations,stations[1:]):
        wi,wj=width(s),width(t)
        mesh.quad(paving,point(s,.04),point(t,.04),point(t,wj),point(s,wi),
                  [(s/32,.04/28),(t/32,.04/28),(t/32,wj/28),(s/32,wi/28)])
        mesh.quad(pier,point(s,.04,grade),point(t,.04,grade),point(t,.04,-1.35),point(s,.04,-1.35))
        if s>52:
            mesh.quad(stripe,point(s,.10,grade+.04),point(t,.10,grade+.04),
                      point(t,.30,grade+.04),point(s,.30,grade+.04),
                      [(s/1.1,0),(t/1.1,0),(t/1.1,1),(s/1.1,1)])
    # The upper rail is timber; the three slim infills and leaning sockets
    # are dark steel. Long rails only need one span between real bank corners.
    for d,y,mat,r in ((.63,.26,metal,.027),(.61,.55,metal,.028),(.58,.84,metal,.031),
                      (.49,survey["railHeight"],wood,.062)):
        for s,t in zip(ends,ends[1:]):
            beam(mesh,mat,point(s,d,grade+y),point(t,d,grade+y),r)
    for s in np.arange(.6,length,2.25):
        beam(mesh,metal,point(s,.73,grade+.005),point(s,.49,grade+survey["railHeight"]),.039)
    for s in np.arange(56,length-1,5.6):
        mesh.quad(pin,point(s-.16,-.015,-.06),point(s-.16,-.015,.07),
                  point(s+.16,-.015,.07),point(s+.16,-.015,-.06))

    def plant(s,d,y,wide,high,tree,index):
        # Crossed planes keep their leafy outline from the boulevard and from
        # the river. The planter itself is a solid rounded metal container.
        x0=.5*(index%2)+.003
        y0=.5*tree+.003
        uv=[(x0,y0+.494),(x0,y0),(x0+.494,y0),(x0+.494,y0+.494)]
        for angle in (index*.39,index*.39+math.pi/2):
            dx,dz=wide*.5*math.cos(angle),wide*.5*math.sin(angle)
            mesh.quad(leaves,point(s-dx,d-dz,y),point(s-dx,d-dz,y+high),
                      point(s+dx,d+dz,y+high),point(s+dx,d+dz,y),uv)
    def flower_box(s,d,rx,rz,tree,index):
        footprint=[(rx*math.copysign(abs(math.cos(a))**.61,math.cos(a)),
                    rz*math.copysign(abs(math.sin(a))**.61,math.sin(a)))
                   for a in [math.tau*j/14 for j in range(14)]]
        outline=ring(s,d,footprint)
        mesh.walls(planter,outline,grade+.025,grade+.55)
        mesh.cap(soil,outline,grade+.53)
        for j,offset in enumerate((-.59,0,.57)):
            plant(s+rx*offset,d+rz*.09*math.sin(j+index),grade+.49,
                  rx*(1.06 if tree else .89),.45+.15*((index+j)%3),0,index+j)
        if tree:
            beam(mesh,bark,point(s,d,grade+.52),point(s+.12,d,grade+2.66),.10)
            for side in (-1,1):
                beam(mesh,bark,point(s,d,grade+1.67),point(s+.59*side,d+.21*side,grade+2.82),.07)
            plant(s,d,grade+2.05,3.25,3.55,1,index)
    def bench(s,d):
        # Bowed slat seat with the raised ends and paired cast legs shown
        # in the city's close-up looking across the rail at the Pearl Tower.
        for j in range(37):
            a=-2.27+j*.125
            b=a+.103
            def seat(x,side):
                offset=.31*(x/2.3)**2
                y=grade+.48+.09*math.cos(x*2)
                return point(s+x,d+offset+side*.41,y)
            mesh.quad(wood,seat(a,-1),seat(b,-1),seat(b,1),seat(a,1))
            if abs(a)>1.0:
                pa,pb=seat(a,1),seat(b,1)
                za=.08+.39*((abs(a)-1)/1.3)**2
                zb=.08+.39*((abs(b)-1)/1.3)**2
                mesh.quad(wood,pa,(pa[0],pa[1]+za,pa[2]),(pb[0],pb[1]+zb,pb[2]),pb)
        for a in (-1.7,-.54,.54,1.7):
            box(metal,s+a,d+.12,.042,.31,grade,grade+.53)

    openings=[length*f for f in survey["entrances"]]
    def in_gate(s):return any(abs(s-o)<6.0 for o in openings)
    for i,s in enumerate(np.arange(57,length-17,12.3)):
        if not in_gate(s):
            flower_box(s,1.97+.22*(i%3),1.16,.52,False,i)
    for i,s in enumerate(np.arange(75,length-49,36.5)):
        if in_gate(s): continue
        d=width(s)-4.2
        flower_box(s,d,1.72,1.06,(i%3)==0,i+7)
        flower_box(s+2.26,d-.17,1.08,.66,False,i+2)
        if i%2==0:bench(s-4.07,d+.16)
    for s in np.arange(83,length-51,34.7):
        if in_gate(s):s+=7.6
        d=width(s)-1.2
        beam(mesh,pole,point(s,d,grade+.03),point(s,d,grade+7.5),.098)
        for side,y in ((-1,7.18),(-1,6.34),(1,5.54)):
            beam(mesh,pole,point(s,d,grade+y),point(s+.1,d+side*.42,grade+y+.13),.042)
            box(metal,s+.1,d+side*.43,.14,.12,grade+y+.02,grade+y+.24)
            box(lamp,s+.1,d+side*.45,.115,.108,grade+y,grade+y+.035)


def build(mesh, site):
    offices=[b for b in site["buildings"] if b["role"] in ("tower","office")]
    tex,lit,regions=facade_atlas(offices)
    glass=mesh.material("国客滨江透光幕墙", "#ffffff",.37,.28,"#f2ede2",tex,lit)
    frit=mesh.material("西办公塔釉点银玻璃", "#e8edec",.42,.29,"#f0ece2",tex,lit)
    silver=mesh.material("铝合金包边","#bdc6bf",.45,.34)
    roof=mesh.material("屋面与检修台","#858c85",.16,.77)
    slate=mesh.material("冬季花园金属拼板","#87949b",.48,.32)
    red=mesh.material("音乐之门中央红梯","#cd3328",.22,.37,"#812723")
    tints=["#936c74","#a1bba2","#8f9da6","#a1a180","#c4b387","#a898a2"]
    trims=[mesh.material("滨江屋面 "+str(i+1),c,.16,.65) for i,c in enumerate(tints)]
    reeds=mesh.material("临江帆肋外沿灯","#a3b1b0",.27,.37,"#c4f5fa")
    cables=mesh.material("屋顶悬索","#9aabad",.43,.33)
    pod_tex,pod_lit=pod_surfaces()
    pods=mesh.material("音乐之门三座吊舱饰面","#ffffff",.37,.27,"#fff1df",pod_tex,pod_lit)
    pane=mesh.material("中空广场支撑柱玻璃","#879b9d",.31,.32)
    punched=mesh.material("冬园铝板接缝","#656e70",.27,.52)
    for k,b in enumerate(offices):
        ring=exterior_ring(b["ring"]);h=b["height"];tower=b["role"]=="tower"
        eave=h-2.5; lower=resized(ring,.91)
        rings=[(.1,lower),(4.4,lower),(7.5,resized(ring,.98)),(eave*.60,resized(ring,1.015)),(eave,resized(ring,.97))]
        cladding(mesh,frit if tower else glass,rings,regions[b["id"]])
        mesh.prism(silver,resized(ring,.975),eave,eave+.27)
        mesh.prism(roof, resized(ring,.955),eave+.27,eave+.38)
        mesh.prism(roof if tower else trims[k-1],resized(ring,.82),eave+.38,eave+.48)
        for scale_,y0,y1 in ((.52,eave+.48,h-.93),(.39,h-.93,h)):
            mesh.prism(silver if y1==h else slate,resized(ring,scale_),y0,y1)
        if tower:
            continue
        # Open sail-shaped ribs bow out from the river face and stand
        # above the eaves; the glass curtain remains visible behind them.
        cx,cz=center(ring)
        edge=LineString(ring+[ring[0]])
        count=round(edge.length/7.6)
        for n in range(count):
            p=edge.interpolate(n/count,normalized=True)
            if p.y-cz < 3.5:
                continue
            dx,dz=p.x-cx,p.y-cz
            length=math.hypot(dx,dz)
            dx,dz=dx/length,dz/length
            profile=[]
            for t,offset in ((0,-1.0),(.12,-.45),(.30,1.8),(.55,2.75),(.80,1.8),(1,.95)):
                y=1.8+(h-1.4)*t
                profile.append((p.x+offset*dx,y,p.y+offset*dz))
            for a,c in zip(profile,profile[1:]):
                beam(mesh,silver,a,c,.20)
                beam(mesh,reeds,(a[0]+.18*dx,a[1],a[2]+.18*dz),
                     (c[0]+.18*dx,c[1],c[2]+.18*dz),.085)
            for point_on_rib in (profile[2],profile[4],profile[5]):
                px,y,pz=point_on_rib
                beam(mesh,cables,(px-2.7*dx,y-.18,pz-2.7*dz),point_on_rib,.085)

    canopy=next(b for b in site["buildings"] if b["role"]=="canopy")
    # Origin at the north-west corner of the actual raised connecting block.
    a,b,_,d=canopy["ring"]
    ux,uz=(b[0]-a[0],b[1]-a[1]); width=math.hypot(ux,uz); ux/=width; uz/=width
    vx,vz=(d[0]-a[0],d[1]-a[1]); depth=math.hypot(vx,vz);vx/=depth;vz/=depth
    def point(u,y,v):return (a[0]+u*ux+v*vx,y,a[1]+u*uz+v*vz)
    def block(mat,x0,x1,z0,z1,lo,hi):
        ring=[(x,z) for x,_,z in [point(x0,0,z0),point(x1,0,z0),point(x1,0,z1),point(x0,0,z1)]]
        mesh.prism(mat,ring,lo,hi)
    panel_colour,subdued=gate_panels(False)
    facing=mesh.material("冬季花园细分缎面铝板","#e9eeeb",.39,.36,"#697875",panel_colour,subdued)
    ribbon,ribbon_lit=gate_panels(True)
    transom=mesh.material("音乐之门银白框与带状玻璃","#f2f4f1",.36,.28,"#92aeb3",ribbon,ribbon_lit)
    for edge in [g for g in site["buildings"] if g["role"]=="wall"]:
        ring=exterior_ring(edge["ring"])
        for i,(x,z) in enumerate(ring):
            xx,zz=ring[(i+1)%len(ring)]
            size=math.hypot(xx-x,zz-z)
            h=edge["height"]
            mesh.quad(facing,(x,.0,z),(x,h,z),(xx,h,zz),(xx,.0,zz),
                      [(0,h/7),(0,0),(size/12,0),(size/12,h/7)])
        mesh.cap(silver,ring,edge["height"])
    # The open side galleries inside the two uprights have projecting floor
    # plates, pale guardrails and structural diagonals behind the bridges.
    for u in (-.04,width+.04):
        sign=1 if u<0 else -1
        for k in range(7):
            y=1.2+k*4.3
            block(silver,min(u,u+sign*1.1),max(u,u+sign*1.1),.2,depth-.2,y,y+.24)
            beam(mesh,silver,point(u+sign*1.06,y+1.18,.26),point(u+sign*1.06,y+1.18,depth-.26),.055)
            for j in range(4):
                v0,v1=j*depth/4,(j+1)*depth/4
                beam(mesh,cables,point(u+sign*.18,y+.25,v0),point(u+sign*.18,y+4.24,v1),.11)
                beam(mesh,silver,point(u+sign*1.06,y+.24,v0+.26),point(u+sign*1.06,y+1.18,v0+.26),.05)
    block(silver,0,width,0,depth,32,38.6)
    soffit=[point(x,31.99,z) for x,z in ((0,0),(width,0),(width,depth),(0,depth))]
    mesh.quad(facing,*soffit,[(0,0),(width/12,0),(width/12,depth/7),(0,depth/7)])
    for v in (-.04,depth+.04):
        mesh.quad(transom,point(0,32,v),point(0,38.6,v),point(width,38.6,v),point(width,32,v),
                  [(0,1),(0,0),(1,0),(1,1)])
    block(red,width*.465,width*.565,depth*.38,depth*.59,.05,39.4)
    # Glass lift glazing and its exposed silver guides face the river.
    for u in (width*.476,width*.551):
        beam(mesh,silver,point(u,.2,depth*.602),point(u,38.75,depth*.602),.12)
    for floor in range(1,9):
        y=floor*4.36
        block(punched,width*.478,width*.549,depth*.591,depth*.600,y,y+.10)
    block(pane,width*.480,width*.548,depth*.60,depth*.635,2.3,7.9)
    for u in (width*.17,width*.76):
        # The two oval gantries stand clear of the silver cap in the elevation.
        pts=[point(u+3.4*math.cos(a),38.7+.52*math.sin(a),depth*.50+11.2*math.sin(a))
             for a in [math.tau*i/24 for i in range(25)]]
        for p,q in zip(pts,pts[1:]):
            beam(mesh,slate,p,q,.17)
    # The public staircase occupies the north lip of the plinth.
    for i in range(7):
        block(roof,-1,width+1,-4.2+i*.6,depth+.45,.04,.15+i*.15)
    for z in (3,depth-3):
        for x in range(0,round(width)-2,4):
            beam(mesh,cables,point(x,32.10,z),point(x+3.7,37.2,z),.12)
    for k,(u,v,y,rx,ry,rz,lean) in enumerate([
        (.74,.57,18.7,6.1,10.2,6.1,-.23),(.25,.43,22.7,5.6,4.55,7.1,-.27),(.26,.57,11.2,5.5,3.7,6.6,.11)]):
        x=u*width;z=v*depth
        rows,columns=14,32
        def shell(row,col):
            t=row/rows
            phi=-math.pi/2+math.pi*t
            theta=math.tau*col/columns
            taper=.81+.29*math.sin(phi) if k==0 else 1
            sx=rx*taper*math.cos(phi)*math.cos(theta)
            sy=ry*math.sin(phi)
            pos=point(x+sx*math.cos(lean)-sy*math.sin(lean),
                      y+sx*math.sin(lean)+sy*math.cos(lean),z+rz*taper*math.cos(phi)*math.sin(theta))
            return pos,(col/columns,(k+.006+.988*(1-t))/3)
        for i in range(rows):
            for j in range(columns):
                corners=[shell(i,j),shell(i+1,j),shell(i+1,j+1),shell(i,j+1)]
                for tri in ([(0,1,2)] if i==0 else [(0,2,3)] if i==rows-1 else [(0,1,2),(0,2,3)]):
                    mesh.triangle(pods,*(corners[m][0] for m in tri),[corners[m][1] for m in tri])
        for side in (-1,1):
            for end in (-1,1):
                beam(mesh,cables,point(x+side*rx*.52,y+ry*.73,z+end*rz*.28),
                     point(x+side*(rx+1.5),32,z+end*(rz+2.0)),.09)
        side=0 if x<width/2 else width
        lo,hi=sorted((x,side))
        block(silver,lo,hi,z-1.02,z+1.02,y-.56,y-.22)
        for edge_z in (z-1,z+1):
            beam(mesh,cables,point(lo,y+.77,edge_z),point(hi,y+.77,edge_z),.065)
            for i in range(1,math.ceil((hi-lo)/1.65)):
                cross=lo+i*1.65
                beam(mesh,cables,point(cross,y-.23,edge_z),point(cross,y+.77,edge_z),.046)
    boarding_hall(mesh,next(b for b in site["buildings"] if b["role"]=="observation"))
    build_quay(mesh,site["waterfront"])
