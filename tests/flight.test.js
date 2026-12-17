import test from 'node:test';
import assert from 'node:assert/strict';
import { Course } from '../src/course.js';
import { RaceState } from '../src/physics.js';
import { FlightState, waterTest } from '../src/flight.js';
import { StreetAcoustics } from '../src/street-acoustics.js';
import { cars } from '../src/ui.js';
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, Scene, Vector3, Euler } from 'three';
import { createFlightSurfaces, surfacesChanged, walkSurface } from '../src/walk-surfaces.js';

const craft = cars.find(c => c.id === 'xpeng-x2');
const dt = 1 / 60;
const course = new Course({points:[[0,0],[0,-350]], stages:[[0,'测试路']]});
const race = () => new RaceState(course,[craft],[null]);
function fly(r, seconds, keys) {
  for (let i = 0; i < Math.round(seconds/dt); i++) r.step(dt,keys);
}

test('X2 needs lift to leave the grid, hovers independently of auto throttle and lands on its skids', () => {
  const r = race(), p = r.player, f = p.flight;
  for (let i=0; i<180; i++) r.steerOnGrid(dt,{ascend:true});
  fly(r,1,{gas:true,boost:true});
  assert.ok(f.landed && p.speed===0 && p.engine.rpm===0);
  fly(r,3,{ascend:true}); fly(r,1,{});
  assert.ok(!f.landed && f.height>15 && f.vy===0 && p.speed===0 && p.engine.rpm>900);
  const h=f.y;
  fly(r,1.4,{right:true}); fly(r,.8,{});
  assert.ok(Math.abs(p.heading-p.road.heading)>1.4);
  const x=p.x;
  fly(r,4,{gas:true}); fly(r,3.6,{handbrake:true});
  assert.ok(p.x>x+12 && p.speed===0 && f.y===h && Math.abs(p.lane)>12);
  fly(r,12,{descend:true});
  assert.ok(f.landed && f.height===0 && p.speed===0 && p.engine.rpm<1);
  fly(r,1.5,{ascend:true});
  assert.ok(!f.landed && f.height>2);
});

test('X2 clears a mapped wall only above its roof and can touch down on top', () => {
  const r=race(), p=r.player, walls=new StreetAcoustics();
  const ring=[[-8,-36],[8,-36],[8,-18],[-8,-18]];
  walls.add(ring,0,18);
  r.flightSpace={walls};
  fly(r,1.9,{ascend:true}); fly(r,4,{gas:true});
  assert.ok(p.flight.y<18 && p.z>-18 && p.flight.message.includes('建筑'));
  fly(r,3,{ascend:true});
  // Brake over the near edge of the roof, independently of the acceleration tune.
  for (let i=0; i<180 && p.z>-21; i++) r.step(dt,{gas:true});
  fly(r,3.4,{handbrake:true});
  assert.ok(p.z<-18 && p.z>-36 && p.flight.y>18 && p.speed===0);
  fly(r,15,{descend:true});
  assert.ok(p.flight.landed && Math.abs(p.flight.y-18)<.001);
});

