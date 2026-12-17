"""Author the Huangpu four-deck Crystal Princess from the vessel survey.

Requires numpy, mapbox-earcut, Pillow, and gltfpack on PATH. Source photos
inform the shapes and furnishings; all geometry and painted maps are original.
Dimensions in metres; +Z is forward, Y=0 is the design waterline.
"""
from pathlib import Path
import json
import math
import shutil
import struct
import subprocess
import tempfile

from PIL import Image, ImageDraw, ImageFont
import numpy as np

from yanan_east_models import StreetMesh, png, rod, round_post

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'dist/assets/shanghai/vessels/cruise.glb'
TAU = 2*math.pi
SURVEY = 'https://www.meet-in-shanghai.net/cn/huangpu-river-star-class-cruise-ship/crystal-princess-444174/'


def ring_edges(ring):
    return zip(ring, ring[1:]+ring[:1])


def rect(x,z,w,l,angle=0):
    co, si = math.cos(angle), math.sin(angle)
    return [(x+dx*co+dz*si,z-dx*si+dz*co) for dx,dz in
            ((-w/2,-l/2),(w/2,-l/2),(w/2,l/2),(-w/2,l/2))]


def plate(m, ring, base, top, material, surface=None, holes=()):
    m.walls(material,ring,base,top)
    m.cap(surface or material,ring,top,holes)
    # Under overhanging decks the underside is visible from the river.
    m.cap(material,ring,base,holes)
    for h in holes:
        m.walls(material,h,base,top)


def block(m,mat,x,y,z,w,h,l,ang=0):
    m.prism(mat,rect(x,z,w,l,ang),y,y+h)


def lines(m,mat,points,diam,closed=False):
    for a,b in (ring_edges(points) if closed else zip(points,points[1:])):
        rod(m,mat,a,b,diam,5)


def guard(m, ring, y, closed=True):
    edges=list(ring_edges(ring) if closed else zip(ring,ring[1:]))
    for a,b in edges:
        length=math.dist(a,b)
        count=math.ceil(length/1.55)
        for i in range(count):
            x=a[0]+(b[0]-a[0])*i/count
            z=a[1]+(b[1]-a[1])*i/count
            rod(m,'brushed steel',(x,y,z),(x,y+.99,z),.054,5)
    for h,d in ((.31,.031),(.62,.038),(.99,.072)):
        lines(m,'brushed steel',[(x,y+h,z) for x,z in ring],d,closed)


def wood():
    rng=np.random.default_rng(201806)
    pix=np.zeros((256,256,3),dtype=np.uint8)
    for j in range(16):
        tone=np.array([125.,86.,64.])+rng.uniform(-10,10)
        row=tone+rng.normal(0,2,(16,256,1))+rng.normal(0,2,(16,1,1))
        row[0:1]*=.54
        joint=(j*71)%256
        row[:,joint:joint+1]*=.55
        pix[j*16:j*16+16]=np.clip(row,0,255).astype(np.uint8)
    return png(Image.fromarray(pix))


def palette(m):
    for name,c,metal,rough in [
            ('marine enamel','#f1eee6',.12,.38),('deep navy hull','#10336c',.24,.33),
            ('antifouling','#303a3e',.04,.69),('brushed steel','#b5bfc0',.60,.32),
            ('graphite','#283437',.17,.47),('polished walnut','#674532',.07,.46),
            ('champagne brass','#b69b67',.58,.38),('upholstery blue','#155279',.015,.83),
            ('ivory linen','#e8dcca',.02,.75),('sun deck inlay','#51855f',0,.87),
            ('safety orange','#ec6e38',.02,.58),('terrace timber','#ffffff',0,.71),
            ('panoramic glass','#476674',.31,.145)]:
        m.material(name,c,metal=metal,rough=rough,texture=wood() if name=='terrace timber' else None)
    glass=m.materials['panoramic glass']
    glass['alphaMode']='BLEND'
    glass['pbrMetallicRoughness']['baseColorFactor'][3]=.48
    for name,c,e in [('warm cabin lamps','#ffe2ab','#ffd489'),('white rail LEDs','#dde8e3','#decfae'),
                     ('stage ceiling','#a8c5d6','#7cc8e9'),('salon lighting','#ddcaa4','#786446'),('nav port','#812e29','#ff3324'),
                     ('nav starboard','#168051','#25df7c')]:
        m.material(name,c,rough=.56,emissive=e)
    for description in m.materials.values():
        description.pop('extras',None)


