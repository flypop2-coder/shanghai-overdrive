import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {airlinerCanExit,newAirlinerFlight,stepAirliner} from '../src/airliner-flight.js';
import {runwayAt} from '../src/pvg-map.js';

const fields=['routes/pudong-airport','shanghai/hongqiao'].map(dir=>JSON.parse(readFileSync(
  new URL('../dist/assets/'+dir+'/airfield.json',import.meta.url))));
const environment={runwayAt:(x,z)=>fields.map(field=>runwayAt(field.runways,x,z)).find(Boolean)};
function run(f,t,input){
  for(let i=0;i<Math.round(60*t);i++)stepAirliner(f,input,1/60,environment);
}
function place(runway,kind){
  const dx=runway.b[0]-runway.a[0],dz=runway.b[1]-runway.a[1],length=Math.hypot(dx,dz);
  return newAirlinerFlight({kind,x:runway.a[0]+dx/length*70,z:runway.a[1]+dz/length*70,
    y:.255,yaw:-Math.atan2(dx,-dz)});
}

test('ground steering, braked stopping and low-speed pushback are separate from airborne flight',()=>{
  const jet=place(fields[0].runways[0],'a320');
  run(jet,4,{ascend:true,right:true});
  assert.equal(jet.landed,true);assert.equal(jet.speed,0);const initial=jet.heading;
  run(jet,4,{reverse:true,right:true});assert.ok(jet.speed< -2&&jet.speed>=-3.8);
  assert.ok(jet.heading<initial);assert.equal(airlinerCanExit(jet),false);
  run(jet,2,{brake:true});assert.ok(airlinerCanExit(jet));
  const x=jet.x,z=jet.z;
  stepAirliner(jet,{gas:true},.1,{...environment,blocked:()=>true});
  assert.deepEqual([jet.x,jet.z,jet.speed],[x,z,0]);
});
test('all four types lift off, descend onto a real runway and stop at both Shanghai airports',()=>{
  for(const field of fields)for(const kind of ['a320','b738','a359','b77w']){
    const runway=field.runways[0],jet=place(runway,kind);
    for(let i=0;i<2700&&jet.y<22;i++)stepAirliner(jet,{gas:true,ascend:true},1/60,environment);
    assert.ok(!jet.landed&&jet.y>=22,kind+' did not take off');
    assert.equal(airlinerCanExit(jet),false);
    const climb={x:jet.x,z:jet.z};let touchdown;
    for(let i=0;i<2200&&!jet.landed;i++)
      touchdown=stepAirliner(jet,{descend:true},1/60,environment)??touchdown;
    assert.ok(touchdown?.startsWith('已接地'),kind+' did not land');
    assert.ok(Math.hypot(jet.x-climb.x,jet.z-climb.z)>50);
    run(jet,24,{handbrake:true});assert.ok(airlinerCanExit(jet));assert.equal(jet.y,.255);
  }
});
test('an airborne turn banks into the turn and the recovery returns to the same departure stand',()=>{
  const jet=place(fields[1].runways[0],'b738');
  run(jet,28,{gas:true,ascend:true});const before=jet.heading;
  run(jet,4,{gas:true,right:true});assert.ok(jet.roll<0 && jet.heading>before);
  const prior=jet.home;
  const message=stepAirliner(jet,{},.016,{...environment,blocked:()=>true});
  assert.equal(message,'已返回出发机位');assert.equal(airlinerCanExit(jet),true);
  assert.deepEqual([jet.x,jet.z],[prior.x,prior.z]);
});
