import * as T from 'three';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';

export const showCarModels = ['gt3','812','laferrari','revuelto','jesko','p1','p918','chiron','senna','zonda'];
const directory = 'assets/streets/hengfu/show-cars/';
const wheelSpin = new T.Vector2();
const srgb = Array.from({length:256}, (_,i) => T.ColorManagement.colorSpaceToWorking(new T.Color(i/255,0,0),T.SRGBColorSpace).r);
const liveries = [0xc71a1d,0xdee0da,0x2f7397,0xb69454,0x719f68,0xd78127,0x65747d].map(c => new T.Color(c));

export function carMaterial(rivalSpin) {
  const material = new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.16,side:T.DoubleSide});
  material.name = '武康车聚 · 车漆、玻璃与橡胶';
  material.onBeforeCompile = shader => {
    if (rivalSpin) shader.uniforms.showSpin = {value:rivalSpin};
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 showWheel;
        attribute float showSurface;
        ${rivalSpin ? 'uniform vec2 showSpin; const vec3 showLivery=vec3(-1.);' :
          'attribute vec2 showSpin; attribute vec3 showLivery;'}
        varying float vShowSurface;
        vec2 rotateWheel(vec2 yz){return vec2(dot(yz,vec2(showSpin.y,-showSpin.x)),dot(yz,showSpin));}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        vShowSurface = showSurface;
        if(showSurface==1. && showLivery.x>=0.) {
          // Retain the source material's panel shading and livery detail.
          vColor.xyz=showLivery*clamp(.67+.38*max(max(vColor.r,vColor.g),vColor.b),.45,1.05);
        }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        if(showWheel.z>.5)objectNormal.yz=rotateWheel(objectNormal.yz);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if(showWheel.z>.5)transformed.yz=showWheel.xy+rotateWheel(transformed.yz-showWheel.xy);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vShowSurface;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if(vShowSurface==1.)roughnessFactor=.235;
        if(vShowSurface==2.)roughnessFactor=.12;
        if(vShowSurface==3.)roughnessFactor=.88;
        if(vShowSurface==5.)roughnessFactor=.14;
        if(vShowSurface==6.)roughnessFactor=.31;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        if(vShowSurface==1.)metalnessFactor=.40;
        if(vShowSurface==2.)metalnessFactor=.36;
        if(vShowSurface==3.)metalnessFactor=0.;
        if(vShowSurface==5.)metalnessFactor=.58;
        if(vShowSurface==6.)metalnessFactor=.84;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(vShowSurface==4.)totalEmissiveRadiance+=vec3(.083,.002,.001);
        if(vShowSurface==5.)totalEmissiveRadiance+=vec3(.079,.089,.10);`);
  };
  material.customProgramCacheKey = () => rivalSpin ? 'rival-pose' : 'show-instances';
  return material;
}

export function readFleetFile(bytes) {
  if(bytes[0]===0x1f&&bytes[1]===0x8b)bytes=gunzipSync(bytes);
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(d.getUint32(0)!==0x57534331)throw Error('车聚模型格式错误');
  const radius=d.getFloat32(4,true), width=d.getFloat32(40,true), length=d.getFloat32(44,true);
  let offset=48;
  function lod() {
    const n=d.getUint32(offset,true), count=d.getUint32(offset+4,true);
    offset+=8;
    const pos=new Float32Array(n*3), normal=new Int8Array(n*3), color=new Float32Array(n*3);
    const wheels=new Float32Array(n*3), surfaces=new Uint8Array(n);
    for(let i=0;i<n;i++,offset+=14){
      for(let k=0;k<3;k++){
        pos[i*3+k]=d.getInt16(offset+k*2,true)/4000;
        normal[i*3+k]=d.getInt8(offset+6+k);
        color[i*3+k]=srgb[d.getUint8(offset+9+k)];
      }
      surfaces[i]=d.getUint8(offset+12);
      const w=d.getUint8(offset+13);
      if(w>0){wheels[i*3]=d.getFloat32(w*8,true);wheels[i*3+1]=d.getFloat32(w*8+4,true);wheels[i*3+2]=1;}
    }
    const indices=new Uint16Array(count);
    for(let k=0;k<count;k++,offset+=2)indices[k]=d.getUint16(offset,true);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(pos,3));
    geo.setAttribute('normal',new T.BufferAttribute(normal,3,true));
    geo.setAttribute('color',new T.BufferAttribute(color,3));
    geo.setAttribute('showWheel',new T.BufferAttribute(wheels,3));
    geo.setAttribute('showSurface',new T.BufferAttribute(surfaces,1));
    geo.setIndex(new T.BufferAttribute(indices,1));
    geo.computeBoundingSphere();
    return geo;
  }
  const frontZ=(d.getFloat32(12,true)+d.getFloat32(20,true))/2;
  const rearZ=(d.getFloat32(28,true)+d.getFloat32(36,true))/2;
  return {radius,width,length,frontZ,rearZ,geometries:[lod(),lod()]};
}

function instancedBatch(group,geometry,material,name,capacity) {
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  mesh.name=name; mesh.frustumCulled=false; mesh.receiveShadow=true;
  mesh.count=0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(mesh);
  return mesh;
}
function addBatch(group,geo,material,name,capacity=24) {
  const mesh=instancedBatch(group,geo,material,name,capacity);
  const spin=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage);
  const paint=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('showSpin',spin);geo.setAttribute('showLivery',paint);
  return {mesh,spin,paint,capacity};
}
function grow(group,old,material) {
  old.mesh.removeFromParent();old.mesh.dispose();
  const geometry=old.mesh.geometry;
  geometry.dispose();
  const next=addBatch(group,geometry,material,old.mesh.name,old.capacity*2);
  next.mesh.instanceMatrix.array.set(old.mesh.instanceMatrix.array);
  next.spin.array.set(old.spin.array);next.paint.array.set(old.paint.array);
  next.mesh.count=old.mesh.count;
  return next;
}

function idHash(id) {
  let h=2166136261;
  for(const ch of String(id))h=Math.imul(h^ch.charCodeAt(0),16777619);
  return h>>>0;
}
function grounding(group) {
  const size=32,pixels=new Uint8Array(size*size*4);
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const a=Math.max(Math.abs((x+.5)*2/size-1)-.46,0)/.54;
    const b=Math.max(Math.abs((z+.5)*2/size-1)-.55,0)/.45;
    pixels[(z*size+x)*4+3]=Math.round(255*.45*Math.max(0,1-a*a-b*b)**1.4);
  }
  const map=new T.DataTexture(pixels,size,size);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const geo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const mesh=instancedBatch(group,geo,mat,'停靠与驶过车辆的接地阴影',256);
  mesh.renderOrder=1;
  return {mesh,close(){mesh.dispose();geo.dispose();mat.dispose();map.dispose();}};
}

export function createShowCars(scene) {
  const group=new T.Group();group.name='武康路 · 跑车展车队';scene.add(group);
  const material=carMaterial(),shadow=grounding(group);
  const library=new Map(),motions=new Map(),errors=[];
  const abort=new AbortController();
  const pose=new T.Object3D(),frustum=new T.Frustum(),projection=new T.Matrix4();
  const sphere=new T.Sphere(new T.Vector3(),3.6);
  const queue=[...showCarModels];
  async function load() {
    while(queue.length&&!abort.signal.aborted) {
      const model=queue.shift();
      try {
        const response=await fetch(directory+model+'.bin.gz?v=show3',{signal:abort.signal});
        if(!response.ok)throw Error(response.status+' '+model);
        const bytes=new Uint8Array(await response.arrayBuffer());
        if(abort.signal.aborted)return;
        const source=readFleetFile(bytes);
        source.batches=source.geometries.map((geo,i)=>addBatch(group,geo,material,model+(i?' · 远景':' · 近景')));
        library.set(model,source);
      } catch(e){if(!abort.signal.aborted){errors.push(model);console.warn('武康路车聚模型未载入',model,e);}}
    }
  }
  const ready=Promise.all([load(),load()]).then(()=>({models:library.size,errors}));
  return {
    group, ready,
    update(cars,camera,dt) {
      if(abort.signal.aborted||!camera)return;
      const eye=camera.position??camera;
      const useFrustum=!!(camera.projectionMatrix&&camera.matrixWorldInverse);
      if(useFrustum)frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const entry of library.values())for(const b of entry.batches)b.mesh.count=0;
      shadow.mesh.count=0;
      for(const car of cars){
        const source=library.get(car.model);if(!source)continue;
        const dx=car.x-eye.x,dz=car.z-eye.z,dy=(car.y??0)-(eye.y??0),distance=dx*dx+dy*dy+dz*dz;
        if(distance>225*225)continue;
        sphere.center.set(car.x,(car.y??0)+.75,car.z);
        if(useFrustum&&!frustum.intersectsSphere(sphere))continue;
        const tier=distance<33*33?0:1;
        let batch=source.batches[tier];
        if(batch.mesh.count>=batch.capacity)batch=source.batches[tier]=grow(group,batch,material);
        const index=batch.mesh.count++;
        let motion=motions.get(car.id);
        if(!motion){
          const hash=idHash(car.id);
          const original=hash%3!==2||car.model==='zonda'||car.model==='chiron';
          motion={phase:(hash%6283)/1000,tint:original?null:liveries[(hash>>>4)%liveries.length]};
          motions.set(car.id,motion);
        }
        // Phase only matters inside the view. The externally supplied speed is
        // signed, so a reversing car also rolls its wheels in the right direction.
        if(!car.parked)motion.phase=(motion.phase-(car.speed??0)*dt/source.radius)%(2*Math.PI);
        pose.position.set(car.x,car.y??0,car.z);
        pose.rotation.set(0,-car.heading,0);pose.scale.set(1,1,1);pose.updateMatrix();
        batch.mesh.setMatrixAt(index,pose.matrix);
        wheelSpin.set(Math.sin(motion.phase),Math.cos(motion.phase));
        batch.spin.setXY(index,wheelSpin.x,wheelSpin.y);
        const color=motion.tint;
        batch.paint.setXYZ(index,color?.r??-1,color?.g??-1,color?.b??-1);
        if(shadow.mesh.count<shadow.mesh.instanceMatrix.count){
          pose.position.y+=.028;pose.scale.set(source.width*1.14,1,source.length*1.07);pose.updateMatrix();
          shadow.mesh.setMatrixAt(shadow.mesh.count++,pose.matrix);
        }
      }
      for(const entry of library.values())for(const batch of entry.batches){
        batch.mesh.visible=batch.mesh.count>0;
        if(batch.mesh.visible){batch.mesh.instanceMatrix.needsUpdate=true;batch.spin.needsUpdate=true;batch.paint.needsUpdate=true;}
      }
      shadow.mesh.visible=shadow.mesh.count>0;
      if(shadow.mesh.visible)shadow.mesh.instanceMatrix.needsUpdate=true;
    },
    dispose(){
      abort.abort();queue.length=0;group.removeFromParent();
      for(const entry of library.values())for(const batch of entry.batches){batch.mesh.dispose();batch.mesh.geometry.dispose();}
      shadow.close();material.dispose();motions.clear();library.clear();
    },
  };
}
