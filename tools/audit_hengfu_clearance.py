"""Compare street-facing registered 3D exteriors to the road polygon used to trim ground footprints."""
import argparse
import gzip
import json
import subprocess
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import LineString, Polygon, MultiPoint, box
from shapely.ops import unary_union
from register_yanan_buildings import SceneFile

assets=Path('dist/assets')


def matrix(node):
    if 'matrix' in node:return np.array(node['matrix']).reshape(4,4).T
    x,y,z,w=node.get('rotation',[0,0,0,1])
    r=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
                [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
                [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    m=np.eye(4);m[:3,:3]=r*np.array(node.get('scale',[1,1,1]));m[:3,3]=node.get('translation',[0,0,0])
    return m


def values(model,index):
    a=model.doc['accessors'][index];v=model.doc['bufferViews'][a['bufferView']]
    d=np.dtype({5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']])
    n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
    data=np.ndarray((a['count'],n),d,model.buffers[v['buffer']],a.get('byteOffset',0)+v.get('byteOffset',0),
                    strides=(v.get('byteStride',d.itemsize*n),d.itemsize))
    if a.get('normalized'):return np.maximum(-1,data.astype(float)/np.iinfo(d).max)
    return data


def scene_meshes(entry,model):
    doc=model.doc
    def visit(i,parent):
        node=doc['nodes'][i];m=parent @ matrix(node)
        if 'mesh' in node:
            for p in doc['meshes'][node['mesh']]['primitives']:
                if p.get('mode',4)!=4:continue
                pos=values(model,p['attributes']['POSITION'])
                pos=pos @ m[:3,:3].T + m[:3,3]
                indices=values(model,p['indices']).reshape(-1) if 'indices' in p else np.arange(len(pos))
                yield pos[indices].reshape(-1,3,3)
        for j in node.get('children',[]):yield from visit(j,m)
    e=np.eye(4)
    e[:3,3]=entry.get('position',[0,0,0])
    ang=entry.get('rotationY',0)
    e[:3,:3]=np.array([[np.cos(ang),0,np.sin(ang)],[0,1,0],[-np.sin(ang),0,np.cos(ang)]])*np.asarray(entry.get('scale',1))
    roots=doc['scenes'][doc.get('scene',0)]['nodes']
    for i in entry.get('roots',range(len(roots))):yield from visit(roots[i],e)


def load_source(path):
    model=SceneFile(path)
    if any('EXT_meshopt_compression' in v.get('extensions',{}) for v in model.doc['bufferViews']):
        # Decode the exact same buffers as the WebGL loader, preserving every
        # original vertex and node transform for the footprint comparison.
        decoder="""
        import {MeshoptDecoder} from 'meshoptimizer';
        import fs from 'node:fs';
        await MeshoptDecoder.ready;
        const raw=fs.readFileSync(process.argv[1]),n=raw.readUInt32LE(12),d=JSON.parse(raw.subarray(20,20+n));
        const bin=raw.subarray(n+28),out=d.buffers.map(b=>Buffer.alloc(b.byteLength));
        bin.copy(out[0]);
        for (const v of d.bufferViews) {
          const e=v.extensions?.EXT_meshopt_compression;
          if(!e)continue;
          const dst=out[v.buffer].subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);
          MeshoptDecoder.decodeGltfBuffer(dst,e.count,e.byteStride,bin.subarray(e.byteOffset??0,(e.byteOffset??0)+e.byteLength),e.mode,e.filter??'NONE');
        }
        process.stdout.write(Buffer.concat(out));
        """
        raw=subprocess.check_output(['node','--input-type=module','-e',decoder,str(path)])
        start=0
        for i,buf in enumerate(model.doc['buffers']):
            size=buf['byteLength'];model.buffers[i]=raw[start:start+size];start+=size
    return model


def audit(cache, registered=True):
    raw=shapely.from_wkb((cache/'clearance.wkb').read_bytes())
    axes=json.loads((cache/'axes.json').read_bytes())
    axis=unary_union([LineString(p) for _,_,p in axes])
    # Restrict model inspection to the three requested roads. Cross streets
    # farther inland can run under legitimate covered passages.
    roads=raw.intersection(axis.buffer(7.0))
    blocks=json.loads(gzip.decompress((assets/'streets/hengfu/blocks.json.gz').read_bytes()))
    contacts=[r[5] for r in blocks['rows'] if r[2]<4.5 and Polygon(r[1],r[4]).intersection(raw).area>.015]
    inventory=json.loads((assets/'city-world/landmarks/catalog.json').read_bytes())
    files={};report=[]
    adjustments=json.loads(Path('src/hengfu-wall-registration.json').read_bytes()) if registered else {}
    for e in inventory['entries']:
        if not e.get('url') or e.get('role')=='bridge' or not roads.intersects(box(*e['bounds'])):continue
        source=Path('dist')/(e.get('yananVariant') or e['url'])
        if source.suffix not in ('.gltf','.glb'):continue
        if source not in files:files[source]=load_source(source)
        count=0;points=[]
        corners=adjustments.get(source.relative_to('dist').as_posix(),{}).get('points',{})
        for vertices in scene_meshes(e,files[source]):
            if corners:
                pix=np.rint(vertices[:,:,[0,2]]*100).astype(int)
                for key,(x,z) in corners.items():
                    match=(pix==[int(v) for v in key.split(',')]).all(axis=2)
                    vertices[:,:,0][match]=x;vertices[:,:,2][match]=z
            low=vertices[(vertices[:,:,1].min(axis=1)<3.5)&(vertices[:,:,1].max(axis=1)>.55)]
            if not len(low):continue
            # Sample the body up to car height, including large planar quads.
            # For walls extending above it, also intersect every edge at 1.7 m.
            samples=[a[a[:,1]>=.5] for a in (low[:,0],low[:,1],low[:,2],low.mean(axis=1))];samples=[a[a[:,1]<3.5] for a in samples]
            for i in range(3):
                a=low[:,i];b=low[:,(i+1)%3]
                mask=(a[:,1]-1.7)*(b[:,1]-1.7)<0
                a,b=a[mask],b[mask]
                samples.append(a+(b-a)*((1.7-a[:,1])/(b[:,1]-a[:,1]))[:,None])
            xyz=np.concatenate(samples)
            hit=shapely.contains_xy(roads,xyz[:,0],xyz[:,2]);count+=int(hit.sum())
            if hit.any():points.extend(xyz[hit][:,::2].tolist())
        if count:
            depths=[p.distance(roads.boundary) for p in MultiPoint(points).geoms]
            report.append(dict(entry=e['id'],samples=count,depth=round(max(depths),2),point=points[np.argmax(depths)]))
    print(json.dumps({'bodyOverlaps':contacts,'registeredSamplesOnRoad':report},ensure_ascii=False))
    return contacts,report


if __name__=='__main__':
    arg=argparse.ArgumentParser(description=__doc__)
    arg.add_argument('cache',type=Path);args=arg.parse_args()
    contacts,report=audit(args.cache)
    if contacts or report:raise SystemExit(1)
