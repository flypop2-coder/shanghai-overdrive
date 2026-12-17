import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Course } from '../src/course.js';
import { RaceState } from '../src/physics.js';
import { advanceCar, startingPose } from '../src/steering.js';
import { SteeringButtons, stepSteeringFrame } from '../src/steering-buttons.js';
import {
  RoadBoundaries,
  roadHalfWidth,
  railOffset,
  roadStep,
} from '../src/road-boundaries.js';
import { spinWheels } from '../src/models.js';
import { createSkidMarks } from '../src/skid-marks.js';
import { cars, raceGrid } from '../src/ui.js';

const roadVehicles = cars.filter(c => !c.aircraft);
const dt = 1 / 60;
const axles = { wheelbase: 2.8, rearZ: 1.4, rearHalfTrack: 0.85 };
const straight = new Course({
  points: [
    [0, 0],
    [0, -3500],
  ],
});
const almost = (a, b, tolerance = 1e-8) =>
  assert.ok(Math.abs(a - b) < tolerance, `${a} vs ${b}`);

test('Jesko and Chiron reach and hold their stock limits in top gear on the driving simulation', () => {
  const runway = new Course({points: [[0, 0], [0, -12000]]});
  for (const [id, limit, gear] of [['jesko', 460, 9], ['chiron', 420, 7]]) {
    const car = cars.find(c => c.id === id), race = new RaceState(runway, [car], [axles]);
    const milestones = [100, 200, 300, 400];
    const times = [];
    for (let frame = 0; frame < 60 * 55; frame++) {
      race.step(dt, {gas: true}, true);
      if (race.player.speed * 3.6 >= milestones[times.length]) times.push(race.time);
    }
    assert.equal(race.player.engine.gear, gear);
    assert.ok(race.player.engine.rpm < race.player.engine.spec.redline);
    almost(race.player.speed * 3.6, limit);
    assert.equal(race.nitroUsed, 0);
    if (id === 'chiron') [2.4, 6.1, 13.1, 32.6].forEach((time, i) => almost(times[i], time, .06));
    for (let frame = 0; frame < 240; frame++) race.step(dt, {gas: true, boost: true}, false);
    almost(race.player.speed * 3.6, limit * 1.18);
    const speed = race.player.speed;
    race.step(dt, {gas: true}, false);
    assert.ok(race.player.speed < speed && race.player.speed * 3.6 > limit);
    for (let frame = 0; frame < 600; frame++) race.step(dt, {gas: true}, false);
    almost(race.player.speed * 3.6, limit);
  }
});

test('LaFerrari full-throttle launch catches the clutch before the first audible downstep in RPM', () => {
  const car = cars.find(c => c.id === 'laferrari');
  for (const hz of [30, 60, 120]) {
    const race = new RaceState(straight, [car], [axles]);
    const engine = race.player.engine;
    let firstPeak = engine.rpm;
    for (let i = 0; i < 4 * hz && engine.gear === 1; i++) {
      race.step(1 / hz, {gas:true}, false);
      if (engine.gear === 1) {
        assert.ok(engine.rpm >= firstPeak, 'unexpected first-gear RPM dip at ' + hz + ' Hz');
        firstPeak = engine.rpm;
      }
    }
    assert.equal(engine.gear, 2);
    assert.equal(engine.shift, 1);
    assert.ok(firstPeak > .9 * engine.spec.redline && engine.rpm < firstPeak);
    const speed = race.player.speed * 3.6;
    assert.ok(speed > 84 && speed < 88);
  }
});

test('a full-throttle launch climbs continuously until the first upshift on every combustion vehicle', () => {
  for (const car of roadVehicles.filter(c => !c.powertrain?.directDrive)) {
    const race = new RaceState(straight,[car],[axles]);
    const e = race.player.engine;
    let last = e.rpm;
    for (let i = 0; i < 600 && e.gear === 1; i++) {
      race.step(dt, {gas:true}, false);
      if (e.gear === 1) assert.ok(e.rpm >= last, car.id);
      last = e.rpm;
    }
    assert.equal(e.gear, 2, car.id);
  }
});

