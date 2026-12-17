"""Street-scale geometry for the dormitory and showroom at the STA north gate."""
import json
import math
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient

from bund_palace_hotel_model import Elevation
from yanan_east_models import add_wall, faces, pane, png, rod


def signboard(mesh, edge, material, lines, s, depth, y, width, height):
    candidates = ['/System/Library/Fonts/STHeiti Medium.ttc',
                  '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc']
    fontpath = next((path for path in candidates if Path(path).exists()), None)
    if not fontpath:
        raise RuntimeError('Install STHeiti or Noto Sans CJK.')
    w, h = 512, max(48, int(512*height/width))
    img = Image.new('RGB', (w,h), '#d8d8d1')
    draw = ImageDraw.Draw(img)
    for i,line in enumerate(lines):
        size = round(h/len(lines)*.80)
        font = ImageFont.truetype(fontpath, size)
        while draw.textlength(line,font=font)>w*.96:
            size-=1
            font=ImageFont.truetype(fontpath,size)
        draw.text((w/2,(i+.5)*h/len(lines)),line,font=font,fill='#1a1a17',anchor='mm')
    mesh.material(material,texture=png(img),rough=.59)
    edge.face(mesh,material,s-width/2,s+width/2,y,y+height,depth,uv=[(0,1),(1,1),(1,0),(0,0)])


def display_coupes(mesh, axis, original):
    # Reuse the licensed game vehicle. Only the meshes visible through the
    # showroom windows need to be carried in this static landmark.
    with tempfile.TemporaryDirectory() as td:
        slim = Path(td)/'revuelto.glb'
        subprocess.run([shutil.which('gltfpack'),'-i',str(original),'-o',str(slim),
                        '-si','0.055','-sa','-noq','-km'],check=True)
        raw = slim.read_bytes()
    size=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+size]); binary=memoryview(raw)[28+size:]
    def accessor(i):
        a=doc['accessors'][i]; view=doc['bufferViews'][a['bufferView']]
        typ={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]
        dims={'SCALAR':1,'VEC3':3}[a['type']]
        stride=np.dtype(typ).itemsize
        return np.ndarray((a['count'],dims),dtype=typ,buffer=binary,
                          offset=view.get('byteOffset',0)+a.get('byteOffset',0),
                          strides=(view.get('byteStride',dims*stride),stride))
    # gltfpack has baked the original vehicle transforms into a single mesh.
    if len(doc['nodes'])!=1 or set(doc['nodes'][0])-{'mesh','name'}:
        raise ValueError('Unexpected display-car transform; recheck showroom registration.')
    for s,d,angle,body in [(6.7,6.4,-.66,'Verde exhibit'),(18.7,6.6,.62,'Giallo exhibit')]:
        sn,cs=math.sin(angle),math.cos(angle)
        for primitive in doc['meshes'][0]['primitives']:
            material=doc['materials'][primitive['material']]['name'].lower()
            if 'revuelto verde mantis' in material:finish=body
            elif any(t in material for t in ('metal','alloy','brake_rotor')):finish='brushed aluminium'
            elif 'taillight' in material or 'tail_light' in material:finish='red lens'
            elif 'headlight' in material or material=='light':finish='lighting diffuser'
            elif 'window' in material or 'windshield' in material:finish='coupé glazing'
            elif any(t in material for t in ('steering','upholstery','cluster','inside','engine','mirror_inside')):
                continue
            else:finish='carbon trim'
            points=[axis.point(s+x*cs+z*sn,.14+y,d+z*cs-x*sn)
                    for x,y,z in accessor(primitive['attributes']['POSITION'])]
            for a,b,c in accessor(primitive['indices']).reshape(-1,3):
                mesh.triangle(finish,points[a],points[b],points[c])


