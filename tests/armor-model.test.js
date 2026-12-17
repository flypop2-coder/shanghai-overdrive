import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Box3, Group, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ArmorFlightState } from '../src/armor-flight.js';
import { createIronArmor } from '../src/iron-armor.js';

async function loadArmorModel() {
  const dir = new URL('../dist/assets/models/',import.meta.url);
  const [bytes,json] = await Promise.all([
    readFile(new URL('iron-man.glb',dir)), readFile(new URL('iron-man.json',dir),'utf8'),
  ]);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const {scene:model,animations} = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const root = new Group();
  root.add(model);
  model.animations = animations;
  model.position.y -= new Box3().setFromObject(model,true).min.y;
  const rig = createIronArmor(model,JSON.parse(json));
  return {root,model,rig};
}

test('rendered boot soles clear the deck when standing, starting, reversing and blending into a run', async () => {
  const {root,model,rig} = await loadArmorModel();
  const flight = new ArmorFlightState(0), vertex = new Vector3(), soles = [];
  root.updateMatrixWorld(true);
  model.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    for (let index=0;index<mesh.geometry.attributes.position.count;index+=3) {
      mesh.getVertexPosition(index,vertex).applyMatrix4(mesh.matrixWorld);
      if (vertex.y<.07) soles.push({mesh,index,side:Number(vertex.x>0)});
    }
  });
  assert.ok(soles.length>50);
  let leftLift = 0, rightLift = 0;
  for (const speed of [0,1.65,6,0,-1.35,0]) {
    for (let frame=0;frame<72;frame++) {
      flight.groundSpeed = speed;
      flight.stride({x:0,z:0,heading:0},Math.abs(speed)/60,1/60);
      rig.update(1/60,flight,Math.abs(speed));
      root.updateMatrixWorld(true);
      const low = [Infinity,Infinity];
      for (const {mesh,index,side} of soles) {
        mesh.getVertexPosition(index,vertex).applyMatrix4(mesh.matrixWorld);
        low[side] = Math.min(low[side],vertex.y);
      }
      assert.ok(Math.min(...low)>-.004,`boot beneath deck at ${speed} m/s, frame ${frame}: ${low}`);
      leftLift = Math.max(leftLift,low[0]); rightLift = Math.max(rightLift,low[1]);
    }
  }
  assert.ok(leftLift>.06 && rightLift>.06,'both boots swing freely');
  const joint = name => model.getObjectByName(name).getWorldPosition(new Vector3());
  const hips = model.getObjectByName('Hips');
  for (let phase=0; phase<Math.PI*2; phase+=.095) {
    rig.update(0,{landed:true,height:0,groundSpeed:1.65,runMix:0,stridePhase:phase});
    assert.ok(Math.abs(hips.position.x)<.014 && Math.abs(hips.rotation.z)<.041);
    const gap=joint('RightFoot').x-joint('LeftFoot').x;
    assert.ok(gap>.166 && gap<.22);
  }
  for (const height of [1,30]) {
    rig.update(0,{landed:false,height,forwardSpeed:80});
    const left=joint('LeftFoot'),right=joint('RightFoot');
    assert.ok(right.x-left.x>.22 && right.x-left.x<.27);
    for (const side of ['Left','Right']) {
      const hip=joint(side+'Thigh'), knee=joint(side+'Shin'), foot=joint(side+'Foot');
      assert.ok(foot.z-hip.z>.85 && knee.clone().sub(hip).angleTo(foot.clone().sub(knee))<.105);
    }
  }
  rig.dispose();
});