test('X2 responds progressively from a hover and reaches its racing speed at different frame rates', () => {
  const straight = new Course({points:[[0,0],[0,-2000]], stages:[[0,'直线']]});
  for (const hz of [30, 60, 120]) {
    const r = new RaceState(straight,[craft],[null]), p = r.player, f = p.flight;
    const tick = 1 / hz, step = keys => r.step(tick, keys);
    const repeat = (seconds, keys) => {
      for (let i = 0; i < Math.round(seconds * hz); i++) step(keys);
    };
    repeat(.2, {ascend:true});
    assert.ok(f.landed && p.engine.rpm > 0);
    repeat(.15, {ascend:true});
    assert.ok(!f.landed && f.vy > 0);
    repeat(2, {ascend:true}); repeat(1, {});
    const altitude = f.y, heading = p.heading;
    repeat(.6, {right:true});
    assert.ok(p.heading - heading < Math.PI / 4 && p.speed === 0);
    repeat(.16, {right:true});
    assert.ok(p.heading - heading > Math.PI / 4 && p.speed === 0);
    repeat(1, {});
    step({gas:true});
    assert.ok(p.speed > 0 && p.speed < .08 && f.pitch < 0);
    repeat(.2, {gas:true});
    assert.ok(f.pitch < -.06 && f.pitch > -.14);
    let elapsed = tick * (1 + Math.round(.2 * hz));
    while (p.speed * 3.6 < 100 && elapsed < 6) {
      step({gas:true});
      elapsed += tick;
      assert.ok(f.pitch < 0 && f.pitch > -16*Math.PI/180);
    }
    assert.ok(Math.abs(elapsed - craft.accel) < .08, hz + ' Hz, ' + elapsed + ' s');
    repeat(4, {gas:true});
    assert.equal(craft.publishedTop, 130);
    assert.equal(craft.top, 150);
    assert.ok(Math.abs(p.speed * 3.6 - craft.top) < 1e-6);
    assert.equal(f.y, altitude);

    const entryHeading = p.heading;
    repeat(1, {gas:true,left:true});
    const turnAngle = p.heading - entryHeading;
    assert.ok(turnAngle < -.14 && turnAngle > -.18 && f.roll > .52);
    const courseError = Math.atan2(f.vx,-f.vz) - p.heading;
    assert.ok(Math.abs(Math.atan2(Math.sin(courseError),Math.cos(courseError))) < .01);
    assert.ok(Math.abs(p.speed * 3.6 - craft.top) < .01);

    const beforeCoast = Math.atan2(f.vx,-f.vz);
    repeat(.5, {left:true});
    assert.ok(Math.atan2(f.vx,-f.vz) < beforeCoast - .06 && p.speed < craft.top / 3.6);
    repeat(.4, {handbrake:true});
    assert.ok(f.pitch > .10 && f.pitch < 16*Math.PI/180 && p.speed < craft.top / 3.6);
    repeat(4.8, {handbrake:true});
    assert.equal(p.speed, 0);
    repeat(.25, {reverse:true});
    assert.ok(f.pitch > .06 && f.pitch < .15 && f.forwardSpeed < 0);
    repeat(2, {reverse:true});
    assert.ok(Math.abs(f.forwardSpeed + 6) < .001 && f.y === altitude);
    repeat(2, {});
    assert.ok(f.forwardSpeed < -5.5 && f.forwardSpeed > -6 && Math.abs(f.pitch) < .01 && Math.abs(f.roll) < .01);
    repeat(3, {handbrake:true});
    assert.equal(p.speed,0);
  }
});

test('releasing forward thrust levels the X2 while its momentum carries it on; a commanded stop levels before capture', () => {
  const straight=new Course({points:[[0,0],[0,-1500]],stages:[[0,'直线']]});
  for (const hz of [30,60,120]) {
    for (const poweredSeconds of [1.3,14]) {
      const r=new RaceState(straight,[craft],[null]), p=r.player, f=p.flight;
      const step=keys=>r.step(1/hz,keys);
      const run=(seconds,keys)=>{for(let i=0;i<Math.round(seconds*hz);i++) step(keys);};
      run(3,{ascend:true}); run(1,{}); run(poweredSeconds,{gas:true});
      const speed=p.speed,z=p.z,y=f.y;
      for (let i=0;i<5*hz;i++) {
        step({});
        assert.ok(f.pitch<=.0001 && f.forwardSpeed>0);
        if (i>hz*1.25) assert.ok(Math.abs(f.pitch)<.01);
      }
      assert.ok(p.speed>.84*speed && z-p.z>4.5*speed && f.y===y);
      assert.equal(f.horizontalMode,'coast');
      let previous=f.pitch,largestStep=0;
      for(let i=0;i<hz*6 && p.speed>0;i++) {
        step({handbrake:true});
        if(p.speed<1) largestStep=Math.max(largestStep,Math.abs(f.pitch-previous));
        previous=f.pitch;
      }
      assert.equal(p.speed,0);
      assert.ok(Math.abs(f.pitch)<.032 && largestStep*hz<.60);
      run(.8,{});
      assert.ok(Math.abs(f.pitch)<.001 && p.speed===0);
    }
  }
});