def shangxi_tower(mesh,walls,building,original):
    for name,color,metal,rough,emission in [
        ('ivory ceramic','#dfddd3',.04,.72,None),('dusty rose joint','#a98b80',.06,.66,None),
        ('showroom limestone','#d8d8d1',.06,.55,None),('brushed aluminium','#acb3b2',.46,.42,None),
        ('carbon trim','#242628',.12,.45,None),('coupé glazing','#384248',.42,.21,None),
        ('Verde exhibit','#8eaf38',.43,.24,None),('Giallo exhibit','#dba238',.48,.24,None),
        ('red lens','#962823',.18,.24,None),('lighting diffuser','#fff4df',.04,.35,'#c3ae8e'),
        ('salon floor','#898b87',.23,.34,None),('highrise glazing','#606e72',.23,.34,None),
        ('room with curtains','#888a81',.15,.45,None),('warm room','#a99f88',.13,.47,'#64523e'),
        ('tinted shopfront','#c5d8d8',.13,.18,None)]:
        mesh.material(name,color,metal=metal,rough=rough,emissive=emission)
        mesh.materials[name].pop('extras',None)
    glass=mesh.materials['tinted shopfront']; glass['alphaMode']='BLEND'
    glass['pbrMetallicRoughness']['baseColorFactor'][3]=.15

    ring=building['ring']; axis=Elevation(ring[0],ring[2]); span=axis.length
    X=lambda s,d:axis.point(s,0,d)[::2]
    edges=lambda outline:faces(list(orient(Polygon(outline),sign=-1).exterior.coords[:-1]))
    rect=lambda s,t,d,f:[X(s,d),X(t,d),X(t,f),X(s,f)]
    # The street wing extends beyond the surveyed tower's northwest facade.
    # Its west end wraps around the dormitory's separate gate-side entrance.
    drumS,drumD,rad=span-.3,4.7,6.60
    arc=[X(drumS+rad*math.sin(a),drumD+rad*math.cos(a)) for a in np.linspace(0,math.pi,17)]
    podium=[X(-2.6,11.3),*arc,X(span-.3,-4.0),ring[3],ring[4],X(-2.6,-3)]
    roof=building['podiumRoof']
    mesh.prism('salon floor',podium,.025,.13)
    mesh.prism('ivory ceramic',podium,4.30,roof)
    add_wall(walls,podium,0,roof)
    mesh.prism('carbon trim',rect(-2.3,span-.5,-1.4,-2.2),.13,4.30)
    for e in edges(podium):
        # Show glazing continues around the drum beside the campus gate.
        front=abs(e.length-(drumS+2.6))<.01
        curved=abs(e.length-2*rad*math.sin(math.pi/32))<.01
        mat='tinted shopfront' if front or curved else 'showroom limestone'
        e.face(mesh,mat,0,e.length,.15,4.30,.022)
        if front:
            for s in np.linspace(0,e.length,15):e.trim(mesh,'brushed aluminium',s-.046,s+.046,.15,4.31,-.07,.035)
        if curved:
            e.trim(mesh,'brushed aluminium',0,.048,.15,4.31,-.07,.035)
        e.trim(mesh,'showroom limestone',0,e.length,3.76,4.82,-.035,.065)
        for low in (5.20,8.57):
            finish='highrise glazing'
            e.face(mesh,finish,0,e.length,low,low+1.66,.026)
            n=max(1,round(e.length/1.18))
            for s in np.linspace(0,e.length,n+1):
                e.face(mesh,'brushed aluminium',s-.029,s+.029,low,low+1.66,.055)
            e.face(mesh,'dusty rose joint',0,e.length,low+2.07,low+2.14,.035)
    # The separate ring crown stands off the circular bays at the west entrance.
    for i in range(len(arc)-1):
        a,b=arc[i],arc[i+1]
        rod(mesh,'brushed aluminium',(a[0],roof+1.63,a[1]),(b[0],roof+1.63,b[1]),.14,sides=6)
        if i%3==0:
            rod(mesh,'brushed aluminium',(a[0],roof,a[1]),(a[0],roof+1.63,a[1]),.075,sides=6)
            rod(mesh,'brushed aluminium',axis.point(drumS,roof+.18,drumD),
                (a[0],roof+1.63,a[1]),.075,sides=6)
    for s in (-2.40,23.8):
        axis.trim(mesh,'showroom limestone',s,s+.72,.13,3.80,9.98,11.35)
    for depth in (2.5,7.6):
        axis.trim(mesh,'lighting diffuser',-.8,span-3,4.20,4.27,depth,depth+.11)
    # The luminous ceiling is inside the showroom; the dark rear wall gives
    # glazing depth and silhouettes the full-size vehicles after sunset.
    mesh.cap('showroom limestone',podium,4.30)
    signboard(mesh,axis,'上海晶品轰门楣',['上海晶品轰','兰博基尼'],2.7,11.39,3.76,4.35,1.05)
    signboard(mesh,axis,'Lamborghini Shanghai frontage',['LAMBORGHINI SHANGHAI'],span*.61,11.39,3.82,10.35,.95)
    display_coupes(mesh,axis,original)

    # Three storeys in the street podium and fifteen upper dormitory floors.
    # Retain the change of direction in the mapped five-sided tower footprint.
    pitch=building['towerLevelPitch']; floors=building['levels']-building['podiumLevels']; top=roof+floors*pitch
    mesh.prism('ivory ceramic',ring,roof,top);add_wall(walls,ring,roof,top)
    for face_id,e in enumerate(edges(ring)):
        bays=max(2,round(e.length/3.38)); bw=e.length/bays
        for floor in range(floors):
            y=roof+floor*pitch
            for i in range(bays):
                panel='warm room' if (i+3*floor+2*face_id)%15==1 else (
                    'room with curtains' if (i*3+floor+face_id)%8<2 else 'highrise glazing')
                middle=(i+.5)*bw
                pane(mesh,e,panel,middle,bw*.86,y+.81,y+2.52,.024,'brushed aluminium')
                if (i+face_id)%3==1 and floor%4!=0:
                    e.trim(mesh,'pale stone',middle+bw*.12,middle+bw*.39,y+.40,y+.91,.04,.44)
                    e.face(mesh,'basalt',middle+bw*.17,middle+bw*.34,y+.52,y+.78,.445)
            e.trim(mesh,'ivory ceramic',0,e.length,y+.51,y+.74,.0,.26)
            e.face(mesh,'dusty rose joint',0,e.length,y+.25,y+.32,.04)
        e.trim(mesh,'ivory ceramic',0,e.length,top-.05,top+.50,.0,.32)
    mesh.prism('stone gray',rect(span*.29,span*.67,-9,-14.0),top,top+2.62)
    mesh.prism('pale stone',rect(span*.28,span*.68,-8.8,-14.2),top+2.62,top+2.84)
