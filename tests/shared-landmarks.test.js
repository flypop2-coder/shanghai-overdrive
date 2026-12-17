import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const dist = new URL('../dist/', import.meta.url);
const asset = (path) => JSON.parse(readFileSync(new URL('assets/' + path, dist)));
const catalog = asset('city-world/landmarks/catalog.json').entries;
const entries = new Map(catalog.map((e) => [e.id, e]));
const buildings = asset('shanghai/districts.json').buildings;
const signed = (key) => Number(key.slice(1)) * (key[0] === 'r' ? -1 : 1);
const owners = new Map();
for (const e of catalog) {
  for (const id of e.replaceIds) {
    assert.ok(Number.isSafeInteger(id) && id !== 0 && !owners.has(id), e.id + '/' + id);
    owners.set(id, e);
  }
}

function model(path, supplied) {
  const url = new URL(path, dist);
  const raw = supplied ?? readFileSync(url);
  const glb = path.endsWith('.glb');
  const size = glb ? raw.readUInt32LE(12) : 0;
  const doc = JSON.parse(glb ? raw.subarray(20, 20 + size) : raw);
  const buffers = doc.buffers.map((b) => {
    if (!b.uri) return raw.subarray(28 + size);
    if (b.uri.startsWith('data:')) return Buffer.from(b.uri.split(',')[1], 'base64');
    return readFileSync(new URL(b.uri, url));
  });
  const bytes = (index) => {
    const v = doc.bufferViews[index], start = v.byteOffset ?? 0;
    return buffers[v.buffer].subarray(start, start + v.byteLength);
  };
  function rows(index) {
    const a = doc.accessors[index];
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type] *
      { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
    const stride = doc.bufferViews[a.bufferView].byteStride ?? size;
    const data = bytes(a.bufferView);
    return Array.from({ length: a.count }, (_, n) => {
      const pos = (a.byteOffset ?? 0) + n * stride;
      return data.subarray(pos, pos + size);
    });
  }
  return { doc, bytes, rows };
}

// Hash the ordered rendered corners with every attribute, material and actual
// image. A change to packing offsets or unused vertices should not affect this.
function renderedDigest(m) {
  const hash = createHash('sha256');
  const d = m.doc;
  hash.update(JSON.stringify([d.nodes, d.scenes, d.materials, d.textures, d.samplers]));
  for (const item of d.meshes) for (const p of item.primitives) {
    const keys = Object.keys(p.attributes).sort();
    hash.update(JSON.stringify([p.material, keys]));
    const data = keys.map((k) => m.rows(p.attributes[k]));
    for (const row of m.rows(p.indices)) {
      const i = row.readUIntLE(0, row.length);
      for (const attribute of data) hash.update(attribute[i]);
    }
  }
  for (const im of d.images) hash.update(m.bytes(im.bufferView));
  return hash.digest('hex');
}

test('the original landmark meshes and every drawable Lujiazui facade have one city owner', () => {
  const landmarks = asset('shanghai/pudong-landmarks.json').landmarks;
  assert.equal(landmarks.length, 7);
  for (const l of landmarks) {
    const e = entries.get(l.id);
    assert.equal(e.url, 'assets/shanghai/' + l.file);
    assert.equal(e.geoId, 'osm/' + l.osmid);
    assert.equal(catalog.filter((entry) => entry.url === e.url).length, 1);
    assert.equal(e.finish, 'pudong');
  }
  const reflections = asset('shanghai/pudong-reflections.json').buildings;
  const byId = new Map(buildings.map((b) => [b.id, b]));
  for (const id of Object.keys(reflections)) {
    const record = byId.get(id);
    if (record.covered && !record.front) continue;
    const e = owners.get(signed(id));
    assert.ok(e?.finish === 'pudong' || e?.kind === 'pudong-residence' || e?.surveyIds?.includes(signed(id)), id);
  }
  const extra = catalog.filter((e) => e.id.startsWith('waterfront-pudong-survey-'));
  const rebuilt = catalog.filter(e => e.kind === 'pudong-residence')
    .flatMap(e => e.replaceIds).filter(id => reflections[id < 0 ? 'r'+(-id) : 'w'+id]);
  assert.equal(new Set([...extra.flatMap(e => e.surveyIds), ...rebuilt]).size, 914);
  for (const e of catalog.filter((e) => e.runtime === 'shanghai-waterfront')) {
    assert.ok(!e.url && e.surveyIds.length && e.bounds.length === 4 && e.radius > 0, e.id);
  }
  assert.equal(catalog.filter((e) => e.id.startsWith('waterfront-huangpu-roofs-'))
    .flatMap((e) => e.surveyIds).length, 37);
  const memorial = entries.get('waterfront-huangpu-memorial');
  assert.equal(memorial.geoId, 'osm/way/47007059');
  assert.equal(memorial.surveyIds.length, 6);
  assert.equal(memorial.replaceIds.length, 9);
  for (const old of ['bund.glb', 'pudong--1--2.glb', 'pudong-0--2.glb', 'pudong-0--3.glb',
    'pudong-1--1.glb', 'pudong-1--2.glb', 'pudong-1--3.glb']) {
    assert.ok(!existsSync(new URL('assets/city-world/landmarks/' + old, dist)), old);
  }
});

