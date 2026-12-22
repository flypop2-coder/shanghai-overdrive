"""Author driver head morphs with Blender 4.5, keeping the game's skin weights.

blender -b -t 4 --factory-startup -P tools/sculpt_driver_heads.py
blender -b <edited.blend> -P tools/sculpt_driver_heads.py -- --export-only

Edit the last shape key on each head. Do not remesh or reorder vertices.
The original 29x29 fields supply the frontal registration only. Profile
depths below are art direction in mm, not physical measurements of people.
"""
from pathlib import Path
import base64
import json
import struct
import sys
import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'dist/assets'
DEST = ROOT.parent / '车手建模与实机验收'
SCAN = 'cropped-trousers'
NAMES = dict(wonyoung='张元英', karina='柳智敏', irene='裴珠泫', yifei='刘亦菲')
# Half-width and depth corrections use the rig's glabella as the centreline.
# Heights go from menton to forehead. The depth column follows the midsagittal
# plane, with extra control points at the chin fold, vermilion and columella.
LEVELS = [-84,-73,-62,-48,-35,-20,0,20,38,58,88,112]
SAGITTAL = [-86,-73,-58,-49,-42,-36,-31,-24,-16,-9,-3,6,17,29,42,57,83]
SHAPES = {
  'wonyoung': dict(
    width=[0,-1.4,-3.5,-5.3,-4.7,-2.6,-1.4,-1.2,-1.5,-.3,.2,0],
    depth=[0,1.3,.8,-1.8,-3.7,-4.6,-4.8,-4.2,-3.4,-3,-2.6,-1.1,1.4,2.1,1,.5,0],
    jaw=2.8, chin=1.0, cheek=2.8, malar=5, socket=-1.0, brow=.9,
    canthus=.75, eye=1.13, wing=-1.1, cupid=.48, smile=1.3, angle=-2.9),
  'karina': dict(
    width=[0,-1.8,-3.8,-4.9,-5.2,-4.1,-2.1,-.6,-.8,-1,0,0],
    depth=[0,2.8,2,-.8,-1.7,-2.3,-1.8,-2.3,-2.4,-1.3,.8,1.5,2.9,3.2,1.6,.4,0],
    jaw=3.2, chin=-1.1, cheek=1.5, malar=8, socket=-2.3, brow=1.5,
    canthus=1.45, eye=1.09, wing=-.8, cupid=.22, smile=.9, angle=-4.1),
  'irene': dict(
    width=[0,.3,-1,-2.7,-2.3,-1.1,.6,.4,-.1,.1,0,0],
    depth=[0,.9,-.4,-2,-2.9,-3.5,-3.2,-2.7,-1.8,-.8,-.4,-.8,.4,1.3,1.7,1,0],
    jaw=1.8, chin=1.9, cheek=2.3, malar=-2, socket=-1.4, brow=1.4,
    canthus=.32, eye=1.02, wing=-.8, cupid=.6, smile=.25, angle=-1.7),
  'yifei': dict(
    width=[0,-.6,-1.8,-2,-1.7,-1,.3,.5,.9,1,.6,0],
    depth=[0,1.6,.9,-1,-1.4,-2,-2.1,-2,-1.2,.4,1.7,1.9,2.3,1.9,1,.2,0],
    jaw=.7, chin=-.5, cheek=1.7, malar=2, socket=-1.3, brow=1,
    canthus=.84, eye=.99, wing=.45, cupid=.35, smile=.24, angle=-.9),
}


def source():
    data = (ASSETS / f'routes/bund-lujiazui/people/{SCAN}.glb').read_bytes()
    size, = struct.unpack_from('<I',data,12)
    desc = json.loads(data[20:20+size])
    def array(index):
        a = desc['accessors'][index]
        v = desc['bufferViews'][a['bufferView']]
        offset = 28+size+v.get('byteOffset',0)+a.get('byteOffset',0)
        count = a['count']
        if a['type']=='VEC3':
            return np.frombuffer(data,'<f4',count*3,offset).reshape(-1,3)
        assert a['componentType']==5123
        return np.frombuffer(data,'<u2',count,offset).astype(int).reshape(-1,3)
    vertices, faces = [], []
    for k,part in enumerate(desc['meshes'][0]['primitives']):
        points = array(part['attributes']['POSITION'])
        tris = array(part['indices'])
        if k in [0,3]:
            keep = np.min(points[tris,1],axis=1)>1.463
            faces.extend(tris[keep]+len(vertices))
        vertices.extend(points)
    vertices = np.array(vertices,dtype=np.float64)
    offsets = json.loads((ROOT/'src/driver-cloth-fit.json').read_text())[SCAN]
    for i,dx,dz in struct.iter_unpack('<Hbb',base64.b64decode(offsets['offsets'])):
        vertices[i] += [dx*.0005,0,dz*.0005]
    # Weld the UV/material splits in Blender. Unweld when writing the game morph.
    ids, local = np.unique(faces,return_inverse=True)
    _, take, remap = np.unique(np.round(vertices[ids],6),axis=0,return_index=True,return_inverse=True)
    tris = remap[local.ravel()].reshape(-1,3)
    tris = tris[np.all(np.diff(np.sort(tris,axis=1),axis=1)!=0,axis=1)]
    return len(vertices), ids, remap, vertices[ids[take]], tris