def hull(m):
    # Half breadths at deck edge, rising sheer at the bow. The blue hull band
    # sweeps up in the forward half of the lower salon.
    sections=[(-29.99,5.10,1.49),(-29.4,5.81,1.52),(-26,6.22,1.55),(-17,6.55,1.56),
              (-9,6.72,1.56),(-2,6.80,1.58),(6,6.74,1.63),(11,6.61,1.71),(15,6.32,1.82),
              (18,5.95,1.98),(21,5.25,2.15),(24,4.2,2.3),(26,3.13,2.4),(28,1.70,2.53),(29.99,.09,2.68)]
    sides=[(w,h,z) for z,w,h in sections]
    top=sides+[(-x,y,z) for x,y,z in reversed(sides)]
    knuckle=[(.92*x,-.16,.982*z) for x,y,z in top]
    lower=[(.70*x,-1.53,.95*z) for x,y,z in top]
    keel=[(.33*x,-2.05,.91*z) for x,y,z in top]
    def skin(mat,a,b):
        for i in range(len(a)):
            j=(i+1)%len(a)
            m.quad(mat,a[i],a[j],b[j],b[i])
    skin('deep navy hull',knuckle,top)
    skin('antifouling',lower,knuckle)
    skin('antifouling',keel,lower)
    m.cap('antifouling',[(x,z) for x,y,z in keel],-2.05)
    stripe=[(x*1.003,.31,z*.994) for x,y,z in top]
    skin('marine enamel',stripe,[(x,.44,z) for x,y,z in stripe])
    # The working foredeck rises with the hull and carries paired mooring gear.
    for (z,w,h),(nz,nw,nh) in zip(sections,sections[1:]):
        m.quad('terrace timber',(-w,h,z),(w,h,z),(nw,nh,nz),(-nw,nh,nz),
               uv=[(-w/5,z/5),(w/5,z/5),(nw/5,nz/5),(-nw/5,nz/5)])
    for s in (-1,1):
        deck_line=[(s*w,h,z) for z,w,h in sections]
        lines(m,'marine enamel',[(x,y+.12,z) for x,y,z in deck_line],.19)
        for a,b in zip(deck_line,deck_line[1:]):
            count=max(1,math.ceil(math.dist(a,b)/1.65))
            for i in range(count):
                x,y,z=np.array(a)+(np.array(b)-a)*i/count
                rod(m,'brushed steel',(x,y+.1,z),(x,y+.96,z),.06)
        for h in (.47,.94):
            lines(m,'brushed steel',[(x,y+h,z) for x,y,z in deck_line],.067)
        bow_fascia=[(-10,6.58,1.68),(-7,6.62,1.77),(-3,6.67,2.24),(1,6.70,3.12),
                    (5,6.64,3.87),(9,6.59,4.15),(12,6.46,4.17),(15,6.22,3.89),(18,5.86,3.44),
                    (21,5.17,2.98),(23.2,4.41,2.68),(25.1,3.52,2.39)]
        band=[(s*w,y,z) for z,w,y in bow_fascia]
        bottom=[(s*w,float(np.interp(z,[q[0] for q in sections],[q[2] for q in sections]))-.035,z)
                for z,w,h in bow_fascia]
        for i in range(len(band)-1):
            m.quad('deep navy hull',bottom[i],bottom[i+1],band[i+1],band[i])
        lines(m,'marine enamel',band,.116)
        for z,w in [(16.2,6.09),(9.8,6.63)]:
            y=2.32
            # Stainless-sashed elongated oval windows on the forward navy band.
            rim=[(s*(w+.06),y+.26*math.sin(t*TAU/24),z+1.29*math.cos(t*TAU/24)) for t in range(24)]
            m.face('graphite',rim,[v for j in range(1,23) for v in (0,j,j+1)],None)
            lines(m,'brushed steel',rim,.09,True)
        for z,x in [(23.0,2.4),(25.1,1.35),(-26.8,4.0)]:
            base=2.36 if z>0 else 1.57
            block(m,'graphite',s*x,base,z,1.02,.12,.66)
            for off in [-.27,.27]:
                round_post(m,'graphite',s*x+off,z,base+.12,base+.52,.125,n=8)
                round_post(m,'brushed steel',s*x+off,z,base+.5,base+.56,.155,n=8)