test('grid revs carry through the start without moving, then settle until the driver gives gas', () => {
  for (const auto of [false, true]) {
    for (const car of roadVehicles) {
      const race = new RaceState(straight, [car], [axles]);
      const p = race.player, engine = p.engine;
      const start = [p.x, p.z, p.d];
      const controls = { freeRev: true, gas: true, boost: true, brakeReverse: true };
      race.steerOnGrid(dt, controls);
      const first = engine.rpm;
      if (!engine.spec.directDrive) assert.ok(first > engine.spec.idle && first < engine.spec.redline / 2);
      for (let i = 0; i < 30; i++) race.steerOnGrid(dt, controls);
      for (let i = 0; i < 120; i++) race.step(dt, controls, auto);
      if (engine.spec.directDrive) {
        assert.equal(engine.rpm, 0);
        assert.equal(engine.load, 0);
      } else {
        assert.ok(engine.rpm > engine.neutralLimit * .99 && engine.rpm <= engine.neutralLimit);
      }
      assert.equal(engine.gear, 0);
      assert.equal(race.nitroUsed, 0);
      const peak = engine.rpm;
      race.step(dt, {}, auto);
      if (!engine.spec.directDrive) assert.ok(engine.rpm < peak && engine.rpm > peak * .9);
      for (let i = 0; i < 200; i++) race.step(dt, {}, auto);
      almost(engine.rpm, engine.spec.idle, 2);
      assert.equal(p.speed, 0);
      assert.deepEqual([p.x, p.z, p.d], start);
      race.step(dt, {gas: true}, auto);
      assert.ok(p.speed > 0 && engine.gear === 1 && !race.revParked);
    }
  }
});

test('neutral coasts in either direction, brakes to rest, and re-engages a suitable gear', () => {
  const race = new RaceState(straight, [cars[0]], [axles]);
  const p = race.player;
  p.speed = 48;
  race.step(dt, {freeRev: true, gas: true, boost: true}, true);
  assert.ok(p.speed > 47 && p.speed < 48 && p.engine.gear === 0);
  race.step(dt, {}, true);
  assert.ok(p.engine.gear >= 3 && !race.revParked);
  for (let i = 0; i < 120; i++) race.step(dt, {freeRev: true, brakeReverse: true}, true);
  assert.ok(p.speed === 0 && race.revParked && p.engine.gear === 0);
  for (let i = 0; i < 35; i++) race.step(dt, {reverse: true}, true);
  const reverseSpeed = p.speed;
  assert.ok(reverseSpeed < -1 && p.engine.gear === -1);
  race.step(dt, {freeRev: true, reverse: true}, true);
  assert.ok(reverseSpeed < p.speed && p.speed < 0 && p.engine.gear === 0);
});

test('on the grid and at rest the rack winds up, reverses through centre and returns, without turning the body', () => {
  const race = new RaceState(straight, [cars[0]], [axles]);
  const car = race.player,
    start = [car.x, car.z, car.heading];
  const angles = [];
  for (let i = 0; i < 60; i++) {
    race.steerOnGrid(dt, { right: true });
    angles.push(car.frontAngle);
  }
  assert.ok(angles[0] > 0 && angles[0] < 0.045);
  assert.ok(
    angles[6] < angles[13] &&
      angles[13] < angles[20] &&
      angles[17] > 0.9 * angles[59] &&
      angles[59] > 0.65,
  );
  assert.equal(race.time, 0);
  const rightLock = car.frontAngle;
  race.step(dt, { left: true }, false);
  assert.ok(car.frontAngle > rightLock * 0.93);
  const reversal = [car.frontAngle];
  for (let i = 0; i < 70; i++) {
    race.step(dt, { left: true }, false);
    reversal.push(car.frontAngle);
  }
  assert.ok(reversal.some((angle) => Math.abs(angle) < 0.025));
  assert.ok(car.frontAngle < -0.5);
  race.step(dt, {}, false);
  assert.ok(car.frontAngle < -0.45);
  for (let i = 0; i < 90; i++) race.step(dt, {}, false);
  almost(car.frontAngle, 0, 0.0001);
  assert.deepEqual([car.x, car.z, car.heading], start);
});

