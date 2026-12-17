import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { Batch } from '../src/city-geometry.js';
import { buildingNightUse } from '../src/shanghai-night-use.js';
import { homeWindow } from '../src/lujiazui-residential-windows.js';
import {
  buildingFinish,
  curtainWall,
  finishCurtainGeometry,
} from '../src/lujiazui-facades.js';
import survey from '../src/lujiazui-survey.json' with { type: 'json' };
import elevations from '../src/lujiazui-elevations.json' with { type: 'json' };

const asset = (name) =>
  readFileSync(new URL('../dist/assets/shanghai/' + name, import.meta.url));
const probes = JSON.parse(asset('pudong-reflections.json'));
const buildings = JSON.parse(asset('districts.json')).buildings;

test('surveyed finishes resolve to real facades, with secondary wings distinct from their parent', () => {
  const ids = new Set(buildings.map((b) => b.id));
  for (const [id, key] of Object.entries(survey.ids)) {
    assert.ok(ids.has(id), id);
    assert.ok(probes.buildings[id], id);
    assert.ok(survey.profiles[key], key);
  }
  const finish = (id) =>
    buildingFinish(
      buildings.find((b) => b.id === id),
      null,
      probes.buildings[id],
    );
  assert.notDeepEqual(finish('w520990200').tint, finish('w520990198').tint);
  assert.equal(finish('w520990200').probe[0], finish('w520990198').probe[0]);
  assert.ok(probes.buildings.w281583582[1] >= elevations.w524099461.h);
  assert.equal(elevations.w281583582.h, elevations.w524099461.base);
  assert.equal(elevations.w524099461.h, elevations.w524099462.h);
  assert.equal(buildingFinish({ id: 'unmapped' }, null, null), null);
});

test('curved and sloping glass keeps its glazing coordinates across survey edge splits', () => {
  const face = buildingFinish({ id: 'w423304682' }, null, probes.buildings.w423304682);
  const ring = [
    [0, 0],
    [3, 0],
    [6, 0.5],
    [6, 6],
    [0, 6],
  ];
  const batch = new Batch();
  curtainWall(batch, ring, 0, 0, 10, face, 0, null, 12);
  curtainWall(batch, ring, 1, 0, 12, face, 3);
  const mesh = batch.mesh(new T.MeshStandardMaterial());
  finishCurtainGeometry(mesh.geometry, batch);
  const attrs = mesh.geometry.attributes;
  for (const v of Object.values(attrs)) assert.equal(v.count, 12);
  assert.equal(attrs.uv.getX(2), attrs.uv.getX(11));
  assert.equal(attrs.uv.getY(2), attrs.uv.getY(11));
  assert.equal(attrs.position.getY(2), 12);
  assert.ok(Math.abs(attrs.normal.getZ(2) - attrs.normal.getZ(11)) < 1e-6);
});

test('surveyed walls carry their building use without changing the physical glazing mode', () => {
  const south = buildings.find(b => b.id === 'w164968674');
  const residence = buildings.find(b => b.id === 'w165166878');
  assert.equal(buildingNightUse(south, null, 'ribbon'), 4);
  assert.equal(buildingNightUse({ parent:south.id }, south, 'ribbon'), 4);
  assert.equal(buildingNightUse(residence, null, 'curtain'), 1);
  assert.equal(buildingNightUse({ use:'office' }, null, 'curtain'), 0);
  assert.equal(buildingNightUse({}, { use:'home' }, 'stone'), 1);
  assert.equal(buildingNightUse({ use:'civic' }, null, 'stone'), 5);
  for (const b of [south, residence, { ...residence, id:'untagged', use:'hotel' }]) {
    const finish = buildingFinish(b,null,probes.buildings[residence.id]);
    const batch = new Batch();
    curtainWall(batch,[[0,0],[8,0],[8,8],[0,8]],0,0,12,finish,0);
    for (let i=3; i<batch.layout.length; i+=4) {
      assert.equal(batch.layout[i] % 8,finish.mode);
      assert.equal(Math.floor(batch.layout[i]/8),finish.roomUse);
    }
  }
});

