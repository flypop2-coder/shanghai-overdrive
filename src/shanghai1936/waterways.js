import * as T from 'three';
import {bankField} from './bank-field.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {Batch,flat,meshInto} from '../city-geometry.js';
import {waterMaterial} from '../river-material.js';
import {createHuangpuTide} from '../huangpu-tide.js';
import {makeReflectionSurface} from '../reflection-surface.js';
import {grid,contains} from './network.js';
import {pool,bathWater} from './hongkew-plan.js';
import {pool as lotus} from './market-plan.js';
import {waters} from './koukaza-park.js';
import {westernWater} from './west-gardens.js';
import {west as waterworks} from './yangtszepoo-plan.js';
import {parkWater} from './jessfield-green.js';
import {wenWater} from './wenmiao-plan.js';

const calm=new Set([pool,lotus,...waters,...westernWater,...wenWater,...parkWater]);
const level=-.082,lotusLevel=-.021,mirrorLayer=26;

export function basin(ring){
 if(ring===bathWater)return -2;
 if(calm.has(ring))return -1;
 // One connected Huangpu polygon through the Bund. Locate by an offshore
 // point, not by its position in the source (islands can split the list).
 return contains(ring,-600,-1400)?1:0;
}

// Query short stretches of historical bank, not a single city-sized water
// bounding box. Only refresh a mirror for a visible nearby stretch or a
// camera above the channel. Reproject the last frame between updates.
// Reallocate only across aspect classes, not on every height change
// caused by a browser toolbar. Portrait and landscape have equal cost.
export function mirrorSize(mobile,aspect){
 const portrait=aspect<.84,wide=aspect>1.19;
 const long=mobile?384:576,short=mobile?224:352,square=mobile?288:448;
 if(!wide&&!portrait)return [square,square];
 return portrait?[short,long]:[long,short];
}
// Use a shorter, smooth shoulder for the fine bank ripples than for the
// reflected skyline. Keep the cached field in world space across climbs.
export function shoreWeight(altitude){
 return 1-T.MathUtils.smoothstep(altitude,62,105);
}
function reflections(scene,net,banks){
 const mobile=typeof matchMedia!=='undefined'&&matchMedia('(pointer: coarse)').matches;
 const field=bankField(banks);
 const frustum=new T.Frustum(),pv=new T.Matrix4(),inverse=new T.Matrix4();
 const eye=new T.Vector3(),turn=new T.Quaternion();
 let plane,surface,last=-Infinity,cost=0,disabled=false,nearby=[],lastProjection=0,lastAspect=0;
 let X=Infinity,Z=Infinity;
 function coverage(camera){
  const p=camera.position;
  if(p.y>=138||p.y<level+.04)return 0;
  if(Math.hypot(p.x-X,p.z-Z)>36){
   X=p.x;Z=p.z;nearby=[...banks.near(X,Z,240)];
  }
  // Blend distant off-shore reflections into the sky before culling. A
  // camera in the channel can see water even with no bank in the frustum.
  const altitude=1-T.MathUtils.smoothstep(p.y,64,138);
  frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  let distance=196;
  for(const box of nearby){
   const d=box.distanceToPoint(p);
   if(d<distance&&frustum.intersectsBox(box))distance=d;
   if(distance<=143)return altitude;
  }
  return altitude*(net.wet(p.x,p.z)?1:1-T.MathUtils.smoothstep(distance,143,196));
 }
 function bind(renderer,world,camera,u,water){
  u.hasReflection.value=0;
  const p=camera.position;
  u.periodBank.value.set(0,0,1,0);
  // Match the two sky paths. A camera-resolution sky reflected in
  // silt-laden water loses contrast to scattering, especially at noon.
  const sky=scene.backgroundIntensity;
  const strength=scene.background?.isCubeTexture&&!u.night.value?sky*.86:sky;
  if(u.daySkyMap.value)u.daySkyStrength.value=strength;
  if(!renderer.isWebGLRenderer)return;
  const amount=coverage(camera);
  if(amount<=.001)return;
  const shore=shoreWeight(p.y);
  if(shore>0){
   u.bank.value=field.update(p.x,p.z);
   if(u.bank.value){
    u.periodBank.value.copy(field.bounds);
    u.periodBank.value.w*=shore*amount;
   }
  }
  if(disabled)return;
  const [width,height]=mirrorSize(mobile,camera.aspect);
  if(!plane){
   plane=new Reflector(new T.BufferGeometry(),{textureWidth:width,textureHeight:height,multisample:0,clipBias:.00004});
   plane.rotation.x=-Math.PI/2;
   plane.camera.layers.set(mirrorLayer);
   surface=makeReflectionSurface();
   if(!renderer.extensions.has('EXT_color_buffer_float'))plane.getRenderTarget().texture.type=T.UnsignedByteType;
  }
  const target=plane.getRenderTarget();
  if(target.width!==width||target.height!==height){
   target.setSize(width,height);
   last=-Infinity;
  }
  const now=performance.now(),angle=turn.angleTo(camera.quaternion);
  const changed=eye.distanceToSquared(p)>3||angle>.09;
  // Refresh immediately after a camera cut, a portrait rotation or a
  // significant zoom. The previous projection then has little coverage.
  const cut=angle>.53||Math.abs(camera.aspect-lastAspect)>.27||
   Math.abs(camera.projectionMatrix.elements[5]-lastProjection)>.45;
  const targetY=Math.abs(p.x+802)<115&&Math.abs(p.z+370)<105?lotusLevel:level;
  const interval=Math.max(mobile?139:91,Math.min(320,cost*9));
  if(cut||now-last>=interval*(changed?.62:1)||eye.distanceToSquared(p)>625||targetY!==plane.position.y){
   plane.position.y=targetY;
   plane.updateMatrixWorld();
   inverse.copy(plane.matrixWorld).invert();
   // Use painted façades, boats, bridge decks, foliage and wharf equipment.
   // Exclude city-wide terrain, instanced horizon and the reflecting surface.
   scene.traverseVisible(o=>{
    if(!o.isMesh||o===water||!o.frustumCulled||o.isSkinnedMesh||o.material?.userData.riverWater)return;
    if(o.geometry?.type==='PlaneGeometry'&&o.geometry.parameters.width>500)return;
    o.layers.enable(mirrorLayer);
   });
   const before=renderer.getRenderTarget(),override=scene.overrideMaterial,update=scene.matrixWorldAutoUpdate;
   const shadow=renderer.shadowMap,needs=shadow.needsUpdate,auto=shadow.autoUpdate,xr=renderer.xr.enabled;
   try{
    scene.matrixWorldAutoUpdate=false;
    shadow.needsUpdate=shadow.autoUpdate=false;
    scene.backgroundIntensity=strength;
    scene.overrideMaterial=surface;
    plane.onBeforeRender(renderer,scene,camera);
    u.riverProjection.value.multiplyMatrices(plane.material.uniforms.textureMatrix.value,inverse);
    eye.copy(p);turn.copy(camera.quaternion);
    lastProjection=camera.projectionMatrix.elements[5];lastAspect=camera.aspect;
    last=performance.now();cost=Math.max(last-now,cost*.72);
   }catch(e){
    disabled=true;
    console.warn('水面改用天空反射',e);
    return;
   }finally{
    scene.backgroundIntensity=sky;
    scene.overrideMaterial=override;scene.matrixWorldAutoUpdate=update;
    shadow.autoUpdate=auto;shadow.needsUpdate=needs;renderer.xr.enabled=xr;
    if(renderer.getRenderTarget()!==before)renderer.setRenderTarget(before);
   }
  }
  u.reflectedScene.value=plane.getRenderTarget().texture;
  u.hasReflection.value=amount;
 }
 return {bind,dispose(){field.dispose();surface?.dispose();plane?.geometry.dispose();plane?.dispose();}};
}

