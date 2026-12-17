"""Build three south-bank public spaces from the as-published OSM extract, orthophoto
control points and the Huangpu wharf/Tongji station drawings listed in the survey.
Run at the game root with the same Python dependencies as build_pudong_residences.py.
"""
import json
import copy
import math
import subprocess
from pathlib import Path
from shapely.geometry import LineString, Point, Polygon
from PIL import Image, ImageDraw, ImageFont
from io import BytesIO
import random
from build_pudong_residences import ResidentialMesh
from build_shared_landmarks import register_surveyed_buildings
from suzhou_rowing_club_model import Frame

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'dist/assets'
OUT = ASSETS / 'shanghai/huangpu'
SOURCES = 'assets/shanghai/south-suzhou-sources.html'
S = json.loads((ROOT/'tools/surveys/south-suzhou-quay.json').read_text())
FACE = {'white':'#c8c9c6','concrete':'#b4afa5','joint':'#978f85','steel':'#575e61',
        'granite':'#cfbd9e','paving':'#bcb3a5','deck':'#a69b85','asphalt':'#686665',
        'glass':'#526971','dark':'#393e40','wood':'#8e7964','red':'#a64a43',
        'orange':'#d75237','plant':'#526646','flower':'#8894a2'}
WALK = {'granite','paving','deck','asphalt','concrete'}


def paint(mesh):
    palette={k:mesh.material(k,v, .2 if k=='steel' else .06 if k=='glass' else 0,
                             .24 if k=='glass' else .88) for k,v in FACE.items()}
    panes=mesh.materials[palette['glass']]
    panes['alphaMode']='BLEND'
    panes['pbrMetallicRoughness']['baseColorFactor']=[.52,.64,.65,.23]
    panes['doubleSided']=False
    for k in WALK:
        mesh.materials[palette[k]]['extras']={'walkSurface':'paving'}
    return palette


def frame(mesh,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1]
    length=math.hypot(dx,dz)
    return Frame(mesh,a,(dx/length,dz/length),(-dz/length,dx/length))


def path(mesh,mat,points,width,y):
    skin=LineString(points).buffer(width/2,cap_style='flat',join_style='round',quad_segs=4)
    mesh.cap(mat,skin.exterior.coords,y,[r.coords for r in skin.interiors])


def metal_rail(f,mat,start,end,v,y,high=.96,pitch=1.42):
    n=math.ceil((end-start)/pitch)
    for i in range(n+1):
        u=start+(end-start)*i/n
        f.box(mat,u-.027,u+.027,v-.026,v+.026,y,y+high)
    for h in [.28,.58,high]:
        f.rod(mat,(start,y+h,v),(end,y+h,v),.035,.042)


def plank_seat(f,m,u,v,length=2.6,y=.18):
    for p in [u+.26,u+length-.26]:f.box(m['steel'],p-.055,p+.055,v,v+.44,y,y+.41)
    for j in range(4):f.box(m['wood'],u,u+length,v+j*.12,v+j*.12+.106,y+.4,y+.45)


def placard(f,m,label,background,u0,u1,y0,y1,v):
    # Rasterise the wording as a small atlas fragment, keeping the actual photo off the mesh.
    candidates=['/System/Library/Fonts/STHeiti Medium.ttc','/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc']
    font=ImageFont.truetype(next(path for path in candidates if Path(path).exists()),42)
    im=Image.new('RGB',(512,64),background);d=ImageDraw.Draw(im)
    d.text((256,31),label,font=font,fill=(243,241,229),anchor='mm')
    out=BytesIO();im.save(out,'PNG',optimize=True)
    texture=f.m.material(label,'#ffffff',rough=.78,texture=out.getvalue())
    f.quad(texture,(u0,y1,v),(u1,y1,v),(u1,y0,v),(u0,y0,v),uv=[(0,0),(1,0),(1,1),(0,1)])


