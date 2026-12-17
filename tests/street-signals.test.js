import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Course} from '../src/course.js';
import {signalAspect,bundMainPlan,bundCrossPlan,scramblePlan} from '../src/traffic-signal-phases.js';
import {signalStops,redLightDistance} from '../src/traffic-signal-stops.js';

test('perpendicular approaches never have green simultaneously and both wait during clearance',()=>{
  for(let t=-100;t<240;t+=.5){
    for(const plan of [0,scramblePlan])assert.ok(signalAspect(t,4,plan)==='red'||signalAspect(t,38,plan)==='red');
    assert.ok(signalAspect(t,4,bundMainPlan)==='red'||signalAspect(t,4,bundCrossPlan)==='red');
  }
  assert.deepEqual([28,29,32,33,34].map(t=>signalAspect(t,0)),['green','amber','red','red','red']);
  for(let t=68;t<86;t++)assert.equal(signalAspect(t,34,scramblePlan),'red');
});
test('a mapped district approach stops on yellow, stays clear after crossing, and releases on green',()=>{
  const data=JSON.parse(readFileSync(new URL('../dist/assets/routes/xintiandi-jingan/track.json',import.meta.url)));
  const road=new Course({...data,id:'xintiandi-jingan'});
  const mark=signalStops(road).find(m=>m.sign===1 && m.s>40);
  assert.ok(mark);
  const time=(t)=>t-mark.phase,front=mark.s-2.5;
  assert.equal(redLightDistance(road,front-7,1,0,time(29.4),5),7);
  assert.equal(redLightDistance(road,front-.04,1,0,time(42),5)<.05,true);
  assert.ok(redLightDistance(road,front+.10,1,0,time(29.4),5)>1);
  assert.ok(redLightDistance(road,front,1,0,time(11),5)>5);
});
