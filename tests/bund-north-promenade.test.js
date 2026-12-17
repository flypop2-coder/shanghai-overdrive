import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {instantiateLandmark} from '../src/landmark-model.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {addSurveyedWalls} from '../src/surveyed-buildings.js';
import {createWalkSurfaces} from '../src/walk-surfaces.js';
import {waterTest} from '../src/flight.js';

const assets = new URL('../dist/assets/', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, assets)));
const deck = read('shanghai/bund-observation-deck.json');
const catalog = read('city-world/landmarks/catalog.json').entries;
const terrace = catalog.find(entry => entry.id === deck.id);
const bridge = catalog.find(entry => entry.id === 'north-suzhou-site-4');

async function loadCollisionMesh(entry) {
  const bytes = readFileSync(new URL(entry.url.slice('assets/'.length), assets));
  const jsonSize = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20, 20 + jsonSize));
  // The deployed geometry and its glTF walk-surface tags drive this test.
  // Material images have no effect on a pedestrian contact in Node.
  doc.materials = doc.materials.map(() => ({}));
  bytes.fill(0x20, 20, 20 + jsonSize);
  bytes.write(JSON.stringify(doc), 20, jsonSize);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const {scene} = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
  return instantiateLandmark(entry, scene);
}

test('the shop roof has one footprint owner and the southern visitor centre has its own walls', () => {
  const kiosk = read('shanghai/bund-info.json');
  const id = Number(kiosk.sourceBuildingId.slice(1));
  assert.deepEqual(catalog.filter(e => e.replaceIds.includes(id)).map(e => e.id), [deck.id]);
  assert.deepEqual(catalog.filter(e => e.replaceIds.includes(deck.bridgeApproach.facilityWay)).map(e => e.id), [deck.id]);
  assert.deepEqual(terrace.walls.at(-1)[2], kiosk.replacementFootprint);
  assert.ok(terrace.walls.length >= 2);
  assert.ok(deck.timberTerrace.clearances.upperTimberY > deck.crest.mainLevel);
  assert.ok(deck.timberTerrace.shoreStationMetres[1] - deck.timberTerrace.shoreStationMetres[0] > 100);
});

test('walkers can cross the bridge joints, climb the five timber treads and return along the real mesh', async () => {
  const scene = new Scene();
  scene.userData.walkBase = 0;
  scene.userData.walls = new StreetAcoustics();
  addSurveyedWalls(scene.userData.walls, [terrace]);
  scene.add(...await Promise.all([loadCollisionMesh(bridge), loadCollisionMesh(terrace)]));
  const walk = createWalkSurfaces({scene, network:{nearby:()=>[]},
    survey:{extent:[-1100,-2250,-700,-950],wet:()=>false}});
  const routes = [
    '外白渡桥南堍经黄浦公园至外滩江堤', '黄浦公园桥头石阶', '黄浦公园至木看台的堤顶步道',
    '北京东路木看台五级踏步', '北京东路木看台斜坡', '北京东路木看台滨江通道',
  ];
  const crest = deck.walkPaths['黄浦公园至木看台的堤顶步道'];
  assert.deepEqual(deck.walkPaths['外白渡桥南堍经黄浦公园至外滩江堤'].at(-1), crest[0]);
  assert.deepEqual(crest.at(-1), deck.walkPaths['北京东路木看台五级踏步'][0]);
  for (const name of routes) {
    const route = deck.walkPaths[name];
    assert.ok(route.length > 2, name);
    for (const points of [route, [...route].reverse()]) {
      const timberLevels = new Set();
      let y = points[0][1];
      for (let i=1; i<points.length; i++) {
        const [x0,y0,z0] = points[i-1], [x1,y1,z1] = points[i];
        const count = Math.max(1, Math.ceil(Math.hypot(x1-x0,z1-z0)/.16));
        for (let j=0; j<=count; j++) {
          const t = j/count, x = x0 + (x1-x0)*t, z = z0 + (z1-z0)*t;
          const hit = walk.sample(x,z,y);
          assert.ok(hit && Math.abs(hit.y-(y0+(y1-y0)*t)) < .26, name+' at '+x.toFixed(2)+','+z.toFixed(2));
          y = hit.y;
          if (hit.surface === 'timber') timberLevels.add(Math.round(y*100));
        }
      }
      assert.ok(Math.abs(y-points.at(-1)[1]) < .025, name);
      if (name.includes('五级踏步')) assert.ok(timberLevels.size >= 5, name);
    }
  }
});

test('both lower pedestrian lanes leave the street-side planting islands clear', () => {
  const crowd = read('routes/bund-lujiazui/people/walks.json').paths;
  const islands = deck.lowerBeds.islands;
  const hasPlanting = waterTest(islands.map(({outlineXZ}) => [outlineXZ, []]));
  const longBeds = islands.filter(bed => bed.type === 'garden');
  assert.ok(longBeds.length >= 7 && longBeds.reduce((sum,b) => sum+b.centerlineMetres,0) > 200);
  for (const path of crowd.slice(0,2)) {
    assert.equal(path.points.length, path.widths.length);
    for (let i=1; i<path.points.length; i++) {
      const [x0,,z0] = path.points[i-1], [x1,,z1] = path.points[i];
      const dx = x1-x0, dz = z1-z0, length = Math.hypot(dx,dz);
      if (length < .001) continue;
      const count = Math.ceil(length/.4);
      for (let j=0; j<=count; j++) {
        const t=j/count, x=x0+dx*t, z=z0+dz*t;
        const width=path.widths[i-1]+(path.widths[i]-path.widths[i-1])*t;
        for (const offset of [-width-.18,0,width+.18]) {
          assert.ok(!hasPlanting(x-dz*offset/length,z+dx*offset/length), path.layer+' at '+x+','+z);
        }
      }
    }
  }
});

test('the three granite pylons at the park junction have one mesh and reach the documented height', () => {
  const monument = catalog.find(e => e.id === 'waterfront-huangpu-memorial');
  assert.deepEqual(monument.position, deck.memorial.position);
  assert.equal(monument.surveyIds.length, 6);
  for (const id of monument.replaceIds)
    assert.deepEqual(catalog.filter(e => e.replaceIds.includes(id)).map(e => e.id), [monument.id]);
  const bytes = readFileSync(new URL(monument.url.slice('assets/'.length),assets));
  const gltf = JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
  const extents = gltf.meshes.flatMap(mesh => mesh.primitives.map(p => gltf.accessors[p.attributes.POSITION]));
  const top = Math.max(...extents.map(extent => extent.max[1]));
  const foot = Math.min(...extents.map(extent => extent.min[1]));
  assert.ok(Math.abs(top-foot-60)<.03);
  assert.ok(gltf.materials.every(mat => !/窗|window/i.test(mat.name)));
});
