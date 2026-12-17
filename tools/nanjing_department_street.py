"""Georeferenced stone paving and street furniture outside the Nanjing Road stores."""
import math
from io import BytesIO
from pathlib import Path

import mapbox_earcut
import numpy as np
from PIL import Image
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

from bund_palace_hotel_model import Elevation, roof_ring


def granite_grain(png):
    # Eight staggered courses, with a sub-centimetre joint and gently bevelled edges.
    # The scalar colour of each material supplies the local granite colour.
    size = 448
    rng = np.random.default_rng(191709)
    row, col = np.mgrid[:size, :size]
    v = (row + .5) / size * 8
    u = (col + .5) / size * 6 + .5 * (np.floor(v) % 2)
    stones = rng.uniform(217, 234, (8, 6))
    face = stones[np.floor(v).astype(int) % 8, np.floor(u).astype(int) % 6]
    distance = np.minimum(np.minimum(u%1, 1-u%1) * .80, np.minimum(v%1, 1-v%1) * .46)
    crystals = rng.normal(0, 7, (size, size))
    bary = np.clip(distance / .006, 0, 1)
    face = face * (.64 + .36 * bary) + crystals
    face += 4*np.exp(-((distance-.011)/.006)**2)
    grains = np.array([face * 1.004, face, face * .995]).transpose(1,2,0)
    return png(Image.fromarray(np.uint8(np.clip(grains,0,255))), 112)


def pavement(mesh, street, png, f, region):
    level = street['surfaceLevelM']
    grain = granite_grain(png)
    def stone(name, colour, roughness):
        material = mesh.material(name,colour,rough=roughness,texture=grain)
        mesh.materials[material]['extras'] = {'walkSurface':'paving'}
        return material
    side = stone('南京路 · 灰黑花岗岩步道','#85817b',.78)
    red = stone('南京路 · 印度红花岗石金带','#805853',.44)
    lane = stone('南京路 · 观光通道细面石','#73726f',.65)
    skirt = stone('南京路 · 路口褐灰粗面石','#968779',.79)
    slope = street['goldenBeltSlope']
    north = street['goldenBeltNorthEdgeD']
    band = street['goldenBeltWidthM']
    def stripe(first, width):
        return Polygon([(s, first + slope*s + e) for s,e in [(-5,0),(160,0),(160,width),(-5,width)]])
    # Roadside polygons meet exactly: no overlapping asphalt, doubled stones or z-fighting.
    apron = region.intersection(unary_union([box(125,11,160,42),box(126,-23,160,-8)]))
    remaining = region.difference(apron)
    belt = remaining.intersection(stripe(north, band))
    tram = remaining.intersection(stripe(north+band, street['tourCorridorWidthM']))
    def emit(geometry, material, width, depth):
        for poly in getattr(geometry,'geoms',[geometry]):
            if poly.geom_type != 'Polygon' or poly.area < .001:continue
            rings = [poly.exterior,*poly.interiors]
            points = np.asarray([p for ring in rings for p in list(ring.coords)[:-1]],dtype=np.float64)
            ends = np.cumsum([len(ring.coords)-1 for ring in rings],dtype=np.uint32)
            for indices in mapbox_earcut.triangulate_float64(points,ends).reshape(-1,3):
                a,b,c=points[indices]
                if (b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]): b,c=c,b
                mesh.triangle(material, *(f.point(s,level,d) for s,d in (a,b,c)),
                              uv=[(s/width,(d-s*slope)/depth) for s,d in (a,b,c)])
    emit(remaining.difference(unary_union([belt,tram])),side,4.8,3.65)
    emit(belt,red,4.2,4.2)
    emit(tram,lane,4.8,3.65)
    emit(apron,skirt,4.25,3.55)


def bollard(mesh, m, x, z, kind, level):
    if kind == 'granite-ball':
        # Real spheres are partly buried. Keep the mounting foot close to the paving.
        radius=.335; center=level+.24
        angles=np.linspace(-.86,math.pi/2-.025,10)
        roof_ring(mesh,m['granite'],x,z,[(center+radius*math.sin(a),radius*math.cos(a)) for a in angles],14)
        roof_ring(mesh,m['granite'],x,z,[(level,.235),(level+.05,.25)],12)
        return radius,.575
    roof_ring(mesh,m['iron'],x,z,[(level,.145),(level+.04,.15),(level+.06,.115),(level+.83,.114),(level+.86,.10)],12)
    for y in (.63,.715):
        roof_ring(mesh,m['red'],x,z,[(level+y,.117),(level+y+.052,.117)],12)
    return .145,.86


def saucer_lamp(mesh,m,x,z,level,glow):
    # The shallow grey disc and visible opal diffuser recur in both photographs
    # looking west across Zhejiang Road. The streetlight brackets sit below the lens.
    roof_ring(mesh,m['lead'],x,z,[(level,.205),(.19,.19),(.28,.13),(2.9,.095),(4.30,.076)],12)
    roof_ring(mesh,glow,x,z,[(4.18,.105),(4.35,.27),(4.47,.49),(4.50,.51)],20)
    roof_ring(mesh,m['lead'],x,z,[(4.47,.50),(4.56,.67),(4.61,.68),(4.65,.55),(4.69,.26),(4.70,.035)],22)
    return .19,4.70


