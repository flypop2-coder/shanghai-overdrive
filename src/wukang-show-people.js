import {streetLooks} from './street-fashion.js';
import * as T from 'three';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { streetRunPace } from './pedestrian-behavior.js';
import { createPose } from './pedestrian-pose.js';
import { showWardrobe, streetAccessory, handset } from './wukang-show-wardrobe.js';

const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const unit=i=>{const n=Math.sin(i*91.3458+13.391)*47453.5453;return n-Math.floor(n)};
const ease=(low,high,v)=>T.MathUtils.smoothstep(v,low,high);
const target=()=>({x:0,y:0,z:0,weight:0,palm:new T.Vector3()});
const palmUp=new T.Vector3(-.35,.5,.79).normalize();
const palmIn=new T.Vector3(.48,.79,.31).normalize();
const idlePalm=new T.Vector3(0,-.93,.36);

const winterOutfits=[9,0,6,1,9,8,3,6,0,9,2,1,6];
const springOutfits=[0,1,2,3,4,5,6,7,8,9,9,0,6];
export function createShowPerson(slot,edition='january'){
  const age=14+Math.floor(unit(slot.id+171)*12);
  const scale=(.965+.07*unit(slot.id+31))*(age<17?.955:1);
  const route=slot.path?.length>1?slot.path:null;
  const path=route?.map(([x,z])=>({x,z,s:0}));
  if(path)for(let i=1;i<path.length;i++)
    path[i].s=path[i-1].s+Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z);
  const outfits=slot.action==='run'?[0,2,4,6,8]:edition==='january'?winterOutfits:springOutfits;
  return {slot,age,scale,model:outfits[(slot.id*7+Math.floor(slot.id/9))%outfits.length],
    palette:Math.floor(unit(slot.id+241)*streetLooks.length),path, walkSpeed:1.04+.28*unit(slot.id+5),
    runSpeed:streetRunPace(unit(slot.id+5)),
    heading:Math.PI-slot.heading,x:slot.x,y:slot.y??.12,z:slot.z, way:0,
    look:unit(slot.id+7)*Math.PI*2,crossing:0,waited:0,green:false,motion:0,step:slot.phase??0};
}
export function advanceShowPerson(w,dt,t,walkSignal,vehicles){
  const {slot,path}=w;
  const oldX=w.x,oldZ=w.z;
  if(path){
    const running=slot.action==='run', span=path.at(-1).s;
    const speed=running?w.runSpeed:w.walkSpeed;
    // Accelerate away and brake before the pavement ends. Rotate while
    // stationary so a runner does not cover ground facing the wrong way.
    const ramp=Math.min(running?1.12:.48,span/speed);
    const duration=span/speed+ramp, pause=running?4.1:2.8, half=duration+pause;
    const phase=(t+(slot.phase??0)+unit(slot.id)*span)%(2*half);
    const outward=phase<half, age=outward?phase:phase-half;
    const time=Math.min(age,duration);
    let covered;
    if(time<ramp)covered=speed*time*time/(2*ramp);
    else if(time>duration-ramp)covered=span-speed*(duration-time)**2/(2*ramp);
    else covered=speed*(time-ramp/2);
    const station=outward?covered:span-covered;
    let i=1;while(i<path.length-1&&path[i].s<station)i++;
    const a=path[i-1],b=path[i],f=T.MathUtils.clamp((station-a.s)/(b.s-a.s||1),0,1);
    w.x=T.MathUtils.lerp(a.x,b.x,f);w.z=T.MathUtils.lerp(a.z,b.z,f);
    const facingForward=(age>duration+pause*.32)?!outward:outward;
    w.way=Math.atan2(b.x-a.x,b.z-a.z)+(facingForward?0:Math.PI);
    if(!w.positioned){
      // People are already distributed along their route on entry. Start a
      // moving runner in the matching pose instead of sliding out of idle.
      const fraction=Math.max(0,Math.min(1,time/ramp,(duration-time)/ramp));
      w.heading=w.way;w.motion=Math.min(1,speed*fraction/1.10);
    }
  }else if(slot.action==='wait'){
    w.green=Boolean(walkSignal?.(slot.signalKey));
    if(slot.crossing){
      const [endX,endZ]=slot.crossing,dx=endX-slot.x,dz=endZ-slot.z,span=Math.hypot(dx,dz);
      // Check the whole crossing before leaving the curb and finish the traverse
      // if the signal changes mid-crossing. Hold at the other curb until red.
      if(w.crossing===0&&!w.green){w.waited+=dt;w.leftCurb=false}
      if(w.crossing===1&&!w.green){w.waited+=dt;w.leftCurb=true}
      const intoRoad=w.green&&w.waited>.3+unit(slot.id)*1.4;
      if((intoRoad||w.crossing>0&&w.crossing<1)&&span>.3){
        const reverse=!!w.leftCurb;
        const step=(reverse?-1:1)*dt*w.walkSpeed/span;
        const nx=w.x+dx*step,nz=w.z+dz*step;
        if(!vehicles.some(v=>Math.hypot(v.x-nx,v.z-nz)<3.7)){
          w.crossing=T.MathUtils.clamp(w.crossing+step,0,1);
          w.x=slot.x+dx*w.crossing;w.z=slot.z+dz*w.crossing;
          w.way=Math.atan2(reverse?-dx:dx,reverse?-dz:dz);
          w.waited=0;
        }
      }
    }
  }
  const speed=Math.hypot(oldX-w.x,oldZ-w.z)/Math.max(.001,dt);
  const walking=dt>0&&w.positioned&&speed>.035&&speed<Math.max(w.runSpeed,w.walkSpeed)+.15;
  if(w.positioned)w.motion=T.MathUtils.damp(w.motion,walking?Math.min(1,speed/1.10):0,9,dt);
  w.positioned=true;
  if(walking)w.step+=Math.hypot(oldX-w.x,oldZ-w.z);
  if(w.motion>.08)w.heading+=turn(w.heading,w.way)*(-Math.expm1(-7*dt));
  else if(path)w.heading+=turn(w.heading,w.way)*(-Math.expm1(-3*dt));
}
function gesture(w,actor,t,near,byId,dt){
  const {slot}=w,s=t+w.look,move=w.motion;
  const arms=actor.walker.handTargets;
  const left=arms[0],right=arms[1];
  const wave=Math.sin(s*2.35),breath=Math.sin(s*.97);
  const relax=.5+.5*Math.sin(s*1.17);
  const other=byId.get(slot.partnerId);
  let gaze=.14*Math.sin(s*.67),pitch=.032*breath,roll=0,phone=false;
  function set(a,x,y,z,weight,palm){
    const k=-Math.expm1(-dt*9);
    a.x=T.MathUtils.lerp(a.x,x,k);a.y=T.MathUtils.lerp(a.y,y,k);a.z=T.MathUtils.lerp(a.z,z,k);
    a.weight=T.MathUtils.lerp(a.weight,weight,k);a.palm.lerp(palm,k).normalize();
  }
  // The skin looks down local +Z; +X is the actor's left shoulder.
  let lx=.19,ly=-.52,lz=.19,lw=0, lp=idlePalm;
  let rx=-.19,ry=-.52,rz=.19,rw=0,rp=idlePalm;
  if(slot.action==='selfie'){
    const raised=.5+.5*Math.sin(s*.58), review=1-ease(.06,.65,raised);
    rx=-.27-review*.015;ry=.025+.036*wave-review*.32;rz=.51-.17*review;
    rw=1;rp=palmIn;phone=true;
    lx=.16;ly=-.27+.10*relax;lz=.14;lw=.42;
    gaze=-.25+.04*wave;pitch=-.085+review*.29;roll=.095*Math.sin(s*.52);
  }else if(slot.action==='photo'){
    const lowered=.6*(1-ease(-.98,-.76,Math.sin(s*.41)));
    rx=-.084;ry=-.125-.32*lowered;rz=.335;rw=1;rp=palmIn;
    lx=.085;ly=ry+.026;lz=.344;lw=.98;lp=palmUp;phone=true;
    pitch=.045+.16*lowered;
  }else if(slot.action==='chat'){
    const partnerKey=other?Math.min(slot.id,other.slot.id):slot.id;
    const speech=Math.sin(t*.91+partnerKey*.6)*(other&&slot.id>other.slot.id?-1:1);
    const speaking=ease(-.32,.38,speech);
    rx=-.19-.055*wave;ry=-.39+.13*speaking+.06*Math.sin(s*3.9);rz=.12+.18*speaking;rw=.18+.78*speaking;rp=palmUp;
    lx=.20+.03*breath;ly=-.38+.047*wave;lz=.17;lw=.2+.56*speaking;lp=palmUp;
    gaze=other?T.MathUtils.clamp(turn(w.heading,Math.atan2(other.x-w.x,other.z-w.z)),-.7,.7):0;
    pitch=.024+Math.sin(t*3.35+w.look)*(.026+.072*(1-speaking));
  }else if(slot.action==='wait'&&move<.1){
    // A red light gives enough time to look down at the phone, then check
    // the signal again. On green the arms lower before the first step.
    const check=w.green?0:ease(-.67,.32,breath);
    rx=-.11;ry=-.28;rz=.25;rw=check;rp=palmIn;phone=check>.13;
    lx=.12;ly=-.33;lz=.24;lw=check*ease(-.32,.8,wave);
    pitch=.38*check-.075*(1-check);
  }else if(slot.action==='watch'){
    lw=.46;lx=.14;ly=-.43;lz=.18;
  }
  if(near&&(slot.action==='watch'||slot.action==='photo'||slot.action==='walk')){
    const azimuth=Math.atan2(near.x-w.x,near.z-w.z),offset=turn(w.heading,azimuth);
    gaze=T.MathUtils.clamp(offset,-.94,.94);
    if(slot.action!=='walk' && Math.abs(offset)>.45)w.heading+=offset*(-Math.expm1(-dt*.84));
  }
  set(left,lx,ly,lz,lw,lp);set(right,rx,ry,rz,rw,rp);
  const walker=actor.walker;
  walker.gaze=T.MathUtils.damp(walker.gaze,gaze,7,dt);walker.pitch=T.MathUtils.damp(walker.pitch,pitch,7,dt);
  Object.assign(walker,{heading:w.heading,travelYaw:w.way,mode:move>.08?'walk':'watch',motion:move,phase:w.step*Math.PI*2/(actor.stride*w.scale),y:w.y});
  actor.root.position.set(w.x,w.y,w.z);actor.root.rotation.y=w.heading;
  actor.pose(walker,t);
  actor.phone.visible=phone && actor.detail<2;
  for(const part of actor.parts)if(part.mesh.morphTargetInfluences)
    part.mesh.morphTargetInfluences[0]=phone?right.weight:0;
  if(actor.phone.visible){
    actor.root.worldToLocal(actor.hand.getWorldPosition(actor.phone.position));
    // The signed wrist-to-grip vector follows the same anatomical palm
    // direction used by the IK solver, including the hand's forward reach.
    actor.phone.position.addScaledVector(right.palm,.085);
    actor.phone.position.y+=.014;
    actor.phone.rotation.set(pitch-.08,slot.action==='selfie'?.32:0,slot.action==='photo'?Math.PI*.5:roll,'YXZ');
  }
}

