"""Build the footprint-registered Shanghai Theatre Academy Huashan campus.

uv run --with numpy --with pillow --with mapbox-earcut --with shapely python tools/build_sta_campus.py
Requires meshoptimizer gltfpack on PATH. Survey coordinates are local Shanghai metres.
"""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
from yanan_east_models import StreetMesh, add_wall, belt, faces, fanlight, pane, png, rod, round_post, scaled
from bund_palace_hotel_model import Elevation
from sta_shangxi import shangxi_tower

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/assets/streets/hengfu'
PLAN = json.loads((ROOT / 'tools/surveys/sta-campus.json').read_text())
ID = 'hengfu-sta-campus'
NAME = '上海戏剧学院 · 华山路校区'
KEYS = ['theatre','xiong','red','duan','library','jianwu','zhongyi','newspace',
        'renzhi','zuolin','yuxiu','annex','seven','southTower','serviceHut','shangxi']


def exterior(ring):
    return list(orient(Polygon(ring), sign=-1).exterior.coords[:-1])


def at(edge, s, d):
    return edge.point(s, 0, d)[::2]


def rect(edge, s, t, near, far):
    return [at(edge,s,near),at(edge,t,near),at(edge,t,far),at(edge,s,far)]


def solid(mesh, walls, ring, material, bottom, top, roof='slate'):
    mesh.walls(material,ring,bottom,top)
    mesh.cap(roof,ring,top)
    add_wall(walls,ring,bottom,top)


def palette(mesh):
    solids = {
        'basalt':'#555550', 'warm stone':'#c5b49c', 'granite':'#9e9684',
        'slate':'#66635f', 'stone gray':'#9c9a92','pale stone':'#cbc7bd',
        'terracotta':'#a25f47','timber':'#5b473a','handrail':'#42453f',
        'steel':'#797b75','red panel':'#914632','bronze screen':'#9c774f',
        'canopy soffit':'#b4afa0','door reveal':'#393938','tower aluminium':'#aaaead',
    }
    for name,colour in solids.items():
        mesh.material(name,colour,metal=.12 if name in ('steel','tower aluminium','bronze screen') else 0,rough=.77)
    # A repeating drawn brick texture uses metric UVs from StreetMesh and has no baked lighting.
    for name, base, mortar in [('red masonry',(148,74,54),(139,94,72)),('striped villa masonry',(135,94,73),(150,123,97)),('north gate stone',(157,147,128),(125,117,102)),('ochre brick',(141,120,90),(129,113,90))]:
        w,h=256,256
        im=Image.new('RGB',(w,h),mortar); d=ImageDraw.Draw(im)
        courses=8 if name=='north gate stone' else 42
        cols=3 if name=='north gate stone' else 20
        for row in range(courses):
            y=row*h/courses
            for col in range(-1,cols):
                x=(col+.5*(row%2))*w/cols
                jitter=((37*row+11*col)%7)-3
                brick=(round(v+jitter) for v in base)
                if name.startswith('striped') and row%12 in (2,3,4):
                    brick=(104+jitter,105+jitter,95+jitter)
                d.rectangle((round(x),round(y),round(x+w/cols)-2,round(y+h/courses)-2),fill=tuple(brick))
        mesh.material(name,texture=png(im),rough=.92)
    # Opaque laminated-glass layers retain a darker interior at the foot of each
    # panel while the game's environment supplies moving specular reflections.
    for name,top,base,emit in [
        ('casement',(87,98,99),(61,65,61),None),
        ('unlit foyer glass',(108,129,134),(64,75,73),None),
        ('foyer lobby',(116,133,128),(86,86,75),'#584a34'),
        ('occupied room',(133,132,114),(105,101,86),'#5e503c')
    ]:
        im=Image.new('RGB',(64,96))
        d=ImageDraw.Draw(im)
        for y in range(96):
            t=(y/95)**.78
            rgb=tuple(round(a+(b-a)*t) for a,b in zip(top,base))
            d.line((0,y,63,y),fill=rgb)
        mesh.material(name,texture=png(im),metal=.25,rough=.33,emissive=emit)
        mesh.materials[name].pop('extras',None)
    mesh.material('草坪','#657843',rough=.98)
    mesh.material('blue metal','#596d79',metal=.18,rough=.77)
    # Pebble dash on the paired historic houses, independently of their brick roofing.
    yy,xx=np.indices((80,80)); speck=(17*xx+31*yy+xx*yy)%21-10
    im=Image.fromarray(np.uint8(np.array([172,158,133])+speck[:,:,None]))
    mesh.material('pebbled dash',texture=png(im),rough=.95)


