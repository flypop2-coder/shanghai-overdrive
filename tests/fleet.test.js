import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { cars, raceGrid } from '../src/ui.js';
import { additions } from '../src/fleet.js';
import { Powertrain } from '../src/powertrain.js';
import library from '../dist/assets/audio/library.json' with { type: 'json' };

const asset = name => readFileSync(new URL('../dist/assets/' + name, import.meta.url));
function worldNodes(glb) {
  const result = new Map();
  function visit(index, parent) {
    const node = glb.nodes[index];
    const local = node.matrix ? new Matrix4().fromArray(node.matrix) : new Matrix4().compose(
      new Vector3(...(node.translation || [0, 0, 0])),
      new Quaternion(...(node.rotation || [0, 0, 0, 1])),
      new Vector3(...(node.scale || [1, 1, 1])),
    );
    const world = local.premultiply(parent);
    result.set(node.name, { ...node, index, world, pos: new Vector3().setFromMatrixPosition(world) });
    for (const child of node.children || []) visit(child, world);
  }
  for (const index of glb.scenes[glb.scene || 0].nodes) visit(index, new Matrix4());
  return result;
}

test('the X2 exported geometry matches the documented metre-scale envelope and rotor diameter', () => {
  const bytes = asset('models/xpeng-x2.glb');
  const jsonSize = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.subarray(20, 20 + jsonSize));
  const bin = 28 + jsonSize;
  const nodes = [...worldNodes(gltf).values()];
  const byIndex = new Map(nodes.map(node => [node.index, node]));
  const meta = JSON.parse(asset('models/xpeng-x2.json'));
  const airframe = cars.find(car => car.id === 'xpeng-x2');
  const min = new Vector3(Infinity, Infinity, Infinity), max = min.clone().negate();
  function vertices(node, consume) {
    for (const primitive of gltf.meshes[node.mesh]?.primitives || []) {
      const a = gltf.accessors[primitive.attributes.POSITION], v = gltf.bufferViews[a.bufferView];
      assert.equal(a.componentType, 5126);
      let offset = bin + (a.byteOffset || 0) + (v.byteOffset || 0);
      const p = new Vector3();
      for (let i = 0; i < a.count; i++, offset += v.byteStride || 12) {
        p.set(bytes.readFloatLE(offset), bytes.readFloatLE(offset + 4), bytes.readFloatLE(offset + 8));
        consume(p.applyMatrix4(node.world));
      }
    }
  }
  for (const node of nodes) vertices(node, p => { min.min(p); max.max(p); });
  const span = max.sub(min);
  for (const [actual, spec] of [[span.z, airframe.length], [span.x, airframe.width], [span.y, airframe.height]]) {
    assert.ok(Math.abs(actual - spec) < .005, actual + ' versus ' + spec);
  }
  for (const name of meta.rotorNodes) {
    const pivot = nodes.find(n => n.name === name);
    let radius = 0;
    const measure = node => {
      vertices(node, p => { radius = Math.max(radius, Math.hypot(p.x - pivot.pos.x, p.z - pivot.pos.z)); });
      for (const child of node.children || []) measure(byIndex.get(child));
    };
    measure(pivot);
    assert.ok(Math.abs(2 * radius - 1.83) < .003, name);
  }
  assert.equal(meta.cabinSeats.length, 2);
  assert.ok(meta.cabinSeats[1].hip[0] - meta.cabinSeats[0].hip[0] > .60);
});

