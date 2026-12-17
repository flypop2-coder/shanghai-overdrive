"""Build the registered Changle / Xiangyang landmarks from measured plan positions.

Run with uv run --with pillow --with numpy --with mapbox-earcut --with shapely python tools/build_changle_frontages.py.
"""
from pathlib import Path
import hashlib
import json
import math
import subprocess
import shutil
import tempfile
import numpy as np
from PIL import Image
from shapely.geometry import Polygon
from yanan_east_models import StreetMesh, faces, circle, scaled, pane, fanlight, add_wall, belt, rod, round_post, png
from bund_palace_hotel_model import Elevation, arch

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/assets/streets/hengfu'
SURVEY = ROOT / 'tools/surveys'
PLAN = json.loads((SURVEY / 'changle-frontages.json').read_text())
EVIDENCE = {
    'church': ['https://www.xuhui.gov.cn/xhda/xhda/xhbl/xhqz/2015/12/07/d_105667.html',
               'https://mospat.ru/ru/news/51479/',
               'https://commons.wikimedia.org/wiki/File:上海圣母大堂(主体).jpg',
               'https://whlyj.sh.gov.cn/cmsres/1a/1a4769b5ccca4fe69f258cb217a463aa/d6ef3920b48ce0de4be34a048c978fd5.pdf#page=51'],
    'garden': ['https://fgj.sh.gov.cn/yxlsjzcs/20200331/2447d47b3e2947bfba7c64ed04a758a7.html',
               'https://www.virtualshanghai.net/Asset/Source/bnBook_ID-1959_No-01.pdf#page=70'],
    'library': ['https://www.library.sh.cn/special/GenealogyLibrary/',
                'https://www.ccphistory.org.cn/shds/shhm/content/806e2750-cca8-4590-a0ea-26600d10b891.html'],
}
PHOTO_NOTE = 'Fanlight crop from 上海圣母大堂(主体).jpg, Forgetmyself (2011), image processing by Чръный человек (2017). Photographic crop and adapted church mesh CC BY-SA 3.0, https://creativecommons.org/licenses/by-sa/3.0/. OSM plan © OpenStreetMap contributors, ODbL.'
IMAGERY = 'https://map4.shanghai-map.net/arcgis/rest/services/shyx2026/MapServer'
NAMES = {'church':'新乐路东正教堂 · 圣母大堂', 'garden':'长乐路570弄 · 蒲园', 'library':'合众图书馆旧址 · 上海图书馆家谱馆'}
NOTES = {
  'church': 'Footprint is OSM way 206602289. Five drums and domes, pale arched gables, dark metal cladding and gold finials reconstructed from street photographs. The reported historical overall height is 35 m; individual drum and trim dimensions are estimates. The fanlight is a cropped licensed photograph.',
  'garden': 'All nine OSM building outlines within the mapped Pu Yuan residential boundary are separate. Buff roughcast, turned columns, tiled hips, balcony railings and the polygonal window follow published Pu Yuan photographs. Individual openings, roof ridges, railing patterns and facade heights are architectural approximations.',
  'library': 'Three storeys and an open lightwell follow the library’s 2025 rooftop photograph. The corner projection, red tile roof ridges, pale street elevations and three vertical window bays use the same source. The outer and inner rings were read from the 2026 Shanghai municipal orthophoto. Heights and individual windows are estimated.',
}