test('the Bund, Shanghai Bank, IFC and seven landmark models reach the entire North Suzhou Road', () => {
  const track = asset('routes/north-suzhou/track.json');
  assert.equal(track.endLabel, '西藏路桥北堍');
  const skyline = catalog.filter((e) => e.finish === 'pudong' || e.id === 'waterfront-bund' ||
    (e.id.startsWith('waterfront-pudong-') && !e.id.includes('survey-')));
  assert.equal(skyline.length, 14);
  for (const id of [166602811, 423304682, 164968674]) assert.ok(skyline.includes(owners.get(id)));
  for (const e of skyline) {
    const [left, top, right, bottom] = e.bounds;
    for (const [x, z] of track.points) {
      const distance = Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - z, 0, z - bottom));
      assert.ok(distance + 250 <= e.radius, e.id);
    }
  }
  for (const e of catalog.filter((e) => e.id.startsWith('waterfront-pudong-survey-'))) {
    assert.ok(e.radius <= 1350, e.id);
  }
});

test('north-bank buildings, bridges and Bund podium details keep their separate geographic identities', () => {
  const original = asset('shanghai/bund-podium.json');
  const podium = entries.get('bund-podium');
  const d = model(podium.url).doc;
  assert.equal(podium.features.length, 12);
  assert.equal(new Set(podium.features.map((v) => v.geoId)).size, 12);
  for (const f of podium.features) {
    assert.equal(f.name, original.features[f.root].name);
    assert.equal(d.nodes[d.scenes[d.scene].nodes[f.root]].name, f.name);
  }
  assert.deepEqual(podium.replaceIds, []);
  assert.equal(podium.features[11].geoId, 'osm/node/476071294');
  const bundles = buildings.filter((b) => b.bund);
  assert.equal(bundles.length, 24);
  const streetModels = new Map([[1196704498, 'bund-chartered-bank'], [177998982, 'bund-palace-hotel'],
    [160152535, 'rockbund-british-consulate']]);
  for (const b of bundles) {
    const id = signed(b.id);
    assert.equal(owners.get(id).id, streetModels.get(id) ?? 'waterfront-bund');
  }
  assert.deepEqual(owners.get(488961017).replaceIds, [488961017, 744512992]);
  assert.deepEqual(owners.get(520214798).replaceIds, [520214798, 1557232624]);
  const ids = [11629370, 15676167, 488961017, 73897418, 815631996, 815631994, 815631991];
  ids.forEach((id, i) => {
    const e = entries.get('north-suzhou-site-' + i);
    assert.equal(e.geoId, 'osm/way/' + id);
    assert.deepEqual(e.replacesNative?.roots ?? e.roots, [i]);
  });
  const chamber = entries.get('north-suzhou-frontages');
  assert.equal(chamber.geoId, 'osm/way/495678280');
  assert.deepEqual(entries.get('north-suzhou-quay-edge').replaceIds, []);
  const local = entries.get('north-suzhou-published--3--5');
  const street = asset('routes/north-suzhou/published-buildings.json').shapes;
  const originalIds = street.filter((v) => v.cell.join() === local.localSource.cell.join()).map((v) => v.id);
  assert.deepEqual(local.localSource.omittedIds, [160152535,160152533,293504471,446934778]);
  const crop = model(local.url).doc;
  assert.deepEqual(crop.nodes[0].extras.osmIds, local.replaceIds);
  assert.equal(crop.accessors[crop.meshes[0].primitives[0].indices].count / 3, 714 - 37 - 28 - 37 - 29);
  assert.deepEqual(originalIds.sort((a, b) => a - b), [...local.replaceIds, ...local.localSource.omittedIds].sort((a, b) => a - b));
});

test('the fallback promenade leaves precisely the measured cutout for the Bund visitor centre', () => {
  const kiosk = asset('shanghai/bund-info.json');
  const residual = asset('city-world/tiles/-1_-2.json').b.filter((b) => b[5] === signed(kiosk.sourceBuildingId));
  assert.equal(residual.length, 1);
  const vertices = (ring) => ring.map((p) => p.map((n) => Math.round(n * 10)).join()).sort();
  assert.deepEqual(vertices(residual[0][1]), vertices(kiosk.retainedPoly[0][0]));
  assert.equal(residual[0][0], kiosk.retainedRoofHeight);
  assert.equal(buildings.find(b => b.id === kiosk.sourceBuildingId).h, kiosk.retainedRoofHeight);
  const area = (ring) => Math.abs(ring.reduce((sum, [x,z], i) => {
    const [u,v] = ring[(i + 1) % ring.length];
    return sum + x * v - z * u;
  }, 0)) / 2;
  const old = buildings.find((b) => b.id === kiosk.sourceBuildingId).poly[0][0];
  assert.ok(Math.abs(area(old) - area(residual[0][1]) - 158) < 1);
  assert.equal(entries.get('bund-info').geoId, 'osm/node/4451279453');
});

