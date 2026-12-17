import * as T from 'three';

// Lamps smaller than a pixel still contribute a filtered point of light. The
// core falls off with distance and passes the normal depth test against bridges
// and buildings. Detailed pole meshes can stream separately.
export function streetLampHalos(parent,name,night) {
  const root=new T.Group(),cells=new Map(),dirty=new Set();
  root.name=name;root.visible=night;parent.add(root);
  const material=new T.PointsMaterial({vertexColors:true,size:1.75,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying float haloFlux;\n'+shader.vertexShader.replace('#include <logdepthbuf_vertex>',
      'haloFlux=min(1.,gl_PointSize/1.55); gl_PointSize=clamp(gl_PointSize,2.,22.);\n#include <logdepthbuf_vertex>');
    shader.fragmentShader='varying float haloFlux;\n'+shader.fragmentShader.replace('#include <map_particle_fragment>',
      'vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;diffuseColor.a*=haloFlux*(.68*exp(-4.*r)+.32*exp(-15.*r))*(1.-r);');
  };
  const tone=new T.Color();
  return {root,
    add(x,y,z,color) {
      const id=Math.floor(x/1024)+','+Math.floor(z/1024);
      let group=cells.get(id);
      if(!group){group={rows:new Set(),mesh:null};cells.set(id,group);}
      const row=[x,y,z,...tone.setHex(color).multiplyScalar(2.4).toArray()];
      group.rows.add(row);dirty.add(group);
      return ()=>{group.rows.delete(row);dirty.add(group);};
    },
    flush() {
      for(const group of dirty) {
        if(group.mesh){group.mesh.geometry.dispose();group.mesh.removeFromParent();group.mesh=null;}
        if(!group.rows.size)continue;
        const xyz=[],rgb=[];
        for(const [x,y,z,r,g,b] of group.rows){xyz.push(x,y,z);rgb.push(r,g,b);}
        const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(xyz,3))
          .setAttribute('color',new T.Float32BufferAttribute(rgb,3));
        geo.computeBoundingSphere();group.mesh=new T.Points(geo,material);root.add(group.mesh);
      }
      dirty.clear();
    },
    dispose(){root.removeFromParent();for(const g of cells.values())g.mesh?.geometry.dispose();material.dispose();cells.clear();dirty.clear();},
  };
}
