import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceWalker,
  createWalkers,
  curbCars,
  enterWalkway,
  resumeWalker,
} from '../src/pedestrian-behavior.js';

const street = { roadEdges: () => [-8, 8], inUnderpass: () => undefined };
const path = {
  station: [0, 125],
  side: 1,
  points: [
    [9.5, 0.59, 0],
    [9.5, 0.59, 50],
    [9.5, 0.59, 125],
  ],
};
const car = (lane, station, speed = 0) => ({
  lane,
  d: station,
  speed,
  x: lane,
  z: station,
  road: { y: 0.45 },
  car: { width: 2 },
});
const walk = (person, seconds, cars, dt = 1 / 60) => {
  for (let t = 0; t < seconds - dt / 2; t += dt) advanceWalker(person, dt, cars);
};

test('only a near curb on the same level attracts pedestrians', () => {
  const centre = car(0, 47),
    atRight = car(6.25, 47);
  assert.deepEqual(curbCars(street, [centre]), []);
  assert.equal(curbCars(street, [atRight])[0].side, 1);
  assert.deepEqual(curbCars({ ...street, inUnderpass: () => ({}) }, [atRight]), []);
  assert.deepEqual(curbCars(street, [{ ...atRight, road: { y: 28 } }]), []);
  const w = createWalkers({ paths: [path] })[2],
    original = w.distance;
  const other = curbCars(street, [car(-6.5, w.z)]);
  walk(w, 3, other);
  assert.equal(w.mode, 'walk');
  assert.equal(w.phone, 0);
  const separated = createWalkers({ paths: [{ ...path, layer: 'mapped-footway' }] })[2];
  walk(separated, 6, curbCars(street, [car(7, separated.z)]));
  assert.equal(separated.mode, 'walk');
  assert.ok(Math.abs(w.distance - original) > 1);
});

test('a fast passer turns heads and a parked car draws different persistent reactions', () => {
  const walkers = createWalkers({ paths: [path] });
  const passing = walkers[4],
    start = passing.distance;
  walk(passing, 0.7, curbCars(street, [car(6.5, passing.z + 1, 17)]));
  assert.equal(passing.mode, 'glance');
  assert.ok(Math.abs(passing.gaze) > 0.33);
  assert.ok(Math.abs(passing.distance - start) > 0.25);
  for (const [p, expected] of [
    [walkers[1], 'watch'],
    [walkers[2], 'photo'],
  ]) {
    const vehicles = curbCars(street, [car(6.5, p.z)]);
    walk(p, 6.5, vehicles);
    assert.equal(p.mode, expected);
    assert.ok(p.motion < 0.07);
    if (expected === 'photo') assert.ok(p.phone > 0.9);
    const position = p.distance;
    walk(p, 0.6, vehicles);
    assert.equal(p.distance, position);
    walk(p, 4.2, []);
    assert.equal(p.mode, 'walk');
    assert.ok(p.phone < 0.01);
    assert.ok(Math.abs(p.distance - position) > 0.25);
  }
});

test('commuters continue forward along the entire sidewalk and wait at a real endpoint', () => {
  const [p] = createWalkers({ paths: [path] });
  const dir = p.direction;
  let last = p.distance;
  for (let i = 0; i < 120 * 30; i++) {
    advanceWalker(p, 1 / 30, []);
    assert.equal(p.direction, dir);
    assert.ok((p.distance - last) * dir >= -1e-9);
    assert.equal(p.x, 9.5);
    assert.equal(p.y, 0.59);
    last = p.distance;
  }
  const end = dir > 0 ? p.end : p.start;
  assert.equal(p.distance, end);
  assert.ok(p.arrival > 5 && p.motion < 0.001);
  const phase = p.phase;
  advanceWalker(p, 0, []);
  resumeWalker(p, 67);
  assert.equal(p.distance, end);
  assert.ok(Math.abs((phase % (2 * Math.PI)) - p.phase) < 1e-8);
  enterWalkway(p);
  assert.equal(p.direction, dir);
  assert.equal(p.distance, dir > 0 ? p.start : p.end);
});