test('recentring keeps the world-space drift vector while an assisted ship landing cancels only deck-relative speed', () => {
  const f=new FlightState(12), r={car:craft,heading:0,yawRate:0};
  f.vx=5; f.vz=3;
  for(let i=0;i<120;i++) f.advanceHorizontal(r,{},0,1/60);
  assert.ok(f.vx>4.6 && f.vz>2.7 && Math.abs(f.vx/f.vz-5/3)<1e-8 && Math.abs(f.pitch)<1e-5);
  const straight=new Course({points:[[0,0],[0,-500]],stages:[[0,'船上方']]});
  const game=new RaceState(straight,[craft],[null]), p=game.player, flight=p.flight;
  Object.assign(flight,{landed:false,y:60,vy:0,vx:0,vz:0});
  game.flightSpace={deckDescent:()=>({vx:3,vz:0})};
  fly(game,3,{descend:true});
  assert.ok(!flight.landed && Math.abs(flight.vx-3)<.04 && Math.abs(flight.vz)<1e-5);
  fly(game,1,{gas:true,descend:true});
  assert.ok(flight.forwardSpeed>2 && flight.horizontalMode==='powered');
});

test('eight independent two-bladed rotors carry a hover at rest and change pitch under yaw and descent', () => {
  const r = race(), engine = r.player.engine;
  assert.deepEqual(Array.from(engine.rotorSpeeds), Array(8).fill(0));
  fly(r, 3, {ascend:true});
  fly(r, 2, {});
  const hover = Array.from(engine.rotorSpeeds);
  assert.equal(new Set(hover).size, 8);
  assert.ok(hover.every(rpm => rpm / 30 > 56 && rpm / 30 < 64));
  assert.equal(r.player.speed, 0);
  fly(r, 1, {right:true});
  const ratio = (i, speeds) => speeds[i] / speeds[i+1];
  assert.ok(ratio(0, engine.rotorSpeeds) > ratio(0, hover));
  assert.ok(ratio(2, engine.rotorSpeeds) < ratio(2, hover));
  fly(r, 2, {descend:true});
  assert.ok(engine.rpm / 30 < 56 && engine.rpm / 30 > 45);
  assert.equal(engine.shift, 0);
});

test('opposite vertical input arrests a climb and a descent before accelerating the other way', () => {
  const r = race(), f = r.player.flight;
  fly(r,6,{ascend:true});
  assert.equal(f.vy,11);
  fly(r,.5,{descend:true});
  assert.ok(f.vy > 5 && f.vy < 7);
  fly(r,.95,{descend:true});
  assert.ok(f.vy < -1);
  fly(r,1.2,{descend:true});
  assert.equal(f.vy,-8);
  fly(r,.8,{ascend:true});
  assert.ok(f.vy > .5 && f.vy < 2 && !f.landed);
});

test('water keeps the craft hovering above the surface; an island is solid land', () => {
  const r=race(), p=r.player;
  const sea=[[-120,-120],[120,-120],[120,120],[-120,120]];
  const island=[[55,-10],[68,-10],[68,10],[55,10]];
  r.flightSpace={waterAt:waterTest([[sea,[island]]])};
  p.x=40; p.flight=new FlightState(9); p.flight.landed=false;
  fly(r,6,{descend:true}); assert.ok(!p.flight.landed && p.flight.y===2.5);
  p.x=60; fly(r,5,{descend:true}); assert.ok(p.flight.landed && p.flight.y===0);
});

test('X2 can finish a race in the air and cannot award boost or drift while hovering', () => {
  const r=race(); fly(r,2.6,{ascend:true});
  fly(r,18,{gas:true,boost:true});
  assert.ok(r.result && r.result.rank===1 && r.player.flight.height>5);
  assert.equal(r.result.drift,0); assert.equal(r.nitroUsed,0);
});

function landingPlane(root, x0, x1, elevation, kind = 'paving') {
  const geometry = new BufferGeometry();
  const corners = [[x0,-5],[x1,-5],[x1,5],[x0,5]];
  geometry.setAttribute('position',new Float32BufferAttribute(corners.flatMap(([x,z]) => [x,elevation(x,z),z]),3));
  // The real double-sided Zhapu bridge uses opposite triangle winding on its sidewalks.
  geometry.setIndex([0,1,2,0,3,2]);
  const mesh = new Mesh(geometry);
  if (kind) walkSurface(mesh,kind);
  root.add(mesh);
  return mesh;
}