def outline(stern,nose,width,curve=4.1):
    # Rounded panoramic forelights, long straight side bays and square-ended aft terrace.
    tangent=nose-curve
    return [(-width,stern), (width,stern), (width,tangent)]+[
        (width*math.cos(math.pi*i/14),tangent+curve*math.sin(math.pi*i/14)) for i in range(1,15)]


def stern_companionway(ring, x, forward):
    # The stairs emerge through the aft edge. Earcut holes must be entirely
    # inside their outer ring, so make an explicit notch in that edge.
    stern = ring[0][1]
    return [ring[0], (x-.73,stern), (x-.73,forward),
            (x+.73,forward), (x+.73,stern), *ring[1:]]


def glazed_room(m, floor, rear, front, width, height):
    ring=outline(rear,front,width)
    m.walls('marine enamel',ring,floor+.02,floor+.29)
    m.walls('panoramic glass',ring,floor+.29,floor+height-.20)
    m.walls('marine enamel',ring,floor+height-.2,floor+height)
    for a,b in ring_edges(ring):
        length=math.dist(a,b)
        count=math.ceil(length/1.90)
        for i in range(count):
            x,z=np.array(a)+(np.array(b)-a)*i/count
            rod(m,'graphite',(x,floor+.28,z),(x,floor+height-.17,z),.095)
            if length>12 and i%3==0:
                block(m,'marine enamel',x,floor,z,.17,height,.21)
    return ring


def chair(m,x,y,z,angle,deck=False):
    si,co=math.sin(angle),math.cos(angle)
    def pos(u,v,w):
        return x+co*u+si*w,y+v,z-si*u+co*w
    colour='ivory linen' if deck else 'upholstery blue'
    for u in [-.205,.205]:
        for w in [-.18,.18]:
            rod(m,'champagne brass',pos(u,.05,w*1.15),pos(.94*u,.47,w),.045)
    seat=rect(x,z,.48,.49,angle)
    plate(m,seat,y+.43,y+.52,colour)
    # Separate tapered, slightly raked upholstered back, with the brass handle
    # visible above each blue seat in the operator's main-hall photograph.
    back=[pos(-.21,.48,.18),pos(.21,.48,.18),pos(.19,.96,.29),
          pos(.14,1.02,.295),pos(-.14,1.02,.295),pos(-.19,.96,.29)]
    m.face(colour,back,[0,1,2,0,2,3,0,3,4,0,4,5],None)
    lines(m,'champagne brass',[pos(-.15,1.01,.30),pos(-.13,1.07,.31),pos(.13,1.07,.31),pos(.15,1.01,.30)],.026)


def table(m,x,y,z,r,seats,deck=False):
    round_post(m,'champagne brass',x,z,y,y+.69,.115,n=8)
    round_post(m,'ivory linen',x,z,y+.69,y+.755,r,n=16)
    round_post(m,'champagne brass',x,z,y+.755,y+.79,.14,n=8)
    for i in range(seats):
        a=TAU*i/seats
        chair(m,x+(r+.27)*math.sin(a),y,z+(r+.27)*math.cos(a),a,deck)


