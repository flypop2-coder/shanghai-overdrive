import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DoubleSide,
  Group,
  MeshLambertMaterial,
  Raycaster,
  Vector3,
} from 'three';
import { readFileSync } from 'node:fs';
import { makeStreetTile, StreetPlan } from '../src/street-plan.js';
import { trimCrossingBeds } from '../src/bund-junctions.js';
import { Batch } from '../src/city-geometry.js';
import { CityDriveCourse } from '../src/city-network.js';
import { connectedPlan } from '../src/connected-junctions.js';
import { bundFootprint, bundRoadSurveys } from '../src/bund-road-survey.js';
import { addBundRoadSurface, drawRoad } from '../src/route-scene.js';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';

const { main: city, graph } = loadNetwork(
  fileURLToPath(new URL('../dist/assets/', import.meta.url)),
);
city.local = graph;
const material = new MeshLambertMaterial();
const mats = { solid: material, road: material, streetRoad: material };
function paints(group) {
  const geometry = new Map();
  for (const road of group.getObjectByName('中山东一路 · 实测交通标线')
    .children)
    for (const mesh of road.children)
      geometry.set(road.name + '/' + mesh.name, mesh.geometry);
  return geometry;
}

test('waterfront paint is world-anchored while streaming the same road in any sector size', () => {
  const first = paints(addBundRoadSurface(new Group(), city, mats));
  const second = paints(addBundRoadSurface(new Group(), city, mats));
  for (const [id, spec] of bundRoadSurveys) {
    const road = city.road(id),
      plan = connectedPlan(city, road);
    assert.ok(first.has('外滩交通标线 · ' + id + '/车道线'));
    for (let s = spec.range[0]; s < spec.range[1]; s += 97) {
      const chunk = drawRoad(
        road,
        s,
        Math.min(s + 97, spec.range[1]),
        mats,
        plan,
        false,
        false,
      );
      assert.equal(
        chunk.children.length,
        0,
        'duplicate geometry at ' + id + '/' + s,
      );
    }
  }
  for (const [name, geo] of first) {
    const coords = geo.attributes.position;
    assert.deepEqual(
      coords.array,
      second.get(name).attributes.position.array,
      name,
    );
    assert.ok(coords.array.every(Number.isFinite), name);
    assert.ok(
      geo.attributes.normal.array.every((n, i) => i % 3 !== 1 || n > 0.88),
      name,
    );
  }
});

test('the measured lane counts, crossings and matte paint are used at road level', () => {
  const group = addBundRoadSurface(new Group(), city, mats);
  for (const spec of bundRoadSurveys.values()) {
    const road = city.road(spec.id);
    for (const row of spec.laneSections) {
      const s = Math.min(row.s + 0.02, spec.range[1]);
      assert.equal(road.carriageway(s).forward, row.forward, road.id + ' ' + s);
      if (row.forwardCenters?.length)
        assert.equal(road.trafficLane(row.s, false), row.forwardCenters.at(-1));
      const opposing = row.opposing
        ? row.opposingCenters
        : row.parallelOpposingCenters;
      if (opposing?.length)
        assert.equal(road.trafficLane(row.s, true), opposing[0]);
    }
    for (const crossing of spec.crosswalks) {
      const [s, u] = crossing.corners.reduce(
        ([s, u], p) => [s + p[0] / 4, u + p[1] / 4],
        [0, 0],
      );
      const p = road.at(s, u);
      assert.ok(bundFootprint(city).hasCrossing(p.x, p.z), crossing.id);
    }
  }
  const zebra = group.getObjectByName('斑马线');
  assert.equal(zebra.material.emissive.getHex(), 0);
  assert.ok(zebra.material.isMeshLambertMaterial && zebra.receiveShadow);
  assert.ok(
    Math.max(...zebra.geometry.attributes.color.array.slice(0, 3)) < 0.6,
  );
});