def step(x,a,b):
    t = np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)


def bell(x):
    return np.exp(-x*x)


def registration(rest,field):
    x,y,z = rest.T
    u = np.clip((x+.105)*28/.21,0,27.99999)
    v = np.clip((y-1.480)*28/.22,0,27.99999)
    i,j = u.astype(int),v.astype(int)
    a,b = (u-i)[:,None],(v-j)[:,None]
    f = np.array(field).reshape(29,29,3)
    d = (1-b)*((1-a)*f[j,i]+a*f[j,i+1])+b*((1-a)*f[j+1,i]+a*f[j+1,i+1])
    return rest + .0001*d*step(z,0,.068)[:,None]


def sculpt(rest,registered,s):
    # Work in the undistorted bind chart so the same eyelid, philtrum and
    # lip boundaries remain attached to their texture coordinates.
    x,y,z = (rest*1000-[0,1585,0]).T
    a = abs(x)
    side = np.sign(x)
    mask = step(z,3,68)*step(y,-99,-74)*(1-step(y,82,111))
    jaw = bell((y+47)/24)*step(a,15,52)
    chin = bell((y+70)/15)*bell(a/25)
    cheek = bell((a-42)/21)*bell((y-s['malar'])/24)
    ax = a-31.5
    ey = y-29.1+.45*side
    socket = bell(ax/20)*bell(ey/11)
    brow = bell((a-33)/23)*bell((y-46)/8)
    nasal = bell((x+1.5)/13)
    bridge = nasal*bell((y-13)/23)
    ala = bell((a-12)/6.8)*bell((y+9)/7)
    mouth = bell((x+.65)/26)*bell((y+36)/12)
    corner = bell((a-23)/8)*bell((y+36)/8)
    # Monotone cubic support through the lower third of the face, blended
    # laterally into the masseter and the cheek instead of stretching the ear.
    def curve(points,values):
        k = np.clip(np.searchsorted(points,y)-1,0,len(points)-2)
        h,v = np.array(points),np.array(values)
        t = np.clip((y-h[k])/(h[k+1]-h[k]),0,1)
        m = np.gradient(v,h)
        return (v[k]*(1-t)**2*(1+2*t)+v[k+1]*t*t*(3-2*t)+
                t*(1-t)*(h[k+1]-h[k])*((1-t)*m[k]-t*m[k+1]))
    dx = side*(curve(LEVELS,s['width'])*step(a,8,52)+s['wing']*ala)
    dy = s['jaw']*jaw + s['chin']*chin + s['smile']*corner
    dz = curve(SAGITTAL,s['depth'])*bell(x/(15+14*(1-step(y,-35,0))))
    dz += s['cheek']*cheek + s['angle']*jaw + s['socket']*socket + s['brow']*brow
    # Upper/lower orbital rims around a convex lid, asymmetric outer canthus.
    opening = bell(ax/14)*bell(ey/6.7)
    dy += (s['eye']-1)*ey*opening + s['canthus']*ax/13*socket
    dz += 1.65*opening-.6*bell((ey-6.4)/2.1)*bell(ax/14)
    dx -= .04*(x+1.4)*bridge
    dz -= .88*ala + .42*bell((a-7)/3)*bell((y+11)/3)
    # Lip rolls, cupid's bow, and a shallow groove below the lower lip.
    dy += s['cupid']*(bell((a-6)/4)-.75*bell(a/4))*bell((y+29)/5)
    # Correct the large forward roll of the scanned upper lip and
    # soften its transition into the nasolabial plane on both sides.
    dz -= (5.9*bell((y+28)/13)+3.6*bell((y+43)/10))*bell(x/24)
    dz += mouth*(.64*bell((y+31)/3.4)+.56*bell((y+41)/4)-.76*bell((y+36)/2))
    dz -= .52*bell((y+51)/5)*bell(a/15)+.45*bell(a/3)*bell((y+22)/5)
    return registered+.001*np.stack([dx,dy,dz],axis=1)*mask[:,None]


