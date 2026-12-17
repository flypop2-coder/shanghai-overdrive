"""Build three East Nanjing Road department stores in georeferenced metres.

Run directly to update the GLB and height-resolved collision rings. Optional
--bake-plates DIR rectifies the four licensed originals listed in the site JSON, by
original Wikimedia filename. Normal builds only need the checked-in photo atlas.
"""
from io import BytesIO
import argparse
import hashlib
import json
import math
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps
from shapely.geometry import LineString, Polygon

from build_pudong_residences import ResidentialMesh
from nanjing_department_street import add_department_street
from bund_palace_hotel_model import Elevation, arch, pediment, roof_ring

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'dist/assets/shanghai/huangpu/nanjing-department-stores.json'
ATLAS = ROOT / 'tools/surveys/nanjing-department-store-plates.webp'
CELL = (256, 384)
COLS, ROWS = 4, 4
# Coordinates are in orientation-corrected previews. Crops omit sky and people.
PLATES = {
    'sincere-corner': (4, 507, [(157,354),(279,342),(291,609),(145,611)]),
    'sincere-bay': (4, 507, [(287,359),(354,377),(373,607),(289,609)]),
    'watch-face': (4, 507, [(151,268),(266,254),(268,325),(127,345)]),
    'watch-side': (4, 507, [(274,254),(354,282),(354,351),(275,326)]),
    'wing-bay': (8, 1100, [(345,273),(486,225),(464,673),(289,673)]),
    'wing-gallery': (8, 1100, [(357,199),(492,158),(482,224),(345,264)]),
    'wing-pair': (8, 1100, [(555,443),(645,444),(644,525),(551,525)]),
    'wing-oculus': (8, 1100, [(556,209),(643,206),(644,240),(554,244)]),
    'new-upper': (23, 507, [(204,82),(282,85),(291,192),(199,194)]),
    'new-triple': (23, 507, [(200,221),(295,222),(306,474),(186,475)]),
    'new-entrance': (23, 507, [(187,477),(308,477),(312,649),(178,648)]),
    'shop-perfume': (10,1500,[(760,862),(840,864),(838,897),(760,901)]),
    'shop-jewels': (10,1500,[(872,864),(931,865),(930,899),(872,900)]),
    'shop-counter': (10,1500,[(614,858),(675,859),(675,903),(613,902)]),
    'service-window': (8, 1100, [(363,467),(388,466),(385,538),(357,541)]),
}


def projective_crop(image, preview_width, corners):
    w, h = CELL
    scale = image.width / preview_width
    matrix, target = [], []
    for (x, y), (sx, sy) in zip([(0,0),(w,0),(w,h),(0,h)], corners):
        sx, sy = sx*scale, sy*scale
        matrix.extend([[x,y,1,0,0,0,-sx*x,-sx*y], [0,0,0,x,y,1,-sy*x,-sy*y]])
        target.extend((sx,sy))
    coeff = np.linalg.solve(np.asarray(matrix), target)
    return image.transform(CELL, Image.Transform.PERSPECTIVE, coeff, Image.Resampling.BICUBIC)