def materials(m,kind):
    for name, colour in [('lime','#d8d3cd'),('arch trim','#c8c0b6'),('pale stucco','#c5b291'),
                         ('stone','#a69883'),('base','#9e9b91'),('library wall','#cecdc4'),
                         ('reveal','#857d72'),('sash','#49473f'),('glass','#696f6b'),
                         ('iron','#414340'),('roof trim','#915648'),('soffit','#b0a294'),
                         ('dome','#475359'),('cornice','#bcb5a7'),('finial','#bd9651')]:
        m.material(name,colour, metal=.32 if name in ('dome','finial') else 0, rough=.44 if name in ('dome','glass') else .86)
    for mat in m.materials.values():
        mat.pop('extras',None)
    # Actual roughcast reads as an almost uniform wall at road distance. Retain a
    # two-level fine grain; masonry joints should appear only on brick/tile surfaces.
    size=96
    rng=np.random.default_rng(405)
    for mat,base in [('buff roughcast',(204,189,161)),('warm limewash',(218,213,203))]:
        if mat != {'church':'warm limewash','garden':'buff roughcast'}.get(kind):continue
        n=rng.normal(0,2,(size,size,1))
        m.material(mat,texture=png(Image.fromarray(np.uint8(np.clip(n+base,0,255)))),rough=.96)
    if kind=='church':return
    w,h=128,128
    row,col=np.indices((h,w));phase=col%16/16
    shade=8*np.cos(phase*2*math.pi)+np.where(row%32<3,-18,0)+np.where(col%16<=1,-9,0)
    pix=np.clip(np.asarray([160,96,68])+shade[:,:,None],0,255).astype(np.uint8)
    m.material('tiled slopes',texture=png(Image.fromarray(pix)),rough=.9)


def tiled_face(m, vertices):
    # The same physical tile repeats on all pitches. UVs follow the eave and the fall.
    a,b,*rest=np.asarray(vertices,dtype=float)
    tang=b-a
    tang/=np.linalg.norm(tang)
    normal=np.cross(tang,rest[0]-a)
    across=np.cross(normal/np.linalg.norm(normal),tang)
    uv=[(np.dot(p-a,tang)/1.5,np.dot(p-a,across)/1.55) for p in vertices]
    if len(vertices)==4:m.quad('tiled slopes',*vertices,uv)
    else:m.triangle('tiled slopes',*vertices,uv)


def textured_walls(m,ring,top,material):
    for f in faces(ring):
        f.face(m,material,0,f.length,0,top,uv=[(0,top/3),(f.length/3,top/3),(f.length/3,0),(0,0)])


def profile(m,xy,radius,levels,mat,n):
    for (a,y),(b,t) in zip(levels,levels[1:]):
        m.walls(mat,circle(*xy,radius*a,n),y,t,circle(*xy,max(.008,radius*b),n))


def drum(m, pos, base, radius, height, count, walls):
    crown=base+height*.52
    round_post(m,'lime',*pos,base,crown,radius,n=48)
    add_wall(walls,circle(*pos,radius,24),base,crown)
    round_post(m,'arch trim',*pos,crown-.52,crown-.32,radius*1.025,n=48)
    round_post(m,'finial',*pos,crown-.09,crown+.05,radius*1.035,n=48)
    # The narrow arched drum lights sit within tall blind arches. The main dome
    # rises in a pointed bulb with a slight overhang at its base.
    for i in range(count):
        ang=2*math.pi*i/count
        axis=np.array([math.cos(ang),math.sin(ang)])
        tangent=np.array([axis[1],-axis[0]])
        length=radius*.81;mid=np.array(pos)+axis*radius
        f=Elevation(mid-tangent*length/2,mid+tangent*length/2)
        x=f.length/2
        fanlight(m,f,'glass','arch trim','sash',x,length*.30,base+.5,crown-height*.185,height*.044,.04)
        arch(m,f,'arch trim',x,crown-height*.175,length*.46,.18,.02,.17,rise=height*.119,pieces=12)
    span=height*.48
    levels=[(1,0),(1.055,.10),(1.065,.22),(1.025,.39),(.9,.56),(.69,.70),(.43,.82),(.22,.91),(.095,.966),(.045,.987)]
    profile(m,pos,radius,[(r,crown+y*span) for r,y in levels],'dome',48)
    top=base+height
    profile(m,pos,radius,[(.04,top-.28),(.084,top-.16),(.09,top-.045),(.06,top+.08),(.01,top+.16)],'finial',16)
    # The solid footprint tapers as the head rises, preserving its rooftop outline.
    add_wall(walls,circle(*pos,radius,24),crown,crown+span*.45)
    add_wall(walls,circle(*pos,radius*.65,20),crown+span*.45,top)


