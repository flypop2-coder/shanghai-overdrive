"""Build three georeferenced Jing'an landmarks, in metres east/south.

From the game root:
  uv run --with mapbox-earcut --with numpy --with pillow python tools/yanan_middle_models.py
To regenerate the checked-in CC0 stonework atlas, also pass --exhibition-photo
with the original DvTor8303 photo identified in the survey and checked below.
"""
import argparse
import hashlib
import io
import json
import math
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from build_pudong_residences import ResidentialMesh


ROOT = Path(__file__).resolve().parents[1]
SURVEYS = ROOT / 'tools/surveys'
OUT = ROOT / 'dist/assets/shanghai/yanan'
ATLAS = SURVEYS / 'yanan-mid-exhibition-trims.jpg'
CITY = ROOT / 'dist/assets/routes/yanan-central/city.json'
PHOTO_SHA = '59630520fa3b50b958d4f5974bac3ef642a44cf0d76ce19564a21b29350119a8'
# Coordinates on the inspection crop (1150,470) at half the original scale;
# packed with gutters, so distant mip levels never sample sky or adjacent towers.
PATCHES = {
    'front': ((28,495,581,706),(6,6)),
    'upper': ((214,391,408,449),(6,440)),
    'colonnade': ((217,292,407,313),(403,440)),
    'frieze': ((282,248,357,262),(800,440)),
}
ATLAS_SIZE = (1120,568)


