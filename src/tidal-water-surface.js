import { AlwaysDepth, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, ShaderMaterial } from 'three';
import { huangpuBanks, huangpuChannel, huangpuTideWeight } from './huangpu-channel.js';
import { stillWaterY } from './huangpu-tide.js';

// Bake tidal reach and downstream direction into the existing surface triangles.
// Shore vertices can be very slightly landward on older, simplified routes.
export function prepareWaterSurface(mesh) {
  if (!mesh) return mesh;
  const geometry=mesh.geometry, position=geometry.getAttribute('position'), index=geometry.index;
  const profile=new Float32Array(position.count*3);
  const vertices = index?.array;
  const n = vertices?.length ?? position.count;
  for (let i=0;i<n;i+=3) {
    const a=vertices?.[i]??i, b=vertices?.[i+1]??i+1, c=vertices?.[i+2]??i+2;
    const x=(position.getX(a)+position.getX(b)+position.getX(c))/3;
    const z=(position.getZ(a)+position.getZ(b)+position.getZ(c))/3;
    const channel=huangpuChannel(x,z);
    for (const v of [a,b,c]) {
      const vx=position.getX(v), vz=position.getZ(v);
      const toward=Math.min(.3,2/Math.max(1,Math.hypot(x-vx,z-vz)));
      const px=vx+(x-vx)*toward, pz=vz+(z-vz)*toward;
      const direction=huangpuChannel(px,pz)??channel;
      const weight=huangpuTideWeight(vx,vz);
      // Inside a wholly tidal triangle both sides of a tile edge follow
      // the same water level, including vertices on its dry shoreline.
      const w=channel && (weight===0 || weight>.99) ? 1 : weight;
      if (w<profile[3*v]) continue;
      profile[3*v]=w;
      if (direction) {
        profile[3*v+1]=direction.downstreamX;
        profile[3*v+2]=direction.downstreamZ;
      }
    }
  }
  geometry.setAttribute('riverProfile',new Float32BufferAttribute(profile,3));
  geometry.computeBoundingSphere();
  if (geometry.boundingSphere) geometry.boundingSphere.radius+=3;
  // Terrain tiles are flat imagery. Render water after the basemap, before
  // solid objects, so an ebb below the map datum reveals water and quay faces.
  mesh.renderOrder=-2;
  mesh.material.depthFunc=AlwaysDepth;
  return mesh;
}

export function waterLevelAt(x,z,mainLevel) {
  return stillWaterY+(mainLevel-stillWaterY)*huangpuTideWeight(x,z);
}

export function createTidalBanks() {
  const material=new ShaderMaterial({
    side:DoubleSide, uniforms:{level:{value:stillWaterY}, night:{value:0}},
    vertexShader:`varying vec2 bank; void main(){bank=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float level,night; varying vec2 bank;
      void main(){
        float grain=sin(bank.x*1.3+sin(bank.x*.47))*sin(bank.y*3.7+bank.x*.23);
        float reach=bank.y-level+.036*grain;
        float damp=1.-smoothstep(.06,.50,reach);
        float stain=1.-smoothstep(-1.72,-.54,bank.y+.09*sin(bank.x*.41));
        vec3 silt=mix(vec3(.145,.127,.103),vec3(.074,.073,.046),stain);
        silt*=1.+.052*grain*(1.-smoothstep(.12,.7,fwidth(bank.x)));
        gl_FragColor=vec4(silt*(1.-.48*damp)*mix(1.,.135,night),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  // Group nearby strips so the camera can cull the distant shoreline on a phone.
  const chunks=new Map(), mesh=new Group();
  mesh.name='黄浦江 · 岸壁潮痕';
  for (const line of huangpuBanks) {
    let distance=0, previous;
    for (let i=1;i<line.length;i++) {
      const [ax,az]=line[i-1], [bx,bz]=line[i];
      const key=Math.floor((ax+bx)/6000)+','+Math.floor((az+bz)/6000);
      if (!chunks.has(key)) chunks.set(key,{position:[],uv:[],indices:[]});
      const chunk=chunks.get(key), {position,uv,indices}=chunk;
      if (chunk!==previous) {
        position.push(ax,-.395,az, ax,-3.1,az);
        uv.push(distance,-.395,distance,-3.1);
      }
      distance+=Math.hypot(bx-ax,bz-az);
      const base=position.length/3;
      position.push(bx,-.395,bz, bx,-3.1,bz);
      uv.push(distance,-.395,distance,-3.1);
      indices.push(base-2,base-1,base,base,base-1,base+1);
      previous=chunk;
    }
  }
  for (const {position,uv,indices} of chunks.values()) {
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(position,3));
    geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    mesh.add(new Mesh(geometry,material));
  }
  return {
    mesh,
    update(level,night) {material.uniforms.level.value=level;material.uniforms.night.value=Number(night);},
    dispose() {
      mesh.removeFromParent();
      for (const strip of mesh.children) strip.geometry.dispose();
      material.dispose();
    },
  };
}
