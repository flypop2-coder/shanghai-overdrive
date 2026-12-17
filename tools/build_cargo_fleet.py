"""Adapt Vinish's CC BY 4.0 vessel meshes for the Huangpu.

Use Blender 4+ in background with gltfpack 1.3 on PATH:
blender -b -P tools/build_cargo_fleet.py -- INPUT_DIRECTORY OUTPUT_DIRECTORY
Run build_cargo_liveries.py on the input directory first. Source URLs and hashes
are in cargo-sources.json.
Input units and output units are metres. Surface is Y=0 and bow is +Z in glTF.
"""
import json
import math
import shutil
import struct
import subprocess
import sys
import tempfile
from collections import defaultdict
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

SOURCE, OUTPUT = (Path(p).resolve() for p in sys.argv[sys.argv.index('--') + 1:])
NAMES = ['bulk', 'container', 'pusher', 'cement']
CREDIT = 'Adapted from vessel models by Vinish (https://vinish.dev/free-3d-models/), CC BY 4.0. Shanghai hull layouts, hatches, deckhouses and cargo by Shanghai Overdrive.'


def colour(hexcode):
    rgb = [int(hexcode[i:i+2],16)/255 for i in (0,2,4)]
    return [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in rgb]


def material(name, paint, metal=.15, rough=.65, glow=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes.get('Principled BSDF')
    rgb = colour(paint)
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    if glow:
        shader.inputs['Emission Color'].default_value = (*rgb, 1)
        shader.inputs['Emission Strength'].default_value = 1
    return m


def apply_hull_finish(data, kind, length, center):
    original = {'container':'Paint_Navy','bulk':'Paint_Green','cement':'Paint_Green','pusher':'Paint_Black'}[kind]
    chosen = {i for i,m in enumerate(data.materials) if m and m.name.split('.')[0]==original}
    faces = [f for f in data.polygons if f.material_index in chosen and abs(f.normal.x)>.38]
    if not faces:
        return
    name = kind+' hull plating'
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat=material(name,'ffffff',metal=.24,rough=.74)
        tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image=bpy.data.images.load(str(SOURCE/(kind+'-hull.jpg')))
        tex.image.pack()
        mat.node_tree.links.new(tex.outputs['Color'],mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    index=len(data.materials); data.materials.append(mat)
    uv=data.uv_layers.active or data.uv_layers.new(name='UVMap')
    for face in faces:
        direction=1 if face.normal.x<0 else -1
        face.material_index=index
        for loop in face.loop_indices:
            v=data.vertices[data.loops[loop].vertex_index].co
            uv.data[loop].uv=(.5+direction*(-v.y-center)/length, (v.z+1.07)/3.72)


def batch_paint():
    # Static opaque paints share a vertex-colour draw. Keep glass, textures and
    # self-lit lamps in distinct PBR groups, including the hopper gravel normal map.
    paint=material('Batch painted steel','ffffff',metal=.20,rough=.71)
    a=paint.node_tree.nodes.new('ShaderNodeVertexColor');a.layer_name='Paint'
    paint.node_tree.links.new(a.outputs['Color'],paint.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    materials={}
    for obj in bpy.context.scene.objects:
        if obj.type!='MESH':continue
        mesh=obj.data
        for idx,m in enumerate(mesh.materials):
            if not m or not m.use_nodes or any(x in m.name.lower() for x in ('glass','glazing','bronze','lamp','nav ','rubber','rope','trim','equipment')):
                continue
            bs=m.node_tree.nodes.get('Principled BSDF')
            if not bs or bs.inputs['Base Color'].is_linked or any(n.type=='TEX_IMAGE' for n in m.node_tree.nodes):
                continue
            materials[idx]=tuple(bs.inputs['Base Color'].default_value)
        if not materials:continue
        attr=mesh.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='CORNER')
        mesh.color_attributes.active_color=attr
        slot=len(mesh.materials)
        mesh.materials.append(paint)
        for f in mesh.polygons:
            rgba=materials.get(f.material_index)
            if rgba is not None:
                for j in f.loop_indices:attr.data[j].color=rgba
                f.material_index=slot
        materials.clear()


def fit_source(source, scale, shift, deck_limit=None, livery=None, tanks_only=False):
    """Keep original hull framing, deck equipment, texture UVs and underwater gear.

    Remove ocean-going accommodation, cranes and boxes before fitting the new
    inland deck. Transforms are baked after import so propeller and rudder keep
    the same frame as their hull.
    """
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(SOURCE/(source+'.glb')), import_pack_images=True)
    imported = list(set(bpy.data.objects)-before)
    transforms = {o:o.matrix_world.copy() for o in imported}
    for o in imported:
        if o.animation_data:
            o.animation_data_clear()
        if o.type != 'MESH':
            bpy.data.objects.remove(o,do_unlink=True)
            continue
        data = o.data
        matrix = transforms[o]
        o.parent = None
        o.matrix_world.identity()
        o.matrix_world = matrix.Identity(4)
        data.transform(matrix)
        if deck_limit is not None or tanks_only:
            bm = bmesh.new()
            bm.from_mesh(data)
            cut = []
            for face in bm.faces:
                name = data.materials[face.material_index].name
                height = max(v.co.z for v in face.verts)
                if tanks_only:
                    # Keep both sealed chambers, saddles and the enclosed powder
                    # piping; the receiving vessel supplies its hull and propulsion.
                    if (min(v.co.z for v in face.verts)<3.79 or
                            max(abs(v.co.y) for v in face.verts)>27.5):
                        cut.append(face)
                    continue
                if (name.startswith(('Box_', 'Lamp_', 'Glass_', 'Paint_Yellow', 'Paint_Blue', 'Paint_Orange'))
                        or height > deck_limit and not name.startswith(('Antifouling','Paint_Navy','Paint_Green'))):
                    cut.append(face)
            bmesh.ops.delete(bm,geom=cut,context='FACES')
            bm.to_mesh(data)
            bm.free()
            if not len(data.polygons):
                bpy.data.objects.remove(o,do_unlink=True)
                continue
        for v in data.vertices:
            x,y,z=v.co
            v.co=(x*scale[0]+shift[0], y*scale[1]-shift[1], z*scale[2]+shift[2])
        data.update()
        if livery:
            apply_hull_finish(data,*livery)


class Deck:
    def __init__(self):
        self.geo = defaultdict(lambda: ([], []))
        self.m = {}
        for name, rgb, metal, rough in [
            ('hull green','42564d',.28,.76), ('painted steel','667976',.29,.70),
            ('deck teal','475c56',.26,.78), ('deck oxide','865c49',.26,.77),
            ('bridge ivory','d8d6c8',.17,.55), ('funnel ochre','ce8b45',.18,.62),
            ('trim','bac3b8',.45,.52), ('frame','33494a',.35,.55),
            ('glazing','46666d',.32,.29), ('equipment','323b3a',.45,.62),
            ('rope','7d7457',.02,.88), ('hatch cover','787b70',.36,.72),
            ('hatch oxidized','857968',.33,.76), ('rescue','ce5c31',.07,.58),
        ]:
            self.m[name]=material(name,rgb,metal,rough)
        for name,rgb in [('nav port','ff3d26'),('nav starboard','35cf8a'),('mast lamp','fff1cb'),('service lamp','bc9967')]:
            self.m[name]=material(name,rgb,rough=.32,glow=True)

    def solid(self,mat,vertices,faces):
        pts,ids=self.geo[mat]
        offset=len(pts)
        pts.extend((x,-s,h) for x,s,h in vertices)
        ids.extend(tuple(offset+i for i in reversed(face)) for face in faces)

    def prism(self,mat,ring,low,high):
        n=len(ring)
        verts=[(x,s,h) for h in (low,high) for x,s in ring]
        faces=[list(range(n-1,-1,-1)),list(range(n,n*2))]
        faces+= [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        self.solid(mat,verts,faces)

    def box(self,mat,x,s,h,w,l,d,corner=0):
        a,b=w/2,l/2
        if corner:
            k=min(corner,a*.8,b*.8)
            ring=[(-a+k,-b),(a-k,-b),(a,-b+k),(a,b-k),(a-k,b),(-a+k,b),(-a,b-k),(-a,-b+k)]
        else:
            ring=[(-a,-b),(a,-b),(a,b),(-a,b)]
        self.prism(mat,[(x+u,s+v) for u,v in ring],h-d/2,h+d/2)

    def rod(self,mat,start,end,r,n=8):
        a,b=Vector(start),Vector(end);t=(b-a).normalized()
        u=t.cross(Vector((0,0,1)) if abs(t.z)<.85 else Vector((1,0,0))).normalized()
        v=t.cross(u)
        verts=[p+r*(math.cos(i*math.tau/n)*u+math.sin(i*math.tau/n)*v) for p in (a,b) for i in range(n)]
        faces=[list(range(n-1,-1,-1)),list(range(n,n*2))]
        faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        self.solid(mat,verts,faces)

    def rail(self,points,height=.92):
        for p,q in zip(points,points[1:]):
            length=math.dist(p,q)
            count=max(1,math.ceil(length/2.3))
            for i in range(count):
                x,s,h=(p[k]+(q[k]-p[k])*i/count for k in range(3))
                self.rod('trim',(x,s,h),(x,s,h+height),.035,6)
            for extra in (.43,height):
                self.rod('trim',(p[0],p[1],p[2]+extra),(q[0],q[1],q[2]+extra),.037,6)
        x,s,h=points[-1]
        self.rod('trim',(x,s,h),(x,s,h+height),.035,6)

    def flush(self):
        for name,(vertices,faces) in self.geo.items():
            mesh=bpy.data.meshes.new(name)
            mesh.from_pydata(vertices,[],faces);mesh.update()
            o=bpy.data.objects.new(name,mesh)
            bpy.context.collection.objects.link(o)
            mesh.materials.append(self.m[name])


def deckhouse(d,s,deck,raised):
    w=7.1; length=7.1
    roof=deck+2.45
    d.box('bridge ivory',0,s,(deck+roof)/2,w,length,roof-deck,.36)
    d.box('service lamp',1.9,s-3.57,deck+1.61,1.03,.05,.57)
    d.box('frame',1.9,s-3.61,deck+1.61,.07,.04,.59)
    for side in (-1,1):
        for j in (-2.35,-.7,.95):
            x=side*(w/2+.02)
            d.box('frame',x,s+j,deck+1.52,.07,.99,.83)
            d.box('glazing',x+side*.045,s+j,deck+1.53,.03,.84,.68)
        d.box('painted steel',side*(w/2+.04),s+2.4,deck+1.02,.08,1.02,1.90)
        d.box('glazing',side*(w/2+.09),s+2.4,deck+1.64,.025,.67,.51)
    d.box('deck teal',0,s,roof,w+.54,length+.43,.17,.44)
    top=roof
    if raised:
        d.box('painted steel',0,s+.3,roof+1.02,4.55,4.4,2.05,.24)
        for side in (-1,1):
            d.box('bridge ivory',side*1.58,s-1.93,roof+1.16,.64,.1,1.36)
        top+=2.05
    pilothouse_s=s+.70
    d.box('deck teal',0,pilothouse_s,top+.12,8.05,4.70,.22,.70)
    d.box('bridge ivory',0,pilothouse_s,top+1.10,6.65,4.08,2.08,.66)
    for j in range(5):
        d.box('frame',(j-2)*1.01,pilothouse_s+2.06,top+1.39,.98,.07,.99)
        d.box('glazing',(j-2)*1.01,pilothouse_s+2.10,top+1.40,.88,.035,.87)
    for side in (-1,1):
        for k in (-.80,.39,1.13):
            width=.62 if k==1.13 else .96
            d.box('glazing',side*3.34,pilothouse_s+k,top+1.42,.04,width,.87)
        d.rail([(side*3.97,pilothouse_s-1.39,top+.21),(side*3.97,pilothouse_s+1.38,top+.21)])
        d.rod('nav port' if side>0 else 'nav starboard',(side*3.91,pilothouse_s+.9,top+1.08),(side*3.91,pilothouse_s+.9,top+1.28),.10)
        for h in (.55,1.1,1.65):
            d.rod('trim',(side*3.61,s-2.85,deck+h),(side*3.64,s-2.28,deck+h),.038)
    h=top+2.25
    d.box('deck teal',0,pilothouse_s,h,7.08,4.45,.20,.62)
    d.rod('trim',(0,pilothouse_s,h),(0,pilothouse_s,h+1.85),.09)
    d.box('trim',0,pilothouse_s,h+1.45,2.05,.16,.14)
    d.rod('mast lamp',(0,pilothouse_s,h+1.80),(0,pilothouse_s,h+1.99),.095)
    for x in (-1.9,1.9):
        d.rod('equipment',(x,s-2.68,roof+.05),(x,s-2.8,roof+2.90),.21)
        d.rod('funnel ochre',(x,s-2.7,roof+.35),(x,s-2.78,roof+2.1),.23)
    for side in (-1,1):
        # Life rings with four retroreflective bands.
        x=side*3.62
        for i in range(16):
            p,q=i*math.tau/16,(i+1)*math.tau/16
            d.rod('bridge ivory' if i%4==0 else 'rescue',
                  (x,s-2.83+.31*math.cos(p),deck+1.42+.31*math.sin(p)),
                  (x,s-2.83+.31*math.cos(q),deck+1.42+.31*math.sin(q)),.065,6)


def containers(d,deck):
    # Full-sized ISO 20-foot dry boxes; three abreast with a free side passage.
    tones=['934b3a','697e84','a39d86','446665','9d724f','73836a','504c4e']
    for i,hexcode in enumerate(tones):
        d.m['box '+str(i)]=material('box '+str(i),hexcode,.21,.72)
    loads=((2,2,1),(1,2,2),(2,2,2),(2,1,1),(1,2,1),(1,1,2),(1,1,1))
    for bay,row in enumerate(loads):
        for lane,stack in enumerate(row):
            x=(lane-1)*2.57;s=-14.15+bay*6.19
            for level in range(stack):
                base=deck+level*2.60
                mat='box '+str((bay*5+lane*3+level*2)%len(tones))
                d.box(mat,x,s,base+1.294,2.438,6.058,2.589,.042)
                for side in (-1,1):
                    other=lane+side
                    if 0<=other<3 and row[other]>level:continue
                    xi=x+side*1.219
                    for k in range(19):
                        d.box(mat,xi,s-2.75+k*.307,base+1.3,.058,.108,2.30)
                    for k in (0,1):
                        d.box('frame',xi,s-2.97+5.94*k,base+1.29,.085,.09,2.56)
                # A visible door end has gasket, twin leaves, locking bars and cams.
                if bay==6 or loads[bay+1][lane]<=level:
                    end=s+3.037
                    d.box('frame',x,end,base+1.29,.040,.040,2.47)
                    for v in (-.95,-.28,.28,.95):
                        d.rod('trim',(x+v,end+.025,base+.12),(x+v,end+.025,base+2.47),.023,5)
                        d.box('equipment',x+v,end+.039,base+.91,.19,.05,.06)


def hatches(d,deck):
    # Five raised, cambered steel folding hatch covers with coaming and dogs.
    half=4.13
    for j in range(5):
        s=-11.4+j*7.26; length=6.99
        d.box('equipment',0,s,deck+.32,8.53,length+.20,.57,.15)
        for side in (-1,1):
            mat='hatch oxidized' if (j+side)%3==0 else 'hatch cover'
            outline=[(0,s-length/2,deck+.87),(side*half,s-length/2,deck+.61),
                     (side*half,s+length/2,deck+.61),(0,s+length/2,deck+.87)]
            # Triangulated roof skin and raised transverse stiffeners.
            ring=[outline[i] for i in ([0,1,2,3] if side>0 else [0,3,2,1])]
            d.solid(mat,ring,[(0,1,2,3)])
            for k in range(6):
                sk=s-length*.45+k*length*.18
                d.rod(mat,(0,sk,deck+.90),(side*half,sk,deck+.64),.068,6)
            for offset in (-2.2,0,2.2):
                d.box('frame',side*(half+.04),s+offset,deck+.43,.13,.22,.26)


def make_ship(kind):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    d=Deck()
    if kind=='pusher':
        # Keep the native 60 × 11 metre hopper and its original gravel mesh.
        # The 25 m tug bears against the stern through twin pushing knees.
        fit_source('hopper-barge',(1,1,1),(0,12.45,-2.6),livery=('pusher',60,12.45))
        fit_source('harbour-tug',(.84,.84,.88),(0,-29.97,-2.46))
        for side in (-1,1):
            x=side*2.12
            d.box('painted steel',x,-17.95,.95,.40,1.31,2.73,.13)
            d.box('equipment',x,-17.38,1.0,.46,.20,2.52,.07)
            d.rod('rope',(x*1.74,-20.55,.83),(side*4.7,-15.70,1.58),.060,7)
            d.rod('rope',(side*4.7,-15.70,1.58),(x*.79,-19.69,1.05),.055,7)
    elif kind=='container':
        # Preserve the feeder hull and underwater fittings; fit correct-scale
        # cargo and replace the tall sea bridge with a raised inland wheelhouse.
        fit_source('container-ship',(10.6/15.,65/91.6,.46),(0,0,-2.4),10.92,livery=(kind,65,0))
        deck=1.73
        deckhouse(d,-22.6,deck,True)
        containers(d,deck+.11)
        for side in (-1,1):
            d.rail([(side*4.97,-17.6,deck),(side*4.97,21.0,deck)],.76)
    elif kind=='cement':
        fit_source('general-cargo-ship',(11.2/17.,68/110.3,.42),(0,0,-2.7),11.0,livery=(kind,68,0))
        fit_source('tank-barge',(.89,.86,.78),(0,2.3,-1.68),tanks_only=True)
        deckhouse(d,-25.40,1.23,True)
        # Fill and inspection access along the tank shoulders, as on enclosed
        # Shanghai river powder carriers. Air transfer gear is forward of the house.
        for s in (-8.5, 12.2):
            d.box('trim',-1.60,s,6.69,.59,13.25,.09)
            d.rail([(-1.89,s-6.5,6.73),(-1.89,s+6.5,6.73)],.73)
            for k in (-5.,0.,5.):
                d.rod('painted steel',(-1.36,s+k,5.95),(-1.84,s+k,6.68),.075)
        for z in (-15,-4,8,19):
            for side in (-1,1):
                d.box('hatch cover',side*2.21,z,1.24,1.95,1.2,.32)

        for side in (-1,1):
            d.rail([(side*5.08,-18.0,1.3),(side*5.08,23.0,1.3)],.79)
            d.rod('painted steel',(side*4.70,-15.6,1.64),(side*4.70,21,1.64),.18)
        d.box('painted steel',0,-18.7,2.4,4.4,2.6,2.1,.32)
        for k in range(10):
            d.box('frame',(k-4.5)*.33,-17.35,2.44,.19,.08,.96)
    else:
        fit_source('general-cargo-ship',(10.8/17.0,64/110.3,.42),(0,0,-2.8),11.0,livery=(kind,64,0))
        deck=1.00
        deckhouse(d,-21.83,deck,False)
        hatches(d,deck+.12)
        for side in (-1,1):
            d.rail([(side*4.87,-16,deck),(side*4.87,18,deck)],.74)
            d.rod('trim',(side*4.26,18.6,deck+.3),(side*4.26,26.0,deck+1.2),.065,7)
    d.flush()
    batch_paint()
    bpy.ops.export_scene.gltf(filepath=str(tmp/(kind+'.glb')),export_format='GLB',
        export_yup=True,export_animations=False,export_cameras=False,export_lights=False,
        export_extras=False,export_texcoords=True)
    target=OUTPUT/('cargo-'+kind+'.glb')
    subprocess.run([packer,'-i',str(tmp/(kind+'.glb')),'-o',str(target),'-cc'],check=True)
    # Geometry packing drops non-render metadata. Put the author's credit in
    # each distributed file as well as in the adjacent human-readable ledger.
    raw=target.read_bytes()
    n=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+n])
    doc['asset']['copyright']=CREDIT
    head=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
    head+=b' '*(-len(head)%4)
    body=struct.pack('<I4s',len(head),b'JSON')+head+raw[20+n:]
    target.write_bytes(struct.pack('<4sII',b'glTF',2,12+len(body))+body)


packer=shutil.which('gltfpack')
if not packer:raise RuntimeError('gltfpack must be on PATH')
OUTPUT.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as directory:
    tmp=Path(directory)
    for key in NAMES:
        make_ship(key)