test('short direction taps trim the wheels; a held button reaches lock on cars, motorcycles and scooters', () => {
  for (const id of ['812','zx820rr','yadea','ninebot']) {
    const car = cars.find(c => c.id===id);
    const speed = (car.top < 50 ? 25 : 100)/3.6;
    for (const side of [-1,1]) {
      const manual = new RaceState(straight,[car],[axles]), tilt = new RaceState(straight,[car],[axles]);
      const keys = {left:side<0,right:side>0};
      function move(r, input, ms) {
        for (let i=0; i<ms/5; i++) { r.player.speed=speed; r.step(.005,input,false); }
        return side*r.player.frontAngle;
      }
      assert.ok(move(manual,keys,5)>0);
      const tap = move(manual,keys,55), analog = move(tilt,{tilt:side},60);
      assert.ok(tap > .020 && tap < .043,id);
      assert.ok(tap < analog*.23,id);
      const released = move(manual,{},20);
      assert.ok(released>0 && released<tap);
      const second = move(manual,keys,20);
      assert.ok(second>released && second-released<.014,id);
      const middle = move(manual,keys,180);
      assert.ok(middle>second+.26,id);
      assert.ok(move(manual,keys,230)>.65,id);
      almost(move(manual,keys,600),.66,1e-6);
      assert.ok(move(manual,{left:side>0,right:side<0},60) < .56);
      assert.ok(move(manual,{left:side>0,right:side<0},500) < -.64);
    }
  }
});

test('steering replays quick taps between frames, ignores repeats and clears cancelled input', () => {
  const run = hz => {
    const buttons = new SteeringButtons(), race = new RaceState(straight,[cars[0]],[axles]);
    // Two taps with a short neutral interval, both finished before a 15 Hz frame.
    buttons.set(false,true,5); buttons.set(false,true,12); buttons.set(false,false,25);
    buttons.set(false,true,32); buttons.set(false,false,52);
    let pressed=0, peak=0;
    for(let start=0; start<160; start+=1000/hz) {
      const end=Math.min(160,start+1000/hz), input=buttons.read(start,end);
      stepSteeringFrame(input,(end-start)/1000,(sub,keys)=>{
        if (keys.right) pressed+=sub;
        race.steerOnGrid(sub,keys);
        peak=Math.max(peak,race.player.frontAngle);
      });
    }
    almost(pressed,.040);
    assert.ok(peak>.009 && peak<.018);
    assert.ok(race.player.frontAngle<peak/8);
    buttons.set(true,false,165); buttons.clear();
    const reset=buttons.read(160,180);
    assert.ok(!reset.left && !reset.right && !reset.steeringSpans);
    return peak;
  };
  const baseline=run(60);
  for(const hz of [15,30,90,120,144]) almost(run(hz),baseline,.0003);

  // The input thread delivers both edges late, followed by an on-time
  // press on the other side. All three edges still act in order.
  const delayed = new SteeringButtons();
  delayed.set(true,false,70); delayed.set(false,false,90); delayed.set(false,true,136);
  let left=0,right=0;
  stepSteeringFrame(delayed.read(100,150),.05,(sub,keys)=>{
    if (keys.left) left+=sub;
    if (keys.right) right+=sub;
  });
  almost(left,.020);
  almost(right,.014);
});

test('analog demand moves the actual rack on the grid and the road; held buttons take priority', () => {
  const race = new RaceState(straight, [cars[0]], [axles]);
  const p = race.player;
  for (let i = 0; i < 80; i++) race.steerOnGrid(dt, { tilt: 0.31 });
  almost(p.frontAngle, 0.31 * 0.66);
  for (let i = 0; i < 34; i++) race.step(dt, { tilt: 0.31, gas: true }, false);
  assert.ok(p.heading > 0 && p.speed > 0);
  almost(p.frontAngle, 0.31 * 0.66);
  for (const [keys, expected] of [
    [{ tilt: 0.64, left: true }, -1],
    [{ tilt: 0.64, left: true, right: true }, 0],
    [{ tilt: 0.64 }, 0.64],
    [{ tilt: -0.8 }, -0.8],
    [{ tilt: NaN }, 0],
  ]) {
    for (let i = 0; i < 100; i++) race.step(dt, keys, false);
    almost(p.frontAngle, expected * 0.66);
  }
  Object.assign(p,startingPose(straight,200,0,axles),{speed:16});
  for (let i = 0; i < 15; i++) race.step(dt, { tilt: -0.6, brake: true }, false);
  assert.ok(race.drifting && p.yawRate < 0);
});

