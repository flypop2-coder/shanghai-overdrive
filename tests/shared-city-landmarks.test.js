import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Group } from 'three';
import { Batch } from '../src/city-geometry.js';
import { sideStreet } from '../src/route-scene.js';
import { boxDistance, replacementGroups } from '../src/city-landmarks.js';
import { connectedPlan, registeredDeckWay } from '../src/connected-junctions.js';
import { instantiateLandmark, isSurveyEntry, surveyID } from '../src/landmark-model.js';
import { spatialStream } from '../src/scene-stream.js';

const asset = (name) => JSON.parse(readFileSync(new URL('../dist/assets/' + name, import.meta.url)));
const entries = asset('city-world/landmarks/catalog.json').entries;

test('the historic waterfront and the surveyed Pudong towers reference their registered source shapes', () => {
  const buildings = new Map(asset('shanghai/districts.json').buildings.map((b) => [b.id,b]));
  const represented = new Set();
  for (const entry of entries.filter(isSurveyEntry)) {
    for (const source of entry.surveyIds ?? entry.replaceIds) {
      const id = surveyID(source);
      assert.ok(buildings.has(id), entry.id + ' / ' + id);
      assert.ok(!represented.has(id), id);
      represented.add(id);
    }
  }
  for (const id of ['w423304682', 'w164968674', 'w520990200', 'w10726438'])
    assert.ok(represented.has(id), id);
  const consulate = entries.find(e => e.id === 'rockbund-british-consulate');
  for (const id of [160152535,160152533]) {
    assert.ok(consulate.replaceIds.includes(id) && buildings.has(surveyID(id)));
    assert.ok(!represented.has(surveyID(id)));
  }
  const north = entries.find((e) => e.id === 'north-suzhou-site-2');
  assert.ok(north.replaceIds.includes(744512992));
  const flatCopies = entries.flatMap((e) => e.localSource?.omittedIds ?? []);
  assert.ok(flatCopies.includes(160152535) && flatCopies.includes(10726438));
});

test('fallbacks follow an actual mounted landmark and preserve the OSM way/relation namespace', () => {
  const g = replacementGroups([
    {id:'first',replaceIds:[32,39,'r32']}, {id:'second',replaceIds:['w39']},
  ]);
  const ordinary = {}, overlap = {};
  const unsubscribe = g.bind(g.forId('w32'), ordinary);
  g.toggle('first', 1);
  assert.equal(ordinary.visible, false);
  g.bind(g.forId(39),overlap);
  assert.equal(overlap.visible, false);
  g.toggle('second',1);
  g.toggle('first',-1);
  assert.equal(ordinary.visible, true);
  assert.equal(overlap.visible, false);
  unsubscribe();
  g.toggle('first',1);
  assert.equal(ordinary.visible,true);
  assert.equal(g.forId('r32'),g.forId(-32));
  assert.notEqual(g.forId(-39),g.forId(39));
});

test('a suspended cell settles pending readiness and discards a late download', async () => {
  const completions = [], mounts = [], closes = [];
  const stream = spatialStream(({key}) => new Promise((resolve) =>
    completions.push(() => resolve({
      mount: () => mounts.push(key), close: () => closes.push(key),
    }))), 1);
  stream.set([{key:'Bund'}]);
  await Promise.resolve();
  const old = stream.ready('Bund');
  stream.set([{key:'Suzhou'}]);
  assert.equal(await old,false);
  completions.shift()();
  await new Promise((resolve) => setImmediate(resolve));
  const current = stream.ready('Suzhou');
  completions.shift()();
  assert.equal(await current,true);
  assert.deepEqual(mounts,['Suzhou']);
  assert.deepEqual(closes,['Bund']);
  stream.close();
  assert.deepEqual(closes,['Bund','Suzhou']);
  assert.equal(await stream.ready('Suzhou'),false);
});

test('a locally connected side street opens its measured side of a T junction', () => {
  const through = {id:'through', length:100, data:{}, at:(s)=>({x:s,z:0,tx:1,tz:0}), roadEdges:()=>[-4,4]};
  const branch = {id:'local-branch', length:60, at:(s)=>({x:50,z:s}), halfWidth:()=>3};
  const network = {
    exitsAt:() => [{s:50,exits:[{road:branch.id,s:0}]}],
    road:(id) => id === branch.id ? branch : through,
    roads:new Map([[through.id,through]]),
  };
  const plan = connectedPlan(network,through);
  assert.equal(plan.openAt(50,1),true);
  assert.equal(plan.openAt(50,-1),false);
  assert.equal(plan.street(50,-1),false);
  assert.equal(plan.openAt(75,1),false);
});

test('both Bund approaches retain the registered bridge, north-bank buildings and Yan’an street blocks', () => {
  const links = asset('city-world/network.json').links;
  const approaches = links.filter(l => l.id === 'waibaidu' || l.id === 'yanan-east');
  const north = asset('routes/north-suzhou/city.json');
  const truss = entries.find(e => e.id === 'north-suzhou-site-4');
  const survey = asset('shanghai/bridges/waibaidu-bridge.json');
  assert.deepEqual(truss.replacesNative, {url:'assets/routes/north-suzhou/site.glb',roots:[4]});
  assert.equal(truss.url, 'assets/shanghai/bridges/'+survey.file);
  assert.deepEqual(truss.position, survey.position);
  const source = new Group();
  source.name = survey.name;
  const model = instantiateLandmark(truss, source);
  assert.deepEqual(model.position.toArray(), truss.position);
  assert.deepEqual(model.children.map(o => o.name), ['外白渡桥']);
  assert.equal(model.userData.walkSurface, 'paving');
  const legacyDecks = north.roads.filter(([,line,,layer,,way]) => registeredDeckWay(way, line, layer));
  assert.equal(legacyDecks.length, 15);
  for (const row of legacyDecks) {
    const solid = new Batch(), asphalt = new Batch();
    sideStreet(solid, asphalt, row);
    assert.equal(asphalt.p.length + solid.p.length, 0);
  }
  for (const id of ['north-suzhou-site-4','north-suzhou-site-2','north-suzhou-site-0',
    'north-suzhou-consulate','yanan-central-registered--3--2']) {
    const entry = entries.find(e => e.id === id);
    assert.ok(entry.waterfrontDistrict, id);
    for (const road of approaches) for (const [x,z] of road.points)
      assert.ok(boxDistance(entry.bounds,x,z) + 150 <= entry.radius, id);
  }
  const city = entries.filter(e => e.id.startsWith('waterfront-street-block-'));
  assert.ok(city.some(e => e.surveyIds.includes(-16213630))); // 上海大楼
  assert.ok(!city.some(e => e.surveyIds.includes(488961017) || e.surveyIds.includes(744512992)));
});
