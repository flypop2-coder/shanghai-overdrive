import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Raycaster, Vector3 } from 'three';
import { createFlightWater } from '../src/flight-water.js';

const rectangle = (l,t,r,b) => [[l,t],[r,t],[r,b],[l,b]];
const down = new Vector3(0,-1,0);
function seesWater(surface,x,z) {
  const ray = new Raycaster(new Vector3(x,140,z),down);
  return ray.intersectObjects(surface.group.children,false).length > 0;
}

test('the drawn river and the flight controller agree across render blocks and around islands', () => {
  const survey = {size:10,tiles:{
    '-1_0': [[rectangle(-10,1,0,9),[]]],
    '0_0': [[rectangle(0,1,10,9),[rectangle(3,3,7,7)]]],
  }};
  const water = createFlightWater(survey,false);
  const home = new Group(), city = new Group();
  home.add(water.group);
  const samples = [[-9,5,true],[-0.01,5,true],[0,5,true],[0.01,5,true],
    [1,5,true],[5,5,false],[9,8,true],[9,0,false],[25,5,false]];
  function check() {
    for (const [x,z,wet] of samples) {
      assert.equal(water.waterAt(x,z),wet,`flight at ${x},${z}`);
      assert.equal(seesWater(water,x,z),wet,`render at ${x},${z}`);
    }
  }
  check();
  city.add(water.group);
  assert.equal(home.children.length,0);
  check();
  assert.equal(water.group.children.length,2);
  const [first,second] = water.group.children;
  assert.equal(first.material,second.material);
  water.update(15);
  assert.equal(first.material.uniforms.clock.value,15);
  let geometries = 0, materials = 0;
  for (const mesh of water.group.children) mesh.geometry.addEventListener('dispose',()=>geometries++);
  first.material.addEventListener('dispose',()=>materials++);
  water.dispose();
  assert.equal(geometries,2);
  assert.equal(materials,1);
  assert.equal(city.children.length,0);
});

test('the flight-ready Shanghai survey covers the Huangpu without waiting for street tiles', () => {
  const survey = JSON.parse(readFileSync(new URL('../dist/assets/city-world/flight-water.json',import.meta.url)));
  const water = createFlightWater(survey,true);
  try {
    const samples = [[-630,-1450,true],[-620,-1600,true],[-651,-1140,true],[-1100,-1450,false],
      // These river coordinates cross the street tile boundary and extend beyond the event scenery.
      [-530,-1024.1,true],[-530,-1023.9,true],[820,-2772,true],[1124,-2772,true]];
    for (const [x,z,wet] of samples) {
      assert.equal(water.waterAt(x,z),wet,`survey at ${x},${z}`);
      assert.equal(seesWater(water,x,z),wet,`drawn at ${x},${z}`);
    }
  } finally {
    water.dispose();
  }
});
