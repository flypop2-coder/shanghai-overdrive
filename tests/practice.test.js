import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cars } from '../src/ui.js';
import { routeIds } from '../src/campaign.js';
import { practiceSetup, practiceGrid, practiceCars } from '../src/practice.js';
import { Course } from '../src/course.js';
import { RaceState } from '../src/physics.js';

const player=cars.find(car=>car.id==='gt3');
const layout={wheelbase:2.48,rearZ:1.2,rearHalfTrack:.81};
function session(routeId,config) {
  const asset = routeId==='bund-lujiazui'?'track.json':'routes/'+routeId+'/track.json';
  const course = new Course(JSON.parse(readFileSync(new URL('../dist/assets/'+asset,import.meta.url))));
  const grid=practiceGrid(player,practiceSetup(config));
  return new RaceState(course,grid,grid.map(()=>layout));
}
test('saved practice setup supports solo, inclusive cap and retaining each reserved entry',()=>{
  assert.deepEqual(practiceSetup(null),practiceSetup());
  const setup=practiceSetup({count:70,slots:[{car:'chiron',driver:'gu'}]});
  assert.equal(setup.count,21);
  const full=practiceSetup({count:21});
  assert.equal(new Set(full.slots.map(s=>s.driver)).size,21);
  assert.equal(practiceSetup({...setup,count:0}).slots[0].car,'chiron');
  assert.equal(practiceGrid(player,practiceSetup({...setup,count:-3})).length,1);
  assert.ok(practiceCars.every(car=>!car.twoWheeler&&!car.aircraft));
  assert.equal(practiceSetup({slots:[{car:'xpeng-x2',driver:'bad'}]}).slots[0].car,'gt3');
});
test('22 copies of one car spawn separately and all 21 AI drivers move on each Shanghai course',()=>{
  const slots=Array.from({length:21},()=>({car:player.id,driver:'lu'}));
  for(const routeId of routeIds) {
    const race=session(routeId,{count:21,slots});
    assert.equal(race.rank,22,routeId);
    assert.equal(new Set(race.racers.map(r=>r.id)).size,22);
    assert.ok(race.racers.every(r=>r.model===player.id));
    for(const [i,r] of race.racers.entries()) for(const other of race.racers.slice(i+1))
      assert.ok(Math.hypot(other.x-r.x,other.z-r.z)>5.1,routeId+' '+i);
    const distances=race.racers.map(r=>r.d);
    for(let f=0;f<90;f++) race.step(1/60,{},false);
    assert.ok(race.racers.slice(1).every((r,i)=>Number.isFinite(r.x+r.z+r.guideLane) && r.d>distances[i+1]+1),routeId);
  }
});
test('swapping the driver in the same grid slot actually changes the pace of the same car',()=>{
  const run=driver=>{
    const race=session('shanghai-circuit',{count:1,slots:[{car:'sf90',driver}]});
    for(let i=0;i<360;i++) race.step(1/60,{},false);
    return race.racers[1];
  };
  const novice=run('lin'),pro=run('gu');
  assert.ok(pro.speed>novice.speed*1.2);
  assert.ok(pro.d>novice.d+13);
  assert.ok(pro.car.rival.corner>novice.car.rival.corner);
  assert.ok(pro.car.rival.speed>novice.car.rival.speed);
});