def church(m,walls):
    ring=PLAN['church']['outline']
    nw,sw,se,ne=map(np.array,ring)
    def at(u,v):return nw+(ne-nw)*u+(sw-nw)*v
    def rect(l,r,b,t):return [tuple(at(u,v)) for u,v in ((l,b),(l,t),(r,t),(r,b))]
    textured_walls(m,ring,10.0,'warm limewash')
    m.cap('roof trim',ring,10.0)
    add_wall(walls,ring,0,10)
    belt(m,ring,'arch trim',.3,.24,.12)
    belt(m,ring,'arch trim',8.9,.34,.16)
    m.material('photographed fanlight',texture=(SURVEY/'changle-church-fanlight.jpg').read_bytes(),rough=.86)
    # A shallow single barrel gable projects above each facade. Fan-shaped and
    # narrow lower windows are separated by pilasters and returns to the drum.
    for f in faces(ring):
        mid=f.length/2;radius=f.length*.24
        width=radius*1.78
        for i in range(20):
            a=math.pi*i/20;b=math.pi*(i+1)/20
            pa,pb=f.point(mid+radius*math.cos(a),10+3.3*math.sin(a),.055),f.point(mid+radius*math.cos(b),10+3.3*math.sin(b),.055)
            m.triangle('lime',f.point(mid,10,.055),pa,pb)
            innera=f.point(mid+radius*math.cos(a),10+3.3*math.sin(a),-3.5)
            innerb=f.point(mid+radius*math.cos(b),10+3.3*math.sin(b),-3.5)
            m.quad('roof trim',pa,pb,innerb,innera)
        arch(m,f,'arch trim',mid,9.96,radius,.23,.045,.35,rise=3.32,pieces=24)
        belt_low=4.7
        half=width*.30; spring=belt_low+width*.245; rise=width*.288
        f.face(m,'photographed fanlight',mid-half,mid+half,belt_low,spring,.08,
               uv=[(.038,.935),(.957,.935),(.957,.55),(.038,.55)])
        for i in range(18):
            a,b=math.pi*i/18,math.pi*(i+1)/18
            m.triangle('photographed fanlight',f.point(mid,spring,.08),
                f.point(mid+half*math.cos(a),spring+rise*math.sin(a),.08),
                f.point(mid+half*math.cos(b),spring+rise*math.sin(b),.08),
                uv=[(.498,.55),(.498+.46*math.cos(a),.55-.48*math.sin(a)),
                    (.498+.46*math.cos(b),.55-.48*math.sin(b))])
        arch(m,f,'arch trim',mid,spring,half,.15,.075,.21,rise=rise,pieces=18)
        for i in (-1,0,1):
            fanlight(m,f,'glass','arch trim','sash',mid+i*1.72,.95,.85,3.8,.50,.08)
        for sign in (-1,1):
            s=mid+sign*(f.length*.37)
            fanlight(m,f,'glass','arch trim','sash',s,1.4,2.1,6.45,.80,.08)
            f.trim(m,'arch trim',mid+sign*radius-.16,mid+sign*radius+.16,.75,10,0,.18)
    for l,r,b,t,h in [(.24,.76,.05,.95,13.0),(.03,.97,.25,.75,13.45),(.23,.77,.22,.78,16.05)]:
        m.prism('lime',rect(l,r,b,t),9.9,h)
        m.cap('roof trim',rect(l,r,b,t),h+.018)
    drum(m,at(.50,.50),15.8,6.2,19.04,14,walls)
    for u in (.155,.845):
        for v in (.17,.83):drum(m,at(u,v),9.95,3.0,12.6,10,walls)

def sashes(m,f,s,w,lo,hi):
    f.trim(m,'reveal',s-w*.54,s+w*.54,lo-.10,hi+.11,0,.073)
    pane(m,f,'glass',s,w,lo,hi,.085,frame='sash')
    f.trim(m,'stone',s-w*.57,s+w*.57,lo-.10,lo+.02,.03,.20)


