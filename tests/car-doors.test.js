import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Group, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { cars } from '../src/ui.js';
import { createDriverDoor, getDriverCabin } from '../src/car-doors.js';

const root = new URL('../dist/assets/models/', import.meta.url);
const read = path => readFileSync(new URL(path, root));
const panels = JSON.parse(read('driver-doors.json'));

// Use the actual GLB topology. Geometry-only GLB parsing keeps these checks
// independent of image decoders, cameras and a GPU.
async function geometryOnlyCar(id) {
  const file = read(id + '.glb'), end = 20 + file.readUInt32LE(12);
  const source = JSON.parse(file.subarray(20, end));
  source.materials = source.materials.map(() => ({}));
  const json = Buffer.from(JSON.stringify(source));
  const padded = (json.length + 3) & ~3;
  const glb = Buffer.alloc(20 + padded + file.length - end, 0x20);
  file.copy(glb, 0, 0, 20);
  glb.writeUInt32LE(glb.length, 8);
  glb.writeUInt32LE(padded, 12);
  json.copy(glb, 20);
  file.copy(glb, 20 + padded, end);
  const asset = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '');
  const vehicle = new Group(), model = asset.scene;
  vehicle.add(model);
  const meta = JSON.parse(read(id + '.json'));
  vehicle.userData.car = {driverCabin: meta.driverCabin, driverDoorNode: meta.driverDoorNode};
  if (meta.front === '+Z') model.rotation.y = Math.PI;
  const box = new Box3().setFromObject(model), center = box.getCenter(new Vector3());
  model.position.set(-center.x, -box.min.y, -center.z);
  model.traverse(node => {
    const ref = asset.parser.associations.get(node);
    if (node.isMesh) node.userData.carPrimitive = ref.meshes + '/' + ref.primitives;
  });
  return vehicle;
}

test('all driver doors open their original panels, preserve every triangle and close on the source mesh', async context => {
  const fourWheel = cars.filter(car => !car.aircraft && !car.twoWheeler);
  context.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => panels }));
  const point = new Vector3();
  for (const { id } of fourWheel) {
    const vehicle = await geometryOnlyCar(id);
    vehicle.position.set(153, 3.55, -721);
    vehicle.rotation.set(.03, 1.45, -.014);
    const cabin = getDriverCabin(vehicle,id);
    assert.ok(cabin.seat[0] < 0 && cabin.wheel[2] < cabin.seat[2]);
    assert.ok(cabin.ceiling - cabin.seat[1] > .70);
    const original = new Map();
    const name = vehicle.userData.car.driverDoorNode;
    const source = name ? vehicle.getObjectByName(name) : vehicle;
    source.traverse(n => {
      if (n.isMesh && (name || panels[id].panels[n.userData.carPrimitive])) original.set(n.uuid, [n, n.geometry]);
    });
    assert.ok(original.size > 0, id + ' has no door panels');
    const door = await createDriverDoor(vehicle,id);
    assert.ok(door.getHandlePosition(point).distanceTo(new Vector3(...cabin.handle)) < 1e-5, id + ' closed door handle');
    const leaf = vehicle.getObjectByName('Driver_door');
    assert.equal(leaf.visible, false);
    const bounds = new Box3();
    vehicle.updateMatrixWorld(true);
    const inverse = vehicle.matrixWorld.clone().invert();
    for (const mesh of leaf.children) {
      const local = inverse.clone().multiply(mesh.matrixWorld);
      for (const index of mesh.geometry.index.array)
        bounds.expandByPoint(point.fromBufferAttribute(mesh.geometry.attributes.position, index).applyMatrix4(local));
    }
    assert.ok(bounds.min.x < -.7 && bounds.max.x < .01, id + ' crosses the centreline');
    assert.ok(bounds.min.z > -1.25 && bounds.max.z < 1, id + ' includes a wheel or rear body panel');
    assert.ok(bounds.max.y > cabin.wheel[1] + .25, id + ' missing side glass');
    door.setOpen(1);
    vehicle.updateMatrixWorld(true);
    assert.ok(leaf.visible && door.getHandlePosition(point).distanceTo(new Vector3(...cabin.handle)) > .6, id);
    for (const [key, [node, geometry]] of original) {
      const moving = leaf.children.find(child => child.name === node.name);
      assert.equal(moving.geometry.attributes.position, geometry.attributes.position, id + ' ' + key);
      const count = moving.geometry.index.count + (node.visible ? node.geometry.index.count : 0);
      assert.equal(count, geometry.index?.count ?? geometry.attributes.position.count, id + ' ' + key);
    }
    door.setOpen(.33);
    door.setOpen(0);
    assert.equal(leaf.visible, false);
    for (const [node, geometry] of original.values()) {
      assert.equal(node.geometry, geometry);
      assert.equal(node.visible, true);
    }
    door.setOpen(.6);
    door.dispose();
    assert.equal(vehicle.getObjectByName('Driver_door'), undefined);
    for (const [node, geometry] of original.values()) assert.equal(node.geometry, geometry);
  }
});