test('both shoes step and the raised phone stays in reach of both hands after a world-space turn', async () => {
  const T = await import('three');
  const { createPose } = await import('../src/pedestrian-pose.js');
  const root = new T.Group(),
    phone = new T.Object3D();
  root.add(phone);
  root.position.set(120, 1.2, -130);
  root.rotation.y = 0.68;
  const bones = {};
  function bone(name, parent, x, y, z) {
    const n = new T.Bone();
    n.name = name;
    n.position.set(x, y, z);
    parent.add(n);
    bones[name] = n;
    return n;
  }
  const hips = bone('Hips', root, 0, 0.92, 0),
    spine = bone('Spine', hips, 0, 0.16, 0);
  const chest = bone('Chest', spine, 0, 0.22, 0),
    neck = bone('Neck', chest, 0, 0.21, 0);
  bone('Head', neck, 0, 0.1, 0);
  for (const [name, sign] of [
    ['Left', 1],
    ['Right', -1],
  ]) {
    let b = bone(name + 'UpperArm', chest, sign * 0.19, 0.1, 0);
    b = bone(name + 'LowerArm', b, sign * 0.014, -0.29, 0.012);
    bone(name + 'Hand', b, 0.006 * sign, -0.25, 0.01);
    b = bone(name + 'UpperLeg', hips, sign * 0.095, 0, 0);
    b = bone(name + 'LowerLeg', b, 0, -0.405, 0);
    bone(name + 'Foot', b, 0, -0.42, 0.018);
  }
  const pose = createPose(root, phone),
    w = createWalkers({ paths: [path] })[2];
  w.motion = 1;
  w.phone = 0;
  w.gaze = 0;
  w.pitch = 0;
  w.phase = Math.PI / 2;
  pose(w, 1);
  const point = (n) => root.worldToLocal(n.getWorldPosition(new T.Vector3()));
  const a = point(bones.LeftFoot);
  w.phase += Math.PI;
  pose(w, 1.65);
  const b = point(bones.LeftFoot);
  assert.ok(a.z - b.z > 0.23);
  assert.equal(phone.visible, false);
  w.phone = 1;
  w.motion = 0;
  w.gaze = 0.2;
  w.pitch = 0.13;
  pose(w, 4);
  assert.equal(phone.visible, true);
  const pos = point(phone),
    l = point(bones.LeftHand),
    r = point(bones.RightHand);
  assert.ok(pos.y > 1.48 && pos.z > 0.28);
  assert.ok(pos.z > l.z + 0.05 && pos.z > r.z + 0.05 && l.x > pos.x && r.x < pos.x);
  assert.ok(l.distanceTo(pos) < 0.18 && r.distanceTo(pos) < 0.18);
});

const assetDirectory = new URL('../dist/assets/routes/bund-lujiazui/people/', import.meta.url);

test('each street outfit keeps a skinned near mesh and two independently valid simplified index sets', async () => {
  const { readFile } = await import('node:fs/promises');
  const entries = JSON.parse(await readFile(new URL('models.json', assetDirectory)));
  const indices = await readFile(new URL('lod-indices.bin', assetDirectory));
  assert.ok(new Set(entries.map((entry) => entry.file)).size >= 10);
  for (const entry of entries) {
    const bytes = await readFile(new URL(entry.file, assetDirectory));
    const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    const bones = new Set(gltf.skins[0].joints.map((i) => gltf.nodes[i].name));
    for (const name of ['Head', 'Hips', 'LeftFoot', 'RightFoot', 'LeftHand', 'RightHand'])
      assert.ok(bones.has(name), entry.file + ' / ' + name);
    assert.ok(gltf.textures.length > 0);
    for (const [m, mesh] of gltf.meshes.entries())
      for (const [p, primitive] of mesh.primitives.entries()) {
        const levels = entry.lod[m + '/' + p];
        assert.equal(levels.length, 2);
        let last = gltf.accessors[primitive.indices].count;
        const vertexCount = gltf.accessors[primitive.attributes.POSITION].count;
        for (const [start, count, width] of levels) {
          assert.ok(start >= 0 && count > 0 && count <= last && count % 3 === 0);
          assert.ok(
            (width === 2 || width === 4) &&
              start % width === 0 &&
              start + count * width <= indices.length,
          );
          for (let i = 0; i < count; i++)
            assert.ok(indices.readUIntLE(start + i * width, width) < vertexCount, entry.file);
          last = count;
        }
      }
  }
});

