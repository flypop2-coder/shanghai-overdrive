import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { LoadingManager, Raycaster, Texture, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { registerStreetWalls } from '../src/hengfu-wall-registration.js';
import registration from '../src/jingan-wall-registration.json' with {type:'json'};
import legacyCorners from '../src/hengfu-wall-registration.json' with {type:'json'};
import { Course } from '../src/course.js';
import { StreetPlan } from '../src/street-plan.js';
import { RoadBoundaries } from '../src/road-boundaries.js';

const folder = new URL('../dist/assets/routes/xintiandi-jingan/', import.meta.url);
const read = (file) => readFileSync(new URL(file, folder));
const json = (file) => JSON.parse(read(file));
const course = new Course(json('track.json'));

test('the two published district models replace disjoint sets of current mapped buildings', () => {
  const ids = new Set();
  const present = new Set(json('city.json').buildings.map((b) => b[5]));
  for (const name of course.data.cityModel.buildings) {
    const buf = read(name);
    const doc = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)));
    assert.ok(doc.images.every((img) => img.bufferView !== undefined));
    const replacements = doc.scenes[doc.scene].extras.osmReplacementIds;
    assert.ok(replacements.length >= 40);
    for (const id of replacements) {
      assert.ok(present.has(id), 'missing footprint ' + id);
      assert.ok(!ids.has(id) && !course.data.excludeBuildings.includes(id), 'overlap ' + id);
      ids.add(id);
    }
  }
  assert.ok(ids.size >= 440);
});

test('the imported road supports the full playable width continuously through tiled bends and junctions', async () => {
  const buf = read(course.data.cityModel.roads);
  const { scene } = await new GLTFLoader().parseAsync(
    buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '',
  );
  scene.updateMatrixWorld(true);
  const race = scene.children.filter((n) => /^(original-carriageway|widened-pavement)/.test(n.name));
  assert.ok(race.length >= 20);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (let s = course.pavementStart + 2; s < course.length + 118; s += 4.25) {
    const [left, right] = course.roadEdges(s);
    for (const offset of [left + 0.28, (left + right) / 2, right - 0.28]) {
      const spot = course.at(s, offset);
      ray.ray.origin.set(spot.x, spot.y + 5, spot.z);
      const hit = ray.intersectObjects(race, false)[0];
      assert.ok(hit && Math.abs(hit.point.y - spot.y) < 0.02, 'missing asphalt at ' + s + ' / ' + offset);
    }
  }
  const net = json(course.data.cityModel.roadIndex);
  assert.ok(net.alignedCenterlinePercent > 85 && net.meshAreaM2['original-carriageway'] > 30000);
});

test('photographed curb offsets survive roof overhangs on the Xintiandi course', () => {
  const survey=json('cross-sections.json');
  for (const [station,left,right] of survey.observations) {
    assert.deepEqual(course.roadEdges(station),[left,right], 'observed curb at '+station);
  }
  const bounds = new RoadBoundaries(course, [], new StreetPlan(course,json('junctions.json')));
  for (let s = 1530; s <= 1660; s += 3) {
    const cross=course.carriageway(s);
    assert.equal(cross.forward,4);
    assert.equal(cross.opposing,0);
    for(let i=0;i<cross.forward;i++) {
      const offset=course.trafficLane(s,false,i);
      const spot=course.at(s,offset);
      const car={...spot,d:s,car:{width:2.03,length:4.95},rearSlip:0,speed:12};
      bounds.resolve(car);
      assert.ok(Math.hypot(car.x-spot.x,car.z-spot.z)<.02,'curb inside Ruijin lane '+i+' at '+s);
    }
  }
});

test('Madang Road and West Nanjing Road have drivable space to their surveyed kerbs', () => {
  const plan = new StreetPlan(course, json('junctions.json'));
  const bounds = new RoadBoundaries(course, [], plan);
  for (const [station, oldWidth] of [[125, 4.2], [3675, 7.6]]) {
    const span = course.carriageway(station);
    assert.ok(span.right - span.left > oldWidth + 1.8);
    for (const offset of [span.left + 1.55, span.right - 1.55]) {
      const spot = course.at(station, offset);
      const vehicle = { ...spot, d: station, car: { width: 1.96, length: 4.55 }, rearSlip: 0, speed: 15 };
      bounds.resolve(vehicle);
      assert.ok(Math.hypot(vehicle.x - spot.x, vehicle.z - spot.z) < .02, 'stale kerb at ' + station);
    }
  }
});