function airborne(scene,x,y,wet = () => false) {
  const r = race(), p = r.player;
  p.x = x; p.z = 0; p.heading = 0; p.flight = new FlightState(y); p.flight.landed = false;
  r.flightSpace = {surfaces:createFlightSurfaces(scene,wet), waterAt:wet, walls:scene.userData.walls};
  return r;
}

test('actual skid contact picks the Bund deck from above, the garage from below, and water only outside the deck', () => {
  const scene = new Scene(), overWater = () => true;
  landingPlane(scene,20,30,() => .645);
  landingPlane(scene,20,30,() => 3.69);
  landingPlane(scene,20,30,() => 4.03);
  landingPlane(scene,20,30,() => 5.14,'barrier');
  landingPlane(scene,10,40,() => 0,'land');
  for (const [x,start,want] of [[24,13,4.03],[24,1.7,.645],[40,9,2.5]]) {
    const r = airborne(scene,x,start,overWater), f = r.player.flight;
    fly(r,12,{descend:true});
    assert.ok(Math.abs(f.y-want)<.00001);
    assert.equal(f.landed,x===24);
    if (x===24) {
      assert.equal(f.height,0);
      fly(r,2,{ascend:true});
      assert.ok(!f.landed && f.y>want+.25);
      if (start<2) assert.ok(f.y+craft.height<=3.69+.00001);
    }
  }
  const edge = airborne(scene,20.25,6,overWater);
  fly(edge,7,{descend:true});
  assert.ok(!edge.player.flight.landed && edge.player.flight.y>=4.03);
  edge.player.x = 21.3;
  fly(edge,4,{descend:true});
  assert.ok(edge.player.flight.landed && Math.abs(edge.player.flight.y-4.03)<.00001);
});

test('sloped visible roofs support both skids at any heading, below or above a coarse building height', () => {
  const scene = new Scene(), roof = new Group(), walls = scene.userData.walls = new StreetAcoustics();
  roof.userData.flightStructure = true; scene.add(roof);
  const plane = (x,z) => 112.625+.08*(x-24)-.11*z;
  landingPlane(roof,18,30,plane,null);
  walls.add([[18,-5],[30,-5],[30,5],[18,5]],0,120);
  for (const heading of [0,1.25,2.9]) {
    const r = airborne(scene,24,125), p = r.player, f = p.flight;
    p.heading = heading;
    fly(r,15,{descend:true});
    assert.ok(f.landed && Math.abs(f.y-plane(p.x,p.z))<.00001);
    const rotation = new Euler(f.pitch,-p.heading,f.roll,'YXZ');
    for (const x of [-.628,.628]) for (const z of [-.725,.745]) {
      const foot = new Vector3(x,0,z).applyEuler(rotation);
      assert.ok(Math.abs(f.y+foot.y-plane(p.x+foot.x,p.z+foot.z))<.00001);
    }
  }
});

test('descent waits for streamed scenery and parked skids follow a replacement roof without entering the storey above', () => {
  const scene = new Scene(), block = new Group();
  scene.add(block); scene.userData.walkReady = () => false;
  const original = landingPlane(block,18,30,() => 15);
  landingPlane(block,18,30,() => 28);
  const r = airborne(scene,24,23), f = r.player.flight;
  fly(r,3,{descend:true});
  assert.equal(f.y,23); assert.ok(!f.landed);
  scene.userData.walkReady = () => true;
  fly(r,10,{descend:true});
  assert.ok(f.landed && f.y===15);
  block.remove(original); const higher = landingPlane(block,18,30,() => 17.5);
  surfacesChanged(block); fly(r,.1,{});
  assert.ok(f.landed && f.y===17.5);
  block.remove(higher); landingPlane(block,18,30,() => 12.25);
  surfacesChanged(block); fly(r,.1,{});
  assert.ok(f.landed && f.y===12.25);
  const next = new Scene();
  landingPlane(next,18,30,() => 11.75);
  r.flightSpace.surfaces.setScene(next);
  fly(r,.1,{});
  assert.ok(f.landed && f.y===11.75);
});
