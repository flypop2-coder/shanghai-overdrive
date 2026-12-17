import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import { hengfuIndex } from '../src/hengfu-streetscape.js';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';

const base = new URL('../dist/assets/', import.meta.url);
const bytes = name => readFileSync(new URL(name, base));
const data = JSON.parse(gunzipSync(bytes('streets/hengfu/blocks.json.gz')));

test('the original and expanded Hengfu destinations resolve to their surveyed streets and current 3D model', () => {
  const { main, graph } = loadNetwork(fileURLToPath(base));
  main.local = graph;
  const entries = JSON.parse(bytes('city-world/landmarks/catalog.json')).entries.filter(e => ['hengfu-landmark','huashan-frontage'].includes(e.kind));
  const manifests=['streets/hengfu/changle','streets/hengfu/wukang','streets/hengfu/sta',
    'streets/hengfu/xiangyang','shanghai/yanan/huashan-frontages'];
  const expected=manifests.flatMap(name=>JSON.parse(bytes(name+'-entries.json')).map(e=>e.id));
  assert.deepEqual(entries.map(e=>e.id).sort(),expected.sort());
  assert.deepEqual(entries.find(e=>e.id==='hengfu-sta-campus').arrival.point,[-5722.87,829.75]);
  main.addLandmarkPlaces(entries);
  for (const entry of entries) {
    const place = main.places.find(p => p.id === entry.id);
    assert.ok(place, entry.name);
    const road = main.road(place.road), p = road.point(place.s);
    assert.ok((road.data.osmWays ?? road.data.sourceWayIds).includes(entry.arrival.way), entry.name);
    assert.ok(Math.hypot(p.x-entry.arrival.point[0], p.z-entry.arrival.point[1]) < 12, entry.name);
    assert.equal(createHash('sha256').update(bytes(entry.url.slice(7))).digest('hex').slice(0,12), entry.revision);
  }
});

test('streamed and native Hengfu streets use the same surveyed tree positions and building footprints', () => {
  const index = hengfuIndex(data);
  const map = new Map();
  for (const row of data.rows) {
    const [x,z] = row[1][0], key = [Math.floor(x/1024),Math.floor(z/1024)].join(',');
    if (!map.has(key)) map.set(key,[]);
    map.get(key).push(row);
  }
  for (const [key, original] of map) {
    const [x,z] = key.split(',').map(Number);
    const tiled = index.tileRows(original,x,z);
    assert.deepEqual(tiled.map(row => [row[5],row[1]]),original.map(row => [row[5],row[1]]));
  }
  const city = index.nativeRows({buildings:[],buildingTags:{}},[-7000,-1500,-1100,3500]);
  assert.deepEqual(city.buildings.map(row=>row[2]), data.rows.map(row=>row[1]));
  const trees = index.crowns(data.replacedCrowns);
  assert.deepEqual(trees,data.crowns);
  const tiles = new Set(trees.map(([x,z]) => [Math.floor(x/1024),Math.floor(z/1024)].join(',')));
  const tiledTrees = [...tiles].flatMap(key => index.crowns([], ...key.split(',').map(Number)));
  assert.deepEqual(new Set(tiledTrees), new Set(trees));
});

test('the campus has one model in both scenes and the South Xiangyang sidewalk follows its measured blocks', () => {
  const registry = JSON.parse(bytes('city-world/landmarks/catalog.json')).entries;
  const campus = registry.find(e => e.id === 'hengfu-sta-campus');
  assert.deepEqual(campus.replacesNative,{url:'assets/routes/yuyuan-changle-huashan/site.glb',roots:[2]});
  assert.ok(!registry.some(e => e.id === 'yuyuan-changle-huashan-site-2'));
  for (const id of [1199510399,1264845153,497402359270062,450763370886483])
    assert.deepEqual(registry.filter(e=>e.replaceIds.includes(id)).map(e=>e.id),[campus.id]);
  const extra = JSON.parse(gunzipSync(bytes('streets/hengfu/huashan-blocks.json.gz')));
  assert.ok(extra.cells.some(cell=>cell[2].length && cell[3].length));
  const {graph} = loadNetwork(fileURLToPath(base));
  for (const id of ['local-111','local-112']) assert.equal(graph.road(id).width,9.2);
  assert.equal(graph.road('local-109').width,8.5);
});
