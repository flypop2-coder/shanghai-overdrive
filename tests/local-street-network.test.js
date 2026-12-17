import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Course } from '../src/course.js';
import { CityNetwork, CityDriveCourse } from '../src/city-network.js';
import { LocalStreetNetwork } from '../src/local-street-network.js';
import {
  accessibility,
  loadNetwork,
} from '../tools/audit_local_street_network.mjs';

const assets = fileURLToPath(new URL('../dist/assets/', import.meta.url));
const { main, graph } = loadNetwork(assets);
main.local = graph;
const d = graph.data;
const sample = { road: 'bund-lujiazui', s: 140 };

test('all supplemental junctions meet a surveyed main road and local roads load on demand', () => {
  assert.equal(main.roads.size, 45);
  assert.ok(d.edges.length > 3000 && d.ports.length > 175);
  assert.equal(graph.cache.filter(Boolean).length, 0);
  for (const [node, mainIndex, dm, cm, error] of d.ports) {
    const id = d.main[mainIndex],
      road = main.roads.get(id),
      s = Math.min(road.length, dm / 10),
      p = road.point(s);
    const [x, z, ref] = d.nodes[node];
    assert.ok(Number.isSafeInteger(ref) && ref > 0);
    assert.ok(
      Math.hypot(x / 10 - p.x, z / 10 - p.z) < 2.9 && error <= 275,
      id + ' at ' + s,
    );
    assert.ok(
      Math.abs(p.y - cm / 100) < 0.02 && !road.inUnderpass(s) && p.y < 1.13,
    );
    if (id === 'north-suzhou')
      assert.ok(s < 113.2, 'municipal pedestrian/cycle precinct');
  }
  const truss = main.roads.get('waibaidu').data.trussDeck.span;
  assert.ok(
    graph.exitsAt('waibaidu', (truss[0] + truss[1]) / 2, 4).length === 0,
    'no lateral gate on bridge over river',
  );
});

test('Wusong Road stays connected through short OSM intersection ways and returns by the signed street loop', () => {
  const gate = graph
    .exitsAt('north-suzhou', 100.8, 1)
    .flatMap((x) => x.exits)
    .find((x) => graph.road(x.road).name() === '吴淞路');
  const road = graph.road(gate.road),
    location = { road: gate.road, s: road.length / 2 };
  assert.deepEqual(road.data.osmWays, [47405756]);
  const there = graph.path(location, sample),
    back = graph.path(sample, location);
  assert.ok(
    there.length > 1050 &&
      there.length < 1180 &&
      back.length > 770 &&
      back.length < 900,
  );
  const names = there.legs.map((l) =>
    graph.road(l.road).name((l.from + l.to) / 2),
  );
  for (const required of ['天潼路', '长治路', '大名路'])
    assert.ok(names.includes(required));
  for (const itinerary of [there, back]) {
    assert.ok(
      Math.abs(
        itinerary.length -
          itinerary.legs.reduce((s, l) => s + Math.abs(l.to - l.from), 0),
      ) < 0.001,
    );
    for (const leg of itinerary.legs) {
      const r = graph.road(leg.road);
      if (r.local) assert.ok(r.flags & (leg.to > leg.from ? 1 : 2), leg.road);
    }
    for (let i = 1; i < itinerary.legs.length; i++) {
      const a = itinerary.legs[i - 1],
        b = itinerary.legs[i],
        p = graph.road(a.road).point(a.to),
        q = graph.road(b.road).point(b.from);
      assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 3.2);
    }
  }
  const at = road.at(location.s),
    found = graph.nearest(at.x, at.z, { y: at.y, radius: 3 });
  assert.equal(found.road.id, road.id);
  assert.ok(Math.abs(found.s - location.s) < 0.01);
  assert.equal(graph.nearest(at.x, at.z, { y: 9, radius: 100 }), null);
  const drive = new CityDriveCourse(
    main,
    { road: 'north-suzhou', s: 100 },
    sample,
  );
  for (let s = gate.s; s < Math.min(road.length, 50); s += 0.5) {
    const p = road.point(s);
    drive.project(p.x, p.z, drive.location.s);
  }
  assert.equal(drive.active.id, road.id);
  assert.ok(Number.isFinite(drive.navigation().left));
});

test('routing uses the main planner between main addresses and never changes its result by navigation caching', () => {
  const a = main.places[0],
    b = main.places.at(-1);
  assert.deepEqual(graph.path(a, b), main.mainPath(a, b));
  const id = graph.exitsAt('north-suzhou', 100.8, 1)[0].exits[0].road,
    r = graph.road(id);
  const plan = graph.path({ road: id, s: 5 }, sample),
    length = plan.length,
    advance = 9;
  plan.legs[0].from += 17;
  plan.length -= 17; // Existing HUD consumes returned legs as the driver advances.
  const next = graph.path({ road: id, s: 5 + advance }, sample);
  assert.ok(Math.abs(next.length - (length - advance)) < 0.001);
  assert.equal(next.legs[0].from, 14);
  assert.throws(
    () => graph.path({ road: 'local-999999', s: 0 }, sample),
    /道路/,
  );
});

