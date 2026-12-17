import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Course } from '../src/course.js';
import {
  elevatedWayBreaks, elevatedWaySection, elevatedWayStation,
} from '../src/elevated-road-sections.js';

function asset(path) {
  return JSON.parse(readFileSync(new URL('../dist/assets/' + path, import.meta.url)));
}

test('published cross sections keep the paved width, tunnel lane widths and reversible bore separate', () => {
  for (const way of [1027704156, 1027704160, 1507339884, 1507339885]) {
    const section = elevatedWaySection(way);
    assert.deepEqual([section.forward, section.opposing, section.width], [3, 0, 11.75]);
  }
  const outside = elevatedWaySection(74701338);
  assert.deepEqual(outside.laneWidths, [3.5, 3.5, 3.75]);
  assert.equal(outside.leftMargin + outside.rightMargin, 1);
  const middle = elevatedWaySection(1524918403);
  assert.deepEqual([middle.forward, middle.opposing, middle.width, middle.reversible], [2, 0, 8.5, true]);
  assert.deepEqual(middle.laneWidths, [3.75, 3.75]);
  assert.equal(elevatedWaySection(964420116), null); // Puming Road, ground level
});

test('Yixian and Yanan gain a real lane at the corresponding position on each individual deck', () => {
  assert.equal(elevatedWaySection(1126139728, 935).forward, 2);
  assert.equal(elevatedWaySection(1126139728, 1500).laneWidths.at(-1) < .6, true);
  assert.equal(elevatedWaySection(1126139728, 2409).forward, 3);
  assert.equal(elevatedWaySection(1126139733, 1606).forward, 3);
  assert.equal(elevatedWaySection(1126139733, 3050).forward, 2);
  const yanan = new Course(asset('routes/yanan-central/track.json'));
  const [from, to, way] = yanan.data.elevatedWayRuns[0];
  assert.ok(from === 0 && to > 1430);
  for (const [s, count] of [[500, 2], [850, 3]]) {
    const { x, z } = yanan.point(s);
    const station = elevatedWayStation(way, x, z);
    assert.ok(Math.abs(station - s) < .5);
    const cross = elevatedWaySection(way, station);
    assert.equal(cross.forward, count);
    assert.ok(cross.endStation > station && elevatedWayBreaks(way).includes(cross.endStation));
    assert.ok(Math.abs(cross.laneWidths.reduce((a,b)=>a+b, cross.leftMargin+cross.rightMargin)-cross.width) < 1e-7);
  }
  assert.equal(elevatedWayStation('unknown', 0, 0), null);
});

test('each imported opposing carriageway retains its own original OSM reference across the four expressway courses', () => {
  for (const route of ['dishu-disney', 'yanan-central', 'outer-ring', 'pudong-airport']) {
    const data = asset('routes/' + route + '/track.json');
    const ways = new Set(data.opposingWayIds);
    for (const line of data.parallelRuns) {
      let previous = -Infinity;
      for (const [s, left, right, lanes, , way] of line) {
        assert.ok(s > previous && left < right && lanes > 0, route);
        assert.ok(ways.has(way) && elevatedWaySection(way), route + '/' + way);
        previous = s;
      }
    }
  }
});

test('free driving uses the mapped ramps and maintains the original street width before the ramp begins', () => {
  const network = asset('city-world/network.json');
  const get = id => network.links.find(link => link.id === id);
  const stonegate = new Course(get('yanan-stonegate'));
  assert.equal(stonegate.carriageway(200), null);
  assert.deepEqual([stonegate.carriageway(500).forward, stonegate.carriageway(500).kind], [1, 'ramp']);
  for (const id of ['yanan-east','yanggao-south','hujia-s20']) {
    const link = get(id);
    const course = new Course(link);
    const [a,b,way,u,v] = link.elevatedWayRuns[0], s = (a+b)/2;
    const section = elevatedWaySection(way,(u+v)/2), active = course.carriageway(s);
    assert.ok(Math.abs(active.right - active.left - section.width)<.001, id);
    assert.equal(active.forward + active.opposing, section.forward + section.opposing, id);
  }
});