def label(mesh, face, name, chars, width, height, s, y, bg, fg, depth, vertical=False):
    paths=['/System/Library/Fonts/STHeiti Medium.ttc','/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc']
    fontpath=next((path for path in paths if Path(path).exists()),None)
    if not fontpath: raise RuntimeError('Install a CJK font (STHeiti Medium or Noto Sans CJK).')
    w,h=(72,432) if vertical else (384,64)
    im=Image.new('RGB',(w,h),bg);d=ImageDraw.Draw(im)
    font=ImageFont.truetype(fontpath,round(min(h*.78,w*.8)) if vertical else round(min(h*.78,w*.92/len(chars))))
    if vertical:
        for i,c in enumerate(chars):d.text((w/2,h*(i+.5)/len(chars)),c,font=font,fill=fg,anchor='mm')
    else:d.text((w/2,h/2),chars,font=font,fill=fg,anchor='mm')
    mesh.material(name,texture=png(im),rough=.78)
    face.face(mesh,name,s-width/2,s+width/2,y,y+height,depth,uv=[(0,1),(1,1),(1,0),(0,0)])


def roof(mesh,ring,eave,rise):
    # True four-sided hip. Corners follow the surveyed rectangular footprint.
    p=[np.asarray(x) for x in ring]
    if np.linalg.norm(p[1]-p[0])<np.linalg.norm(p[2]-p[1]):p=p[1:]+p[:1]
    direction=p[1]-p[0]; length=np.linalg.norm(direction); unit=direction/length
    half=min(length/2-.05,np.linalg.norm(p[2]-p[1])/2)
    left=(p[0]+p[3])/2+unit*half; right=(p[1]+p[2])/2-unit*half
    def v(x,y):return (x[0],y,x[1])
    a,b,c,d=[v(q,eave) for q in p];l,r=v(left,eave+rise),v(right,eave+rise)
    mesh.quad('terracotta',a,b,r,l);mesh.quad('terracotta',c,d,l,r)
    mesh.triangle('terracotta',d,a,l);mesh.triangle('terracotta',b,c,r)
    rod(mesh,'terracotta',l,r,.20,6)


def dormer(mesh,edge,s,w,y,d):
    # The window gable projects from the hip. The ridge ends behind the dormer.
    X=lambda u,h,b:edge.point(s+u,y+h,d+b)
    mesh.quad('pale stone',X(-w/2,0,0),X(w/2,0,0),X(w/2,.7,0),X(-w/2,.7,0))
    mesh.triangle('pale stone',X(-w/2,.7,0),X(w/2,.7,0),X(0,1.45,0))
    mesh.quad('terracotta',X(-w*.57,.6,.12),X(0,1.52,.12),X(0,1.52,-2.35),X(-w*.57,.6,-2.35))
    mesh.quad('terracotta',X(0,1.52,.12),X(w*.57,.6,.12),X(w*.57,.6,-2.35),X(0,1.52,-2.35))
    pane(mesh,edge,'casement',s,w*.55,y+.13,y+.67,d+.03,'timber')


