import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Triangle, Vector3 } from 'three';

test('the gallery floor has a real opening for the flush rotating deck and unobstructed glazing', () => {
  const raw = readFileSync(new URL('../dist/assets/models/north-bund-gallery.glb', import.meta.url));
  const jsonLength = raw.readUInt32LE(12);
  const doc = JSON.parse(raw.toString('utf8', 20, 20 + jsonLength));
  const body = raw.subarray(28 + jsonLength);
  const node = name => doc.nodes.find(item => item.name === name);
  const primitive = name => doc.meshes[node(name).mesh].primitives[0];
  const positions = part => doc.accessors[part.attributes.POSITION];
  const deck = node('TurntableDeck');
  const [x, y, z] = deck.translation;
  assert.ok(Math.abs(x + .8) < 1e-6 && y === 0 && Math.abs(z + 5.45) < 1e-6);
  assert.ok(deck.children.some(i => doc.nodes[i].name === 'FlushMaintenanceIndex'));
  assert.equal(deck.extras.radiusMetres, 3.1);

  const floor = primitive('ContinuousFloor'), top = primitive('TurntableDeck');
  assert.equal(floor.material, top.material);
  assert.equal(positions(floor).max[1], 0);
  assert.equal(positions(top).max[1], 0);
  const pane = primitive('PanoramicGlass');
  assert.equal(doc.materials[pane.material].alphaMode, 'BLEND');
  assert.ok(positions(pane).max[0] - positions(pane).min[0] > 14);
  assert.ok(positions(pane).max[1] - positions(pane).min[1] > 4.9);

  function view(accessor, components, Type) {
    const buffer = doc.bufferViews[accessor.bufferView];
    return new Type(body.buffer, body.byteOffset + (buffer.byteOffset ?? 0) +
      (accessor.byteOffset ?? 0), accessor.count * components);
  }
  const floorPoints = view(positions(floor), 3, Float32Array);
  const index = doc.accessors[floor.indices];
  const faces = view(index, 1, index.componentType === 5123 ? Uint16Array : Uint32Array);
  const tri = new Triangle(), pivot = new Vector3(x, y, z), nearest = new Vector3();
  for (let i = 0; i < faces.length; i += 3) {
    tri.a.fromArray(floorPoints, 3 * faces[i]);
    tri.b.fromArray(floorPoints, 3 * faces[i + 1]);
    tri.c.fromArray(floorPoints, 3 * faces[i + 2]);
    tri.closestPointToPoint(pivot, nearest);
    assert.ok(nearest.distanceTo(pivot) > 3.11, 'stationary floor overlaps the turntable');
  }
});
