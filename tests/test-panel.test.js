import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Course } from '../src/course.js';
import { RaceState } from '../src/physics.js';
import { startingPose } from '../src/steering.js';
import { RoadBoundaries, roadStep } from '../src/road-boundaries.js';
import { CityNetwork, CityDriveCourse } from '../src/city-network.js';
import { LocalStreetNetwork } from '../src/local-street-network.js';
import { pickTeleportRoad, teleportSite } from '../src/map-teleport.js';
import { raceScenery } from '../src/race-scenery.js';
import { cars } from '../src/ui.js';

const dt = 1/60, car = cars[0], axles = {wheelbase:2.8, rearZ:1.4, rearHalfTrack:.85};
const street = new Course({points:[[0,0],[0,-1000]]});
const asset = file => JSON.parse(readFileSync(new URL('../dist/assets/' + file,import.meta.url)));

test('a barrier keeps the car on the pavement with either impact-speed setting', () => {
  const wall = 120, wide = Array.from({length:(wall-street.pavementStart)/roadStep}, () => [-8.55,16]);
  for (const keep of [false,true]) {
    const race = new RaceState(street,[car],[axles],new RoadBoundaries(street,wide));
    race.keepBarrierSpeed = keep;
    race.keepVehicleSpeed = !keep;
    Object.assign(race.player, startingPose(street,wall-car.length/2-.01,12,axles), {speed:30});
    race.step(dt,{},false);
    assert.equal(race.hits,1);
    assert.ok(Math.abs(race.player.d - (wall-car.length/2)) < .003);
    assert.ok(Math.abs(race.player.speed - (keep ? 30-4.8*dt : 0)) < .001);
    race.step(dt,{},false);
    if (keep) assert.ok(Math.abs(race.player.speed-(30-9.6*dt))<.001);
    const back = street.pavementStart + car.length/2;
    Object.assign(race.player,startingPose(street,back+.01,0,axles),{speed:-5});
    race.step(dt,{reverse:true},false);
    assert.equal(race.player.d,back);
    assert.ok(keep ? race.player.speed < -5 : race.player.speed === 0);
  }
});

test('bumper-to-bumper contact transfers momentum along the road with either test-panel setting', () => {
  for (const keep of [false,true]) {
    const race = new RaceState(street,[car,cars[2]],[axles,axles]);
    race.keepVehicleSpeed = keep;
    race.keepBarrierSpeed = !keep;
    Object.assign(race.player,startingPose(street,100,0,axles),{speed:28});
    Object.assign(race.racers[1],startingPose(street,100+(car.length+cars[2].length)/2+.07,0,axles),{speed:12,guideLane:0});
    race.step(dt,{},false);
    assert.equal(race.hits,1);
    assert.equal(race.flash,'车身擦碰');
    assert.ok(Math.abs(race.player.lane-race.racers[1].lane)<.03);
    assert.ok(race.racers[1].speed>12.5);
    if (keep) assert.ok(Math.abs(race.player.speed - (28-4.8*dt)) < .001);
    else assert.ok(race.player.speed>12 && race.player.speed<26);
  }
});

test('map picks use real roads, relocate the same car at road height and replan the current trip', () => {
  const catalog = asset('routes/catalog.json');
  const network = new CityNetwork(catalog.map(({id}) => new Course({...asset(id === 'bund-lujiazui' ?
    'track.json' : 'routes/'+id+'/track.json'),id})),catalog,asset('city-world/network.json'));
  network.local = new LocalStreetNetwork(asset('local-streets/network.json'),network);
  const home = network.road('north-suzhou'), drive = new CityDriveCourse(network,{road:home.id,s:0});
  const rails = new RoadBoundaries(home);
  drive.followRace(home,rails);
  const race = new RaceState(home,[car,cars[1]],[axles,axles],rails,drive);
  const p = race.player, remote = network.road('yanan-central'), station = remote.length*.60;
  const main = remote.at(station);
  assert.equal(pickTeleportRoad(drive,main.x,main.z,20).road,remote.id);
  assert.equal(pickTeleportRoad(drive,-630,-1450,25),null);
  const local = network.local.road('local-0'), side = local.at(local.length/2);
  assert.ok(pickTeleportRoad(drive,side.x,side.z,12).road.startsWith('local-'));
  drive.setDestination(network.places.find(v=>v.id==='pudong-airport/start'));
  const goal = drive.destination, rival = {...race.racers[1]}, position = {road:remote.id,s:station};
  p.speed = 75; p.rearSlip = .6; p.yawRate = .8; race.drifting = race.boosting = true;
  race.time = 23;
  const site = teleportSite(drive,position,race.racers);
  race.teleportPlayer(site);
  assert.equal(race.player,p);
  assert.equal(drive.active,remote);
  assert.equal(drive.destination,goal);
  assert.equal(drive.planAt.road,remote.id);
  assert.equal(race.time,23);
  assert.deepEqual([p.road.y,p.speed,p.yawRate,p.rearSlip,race.drifting,race.boosting],[main.y,0,0,0,false,false]);
  assert.deepEqual(race.racers[1],rival);
  assert.ok(drive.outsideEvent && Number.isFinite(drive.navigation().left));
  const homeSite = teleportSite(drive,{road:home.id,s:6},race.racers);
  assert.ok(homeSite);
  race.teleportPlayer(homeSite);
  assert.ok(Math.hypot(p.x-rival.x,p.z-rival.z) > 5);
  assert.equal(drive.active,home);
  assert.equal(drive.outsideEvent,false);
  assert.equal(drive.eventStation,p.d);
  const x2 = cars.find(v=>v.aircraft);
  const flying = new RaceState(home,[x2],[axles],rails,drive);
  flying.player.flight.y = 140; flying.player.flight.landed = false; flying.player.flight.vz = 12;
  flying.teleportPlayer(site);
  assert.deepEqual([flying.player.flight.y,flying.player.flight.vz,flying.player.flight.landed],[main.y,0,true]);
});

test('a cross-city teleport waits for the requested district, including a second teleport within the city scene',async () => {
  const points = [], world = {userData:{readyAt:async p=>{points.push(p.x); return p.x !== 400;}}};
  const home = {userData:{readyAt:async p=>{points.push(p.x);return true;}}};
  const scenery = raceScenery(home,async()=>world);
  for (const [x,away,ok] of [[800,true,true],[3000,true,true],[400,true,false],[0,false,true]]) {
    assert.equal(await scenery.readyAt({x,y:0,z:0},15,away),ok);
    assert.equal(points.at(-1),x);
  }
  scenery.close();
});
