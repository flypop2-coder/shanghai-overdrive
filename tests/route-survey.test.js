import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Course } from '../src/course.js';
import { routeIds } from '../src/campaign.js';

const load = (file) =>
  JSON.parse(readFileSync(new URL('../dist/assets/' + file, import.meta.url)));
const track = (id) =>
  new Course({
    ...load(id === 'bund-lujiazui' ? 'track.json' : 'routes/' + id + '/track.json'),
    id,
  });

test('the nine active course profiles use the published, signed road edges', () => {
  for (const id of routeIds) {
    const course = track(id);
    const survey = load('routes/' + id + '/cross-sections.json');
    assert.deepEqual(course.data.carriageway.rows, survey.rows, id);
    let previous = -Infinity;
    for (const row of survey.rows) {
      const [s, left, right] = row;
      assert.ok(s > previous && left < 0 && right > 0, id + ' ' + s);
      previous = s;
      if (s < course.length || !course.closed) {
        const actual = course.roadEdges(s);
        assert.ok(
          Math.abs(actual[0] - left) < 0.02 && Math.abs(actual[1] - right) < 0.02,
          id + ' ' + s,
        );
      }
    }
  }
});

test('promenade, active city streets and expressway taper use distinct cross-sections', () => {
  const quay = track('north-suzhou').carriageway(440);
  assert.equal(quay.forward + quay.opposing, 0);
  assert.ok(quay.flags & 32);
  assert.ok(quay.right - quay.left >= 6 && quay.right - quay.left < 8.1);
  const city = track('yuyuan-changle-huashan').carriageway(4600);
  assert.equal(city.forward, 1);
  assert.equal(city.opposing, 1);
  assert.ok(city.right - city.left > 8.7);
  const ring = track('outer-ring');
  for (const [from, to, side, f0, f1, lanes] of ring.data.carriageway.laneTapers) {
    const s = (from + to) / 2,
      cross = ring.carriageway(s);
    assert.equal(cross.forward + cross.opposing, lanes);
    const pattern = ring.lanePattern(s, cross);
    assert.ok(Math.abs(pattern.fraction - (f0 + f1) / 2) < 0.0001);
    assert.equal(pattern.leftTaper, side === 'left');
  }
});

test('bridge halves, surface portals and covered roads have separate geometry', () => {
  const c = track('bund-lujiazui');
  for (let s = 5340; s <= 6180; s += 12) {
    const main = c.carriageway(s),
      other = c.parallelSection(s);
    assert.equal(main.forward, 4);
    assert.equal(other.lanes, 3);
    assert.equal(other.median, 3);
    assert.ok(other.right < main.left);
    assert.ok(Math.abs(main.right - other.left + 4 - 30.35) < 0.08);
  }
  for (const portal of c.data.underpasses) {
    const [start, end] = portal.covered;
    const mid = (start + end) / 2;
    assert.ok(c.height(mid) + portal.clearance < 0);
    assert.equal(c.inUnderpass(mid), portal);
    assert.ok(Math.abs(c.height(portal.start - 0.01) - c.height(portal.start)) < 0.02);
    assert.ok(Math.abs(c.height(portal.end) - c.height(portal.end - 0.01)) < 0.03);
  }
  assert.equal(c.data.portalSurface.holes.length, 4);
  assert.ok(Object.keys(c.data.portalSurface.streets).length > 0);
});

test('the circuit closes on the same two edges and allows the measured kerbs and gravel', () => {
  const c = track('shanghai-circuit'),
    details = c.data.circuitDetails;
  assert.equal(details.gravel.length, 6);
  assert.equal(details.kerbs.length, 27);
  const [left, right] = c.roadEdges(4863);
  assert.ok(right - left > 19.5 && right - left < 20.5);
  assert.ok(c.raceLimits(4863)[0] <= left - 1);
  assert.deepEqual(c.roadEdges(0), c.roadEdges(c.length));
  let farthest = 0;
  for (let s = 0; s < c.length; s += 5) {
    const [l, r] = c.roadEdges(s),
      [a, b] = c.raceLimits(s);
    assert.ok(a <= l + 0.17 && b >= r - 0.17);
    farthest = Math.max(farthest, l - a, b - r);
  }
  assert.ok(farthest > 10);
});

