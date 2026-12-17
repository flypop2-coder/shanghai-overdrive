import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { CityDriveCourse } from '../src/city-network.js';
import { cars } from '../src/ui.js';
import { RaceState } from '../src/physics.js';
import { startingPose, steerToward } from '../src/steering.js';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';

const { main: network, graph } = loadNetwork(fileURLToPath(new URL('../dist/assets', import.meta.url)));
network.local = graph;

test('bridge traffic lanes keep their deck through connected side streets and guardrail corrections', () => {
  const runs = [
    ['waibaidu', 460, 320],
    ['waibaidu', 130, 220],
    ['sichuan-road-bridge', .4, 25],
    ['yangpu-eastbound', 0, 1500],
    ['yangpu-westbound', 2600, 3100],
    ['lupu-eastbound', 3700, 4470],
    ['lupu-westbound', 5350, 6150],
    ['bund-lujiazui', 7380, 7790],
    ['bund-lujiazui', 11265, 11142],
  ];
  for (const id of ['812', 'zx820rr', 'su7']) {
    const car = cars.find(entry => entry.id === id);
    for (const [roadId, start, end] of runs) {
      const road = network.road(roadId), drive = new CityDriveCourse(network, {road:roadId, s:start});
      const sign = Math.sign(end - start);
      let previous;
      for (let s = start; (end - s) * sign > 0; s += sign * 1.2) {
        const position = road.at(s, road.trafficLane(s, sign < 0));
        const underTyres = drive.project(position.x, position.z, drive.location.s);
        const vehicle = {
          ...position, road:underTyres, d:underTyres.d, lane:underTyres.lane,
          heading:position.heading + (sign < 0 ? Math.PI : 0), speed:22, rearSlip:0,
          car, oppositeRoad:previous?.oppositeRoad,
        };
        assert.equal(drive.active.id, roadId, id + ' at ' + roadId + ' / ' + s);
        assert.ok(Math.abs(underTyres.y - position.y) < .08);
        assert.ok(drive.resolve(vehicle, previous) < .08);
        assert.equal(drive.active.id, roadId);
        previous = vehicle;
      }
    }
  }
});

test('even a short exit wholly inside a bridgehead intersection remains accessible', () => {
  const road = network.road('waibaidu');
  const gate = network.exitsAt(road.id, 383, 3).find(node => node.exits.some(exit => exit.road === 'local-3216'));
  for (const exit of gate.exits) {
    const target = network.road(exit.road);
    const drive = new CityDriveCourse(network, {road:road.id, s:gate.s - 12});
    for (let s = gate.s - 12; s < gate.s; s += .5) {
      const p = road.at(s);
      drive.project(p.x, p.z, drive.location.s);
    }
    const direction = exit.s === 0 ? 1 : -1;
    for (let distance = 0; distance < Math.min(target.length, 32); distance += .5) {
      const p = target.at(exit.s + direction * distance);
      drive.project(p.x, p.z, drive.location.s);
    }
    assert.equal(drive.active.id, target.id);
  }
});

test('reversing course updates the remaining distance until the next real routing decision', () => {
  const road = network.road('waibaidu');
  // Use a destination on the Bund for a guaranteed southbound first
  // leg. Local-121 is now reached faster via the new northbound detour.
  const drive = new CityDriveCourse(network, {road:road.id, s:430}, {road:'bund-lujiazui', s:150});
  assert.ok(drive.plan.legs[0].to > 430);
  const initial = drive.navigation().left;
  let searches = 0;
  const reroute = drive.reroute.bind(drive);
  drive.reroute = () => { searches++; reroute(); };
  function move(s) {
    const p = road.at(s);
    drive.project(p.x, p.z, drive.location.s);
    return drive.navigation().left;
  }
  for (let s = 429; s >= 390; s--) assert.ok(Math.abs(move(s) - (initial + 430 - s)) < .02);
  assert.equal(searches, 0);
  for (let s = 389; s >= 360; s--) move(s);
  assert.equal(searches, 1);
  for (let i = 0; i < 60; i++) drive.navigation();
  assert.equal(searches, 1);
});

test('keyboard steering can stay on the through road or take a shallow bridge fork without a navigation plan', () => {
  const axles = {wheelbase:2.75, rearZ:1.37, frontHalfTrack:.84, rearHalfTrack:.86};
  for (const [id, gate, exitId] of [
    ['yangpu-eastbound', 2180.3, 'local-7288'],
    ['lupu-westbound', 4634.2, 'local-9021'],
  ]) {
    const road = network.road(id), exit = network.road(exitId);
    for (const takeExit of [false, true]) {
      const start = gate - 20;
      const drive = new CityDriveCourse(network, {road:id, s:start});
      const race = new RaceState(drive, [cars[0]], [axles], drive), car = race.player;
      Object.assign(car, startingPose(road, start, 0, axles));
      let exitStation = 0;
      for (let frame = 0; frame < 750; frame++) {
        const station = road.project(car.x, car.z, drive.active === road ? car.d : gate + exitStation).d;
        let target = road.at(station + 8);
        if (takeExit && station + 8 >= gate) {
          exitStation = exit.project(car.x, car.z, exitStation).d;
          target = exit.at(exitStation + 8);
        }
        const turn = steerToward(car, target);
        race.step(1 / 60, {gas:car.speed < 8, left:turn < -.012, right:turn > .012}, false);
      }
      assert.equal(drive.active.id, takeExit ? exitId : id);
      assert.ok(car.d > (takeExit ? 65 : gate + 65));
      assert.equal(race.hits, 0);
    }
  }
});
