import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Vector3 } from 'three';
import { CarDriver } from '../src/driver-control.js';
import { Course } from '../src/course.js';
import { RaceState } from '../src/physics.js';
import { cars } from '../src/ui.js';

const dt = 1 / 60;
function makeDriver(traffic = false) {
  const course = new Course({points:[[0,0],[0,-800]], stages:[[0,'起点']]});
  const entrants = traffic ? [cars[0],cars[1]] : [cars[0]];
  const axles = { wheelbase: 2.8, rearZ: 1.4, rearHalfTrack: .85 };
  const race = new RaceState(course, entrants, entrants.map(() => axles));
  const vehicle = new Group();
  vehicle.userData.car = {dimensions: new Vector3(2,1.24,4.8)};
  const root = new Group();
  const avatar = {root, setCockpit(){}, pose(p){ this.last = p; }};
  const door = {seat:[-.36,.32,.1],outside:[-1.5,0,.32],side:-1,setOpen(t){ this.aperture=t; }};
  const surfaces = { sample(x,z,y){ return {y:0,road:course,s:-z}; } };
  const driver = new CarDriver({vehicle,door,avatar,surfaces,race,shadow:{update(){}}});
  const step = (keys = {}, heading = 0) => {
    race.step(dt,driver.state==='stopping' ? {brake:true} : keys,driver.state!=='stopping',driver.holdingCar);
    vehicle.position.set(race.player.x,0,race.player.z);
    vehicle.rotation.y = -race.player.heading;
    driver.update(dt,keys,heading,false);
  };
  vehicle.position.set(race.player.x,0,race.player.z);
  driver.update(0,{},0,false);
  const advance = (seconds,keys,heading) => { for(let i=0;i<seconds*60;i++) step(keys,heading); };
  return {driver,door,avatar,race,surfaces,advance,vehicle};
}

test('leaving and boarding open the door before the body moves and close it afterwards', () => {
  const {driver,door,avatar,race,advance} = makeDriver(true);
  const p = race.player, start = [p.x,p.z,p.d], aiStart = race.racers[1].d;
  assert.equal(driver.interact(),true);
  advance(.6,{gas:true,boost:true}); assert.ok(door.aperture>.60 && avatar.last.seat===1);
  advance(.80); assert.ok(door.aperture===1 && avatar.last.seat<1);
  advance(1.7); assert.equal(driver.state,'walking'); assert.equal(door.aperture,0);
  assert.equal(avatar.last.seat,0); assert.ok(driver.canEnter());
  assert.deepEqual([p.x,p.z,p.d],start); assert.ok(race.racers[1].d > aiStart);
  assert.equal(driver.interact(),true);
  advance(3.4); assert.equal(driver.state,'driving'); assert.equal(door.aperture,0);
  assert.equal(avatar.last.seat,1); assert.equal(p.speed,0);
  advance(.5,{gas:true}); assert.ok(p.speed>0 && !race.revParked);
});

test('walk and run follow camera-relative input, preserve car position and block remote boarding', () => {
  const {driver,race,advance} = makeDriver();
  driver.interact(); advance(3.0);
  const parked = [race.player.x,race.player.z,race.player.d];
  const x = driver.foot.x, z=driver.foot.z;
  advance(1.1,{walkForward:1}); assert.ok(driver.foot.z < z-1.35 && driver.foot.speed<1.65);
  advance(1,{walkForward:1,run:true},-Math.PI/2);
  assert.ok(driver.foot.x < x-2.5 && driver.foot.speed>4.4);
  advance(.5,{}); const stopped = [driver.foot.x,driver.foot.z];
  advance(.4,{}); assert.deepEqual([driver.foot.x,driver.foot.z],stopped);
  assert.equal(driver.interact(),false);assert.equal(driver.state,'walking');
  assert.deepEqual([race.player.x,race.player.z,race.player.d],parked);
});

test('a moving vehicle brakes before exit and a blocked driver side keeps the door latched', () => {
  const {driver,race,door,surfaces,advance} = makeDriver();
  race.player.speed = 22;
  assert.ok(driver.interact());assert.equal(driver.state,'stopping');
  advance(.28,{gas:true});assert.equal(door.aperture,0);assert.ok(race.player.speed>3);
  assert.ok(driver.interact());assert.equal(driver.state,'driving');
  surfaces.sample = () => null;
  driver.interact();advance(2);
  assert.equal(race.player.speed,0);assert.equal(door.aperture,0);assert.equal(driver.state,'driving');
  assert.match(race.flash,/空间不足/);
});

test('a walker cannot pass through the parked car, even while running diagonally', () => {
  const {driver,vehicle,advance} = makeDriver();
  driver.interact();advance(3);advance(1.5,{walkX:1,run:true});
  assert.ok(driver.foot.x < vehicle.position.x-1);
  assert.equal(driver.state,'walking');
});

test('boarding from in front of an open swing door walks around its free end', () => {
  const {driver,door,vehicle,advance} = makeDriver();
  driver.interact(); advance(3.1);
  Object.assign(door,{hinge:'swing', pivot:[-.82,.65,-.67],
    getHandlePosition:p=>p.set(-1.77,.75,-.15)});
  driver.toggleDoor(); advance(1.2);
  const from = vehicle.localToWorld(new Vector3(-1.57,0,-.83));
  Object.assign(driver.foot,{x:from.x,y:from.y,z:from.z});
  assert.ok(driver.interact());
  assert.equal(driver.approachPath.length,2);
  let outer = -1.57;
  for (let i=0; i<400; i++) {
    advance(1/60);
    outer = Math.min(outer, driver.foot.x-vehicle.position.x);
  }
  assert.ok(outer < -2);
  assert.equal(driver.state,'driving');
  assert.equal(driver.aperture,0);
});

test('the driver can open either side of the same latch without changing seats, then use the open doorway', () => {
  const {driver,door,race,advance} = makeDriver();
  assert.ok(driver.toggleDoor());
  advance(.4); assert.equal(driver.state,'driving'); assert.ok(door.aperture>.35 && door.aperture<.65);
  advance(.55); assert.equal(door.aperture,1); assert.equal(race.player.speed,0);
  driver.interact(); advance(.4); assert.equal(door.aperture,1);
  advance(2.8); assert.equal(driver.state,'walking'); assert.equal(door.aperture,0);
  driver.toggleDoor(); advance(1.1); assert.equal(driver.state,'walking'); assert.equal(door.aperture,1);
  driver.interact(); advance(.45); assert.equal(door.aperture,1);
  advance(2.9); assert.equal(driver.state,'driving'); assert.equal(door.aperture,0);
  driver.toggleDoor(); advance(.9); advance(.25,{gas:true});
  assert.equal(race.player.speed,0);assert.ok(door.aperture>0);
  advance(1.2,{gas:true});assert.equal(door.aperture,0);assert.ok(race.player.speed>0);
});