test('the rolling rear axle follows the chassis heading and the front axle sets the turning radius in both directions', () => {
  for (const side of [-1, 1]) {
    const car = {
      ...startingPose(straight, 100, 0, axles),
      car: cars[0],
      speed: 3,
    };
    for (let i = 0; i < 36; i++) {
      const old = { ...car };
      advanceCar(straight, car, side, false, dt);
      const yaw = car.heading - old.heading;
      const rack = (car.frontAngle + old.frontAngle) / 2;
      almost(yaw, (car.speed * dt * Math.tan(rack)) / axles.wheelbase);
      const rearDX =
        car.x -
        old.x -
        axles.rearZ * (Math.sin(car.heading) - Math.sin(old.heading));
      const rearDZ =
        car.z -
        old.z +
        axles.rearZ * (Math.cos(car.heading) - Math.cos(old.heading));
      const mid = old.heading + yaw / 2;
      almost(rearDX * Math.cos(mid) + rearDZ * Math.sin(mid), 0);
      almost(Math.hypot(rearDX, rearDZ), car.speed * dt, 0.0001);
      assert.ok(Math.abs(car.frontAngle - old.frontAngle) <= 2.25 * dt + 1e-10);
    }
    assert.ok(side * car.heading > 0.05 && side * car.lane > 0.3);
  }
});

test('only the two front pivots steer and the inside tyre follows the tighter circle', () => {
  const node = () => ({ rotation: { x: 0, y: 0 } });
  const wheels = Array.from({ length: 4 }, node);
  const steering = [-0.85, 0.85].map((offset) => ({ offset, pivot: node() }));
  const rig = {
    userData: { car: { wheels, steering, axles, radius: 0.35, dir: 1 } },
  };
  for (const angle of [0.35, -0.35, 0]) {
    spinWheels(rig, 12, angle, dt);
    const [left, right] = steering.map(({ pivot }) => -pivot.rotation.y);
    if (angle) {
      const radius = axles.wheelbase / Math.tan(angle);
      almost(axles.wheelbase / Math.tan(left) - 0.85, radius);
      almost(axles.wheelbase / Math.tan(right) + 0.85, radius);
      const [inside, outside] = angle > 0 ? [right, left] : [left, right];
      assert.ok(Math.abs(inside) > Math.abs(outside));
    } else {
      almost(left, 0);
      almost(right, 0);
    }
    assert.ok(
      wheels.every((wheel) => wheel.rotation.x !== 0 && wheel.rotation.y === 0),
    );
  }
});

test('road cars turn progressively and hold a tighter, planted line up to 200 km/h', () => {
  const step = 1 / 120;
  for (const car of roadVehicles.filter(car => !car.twoWheeler)) {
    for (const side of [-1, 1]) {
      let previousRadius = 0;
      for (const [kmh, maxRadius] of [[60, 11], [120, 32], [180, 67], [199, 81], [200, 82], [201, 83]]) {
        let partialRadius;
        for (const demand of [0.35, 1]) {
          const p = { ...startingPose(straight, 300, 0, axles), car, speed: kmh / 3.6 };
          let timeToLock;
          for (let frame = 1; frame <= 90; frame++) {
            advanceCar(straight, p, side * demand, false, step);
            if (!timeToLock && Math.abs(p.frontAngle) >= 0.9 * 0.66 * demand) timeToLock = frame * step;
          }
          const radius = p.speed / (side * p.yawRate);
          assert.equal(p.rearSlip, 0);
          almost(p.frontAngle, side * demand * 0.66, 1e-6);
          if (demand < 1) {
            partialRadius = radius;
            continue;
          }
          assert.ok(timeToLock > 0.14 && timeToLock < 0.22);
          assert.ok(radius > previousRadius && radius < maxRadius, car.id + ' at ' + kmh);
          assert.ok(partialRadius > radius + 7);
          if (kmh >= 200) assert.ok(radius < previousRadius * 1.025);
          previousRadius = radius;
        }
      }
    }
  }
});

