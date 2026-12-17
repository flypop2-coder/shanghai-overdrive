import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import catalog from '../dist/assets/bgm/catalog.json' with {type:'json'};
import { canSaveRecording, recordingKey, recordingLibrary } from '../src/bgm-files.js';
import { musicField } from '../src/bgm-acoustics.js';

const car = { x: 0, z: 0, car: { id: '812' }, road: { y: 0 } };

test('every offline release defaults to a complete bundled file and each mix has its own cache key', async () => {
  const keys = new Set();
  for (const song of catalog.filter(t => t.id !== 'zhao-zhi-chuan' && t.delivery !== 'online' && t.delivery !== 'download')) {
    const track = [song, ...(song.variants ?? [])][song.defaultEdition ?? 0];
    const bytes = await readFile(new URL('../dist/assets/bgm/'+track.file, import.meta.url));
    assert.equal(bytes.length, track.bytes, song.title);
    assert.equal(bytes.toString('ascii',4,8), 'ftyp');
    assert.ok(track.seconds >= 70 && track.source && track.edition);
    assert.ok(!keys.has(recordingKey(track)));
    keys.add(recordingKey(track));
  }
});

test('a truncated download or an HTML response cannot replace a device recording', async t => {
  const lib = recordingLibrary(() => assert.fail('invalid download was stored'));
  const track = {file:'song.m4a',bytes:32};
  const fetch = t.mock.method(globalThis,'fetch',async () => new Response('<html>sign in</html>'.padEnd(32)));
  await assert.rejects(lib.save(track), /不完整/);
  fetch.mock.mockImplementation(async () => new Response('0000ftyp0000'));
  await assert.rejects(lib.save(track), /不完整/);
  assert.equal(fetch.mock.callCount(),2);
  assert.equal(lib.saved.size,0);
});
const listener = (x, y, z, inside = 0) => ({
  position: { x, y, z },
  right: { x: 1, y: 0, z: 0 },
  musicInterior: inside,
});
test('door aperture and an open roof let cabin music through progressively; outside speakers face the opposite way', () => {
  const road = listener(-4, 1.65, 1),
    seat = listener(-0.3, 1, 0, 1);
  const closed = musicField(car, road, 0, 'cabin'),
    ajar = musicField(car, road, 0.35, 'cabin'),
    open = musicField(car, road, 1, 'cabin');
  assert.ok(closed.gain < ajar.gain && ajar.gain < open.gain);
  assert.ok(closed.cutoff < ajar.cutoff && ajar.cutoff < open.cutoff);
  const spider = musicField({ ...car, car: { id: 'p918' } }, road, 0, 'cabin');
  assert.ok(spider.gain > closed.gain * 2 && spider.cutoff > closed.cutoff * 4);
  assert.ok(musicField(car, seat, 0, 'cabin').gain > 0.98);
  assert.ok(musicField(car, seat, 0, 'outdoor').gain < musicField(car, seat, 1, 'outdoor').gain);
  assert.ok(musicField(car, road, 0, 'outdoor').gain > open.gain);
});
test('on-foot distance, elevation, stereo direction and cabin transitions affect the vehicle radio', () => {
  const left = musicField(car, listener(-5, 2, 0), 1, 'cabin'),
    right = musicField(car, listener(5, 2, 0), 1, 'cabin');
  const far = musicField(car, listener(-50, 25, 0), 1, 'cabin');
  assert.ok(left.pan > 0 && right.pan < 0 && left.gain === right.gain);
  assert.ok(far.gain < left.gain * 0.15 && far.cutoff < left.cutoff);
  const middle = musicField(car, listener(1, 1, 0, 0.5), 0, 'cabin');
  assert.ok(middle.exterior === 0.5 && middle.gain < 1 && middle.gain > 0.3);
});

test('public radio packages only attributed, licensed tracks without external downloads', () => {
  assert.ok(catalog.some(t => t.list === 'requests'));
  assert.ok(catalog.some(t => t.list === 'lounge'));
  for (const track of catalog) {
    assert.match(track.license, /^CC BY(-SA)? 4[.]0$/);
    assert.ok(track.artist && track.source && track.licenseUrl && track.changes);
    assert.ok(track.file && canSaveRecording(track));
    for (const key of ['download', 'publicAudio', 'variants']) assert.equal(track[key], undefined);
  }
});

test('a downloadable FLAC validates the entire size and signature before it is offered for local playback', async t => {
  const track = {id:'original',download:'https://example.test/song.flac',bytes:32};
  const lib = recordingLibrary(() => {});
  const fetch = t.mock.method(globalThis,'fetch',async () => new Response('fLaC'));
  await assert.rejects(lib.acquire(track),/不完整/);
  fetch.mock.mockImplementation(async () => new Response('<html>'.padEnd(32)));
  await assert.rejects(lib.acquire(track),/不完整/);
  const payload = 'fLaC'.padEnd(32,'x');
  fetch.mock.mockImplementation(async url => {
    assert.equal(url,track.download);
    return new Response(payload);
  });
  const [a,b] = await Promise.all([lib.acquire(track),lib.acquire(track)]);
  assert.equal(a.file,b.file);
  assert.equal(a.file.type,'audio/flac');
  assert.equal(await a.file.text(),payload);
  assert.equal(fetch.mock.callCount(),3);
});

test('drum arrangements share one render per request and have separate versioned offline keys', async () => {
  const score = {id:'bund-backbeat',score:'kit-v1'};
  assert.notEqual(recordingKey(score),recordingKey({...score,id:'overpass-rush'}));
  assert.notEqual(recordingKey(score),recordingKey({...score,score:'kit-v2'}));
  const recording = new Blob([new Uint8Array(64)],{type:'audio/wav'});
  let renders = 0;
  const library = recordingLibrary(() => {}, async id => {
    assert.equal(id,score.id);
    renders++;
    return recording;
  });
  const [a,b] = await Promise.all([library.acquire(score),library.acquire(score)]);
  assert.equal(renders,1);
  assert.equal(a.file,recording);
  assert.equal(a.file,b.file);
});