test('recorded walks retain their distinct timings and drive distance-based phase after streaming', async () => {
  const { readFile } = await import('node:fs/promises');
  const { clips } = JSON.parse(await readFile(new URL('gaits.json', assetDirectory)));
  assert.deepEqual(
    clips.map((c) => c.id),
    ['stroll', 'walk', 'brisk', 'run'],
  );
  const walkers = createWalkers({
    paths: [
      {
        ...path,
        points: [
          [0, 0, 0],
          [0, 0, 600],
        ],
      },
    ],
  });
  assert.equal(new Set(walkers.map((p) => p.gaitIndex)).size, 4);
  for (const w of walkers.slice(0, 6)) {
    const clip = clips[w.gaitIndex];
    assert.ok(clip.frames.length >= 50 && clip.contact.left.length && clip.contact.right.length);
    const remaining = w.direction > 0 ? w.end - w.distance : w.distance - w.start;
    const end = w.phase + (2 * Math.PI * Math.min(remaining, w.pace * 15)) / w.stride;
    resumeWalker(w, 15);
    assert.ok(Math.abs(w.phase - (end % (2 * Math.PI))) < 1e-8);
  }
});

test('rubber soles and heel tips stay on the corresponding foot in every costume', async () => {
  const { readFile } = await import('node:fs/promises');
  const entries = JSON.parse(await readFile(new URL('models.json', assetDirectory)));
  for (const entry of entries) {
    const bytes = await readFile(new URL(entry.file, assetDirectory));
    const len = bytes.readUInt32LE(12),
      gltf = JSON.parse(bytes.toString('utf8', 20, 20 + len));
    const buffer = bytes.subarray(len + 28);
    function attributes(i, width) {
      const a = gltf.accessors[i],
        view = gltf.bufferViews[a.bufferView];
      const Type = { 5121: Uint8Array, 5123: Uint16Array, 5126: Float32Array }[a.componentType];
      const stride = (view.byteStride ?? width * Type.BYTES_PER_ELEMENT) / Type.BYTES_PER_ELEMENT;
      const data = new Type(
        buffer.buffer,
        buffer.byteOffset + (view.byteOffset ?? 0) + (a.byteOffset ?? 0),
        (a.count - 1) * stride + width,
      );
      return (v, c) =>
        data[v * stride + c] / (a.normalized ? (a.componentType === 5121 ? 255 : 65535) : 1);
    }
    const names = gltf.skins[0].joints.map((n) => gltf.nodes[n].name);
    let soles = 0;
    for (const mesh of gltf.meshes)
      for (const part of mesh.primitives) {
        const a = part.attributes,
          pos = attributes(a.POSITION, 3),
          weights = attributes(a.WEIGHTS_0, 4),
          joints = attributes(a.JOINTS_0, 4);
        for (let i = 0; i < gltf.accessors[a.POSITION].count; i++) {
          if (pos(i, 1) > 0.015) continue;
          const foot = pos(i, 0) > 0 ? 'LeftFoot' : 'RightFoot';
          let total = 0;
          for (let k = 0; k < 4; k++) if (names[joints(i, k)] === foot) total += weights(i, k);
          assert.ok(total > 0.98, entry.file + ' / ' + foot + ' / ' + total);
          soles++;
        }
      }
    assert.ok(soles >= 12, entry.file);
  }
});

