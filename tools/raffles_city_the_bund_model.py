"""North Bund Raffles City, reconstructed in metres from PCP elevations and mapped shells."""
import math
from random import Random

import mapbox_earcut
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from poly_one56_model import scan_leaves
from sinar_mas_plaza_model import average, band, ccw, edges, elevation, ellipse, horizontal_strip, mix, planted_bed, png, resize, ring_wall, strut


# The marks follow suites sharing a row. Each half of a facade receives a
# different run of neutral/warm interior light, separately from the external fins.
TENANT_FLOORS = (
    0xFFEF,0xC1B1,0xE032,0x0213,0x1833,0x1882,0x2081,0x2240,0x4360,0xDF76,
    0x0441,0x2045,0xA24C,0x040A,0x8049,0x0889,0x8883,0xBFE7,0x4686,0x8704,
    0x2341,0x2131,0xA422,0x3803,0x0843,0x6DFE,0x0C23,0xC823,0x0742,0x410D,
    0xA1A6,0x4925,0x6498,0x08D4,0x1214,0x900B,0xDCEF,0x609A,0x3013,0x3A48,
    0x1A60,0x120C,0x434D,0x0266,0xC345,0x45C0,0x54B0,0x1C2C,0x034B,0xDFDF,
)


def tower_glass(mesh, building, bay_count, sky_rows):
    rows=building['levels']
    east=building['kind']=='east'
    cell,row_px=8,18
    size=(bay_count*cell,rows*row_px)
    base,emission=Image.new('RGB',size),Image.new('RGB',size)
    day,night=ImageDraw.Draw(base),ImageDraw.Draw(emission)
    for row,mask in enumerate(TENANT_FLOORS):
        y=(rows-row-1)*row_px
        for i in range(bay_count):
            x=i*cell
            zone=i*16//bay_count
            tint=(9 if (i//5+row//4+east)%7==0 else 0)
            # Glass behind the external frame is muted, with a recessed
            # spandrel and half-height transom documented in the facade detail.
            pane=(96+tint,113+tint,126+tint)
            day.rectangle((x,y,x+cell-1,y+row_px-1),fill=pane)
            day.line((x,y,x,y+row_px-1),fill=(66,77,82))
            day.line((x+1,y+1,x+1,y+row_px-3),fill=(143,153,154))
            day.line((x+2,y+11,x+cell-1,y+11),fill=(80,91,97))
            day.rectangle((x,y+row_px-4,x+cell-1,y+row_px-2),fill=(137,147,149))
            day.line((x,y+row_px-1,x+cell-1,y+row_px-1),fill=(192,197,194))
            phase=zone if east else (zone+5+(row//12)*2)%16
            lit=mask & (1<<phase)
            if lit:
                brightness=(.64+.045*((phase+row//2)%5))*(.91+.09*math.sin(i*.45))
                hue=((206,191,158),(186,193,187),(225,205,166))[(phase+row//4)%3]
                light=tuple(round(v*brightness) for v in hue)
                blind=(phase*3+2*row)%9
                night.rectangle((x+1,y+1,x+cell-1,y+row_px-5),fill=light)
                if blind<4:
                    night.rectangle((x+1,y+1,x+cell-1,y+2+blind),fill=tuple(round(v*.39) for v in light))
                night.line((x+1,y+11,x+cell-1,y+11),fill=tuple(round(v*.49) for v in light))
            # Photograph 62 shows pearl-white projecting rails, with warmer
            # lower light on the main breaks and a champagne-coloured crown.
            v=151 if row in sky_rows else 116
            for k,gain in enumerate((.25,.57,1)):
                night.line((x,y+row_px-3+k,x+cell-1,y+row_px-3+k),fill=tuple(round(c*gain) for c in (v,v-7,v-14)))
    small=emission.resize((emission.width//2,emission.height//2),Image.Resampling.BOX)
    name='Raffles '+building['kind']+' unitized curtain glass'
    return mesh.material(name,'#ffffff',.41,.30,emissive='#e2dcce',
                         texture=png(base.quantize(96)),emissive_texture=png(small.quantize(128)))


def shop_material(mesh):
    cell,h=32,56
    face,light=Image.new('RGB',(cell*8,h*3)),Image.new('RGB',(cell*8,h*3))
    day,night=ImageDraw.Draw(face),ImageDraw.Draw(light)
    for floor in range(3):
        top=(2-floor)*h
        for j in range(8):
            x=j*cell
            stone=(181+2*(j%3),175+2*(j%3),157+2*(j%3))
            day.rectangle((x,top,x+cell-1,top+h-1),fill=stone)
            for joint in (13,27,41):
                day.line((x,top+joint,x+cell-1,top+joint),fill=(154,151,140))
            l,r=(2,31) if floor==0 else (5+(j%3),24-(j%2))
            y0,y1=(top+5,top+h-2) if floor==0 else (top+5,top+h-9)
            day.rectangle((x+l,y0,x+r,y1),fill=(76,91,94))
            day.rectangle((x+l+2,y0+2,x+r-2,y1-1),fill=(107+2*j,119+j,119+j))
            if floor==0 or j in (0,2,5,7):
                warm=[(184,161,130),(137,151,154),(201,168,116),(99,112,116)][(j//2+floor)%4]
                night.rectangle((x+l+2,y0+2,x+r-2,y1-1),fill=warm)
                night.rectangle((x+l+2,y1-10,x+r-2,y1-1),fill=(81,75,62))
            if floor==0:
                day.line((x+16,top+6,x+16,y1),fill=(62,73,72))
                day.line((x+3,top+17,x+30,top+17),fill=(85,94,94))
                day.rectangle((x+3,top+7,x+30,top+10),fill=(145,142,133))
                for offset in (13,19):
                    day.line((x+offset,top+32,x+offset,top+39),fill=(174,175,164),width=1)
                night.line((x+16,top+6,x+16,y1),fill=(16,16,14))
                night.line((x+3,top+17,x+30,top+17),fill=(51,54,50))
    return mesh.material('Raffles limestone retail and shop windows','#ffffff',.14,.52,
                         emissive='#c9bb9d',texture=png(face),emissive_texture=png(light))


def materials(mesh):
    m={}
    for key,color,metal,rough in [
        ('steel','#c8cecc',.46,.34),('soffit','#687575',.31,.59),('frame','#9aa6a6',.41,.38),
        ('roof','#a8a798',.06,.76),('dark','#535e61',.24,.55),('stone','#c1b9a3',.06,.70),
        ('lawn','#607c48',0,.92),('terrace','#9a9785',.03,.81),('garden','#496744',.02,.86),
        ('skylight glass','#84a5ad',.45,.25),('foyer glass','#86a1ac',.41,.26),
        ('fabric','#d5d2c3',.04,.70),('pad','#567469',.04,.8),('stripe','#ceccc0',.03,.71)
    ]:
        m[key]=mesh.material('Raffles '+key,color,metal,rough)
    for key,color,emit in [('lobby rail','#cbd0ca','#b7b2a0'),('roof blade','#cfcec1','#e8cfa0'),
                           ('warm wall','#acaa8e','#77633e'),('skylight curb','#c8ccc3','#8e8d7e')]:
        m[key]=mesh.material('Raffles '+key,color,.28,.42,emissive=emit)
    m['shop']=shop_material(mesh)
    m['concrete']=m['stone'];m['hedge']=m['garden']
    m['wood']=mesh.material('Raffles garden wood','#736b57',0,.85)
    m['foliage']=mesh.material('Raffles garden trees','#ffffff',0,.91,texture=scan_leaves())
    mesh.materials[m['foliage']].update(alphaMode='MASK',alphaCutoff=.26)
    m['gate glass']=mesh.material('Raffles glass shopping entrance','#98a9ad',.39,.25,emissive='#443f38')
    m['gate glow']=mesh.material('Raffles backlit entry soffit','#c7c1a9',.18,.52,emissive='#b8a47b')
    for key,title,color in [('owner','CapitaLand',(29,80,107,255)),('name','Raffles City',(224,220,203,255))]:
        label=Image.new('RGBA',(384,86));paint=ImageDraw.Draw(label)
        try:font=ImageFont.truetype('Arial.ttf',55)
        except OSError:font=ImageFont.load_default(size=53)
        paint.text((192,43),title,font=font,anchor='mm',fill=color,stroke_width=1,stroke_fill=color)
        pixels=png(label)
        m[key]=mesh.material('Raffles '+title+' letters','#ffffff',.1,.4,
                             emissive='#577988' if key=='owner' else '#d5c49b',texture=pixels,emissive_texture=pixels)
        mesh.materials[m[key]].update(alphaMode='MASK',alphaCutoff=.38)
    return m


def facade_layout(ring):
    # Preserve each recess on the mapped landward face. On the long river
    # elevation, both end pavilions project ahead of a recessed central bay.
    ring=ccw(ring)
    keep=[]
    for i,p in enumerate(ring):
        a,b=ring[i-1],ring[(i+1)%len(ring)]
        if abs((p[0]-a[0])*(b[1]-p[1])-(p[1]-a[1])*(b[0]-p[0]))/math.dist(a,b)>.09:
            keep.append(p)
    layout=[]
    for a,b in edges(keep):
        dist=math.dist(a,b)
        inward=(-(b[1]-a[1])/dist,(b[0]-a[0])/dist)
        if dist>51:
            for t,recess in ((0,0),(.225,0),(.225,1),(.775,1),(.775,0)):
                layout.append((mix(a,b,t),inward,recess))
        else:
            layout.append((a,inward,0))
    return layout


def tower(mesh,b,m,levels,sky_rows):
    layout=facade_layout(b['ring'])
    center=average([s[0] for s in layout])
    def section(level,lip=0):
        # Offset only at documented sky-lobby breaks, making the two end
        # shoulders wider toward the roof; the cadastral ground footprint stays fixed.
        phase=sum(level>=r for r in sky_rows)
        scale=1+.0105*phase
        result=[]
        for point,n,r in layout:
            x,z=mix(center,point,scale)
            depth=r*(.045 if level==0 else 1.15+.32*phase)
            x+=depth*n[0];z+=depth*n[1]
            span=math.dist((x,z),center)
            result.append((x+(x-center[0])*lip/span,z+(z-center[1])*lip/span))
        return result
    ref=section(25)
    bays=[max(1,round(math.dist(a,b)/1.65)) for a,b in edges(ref)]
    count=sum(bays)
    glass=tower_glass(mesh,b,count,sky_rows)
    for row,(lo,hi) in enumerate(zip(levels,levels[1:])):
        ring=section(row)
        nxt=section(row+1)
        outer=section(row+1,.49)
        col=0
        for i,(a,d) in enumerate(edges(ring)):
            j=(i+1)%len(ring);left,right=col/count,(col+bays[i])/count
            uv=[(left,1-row/50),(left,1-(row+1)/50),(right,1-(row+1)/50),(right,1-row/50)]
            mesh.quad(glass,(a[0],lo,a[1]),(nxt[i][0],hi,nxt[i][1]),(nxt[j][0],hi,nxt[j][1]),(d[0],lo,d[1]),uv)
            col+=bays[i]
        belt=row+1 in sky_rows
        drop=.56 if belt else .18
        band(mesh,m['soffit'],elevation(nxt,hi-drop-.17),elevation(outer,hi-drop))
        ring_wall(mesh,m['lobby rail'] if belt else m['steel'],outer,hi-drop,hi)
        horizontal_strip(mesh,m['steel'],outer,nxt,hi)
    # External vertical fins span between sky lobbies. Their T-shaped external
    # returns cast real oblique shadows; finer mullions live in the glass atlas.
    stops=[0]+list(sky_rows)+[50]
    for lo,hi in zip(stops,stops[1:]):
        base=section(lo);upp=section(hi-1)
        for i,(a,d) in enumerate(edges(base)):
            j=(i+1)%len(base)
            for col in range(0,bays[i],2):
                t=col/bays[i];p=mix(a,d,t);q=mix(upp[i],upp[j],t)
                norm=math.dist(a,d)
                nx,nz=(d[1]-a[1])/norm,(a[0]-d[0])/norm
                v=(p[0],levels[lo]+.2,p[1]);w=(q[0],levels[hi]-.33,q[1])
                qv=(v[0]+nx*.31,v[1],v[2]+nz*.31);qw=(w[0]+nx*.31,w[1],w[2]+nz*.31)
                mesh.quad(m['frame'],v,w,qw,qv)
                tx,tz=(d[0]-a[0])/norm*.065,(d[1]-a[1])/norm*.065
                mesh.quad(m['steel'],(qv[0]-tx,qv[1],qv[2]-tz),(qw[0]-tx,qw[1],qw[2]-tz),
                          (qw[0]+tx,qw[1],qw[2]+tz),(qv[0]+tx,qv[1],qv[2]+tz))
    crown=section(50)
    y=levels[-1];height=b['height']
    mesh.cap(m['terrace'],crown,y)
    # The rooftop garden is behind a tall external open grille. Each shoulder
    # has a higher parapet, while the middle bay is cut back over the garden.
    for i,(a,d) in enumerate(edges(crown)):
        j=(i+1)%len(crown)
        def high(k):return height-(2.4 if layout[k][2] else 0)
        h0,h1=high(i),high(j)
        dist=math.dist(a,d);n=max(1,round(dist/1.23));nx,nz=(d[1]-a[1])/dist,(a[0]-d[0])/dist
        for yy,ww in ((y+.7,.58),(y+3,.24),(y+12,.26),(y+17,.23)):
            strut(mesh,m['roof blade'],(a[0],yy,a[1]),(d[0],yy,d[1]),ww)
        strut(mesh,m['roof blade'],(a[0],h0-.18,a[1]),(d[0],h1-.18,d[1]),.31)
        for k in range(n):
            f=k/n;p=mix(a,d,f);top=h0+(h1-h0)*f
            px,pz=p
            mesh.quad(m['roof blade'],(px,y,pz),(px,top,pz),(px+nx*.4,top,pz+nz*.4),(px+nx*.4,y,pz+nz*.4))
            tx,tz=(d[0]-a[0])/dist*.12,(d[1]-a[1])/dist*.12
            mesh.quad(m['roof blade'],(px-tx,y,pz-tz),(px-tx,top,pz-tz),(px+tx,top,pz+tz),(px+tx,y,pz+tz))
    roof_amenities(mesh,crown,center,y,height,m)
    if b['kind']=='west':
        landward=[(a,d) for a,d in edges(crown) if d[0]-a[0]>.30*math.dist(a,d)]
        a,d=max(landward,key=lambda edge:math.dist(*edge));c=mix(a,d,.5)
        length=math.dist(a,d);dx,dz=(d[0]-a[0])/length,(d[1]-a[1])/length
        place_sign(mesh,m['owner'],c,dx,dz,.67,height-7.9,min(length*.87,22),4.8)


def roof_amenities(mesh,ring,center,y,height,m):
    a,b=max(edges(ring),key=lambda pair:math.dist(*pair))
    norm=math.dist(a,b);dx,dz=(b[0]-a[0])/norm,(b[1]-a[1])/norm
    def p(u,v):return (center[0]+dx*u-dz*v,center[1]+dz*u+dx*v)
    def rect(u,v,w,d):return [p(u-w/2,v-d/2),p(u+w/2,v-d/2),p(u+w/2,v+d/2),p(u-w/2,v+d/2)]
    mesh.prism(m['warm wall'],rect(-11,0,23,15),y,y+14.5)
    mesh.prism(m['frame'],rect(-11,0,24.1,15.8),y+14.5,y+15)
    mesh.prism(m['pad'],rect(-11,0,17.6,14.4),y+15,y+15.05)
    pad=ellipse(p(-11,0),6,6,36)
    horizontal_strip(mesh,m['stripe'],pad,resize(pad,p(-11,0),.95),y+15.06)
    for u,v,w,d in [(-12,0,.35,3.4),(-10,0,.35,3.4),(-11,0,2.3,.35)]:
        mesh.cap(m['stripe'],rect(u,v,w,d),y+15.07)
    for u,v in ((8,5),(11,-5),(18,2)):
        mesh.prism(m['stone'],rect(u,v,6,3),y,y+.36)
        mesh.prism(m['garden'],rect(u,v,5.7,2.7),y+.36,y+.76)
    for v in (-7,6):
        p0,p1=p(2,v),p(21,v)
        strut(mesh,m['steel'],(p0[0],y+9,p0[1]),(p1[0],y+12,p1[1]),.25)
        for u,h in ((2,9),(21,12)):
            col=p(u,v);strut(mesh,m['steel'],(col[0],y,col[1]),(col[0],y+h,col[1]),.23)
    canopy=[p(2,-7),p(21,-7),p(21,6),p(2,6)]
    z=[y+9,y+12,y+11.3,y+8.4]
    pts=[(q[0],h,q[1]) for q,h in zip(canopy,z)]
    mesh.quad(m['fabric'],*pts)


def cap_holes(mesh,mat,entry,height):
    polys=[entry['ring'],*entry.get('holes',[])]
    coords=np.array([p for ring in polys for p in ring],dtype='float64')
    ends=np.cumsum([len(ring) for ring in polys],dtype='uint32')
    for i,j,k in mapbox_earcut.triangulate_float64(coords,ends).reshape(-1,3):
        mesh.triangle(mat,*[(coords[n][0],height,coords[n][1]) for n in (k,j,i)])


def skylight(mesh,entry,m):
    x,z,rx,rz,angle=entry;ring=ellipse((x,z),rx,rz,24,angle)
    ring_wall(mesh,m['skylight curb'],ring,23.92,24.58)
    last=elevation(ring,24.53)
    for layer in range(1,6):
        a=math.pi*layer/12;fac=math.cos(a);h=24.53+math.sin(a)*min(3.3,rz*.32)
        upper=elevation(resize(ring,(x,z),fac),h)
        band(mesh,m['skylight glass'],last,upper)
        for i in range(0,len(ring),2):
            strut(mesh,m['frame'],last[i],upper[i],.095)
        for a,b in edges(upper):
            strut(mesh,m['frame'],a,b,.075)
        last=upper
    center=(x,24.53+min(3.3,rz*.32),z)
    for a,b in edges(last):mesh.triangle(m['skylight glass'],a,center,b)


def place_sign(mesh,material,center,dx,dz,offset,y,width,height):
    def at(u,h):return (center[0]+dx*u+dz*offset,h,center[1]+dz*u-dx*offset)
    mesh.quad(material,at(-width/2,y+height),at(width/2,y+height),at(width/2,y),at(-width/2,y),
              [(1,0),(0,0),(0,1),(1,1)])


def podium(mesh,s,m):
    for ring in s['retailWings']:
        outline=ccw(ring)
        ring_wall(mesh,m['shop'],outline,0,23.65,(32,24,0,1))
        rim=resize(outline,average(outline),1.007)
        for h in (7.5,15.5,23.65):
            ring_wall(mesh,m['stone'],rim,h-.34,h)
    for surface in s['roofSurfaces']:
        cap_holes(mesh,m['roof'],surface,24)
        for ring in [surface['ring'],*surface.get('holes',[])]:
            ring_wall(mesh,m['stone'],ring,22.2,24)
    for bed in s['gardenBeds']:cap_holes(mesh,m['lawn'],bed,24.055)
    for dome in s['roofLights']:skylight(mesh,dome,m)
    rng=Random(19215203)
    for i,bed in enumerate(s['plantedBorders']):
        planted_bed(mesh,bed,24.07,m,rng,trees=i%4!=0)
    for i,raw in enumerate(s['roofStructures']):
        ring=ccw(raw)
        if i%2:
            mesh.prism(m['dark'],ring,24.05,25.52)
            mesh.prism(m['stone'],resize(ring,average(ring),1.03),25.52,25.68)
            center=average(ring);fan=ellipse(center,1.2,1.2,16)
            mesh.prism(m['soffit'],fan,25.68,26)
            for angle in (0,math.pi/3,2*math.pi/3):
                ux,uz=math.cos(angle),math.sin(angle)
                strut(mesh,m['frame'],(center[0]-ux,26.03,center[1]-uz),(center[0]+ux,26.03,center[1]+uz),.13)
        else:
            for x,z in ring:
                strut(mesh,m['steel'],(x,24.06,z),(x,27.18,z),.19)
            for a,b in edges(ring):
                strut(mesh,m['frame'],(a[0],27.13,a[1]),(b[0],27.13,b[1]),.22)
            for k in range(13):
                a=mix(ring[0],ring[1],k/12);b=mix(ring[3],ring[2],k/12)
                strut(mesh,m['wood'],(a[0],27.26,a[1]),(b[0],27.26,b[1]),.16)
    for surface in s['roofSurfaces']:
        ring=ccw(surface['ring'])
        for a,b in edges(ring):
            length=math.dist(a,b)
            strut(mesh,m['frame'],(a[0],25.14,a[1]),(b[0],25.14,b[1]),.095)
            for k in range(max(1,math.ceil(length/3.2))):
                p=mix(a,b,k/max(1,math.ceil(length/3.2)))
                strut(mesh,m['frame'],(p[0],24.02,p[1]),(p[0],25.15,p[1]),.08)
    # Projecting glazed shop entries in the published first-floor diagram.
    # Pick the four street-facing edges of the surveyed limestone wings.
    wings=[ccw(w) for w in s['retailWings']]
    for index,location in enumerate([(570,-3107),(675,-3135),(529,-3203),(696,-3269)]):
        faces=[(a,b) for ring in wings for a,b in edges(ring) if math.dist(a,b)>9]
        a,b=min(faces,key=lambda pair:math.dist(mix(*pair,.5),location))
        w=min(18,math.dist(a,b)*.91);c=mix(a,b,.5);n=math.dist(a,b);dx,dz=(b[0]-a[0])/n,(b[1]-a[1])/n
        def point(u,v,h):return (c[0]+dx*u+dz*v,h,c[1]+dz*u-dx*v)
        l,r=-w/2,w/2
        top=14.5 if index%2 else 19.1
        # A faceted three-sided shopfront sits in front of the limestone
        # walls. A narrower canopy shelters the glazed doors at street level.
        stations=[(l,.04),(l*.68,1.75),(r*.45,2.12),(r,.04)]
        for (u0,v0),(u1,v1) in zip(stations,stations[1:]):
            wall=[point(u0,v0,0),point(u0*.97,v0+.30,top),
                  point(u1*.97,v1+.30,top),point(u1,v1,0)]
            mesh.quad(m['gate glass'],*wall)
            for h in (3.4,7.4,10.8,top-.15):
                q=h/top
                p0,p1=mix(wall[0],wall[1],q),mix(wall[3],wall[2],q)
                strut(mesh,m['steel'],p0,p1,.12)
            panels=max(1,round((u1-u0)/1.65))
            for k in range(panels):
                p0,p1=mix(wall[0],wall[3],k/panels),mix(wall[1],wall[2],k/panels)
                strut(mesh,m['frame'],p0,p1,.11)
        canopy=[point(l*.74,1.8,4.45),point(r*.80,1.8,4.45),point(r*.80,3.9,4.45),point(l*.74,3.9,4.45)]
        mesh.quad(m['gate glow'],*canopy)
        for a,b in edges(canopy):strut(mesh,m['frame'],a,b,.23)
        place_sign(mesh,m['name'],c,dx,dz,2.55,7.9,w*.68,2.20)
        for u in (-w*.20,w*.20):
            a=point(u,2.19,0);entry=ellipse((a[0],a[2]),1.13,1.13,16)
            ring_wall(mesh,m['gate glass'],entry,.12,3.2)
            mesh.prism(m['steel'],entry,3.20,3.34)
            for axis in (0,math.pi/2):
                ux,uz=math.cos(axis)*.94,math.sin(axis)*.94
                strut(mesh,m['steel'],(a[0]-ux,.15,a[2]-uz),(a[0]-ux,3.22,a[2]-uz),.09)


def build(mesh,site):
    m=materials(mesh)
    podium(mesh,site,m)
    for b in site['buildings']:
        if b['kind'] in ('east','west'):
            tower(mesh,b,m,site['storeyHeights'],site['skyLobbyRows'])