export function waterways(scene,net,night,tide=createHuangpuTide()){
 const b=new Batch(),banks=grid(128),hydro=[];
 for(const path of [...net.plan.water,lotus]){
  const kind=basin(path),height=path===lotus?lotusLevel:level,ring=[];
  let area=0;
  for(let i=0,j=path.length-2;i<path.length;j=i,i+=2)area+=path[j]*path[i+1]-path[j+1]*path[i];
  for(let i=0;i<path.length;i+=2){
   const x=path[i],z=path[i+1],j=(i+2)%path.length;
   ring.push([x,z]);
   const dx=path[j]-x,dz=path[j+1]-z;
   const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/65));
   for(let k=0;k<steps;k++){
    const a=x+dx*k/steps,c=z+dz*k/steps,A=a+dx/steps,C=c+dz/steps;
    const pad=kind<0?10:28;
    const bounds=new T.Box3(new T.Vector3(Math.min(a,A)-pad,height-.1,Math.min(c,C)-pad),
                            new T.Vector3(Math.max(a,A)+pad,height+.1,Math.max(c,C)+pad));
    if(kind>=0){
     const winding=Math.sign(area)/Math.max(.001,Math.hypot(dx,dz));
     bounds.shore=[a,c,A,C,-dz*winding,dx*winding];
    }
    banks.add(bounds,a,c,A,C,pad);
   }
  }
  const start=b.p.length;
  flat(b,ring,height);
  for(let j=start;j<b.p.length;j+=3)hydro.push(kind,0,0);
 }
 // Retain the actual water level in each walled filter bed. These are
 // quiet inland surfaces, with no tidal current or navigable ferry edges.
 if(net.works)for(const q of waterworks.rows){
  if(!['rapid','settler','sand'].includes(q.key))continue;
  const start=b.p.length;
  flat(b,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
   const {x,z}=waterworks.world(q.u+a*(q.w/2-.41),q.v+b*(q.d/2-.41));
   return [x,z];
  }),q.h-.297);
  for(let j=start;j<b.p.length;j+=3)hydro.push(-1,0,0);
 }
 const mirror=reflections(scene,net,banks);
 const sheet=meshInto(scene,b,waterMaterial(night,mirror.bind));
 sheet.name='沪上水系 · 黄浦江、支流与园池';
 sheet.geometry.setAttribute('riverProfile',new T.Float32BufferAttribute(hydro,3));
 scene.userData.huangpuTide=tide;
 return {update(t){tide.advance(Math.max(0,t-tide.waveTime));},dispose:mirror.dispose};
}
