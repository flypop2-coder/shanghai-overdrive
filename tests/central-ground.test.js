import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { waterTest } from '../src/flight.js';

const asset = (name) => readFileSync(new URL('../dist/assets/city-world/'+name,import.meta.url));
const index = JSON.parse(asset('tiles/index.json'));
const ground = JSON.parse(gunzipSync(asset('central-ground.json.gz')));
const districts = JSON.parse(readFileSync(new URL('../tools/surveys/central-shanghai-boundaries.json',import.meta.url))).districts;

test('every district interior and boundary has mapped scenery or a surveyed empty base-terrain cell', () => {
  const keys = new Set(index.tiles.map(([x,z])=>x+'_'+z));
  for (const [z, lo, hi] of index.emptyDistrictRuns ?? []) {
    for (let x=lo; x<=hi; x++) {
      assert.ok(!keys.has(x+'_'+z), 'Duplicate scenery and empty ground cell');
      keys.add(x+'_'+z);
    }
  }
  function check(x,z) {
    assert.ok(keys.has(Math.floor(x/index.size)+'_'+Math.floor(z/index.size)), 'Missing city streets at '+[x,z]);
  }
  for (const district of Object.values(districts)) {
    for (const [outer,...holes] of district.polygons) {
      const inside=waterTest([[outer,holes]]);
      const xs=outer.map(p=>p[0]), zs=outer.map(p=>p[1]);
      for (let x=Math.min(...xs);x<Math.max(...xs);x+=index.size/2)
        for (let z=Math.min(...zs);z<Math.max(...zs);z+=index.size/2)
          if (inside(x,z)) check(x,z);
      outer.forEach(([x,z])=>check(x,z));
    }
  }
});

test('street-level ground keeps the Huangpu and open tunnel ramps clear and fills mapped plazas', () => {
  function surfacesAt(x,z) {
    const gx=Math.floor(x/ground.size), gz=Math.floor(z/ground.size);
    return (ground.tiles[gx+'_'+gz]??[]).filter(([,outer,...holes])=>
      waterTest([[outer,holes]])((x-gx*ground.size)*ground.unitsPerMetre,(z-gz*ground.size)*ground.unitsPerMetre)).map(p=>p[0]);
  }
  for (const location of [[-530,-1480],[1474.6,-534.6],[1595.6,-154.3],[360.0,367.0],[522.5,1232.1]])
    assert.deepEqual(surfacesAt(...location), [], 'Surface over water or ramp '+location);
  for (const location of [[83.7,-1627.3],[-2056.6,-5191.2]])
    assert.deepEqual(surfacesAt(...location), ['square']);
  // A shadow in the satellite colour atlas used to render this Fuzhou Road
  // frontage almost black beneath a lamp. Yincheng Middle Road has a mapped park.
  assert.deepEqual(surfacesAt(-1816.5,-1067), ['built']);
  assert.deepEqual(surfacesAt(352,-1290), ['park']);
  for (const location of [[592.1,-503.9],[549.6,-545.1]])
    assert.deepEqual(surfacesAt(...location), ['mixedWalk']);
});