def shrubs(mesh,m,site):
    # Low grouped planting follows the delineated beds, preserving pavement and open sight lines.
    rng=random.Random(4217)
    for ring in site.get('beds',[]):
        b=Polygon(ring).buffer(-.48)
        if b.is_empty:continue
        x0,z0,x1,z1=b.bounds
        for _ in range(round(b.area/3.6)):
            x,z=rng.uniform(x0,x1),rng.uniform(z0,z1)
            if not b.contains(Point(x,z)):continue
            R=rng.uniform(.36,.74);h=rng.uniform(.28,.62)
            crown=[(x+R*math.cos(i*math.tau/6),.25+h*.48,z+R*math.sin(i*math.tau/6)) for i in range(6)]
            for i,pt in enumerate(crown):
                mesh.triangle(m['plant'],pt,(x,.25+h,z),crown[(i+1)%6])
            if rng.random()<.32:
                for dx,dz in [(-.12,.05),(.06,-.18),(.22,.12)]:
                    mesh.triangle(m['flower'],(x+dx-.14,.27+h,z+dz),(x+dx,.32+h,z+dz-.15),(x+dx+.14,.26+h,z+dz+.14))


def quay(mesh,m,site):
    # Land-side offsets. Separate runs stop at bridge abutments and gangway gates.
    for run in site['quays']:
        pts=run['edge']
        for i,(a,b) in enumerate(zip(pts,pts[1:])):
            f=frame(mesh,a,b)
            L=math.dist(a,b)
            floor=run['y']
            f.quad(m['concrete'],(0,-.85,0),(L,-.85,0),(L,floor+.12,0),(0,floor+.12,0))
            f.quad(m['concrete'],(0,floor+.12,0),(L,floor+.12,0),(L,floor+.12,.25),(0,floor+.12,.25))
            if run.get('rails',True):metal_rail(f,m['steel'],.035,L-.035,.13,floor+.12,.82,2.9)
            # Cut joints and pale coping cap are legible from the other bank.
            for j in range(1,math.ceil(L/3.1)):
                u=j*L/math.ceil(L/3.1)
                f.rod(m['joint'],(u,-.6,-.01),(u,floor+.10,-.01),.025)
        border=LineString(pts).offset_curve(run['width']/2,join_style='round',quad_segs=4)
        path(mesh,m['granite'],list(border.coords),run['width'],run['y'])
    for tr in site.get('paths',[]):path(mesh,m['paving'],tr['line'],tr['w'],tr['y'])
    for a,b in site.get('benches',[]):
        f=frame(mesh,a,b)
        plank_seat(f,m,0,0,math.dist(a,b))
    # The site plan distinguishes planting beds, continuous paving, and separate walks.
    for ring in site.get('beds',[]):
        mesh.prism(m['concrete'],ring,.035,.185)
        poly=Polygon(ring).buffer(-.13)
        if poly.is_empty:continue
        mesh.cap(m['plant'],poly.exterior.coords,.194)