test('the Madang cycle tracks and the two Changde Road diagonal crossings have independent surfaces', () => {
  const tiles = json('junctions.json').tiles;
  const tracks = tiles.flatMap((tile) => tile[5]?.setts ?? []);
  assert.ok(tracks.length >= 4);
  for (const rings of tracks)
    for (const [, , station, lane] of rings[0]) {
      const [left, right] = course.roadEdges(station);
      assert.ok(lane < left - .5 || lane > right + .5);
    }
  const recorded = json('roadside.json').objects.filter((o) => o[9]?.triangles);
  assert.equal(recorded.length, 12);
  for (const crossing of recorded) assert.ok(crossing[9].triangles.length > 4);
  const diag = recorded.filter((o) => Math.abs(o[8] - 4436.8) < 1);
  assert.equal(diag.length, 2);
  assert.notDeepEqual(diag[0][9].triangles, diag[1][9].triangles);
  const photos = read(course.data.cityModel.facades);
  const doc = JSON.parse(photos.toString('utf8', 20, 20 + photos.readUInt32LE(12)));
  assert.ok(doc.images.some((i) => i.bufferView !== undefined));
});

test('native and streamed Jing’an buildings retain complete textured shells after road clearance', async (t) => {
  const shifts = new Map();
  for (const [dx,dz,keys] of registration.groups) {
    for (const key of keys) shifts.set(key,[dx,dz]);
  }
  const manager = new LoadingManager();
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
    .register(() => ({name:'TestTexture', loadTexture:async () => new Texture()}));
  if (!globalThis.ProgressEvent) {
    globalThis.ProgressEvent = class extends Event {};
    t.after(() => { delete globalThis.ProgressEvent; });
  }
  for (const asset of registration.assets) {
    const path = new URL('../dist/'+asset,import.meta.url);
    const raw = readFileSync(path);
    const content = raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
    manager.setURLModifier(uri => uri.startsWith('data:') ? uri :
      'data:application/octet-stream;base64,'+readFileSync(new URL(uri,path)).toString('base64'));
    const {scene} = await loader.parseAsync(content,'');
    scene.updateMatrixWorld(true);
    const parts = [];
    scene.traverse(part => {
      if (!part.isMesh) return;
      const {position,uv} = part.geometry.attributes;
      parts.push({part, before:position.clone(), material:part.material, uvVersion:uv?.version});
    });
    registerStreetWalls(scene, asset+'?v=test');
    const a = new Vector3(), b = new Vector3();
    let moved=0, highest=-Infinity, lowest=Infinity;
    for (const {part,before,material,uvVersion} of parts) {
      assert.equal(part.material,material);
      assert.equal(part.geometry.attributes.uv?.version,uvVersion);
      const pos=part.geometry.attributes.position;
      for (let i=0;i<pos.count;i++) {
        a.fromBufferAttribute(before,i).applyMatrix4(part.matrixWorld);
        b.fromBufferAttribute(pos,i).applyMatrix4(part.matrixWorld);
        const key=Math.round(a.x*100)+','+Math.round(a.z*100);
        const shift=shifts.get(key);
        const target=legacyCorners[asset]?.points[key];
        if (target) a.set(target[0],a.y,target[1]);
        if (shift) {
          a.x+=shift[0];
          a.z+=shift[1];
          moved++;
          highest=Math.max(highest,a.y);
          lowest=Math.min(lowest,a.y);
        }
        assert.ok(a.distanceTo(b)<.0007,'unexpected vertex displacement in '+asset);
      }
    }
    assert.ok(moved>10 && lowest<2.7 && highest>5,'missing wall or roof registration in '+asset);
  }
});
