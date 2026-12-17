import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Triangle, Vector3 } from 'three';
import { ExhibitTurntable } from '../src/exhibit-turntable.js';
import { northBundGarageSite as site } from '../src/north-bund-garage-site.js';
import { ExhibitOrbit } from '../src/exhibit-orbit.js';
import { bindTurntable } from '../src/home-bay.js';

const file = readFileSync(
  new URL('../dist/assets/models/north-bund-garage.glb', import.meta.url),
);
const jsonSize = file.readUInt32LE(12);
const model = JSON.parse(file.toString('utf8', 20, 20 + jsonSize));
const binary = file.subarray(28 + jsonSize);
const part = (name) => model.meshes.find((mesh) => mesh.name === name).primitives[0];

function accessor(index) {
  const a = model.accessors[index],
    view = model.bufferViews[a.bufferView];
  const size = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
  const components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  return (vertex, component = 0) => {
    const offset =
      (view.byteOffset || 0) +
      (a.byteOffset || 0) +
      vertex * (view.byteStride || size * components) +
      component * size;
    if (a.componentType === 5126) return binary.readFloatLE(offset);
    const value = binary.readUIntLE(offset, size);
    return a.normalized ? value / (2 ** (size * 8) - 1) : value;
  };
}

// Cast through the front elevation using the actual embedded triangles.
function facesRiverCamera(primitive, x, y) {
  const index = accessor(primitive.indices),
    point = accessor(primitive.attributes.POSITION);
  const count = model.accessors[primitive.indices].count;
  const target = new Vector3(x, y, 0),
    triangle = new Triangle();
  for (let i = 0; i < count; i += 3) {
    for (const [j, v] of [triangle.a, triangle.b, triangle.c].entries()) {
      const k = index(i + j);
      v.set(point(k, 0), point(k, 1), 0);
    }
    if (triangle.getArea() > 1e-7 && triangle.containsPoint(target)) return true;
  }
  return false;
}

test('the bay has a transparent opening in opaque masonry and a separate solid rear wall', () => {
  const masonry = part('Window masonry'),
    pane = part('Glazing'),
    rear = part('Door wall');
  assert.equal(facesRiverCamera(masonry, -1.2, 2.2), false);
  assert.equal(facesRiverCamera(pane, -1.2, 2.2), true);
  assert.equal(model.materials[pane.material].alphaMode, 'BLEND');
  for (const [x, y] of [
    [-6, 2],
    [5, 2],
    [-1.2, 0.3],
    [-1.2, 5.4],
  ])
    assert.ok(facesRiverCamera(masonry, x, y));
  const back = model.accessors[rear.attributes.POSITION];
  assert.ok(back.min[2] > 9 && facesRiverCamera(rear, 0, 1.4));
  const floor = model.materials[part('Floor slabs').material];
  assert.ok(floor.normalTexture && floor.pbrMetallicRoughness.baseColorTexture);
});

test('the first room draws real geometry with the same glazing and floor as the detailed showroom', () => {
  const bytes = readFileSync(
    new URL('../dist/assets/models/north-bund-structure.glb', import.meta.url),
  );
  const early = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  assert.equal(early.images?.length ?? 0, 0);
  function bounds(data, primitive) {
    const { min, max } = data.accessors[primitive.attributes.POSITION];
    return [...min, ...max];
  }
  const earlyParts = early.meshes.flatMap((mesh) => mesh.primitives);
  const pane = earlyParts.find((p) => early.materials[p.material].alphaMode === 'BLEND');
  assert.deepEqual(bounds(early, pane), bounds(model, part('Glazing')));
  const floor = earlyParts.find(
    (p) => early.materials[p.material].name === 'Honed floor average',
  );
  const floorBounds = bounds(early, floor),
    finalBounds = bounds(model, part('Floor slabs'));
  for (const axis of [0, 2, 3, 5])
    assert.ok(Math.abs(floorBounds[axis] - finalBounds[axis]) < 0.02);
  assert.ok(floorBounds[0] < -8 && floorBounds[3] > 8 && Math.abs(floorBounds[4]) < 0.03);
});

