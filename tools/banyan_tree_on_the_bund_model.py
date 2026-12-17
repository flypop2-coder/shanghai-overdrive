"""Shanghai's twelve-storey Banyan Tree, based on the mapped shell and built photographs."""
import math
from random import Random

from PIL import Image, ImageDraw

from hyatt_on_the_bund_model import add, at, beam, disk, face, mix, png, scale, unit


# The first two public storeys are taller than a guest storey.
FLOORS = [0.15, 4.9, 9.0, *(9 + 3.55*i for i in range(1, 11))]
ROOF = FLOORS[-1]
BAYS = 24


def palette(style):
    """One full elevation, with contiguous suites and window reveals kept off the night mask."""
    w, h = 30, 28
    rng = Random(708 if style == 'river' else 719)
    day = Image.new('RGB', (BAYS*w, 12*h))
    light = Image.new('RGB', day.size)
    d, n = ImageDraw.Draw(day), ImageDraw.Draw(light)
    for floor in range(12):
        start = 0
        while start < BAYS:
            span = (3 if floor == 11 else 2 if floor in (9, 10) else 1)
            if floor < 2:
                span = 4
            on = rng.random() < (.77 if floor < 2 else .61 if style == 'court' else .40)
            warm = rng.choice(((193, 155, 105), (177, 137, 92), (145, 122, 94), (203, 168, 120)))
            curtain = rng.choice((.08, .15, .24, .45, .67))
            if style == 'court' and floor >= 2 and rng.random() < .46:
                curtain = .86
            for j in range(start, min(start+span, BAYS)):
                x, y = j*w, (11-floor)*h
                # The river photographs show blue-green spandrels with broad indigo vision glass.
                # Returns facing Haiping Road have charcoal transoms and warmer glazing.
                skin = (39, 81, 86) if style == 'river' else (53, 68, 66)
                tint = round(4*math.cos(j*.39+floor*.10))
                d.rectangle((x,y,x+w-1,y+h-1),fill=skin)
                for row in range(2,h-5):
                    ramp = tint + round(7*math.cos(math.pi*(row-2)/(h-7)))
                    base = (43, 69, 79) if style == 'river' else (57, 77, 78)
                    d.line((x+1,y+row,x+w-2,y+row),fill=tuple(c+ramp for c in base))
                shade_width = max(1, round((w-3)*curtain))
                right_shade = (j+floor)%3 == 0
                for t in range(shade_width):
                    col = x+w-2-t if right_shade else x+1+t
                    shade = 98+round(5*math.cos(t*1.6))
                    d.line((col,y+3,col,y+h-7),fill=(shade+3,shade+4,shade))
                if on:
                    for t in range(1,w-1):
                        shaded = (t >= w-1-shade_width) if right_shade else (t <= shade_width)
                        for row in range(3,h-6):
                            # Curtains glow in broad folds; behind open panes the ceiling and
                            # inset wall lamps are visible, with a darker sill and furniture.
                            vertical = (row-3)/(h-9)
                            if shaded:
                                level = .69+.07*math.cos(t*1.25)-.10*vertical
                            else:
                                lamp = math.exp(-((t-.68*w)/(.19*w))**2-((row-.30*h)/(.30*h))**2)
                                level = .30+.27*(1-vertical)+.40*lamp
                            n.point((x+t,y+row),fill=tuple(round(v*level) for v in warm))
                    if not right_shade and curtain < .5:
                        n.rectangle((x+w-9,y+h-11,x+w-4,y+h-7),fill=(35, 32, 27))
                for canv, shade in ((d,(69,90,91)),(n,(0,0,0))):
                    canv.line((x+w//2,y+1,x+w//2,y+h-5),fill=shade)
                d.line((x,y+h-5,x+w-1,y+h-5), fill=(98,119,114))
                d.line((x,y+h-2,x+w-1,y+h-2), fill=(30,53,57))
            start += span
    return png(day), png(light)


def stone():
    """Warm sawn stone joints and the grazing-light gradients seen on the two entrance cores."""
    w,h = 240,256
    image = Image.new('RGB',(w,h))
    lamps = Image.new('RGB',(w,h))
    for y in range(h):
        fy = y/(h-1)
        for x in range(w):
            fx = x/(w-1)
            course = y//8
            joint = int(y%8 == 0 or (x+(12 if course%2 else 0))%24 == 0)
            grain = ((x*13+y*3+course*11)%7)-3
            rock = 154+grain-9*joint+((course*7+(x//24)*3)%5)
            image.putpixel((x,y),(rock+10,rock,rock-15))
            wash = sum(math.exp(-((fx-t)/(.045+.12*(1-fy)))**2) for t in (.16,.46,.78))
            glow = (.24+.56*fy**1.8)*wash+.028
            lamps.putpixel((x,y),tuple(round(min(1,glow)*v) for v in (170,124,66)))
    return png(image),png(lamps)


def materials(mesh):
    m={}
    for key, label in [('river','River-facing muted jade faceted glass'),('court','Courtyard bronze glass and curtained galleries')]:
        albedo,lights=palette(key)
        m[key]=mesh.material(label,metal=.26,rough=.29 if key=='river' else .34,
                             emissive='#f6e1c8',texture=albedo,emissive_texture=lights)
    albedo,wash=stone()
    m['stone']=mesh.material('Entrance core coursed limestone and grazing light',rough=.78,
                             emissive='#e5c39a',texture=albedo,emissive_texture=wash)
    for key,label,tint,metal,rough in [
            ('frame','Champagne anodised curtain-wall fins','#838d83',.23,.45),
            ('steel','Charcoal transoms and service screens','#384746',.22,.63),
            ('teal','Opaque blue-green spandrel along the river','#47716f',.18,.42),
            ('timber','TALES teak decking','#9c8264',.01,.82),
            ('olive','TALES olive-painted terrace portal frames','#777e5b',.16,.61),
            ('seat','Ecru outdoor upholstery','#ddd4bd',.01,.9),
            ('wall','Warm stone podium and planter walls','#a29882',.025,.84),
            ('pave','Drop-off warm grey granite','#999185',.015,.89),
            ('water','Dark still reflecting pool','#3d524b',.26,.17),
            ('green','Entrance bamboo planting','#465b3c',.015,.93),
            ('stem','Bamboo stems','#8b8b5f',.04,.72)]:
        m[key]=mesh.material(label,tint,metal,rough)
    for key,label,tint,emission in [('line','Recessed champagne cove lamp','#d6c493','#f4d49a'),
                                    ('flag','Translucent strands in TALES sail sculpture','#dedac9','#c1bba8'),
                                    ('foyer','Luminous amber entrance backing','#c3ac86','#bb945d')]:
        m[key]=mesh.material(label,tint,.08,.58,emission)
    for key,label,tint,alpha in [('canopy','Laminated low-iron drop-off canopy glass','#b7c9bc',.42),
                                 ('rail','TALES river terrace parapet glass','#a7bfba',.33)]:
        m[key]=mesh.material(label,tint,.10,.28)
        mat=mesh.materials[m[key]]
        mat['alphaMode']='BLEND'
        mat['pbrMetallicRoughness']['baseColorFactor'][3]=alpha
    return m


def rectangle(a,b,inner,d0,d1):
    return [add(a,scale(inner,d0)), add(b,scale(inner,d0)),
            add(b,scale(inner,d1)), add(a,scale(inner,d1))]


def core(mesh,m,poly):
    # The two projecting stone piers have narrow, full-height glazed slots.
    a,b,c,d=poly
    center=mix(mix(a,c,.5),mix(b,d,.5),.5)
    for first,last in ((a,b),(b,c),(c,d),(d,a)):
        for u,v in ((0,.53),(.61,1)):
            face(mesh,m['stone'],mix(first,last,u),mix(first,last,v),.18,46.8,
                 False,(u,v),(1,0))
        g0,g1=mix(first,last,.53),mix(first,last,.61)
        for i in range(12):
            face(mesh,m['court'],g0,g1,FLOORS[i],FLOORS[i+1],False,
                 (.042,.078),((12-i)/12,(11-i)/12))
        face(mesh,m['steel'],g0,g1,ROOF,46.8)
        face(mesh,m['steel'],first,last,46.8,48.27)
        face(mesh,m['line'],first,last,48.27,48.42)
        count=max(2,round(math.dist(first,last)/.53))
        for i in range(count):
            q=mix(first,last,(i+.18)/count)
            beam(mesh,m['frame'],q,mix(first,last,(i+.36)/count),.11,48.41,49.10)
        beam(mesh,m['frame'],first,last,.13,49.02,49.10)
    # Thin, unequal-height shadow joints interrupt the broad stone cheeks in the built night elevation.
    for start,lo,hi in ((.17,9.1,38.5),(.23,15.9,40.7),(.38,20.2,44.1),(.80,13.1,41.6),(.86,21.2,36.4)):
        first=mix(center,mix(a,b,start),1.013)
        last=mix(center,mix(a,b,start+.0046),1.013)
        face(mesh,m['steel'],first,last,lo,hi)
    mesh.cap(m['steel'],poly,48.28)


def exterior(mesh,m,ring):
    cursor=0
    for i,(a,b) in enumerate(zip(ring,ring[1:]+ring[:1])):
        length=math.dist(a,b)
        if i in (8,9,10,15,16,17):
            continue  # Projecting stone cores supply these six faces themselves.
        n=max(1,round(length/5.1))
        axis=unit(a,b)
        outer=(-axis[1],axis[0])
        style='river' if i<=6 or i>=19 else 'court'
        for j in range(n):
            start,end=mix(a,b,j/n),mix(a,b,(j+1)/n)
            # Real faceting stays subtle; the slightly canted planes catch the river in different ways.
            knee=add(mix(start,end,.51),scale(outer,.17 if style=='river' else .06))
            for lo,hi,u,v in ((start,knee,0,.51),(knee,end,.51,1)):
                for k in range(12):
                    frac=(cursor+j)%BAYS
                    face(mesh,m[style],lo,hi,FLOORS[k],FLOORS[k+1],True,
                         ((frac+u)/BAYS,(frac+v)/BAYS),((12-k)/12,(11-k)/12))
            out=scale(outer,.105)
            for f in (0,.51):
                first=add(mix(start,end,f),out)
                beam(mesh,m['frame'],first,add(first,scale(axis,.10 if f==0 else .055)),
                     .13,.25,ROOF+.06)
        for y in FLOORS[1:]:
            beam(mesh,m['steel'],a,b,.21,y-.22,y-.04)
            beam(mesh,m['frame'] if style=='river' else m['steel'],a,b,.29,y-.05,y+.035)
        cursor+=n
    mesh.cap(m['timber'],ring,ROOF+.06)


def podium(mesh,m,ring):
    # Shallow two-storey stone return below the rear wings, framing the double-height entry.
    a,b=(561.85,-2851.17),(585.55,-2862.20)
    along=unit(a,b)
    normal=(along[1],-along[0])  # outward to Haiping Road
    def point(t,s):
        return add(mix(a,b,t),scale(normal,s))
    for start,end in ((-.64,.075),(.91,1.60)):
        p0,p1=point(start,2),point(end,2); offset=scale(normal,-2.65)
        outline=[p0,p1,add(p1,offset),add(p0,offset)]
        mesh.prism(m['wall'],outline,.15,6.6)
        n=max(3,round(math.dist(p0,p1)/1.75))
        for j in range(n):
            q=mix(p0,p1,j/n)
            beam(mesh,m['steel'],q,add(q,scale(along,.36)),.21,.45,6.54)
        beam(mesh,m['frame'],p0,p1,.3,6.45,6.67)
    # A low stone wall screens the service plinth at the end of each wing.
    # Align these with each mapped wing; the main entrance faces a different direction.
    for front0,front1,back in ((ring[19],ring[18],(0,-1)),(ring[7],ring[8],(-.84,-.54))):
        p0,p1=add(front0,scale(back,1.9)),add(front1,scale(back,1.9))
        outline=[p0,p1,front1,front0]
        mesh.prism(m['wall'],outline,.17,5.86)
        axis=unit(p0,p1)
        n=max(4,round(math.dist(p0,p1)/.65))
        for k in range(n):
            q=mix(p0,p1,(k+.25)/n)
            beam(mesh,m['steel'],q,add(q,scale(axis,.12)),.11,.30,5.78)
        beam(mesh,m['frame'],p0,p1,.18,5.79,5.96)
    # Foyer is visibly recessed behind the drivable drop-off canopy.
    for i in range(9):
        u,v=.12+.76*i/9,.12+.76*(i+1)/9
        first,last=point(u,-.85),point(v,-.85)
        face(mesh,m['foyer'],first,last,.24,5.70)
        beam(mesh,m['steel'],first,add(first,scale(along,.075)),.11,.2,5.82)
    # A fine champagne door frame and ceiling coves break up the backing behind the canopy.
    for u in (.32,.50,.68):
        first=point(u,-.78)
        beam(mesh,m['steel'],first,add(first,scale(along,.09)),.11,.22,3.32)
    beam(mesh,m['frame'],point(.32,-.77),point(.68,-.77),.12,3.26,3.40)
    beam(mesh,m['line'],point(.12,-.76),point(.88,-.76),.12,5.53,5.65)
    roof0,roof1=point(.14,0),point(.86,0)
    out0,out1=point(.14,5.15),point(.86,5.15)
    mesh.quad(m['canopy'],at(roof0,5.78),at(roof1,5.78),at(out1,5.20),at(out0,5.20))
    for i in range(6):
        u=.14+.72*i/5
        s,e=point(u,0),point(u,5.15)
        # Downward slope of the laminated panes is visible when approaching from the road.
        p=(e[0],5.18,e[1]);q=(s[0],5.77,s[1]);side=scale(along,.075)
        mesh.quad(m['steel'],q,p,at(add(e,side),5.18),at(add(s,side),5.77))
    beam(mesh,m['frame'],out0,out1,.14,5.13,5.30)
    for u in (.15,.85):
        q=point(u,4.99)
        mesh.prism(m['steel'],disk(q,.095,8),.19,5.22)
    p0,p1,p2,p3=point(-.32,8.0),point(1.26,8.0),point(1.26,18.2),point(-.32,18.2)
    mesh.cap(m['pave'],[point(-.38,.0),point(1.32,.0),p2,p3],.10)
    rng=Random(19)
    for t0,t1 in ((-.32,.11),(.89,1.26)):
        planting=[point(t0,10.1),point(t1,10.1),point(t1,15.8),point(t0,15.8)]
        mesh.prism(m['wall'],planting,.11,.46)
        mesh.cap(m['green'],planting,.47)
        # Bamboo forms narrow clusters either side of the entrance; open sky remains above the drive.
        for k in range(12):
            seed=point(rng.uniform(t0+.02,t1-.02),rng.uniform(10.5,15.2))
            height=rng.uniform(2.8,4.85)
            end=add(seed,(rng.uniform(-.30,.30),rng.uniform(-.30,.30)))
            for xo,zo in ((.04,0),(0,.04)):
                mesh.quad(m['stem'],at(seed,.47),at(add(seed,(xo,zo)),.47),
                          at(add(end,(xo,zo)),height),at(end,height))
            for n in range(3):
                ang=k*1.47+n*2.09
                branch=add(end,(.48*math.cos(ang),.48*math.sin(ang)))
                mesh.triangle(m['green'],at(end,height-.78+n*.12),
                              at(branch,height+.12),at(add(branch,(.19,.15)),height-.42))
    island=[point(.30,8.8),point(.66,8.8),point(.73,10.65),point(.31,11.45),point(.25,10.1)]
    mesh.prism(m['wall'],island,.12,.33)
    center=tuple(sum(v[i] for v in island)/len(island) for i in (0,1))
    mesh.cap(m['water'],[mix(q,center,.065) for q in island],.34)
    for u in (-.13,.0,.90,1.06):
        first,end=point(u,2.15),point(u+.024,2.15)
        beam(mesh,m['line'],first,end,.17,.27,.33)


def roof_garden(mesh,m,ring):
    # The 2025 TALES fit-out has pale steel portal frames, a suspended curved 'sail'
    # and an open viewing rail. Place the furniture on the wide west wing of the mapped L.
    front=ring[1:7]
    for a,b in zip(front,front[1:]):
        n=max(1,round(math.dist(a,b)/2.6))
        face(mesh,m['rail'],a,b,ROOF+.11,ROOF+1.24)
        beam(mesh,m['frame'],a,b,.085,ROOF+1.23,ROOF+1.30)
        for i in range(n):
            q=mix(a,b,i/n)
            mesh.prism(m['frame'],disk(q,.047,5),ROOF+.08,ROOF+1.24)
    a,b=ring[1],ring[2]
    along=unit(a,b); back=(along[1],-along[0])
    def pt(u,v):
        return add(add(a,scale(along,u)),scale(back,v))
    def box(mat,u,v,du,dv,low,hi):
        mesh.prism(mat,[pt(u,v),pt(u+du,v),pt(u+du,v+dv),pt(u,v+dv)],ROOF+low,ROOF+hi)
    for u in (3,12.2,22):
        for v in (1.75,7.85):
            box(m['olive'],u,v,.13,.13,.07,3.7)
        beam(mesh,m['olive'],pt(u,1.75),pt(u,7.97),.16,ROOF+3.55,ROOF+3.75)
    for v in (1.81,7.90):
        beam(mesh,m['olive'],pt(3,v),pt(22.13,v),.16,ROOF+3.55,ROOF+3.73)
    for j in range(50):
        t=j/49
        u=3.5+17.7*t
        center=4.85+1.05*math.sin(t*math.tau-.85)
        width=1.15-.48*math.cos(t*math.pi)
        sag=.39+.85*math.sin(t*math.pi)**2
        q=pt(u,center-width);e=pt(u,center+width)
        mesh.quad(m['flag'],at(q,ROOF+3.49),at(e,ROOF+3.49),at(e,ROOF+3.49-sag),
                  at(q,ROOF+3.48-sag*.48))
    for u in (5.4,13.6,23,31):
        for v in (1.1,6):
            box(m['seat'],u,v,2.24,.8,.15,.6)
            box(m['seat'],u,v+.68,2.24,.16,.58,.93)
            box(m['timber'],u+.20,v+1.2,1.7,.63,.36,.49)


def build(mesh,site):
    m=materials(mesh)
    ring=site['buildings'][0]['ring']
    exterior(mesh,m,ring)
    for _,_,poly,_ in site['walls'][1:]:
        core(mesh,m,poly)
    podium(mesh,m,ring)
    roof_garden(mesh,m,ring)
