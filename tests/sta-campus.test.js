import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const asset = name => readFileSync(new URL('../dist/assets/streets/hengfu/' + name, import.meta.url));
const [entry] = JSON.parse(asset('sta-entries.json'));
const survey = JSON.parse(readFileSync(new URL('../tools/surveys/sta-campus.json', import.meta.url)));
const model = asset('sta-campus.glb');

test('Huashan campus supersedes both misclassified entrance towers and the individual mapped buildings', () => {
  const expected = Object.values(survey).filter(item => item.name && item.ring).map(item => item.way ?? item.sourceId);
  assert.deepEqual(new Set(entry.replaceIds), new Set(expected));
  assert.equal(entry.replaceIds.length, expected.length);
  assert.ok(entry.replaceIds.includes(497402359270062));
  assert.ok(entry.replaceIds.includes(450763370886483));
  assert.ok(entry.replaceIds.includes(1125899907553182));
  assert.deepEqual(entry.arrival.point, survey.huashanGate.road);
  assert.equal(entry.arrival.street, '华山路');
});

test('Campus model is locally decodable with the game meshopt path and the material references are self-contained', () => {
  assert.equal(model.toString('ascii', 0, 4), 'glTF');
  assert.equal(model.readUInt32LE(8), model.length);
  assert.equal(createHash('sha256').update(model).digest('hex').slice(0, 12), entry.revision);
  const doc = JSON.parse(model.subarray(20, 20 + model.readUInt32LE(12)).toString());
  assert.ok(doc.extensionsRequired.includes('EXT_meshopt_compression'));
  assert.ok(doc.images.length > 0 && doc.images.every(i => !i.uri && Number.isInteger(i.bufferView)));
  assert.ok(doc.materials.some(m => m.name === 'foyer lobby' && m.emissiveFactor.some(v => v > 0)));
  assert.ok(doc.materials.some(m => m.name === 'unlit foyer glass' && !m.emissiveFactor?.some(v => v > 0)));
  assert.ok(asset('sta-sources.json').length > 0);
});

test('Yan’an Road showroom sits under the documented dormitory and clear of the north gate driveway', () => {
  const tower = survey.shangxi;
  const matches = entry.walls.filter(wall => JSON.stringify(wall[2]) === JSON.stringify(tower.ring));
  assert.equal(matches.length, 1);
  const [base, roof] = matches[0];
  assert.equal(base, tower.podiumRoof);
  assert.equal(tower.levels, 18);
  assert.equal(tower.podiumLevels, 3);
  assert.ok(Math.abs(roof - base - (tower.levels - tower.podiumLevels) * tower.towerLevelPitch) < .01);

  const podium = entry.walls.find(wall => wall[0] === 0 && wall[1] === base && wall[2].length > 16);
  assert.ok(podium, 'The gate-side end of the showroom should curve around the west entrance.');
  const {road, drive} = survey.yananGate;
  const dx = drive[0] - road[0];
  const dz = drive[1] - road[1];
  for (const [x, z] of podium[2]) {
    const setback = ((x - road[0]) * dz - (z - road[1]) * dx) / Math.hypot(dx, dz);
    assert.ok(setback > 12);
  }
  const catalog = JSON.parse(readFileSync(new URL('../dist/assets/city-world/landmarks/catalog.json', import.meta.url)));
  const owners = catalog.entries.filter(item => item.replaceIds?.includes(tower.way));
  assert.deepEqual(owners.map(item => item.id), [entry.id]);
  assert.equal(owners[0].revision, entry.revision);
  const gltf = JSON.parse(model.subarray(20, 20 + model.readUInt32LE(12)));
  const materials = new Map(gltf.materials.map(mat => [mat.name, mat]));
  assert.equal(materials.get('tinted shopfront').alphaMode, 'BLEND');
  assert.ok(materials.get('tinted shopfront').pbrMetallicRoughness.baseColorFactor[3] < .3);
  assert.ok(materials.get('lighting diffuser').emissiveFactor.some(n => n > 0));
  for (const name of ['Verde exhibit', 'Giallo exhibit', 'Lamborghini Shanghai frontage']) {
    assert.ok(materials.has(name));
  }
});
