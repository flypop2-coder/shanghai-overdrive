import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { Batch } from '../src/city-geometry.js';
import { districtPaintBatches, districtStreetDetails } from '../src/district-junctions.js';
import { districtStreetSection } from '../src/district-road-sections.js';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';
import survey from '../tools/surveys/hengfu-streets.json' with { type: 'json' };

const assets = fileURLToPath(new URL('../dist/assets/', import.meta.url));
const { main, graph } = loadNetwork(assets);
const street = id => graph.road('local-' + id);
const path = (first, last) => graph.path(
  { road: street(first).id, s: 2 }, { road: street(last).id, s: street(last).length - 2 },
);

test('Wukang Road reaches the mansion, with signed return routes by Xingguo and Huaihai', () => {
  const ids = [3020, 3163, 3164, 5083, 5084], widths = [10.3, 7.5, 7.5, 7.6, 7.5];
  const outbound = path(ids[0], ids.at(-1));
  assert.equal(Math.round(outbound.length), 1182);
  assert.deepEqual(outbound.legs.map(l => l.road), ids.map(i => street(i).id));
  for (const [index, id] of ids.entries()) {
    const road = street(id), s = road.length / 2;
    const [way] = road.data.osmWays, [l, r] = road.roadEdges(s);
    assert.deepEqual([road.forward, road.opposing], index ? [2, 0] : [1, 1]);
    assert.equal(r - l, widths[index]);
    const { x, z } = road.point(s);
    const key = Math.floor(x / 1024) + '_' + Math.floor(z / 1024);
    const tile = JSON.parse(readFileSync(assets + 'city-world/tiles/' + key + '.json'));
    assert.ok(tile.r.some(row => row[5] === way && row[1] === widths[index]), key);
  }
  const mansion = {road:street(5084).id,s:street(5084).length-.1};
  const back = graph.path(mansion,{road:street(3020).id,s:street(3020).length-2});
  assert.ok(back.legs.some(l => graph.road(l.road).name() === '兴国路'));
  assert.ok(back.length > 1300 && back.length < 1500);
  const east = graph.path(mansion,{road:street(5086).id,s:street(5086).length-2});
  assert.ok(east.legs.some(l => l.road === street(5085).id));
  for (const leg of [...back.legs,...east.legs]) {
    const road = graph.road(leg.road);
    if (road.local) assert.ok(road.flags & (leg.to > leg.from ? 1 : 2));
  }
});

test('Xiangyang bicycle margins and Changle connector keep their surveyed scale', () => {
  const ids = [141, 2732, 2736, 1253], plan = path(ids[0], ids.at(-1));
  assert.deepEqual(plan.legs.map(l => l.road), ids.map(id => street(id).id));
  assert.equal(Math.round(plan.length), 633);
  for (const id of ids) {
    const road = street(id), [way] = road.data.osmWays;
    const survey = districtStreetSection(way), southern = id !== ids.at(-1);
    assert.equal(survey.width, southern ? 11.2 : 9.3);
    assert.equal(survey.opposing, southern ? 0 : 1);
    if (southern) assert.ok(survey.leftMargin > 2 && survey.rightMargin > 2);
  }
  const changle = main.roads.get('changle-east').carriageway(125);
  assert.equal(changle.right - changle.left, 9.4);
  assert.deepEqual([changle.forward, changle.opposing], [1, 1]);
});

test('only the ending tile owns the six-way junction and its photographed crossings', () => {
  const road = street(5084), [way] = road.data.osmWays;
  const points = at => { const p = road.point(at); return [p.x, p.z]; };
  const batches = (a, b) => {
    const detail = districtPaintBatches();
    districtStreetDetails(new Batch(), new Batch(), detail, way, [points(a), points(b)], 7.5, .025);
    return detail;
  };
  const ending = batches(road.length - 24, road.length), before = batches(240, 252);
  assert.ok(ending.hengfuAsphalt.p.length > 100 && ending.paint.p.length > 100);
  assert.equal(before.hengfuAsphalt.p.length, 0);
  assert.ok(before.footways.p.length > 0);
  assert.equal(ending.footways.p.length, 0);
  assert.equal(survey.junctions[way].crossings.length, 5);
});