def red_building(mesh,walls):
    ring=PLAN['red']['ring']; outer=exterior(ring)
    lawn=Polygon(PLAN['redLawn']['ring'])
    mesh.prism('warm stone',list(lawn.buffer(.20,join_style='mitre').exterior.coords[:-1]),.08,.19)
    mesh.cap('草坪',list(lawn.exterior.coords[:-1]),.20)
    solid(mesh,walls,ring,'red masonry',0,15.8)
    belt(mesh,outer,'basalt',.05,.5,.12)
    front=Elevation(ring[0],ring[1])
    for e in faces(outer):
        n=round(e.length/3.25); pitch=e.length/n
        for level in range(4):
            low=level*3.88
            for i in range(n):
                # Four-storey classrooms; modest light in two adjoining rooms on one floor.
                lit=level==1 and 2<=i<=3 and e.length>49
                pane(mesh,e,'occupied room' if lit else 'casement',(i+.5)*pitch,pitch*.65,
                     low+.72,low+3.14,.035,'timber')
            e.face(mesh,'warm stone',0,e.length,low+3.44,low+3.58,.04)
    # Existing steel-and-bronze sunshades project in grouped bays on the lawn elevation.
    for y, intervals in [(3.68,[(.02,.98)]),(7.57,[(.015,.16),(.33,.68),(.845,.985)]),
                         (11.45,[(.04,.15),(.34,.41),(.6,.67),(.845,.965)]),
                         (15.31,[(.04,.15),(.34,.41),(.6,.67),(.845,.965)])]:
        for a,b in intervals:
            lo,hi=a*front.length,b*front.length
            front.trim(mesh,'bronze screen',lo,hi,y-.23,y+.26,.02,1.48)
            facebars=max(3,round((hi-lo)/.30))
            for j in range(facebars):
                post=lo+(j+.5)*(hi-lo)/facebars
                front.face(mesh,'timber',post-.035,post+.035,y-.13,y+.17,1.49)
            for s in (lo+.15,hi-.15):front.trim(mesh,'steel',s-.05,s+.05,y-3.6,y,1.33,1.43)
    for s in np.linspace(front.length*.44,front.length*.56,3):
        front.trim(mesh,'stone gray',s-.32,s+.32,3.9,15.62,.02,.16)
    belt(mesh,outer,'warm stone',15.65,.22,.32)
    roof(mesh,scaled(ring,1.008),15.88,2.15)
    for t in (.195,.35,.5,.65,.805):dormer(mesh,front,t*front.length,2.25,16.05,-1.35)


def xiong_house(mesh,walls):
    ring=PLAN['xiong']['ring']; front=Elevation(ring[2],ring[1])
    core=scaled(ring,.81,.81)
    solid(mesh,walls,ring,'granite',0,.83)
    solid(mesh,walls,core,'striped villa masonry',.83,8.65)
    for e in faces(exterior(core)):
        n=max(2,round(e.length/3.55)); pitch=e.length/n
        for level in range(2):
            for i in range(n):
                s=(i+.5)*pitch; y=.84+level*3.97
                if i==n//2 and e.length>17 and not level:
                    fanlight(mesh,e,'casement','terracotta','timber',s,1.55,y,y+2.07,.42)
                else:pane(mesh,e,'casement',s,1.32,y+.76,y+2.85,.04,'timber')
    # Collision encloses only the solid wall, so each balcony remains open at ground level.
    solid(mesh,walls,ring,'timber',4.66,4.89)
    for e in faces(exterior(ring)):
        n=max(3,round(e.length/3.4))
        for i in range(n):
            x,z=at(e,e.length*i/n,-.20)
            round_post(mesh,'granite',x,z,.84,1.35,.30,n=8)
            round_post(mesh,'warm stone',x,z,1.35,4.68,.205,.155,n=8)
            round_post(mesh,'timber',x,z,4.9,8.68,.155,.13,n=8)
        e.trim(mesh,'timber',0,e.length,5.87,5.99,-.29,-.09)
        for i in range(1,n*6):
            e.face(mesh,'handrail',e.length*i/(n*6)-.024,e.length*i/(n*6)+.024,4.87,5.90,-.22)
    for i in range(5):
        t=4-i
        front.trim(mesh,'granite',front.length*.40,front.length*.60,.0,.165*(i+1),-.02,.34*(t+1))
    roof(mesh,scaled(ring,1.04),8.7,3.17)
    for t in (.29,.71):dormer(mesh,front,front.length*t,1.95,9.10,-1.45)
    add_wall(walls,ring,8.65,8.72)


