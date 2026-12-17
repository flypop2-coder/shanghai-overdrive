import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';
import test from 'node:test';
import { Course } from '../src/course.js';
import {
  StreetAtlas,
  streetAt,
  visibleKeys,
  worldAt,
  zoomAt,
} from '../src/street-atlas.js';
import { screenPoint, streetsNear } from '../src/street-map-drawing.js';

const asset = (path) =>
  JSON.parse(readFileSync(new URL('../dist/assets/' + path, import.meta.url)));
const index = asset('street-map/index.json');
for (const level of index.levels)
  level.keys = new Set(level.tiles.map(([x, z]) => x + '_' + z));
const names = asset('street-map/street-names.json').roads;
const sourceTrack = (id) =>
  id === 'bund-lujiazui' ? 'track.json' : 'routes/' + id + '/track.json';

test('all career courses and city connections have continuous street names, including at a multi-level crossing', () => {
  const originals = asset('routes/catalog.json').map(({ id }) => ({
    ...asset(sourceTrack(id)),
    id,
  }));
  const tracks = [...originals, ...asset('city-world/network.json').links];
  assert.deepEqual(
    Object.keys(names).sort(),
    tracks.map((row) => row.id).sort(),
  );
  const detail = index.levels.find((l) => l.id === 'detail');
  for (const track of tracks) {
    const rows = names[track.id];
    assert.equal(rows[0][0], 0);
    assert.ok(
      rows.every(([s, name], i) => name.trim() && (!i || s > rows[i - 1][0])),
    );
    let length = 0;
    for (const [i, [x, z]] of track.points.entries()) {
      if (i)
        length += Math.hypot(
          x - track.points[i - 1][0],
          z - track.points[i - 1][1],
        );
      assert.ok(
        detail.keys.has(
          Math.floor(x / detail.size) + '_' + Math.floor(z / detail.size),
        ),
        track.id,
      );
    }
    assert.ok(rows.at(-1)[0] <= length);
  }
  const street = new Course({
    ...asset(sourceTrack('xintiandi-jingan')),
    id: 'xintiandi-jingan',
  });
  const viaduct = new Course({
    ...asset(sourceTrack('yanan-central')),
    id: 'yanan-central',
  });
  const [x, z] = street.raw(2084.42),
    [vx, vz] = viaduct.raw(2603.72);
  assert.ok(Math.hypot(vx - x, vz - z) < 1);
  assert.equal(streetAt(names, street.id, 2084.42), '石门一路');
  assert.equal(streetAt(names, viaduct.id, 2603.72), '延安高架路');
  assert.equal(streetAt(names, street.id, 509.07), '马当路');
  assert.equal(streetAt(names, street.id, 509.08), '淮海中路');
  const tile = asset(
    'street-map/detail/' +
      Math.floor(x / 2048) +
      '_' +
      Math.floor(z / 2048) +
      '.json',
  );
  assert.ok(
    tile.r.some(([, name, layer]) => name === '延安高架路' && layer > 0),
  );
  assert.ok(
    tile.r.some(([, name, layer]) => name === '延安中路' && layer === 0),
  );
});

test('a moving pinch midpoint stays over the same Shanghai coordinate, including at minimum and maximum zoom', () => {
  const w = 760,
    h = 406,
    view = { x: -2466.5, z: 637.71, scale: 0.6 };
  for (const factor of [1.9, 0.01, 0.001, 10000]) {
    const start = [198, 253],
      end = [220, 265],
      position = worldAt(view, w, h, ...start);
    zoomAt(view, w, h, start, end, factor);
    const [x, y] = screenPoint(view, w, h, ...position);
    assert.ok(Math.abs(x - end[0]) < 1e-8 && Math.abs(y - end[1]) < 1e-8);
    assert.ok(view.scale >= 0.003 && view.scale <= 6);
  }
});

test('the viewport chooses detailed, district or overview tiles without requesting the whole Shanghai extract', () => {
  for (const [scale, level] of [
    [0.7, 'detail'],
    [0.095, 'district'],
    [0.009, 'overview'],
  ]) {
    const tiles = visibleKeys(index, { x: -0.1, z: -0.1, scale }, 600, 380);
    assert.ok(tiles.length >= 4 && tiles.length < 25);
    for (const corner of ['-1_-1', '0_-1', '-1_0', '0_0'])
      assert.ok(tiles.includes(level + '/' + corner));
    assert.ok(tiles.every((key) => key.startsWith(level + '/')));
  }
  assert.deepEqual(
    visibleKeys(index, { x: 1e6, z: 1e6, scale: 1 }, 600, 380),
    [],
  );
});

test('picking a visible street uses line geometry, ignores hidden footways and coalesces duplicate names', () => {
  const row = (name, x, rank) => ({
    name,
    rank,
    line: [
      [x, -20],
      [x, 20],
    ],
    bounds: [x, -20, x, 20],
  });
  const t = [
    {
      roads: [
        row('沿河步道', 1, 6),
        row('马当路', 32, 4),
        row('马当路', 5, 4),
        row('淡水路', 10, 4),
        row('', 0, 1),
      ],
    },
  ];
  assert.deepEqual(
    streetsNear(t, 0, 0, 12, 5).map((r) => [r.name, r.d]),
    [
      ['马当路', 25],
      ['淡水路', 100],
    ],
  );
  assert.equal(streetsNear(t, 0, 0, 12)[0].name, '沿河步道');
});

