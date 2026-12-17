import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Mesh, Group, MeshStandardMaterial } from 'three';
import { landmarkLighting } from '../src/lujiazui-landmark-materials.js';
import { fileURLToPath } from 'node:url';
import { junctionApproaches, registeredDeckWay } from '../src/connected-junctions.js';
import { CityDriveCourse } from '../src/city-network.js';
import { streetAt } from '../src/street-atlas.js';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';

const assets = new URL('../dist/assets/', import.meta.url);
const json = file => JSON.parse(readFileSync(new URL(file, assets)));
const specs = json('shanghai/bridges/bridges.json').bridges;
const catalog = json('city-world/landmarks/catalog.json').entries;
const streets = json('street-map/street-names.json').roads;
const { main: city, graph } = loadNetwork(fileURLToPath(assets));
city.local = graph;

test('each crossing has one registered model and a map destination on its own driving surface', () => {
  for (const spec of specs) {
    const matches = catalog.filter(e => e.geoId === spec.geoId);
    assert.equal(matches.length, 1, spec.name);
    const [entry] = matches;
    const data = readFileSync(new URL(entry.url.slice('assets/'.length), assets));
    assert.equal(entry.revision, createHash('sha256').update(data).digest('hex').slice(0,12));
    const gltf = JSON.parse(data.subarray(20, 20+data.readUInt32LE(12)));
    assert.ok(gltf.materials.some(m => m.emissiveFactor?.some(x => x > 0)), spec.name);
    assert.equal(entry.url, 'assets/shanghai/bridges/'+spec.file);
    assert.equal(entry.role,'bridge');
    city.addLandmarkPlaces([entry]);
    const place = city.places.find(p => p.id === entry.id);
    const road = city.roads.get(spec.id);
    assert.equal(place?.road, road.id);
    const [north,south] = road.data.bridgeSpan;
    assert.ok(north < place.s && place.s < south);
    assert.equal(streetAt(streets, road.id, place.s), spec.name);
    const p = road.point(place.s);
    assert.ok(Math.hypot(p.x-entry.center[0],p.z-entry.center[1]) < 5);
    for (const way of [...spec.roadIds,...spec.sidewalkIds])
      assert.equal(registeredDeckWay(way, [], 1),way);
  }
});

test('a northbound Zhapu itinerary returns via a legal crossing', () => {
  const road = 'zhapu-road-bridge';
  const [start, end] = city.road(road).data.bridgeSpan;
  const north = {road, s:start+8}, south = {road, s:end-8};
  const forward = city.path(north, south), reverse = city.path(south, north);
  assert.equal(forward.legs.length, 1);
  assert.equal(forward.legs[0].road, road);
  assert.ok(Math.abs(forward.length - (south.s - north.s)) < .02);
  assert.ok(reverse.length > forward.length);
  assert.ok(reverse.legs.some(l => l.road !== road));
  for (const l of reverse.legs.filter(l => l.road === road)) assert.ok(l.to >= l.from);
});

test('both waterfront race scenes draw the complete connected bridge roads, with no overlapping sectors', () => {
  for (const id of ['bund-lujiazui','north-suzhou']) {
    const approaches = junctionApproaches(city, city.road(id));
    for (const spec of specs) {
      const road = city.road(spec.id);
      const ranges = approaches.filter(a => a.road === road);
      assert.equal(ranges.length,1, id+'/'+spec.id);
      assert.equal(ranges[0].from,0);
      assert.equal(ranges[0].to,road.length);
      const [a,b] = road.data.bridgeSpan;
      const edges = road.roadEdges((a+b)/2);
      assert.ok(Math.abs(edges[1]-edges[0]-spec.carriagewayWidth)<.25, spec.name);
    }
  }
});

test('the northbound lane at East Beijing Road climbs Henan Bridge and stays above the two riverside roads', () => {
  const bridge=city.road('henan-road-bridge');
  // These are the east carriageway's signalised intersections. The service
  // road splits from the ramp just north of the southern stop line.
  function arm(way, node) {
    const n=graph.data.nodes.findIndex(row => row[2]===node);
    const i=graph.incident[n].find(i => graph.data.ways[graph.data.edges[i][2]][0]===way);
    assert.notEqual(i,undefined);
    const road=graph.road('local-'+i);
    return {road, s:graph.data.edges[i][0]===n ? 0 : road.length};
  }
  const north=arm(48985076,621541448);
  for (const south of [arm(449718778,599408887), arm(1064398286,599408887)]) {
    const start = south.s ? south.s-15 : 15;
    const dest = north.s ? north.s-15 : 15;
    const plan = city.path({road:south.road.id,s:start},{road:north.road.id,s:dest});
    assert.ok(plan.legs.some(l => l.road===bridge.id && l.from>bridge.length-12 && l.to<12));
    const drive = new CityDriveCourse(city,{road:south.road.id,s:start},null);
    for (let i=0;i<=15;i++) {
      const s=start+(south.s-start)*i/15;
      const p=south.road.at(s,south.road.trafficLane(s,start>south.s) ?? 0);
      drive.project(p.x,p.z,drive.location.s);
    }
    for (let s=bridge.length-1;s>=0;s-=.75) {
      const p=bridge.at(s,bridge.trafficLane(s,true));
      const road=drive.project(p.x,p.z,drive.location.s);
      if (s>10 && s<bridge.length-13) {
        assert.equal(drive.active.id,bridge.id,'northbound ramp at '+s);
        assert.ok(Math.abs(road.y-p.y)<.11);
      }
    }
  }
  for (const [lower,s] of [[city.road('north-suzhou'),829.75],[graph.road('local-802'),7.25]]) {
    const drive=new CityDriveCourse(city,{road:lower.id,s:Math.max(0,s-7)},null);
    for(let d=Math.max(0,s-7);d<Math.min(s+7,lower.length);d+=.5) {
      const p=lower.point(d);
      drive.project(p.x,p.z,drive.location.s);
      assert.equal(drive.active.id,lower.id);
      assert.ok(p.y<.5);
    }
  }
});


test('river-bridge shows use the actual marked surfaces at night and preserve independent lamps and daylight', t => {
  for (const [file, program] of [['waibaidu-bridge','garden-steel'],['zhapu-road-bridge','zhapu-soffit']]) {
    const buffer=readFileSync(new URL('shanghai/bridges/'+file+'.glb',assets));
    const doc=JSON.parse(buffer.subarray(20,20+buffer.readUInt32LE(12)));
    const source=doc.materials.find(m=>m.extras?.suzhouFloodlight===program);
    assert.ok(source?.emissiveFactor.some(v=>v>0));
    const mat=new MeshStandardMaterial();
    mat.emissive.fromArray(source.emissiveFactor);
    mat.userData={...source.extras};
    const roadLamp=new MeshStandardMaterial({emissive:0xffe4b3});
    const structure=new Mesh(undefined,mat),fixture=new Mesh(undefined,roadLamp);
    const group=new Group();group.add(structure,fixture);
    const lighting=landmarkLighting(group,true,false);
    const clock=t.mock.method(performance,'now',()=>0);
    structure.material.onBeforeRender();
    const first=structure.material.emissive.clone();
    clock.mock.mockImplementation(()=>16000);
    structure.material.onBeforeRender();
    assert.notEqual(structure.material.emissive.getHex(),first.getHex());
    assert.equal(fixture.material,roadLamp);
    lighting.setNight(false);
    assert.equal(structure.material.emissiveIntensity,0);
    assert.deepEqual(mat.emissive.toArray(),source.emissiveFactor);
    clock.mock.restore();lighting.dispose();
  }
});