def duanjun(mesh,walls):
    ring=PLAN['duan']['ring']
    solid(mesh,walls,ring,'red panel',0,9.62)
    # Indices 2 through 10 follow the convex front in the OSM outline.
    for i in range(2,11):
        e=Elevation(ring[i+1],ring[i]); span=e.length
        for level,(bot,top) in enumerate(((.43,3.65),(3.90,8.52))):
            glazing='foyer lobby' if level==0 and i in (6,7,8) else 'unlit foyer glass'
            e.face(mesh,glazing,0,span,bot,top,.055,uv=[(0,1),(1,1),(1,0),(0,0)])
            if i in (2,3) and level==0:
                e.face(mesh,'red panel',0,span,.50,4.68,.125)
            count=max(1,round(span/1.65))
            for j in range(count):
                s=span*j/count
                e.face(mesh,'steel',s,s+.065,bot,top,.085)
        e.trim(mesh,'steel',0,span,3.65,3.86,-.02,.22)
        e.trim(mesh,'canopy soffit',0,span,8.65,8.79,-.025,1.25)
        rod(mesh,'steel',e.point(span/2,8.75,-.05),e.point(span/2,9.15,1.2),.1)
        e.trim(mesh,'red panel',0,span,9.04,10.64,1.11,1.29)
    # Make a continuous copper-coloured rim along the curved canopy.
    for i in range(3,11):
        a=Elevation(ring[i],ring[i-1]); b=Elevation(ring[i+1],ring[i])
        mesh.quad('red panel',a.point(0,9.04,1.29),b.point(b.length,9.04,1.29),b.point(b.length,10.64,1.29),a.point(0,10.64,1.29))
    add_wall(walls,ring,9.62,9.68)


def experimental(mesh,walls):
    ring=PLAN['theatre']['ring']
    solid(mesh,walls,ring,'stone gray',0,12.55)
    tower=[ring[0],ring[1],ring[10],ring[11]]
    solid(mesh,walls,tower,'pale stone',12.55,21.3)
    main=Elevation(ring[6],ring[5]); length=main.length
    # Fully glazed foyer facing its mapped public forecourt; ash-grey outer frame
    # with a deep red inside return as in the after-renovation acceptance photograph.
    main.face(mesh,'unlit foyer glass',.57,length-.57,.38,12.04,.055,uv=[(0,1),(1,1),(1,0),(0,0)])
    for j in range(1,10):
        s=length*j/10
        main.face(mesh,'steel',s-.037,s+.037,.30,12.05,.085)
    for y in (3.13,5.83,8.65,11.4):
        main.face(mesh,'steel',.57,length-.57,y,y+.055,.092)
    for s in (.18,length-.18):
        main.trim(mesh,'red panel',s-.18,s+.18,.12,12.28,-.08,.62)
    main.trim(mesh,'red panel',0,length,12.07,12.44,-.08,.62)
    main.trim(mesh,'pale stone',-.32,length+.32,12.37,12.84,-.45,.73)
    for s in (-.11,length+.11):main.trim(mesh,'pale stone',s-.18,s+.18,.18,12.46,-.45,.74)
    for t in (.44,.73):
        s=t*length
        pane(mesh,main,'foyer lobby',s,3.36,.2,2.65,.115,'steel')
        for k in (-1.78,1.78):main.trim(mesh,'red panel',s+k-.11,s+k+.11,.1,2.94,.07,.6)
        main.trim(mesh,'red panel',s-1.9,s+1.9,2.65,2.95,.07,.6)
    label(mesh,main,'剧院字牌','上戏剧院',3.8,.95,length*.20,9.80,'#64706f','#eeeae1',.12)
    for i in (2,8):
        e=Elevation(ring[i+1],ring[i]);n=max(1,round(e.length/2.3))
        for y in (2.35,6.10):
            for j in range(n):pane(mesh,e,'unlit foyer glass',e.length*(j+.5)/n,e.length/n-.18,y,y+2.10,.035)
    for i in range(4):
        main.trim(mesh,'granite',-.3,length+.3,.08,.125*(i+1)+.08,-.02,(4-i)*.38)
    mesh.cap('granite',PLAN['plaza']['ring'],.065)