export async function createWukangShowPeople(scene,slots,compact=false,edition='january'){
  const assets=showWardrobe();
  const initial=await Promise.allSettled([0,6,9].map(i=>assets.load(i)));
  if(initial.every(r=>r.status==='rejected')){assets.release();throw new Error('车聚人群模型未能加载')}
  const group=new T.Group();group.name='武康路跑车 Show · 街头观众';scene.add(group);
  const people=slots.map(slot=>createShowPerson(slot,edition)),byId=new Map(people.map(w=>[w.slot.id,w]));
  const crossingWalkers=people.filter(w=>w.slot.action==='wait' && w.slot.crossing);
  const active=new Map(),pool=new Map(),skeletons=new Set();
  const bound=compact?27:42,range=compact?108:145;
  const proj=new T.Matrix4(),frustum=new T.Frustum(),ball=new T.Sphere(new T.Vector3(),1);
  const focus=new T.Vector3(Infinity,Infinity,Infinity);
  const shadowBase=new T.CircleGeometry(1,12).rotateX(-Math.PI/2);
  const shadow=new T.InstancedMesh(shadowBase,new T.MeshBasicMaterial({color:0x332e2a,transparent:true,opacity:.21,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),bound);
  shadow.name='观众脚下投影'; shadow.count=0;shadow.frustumCulled=false;shadow.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(shadow);const footprint=new T.Object3D();
  let closed=false,time=0,next=0;
  // Three shared outfits are enough to enter immediately. Decode the rest
  // in small batches to leave headroom for street tiles and supercar models.
  (async()=>{
    for(const pair of [[1,4],[2,3],[5,7],[8]]){
      if(closed)break;
      await Promise.allSettled(pair.map(i=>assets.load(i)));
    }
  })();
  const available=()=>{
    const first=initial.find(r=>r.status==='fulfilled');
    return first.value;
  };
  function attach(w){
    const model=assets.models.get(w.model)??available();
    const gait=!!(w.path||w.slot.crossing);
    const key=model.index+'/'+Boolean(gait);
    let a=pool.get(key)?.pop();
    if(!a){
      const root=new T.Group(),skin=cloneRig(model.scene);
      root.add(skin);const parts=[];
      skin.traverse(n=>{
        if(!n.isSkinnedMesh)return;
        parts.push({mesh:n,material:n.material,lods:model.levels.get(n.geometry)});
        n.castShadow=false;skeletons.add(n.skeleton);
      });
      const dummy=new T.Object3D();
      const pose=createPose(root,dummy,gait?model.gaits:null);
      a={root,skin,parts,pose,model,key,detail:-1,hand:skin.getObjectByName('RightHand'),walker:{
        handTargets:[target(),target()],motion:0,phone:0,gaze:0,pitch:0}};
      group.add(root);
    }
    const acc=w.slot.id%5===0?'shades':w.slot.id%5===2?'cap':w.palette===0||w.slot.id%5===3?'chain':null;
    if(a.ornament){a.ornament.removeFromParent();a.ornament=null}
    if(acc){
      const {mesh,joint}=streetAccessory(model,acc);
      a.skin.getObjectByName(joint).add(mesh);a.ornament=mesh;
    }
    a.phone?.removeFromParent();
    a.phone=handset(w.slot.id%2===0,w.slot.id%4); a.phone.visible=false;a.root.add(a.phone);
    a.walker.handTargets[1].bindPalm=model.gripAxis;
    group.add(a.root);a.walker.id=w.slot.id;a.walker.scale=w.scale;a.walker.gaitIndex=w.slot.action==='run'?3:w.slot.id%3;a.pose.reset();
    for(const part of a.parts)part.mesh.material=assets.material(part.material,w.palette);
    a.root.userData.person={id:w.slot.id,age:w.age,action:w.slot.action,outfit:model.name,accessory:acc,phone:a.phone.name};
    a.root.name=model.name;a.root.visible=true;a.root.scale.setScalar(w.scale);
    a.root.position.set(w.x,w.y,w.z);a.root.rotation.y=w.heading;
    for(const arm of a.walker.handTargets){arm.weight=0;arm.palm.copy(idlePalm);arm.x=0;arm.y=-.37;arm.z=.15}
    a.detail=-1;a.lastPose=-Infinity;a.stride=a.pose.stride(a.walker.gaitIndex);
    active.set(w,a);
  }
  function recycle(w,a){
    if(!pool.has(a.key))pool.set(a.key,[]);
    pool.get(a.key).push(a);a.root.removeFromParent();a.root.visible=false;active.delete(w);
  }
  function select(camera){
    camera.updateWorldMatrix(true,false);
    frustum.setFromProjectionMatrix(proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const near=[];
    for(const w of people){
      ball.center.set(w.x,w.y+.88,w.z);
      const d=ball.center.distanceToSquared(camera.position);
      if(d<range*range && (d<14*14||frustum.intersectsSphere(ball)))
        near.push([d-(active.has(w)?28:0),w]);
    }
    near.sort((a,b)=>a[0]-b[0]);
    const visible=new Set(near.slice(0,bound).map(row=>row[1]));
    for(const [w,a] of active)
      if(!visible.has(w)||(a.model.index!==w.model&&assets.models.has(w.model)))recycle(w,a);
    for(const w of visible)if(!active.has(w))attach(w);
  }
  return {
    group,
    crossingOccupied(key) {return crossingWalkers.some(w=>w.slot.signalKey===key && w.crossing>.025 && w.crossing<.975);},
    update(dt,camera,player,cars=[],walkSignal){
      if(closed||!camera)return;
      time+=dt;
      const vehicles=player?[player,...cars]:cars;
      for(const w of people)advanceShowPerson(w,dt,time,walkSignal,vehicles);
      if(time>=next||camera.position.distanceToSquared(focus)>64){next=time+.24;focus.copy(camera.position);select(camera)}
      let n=0;
      for(const [w,a] of active){
        const dx=w.x-camera.position.x,dz=w.z-camera.position.z,d=dx*dx+dz*dz;
        const level=d<(compact?6:10)**2?0:d<(compact?22:40)**2?1:2;
        if(level!==a.detail){
          for(const part of a.parts)part.mesh.geometry=part.lods[level]??part.lods[0];
          if(a.ornament)a.ornament.visible=level<2;
          a.detail=level;
        }
        const interval=d<16**2?.028:d<38**2?.052:.12;
        if(time-a.lastPose>=interval){
          const elapsed=Number.isFinite(a.lastPose)?Math.min(.25,time-a.lastPose):.7;
          let closest, distance=20**2;
          for(const v of vehicles){
            const ds=(v.x-w.x)**2+(v.z-w.z)**2;
            if(ds<distance){closest=v;distance=ds}
          }
          gesture(w,a,time,closest,byId,elapsed);a.lastPose=time;
        }
        footprint.position.set(w.x,w.y+.014,w.z);footprint.rotation.y=w.heading;
        footprint.scale.set(.26*w.scale,1,.19*w.scale);footprint.updateMatrix();
        shadow.setMatrixAt(n++,footprint.matrix);
      }
      shadow.count=n;if(n)shadow.instanceMatrix.needsUpdate=true;
    },
    dispose(){
      if(closed)return;
      closed=true;scene.remove(group);
      for(const s of skeletons)s.dispose();
      shadowBase.dispose();shadow.material.dispose();shadow.dispose();
      group.clear();active.clear();pool.clear();assets.release();
    }
  };
}
