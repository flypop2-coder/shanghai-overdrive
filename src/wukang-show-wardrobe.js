import {prepareStreetMesh,dressStreetShader,streetKey,streetLooks} from './street-fashion.js';
import * as T from 'three';
import {fetchRoadSurvey,fetchSurveyBuffer} from './map-tile-json.js';
import { GameModelLoader } from './game-model-loader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const directory = 'assets/routes/bund-lujiazui/people/';
const styles = ['harbor-denim', 'tied-knit', 'blue-shirt', 'plaid-skirt', 'male-tee',
  'gallery-skirt', 'olive-jacket', 'plum-dress', 'male-vest', 'city-trench'];
function styleMaterial(original,variant) {
  const m=original.clone();
  m.envMapIntensity=.68;
  m.name=original.name+' · 武康街头穿搭 '+variant;
  m.onBeforeCompile=shader=>dressStreetShader(shader,original,variant%streetLooks.length,true);
  m.customProgramCacheKey=()=>streetKey(original);
  return m;
}
const loader=new GameModelLoader();
let wardrobe;
function loadWardrobe() {
  return wardrobe ??= Promise.all([
    fetchRoadSurvey(directory+'models.json'),
    fetchSurveyBuffer(directory+'lod-indices.bin'),
    fetchRoadSurvey(directory+'gaits.json?v=3'),
  ]).catch(e=>{wardrobe=null;throw e});
}
function reduceMap(texture, limit, cache) {
  if(!texture || Math.max(texture.image.width,texture.image.height)<=limit)return texture;
  if(!cache.has(texture)){
    const image=document.createElement('canvas');
    const s=limit/Math.max(texture.image.width,texture.image.height);
    image.width=Math.round(texture.image.width*s); image.height=Math.round(texture.image.height*s);
    image.getContext('2d').drawImage(texture.image,0,0,image.width,image.height);
    const t=texture.clone(); t.source=new T.Source(image);t.needsUpdate=true;cache.set(texture,t);
  }
  return cache.get(texture);
}
// Many scan rigs have a single joint for an entire hand. Fit a grip morph
// to each original palm and wrap its fingers around the side of the handset.
function fitGrip(scene) {
  const wrist=scene.getObjectByName('RightHand').getWorldPosition(new T.Vector3());
  const entries=[], points=[];
  scene.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const g=mesh.geometry, pos=g.attributes.position, joints=g.attributes.skinIndex, ws=g.attributes.skinWeight;
    const hand=mesh.skeleton.bones.findIndex(b=>b.name==='RightHand'), list=[];
    for(let i=0;i<pos.count;i++){
      let weight=0;
      for(let j=0;j<4;j++)if(joints.getComponent(i,j)===hand)weight+=ws.getComponent(i,j);
      if(weight<.45)continue;
      const p=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).sub(wrist);
      list.push([i,p]);if(weight>.75)points.push(p);
    }
    if(list.length)entries.push({mesh,list});
  });
  if(points.length<10)return new T.Vector3(.09,-1,.35).normalize();
  const distal=points.slice().sort((a,b)=>b.lengthSq()-a.lengthSq());
  const axis=new T.Vector3();
  const far=Math.ceil(distal.length*.15);
  for(const p of distal.slice(0,far))axis.add(p);
  axis.normalize();
  const side=new T.Vector3(1,0,0), q=new T.Vector3(), acc=new T.Vector3();
  for(let k=0;k<6;k++){
    acc.set(0,0,0);
    for(const p of points){q.copy(p).addScaledVector(axis,-p.dot(axis));acc.addScaledVector(q,q.dot(side))}
    side.copy(acc).normalize();
  }
  const inward=new T.Vector3().crossVectors(side,axis).normalize();
  if(inward.x<0)inward.negate();
  const span=distal[0].dot(axis), knuckle=span*.47;
  for(const {mesh,list} of entries){
    const g=mesh.geometry, a=new Float32Array(g.attributes.position.count*3);
    const inv=new T.Matrix3().setFromMatrix4(mesh.matrixWorld.clone().invert());
    for(const [i,p] of list){
      const r=p.dot(axis)-knuckle;
      if(r<=0)continue;
      const angle=T.MathUtils.clamp(r/(span-knuckle),0,1)*2.35;
      q.copy(axis).multiplyScalar(r*(Math.sin(angle)/angle-1))
        .addScaledVector(inward,r*(1-Math.cos(angle))/angle)
        .addScaledVector(side,-p.dot(side)*Math.min(.21,angle*.11)).applyMatrix3(inv).toArray(a,i*3);
    }
    g.morphTargetsRelative=true;
    g.morphAttributes.position=[new T.BufferAttribute(a,3)];mesh.updateMorphTargets();
  }
  return axis;
}

