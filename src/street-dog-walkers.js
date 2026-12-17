import * as T from 'three';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { GameModelLoader } from './game-model-loader.js';
import { createPose } from './pedestrian-pose.js';
import { showWardrobe } from './wukang-show-wardrobe.js';
import { siteSeed } from './street-duty.js';

const blockLength=104;
const dogs=[
  {id:'poodle',name:'杏色卷毛贵宾犬',scale:.65,collar:.063,speed:.68},
  {id:'border-collie',name:'黑白边境牧羊犬',scale:1,collar:.088,speed:.93},
];
const folder='assets/city-dogs/';
const clamp=T.MathUtils.clamp;

function walkWidth(road,s,side) {
  return road.walkWidth?.(s,side) ?? 1.65;
}

function laneAt(road,s,side) {
  const edges=road.roadEdges(s), bank=road.parallelSection?.(s);
  const outer=side<0 ? Math.min(edges[0],bank?.left??edges[0]) : Math.max(edges[1],bank?.right??edges[1]);
  const edge=road.walkEdge?.(s,side,outer)??outer;
  const width=walkWidth(road,s,side);
  return {u:edge+side*Math.min(2.05,width*.5),separation:Math.min(.75,width*.5-.24)};
}

// Walk an uninterrupted stretch of paving. Preserve the gaps at side-street
// mouths even if the centre line on either side belongs to the same road.
export function dogWalkStrip(network,road,cell,side) {
  if(!road?.at || !road.roadEdges || road.id==='shanghai-circuit' || cell<0)return null;
  const lo=cell*blockLength+2.5, hi=Math.min((cell+1)*blockLength-2.5,road.length-2.5);
  if(hi-lo<12)return null;
  const opens=road.data?.carriageway?.sideOpenings ?? [];
  const crosses=road.bundSurvey?.crosswalks ?? [];
  const junctions=(network?.exitsAt?.(road.id,(lo+hi)*.5,(hi-lo)*.5+8) ?? []).filter(n=>{
    if (!n.exits) return false;
    const p=road.at(n.s);
    return n.exits.some(e=>{
      const other=network.road(e.road);
      if (!other || other===road) return false;
      const q=other.at(e.s);
      return Math.abs(q.y-p.y)<1.2 && Math.abs(p.tx*q.tz-p.tz*q.tx)>.4;
    });
  });
  let start=null, best=null;
  for(let s=lo;s<=hi+2;s+=2) {
    const p=s<=hi && road.at(s);
    const clear=p && p.y<4.5 && p.y>-.8 && !road.inUnderpass?.(s) && walkWidth(road,s,side)>=1.34 &&
      !/高架|隧道|快速路|高速|匝道|赛道|跑道/.test(road.name?.(s) ?? road.title ?? '') &&
      !opens.some(([a,b,k])=>(!k || k===side) && s>=a-1 && s<=b+1) &&
      !crosses.some(c=>c.corners.some(([along])=>Math.abs(s-along)<3.3)) &&
      !junctions.some(j=>Math.abs(j.s-s)<7);
    if(clear){start??=s;continue;}
    if(start!==null && s-2-start>=9 && (!best || s-2-start>best.end-best.start))best={start,end:s-2};
    start=null;
  }
  if(!best)return null;
  const m=road.at((best.start+best.end)*.5);
  return {...best,road,side,cell,key:road.id+'/'+cell+'/'+side,seed:siteSeed(m.x,m.z)+(side>0?927:0)};
}