def blender_space(p):
    return p[:,[0,2,1]]*[1,-1,1]


def material(key):
    tex = 'carla' if key=='wonyoung' else f'{key}-{SCAN}'
    image = bpy.data.images.load(str(ASSETS/f'models/driver-portrait-{tex}.webp'))
    image.pack()
    mat = bpy.data.materials.new(NAMES[key]+' · 面部投影')
    mat.use_nodes = True
    graph = mat.node_tree
    shader = graph.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .55
    photo = graph.nodes.new('ShaderNodeTexImage')
    photo.location = (-650,240)
    photo.image = image
    photo.extension = 'CLIP'
    mix = graph.nodes.new('ShaderNodeMixRGB')
    mix.location = (-310,240)
    mix.inputs[1].default_value = (.57,.34,.28,1)
    graph.links.new(photo.outputs['Alpha'],mix.inputs[0])
    graph.links.new(photo.outputs['Color'],mix.inputs[2])
    graph.links.new(mix.outputs[0],shader.inputs['Base Color'])
    return mat


def stitch(rest,faces):
    # Some high density facial patches terminate halfway along a coarse
    # edge on the skull. Close those T-junctions again after the relax pass.
    edges=np.concatenate([faces[:,[0,1]],faces[:,[1,2]],faces[:,[2,0]]])
    edges,counts=np.unique(np.sort(edges,axis=1),axis=0,return_counts=True)
    boundary=edges[counts==1]
    neighbours={}
    for a,b in boundary:
        neighbours.setdefault(a,set()).add(b)
        neighbours.setdefault(b,set()).add(a)
    for a,b in boundary:
        for i in neighbours[a] & neighbours[b]:
            # Each refined midpoint terminates two edges. A corner shared
            # by adjacent fans has four and must not be pulled out of place.
            if len(neighbours[i])!=2 or rest[i,2]<.008: continue
            v=rest[b]-rest[a]
            t=np.dot(rest[i]-rest[a],v)/np.dot(v,v)
            if .33<t<.67: yield i,a,b,t