test('the suit banks its inside shoulder into the actual turning flight path and levels out on release', async () => {
  const {root,model,rig} = await loadArmorModel();
  const joint = name => model.getObjectByName(name).getWorldPosition(new Vector3());
  // Load the actual cruise pose, turn through world headings, and compare the
  // two named anatomical shoulders with the acceleration across the flight path.
  for (const heading of [0, 1.9, -2.4]) {
    for (const speed of [72, -12, 0]) for (const turn of [-1, 1]) {
      const f = new ArmorFlightState(40);
      f.landed = false; f.height = 40; f.forwardSpeed = speed;
      const r = {car:{cruise: Math.abs(speed)*3.6,top:500},heading,yawRate:0};
      f.vx = speed*Math.sin(heading); f.vz = -speed*Math.cos(heading);
      const keys = speed>0 ? {gas:true} : speed<0 ? {reverse:true} : {};
      let sideAcceleration;
      for (let i=0;i<75;i++) {
        const vx=f.vx, vz=f.vz;
        f.advanceHorizontal(r,keys,turn,1/60);
        f.forwardSpeed = f.vx*Math.sin(r.heading)-f.vz*Math.cos(r.heading);
        sideAcceleration=((f.vx-vx)*Math.cos(r.heading)+(f.vz-vz)*Math.sin(r.heading))*60;
        root.rotation.y=-r.heading;
        rig.update(1/60,f);
      }
      const shoulderDifference = joint('LeftUpperArm').y-joint('RightUpperArm').y;
      if (speed) {
        assert.equal(Math.sign(sideAcceleration), Math.sign(speed)*turn);
        assert.ok(shoulderDifference * Math.sign(sideAcceleration)>.035, 'bank into path at '+heading+'/'+speed+'/'+turn);
      } else assert.ok(Math.abs(shoulderDifference)<.005, 'level shoulders while yawing in place');
      for (let i=0;i<105;i++) { f.advanceHorizontal(r,keys,0,1/60); rig.update(1/60,f); }
      assert.ok(Math.abs(joint('LeftUpperArm').y-joint('RightUpperArm').y)<.006, 'returns to level');
    }
  }
  rig.dispose();
});

test('articulated boots lift independently and both armored palms bear on the surveyed ledge before release', async () => {
  const {root,model,rig}=await loadArmorModel();
  const joint=name=>model.getObjectByName(name).getWorldPosition(new Vector3());
  const smooth=(a,b,p)=>{const x=Math.max(0,Math.min(1,(p-a)/(b-a)));return x*x*(3-2*x);};
  const f=new ArmorFlightState(0),rise=1.05,edge=.24,travel=.57;
  let highestLead=0;
  for(let i=0;i<=80;i++){
    const phase=i/80,rootY=rise*smooth(.14,.53,phase),advance=travel*smooth(.48,.94,phase);
    f.traversal.pose={kind:'climb',rise,startY:0,endY:rise,rootY,edge,travel,advance,phase,lead:0};
    root.position.set(0,rootY,-advance);root.updateMatrixWorld(true);rig.update(1/80,f);
    root.updateMatrixWorld(true);
    if(phase>=.20 && phase<=.42){
      for(const side of ['Left','Right']){
        const hand=joint(side+'PalmJet');assert.ok(Math.abs(hand.y-rise)<.046 && hand.z< -edge && hand.z> -edge-.17);
      }
    }
    const lead=joint('LeftFoot'),trail=joint('RightFoot');
    highestLead=Math.max(highestLead,lead.y-trail.y);
    if(phase>.52 && phase<.72) assert.ok(lead.y>rise+.095,'leading heel cleared lip');
  }
  assert.ok(highestLead>.65);
  f.traversal.reset();f.landed=false;f.height=15;f.forwardSpeed=70;
  rig.update(0,f);
  assert.ok(joint('LeftFoot').z-joint('LeftThigh').z>.85);
  rig.dispose();
});

test('boots can rest on separate stair treads and keep their placement when movement stops', async()=>{
  const {root,model,rig}=await loadArmorModel(),f=new ArmorFlightState(1);
  const point=new Vector3(),bottom=side=>{
    const foot=model.getObjectByName(side+'Foot');
    return Math.min(...JSON.parse(meta).bootSupport[side.toLowerCase()].map(p=>foot.localToWorld(point.fromArray(p)).y));
  };
  const meta=await readFile(new URL('../dist/assets/models/iron-man.json',import.meta.url),'utf8');
  f.y=f.floor=1;root.position.y=1;root.updateMatrixWorld(true);
  const sole=x=>x<0?1:.82;
  f.traversal.pose={kind:'stairs',phase:.8,startY:.82,endY:1,rootY:1,rise:.18,edge:.13,advance:.21,travel:.32,lead:0};
  rig.update(1/60,f,0,sole);
  f.traversal.pose=null;
  for(let i=0;i<70;i++)rig.update(1/60,f,0,sole);
  assert.ok(Math.abs(bottom('Left')-1)<.01 && Math.abs(bottom('Right')-.82)<.01,'left/right: '+[bottom('Left'),bottom('Right')]);
  rig.dispose();
});