// Ease the half-turn while stopped at the end of the walk. The dog's offset
// rotates with its handler, keeping the lead on the same side of the body.
export function dogWalkPose(strip,time) {
  const {start,end,road,side,seed}=strip;
  const speed=1.03+(seed%31)*.006, turn=2.25;
  const duration=(end-start)/speed, half=duration+turn;
  const phase=(time+half*2*((seed%997)/997))%(2*half);
  const second=phase>=half, leg=second?phase-half:phase;
  const turnMix=clamp((leg-duration)/turn,0,1);
  const theta=(Number(second)+turnMix*turnMix*(3-2*turnMix))*Math.PI;
  const station=second?end-Math.min(duration,leg)*speed:start+Math.min(duration,leg)*speed;
  const lane=laneAt(road,station,side), person=road.at(station,lane.u);
  const lead=.49+.16*Math.sin(time*.85+seed);
  const dogS=station+Math.cos(theta)*lead+Math.sin(theta)*lane.separation;
  const dogLane=laneAt(road,dogS,side);
  const dog=road.at(dogS,dogLane.u+Math.cos(theta)*dogLane.separation-Math.sin(theta)*lead*.38);
  const heading=Math.atan2(person.tx,person.tz)+theta;
  return {person,dog,heading,dogHeading:Math.atan2(dog.tx,dog.tz)+theta+.055*Math.sin(time*.95+seed),
    speed:leg<duration?speed:0};
}

function makeLead() {
  const rings=10,sides=6, positions=new Float32Array((rings+1)*sides*3), indices=[];
  for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){
    const a=j*sides+i,b=j*sides+(i+1)%sides;
    indices.push(a,a+sides,b,b,a+sides,b+sides);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
  geometry.setIndex(indices);
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x8b4d36,side:T.DoubleSide}));
  mesh.name='牵引绳';mesh.frustumCulled=false;
  const tangent=new T.Vector3(),normal=new T.Vector3(),binormal=new T.Vector3();
  return {mesh,update(hand,collar){
    const dx=collar.x-hand.x,dy=collar.y-hand.y,dz=collar.z-hand.z;
    const sag=clamp(.37-.19*Math.hypot(dx,dz),.08,.23);
    mesh.position.copy(hand);
    for(let j=0;j<=rings;j++){
      const f=j/rings;
      tangent.set(dx,dy-4*sag*(1-2*f),dz).normalize();
      normal.set(-tangent.z,0,tangent.x).normalize();
      binormal.crossVectors(tangent,normal);
      for(let i=0;i<sides;i++){
        const ang=i*2*Math.PI/sides, w=Math.cos(ang)*.0055,h=Math.sin(ang)*.0055, o=(j*sides+i)*3;
        positions[o]=dx*f+normal.x*w+binormal.x*h;
        positions[o+1]=dy*f-4*sag*f*(1-f)+normal.y*w+binormal.y*h;
        positions[o+2]=dz*f+normal.z*w+binormal.z*h;
      }
    }
    geometry.attributes.position.needsUpdate=true;
  }};
}

