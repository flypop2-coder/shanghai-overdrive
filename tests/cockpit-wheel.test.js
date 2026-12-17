import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Box3, Matrix4, Triangle, Vector3 } from 'three';
import { createDriverDoor } from '../src/car-doors.js';
import { steeringGripAngle } from '../src/cockpit-steering.js';
import { cockpitWheelFit } from '../src/cockpit-wheel.js';
import { createCar, preloadCar, releaseCar, spinWheels } from '../src/models.js';
import { cars } from '../src/ui.js';

function openLocalAssets(context) {
  const host = 'https://game.test/', realFetch = globalThis.fetch;
  context.mock.method(globalThis, 'Request', class extends Request {
    constructor(input, init) { super(typeof input === 'string' ? new URL(input, host) : input, init); }
  });
  context.mock.method(globalThis, 'fetch', async (request, init) => {
    const url = new URL(typeof request === 'string' ? request : request.url, host);
    if (url.protocol === 'blob:') return realFetch(request, init);
    return new Response(await readFile(new URL('../dist' + url.pathname, import.meta.url)));
  });
  for (const [name, value] of Object.entries({
    self: globalThis, ProgressEvent: class extends Event {},
    createImageBitmap: async () => ({width: 1, height: 1, close() {}}),
  })) {
    const previous = globalThis[name];
    globalThis[name] = value;
    context.after(() => {
      if (previous === undefined) delete globalThis[name];
      else globalThis[name] = previous;
    });
  }
}

test('the native rims turn clockwise from the seat, independently of the door and other cars', async context => {
  openLocalAssets(context);
  for (const {id} of cars.filter(car => !car.aircraft && !car.twoWheeler)) {
    const car = await createCar(id), other = await createCar(id);
    try {
      const {pivot, axis} = car.userData.car.steeringWheel;
      const fit = cockpitWheelFit(id), center = pivot.position;
      const {scene} = await preloadCar(id), nativeParts = new Map();
      scene.updateMatrixWorld(true);
      scene.traverse(node => {
        if (node.userData.cockpitWheelPart) nativeParts.set(node.geometry, node.matrixWorld);
      });
      car.updateMatrixWorld(true);
      const modelSpace = new Matrix4().copy(car.children[0].matrixWorld).multiply(scene.matrixWorld.clone().invert());
      const bounds = new Box3(), triangle = new Triangle(), closest = new Vector3();
      const grips = [new Vector3(...fit.left), new Vector3(...fit.right)];
      const nearest = [Infinity, Infinity];
      let top, topY = -Infinity;
      for (const part of pivot.children) {
        const original = modelSpace.clone().multiply(nativeParts.get(part.geometry));
        assert.ok(part.matrixWorld.elements.every((x, i) => Math.abs(x - original.elements[i]) < 1e-6), id+' preserves authored transform');
        const {index, attributes} = part.geometry;
        for (let i = 0; i < (index?.count ?? attributes.position.count); i += 3) {
          for (const [j, vertex] of [triangle.a, triangle.b, triangle.c].entries()) {
            const k = index ? index.getX(i + j) : i + j;
            vertex.fromBufferAttribute(attributes.position, k).applyMatrix4(part.matrixWorld);
            bounds.expandByPoint(vertex);
            if (vertex.y > topY) {
              topY = vertex.y;
              top = {part, local: new Vector3().fromBufferAttribute(attributes.position, k)};
            }
          }
          for (const [j, grip] of grips.entries()) {
            triangle.closestPointToPoint(grip, closest);
            nearest[j] = Math.min(nearest[j], closest.distanceTo(grip));
          }
        }
      }
      const size = bounds.getSize(new Vector3());
      assert.ok(size.x > .29 && size.x < .49 && size.y > .16 && size.y < .405 && size.z < .30, id+' isolates cabin wheel');
      assert.ok(nearest.every(m => m < .025), id+' hands touch actual rim');
      const before = top.local.clone().applyMatrix4(top.part.matrixWorld);
      const door = await createDriverDoor(car);
      door.setOpen(.82);
      for (const [turn, speed] of [[.42, 0],[-.42, 38],[.25, -4],[0, 0]]) {
        spinWheels(car, speed, turn, 1/60);
        car.updateMatrixWorld(true);
        const actual = top.local.clone().applyMatrix4(top.part.matrixWorld);
        const expected = before.clone().sub(center).applyAxisAngle(axis, -steeringGripAngle(turn)).add(center);
        assert.ok(actual.distanceTo(expected) < 1e-6, id+' wheel follows grip axes while door is open');
        if (turn) assert.equal(Math.sign(actual.x - before.x), Math.sign(turn), id+' wheel top follows steering');
        assert.equal(other.userData.car.steeringWheel.pivot.quaternion.w, 1, id+' independent wheel');
      }
      door.dispose();
    } finally {
      releaseCar(car);
      releaseCar(other);
    }
  }
});
