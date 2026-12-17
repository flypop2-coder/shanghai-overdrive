import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { LocalStreetNetwork } from '../src/local-street-network.js';
import { Course } from '../src/course.js';
import { CityNetwork, CityDriveCourse } from '../src/city-network.js';
import { RaceState } from '../src/physics.js';
import { startingPose, opponentSteering } from '../src/steering.js';
import { cars } from '../src/ui.js';

const asset = (path) =>
  JSON.parse(readFileSync(new URL('../dist/assets/' + path, import.meta.url)));
const catalog = asset('routes/catalog.json');
const network = new CityNetwork(
  catalog.map(({ id }) => {
    const path =
      id === 'bund-lujiazui' ? 'track.json' : 'routes/' + id + '/track.json';
    return new Course({ ...asset(path), id });
  }),
  catalog,
  asset('city-world/network.json'),
);

test('all nine career courses in Shanghai can reach one another in both directions', () => {
  assert.equal(network.catalog.length, 9);
  assert.equal(network.places.length, 16);
  assert.equal(network.roads.size, 45);
  for (const start of network.places)
    for (const end of network.places) {
      const path = network.path(start, end);
      const driven = path.legs.reduce(
        (total, leg) => total + Math.abs(leg.to - leg.from),
        0,
      );
      assert.ok(Math.abs(driven - path.length) < 0.01);
      assert.ok(Math.abs(network.path(end, start).length - path.length) < 0.01);
      if (start !== end) assert.ok(path.length > 0);
    }
  const between = (a, b) =>
    network.path(
      network.places.find((p) => p.id === a),
      network.places.find((p) => p.id === b),
    );
  const bridge = between('bund-lujiazui/start', 'north-suzhou/start');
  assert.deepEqual(
    bridge.legs.map((l) => l.road),
    ['waibaidu'],
  );
  assert.ok(bridge.length > 530 && bridge.length < 540);
  const airport = between(
    'shanghai-circuit/start',
    'pudong-airport/start',
  ).legs.map((l) => l.road);
  for (const road of ['outer-ring', 'yingbin-s1', 'jiading-pit'])
    assert.ok(airport.includes(road), road);
  const pit = network.path(
    { road: 'circuit-pitlane', s: 420 },
    network.places.find((p) => p.id === 'shanghai-circuit/start'),
  );
  assert.deepEqual(
    pit.legs.map((l) => l.road),
    ['circuit-pitlane', 'shanghai-circuit'],
  );
});

test('every junction can be driven onto each outgoing centreline and every connector has scenery coverage', () => {
  // A tunnel mouth can reach the Bund via local streets on either bank.
  const network = new CityNetwork(catalog.map(({id}) => new Course({
    ...asset(id==='bund-lujiazui'?'track.json':'routes/'+id+'/track.json'),id
  })),catalog,asset('city-world/network.json'));
  network.local=new LocalStreetNetwork(asset('local-streets/network.json'),network);
  const index = asset('city-world/tiles/index.json');
  const covered = new Set(index.tiles.map(([x, z]) => x + '_' + z));
  const [destination] = network.places;
  let arms = 0;
  for (const node of network.nodes) {
    const source = network.roads.get(node.road),
      a = source.point(node.s);
    for (const exit of node.exits) {
      const target = network.roads.get(exit.road),
        b = target.point(exit.s);
      assert.ok(
        Math.hypot(a.x - b.x, a.z - b.z) < 4,
        node.road + ' / ' + exit.road,
      );
      assert.ok(Math.abs(a.y - b.y) < 0.35);
      for (const sign of [-1, 1]) {
        const run = Math.min(58, sign > 0 ? target.length - exit.s : exit.s);
        if (run < 20) continue;
        const drive = new CityDriveCourse(network, node, destination);
        for (let i = 0; i <= run; i++) {
          const p = target.point(exit.s + sign * i);
          drive.project(p.x, p.z, drive.location.s);
        }
        assert.equal(
          drive.active.id,
          target.id,
          node.road + ' to ' + exit.road,
        );
        assert.ok(
          Math.abs(drive.location.s - (exit.s + sign * Math.floor(run))) < 1.1,
        );
        arms++;
      }
    }
  }
  assert.ok(arms >= 80);
  for (const road of network.roads.values()) {
    for (let s = 0; s < road.length; s += 80) {
      const p = road.point(s);
      assert.ok(
        covered.has(
          Math.floor(p.x / index.size) + '_' + Math.floor(p.z / index.size),
        ),
        road.id + ' ' + s,
      );
    }
  }
});

