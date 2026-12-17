import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {Scene,Vector3} from 'three';
import {createHuangpuTraffic} from '../src/huangpu-traffic.js';
import {huangpuChannel} from '../src/huangpu-channel.js';
import {carryWithVessel} from '../src/vessel-decks.js';
import {waterTest} from '../src/flight.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {riverCatalog,shoreBuildings,riverLocation} from '../src/pujiang-sites.js';
import {bridgeCurve,bridgeSections} from '../src/hui-bridge.js';
import {ferryStops,ferrySite,bridgeRuns,cycleAccess,quayWalk,approaches,gongping,taitong} from '../src/taigong-site.js';
import {lower,upper,cabinFloor} from '../src/taigong-boat.js';
import {crossing,sailAt,scheduleCrossing} from '../src/taigong-crossing.js';
import {createTaigong} from '../src/taigong-service.js';

const asset=p=>JSON.parse(readFileSync(new URL('../dist/assets/city-world/'+p+'.json',import.meta.url)));
const wet=waterTest(asset('flight-water').tiles['0_-3']);
function legs(walk,path,start,end){
  for(const [line,initial,target] of [[path,start,end],[path.toReversed(),end,start]]){
    let y=initial;
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[a,b]=line[i],n=Math.ceil(Math.hypot(x-a,z-b)/.121);
      for(let j=0;j<=n;j++){
        const u=x+(a-x)*j/n,v=z+(b-z)*j/n,h=walk.sample(u,v,y);
        assert.ok(h&&Math.abs(h.y-y)<.23,'step at '+[u,v,y,h?.y]);
        y=h.y;
      }
    }
    assert.ok(Math.abs(y-target)<.23);
  }
}

test('runners and cyclists share one seam at each of the three forks with no folded deck triangles',()=>{
  const runs=bridgeSections();
  const area=([x,z],[u,v],[a,b])=>(u-x)*(b-z)-(v-z)*(a-x);
  for(const [i,run] of runs.entries()){
    const w=i===2?3:2;
    for(let j=1;j<run.length;j++){
      const a=run[j-1],b=run[j];
      assert.ok(a.d<b.d);
      assert.ok(area(a.f(-w),b.f(-w),a.f(w))>0);
      assert.ok(area(b.f(w),a.f(w),b.f(-w))>0);
    }
  }
  for(const [cycle,walk,reverse] of [[0,1,false],[0,1,true],[3,4,false]]){
    const fromEnd=r=>reverse?runs[r].toReversed():runs[r];
    const a=fromEnd(cycle),b=fromEnd(walk);
    for(let j=0;j===0||a[j-1].shared;j++){
      assert.deepEqual(a[j].f(-2),b[j].f(2));
      assert.equal(a[j].y,b[j].y);
    }
    if(cycle===3||reverse){
      const common=runs[2].at(reverse?0:-1);
      assert.deepEqual(a[0].f(2),common.f(3));
      assert.deepEqual(b[0].f(-2),common.f(-3));
      assert.deepEqual(a[0].f(-2),common.f(-.11));
    }
  }
});

test('landings and all branches of the Taitong bridge connect on foot without blocking the ferry hall',t=>{
  const {entries}=asset('landmarks/catalog'),catalog=riverCatalog(entries);
  for(const id of ferrySite.replaceIds){
    assert.ok(shoreBuildings.has(id));
    assert.equal(catalog.filter(e=>e.replaceIds?.includes(id)).length,1);
    assert.ok(!catalog.some(e=>e.surveyIds?.includes(id)));
  }
  const scene=new Scene(),walls=scene.userData.walls=new StreetAcoustics();
  const banks=[shoreModel('ferry',false),shoreModel('park',false)];
  t.after(()=>banks.forEach(site=>site.release()));
  for(const site of banks){
    scene.add(site.group);
    site.setNight(true);site.setNight(false);
    walls.addModel(site.barriers);
    for(const b of site.buildings??[])addBuildingWalls(walls,b.ring,[],b.base,b.height);
    for(const child of site.group.children)if(child.geometry)
      for(const attr of Object.values(child.geometry.attributes))assert.ok(attr.array.every(Number.isFinite),child.name);
  }
  scene.userData.walkBase=-.1;
  for(const [h,ring,base,,holes,id] of asset('tiles/0_-3').b)
    if(!shoreBuildings.has(id))addBuildingWalls(walls,ring,holes,base,h);
  scene.updateMatrixWorld();
  const walk=createWalkSurfaces({network:{nearby:()=>[]},scene,survey:{extent:[0,-3072,1024,-2048],wet}});
  for(const [j,line] of approaches.entries()){
    const {center,level}=ferryStops[j];
    assert.ok(riverLocation(...center).includes('渡口'));
    assert.ok(Math.abs(walk.sample(...center,level).y-level)<.01);
    legs(walk,line,.14,.36);
    const f=j?taitong:gongping;
    for(const u of [-7.42,7.42])legs(walk,[f(u,j?18:-10.5),f(u,j?0:5.6),f.gate],.19,.36);
  }
  legs(walk,cycleAccess,.15,.14);legs(walk,quayWalk,.1,.12);
  for(const rows of bridgeRuns){
    const c=bridgeCurve(rows),n=Math.ceil(c.length/.14);
    legs(walk,Array.from({length:n+1},(_,i)=>c.at(c.length*i/n).f(0)),rows[0][2],rows.at(-1)[2]);
  }
  assert.ok(walk.sample(498.66,-2230.48,5)?.y>4.8);
  assert.ok(walk.sample(498.66,-2230.48,.21)?.y<.27);
  assert.ok(walk.sample(493,-2251,.15)?.y>.2);
  assert.equal(walk.sample(...taitong(4.1,11),.15),null);
});

