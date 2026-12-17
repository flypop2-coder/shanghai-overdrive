"""Meter-scale North Bund complex reconstructed from mapped envelopes and SOM's built project."""
from collections import defaultdict
from io import BytesIO
import math
import json
from pathlib import Path
from random import Random

import mapbox_earcut
import numpy as np
from PIL import Image, ImageDraw

from poly_one56_model import scan_leaves

TAU = math.tau


def mix(a, b, t):
    return tuple(x+(y-x)*t for x, y in zip(a, b))


def average(points):
    return tuple(sum(v)/len(points) for v in zip(*points))


def ccw(ring):
    points = [tuple(p) for p in ring]
    area = sum(a[0]*b[1]-b[0]*a[1] for a,b in edges(points))
    return points if area > 0 else points[::-1]


def edges(ring):
    return zip(ring, ring[1:]+ring[:1])


def resize(ring, center, factor):
    return [mix(center, p, factor) for p in ring]


def smooth(ring, trim=2.4, steps=3):
    """Round mapped polygon corners without interpolating through neighbouring plots."""
    result = []
    for i, p in enumerate(ring):
        a, b = ring[i-1], ring[(i+1) % len(ring)]
        ux,uz=p[0]-a[0],p[1]-a[1]
        vx,vz=b[0]-p[0],b[1]-p[1]
        denom=math.hypot(ux,uz)*math.hypot(vx,vz)
        if denom and (ux*vx+uz*vz)/denom > .988:
            result.append(tuple(p))
            continue
        before = mix(p,a,min(.29,trim/max(.01,math.dist(a,p))))
        after = mix(p,b,min(.29,trim/max(.01,math.dist(b,p))))
        for k in range(steps+1):
            t = k/steps
            result.append(mix(mix(before,p,t),mix(p,after,t),t))
    return result


def ellipse(center, rx, rz, steps=48, angle=0):
    c, s = math.cos(angle), math.sin(angle)
    return [(center[0]+rx*math.cos(a)*c-rz*math.sin(a)*s,
             center[1]+rx*math.cos(a)*s+rz*math.sin(a)*c)
            for a in (TAU*i/steps for i in range(steps))]


def elevation(ring, height):
    if isinstance(height, (int,float)):
        return [(x,height,z) for x,z in ring]
    return [(x,h,z) for (x,z),h in zip(ring,height)]


def band(mesh, material, bottom, top, texture=None):
    # Profiles have the same winding and vertex order. UV distance stays continuous around bends.
    u = texture[2] if texture else 0
    for i, (a,b) in enumerate(edges(bottom)):
        j = (i+1) % len(top)
        uv = None
        if texture:
            period, yperiod, _, voff = texture
            next_u = u + math.hypot(a[0]-b[0], a[2]-b[2])/period
            uv = [(round(x,5),round(voff-y/yperiod,5)) for x,y in
                  [(u,a[1]),(u,top[i][1]),(next_u,top[j][1]),(next_u,b[1])]]
            u = next_u
        mesh.quad(material,a,top[i],top[j],b,uv)


def horizontal_strip(mesh, mat, outside, inside, high, inner_high=None):
    outer = elevation(outside,high)
    inner = elevation(inside,high if inner_high is None else inner_high)
    for i,(a,b) in enumerate(edges(outer)):
        j = (i+1) % len(inner)
        mesh.quad(mat,a,inner[i],inner[j],b)


def ring_wall(mesh, mat, ring, low, high, texture=None):
    band(mesh,mat,elevation(ring,low),elevation(ring,high),texture)


def strut(mesh, mat, a, b, width):
    """Closed square tube, including diagonals on the exposed crowns and atrium."""
    axis = tuple(y-x for x,y in zip(a,b))
    size = math.hypot(*axis)
    if size < .001:
        return
    x,y,z = (v/size for v in axis)
    planar = math.hypot(x,z)
    side = (z/planar,0,-x/planar) if planar > .001 else (1,0,0)
    up = (y*side[2], z*side[0]-x*side[2], -y*side[0])
    offsets = [tuple((i*s+j*u)*width/2 for s,u in zip(side,up))
               for i,j in ((1,1),(-1,1),(-1,-1),(1,-1))]
    p = [tuple(x+y for x,y in zip(a,d)) for d in offsets]
    q = [tuple(x+y for x,y in zip(b,d)) for d in offsets]
    for i,(v,w) in enumerate(edges(p)):
        k=(i+1)%4
        mesh.quad(mat,v,w,q[k],q[i])


def png(im):
    file = BytesIO()
    im.save(file,'PNG',optimize=True)
    return file.getvalue()


# One fixed suite/room lighting plan per elevation and physical storey,
# listed from street to roof. A bit covers a group of glazed units behind
# one interior partition. The plans interpret the photographs, not tenancy data.
OFFICE_LIGHTS = (
    0xFBFF, 0x04C1, 0x0481, 0x0083, 0x0002, 0x3220, 0x0220, 0x0000,
    0x002C, 0x1024, 0x1804, 0x0840, 0x08C0, 0x0880, 0x0030, 0x8033,
    0x4031, 0x4200, 0x0208, 0x0000, 0x0618, 0x0490, 0x0080, 0x6081,
    0x2003, 0x0003, 0x0400, 0x0410, 0x0458, 0x0850, 0x8000, 0xC002,
    0x4006, 0x4004, 0x0000, 0x0188, 0x0108, 0x1B00, 0x0300, 0x0240,
    0x0040, 0x0041, 0x7081, 0x3000, 0x002C, 0x0828, 0x0808, 0x0020,
    0x0022, 0x0004, 0x0000, 0x40A0, 0x0080, 0x8180, 0x8100, 0x0140,
    0x0340, 0x2000, 0x2800, 0x0C00, 0x0401, 0x0003, 0x0000, 0x040C,
    0x0804, 0x0800,
)
HOTEL_LIGHTS = (
    0xFFFF, 0xDA93, 0xDC03, 0x3605, 0xE885, 0xA389, 0x3223, 0xC51B,
    0x926D, 0xC249, 0x3405, 0x42A5, 0xB585, 0xD249, 0x6927, 0x2291,
    0xC923, 0xE253, 0x508D, 0xA319, 0xE985, 0x890D, 0x2099, 0x8809,
    0xC267, 0x9953, 0xE18B, 0x8445, 0x3925, 0xA693, 0xC205, 0xC96D,
    0x9393, 0x64A1, 0xE189, 0x8511, 0xB003, 0x9103, 0x3421,
)