test('floor, cabinetry and wall panels receive the shared light bake on their own UV atlas', () => {
  const surfaces = ['Floor slabs', 'Window panels', 'Upper doors', 'Tool board'];
  const bakeTextures = new Set();
  for (const name of surfaces) {
    const primitive = part(name);
    const material = model.materials[primitive.material];
    assert.ok(material.extras?.garageIncidentLight, name);
    const channel = material.occlusionTexture.texCoord ?? 0;
    const hasBaseTexture = !!material.pbrMetallicRoughness.baseColorTexture;
    if (hasBaseTexture) assert.equal(channel, 1, name);
    bakeTextures.add(material.occlusionTexture.index);
    const index = primitive.attributes['TEXCOORD_' + channel];
    const uv = model.accessors[index];
    assert.equal(uv.type, 'VEC2');
    assert.equal(uv.count, model.accessors[primitive.attributes.POSITION].count);
    const atlas = accessor(index);
    const repeat = hasBaseTexture ? accessor(primitive.attributes.TEXCOORD_0) : null;
    let independent = !repeat;
    for (let i = 0; i < uv.count; i++) {
      for (let axis = 0; axis < 2; axis++) {
        const value = atlas(i, axis);
        assert.ok(value >= 0 && value <= 1, name + ' lightmap outside of atlas');
        if (repeat && Math.abs(value - repeat(i, axis)) > 0.01) independent = true;
      }
    }
    assert.ok(independent, name + ' lightmap must use its separately unwrapped coordinates');
  }
  assert.equal(bakeTextures.size, 1);
  const texture = model.textures[[...bakeTextures][0]];
  const image = model.images[texture.source ?? texture.extensions.EXT_texture_webp.source];
  assert.ok(model.bufferViews[image.bufferView].byteLength > 1024);
});

test('a single drag turns the vehicle, a pinch only zooms, and lifting a finger preserves the heading', () => {
  const canvas = new EventTarget(),
    captured = new Set();
  canvas.clientWidth = 800;
  canvas.clientHeight = 400;
  canvas.ownerDocument = { defaultView: new EventTarget() };
  canvas.setPointerCapture = (id) => captured.add(id);
  canvas.hasPointerCapture = (id) => captured.has(id);
  canvas.releasePointerCapture = (id) => captured.delete(id);
  let yaw = 0,
    zoom = 1;
  const close = bindTurntable(
    canvas,
    (delta) => {
      yaw += delta;
    },
    (factor) => {
      zoom /= factor;
    },
  );
  const ptr = (type, id, x, y) =>
    canvas.dispatchEvent(
      Object.assign(new Event(type, { cancelable: true }), {
        pointerId: id,
        button: 0,
        clientX: x,
        clientY: y,
      }),
    );
  ptr('pointerdown', 1, 100, 100);
  ptr('pointermove', 1, 260, 100);
  assert.ok(Math.abs(yaw - Math.PI / 2) < 0.00001);
  ptr('pointermove', 1, 260, 200);
  assert.equal(zoom, 1);
  ptr('pointerdown', 2, 360, 200);
  ptr('pointermove', 2, 460, 200);
  assert.equal(zoom, 2);
  assert.ok(Math.abs(yaw - Math.PI / 2) < 0.00001);
  ptr('pointerup', 2, 460, 200);
  ptr('pointermove', 1, 268, 200);
  assert.ok(Math.abs(yaw - (Math.PI / 2 + 0.025 * Math.PI)) < 0.00001);
  const stop = yaw;
  ptr('pointercancel', 1, 268, 200);
  ptr('pointermove', 1, 600, 200);
  assert.equal(yaw, stop);
  ptr('pointerdown', 3, 100, 100);
  canvas.ownerDocument.defaultView.dispatchEvent(new Event('blur'));
  ptr('pointermove', 3, 450, 100);
  assert.equal(yaw, stop);
  close.dispose();
  ptr('pointerdown', 4, 150, 100);
  ptr('pointermove', 4, 790, 100);
  assert.equal(yaw, stop);
});