test('the X2 seats two life-size occupants with separate eye and cockpit visibility nodes', () => {
  const { cabinSeats } = JSON.parse(asset('models/xpeng-x2.json'));
  const { characters } = JSON.parse(asset('models/xpeng-x2-occupants.json'));
  const bytes = asset('models/xpeng-x2-occupants.glb');
  const gltf = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  const nodes = worldNodes(gltf);
  assert.deepEqual(characters.map(c => c.root), ['X2_Driver', 'X2_Passenger']);
  assert.ok(nodes.has('X2_Driver_Head'));
  for (const [i, c] of characters.entries()) {
    assert.ok(nodes.has(c.root) && nodes.has(c.eyeNode));
    const eye = nodes.get(c.eyeNode).pos;
    assert.ok(eye.distanceTo(new Vector3(...c.eye)) < .001);
    const seat = cabinSeats[i];
    assert.ok(c.adultStatureM > 1.65 && c.adultStatureM < 1.85);
    assert.ok(seat.hip[1] + c.bounds.max[1] < seat.innerRoofY);
    assert.ok(seat.hip[2] + c.bounds.min[2] > seat.kneeRoomFrontZ);
    assert.ok(seat.hip[0] + c.bounds.min[0] > -.72 && seat.hip[0] + c.bounds.max[0] < .72);
  }
});

test('all additions ship their own full attributed model, image and vehicle-specific moving parts', () => {
  assert.deepEqual(additions.map(c => c.id), [
    'yadea','ninebot','zx820rr','su7','visiongt','f488','laferrari','senna','p918','p1','veyron','chiron','zonda','gt3','xpeng-x2','iron-man',
  ]);
  assert.equal(new Set(cars.map(c => c.id)).size, 20);
  for (const car of additions) {
    const bytes = asset('models/' + car.id + '.glb');
    const meta = JSON.parse(asset('models/' + car.id + '.json'));
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF', car.id);
    assert.equal(bytes.readUInt32LE(8), bytes.length, car.id);
    const model = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
    assert.ok(model.buffers.every(buffer => !buffer.uri) && (model.images || []).every(image => image.bufferView != null), car.id);
    assert.ok(meta.author && meta.source?.startsWith('https://') && meta.license, car.id);
    assert.ok((meta.paintMaterials.length || car.armor && meta.preserveOriginalMaterials) &&
      meta.paintMaterials.every(name => model.materials.some(m => m.name === name)), car.id);
    const triangles = model.nodes.filter(n => n.mesh != null).reduce((sum, n) => sum +
      model.meshes[n.mesh].primitives.reduce((count, p) => count + model.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0), 0);
    assert.equal(triangles, meta.triangles, car.id);
    const nodes = worldNodes(model), wheels = meta.wheelNodes.map(name => nodes.get(name));
    assert.equal(asset(car.id + '-card.webp').toString('ascii', 8, 12), 'WEBP');
    assert.equal(new Set(raceGrid(car).map(c => c.id)).size, 4);
    if (car.armor) {
      assert.ok(meta.armor && model.skins.some(s => s.joints.length >= 15));
      assert.ok(model.animations?.length >= 2);
      assert.ok(model.meshes.some(m => m.primitives.some(p => p.attributes.JOINTS_0 != null && p.attributes.WEIGHTS_0 != null)));
      continue;
    }
    if (car.aircraft) {
      assert.equal(wheels.length,0);
      assert.equal(new Set(meta.rotorNodes).size,8);
      const pivots = meta.rotorNodes.map(name => nodes.get(name));
      for (let i=0; i<8; i+=2) {
        const upper = pivots[i], lower = pivots[i+1];
        assert.ok((upper.mesh != null || upper.children?.length) && (lower.mesh != null || lower.children?.length));
        assert.ok(upper.pos.y > lower.pos.y && Math.hypot(upper.pos.x-lower.pos.x,upper.pos.z-lower.pos.z) < .02);
      }
      continue;
    }
    assert.equal(wheels.length, car.twoWheeler ? 2 : 4, car.id);
    const steered = meta.steeringNodes.map(name => nodes.get(name));
    assert.equal(steered.length, wheels.length / 2, car.id);
    for (let i = 0; i < steered.length; i++) {
      assert.ok(steered[i].children.includes(wheels[i].index), car.id);
      assert.ok(wheels[i].pos.z < wheels[i + steered.length].pos.z - 0.7, car.id);
    }
    if (car.twoWheeler) {
      assert.ok(meta.riderFit.seat[1] > meta.riderFit.foot[1]);
      assert.ok(meta.riderFit.grip[2] < meta.riderFit.seat[2]);
    } else assert.ok(wheels[0].pos.x < wheels[1].pos.x - 0.7, car.id);
  }
});