test('service braking keeps grip and a deliberate touch hold starts a recoverable slide', () => {
  const gt3 = cars.find(car => car.id === 'gt3');
  const createRace = () => {
    const race = new RaceState(straight, [gt3], [axles]);
    Object.assign(race.player, startingPose(straight, 300, 0, axles), { speed: 30 });
    return race;
  };
  for (const auto of [false, true]) {
    for (const [keys, seconds] of [
      [{ right: true, brakeReverse: true }, 0.4],
      [{ right: true, brake: true }, 0.1],
      [{ tilt: 0.25, brake: true }, 0.4],
    ]) {
      const race = createRace();
      for (let i = 0; i < Math.round(seconds / dt); i++) {
        race.step(dt, keys, auto);
        assert.equal(race.drifting, false);
        assert.equal(race.player.rearSlip, 0);
      }
      assert.ok(race.player.speed < 30 && race.player.yawRate > 0);
      race.step(dt, {}, auto);
      assert.equal(race.touchDriftTime, 0);
    }
    const race = createRace();
    for (let i = 0; i < 15; i++) race.step(dt, { tilt: 0.55, brake: true }, auto);
    assert.ok(race.drifting && Math.abs(race.player.rearSlip) > 0.2);
    for (let i = 0; i < 27; i++) race.step(dt, {}, auto);
    assert.ok(!race.drifting && Math.abs(race.player.rearSlip) < 0.015);
  }
});

test('holding either direction keeps the rack at lock while accelerating, drifting, or touching a barrier', () => {
  for (const side of [-1, 1]) {
    const race = new RaceState(straight, [cars[3]], [axles]),
      p = race.player;
    const keys = side > 0 ? { right: true } : { left: true };
    for (let i = 0; i < 60; i++) race.steerOnGrid(dt, keys);
    const lock = side * p.frontAngle;
    const geometricRadius = axles.wheelbase / Math.tan(lock);
    assert.ok(geometricRadius < 3.7);
    let touchedEdge = false,
      top = 0;
    for (let i = 0; i < 430; i++) {
      race.step(dt, { ...keys, gas: true, brake: i >= 220 && i < 250 }, false);
      assert.ok(
        side * p.frontAngle >= lock - 0.0001,
        'held wheel straightened',
      );
      top = Math.max(top, p.speed);
      const outerCorner =
        Math.abs(p.x) +
        (Math.abs(Math.cos(p.heading)) * p.car.width) / 2 +
        (Math.abs(Math.sin(p.heading)) * p.car.length) / 2;
      assert.ok(outerCorner <= roadHalfWidth + railOffset + 1e-5);
      touchedEdge ||= outerCorner > roadHalfWidth + railOffset - 1e-5;
    }
    assert.ok(top > 5 && touchedEdge);
    // Measure the high-speed arc clear of the rail so impact braking cannot
    // change the speed after the axle has integrated its yaw.
    Object.assign(p, startingPose(straight, 180, 0, axles), { speed: 60, frontAngle: side * lock });
    race.step(dt, keys, false);
    assert.ok(side * p.frontAngle >= lock - 0.0001);
    assert.ok(Math.abs(p.speed / p.yawRate) > geometricRadius * 5);
    for (let i = 0; i < 35; i++)
      race.step(dt, { left: side > 0, right: side < 0 }, false);
    assert.ok(side * p.frontAngle < -0.55);
  }
});

test('a neutral rack keeps the original heading beside either rail, with manual or automatic throttle', () => {
  for (const car of roadVehicles)
    for (const side of [-1, 1])
      for (const auto of [false, true]) {
        const race = new RaceState(straight, [car], [axles]),
          p = race.player;
        const lane = side * (roadHalfWidth + railOffset - car.width / 2 - 0.04);
        const speed = Math.min(20, car.top / 3.6 * 0.8);
        Object.assign(p, startingPose(straight, 145, lane, axles), { speed });
        for (let i = 0; i < 120; i++) {
          race.step(dt, { gas: !auto }, auto);
          almost(p.x, lane);
          almost(p.frontAngle, 0);
          almost(p.heading, 0);
        }
        assert.ok(p.d > 145 + speed * 1.85 && race.hits === 0);
      }
});