def wharf(mesh,m,site):
    f=frame(mesh,*site['wharf']['axis'])
    deck=.19
    for start in (0,22.5):
        f.box(m['dark'],start,start+20,-2.25,2.25,-.5,deck-.12)
        f.box(m['deck'],start,start+20,-2.22,2.22,deck-.12,deck)
        for side in (-2.23,2.23):
            for lo,hi in ([(.15,3.6),(6.2,13.7),(16.2,19.85)] if side<0 else [(.15,19.85)]):
                metal_rail(f,m['steel'],start+lo,start+hi,side,deck)
            f.rod(m['dark'],(start,-.05,side*1.02),(start+20,-.05,side*1.02),.15)
        for u in [1.3,7,12.5,18.6]:
            f.box(m['dark'],start+u-.11,start+u+.11,-2.26,-1.95,deck,deck+.26)
            f.box(m['steel'],start+u-.21,start+u+.21,-2.16,-2.04,deck+.23,deck+.31)
        for x in [3.9,10.2,17.1]:
            # Life ring in the vertical plane of the quay rail.
            for j in range(16):
                a,b=j*math.tau/16,(j+1)*math.tau/16
                f.rod(m['white' if j%4==0 else 'orange'],
                      (start+x+.24*math.cos(a),deck+.55+.24*math.sin(a),-2.25),
                      (start+x+.24*math.cos(b),deck+.55+.24*math.sin(b),-2.25),.105)
        plank_seat(f,m,start+11,1.04,2.9,y=deck)
    for x,r in [(0,.30),(21.25,.4),(42.5,.30)]:
        pts=[f.xz(x+r*math.cos(j*math.tau/12),2.49+r*math.sin(j*math.tau/12)) for j in range(12)]
        mesh.prism(m['dark'],pts,-.55,2.1)
        mesh.cap(m['white'],pts,2.105)
    f.box(m['steel'],19.25,23.25,-.75,.75,deck+.007,deck+.11)
    f.quad(m['deck'],(19.25,deck+.112,-.75),(19.25,deck+.112,.75),(23.25,deck+.112,.75),(23.25,deck+.112,-.75))
    for v in [-.73,.73]:metal_rail(f,m['steel'],19.75,22.75,v,deck+.11)
    # Small roofed gatehouse at the upstream end, and an open waiting area.
    f.box(m['wood'],.4,3.25,-.68,1.62,deck,deck+2.32)
    f.quad(m['glass'],(.57,deck+.85,-.69),(3.08,deck+.85,-.69),(3.08,deck+2.13,-.69),(.57,deck+2.13,-.69))
    f.box(m['steel'],0,5.25,-1.25,1.98,deck+2.42,deck+2.55)
    placard(f,m,'外滩源码头',(79,79,73),.52,3.1,deck+1.73,deck+2.12,1.632)
    for x in [.2,5.05]:
        for v in [-.97,1.75]:f.rod(m['steel'],(x,deck,v),(x,deck+2.43,v),.066)
    # Long trussed gangway from floating berth to the fixed flood-wall crossover.
    a,b=site['wharf']['gangway']
    g=frame(mesh,a,b); L=math.dist(a,b); ha,hb=deck+.02,1.18
    for v in (-.75,.75):
        for z in (0,.87):g.rod(m['steel'],(0,ha+z,v),(L,hb+z,v),.074,.075)
        for j in range(12):
            u=j*L/12;w=(j+1)*L/12;y=ha+(hb-ha)*j/12; yy=ha+(hb-ha)*(j+1)/12
            g.rod(m['steel'],(u,y+(j%2)*.87,v),(w,yy+((j+1)%2)*.87,v),.057)
    g.quad(m['deck'],(0,ha,-.75),(0,ha,.75),(L,hb,.75),(L,hb,-.75))
    # Landward landing and approach ramp. Its surface joins the pedestrian walk.
    g.box(m['concrete'],L-.22,L+1.0,-.52,.52,-.28,hb-.07)
    g.box(m['deck'],L,L+1.5,-.75,3.75,hb-.05,hb)
    for v in [-.72,.72]:
        g.rod(m['steel'],(L+1.5,hb+.88,3+v),(L+11.5,.25+.88,3+v),.055)
    g.quad(m['paving'],(L+1.5,hb,2.25),(L+1.5,hb,3.75),(L+11.5,.25,3.75),(L+11.5,.25,2.25))


def folding_shell(f,m,u0,u1,v0,v1,high,wall_side,folds):
    # Each exposed folded strip turns continuously from the wall into the soffit.
    def section(t):
        a,b=u0(t),u1(t)
        if wall_side>0:a,b=b,a
        dir=1 if b>a else -1
        return [(a+dir*.68,.20),(a+dir*.36,.53),(a,high-.85),(a+dir*.16,high-.36),
                (a+dir*.65,high-.09),(b,high)]
    for j in range(folds):
        for h in range(2):
            t=(j+h*.5)/folds; tt=(j+(h+1)*.5)/folds
            for k,((u,y),(uu,yy)) in enumerate(zip(section(t),section(tt))):
                if k==5:continue
                nu,ny=section(t)[k+1];nnu,nny=section(tt)[k+1]
                v=v0+(v1-v0)*t;vv=v0+(v1-v0)*tt
                shift=-.26 if h==0 else 0
                other=0 if h==0 else -.26
                f.quad(m['white' if h else 'concrete'],(u,y+shift,v),(nu,ny+shift,v),(nnu,nny+other,vv),(uu,yy+other,vv))