test('electric motors stop at rest and have one forward ratio; each combustion addition has a playable engine bank', () => {
  for (const car of additions) {
    const engine = new Powertrain(car.id);
    if (engine.spec.armoredFlight) {
      for (let i=0;i<120;i++) engine.updateThrusters(115,.75,1/60);
      assert.ok(Math.abs(engine.load-.75)<.001 && engine.rpm===0 && !engine.rotorSpeeds);
    } else if (engine.spec.directDrive) {
      assert.equal(engine.rpm, 0);
      for (let i = 0; i < 180; i++) engine.update(car.top / 3.6 * 0.6, 1, false, false, 1 / 60);
      assert.ok(engine.rpm > engine.spec.redline * 0.59);
      assert.equal(engine.gear, 1);
      assert.equal(engine.shift, 0);
    } else {
      const {file, bands} = library[car.id];
      const wav = asset('audio/' + file);
      assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
      assert.ok(bands.filter(b => b.role !== 'coast').length >= 4, car.id);
      assert.ok(bands.some(b => b.role === 'coast'), car.id);
    }
  }
});

test('vehicle contact widths use the body and the Revuelto rig matches its physical track', () => {
  const sf90 = cars.find(c => c.id === 'sf90');
  assert.equal(sf90.width, 2.014);
  assert.equal(JSON.parse(asset('models/sf90.json')).dimensionsMeters.widthIncludingMirrors, 2.307);
  const bytes = asset('models/revuelto.glb');
  const data = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  const wheels = worldNodes(data), meta = JSON.parse(asset('models/revuelto.json'));
  assert.equal(meta.dimensionsMeters.bodyWidth, cars.find(c => c.id === 'revuelto').width);
  assert.equal(meta.dimensionsMeters.widthIncludingMirrors, 2.266);
  for (const [end,track] of [['F',1.720],['R',1.701]]) {
    const left = wheels.get('Wheel_'+end+'L').pos, right = wheels.get('Wheel_'+end+'R').pos;
    assert.ok(Math.abs(Math.abs(left.x-right.x) - track) < .001);
  }
});

test('SU7 Max wheel pairs are centred on its body and spaced to the measured tracks and wheelbase', () => {
  const bytes = asset('models/su7.glb');
  const data = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  const nodes = worldNodes(data);
  for (const [axle, track] of [['F', 1.693], ['R', 1.699]]) {
    const left = nodes.get('Wheel_' + axle + 'L').pos, right = nodes.get('Wheel_' + axle + 'R').pos;
    assert.ok(Math.abs(left.x + right.x) < .002 && Math.abs(right.x - left.x - track) < .002);
    assert.ok(Math.abs(left.z - right.z) < .001 && Math.abs(left.y - right.y) < .001);
    for (const side of ['L', 'R']) {
      const pivot = nodes.get('Wheel_' + axle + side);
      const tyre = nodes.get('wheel_' + (axle + side).toLowerCase() + '_tire');
      assert.ok(pivot.children.includes(tyre.index));
      const mesh = data.meshes[tyre.mesh].primitives[0];
      const position = data.accessors[mesh.attributes.POSITION];
      const centre = new Vector3().fromArray(position.min)
        .lerp(new Vector3().fromArray(position.max), .5).applyMatrix4(tyre.world);
      assert.ok(centre.distanceTo(pivot.pos) < .002, tyre.name + ' would wobble as it rolls');
    }
  }
  assert.ok(Math.abs(nodes.get('Wheel_RL').pos.z - nodes.get('Wheel_FL').pos.z - 3) < .002);
});