def casements(mesh,ring,levels,pitch,wall_height, *, glass='casement',frame='timber'):
    for e in faces(exterior(ring)):
        count=max(1,round(e.length/pitch))
        for j in range(count):
            for floor in range(levels):
                low=.65+floor*wall_height/levels
                pane(mesh,e,glass,(j+.5)*e.length/count,min(1.65,e.length/count*.59),low,
                     low+wall_height/levels*.61,.045,frame)


def historic_villas(mesh,walls):
    # The north elevations have pairs of projecting rooms. Keep their setbacks,
    # instead of filling the notches with the roof of the principal wing.
    for key in ('jianwu','zhongyi'):
        ring=PLAN[key]['ring']; outer=exterior(ring); h=7.08
        solid(mesh,walls,ring,'pebbled dash',0,h,'terracotta')
        belt(mesh,outer,'granite',0,.50,.09)
        casements(mesh,ring,2,3.75,h)
        front=Elevation(ring[0],ring[1]);depth=10.35 if key=='jianwu' else 10.85
        roof(mesh,rect(front,-.24,front.length+.24,-depth,.25),h,2.54)
        for i in ((4,8) if key=='jianwu' else (2,6)):
            a,b=ring[i:i+2];e=Elevation(a,b)
            centre=Polygon(ring).centroid
            inward=e.dx*(centre.y-e.a[1])-e.dz*(centre.x-e.a[0])
            depth=7.35 if inward>0 else -7.35
            roof(mesh,rect(e,0,e.length,0,depth),h,1.57)
        for t in (.18,.81):
            chimney=rect(front,t*front.length,t*front.length+.63,-3.9,-3.2)
            mesh.prism('red masonry',chimney,h+.85,h+2.76)
        for t in (.31,.67):
            s=front.length*t
            pane(mesh,front,'door reveal',s,1.5,.09,2.28,.07)
    # The single-storey Yu Xiu villa's central terrace and conservatory are
    # visible in the conservation photographs; retain the open arched balcony.
    ring=PLAN['yuxiu']['ring']; south=Elevation(ring[0],ring[1]); h=4.20
    solid(mesh,walls,ring,'ochre brick',0,h,'terracotta')
    casements(mesh,ring,1,3.15,h)
    core=rect(south,0,south.length,-6.55,-.90)
    roof(mesh,core,h,1.45)
    back=rect(south,1.05,south.length-.8,-12,-6.1)
    roof(mesh,back,h,1.26)
    for s in (1.48,south.length-1.80):
        mesh.prism('ochre brick',rect(south,s-.23,s+.23,-.13,.72),.77,3.98)
    # Half-round south-facing terrace with open masonry piers and a stone coping.
    c=south.length*.25; radius=2.55
    theta=np.linspace(0,np.pi,16)
    arc=[at(south,c+radius*np.cos(a),.05+radius*np.sin(a)) for a in theta]
    solid(mesh,walls,arc,'ochre brick',0,.72,'granite')
    for j in range(0,16,3):
        x,z=arc[j];round_post(mesh,'ochre brick',x,z,.72,1.42,.235,n=6)
    for a,b in zip(arc,arc[1:]):
        rod(mesh,'granite',(a[0],1.46,a[1]),(b[0],1.46,b[1]),.23)
    start=.46*south.length;end=.91*south.length
    for i in range(4):
        south.trim(mesh,'granite',start,end,0,.17*(i+1),-.04,(4-i)*.38)
    south.face(mesh,'unlit foyer glass',start,end,.71,3.84,.29,uv=[(0,1),(1,1),(1,0),(0,0)])
    for s in np.linspace(start,end,5):south.face(mesh,'handrail',s-.048,s+.048,.71,3.84,.32)