test('night-only household lighting recognises the shipped apartment materials and preserves One56 signage', async () => {
  const { landmarkLighting } = await import('../src/lujiazui-landmark-materials.js');
  const seen = new Set();
  for (const id of ['tomson-riviera','cofco-ocean-one','shimao-riviera-garden','poly-one56']) {
    const glb = asset('residences/' + id + '.glb');
    const gltf = JSON.parse(glb.subarray(20,20 + glb.readUInt32LE(12)));
    for (const m of gltf.materials.filter(m => m.emissiveTexture)) {
      if (!homeWindow(m.name)) {
        assert.equal(id,'poly-one56',m.name);
        continue;
      }
      seen.add(m.name);
      const tex = new T.Texture();
      const material = new T.MeshStandardMaterial({ map:tex, emissiveMap:tex });
      material.name = m.name;
      material.userData.lujiazui = m.extras?.lujiazui;
      const mesh = new T.Mesh(new T.BoxGeometry(),material);
      const lighting = landmarkLighting(mesh,true,true);
      const compile = () => {
        const shader = { ...T.ShaderLib.standard, uniforms:{} };
        mesh.material.onBeforeCompile(shader);
        return shader.fragmentShader;
      };
      const dark = compile();
      assert.ok(dark.includes('float wallLuma='));
      assert.equal(dark.includes('vec2 sampleUv='),id !== 'poly-one56');
      lighting.setNight(false);
      assert.ok(!compile().includes('float wallLuma='));
      lighting.setNight(true);
      assert.equal(compile(),dark);
      lighting.dispose(); mesh.geometry.dispose(); material.dispose(); tex.dispose();
    }
  }
  assert.equal(seen.size,9);
  assert.equal(homeWindow('One56 · 泰隆银行'),false);
});

test('mobile landmark cache versions match all seven shipped GLBs and occupy separate lighting channels', () => {
  const records = JSON.parse(asset('pudong-landmarks.json')).landmarks;
  assert.equal(records.length, 7);
  for (const model of records) {
    const bytes = asset(model.file),
      end = 20 + bytes.readUInt32LE(12);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), model.sha256);
    assert.equal(bytes.length, model.bytes);
    const gltf = JSON.parse(bytes.subarray(20, end));
    assert.ok(
      gltf.materials.some((m) => m.emissiveTexture),
      model.name,
    );
    assert.ok(
      gltf.materials
        .filter((m) => m.emissiveTexture)
        .every(
          (m) =>
            m.emissiveTexture.index !== m.pbrMetallicRoughness.baseColorTexture?.index,
        ),
      model.name,
    );
    if (model.id === 'shanghai-tower')
      assert.ok(gltf.materials.some((m) => m.alphaMode === 'BLEND'));
  }
});

test('streamed night facades stay in sync and the garage daylight clone has no show', async () => {
  const { landmarkLighting } = await import('../src/lujiazui-landmark-materials.js');
  const { advanceSkylineShow, skylineShowTime } = await import('../src/lujiazui-light-show.js');
  function compile(material) {
    const shader = {...T.ShaderLib.physical, uniforms: {}};
    material.onBeforeCompile(shader);
    return shader;
  }
  for (const [landmark, role] of [['oriental-pearl','concrete'], ['shanghai-tower','crown-media']]) {
    const glass = new T.MeshStandardMaterial();
    glass.userData.lujiazui = {landmark, role};
    const atNight = new T.Mesh(new T.BoxGeometry(),glass), inDaylight = atNight.clone();
    const night = landmarkLighting(atNight,true,true);
    const day = landmarkLighting(inDaylight,false,true);
    assert.equal(compile(atNight.material).uniforms.lujiazuiShowTime, skylineShowTime);
    assert.equal(compile(inDaylight.material).uniforms.lujiazuiShowTime, undefined);
    assert.notEqual(inDaylight.material,atNight.material);
    day.setNight(true);
    assert.equal(compile(inDaylight.material).uniforms.lujiazuiShowTime,skylineShowTime);
    night.setNight(false);
    assert.equal(compile(atNight.material).uniforms.lujiazuiShowTime,undefined);
    night.dispose(); day.dispose(); glass.dispose(); atNight.geometry.dispose();
  }
  advanceSkylineShow(78.5);
  assert.equal(skylineShowTime.value,6.5);
  advanceSkylineShow(0);
});