def safety_ring(m,s,x,y,z):
    vertices=24
    for i in range(vertices):
        a,b=TAU*i/vertices,TAU*(i+1)/vertices
        def p(r,t):return (s*x,y+r*math.sin(t),z+r*math.cos(t))
        m.quad('ivory linen' if i%6 in (0,1) else 'safety orange',p(.30,a),p(.30,b),p(.18,b),p(.18,a))


def staircase(m,side,z0,y,rise=2.89):
    # Switch from the aft deck up to the next landing; both sides have rails.
    run=4.3;x=side*4.80
    for i in range(15):
        block(m,'terrace timber',x,y+i*rise/15,z0+i*run/15,1.23,.12,.33)
    for dx in (-.61,.61):
        for i in (0,4,8,12,14):
            low=y+i*rise/15
            rod(m,'brushed steel',(x+dx,low,z0+i*run/15),(x+dx,low+.95,z0+i*run/15),.055)
        rod(m,'brushed steel',(x+dx,y+.95,z0),(x+dx,y+.95+rise,z0+run),.076)


def decks(m):
    # All levels are fitted separately so the interiors remain visible through
    # the forebay and from both river banks. The lower hall contains the stage.
    for level,(rear,nose,w,overhang) in enumerate([(-25.0,11.8,5.96,15.7),(-22.6,6.5,5.58,9.4),
                                                     (-17.9,-.85,5.18,2.05)]):
        y=1.57+level*2.89;ceil=y+2.63
        glazed_room(m,y,rear,nose,w,2.64)
        m.cap('ivory linen',outline(rear+.1,nose-.19,w-.12),y+.035)
        if level==2:
            roof=outline(-18.85,overhang,5.82)
        else:
            roof=outline(-28.3+level*2.2,overhang,w+.60,4.35)
        stair_x=(-1)**level*4.80
        stair_top=roof[0][1]+3.47
        deck=stern_companionway(roof,stair_x,stair_top) if level<2 else roof
        plate(m,deck,ceil-.19,ceil+.25,'marine enamel')
        # The forebays have continuous white coach-roof visors. Behind them
        # the exterior balcony and aft landings are teak rather than white.
        aft_end=(6.4,-.9,-13.0)[level]
        terrace=rect(0,(roof[0][1]+aft_end)/2,2*(w+.40),aft_end-roof[0][1]-.15)
        m.cap('terrace timber',stern_companionway(terrace,stair_x,stair_top) if level<2 else terrace,ceil+.265)
        m.cap('salon lighting',outline(rear+.12,nose-.25,w-.20),ceil-.20)

        lines(m,'white rail LEDs',[(x,ceil+.075,z) for x,z in roof],.095,True)
        # Exposed aft terrace rail and cropped side rails above each lower roof.
        if level<2:
            aft=roof[0][1];run=nose-8.0
            for side in (-1,1):
                xx=side*(w+.45);guard(m,[(xx,aft+.12),(xx,run)],ceil+.25,False)
            guard(m,[(-(w+.45),aft+.12),(w+.45,aft+.12)],ceil+.25,False)
            staircase(m,(-1)**level,aft-.70,y)
        # Continuous indirect ceiling coves, skirting and low partitions.
        for side in (-1,1):
            xx=side*(w-.49)
            block(m,'warm cabin lamps',xx,ceil-.23,(rear+nose-5)/2,.14,.09,nose-rear-5)
            for z in np.arange(rear+1.3,nose-3.5,5.1):
                block(m,'polished walnut',xx,y+.33,z,.30,2.17,.38)
                block(m,'warm cabin lamps',xx,y+1.33,z,.34,.48,.14)
            for z in (rear+2,nose-4):
                safety_ring(m,side,w+.63,ceil+.13,z)
        if level==0:
            stage=rect(0,rear+3.3,8.1,4.2)
            plate(m,stage,y+.04,y+.46,'polished walnut')
            block(m,'graphite',0,y+.47,rear+.97,7.4,1.95,.21)
            block(m,'stage ceiling',0,y+.65,rear+1.09,6.78,1.55,.06)
            for edge in (-1,1):
                for ix in (1.29,1.39,2.01):
                    block(m,'champagne brass',edge*ix,y+.048,-3.8,.033,.012,25.2)
            for x in (-3.35,3.35):
                for z in (-14.8,-10.4,-6.0,-1.6,2.8,7.2):
                    table(m,x,y+.04,z,.80,6)
            # Cyan inset coffer panels above the central promenade.
            for z in np.arange(-15.7,8,2.24):
                block(m,'stage ceiling',0,ceil-.26,z,3.2,.05,2.18)
        elif level==1:
            for x in (-3.22,3.22):
                for z in (-13.2,-8.6,-4.0,.6):
                    table(m,x,y+.04,z,.83,6)
            block(m,'polished walnut',0,y+.04,rear+2.2,6.8,.99,1.33)
            block(m,'ivory linen',0,y+1.03,rear+2.2,7.06,.105,1.53)
            block(m,'warm cabin lamps',0,y+.29,rear+2.89,6.50,.071,.035)
            for i in (-2.0,0,2.0):
                block(m,'graphite',i,y+1.42,rear+.27,1.22,.71,.12)
                block(m,'stage ceiling',i,y+1.47,rear+.35,1.1,.58,.04)
        else:
            for z in (-7.8,-3.08):
                block(m,'polished walnut',0,y+.04,z-1.81,9.66,2.46,.12)
                for x in (-2.87,2.87):
                    table(m,x,y+.04,z,.71,4)

    # Photo shows a broad rounded white rim around a smaller green observation
    # deck. The after balcony is open with seating and two rail-enclosed landings.
    y=10.24
    grass=outline(-18.6,-4.05,4.96,4.2)
    m.cap('sun deck inlay',grass,y+.018)
    guard(m,outline(-18.66,1.75,5.68,4.0),y)
    for x in (-2.95,2.95):
        table(m,x,y+.02,-8.1,.64,4,deck=True)
    aft=outline(-24.92,-18.45,5.40,1.1)
    plate(m,aft,y-.84,y-.60,'marine enamel','terrace timber')
    guard(m,aft,y-.60)
    for side in (-1,1):
        for z in [-23.7,-20.0]:
            rod(m,'marine enamel',(side*4.55,y-2.89,z),(side*4.55,y-.84,z),.17)
    for i in range(4):
        block(m,'terrace timber',0,y-.60+i*.15,-19.85+i*.32,1.6,.15,.34)
    # A compact wheelhouse below the radar mast has independently framed
    # glazing and a console; roof-mounted fittings stand clear of sightlines.
    bridge=outline(-3.3,.77,2.25,1.62)
    plate(m,bridge,y+.04,y+.37,'marine enamel')
    m.walls('panoramic glass',bridge,y+.37,y+1.18,outline(-3.43,.98,2.31,1.69))
    plate(m,outline(-3.60,1.11,2.43,1.70),y+1.18,y+1.32,'marine enamel')
    for x,z in bridge[::3]:rod(m,'graphite',(x,y+.34,z),(x*1.029,y+1.19,z+.05),.075)
    block(m,'graphite',0,y+.31,-.18,2.95,.41,.58)
    for x in (-.88,0,.88):block(m,'stage ceiling',x,y+.72,-.23,.60,.045,.24)
    for x in (-.72,.72):
        rod(m,'marine enamel',(x,y+1.3,-2.55),(x*.38,y+3.36,-1.57),.17,8)
    rod(m,'brushed steel',(-1.33,y+2.65,-1.91),(1.33,y+2.65,-1.91),.11,8)
    block(m,'marine enamel',0,y+3.40,-1.57,2.98,.13,.23)
    for x,mat in [(-2.22,'nav port'),(2.22,'nav starboard')]:
        block(m,mat,x,y+1.21,-1.88,.12,.13,.32)


