import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cars } from '../src/ui.js';
import {
  levelAt,
  levelByNumber,
  campaignGrid,
  divisions,
  routeIds,
  totalLevels,
} from '../src/campaign.js';
import { Course } from '../src/course.js';
import { RaceState } from '../src/physics.js';

const assets = new URL('../dist/assets/', import.meta.url);
const json = (path) => JSON.parse(readFileSync(new URL(path, assets)));
test('all 252 selectable levels round-trip through seven divisions and the same nine courses', () => {
  const numbers = [];
  for (const [tier] of divisions.entries())
    for (const [route, id] of routeIds.entries())
      for (let round = 0; round <= tier; round++) {
        const e = levelAt(tier, route, round);
        assert.deepEqual(levelByNumber(e.number), e);
        assert.equal(e.routeId, id);
        numbers.push(e.number);
      }
  assert.deepEqual(
    numbers,
    Array.from({ length: totalLevels }, (_, i) => i + 1),
  );
  assert.deepEqual(
    json('routes/catalog.json').map((i) => i.id),
    routeIds,
  );
});
test('every vehicle gets three unique opponents whose actual pace and acceleration increase across the campaign', () => {
  for (const car of cars) {
    let previous;
    for (let n = 1; n <= totalLevels; n++) {
      const grid = campaignGrid(car, levelByNumber(n));
      assert.equal(new Set(grid.map((v) => v.id)).size, 4);
      for (let i = 1; i < grid.length; i++)
        if (previous) {
          assert.ok(grid[i].rival.speed > previous[i].rival.speed);
          assert.ok(grid[i].rival.acceleration > previous[i].rival.acceleration);
          assert.ok(grid[i].rival.corner > previous[i].rival.corner);
          assert.ok(
            Math.min(grid[i].top, grid[i].rival.speed) >=
              Math.min(previous[i].top, previous[i].rival.speed),
          );
        }
      previous = grid;
    }
  }
});
test('new maps have usable local scenery, a measured line, and an independent height profile', () => {
  for (const info of json('routes/catalog.json')) {
    if (info.id === 'bund-lujiazui') continue;
    const root = 'routes/' + info.id + '/',
      data = json(root + 'track.json'),
      course = new Course(data);
    assert.ok(Math.abs(course.length - info.length) < 1);
    assert.ok(data.sources.length && data.landmarks.length);
    assert.ok(json(root + 'city.json').buildings.length > 30);
    const model = readFileSync(new URL(root + 'site.glb', assets));
    assert.equal(model.toString('ascii', 0, 4), 'glTF');
    assert.equal(model.readUInt32LE(8), model.length);
    assert.ok(readFileSync(new URL(root + 'terrain.webp', assets)).length > 10000);
    assert.ok(Math.abs(course.height(0) - data.heights[0][1]) < 0.1);
    if (course.closed) {
      assert.ok(Math.hypot(...data.points[0].map((v, i) => v - data.points.at(-1)[i])) < 1);
      const start = course.at(0),
        end = course.at(course.length);
      assert.ok(Math.hypot(start.x - end.x, start.z - end.z) < 0.3);
    }
  }
});
test('all opponents complete the Huashan–Changle hairpin and the final division finishes sooner', () => {
  const route = 3,
    course = new Course(json('routes/' + routeIds[route] + '/track.json'));
  function times(tier) {
    const grid = campaignGrid(cars[0], levelAt(tier, route, tier));
    const race = new RaceState(
      course,
      grid,
      grid.map(() => ({ wheelbase: 2.8, rearZ: 1.36, rearHalfTrack: 0.85 })),
    );
    for (let i = 0; i < 60 * 240 && !race.racers.slice(1).every((a) => a.finish); i++)
      race.step(1 / 60, {}, false);
    const finish = race.racers.slice(1).map((a) => a.finish);
    assert.ok(finish.every((t) => t > 0 && t < 240));
    return finish;
  }
  const early = times(0),
    late = times(6);
  late.forEach((t, i) => assert.ok(t < early[i]));
});