test('only mapped minor race intervals use the local repair material on either side of a streaming seam', async () => {
  const {drawRoad} = await import('../src/route-scene.js');
  const mats = {road:{},streetRoad:{},trackRoad:{},solid:{}};
  const section = (course,a,b) => drawRoad(course,a,b,mats,{
    width:s=>course.roadEdges(s),street:()=>false,openAt:()=>false,
  },false,false);
  const street=track('yuyuan-changle-huashan'), s=2100, center=street.at(s);
  for (const [a,b] of [[s-3,s],[s,s+3]]) {
    const mesh=section(street,a,b).children.find(m=>m.material===mats.streetRoad);
    assert.ok(mesh);
    const pos=mesh.geometry.attributes.position;
    for (const offset of street.roadEdges(s)) {
      const x=center.x-center.tz*offset,z=center.z+center.tx*offset;
      assert.ok(Array.from({length:pos.count},(_,i)=>i).some(i=>Math.hypot(pos.getX(i)-x,pos.getZ(i)-z)<.002));
    }
  }
  for (const [id,s] of [['yuyuan-changle-huashan',240],['bund-lujiazui',600],['yanan-central',1700],['outer-ring',3000],['pudong-airport',600]]) {
    const meshes=section(track(id),s,s+6).children;
    assert.ok(meshes.some(m=>m.material===mats.road),id);
    assert.ok(!meshes.some(m=>m.material===mats.streetRoad),id);
  }
  const circuit=section(track('shanghai-circuit'),140,146);
  assert.ok(circuit.children.some(m=>m.material===mats.trackRoad));
  assert.ok(!circuit.children.some(m=>m.material===mats.streetRoad));
});

test('the circuit streams exactly one owner per surveyed building in both maps', () => {
  const catalog = load('city-world/landmarks/catalog.json').entries;
  const buildings = catalog.filter(e => e.venue === 'shanghai-circuit' && !e.nativeSite);
  const ids = buildings.flatMap(e => e.replaceIds);
  const retained = load('routes/shanghai-circuit/published-buildings.json').replaces;
  assert.equal(new Set([...ids, ...retained]).size, ids.length + retained.length);
  for (const part of ['core', 'infield', 'perimeter']) {
    const stem = 'routes/shanghai-circuit/grand-prix-' + part;
    const survey = load(stem + '.json');
    const entries = buildings.filter(e => e.url === 'assets/' + stem + '.glb');
    const glb = readFileSync(new URL('../dist/assets/' + stem + '.glb', import.meta.url));
    const doc = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
    assert.deepEqual(entries.flatMap(e => e.roots).sort((a,b) => a-b), doc.scenes[doc.scene].nodes.map((_, i) => i));
    assert.equal(entries.length, survey.groups.length);
    assert.ok(entries.every(e => e.revision === survey.sha256.slice(0,12)));
  }
  assert.ok(buildings.some(e => e.id.endsWith('-metro-plaza')));
  assert.ok(buildings.some(e => e.id.endsWith('-lake-pavilions')));
});

test('all Shanghai GP grid boxes remain on the road across the timing line', () => {
  const course = track('shanghai-circuit');
  const boxes = course.data.startingGrid;
  assert.equal(boxes.length, 28);
  for (const [{front, lane}, next] of boxes.map((slot, i) => [slot, boxes[i+1]])) {
    const [left,right] = course.roadEdges(front);
    assert.ok(left < lane - 1.38 && right > lane + 1.38);
    if (next) {
      assert.ok(Math.abs((front - next.front + course.length) % course.length - 8) < .02);
      assert.equal(Math.sign(lane), -Math.sign(next.lane));
    }
  }
});

test('independent airport decks leave the rail corridor open and retain both parapets', async () => {
  const { addParallelRoad, uncoveredRoadLines } = await import('../src/parallel-road.js');
  const { Batch } = await import('../src/city-geometry.js');
  const c = track('pudong-airport'), start = 420, end = start + 6;
  const a = c.at(start), b = c.at(end), paired = c.parallelSection(start);
  assert.equal(paired.median, 6);
  const [left, right] = c.roadEdges(start);
  assert.ok(left - paired.right > 12);
  const col = [1, 1, 1], tarmac = new Batch(), structure = new Batch();
  addParallelRoad(c, start, end, a, b, [left,right], c.roadEdges(end), paired, {
    tarmac, structure, mark: new Batch(), colors: {white: col, deck: col, curb: col},
  }, false, true);
  const off = (x, z) => (z - a.z) * a.tx - (x - a.x) * a.tz;
  const rails = new Set();
  for (let i = 0; i < structure.p.length; i += 3) {
    const [x,y,z] = structure.p.slice(i,i+3), offset = off(x,z);
    assert.ok(offset < paired.right + 1 || offset > left - 1);
    if (Math.abs(y - a.y - 0.84) < 0.03) rails.add(Math.round(offset));
  }
  for (const edge of [paired.right, left]) assert.ok(rails.has(Math.round(edge)));
  assert.equal(tarmac.p.length, 18);
  assert.deepEqual(uncoveredRoadLines([[0,0],[32,0]], x => x>=8 && x<24),
    [[[0,0],[8,0]],[[24,0],[32,0]]]);
});