test('the two skyline towers share the city models at the surveyed garage bearing', () => {
  const file = name => readFileSync(new URL('../dist/assets/' + name, import.meta.url));
  const glb = file('models/day-waterfront.glb');
  const shore = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
  const survey = JSON.parse(file('models/day-waterfront.json'));
  const { entries } = JSON.parse(file('city-world/landmarks/catalog.json'));
  const angle = -5.16 * Math.PI / 180, east = Math.sin(angle), south = Math.cos(angle);
  for (const id of ['oriental-pearl', 'shanghai-tower']) {
    const nodes = shore.nodes.filter(n => n.name === id);
    assert.equal(nodes.length, 1);
    const [marker] = nodes;
    assert.equal(marker.mesh, undefined);
    assert.equal(marker.extras.cityLandmark, id);
    const landmark = entries.find(e => e.id === id);
    const [x, y, z] = landmark.position;
    const dx = x - survey.originSurveyXZ[0], dz = z - survey.originSurveyXZ[1];
    assert.ok(Math.hypot(marker.translation[0] - (-south * dx + east * dz),
      marker.translation[1] - y, marker.translation[2] - (-east * dx - south * dz)) < .001);
    const [, q, , w] = marker.rotation;
    assert.ok(Math.abs(2 * q * w - east) < 1e-8 && Math.abs(1 - 2 * q * q + south) < 1e-8);
    assert.ok(!shore.meshes.some(m => m.name === id));
  }
});

test('release uses the recent drag direction and does not launch after holding, pinching or losing contact', () => {
  const canvas = new EventTarget();
  const win = new EventTarget();
  Object.assign(canvas, { clientWidth: 800, clientHeight: 400, ownerDocument: {defaultView: win},
    setPointerCapture() {}, releasePointerCapture() {}, hasPointerCapture() { return false; } });
  const releases = [];
  let elevation = 0, heading = 0, brakes = 0;
  const binding = bindTurntable(canvas, dx => { heading += dx; }, () => {}, {
    tilt: dy => { elevation += dy; }, brake: () => brakes++, release: speed => releases.push(speed),
  });
  function event(type, t, x, y, id = 1) {
    const e = Object.assign(new Event(type, {cancelable: true}), { pointerId: id, button: 0, clientX: x, clientY: y });
    Object.defineProperty(e, 'timeStamp', {value: t});
    canvas.dispatchEvent(e);
  }
  event('pointerdown', 0, 10, 100);
  event('pointermove', 20, 60, 80);
  event('pointermove', 36, 95, 80);
  event('pointermove', 52, 75, 80); // change direction right before release
  event('pointerup', 54, 72, 80);
  assert.ok(releases.pop() < 0);
  assert.ok(elevation < 0);
  event('pointerdown', 80, 20, 50);
  event('pointermove', 100, 100, 50);
  event('pointerup', 280, 100, 50);
  assert.equal(releases.pop(), 0);
  event('pointerdown', 300, 20, 80);
  event('pointerdown', 310, 70, 80, 2);
  const before = [heading, elevation];
  event('pointermove', 326, 95, 30, 2);
  event('pointerup', 340, 95, 30, 2);
  event('pointerup', 342, 20, 80);
  assert.deepEqual([heading, elevation], before);
  assert.equal(releases.pop(), 0);
  event('pointerdown', 400, 20, 80);
  event('pointermove', 420, 80, 80);
  event('pointercancel', 422, 80, 80);
  event('pointerup', 424, 80, 80);
  assert.deepEqual(releases, []);
  assert.ok(brakes >= 5);
  binding.dispose();
});

