import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as tick} from 'node:timers/promises';
import test from 'node:test';
import {Course} from '../src/course.js';
import {CityNetwork,CityDriveCourse} from '../src/city-network.js';
import {LocalStreetNetwork} from '../src/local-street-network.js';
import {RaceState} from '../src/physics.js';
import {raceScenery} from '../src/race-scenery.js';
import {RoadBoundaries} from '../src/road-boundaries.js';
import {opponentSteering,startingPose} from '../src/steering.js';
import {cars} from '../src/ui.js';

const asset = path => JSON.parse(readFileSync(new URL('../dist/assets/'+path,import.meta.url)));
const catalog = asset('routes/catalog.json');
const network = new CityNetwork(catalog.map(({id}) => new Course({
  ...asset(id === 'bund-lujiazui' ? 'track.json' : 'routes/'+id+'/track.json'),id,
})),catalog,asset('city-world/network.json'));
const axles = {wheelbase:2.65,rearZ:1.32,frontZ:-1.33,frontHalfTrack:.8,rearHalfTrack:.8};
network.local = new LocalStreetNetwork(asset('local-streets/network.json'),network);

test('a North Suzhou race can drive through Waibaidu onto the Bund and change navigation with its live grid intact', () => {
  const origin = {road:'north-suzhou',s:34};
  const home = network.road(origin.road), rail = new RoadBoundaries(home);
  const drive = new CityDriveCourse(network,origin);
  drive.followRace(home,rail);
  const race = new RaceState(home,cars.slice(0,4),Array(4).fill(axles),rail,drive);
  const p = race.player, end = {road:'bund-lujiazui',s:85};
  Object.assign(p,startingPose(home,origin.s,0,axles));
  p.heading += Math.PI;
  const legs = network.path(origin,end).legs, grid = [...race.racers], engine = p.engine, roads = [];
  let changed = false;
  // The car departs against the live grid. Allow time to recover if its bumper is hit.
  for (let frame=0; frame<95*60; frame++) {
    const i = legs.findIndex(l => l.road===drive.active.id), leg = legs[i];
    let look = 5.5, s = p.d, road = drive.active;
    for (let j=i; j<legs.length; j++) {
      const l = legs[j], sign = Math.sign(l.to-l.from), remaining = Math.abs(l.to-s);
      road = network.road(l.road);
      if (look <= remaining || j === legs.length-1) { s += sign*Math.min(remaining,look); break; }
      look -= remaining;
      s = legs[j+1].from;
    }
    const target = road.at(s);
    const prev = [p.x,p.z];
    race.step(1/60,{tilt:opponentSteering({at:()=>target},p),gas:p.speed<8,brake:p.speed>9},false);
    assert.ok(Math.hypot(p.x-prev[0],p.z-prev[1])<1.1);
    if (roads.at(-1) !== drive.active.id) roads.push(drive.active.id);
    if (drive.active.id==='waibaidu' && !changed) {
      assert.ok(drive.outsideEvent);
      assert.equal(drive.navigation().place.name,'比赛路线');
      const pose = [p.x,p.z,p.heading,p.speed,p.d];
      const place = network.places.find(e => e.id==='pudong-airport/start');
      drive.setDestination(place);
      assert.deepEqual([p.x,p.z,p.heading,p.speed,p.d],pose);
      assert.equal(drive.navigation().place,place);
      assert.ok(drive.navigation().left>25000);
      changed=true;
    }
    if (leg.road===end.road && p.d>=end.s-1) break;
  }
  assert.deepEqual(roads,['north-suzhou','waibaidu','bund-lujiazui']);
  assert.ok(p.d>=end.s-1 && changed);
  assert.equal(drive.navigation().place.id,'pudong-airport/start');
  assert.ok(drive.eventStation<12 && race.racers[1].d>300);
  assert.equal(p.engine,engine);
  assert.ok(race.racers.every((r,i)=>r===grid[i]));
  assert.equal(race.result,null);
});

test('crossing an original finish and flying away from its road use different progress', () => {
  for (const id of ['north-suzhou','shanghai-circuit']) {
    const road = network.road(id), s = road.length-8, drive = new CityDriveCourse(network,{road:id,s});
    const rail = new RoadBoundaries(road);
    drive.followRace(road,rail);
    let p;
    for (let i=-8;i<=4;i+=.5) {
      const a=road.point(road.length+i);
      p=drive.project(a.x,a.z,p?.d ?? s);
    }
    assert.ok(!drive.outsideEvent && p.d>=road.length);
    // A fast flyer can cross the entire timing plane between two samples.
    drive.track(road,road.length-1.5,road.point(road.length-1.5).x,road.point(road.length-1.5).z,true);
    const gate=road.at(road.length);
    const flight=drive.projectAir(gate.x+gate.tx*4,gate.z+gate.tz*4,road.length-1.5);
    assert.ok(flight.d>=road.length && drive.active===road && !drive.outsideEvent);
    const a=road.at(s,190);
    drive.projectAir(a.x,a.z,p.d);
    assert.ok(drive.outsideEvent);
    assert.ok(drive.navigation());
    const b=road.point(s);
    drive.projectAir(b.x,b.z,drive.location.s);
    assert.equal(drive.outsideEvent,false);
    assert.equal(drive.navigation(),null);
  }
});