async function scanForWalking(file) {
  const T = await import('three');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { readFile } = await import('node:fs/promises');
  const { createPose } = await import('../src/pedestrian-pose.js');
  // The actual vertices, weights and inverse binds are needed for rolling contact.
  // Only the texture upload needs a browser.
  const loader = new GLTFLoader().register((parser) => ({
    name: 'geometry-only',
    beforeRoot() {
      parser.json.materials = parser.json.materials.map(() => ({}));
    },
  }));
  const bytes = await readFile(new URL(file + '.glb', assetDirectory));
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
  const { clips } = JSON.parse(await readFile(new URL('gaits.json', assetDirectory)));
  const root = new T.Group(),
    phone = new T.Group();
  root.add(scene, phone);
  const pose = createPose(root, phone, clips);
  const legs = ['Left', 'Right'].map((side) =>
    ['UpperLeg', 'LowerLeg', 'Foot'].map((name) => scene.getObjectByName(side + name)),
  );
  function legSample(side) {
    const [hip, knee, ankle] = legs[side].map((bone) =>
      root.worldToLocal(bone.getWorldPosition(new T.Vector3())),
    );
    const downThigh = knee.clone().sub(hip),
      downShin = ankle.clone().sub(knee);
    return {
      hipY: hip.y,
      flex: T.MathUtils.radToDeg(downThigh.angleTo(downShin)),
      ankleLead: downShin.z,
    };
  }
  return { root, pose, legSample, clips };
}

test('retargeted shoes push off with a flexed knee and overtake it only in late swing', async () => {
  for (const file of ['blue-shirt', 'male-tee']) {
    const { root, pose, clips, legSample } = await scanForWalking(file);
    for (const [index, clip] of clips.entries()) {
      if (clip.id === 'run') continue; // Toe-off and flight are checked separately below.
      const w = {
        ...createWalkers({ paths: [path] })[0],
        mode: 'walk',
        heading: 0,
        tangent: 0,
        direction: 1,
        gaitIndex: index,
        scale: 1,
        path: undefined,
        motion: 1,
        stepScale: 1,
        y: 0,
        x: 0,
      };
      const stride = pose.stride(index),
        frames = [[], []];
      pose.reset();
      for (let frame = 0; frame <= 360; frame++) {
        const cycles = frame / 180;
        w.phase = cycles * Math.PI * 2;
        w.z = w.distance = cycles * stride;
        root.position.z = w.z;
        pose(w, cycles * clip.duration);
        if (frame >= 180) for (let i = 0; i < 2; i++) frames[i].push(legSample(i));
      }
      for (const [i, side] of ['left', 'right'].entries()) {
        const contacts = clip.contact[side],
          strike = contacts.at(-1)[0];
        const release = contacts.reduce((sum, [a, b]) => sum + b - a, 0);
        const at = (u) => frames[i][Math.round(((u + strike) % 1) * 180)];
        const reference =
          clip.frames[
            Math.round(((strike + release) % 1) * clip.frames.length) % clip.frames.length
          ][side];
        const dot = reference.thigh.reduce((sum, n, j) => sum + n * reference.shin[j], 0);
        const captureFlex = (Math.acos(Math.min(1, Math.max(-1, dot))) * 180) / Math.PI;
        assert.ok(
          Math.abs(at(release).flex - captureFlex) < 14,
          file + ' ' + clip.id + ' ' + side + ' toe-off',
        );
        assert.ok(at(0.8).ankleLead < -0.035, file + ' ' + clip.id + ' shin unfolds too early');
        assert.ok(at(0.98).ankleLead > 0.015, file + ' ' + clip.id + ' missing heel lead');
      }
    }
  }
});