def build(rest,faces):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system='METRIC'
    fields=json.loads((ROOT/'src/driver-reference-fields.json').read_text())
    fields['wonyoung']=json.loads((ROOT/'src/driver-portrait-field.json').read_text())
    template=bpy.data.meshes.new('头部拓扑')
    template.from_pydata(blender_space(rest).tolist(),[],faces.tolist())
    template.update()
    template.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
    uv=template.uv_layers.new(name='Bind projection')
    coords=((rest[:,:2]-[0,1.585])*2571.428571+[265,295])/[530,590]
    coords[rest[:,2]<.02] = [-1,-1]
    uv.data.foreach_set('uv',coords[faces.ravel()].astype('f').ravel())
    x,y,z=(rest*1000-[0,1585,0]).T
    a=abs(x)
    joins=list(stitch(rest,faces))
    for n,(key,name) in enumerate(NAMES.items()):
        mesh=template.copy()
        mesh.name=name+' · 头部'
        obj=bpy.data.objects.new(name,mesh)
        scene.collection.objects.link(obj)
        obj.location=((n-1.5)*.28,0,-1.59)
        obj['driver']=key
        obj['source']='dist/assets/models/driver-portrait-sources.html'
        mesh.materials.append(material(key))
        aligned=registration(rest,fields[key][SCAN])
        target=sculpt(rest,aligned,SHAPES[key])
        regions={
            '下颌与颏':bell((y+55)/28),
            '眉弓和眼睑':bell((a-32)/23)*bell((y-34)/17),
            '颧骨':bell((a-44)/24)*bell((y-2)/22),
            '鼻梁与鼻翼':bell(x/18)*bell((y-4)/28),
            '唇与人中':bell(x/29)*bell((y+33)/16),
            '面颊过渡':step(y,-80,-55)*(1-step(y,50,84))*
                       (1-.93*bell(a/25)*bell((y+15)/49))*
                       (1-.93*bell((a-32)/21)*bell((y-30)/14)),
        }
        for title,weights in regions.items():
            group=obj.vertex_groups.new(name=title)
            for i,w in enumerate(weights*step(z,22,68)):
                if w>.001: group.add([i],float(w),'REPLACE')
        # Relax the welded cheek and mandible in Blender, avoiding the lids
        # and lip crease. Bake this result into an editable final shape key.
        mesh.vertices.foreach_set('co',blender_space(target).astype('f').ravel())
        smooth=obj.modifiers.new('面颊过渡','SMOOTH')
        smooth.vertex_group='面颊过渡'
        smooth.factor=.46
        smooth.iterations=3
        bpy.context.view_layer.update()
        evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        solved=np.empty(rest.size,dtype='f')
        evaluated.data.vertices.foreach_get('co',solved)
        surface=solved.reshape(-1,3)
        for i,start,end,t in joins:
            surface[i]=surface[start]*(1-t)+surface[end]*t
        obj.modifiers.remove(smooth)
        mesh.vertices.foreach_set('co',blender_space(rest).astype('f').ravel())
        obj.shape_key_add(name='原始拓扑')
        guide=obj.shape_key_add(name='正面特征定位',from_mix=False)
        guide.data.foreach_set('co',blender_space(aligned).astype('f').ravel())
        guide.value=1
        detail=obj.shape_key_add(name='侧貌与五官精修',from_mix=False)
        detail.data.foreach_set('co',solved)
        detail.relative_key=guide
        detail.value=1
        obj.active_shape_key_index=2
        if n==0:
            obj.select_set(True)
            bpy.context.view_layer.objects.active=obj
    bpy.data.meshes.remove(template)
    bpy.ops.object.camera_add(location=(0,-1.7,0))
    cam=bpy.context.object
    cam.rotation_euler=(np.pi/2,0,0)
    cam.data.type='ORTHO'
    cam.data.ortho_scale=1.12
    cam.data.clip_start=.01
    scene.camera=cam
    for pos,power in [((-.52,-.65,.54),14),((.71,-.33,.36),8),((.15,.61,.53),20)]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        light=bpy.context.object
        light.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
        light.data.energy=power
        light.data.shape='DISK'
        light.data.size=.62
    scene.render.resolution_x=2600
    scene.render.resolution_y=900
    for item in scene.objects:
        item.select_set(item.get('driver')=='wonyoung')
        if item.type!='MESH': item.hide_set(True)
    bpy.context.view_layer.objects.active=bpy.data.objects[NAMES['wonyoung']]
    for area in bpy.context.screen.areas:
        if area.type!='VIEW_3D': continue
        space=area.spaces.active
        space.overlay.show_overlays=False
        space.shading.color_type='SINGLE'
        space.shading.single_color=(.74,.65,.61)
        space.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
        space.region_3d.view_perspective='ORTHO'
        space.region_3d.view_distance=.92
        space.region_3d.view_location=(0,0,0)
    bpy.context.preferences.filepaths.save_version=0
    DEST.mkdir(exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(DEST/'四位车手面部.blend'),compress=True)


def encode(array,dtype):
    return base64.b64encode(array.astype(dtype).tobytes()).decode('ascii')


def export(count,ids,remap,rest):
    # 0.025 mm quantization, indexed against the original merged GLB. The
    # exported data contains no additional copy of textures or skin weights.
    deps=bpy.context.evaluated_depsgraph_get()
    heads={}
    for obj in bpy.context.scene.objects:
        if obj.get('driver') not in NAMES: continue
        mesh=obj.evaluated_get(deps).data
        assert len(mesh.vertices)==len(rest)
        coords=np.empty(rest.size,dtype='f')
        mesh.vertices.foreach_get('co',coords)
        game=coords.reshape(-1,3)[:,[0,2,1]]*[1,1,-1]
        delta=np.rint((game-rest)*40000)[remap]
        assert np.isfinite(delta).all() and np.max(abs(delta))<1200
        heads[obj['driver']]=delta
    assert heads.keys()==NAMES.keys()
    changed=np.any(np.stack(list(heads.values())),axis=(0,2))
    data={'count':count,'scale':40000,'indices':encode(ids[changed],'<u2'),
          'heads':{key:encode(heads[key][changed],'<i2') for key in NAMES}}
    (ROOT/'src/driver-blender-heads.json').write_text(json.dumps(data,indent=2)+'\n')
    print('Blender head vertices:',len(rest),'faces:',len(mesh.polygons),'morphs:',changed.sum(),
          'peak correction (mm):',{k:np.max(abs(v)).item()/40 for k,v in heads.items()})


count,ids,remap,rest,faces=source()
if '--export-only' not in sys.argv:
    build(rest,faces)
export(count,ids,remap,rest)
