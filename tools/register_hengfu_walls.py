"""Retain the original shared building meshes and register their roadside corners."""
import gzip
import json
import sys
from pathlib import Path
import numpy as np
import shapely
from shapely.geometry import Point,box
from shapely.ops import nearest_points
from audit_hengfu_clearance import load_source,scene_meshes

assets=Path('dist/assets')
groups={
  588536513:['assets/city-world/landmarks/yanan/yuyuan-changle-huashan-registered.gltf','assets/routes/yuyuan-changle-huashan/authored-buildings.glb'],
  859424223:['assets/city-world/landmarks/registered-xintiandi-jingan.glb','assets/city-world/landmarks/yanan/xintiandi-jingan-registered.gltf','assets/routes/xintiandi-jingan/jingan-authored-buildings.glb'],
}


def register(cache):
    inv=json.loads(gzip.decompress((cache/'inventory.json.gz').read_bytes()))
    road=shapely.from_wkb((cache/'clearance.wkb').read_bytes()).buffer(.45)
    output={}
    for ident,paths in groups.items():
        poly=shapely.from_wkb(bytes.fromhex(next(raw for i,raw,_ in inv['blocks'] if i==ident)))
        inside=poly.buffer(1.1)
        corrected=inside.difference(road)
        for path in paths:
            model=load_source(Path('dist')/path)
            shifts={}
            for mesh in scene_meshes({},model):
                xz=np.unique(mesh.reshape(-1,3)[:,::2],axis=0)
                near=shapely.contains_xy(inside,xz[:,0],xz[:,1]) & shapely.contains_xy(road,xz[:,0],xz[:,1])
                for x,z in xz[near]:
                    target=nearest_points(corrected,Point(x,z))[0]
                    shifts[f'{round(x*100)},{round(z*100)}']=[round(target.x,3),round(target.y,3)]
            if shifts:
                l,t,r,b=inside.bounds
                output[path]={'bounds':[round(l-1),round(t-1),round(r+1),round(b+1)],'points':shifts}
    Path('src/hengfu-wall-registration.json').write_text(json.dumps(output,separators=(',',':'))+'\n')
    print({k:len(v['points']) for k,v in output.items()})

if __name__=='__main__':register(Path(sys.argv[1]))