function disposeOutfit(model) {
  const materials=new Set(),images=new Set();
  model.scene.traverse(n=>{if(n.isSkinnedMesh){materials.add(n.material);n.skeleton.dispose()}});
  for(const levels of model.levels.values())for(const geometry of levels)geometry.dispose();
  for(const m of materials){
    for(const tex of [m.map,m.normalMap])if(tex)images.add(tex);
    m.dispose();
  }
  for(const tex of images){tex.dispose();tex.image?.close?.()}
}
let shared;
export function showWardrobe() {
  if (shared){shared.users++;return shared}
  let retired=false;
  const models=new Map(), pending=new Map(), materials=new Map();
  const load=async index=>{
    const [specs,buffer,clips]=await loadWardrobe();
    const spec=specs.find(s=>s.file===styles[index]+'.glb');
    const gltf=await loader.loadAsync(directory+spec.file+'?v='+spec.version);
    const levels=new Map(), textures=new Map();
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(n=>{
      if(!n.isSkinnedMesh)return;
      const g=n.geometry;
      prepareStreetMesh(n,spec.file);
      const m=n.material;
      m.map=reduceMap(m.map,1024,textures);
      m.normalMap=reduceMap(m.normalMap,384,textures);
      const id=gltf.parser.associations.get(n);
      const lods=[g];
      for(const [off,count,width] of spec.lod[id.meshes+'/'+(id.primitives??0)] ?? []){
        const lod=new T.BufferGeometry();
        for(const [key,att] of Object.entries(g.attributes))lod.setAttribute(key,att);
        lod.setIndex(new T.BufferAttribute(width===2?new Uint16Array(buffer,off,count):new Uint32Array(buffer,off,count),1));
        lod.boundingSphere=g.boundingSphere;lods.push(lod);
      }
      levels.set(g,lods);
      n.computeBoundingSphere();
      n.boundingSphere.radius+=.7;
    });
    const gripAxis=fitGrip(gltf.scene);
    for(const [geometry,levelsForPart] of levels)for(const lod of levelsForPart.slice(1)){
      lod.morphTargetsRelative=geometry.morphTargetsRelative;lod.morphAttributes=geometry.morphAttributes;
    }
    const model={scene:gltf.scene,levels,gaits:clips.clips,name:spec.name,index,gripAxis};
    if(retired)disposeOutfit(model);
    else models.set(index,model);
    return model;
  };
  shared={models,users:1, release(){
    if(--this.users>0)return;
    retired=true;
    for(const model of models.values())disposeOutfit(model);
    for(const material of materials.values())material.dispose();
    models.clear();pending.clear();materials.clear();shared=null;
    for(const part of ornaments.values())part.geometry.dispose();
    for(const phone of phones.values())phone.dispose();
    ornaments.clear();phones.clear();metal.dispose();
  },load(index){
    if(!pending.has(index))pending.set(index,load(index).catch(e=>{pending.delete(index);throw e}));
    return pending.get(index);
  },material(m,v){
    const key=m.uuid+':'+v;
    if(!materials.has(key))materials.set(key,styleMaterial(m,v));
    return materials.get(key);
  }};
  return shared;
}

function batchPart(geometries, geometry, color, x=0,y=0,z=0,faceFront=false) {
  if(faceFront)geometry.rotateX(Math.PI/2);
  geometry.translate(x,y,z);
  const geom=geometry.index?geometry.toNonIndexed():geometry;
  geom.deleteAttribute('uv');geom.clearGroups();
  const attr=geom.attributes.position,array=new Float32Array(attr.count*3),c=new T.Color(color);
  for(let i=0;i<attr.count;i++)c.toArray(array,i*3);
  geom.setAttribute('color',new T.BufferAttribute(array,3));geometries.push(geom);
}
const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.48,roughness:.34});
const phones=new Map();
export function handset(max,finish) {
  const id=Number(max)*4+finish;
  if(!phones.has(id)){
    const w=max?.078:.0719, h=max?.1634:.15, d=.00875, parts=[];
    const tint=[0x353637,0xc8c8c7,0xb0c0c7,0x744553][finish];
    batchPart(parts,new RoundedBoxGeometry(w,h,d,3,.004),tint);
    batchPart(parts,new RoundedBoxGeometry(w-.005,.043,.0037,3,.0017),tint,0,h/2-.026,d/2+.0012);
    for(const [x,y] of [[-.016,.010],[-.016,-.010],[.001,0]]){
      batchPart(parts,new T.CylinderGeometry(.00829,.00829,.0026,16),0x686c73,x,h/2-.026+y,.009,true);
      batchPart(parts,new T.CylinderGeometry(.0068,.0068,.0010,16),0x141b29,x,h/2-.026+y,.0106,true);
      batchPart(parts,new T.CircleGeometry(.0023,10),0x294054,x+.0009,h/2-.026+y+.001,.01116);
    }
    batchPart(parts,new T.CircleGeometry(.0034,12),0xd8cfb3,w*.32,h/2-.013,.0076);
    batchPart(parts,new T.CircleGeometry(.0034,12),0x23252a,w*.32,h/2-.036,.0076);
    batchPart(parts,new RoundedBoxGeometry(w-.003,h-.003,.0012,2,.00058),0x171a21,0,0,-.00445);
    // A portrait camera finder, shutter button and the display cutout face the user.
    const panel=new T.PlaneGeometry(w-.006,h-.009);panel.rotateY(Math.PI);
    batchPart(parts,panel,0x5d7588,0,0,-.00508);
    const shutter=new T.CircleGeometry(.0067,16);shutter.rotateY(Math.PI);
    batchPart(parts,shutter,0xe3e5e3,0,-h*.38,-.00514);
    batchPart(parts,new RoundedBoxGeometry(.018,.0048,.0005,2,.0002),0x101318,0,h*.433,-.0052);
    const geometry=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());phones.set(id,geometry);
  }
  const mesh=new T.Mesh(phones.get(id),metal);mesh.name=max?'iPhone 18 Pro Max':'iPhone 18 Pro';
  return mesh;
}