test('vertical takeoff over the Yan’an junction keeps the launch road until the aircraft moves across its edge', () => {
  const road = city.road('bund-lujiazui'),
    s = 712;
  const p = road.at(s, road.trafficLane(s, false)),
    drive = new CityDriveCourse(city, { road: road.id, s }, null);
  drive.followRace(road);
  drive.track(road, s, p.x, p.z);
  for (let i = 0; i < 40; i++) {
    drive.projectAir(p.x, p.z, drive.location.s);
    assert.equal(drive.active.id, road.id);
    assert.equal(drive.outsideEvent, false);
  }
  const east = city.road('huaihai-east'),
    elsewhere = east.point(110);
  drive.projectAir(elsewhere.x, elsewhere.z, drive.location.s);
  assert.notEqual(drive.active.id, road.id);
});

test('the Yan’an side-street crossing stays on top of the road after both the connecting street and the pavement tile arrive', () => {
  const road = city.road('bund-lujiazui'),
    branch = city.road('huaihai-east');
  const paint = addBundRoadSurface(new Group(), city, mats);
  material.side = DoubleSide;
  const layers = new Group();
  layers.add(
    paint,
    drawRoad(branch, 0, 110, mats, connectedPlan(city, branch), false, false),
  );
  const data = JSON.parse(
    readFileSync(
      new URL(
        '../dist/assets/routes/bund-lujiazui/junctions.json',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  const plan = connectedPlan(city, road, new StreetPlan(road, data));
  const crossing = bundFootprint(city).beds.find(
    (b) => b.id === 'yanan-west-north',
  );
  const tileMats = Object.fromEntries(
    ['road', 'paving', 'kerb', 'setts', 'planting', 'cycle'].map((k) => [
      k,
      material,
    ]),
  );
  let loaded = 0;
  for (const tile of data.tiles) {
    if (
      tile[0] === Math.floor(crossing.x0 / 160) &&
      tile[1] === Math.floor(crossing.z0 / 160)
    ) {
      loaded++;
      layers.add(makeStreetTile(tile, plan, tileMats));
    }
  }
  assert.ok(loaded);
  layers.updateMatrixWorld(true);
  const zebra = paint
    .getObjectByName('外滩交通标线 · bund-lujiazui')
    .getObjectByName('斑马线');
  const pos = zebra.geometry.attributes.position;
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  let checked = 0;
  for (let i = 0; i < pos.count; i += 3) {
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3,
      z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    if (!crossing.planes.every(([nx, nz, c]) => nx * x + nz * z + c > 0))
      continue;
    ray.ray.origin.set(x, 3, z);
    const hits = ray.intersectObjects(layers.children, true);
    assert.equal(
      hits[0].object,
      zebra,
      'crossing is hidden by pavement at ' + [x, z],
    );
    assert.equal(hits[1].object.name, '路口过街铺面');
    assert.ok(Math.abs(hits[0].point.y - hits[1].point.y - 0.014) < 0.001);
    checked++;
  }
  assert.ok(checked >= 20);
});

test('the two edges of the south Yan’an approach meet the existing asphalt grade', () => {
  const road = city.road('bund-lujiazui');
  const data = JSON.parse(
    readFileSync(
      new URL(
        '../dist/assets/routes/bund-lujiazui/junctions.json',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  const bed = bundFootprint(city).beds.find((b) => b.id === 'yanan-west-south');
  const end = bed.links.at(-1).ring.slice(2);
  const oldPlan = new StreetPlan(road, data);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const [x, y, z] of end) {
    const tile = data.tiles.find(
      ([i, j]) => i === Math.floor(x / 160) && j === Math.floor(z / 160),
    );
    const surfaces = makeStreetTile(tile, oldPlan, {
      road: material,
      paving: material,
      kerb: material,
    });
    surfaces.updateMatrixWorld(true);
    ray.ray.origin.set(x, 3, z);
    const hits = ray.intersectObject(surfaces, true);
    assert.ok(hits.length && Math.abs(y - hits[0].point.y) < 0.003);
  }
});

test('adjacent kerb sections preserve pavement triangles touching their common corner', () => {
  const tile = new Batch();
  tile.quad([-2, 0, 0], [0, 0, 0], [0, 0, 2], [-2, 0, 2]);
  const rightSquare = {
    x0: 0,
    x1: 2,
    z0: 0,
    z1: 2,
    y0: -1,
    y1: 1,
    planes: [
      [1, 0, 0],
      [-1, 0, 2],
      [0, 1, 0],
      [0, -1, 2],
    ],
  };
  trimCrossingBeds(tile, [rightSquare]);
  let area = 0;
  for (let i = 0; i < tile.p.length; i += 9) {
    const [ax, , az, bx, , bz, cx, , cz] = tile.p.slice(i, i + 9);
    area += Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax)) / 2;
  }
  assert.ok(Math.abs(area - 4) < 1e-6);
});

test('the river-side signal approaches retain the individual northbound lane counts', () => {
  const junctions = [
    ['waibaidu', 399.65, 3],
    ['bund-lujiazui', 75, 2],
    ['bund-lujiazui', 182.3, 2],
    ['bund-lujiazui', 278.2, 2],
    ['bund-lujiazui', 425, 3],
    ['bund-lujiazui', 582.8, 2],
    ['bund-lujiazui', 760.65, 4],
  ];
  for (const [id, s, expected] of junctions) {
    const road = city.road(id);
    assert.equal(
      road.parallelSection(s)?.lanes ?? road.carriageway(s).opposing,
      expected,
    );
    assert.equal(
      new Set(
        Array.from({ length: expected }, (_, i) =>
          road.trafficLane(s, true, i),
        ),
      ).size,
      expected,
    );
  }
  const road = city.road('bund-lujiazui'),
    survey = road.bundSurvey;
  assert.equal(road.parallelSection(728).lanes, 2);
  assert.equal(road.parallelSection(915).lanes, 3);
  for (const s of [766.4, 800.5, 845.5]) {
    const row = survey.arrows
      .filter((a) => a.direction === -1 && Math.abs(a.s - s) < 3)
      .sort((a, b) => a.o - b.o);
    const turns = ['through', 'through', 'left', 'left'];
    // The arrow in the outer parking access lane is obscured at the stop line.
    const start = s === 766.4 ? 1 : 0;
    assert.deepEqual(
      row.map((a) => a.turn),
      turns.slice(start),
    );
    row.forEach((a, i) =>
      assert.ok(Math.abs(a.o - road.trafficLane(a.s, true, i + start)) < 0.25),
    );
  }
});

test('all four lanes from Jinling to Yan’an have a continuous road surface and a usable centre under the wheels', () => {
  const road = city.road('bund-lujiazui'),
    group = addBundRoadSurface(new Group(), city, mats);
  const deck = group.getObjectByName('延安东路至金陵东路 · 江侧北行车道');
  const surfaces = [deck, group.getObjectByName('路口过街铺面')];
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const director = new CityDriveCourse(city, { road: road.id, s: 850 }, null);
  group.updateMatrixWorld(true);
  for (let s = 761; s <= 865; s += 2) {
    const bank = road.parallelSection(s);
    assert.equal(bank.lanes, 4);
    assert.ok(bank.right - bank.left >= 12, 'undersized road at ' + s);
    for (let i = 0; i < 4; i++) {
      const u = road.trafficLane(s, true, i),
        p = road.at(s, u);
      assert.ok(u > bank.left + 0.9 && u < bank.right - 0.9);
      if (i) assert.ok(u - road.trafficLane(s, true, i - 1) > 2.8);
      ray.ray.origin.set(p.x, 4, p.z);
      const top = ray.intersectObjects(surfaces, true)[0];
      assert.ok(
        top && Math.abs(top.point.y - p.y) < 0.002,
        'missing asphalt at ' + [s, i],
      );
      director.track(road, s, p.x, p.z);
      const racer = {
        road: director.active.project(p.x, p.z, s),
        x: p.x,
        z: p.z,
        d: s,
        lane: u,
        speed: 11,
        rearSlip: 0,
        heading: p.heading + Math.PI,
        car: { length: 4.55, width: 1.88, height: 1.28 },
      };
      assert.equal(director.resolve(racer), 0);
      assert.ok(Math.hypot(racer.x - p.x, racer.z - p.z) < 0.01);
    }
  }
  for (const s of [718, 735, 750]) {
    const u = (road.roadEdges(s)[0] + road.parallelSection(s).left) / 2,
      p = road.at(s, u);
    ray.ray.origin.set(p.x, 4, p.z);
    assert.ok(
      Math.abs(ray.intersectObjects(surfaces, true)[0].point.y - p.y) < 0.002,
    );
  }
});