def hip(m,ring,eave,rise):
    """Intersect four physical roof slopes with the recorded villa footprint."""
    from shapely.ops import triangulate
    poly=Polygon(ring)
    coords=np.array(poly.minimum_rotated_rectangle.exterior.coords[:4])
    c=coords.mean(axis=0)
    vectors=[coords[1]-coords[0],coords[2]-coords[1]]
    long,short=sorted(vectors,key=np.linalg.norm,reverse=True)
    a,b=np.linalg.norm(long)/2,np.linalg.norm(short)/2
    u,v=long/(2*a),short/(2*b)
    ridge=max(.12,a-b)
    def p(x,z):return tuple(c+u*x+v*z)
    strips=[((-a,-b),(a,-b),(ridge,0),(-ridge,0)),
            ((a,-b),(a,b),(ridge,0)),((a,b),(-a,b),(-ridge,0),(ridge,0)),
            ((-a,b),(-a,-b),(-ridge,0))]
    def point(x,z):
        d=np.array([x,z])-c
        h=min((a-abs(np.dot(d,u)))/b,1-abs(np.dot(d,v))/b)
        return (x,eave+rise*max(0,h),z)
    for strip in strips:
        clipped=poly.intersection(Polygon([p(x,z) for x,z in strip]))
        for tri in triangulate(clipped):
            if clipped.covers(tri.representative_point()) and tri.area>.001:
                tiled_face(m,[point(x,z) for x,z in tri.exterior.coords[:3]])
    rod(m,'roof trim',point(*p(-ridge,0)),point(*p(ridge,0)),.20)


def garden(m,walls):
    for house in PLAN['garden']:
        ring=house['outline'];eave=7.0
        textured_walls(m,ring,eave,'buff roughcast')
        add_wall(walls,ring,0,eave)
        hip(m,ring,eave,2.65)
        belt(m,ring,'soffit',eave-.15,.17,.18)
        for f in faces(ring):
            if f.length<2.6:continue
            n=max(1,round(f.length/3.65))
            for i in range(n):
                s=(i+.5)*f.length/n
                for y in [1.15,4.55]:sashes(m,f,s,min(1.45,f.length/n*.59),y,y+1.78)
        # The garden-facing elevation has a projecting balcony on shaped posts.
        # Place it on a full south-facing frontage, not a side return of a wing.
        f=max(faces(ring),key=lambda e:e.length*e.dx)
        if f.dx<=0:continue
        mid=f.length/2;span=min(4.1,f.length*.54);lo,hi=mid-span/2,mid+span/2
        f.trim(m,'stone',lo,hi,3.68,3.90,-.05,1.0)
        mids=[f.point(y,3.9,.92) for y in (lo+.12,hi-.12)]
        rod(m,'iron',f.point(lo,4.83,.92),f.point(hi,4.83,.92),.07)
        for y in np.linspace(lo+.10,hi-.10,max(4,int(span/.26))):
            rod(m,'iron',f.point(y,3.92,.92),f.point(y,4.80,.92),.035)
        for x,_,z in mids:
            round_post(m,'stone',x,z,.16,3.7,.15,n=10)
            for turn in range(28):
                a=2*math.pi*turn/7;b=2*math.pi*(turn+1)/7
                rod(m,'pale stucco',(x+.14*math.cos(a),.3+turn*.115,z+.14*math.sin(a)),
                    (x+.14*math.cos(b),.3+(turn+1)*.115,z+.14*math.sin(b)),.073)
        # Octagonal glazing on the documented compound. Use on a single
        # street-end villa rather than assigning the documented detail to all nine.
        if house['id']==1199389572:
            end=min((e for e in faces(ring) if e.length>5),key=lambda e:e.dx)
            x=end.length*.5
            border=[end.point(x+.8*math.cos(i*math.pi/4+.39),6.02+.8*math.sin(i*math.pi/4+.39),.12) for i in range(8)]
            for i in range(8):
                m.triangle('glass',end.point(x,6.02,.12),border[i],border[(i+1)%8])
                rod(m,'arch trim',border[i],border[(i+1)%8],.13)