def lettering(m):
    font_file=next(p for p in (
        '/System/Library/Fonts/Hiragino Sans GB.ttc',
        '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc') if Path(p).exists())
    image=Image.new('RGBA',(512,112))
    draw=ImageDraw.Draw(image)
    draw.text((256,52),'水 晶 公 主',font=ImageFont.truetype(font_file,55),anchor='mm',fill='#f1eeea')
    m.material('bow lettering',texture=png(image),rough=.5)
    m.materials['bow lettering'].update(alphaMode='MASK',alphaCutoff=.38)
    for side in (-1,1):
        y=3.02
        # This section narrows forward, so the letters lie against the sheer.
        def point(u,v):
            return (side*(6.25-(u-15)*.12+.06),y+(v-.5)*.78,u)
        z0,z1=(14.5,18.60) if side<0 else (18.60,14.5)
        m.quad('bow lettering',point(z0,0),point(z1,0),point(z1,1),point(z0,1),
               uv=[(0,1),(1,1),(1,0),(0,0)])

    script_font=next(p for p in ('/System/Library/Fonts/Supplemental/SnellRoundhand.ttc',
                     '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Italic.ttf') if Path(p).exists())
    graphic=Image.new('RGBA',(384,96))
    ImageDraw.Draw(graphic).text((190,45),'Crystal',font=ImageFont.truetype(script_font,78),fill='#746c47',anchor='mm')
    m.material('salon script',texture=png(graphic),rough=.49)
    m.materials['salon script'].update(alphaMode='MASK',alphaCutoff=.38)
    for side in (-1,1):
        x=side*6.185;z0,z1=(.3,2.3) if side<0 else (2.3,.3)
        m.quad('salon script',(x,7.055,z0),(x,7.055,z1),(x,7.365,z1),(x,7.365,z0),
               uv=[(0,1),(1,1),(1,0),(0,0)])