test('crossing an unrelated elevated road never changes road or elevation', () => {
  const make = (id, points, y) =>
    new Course({
      id,
      points,
      stages: [[0, id]],
      heights: [
        [0, y],
        [200, y],
      ],
    });
  const roads = [
    make(
      'street',
      [
        [-100, 0],
        [100, 0],
      ],
      0.45,
    ),
    make(
      'viaduct',
      [
        [0, -100],
        [0, 100],
      ],
      9,
    ),
  ];
  const n = new CityNetwork(roads, [], { links: [] });
  const drive = new CityDriveCourse(
    n,
    { road: 'street', s: 85 },
    { road: 'street', s: 160 },
  );
  for (let x = -15; x < 20; x += 0.5) {
    const p = drive.project(x, 0, drive.location.s);
    assert.equal(drive.active.id, 'street');
    assert.ok(Math.abs(p.y - 0.45) < 0.001);
  }
  assert.throws(() =>
    n.path({ road: 'street', s: 100 }, { road: 'viaduct', s: 100 }),
  );
});

test('the stock vehicle physics drive across Waibaidu Bridge, through both junctions, without a reset', () => {
  const start = { road: 'bund-lujiazui', s: 35 },
    end = { road: 'north-suzhou', s: 90 };
  const drive = new CityDriveCourse(network, start, end);
  const axles = {
    wheelbase: 2.65,
    rearZ: 1.32,
    frontZ: -1.33,
    frontHalfTrack: 0.8,
    rearHalfTrack: 0.8,
  };
  const race = new RaceState(drive, [cars[0]], [axles], drive),
    p = race.player;
  Object.assign(p, startingPose(drive, start.s, 0, axles));
  p.guideLane = 0;
  p.heading += Math.PI;
  const route = drive.plan.legs,
    history = [];
  let travel = 0;
  function targetAhead(distance) {
    let index = route.findIndex((leg) => leg.road === drive.active.id),
      s = p.d;
    for (; index < route.length; index++) {
      const leg = route[index],
        available = Math.abs(leg.to - s);
      if (distance <= available || index === route.length - 1)
        return network.roads
          .get(leg.road)
          .at(s + Math.sign(leg.to - leg.from) * Math.min(distance, available));
      distance -= available;
      s = route[index + 1].from;
    }
  }
  for (
    let frame = 0;
    frame < 100 * 60 && !drive.navigation().arrived;
    frame++
  ) {
    const ahead = targetAhead(6),
      oldX = p.x,
      oldZ = p.z;
    const tilt = opponentSteering({ at: () => ahead }, p);
    race.step(1 / 60, { tilt, gas: p.speed < 10, brake: p.speed > 11 }, false);
    const moved = Math.hypot(oldX - p.x, oldZ - p.z);
    assert.ok(moved < 0.3);
    travel += moved;
    if (history.at(-1) !== drive.active.id) history.push(drive.active.id);
  }
  assert.deepEqual(history, ['bund-lujiazui', 'waibaidu', 'north-suzhou']);
  assert.ok(drive.navigation().arrived);
  assert.ok(travel > 630 && travel < 665);
  assert.equal(race.hits, 0);
  const pose = [p.x, p.z, p.speed, p.heading];
  drive.setDestination(
    network.places.find((d) => d.id === 'shanghai-circuit/start'),
  );
  assert.ok(drive.navigation().left > 40000);
  assert.deepEqual([p.x, p.z, p.speed, p.heading], pose);
});

test('the Bund approaches fit the 11.2 m truss, widen through the Suzhou junction and meet the hotel curb lines', () => {
  const link = network.roads.get('waibaidu'), race = network.roads.get('bund-lujiazui');
  const width = (road, s) => { const [l, r] = road.roadEdges(s); return r - l; };
  for (const s of [24, 75, 132]) assert.equal(width(link, s), 11.2);
  assert.ok(width(link, 218) > 25 && width(link, 218) < 26);
  assert.ok(Math.abs(width(link, 450) - 20) < .02);
  assert.deepEqual(link.roadEdges(link.length), race.roadEdges(0));
  const cross = link.carriageway(450);
  assert.equal(cross.opposing, 2); assert.equal(cross.forward, 2);
  const drive = new CityDriveCourse(network, network.places.find(p => p.id === 'bund-lujiazui/start'),
    network.places.find(p => p.id === 'north-suzhou/start'));
  const dep = drive.departure();
  assert.equal(dep.road, 'waibaidu');
  assert.equal(dep.lane, link.trafficLane(link.length, true));
  const [l, r] = link.roadEdges(link.length);
  assert.ok(dep.lane > l + 2.45 && dep.lane < (l + r) / 2);
  for (const s of [30, 42, 48, 60, 72]) {
    const [left, right] = race.roadEdges(s);
    assert.ok(right > 6 && left < -13);
    const c = race.carriageway(s);
    assert.equal(c.forward + c.opposing, 4);
    assert.ok(right - c.rightMargin < 4); // Same through lanes past the local plaza flare.
  }
  assert.ok(width(race, 48) > 24 && width(race, 48) < 25);
});