const ornaments=new Map();
export function streetAccessory(model, style){
  // Build in bind-pose body coordinates, then attach the one-piece accessory
  // to the anatomical joint. Different scans have different collar/eye lines.
  const key=model.index+':'+style;
  if(!ornaments.has(key)){
    const root=model.scene, neck=root.getObjectByName('Neck'), head=root.getObjectByName('Head');
    const crown=new T.Box3();
    root.traverse(n=>{if(n.isSkinnedMesh){n.geometry.computeBoundingBox();crown.union(n.geometry.boundingBox)}});
    const front=(x,y,fallback)=>{
      let depth=-Infinity;
      root.traverse(n=>{
        if(!n.isSkinnedMesh)return;
        const pos=n.geometry.attributes.position;
        for(let i=0;i<pos.count;i++)if(Math.abs(pos.getX(i)-x)<.022&&Math.abs(pos.getY(i)-y)<.021)
          depth=Math.max(depth,pos.getZ(i));
      });
      return Number.isFinite(depth)?depth:fallback;
    };
    const pieces=[];
    const chain=(points,r,color)=>{
      const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      batchPart(pieces,new T.TubeGeometry(curve,20,r,5,false),color);
    };
    let joint=neck;
    if(style==='cap'){
      joint=head;
      const y=crown.max.y-.088, z=head.getWorldPosition(new T.Vector3()).z;
      const cap=new T.SphereGeometry(1,18,9,0,Math.PI*2,0,Math.PI*.52);
      cap.scale(.091,.102,.108);
      batchPart(pieces,cap,0x272c36,0,y,z);
      const peak=new T.SphereGeometry(1,18,5);
      peak.scale(.094,.007,.085);peak.rotateX(.12);
      batchPart(pieces,peak,0x343944,0,y-.004,z+.078);
      batchPart(pieces,new RoundedBoxGeometry(.017,.016,.002,1,.0008),0xcec5aa,-.024,y+.035,z+.100);
    }else if(style==='shades'){
      joint=head;
      const y=crown.max.y-.121, z=front(0,y,head.getWorldPosition(new T.Vector3()).z+.085);
      for(const side of [-1,1]){
        const lens=new RoundedBoxGeometry(.059,.033,.008,3,.004);
        lens.rotateZ(side*.055);lens.rotateY(side*.19);
        batchPart(pieces,lens,0x292a31,side*.033,y,z+.001);
        chain([[side*.060,y+.008,z],[side*.072,y+.004,z-.028],[side*.083,y,z-.084]],.0027,0x6c6b72);
      }
      chain([[-.015,y+.006,z+.003],[0,y+.011,z+.001],[.015,y+.006,z+.003]],.0031,0x9da1a3);
    }else{
      joint=root.getObjectByName('Chest');
      const top=neck.getWorldPosition(new T.Vector3()).y+.018;
      const nodes=[[-.080,top,.008],[-.086,top-.047,.056],[-.056,top-.098,.095],[0,top-.145,.11],[.056,top-.098,.095],[.086,top-.047,.056],[.080,top,.008]];
      for(const n of nodes)n[2]=front(n[0],n[1],n[2])+.0032;
      chain(nodes,.0029,0xc7c5c3);
      const [,y,z]=nodes[3];
      batchPart(pieces,new RoundedBoxGeometry(.008,.042,.003,2,.0014),0xd1d0cf,0,y-.018,z+.001);
      batchPart(pieces,new RoundedBoxGeometry(.031,.007,.003,2,.0014),0xd1d0cf,0,y-.014,z+.002);
    }
    const geometry=mergeGeometries(pieces,false);pieces.forEach(p=>p.dispose());
    geometry.applyMatrix4(joint.matrixWorld.clone().invert());
    ornaments.set(key,{geometry,joint:joint.name});
  }
  const {geometry,joint}=ornaments.get(key);
  const mesh=new T.Mesh(geometry,metal);mesh.name=style==='cap'?'软顶棒球帽':style==='shades'?'窄框墨镜':'十字银坠细链';
  return {mesh,joint};
}
