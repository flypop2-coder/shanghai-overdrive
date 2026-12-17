import assert from 'node:assert/strict';
import test from 'node:test';
import {readdirSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Scene} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {instantiateLandmark} from '../src/landmark-model.js';
import {createWalkSurfaces} from '../src/walk-surfaces.js';

const assets = new URL('../dist/assets/', import.meta.url);
const read = file => JSON.parse(readFileSync(new URL(file, assets)));
const entries = read('city-world/landmarks/catalog.json').entries;
const huangpu = entries.filter(entry => entry.kind === 'huangpu-landmark');

test('the Huangpu destinations share one owner per footprint and include every registered GLB', () => {
  const models = readdirSync(new URL('shanghai/huangpu/',assets))
    .filter(name=>name.endsWith('.glb')).map(name=>name.slice(0,-4)).sort();
  assert.deepEqual(huangpu.map(site=>site.id).sort(),models);
  const claims = huangpu.flatMap(site=>site.replaceIds);
  assert.equal(new Set(claims).size,claims.length);
  for (const site of huangpu) {
    const doc = read('shanghai/huangpu/'+site.id+'.json');
    assert.deepEqual(site.replaceIds, doc.replaceIds);
    for (const id of doc.replaceIds)
      assert.equal(entries.filter(entry => entry.replaceIds.includes(id)).length, 1);
  }
  const museum = huangpu.find(e => e.id === 'shanghai-museum-peoples-square');
  const neighbours = entries.find(e => e.id === 'yanan-central-registered--5--1');
  assert.deepEqual(neighbours.localSource.omittedIds, museum.replaceIds);
  assert.deepEqual(neighbours.replaceIds, [133465399, 165824721, 369237851, 526007301]);
  assert.ok(entries.find(e => e.id === 'yanan-east-concert-hall').replaceIds.includes(133465370));
  assert.equal(read(neighbours.url.replace(/^assets\//,'')).scenes[0].nodes.length, 1);
  assert.ok(entries.find(e => e.id === 'bund-podium').features.some(f => f.root === 3));
});

test('the Zhapu bridgehead keeps both adjacent facades and the Capitol tower above the street cornice', () => {
  const site=huangpu.find(e=>e.id==='rockbund-capitol');
  const file=readFileSync(new URL(site.url.slice(7),assets));
  const gltf=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
  const survey=read('shanghai/huangpu/rockbund-capitol.json');
  assert.equal(survey.buildings[0].levels,8);
  assert.deepEqual(site.replaceIds,[293504471,446934778]);
  const local=entries.find(e=>e.id==='north-suzhou-published--3--5');
  assert.ok(site.replaceIds.every(id=>local.localSource.omittedIds.includes(id)));
  const dimensions=gltf.meshes.flatMap(m=>m.primitives).map(p=>gltf.accessors[p.attributes.POSITION]);
  assert.ok(Math.max(...dimensions.map(a=>a.max[1]))>38);
  assert.ok(gltf.materials.some(m=>m.name.includes('光陸大樓') && m.pbrMetallicRoughness.baseColorTexture));
  assert.ok(gltf.materials.some(m=>m.name.includes('Pale honed stone on No. 1')));
});

test('the two Shashi lanes have their own walkable floor below the glazed roof', () => {
  const site = huangpu.find(e => e.id === 'bund-central-arcade');
  const bytes = readFileSync(new URL(site.url.slice(7), assets));
  const model = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  const floor = model.nodes.find(n => n.name === 'Shashi lane fan paving');
  assert.equal(floor.extras.walkSurface, 'paving');
  const primitive = model.meshes[floor.mesh].primitives[0];
  const positions = model.accessors[primitive.attributes.POSITION];
  assert.ok(Math.abs(positions.min[1] - .168) < .001 && positions.max[1] === positions.min[1]);
  const glazing = model.materials.findIndex(m => m.name === 'Vault glazing' && m.alphaMode === 'BLEND');
  const roof = model.meshes.flatMap(m => m.primitives).find(p => p.material === glazing);
  assert.ok(model.accessors[roof.attributes.POSITION].min[1] > 12);
  assert.ok(site.walls.every(wall => !wall[3].length && wall[2].length >= 4));
});

test('both the main Bund raceway and the adjoining city streets provide routable landmark stops', () => {
  const {main, graph} = loadNetwork(fileURLToPath(assets));
  main.local = graph;
  main.addLandmarkPlaces(huangpu);
  main.addLandmarkPlaces(huangpu);
  const origin = main.places.find(p => p.id === 'bund-lujiazui/start');
  for (const site of huangpu) {
    const stops = main.places.filter(p => p.id === site.id);
    assert.equal(stops.length,1,site.id);
    const stop = stops[0], road = main.road(stop.road), at = road.at(stop.s);
    assert.ok(Math.hypot(at.x-site.arrival.point[0], at.z-site.arrival.point[1])<3,site.id);
    assert.ok(road.name(stop.s).includes(site.arrival.street));
    assert.ok(main.path(origin,stop).length>10 && main.path(stop,origin).length>10);
    if (site.arrival.course) assert.equal(stop.road,site.arrival.course);
  }
});

test('pedestrians reach the Shashi crossing continuously from each of its four public streets', async () => {
  const site = huangpu.find(e => e.id === 'bund-central-arcade');
  const bytes = readFileSync(new URL(site.url.slice(7), assets));
  const size = bytes.readUInt32LE(12), doc = JSON.parse(bytes.subarray(20,20+size));
  // Keep the deployed geometry and node transforms. Omit texture decoding in Node.
  doc.materials = doc.materials.map(() => ({}));
  bytes.fill(0x20,20,20+size);
  bytes.write(JSON.stringify(doc),20,size);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const asset = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  const scene = new Scene();
  scene.userData.walkBase = -.44;
  scene.add(instantiateLandmark(site,asset.scene));
  const walk = createWalkSurfaces({scene,network:{nearby:()=>[]},
    survey:{extent:[-1400,-1700,-1100,-1400],wet:()=>false}});
  const target = [-1250.79,-1539.29];
  for (const [x,z] of [[-1193.48,-1555.78],[-1313.33,-1518.68],[-1230.02,-1470.02],[-1266.65,-1588.36]]) {
    const steps = Math.ceil(Math.hypot(target[0]-x,target[1]-z)/.22);
    let y = .05;
    for (let i=0;i<=steps;i++) {
      const t = i/steps;
      const hit = walk.sample(x+(target[0]-x)*t,z+(target[1]-z)*t,y);
      assert.ok(hit && hit.y>=0,`Lost the footway from ${x},${z} at step ${i}`);
      y = hit.y;
    }
    assert.ok(Math.abs(y-.168)<.001);
  }
});