function createPair(humanSource,canine,breed,strip,wardrobe) {
  const root=new T.Group(), person=new T.Group(), human=cloneRig(humanSource.scene), skin=cloneRig(canine.scene);
  const palette=strip.seed%6, detail=[];
  human.traverse(n=>{
    if(!n.isSkinnedMesh)return;
    const levels=humanSource.levels.get(n.geometry);
    if(levels){n.geometry=levels.at(-1);detail.push({mesh:n,levels})}
    n.material=wardrobe.material(n.material,palette);
    if(n.morphTargetInfluences?.length)n.morphTargetInfluences[0]=.94;
  });
  person.add(human);
  const pose=createPose(person,new T.Object3D(),humanSource.gaits);
  const hand=human.getObjectByName('RightHand'),neck=skin.getObjectByName('Neck2');
  const walker={id:strip.seed%4093,scale:1,gaitIndex:strip.seed%3,gaze:0,pitch:0,phone:0,
    handTargets:[null,{x:-.23,y:-.67,z:.20,weight:.94,bindPalm:humanSource.gripAxis,
      palm:new T.Vector3(-.20,-.83,.51).normalize()}]};
  const right=new T.Object3D();
  right.name='掌中牵引绳';
  hand.getWorldPosition(right.position).addScaledVector(humanSource.gripAxis,.074);
  hand.worldToLocal(right.position);hand.add(right);
  const ring=new T.Mesh(new T.CylinderGeometry(breed.collar,breed.collar*1.06,.023,18,1,true),
    new T.MeshStandardMaterial({color:breed.id==='poodle'?0x873e29:0x38626b,roughness:.85,side:T.DoubleSide}));
  ring.name='项圈';ring.position.set(0,-.024,-.018);ring.rotation.x=.53;ring.scale.x=.91;
  const clipPoint=new T.Object3D();
  clipPoint.position.set(breed.collar*.7,.012,-breed.collar*.73);
  neck.add(ring);ring.add(clipPoint);
  const leash=makeLead(), dog=new T.Group();dog.add(skin);dog.scale.setScalar(breed.scale);
  dog.name=breed.name;person.name='牵犬行人';root.name='牵犬同行 · '+breed.name;
  root.visible=false;root.add(person,dog,leash.mesh);
  const mixer=new T.AnimationMixer(skin);
  const clips=['Idle','Walk'].map(name=>mixer.clipAction(T.AnimationClip.findByName(canine.animations,name)).play());
  clips[1].time=clips[1].getClip().duration*(strip.seed%17)/17;
  const stride=pose.stride(walker.gaitIndex),palm=new T.Vector3(),end=new T.Vector3();
  let travelled=0,motion=0,oldLod=-1;
  return {root,update(path,floors,time,dt,lod){
    const {heading,dogHeading,speed}=path, a=path.person, b=path.dog;
    person.position.set(a.x,floors[0],a.z);person.rotation.y=heading;
    dog.position.set(b.x,floors[1],b.z);dog.rotation.y=dogHeading;
    if(lod!==oldLod){
      for(const {mesh,levels} of detail)mesh.geometry=levels[lod]??levels.at(-1);
      oldLod=lod;
    }
    motion+=(Number(speed>0)-motion)*-Math.expm1(-dt*7);
    travelled+=speed*dt;
    Object.assign(walker,{heading,travelYaw:heading,phase:travelled*2*Math.PI/stride,
      motion,mode:speed?'walk':'watch',y:person.position.y});
    pose(walker,time);
    clips[0].setEffectiveWeight(1-motion);clips[1].setEffectiveWeight(motion);
    clips[1].setEffectiveTimeScale(Math.max(.32,speed/breed.speed));
    mixer.update(dt);
    root.visible=true;
    right.getWorldPosition(palm);clipPoint.getWorldPosition(end);
    leash.update(root.worldToLocal(palm),root.worldToLocal(end));
  },dispose(){
    root.removeFromParent();mixer.stopAllAction();mixer.uncacheRoot(skin);
    for(const object of [human,skin]){const skels=new Set();object.traverse(n=>{if(n.isSkinnedMesh)skels.add(n.skeleton)});for(const s of skels)s.dispose()}
    for(const mesh of [ring,leash.mesh]){mesh.geometry.dispose();mesh.material.dispose()}
  }};
}

function disposeDog(asset) {
  const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
  asset.scene.traverse(n=>{
    if (!n.isMesh)return;
    geometries.add(n.geometry);if(n.isSkinnedMesh)skeletons.add(n.skeleton);
    for(const m of Array.isArray(n.material)?n.material:[n.material])materials.add(m);
  });
  for(const m of materials){for(const v of Object.values(m))if(v?.isTexture)textures.add(v);m.dispose()}
  for(const v of [...textures,...geometries,...skeletons])v.dispose();
}