def prepare_photo(path):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != PHOTO_SHA:
        raise ValueError('Expected the 4096×2390 CC0 high-road photograph dated 18 April 2026.')
    src = Image.open(io.BytesIO(data)).convert('RGB')
    atlas = Image.new('RGB', ATLAS_SIZE, (168,158,138))
    for (x0,y0,x1,y1),(tx,ty) in PATCHES.values():
        trim = src.crop((1150+2*x0,470+2*y0,1150+2*x1,470+2*y1))
        pixels = np.array(trim,dtype=float)
        if x0==28:
            # Remove nearby trees and shrubs crossing the stone at the crop boundary.
            # Their positions have separate 3-D geometry in the square.
            yy,xx=np.indices(pixels.shape[:2]);qx=xx/2+x0;qy=yy/2+y0
            outside=(qx<190)|(qx>414)
            foliage=(((qy>615)&((qx<69)|(qx>546)))|((qy>666)&((qx<181)|(qx>416)))) & outside
            backing=np.asarray(src.crop((1150+2*421,470+2*584,1150+2*527,470+2*607)),dtype=float)
            pixels[foliage]=backing[(yy[foliage]//2)%backing.shape[0],(xx[foliage]//2)%backing.shape[1]]
        # A single overcast source plate, retain the original stone variations.
        pixels = np.clip((pixels-14)*1.07*[1.045,1.018,.971]+5,0,255).astype('uint8')
        trim = Image.fromarray(pixels)
        border = np.pad(pixels, ((3,3),(3,3),(0,0)), mode='edge')
        atlas.paste(Image.fromarray(border),(tx-3,ty-3))
    atlas.save(ATLAS,quality=94,subsampling=0,optimize=True)


def atlas_uv(name, xy):
    (x,y,_,_), (u,v) = PATCHES[name]
    return tuple((round((u+2*(px-x))/ATLAS_SIZE[0],6),round((v+2*(py-y))/ATLAS_SIZE[1],6)) for px,py in xy)


def png(im):
    stream=io.BytesIO()
    im.save(stream,format='PNG',optimize=True)
    return stream.getvalue()


def rect(x0,z0,x1,z1):
    return [(x0,z0),(x1,z0),(x1,z1),(x0,z1)]


def oval(x,z,rx,rz,count=24):
    return [(x+rx*math.cos(2*math.pi*i/count),z+rz*math.sin(2*math.pi*i/count)) for i in range(count)]


def mix(a,b,t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))


class Building:
    def __init__(self,site):
        self.site=site
        self.mesh=ResidentialMesh(site)
        self.collisions=[]
        self.extents=[]
        self.source_rotation=math.radians(site['rotation'])
        self.c,self.s=math.cos(self.source_rotation),math.sin(self.source_rotation)
        self.origin=site['origin']

    def world(self,x,z):
        return (self.origin[0]+self.c*x-self.s*z,self.origin[1]+self.s*x+self.c*z)

    def local(self,x,z):
        dx,dz=x-self.origin[0],z-self.origin[1]
        return (self.c*dx+self.s*dz,-self.s*dx+self.c*dz)

    def vertex(self,p):
        x,y,z=p
        wx,wz=self.world(x,z)
        self.extents.append((wx,y,wz))
        return (wx,y,wz)

    def material(self,*args,**kwargs):
        return self.mesh.material(*args,**kwargs)

    def surface(self,mat,pts,uv=None):
        ps=[self.vertex(v) for v in pts]
        if len(ps)==3:self.mesh.triangle(mat,*ps,uv=uv)
        elif len(ps)==4:self.mesh.quad(mat,*ps,uv=uv)
        else:raise ValueError('Triangular or quadrilateral face required')

    def solid(self,mat,ring,low,high,collision=False,upper=None,roof=None):
        if collision:self.wall_volume(ring,low,high)
        lower=[self.world(*p) for p in ring]
        top=[self.world(*p) for p in upper] if upper is not None else lower
        self.mesh.walls(mat,lower,low,high,top)
        self.mesh.cap(roof or mat,top,high)
        self.extents.extend((x,y,z) for y,coords in ((low,lower),(high,top)) for x,z in coords)

    def box(self,mat,x0,z0,x1,z1,low,high,collision=False,roof=None):
        self.solid(mat,rect(x0,z0,x1,z1),low,high,collision,roof=roof)

    def drum(self,mat,x,z,r,lo,hi,upper=None,n=12,collision=False):
        self.solid(mat,oval(x,z,r,r,n),lo,hi,collision,oval(x,z,upper,upper,n) if upper is not None else None)

    def wall_volume(self,ring,low,high,holes=()):
        pts=lambda rr:[[round(x,2),round(z,2)] for x,z in (self.world(*p) for p in rr)]
        self.collisions.append([round(low,2),round(high,2),pts(ring),[pts(h) for h in holes]])

    def strip(self,mat,a,b,y0,y1,uv=None):
        self.surface(mat,[(a[0],y0,a[1]),(b[0],y0,b[1]),(b[0],y1,b[1]),(a[0],y1,a[1])],uv)

    def column(self,stone,edge,x,z,r,bottom,top,sides=12):
        self.drum(stone,x,z,r*1.36,bottom,bottom+.3,n=sides)
        self.drum(edge,x,z,r*1.14,bottom+.3,bottom+.49,r,n=sides)
        self.drum(stone,x,z,r,bottom+.49,top-.68,r*.84,n=sides)
        self.drum(edge,x,z,r*.85,top-.68,top-.44,r*1.12,n=sides)
        self.drum(stone,x,z,r*1.13,top-.44,top-.16,r*1.43,n=sides)
        self.box(edge,x-r*1.32,z-r*1.32,x+r*1.32,z+r*1.32,top-.16,top)

    def export(self):
        path=OUT/(self.site['id']+'.glb')
        self.mesh.write(path)
        subprocess.run(['node',str(ROOT/'tools/compress_circuit_models.mjs'),str(path)],check=True)
        lo=np.min(self.extents,axis=0);hi=np.max(self.extents,axis=0)
        survey=dict(self.site)
        survey.update(bounds=[round(float(v),2) for v in (lo[0],lo[2],hi[0],hi[2])],height=round(float(hi[1]),2),
                      walls=self.collisions,model='assets/shanghai/yanan/'+path.name)
        if 'exhibition' in path.name:
            # The 2026 municipal orthophoto and the owner's public-space plan
            # show the fountain, two front gardens and two rear service courts.
            open_courts=[(-45,1,45,81),(-94,-28,-54,48),(54,-28,94,48),
                         (-64,-136,-25,-51),(25,-136,64,-51)]
            survey['openCourts']=[[[round(n,2) for n in self.world(x,z)]
                                    for x,z in rect(*limits)] for limits in open_courts]
            survey['photographicDetail']={'creator':'DvTor8303','work':'Shanghai Exhibition Center 20260418 (2).jpg',
                'license':'CC0 1.0','licenseUrl':'https://creativecommons.org/publicdomain/zero/1.0/',
                'sourceSha256':PHOTO_SHA,'atlasSha256':hashlib.sha256(ATLAS.read_bytes()).hexdigest(),
                'use':'雕花门券、柱身、题字、实墙和檐口裁取自高架西行实景。'}
        survey['sha256']=hashlib.sha256(path.read_bytes()).hexdigest()
        path.with_suffix('.json').write_text(json.dumps(survey,ensure_ascii=False,separators=(',',':'))+'\n')


def classic_windows(b,stone,glass,ring,low,high,bays,rows,frame=True):
    # Walls use open pilasters, with solid walls behind. Recessed blue-grey glazing.
    for i,(a,c) in enumerate(zip(ring,ring[1:]+ring[:1])):
        length=math.dist(a,c)
        n=round(length/bays)
        if n<1:continue
        dx,dz=(c[0]-a[0])/length,(c[1]-a[1])/length
        left=(dz,-dx)
        ap=lambda s,d:(a[0]+dx*s+left[0]*d,a[1]+dz*s+left[1]*d)
        for j in range(n):
            xc=(j+.5)*length/n;w=min(length/n*.50,2.65)
            for floor in range(rows):
                h=(high-low)/rows;bottom=low+h*floor+.86;top=bottom+min(h*.65,4.15)
                b.strip(glass,ap(xc-w/2,.09),ap(xc+w/2,.09),bottom,top)
                if frame:
                    b.strip(stone,ap(xc-w*.025,.13),ap(xc+w*.025,.13),bottom,top)
                    b.strip(stone,ap(xc-w/2,.13),ap(xc+w/2,.13),top-.69,top-.58)


def under_eave(b,stone,wash,x0,z0,x1,z1,h):
    b.box(stone,x0-.33,z0-.33,x1+.33,z1+.33,h-.55,h-.28)
    b.box(wash,x0-.56,z0-.56,x1+.56,z1+.56,h-.28,h)


def hipped_roof(b,mat,x0,z0,x1,z1,eave,rise):
    # Low pitched hip roofs just clear the parapet of each rectangular gallery.
    xa,xb=x0+.39,x1-.39
    za,zb=z0+.39,z1-.39
    corners=[(xa,eave,za),(xb,eave,za),(xb,eave,zb),(xa,eave,zb)]
    if xb-xa>=zb-za:
        h=(zb-za)*.5
        l=(xa+h,eave+rise,za+h);r=(xb-h,eave+rise,za+h)
    else:
        h=(xb-xa)*.5
        corners=corners[1:]+corners[:1]
        l=(xa+h,eave+rise,za+h);r=(xa+h,eave+rise,zb-h)
    b.surface(mat,[corners[0],corners[1],r,l])
    b.surface(mat,[corners[1],corners[2],r])
    b.surface(mat,[corners[2],corners[3],l,r])
    b.surface(mat,[corners[3],corners[0],l])


def photo_quad(b,mat,name,coords,pixels):
    b.surface(mat,coords,atlas_uv(name,pixels))


def courtyard_detail(b,base,stone):
    library=ROOT/'dist/assets/streets'
    slab=Image.open(library/'granite-paving.webp').convert('L').resize((192,192))
    k=np.asarray(slab,dtype=float)
    slab=Image.fromarray(np.uint8(np.clip((k-k.mean())[:,:,None]*.51+[174,167,154],0,255)))
    tile=b.material('上展广场 · 细缝花岗岩铺地',rough=.84,texture=png(slab))
    def terrace(x0,z0,x1,z1,h):
        pts=[(x0,h,z1),(x1,h,z1),(x1,h,z0),(x0,h,z0)]
        b.surface(tile,pts,[(round(x/3.6,5),round(z/3.6,5)) for x,_,z in pts])
    terrace(-44.0,7.9,44,80,.122)
    lawn=b.material('上展花园 · 短草与模纹灌木','#687649',rough=.96)
    bark=b.material('上展花园 · 树干','#695d49',rough=.92)
    leaves=Image.open(library/'canopy-layers.webp').convert('RGBA')
    leaves.thumbnail((660,330),Image.Resampling.LANCZOS)
    leaf=b.material('上展花园 · 实拍树冠','#d8d8b7',rough=.94,
                    texture=png(leaves.quantize(colors=144,method=Image.Quantize.FASTOCTREE)))
    b.mesh.materials[leaf].update(alphaMode='MASK',alphaCutoff=.40)
    def tree(x,z,height,width,angle):
        b.drum(bark,x,z,max(.075,width*.045),.17,height*.57,width*.023,n=7)
        cs,sn=math.cos(angle),math.sin(angle)
        def pos(u,y,v):
            return (x+width*(u*cs-v*sn),.16+y*height,z+width*(v*cs+u*sn))
        for axis in (0,1):
            for layer in (1,2,3,4):
                depth=(layer+.5)/6-.5
                coords=([(-.5,0,depth),(.5,0,depth),(.5,1,depth),(-.5,1,depth)] if axis==0 else
                        [(depth,0,.5),(depth,0,-.5),(depth,1,-.5),(depth,1,.5)])
                uv=[((layer+u)/6,(axis+v)/3) for u,v in ((.006,.995),(.994,.995),(.994,.005),(.006,.005))]
                b.surface(leaf,[pos(*p) for p in coords],uv)
    # The restored east and west courtyards retain their paths around rounded lawn beds.
    for side in (-1,1):
        a,c=sorted((side*53.7,side*94.7))
        terrace(a,-27,c,47,.11)
        for x,z,rx,rz in ((75,-18,16.0,7.1),(63.1,-5,6.2,11.8),(83.5,3.4,7.8,14),
                          (69,23,11.6,5.4),(75.8,38,16.2,5.9)):
            b.solid(lawn,oval(side*x,z,rx,rz),.12,.26)
        for i,(x,z,h,w) in enumerate(((61,-14.1,8.3,7.1),(84.6,-17,9.4,8.20),
                         (63.0,9,7.0,6),(87,15.8,8.4,7.3),(71,36.5,7.2,6.8),(91,37.3,6.9,6.2),
                         (57,-2,6.1,5.3))):
            tree(side*x,z,h,w,(side*.52+i*.91))
        # Isolated approach trees coincide with the sides of the photographed headhouse.
        for i,(x,z,h,w) in enumerate(((26.7,1.3,9.3,8.1),(18.4,5.3,4.25,3.3))):
            tree(side*x,z,h,w,side*.52+i)
        b.box(base,side*12.6-1,5.4,side*12.6+1,8.75,1.30,1.78)
        for x in (10.8,12.5,14.1):
            b.solid(lawn,oval(side*x,6.8,1.24,1.5,12),1.68,2.6,upper=oval(side*x,6.8,.88,1.29,12))
        # Low stone coping at the broad flights is visible even from a moving car.
        for x in (17.2,24.8):
            b.box(stone,side*x-.16,.94,side*x+.16,6.72,.4,.61)


def genesis(b,base,stone):
    """The 1996 bronze by Zhang Haiping stands on its own plinth before the portal."""
    metal=b.material('创世纪 · 深色铸铜与包浆','#494a3d',metal=.54,rough=.52)
    z=5.6
    b.solid(base,oval(0,z,2.65,1.58,28),1.10,1.46)
    b.solid(stone,oval(0,z,2.20,1.25,28),1.46,2.68,True)
    b.solid(base,oval(0,z,2.31,1.32,28),2.68,2.93)
    def taper(a,c,r0,r1,n=9):
        b.solid(metal,oval(a[0],a[2]+z,r0,r0*.78,n),a[1],c[1],
                upper=oval(c[0],c[2]+z,r1,r1*.78,n))
    for side in (-1,1):
        taper((side*.33,2.94,side*.17),(side*.23,4.52,side*.05),.22,.18)
        taper((side*.23,4.52,side*.05),(side*.17,5.42,0),.18,.28)
    taper((0,5.32,0),(0,6.84,0),.43,.65,12)
    taper((0,6.82,0),(0,7.16,.03),.32,.21)
    b.drum(metal,0,z+.03,.25,7.15,7.75,.21,n=12)
    for side in (-1,1):
        taper((side*.49,6.61,0),(side*.73,7.31,-.08),.20,.15)
        taper((side*.73,7.31,-.08),(side*.65,8.20,-.02),.15,.095)
    # Curved ribbons rather than a solid globe. All three planes remain open in an oblique view.
    for phase,bias in ((.12,.92),(1.10,-.64),(2.03,.25)):
        def pt(t):
            return (1.56*math.cos(t)*math.cos(phase)+.45*math.sin(t),
                    9.81+1.85*math.sin(t)+bias*.18*math.cos(t),
                    z+1.56*math.cos(t)*math.sin(phase))
        for i in range(34):
            p,q=pt(i*math.tau/34),pt((i+1)*math.tau/34)
            b.surface(metal,[(p[0],p[1]-.047,p[2]),(q[0],q[1]-.047,q[2]),
                             (q[0],q[1]+.047,q[2]),(p[0],p[1]+.047,p[2])])


def exhibition(b):
    stone=b.material('水刷石 · 淡麦色细集料','#d5c7ae',rough=.88)
    light=b.material('浅色石雕与抹灰压线','#e3d6bd',rough=.79)
    base=b.material('基座花岗石和踏步','#a99e8c',rough=.83)
    roof=b.material('上展 · 绿灰色展翼屋面','#51635a',metal=.11,rough=.70)
    gray=b.material('薄壳屋面与背面压顶','#838079',metal=.12,rough=.72)
    shadow=b.material('廊后深影与厚窗洞','#5b564d',rough=.90)
    glass=b.material('延安室内 · 展厅钢窗及入口玻璃','#4b5c5b',metal=.25,rough=.30,emissive='#483d2d')
    bronze=b.material('延安泛光 · 鎏金塔身及莲座','#d8b261',metal=.67,rough=.31,emissive='#a17232')
    wash=b.material('延安泛光 · 暖光檐线及柱头','#d8cbb2',rough=.84,emissive='#a87746')
    scarlet=b.material('延安泛光 · 红玻璃五角星','#ab292b',metal=.18,rough=.24,emissive='#f84d32')
    plate=b.material('延安泛光 · 高架实拍石雕和门额','#ffffff',rough=.87,
                     texture=ATLAS.read_bytes(),emissive_texture=ATLAS.read_bytes(),emissive='#8f6e50')
    water=b.material('喷水池 · 深绿水面','#45685e',metal=.29,rough=.27)
    paving=b.material('广场 · 暖灰花岗铺面','#b2a99b',rough=.89)

    # Front patio and fountain sit outside the roadway. The section towards the
    # highway ends in a round basin in the 2026 Shanghai orthophoto.
    b.box(paving,-44,1,44,80,.012,.105)
    courtyard_detail(b,base,light)
    for s,lo,hi,rr in [(base,0,.68,10.8),(light,.68,.93,10.95),(water,.90,.948,10.05)]:
        ww=rr;centerx=1.6;zc=59.0;rx=rr*.76
        ring=[(centerx-ww,22),(centerx+ww,22),(centerx+ww,57.2),(centerx+rx,57.2)]
        ring += [(centerx+rx*math.cos(i*math.pi/22),zc+rx*math.sin(i*math.pi/22)) for i in range(23)]
        ring += [(centerx-ww,57.2)]
        b.solid(s,ring,lo,hi)

    # Both C-shaped two-storey exhibition halls open to the real planted courts.
    # The inner row is a through colonnade – preserving the open view to the gardens.
    for sign in [-1,1]:
        x=lambda s:sign*s
        def wingbox(a,c,z0,z1):
            p,q=sorted((x(a),x(c)))
            b.box(stone,p,z0,q,z1,.13,11.7,True,roof=roof)
            under_eave(b,light,wash,p,z0,q,z1,11.55)
            hipped_roof(b,roof,p,z0,q,z1,11.73,1.14)
            classic_windows(b,stone,glass,rect(p,z0,q,z1),.18,11.15,6.65,2)
        wingbox(25,114,-48.0,-28.5)
        wingbox(94.7,114,-28.5,71.2)
        wingbox(46.2,94.7,48.0,71.2)
        # Thin gallery facing the fountain, including its return to the tower.
        p,q=sorted((x(45.2),x(54.0)))
        b.box(base,p,-29,q,56,.13,.65)
        b.box(stone,p-.5,-29,q+.5,58,10.45,11.7,roof=roof)
        b.box(wash,p-.7,-29,q+.7,58,10.16,10.51)
        for z in np.linspace(-26,55.5,15):
            b.column(stone,light,x(46.0),float(z),.57,.65,10.16)
            b.column(stone,light,x(52.8),float(z),.54,.65,10.16)
        p,q=sorted((x(23),x(48)))
        b.box(base,p,-7,q,0,.12,.64)
        b.box(stone,p,-7.5,q,.1,10.5,11.7,roof=roof)
        b.box(wash,p,-7.8,q,.4,10.15,10.51)
        for u in np.linspace(25,44.5,5):
            b.column(stone,light,x(float(u)),-.7,.55,.64,10.16)
        # Southern corner loggia and entrance independent of the flanking hall.
        p,q=sorted((x(39.3),x(47.6)))
        b.box(base,p,55,q,68.7,.13,.66)
        b.box(wash,p-.28,54.7,q+.28,69,10.1,11.72)
        for u in (40.2,46.2):
            for z in (56.1,62.0,67.6):
                b.column(stone,light,x(u),z,.57,.66,10.1)

    # Large north and south halls. Central nave rises as an extruded thin-shell barrel vault.
    b.box(stone,-24.65,-136.0,24.65,-50.3,.2,18.4,True)
    classic_windows(b,stone,glass,rect(-24.65,-136,24.65,-50.3),.25,17.4,7.2,2)
    width=17.0; eave=17.9; top=29.2
    section=[(-width*math.cos(i*math.pi/22),eave+(top-eave)*math.sin(i*math.pi/22)) for i in range(23)]
    for (x0,y0),(x1,y1) in zip(section,section[1:]):
        b.surface(gray,[(x0,y0,-51),(x1,y1,-51),(x1,y1,-136),(x0,y0,-136)])
        for z in (-136,-51):
            b.surface(stone,[(0,eave,z),(x0,y0,z),(x1,y1,z)])
    b.wall_volume(rect(-16,-135,16,-52),18.4,27.4)
    for x0,x1 in [(-100.6,-65.4),(65.0,99.9)]:
        b.box(stone,x0,-125.7,x1,-64.1,.2,11.1,True,roof=gray)
        under_eave(b,light,wash,x0,-125.7,x1,-64.1,11.12)
        classic_windows(b,stone,glass,rect(x0,-125.7,x1,-64.1),.2,10.5,5.8,2)
    # Friendship Hall enfilade and paired northern galleries documented in the planning plan.
    northern=[(-46,-170.3),(-27,-170.3),(-27,-179.6),(16.3,-179.6),(16.3,-170.8),
              (35.2,-170.8),(35.2,-139.0),(-46,-136.8)]
    b.solid(stone,northern,.2,17.8,True,roof=gray)
    classic_windows(b,stone,glass,northern,.2,17.2,6.7,2)
    for i in range(8):
        x=-25.5+i*5.85
        b.column(stone,light,x,-180.1,.63,.49,11.7)
    b.box(wash,-28.4,-181.6,17,-176.9,11.7,12.55)
    for sign in [-1,1]:
        p,q=sorted((sign*34.6,sign*96))
        b.box(stone,p,-145.5,q,-138.5,.15,8.8,True,roof=gray)
        for x in np.linspace(p+2,q-2,11):b.column(stone,light,float(x),-146.5,.42,.18,8.65)
        p,q=sorted((sign*86,sign*105))
        b.box(stone,p,-152.0,q,-132.9,.15,12.1,True,roof=gray)
        under_eave(b,light,wash,p,-152,q,-132.9,12.08)

    # Stairs run up to the solid sides and the deeply recessed arch.
    for step in range(11):
        b.box(base,-26.3,.3,26.3,7.7-step*.66,.1, .18+(step+1)*.175)
    # Work from the photograph's front plane, anchored to the projected tower footprint.
    # Separate jambs, arch soffit and vestibule keep the recessed portal legible in a side view.
    sx=lambda px:(px-302)/10.8
    sy=lambda py:2.05+(705-py)/10.25
    mat_xy=lambda x,y,z:(sx(x),sy(y),z)
    b.box(stone,-25.4,-51.0,25.4,-5.1,.3,21.5,True)
    for s in (-1,1):
        x=s*25.42
        for j in range(3):
            z0=-49.9+j*14.9; z1=z0+14.9
            b.strip(plate,(x,z0),(x,z1),13.25,21.35,
                    atlas_uv('front',[(32,583),(190,583),(190,500),(32,500)]))
        for z in np.linspace(-44,-9,6):
            b.strip(glass,(x+s*.06,z-1.52),(x+s*.06,z+1.52),5.6,11.8)
            b.strip(stone,(x+s*.09,z-.06),(x+s*.09,z+.06),5.6,11.8)
            b.strip(stone,(x+s*.09,z-1.52),(x+s*.09,z+1.52),10.78,10.94)
        b.box(light,x-.15,-50.3,x+.15,-4.85,12.45,12.72)
    for a,c in [(-25.4,-4.05),(4.05,25.4)]:
        b.box(stone,a,-6,c,-.65,.3,21.45,True)
    # Main cropped elevations – side wings set back behind the four ornate jambs.
    def facade_rect(x0,y0,x1,y1,z,patch='front'):
        pp=[(x0,y1),(x1,y1),(x1,y0),(x0,y0)]
        photo_quad(b,plate,patch,[mat_xy(px,py,z) for px,py in pp],pp)
    facade_rect(29,499,194,705,-.48)
    facade_rect(409,499,578,705,-.48)
    facade_rect(194,499,409,539,.19)
    for left,right in [(194,222),(229,258),(348,377),(383,409)]:
        facade_rect(left,537,right,704,.20)
        b.box(stone,sx(left),-.75,sx(right),.16,2.12,sy(538))
    for left,right in [(221.5,229.5),(376.5,383.5)]:
        facade_rect(left,538,right,704,-.47)
    # Exact gilded saw-tooth surround and leaf relief kept around the cut arch.
    arch_p=[(258,704),(258,589)]
    arch_p.extend((303+45*math.cos(t),589-39*math.sin(t)) for t in np.linspace(math.pi,0,19))
    arch_p.extend(((348,589),(348,704)))
    for j,(p,q) in enumerate(zip(arch_p,arch_p[1:])):
        if p==q:continue
        if 1<=j<len(arch_p)-2:
            box2=[p,q,(q[0],538),(p[0],538)]
            photo_quad(b,plate,'front',[mat_xy(px,py,.208) for px,py in box2],box2)
        b.surface(shadow,[mat_xy(*p,.205),mat_xy(*q,.205),mat_xy(*q,-4.92),mat_xy(*p,-4.92)])
    # Bronze doors at the back of the deep arch and a separate freestanding monument.
    b.strip(shadow,(-4.35,-5.0),(4.35,-5.0),2,17.5)
    for u in np.linspace(-3.9,3.9,7):
        b.strip(glass,(u-.50,-4.97),(u+.50,-4.97),2.1,11.9)
    b.box(bronze,-4.20,-5.09,4.20,-4.89,11.58,11.70)
    for k in range(1,8):
        t=k*math.pi/8
        tip=(4.10*math.cos(t),11.8+4.20*math.sin(t),-4.96)
        b.surface(light,[(-.055,11.8,-4.95),(.055,11.8,-4.95),
                          (tip[0]+.052,tip[1],tip[2]),tip])
    genesis(b,base,light)
    b.wall_volume(rect(-25.4,-5.0,-4.2,-.45),.2,21.45)
    b.wall_volume(rect(4.2,-5,25.4,-.45),.2,21.45)
    # Rich upper frieze and asymmetric photo-authored medallions.
    under_eave(b,light,wash,-25,-50.8,25,-.55,22.5)
    b.box(stone,-24.5,-49.5,24.5,-2,21.45,23.6,True)
    for x in (-22.0,-16,16,22):
        b.box(light,x-.30,-2.7,x+.30,-1.92,21.8,24.15)

    def square_ring(cx,cz,width,depth):
        return rect(cx-width*.5,cz-depth*.5,cx+width*.5,cz+depth*.5)

    zc=-31.4
    b.box(stone,-12.35,zc-12.35,12.35,zc+12.35,22.9,32.15,True)
    # Photograph-derived upper window band on all four walls.
    midring=rect(-12.5,zc-12.5,12.5,zc+12.5)
    for a,c in zip(midring,midring[1:]+midring[:1]):
        b.strip(plate,a,c,23.9,32.0,atlas_uv('upper',[(214,448),(407,448),(407,391),(214,391)]))
    under_eave(b,light,wash,-12.65,zc-12.65,12.65,zc+12.65,32.6)
    def temple(cx,cz,w,h0,h1,n):
        spacing=w/(n-1); r=spacing*.13
        b.box(shadow,cx-w*.32,cz-w*.32,cx+w*.32,cz+w*.32,h0,h1)
        for i in range(n):
            q=-w*.5+i*spacing
            for s in (-w*.5,w*.5):
                b.column(stone,light,cx+q,cz+s,r,h0,h1)
                if i not in (0,n-1):b.column(stone,light,cx+s,cz+q,r,h0,h1)
        b.box(light,cx-w*.55,cz-w*.55,cx+w*.55,cz+w*.55,h1,h1+1.48)
        ring=square_ring(cx,cz,w*1.115,w*1.115)
        for a,c in zip(ring,ring[1:]+ring[:1]):
            b.strip(plate,a,c,h1+.05,h1+1.43,atlas_uv('colonnade',[(218,312),(406,312),(406,294),(218,294)]))
        under_eave(b,light,wash,cx-w*.55,cz-w*.55,cx+w*.55,cz+w*.55,h1+1.85)
    temple(0,zc,23.3,32.6,44.8,8)
    # Balusters, filled window recesses and stone cornice dentils are separate on all sides.
    for side in (-1,1):
        for k in range(27):
            t=-11.35+k*22.7/26
            b.drum(light,t,zc+side*11.6,.095,32.4,33.40,.075,n=6)
            b.drum(light,side*11.6,zc+t,.095,32.4,33.40,.075,n=6)
        b.box(light,-11.6,zc+side*11.6-.16,11.6,zc+side*11.6+.16,33.38,33.55)
        b.box(light,side*11.6-.16,zc-11.6,side*11.6+.16,zc+11.6,33.38,33.55)
        for z in (-5.2,0,5.2):
            b.strip(glass,(z-.64,zc+side*7.49),(z+.64,zc+side*7.49),35,37.9)
            b.strip(glass,(side*7.49,zc+z-.64),(side*7.49,zc+z+.64),39.5,42.0)
        for k in range(16):
            t=-11.8+1.57*k
            b.box(light,t-.17,zc+side*12.56-.14,t+.17,zc+side*12.56+.14,45.8,46.37)
    b.box(stone,-5.7,zc-5.7,5.7,zc+5.7,46.6,54.1,True)
    for h,w in [(47.2,6.33),(51.5,5.97),(53.9,5.81)]:
        b.box(light,-w,zc-w,w,zc+w,h-.15,h+.20)
    central_plinth=rect(-5.82,zc-5.82,5.82,zc+5.82)
    for a,c in zip(central_plinth,central_plinth[1:]+central_plinth[:1]):
        b.strip(plate,a,c,51.48,53.16,atlas_uv('frieze',[(282,262),(356,262),(356,248),(282,248)]))
    temple(0,zc,8.95,54.0,61.5,4)
    for width,h0,h1 in [(9.6,63.3,65.1),(8.2,65.1,66.4),(6.9,66.4,67.9),(5.3,67.9,69.3)]:
        b.solid(light,square_ring(0,zc,width,width),h0,h1,upper=square_ring(0,zc,width*.85,width*.85))
    for y,r0,r1 in [(69.2,2.65,2.08),(70.5,2.10,2.50),(71.1,2.50,2.13),(72.1,2.15,2.25),(72.6,2.25,1.80),(74.2,1.80,2.18),(75.1,2.18,1.65),(76.0,1.65,1.46)]:
        b.drum(bronze,0,zc,r0,y,y+1.45,r1,n=20)
    b.drum(bronze,0,zc,1.5,77,102.8,.33,n=20)
    b.drum(bronze,0,zc,.34,102.7,104.6,.43,n=14)
    b.drum(bronze,0,zc,.51,104.0,105.0,.05,n=14)
    b.drum(bronze,0,zc,.108,104.9,107.2,n=10)

    for x in (-21.5,21.5):
        for z in (-6.8,-49.3):
            b.box(stone,x-3.25,z-3.25,x+3.25,z+3.25,22.55,24)
            for dx,dz in [(-2.48,-2.48),(2.48,-2.48),(2.48,2.48),(-2.48,2.48)]:
                b.column(stone,light,x+dx,z+dz,.31,24.0,28.5)
            b.box(wash,x-3.16,z-3.16,x+3.16,z+3.16,28.5,29.35)
            for axis in (0,1):
                for sign in (-1,1):
                    plane=lambda along,y:(x+along,y,z+sign*2.56) if axis==0 else (x+sign*2.56,y,z+along)
                    for j in range(12):
                        l,r=j*math.pi/12,(j+1)*math.pi/12
                        b.surface(light,[plane(1.19*math.cos(l),27.21+1.13*math.sin(l)),
                                         plane(1.66*math.cos(l),27.21+1.62*math.sin(l)),
                                         plane(1.66*math.cos(r),27.21+1.62*math.sin(r)),
                                         plane(1.19*math.cos(r),27.21+1.13*math.sin(r))])
            b.solid(bronze,square_ring(x,z,5.1,5.1),29.25,34.1,upper=square_ring(x,z,.40,.40))
            b.drum(bronze,x,z,.27,34.05,34.62,.10,n=8)
    # Thick beveled red star, visible from either side without intersecting fins.
    zstar=zc;yc=108.15;R=2.25
    vertices=[(math.sin(i*math.pi/5)*(R if i%2==0 else R*.422),
               yc+math.cos(i*math.pi/5)*(R if i%2==0 else R*.422),zstar) for i in range(10)]
    for i,p in enumerate(vertices):
        q=vertices[(i+1)%10]
        b.surface(scarlet,[(0,yc,zstar+.39),p,q]);b.surface(scarlet,[(0,yc,zstar-.39),q,p])


def occupancy(kind,side,level,room,count):
    """Stable contiguous suites/tenant bays; no per-window blinking or random hues."""
    ratio=(room+.5)/count
    if kind=='hotel':
        if level in (22,41,42,43):return 0
        if level<5:return .62 if .14<ratio<.86 else .15
        if level==38:return .64 if .22<ratio<.94 else .14
        if level in (39,40):return .62 if .06<ratio<.85 else .24
        blocks=((.05,.29),(.53,.89),(.18,.58),(.73,.99),(.34,.49),(.02,.12),(.44,.76))
        a,c=blocks[(level+side*2+level//5)%len(blocks)]
        if a<ratio<c:return (.46,.75,.58)[(room//3+level//4+side)%3]
        return .12 if (room//2+level//3+2*side)%7==0 else 0
    if level in (16,32,45):return 0
    if level<=2:return .48
    zones=((.03,.42),(.25,.92),(.50,.76),(.10,.30),(.16,.61),(.61,.95),(.14,.23),(.4,.53))
    a,c=zones[(level//2+side*3+level//9)%len(zones)]
    if a<ratio<c and (level+3*side)%6!=0:return (.33,.47,.56)[((level-1)//5+side)%3]
    return 0


def room_skin(b,kind,ring,heights):
    # One continuously wrapped map around the actual shell, with separate
    # sRGB daylight + emission imagery and a linear metallic/roughness mask.
    lengths=[math.dist(a,c) for a,c in zip(ring,ring[1:]+ring[:1])]
    offsets=np.cumsum([0]+lengths)
    width=1560 if kind=='hotel' else 1780
    height=1200 if kind=='hotel' else 1664
    shoulder=heights[-1]
    ypx=lambda y:int(round(height-1-y/shoulder*(height-1)))
    xpx=lambda x:int(round(x/offsets[-1]*(width-1)))
    is_hotel=kind=='hotel'
    day=Image.new('RGB',(width,height),(161,162,155) if is_hotel else (111,135,146))
    glow=Image.new('RGB',(width,height))
    pbr=Image.new('RGB',(width,height),(0,172,7) if is_hotel else (0,56,104))
    d,l,m=[ImageDraw.Draw(im) for im in (day,glow,pbr)]
    def panel(draw,lo,hi,ybot,ytop,color):
        x0,x1=xpx(lo),xpx(hi);t,z=ypx(ytop),ypx(ybot)
        if x1>=x0 and z>=t:draw.rectangle((x0,t,x1,z),fill=color)
    for side,width_m in enumerate(lengths):
        side_start=offsets[side];side_end=offsets[side+1]
        count=max(1,round(width_m/(3.65 if is_hotel else 1.59)))
        for idx,(y0,y1) in enumerate(zip(heights,heights[1:])):
            level=idx+1;fh=y1-y0
            mechanical=(level in ((22,41,42,43) if is_hotel else (16,32,45)))
            lobby=level<=2
            panel(d,side_start,side_end,y0,y1,
                  ((151,154,154) if mechanical else (164,168,166)) if is_hotel else
                  ((55,69,75) if mechanical else (97,117,127)))
            panel(m,side_start,side_end,y0,y1,(0,166,9) if is_hotel else (0,75,83))
            if not is_hotel:
                panel(d,side_start,side_end,y0+.10,y0+.235,(62,77,83))
            for room in range(count):
                a=side_start+room/count*width_m;c=a+width_m/count
                inset=(c-a)*((.14 if lobby else .15) if is_hotel else .030)
                gl0=a+inset;gl1=c-inset
                low=y0+(fh*.22 if is_hotel else fh*.21);high=y1-max(.21,fh*(.19 if is_hotel else .037))
                if mechanical:
                    low=y0+fh*.19;high=y1-fh*.13
                    panel(d,gl0,gl1,low,high,(68,76,78) if is_hotel else (55,65,68))
                    for y in np.arange(low+.18,high-.04,.30):
                        panel(d,gl0,gl1,y,y+.05,(104,108,103) if is_hotel else (78,90,92))
                    if not is_hotel and room<count//2 and side in (1,4):continue
                    if is_hotel:continue
                if is_hotel:
                    room_tint=((111,133,139),(103,126,135),(118,137,141))[(room//3+idx//6+side)%3]
                else:
                    room_tint=((118,145,154),(115,142,152),(123,146,156))[(room//7+side*3+idx//6)%3]
                panel(d,gl0,gl1,low,high,room_tint)
                panel(m,gl0,gl1,low,high,(0,64 if is_hotel else 58,92 if is_hotel else 117))
                value=occupancy(kind,side,level,room,count)
                if value:
                    color=(241,201,155) if is_hotel else (220,220,198)
                    if not is_hotel:
                        # Interior partitions and blinds interrupt a lit tenant's long frontage.
                        value*= (.64,.96,.81,.51,.90)[(room//2+side+level//3)%5]
                        if (room+level//2+side)%7==0:value*=.56
                    lit=lambda gain:tuple(min(255,round(c*value*gain)) for c in color)
                    panel(l,gl0,gl1,low,high,lit(.86))
                    panel(l,gl0,gl1,low,low+.25*(high-low),lit(.55))
                    panel(l,gl0+.06*(gl1-gl0),gl1-.06*(gl1-gl0),high-.2,high-.09,lit(1.13))
                    # Closed hotel drapes reflect warmer room light, office blinds read in bays.
                    if is_hotel:
                        occluder=(.18,.29,.10,.39)[(room//2+idx+side)%4]
                        panel(d,gl0,gl0+(gl1-gl0)*occluder,low,high,(145,150,144))
                        panel(l,gl0,gl0+(gl1-gl0)*occluder,low,high,lit(.48))
                    elif (room//4+idx)%3==0:
                        panel(l,gl0,gl1,high-.23*fh,high,lit(.38))
                if is_hotel:
                    mid=(gl0+gl1)/2
                    panel(d,mid-.055,mid+.055,low,high,(125,132,131))
                    panel(l,mid-.055,mid+.055,low,high,(0,0,0))
                    panel(d,gl0,gl1,low,low+.1,(103,109,106))
                else:
                    panel(d,c-.035,c+.035,y0,y1,(102,116,118))
                    panel(m,c-.035,c+.035,y0,y1,(0,96,165))
            if is_hotel:
                panel(d,side_start,side_end,y0,y0+.062,(134,139,136))
            else:
                # Visible thin horizontal lines; they remain fine at a distance thanks to mipmaps.
                panel(d,side_start,side_end,y0,y0+.076,(152,165,167))
    kind_name='昆仑客房暖帘与行政酒廊' if is_hotel else '会德丰办公层与连续幕墙'
    mat=b.material('延安室内 · '+kind_name,'#ffffff',metal=1,rough=1,
                   texture=png(day),emissive='#fff5df' if is_hotel else '#fafbff',emissive_texture=png(glow))
    pr=b.mesh.materials[mat]['pbrMetallicRoughness']
    pr['metallicRoughnessTexture']={'index':b.mesh.images.setdefault(png(pbr),len(b.mesh.images))}
    # The measured albedo and material mask apply to both glass and opaque spandrels.
    # This is our own mixed-surface material, not a fully-glazed Lujiazui residence.
    b.mesh.materials[mat].pop('extras',None)
    for i,(a,c) in enumerate(zip(ring,ring[1:]+ring[:1])):
        u0=round(offsets[i]/offsets[-1],7);u1=round(offsets[i+1]/offsets[-1],7)
        b.strip(mat,a,c,0,shoulder,[(u0,1),(u1,1),(u1,0),(u0,0)])
    b.wall_volume(ring,0,shoulder)
    return mat


def hotel_sign(b,ring):
    # The bilingual wordmark is printed locally; no hotel brochure / logo bitmap is shipped.
    # The checked-in asset is the reproducible rasterisation of the property name.
    source=SURVEYS/'yanan-mid-kunlun-sign.png'
    if not source.exists():raise ValueError(f'Missing hotel sign lettering: {source}')
    image=Image.open(source).convert('RGB')
    rgb=np.asarray(image,dtype=float)
    mask=Image.fromarray(np.uint8(np.clip((rgb[:,:,0]-rgb[:,:,2]-7)*3,0,255)))
    image.putalpha(mask)
    mat=b.material('延安泛光 · 昆仑酒店金色铭牌','#ffffff',metal=.36,rough=.44,
                   texture=png(image),emissive='#ceab67',emissive_texture=png(mask.convert('RGB')))
    b.mesh.materials[mat].update(alphaMode="MASK",alphaCutoff=.36)
    length_sort=sorted(range(len(ring)),key=lambda i:math.dist(ring[i],ring[(i+1)%len(ring)]),reverse=True)
    # Two complementary faces near the roof; mirrored translations are avoided.
    for i in length_sort[:2]:
        a,c=ring[i],ring[(i+1)%len(ring)];dx,dz=c[0]-a[0],c[1]-a[1];span=math.hypot(dx,dz)
        sign_w=min(17,span*.8);center=.51
        p=mix(a,c,center-sign_w*.5/span);q=mix(a,c,center+sign_w*.5/span)
        # The source OSM ring is clockwise in east/south coordinates.
        nx,nz=-dz/span,dx/span
        p=(p[0]+.21*nx,p[1]+.21*nz);q=(q[0]+.21*nx,q[1]+.21*nz)
        b.strip(mat,p,q,129.2,133.2,[(0,1),(1,1),(1,0),(0,0)])


def kunlun(b,polygon):
    render=b.material('昆仑 · 银灰陶铝外墙及压顶','#b2b7b3',metal=.22,rough=.51)
    alloy=b.material('昆仑 · 拉丝不锈钢细窗间墙','#a0a9a8',metal=.46,rough=.38)
    dark=b.material('昆仑 · 内收式竖向设备井','#393d3b',metal=.22,rough=.61)
    rim=b.material('延安泛光 · 昆仑转角和屋顶压线','#b8b6a9',metal=.31,rough=.52,emissive='#a98a65')
    glass=b.material('延安室内 · 昆仑裙房中庭','#718a8c',metal=.33,rough=.37,emissive='#655645')
    green=b.material('昆仑 · 西部体育平台和玻璃天窗','#73918d',metal=.17,rough=.50)
    ring=[b.local(*p) for p in polygon]
    heights=[0,4.9,9,13.1,16.6,20.5]
    for floor in range(6,44):
        h=3.13 if 6<=floor<=21 or 23<=floor<=38 else {22:4.4,39:3.45,40:4.26,41:3.45,42:3.45,43:3.08}[floor]
        heights.append(heights[-1]+h)
    # Highest main occupied band sits below the open helipad and plant. The crown is set back.
    body=heights[:41]
    room_skin(b,'hotel',ring,body)
    b.mesh.cap(render,[b.world(*p) for p in ring],body[-1])
    # Crown service stories, each with metal screens, below the circular helipad.
    cx=sum(x for x,z in ring)/len(ring);cz=sum(z for x,z in ring)/len(ring)
    inset=lambda rr,f:[mix((cx,cz),p,f) for p in rr]
    first=inset(ring,.90)
    b.solid(alloy,first,heights[40],heights[41],True)
    b.solid(dark,inset(ring,.76),heights[41],heights[42],True)
    for j in range(5):
        y=heights[41]+j*.60
        b.solid(alloy,inset(ring,.77),y+.09,y+.19)
    b.solid(render,inset(ring,.66),heights[42],142.68,True)
    # Circular rooftop vessel is visible immediately past Huashan Road.
    b.drum(dark,cx+1.8,cz-1.6,10.7,142.44,143.18,n=48)
    b.drum(render,cx+1.8,cz-1.6,11.0,143.12,143.5,n=48,collision=True)
    # Bronze/gray detailing is built on the walls, independent of each room window.
    for i,p in enumerate(ring):
        if i in (2,3):
            b.drum(alloy,*p,.67,17.05,131.5,n=14)
        else:b.drum(render,*p,.36,16.7,131.4,n=10)
    # Pair of dark vertical recesses with slim outer frames at the narrow south prow.
    a,c=ring[2],ring[3];dx,dz=c[0]-a[0],c[1]-a[1];ll=math.hypot(dx,dz)
    nx,nz=-dz/ll,dx/ll
    for t in (.34,.66):
        mid=mix(a,c,t)
        q=lambda off,depth:(mid[0]+dx/ll*off+nx*depth,mid[1]+dz/ll*off+nz*depth)
        b.strip(dark,q(-.58,.12),q(.58,.12),15.4,130.9)
        for k in (-.72,.72):b.strip(rim,q(k-.09,.15),q(k+.09,.15),16.6,130.4)
    # Low-rise mass traced against the 2026 orthophoto. It sits clear of the
    # separately mapped historic building south of the tower.
    podium=[(-65,-20),(-24,-20),(-24,-13),(36,-13),(37,28),(30,37),(12,48),
            (1,48),(-15,37),(-30,34),(-64,34)]
    b.solid(render,podium,.02,10.7,True,roof=alloy)
    classic_windows(b,alloy,glass,podium,.1,10.4,4.3,2)
    b.box(green,-55,-8,-38,29,10.75,11.5)
    for u in np.linspace(-54.2,-39,6):
        b.box(alloy,float(u),-8,float(u)+.10,29,11.48,11.55)
    entry=[(26,-7),(34,-9),(42,-3),(40,9),(34,11),(27,10)]
    b.solid(alloy,entry,5.4,5.9,True)
    for x,z in [(39.9,-1),(37.6,8.6)]:b.drum(render,x,z,.29,0,5.4,n=12)
    hotel_sign(b,ring)


def wheelock(b,polygon):
    aluminum=b.material('会德丰 · 银灰铝压条','#adb7b8',metal=.57,rough=.34)
    glass=b.material('会德丰 · 通高大堂玻璃','#718b91',metal=.40,rough=.31)
    base=b.material('会德丰 · 石材台基','#b4b4ab',rough=.67)
    crown=b.material('延安泛光 · 会德丰顶层白光玻璃鳍片','#b3c2c4',metal=.45,rough=.34,emissive='#aeb9b3')
    # The lighting guide concentrates neutral white light on the upper screens,
    # with clear vertical joints and a smooth drop in brightness toward the occupied floors.
    y,x=np.mgrid[:144,:40]
    t=(1-y/143)**1.56
    seams=np.where((x%10<1)|(y%15<1),.49,1)
    halo=np.uint8(np.clip((.035+.95*t[:,:,None])*seams[:,:,None]*[222,230,239],0,255))
    screenmat=b.material('延安泛光 · 会德丰顶冠渐变透光','#718792',metal=.41,rough=.34,
                         emissive='#e0e8eb',emissive_texture=png(Image.fromarray(halo)))
    inside=b.material('会德丰 · 屏后设备和结构','#647379',metal=.22,rough=.57)
    outline=[b.local(*p) for p in polygon]
    centroid=tuple(sum(p[i] for p in outline)/len(outline) for i in (0,1))
    ring=[]
    for i,p in enumerate(outline):
        near=outline[i-1];following=outline[(i+1)%4]
        # Recessed diagonal slot; the two glass wall planes are visibly distinct.
        if i in (0,2):
            q=mix(p,near,.075);r=mix(p,following,.075)
            ring.extend([q,mix(p,centroid,.126),r])
        else:ring.append(p)
    # 55 actual above-ground levels, including the high lobby below the office bays.
    # Highest occupied slab has its own measured level, 244.1 m above datum.
    heights=[0,7.35,12.0]
    for level in range(3,55):heights.append(heights[-1]+(5.52 if level in (16,32,45) else 4.31))
    factor=(244.1-heights[2])/(heights[-1]-heights[2]);heights=[v if i<2 else 12+(v-12)*factor for i,v in enumerate(heights)]
    heights.append(248.65)
    assert len(heights)==56 and abs(heights[54]-244.1)<1e-6
    room_skin(b,'office',ring,heights)
    # Crowning screens continue above the last occupiable floor as four planes,
    # stepping down towards the deeply recessed corner. The roof deck sits behind them.
    closet=[mix(centroid,q,.91) for q in ring]
    b.solid(inside,closet,248.4,252.0,True)
    top=[258.4,256.0,258.8,270.5,261.4,258.0,260.3,268.6]
    for i,(a,c) in enumerate(zip(ring,ring[1:]+ring[:1])):
        h=top[i];k=top[(i+1)%len(top)];n=max(1,round(math.dist(a,c)/2.3))
        b.surface(screenmat,[(a[0],248.6,a[1]),(c[0],248.6,c[1]),(c[0],k,c[1]),(a[0],h,a[1])],
                  [(0,1),(n/4,1),(n/4,0),(0,0)])
        for j in range(n):
            t=j/n;v=(j+1)/n;p=mix(a,c,t);q=mix(a,c,v);ph=h+(k-h)*t;qh=h+(k-h)*v
            b.surface(crown,[(p[0],ph-1.1,p[1]),(q[0],qh-1.1,q[1]),(q[0],qh,q[1]),(p[0],ph,p[1])])
            x=mix(p,q,.50);y=mix(p,q,.54)
            b.strip(aluminum,x,y,248.4,(ph+qh)*.5-.2)
        # setback roof, physically visible from above.
        ah=mix(centroid,a,.975);ch=mix(centroid,c,.975)
        b.surface(aluminum,[(a[0],h,a[1]),(c[0],k,c[1]),(ch[0],k,ch[1]),(ah[0],h,ah[1])])
    # Verticals around the deep corner glow slightly. Exterior remains predominantly dark at night.
    for k in [0,2,4,6]:
        p=ring[k];q=ring[(k-1)%len(ring)];r=mix(p,q,min(.17,.38/max(.03,math.dist(p,q))))
        t=mix(p,centroid,-.005);v=mix(r,centroid,-.005)
        b.strip(crown,t,v,8.0,top[k])
    b.solid(base,[mix(centroid,p,1.085) for p in outline],.02,.76)
    # The outward-folded glazing forms a real walk-under canopy on the approach.
    for side in (0,1,3):
        a,c=outline[side],outline[(side+1)%4]
        left,right=mix(a,c,.12),mix(a,c,.88)
        out_left,out_right=mix(centroid,left,1.21),mix(centroid,right,1.21)
        b.surface(glass,[(left[0],8.8,left[1]),(right[0],8.8,right[1]),
                         (out_right[0],7.05,out_right[1]),(out_left[0],7.05,out_left[1])])
        b.strip(aluminum,out_left,out_right,6.8,7.07)
        for f in (.03,.50,.97):
            x,z=mix(out_left,out_right,f);b.drum(aluminum,x,z,.18,.72,6.91,n=10)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--exhibition-photo',type=Path)
    parser.add_argument('--only',choices=['exhibition-centre','kunlun','wheelock'])
    args=parser.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    if args.exhibition_photo:prepare_photo(args.exhibition_photo)
    sites=json.loads((SURVEYS/'yanan-mid-buildings.json').read_text())
    footprints={b[5]:b[2] for b in json.loads(CITY.read_text())['buildings']}
    for site in sites:
        code=site['id'].removeprefix('yanan-mid-')
        if args.only and args.only!=code:continue
        b=Building(site)
        if code=='exhibition-centre':exhibition(b)
        elif code=='kunlun':kunlun(b,footprints[652336215])
        else:wheelock(b,footprints[185830584])
        b.export()
