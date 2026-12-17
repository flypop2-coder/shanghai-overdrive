import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { Course, dividerOpen } from '../src/course.js';
import { bundKerbCrossings } from '../src/bund-road-survey.js';
import { makeBundPaint } from '../src/bund-road-markings.js';
import { laneBoundary } from '../src/motor-lanes.js';
import { createBundGround } from '../src/pedestrian-ground.js';
import { makeStreetTile, StreetPlan } from '../src/street-plan.js';

const assets = new URL('../dist/assets/', import.meta.url);
const route = new URL('routes/bund-lujiazui/', assets);
const read = url => JSON.parse(readFileSync(url));
const road = new Course(read(new URL('track.json', assets)));
const layout = road.data.carriageway;
const width = span => span.right - span.left - span.leftMargin - span.rightMargin;
const close = (a, b, tolerance = .03) => assert.ok(Math.abs(a - b) <= tolerance, `${a} differs from ${b}`);

test('Zhongshan East 2nd Road has surveyed signal queues, usable lanes, and separate intersection paving', () => {
  for (const [s, n, measured] of [[861, 4, 12.4], [1024, 3, 10.8], [1174, 4, 12.45],
    [1647, 4, 14.35], [1846, 5, 15.95]]) {
    const cross = road.carriageway(s);
    assert.equal(cross.forward, n);
    close(width(cross), measured, .2);
    const pattern = road.lanePattern(s, cross);
    for (let lane = 0; lane < n; lane++) {
      const left = laneBoundary(cross, lane, pattern), right = laneBoundary(cross, lane + 1, pattern);
      close(road.trafficLane(s, false, n - lane - 1), (left + right) / 2);
      assert.ok(right - left >= 2.9 && right - left < 4);
    }
  }
  for (const s of [915, 1200, 1370, 1670, 1870]) {
    const cross = road.carriageway(s);
    assert.equal(cross.forward, 3);
    assert.ok(width(cross) / 3 > 3 && width(cross) / 3 < 4.05);
  }
  assert.ok(road.carriageway(1869).rightMargin > 8);
  assert.ok(road.parallelSection(1614).leftMargin > 3);
  for (const s of [915, 1200, 1370, 1614, 1745]) {
    const cross = road.parallelSection(s);
    assert.equal(cross.lanes, 3);
    for (let i = 0; i < 3; i++)
      close(road.trafficLane(s, true, i), cross.left + cross.leftMargin + width(cross) * (i + .5) / 3);
  }
  assert.equal(road.parallelSection(810).lanes, 4);
  for (const s of [890, 1040, 1200, 1665, 1868]) {
    assert.ok(dividerOpen(road.data, s));
    assert.ok(layout.paintGaps.some(([a, b]) => a < s && s < b));
  }
  for (const s of [955, 1150, 1395, 1614, 1819]) assert.equal(dividerOpen(road.data, s), false);
  const archive = read(new URL('cross-sections.json', route));
  const reverseArchive = read(new URL('parallel-carriageways.json', route));
  assert.deepEqual(archive.rows.filter(r => r[0] >= 762 && r[0] <= 1900),
    layout.rows.filter(r => r[0] >= 762 && r[0] <= 1900));
  assert.deepEqual(reverseArchive.runs[0], road.data.parallelRuns[0]);
});

test('the five mapped stop lines are visible at the measured station and all new zebra strips end inside their own kerbs', () => {
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const paint = makeBundPaint(road, road.bundSurvey, material, new Map());
  const stops = paint.getObjectByName('停止线');
  const zebra = paint.getObjectByName('斑马线');
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const survey = layout.southBundMarkings;
  assert.equal(survey.stops.length, 5);
  assert.equal(survey.crosswalks.length, 17);
  const visible = (mesh, s, u) => {
    const p = road.at(s, u);
    ray.ray.origin.set(p.x, p.y + 2, p.z);
    assert.ok(ray.intersectObject(mesh).length, `paint missing at ${s}, ${u}`);
  };
  for (const { points: [[a, u], [b, v]] } of survey.stops) visible(stops, (a + b) / 2, (u + v) / 2);
  for (const crossing of survey.crosswalks) {
    for (const [s, u] of crossing.corners) {
      const span = crossing.direction === 1 ? road.carriageway(s) : road.parallelSection(s);
      assert.ok(u >= span.left && u <= span.right, crossing.street);
    }
    // Test a portion of the stripe well inside the kerb, away from the grain border.
    const [a, b, c, d] = crossing.corners;
    const first = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2];
    const last = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
    const wa = road.at(...first), wb = road.at(...last);
    const length = Math.hypot(wa.x - wb.x, wa.z - wb.z);
    const pitch = crossing.stripe + crossing.gap;
    const bars = Math.floor((length + crossing.gap) / pitch);
    const f = (length - (bars - 1) * pitch) / (2 * length);
    visible(zebra, first[0] + f * (last[0] - first[0]), first[1] + f * (last[1] - first[1]));
  }
});

test('feet beside the revised kerbs land on the same sidewalk surface as the game mesh', () => {
  const junctions = read(new URL('junctions.json', route));
  const objects = read(new URL('roadside.json', route)).objects;
  const plan = new StreetPlan(road, junctions, bundKerbCrossings(road, objects));
  const material = () => new MeshBasicMaterial({ side: DoubleSide });
  const mats = { road: material(), paving: material(), kerb: material() };
  const tiles = junctions.tiles.filter(t => t[3].some(p => p.some(r => r.some(v => v[2] >= 745 && v[2] <= 1915))));
  const meshes = tiles.flatMap(tile => makeStreetTile(tile, plan, mats).children.filter(m => m.material === mats.paving));
  const height = createBundGround(read(new URL('people/walk-ground.json', route)));
  const walks = read(new URL('people/walks.json', route));
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  let count = 0;
  for (const path of walks.paths.filter(p => p.side === 1 && p.layer === 'sidewalk'))
    for (let i = 1; i < path.points.length; i += 13) {
      const s = path.stations[i];
      if (s < 762 || s > 1900) continue;
      const [x, y, z] = path.points[i];
      const dx = x - path.points[i - 1][0], dz = z - path.points[i - 1][2];
      const length = Math.hypot(dx, dz) || 1;
      for (const side of [-1, 1]) {
        const offset = side * Math.min(path.widths[i], .35);
        const px = x + dz / length * offset, pz = z - dx / length * offset;
        ray.ray.origin.set(px, y + 3, pz);
        const hit = ray.intersectObjects(meshes)[0];
        assert.ok(hit, 'sidewalk missing at ' + s);
        close(height('sidewalk', px, pz, NaN), hit.point.y, .015);
        count++;
      }
    }
  assert.ok(count > 120);
});
