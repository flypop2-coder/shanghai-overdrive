"""Prepare Galaxy Car Showroom's CC BY 4.0 812 Superfast for the racing rig.

blender -b -P tools/build_812_superfast.py -- Cavallo-812.glb prepared.glb
gltfpack -i prepared.glb -o 812.glb -kn -km -ke -vp 16 -vt 14 -vn 16
The source hash, distribution mirror and original Ferrari dimensions are in
dist/assets/models/812.json. The game build uses gltfpack 1.3 without mesh compression.
"""
from collections import defaultdict
from math import cos, pi, sin, atan2
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree


def empty(name, parent=None, location=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = location
    return obj


def shader(material):
    return next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')


def finish(name, color, metallic, roughness):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    inputs = shader(material).inputs
    inputs['Base Color'].default_value = (*color, 1)
    inputs['Metallic'].default_value = metallic
    inputs['Roughness'].default_value = roughness
    return material


def geometry(name, vertices, faces, material, parent):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(material)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    return obj


def brakes(code, carrier, wheel, hub, radius, halfwidth):
    """Separate rotating cross-drilled annulus and stationary sculpted caliper."""
    sign = -1 if code.endswith('L') else 1
    face = sign * (halfwidth - .058)
    # Each radial band has a swept row of through-holes. The narrow inner/outer
    # walls are visible past the spokes when the player turns the front wheels.
    vertices, faces = [], []
    sectors, bands = 152, 11
    for side in range(2):
        for j in range(bands + 1):
            r = radius * (.54 + .46*j/bands)
            for i in range(sectors):
                theta = 2*pi*(i + .16*j)/sectors
                vertices.append((face - side*sign*.032, r*cos(theta), r*sin(theta)))
    def index(s, j, i):
        return (s*(bands+1)+j)*sectors + i%sectors
    for j in range(bands):
        for i in range(sectors):
            if j in (2, 5, 8) and (i - j) % 8 == 0:
                continue
            for s in range(2):
                quad = [index(s,j,i), index(s,j+1,i), index(s,j+1,i+1), index(s,j,i+1)]
                faces.append(quad if (s == 0) == (sign > 0) else quad[::-1])
    for j in (0,bands):
        for i in range(sectors):
            quad = [index(0,j,i), index(0,j,i+1), index(1,j,i+1), index(1,j,i)]
            faces.append(quad if (j == 0) == (sign > 0) else quad[::-1])
    geometry('CCM_disc_'+code, vertices, faces, ceramic, wheel)
    # One multi-section casting wraps the trailing edge of the front disc and
    # the leading edge of the rear. It follows steering, independently of spin.
    front = code[0] == 'F'
    vertices, faces = [], []
    for angle in [-40,-34,-22,-13,0,13,22,34,40]:
        theta = (angle + (180 if front else 0))*pi/180
        taper = 1 - .29*(abs(angle)/40)**3
        for depth,radial in [(-.036,-.027),(.012,-.042),(.034,-.030),(.041,.003),(.027,.026),(-.03,.023)]:
            r = radius + radial*taper
            vertices.append((face + sign*depth*taper,r*cos(theta),r*sin(theta)))
    for k in range(8):
        for j in range(6):
            faces.append([k*6+j,k*6+(j+1)%6,(k+1)*6+(j+1)%6,(k+1)*6+j])
    faces.extend([list(reversed(range(6))),list(range(48,54))])
    cast = geometry('Brake_caliper_'+code, vertices, faces, yellow, carrier)
    cast.location = (0,0,0) if front else hub
    for p in cast.data.polygons:
        p.use_smooth = True


def rear_surface(obj, world):
    vertices = [world @ v.co for v in obj.data.vertices]
    return BVHTree.FromPolygons(vertices,[p.vertices[:] for p in obj.data.polygons])


def contact(surface, x, z):
    hit = surface.ray_cast(Vector((x,-3,z)),Vector((0,1,0)),1.6)[0]
    if hit is None:
        raise ValueError(f'Missing rear panel at {x:.3f}, {z:.3f}')
    return hit.y


def lamps(surface, side):
    # The lens cover is a sloped, compound-curved moulding. Drape the
    # annular light guide and centre reflector directly on its inner shape.
    for ring,(cx,cz) in enumerate(((.718,.8134),(.560,.8217))):
        cx *= side
        for name,material,profile in [
            ('Rear_light_guide', guide, [(.045,.001),(.048,.003),(.056,.004),(.061,.001)]),
            ('Rear_inner_reflector', red_reflector, [(.020,.001),(.035,.0018),(.042,.001)]),
        ]:
            pts,faces=[],[]
            for radius,proud in profile:
                for k in range(96):
                    theta=2*pi*k/96
                    x,z=cx+radius*cos(theta),cz+radius*sin(theta)
                    pts.append((x,contact(surface,x,z)-proud,z*1.0092))
            for j in range(len(profile)-1):
                for k in range(96):
                    n=(k+1)%96
                    faces.append((96*j+k,96*(j+1)+k,96*(j+1)+n,96*j+n))
            obj=geometry(f'{name}_{side}_{ring}',pts,faces,material,rig)
            for face in obj.data.polygons:
                face.use_smooth=True


def plate(surface):
    # Make the removable road plate sit proud of the actual recess. The
    # mounting plane follows the original rear stamping's vertical rake.
    z0,z1=.470,.571
    y0=contact(surface,0,z0)-.008
    y1=contact(surface,0,z1)-.008
    coord=lambda x,z,d: (x,y0+(y1-y0)*(z-z0)/(z1-z0)-d,z*1.0092)
    outline=[(-.244,z0+.007),(-.237,z0),(.237,z0),(.244,z0+.007),
             (.244,z1-.007),(.237,z1),(-.237,z1),(-.244,z1-.007)]
    points=[coord(x,z,d) for d in (0,.004) for x,z in outline]
    faces=[tuple(range(8,16))]+[(i,(i+1)%8,(i+1)%8+8,i+8) for i in range(8)]
    geometry('812_display_plate',points,faces,plate_black,rig)
    text=bpy.data.curves.new('812 model inscription','FONT')
    text.body='812  Superfast'
    text.align_x='CENTER'
    text.align_y='CENTER'
    text.shear=.18
    text.size=.054
    text.extrude=.0004
    obj=bpy.data.objects.new('812_Superfast_script',text)
    bpy.context.collection.objects.link(obj)
    obj.parent=rig
    obj.location=coord(0,(z0+z1)/2,.0054)
    obj.rotation_euler.x=atan2((z1-z0)*1.0092,y1-y0)
    obj.data.materials.append(letters)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.convert(target='MESH')


source, output = map(Path, sys.argv[sys.argv.index('--')+1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source.resolve()))
bpy.context.view_layer.update()
original = [(o,o.parent.name,o.matrix_world.copy()) for o in list(bpy.context.scene.objects) if o.type == 'MESH']
rig = empty('Ferrari_812_Superfast')
door = empty('DriverDoor',rig)
ceramic = finish('812_CarbonCeramic',(.105,.109,.109),.49,.57)
yellow = finish('812_Giallo_caliper',(.76,.36,.009),.32,.29)
window = finish('812_WindowGlass',(.065,.105,.115),.08,.095)
shader(window).inputs['Alpha'].default_value = .29
window.surface_render_method = 'BLENDED'
lens = finish('812_OpticLens',(.67,.74,.77),.04,.075)
shader(lens).inputs['Alpha'].default_value = .09
lens.surface_render_method = 'BLENDED'
calibration = {
    'ext_rosso': ('812_RossoScuderia',.39,.27),
    'superfast_misc': ('812_ExteriorDetails',.27,.35),
    'superfast_wheel': ('812_ForgedAlloy',.74,.28),
    'tyre_tread': ('812_TyreTread',.015,.78),
    'superfast_lights': ('812_OpticReflectors',.53,.24),
    'superfast_badges': ('812_CloisonneBadges',.52,.28),
    'superfast_sw': ('812_SteeringWheel',.08,.49),
    'superfast_int': ('812_CabinInstruments',.10,.44),
    'superfast_cab': ('812_CabinTrim',.05,.63),
    'Chrome': ('812_Mirror',.92,.105),
}
for material in list(bpy.data.materials):
    for key,(name,metal,rough) in calibration.items():
        if key in material.name:
            material.name = name
            shader(material).inputs['Metallic'].default_value = metal
            shader(material).inputs['Roughness'].default_value = rough
            break
    if material.name == 'Interior_Color':
        shader(material).inputs['Base Color'].default_value = (.34,.008,.004,1)
        shader(material).inputs['Roughness'].default_value = .62
guide = finish('812_RubyLightGuide',(.475,.006,.010),.11,.27)
shader(guide).inputs['Emission Color'].default_value = (.77,.004,.009,1)
shader(guide).inputs['Emission Strength'].default_value = .57
red_reflector = finish('812_RubyReflector',(.16,.003,.005),.46,.25)
diffuser = finish('812_DiffuserComposite',(.023,.025,.028),.23,.40)
plate_black = finish('812_DisplayPlate',(.012,.014,.016),.16,.47)
letters = finish('812_SatinLettering',(.71,.70,.65),.39,.40)
wheel_groups = {}
for code in ('FL','FR','RL','RR'):
    front = code[0] == 'F'
    sign = -1 if code[1] == 'L' else 1
    radius = .35025 if front else .36425
    hub = (sign*(.836 if front else .8225),1.381 if front else -1.339,radius)
    carrier = empty('Axle_'+code,rig,hub) if front else rig
    wheel = empty('Wheel_'+code,carrier,(0,0,0) if front else hub)
    wheel_groups[code] = (wheel,Vector(hub),radius)
    brakes(code,carrier,wheel,hub,.199 if front else .18,.1375 if front else .1575)
groups = defaultdict(list)
for obj,label,world in original:
    target = rig
    if 'LOD_A_TYRE' in label or 'LOD_A_WHEEL' in label:
        corners = [world @ Vector(c) for c in obj.bound_box]
        center = sum(corners,Vector())/8
        front = center.y > 0
        code = ('F' if front else 'R')+('L' if center.x < 0 else 'R')
        target,hub,radius = wheel_groups[code]
        # Both independent source rim and tyre have the same axle centre.
        old = Vector((-.839 if center.x < 0 else .8405,1.381 if front else -1.339,.364))
        sx = (.275 if front else .315)/.2785
        radial = radius/.359
        world = Matrix.Translation(hub) @ Matrix.Diagonal((sx,radial,radial,1)) @ Matrix.Translation(-old) @ world
    elif ('DOOR_LEFT' in label or 'MIRROR_LEFT' in label or 'MIRROR_GLASS_LEFT' in label or
          'GLASS_LEFT_mm' in label):
        target = door
    if 'TAILLIGHT_LENS_' in label:
        lamps(rear_surface(obj,world),-1 if 'LEFT' in label else 1)
    if 'LOD_A_BOOT_mm_ext' in label:
        plate(rear_surface(obj,world))
    if 'LOD_A_REARBUMPER_mm_ext' in label:
        obj.data.materials[0] = diffuser
    if 'LENS_' in label:
        obj.data.materials[0] = lens
    elif 'LOD_A_GLASS' in label:
        obj.data.materials[0] = window
    if target in (rig, door):
        world = Matrix.Diagonal((1,1,1.0092,1)) @ world
    obj.parent = None
    obj.matrix_world = world
    groups[target].append(obj)
for parent, objects in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    bpy.context.view_layer.update()
    world = obj.matrix_world.copy()
    obj.name = parent.name + '_mesh'
    obj.parent = parent
    obj.matrix_world = world
# Export the hierarchy only, omitting the authored source wrappers.
bpy.ops.object.select_all(action='DESELECT')
for o in [rig,*rig.children_recursive]:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(output.resolve()),export_format='GLB',use_selection=True,
                         export_yup=True,export_tangents=True,export_animations=False,export_extras=False)
