import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Batch, flat, WHITE } from '../src/city-geometry.js';
import { bundFront, inSurvey } from '../src/shanghai-architecture.js';
import { streetJunctions } from '../src/shanghai-streets.js';
import { Course } from '../src/course.js';

const asset = (path) =>
  readFileSync(new URL('../dist/assets/' + path, import.meta.url));
const survey = JSON.parse(asset('shanghai/districts.json'));
const atlas = JSON.parse(asset('shanghai/bund-atlas.json'));
const models = JSON.parse(asset('shanghai/pudong-landmarks.json')).landmarks;
const building = (id) => survey.buildings.find((b) => b.id === id);
const area = (r) =>
  Math.abs(
    r.reduce((sum, [x, z], i) => {
      const [x1, z1] = r[(i + 1) % r.length];
      return sum + x * z1 - x1 * z;
    }, 0),
  ) * 0.5;

test('the Peace Hotel and HSBC roofs leave every mapped courtyard open', () => {
  for (const [id, count] of [
    ['r2376366', 3],
    ['r2380996', 1],
  ]) {
    const [outer, ...holes] = building(id).poly[0];
    assert.equal(holes.length, count);
    const batch = new Batch();
    flat(batch, outer, 43, WHITE, holes);
    let roof = 0;
    for (let i = 0; i < batch.p.length; i += 9)
      roof += area([0, 3, 6].map((j) => [batch.p[i + j], batch.p[i + j + 2]]));
    assert.ok(
      Math.abs(roof - (area(outer) - holes.reduce((a, r) => a + area(r), 0))) <
        0.01,
    );
  }
});
test('all twenty-two cropped photographs cover distinct river frontages with north on the right', () => {
  const numbers = Object.keys(atlas.walls).filter((n) => /^\d+$/.test(n));
  assert.equal(numbers.length, 22);
  for (const n of numbers) {
    const b = survey.buildings.find(
      (b) => b.bund === (n === '12' ? '10–12' : n),
    );
    assert.ok(b?.front);
    const f = bundFront(b),
      south = f.point(-f.width / 2, 0),
      north = f.point(f.width / 2, 0);
    assert.ok(f.width > 12 && f.width < 90);
    assert.ok(north[2] < south[2]);
    assert.ok(
      Math.abs(f.u([south[0], south[2]])) < 0.001 &&
        Math.abs(f.u([north[0], north[2]]) - 1) < 0.001,
    );
    const [l, bottom, r, top] = atlas.walls[n].uv;
    assert.ok(
      0 <= l && l < r && r <= 1 && 0 <= bottom && bottom < top && top <= 1,
    );
  }
  assert.ok(atlas.walls['sassoon-nanjing']);
  assert.equal(Object.keys(atlas.roofs).length, 5);
});
test('downloaded landmark models resolve inside the survey at their real-world anchors', () => {
  for (const m of models) {
    let [lon, lat] = m.wgs84LonLat,
      [x, z] = m.projectXZ;
    assert.ok(
      Math.hypot(
        x - (lon - 121.496) * 111195 * Math.cos((31.226 * Math.PI) / 180),
        z - (31.226 - lat) * 111195,
      ) < 1,
    );
    assert.ok(inSurvey(survey, x, z));
    assert.ok(building(m.osmid.replace('way/', 'w').replace('relation/', 'r')));
    const bytes = asset('shanghai/' + m.file);
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
    assert.equal(bytes.readUInt32LE(8), bytes.length);
  }
});
test('the Bund divider follows the opposite carriageway, and the Mingzhu walkway retains its open center', () => {
  const course = new Course(JSON.parse(asset('track.json'))),
    j = streetJunctions(survey, course);
  const section = j.sections.get(48);
  assert.ok(section.center < -2 && section.center > -5.5);
  assert.ok(section.lo < -10 && section.offsets.length === 4);
  const ring = survey.streets.lines.find((l) => l[4] === 48876367);
  assert.equal(ring[0], 'walk');
  assert.equal(ring[3], 1);
  assert.deepEqual(ring[1][0], ring[1].at(-1));
  const xs = ring[1].map((p) => p[0]);
  assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - 117.5) < 2);
  assert.ok(!survey.streets.areas.some((row) => row[3] === 48876367));
});
