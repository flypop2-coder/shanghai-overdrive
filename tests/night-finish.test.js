import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import {
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Scene,
  Texture,
  Vector3,
} from 'three';
import {
  bodyFinish,
  setProbeStation,
  streetFinish,
} from '../src/car-finish.js';
import { streetLighting } from '../src/street-lights.js';
import { asphaltMaterial } from '../src/road-surface.js';
import { readStreetRepairs } from '../src/minor-street-repairs.js';
import { waterMaterial } from '../src/river-material.js';
import { landmarkLighting } from '../src/lujiazui-landmark-materials.js';

test('the four finishes retain the model maps and pigment under independent coats', () => {
  const widths = new Set();
  for (const id of ['sf90', '812', 'jesko', 'revuelto']) {
    const source =
      id === 'jesko' ? new MeshStandardMaterial() : new MeshPhysicalMaterial();
    source.map = new Texture();
    source.normalMap = new Texture();
    source.vertexColors = true;
    source.color.setHex(0x8a281f);
    const material = bodyFinish(source, id);
    assert.ok(
      material.isMeshPhysicalMaterial && 'PHYSICAL' in material.defines,
    );
    assert.equal(material.clearcoat, 1);
    assert.ok(material.clearcoatRoughness < material.roughness);
    assert.equal(material.map, source.map);
    assert.equal(material.normalMap, source.normalMap);
    assert.equal(material.vertexColors, true);
    assert.ok(material.color.equals(source.color));
    assert.equal(source.roughness, 1);
    widths.add(material.clearcoatRoughness);
    const a = new Vector3(),
      b = new Vector3(),
      probes = { texture: new Texture(), count: 52 };
    const bind = (pair) => {
      const instance = streetFinish(material, probes, pair);
      const shader = { fragmentShader: '', uniforms: {} };
      instance.onBeforeCompile(shader);
      return shader.uniforms.streetPair.value;
    };
    setProbeStation(bind(a), 360, probes.count);
    setProbeStation(bind(b), 850, probes.count);
    assert.deepEqual(a.toArray(), [1, 2, 0.5]);
    assert.equal(b.x, 3);
    setProbeStation(b, -24, probes.count);
    assert.deepEqual(b.toArray(), [0, 1, 0]);
    setProbeStation(b, 14000, probes.count);
    assert.deepEqual(b.toArray(), [51, 51, 0]);
  }
  assert.equal(widths.size, 4);
});

test('passing and reversing past a lamp fades a fixed world-space source', () => {
  const scene = new Scene(),
    rig = streetLighting(scene);
  rig.add(0, -8, 6, 0, 0xffdfa9, 215);
  rig.add(8000, -8, 6, 0, 0xd6e8ff, 290); // Other elevation of a route crossing.
  const lights = scene.children.filter((o) => o.isPointLight);
  const snapshot = (station) => {
    rig.update(station, new Vector3(0, 0.5, station));
    return lights.filter((l) => l.intensity > 0);
  };
  assert.equal(snapshot(-39).length, 0);
  const far = snapshot(-28)[0].intensity;
  const near = snapshot(-10);
  assert.equal(near.length, 1);
  assert.equal(near[0].intensity, 215);
  assert.ok(far > 0 && far < near[0].intensity);
  assert.deepEqual(near[0].position.toArray(), [-8, 6, 0]);
  assert.equal(snapshot(28)[0].intensity, far);
  assert.equal(snapshot(39).length, 0);
  assert.equal(snapshot(-28)[0].intensity, far);
});