test('local connector widths retain shoulders, counts and their original edges at every splice', () => {
  const checks = [
    ['jiading-pit', 3750, 16, 3], ['disney-resort', 1780, 16.1, 4],
    ['disney-resort', 2590, 8.65, 2], ['hongqiao-hub', 950, 12.35, 3],
    ['shendi-pudong', 1890, 10.85, 3], ['yingbin-s1', 6250, 16.3, 4],
  ];
  for (const [id, s, width, lanes] of checks) {
    const road = network.roads.get(id), cross = road.carriageway(s);
    assert.ok(Math.abs(cross.right - cross.left - width) < 0.65, id);
    assert.equal(cross.forward, lanes); assert.equal(cross.opposing, 0);
    assert.ok(cross.rightMargin > .3);
    for (const [a, b] of road.data.carriageway.ranges) {
      for (const [s0, outside] of [[a, a - .005], [b, b + .005]]) {
        const adjoining = road.carriageway(outside);
        if (road.elevatedRun(outside)) {
          assert.ok(adjoining && adjoining.forward+adjoining.opposing>0, id);
          const edge = road.carriageway(s0);
          assert.ok(Math.max(Math.abs(adjoining.leftMargin-edge.leftMargin),Math.abs(adjoining.rightMargin-edge.rightMargin)) < .015, id);
        } else assert.equal(adjoining,null);
        assert.ok(road.roadEdges(s0).every((v, i) => Math.abs(v - road.roadEdges(outside)[i]) < .015));
      }
    }
  }
});

test('daytime city geometry includes the measured opposite deck without adding an inside sidewalk', async () => {
  const {drawRoad} = await import('../src/route-scene.js');
  const road = network.roads.get('bund-lujiazui'), s = 5550;
  const plan = { width: d => road.roadEdges(d), openAt: () => false, street: () => false, kindAt: () => 'elevated' };
  const surface = {}, detail = {};
  const group = drawRoad(road, s, s + 3, {road:surface, solid:detail}, plan, false, false);
  const mesh = group.children.find(v => v.material === surface);
  const points = mesh.geometry.attributes.position, axis = road.at(s);
  const offsets = [];
  for (let i = 0; i < points.count; i++) {
    const dx = points.getX(i) - axis.x, dz = points.getZ(i) - axis.z;
    if (Math.abs(dx * axis.tx + dz * axis.tz) < .01) offsets.push(dz * axis.tx - dx * axis.tz);
  }
  const p = road.parallelSection(s);
  for (const edge of [...road.roadEdges(s), p.left, p.right]) assert.ok(offsets.some(u => Math.abs(u - edge) < .002));
  assert.ok(offsets.length >= 4);
});

test('free driving can cross a painted opening and then follows the correct side of a raised divider', () => {
  const start = {road:'bund-lujiazui', s:890}, drive = new CityDriveCourse(network, start, start);
  const vehicle = {car: {width:2.014,length:4.85}, rearSlip:0, speed:0, oppositeRoad:null};
  const set = (s, lane) => {
    const axis = drive.active.at(s), p = drive.active.at(s, lane);
    Object.assign(vehicle, {x:p.x,z:p.z,road:axis,d:s,lane,heading:axis.heading});
  };
  const road = drive.active;
  const p = road.parallelSection(890);
  set(890,(p.left + p.right) / 2); drive.resolve(vehicle);
  assert.equal(vehicle.oppositeRoad, road);
  const q = road.parallelSection(910);
  set(910,(q.left + q.right) / 2); const before=vehicle.lane; drive.resolve(vehicle);
  assert.equal(vehicle.lane,before);
  set(910,q.right+.8); drive.resolve(vehicle);
  assert.ok(vehicle.lane < q.right-.9);
});