def station(mesh,m,site):
    f=frame(mesh,*site['station']['axis'])
    # The survey front covers 26.5 m at the roadway, narrowing towards the raised cafe.
    folding_shell(f,m,lambda t: -.5+2.45*t,lambda t:25.65-5*t,0,-11,5.55,-1,8)
    folding_shell(f,m,lambda t:2.0+.25*t,lambda t:20.6-.30*t,-10.8,-22.0,7.24,1,8)
    for j in range(9):
        v=-.15-10.5*j/8; x=25.57-4.85*j/8
        f.rod(m['steel'],(x,.16,v),(x,5.51,v),.085,.12)
    f.box(m['asphalt'],2.3,20.0,-10.9,-1.45,.09,.14)
    for x in (7.5,16.4):
        for v in (-3.1,-7.8):
            f.box(m['dark'],x-.40,x+.40,v-.33,v+.33,4.73,5.33)
            f.rod(m['dark'],(x,4.77,v),(x-.13,2.02,v),.042)
            f.box(m['red'],x-.21,x+.03,v-.06,v+.06,1.88,2.23)
    # The stone apron continues under the shop and the exterior stairs to the river walk.
    f.box(m['paving'],2.10,20.42,-22.8,-11.07,.08,.16)
    # Shop on the ground level and glazing set back behind the upper public terrace.
    f.box(m['glass'],4.1,15.75,-21.35,-11.65,.16,3.59)
    f.box(m['deck'],2.20,20.22,-21.85,-10.78,3.56,3.81)
    f.box(m['glass'],7.15,16.8,-18.95,-12.1,3.80,6.94)
    for x in (4.15,6.8,9.3,12.1,14.45,15.7):
        f.rod(m['steel'],(x,.21,-21.4),(x,3.54,-21.4),.055)
    for x in (7.18,9.54,11.96,14.41,16.72):
        f.rod(m['steel'],(x,3.8,-19.01),(x,6.95,-19.01),.052)
    for x in [4.15,15.72]:
        for v in [-21.35,-19.2,-17.1,-14.65,-11.68]:
            f.rod(m['steel'],(x,.18,v),(x,3.57,v),.075)
    for v in [-21.4,-11.62]:
        for h in [.36,2.76,3.55]:
            f.rod(m['steel'],(4.1,h,v),(15.75,h,v),.06)
    for v in [-19.02,-12.04]:
        for h in [4.08,6.03,6.93]:f.rod(m['steel'],(7.13,h,v),(16.82,h,v),.055)
    # Shelving and the cafe counter visible through the two public elevations.
    f.box(m['wood'],6.2,13.6,-12.75,-12.12,.2,2.78)
    for x in [6.25,9.9,13.46]:f.box(m['wood'],x-.06,x+.06,-18.3,-15.1,.17,1.68)
    for h in [.38,.91,1.47]:
        f.box(m['white'],6.12,13.55,-16.99,-16.08,h,h+.09)
        for j in range(14):
            x=6.33+j*.51
            f.box(m[['wood','red','concrete','white'][j%4]],x,x+.29,-16.95,-16.52,h+.10,h+.36)
    f.box(m['wood'],7.4,14.75,-12.95,-12.18,3.82,5.06)
    f.box(m['white'],7.36,14.84,-13.03,-12.12,5.06,5.12)
    f.box(m['concrete'],7.43,15.34,-12.20,-12.08,5.15,6.87)
    for x in [8.60,11.22,14.12]:
        f.box(m['wood'],x-.28,x+.28,-17.74,-17.08,4.48,4.55)
        f.box(m['steel'],x-.045,x+.045,-17.45,-17.35,3.81,4.49)
        for v in [-18.06,-16.86]:
            f.box(m['wood'],x-.205,x+.205,v-.20,v+.20,4.20,4.26)
            f.box(m['steel'],x-.09,x+.09,v-.08,v+.08,3.81,4.20)
    metal_rail(f,m['steel'],2.4,19.75,-21.83,3.81)
    for x in (4.6,11.5,17.55):
        f.box(m['wood'],x-.4,x+.4,-20.5,-19.85,4.4,4.47)
        f.box(m['steel'],x-.06,x+.06,-20.23,-20.1,3.81,4.4)
    # Grade-level exterior stair under the open west bay.
    for i in range(22):f.box(m['paving'],2.38,3.87,-11.34-i*.39,-10.94-i*.39,.15,.16+(i+1)*(3.65/22))
    f.box(m['red'],17.80,23.20,.032,.13,5.02,5.53)
    placard(f,m,'中国石化  SINOPEC',(178,51,49),17.80,23.20,5.025,5.525,.14)
    g=frame(mesh,*site['station']['pavilion'])
    # Eastern service pavilion and square open trellis garden seen in the studio's axonometric.
    for v in (-3.72,3.72):
        for u in (0,3.7,7.4,11.1,14.8,18.5):g.rod(m['white'],(u,.18,v),(u,3.91,v),.14)
    g.box(m['paving'],-.3,19.02,-4.1,4.1,.1,.18)
    g.box(m['glass'],.1,15.9,-3.51,3.51,.18,3.75)
    for i in range(10):g.box(m['white'],-.31,18.9,-4+i*.83,-3.69+i*.83,3.78,4.00)
    g.box(m['white'],-.42,18.95,-4.04,4.04,4,4.17)
    for a,b in site['station']['trellis']:
        h=frame(mesh,a,b);n=round(math.dist(a,b)/3.4);L=math.dist(a,b)
        for v in (-1.10,1.1):
            h.rod(m['white'],(0,2.8,v),(L,2.8,v),.12,.20)
            for j in range(n+1):
                u=j*L/n;h.rod(m['white'],(u,.18,v),(u,2.84,v),.108)
        for j in range(n*3+1):
            u=j*L/(n*3);h.rod(m['white'],(u,2.86,-1.16),(u,2.86,1.16),.075,.085)


