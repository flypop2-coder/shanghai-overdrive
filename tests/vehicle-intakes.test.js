import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Keep the final shipping geometry, sidedness and transforms. Image decoding
// would otherwise require a DOM even for these geometric sight-line checks.
async function sceneFor(id) {
  const data = await readFile(new URL('../dist/assets/models/' + id + '.glb', import.meta.url));
  const end = 20 + data.readUInt32LE(12);
  const doc = JSON.parse(data.subarray(20, end));
  doc.materials = doc.materials.map(({ name, doubleSided }) => ({ name, doubleSided }));
  const json = Buffer.from(JSON.stringify(doc));
  const padded = (json.length + 3) & ~3;
  const bytes = Buffer.alloc(20 + padded + data.length - end, 0x20);
  data.copy(bytes, 0, 0, 20);
  bytes.writeUInt32LE(bytes.length, 8);
  bytes.writeUInt32LE(padded, 12);
  json.copy(bytes, 20);
  data.copy(bytes, 20 + padded, end);
  const { scene } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),'');
  scene.updateMatrixWorld(true);
  return scene;
}

test('the Senna has a recessed grille and an opaque radiator behind each original side opening', async () => {
  const scene = await sceneFor('senna');
  for (const [side, name] of [[-1,'L'],[1,'R']]) {
    const intake = scene.getObjectByName('Senna_SideRadiator_' + name);
    const ray = new Raycaster(new Vector3(.842 * side,.658,.42), new Vector3(0,0,1));
    const hits = ray.intersectObject(intake, true);
    const grid = hits.find(hit => hit.object.material.name === 'Senna_RadiatorWire');
    const rear = hits.find(hit => hit.object.material.name === 'Senna_IntakeShroud' && hit.distance > grid?.distance);
    assert.ok(grid && rear, name + ' has no recessed core behind its grille');
    assert.ok(rear.distance - grid.distance > .03, name + ' grille sits flush with its backing');
  }
});

test('both Vision GT diffuser tunnels occlude straight and oblique views through the car', async () => {
  const scene = await sceneFor('visiongt');
  for (const [side,name] of [[-1,'L'],[1,'R']]) {
    const tunnel = scene.getObjectByName('VGT_RearTunnel_' + name);
    for (const x of [.02,.47,.84]) {
      const eye = new Vector3(side*x,.50,3.2);
      const axis = new Vector3(side*.46,.432,1.71).sub(eye).normalize();
      const hits = new Raycaster(eye, axis).intersectObject(tunnel,true);
      assert.ok(hits.length, name + ' tunnel exposes the garage');
      assert.ok(hits[0].point.z < 2.18 && hits[0].point.z > 1.60);
    }
  }
});