test('the ferry meets both end gates and the complete 26.8 by 9.6 m hull stays on the Huangpu',()=>{
  const {duration,length}=crossing();
  assert.ok(length>650&&length<680&&duration>160&&duration<180);
  for(const [d,p] of [[0,gongping],[duration,taitong]]){
    const {x,z,yaw,velocity}=sailAt(d);
    assert.ok(Math.hypot(x-p.berth[0],z-p.berth[1])<.001);
    assert.ok(Math.abs(yaw-p.yaw)<.0001&&Math.abs(velocity)<.001);
  }
  for(let t=0;t<=duration;t+=.125){
    const {x,z,yaw,velocity}=sailAt(t),c=Math.cos(yaw),s=Math.sin(yaw);
    const back=sailAt(duration-t,true);
    assert.ok(Math.hypot(back.x-x,back.z-z)<.001&&Math.abs(velocity+back.velocity)<.01);
    assert.ok(velocity<=4.111&&Math.abs(yaw-sailAt(t+.125).yaw)<.023);
    for(const u of [-4.8,0,4.8])for(const d of [-13.4,0,13.4]){
      const X=x+u*c+d*s,Z=z-u*s+d*c;
      assert.ok(wet(X,Z)&&huangpuChannel(X,Z),[X,Z,t].join());
    }
  }
});

test('both timetables clear the simulated through traffic at different departure times',t=>{
  const fleet=createHuangpuTraffic(new Scene());
  t.after(()=>fleet.dispose());
  let delayed=0;
  for(const reverse of [true,false])for(let i=0;i<96;i++){
    const seconds=i*28.62,plan=scheduleCrossing(seconds,reverse,fleet.crossingClear);
    assert.ok(plan);
    if(plan.delay)delayed++;
    for(let u=.11;u<plan.duration;u+=.44){
      const p=sailAt(u,reverse,plan.rate);
      assert.ok(fleet.crossingClear(seconds+plan.delay+u,p.x,p.z,28));
    }
  }
  assert.ok(delayed>0);
});

test('upper and lower decks connect by the same sixteen treads in both directions',()=>{
  for(const sign of [-1,1]){
    let y=sign>0?lower:upper;
    const levels=new Set();
    for(let j=0;j<=180;j++){
      const h=cabinFloor(3.02,sign*(j/22.5-4),y);
      assert.ok(Math.abs(h-y)<.184);
      levels.add(h.toFixed(3));y=h;
    }
    assert.equal(levels.size,17);
    assert.ok(Math.abs(y-(sign>0?upper:lower))<.002);
  }
  for(const y of [lower,upper]){
    for(let z=-12.8;z<12.8;z+=.12)assert.equal(cabinFloor(0,z,y),y);
    assert.equal(cabinFloor(0,13.3,y),null);
    assert.equal(cabinFloor(-4.55,7,y),null);
  }
  assert.equal(cabinFloor(-2,0,upper),null);
});

function crossingScene(t,index){
  const scene=new Scene(),fleet=createHuangpuTraffic(scene);
  const foot={x:ferryStops[index].center[0],z:ferryStops[index].center[1],y:.36,heading:0,boat:null};
  const driver={foot,state:'walking',velocity:new Vector3()};
  const old=fleet.decks.walk,ferry=createTaigong(scene,driver,{notice(){}},fleet,foot);
  let seconds=0;
  function tick(dt){
    seconds+=ferry.multiplier()*dt;
    ferry.update(seconds,-1.42+1.08*Math.cos(seconds*.11));
    if(foot.boat)carryWithVessel(foot.boat,foot);
    ferry.handoff(dt);
    if(foot.boat&&!driver.inTender){
      const h=fleet.decks.walk(foot.x,foot.z,foot.y);
      assert.ok(h&&Math.abs(h.y-foot.y)<.002&&h.boat===foot.boat);
    }
  }
  function until(done){
    for(let i=0;i<9000;i++){tick(.071);if(done())return;}
    assert.fail('crossing timed out');
  }
  function choose(action){
    assert.ok(ferry.menu()?.options?.some(([id])=>id===action),action);
    ferry.action(action);
  }
  tick(0);
  t.after(()=>{
    ferry.dispose();assert.equal(fleet.decks.walk,old);fleet.dispose();
    assert.equal(scene.children.length,0);assert.ok(!driver.inTender);
  });
  return {ferry,driver,foot,tick,until,choose};
}
for(const start of [0,1])test('board, change levels, accelerate, disembark and return from '+ferryStops[start].id,t=>{
  const {ferry,driver,foot,tick,until,choose}=crossingScene(t,start);
  for(const target of [1-start,start]){
    choose('ferry-board');until(()=>!!foot.boat);
    choose('ferry-rate');assert.equal(ferry.multiplier(),4);
    choose('ferry-level');until(()=>!driver.inTender);
    assert.ok(Math.abs(foot.y-ferry.boat.frame.y-upper)<.001);
    ferry.setNight(true);
    tick(.08);
    until(()=>ferry.menu()?.options?.some(([action])=>action==='ferry-leave'));
    assert.equal(ferry.multiplier(),1);
    choose('ferry-leave');until(()=>!foot.boat);
    assert.deepEqual([foot.x,foot.z],ferryStops[target].center);
    assert.equal(foot.y,.36);ferry.setNight(false);
  }
});
test('a passenger arriving by road at the opposite end can call the ferry without moving the parked car',t=>{
  const {foot,until,choose,driver,ferry}=crossingScene(t,0);
  [foot.x,foot.z]=taitong.gate;
  choose('ferry-call');choose('ferry-rate');
  until(()=>ferry.menu()?.options?.some(([id])=>id==='ferry-board'));
  assert.ok(!foot.boat&&!driver.inTender);
  choose('ferry-board');assert.ok(driver.inTender);
});