test('a bend cannot turn a neutral rack, but actual corner contact can rotate the chassis', () => {
  const curve = new Course({
    points: Array.from({ length: 81 }, (_, i) => [
      80 * (1 - Math.cos(i * 0.02)),
      -80 * Math.sin(i * 0.02),
    ]),
  });
  const race = new RaceState(curve, [cars[1]], [axles]),
    p = race.player;
  Object.assign(p, startingPose(curve, 24, -6.4, axles), { speed: 19 });
  const heading = p.heading;
  for (let i = 0; i < 65; i++) {
    race.step(dt, {}, true);
    if(!race.hits)almost(p.heading, heading);
    almost(p.frontAngle, 0);
  }
  assert.ok(race.hits > 0 && Math.abs(p.heading-heading)>.01);
});

test('the driver can coast into a rail, scrape it and steer away, including in reverse', () => {
  for (const side of [-1, 1])
    for (const direction of [-1, 1]) {
      const car = cars[3],
        race = new RaceState(straight, [car], [axles]),
        p = race.player;
      const heading = side * direction * 0.23;
      Object.assign(p, startingPose(straight, 180, side * 5, axles), {
        heading,
        speed: direction * 16,
      });
      const keys = direction > 0 ? { gas: true } : { reverse: true };
      const maxLane =
        roadHalfWidth +
        railOffset -
        (Math.abs(Math.sin(heading)) * car.length +
          Math.abs(Math.cos(heading)) * car.width) /
          2;
      let contacted = false;
      for (let i = 0; i < 130; i++) {
        race.step(dt, keys, false);
        const extent=(Math.abs(Math.sin(p.heading))*car.length+Math.abs(Math.cos(p.heading))*car.width)*.5;
        const clearance=roadHalfWidth+railOffset-extent-side*p.lane;
        contacted ||= clearance<1e-5;
        if(!contacted)almost(p.heading,heading);
        almost(p.frontAngle,0);
        assert.ok(clearance>=-1e-5);
      }
      assert.ok(contacted);
      // Reverse motion flips yaw at a given steering angle.
      for (let i = 0; i < 90; i++)
        race.step(dt, { ...keys, left: side > 0, right: side < 0 }, false);
      assert.ok(side * p.frontAngle < -0.5 && side * p.lane < maxLane - 1);
    }
});

test('a narrowing stops the nose at the end of the wide lane without snapping the vehicle sideways', () => {
  for (const side of [-1, 1]) {
    const car = cars[0],
      sectionEnd = 120;
    const edges = Array.from(
      { length: (sectionEnd - straight.pavementStart) / roadStep },
      () => (side < 0 ? [-16, 8.55] : [-8.55, 16]),
    );
    const race = new RaceState(
        straight,
        [car],
        [axles],
        new RoadBoundaries(straight, edges),
      ),
      p = race.player;
    Object.assign(p, startingPose(straight, 91, side * 12, axles), {
      speed: 20,
    });
    for (let i = 0; i < 180; i++) {
      race.step(dt, { gas: true }, false);
      almost(p.x, side * 12);
      almost(p.heading, 0);
      almost(p.frontAngle, 0);
    }
    almost(p.d, sectionEnd - car.length / 2, 0.002);
    assert.ok(race.hits === 1 && p.speed < 0.001);
    for (let i = 0; i < 70; i++) race.step(dt, { reverse: true }, false);
    assert.ok(p.d < sectionEnd - car.length / 2 - 1 && p.speed < 0);
  }
});