test('hosted street tiles retain their features with or without CDN decompression', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('index.json')) return Response.json({
      tileEncoding: 'gzip', bounds: [0, 0, 2000, 1000],
      levels: [{ id: 'detail', size: 1000, tiles: [[0, 0], [1, 0]] }],
    });
    if (url.endsWith('street-names.json')) return Response.json({ roads: {} });
    const tile = JSON.stringify({ w: [], r: [[4, '中山东一路', 0, [[0, 0], [12, 16]]]] });
    if (url.endsWith('detail/0_0.json.gz')) return new Response(gzipSync(tile));
    if (url.endsWith('detail/1_0.json.gz')) return new Response(tile);
    throw Error(url);
  });
  const oldPath = globalThis.Path2D;
  globalThis.Path2D = class { moveTo() {} lineTo() {} };
  t.after(() => { if (oldPath === undefined) delete globalThis.Path2D; else globalThis.Path2D = oldPath; });
  const { promise: ready, resolve } = Promise.withResolvers();
  const atlas = new StreetAtlas(() => {
    if (atlas.cache.size === 2 || atlas.failed.size) resolve();
    else if (atlas.ready) atlas.visible({ x: 1000, z: 500, scale: 1 }, 110, 100);
  });
  t.after(() => atlas.dispose());
  await ready;
  assert.equal(atlas.cache.size, 2);
  for (const tile of atlas.cache.values()) assert.equal(tile.roads[0].name, '中山东一路');
});

test('a delayed tile from a previous neighbourhood cannot replace the visible streets; failed requests can retry', async (t) => {
  const oldPath = globalThis.Path2D;
  globalThis.Path2D = class {
    moveTo() {}
    lineTo() {}
  };
  t.after(() => {
    if (oldPath === undefined) delete globalThis.Path2D;
    else globalThis.Path2D = oldPath;
  });
  const pending = new Map();
  const response = (data) => ({ ok: true, json: async () => data });
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('index.json'))
      return response({
        bounds: [-5000, -5000, 10000, 10000],
        levels: [
          {
            id: 'detail',
            size: 1000,
            tiles: [
              [0, 0],
              [2, 0],
              [3, 0],
            ],
          },
          { id: 'district', size: 8192, tiles: [[0, 0]] },
        ],
      });
    if (url.endsWith('street-names.json')) return response({ roads: {} });
    return new Promise((resolve) =>
      pending.set(url.slice('assets/street-map/'.length), resolve),
    );
  });
  const atlas = new StreetAtlas(() => {});
  t.after(() => atlas.dispose());
  await nextTurn();
  const one = (x) =>
    atlas.visible({ x: x * 1000 + 500, z: 500, scale: 1 }, 130, 110);
  assert.deepEqual(one(0), []);
  assert.deepEqual(one(2), []);
  const send = (key, name) =>
    pending.get(key)(
      response({
        w: [],
        r: [
          [
            4,
            name,
            0,
            [
              [0, 0],
              [12, 16],
            ],
          ],
        ],
      }),
    );
  send('detail/0_0.json', '旧路');
  await nextTurn();
  assert.equal(atlas.cache.size, 0);
  pending.get('detail/2_0.json')({ ok: false });
  await nextTurn();
  assert.ok(atlas.failed.has('detail/2_0'));
  atlas.retry();
  send('detail/2_0.json', '当前路');
  await nextTurn();
  assert.equal(one(2)[0].roads[0].name, '当前路');
  const zoomed = atlas.visible({ x: 2500, z: 500, scale: 0.1 }, 100, 90);
  assert.equal(zoomed[0].roads[0].name, '当前路');
  send('district/0_0.json', '区域道路');
  await nextTurn();
  assert.equal(
    atlas.visible({ x: 2500, z: 500, scale: 0.1 }, 100, 90)[0].roads[0].name,
    '区域道路',
  );
  one(3);
  atlas.dispose();
  send('detail/3_0.json', '已退出');
  await nextTurn();
  assert.equal(atlas.cache.size, 0);
});

test('neighbouring negative-address HUD tiles share a request and a failed group can be retried', async(t)=>{
  const atlas=Object.create(StreetAtlas.prototype);
  atlas.index={tileGroupSize:3};atlas.blocks=new Map();atlas.stop=new AbortController();
  const tile={w:[],r:[]};let calls=0;
  t.mock.method(globalThis,'fetch',async url=>{
    assert.ok(url.endsWith('detail/group--1_0.json.gz'));calls++;
    if(calls===1)return new Response(null,{status:503});
    return new Response(gzipSync(JSON.stringify({'-1_0':tile,'-2_0':tile})));
  });
  await assert.rejects(atlas.readTile('detail/-1_0'));
  const [a,b]=await Promise.all([atlas.readTile('detail/-1_0'),atlas.readTile('detail/-2_0')]);
  assert.deepEqual(a,tile);assert.deepEqual(b,tile);assert.equal(calls,2);
});