test('each physical street reaches a surveyed gate; explicit turn restrictions give a readable no-route outcome in limited directions', () => {
  const physical = accessibility(graph, false),
    legal = accessibility(graph);
  assert.equal(physical.both, d.edges.length);
  assert.equal(legal.neither, 0);
  assert.ok(legal.both / d.edges.length > 0.98);
  for (const value of [1, 2]) {
    const k = legal.sections.indexOf(value);
    if (k < 0) continue;
    const r = graph.road('local-' + k),
      address = { road: r.id, s: r.length / 2 };
    const [allowed, blocked] =
      value === 1
        ? [
            [sample, address],
            [address, sample],
          ]
        : [
            [address, sample],
            [sample, address],
          ];
    assert.ok(graph.path(...allowed).length > 0);
    assert.throws(() => graph.path(...blocked), /单行|通行限制/);
  }
});

test('synthetic no-turn/one-way rules distinguish a physically driveable mouth from a legal route', () => {
  const road = new Course({
    id: 'main',
    points: [
      [-40, 0],
      [40, 0],
    ],
    stages: [[0, '主路']],
  });
  const main = new CityNetwork([road], [], { links: [] });
  const data = {
    version: 1,
    main: ['main'],
    names: ['来路', '右侧', '回转道', '回程'],
    nodes: [
      [0, 0, 1],
      [0, 100, 2],
      [100, 100, 3],
      [0, 200, 4],
    ],
    ways: [
      [10, 0, 1],
      [11, 1, 1],
      [12, 2, 3],
      [13, 3, 1],
    ],
    edges: [
      [0, 1, 0, 60],
      [1, 2, 1, 60],
      [1, 3, 2, 60],
      [2, 0, 3, 60],
    ],
    ports: [[0, 0, 400, 45, 0]],
    turns: [[1, 0, 1, 1]],
  };
  const g = new LocalStreetNetwork(data, main);
  const result = g.path({ road: 'local-0', s: 5 }, { road: 'local-1', s: 5 });
  assert.deepEqual(
    result.legs.map((q) => q.road),
    ['local-0', 'local-2', 'local-2', 'local-1'],
  );
  assert.ok(
    result.legs[1].to > result.legs[1].from &&
      result.legs[2].to < result.legs[2].from,
  );
  const one = g.path({ road: 'local-1', s: 8 }, { road: 'local-1', s: 3 });
  assert.ok(one.length > 20 && one.legs[0].to > one.legs[0].from);
  assert.ok(
    g.exitsAt('local-0', 10, 1)[0].exits.some((q) => q.road === 'local-1'),
  );
});

test('a roadside pinch only reduces the adjacent side and nearby stations', () => {
  const road = graph.road('local-3196');
  assert.equal(road.name(), '人民大道');
  assert.equal(road.width, 4.9);
  assert.deepEqual(road.roadEdges(16), [-4.9, 4.9]);
  assert.ok(road.clearances.some(([, left, right]) => Math.abs(left + right) > 10));
  for (const [i, a] of road.clearances.slice(0, -1).entries()) {
    const b = road.clearances[i + 1], s = (a[0] + b[0]) / 2;
    const [left, right] = road.roadEdges(s);
    assert.ok(Math.abs(left - (a[1] + b[1]) / 20) < 0.0001);
    assert.ok(Math.abs(right - (a[2] + b[2]) / 20) < 0.0001);
    assert.equal(road.carriageway(s).left, left);
    assert.equal(road.halfWidth(s), (right - left) / 2);
    for (let lane = 0; lane < road.forward; lane++) {
      const center = road.trafficLane(s, false, lane);
      assert.ok(center > left && center < right);
    }
  }
});

test('three facade corners change just the nearest usable road edge over a short distance', () => {
  for (const [id,way,station,half,left] of [
    [63,10683634,193.373,5.3,true],
    [647,47451506,63.073,3.9,true],
    [5851,1520590645,21.898,2.9,false],
  ]) {
    const road=graph.road('local-'+id);
    assert.equal(road.data.osmWays[0],way);
    const near=road.roadEdges(station);
    assert.ok(Math.abs(near[0]+half-(left ? .04 : 0))<.0001);
    assert.ok(Math.abs(near[1]-half+(left ? 0 : .04))<.0001);
    for(const s of [station-8,station+8])
      assert.deepEqual(road.roadEdges(s),[-half,half]);
  }
});