test('braking into a moving turn swings the rear out, marks two tyres, earns nitro and recovers on release', () => {
  for (const side of [-1, 1]) {
    const race = new RaceState(straight, [cars[0]], [axles]),
      p = race.player;
    const key = side > 0 ? { right: true } : { left: true };
    p.speed = 30;
    race.nitro = 50;
    const tracks = createSkidMarks();
    for (let i = 0; i < 34; i++) {
      race.step(dt, { ...key, brake: true, boost: true }, false);
      tracks.update(race, race.time);
    }
    assert.ok(race.drifting && !race.boosting && race.nitro > 55);
    assert.ok(side * p.rearSlip < -0.4 && side * p.yawRate > 0);
    assert.ok(race.driftRun > 8 && p.speed > 18);
    assert.ok(
      tracks.mesh.visible && tracks.mesh.geometry.drawRange.count >= 12,
    );
    const total = race.driftDistance;
    race.step(dt, key, false);
    assert.ok(
      !race.drifting && race.driftRun === 0 && Math.abs(p.rearSlip) > 0.2,
    );
    for (let i = 0; i < 68; i++) race.step(dt, {}, false);
    assert.ok(Math.abs(p.rearSlip) < 0.005);
    assert.equal(race.driftDistance, total);
    tracks.update(race, race.time + 6);
    assert.equal(tracks.mesh.visible, false);
    tracks.dispose();
  }
  for (const [speed, keys] of [
    [28, { right: true }],
    [28, { brake: true }],
    [28, { left: true, right: true, brake: true }],
    [4, { left: true, brake: true }],
    [-6, { left: true, brake: true }],
  ]) {
    const race = new RaceState(straight, [cars[0]], [axles]);
    race.player.speed = speed;
    for (let i = 0; i < 20; i++) race.step(dt, keys, false);
    assert.ok(
      !race.drifting && race.driftDistance === 0 && race.player.rearSlip === 0,
    );
  }
});

test('held throttle, steering and either brake launch and sustain a powered slide', () => {
  const course = new Course({
    points: [[0, 0], [0, -1500]],
    sections: [[0, 'street', 45, 6]],
  });
  // Start far enough from the start line for a full circle in either direction.
  for (const [id, keys, auto] of [
    ['sf90', { left: true, gas: true, brakeReverse: true }, false],
    ['812', { right: true, gas: true, handbrake: true }, false],
    ['su7', { right: true, gas: true, brake: true }, false],
    ['jesko', { tilt: -1, brake: true }, true],
    ['ninebot', { tilt: 1, handbrake: true }, true],
  ]) {
    const car = cars.find(c => c.id === id);
    const race = new RaceState(course, [car], [axles]), p = race.player;
    Object.assign(p, startingPose(course, 400, 0, axles));
    let entered = false, yaw = 0;
    for (let i = 0; i < 30 * 60; i++) {
      const previousRun = race.driftRun;
      race.step(dt, { ...keys, boost: true }, auto);
      if (entered) {
        assert.ok(race.drifting && race.driftRun > previousRun, id + ' lost its slide');
        yaw += p.yawRate * dt;
      } else entered = race.drifting;
    }
    assert.ok(entered && Math.abs(yaw) > 4 * Math.PI && race.driftRun > 100, id);
    assert.ok(Math.abs(p.rearSlip) > 0.25 && p.speed > 0 && p.engine.load > 0.9);
    assert.equal(race.nitroUsed, 0);
    assert.equal(race.hits, 0);
    // A momentary speed loss in a slow corner must not reset a held slide.
    p.speed = 3.5;
    const beforeSlowCorner = race.driftRun;
    race.step(dt, keys, auto);
    assert.ok(race.drifting && race.driftRun > beforeSlowCorner);
    const total = race.driftDistance;
    for (let i = 0; i < 60; i++) race.step(dt, { gas: true }, auto);
    assert.ok(!race.drifting && race.driftRun === 0 && Math.abs(p.rearSlip) < 0.01);
    assert.equal(race.driftDistance, total);
  }
});

test('S crosses zero before reversing, and a straight handbrake holds the car at rest', () => {
  for (const auto of [false, true]) {
    const race = new RaceState(straight, [cars[0]], [axles]), p = race.player;
    Object.assign(p, startingPose(straight, 350, 0, axles), { speed: 14 });
    let stopped = false;
    for (let i = 0; i < 300; i++) {
      race.step(dt, { brakeReverse: true, boost: true }, auto);
      if (p.speed === 0) stopped = true;
      if (p.speed < 0) assert.ok(stopped);
    }
    assert.ok(p.speed < -6 && p.engine.gear === -1 && race.nitroUsed === 0);
    for (let i = 0; i < 120; i++) race.step(dt, { handbrake: true }, auto);
    assert.equal(p.speed, 0);
    for (let i = 0; i < 60; i++) race.step(dt, { gas: true, brakeReverse: true }, auto);
    assert.equal(p.speed, 0);
    assert.ok(!race.drifting && p.engine.gear === 1);
    for (let i = 0; i < 60; i++) race.step(dt, { gas: true }, auto);
    assert.ok(p.speed > 5 && p.engine.gear === 1);
  }
});

