import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Object3D,Vector3} from 'three';

function rig(name) {
  const glb=readFileSync(new URL('../dist/assets/city-cyclist/'+name+'.glb',import.meta.url));
  const bytes=glb.readUInt32LE(12),doc=JSON.parse(glb.toString('utf8',20,20+bytes));
  const data=glb.subarray(bytes+28);
  const nodes=doc.nodes.map(n=>{
    const o=new Object3D();o.name=n.name;
    if(n.translation)o.position.fromArray(n.translation);
    if(n.rotation)o.quaternion.fromArray(n.rotation);
    if(n.scale)o.scale.fromArray(n.scale);
    return o;
  });
  for(const [i,n] of doc.nodes.entries())for(const child of n.children??[])nodes[i].add(nodes[child]);
  const bone=name=>nodes.find(o=>o.name===name);
  function frame(name,at) {
    const clip=doc.animations.find(c=>c.name===name);
    for(const channel of clip.channels){
      const a=doc.accessors[clip.samplers[channel.sampler].output];
      const offset=doc.bufferViews[a.bufferView].byteOffset+(a.byteOffset??0)+at*16;
      nodes[channel.target.node].quaternion.fromArray(new Float32Array(data.buffer,data.byteOffset+offset,4));
    }
  }
  return {bone,frame};
}
test('both shoes follow the actual rotating pedals and both wrists follow steering',()=>{
  const bike=rig('road-bike'),rider=rig('rider'),x=new Vector3(1,0,0);
  for(let i=0;i<=40;i++){
    const angle=i*Math.PI/20;
    bike.bone('cranks').rotation.x=angle;rider.frame('Pedal',i);
    for(const [side,sign] of [['L',1],['R',-1]]){
      const pedal=bike.bone('pedal_'+side);pedal.rotation.x=-angle;
      const contact=pedal.localToWorld(new Vector3(sign*.043,0,0));
      const pitch=(10+sign*7*Math.sin(angle+.24))*Math.PI/180;
      const ankle=contact.add(new Vector3(-sign*.012,.096,-.114).applyAxisAngle(x,pitch));
      assert.ok(ankle.distanceTo(rider.bone('foot_'+side).getWorldPosition(new Vector3()))<.001);
    }
  }
  const bar=bike.bone('handlebar');
  const rest=bar.quaternion.clone(), y=new Vector3(0,1,0);
  for(let i=0;i<=10;i++){
    rider.frame('Steer',i);
    for(const [side,sign] of [['L',1],['R',-1]]){
      bar.quaternion.copy(rest);
      const palm=bar.worldToLocal(new Vector3(sign*.205,.942,.552));
      bar.rotateOnAxis(y,(i/10-.5)*.70);
      const gap=bar.localToWorld(palm).distanceTo(rider.bone('hand_'+side).getWorldPosition(new Vector3()));
      assert.ok(gap>.073 && gap<.09);
    }
  }
});
