import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Course } from '../src/course.js';
import { CityDriveCourse } from '../src/city-network.js';
import { RaceState } from '../src/physics.js';
import { RoadBoundaries } from '../src/road-boundaries.js';
import { StreetPlan } from '../src/street-plan.js';
import { startingPose } from '../src/steering.js';
import { createTestAutopilot } from '../src/test-autopilot.js';
import { campaignGrid, levelAt } from '../src/campaign.js';
import { cars, raceGrid } from '../src/ui.js';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';

const assets = new URL('../dist/assets/', import.meta.url);
const { main:network, graph } = loadNetwork(fileURLToPath(assets));
network.local = graph;
const axles = { wheelbase:2.75, rearZ:1.37, frontHalfTrack:.84, rearHalfTrack:.86 };
const dt = 1 / 60;

function cityTrip(from, to, car = cars[0]) {
  const drive = new CityDriveCourse(network, from, to);
  const race = new RaceState(drive, [car], [axles], drive);
  const start = drive.departure();
  Object.assign(race.player, startingPose(drive, start.s, start.lane ?? 0, axles));
  race.player.heading = start.heading ?? race.player.heading;
  return race;
}

function eventRace(road, grid, playerAxles = axles) {
  const junctions = road.data.cityModel?.junctions ?? 'junctions.json';
  const survey = JSON.parse(readFileSync(new URL('routes/' + road.id + '/' + junctions, assets)));
  const rails = new RoadBoundaries(road, [], new StreetPlan(road, survey));
  const drive = new CityDriveCourse(network, {road:road.id, s:0});
  drive.followRace(road, rails);
  return new RaceState(road, grid, grid.map((_, i) => i === 0 ? playerAxles : axles), rails, drive);
}

test('automatic controls finish all nine surveyed courses against a live grid through the normal tyre simulation', () => {
  for (const {id} of network.catalog) {
    const road = network.road(id);
    const race = eventRace(road, raceGrid(cars[0]));
    const pilot = createTestAutopilot(race);
    let steering = 0, slowed = false;
    for (let i = 0; !race.result && i * dt < road.length / 13 + 30; i++) {
      const input = pilot.inputs(dt);
      race.step(dt, input, false);
      steering = Math.max(steering, Math.abs(race.player.frontAngle));
      if (input.reverse && race.player.speed > 5) slowed = true;
    }
    assert.ok(race.result && race.player.d >= road.length, id);
    assert.ok(steering > .04 && slowed, id);
    assert.equal(race.hits, 0, id);
  }
});

test('the city pilot follows one-way side streets and reverse legs and can depart again after a changed destination', () => {
  const side = {road:'local-637', s:57.95}, bund = {road:'bund-lujiazui', s:140};
  const race = cityTrip(side, bund), drive = race.playerCourse, pilot = createTestAutopilot(race);
  for (const place of [bund, side]) {
    if (drive.destination !== place) drive.setDestination(place);
    const roads = new Set();
    for (let i = 0; i < 90 / dt; i++) {
      race.step(dt, pilot.inputs(dt), false);
      // The HUD also updates the navigation path while physically crossing other roads.
      if (i % 4 === 0) drive.navigation();
      roads.add(drive.active.id);
    }
    assert.ok(roads.has('waibaidu'));
    assert.equal(drive.active.id, place.road);
    assert.ok(drive.navigation().left < 2.5);
    assert.equal(race.player.speed, 0);
  }
});

test('a car facing away from its destination turns around and brakes to a complete stop', () => {
  const race = cityTrip({road:'north-suzhou', s:580}, {road:'north-suzhou', s:505});
  race.player.heading += Math.PI;
  const pilot = createTestAutopilot(race);
  let reversed = false;
  for (let i = 0; i < 32 / dt; i++) {
    race.step(dt, pilot.inputs(dt), false);
    reversed ||= race.player.speed < -.4;
  }
  assert.ok(reversed);
  assert.equal(race.hits, 0);
  assert.equal(race.player.speed, 0);
  assert.ok(race.playerCourse.navigation().left < 2.5);
});

test('X2 takes off, holds altitude over Waibaidu Bridge, turns onto North Suzhou and lands at its destination', () => {
  const car = cars.find(c => c.aircraft);
  const race = cityTrip({road:'waibaidu', s:280}, {road:'north-suzhou', s:36}, car);
  const pilot = createTestAutopilot(race);
  let altitude = 0, descent = false;
  for (let i = 0; i < 52 / dt; i++) {
    const input = pilot.inputs(dt);
    race.step(dt, input, false);
    altitude = Math.max(altitude, race.player.flight.height);
    descent ||= input.descend;
    if (i % 4 === 0) race.playerCourse.navigation();
  }
  assert.ok(altitude > 10 && descent && race.player.flight.landed);
  assert.equal(race.playerCourse.active.id, 'north-suzhou');
  assert.ok(race.playerCourse.navigation().left < 2.5);
  assert.equal(race.player.speed, 0);
});