test('the garage orbits each model centre on a fixed vertical arc with a stable lens and screen anchor', () => {
  const stand = new Vector3(site.parkingLocal[0], 0, site.parkingLocal[1]);
  const orbit = new ExhibitOrbit(stand), camera = orbit.camera;
  for (const [width, height] of [[1280, 654], [360, 628], [850, 330]]) {
    for (const dimensions of [new Vector3(2.3, 1.2, 4.85), new Vector3(5.12, 1.36, 5.17)]) {
      orbit.fit(width, height, { dimensions });
      assert.equal(orbit.pivot.y, dimensions.y / 2);
      for (const zoom of [1, 1.65]) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
        const projection = camera.projectionMatrix.clone();
        let anchor;
        for (const angle of [-1, 0, .2, .55, 2]) {
          orbit.setElevation(angle);
          camera.updateMatrixWorld();
          assert.ok(Math.abs(camera.position.distanceTo(orbit.pivot) - orbit.radius) < 1e-9);
          assert.equal(camera.position.x, stand.x);
          assert.ok(camera.position.y >= .24 - 1e-9 && camera.position.y <= 5.15 + 1e-9);
          const toCar = orbit.pivot.clone().sub(camera.position).normalize();
          assert.ok(camera.getWorldDirection(new Vector3()).distanceTo(toCar) < 1e-9);
          const p = orbit.pivot.clone().project(camera);
          if (anchor) assert.ok(anchor.distanceTo(p) < 1e-9);
          anchor = p;
          assert.ok(camera.projectionMatrix.equals(projection));
        }
      }
      orbit.reset();
      assert.equal(camera.zoom, 1);
      assert.ok(orbit.elevation > 0 && orbit.elevation < .25);
    }
  }
});

test('the turntable motor reaches one rpm at all frame rates and takes over a backwards flick continuously', () => {
  function run(hz) {
    const disk = new ExhibitTurntable();
    disk.load('sf90', {dimensions: {x: 2.31, z: 4.85}});
    const step = frames => {
      for (let i = 0; i < frames; i++) disk.advance(1 / hz, true);
    };
    disk.release(-2.5);
    const initial = disk.momentum;
    step(1);
    assert.ok(disk.momentum > initial && disk.momentum < 0 && disk.angle < 0);
    step(12 * hz - 1);
    const angle = disk.angle;
    step(60 * hz);
    assert.ok(Math.abs(disk.angle - angle - 2 * Math.PI) < .001);
    return disk.angle;
  }
  assert.ok(Math.abs(run(17) - run(120)) < 1e-9);
});

test('loaded turntable dissipates angular momentum monotonically and comes to rest across frame rates', () => {
  function coast(id, width, length, gestureSpeed, step) {
    const disk = new ExhibitTurntable();
    disk.load(id, { dimensions: {x:width, z:length} });
    disk.release(gestureSpeed);
    const initial = disk.momentum;
    let time = 0;
    while (disk.momentum && time < 20) {
      const old = disk.momentum;
      disk.advance(step);
      assert.ok(Math.abs(disk.momentum) <= Math.abs(old) && old * disk.momentum >= 0);
      time += step;
    }
    assert.equal(disk.momentum, 0);
    const stopped = disk.angle;
    disk.advance(8);
    assert.equal(disk.angle, stopped);
    return {travel:stopped, time, initial};
  }
  const sf90 = step => coast('sf90', 2.014, 4.85, 9, step);
  const sixty = sf90(1/60), slowFrame = sf90(1/17);
  assert.ok(sixty.travel > .22 && sixty.travel < .75);
  assert.ok(sixty.time > 2 && sixty.time < 6);
  assert.ok(Math.abs(slowFrame.travel - sixty.travel) < .004);
  const scooter = coast('ninebot', .72, 1.589, 9, 1/60);
  assert.ok(scooter.initial < sixty.initial && scooter.travel < sixty.travel);
  const backwards = coast('sf90', 2.014, 4.85, -9, 1/60);
  assert.ok(Math.abs(backwards.travel + sixty.travel) < .0001);
  assert.equal(coast('sf90', 2, 4.8, .01, 1/60).travel, 0);
});

test('the car stays centred as the exhibit camera tilts in the map-placed garage', () => {
  const parent = new Group();
  parent.position.set(316, .12, -2721);
  parent.rotation.y = 174.84 * Math.PI / 180;
  const orbit = new ExhibitOrbit(new Vector3(site.parkingLocal[0], 0, site.parkingLocal[1]));
  parent.add(orbit.camera);
  orbit.fit(844,390);
  for (const elevation of [orbit.minElevation, .14, orbit.maxElevation]) {
    orbit.setElevation(elevation);
    const eye = orbit.camera.getWorldPosition(new Vector3());
    const direction = parent.localToWorld(orbit.pivot.clone()).sub(eye).normalize();
    assert.ok(direction.dot(orbit.camera.getWorldDirection(new Vector3())) > .999999);
  }
});