test('daylight leaves only covered lamps on and restores each original night material', () => {
  const scene = new Scene(), lamps = streetLighting(scene);
  lamps.add(0, 0, 6, 0, 0xffdfa9, 215);
  lamps.add(90, 0, 6, -90, 0xffdfa9, 105, true);
  const lit = (station) => {
    lamps.update(station, new Vector3(0, 0, -station));
    return scene.children.filter(l => l.visible && l.intensity > 0).map(l => l.intensity);
  };
  assert.deepEqual(lit(0), [215]);
  lamps.setNight(false);
  assert.deepEqual(lit(0), []);
  assert.deepEqual(lit(90), [105]);
  lamps.setNight(true);
  assert.deepEqual(lit(0), [215]);
  const original = new MeshStandardMaterial({emissive: 0xffd588, emissiveIntensity: 2});
  const block = new Group(), wall = new Mesh(undefined, original);
  block.add(wall);
  const adjacentBlock = block.clone();
  const lighting = landmarkLighting(block, true, false);
  lighting.setNight(false);
  const day = wall.material;
  assert.equal(day.emissiveIntensity, .13);
  assert.equal(adjacentBlock.children[0].material.emissiveIntensity, 2);
  lighting.setNight(true);
  assert.equal(wall.material, original);
  lighting.setNight(false);
  assert.equal(wall.material, day);
  lighting.dispose();
});

const repairArchive = () => readFileSync(new URL('../dist/assets/streets/minor-street-repairs.bin', import.meta.url));

test('each signed Shanghai street cell resolves to its own repair without leaking across a page boundary', () => {
  const bytes = repairArchive();
  const { index, sites, origin, columns } = readStreetRepairs(Uint8Array.from(bytes).buffer);
  const used = new Set();
  for (let offset = 12; offset < bytes.length; offset += 12) {
    const x = bytes.readInt16LE(offset), z = bytes.readInt16LE(offset + 2);
    const pageX = Math.floor(x / 8), pageZ = Math.floor(z / 8);
    const pageByte = ((pageZ - origin.y) * index.image.width + pageX - origin.x) * 2;
    const slot = index.image.data[pageByte] + 256 * index.image.data[pageByte + 1] - 1;
    assert.ok(slot >= 0);
    const atlasX = (slot % columns) * 8 + x - pageX * 8;
    const atlasZ = Math.floor(slot / columns) * 8 + z - pageZ * 8;
    const atlasByte = 4 * (atlasZ * sites.image.width + atlasX);
    assert.deepEqual(Array.from(sites.image.data.subarray(atlasByte, atlasByte + 4)),
      [...bytes.subarray(offset + 4, offset + 8)]);
    used.add(atlasByte);
  }
  assert.equal(used.size, bytes.readUInt32LE(8));
  for (let offset = 0; offset < sites.image.data.length; offset += 4) {
    assert.equal(sites.image.data[offset + 3] > 0, used.has(offset));
  }
});

test('day and night asphalt variants share georeferenced minor-street sites while expressways omit the lookup', () => {
  const texture = new Texture();
  texture.userData.repairs = readStreetRepairs(Uint8Array.from(repairArchive()).buffer);
  const material = asphaltMaterial(texture, {localRepairs: true});
  const road = asphaltMaterial(texture);
  assert.ok(material.userData.repairWays.has(40246921));
  assert.equal(road.userData.repairWays, undefined);
  const shader = (m) => {
    const s = {vertexShader: '#include <uv_vertex>', fragmentShader: '#include <map_fragment>', uniforms: {}};
    m.onBeforeCompile(s);
    return s;
  };
  assert.equal(shader(road).uniforms.streetSites, undefined);
  assert.equal(shader(material).uniforms.streetSites.value, texture.userData.repairs.sites);
  const day = material.customProgramCacheKey(), tint = material.color.getHex();
  material.userData.setNight(true);
  road.userData.setNight(true);
  assert.notEqual(material.customProgramCacheKey(), day);
  assert.notEqual(material.customProgramCacheKey(), road.customProgramCacheKey());
  assert.equal(shader(material).uniforms.streetSites.value, texture.userData.repairs.sites);
  assert.equal(shader(road).uniforms.streetSites, undefined);
  material.userData.setNight(false);
  assert.equal(material.customProgramCacheKey(), day);
  assert.equal(material.color.getHex(), tint);
  for (const night of [false, true]) assert.equal(waterMaterial(night).uniforms.night.value, Number(night));
});
