import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { addSurveyedWalls } from '../src/surveyed-buildings.js';
import { StreetAcoustics } from '../src/street-acoustics.js';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';

const assets = new URL('../dist/assets/', import.meta.url);
const read = file => JSON.parse(readFileSync(new URL(file, assets)));
const catalog = read('city-world/landmarks/catalog.json').entries;
const sites = catalog.filter(e => e.kind === 'pudong-residence');
const expected = new Map([
  ['tomson-riviera', ['花园石桥路', [-12966761, -12966760, 964405391, 964405392]]],
  ['cofco-ocean-one', ['银城中路', [961322841, 961322842, 961322843, 961322844]]],
  ['poly-one56', ['浦明路', [1429697388, 1429697389, -19600212]]],
  ['shimao-riviera-garden', ['潍坊西路', [1429697394, 1429697395, 1429697396, 1429697397, 1429697322, 1429697323, 1429697324]]],
]);

test('registered waterfront models occupy their mapped lots, with the same owners in race and city geometry', () => {
  assert.equal(sites.length, expected.size);
  const old = read('city.json').buildings;
  for (const e of sites) {
    const site = read('shanghai/residences/'+e.id+'.json');
    const raw = readFileSync(new URL('../'+e.url, assets));
    assert.equal(raw.subarray(0,4).toString(),'glTF');
    assert.equal(raw.readUInt32LE(8),raw.length);
    assert.equal(createHash('sha256').update(raw).digest('hex').slice(0,12),e.revision);
    const size = raw.readUInt32LE(12);
    const doc = JSON.parse(raw.subarray(20,20+size));
    assert.ok(!doc.buffers[0].uri && e.bounds.length===4);
    assert.ok(doc.materials.some(m => m.emissiveFactor?.some(v => v>0)),e.id);
    const positions = doc.meshes.flatMap(m => m.primitives.map(p => doc.accessors[p.attributes.POSITION]));
    const highest = Math.max(...positions.map(p => p.max[1]));
    const planned = Math.max(...site.buildings.map(b => b.height));
    assert.ok(Math.abs(highest-planned)<Math.max(4,planned*.045),e.id+' crown');
    for (const p of positions) for (const extent of [p.min,p.max]) {
      const x=extent[0]+e.position[0], z=extent[2]+e.position[2];
      assert.ok(x>=e.bounds[0]-.02 && z>=e.bounds[1]-.02 && x<=e.bounds[2]+.02 && z<=e.bounds[3]+.02);
    }
    const [, towers] = expected.get(e.id);
    for (const id of towers) assert.ok(e.replaceIds.includes(id),e.id+'/'+id);
    for (const id of e.replaceIds) assert.equal(catalog.filter(entry => entry.replaceIds.includes(id)).length,1);
    for (const index of e.legacyBlocks) assert.ok(old[index]?.[2]?.length>=3);
    assert.ok(site.sources.length>=3 && site.limits);
  }
  assert.ok(!sites.some(e => e.replaceIds.includes(1429697392)), 'Keep the neighbouring Nanyang Commercial Bank building');
  assert.ok(!sites.some(e => e.replaceIds.includes(1429697404)), 'Keep the separate Shimao sports hall');
  const surveyed = read('shanghai/residences/shimao-riviera-garden.json').buildings;
  for (const [id, measured] of [[1429697322,191.9],[1429697324,173],[1429697323,168.9],
    [1429697394,168.9],[1429697395,168.9],[1429697396,161],[1429697397,191.9]]) {
    const tower = surveyed.find(b => b.id === 'w'+id);
    assert.ok(tower && Math.abs(tower.height-measured) < 0.6, id);
  }
});

test('entrances snap to connected public roads and the X2 sees the registered walls up to the tower roofs', () => {
  const {main, graph} = loadNetwork(fileURLToPath(assets));
  main.local = graph;
  main.addLandmarkPlaces(sites);
  main.addLandmarkPlaces(sites);
  assert.equal(main.places.filter(p => p.district).length, sites.length);
  const line = main.places.find(p => p.id==='bund-lujiazui/end');
  const space = new StreetAcoustics(), registered = addSurveyedWalls(space,sites);
  for (const e of sites) {
    const place = main.places.find(p => p.id===e.id);
    assert.equal(main.road(place.road).name(place.s), expected.get(e.id)[0]);
    const at = main.road(place.road).at(place.s);
    assert.ok(Math.hypot(at.x-e.arrival.point[0],at.z-e.arrival.point[1])<2);
    for (const path of [main.path(line,place),main.path(place,line)])
      assert.ok(path.legs.length && Number.isFinite(path.length) && path.length>5);
    for (const id of e.replaceIds) assert.ok(registered.has(id));
    for (const [base,top,ring] of e.walls) {
      const [x,z] = ring[0];
      assert.ok([...space.nearby(x,z,1)].some(w => w.ring===ring && w.top===top && w.base===base),e.id);
    }
  }
});