test('brisk weight acceptance has a controlled downward peak at both 60 and 120 Hz', async () => {
  const { root, pose, clips } = await scanForWalking('male-tee');
  const hip = root.getObjectByName('Hips');
  const point = hip.position.clone();
  const gaitIndex = clips.findIndex((clip) => clip.id === 'brisk');
  const stride = pose.stride(gaitIndex);
  for (const hz of [60, 120]) {
    const speed = stride / clips[gaitIndex].duration;
    const w = {
      id: 22, gaitIndex, mode: 'walk', speed, pace: speed,
      x: 0, y: 0, heading: 0, tangent: 0, yawRate: 0, direction: 1,
      motion: 1, stepScale: 1, scale: 1, phone: 0, gaze: 0, pitch: 0,
    };
    pose.reset();
    let previous, peakSpeed = 0;
    for (let i = 0; i < 4 * hz; i++) {
      const time = i / hz;
      const cycles = time / clips[gaitIndex].duration;
      w.phase = cycles * Math.PI * 2;
      root.position.z = w.distance = w.z = cycles * stride;
      pose(w, time);
      const y = hip.getWorldPosition(point).y;
      if (cycles > 1) peakSpeed = Math.max(peakSpeed, (previous - y) * hz);
      previous = y;
    }
    assert.ok(peakSpeed > 0.80 && peakSpeed <= 0.89, 'brisk hip descent at ' + hz + ' Hz: ' + peakSpeed);
  }
});

test('a pedestrian turning to photograph a parked car resumes in the original direction with stable hips', async () => {
  const { root, pose, legSample } = await scanForWalking('plum-dress');
  const [w] = createWalkers({
    paths: [
      {
        ...path,
        station: [0, 26],
        points: [
          [0, 0, 0],
          [0.14, 0.02, 3],
          [0.45, 0.05, 7],
          [0.58, 0.08, 26],
        ],
        layer: 'sidewalk',
      },
    ],
  });
  Object.assign(w, {
    id: 3,
    personality: 3,
    gaitIndex: 1,
    start: 0.4,
    end: 25.45,
    distance: 3.5,
    direction: 1,
    heading: 0,
    phase: 0.5,
  });
  w.stride = pose.stride(1) * w.scale;
  root.scale.setScalar(w.scale);
  const parked = { id: 0, s: 8, side: 1, speed: 0, x: 2.4, y: 0.04, z: 8.8 };
  const observed = new Set();
  let lastHipY;
  for (let i = 0; i < 60 * 20; i++) {
    const t = i / 60;
    advanceWalker(w, 1 / 60, t > 5 && t < 14 ? [parked] : []);
    root.position.set(w.x, w.y, w.z);
    root.rotation.y = w.heading;
    pose(w, t);
    assert.equal(w.direction, 1);
    const legs = [legSample(0), legSample(1)];
    const y = (legs[0].hipY + legs[1].hipY) / 2;
    for (const l of legs) assert.ok(l.flex < 92, 'knee folded during ' + w.mode);
    if (lastHipY !== undefined)
      assert.ok(Math.abs(y - lastHipY) < 0.04, 'pelvis jumped during ' + w.mode);
    lastHipY = y;
    observed.add(w.mode);
  }
  assert.ok(observed.has('approach') && observed.has('photo'));
  assert.equal(w.mode, 'walk');
});

test('a parked car attracts the same spectator once and they keep moving forward when it stays there', () => {
  const w = createWalkers({ paths: [path] })[2];
  const start = w.distance,
    dir = w.direction;
  const parked = curbCars(street, [car(6.5, w.z + dir * 2)]);
  let stops = 0;
  for (let i = 0; i < 150 * 30; i++) {
    const mode = w.mode,
      previous = w.distance;
    advanceWalker(w, 1 / 30, parked);
    if (w.mode === 'photo' && mode !== 'photo') stops++;
    assert.ok((w.distance - previous) * dir >= -1e-8);
  }
  assert.equal(stops, 1);
  assert.ok((w.distance - start) * dir > 10);
});