def new_space(mesh,walls):
    ring=PLAN['newspace']['ring'];outer=exterior(ring);h=9.35
    solid(mesh,walls,ring,'striped villa masonry',0,h,'terracotta')
    belt(mesh,outer,'pale stone',.05,.72,.07)
    belt(mesh,outer,'terracotta',h-.41,.38,.15)
    for e in faces(outer):
        if e.length<5:continue
        n=max(1,round(e.length/3.65));pitch=e.length/n
        for j in range(n):
            s=(j+.5)*pitch
            for y in (1.15,5.45):
                pane(mesh,e,'casement',s,pitch*.59,y,y+2.42,.05,'timber')
                e.trim(mesh,'warm stone',s-pitch*.33,s+pitch*.33,y-.12,y+.01,.03,.13)
            e.trim(mesh,'terracotta',j*pitch,j*pitch+.25,.72,h,-.02,.13)
            # Brick segmental arch spans above the upper paired lights.
            for nseg in range(9):
                left=(nseg-4.5)*pitch*.095;right=left+pitch*.095
                y1=8.0+.44*(1-(left/(pitch*.44))**2)
                y2=8.0+.44*(1-(right/(pitch*.44))**2)
                mesh.quad('terracotta',e.point(s+left,y1,.075),e.point(s+right,y2,.075),
                          e.point(s+right,y2+.18,.075),e.point(s+left,y1+.18,.075))
    a,b=ring[0],ring[1];edge=Elevation(a,b)
    roof(mesh,rect(edge,0,edge.length,-.11,20.28),h,1.77)
    e=max(faces(outer),key=lambda side:side.length)
    dormer(mesh,e,e.length*.62,1.82,h+.29,-1.3)


def campus_wings(mesh,walls):
    library=PLAN['library']['ring']; outer=exterior(library);h=15.2
    solid(mesh,walls,library,'stone gray',0,h)
    for e in faces(outer):
        n=max(1,round(e.length/3.1));pitch=e.length/n
        front=e.a[1]>719 and e.length>13
        for k in range(4):
            y=3.70*k+.40
            for i in range(n):
                pane(mesh,e,'unlit foyer glass',(i+.5)*pitch,pitch*(.88 if front else .62),y+.38,y+2.90,.06,'steel')
            e.trim(mesh,'bronze screen',0,e.length,y+2.91,y+3.16,-.03,.20 if front else .09)
    # Tall vertical stair bay and raised metal roof along the L-shaped library.
    roof_pier=library[2:4]+[library[4]]
    mesh.prism('stone gray',scaled(roof_pier,.85),15.2,16.15)
    for key,levels,h,facade in [('zuolin',4,14.5,'warm stone'),('renzhi',2,8.25,'stone gray'),
                                ('annex',2,8.15,'striped villa masonry'),('seven',1,4.54,'warm stone')]:
        ring=PLAN[key]['ring']; outer=exterior(ring)
        solid(mesh,walls,ring,facade,0,h)
        casements(mesh,ring,levels,3.55,h)
        belt(mesh,outer,'granite',.02,.53,.09)
        for k in range(1,levels):
            belt(mesh,outer,'warm stone',h*k/levels-.19,.23,.18)
        if key=='zuolin':
            roof(mesh,scaled(ring,1.018),h,2.17)
            for e in (outer[0:2],outer[2:4]):
                f=Elevation(*e)
                for t in (.02,.97):f.trim(mesh,'red masonry',t*f.length-.17,t*f.length+.17,.57,h,-.04,.16)
        elif key=='annex':roof(mesh,scaled(ring,1.008),h,1.42)
        else:belt(mesh,outer,'pale stone',h-.15,.20,.17)