def tree_shoots(mesh):
    # Reuse individual branches from the game’s photographic CC0 tree scan.
    source=Path(__file__).resolve().parents[1]/'dist/assets/streets/canopy-layers.webp'
    atlas=Image.open(source).convert('RGBA');cell=atlas.width//6
    plate=Image.new('RGBA',(384,256))
    for i,(row,column) in enumerate([(0,1),(0,2),(0,3),(1,2),(1,3),(2,4)]):
        crop=atlas.crop((cell*column,cell*row,cell*(column+1),cell*(row+1)))
        bounds=crop.getchannel('A').point(lambda a:255 if a>70 else 0).getbbox()
        crop=crop.crop(bounds).resize((123,123),Image.Resampling.LANCZOS)
        plate.paste(crop,(i%3*128+2,i//3*128+2))
    data=BytesIO();plate.save(data,'PNG',optimize=True)
    leaves=mesh.material('南京路 · 修剪灌木枝叶',rough=.94,texture=data.getvalue())
    mesh.materials[leaves].update(alphaMode='MASK',alphaCutoff=.34)
    mesh.materials[leaves]['extras']={'source':'Rico Cilliers, Tree Small 02, Poly Haven, CC0. Branches from the project canopy scan, cropped and arranged for the two planters.'}
    return leaves


def clipped_plant(mesh,m,f,s,d,level,rng,leaves,core):
    # A pruned crown above a raised planter leaves the adjacent walking strip open.
    border = [(s+u,d+v) for u,v in [(-.79,-.53),(-.67,-.69),(.69,-.69),(.80,-.54),
                                          (.80,.53),(.65,.70),(-.65,.70),(-.79,.55)]]
    outer = [f.point(u,0,v)[::2] for u,v in border]
    mesh.prism(m['granite'],outer,level,.43)
    cx,_,cz=f.point(s,0,d)
    inner=[(cx+(x-cx)*.91,cz+(z-cz)*.91) for x,z in outer]
    mesh.cap(m['shadow'],inner,.438)
    roof_ring(mesh,m['shadow'],cx,cz,[(.42,.11),(.74,.097),(1.72,.067)],9)
    roof_ring(mesh,core,cx,cz,[(1.26,.26),(1.39,.54),(1.69,.73),(2.13,.81),
                                  (2.46,.76),(2.71,.51),(2.79,.14)],18)
    # Tilt each short branch along the crown and overlap the cutout leaves;
    # the fine gaps and irregular silhouette remain visible at walking height.
    for i in range(108):
        ny=(i+.5)/54-1
        theta=i*2.399963+rng.uniform(-.08,.08)
        radial=math.sqrt(1-ny*ny);nx,nz=radial*math.cos(theta),radial*math.sin(theta)
        center=np.array([cx+nx*.87,2.08+ny*.83,cz+nz*.87])
        along=np.array([-math.sin(theta),0,math.cos(theta)])*rng.uniform(.25,.37)
        up=np.array([-ny*math.cos(theta),radial,-ny*math.sin(theta)])*rng.uniform(.25,.37)
        tile=i%6;u=(tile%3)/3;v=(tile//3)/2
        points=[center-along-up,center+along-up,center+along+up,center-along+up]
        mesh.quad(leaves,*points,uv=[(u+.004,v+.495),(u+.329,v+.495),(u+.329,v+.005),(u+.004,v+.005)])
    return outer


def add_department_street(mesh,site,m,walls,png):
    street=site['pedestrianStreet']
    frame=street['frame']
    f=Elevation(frame['origin'],frame['along'])
    surface=unary_union([Polygon(r['outline'],r['holes']) for r in street['floorRegions']])
    level=street['surfaceLevelM']
    pavement(mesh,street,png,f,surface)
    glow=mesh.material('南京路 · 碟灯乳白玻璃','#d5d3c8',rough=.39,emissive='#ffe0a9')
    leaves=tree_shoots(mesh)
    core=mesh.material('南京路 · 灌丛阴影','#3b4a36',rough=.96)
    rng=np.random.default_rng(697)
    # Low recessed markers along the southern edge of the seven-metre tour lane.
    for s in np.arange(10,125,10.5):
        d=street['goldenBeltNorthEdgeD']+street['goldenBeltSlope']*s+street['goldenBeltWidthM']+street['tourCorridorWidthM']
        if not surface.covers(Point(s,d).buffer(.17)):continue
        for material,a,b,y in [(m['bronze'],.115,.09,level+.011),(glow,.073,.051,level+.014)]:
            mesh.quad(material,*(f.point(s+u,y,d+v) for u,v in [(-a,-b),(-a,b),(a,b),(a,-b)]))
    for fixture in street['furniture']:
        s,d=fixture['at'];cx,_,cz=f.point(s,level,d);kind=fixture['kind']
        if kind=='clipped-plant':
            outer=clipped_plant(mesh,m,f,s,d,level,rng,leaves,core)
            walls.append([level,.44,outer,[]])
            continue
        if kind=='saucer-lamp':
            radius,top=saucer_lamp(mesh,m,cx,cz,level,glow)
        else:
            radius,top=bollard(mesh,m,cx,cz,kind,level)
        ring=[(cx+radius*math.cos(a),cz+radius*math.sin(a)) for a in np.arange(12)*math.tau/12]
        walls.append([level,top+level,ring,[]])