test('the Bund Center crown replaces only the ten flat tower faces; all neighbouring buildings keep their material groups', () => {
  const e = entries.get('yanan-central-registered--3--2');
  assert.deepEqual(e.localSource.omittedIds, [10726438]);
  const tower = owners.get(10726438);
  assert.equal(tower.geoId, 'osm/way/10726438');
  assert.deepEqual(tower.surveyIds, [10726438]);
  const source = model('assets/routes/yanan-central/authored-buildings.glb');
  const view = model(e.url);
  const n = source.doc.nodes.find((n) => n.extras.streamCell.join() === e.localSource.cell.join());
  const input = source.doc.meshes[n.mesh].primitives;
  const result = view.doc.meshes[0].primitives;
  assert.equal(input.length, result.length);
  const removed = [];
  for (const [i,p] of input.entries()) {
    const output = result[i];
    for (const [key, index] of Object.entries(p.attributes)) {
      const before = source.rows(index);
      const after = view.rows(output.attributes[key]);
      assert.ok(Buffer.concat(before).equals(Buffer.concat(after)), key);
    }
    const xyz = source.rows(p.attributes.POSITION);
    const faces = (m, primitive) => {
      const ids = m.rows(primitive.indices).map((v) => v.readUIntLE(0, v.length));
      return Array.from({length: ids.length / 3}, (_, k) => ids.slice(k * 3, k * 3 + 3));
    };
    const before = faces(source, p), after = faces(view, output);
    let j = 0;
    for (const f of before) {
      if (j < after.length && f.join() === after[j].join()) j++;
      else removed.push(f.map((id) => [0, 1, 2].map((axis) => xyz[id].readFloatLE(4 * axis) + n.translation[axis])));
    }
    assert.equal(j, after.length);
  }
  assert.equal(removed.length, 10);
  assert.equal(removed.filter((face) => face.every((v) => Math.abs(v[1] - 198.9) < 0.01)).length, 2);
  const [left, top, right, bottom] = tower.bounds;
  for (const face of removed) for (const [x, y, z] of face) {
    assert.ok(x >= left - 3 && x <= right + 3 && z >= top - 3 && z <= bottom + 3);
    assert.ok(Math.min(Math.abs(y), Math.abs(y - 198.9)) < 0.01);
  }
});

const originalCrops = {
  // Captured from the independent route meshes before replacing their buffers.
  // Original cell, excluding only the consulate and residence footprints.
  'published-north-suzhou.glb': '9d2693c422fb0f89049eff6ff1d7b114aad7f88615db868fd382bc84793fd554',
  'published-xintiandi-jingan.glb': 'b4ad95ab9ada133db4d8dd9a5e809b5db213206389bbb93be4c9edf60820b8ca',
  'published-yanan-central.glb': 'e6d18a02d67d6e24bca87da25ff58da5140a6fe536cbe86f15bded82250b70b4',
  'published-yuyuan-changle-huashan.glb': '932530886374907fa97bf3e597ebb950ae417a9d73c53de3fd49b9158d6a260d',
  'registered-xintiandi-jingan.glb': 'f89b10e6158fd651991df7808635e1fe14257a7f336010db94eb7f0b2b09983c',
  'registered-yanan-central.glb': '86b15205b18ab89cfdd42c9601f84e44050c9e30888f00f07e0d68658ebcffe6',
  'registered-yuyuan-changle-huashan.glb': '8252d6f75baca60ed199d39f42d8c795b4a9df43ec83507b81985419ea1fbc7a',
};

test('the shared street blocks preserve every rendered triangle and original image with one copy of their buffers', () => {
  assert.equal(Object.keys(originalCrops).length, 7);
  for (const [name, hash] of Object.entries(originalCrops)) {
    const crop = model('assets/city-world/landmarks/' + name);
    const d = crop.doc;
    assert.equal(d.buffers.length, 2);
    assert.ok(d.buffers[1].uri.startsWith('../../routes/'), name);
    assert.ok(d.buffers[0].byteLength < 4500, name);
    for (const m of d.meshes) for (const p of m.primitives) {
      for (const ref of Object.values(p.attributes)) assert.equal(d.bufferViews[d.accessors[ref].bufferView].buffer, 1);
    }
    for (const im of d.images) assert.equal(d.bufferViews[im.bufferView].buffer, 1);
    assert.equal(renderedDigest(crop), hash, name);
  }
});