test('X2 crosses the Jing’an timing gate before the next overlapping street takes over its airborne projection', () => {
  const road = network.road('xintiandi-jingan');
  const drive = new CityDriveCourse(network, {road:road.id, s:0});
  const rails = new RoadBoundaries(road);
  drive.followRace(road, rails);
  const race = new RaceState(road, [cars.find(c => c.aircraft)], [null], rails, drive);
  const pilot = createTestAutopilot(race);
  for (let i = 0; i < 350 / dt && !race.result; i++) {
    race.step(dt, pilot.inputs(dt), false);
    if (i % 4 === 0) drive.navigation();
  }
  assert.ok(race.result);
  assert.equal(drive.active, road);
  assert.ok(race.player.flight.height > 5 && race.player.d >= road.length);
});


function countBarrierContacts(race) {
  // Record physical corrections as well as scored hits. The normal score
  // ignores very slow scrapes and contacts inside the collision cooldown.
  const boundaries = race.playerBoundaries;
  const resolve = boundaries.resolve.bind(boundaries);
  let contacts = 0;
  boundaries.resolve = (car, previous, onContact) => {
    const {x, z} = car;
    const impact = resolve(car, previous, onContact);
    if (Math.hypot(car.x - x, car.z - z) > 1e-5) contacts++;
    return impact;
  };
  return () => contacts;
}

test('high-speed pilot completes all nine events without a barrier correction and reaches the Chiron limiter on the outer ring', () => {
  const car = cars.find(c => c.id === 'chiron');
  for (const [index, {id}] of network.catalog.entries()) {
    const road = network.road(id);
    const race = eventRace(road, campaignGrid(car, levelAt(0, index)));
    const contacts = countBarrierContacts(race), pilot = createTestAutopilot(race);
    let peak = 0, serviceBraked = false;
    while (!race.result && race.time < road.length / 12 + 30) {
      const input = pilot.inputs(dt, true);
      race.step(dt, input, false);
      peak = Math.max(peak, race.player.speed * 3.6);
      serviceBraked ||= input.reverse && race.player.speed > 8;
    }
    assert.ok(race.result && serviceBraked, id);
    assert.equal(contacts(), 0, id);
    if (id === 'outer-ring') assert.ok(peak > car.top - 1, id);
  }
});

test('the Vision GT clears the outside kerb of the narrow Huashan street turn with its model wheelbase', () => {
  const road = network.road('yuyuan-changle-huashan'), car = cars.find(c => c.id === 'visiongt');
  const modelAxles = {...axles, wheelbase:3.01608157, rearZ:1.412195085};
  const race = eventRace(road, campaignGrid(car, levelAt(5, 3)), modelAxles);
  const contacts = countBarrierContacts(race), pilot = createTestAutopilot(race);
  while (!race.result && race.time < 240) race.step(dt, pilot.inputs(dt, true), false);
  assert.ok(race.result);
  assert.equal(contacts(), 0);
});

test('engaging fast mode while moving towards either motorway edge recovers inside the carriageway', () => {
  const car = cars.find(c => c.id === 'chiron'), road = network.road('outer-ring'), s = 8000;
  for (const side of [-1, 1]) {
    const race = cityTrip({road:road.id, s}, {road:road.id, s:s + 2000}, car);
    const [left, right] = road.roadEdges(s);
    const lane = side < 0 ? left + car.width / 2 + 1.55 : right - car.width / 2 - 1.55;
    Object.assign(race.player, startingPose(road, s, lane, axles));
    race.player.speed = 43;
    race.player.heading += side * .055;
    const contacts = countBarrierContacts(race), pilot = createTestAutopilot(race);
    pilot.inputs(dt); // Switch from normal control while guidance is cached.
    let braked = false;
    for (let i = 0; i < 2 / dt; i++) {
      const keys = pilot.inputs(dt, true);
      race.step(dt, keys, false);
      braked ||= !!keys.reverse;
    }
    assert.ok(braked && Math.abs(race.player.lane) < 2);
    assert.equal(contacts(), 0);
  }
});

test('fast navigation turns through a narrow side street, stops, and follows the return trip', () => {
  const side = {road:'local-637', s:57.95}, bund = {road:'bund-lujiazui', s:140};
  const race = cityTrip(side, bund), pilot = createTestAutopilot(race), drive = race.playerCourse;
  const contacts = countBarrierContacts(race);
  for (const to of [bund, side]) {
    if (drive.destination !== to) drive.setDestination(to);
    for (let i = 0; i < 80 / dt; i++) {
      race.step(dt, pilot.inputs(dt, true), false);
      if (i % 4 === 0) drive.navigation();
    }
    assert.equal(drive.active.id, to.road);
    assert.ok(drive.navigation().left < 2.5);
    assert.equal(race.player.speed, 0);
    assert.equal(contacts(), 0);
  }
});