def library(m,walls):
    floor=PLAN['library'];outer=floor['outline'];inside=floor['court']
    height=11.3
    m.walls('library wall',outer,0,height)
    m.walls('library wall',inside[::-1],0,height)
    add_wall(walls,outer,0,height,[inside])
    # The recording taken by Shanghai Library after conservation shows a lightwell
    # open to the sky, a three-bay corner projection and hipped red-tile wings.
    # Partition each wing along its ridge; the corner has its own small hipped roof.
    nw,sw,se,corner,angled,ne=map(np.array,outer)
    iw,isw,ise,ine=map(np.array,inside)
    east=se+.54*(angled-se)
    main=[nw,sw,se,east,ne];inner=[iw,isw,ise,ine,ine]
    for i in range(5):
        j=(i+1)%5;a,b=main[i],main[j];u,v=inner[i],inner[j]
        q=a*.57+u*.43;r=b*.57+v*.43
        def pts(points,heights):return [(p[0],h,p[1]) for p,h in zip(points,heights)]
        tiled_face(m,pts([a,b,r,q],[height,height,height+2.85,height+2.85]))
        if np.linalg.norm(u-v)>.1:tiled_face(m,pts([q,r,v,u],[height+2.85,height+2.85,height,height]))
        else:tiled_face(m,pts([q,r,u],[height+2.85,height+2.85,height]))
    hip(m,[tuple(p) for p in (se,corner,angled,east+.15*(nw-east))],height+.02,1.55)
    for j,f in enumerate(faces(outer)):
        n=3 if j==2 else max(1,int(f.length/3.45))
        for i in range(n):
            s=(i+.5)*f.length/n
            for k in range(3):
                y=.83+k*3.36
                sashes(m,f,s,min(1.63,f.length/n*.64),y,y+2.20)
        f.trim(m,'base',0,f.length,.05,.58,0,.12)
        f.trim(m,'cornice',0,f.length,height-.25,height-.10,0,.19)
    for f in faces(inside[::-1]):
        for i in range(max(1,int(f.length/3.1))):
            x=(i+.5)*f.length/max(1,int(f.length/3.1))
            for k in range(3):pane(m,f,'glass',x,1.04,1+k*3.35,3+k*3.35,.06,'sash')


def main():
    OUT.mkdir(exist_ok=True,parents=True)
    entries=[]
    for key,rows,build in [('church',[PLAN['church']],church),('garden',PLAN['garden'],garden),('library',[PLAN['library']],library)]:
        rings=[row['outline'] for row in rows]
        points=np.concatenate(rings)
        xmin,zmin=points.min(axis=0);xmax,zmax=points.max(axis=0)
        origin=[round((xmin+xmax)/2,3),round((zmin+zmax)/2,3)]
        site={'id':'hengfu-changle-'+key,'name':NAMES[key],'origin':origin,'district':'上海 · 衡复历史文化风貌区'}
        m=StreetMesh(site);materials(m,key);walls=[];build(m,walls)
        # Only emit the materials used by this particular building.
        m.materials={name:mat for name,mat in m.materials.items() if any(matname==name for matname,_ in m.batches)}
        path=OUT/f'changle-{key}.glb'
        pack=shutil.which('gltfpack')
        if not pack:raise RuntimeError('Install meshoptimizer gltfpack 1.3 on PATH')
        with tempfile.TemporaryDirectory() as temp:
            raw=Path(temp)/path.name
            m.write(raw)
            subprocess.run([pack,'-i',str(raw),'-o',str(path),'-cc','-kn','-km','-ke','-vp','16','-vt','14','-vn','12'],check=True)
        ids=[row['id'] for row in rows if 'id' in row]
        entries.append({'id':'hengfu-changle-'+key,'name':NAMES[key],'kind':'hengfu-landmark','role':'building',
          'url':'assets/streets/hengfu/'+path.name,'revision':hashlib.sha256(path.read_bytes()).hexdigest()[:12],
          'district':site['district'],'center':origin,'position':[origin[0],0,origin[1]],
          'bounds':[round(n,2) for n in [xmin-.9,zmin-.9,xmax+.9,zmax+.9]],'radius':700,
          'replaceIds':ids,'walls':walls,'credit':'assets/streets/hengfu/changle-sources.json'})
    (OUT/'changle-entries.json').write_text(json.dumps(entries,ensure_ascii=False,separators=(',',':'))+'\n')
    (OUT/'changle-sources.json').write_text(json.dumps({'referenceImagery':IMAGERY,
      'mapSources':'OSM © OpenStreetMap contributors, https://www.openstreetmap.org/copyright. Shanghai OSM PBF 2026-11-29.',
      'churchImageRights':PHOTO_NOTE,'buildings':{k:{'name':NAMES[k],'notes':NOTES[k],'references':EVIDENCE[k]} for k in NAMES}},
      ensure_ascii=False,indent=2)+'\n')


if __name__=='__main__':
    main()
