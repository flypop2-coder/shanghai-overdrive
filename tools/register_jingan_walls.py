"""Fit original building shells and their photographic facades to the modern road.

Run from the game checkout with numpy and Shapely 2. Read the same station/edge
samples as the driver. A correction is a rigid horizontal displacement of one
connected author volume, shared by its roof, detailed facade and streamed crop.
"""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import LineString, MultiPoint, Polygon

from audit_hengfu_clearance import load_source, scene_meshes

ROOT = Path('dist/assets')
NATIVE = 'routes/xintiandi-jingan/'
SHELL = NATIVE + 'jingan-authored-buildings.glb'
FACADE = NATIVE + 'jingan-photo-fronts.glb'
CROPS = ['city-world/landmarks/registered-xintiandi-jingan.glb',
         'city-world/landmarks/yanan/xintiandi-jingan-registered.gltf']


def components(faces):
    # Flat normals and UV seams duplicate corner indices. Reconnect the roof
    # to its walls using horizontal coordinates shared by the original volume.
    corners, faces_i = np.unique(np.round(faces[:, :, [0, 2]].reshape(-1, 2)*100).astype(int),
                                 axis=0, return_inverse=True)
    parent = list(range(len(corners)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    faces_i = faces_i.reshape(-1, 3)
    for i, j, k in faces_i:
        parent[root(j)] = root(i)
        parent[root(k)] = root(i)
    labels = np.asarray([root(i) for i in faces_i[:, 0]])
    return [faces[labels == i] for i in np.unique(labels)]


def clip_height(vertices, level, above):
    out = []
    for a, b in zip(vertices, [*vertices[1:], *vertices[:1]]):
        if (a[1] >= level) == above:
            out.append(a)
        if (a[1]-level)*(b[1]-level) < 0:
            out.append(a+(b-a)*((level-a[1])/(b[1]-a[1])))
    return out


def low_exterior(tris):
    shapes = []
    for face in tris[(tris[:, :, 1].min(axis=1)<2.7) & (tris[:, :, 1].max(axis=1)>.35)]:
        points = clip_height(clip_height(list(face), .35, True), 2.7, False)
        if len(points) >= 2:
            shapes.append(MultiPoint([(p[0],p[2]) for p in points]).convex_hull)
    return np.asarray(shapes,dtype=object)


def movement(shape, road, axis):
    hits = shape[shapely.intersects(road,shape)]
    if len(hits) == 0:
        return None
    centre = MultiPoint(shapely.get_coordinates(shape)).centroid
    contact = MultiPoint(shapely.get_coordinates(shapely.intersection(hits,road))).centroid
    station = axis.project(contact)
    p = axis.interpolate(station)
    a = axis.interpolate(station-1)
    b = axis.interpolate(station+1)
    normal = np.array([a.y-b.y, b.x-a.x])
    normal /= np.linalg.norm(normal)
    if np.dot(normal, [centre.x-p.x, centre.y-p.y]) < 0:
        normal *= -1

    def outside(distance):
        moved = shapely.transform(shape, lambda points: points + normal*distance)
        return not np.any(shapely.intersects(road,moved))

    if not outside(6):
        raise ValueError('Review obstructing structure at station '+str(station))
    lo, hi = 0, 6
    for _ in range(15):
        mid = (lo+hi)/2
        if outside(mid): hi=mid
        else: lo=mid
    return np.round(normal*(hi+.025),3).tolist()


def key(x, z):
    return f'{int(np.floor(x*100+.5))},{int(np.floor(z*100+.5))}'


def drivable_surface():
    strips=json.loads(subprocess.check_output(['node','tools/drivable-strips.mjs']))
    _, span, _=next(s for s in strips if s[0]=='xintiandi-jingan')
    axis=LineString([[(s[0]+s[2])*.5,(s[1]+s[3])*.5] for s in span])
    asphalt=shapely.union_all([Polygon([a[:2],a[2:4],b[2:4],b[:2]]).buffer(0) for a,b in zip(span,span[1:])])
    # Leave the measured painted margin (0.35 m) plus a small clearance at the kerb.
    road=asphalt.buffer(.45)
    return axis,road


def build(axis,road):
    source=load_source(ROOT/SHELL)
    volumes=components(np.concatenate(list(scene_meshes({}, source))))
    photo=load_source(ROOT/FACADE)
    attached={}
    # A photographed facade is split into many quads, windows and stone details.
    # Fit the complete original house and every attached detail by a single offset.
    city=json.loads((ROOT/NATIVE/'city.json').read_text())['buildings']
    footprints={row[5]:Polygon(row[2],row[4]) for row in city}
    outlines=[MultiPoint(t[:, :, [0,2]].reshape(-1,2)).convex_hull for t in volumes]
    photo_ids=[n['extras']['osmWay'] for n in photo.doc['nodes'] if 'mesh' in n]
    for osm,facade in zip(photo_ids,scene_meshes({},photo),strict=True):
        footprint=footprints[osm]
        score,i=max((footprint.intersection(shell).area/footprint.union(shell).area,i)
                    for i,shell in enumerate(outlines))
        if score<.45: raise ValueError('Could not match photographed building '+str(osm))
        attached[i]=facade

    groups=[]
    boxes=[]
    for i,t in enumerate(volumes):
        if i in attached:
            t=np.concatenate([t,attached[i]])
        shape=low_exterior(t)
        if len(shape)==0: continue
        shift=movement(shape,road,axis)
        if shift is None:continue
        xz=t[:, :, [0,2]].reshape(-1,2)
        groups.append([*shift,sorted({key(x,z) for x,z in xz})])
        boxes.extend([xz.min(axis=0),xz.max(axis=0)])
    x,z=np.asarray(boxes).T
    data={'assets':['assets/'+p for p in [SHELL,*CROPS,FACADE]],
          'bounds':[int(np.floor(x.min()))-1,int(np.floor(z.min()))-1,
                    int(np.ceil(x.max()))+1,int(np.ceil(z.max()))+1],
          'groups':groups}
    return data


def audit(data, road):
    offsets = {k:(dx,dz) for dx,dz,keys in data['groups'] for k in keys}
    legacy = json.loads(Path('src/hengfu-wall-registration.json').read_text())
    files = [SHELL, *CROPS, FACADE, NATIVE+'published-buildings.glb',
             NATIVE+'site.glb', NATIVE+'huaihai-chongqing-overpass.glb']
    # Prepare once; each exact clipped triangle must lie outside the entire
    # expanded motor corridor, including corners and intersections.
    shapely.prepare(road)
    for filename in files:
        triangles=np.concatenate(list(scene_meshes({},load_source(ROOT/filename))))
        before=np.count_nonzero(shapely.intersects(road,low_exterior(triangles)))
        name='assets/'+filename
        targets=legacy.get(name,{}).get('points',{})
        if name in data['assets'] or targets:
            for point in triangles.reshape(-1,3):
                k=key(point[0],point[2])
                if k in targets:
                    point[0],point[2]=targets[k]
                if name in data['assets'] and k in offsets:
                    dx,dz=offsets[k]
                    point[0]+=dx
                    point[2]+=dz
        after=np.count_nonzero(shapely.intersects(road,low_exterior(triangles)))
        print(Path(filename).name, before, '->', after, 'triangle contacts')
        if after:
            raise ValueError('Obstructing triangles in '+filename)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true',help='verify the checked-in mapping and physical clearance')
    args=parser.parse_args()
    axis,road=drivable_surface()
    data=build(axis,road)
    output=Path('src/jingan-wall-registration.json')
    if args.check:
        if json.loads(output.read_text())!=data:
            raise ValueError('The saved district registration is stale')
        audit(data,road)
    else:
        output.write_text(json.dumps(data,separators=(',',':'))+'\n')
    print(len(data['groups']),'registered buildings;',sum(len(g[2]) for g in data['groups']),'horizontal corner keys')
