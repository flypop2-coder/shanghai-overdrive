import {
  CanvasTexture, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry,
} from 'three';
import {acquireLandmark} from './landmark-model.js';
import {mapAsset} from './course.js';
import allocation from '../dist/assets/routes/pudong-airport/aircraft/parking.json' with {type:'json'};

const base='assets/routes/pudong-airport/aircraft/';
const apronY=.232;
// +Z is aft and -X is port. The source GLB is anchored at the nosewheel.
// doorZ locates the forward passenger door relative to that wheel, in metres.
export const airlinerTypes={
  a320:{name:'中国东方航空 A320-200',length:37.57,span:34.10,diameter:3.95,nose:4.5,doorZ:.85},
  b738:{name:'中国国际航空 737-800',length:39.47,span:35.79,diameter:3.76,nose:4.2,doorZ:.95},
  a359:{name:'中国南方航空 A350-900',length:66.80,span:64.75,diameter:5.96,nose:4.8,doorZ:2.6},
  b77w:{name:'中国国际航空 777-300ER',length:73.86,span:64.80,diameter:6.19,nose:6,doorZ:1.24},
};
export const airlinerCode={a320:'A320',b738:'B737',a359:'A350',b77w:'B777'};

export function airlinerDoor(kind, position, yaw) {
  const {diameter,doorZ}=airlinerTypes[kind];
  const port=-diameter*.5-1.55;
  return {x:position.x+Math.cos(yaw)*port+Math.sin(yaw)*doorZ, y:position.y,
    z:position.z-Math.sin(yaw)*port+Math.cos(yaw)*doorZ};
}

export function airlinerStands(airfield, placement=allocation, airport='PVG') {
  const stands=[];
  for (const {ref,point,heading} of airfield.stands) {
    const kind=placement[ref],type=airlinerTypes[kind];
    if (!type) continue;
    const yaw=-heading*Math.PI/180;
    const stand={ref,key:airport==='PVG'?ref:airport+'/'+ref,airport,kind,name:type.name,length:type.length,span:type.span,
      x:point[0],y:apronY,z:point[1],yaw};
    stand.door=airlinerDoor(kind,stand,yaw);
    stands.push(stand);
  }
  return stands;
}

const mounted=new Map(), borrowed=new Set();
function inScene(group,scene) {
  for(let node=group;node;node=node.parent){
    if(!node.visible)return false;
    if(node===scene || (!scene && node.isScene))return true;
  }
  return false;
}

// The interaction footprint follows the pose of the aircraft, even after
// pushback. Keep open apron between swept wings clear of false prompts.
export function airlinerDistance(point,stand) {
  const {diameter,length,span,nose}=airlinerTypes[stand.kind];
  const dx=point.x-stand.x,dz=point.z-stand.z;
  const c=Math.cos(stand.yaw),s=Math.sin(stand.yaw);
  const side=Math.abs(c*dx-s*dz),aft=s*dx+c*dz+nose;
  const radius=diameter*.5;
  const fuselage=Math.hypot(side,Math.max(radius-aft,0,aft-length+radius))-radius;
  function swept(root,tip,size,halfChord){
    const x=span*size,z=length*(tip-root),v=aft-length*root;
    const t=Math.min(1,Math.max(0,(side*x+v*z)/(x*x+z*z)));
    return Math.hypot(side-t*x,v-t*z)-halfChord*(1-.72*t);
  }
  return Math.max(0,Math.min(fuselage,swept(.42,.64,.5,length*.084),
    swept(.87,.95,.19,length*.042),Math.hypot(point.x-stand.door.x,point.z-stand.door.z)));
}

export function nearestParkedAirliner(point,radius=7,scene,maxHeight=2.8) {
  let nearest=null,best=radius;
  for(const [group,{stands}] of mounted) {
    if(!inScene(group,scene))continue;
    for(const s of stands){
      if(borrowed.has(s.key) || Math.abs(point.y-s.y)>maxHeight ||
        Math.abs(point.x-s.x)>s.length+best || Math.abs(point.z-s.z)>s.length+best)continue;
      const dist=airlinerDistance(point,s);
      if(dist<=best){nearest=s;best=dist;}
    }
  }
  return nearest;
}

const modelUrl=(kind,far=false)=>mapAsset(base+kind+(far?'-far':'')+'.glb');
function findMesh(root) {
  let result;
  root.updateMatrixWorld(true);
  root.traverse(n=>{if(n.isMesh)result=n;});
  return result;
}

function updateBorrowed(key,taken) {
  if(taken)borrowed.add(key);else borrowed.delete(key);
  for(const record of mounted.values())record.refresh();
}