test('reverse stops first, backs up with signed steering and safely returns to first in either throttle mode', () => {
  for (const car of roadVehicles) {
    for (const auto of [false, true]) {
      const race = new RaceState(straight, [car], [axles]),
        p = race.player;
      p.speed = 18;
      let stopped = false,
        turnPoint = 0;
      for (let i = 0; i < 150; i++) {
        race.step(dt, { reverse: true, boost: true }, auto);
        if (p.speed === 0) {
          stopped = true;
          turnPoint = p.d;
        }
        if (p.speed < 0)
          assert.ok(stopped, 'changed direction before stopping');
        assert.ok(Number.isFinite(p.engine.rpm));
      }
      assert.ok(p.speed < -6 && p.d < turnPoint - 4 && p.engine.gear === -1);
      assert.ok(p.engine.rpm > p.engine.spec.idle && race.nitroUsed === 0);
      race.step(dt, { reverse: true, right: true }, auto);
      assert.ok(p.frontAngle > 0 && p.yawRate < 0);
      for (let i = 0; i < 32; i++)
        race.step(dt, { brake: true, reverse: true }, auto);
      assert.equal(p.speed, 0);
      for (let i = 0; i < 15; i++)
        race.step(dt, auto ? {} : { gas: true }, auto);
      const launchSpeed = Math.min(1, (car.accelTo ?? 100) / (3.6 * car.accel) * 0.20);
      assert.ok(p.speed > launchSpeed && p.engine.gear === 1);
    }
  }
  const race = new RaceState(straight, [cars[0]], [axles]);
  for (let i = 0; i < 900; i++) race.step(dt, { reverse: true });
  almost(race.player.d, straight.pavementStart + cars[0].length / 2, 0.002);
  assert.equal(race.player.speed, 0);
  assert.ok(!race.result && race.player.engine.gear === -1);
});

test('every road vehicle can finish Shanghai with a four-vehicle grid', () => {
  const course = new Course(
    JSON.parse(
      readFileSync(new URL('../dist/assets/track.json', import.meta.url)),
    ),
  );
  for (const selected of roadVehicles) {
    const grid = raceGrid(selected);
    const race = new RaceState(
      course,
      grid,
      grid.map(() => axles),
    );
    const allowedTime = Math.max(320, course.length * 3.6 / selected.top * 1.65);
    for (let i = 0; i < 60 * allowedTime && !race.result; i++) {
      const p = race.player,
        ahead = course.at(p.d + Math.min(25, 5 + p.speed * 0.24));
      const delta = Math.atan2(ahead.x - p.x, p.z - ahead.z) - p.heading;
      const error =
        Math.atan2(Math.sin(delta), Math.cos(delta)) - 0.13 * p.yawRate;
      race.step(dt, { left: error < -0.012, right: error > 0.012 });
      assert.ok(
        Number.isFinite(race.player.heading) && Number.isFinite(race.player.x),
      );
      assert.ok(Math.abs(race.player.lane) < roadHalfWidth + railOffset);
    }
    assert.ok(
      race.player.finish > 0 && race.player.d >= course.length,
      selected.id,
    );
    assert.ok(
      race.racers.slice(1).every(r => r.d > course.length * 0.85 * Math.min(1, r.car.top / selected.top)),
    );
  }
});

test('on a long straight the cruise controller and a rival sustain torque without alternating lift and gas', () => {
  const runway = new Course({points:[[0,0],[0,-14000]]});
  const grid = ['chiron','sf90'].map(id => cars.find(c => c.id === id));
  const race = new RaceState(runway,grid,[axles,axles]);
  const step = () => race.step(dt,{cruiseSpeed:57},false);
  for (let i=0;i<55*60;i++) step();
  almost(race.player.speed,57,.01);
  const settled = race.racers.map(r => ({speed:r.speed, load:r.engine.load, gear:r.engine.gear}));
  for (let frame=0;frame<12*60;frame++) {
    step();
    race.racers.forEach((r,i) => {
      almost(r.speed,settled[i].speed,.01);
      almost(r.engine.load,settled[i].load,.002);
      assert.ok(r.engine.load>.05 && r.engine.load<.95);
      assert.equal(r.engine.gear,settled[i].gear);
    });
  }
});