test('street driving takes the signed fork between the Bund and both banks of Suzhou Creek', () => {
  const south={road:'local-1615',s:110}, bund={road:'waibaidu',s:360};
  const cases=[
    [south,bund,['local-1615','local-1169','waibaidu']],
    [{road:'waibaidu',s:109},south,['waibaidu','local-1171','local-1615']],
    [{road:'zhapu-road-bridge',s:170},bund,['zhapu-road-bridge','local-1615','local-1169','waibaidu']],
  ];
  for(const [from,to,expected] of cases) {
    const race=cityTrip(from,to),drive=race.playerCourse,pilot=createTestAutopilot(race);
    const roads=[];
    for(let i=0;i<100/dt;i++){
      race.step(dt,pilot.inputs(dt),false);
      if(i%4===0)drive.navigation();
      if(roads.at(-1)!==drive.active.id)roads.push(drive.active.id);
    }
    assert.deepEqual(roads,expected);
    assert.equal(race.hits,0);
    assert.equal(race.player.speed,0);
    assert.ok(drive.navigation().left<2.5);
  }
});

function controlledFastRun(points, halfWidth, startingSpeed) {
  const course = new Course({ id:'pilot-test', points, stages:[[0, 'test']], sections:[[0, 'highway', halfWidth, 4]] });
  const car = cars.find(car => car.id === 'chiron');
  const race = new RaceState(course, [car], [axles]);
  Object.assign(race.player, startingPose(course, 100, 0, axles), {speed:startingSpeed});
  const pilot = createTestAutopilot(race);
  const contacts = countBarrierContacts(race);
  function step() {
    race.time += dt;
    race.nitro = 0;
    const keys = pilot.inputs(dt, true);
    race.drivePlayer(dt, keys, false, race.updateSteeringInput(dt, keys));
    for (const rival of race.racers.slice(1))
      Object.assign(rival, startingPose(course, rival.d + rival.speed * dt, rival.lane, axles));
  }
  function addTraffic(s, lane, speed) {
    const rival = {...startingPose(course,s,lane,axles), speed, car:{width:2,length:4.6}};
    race.racers.push(rival);
    return rival;
  }
  return {race, step, contacts, addTraffic};
}

test('fast pilot clears a slower car on either side and returns after the bumpers clear', () => {
  for (const occupiedSide of [-1, 1]) {
    const {race, step, contacts, addTraffic} = controlledFastRun([[0,0],[0,-3000]], 8.2, 55);
    const player = race.player, lead = addTraffic(165,0,23);
    addTraffic(64,3.2*occupiedSide,72);
    let cleared = Infinity, alongside = false;
    for (let i = 0; i < 9 / dt; i++) {
      step();
      for (const other of race.racers.slice(1)) {
        if (Math.abs(player.d-other.d) >= (player.car.length+other.car.length)/2) continue;
        const gap = Math.abs(player.lane-other.lane) - (player.car.width+other.car.width)/2;
        assert.ok(gap > .55, 'leave clearance to both the lead and the fast rear car');
        if (other === lead) {
          alongside = true;
          assert.equal(Math.sign(player.lane), -occupiedSide);
        }
      }
      if (player.d > lead.d + 6) cleared = Math.min(cleared,race.time);
      assert.ok(player.speed >= 54, 'open passing lane should preserve approach speed');
    }
    assert.ok(alongside && cleared < 2.5);
    assert.ok(Math.abs(player.lane) < .3);
    assert.equal(contacts(), 0);
  }
});

test('fast pilot follows behind when the road cannot fit two cars side by side', () => {
  const {race, step, contacts, addTraffic} = controlledFastRun([[0,0],[0,-3000]], 2.15, 55);
  const lead = addTraffic(165,0,23);
  for (let i = 0; i < 8 / dt; i++) {
    step();
    assert.ok(lead.d-race.player.d > (race.player.car.length+lead.car.length)/2);
  }
  assert.ok(Math.abs(race.player.speed-lead.speed) < 1);
  assert.equal(contacts(), 0);
});

test('fast pilot carries speed around a sustained 220 metre radius sweep without nitro', () => {
  const radius = 220;
  const points = Array.from({length:390}, (_,i) => [radius*(1-Math.cos(i*.01)), -radius*Math.sin(i*.01)]);
  const {race, step, contacts} = controlledFastRun(points,8.2,70);
  for (let i = 0; i < 8 / dt; i++) step();
  assert.ok(race.player.speed*3.6 > 265);
  assert.equal(contacts(), 0);
});