// A lease retains its own reference to the same high-detail source as the parked
// instances. Releasing or reloading the airport tile cannot dispose its buffers.
export async function acquireAirliner(stand) {
  if(!stand || borrowed.has(stand.key))return null;
  const available=[...mounted].some(([group,r])=>inScene(group) && r.stands.includes(stand));
  if(!available)return null;
  updateBorrowed(stand.key,true);
  let source;
  try {
    source=await acquireLandmark(modelUrl(stand.kind));
    const group=new Group(),body=source.original.clone(true);
    const mesh=findMesh(body);
    mesh.material=mesh.material.clone();
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(body);
    group.name=stand.name+' · '+stand.ref+'机位';
    group.position.set(stand.x,stand.y,stand.z);
    group.rotation.y=stand.yaw;
    let held=true;
    return {group,stand,setNight:night=>mesh.material.emissive.setHex(night?0x191c21:0),
      release() {
        if(!held)return;
        held=false;
        group.removeFromParent();
        mesh.material.dispose();
        source.release();
        updateBorrowed(stand.key,false);
      }};
  } catch(error) {
    source?.release();
    updateBorrowed(stand.key,false);
    throw error;
  }
}

function contactShadows(group, stands, poses) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  const grad=ctx.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'rgba(24,22,21,.36)');
  grad.addColorStop(.45,'rgba(24,22,21,.25)');
  grad.addColorStop(1,'rgba(24,22,21,0)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  const mat=new MeshBasicMaterial({map:new CanvasTexture(canvas),transparent:true,depthWrite:false});
  const mesh=new InstancedMesh(new PlaneGeometry(1,1).rotateX(-Math.PI/2),mat,stands.length);
  mesh.name='停机坪客机接触阴影';
  const matrices=stands.map(stand=>{
    const {length,diameter,nose}=airlinerTypes[stand.kind];
    const local=new Matrix4().makeScale(diameter*2.7,1,length*.97);
    local.setPosition(0,.022,length*.49-nose);
    return local.premultiply(poses.get(stand));
  });
  group.add(mesh);
  return {update(){
    mesh.count=0;
    for(let i=0;i<stands.length;i++)
      if(!borrowed.has(stands[i].key))mesh.setMatrixAt(mesh.count++,matrices[i]);
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
  },dispose(){mesh.dispose();mesh.geometry.dispose();mat.map.dispose();mat.dispose();}};
}

export async function createPvgAircraft({airfield,night=false,renderer,placement=allocation,airport='PVG'}) {
  const group=new Group(),stands=airlinerStands(airfield,placement,airport);
  const keys=[...new Set(stands.map(s=>s.kind))];
  const sources=await Promise.allSettled(keys.flatMap(k=>
    [acquireLandmark(modelUrl(k)),acquireLandmark(modelUrl(k,true))]));
  const failure=sources.find(r=>r.status==='rejected');
  const releaseSources=()=>{for(const r of sources)if(r.status==='fulfilled')r.value.release();};
  if(failure){releaseSources();throw failure.reason;}
  const poses=new Map(stands.map(s=>[s,new Matrix4().makeRotationY(s.yaw).setPosition(s.x,s.y,s.z)]));
  const batches=keys.map((key,i)=>{
    const [near,far]=sources.slice(i*2,i*2+2).map(r=>findMesh(r.value.original));
    const assigned=stands.filter(s=>s.kind===key);
    const material=near.material.clone();
    material.map.anisotropy=Math.min(4,renderer?.capabilities?.getMaxAnisotropy()??1);
    const pair=[near,far].map((m,lod)=>{
      const mesh=new InstancedMesh(m.geometry,material,assigned.length);
      mesh.name=airlinerTypes[key].name+(lod?' · 远景':' · 近景');
      mesh.receiveShadow=true;
      group.add(mesh);
      return {mesh,matrices:assigned.map(s=>poses.get(s).clone().multiply(m.matrixWorld))};
    });
    return {assigned,pair,material};
  });
  const shadows=contactShadows(group,stands,poses);
  let lastX=airfield.bounds[0],lastZ=airfield.bounds[1],lastY=0;
  function updateFleet() {
    for(const {assigned,pair} of batches) {
      for(const {mesh} of pair) mesh.count=0;
      assigned.forEach((s,i)=>{
        if(borrowed.has(s.key))return;
        const distance2=(lastX-s.x)**2+(lastZ-s.z)**2+lastY**2;
        const {mesh,matrices}=pair[distance2<460**2?0:1];
        mesh.setMatrixAt(mesh.count++,matrices[i]);
      });
      for(const {mesh} of pair) {
        mesh.visible=mesh.count>0;
        if(mesh.visible){mesh.computeBoundingSphere();mesh.instanceMatrix.needsUpdate=true;}
      }
    }
  }
  function refresh(){updateFleet();shadows.update();}
  mounted.set(group,{stands,refresh});
  group.userData.update=({x,z,y=0})=>{
    if ((x-lastX)**2+(z-lastZ)**2+(y-lastY)**2<20**2) return;
    lastX=x;lastZ=z;lastY=y;
    updateFleet();
  };
  group.name=(airport==='SHA'?'虹桥':'浦东')+'机场停机坪 · 航司客机';
  group.userData.setNight=value=>{
    for(const {material} of batches)material.emissive.setHex(value?0x191c21:0);
  };
  group.userData.dispose=()=>{
    if(!mounted.delete(group))return;
    for(const {pair,material} of batches){
      for(const {mesh} of pair)mesh.dispose();
      material.dispose();
    }
    shadows.dispose();
    releaseSources();
  };
  group.userData.setNight(night);
  refresh();
  return group;
}
