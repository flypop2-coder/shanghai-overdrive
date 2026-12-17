import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createShowPerson, advanceShowPerson } from '../src/wukang-show-people.js';
import { CityDriveCourse } from '../src/city-network.js';
import { cityGuidance } from '../src/city-map.js';
import { showStory } from '../src/wukang-show-story.js';
import { createShowTraffic } from '../src/wukang-show-traffic.js';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';

const assets=new URL('../dist/assets/',import.meta.url);
const layout=JSON.parse(readFileSync(new URL('streets/hengfu/show-layout.json',assets)));

test('the Wukang meet keeps the crossing, chat partners and display spaces in the shared map',()=>{
  assert.ok(layout.parking.length>=100);
  const {graph}=loadNetwork(fileURLToPath(assets));
  const west=layout.parking.filter(p=>graph.road(p.road).name()==='淮海西路');
  const traffic=createShowTraffic(layout);
  assert.ok(west.length>traffic.all.length/2);
  assert.equal(graph.road(layout.spawn.road).name(),'淮海西路');
  for(const p of west){
    const road=graph.road(p.road);
    assert.equal(road.data.osmWays[0],p.way);
    const nearest=road.closest(p.x,p.z,0,road.length);
    const q=road.at(nearest.s),lane=(p.x-q.x)*(-q.tz)+(p.z-q.z)*q.tx;
    assert.ok(Math.abs(lane-(road.width/2-2.98))<.19);
    assert.ok(road.roadEdges(nearest.s)[1]-lane>2.67,'cycle lane outside display bay');
  }
  assert.ok(layout.people.length>=200);
  assert.deepEqual(new Set(layout.people.map(p=>p.action)),new Set(['selfie','chat','photo','wait','walk','watch','run']));
  const byId=new Map(layout.people.map(p=>[p.id,p]));
  for(const p of layout.people){
    if(p.action==='chat') assert.equal(byId.get(p.partnerId)?.partnerId,p.id);
    if(p.action==='wait') assert.ok(layout.signals.some(s=>s.key===p.signalKey)&&p.crossing.length===2);
  }
  for(const r of layout.routes){
    assert.ok(r.length>1400);
    for(const stop of r.signals)assert.ok(stop.s>=0&&stop.s<r.length&&layout.signals.some(s=>s.key===stop.key));
  }
});

test('the tour navigates directly along the Huaihai streets to the mansion photo crossing',()=>{
  const {main,graph}=loadNetwork(fileURLToPath(assets));main.local=graph;
  const start=layout.spawn,drive=new CityDriveCourse(main,start,layout.destination);
  const nav=drive.navigation();
  assert.ok(nav.reachable&&nav.left>420&&nav.left<650);
  assert.deepEqual([...new Set(drive.plan.legs.map(l=>main.road(l.road).name()))],['淮海西路','淮海中路']);
  assert.match(cityGuidance(drive,{d:start.s,heading:start.heading},nav),/直行进入淮海中路/);
  const road=graph.road(layout.destination.road);
  const paths=new Set(createShowTraffic(layout).moving.map(car=>car.path));
  for(const path of paths){
    if(!path.stops.some(stop=>stop.key==='mansion'))continue;
    const lane=[17,32,52,75,87].map(s=>road.at(s,road.trafficLane(s,true,1)));
    const nearest=lane.map(()=>Infinity);
    for(let s=0;s<path.length;s+=.3){
      const [x,z]=path.position(s);
      lane.forEach((q,i)=>{nearest[i]=Math.min(nearest[i],Math.hypot(q.x-x,q.z-z));});
    }
    assert.ok(nearest.every(d=>d<.22),'the parade follows the measured lane past the arcade');
  }
});

test('the parked player can watch the parade for ten minutes without the four parade circuits locking up',()=>{
  const {graph}=loadNetwork(fileURLToPath(assets)), start=layout.spawn;
  const q=graph.road(start.road).at(start.s);
  const player={...q,x:q.x-q.tz*start.lane,z:q.z+q.tx*start.lane,car:{width:2.04,length:4.85},road:q,speed:0};
  const traffic=createShowTraffic(layout);
  const prev=new Map(),laps=new Set();
  let passes=0;
  for(let i=0;i<6000;i++){
    traffic.step(.1,i*.1,player);
    if(i%5)continue;
    assert.ok(!traffic.contact(player),'spawn must stay clear');
    for(const c of traffic.moving){
      const dx=c.x-player.x,dz=c.z-player.z,ahead=dx*Math.sin(player.heading)-dz*Math.cos(player.heading);
      const old=prev.get(c);
      if(old?.ahead<0 && ahead>=0 && Math.hypot(dx,dz)<20)passes++;
      if(old && c.s+20<old.s)laps.add(c.path);
      prev.set(c,{ahead,s:c.s});
    }
  }
  assert.equal(laps.size,layout.routes.length,'each circuit completes a lap');
  assert.ok(passes>=22,'repeat pass-bys continue at the show entrance');
  assert.ok(traffic.moving.filter(c=>c.speed>1).length>=5,'traffic still advances after ten minutes');
  const sources=traffic.audible({...player,y:1.65},2);
  assert.ok(sources.length<=2&&sources.every(c=>c.engine.spec));
  assert.equal(new Set(traffic.all.map(c=>c.id)).size,traffic.all.length);
});


test('joggers travel at their own running pace, turn at rest and stay on surveyed sidewalk paths',()=>{
  const slots=layout.people.filter(s=>s.action==='run');
  assert.ok(slots.length>=4);
  for(const slot of slots){
    const results=[];
    for(const rate of [30,120]){
      const p=createShowPerson(slot),dt=1/rate;
      let peak=0,stopped=0;
      for(let i=0;i<=rate*30;i++){
        const {x,z}=p;
        advanceShowPerson(p,dt,i*dt,()=>false,[]);
        if(!i)continue;
        const speed=Math.hypot(x-p.x,z-p.z)/dt;
        peak=Math.max(peak,speed);
        if(speed>.96*p.runSpeed)assert.ok(p.motion>.8&&p.step>0);
        if(speed<.001)stopped++;
      }
      assert.ok(peak>3.13&&peak<4.22);
      assert.ok(stopped>rate);
      results.push(p);
    }
    assert.ok(Math.hypot(results[0].x-results[1].x,results[0].z-results[1].z)<.001);
  }
});

test('the two editions finish by watching a passing car or framing the mansion on foot',()=>{
  const spot=layout.destination;
  const {x,z}=spot,visitor={x,z,speed:0,surface:'paving'},look={x:spot.lookAt[0]-x,z:spot.lookAt[1]-z};
  const jan=showStory('january',spot),feb=showStory('february',spot);
  jan.step(2,visitor,false,[],look);
  assert.match(jan.caption,/稍候/);
  jan.step(2,visitor,false,[{x,z,speed:7}],look);
  assert.match(jan.caption,/已过街/);
  feb.step(2,visitor,false,[],look);
  feb.step(2,{...visitor,surface:'asphalt'},true,[],look);
  feb.step(2,visitor,true,[],{x:-look.x,z:-look.z});
  assert.match(feb.caption,/下车/);
  feb.step(2,visitor,true,[],look);
  assert.match(feb.caption,/取景完成/);
});
