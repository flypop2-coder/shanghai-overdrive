import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { cars } from '../src/ui.js';
import { readFleetFile } from '../src/wukang-show-cars.js';
import { createRivalCar } from '../src/rival-car.js';
import { releaseCar } from '../src/models.js';

const assets = new URL('../dist/', import.meta.url);
test('every training opponent has distinct near and far exteriors and measured wheel pivots', async () => {
  for (const car of cars.filter(c => !c.twoWheeler && !c.aircraft)) {
    const bytes = await readFile(new URL('assets/streets/hengfu/show-cars/' + car.id + '.bin.gz', assets));
    const {width,length,frontZ,rearZ,geometries} = readFleetFile(bytes);
    assert.ok(Math.abs(length-car.length) < .06 && width >= car.width-.08, car.id);
    assert.ok(frontZ < -.85 && rearZ > .85 && rearZ - frontZ < length);
    const triangles = geometries.map(g => g.index.count / 3);
    assert.ok(triangles[0] > 10000 && triangles[1] < 2200 && triangles[1] > 850, car.id);
  }
});

test('repeated opponents share packed meshes, switch independently and release on the last user', async t => {
  const fetchAsset = async path => new Response(await readFile(new URL(path.split('?')[0], assets)));
  t.mock.method(globalThis,'fetch',fetchAsset);
  const [a,b] = await Promise.all([createRivalCar('gt3'),createRivalCar('gt3')]);
  const meshA = a.children[0], meshB = b.children[0], near = meshA.geometry;
  let disposed = 0;
  near.addEventListener('dispose', () => disposed++);
  assert.equal(near, meshB.geometry);
  a.userData.car.occupant = {visible:true};
  a.userData.rivalDistance(64);
  assert.equal(a.userData.car.occupant.visible,false);
  assert.notEqual(meshA.geometry,near);
  assert.equal(meshB.geometry,near);
  a.userData.rivalDistance(24);
  assert.equal(meshA.geometry,near);
  assert.equal(a.userData.car.occupant.visible,true);
  releaseCar(a);
  assert.equal(disposed,0);
  releaseCar(b);
  await Promise.resolve();
  assert.equal(disposed,1);
});
