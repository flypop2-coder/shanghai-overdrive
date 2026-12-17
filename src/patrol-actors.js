import {streetLooks} from './street-fashion.js';
import * as T from 'three';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { createPose } from './pedestrian-pose.js';
import { showWardrobe, streetAccessory } from './wukang-show-wardrobe.js';
import {createPassengerVehicle} from './street-passenger-models.js';

function uniform(material) {
  const m=material.clone();
  m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float _showCloth; varying float garment; varying vec3 bindPoint;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngarment=_showCloth;bindPoint=position;');
    shader.fragmentShader='varying float garment; varying vec3 bindPoint;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float fabric=dot(diffuseColor.rgb,vec3(.21,.72,.07));
      if(abs(garment-2.)<.45)diffuseColor.rgb=(.16+.64*fabric)*vec3(.053,.089,.138);
      if(abs(garment-1.)<.45){
        float vest=1.-smoothstep(.159,.215,abs(bindPoint.x));
        vec3 dye=mix(vec3(.37,.58,.75),vec3(.72,.89,.085),vest);
        float band=1.-smoothstep(.011,.021,min(abs(bindPoint.y-1.08),abs(bindPoint.y-1.16)));
        float strap=1.-smoothstep(.017,.028,abs(abs(bindPoint.x)-.09));
        dye=mix(dye,vec3(.89,.91,.87),vest*max(band,strap*step(1.16,bindPoint.y)));
        diffuseColor.rgb=dye*(.36+.64*fabric);
      }`);
  };
  m.customProgramCacheKey=()=>'duty-reflective-vest-v1';
  return m;
}

export function patrolCrowd(parent) {
  const wardrobe=showWardrobe(), actors=new Map(), waiting=new Map(), uniforms=new Map(),retry=new Map();
  const capMaterial=new T.MeshStandardMaterial({color:0xe9eef3,roughness:.56});
  let closed=false;
  function release(actor){
    actor.root.removeFromParent();
    actor.skin.traverse(n=>{if(n.isSkinnedMesh)n.skeleton.dispose()});
  }
  function add(slot,model){
    const root=new T.Group(), skin=cloneRig(model.scene), parts=[];
    root.add(skin);
    skin.traverse(n=>{
      if(!n.isSkinnedMesh)return;
      const levels=model.levels.get(n.geometry);
      if(levels){n.geometry=levels.at(-1);parts.push({mesh:n,levels})}
      if(slot.officer) {
        if(!uniforms.has(n.material))uniforms.set(n.material,uniform(n.material));
        n.material=uniforms.get(n.material);
      }else n.material=wardrobe.material(n.material,slot.seed%streetLooks.length);
    });
    const phone=new T.Object3D(),pose=createPose(root,phone,slot.officer?null:model.gaits);
    if(slot.officer){
      const {mesh,joint}=streetAccessory(model,'cap');
      mesh.material=capMaterial;
      skin.getObjectByName(joint).add(mesh);
    }
    const gait=slot.seed%3;
    const scale=slot.officer?1:.936+.114*((slot.seed*47)%101)/100;
    root.scale.setScalar(scale);
    const actor={root,skin,parts,detail:-1,pose,stride:(pose.stride(gait) || 1.36)*scale,nextPose:0,
      walker:{id:slot.seed%4093,gaitIndex:gait,scale,phone:0,pitch:0,gaze:0}};
    if(slot.officer)actor.walker.handTargets=[null,{x:-.12,y:-.1,z:.20,weight:0}];
    root.name=slot.officer?'路口执勤交警':'街区行人';
    actors.set(slot.key,actor); parent.add(root);
    root.visible=false;
  }
  return {
    present(key){return actors.get(key)?.root.visible || false},
    update(slots,time,camera,compact){
      for(const [key,actor] of actors)if(!slots.has(key)){release(actor);actors.delete(key)}
      for(const [key,slot] of slots){
        if(!actors.has(key)){
          if(!slot.visible)continue;
          const model=slot.officer?2:[4,1,0,6,9,5,8,3,7][slot.seed%9];
          if(!waiting.has(key)&&time>=(retry.get(key)??0)){
            const job=wardrobe.load(model);
            waiting.set(key,job);
            job.then(m=>{if(!closed && slots.get(key)===slot && !actors.has(key))add(slot,m)})
              .catch(()=>retry.set(key,time+8)).finally(()=>{if(waiting.get(key)===job)waiting.delete(key)});
          }
          continue;
        }
        const actor=actors.get(key);
        actor.root.visible=slot.visible;
        if(!slot.visible)continue;
        actor.root.position.set(slot.x,slot.y,slot.z);actor.root.rotation.y=slot.heading;
        if(time<actor.nextPose)continue;
        const dist=Math.hypot(slot.x-camera.x,slot.y-camera.y,slot.z-camera.z);
        const lod=dist<10?0:dist<(compact?25:38)?1:2;
        if(lod!==actor.detail){
          for(const part of actor.parts)part.mesh.geometry=part.levels[lod]??part.levels.at(-1);
          actor.detail=lod;
        }
        actor.nextPose=time+(dist<25?.034:dist<60?.07:compact?.17:.13);
        Object.assign(actor.walker,{heading:slot.heading,travelYaw:slot.heading,phase:slot.steps*2*Math.PI/actor.stride,
          motion:slot.motion,mode:slot.motion>.02?'walk':'watch',y:slot.y});
        if(slot.officer)actor.walker.handTargets[1].weight=Math.min(1,Math.max(0,(slot.gesture-time)*3));
        actor.pose(actor.walker,time);
      }
    },
    dispose(){
      closed=true;for(const actor of actors.values())release(actor);
      actors.clear();waiting.clear();retry.clear();for(const m of uniforms.values())m.dispose();
      capMaterial.dispose();wardrobe.release();
    },
  };
}

function doorBadge(){
  if(!globalThis.document)return null;
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=96;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#152d4d';ctx.textAlign='center';
  ctx.font='bold 56px sans-serif';ctx.fillText('警 察',128,53);
  ctx.font='bold 23px sans-serif';ctx.fillText('P O L I C E',128,83);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function patrolSedan(parent){
  const group=new T.Group();
  const badge=doorBadge(),red=new T.MeshBasicMaterial({color:0xff273a}),blue=new T.MeshBasicMaterial({color:0x448dff});
  const mount=new T.MeshStandardMaterial({color:0x242d3b,roughness:.62});
  const lenses=new T.BoxGeometry(.47,.096,.23),base=new T.BoxGeometry(1.14,.068,.26);
  group.name='道路巡逻警车';group.visible=false;parent.add(group);
  const bar=new T.Mesh(base,mount);bar.position.set(0,1.523,-.12);group.add(bar);
  for(const [x,m] of [[-.29,red],[.29,blue]]){const lamp=new T.Mesh(lenses,m);lamp.position.set(x,.071,0);bar.add(lamp)}
  let closed=false,rig,loading=false,retryAt=0;
  async function load(time){
    loading=true;
    try{
      const car=await createPassengerVehicle('mercedes-amg-eqe',2);
      if(closed){car.dispose();return;}
      rig=car;
      const paint=car.root.material,colour=paint.onBeforeCompile;
      paint.onBeforeCompile=shader=>{
        colour(shader);
        if(!badge)return;
        shader.uniforms.badge={value:badge};
        shader.fragmentShader='uniform sampler2D badge;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          if(vFinish==1.){
            vec3 carBody=vCabinPoint;
            float chevron=mod(carBody.z*.9+carBody.y*1.15,1.);
            float blue=(1.-smoothstep(.03,.06,abs(carBody.y-.60)))+step(carBody.y,.56)*step(.44,chevron);
            diffuseColor.rgb=mix(vec3(.82,.85,.88),vec3(.018,.089,.22),clamp(blue,0.,1.));
            vec2 uv=vec2(.5-sign(carBody.x)*(carBody.z+.27)/1.02,(carBody.y-.69)/.34);
            if(abs(carBody.x)>.65 && all(greaterThan(uv,vec2(0.))) && all(lessThan(uv,vec2(1.)))){
              vec4 ink=texture2D(badge,uv); diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb,ink.a);
            }
          }`);
      };
      paint.customProgramCacheKey=()=>'patrol-eqe-livery';
      group.add(car.root);
    }catch{retryAt=time+2;}finally{loading=false}
  }
  return {group,
    update(p,time,dt,speed,flashing,night){
      if(!rig&&!loading&&time>=retryAt)void load(time);
      group.visible=!!rig;group.position.set(p.x,p.y,p.z);group.rotation.set(0,-p.heading,0,'YXZ');
      group.rotation.x=(p.reverse?-1:1)*Math.atan(p.grade??0);
      rig?.update(dt,{speed,night,braking:speed<.1});
      const t=time%1.15;
      red.color.setHex(flashing && (t<.11|| t>.19&&t<.30)?0xff433d:0x691c26);
      blue.color.setHex(flashing && (t>.55&&t<.66||t>.74&&t<.85)?0x599dff:0x1d315d);
    },
    hide(){group.visible=false;},
    dispose(){closed=true;group.removeFromParent();rig?.dispose();badge?.dispose();for(const a of [red,blue,mount,lenses,base])a.dispose()},
  };
}
