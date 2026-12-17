"""Build the north Bund lobby gallery in metres.
blender -b -P tools/build_home_gallery.py
The drive-in service shop uses its own detailed workshop model.
"""
import math
from pathlib import Path
import tempfile

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'dist/assets/models/north-bund-gallery.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)


def linear(value):
    s = value / 255
    return s / 12.92 if s < .04045 else ((s + .055) / 1.055) ** 2.4


def material(name, tint, roughness, metal=0, emit=0, alpha=1):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    rgba = tuple(linear(v) for v in tint) + (1,)
    shader.inputs['Base Color'].default_value = rgba
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metal
    if emit:
        shader.inputs['Emission Color'].default_value = rgba
        shader.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        shader.inputs['Alpha'].default_value = alpha
        mat.surface_render_method = 'BLENDED'
    return mat


def local(p):
    # Model in game coordinates and convert to Blender's +Z up.
    return (p[0], -p[2], p[1])


def surface(name, points, faces, finish, smooth=False, parent=None, position=None, uv=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([local(p) for p in points], [], faces)
    mesh.materials.append(finish)
    mesh.update()
    if smooth:
        mesh.polygons.foreach_set('use_smooth', [True] * len(faces))
    if uv:
        tex = mesh.uv_layers.new(name='Fine mineral')
        for i, loop in enumerate(mesh.loops):
            x, _, z = points[loop.vertex_index]
            tex.data[i].uv = (x / .39, z / .39)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    if position:
        obj.location = local(position)
    return obj


def connect(a, b, count, closed=True):
    edges = range(count) if closed else range(count - 1)
    return [(a + i, b + i, b + (i + 1) % count, a + (i + 1) % count) for i in edges]


def rounded_rect(left, bottom, right, top, radius):
    # Counterclockwise seen from inside the gallery.
    ring = []
    for x, y, start in [(right-radius, top-radius, 0), (left+radius, top-radius, 90),
                        (left+radius, bottom+radius, 180), (right-radius, bottom+radius, 270)]:
        for angle in np.linspace(start, start+90, 11):
            a = math.radians(angle)
            ring.append((x + radius*math.cos(a), y + radius*math.sin(a)))
    return ring


floor = material('Porcelain-white seamless mineral resin', (224, 223, 217), .38)
plaster = material('Soft white mineral plaster', (233, 231, 226), .73)
silver = material('Flush satin aluminium', (166, 171, 170), .32, .55)
seal = material('Recessed warm grey flexible seal', (102, 101, 96), .76)
glass = material('Low-iron window glass', (238, 247, 245), .075, .65, alpha=.038)
opal = material('Continuous flush opal diffuser', (253, 251, 245), .40, emit=2.6)
outside = material('Honed promenade parapet', (191, 192, 182), .66)

# The micro-roughness is seamless and mipmapped. Large mapped seams in terrazzo
# tiles would incorrectly carry through the resin layer and across the deck.
with tempfile.TemporaryDirectory() as temp:
    size = 256
    rng = np.random.default_rng(721)
    grain = rng.normal(0, .038, (size, size))
    for _ in range(2):
        grain = (grain*4 + np.roll(grain, 1, 0) + np.roll(grain, -1, 0)
                 + np.roll(grain, 1, 1) + np.roll(grain, -1, 1)) / 8
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(.395 + grain, .30, .51)[:, :, None]
    im = bpy.data.images.new('Cast mineral micro-roughness', width=size, height=size, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(rgba.ravel())
    im.filepath_raw = str(Path(temp) / 'mineral-roughness.png')
    im.file_format = 'PNG'
    im.save()
    im.pack()
    node = floor.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = im
    floor.node_tree.links.new(node.outputs['Color'], floor.node_tree.nodes.get('Principled BSDF').inputs['Roughness'])

cx, cz, radius = -.8, -5.45, 3.10
front, back, width, height = -9.5, 11, 10.5, 5.45
fillet = .44
xl, xr = -width+fillet, width-fillet
# Embed the round table flush into a single monolithic floor. Including the
# four rectangle corner bearings makes the outer boundary watertight.
angles = sorted(set(np.linspace(0, math.tau, 160, endpoint=False).tolist() + [
    math.atan2(z-cz, x-cx) % math.tau for x in [xl, xr] for z in [front, back]]))
directions = [(math.cos(a), math.sin(a)) for a in angles]
n = len(angles)


def circle(r, y, xoff=0, zoff=0):
    return [(xoff+r*x, y, zoff+r*z) for x, z in directions]


hole = .014
boundary = []
for x, z in directions:
    dx = (xr-cx if x > 0 else xl-cx)/x if abs(x) > 1.e-12 else math.inf
    dz = (back-cz if z > 0 else front-cz)/z if abs(z) > 1.e-12 else math.inf
    dist = min(dx, dz)
    boundary.append((cx+x*dist, 0, cz+z*dist))
surface('ContinuousFloor', circle(radius+hole, 0, cx, cz)+boundary,
        [f[::-1] for f in connect(0, n, n)], floor, uv=True)
deck = surface('TurntableDeck', [(0, 0, 0)] + circle(radius, 0),
               [(0, 1+(i+1)%n, 1+i) for i in range(n)], floor, position=(cx,0,cz), uv=True)
deck['radiusMetres'] = radius
seam_vertices = []
seam_faces = []
for k, (r, y) in enumerate([(radius, 0), (radius+.002, -.002), (radius+hole-.002, -.002),
                            (radius+hole, 0)]):
    seam_vertices += circle(r, y, cx, cz)
    if k:
        seam_faces += [f[::-1] for f in connect((k-1)*n, k*n, n)]
surface('TurntablePerimeterSeal', seam_vertices, seam_faces, seal)
surface('FlushMaintenanceIndex',
        [(-.049,.0008,3.018),(.049,.0008,3.018),(.049,.0008,3.029),(-.049,.0008,3.029)],
        [(3,2,1,0)], silver, parent=deck)

# Each curved return is tangent to its two adjacent planes. There are no
# panels, beams or false ribs across the walls or uninterrupted soffit.
for side in [-1, 1]:
    profile = []
    for y0, start in [(fillet, -90), (height-fillet, 0)]:
        for a in np.linspace(start, start+90, 15):
            a = math.radians(a)
            profile.append((side * (width-fillet+fillet*math.cos(a)), y0+fillet*math.sin(a)))
    count = len(profile)
    points = [(x,y,z) for z in [front,back] for x,y in profile]
    faces = connect(0,count,count,closed=False)
    surface('CovedWall' + ('Left' if side < 0 else 'Right'), points,
            faces if side > 0 else [f[::-1] for f in faces], plaster, smooth=True)
surface('ContinuousCeiling', [(xl,height,front),(xr,height,front),(xr,height,back),(xl,height,back)],
        [(0,1,2,3)], plaster)
surface('RearWall', [(-width,0,back),(width,0,back),(width,height,back),(-width,height,back)],
        [(3,2,1,0)], plaster)

# One cast mineral reveal, one recessed perimeter gasket, one pane. The
# smoothly rounded aperture hides the glass anchors in the surrounding shell.
bounds = (cx-7.05,.11,cx+7.05,5.13)
rounding = .23
def aperture(expand):
    a,b,c,d = bounds
    return rounded_rect(a-expand,b-expand,c+expand,d+expand,rounding+expand)


def window_strips(name, loops, finish, smooth=False):
    count = len(loops[0][0])
    positions, faces = [], []
    for k,(ring,z) in enumerate(loops):
        positions += [(x,y,z) for x,y in ring]
        if k:
            faces += [f[::-1] for f in connect((k-1)*count,k*count,count)]
    return surface(name,positions,faces,finish,smooth=smooth)


outer = rounded_rect(-width,-.02,width,height+.02,.03)
lip = .071
profiles = [(outer,front), (aperture(lip),front)]
for a in np.linspace(0,math.pi/2,12)[1:]:
    profiles.append((aperture(lip * (1-math.sin(a))),front-lip*(1-math.cos(a))))
profiles.append((aperture(0),front-.25))
window_strips('PanoramaReveal',profiles,plaster,smooth=True)
window_strips('ConcealedGlazingGasket',[(aperture(0),front-.245),(aperture(-.009),front-.246)],seal)
glass_edge = aperture(-.006)
surface('PanoramicGlass',[(x,y,front-.254) for x,y in glass_edge],
        [(0,i,i+1) for i in range(1,len(glass_edge)-1)],glass)

# Two flush opal ribbons with rounded ends give the clear coat broad, even
# highlights. Thin ceiling insets use one draw and no suspended fittings.
points, faces = [], []
for x in [-2.8, 2.8]:
    shape = rounded_rect(x-.55,-8.26,x+.55,6.50,.54)
    first = len(points)
    points += [(u,height-.002,v) for u,v in shape]
    faces += [(first,first+i,first+i+1) for i in range(1,len(shape)-1)]
surface('IntegralCeilingLighting',points,faces,opal)
surface('RiversideTerrace',[(-13,-.20,-14),(13,-.20,-14),(13,-.20,front),(-13,-.20,front)],
        [(3,2,1,0)],outside)
bpy.ops.export_scene.gltf(filepath=str(OUTPUT),export_format='GLB',export_yup=True,export_extras=True,
                          export_cameras=False,export_lights=False,export_normals=True)