def tower_atlas(building):
    """One entire elevation unwrapped per tower, with one row per floor."""
    hotel = building['kind'] == 'hotel'
    lighting = HOTEL_LIGHTS if hotel else OFFICE_LIGHTS
    floors = building['levels']
    if len(lighting) != floors:
        raise ValueError(f"{building['name']}: the lighting plan must cover all {floors} floors")
    bay_w, row_h = 8, 20
    suite_width = 6 if hotel else 8
    bays = 16 * suite_width
    size = (bays * bay_w, floors * row_h)
    skin, glow = Image.new('RGB', size), Image.new('RGB', size)
    day, night = ImageDraw.Draw(skin), ImageDraw.Draw(glow)
    glass = (102,122,127) if hotel else (91,113,118)
    slab = (154,163,161) if hotel else (154,161,157)
    office_tints = ((195,187,162), (170,183,183), (211,200,172))
    hotel_tints = ((238,192,133), (225,173,114), (213,190,154))
    for row, lit_suites in enumerate(lighting):
        y = (floors - row - 1) * row_h
        service = row + 1 in building['facade']['screenRows']
        slab_h = (2 if row == 0 else 5) if hotel else (2 if row == 0 else 6)
        pane_end = y + row_h - slab_h - 1
        for bay in range(bays):
            x = bay * bay_w
            suite, pane = divmod(bay, suite_width)
            # Two flanks share a window frame at each joint. The light across
            # the glass changes continuously, with blinds inside individual rooms.
            angle = TAU * (bay + .5) / bays
            shade = round(5*math.sin(3*angle + .4) + 3*math.cos(angle - row*.023))
            for h in range(pane_end-y+1):
                value = shade + round((1 - h/(pane_end-y)) * 5)
                day.line((x,y+h,x+bay_w-1,y+h),fill=tuple(v+value for v in glass))
            if service:
                day.rectangle((x,y+1,x+bay_w-1,pane_end),fill=(78,91,93))
                for h in range(y+3,pane_end,3):
                    day.line((x,h,x+bay_w-1,h),fill=(115,123,121))
            else:
                # Day, drawn drapes and night emission share exactly the same
                # room boundary and blind height. Unlit rooms retain dark glass.
                blind = (suite*17 + row*5 + (row//4)*3) % 13
                covered = hotel and ((pane == 0 and blind < 10) or (pane == suite_width-1 and blind < 7))
                lowered = 0 if hotel or row == 0 or blind > 5 else blind+2
                if covered:
                    day.rectangle((x+1,y+1,x+bay_w-1,pane_end),fill=(125+shade,134+shade,132+shade))
                elif lowered:
                    day.rectangle((x+1,y+1,x+bay_w-1,y+lowered),fill=(124+shade,135+shade,132+shade))
                if lit_suites & (1 << suite):
                    tint = (hotel_tints if hotel else office_tints)[(suite + row//5) % 3]
                    strength = (.74 if hotel else .64) + .06 * ((suite + row//2) % 4)
                    lamp_at = .36 if (suite + row) % 3 else .66
                    strength *= 1 - (.39 if hotel else .28)*abs((pane+.5)/suite_width-lamp_at)
                    hot = tuple(round(v*strength) for v in tint)
                    if covered:
                        cool = tuple(round(v*.33) for v in hot)
                        night.rectangle((x+1,y+1,x+bay_w-1,pane_end),fill=cool)
                        night.line((x+4,y+1,x+4,pane_end),fill=tuple(round(v*.42) for v in hot))
                    else:
                        night.rectangle((x+1,y+1,x+bay_w-1,pane_end),fill=hot)
                        night.rectangle((x+1,pane_end-2,x+bay_w-1,pane_end),fill=tuple(round(v*.58) for v in hot))
                        if lowered:
                            night.rectangle((x+1,y+1,x+bay_w-1,y+lowered),fill=tuple(round(v*.29) for v in hot))
            day.line((x,y,x,pane_end),fill=(55,69,73))
            day.rectangle((x,pane_end+1,x+bay_w-1,y+row_h-1),fill=slab)
            day.line((x,pane_end+1,x+bay_w-1,pane_end+1),fill=(177,183,179))
            day.line((x,y+row_h-1,x+bay_w-1,y+row_h-1),fill=(81,96,99))
            if bay % 2 == 0:
                day.line((x,pane_end+2,x,y+row_h-2),fill=(126,138,138))
            if row:
                # Shielded strips wash the outside of the aluminium slab,
                # independent of occupancy behind it. Bake the actual width of
                # the spill so subpixel LEDs stay visible across the river.
                north = .5 + .5*math.cos(angle - .72)
                sky = row/(floors-1)
                if hotel:
                    hue = (125-14*sky, 109+31*sky, 182+29*sky)
                    exposure = .66 + .34*north
                else:
                    hue = (107+16*sky, 76+34*sky, 152+49*sky)
                    exposure = (.58 + .42*north) * (.60+.40*sky)
                for h in range(slab_h):
                    spill = (.26 + .74*(h/(slab_h-1))**1.5) * exposure
                    night.line((x,pane_end+1+h,x+bay_w-1,pane_end+1+h),
                               fill=tuple(round(v*spill) for v in hue))
    # Illumination needs much less resolution than the fine daytime mullions.
    glow = glow.resize((glow.width//2, glow.height//2), Image.Resampling.BOX)
    return tuple(png(img.quantize(colors=128, dither=Image.Dither.NONE)) for img in (skin,glow))


def storey_band(mesh, material, bottom, top, columns, level, floors):
    low, high = 1-level/floors, 1-(level+1)/floors
    for i,(a,b) in enumerate(edges(bottom)):
        j=(i+1)%len(bottom)
        u,v=columns[i:i+2]
        mesh.quad(material,a,top[i],top[j],b,[(u,low),(u,high),(v,high),(v,low)])


def facade_columns(ring):
    # A unit stays over the unit below as the office plan curves and tapers.
    distances = [0.]
    for a,b in edges(ring):
        distances.append(distances[-1] + math.dist(a,b))
    return [round(d/distances[-1],6) for d in distances]


def retail_atlas():
    cell_w, cell_h, nx, ny = 40,56,12,4
    skin = Image.new('RGB',(cell_w*nx,cell_h*ny))
    glow = Image.new('RGB',skin.size)
    day, night = ImageDraw.Draw(skin), ImageDraw.Draw(glow)
    rng=Random(9494)
    r,g,b = (84,108,111)
    for j in range(ny):
        y = j*cell_h
        col = 0
        while col < nx:
            count = min(rng.choice((1,2,2,3,4)),nx-col)
            occupied = rng.random() < .68
            shade = rng.randint(-17,17)
            tone = rng.choice([(213,179,129),(196,185,165),(155,179,181),(228,210,161)])
            for k in range(count):
                x = (col+k)*cell_w
                v = shade+rng.randint(-7,7)
                for h in range(cell_h):
                    streak = (cell_h-h)/cell_h*11 + 1.65*math.sin(h*.26) + v
                    day.line((x,y+h,x+cell_w-1,y+h),fill=tuple(max(0,min(255,round(c+streak))) for c in (r,g,b)))
                day.rectangle((x,y,x+1,y+cell_h-1),fill=(53,63,67))
                day.line((x+2,y+1,x+2,y+cell_h-2),fill=(132,147,150))
                if rng.random()<.4:
                    bh=rng.randint(4,25)
                    day.rectangle((x+3,y+1,x+cell_w-2,y+bh),fill=(120+v,128+v,127+v))
                    for h in range(3,bh,4):
                        day.line((x+3,y+h,x+cell_w-2,y+h),fill=(110+v,118+v,119+v))
                day.line((x+cell_w//2,y+13,x+cell_w//2,y+cell_h-2),fill=(76,87,90),width=2)
                day.line((x,y+12,x+cell_w-1,y+12),fill=(104,114,112))
                if occupied:
                    intensity=rng.uniform(.46,.90)
                    tint=tuple(int(ch*intensity) for ch in tone)
                    night.rectangle((x+3,y+3,x+cell_w-2,y+cell_h-4),fill=tint)
                    night.rectangle((x+3,y+cell_h-10,x+cell_w-2,y+cell_h-4),fill=tuple(int(ch*.64) for ch in tint))
                    if rng.random()<.33:
                        night.rectangle((x+3,y+2,x+cell_w-2,y+rng.randint(8,22)),fill=tuple(int(ch*.47) for ch in tint))
            col+=count
        # Framed entrance doors and the coloured art panels on the actual shopping street.
        for k in range(nx):
            x=k*cell_w
            if (k+2*j)%6==2:
                colours=[(54,132,134),(196,115,80),(166,167,103),(148,119,146)]
                c=colours[(k+j)%4]
                day.rectangle((x+4,y+11,x+cell_w-4,y+cell_h-4),fill=c)
                day.polygon([(x+4,y+18),(x+19,y+12),(x+32,y+31),(x+20,y+45)],fill=(int(c[0]*.60),int(c[1]*.78),int(c[2]*.82)))
                day.ellipse((x+13,y+15,x+20,y+22),fill=(216,194,154))
                day.line((x+8,y+cell_h-10,x+25,y+cell_h-10),fill=(210,202,186),width=1)
                night.rectangle((x+4,y+11,x+cell_w-4,y+cell_h-4),fill=tuple(int(v*.38) for v in c))
            else:
                day.line((x+5,y+4,x+cell_w-5,y+4),fill=(185,174,144))
                day.line((x+cell_w//2+3,y+35,x+cell_w//2+3,y+42),fill=(179,184,179),width=1)
                if (k+j)%3:
                    day.rectangle((x+4,y+cell_h-8,x+cell_w-4,y+cell_h-7),fill=(118,120,111))
    return png(skin),png(glow)


def paving_texture():
    size=192
    rng=Random(21464)
    image=Image.new('RGB',(size,size))
    draw=ImageDraw.Draw(image)
    for row in range(8):
        for col in range(-1,5):
            x=col*48+(row%2)*24
            v=rng.choice((-5,-3,0,1,3,5))
            draw.rectangle((x,row*24,x+47,row*24+23),fill=(161+v,161+v,154+v))
            draw.line((x,row*24,x+48,row*24),fill=(124+v,126+v,122+v))
            draw.line((x,row*24,x,row*24+24),fill=(136+v,136+v,130+v))
    px=image.load()
    for y in range(size):
        for x in range(size):
            noise=rng.randrange(-9,10)
            px[x,y]=tuple(v+noise for v in px[x,y])
    return png(image)


def tiled_ground(mesh,mat,ring,y):
    # The metro entrances and the curved public court share exact openings
    # with the street tiles and the two pedestrian decks.
    plan = json.loads((Path(__file__).with_name('surveys') / 'magnolia-station.json').read_text())
    rings = [ring,plan['court']['cut'],plan['passage']['cut'],plan['ring']['hotel']['cut']]
    rings.extend(e['cut'] for e in plan['entrances'] if e['id'] in (2, 3))
    flat = np.concatenate([np.asarray(p, dtype=np.float64) for p in rings])
    ends = np.cumsum([len(p) for p in rings], dtype=np.uint32)
    faces = mapbox_earcut.triangulate_float64(flat, ends).reshape(-1, 3)
    for i,j,k in faces:
        a,b,c=flat[i],flat[j],flat[k]
        if (b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]):
            b,c=c,b
        pts=[(x,y,z) for x,z in (a,b,c)]
        uv=[((x*.86-z*.51)/5.2,(x*.51+z*.86)/5.2) for x,_,z in pts]
        mesh.triangle(mat,*pts,uv=uv)


def make_materials(mesh):
    finishes = {
        'rim':('#b7bcb7',.45,.40), 'reveal':('#5b686b',.18,.56),
        'crown':('#afb6b8',.52,.36), 'steel':('#d1d1c7',.35,.40),
        'aluminum':('#aca9a0',.38,.48), 'champagne':('#ad9576',.38,.44),
        'louver':('#696e6b',.25,.60), 
        'terrace':('#afa99a',.02,.80), 'concrete':('#827f74',.02,.81),
        'hedge':('#58664b',.00,.91),
        
        'wood':('#746e58',.00,.85), 'water':('#5ea3ac',.35,.22),
        'poolTile':('#ceccc0',.03,.67), 'atriumGlass':('#73969c',.56,.30),
        'pavilionGlass':('#899b9b',.46,.33), 'stage':('#6a7377',.38,.50),
        'darkMetal':('#454d50',.26,.55), 'sunshade':('#aa5555',.03,.80),
    }
    material = {key:mesh.material('SMP '+key,c,m,r) for key,(c,m,r) in finishes.items()}
    material['granite']=mesh.material('SMP sawn grey granite','#ffffff',.025,.85,texture=paving_texture())
    material['windGlass']=mesh.material('SMP deck glass balustrade','#adc5c6',.12,.20)
    glazing=mesh.materials[material['windGlass']]
    glazing['alphaMode']='BLEND'
    glazing['pbrMetallicRoughness']['baseColorFactor'][3]=.22
    material['foliage']=mesh.material('SMP scanned terrace trees','#ffffff',0,.94,texture=scan_leaves())
    mesh.materials[material['foliage']].update(alphaMode='MASK',alphaCutoff=.25)
    towers = {b['kind']: b for b in mesh.site['buildings'] if b['kind'] in ('office','hotel')}
    for style,metal,rough,glow in [('office',.43,.27,'#d1d2c8'),('hotel',.41,.30,'#e3d9c8'),('retail',.27,.39,'#c3ae94')]:
        base,emissive = retail_atlas() if style == 'retail' else tower_atlas(towers[style])
        material[style]=mesh.material('SMP '+style+' curtain glass','#ffffff',metal,rough,
                                      emissive=glow,texture=base,emissive_texture=emissive)
    for key,c,e in [('crownLight','#c2c6d0','#dce8ff'),('mallLight','#b5ac8e','#ac936c'),
                    ('led','#a9acb5','#9f8bcf'),('hotelRim','#a5a9b4','#adb7ed'),
                    ('crownWash','#9aa8ad','#8886bc'),('pavilionWash','#a5b6bb','#498ba0'),
                    ('sign','#e1e4e8','#d6e3ff')]:
        material[key]=mesh.material('SMP '+key,c,.18,.45,emissive=e)
    for key, role in [('office','office-media-glass'),('led','media-led-rail'),('crownLight','petal-rim')]:
        mesh.materials[material[key]]['extras']={'lujiazui':{'landmark':'sinar-mas-plaza','role':role}}
    return material


def rise(start, end, value):
    t = max(0,min(1,(value-start)/(end-start)))
    return t*t*(3-2*t)


def tower_profiles(building):
    corners = ccw([building['ring'][k] for k in building['cornerIndices']])
    center = average(corners)
    # The overhead photograph of The Stage shows approximately equal roof axes.
    # The mapped entrance is longer on the NNE/SSW side. Reconcile the profiles
    # progressively above the lobby, keeping the registered ground corners.
    pairs=[(a,b) for a,b in edges(corners)]
    a,b=max(pairs,key=lambda pair: math.dist(*pair))
    length=math.dist(a,b)
    long_axis=((b[0]-a[0])/length,(b[1]-a[1])/length)
    # Each station keeps a facade normal and a location along its four petal edges.
    # Rounded corners remain radial, while each concave face bows progressively inward.
    stations = []
    for i,corner in enumerate(corners):
        prev,nxt = corners[i-1],corners[(i+1)%4]
        a=mix(corner,prev,4.9/math.dist(corner,prev))
        b=mix(corner,nxt,4.9/math.dist(corner,nxt))
        end=mix(nxt,corner,4.9/math.dist(corner,nxt))
        for k in range(4):
            t=k/4
            p=mix(mix(a,corner,t),mix(corner,b,t),t)
            stations.append((p,(0,0),0))
        dx,dz=nxt[0]-corner[0],nxt[1]-corner[1]
        length=math.hypot(dx,dz)
        normal=(-dz/length,dx/length)
        for k in range(14):
            t=k/14
            p=mix(b,end,t)
            wave=math.sin(t*math.pi)**1.84
            stations.append((p,normal,wave))
    def section(h,lip=0):
        narrow=rise(145,310,h)
        scale=1 + .039*rise(8,130,h) - .102*narrow
        # Slabs and desks remain level. The sculpted variation in *height*
        # belongs to the crown blades above the last row of inhabited glass.
        dip=7.8*rise(building['facade']['glazingTop'],building['height'],h)
        points=[]; levels=[]
        for p,n,fac in stations:
            plan=mix(center,p,scale)
            dish=(1.5+1.05*narrow)*fac
            q=(plan[0]+n[0]*dish,plan[1]+n[1]*dish)
            long_distance=sum((q[j]-center[j])*long_axis[j] for j in (0,1))
            shorten=long_distance*(.035*rise(10,132,h)+.20*rise(145,315,h))
            q=(q[0]-shorten*long_axis[0],q[1]-shorten*long_axis[1])
            # At crown height the plan is almost square. The narrower
            # pair of petals leaves room for the two outboard stairs.
            lateral=(q[0]-center[0])*long_axis[1]-(q[1]-center[1])*long_axis[0]
            extension=lateral*.074*narrow
            q=(q[0]+extension*long_axis[1],q[1]-extension*long_axis[0])
            norm=math.dist(center,q)
            q=(q[0]+(q[0]-center[0])*lip/norm,q[1]+(q[1]-center[1])*lip/norm)
            points.append(q);levels.append(h-dip*fac)
        return points,levels
    return section,center


def office_tower(mesh, building, m):
    section,center=tower_profiles(building)
    def at(h,lip=0):
        ring,levels=section(h,lip)
        return elevation(ring,levels)
    height=building['height']
    floors=building['levels']
    lobby=building['facade']['lobbyHeight']
    start=building['facade']['glazingTop']
    storeys=[0.] + [lobby+i*(start-lobby)/(floors-1) for i in range(floors)]
    columns=facade_columns(section(lobby)[0])
    for level,(lo,h) in enumerate(zip(storeys,storeys[1:])):
        storey_band(mesh,m['office'],at(lo),at(h),columns,level,floors)
        depth=.37+.09*rise(170,285,h)
        band(mesh,m['reveal'],at(h-.18),at(h-.095,depth))
        band(mesh,m['led'] if h>lobby else m['rim'],at(h-.095,depth),at(h,depth))
        band(mesh,m['rim'],at(h,depth),at(h+.08))
    # Seven upper shading blades follow the petal-shaped section rather than forming a flat lid.
    for k in range(7):
        h=start+(height-start)*((k+1)/7)
        last=start+(height-start)*(k/7)
        depth=.85+1.45*(k/6)**1.4
        band(mesh,m['louver'],at(last,-.1),at(h-.69,-.1))
        band(mesh,m['crownWash'] if k>=3 else m['reveal'],at(h-1.65,-.04),at(h-.58,depth))
        band(mesh,m['crownLight'] if k>=3 else m['crown'],at(h-.58,depth),at(h,depth))
        if k<3:
            band(mesh,m['crownLight'],at(h-.24,depth+.024),at(h,depth+.024))
        outer,levels=section(h,depth)
        inner,_=section(h,-.12)
        horizontal_strip(mesh,m['crownLight'] if k>=5 else m['crown'],outer,inner,levels)
    # The accessible roof, coloured stairways and transfer level above
    # this support shell are streamed together by magnolia-stage.js.
    ring,levels=section(height,-.13)
    lower=resize(ring,center,.68)
    band(mesh,m['crown'],elevation(ring,levels),elevation(lower,305.5))
    # Fine joints between the radial metal panels catch the light when
    # visitors look down over the parapet of the observation deck.
    for p,q,h in zip(ring,lower,levels):
        strut(mesh,m['steel'],(p[0],h+.015,p[1]),(q[0],305.52,q[1]),.035)
    mesh.cap(m['stage'],lower,305.5)
    lower=ellipse(center,16.7,16.7,56)
    core=ellipse(center,15.6,15.6,56)
    ring_wall(mesh,m['louver'],core,305.5,311.32)
    for i in range(24):
        a=TAU*i/24
        for hand in (-1,1):
            b=a+hand*TAU/24
            strut(mesh,m['steel'],(center[0]+16.5*math.cos(a),307,center[1]+16.5*math.sin(a)),
                  (center[0]+16.5*math.cos(b),311.06,center[1]+16.5*math.sin(b)),.26)
    ring_wall(mesh,m['crown'],lower,310.96,311.37)
    mesh.cap(m['stage'],lower,311.37)


def hotel_tower(mesh, building, m):
    ring=ccw(smooth(building['ring'],3,1))
    center=average(building['ring'])
    base=building['facade']['lobbyHeight']
    top=building['structuralRoof']
    floors=building['levels']
    columns=facade_columns(ring)
    lip=resize(ring,center,1.017)
    heights=[0.] + [base+i*(top-base)/(floors-1) for i in range(floors)]
    for level,(lo,h) in enumerate(zip(heights,heights[1:])):
        storey_band(mesh,m['hotel'],elevation(ring,lo),elevation(ring,h),columns,level,floors)
        band(mesh,m['rim'],elevation(ring,h-.21),elevation(lip,h-.09))
        ring_wall(mesh,m['hotelRim'],lip,h-.09,h)
        horizontal_strip(mesh,m['rim'],lip,ring,h)
    # The service spine sits on the concave, land-facing side. Its pale vertical screen
    # contrasts with the fully glazed sweep of river-facing rooms.
    path=[(-398.15,-2765.2),(-392.95,-2768.9),(-387.16,-2773.54),(-382.94,-2777.5),(-380.04,-2782.12),(-377.43,-2786.13),(-376.18,-2791.15)]
    for i,(a,b) in enumerate(zip(path,path[1:])):
        for j in range(4):
            c,d=mix(a,b,j/4),mix(a,b,(j+1)/4)
            e=mix(c,d,.925)
            ringcolor=m['rim'] if i in (0,5) else m['steel']
            mesh.quad(ringcolor,(c[0],11,c[1]),(c[0],top,c[1]),(e[0],top,e[1]),(e[0],11,e[1]))
        for y in (26.4,64.1,107.2,146.5):
            strut(mesh,m['louver'],(a[0]-.08,y,a[1]-.08),(b[0]-.08,y,b[1]-.08),.15)
    mesh.cap(m['stage'],ring,top)
    topRing=resize(ring,center,.992)
    # The hotel terminates in an open steel crown. Its perimeter carries narrow horizontal rails.
    inner_screen=resize(ring,center,.957)
    for i in range(13):
        h=top+.20+.59*i
        ring_wall(mesh,m['louver'],inner_screen,h,h+.27)
    for h in [top+.10,166.6,169.3,building['height']-.25]:
        lip=resize(topRing,center,1.018)
        ring_wall(mesh,m['steel'],lip,h,h+.22)
        if h > 168:
            ring_wall(mesh,m['hotelRim'],resize(lip,center,1.002),h+.07,h+.17)
    truss=ccw(building['ring'])
    for a,b in edges(truss):
        n=max(1,round(math.dist(a,b)/4.6))
        for j in range(n):
            p,q=mix(a,b,j/n),mix(a,b,(j+1)/n)
            mid=mix(p,q,.5)
            for v in (p,q):
                strut(mesh,m['steel'],(v[0],top+.15,v[1]),(mid[0],building['height']-.12,mid[1]),.28)
    for center,r in [((-375,-2782),2.1),((-387,-2767),1.9),((-376,-2775),1.6)]:
        mesh.prism(m['concrete'],ellipse(center,r,r,12),top,top+1.1)


def retail_wing(mesh, building, m, ground_only=False):
    ring=ccw(smooth(building['ring'],2.25,2))
    base=building.get('base',0)
    high=building['height']
    # Offset each facade by its own normal. Scaling a concave footprint about its
    # centre would invert setbacks on the open shopping street.
    expanded=[]
    for i,p in enumerate(ring):
        a,b=ring[i-1],ring[(i+1)%len(ring)]
        ux,uz=b[0]-a[0],b[1]-a[1]
        n=max(.01,math.hypot(ux,uz))
        expanded.append((p[0]+uz*.34/n,p[1]-ux*.34/n))
    num = 1 if ground_only else max(2,round((high-base)/5.1))
    step=(high-base)/num
    for i in range(num):
        floor=base+i*step
        soffit=floor+step*.69
        if i and building['kind']=='courtWing':
            soffit=floor+step*.59
        ring_wall(mesh,m['retail'],ring,floor,soffit,(27.6,step*4,.2+i*.18,base/(step*4)))
        horizontal_strip(mesh,m['reveal'],expanded,ring,soffit)
        ring_wall(mesh,m['aluminum'],expanded,soffit,floor+step)
        ring_wall(mesh,m['reveal'],expanded,soffit+.53,soffit+.59)
        if building['kind'] in ('courtWing','eastGarden') or i==0:
            ring_wall(mesh,m['mallLight'],expanded,soffit+.02,soffit+.095)
    if ground_only:
        return
    mesh.cap(m['terrace'],ring,high)
    # Low roof edge and continuous cap distinguish garden terraces in elevated views.
    ring_wall(mesh,m['aluminum'],expanded,high,high+.55)
    horizontal_strip(mesh,m['rim'],expanded,ring,high+.55)


def rainbow_pavilion(mesh,building,m):
    center=building['center']
    ring=ccw(building['ring'])
    # The exhibition pavilion is an asymmetric glass shell under separate horizontal
    # perforated fins, with a glazed oculus. It has no flat cylinder roof.
    def loop(t):
        s=.72+.30*math.sin(math.pi*(.16+.70*t))
        s-=.30*t**3
        return [(center[0]+(p[0]-center[0])*s+2.0*t,
                 center[1]+(p[1]-center[1])*s-2.1*t) for p in ring]
    low=10.5
    total=building['height']-low
    last=0
    for j in range(1,15):
        t=j/14
        ring0,ring1=loop(last),loop(t)
        y0,y1=low+total*last,low+total*t
        band(mesh,m['pavilionGlass'],elevation(ring0,y0),elevation(ring1,y1))
        outer=resize(ring1,average(ring1),1.037)
        band(mesh,m['aluminum'],elevation(ring1,y1-.56),elevation(outer,y1-.24))
        ring_wall(mesh,m['pavilionWash'],outer,y1-.24,y1)
        horizontal_strip(mesh,m['rim'],outer,ring1,y1)
        last=t
    rim=loop(1)
    oculus=resize(rim,average(rim),.74)
    horizontal_strip(mesh,m['rim'],rim,oculus,building['height'],building['height']-.7)
    mesh.cap(m['atriumGlass'],oculus,building['height']-.71)
    for i in range(0,len(oculus)//2,2):
        p,q=oculus[i],oculus[-1-i]
        strut(mesh,m['steel'],(p[0],56.39,p[1]),(q[0],56.39,q[1]),.14)


def atrium_roof(mesh,atrium,m):
    axis,widths=atrium['axis'],atrium['widths']
    # Ribbed, curved skylight between the office and the landscaped retail roof.
    stations=[]
    for i in range(len(axis)-1):
        for k in range(4):
            t=k/4
            stations.append((*mix(axis[i],axis[i+1],t),widths[i]*(1-t)+widths[i+1]*t))
    stations.append((*axis[-1],widths[-1]))
    rows=[]
    for i,(x,z,w) in enumerate(stations):
        a,b=stations[max(0,i-1)],stations[min(i+1,len(stations)-1)]
        length=math.hypot(b[0]-a[0],b[1]-a[1])
        nx,nz=(b[1]-a[1])/length,(a[0]-b[0])/length
        row=[]
        for j in range(13):
            f=(j-6)/6
            y=16.22+(1-f*f)*(.16+4.9*w/14)
            row.append((x+nx*w*f,y,z+nz*w*f))
        rows.append(row)
    for i,(a,b) in enumerate(zip(rows,rows[1:])):
        for j in range(12):
            mesh.quad(m['atriumGlass'],a[j],a[j+1],b[j+1],b[j])
            if i%2==0:
                strut(mesh,m['steel'],a[j],a[j+1],.15 if i%4 else .24)
            if i%3==0 and j%2==0:
                strut(mesh,m['rim'],a[j],b[j+1],.13)
        for j in range(0,13,2):
            strut(mesh,m['rim'],a[j],b[j],.16)


def planted_bed(mesh,ring,y,m,rng,trees=True):
    ring=ccw(smooth(ring,.68,1))
    mesh.prism(m['concrete'],ring,y+.02,y+.43)
    center=average(ring)
    inner=resize(ring,center,.96)
    mesh.prism(m['hedge'],inner,y+.43,y+.70)
    # Soft-edged scanned tree crowns and smaller shrub groups follow the actual beds,
    # with a top projection for the observation deck and the X2 overhead view.
    count=min(len(ring)+1,13) if trees else 7
    for i in range(count):
        p=mix(center,ring[(i*7+2)%len(ring)],rng.uniform(.30,.84))
        tree=trees and i%3==0
        h=rng.uniform(3.1,6.9) if tree else rng.uniform(.8,2.1)
        w=h*rng.uniform(.74,1.08) if tree else h*rng.uniform(1.18,1.72)
        angle=rng.uniform(0,TAU)
        ground=y+.57
        for face in range(3):
            c,sn=math.cos(angle+face*math.pi/3),math.sin(angle+face*math.pi/3)
            left=(p[0]-w*c*.52,p[1]-w*sn*.52)
            right=(p[0]+w*c*.52,p[1]+w*sn*.52)
            u0,u1=(face%2+.004)/3,(face%2+.996)/3
            mesh.quad(m['foliage'],(left[0],ground+h,left[1]),(right[0],ground+h,right[1]),
                      (right[0],ground,right[1]),(left[0],ground,left[1]),[(u0,.004),(u1,.004),(u1,.996),(u0,.996)])
        top=ellipse(p,w*.46,w*.46,4,angle)
        for j,(a,b) in enumerate(edges(top)):
            def top_uv(q):return ((2.5+(q[0]-p[0])/w)/3,.5+(q[1]-p[1])/w)
            mesh.triangle(m['foliage'],(a[0],ground+h*.69,a[1]),(p[0],ground+h*.9,p[1]),(b[0],ground+h*.69,b[1]),
                          [top_uv(a),(2.5/3,.5),top_uv(b)])
        if tree:
            strut(mesh,m['wood'],(p[0],ground,p[1]),(p[0]+.05,ground+h*.42,p[1]+.1),.13)


def terrace_pool(mesh,site,m):
    ring=ccw(smooth(site['pool'],1.1,3))
    center=average(ring)
    coping=resize(ring,center,1.04)
    mesh.prism(m['poolTile'],coping,15.01,15.18)
    mesh.prism(m['water'],ring,15.18,15.21)
    across=(-.88,.48); away=(-.48,-.88)
    for i in range(6):
        p=(-289.2+i*across[0]*3.5,-2694.3+i*across[1]*3.5)
        deck=[(p[0]+u*across[0]+v*away[0],p[1]+u*across[1]+v*away[1])
              for u,v in [(-.51,-.9),(.51,-.9),(.51,.88),(-.51,.88)]]
        mesh.prism(m['poolTile'],deck,15.2,15.47)
        if i%2:
            q=(p[0]+1.45*away[0],p[1]+1.45*away[1])
            strut(mesh,m['steel'],(q[0],15.12,q[1]),(q[0],17.5,q[1]),.09)
            umb=ellipse(q,1.22,1.22,8)
            for a,b in edges(umb):
                mesh.triangle(m['sunshade'],(a[0],17.44,a[1]),(q[0],17.87,q[1]),(b[0],17.44,b[1]))
    # Curved pool-side bar and pale deck canopy in the west corner.
    bar=ellipse((-303.9,-2697.6),3.1,2.4,24,-.51)
    mesh.prism(m['champagne'],bar,15.04,17.35)
    awning=ellipse((-303.6,-2697.3),6,4,36,-.51)
    mesh.prism(m['poolTile'],awning,17.35,17.68)


def sign_w(mesh,center,direction,base,width,height,m):
    dx,dz=direction
    scale=math.hypot(dx,dz)
    dx,dz=dx/scale,dz/scale
    outline=[(-.50,1),(-.353,1),(-.212,.30),(-.05,.90),(.053,.90),(.214,.30),
             (.353,1),(.50,1),(.283,0),(.158,0),(0,.596),(-.158,0),(-.283,0)]
    thick=.18
    def face(depth):
        return [(center[0]+dx*x*width-dz*depth,base+y*height,center[1]+dz*x*width+dx*depth)
                for x,y in outline]
    front,back=face(thick/2),face(-thick/2)
    triangles=mapbox_earcut.triangulate_float64(np.asarray(outline,dtype='float64'),np.array([len(outline)],dtype='uint32'))
    for i,j,k in triangles.reshape(-1,3):
        mesh.triangle(m['sign'],front[i],front[j],front[k])
        mesh.triangle(m['steel'],back[k],back[j],back[i])
    for i,(a,b) in enumerate(edges(front)):
        j=(i+1)%len(front)
        mesh.quad(m['steel'],a,b,back[j],back[i])


def precinct_detail(mesh,m):
    # The west court descends two floors. Its flights and cantilevered
    # landings are generated from the same walking contours in the game.
    # Four rows of real exposed roof plant above the north-east commercial wing.
    center=(-161.0,-2887.1); axis=(.91,-.4146); side=(.4146,.91)
    def local(u,v):
        return (center[0]+u*axis[0]+v*side[0],center[1]+u*axis[1]+v*side[1])
    for u in (-7.0,-2.2,2.6,7.4):
        pod=[local(u+du,dv) for du,dv in [(-1.85,-3.7),(1.85,-3.7),(1.85,3.7),(-1.85,3.7)]]
        mesh.prism(m['louver'],pod,25.72,27.05)
        for v in (-1.7,1.7):
            p=local(u,v)
            fan=ellipse(p,1.38,1.38,14)
            mesh.prism(m['reveal'],fan,27.05,27.22)
            for angle in (0,math.pi/3,2*math.pi/3):
                cx,cz=.88*math.cos(angle),.88*math.sin(angle)
                strut(mesh,m['louver'],(p[0]-cx,27.25,p[1]-cz),(p[0]+cx,27.25,p[1]+cz),.16)
    # Compact, softly rounded common rooms punctuate the roof gardens.
    for p,rx,rz,angle,h in [((-329.0,-2741.2),4.1,3.4,.32,25.5),
                            ((-337.2,-2713.0),3.3,2.8,-.48,25.5)]:
        ring=ellipse(p,rx,rz,24,angle)
        ring_wall(mesh,m['retail'],ring,h+.03,h+2.85,(27.6,20,0,0))
        mesh.prism(m['champagne'],resize(ring,p,1.03),h+2.85,h+3.13)


def smooth_reflections(mesh,materials):
    # The GLB writer shares vertices only when their complete attributes agree.
    # Blend normals across neighbouring curved panels, retaining hard joints,
    # authored UV seams, and the sharp edges on the individual metallic blades.
    for (mat,uv),(_,verts,indices) in list(mesh.batches.items()):
        if mat not in materials:
            continue
        normals=defaultdict(set)
        for v in verts:
            normals[v[:3]].add(v[3:6])
        remap={};result=[];keys={};cache={}
        for i,v in enumerate(verts):
            cache_key=v[:6]
            n=cache.get(cache_key)
            if n is None:
                nearby=[w for w in normals[v[:3]] if sum(a*b for a,b in zip(v[3:6],w))>.80]
                total=tuple(map(sum,zip(*nearby)))
                length=math.hypot(*total)
                n=tuple(round(value/length,5) for value in total)
                cache[cache_key]=n
            vertex=(*v[:3],*n,*v[6:])
            idx=keys.get(vertex)
            if idx is None:
                idx=len(result);keys[vertex]=idx;result.append(vertex)
            remap[i]=idx
        mesh.batches[mat,uv]=(keys,result,[remap[i] for i in indices])


def build(mesh,site):
    material=make_materials(mesh)
    tiled_ground(mesh,material['granite'],site['ground'],.052)
    arcade = Path(__file__).with_name('surveys') / 'magnolia-arcade.json'
    contours = json.loads(arcade.read_bytes())
    parts = contours['parts']
    for i, building in enumerate(site['buildings']):
        kind=building['kind']
        if kind=='office':
            office_tower(mesh,building,material)
        elif kind=='hotel':
            hotel_tower(mesh,building,material)
        elif kind=='pavilion':
            rainbow_pavilion(mesh,building,material)
        else:
            for j,ring in enumerate(parts.get(str(i), [building['ring']])):
                wing=dict(building,ring=ring)
                if i==3 and j==0:
                    for ground in contours['hotel']['ground']:
                        retail_wing(mesh,dict(wing,ring=ground,height=5.),material,True)
                    wing['base']=5.
                retail_wing(mesh,wing,material)
    rng=Random(29428)
    for terrace in site['terraces']:
        # The east garden became a two-court sports terrace in 2025.
        if terrace['height'] == 25.7:
            continue
        for ring in terrace['rings']:
            planted_bed(mesh,ring,terrace['height'],material,rng)
    # All planted islands at grade share their outlines with the live
    # carriageways and walking collision mesh in magnolia-forecourt.js.
    atrium_roof(mesh,site['atrium'],material)
    terrace_pool(mesh,site,material)
    precinct_detail(mesh,material)
    sign_w(mesh,(-377.1,-2751.35),(.86,-.51),158.4,6.20,4.5,material)
    smooth_reflections(mesh,{material[key] for key in ('office','hotel','retail','pavilionGlass','aluminum','atriumGlass','rim','crown','crownLight','led','hotelRim','reveal')})