def gates(mesh,walls):
    def alignment(key,back):
        start=np.array(PLAN[key]['road']); vector=np.array(PLAN[key]['drive'])-start
        direction=vector/np.linalg.norm(vector)
        # Face out towards the public street, with the access centre at s=0.
        horizontal=np.array([-direction[1],direction[0]])
        p=start+back*direction
        return Elevation(tuple(p),tuple(p+horizontal*20))
    # Freestanding tower and a small guard booth flank the open Huashan driveway.
    ring=PLAN['southTower']['ring']
    e=Elevation(ring[4],ring[0])
    tower=rect(e,.83,e.length-.16,-1.85,.05)
    solid(mesh,walls,tower,'tower aluminium',0,11.75)
    side=rect(e,.13,.83,-1.72,-.40)
    solid(mesh,walls,side,'tower aluminium',2.9,9.28)
    for x in (1.05,1.34):e.face(mesh,'door reveal',x,x+.085,8.8,11.36,.061)
    label(mesh,e,'华山路门牌','上海戏剧学院',1.00,7.0,e.length*.73,4.33,'#aaaead','#474c4c',.064,True)
    booth=rect(e,.10,e.length-.05,.10,1.68)
    solid(mesh,walls,booth,'steel',0,2.54)
    for front in faces(exterior(booth)):front.face(mesh,'unlit foyer glass',.14,front.length-.14,.82,2.28,.036)
    mesh.prism('slate',scaled(booth,1.15),2.54,2.68)
    # The blue corrugated roof at the back of the parking entrance covers a low
    # ancillary structure rather than the tall tower inferred by the height raster.
    hut=PLAN['serviceHut']['ring']
    solid(mesh,walls,hut,'stone gray',0,2.44,'blue metal')
    mesh.prism('blue metal',scaled(hut,1.055),2.44,2.56)
    # The north entry granite sign and matching lintel face West Yan'an Road.
    e=alignment('yananGate',13.3)
    for s,t in [(-5.34,-3.72),(3.72,12.4)]:
        base=rect(e,s,t,-.96,.13)
        solid(mesh,walls,base,'north gate stone',0,3.65)
        mesh.prism('pale stone',scaled(base,1.04),3.65,3.89)
    lintel=rect(e,-4.55,4.62,-.9,.1)
    solid(mesh,walls,lintel,'north gate stone',3.66,4.49)
    mesh.prism('pale stone',scaled(lintel,1.025),4.49,4.62)
    label(mesh,e,'延安西路校名','上海戏剧学院',5.53,.92,8.0,1.48,'#9d9380','#554d40',.145)
    return e


def main():
    allpoints=np.concatenate([PLAN[k]['ring'] for k in KEYS]+[PLAN['plaza']['ring']]+[[PLAN['yananGate']['road']]])
    ox,oz=np.round((allpoints.min(axis=0)+allpoints.max(axis=0))/2,2)
    site={'id':ID,'name':NAME,'origin':[ox,oz],'district':'上海 · 静安区'}
    m=StreetMesh(site); walls=[];palette(m)
    for fn in (red_building,xiong_house,duanjun,experimental,historic_villas,new_space,campus_wings,gates):fn(m,walls)
    shangxi_tower(m,walls,PLAN['shangxi'],ROOT/'dist/assets/models/revuelto.glb')
    m.materials={k:v for k,v in m.materials.items() if any(key[0]==k for key in m.batches)}
    path=OUT/'sta-campus.glb'; pack=shutil.which('gltfpack')
    if not pack:raise RuntimeError('Install meshoptimizer gltfpack on PATH.')
    with tempfile.TemporaryDirectory() as tmp:
        raw=Path(tmp)/path.name
        m.write(raw)
        subprocess.run([pack,'-i',str(raw),'-o',str(path),'-cc','-km','-kn','-ke','-vp','16','-vt','14','-vn','10'],check=True)
    points=np.concatenate([np.asarray([p[:3] for p in verts])[:,[0,2]] for _,verts,_ in m.batches.values()])
    low=points.min(axis=0)+[ox,oz];high=points.max(axis=0)+[ox,oz]
    entry={'id':ID,'name':NAME,'district':site['district'],'kind':'hengfu-landmark','role':'building',
           'center':[ox,oz],'position':[ox,0,oz],'bounds':list(np.round([*low,*high],2)),'radius':760,
           'arrivalStreet':'华山路','arrival':{'street':'华山路','way':482569921,'point':PLAN['huashanGate']['road']},
           'url':'assets/streets/hengfu/'+path.name,'revision':hashlib.sha256(path.read_bytes()).hexdigest()[:12],
           'walls':walls,'replaceIds':[PLAN[k].get('way',PLAN[k].get('sourceId')) for k in KEYS],'credit':'assets/streets/hengfu/sta-sources.json'}
    (OUT/'sta-entries.json').write_text(json.dumps([entry],ensure_ascii=False,separators=(',',':'))+'\n')


if __name__=='__main__':
    main()