def build():
    for s in S['sites']:
        mesh=ResidentialMesh(s);m=paint(mesh)
        quay(mesh,m,s)
        shrubs(mesh,m,s)
        if 'wharf' in s:wharf(mesh,m,s)
        if 'station' in s:station(mesh,m,s)
        target=OUT/(s['id']+'.glb')
        mesh.write(target)
        command=['node','tools/compress_circuit_models.mjs',str(target)]
        subprocess.run(command,cwd=ROOT,check=True)
        meta={k:s[k] for k in ('id','name','origin','arrival','replaceIds','buildings','walls')}
        meta.update(radius=1700,credit=SOURCES,notes=S['method'],sources=S['sources'])
        target.with_suffix('.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
    catalog=ASSETS/'city-world/landmarks/catalog.json'
    doc=json.loads(catalog.read_bytes()); rows=doc['entries']
    # Apply the project's normal footprint ownership rules, preserving entry order.
    district=json.loads((ASSETS/'shanghai/districts.json').read_bytes())
    ids=[s['id'] for s in S['sites']]
    updated=register_surveyed_buildings(ASSETS,copy.deepcopy(rows),district['buildings'],ids)
    by_id={e['id']:e for e in updated}
    old_ids={e['id'] for e in rows}
    claimed={i for site in S['sites'] for i in site['replaceIds']}
    for i,e in enumerate(rows):
        if e['id'] in ids or claimed.intersection(e['replaceIds']):rows[i]=by_id[e['id']]
    doc['entries']=rows+[by_id[k] for k in ids if k not in old_ids]
    catalog.write_text(json.dumps(doc,ensure_ascii=False,separators=(',',':'))+'\n')


if __name__=='__main__':build()