test('a returning stroller walks an arc across a wide promenade after reaching its actual end', () => {
  const wide = { ...path, widths: [0.43, 0.43, 0.43] };
  const w = createWalkers({ paths: [wide] })[5];
  w.stroller = true;
  w.direction = 1;
  w.distance = w.end;
  w.arrival = 130;
  w.sinceTurn = 135;
  resumeWalker(w, 0.01);
  assert.equal(w.lateral, w.lane);
  const origin = [w.x, w.z],
    finalDistance = w.end;
  let peakForward = 0,
    peakTurn = 0,
    total = 0;
  for (let i = 0; i < 110; i++) {
    const heading = w.heading,
      previous = [w.x, w.z];
    advanceWalker(w, 1 / 30, []);
    peakForward = Math.max(peakForward, w.z - origin[1]);
    peakTurn = Math.max(
      peakTurn,
      Math.abs(Math.atan2(Math.sin(w.heading - heading), Math.cos(w.heading - heading))),
    );
    const travel = Math.hypot(w.x - previous[0], w.z - previous[1]);
    total += travel;
    assert.ok(travel < 0.07 && w.distance >= 0 && w.distance <= w.path.length);
    if (w.direction === -1) break;
  }
  assert.equal(w.direction, -1);
  assert.ok(peakForward > 0.28 && total > 0.9 && peakTurn < 0.065);
  assert.ok(origin[0] - w.x > 0.55 && Math.abs(w.distance - finalDistance) < 0.002);
});

test('left and right shoes use the actual upper street triangle and the promenade keeps its own level', async () => {
  const { createBundGround } = await import('../src/pedestrian-ground.js');
  const ground = createBundGround({
    vertices: [0, 0, 0, 2, 0.2, 0, 0, 0, 2, 0, 0.3, 0, 2, 0.5, 0, 0, 0.3, 2],
    triangles: [0, 1, 2, 3, 4, 5],
    flat: { 'waterfront-upper': 2.45 },
  });
  const normal = {};
  assert.ok(Math.abs(ground('sidewalk', 0.3, 0.4, 0, normal) - 0.33) < 1e-8);
  assert.ok(Math.abs(normal.gx - 0.1) < 1e-8 && normal.gz === 0);
  assert.equal(ground('waterfront-upper', 0.3, 0.4, 0), 2.45);
  assert.equal(ground('sidewalk', 2, 2, 0.56), 0.56);
});


test('promenade runners cover ground at running speed with a measured airborne phase',async()=>{
  const {root,pose,clips,legSample}=await scanForWalking('male-tee');
  const people=createWalkers({paths:[{...path,points:[[0,0,0],[0,0,800]]}]});
  const runner=people.find(w=>w.gaitIndex===3);
  assert.ok(runner.pace>=3.15&&runner.pace<=4.2);
  const start=runner.distance;
  walk(runner,1,[]);
  assert.ok(Math.abs(runner.distance-start)>3.0);
  const clip=clips[3],stride=pose.stride(3);
  assert.ok(stride>1.8&&stride<3.3);
  const flight=clip.frames.filter((_,i)=>['left','right'].every(side=>
    !clip.contact[side].some(([a,b])=>i/clip.frames.length>=a&&i/clip.frames.length<b)));
  assert.ok(flight.length>=6);
  for(let frame=0;frame<120;frame++){
    const cycles=frame/60;
    runner.phase=cycles*Math.PI*2;
    runner.motion=1;runner.direction=1;runner.tangent=runner.heading=runner.travelYaw=0;
    runner.path=undefined;runner.x=0;runner.y=0;runner.z=cycles*stride;
    root.position.set(0,0,runner.z);pose(runner,cycles*clip.duration);
    for(const side of [0,1]){
      const leg=legSample(side);
      assert.ok(Number.isFinite(leg.flex)&&leg.hipY>.58&&leg.hipY<1.16);
    }
  }
});
