import * as T from 'three';
import {streetSunDirection} from '../race-atmosphere.js';

// Match the extra clear-weather range to the actual camera. At 1 km
// roughly 71% of the facade contrast remains. At the clip it is below 2%.
export const horizon=3650;
export const skylineRange=2570;
export function haze(night,altitude=0){
 const clear=T.MathUtils.smoothstep(altitude,20,300);
 return night?.00183-.00077*clear:.00058-.000028*clear;
}

export function daylight(scene,night){
 scene.userData.night=night;
 scene.background=new T.Color(night?0x141c2c:0x83c4fc);
 scene.fog=new T.FogExp2(night?0x192334:0xc0ddfa,haze(night));
 const sun=new T.DirectionalLight(night?0xfff6e4:0xfffefe,night?.53:6.78);
 sun.castShadow=!night;sun.shadow.mapSize.set(1536,1536);
 Object.assign(sun.shadow.camera,{left:-56,right:56,top:56,bottom:-56,near:2,far:320});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.055;sun.shadow.bias=-.00026;
 const hemi=new T.HemisphereLight(night?0xc9d6ff:0xe0efff,night?0x9d7651:0xc4c8cb,night?.56:3.24);
 scene.add(sun,sun.target,hemi);
 return (x,z,alt)=>{
  scene.fog.density=haze(night,alt);
  sun.target.position.set(Math.round(x*10)/10,0,Math.round(z*10)/10);
  sun.position.copy(sun.target.position).addScaledVector(streetSunDirection,174);
 };
}

// The street meshes already have the correct ground footprints and ridge
// heights. Use one instanced shell per distant plot in the same visibility
// decision as the detailed model, so no second layer shows through it.
export const streetRange=498;
export function distantBlocks(scene,plots,night){
 const geo=new T.BoxGeometry(1,1,1),normals=geo.attributes.normal;
 const color=[];
 for(let i=0;i<normals.count;i++){
  if(normals.getY(i)>.5)color.push(.50,.36,.31);
  else color.push(.90,.93,.96);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
 const mat=new T.MeshLambertMaterial({vertexColors:true});
 const o=new T.InstancedMesh(geo,mat,24000);
 o.name='远景街坊';o.frustumCulled=false;o.count=0;
 o.instanceMatrix.setUsage(T.DynamicDrawUsage);
 o.setColorAt(0,new T.Color());
 o.instanceColor.setUsage(T.DynamicDrawUsage);
 scene.add(o);
 const tint={bank:0xc4baaa,shikumen:0x978378,villa:0xc2b7a7,old:0x998e80,shop:0xba9c89,factory:0x946659};
 const scale=new T.Vector3(),tones=new Map(),m=new T.Matrix4(),a=new T.Color();
 for(const [k,c] of Object.entries(tint)){
  tones.set(k,[.80,.94,1.05,1.16].map(s=>new T.Color(c).multiplyScalar(s)));
 }
 const named=new T.Color(0xaf9f8c);
 let cx=Infinity,cz=Infinity,nearby;
 return (x,z,near)=>{
  const outer=night?1370:skylineRange;
  if(Math.hypot(x-cx,z-cz)>165){
   nearby=[...plots.slots.near(x,z,outer+170)];
   cx=x;cz=z;
  }
  let count=0;
  for(const b of nearby){
   if(b.id||!b.h)continue;
   const d=(x-b.x)**2+(z-b.z)**2;
   if(d>outer**2)continue;
   if(b.reserved){
    // A reservation can also be a garden or an empty festival ground.
    if(b.civic||b.futan||b.weihai||b.joffre||b.baxian||b.museum||b.jess||b.huxi||b.wayside||b.pootung||b.foochow||b.kiangse||b.works||b.mercier||!b.name||b.precinct||b.wharf||d<965**2||b.h<4||b.w>90||b.d>85)continue;
   }else if(d<=streetRange**2&&near(b))continue;
   if(count>=o.instanceMatrix.count)continue;
   const h=b.h;
   m.makeRotationY(b.angle);
   m.scale(scale.set(b.w,h,b.d));
   m.setPosition(b.x,h/2-.094,b.z);
   o.setMatrixAt(count,m);
   a.copy(tones.get(b.type)?.[b.model%4]||named);
   o.setColorAt(count++,a);
  }
  o.count=count;
  for(const attr of [o.instanceMatrix,o.instanceColor]){
   attr.clearUpdateRanges();if(count)attr.addUpdateRange(0,count*attr.itemSize);
   attr.needsUpdate=true;
  }
 };
}