def bake_plates(directory, site):
    originals = {}
    for record in site['sources']:
        if 'plateNumber' not in record:
            continue
        raw = (directory / record['title']).read_bytes()
        if hashlib.sha256(raw).hexdigest() != record['sha256']:
            raise ValueError('Photograph checksum mismatch: '+record['title'])
        originals[record['plateNumber']] = ImageOps.exif_transpose(Image.open(BytesIO(raw))).convert('RGB')
    atlas = Image.new('RGB', (COLS*CELL[0], ROWS*CELL[1]))
    for i, (source, width, corners) in enumerate(PLATES.values()):
        tile = projective_crop(originals[source], width, corners)
        atlas.paste(tile, ((i%COLS)*CELL[0], (i//COLS)*CELL[1]))
    atlas.save(ATLAS, 'WEBP', quality=92, method=6)


def png(image, colors=192):
    data = BytesIO()
    image.quantize(colors=colors, dither=Image.Dither.NONE).save(data, 'PNG', optimize=True)
    return data.getvalue()


def finishes(mesh):
    atlas = Image.open(ATLAS).convert('RGB'); w,h = CELL
    # Wall washers light stone from below. The glass stays dark. The clock
    # display near the top of the Sincere corner emits its own coloured light.
    emission = Image.new('RGB', atlas.size)
    for i, key in enumerate(PLATES):
        x,y=(i%COLS)*w,(i//COLS)*h
        sample=np.asarray(atlas.crop((x,y,x+w,y+h)).resize((64,96)),dtype=float)/255
        v,u=np.mgrid[0:96,0:64]; gray=np.mean(sample,axis=2)
        if key.startswith('watch'):
            rgb=np.minimum(1,sample*[1.31,1.36,1.49]+np.minimum(gray,.14)[:,:,None]*.12)
        elif key.startswith('shop-'):
            rgb=np.minimum(1,sample*[1.13,1.03,.88])
        else:
            warm = key.startswith('wing')
            energy = (.055 + (.82 if warm else .25)*np.cos((u/64-.04)*math.pi)**8
                      + (.62 if warm else .23)*np.exp(-((v/95-.98)/.21)**2))
            rgb=np.clip(energy[:,:,None]*(gray[:,:,None]**1.6)*([1.20,.87,.48] if warm else [.91,.82,.67]),0,1)
        emission.paste(Image.fromarray(np.uint8(rgb*255)).resize((w,h),Image.Resampling.BILINEAR),(x,y))
    mat = mesh.material('Street elevations · Suicasmo / Supanut Arunoprayote',rough=.84,texture=png(atlas,248),
                        emissive='#ffffff',emissive_texture=png(emission.resize((512,576)),96))
    mesh.materials[mat]['extras']={'source':'Suicasmo (CC0 1.0), Supanut Arunoprayote (CC BY 4.0). Rectified window and facade details; original URLs and derivative credits in the site survey.'}
    palette = {'limestone':('#c4beb0',.87),'pale':('#d1cbbc',.84),'cream':('#c6b7a2',.85),
               'sandstone':('#b6a68c',.85),'ochre':('#a99880',.82),'shadow':('#5b5347',.90),
               'roof':('#73716c',.94),'lead':('#606164',.58),'iron':('#49453c',.61),
               'bronze':('#7f6951',.48),'shop':('#3d4a48',.33),'sash':('#9a9585',.62),
               'crown':('#bfb6a2',.73),'recess':('#5c6664',.71),'granite':('#776f62',.76),
               'red':('#b1362b',.78),'clay':('#a08160',.85)}
    mats={key:mesh.material(key,color,rough=r) for key,(color,r) in palette.items()}
    mats['warm']=mesh.material('Wing On · grazed cornice','#cebfa7',rough=.85,emissive='#bb8646')
    mats['towerwash']=mesh.material('Sincere · clock tower uplighting','#cec7b8',rough=.84,emissive='#a69980')
    mats['line']=mesh.material('Gilded profile light','#d0bb87',rough=.70,emissive='#c38844')
    mats['lit']=mesh.material('Occupied display','#999384',rough=.39,emissive='#957e5d')
    mats['dark']=mesh.material('Arcade interior','#353a37',rough=.88)
    mats['redlamp']=mesh.material('Roof inscription · red neon','#a54c35',rough=.65,emissive='#ff3927')
    mats['photo']=mat
    return mats


def tile_uv(key, u0=0, u1=1, v0=0, v1=1):
    j=list(PLATES).index(key); x,y=j%COLS,j//COLS
    def uv(u,v):return ((x+.009+.982*u)/COLS,(y+.006+.988*v)/ROWS)
    return [uv(u0,v1),uv(u1,v1),uv(u1,v0),uv(u0,v0)]


def photographed(mesh,f,m,key,left,right,low,high,depth=.025,**crop):
    f.face(mesh,m['photo'],left,right,low,high,depth,tile_uv(key,**crop))


def facade(ring, i):
    a,b=ring[i],ring[(i+1)%len(ring)]
    signed=sum(p[0]*q[1]-q[0]*p[1] for p,q in zip(ring,ring[1:]+ring[:1]))
    return Elevation(b,a) if signed>0 else Elevation(a,b)


def strip(mesh,f,mat,y,depth,thickness,left=0,right=None):
    right=f.length if right is None else right
    end=[f.point(x,level,out) for x in (left,right) for level,out in
         [(y-thickness,0),(y-thickness,depth),(y,depth),(y,0)]]
    for j in range(3):mesh.quad(mat,end[j],end[4+j],end[5+j],end[j+1])


def plinth_column(mesh, f, mat, s, depth, base, top, radius, segments=10, capital=None):
    x,_,z=f.point(s,0,depth); delta=top-base
    form=[(base,1.33),(base+.08,1.39),(base+.23,1.19),(base+.37,1.08),
          (base+delta*.38,1.01),(top-.38,.85),(top-.31,1.03),(top-.21,1.13),(top-.13,1.33),(top,1.35)]
    roof_ring(mesh,mat,x,z,[(y,w*radius) for y,w in form],segments)
    if capital:
        r=radius*.49
        for side in [-1,1]:
            cx=s+side*radius*.97
            for k in range(9):
                a,b=math.tau*k/9,math.tau*(k+1)/9
                mesh.triangle(capital, f.point(cx,top-.18,depth+radius*.86),
                              f.point(cx+r*math.cos(a),top-.18+r*math.sin(a),depth+radius*.92),
                              f.point(cx+r*math.cos(b),top-.18+r*math.sin(b),depth+radius*.92))


def balcony_rail(mesh,f,m,left,right,y,depth):
    if right<=left:return
    def panel(a,b,y0,y1):f.face(mesh,m['iron'],a,b,y0,y1,depth)
    panel(left,right,y+.08,y+.13);panel(left,right,y+.74,y+.795)
    n=max(1,round((right-left)/.80));pitch=(right-left)/n
    for i in range(n):
        a=left+pitch*i;panel(a-.028,a+.028,y+.10,y+.77)
        half=pitch*.42;c=a+pitch*.5
        for k in range(4):
            ang0,ang1=k*math.pi/4,(k+1)*math.pi/4
            mesh.quad(m['iron'],*(f.point(c+half*math.cos(t),y+.43+(half*.65+rad)*math.sin(t),depth)
                                   for t,rad in [(ang0,0),(ang1,0),(ang1,.032),(ang0,.032)]))
        panel(c-.016,c+.016,y+.13,y+.59)


def display(mesh,f,m,left,right,low,high,depth,index,shop_photo=False):
    if shop_photo:
        plate=('shop-perfume','shop-jewels','shop-counter')[index%3]
        photographed(mesh,f,m,plate,left,right,low,high,depth)
    else:
        f.face(mesh,m['lit'] if index%5 in (0,3) else m['shop'],left,right,low,high,depth)
    width=right-left
    for fraction in (0,.33,.67,1):
        a=left+width*fraction;f.face(mesh,m['bronze'],a-.032,a+.032,low,high,depth+.026)
    f.face(mesh,m['bronze'],left,right,high-.58,high-.51,depth+.03)
    if shop_photo:return
    for j in range(2):
        a=left+width*(.16+.45*j)
        f.face(mesh,m['sash'],a,a+width*.16,low+.23,low+.46,depth+.035)
        f.face(mesh,m['cream'] if (index+j)%3 else m['clay'],a+width*.055,a+width*.16,low+.46,low+.95+(index%3)*.2,depth+.04)


def service_facade(mesh, f, m, h, floors, spacing=3.7, y0=0, color='limestone'):
    f.face(mesh,m[color],0,f.length,y0,h)
    if f.length<2.0:return
    n=max(1,round(f.length/spacing));w=f.length/n
    for row in range(floors):
        low=y0+(h-y0)*(row+.18)/floors;high=y0+(h-y0)*(row+.76)/floors
        for k in range(n):
            x=(k+.5)*w;half=min(w*.32,1.06)
            f.face(mesh,m['shadow'],x-half-.09,x+half+.09,low-.09,high+.12,.022)
            photographed(mesh,f,m,'service-window',x-half,x+half,low,high,.038)
            f.face(mesh,m['sash'],x-.028,x+.028,low,high,.046)
            f.face(mesh,m['sash'],x-half,x+half,low+(high-low)*.64,low+(high-low)*.64+.047,.046)
            f.face(mesh,m['pale'],x-half-.1,x+half+.1,low-.13,low-.05,.09)
    strip(mesh,f,m['ochre'],h,.17,.2)


def arcade(mesh,f,m,left,right):
    width=right-left;mid=(left+right)/2;r=width*.385;spring=2.76;rise=1.24
    # A genuine vaulted opening, with its soffit and recessed shop window.
    for a,b in ((left,mid-r),(mid+r,right)):
        f.trim(mesh,m['pale'],a,b,.04,4.85,-.52,.03)
        for y in (.55,1.12,1.70,2.25):f.face(mesh,m['cream'],a,b,y,y+.033,.038)
    for k in range(12):
        a,b=math.pi*k/12,math.pi*(k+1)/12
        u0,u1=mid+r*math.cos(a),mid+r*math.cos(b)
        y0,y1=spring+rise*math.sin(a),spring+rise*math.sin(b)
        for depth in (0,-.52):
            mesh.quad(m['pale'],f.point(u1,y1,depth),f.point(u0,y0,depth),f.point(u0,4.87,depth),f.point(u1,4.87,depth))
        mesh.quad(m['cream'],f.point(u0,y0,0),f.point(u1,y1,0),f.point(u1,y1,-.52),f.point(u0,y0,-.52))
    arch(mesh,f,m['limestone'],mid,spring,r,.12,.025,.14,rise,12)
    f.trim(mesh,m['pale'],mid-.14,mid+.14,3.87,4.22,.08,.27)
    display(mesh,f,m,left+.16,right-.16,.08,3.86,-2.10,round(mid))
    for y in (4.72,5.02):strip(mesh,f,m['pale'],y,.34,.11,left,right)
    mesh.quad(m['roof'],f.point(left,4.78,-2.26),f.point(right,4.78,-2.26),f.point(right,4.78,-.51),f.point(left,4.78,-.51))


def rectangle(f,a,b,outer,inner):
    return [f.point(x,0,z)[::2] for x,z in [(a,outer),(b,outer),(b,inner),(a,inner)]]


def ring_at(cx,cz,radius,n,angle=0):
    return [(cx+radius*math.cos(angle+math.tau*i/n),cz+radius*math.sin(angle+math.tau*i/n)) for i in range(n)]


def round_clock(mesh,f,m,x,y,r):
    f.trim(mesh,m['cream'],x-r*1.24,x+r*1.24,y-r*1.24,y+r*1.24,-.08,.03)
    def pt(t,rad,d):return f.point(x+rad*math.sin(t),y+rad*math.cos(t),d)
    for k in range(36):
        a,b=math.tau*k/36,math.tau*(k+1)/36
        mesh.quad(m['bronze'],pt(a,r,.09),pt(b,r,.09),pt(b,r*.86,.09),pt(a,r*.86,.09))
        mesh.triangle(m['pale'],f.point(x,y,.08),pt(a,.86*r,.08),pt(b,.86*r,.08))
    for k in range(12):
        a=math.tau*k/12
        mesh.quad(m['iron'],pt(a-.026,.8*r,.115),pt(a+.026,.8*r,.115),pt(a+.03,.65*r,.115),pt(a-.03,.65*r,.115))
    # Both hands are thin, tapered pieces fixed at the hub.
    for theta,reach in ((-.92,.55),(.82,.73)):
        mesh.quad(m['iron'],f.point(x-.06,y-.03,.124),pt(theta,reach*r,.124),pt(theta+.045,reach*r,.124),f.point(x+.06,y+.03,.124))


def crown(mesh,f,m,kind):
    sincere=kind=='sincere'; at=f.length*(.5 if sincere else .65); pd=-3.65 if sincere else -4.9
    cx,_,cz=f.point(at,0,pd); angle=math.atan2(f.dz,f.dx)+math.pi/4
    base=30.8 if sincere else 28.7; mat=m['towerwash'] if sincere else m['warm']
    def collar(low,hi,w,n,ang=angle):roof_ring(mesh,mat,cx,cz,[(low,w),(hi-.14,w),(hi,w*.95)],n,ang)
    lower=ring_at(cx,cz,4.3,4,angle);mesh.prism(mat,lower,base-.25,base+2.94)
    for i in range(4):
        wall=facade(lower,i)
        if sincere:round_clock(mesh,wall,m,wall.length*.5,base+1.48,1.03)
        else:
            half=wall.length*.33
            arch(mesh,wall,m['line'],wall.length/2,base+1.24,half,.15,-.02,.11,1.22)
            wall.face(mesh,m['ochre'],wall.length*.22,wall.length*.78,base+.17,base+1.25,.05)
    collar(base+2.92,base+3.24,4.55,4)
    # From the street one can see through all three lantern stages.
    for stage,(y,dy,r,n,columns) in enumerate([(3.22,3.74,3.24,4,4),(7.03,3.33,2.38,4 if sincere else 8,4 if sincere else 8),(10.43,3.35,1.46,16 if sincere else 8,8)]):
        low=base+y;hi=low+dy
        collar(low-.12,low+.13,r*1.25,n)
        for j,(x,z) in enumerate(ring_at(cx,cz,r,columns,angle)):
            side=Elevation((x-.5*f.dx,z-.5*f.dz),(x+.5*f.dx,z+.5*f.dz))
            plinth_column(mesh,side,mat,.5,0,low,hi-.30,.27 if stage==0 else .18 if stage==1 else .105,8)
        if stage<2:
            # Freestanding voussoirs between the corner piers.
            sq=ring_at(cx,cz,r,4,angle)
            for j in range(4):
                side=facade(sq,j); rr=side.length*.45
                arch(mesh,side,mat,side.length*.5,hi-1.56,rr,.19,0,.21,1.08,10)
        collar(hi-.36,hi+.11,r*1.27,n)
    cap=base+13.78
    roof_ring(mesh,m['crown'],cx,cz,[(cap,1.76),(cap+.25,1.8),(cap+.68,1.47),(cap+1.22,.78),
              (cap+1.34,.42),(cap+1.77,.26),(cap+1.91,.12)],20,angle,m['lead'])
    roof_ring(mesh,m['bronze'],cx,cz,[(cap+1.9,.12),(cap+4.72,.055),(cap+5.14,.02)],8)
    return lower,base,cap+1.91


def roof_house(mesh,f,m,a,b,d0,d1,low,hi):
    ring=rectangle(f,a,b,d0,d1)
    mesh.prism(m['roof'],ring,low,hi)
    for i in range(4):
        side=facade(ring,i);n=max(1,round(side.length/3.4));w=side.length/n
        for k in range(n):
            c=(k+.5)*w
            side.face(mesh,m['recess'],c-w*.27,c+w*.27,low+.29,hi-.31,.03)
        strip(mesh,side,m['pale'],hi,.1,.13)


def roof_with_courts(mesh,ring,f,m,h,rects):
    openings=[rectangle(f,*bounds) for bounds in rects]
    shell=Polygon(ring).buffer(-1.8)
    if not all(shell.covers(Polygon(q)) for q in openings):
        raise ValueError('Roof court outside department-store walls')
    mesh.cap(m['roof'],ring,h-.34,openings)
    for q in openings:
        mesh.walls(m['sandstone'],q,h-4.1,h-.10)
        mesh.cap(m['shadow'],q,h-4.10)
        for i in range(4):
            face=facade(q,i);strip(mesh,face,m['pale'],h-.04,.17,.16)
            count=max(1,int(face.length/3.3))
            for j in range(count):
                a=face.length*(j+.22)/count;b=face.length*(j+.73)/count
                face.face(mesh,m['recess'],a,b,h-3.42,h-1.48,-.034)


def sincere_store(mesh, building, m, walls):
    ring=building['ring'];hi=30.8; street=facade(ring,5);cut=LineString(ring[3:]+[ring[0]])
    base=Polygon(ring).difference(cut.buffer(2.22,cap_style=2,join_style=2))
    core=list(base.exterior.coords)[:-1]
    walls.extend([[0,4.83,core,[]],[4.83,hi,ring,[]]])
    mesh.walls(m['dark'],core,.04,4.85)
    roof_with_courts(mesh,ring,street,m,hi,[(32,45,-27,-43),(62,74,-16,-29)])
    for i in range(len(ring)):
        f=facade(ring,i);w=f.length;corner=i==4
        if i not in (3,4,5):
            service_facade(mesh,f,m,hi,7)
            continue
        bays=1 if corner else max(2,round(w/5.65)); pitch=w/bays
        for j in range(bays):
            left,right=j*pitch,(j+1)*pitch
            arcade(mesh,f,m,left,right)
            photographed(mesh,f,m,'sincere-corner' if corner else 'sincere-bay',left,right,5.02,24.35,.018)
            if not corner:
                # Spaced balconies at the third floor, joined arcades above and below.
                strip(mesh,f,m['limestone'],9.9,.57,.17,left+.28,right-.28)
                balcony_rail(mesh,f,m,left+.35,right-.35,9.9,.54)
                f.trim(mesh,m['limestone'],left-.06,left+.06,5.05,22.6,.02,.20)
                photographed(mesh,f,m,'sincere-bay',left,right,24.35,29.7,.018,v0=.01,v1=.28)
            else:
                plinth_column(mesh,f,m['pale'],1.1,.08,5.05,14.3,.34,14,m['limestone'])
                plinth_column(mesh,f,m['pale'],w-1.1,.08,5.05,14.3,.34,14,m['limestone'])
                arch(mesh,f,m['pale'],w/2,14.24,w*.34,.26,.02,.26,1.64)
            # Leave the colonnade open at the pavement, with each pier solid to walkers.
            for a,b in [(left,(left+right)*.5-pitch*.385),((left+right)*.5+pitch*.385,right)]:
                walls.append([0,4.84,rectangle(f,a,b,.0,-.50),[]])
        for y,dep,t in [(5.12,.68,.24),(13.90,.71,.20),(20.83,.21,.16),(29.78,.60,.22),(30.08,.67,.16),(hi,.40,.19)]:
            strip(mesh,f,m['pale'],y,dep,t)
        if not corner:
            balcony_rail(mesh,f,m,0,w,5.10,.65)
            balcony_rail(mesh,f,m,0,w,13.90,.67)
        # Black wraparound advertising screen present in the dated day and night photos.
        if corner:
            photographed(mesh,f,m,'watch-face',-.05,w+.05,23.85,29.65,.39)
        else:
            # The two short extensions meet the chamfer, not the far corner.
            near_x=min((0,w),key=lambda x:math.dist(f.point(x,0,0)[::2],ring[4 if i==3 else 5]))
            left,right=(0,min(7.8,w)) if near_x==0 else (max(0,w-7.8),w)
            photographed(mesh,f,m,'watch-side',left,right,23.85,29.65,.38)
        f.face(mesh,m['cream'],0,w,29.7,hi,0)
    tower,lo,top=crown(mesh,facade(ring,4),m,'sincere');walls.append([lo,top,tower,[]])
    roof_house(mesh,street,m,7,34,-23,-28,hi-.35,hi+2.4)
    roof_house(mesh,street,m,46,66,-33,-39,hi-.35,hi+2.9)


def relief_pair(mesh,f,m,center,y,width):
    # Paired masonry corbels descending from the cantilevered gallery.
    for d in [-.22,.22]:
        x=center+d
        a=f.point(x-width*.5,y-.69,.065);b=f.point(x-width*.5,y,.64)
        c=f.point(x+width*.5,y,.64);e=f.point(x+width*.5,y-.69,.065)
        mesh.quad(m['cream'],a,b,c,e)


def shop_portal(mesh,f,m,c,width,y=4.62):
    for side in [-1,1]:
        for gap in [-.21,.21]:
            plinth_column(mesh,f,m['cream'],c+side*width*.39+gap,.14,.19,y-.14,.22,10,m['pale'])
    arch(mesh,f,m['warm'],c,y-.12,width*.43,.25,.045,.45,.81,12)
    strip(mesh,f,m['warm'],y+.11,.45,.12,c-width*.48,c+width*.48)


def wing_store(mesh,building,m,walls):
    ring=building['ring'];h=28.7
    walls.append([0,h,ring,[]])
    roof_with_courts(mesh,ring,facade(ring,10),m,h,[(12,30,-31,-44),(19,31,-48,-61)])
    for i in range(len(ring)):
        f=facade(ring,i);w=f.length
        north=i in (10,11); east=i in (4,5);curved=i in (6,7,8,9)
        if not (north or east or curved):
            service_facade(mesh,f,m,h,6,4.45,color='cream')
            continue
        bays=max(1,round(w/(5.45 if east else 5.65)));pitch=w/bays
        for j in range(bays):
            a,b=j*pitch,(j+1)*pitch;x=(a+b)/2
            f.face(mesh,m['cream'],a,b,.02,5.07)
            display(mesh,f,m,a+.39,b-.39,.23,4.50,.024,j+i,shop_photo=True)
            if north and bays>3 and j in (1,bays//2,bays-2):
                shop_portal(mesh,f,m,x,pitch)
            if east and bays>4 and j==bays//2:shop_portal(mesh,f,m,x,pitch)
            if curved:
                for row,(low,high) in enumerate([(5.12,9.36),(9.63,14.1),(14.42,18.82),(19.13,22.26)]):
                    photographed(mesh,f,m,'wing-pair',a,b,low,high)
                photographed(mesh,f,m,'wing-oculus',a,b,22.27,24.10)
            else:
                photographed(mesh,f,m,'wing-bay',a,b,5.10,24.1)
                f.trim(mesh,m['cream'],a-.085,a+.085,5.05,23.8,.035,.23)
            photographed(mesh,f,m,'wing-gallery',a,b,24.1,27.74,.028)
            f.face(mesh,m['cream'],a,b,27.74,h)
            if w>2.9:relief_pair(mesh,f,m,x,24.10,.21)
        courses=[(4.95,.35,.2),(5.16,.65,.18),(24.10,.87,.29),(27.78,.40,.2),(28.23,.47,.2),(h,.26,.16)]
        if curved:courses.extend([(9.55,.84,.22),(14.35,.85,.22),(19.02,.82,.21)])
        for y,dep,t in courses:strip(mesh,f,m['warm'] if y in (5.16,24.10,h) else m['cream'],y,dep,t)
        for y in [5.15,24.1]+([9.55,14.35,19.02] if curved else []):
            balcony_rail(mesh,f,m,0,w,y,.80 if y>6 else .59)
    front=facade(ring,10)
    tower,lo,top=crown(mesh,front,m,'wing');walls.append([lo,top,tower,[]])
    # Roof garden parapet, flag pole at the rounded corner and service wings.
    roof_house(mesh,front,m,8,29,-19,-25,h-.35,h+2.15)
    south=facade(ring,2);roof_house(mesh,south,m,5,43,-6,-16,h-.35,h+3.3)
    corner=facade(ring,8);cx,_,cz=corner.point(corner.length/2,0,-1.15)
    roof_ring(mesh,m['bronze'],cx,cz,[(h,.07),(h+4.25,.032)],7)
    mesh.quad(m['red'],(cx,h+4.09,cz),(cx+1.17,h+3.95,cz+.22),(cx+2.0,h+3.77,cz+.01),(cx+1.9,h+2.70,cz+.08))
    mesh.triangle(m['red'],(cx,h+4.09,cz),(cx+1.9,h+2.70,cz+.08),(cx,h+3.02,cz))


def new_store(mesh,building,m,walls):
    ring=building['ring'];h=31.2
    walls.append([0,h,ring,[]]); mesh.cap(m['roof'],ring,h-.10)
    nose=facade(ring,7); width=nose.length
    for i in range(len(ring)):
        f=facade(ring,i); span=f.length
        if i==7:
            photographed(mesh,f,m,'new-entrance',0,span,5.2,h)
            f.face(mesh,m['sandstone'],0,span,.04,5.2)
            display(mesh,f,m,span*.15,span*.85,.14,4.85,.05,1)
            for s in [span*.11,span*.89]:
                f.trim(mesh,m['granite'],s-.22,s+.22,.04,5.2,-.02,.21)
        else:
            service_facade(mesh,f,m,h,6,3.36,4.95,'sandstone')
            bays=max(1,round(span/4.75));pitch=span/bays
            for j in range(bays):display(mesh,f,m,j*pitch+.13,(j+1)*pitch-.13,.17,4.77,.02,j)
            for j in range(bays+1):
                x=j*pitch
                f.trim(mesh,m['granite'],x-.115,x+.115,.06,4.97,-.03,.13)
            if i in (0,1,2):
                strip(mesh,f,m['sandstone'],5.02,.78,.16)
        strip(mesh,f,m['cream'],h,.31,.23)
    # The narrow flat nose faces the square. Its windows stay in one plane
    # through the first setback; the long podium follows the triangular parcel.
    datum=[(.0,0.,-17.5,h,56.6,7),(.55,-.9,-15.8,56.6,78.0,6),
           (2.05,-3.0,-14.2,78.,84.6,2),(2.7,-3.7,-13.5,84.6,87.2,1)]
    footprint=Polygon(ring)
    for inset,near,far,lo,hi,floors in datum:
        outline=list(Polygon(rectangle(nose,inset,width-inset,near,far)).intersection(footprint).exterior.coords)[:-1]
        walls.append([lo,hi,outline,[]]);mesh.cap(m['roof'],outline,hi)
        for j in range(len(outline)):
            f=facade(outline,j)
            center=f.point(f.length/2,0,0)
            distance=((center[0]-nose.a[0])*-nose.dz + (center[2]-nose.a[1])*nose.dx)
            if abs(distance-near)<.04 and f.length>5 and hi<=78:
                photographed(mesh,f,m,'new-upper' if lo>55 else 'new-triple',0,f.length,lo,hi)
            else:
                service_facade(mesh,f,m,hi,floors,3.15,lo,'sandstone')
            strip(mesh,f,m['cream'],hi,.16,.19)
    cx,_,cz=nose.point(width/2,0,-8.7)
    roof_ring(mesh,m['lead'],cx,cz,[(87.15,.24),(88,.16),(91.85,.04),(92,.02)],8)


def overhead_passage(mesh,m,center,old,new,low,stories,walls):
    # Two separate skybridges. The northern double gallery and southern
    # single-level corridor both leave Zhejiang Middle Road open underneath.
    x,z=center;dx,dz=.961,-.277
    axis=LineString([(x-30*dx,z-30*dz),(x+30*dx,z+30*dz)])
    ends=[]
    for poly in [old,new]:
        hits=poly.boundary.intersection(axis)
        candidates=list(hits.geoms) if hasattr(hits,'geoms') else [hits]
        pt=min(candidates,key=lambda p:(p.x-x)**2+(p.y-z)**2)
        ends.append((pt.x,pt.y))
    f=Elevation(*ends); length=f.length; high=low+(6.10 if stories==2 else 3.65)
    deck=rectangle(f,-.16,length+.16,1.25,-1.25)
    mesh.prism(m['sandstone'],deck,low,high);walls.append([low,high,deck,[]])
    for j in (0,2):
        face=facade(deck,j);w=face.length
        for row in range(stories):
            y=low+(high-low)*(row+.51)/stories
            n=max(3,round(w/2.0)); pitch=w/n
            for k in range(n):
                a,b=(k+.14)*pitch,(k+.86)*pitch
                face.face(mesh,m['shadow'],a,b,y,y+.76,.021)
                face.face(mesh,m['recess'],a+.06,b-.06,y+.05,y+.70,.03)
                face.face(mesh,m['sash'],(a+b)/2-.026,(a+b)/2+.026,y,y+.78,.04)
        strip(mesh,face,m['cream'],high,.08,.09)
        strip(mesh,face,m['shadow'],low+.27,.05,.13)
    mesh.cap(m['roof'],deck,high+.022)


def build(mesh, site):
    m=finishes(mesh); sincere,old,new=site['buildings']; walls=[]
    sincere_store(mesh,sincere,m,walls);wing_store(mesh,old,m,walls);new_store(mesh,new,m,walls)
    stamp_roof_sign(mesh,old,m)
    footprints=[Polygon(b['ring']) for b in (old,new)]
    overhead_passage(mesh,m,(-2079.7,-1224.8),*footprints,15.0,2,walls)
    overhead_passage(mesh,m,(-2071.8,-1193.4),*footprints,20.0,1,walls)
    add_department_street(mesh,site,m,walls,png)
    site['walls']=[[low,round(top,3),[[round(x,3),round(z,3)] for x,z in ring],holes] for low,top,ring,holes in walls]


def stamp_roof_sign(mesh,building,m):
    # Cutout enamel characters above the east cornice. The mask is a compact
    # raster of the four roof glyphs, including their transparent open strokes.
    mask=Image.open(ROOT/'tools/surveys/nanjing-wing-on-lettering.png').convert('L')
    colour=Image.new('RGBA',mask.size,(209,109,66,0));colour.putalpha(mask)
    data=BytesIO();colour.save(data,'PNG',optimize=True)
    sign=mesh.material('Wing On · roof lettering',rough=.65,texture=data.getvalue(),emissive='#e85b32')
    mesh.materials[sign].update(alphaMode='MASK',alphaCutoff=.35)
    f=facade(building['ring'],5);mid=f.length*.46
    left=mid-6.05;right=mid+6.05; y=building['height']+.23
    for j in range(4):
        x=left+(right-left)*(j+.5)/4
        f.trim(mesh,m['iron'],x-.034,x+.034,building['height']-.05,y+1.95,-.85,-.75)
    f.face(mesh,sign,left,right,y,y+2.93,-.70,[(0,1),(1,1),(1,0),(0,0)])


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bake-plates',type=Path)
    opts=parser.parse_args();site=json.loads(SITE.read_text())
    if opts.bake_plates:bake_plates(opts.bake_plates,site)
    mesh=ResidentialMesh(site);build(mesh,site);mesh.write(SITE.with_suffix('.glb'))
    subprocess.run(['node',str(ROOT/'tools/compress_circuit_models.mjs'),str(SITE.with_suffix('.glb'))],check=True)
    SITE.write_text(json.dumps(site,ensure_ascii=False,indent=2)+'\n')