export function createStreetDogWalkers({parent,compact,network}) {
  const active=new Map(),assets=new Map(),strips=new Map();
  const loader=new GameModelLoader(),budget=compact?2:3;
  let wardrobe=null,closed=false,time=0,nextPlan=0,previousRoad;
  function fetchDog(breed){
    if(!assets.has(breed.id)){
      const job=loader.loadAsync(folder+breed.id+'.glb').catch(err=>{assets.delete(breed.id);throw err});
      assets.set(breed.id,job);
    }
    return assets.get(breed.id);
  }
  function reset(){
    for(const slot of active.values())slot.pair?.dispose();
    active.clear();strips.clear();previousRoad=null;nextPlan=0;
  }
  function choose(road,s,ear) {
    const centre=Math.floor(s/blockLength), options=[];
    for(let cell=Math.max(0,centre-1);cell<=centre+1;cell++)for(const side of [-1,1]){
      const key=road.id+'/'+cell+'/'+side;
      if(!strips.has(key))strips.set(key,dogWalkStrip(network,road,cell,side));
      const strip=strips.get(key);if(!strip)continue;
      const p=dogWalkPose(strip,time).person;
      const range=Math.hypot(p.x-ear.x,p.y-ear.y,p.z-ear.z);
      if(range<95)options.push({strip,range});
    }
    // Retain visible walkers on the former street when the player takes a turn.
    for(const slot of active.values())if(slot.strip.road!==road && slot.pair?.root.visible){
      const p=slot.last?.person;
      if(p){const range=Math.hypot(p.x-ear.x,p.y-ear.y,p.z-ear.z);if(range<58)options.push({strip:slot.strip,range})}
    }
    options.sort((a,b)=>a.range-b.range);
    const chosen=options.slice(0,budget).map(v=>v.strip);
    for(const [key,slot] of active)if(!chosen.includes(slot.strip)){slot.pair?.dispose();active.delete(key)}
    for(const strip of chosen)if(!active.has(strip.key))active.set(strip.key,{strip,next:0,groundAt:0,retryAt:0,poseTime:time});
    if(strips.size>64){const keep=new Map();for(const strip of chosen)keep.set(strip.key,strip);strips.clear();for(const [k,v] of keep)strips.set(k,v)}
  }
  return {update(dt,frame){
    if(closed)return;
    const road=frame.course?.id==='shanghai-city'?frame.drive?.active:frame.course;
    if(!road?.roadEdges)return reset();
    time+=Math.min(.2,Math.max(0,dt));
    const ear=frame.listener?.position??frame.walker??frame.player;
    if(!ear)return;
    if(time>=nextPlan || previousRoad!==road){
      choose(road,frame.station,ear);nextPlan=time+.55;previousRoad=road;
    }
    for(const slot of active.values()){
      if(time<slot.next)continue;
      const {strip}=slot, path=dogWalkPose(strip,time), a=path.person,b=path.dog;
      const range=Math.hypot(a.x-ear.x,a.y-ear.y,a.z-ear.z), lod=range<11?0:range<34?1:2;
      slot.next=time+(lod===0?0:lod===1?.042:.085);
      if(range>98){if(slot.pair)slot.pair.root.visible=false;continue;}
      if(time>=slot.groundAt){
        slot.groundAt=time+.34;
        const floor=p=>frame.surfaces?.sample?frame.surfaces.sample(p.x,p.z,p.y+.13,.48,.46):{y:p.y+.13,surface:'paving'};
        const h=floor(a),k=floor(b);
        slot.delta=h && k && h.surface!=='asphalt' && k.surface!=='asphalt' && Math.abs(h.y-k.y)<.29 ? [h.y-a.y,k.y-b.y] : null;
      }
      if(!slot.delta){if(slot.pair)slot.pair.root.visible=false;continue;}
      if(!slot.pair && !slot.loading && time>=slot.retryAt){
        const breed=dogs[(strip.cell+Number(strip.side>0))%2];
        wardrobe??=showWardrobe();slot.loading=true;
        Promise.all([wardrobe.load(strip.side<0?0:1),fetchDog(breed)]).then(([model,asset])=>{
          if(closed || active.get(strip.key)!==slot)return;
          slot.pair=createPair(model,asset,breed,strip,wardrobe);parent.add(slot.pair.root);
        }).catch(()=>{slot.retryAt=time+5}).finally(()=>{slot.loading=false});
      }
      if(slot.pair){
        slot.pair.update(path,[a.y+slot.delta[0],b.y+slot.delta[1]],time,Math.min(.16,time-slot.poseTime),lod);
        slot.poseTime=time;
      }
      slot.last=path;
    }
  },reset,count:()=>[...active.values()].filter(v=>v.pair?.root.visible).length,dispose(){
    if(closed)return;closed=true;reset();wardrobe?.release();
    for(const job of assets.values())job.then(disposeDog).catch(()=>{});
    assets.clear();
  }};
}
