import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Object3D, Scene } from 'three';
import { gzipSync } from 'node:zlib';
import { staticScenery } from '../src/city-geometry.js';
import { mapTileJSON, surveyBytes } from '../src/map-tile-json.js';

test('fixed scenery retains world placement, authored matrices and reparenting', () => {
  const scene = new Scene();
  scene.matrixAutoUpdate = false;
  const root = new Group(), facade = new Object3D(), pivot = new Group();
  root.rotation.y = .7;
  facade.matrixAutoUpdate = false;
  facade.matrix.makeTranslation(12,3,6);
  root.add(facade);
  scene.add(staticScenery(root));
  scene.updateMatrixWorld();
  const first = facade.matrixWorld.clone();
  assert.deepEqual(first, new Matrix4().multiplyMatrices(root.matrix,facade.matrix));
  scene.updateMatrixWorld();
  assert.deepEqual(facade.matrixWorld,first);
  pivot.position.set(22,10,-8);
  scene.add(staticScenery(pivot));
  scene.updateMatrixWorld();
  pivot.add(root);
  scene.updateMatrixWorld();
  assert.deepEqual(facade.matrixWorld,new Matrix4().multiplyMatrices(pivot.matrixWorld,first));
  const car = new Object3D();
  scene.add(car);
  car.position.z = 9;
  scene.updateMatrixWorld();
  assert.equal(car.matrixWorld.elements[14],9);
});

test('compressed and already decoded city surveys give identical road data', async () => {
  const data = {name:'苏州河',points:[[.25,0,-7.5],[41,4,8]]};
  const json = JSON.stringify(data), bytes = gzipSync(json);
  assert.deepEqual(await mapTileJSON(new Response(bytes),true),data);
  assert.deepEqual(await mapTileJSON(new Response(json),true),data);
  assert.deepEqual(await mapTileJSON(new Response(json),false),data);
  const native = globalThis.DecompressionStream;
  try {
    globalThis.DecompressionStream = undefined;
    assert.deepEqual(await mapTileJSON(new Response(bytes),true),data);
  } finally { globalThis.DecompressionStream = native; }
});

test('binary street lamp records survive raw, packed and server-decoded transfers', async () => {
  const raw=Uint8Array.from([83,72,76,49,1,0,0,0,0,255,18,0,1,0,19,22,24,225]);
  const packed=gzipSync(raw);
  const decode=async data=>new Uint8Array(await surveyBytes(new Response(data)));
  assert.deepEqual(await decode(raw),raw);
  assert.deepEqual(await decode(packed),raw);
  const native=globalThis.DecompressionStream;
  try {
    globalThis.DecompressionStream=undefined;
    assert.deepEqual(await decode(packed),raw);
  } finally { globalThis.DecompressionStream=native; }
});