test('each glazed sphere and the sloped tower crown carry their own addressable media UVs', () => {
  for (const [id, roles] of [
    ['oriental-pearl', ['lower-pearl-glass','upper-pearl-glass']],
    ['shanghai-tower', ['crown-media']],
  ]) {
    const bytes = asset(id + '.glb');
    const gltf = JSON.parse(bytes.subarray(20,20 + bytes.readUInt32LE(12)));
    const artwork = new Set();
    for (const role of roles) {
      const index = gltf.materials.findIndex(m => m.extras.lujiazui.role === role);
      const mask = gltf.materials[index]?.emissiveTexture;
      assert.ok(mask, role);
      const channel = mask.extensions?.KHR_texture_transform?.texCoord ?? mask.texCoord ?? 0;
      const faces = gltf.meshes.flatMap(m => m.primitives).filter(p => p.material === index);
      assert.ok(faces.length && faces.every(p => p.attributes['TEXCOORD_' + channel] != null), role);
      artwork.add(gltf.textures[mask.index].source);
    }
    assert.equal(artwork.size, roles.length);
  }
});

test('Shanghai Tower retains its daylight coating and unlit crown after loading a night race first', async () => {
  const { landmarkLighting } = await import('../src/lujiazui-landmark-materials.js');
  for (const role of ['outer-glass','crown-media']) {
    const source = new T.MeshStandardMaterial({ transparent:true, emissiveMap:new T.Texture() });
    source.userData.lujiazui = {landmark:'shanghai-tower', role};
    const race = new T.Mesh(new T.BoxGeometry(),source), garage = race.clone();
    const racing = landmarkLighting(race,true,true);
    const parking = landmarkLighting(garage,false,true);
    const daylight = garage.material;
    assert.ok(source.color.r < daylight.color.r,role);
    assert.ok(source.roughness > daylight.roughness,role);
    if (role === 'crown-media') assert.equal(daylight.emissiveIntensity,0);
    parking.setNight(true);
    assert.equal(garage.material,race.material);
    parking.setNight(false);
    assert.equal(garage.material,daylight);
    racing.dispose(); parking.dispose(); source.emissiveMap.dispose(); source.dispose(); race.geometry.dispose();
  }
});

test('a streamed screen owns one occludable night glow through daylight toggles and disposal', async () => {
  const { landmarkLighting } = await import('../src/lujiazui-landmark-materials.js');
  const group = new T.Group(), glass = new T.MeshStandardMaterial();
  glass.userData.lujiazui = {landmark:'oriental-pearl',role:'upper-pearl-glass'};
  const facade = new T.Mesh(new T.SphereGeometry(),glass);
  group.add(facade);
  const lighting = landmarkLighting(group,false,true);
  assert.equal(group.children.length,1);
  lighting.setNight(true);
  const glow = group.children[1];
  assert.ok(glow.visible && glow.material.depthTest && !glow.material.depthWrite);
  lighting.setNight(false);
  assert.equal(glow.visible,false);
  lighting.setNight(true);
  assert.equal(group.children[1],glow);
  assert.equal(group.children.length,2);
  lighting.dispose();
  assert.deepEqual(group.children,[facade]);
  facade.geometry.dispose(); glass.dispose();
});