def main():
    OUT.parent.mkdir(parents=True,exist_ok=True)
    mesh=StreetMesh({'id':'crystal-princess','origin':(0,0),'name':'黄浦江 · 水晶公主','district':'浦江游览'})
    palette(mesh)
    hull(mesh)
    decks(mesh)
    lettering(mesh)
    # The rubbing strakes and top rails are included in overall beam and length.
    vertices=np.concatenate([np.asarray([v[:3] for v in batch[1]]) for batch in mesh.batches.values()])
    factors=[13.60/np.ptp(vertices[:,0]),1.,59.98/np.ptp(vertices[:,2])]
    center=(vertices.max(axis=0)+vertices.min(axis=0))/2
    for _,verts,_ in mesh.batches.values():
        for i,v in enumerate(verts):
            verts[i]=((v[0]-center[0])*factors[0],v[1],(v[2]-center[2])*factors[2],*v[3:])
    pack=shutil.which('gltfpack')
    if not pack:
        raise RuntimeError('Install meshoptimizer gltfpack on PATH.')
    with tempfile.TemporaryDirectory() as temp:
        raw=Path(temp)/'master.glb';mesh.write(raw)
        subprocess.run([pack,'-i',str(raw),'-o',str(OUT),'-cc','-km','-vp','16','-vn','10','-vt','13'],check=True)
    raw=OUT.read_bytes()
    size=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+size])
    doc['asset']['copyright']='Original geometry and drawn materials, Shanghai Overdrive. Vessel and reference photographs remain with their respective owners.'
    doc['asset']['extras']={'reference':SURVEY,'metres':[59.98,13.60],'waterline':0,'bow':'+Z'}
    payload=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
    payload+=b' '*(-len(payload)%4)
    body=raw[20+size:]
    OUT.write_bytes(struct.pack('<4sIIII',b'glTF',2,20+len(payload)+len(body),len(payload),0x4e4f534a)+payload+body)


if __name__=='__main__':
    main()