test('Huangpu Road can be followed from the North Suzhou grid and navigated back to the same race', () => {
  const home=network.road('north-suzhou'), drive=new CityDriveCourse(network,{road:home.id,s:0});
  drive.followRace(home,new RoadBoundaries(home));
  const exits=network.exitsAt(home.id,0,3).flatMap(n=>n.exits);
  const arm=exits.find(e=>network.road(e.road).name(e.s)==='黄浦路');
  assert.ok(arm);
  const street=network.road(arm.road), dir=arm.s<1 ? 1 : -1;
  const follow=(road,s)=>{
    const p=road.point(s);
    drive.project(p.x,p.z,drive.location.s);
  };
  for(let i=0;i<=40;i+=.5) follow(street,arm.s+dir*i);
  assert.equal(drive.active,street);
  assert.equal(drive.navigation().reachable,true);
  const goal=network.places.find(p=>p.id==='pudong-airport/start');
  drive.setDestination(goal);
  assert.equal(drive.plan.legs[0].road,street.id);
  const last=drive.plan.legs.at(-1), end=network.road(last.road).point(last.to), stop=network.road(goal.road).point(goal.s);
  assert.ok(Math.hypot(end.x-stop.x,end.z-stop.z)<4);
  for(let i=40;i>0;i-=.5) follow(street,arm.s+dir*i);
  for(let s=0;s<30;s+=.5) follow(home,s);
  assert.equal(drive.active,home);
  assert.equal(drive.outsideEvent,false);
  assert.equal(drive.navigation().place,goal);
  assert.ok(drive.eventStation>29);
});

test('a late district cannot replace the current scene after a U-turn, tile failure or exit', async () => {
  let ready, loaded, closed=0;
  const home = {userData:{}}, city = {userData:{readyAt:()=>new Promise(r=>{ready=r;}),close:()=>closed++}};
  const stream=raceScenery(home,()=>new Promise(r=>{loaded=r;})), p={x:0,y:0,z:0};
  assert.equal(stream.update(p,0,true),home);
  loaded(city); await tick();
  stream.update(p,0,false); ready(true); await tick();
  assert.equal(stream.update(p,0,false),home);
  stream.update(p,0,true); ready(false); await tick();
  assert.equal(stream.update(p,0,true),home);
  stream.close();
  assert.equal(closed,1);

  const next=raceScenery(home,()=>new Promise(r=>{loaded=r;}));
  next.update(p,0,true); next.close(); loaded(city); await tick();
  assert.equal(closed,2);

  const usable=raceScenery(home,async()=>city);
  usable.update(p,8,true); await tick(); ready(true); await tick();
  assert.equal(usable.update(p,10,true),city);
  assert.equal(usable.update(p,10,false),home);
  usable.close();
});

test('an aircraft can prepare its departure district while the grid still displays the race scene', async () => {
  const home = {userData:{}}, world = {userData:{readyAt:async () => true}};
  const p = {x:0,y:0,z:0}, scenery = raceScenery(home, async () => world);
  assert.equal(await scenery.prepareDeparture(p,0), world);
  assert.equal(scenery.update(p,0,false,true), home);
  assert.equal(scenery.update({...p,y:60},0,false,true), home);
  assert.equal(scenery.update({...p,x:32},0,true), world);
  scenery.close();
});

test('returning through the bridge keeps the city visible until race scenery is restored', async () => {
  let restore, worldSuspended = 0;
  const home = {userData:{readyAt:() => new Promise(resolve => { restore = resolve; })}};
  const world = {userData:{readyAt:async () => true, suspend:() => worldSuspended++}};
  const p = {x:-976,y:1.235,z:-2147};
  const scenery = raceScenery(home, async () => world);
  assert.ok(await scenery.readyAt(p,0,true));
  assert.equal(scenery.update(p,1,false), world);
  scenery.update(p,2,true);
  restore(true);
  await tick();
  assert.equal(worldSuspended,0);
  assert.equal(scenery.update(p,3,false), world);
  restore(true);
  await tick();
  assert.equal(scenery.update(p,4,false), home);
  assert.equal(worldSuspended,1);
  scenery.close();
});
