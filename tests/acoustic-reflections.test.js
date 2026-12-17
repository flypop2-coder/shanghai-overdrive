import assert from 'node:assert/strict';
import test from 'node:test';
import { StreetAcoustics } from '../src/street-acoustics.js';
import { adjacentReflection, edgePath, specularPoint } from '../src/acoustic-reflections.js';
import { addBuildingWalls } from '../src/walk-surfaces.js';
import { bundParkingToWorld, bundParkingWalls } from '../src/bund-parking.js';

const at = (x,y,z) => ({x,y,z});
const rect = (x0,z0,x1,z1) => [[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-7, a+' differs from '+b);

test('a screened parked source can be heard around an exposed edge, with both legs clear', () => {
  const map = new StreetAcoustics();
  const source={...at(-4,1,-2),pedestrianDiffraction:true}, ear=at(4,1,-2);
  map.add([[0,-3],[0,10]],0,7);
  const field=map.trace(source,ear);
  assert.ok(field.occluded && field.edge);
  const hit=edgePath(field.edge,source,ear);
  close(hit.z,-3); close(hit.y,1); close(hit.length,2*Math.hypot(4,1));
  // Opposite sides of a solid block need two bends. A single corner cannot
  // be treated as visible through the volume.
  const solid=new StreetAcoustics();
  solid.add(rect(-.5,-3,.5,10),0,7);
  assert.equal(solid.trace(source,ear).edge,null);
  const above=at(4,45,-2);
  assert.equal(map.trace(source,above).occluded,false);
});

test('the shortest clear edge past overlapping screens is independent of city tile registration order', () => {
  const source={...at(0,.55,0),pedestrianDiffraction:true}, ear=at(0,1.665,10);
  const screens=[[[-.5,2],[.5,2]],[[-3,6],[3,6]]];
  for (const order of [screens,[...screens].reverse()]) {
    const map=new StreetAcoustics();
    for (const line of order) map.add(line,0,10);
    const hit=edgePath(map.trace(source,ear).edge,source,ear);
    close(hit.x,-3); close(hit.z,6);
    close(hit.length,Math.hypot(Math.hypot(3,6)+5,ear.y-source.y));
  }
});

test('reflection heads can follow touching panels while a real gap or setback breaks the path', () => {
  for (const [gap,setback,continuous] of [[0,0,true],[.03,0,false],[0,.05,false]]) {
    const map = new StreetAcoustics();
    map.add([[5,0],[5,8]],0,8);
    map.add([[5+setback,8+gap],[5+setback,16]],0,8);
    const before = at(0,2,7.4), after = at(0,2,8.6);
    const first = map.trace(before,before).reflections[0];
    const next = map.trace(after,after).reflections[0];
    assert.notEqual(first.id,next.id);
    assert.equal(adjacentReflection(first,next),continuous);
  }
});

test('a front facade, a wall at 45 degrees, and their finite lengths return the true 3D image paths', () => {
  const map = new StreetAcoustics();
  map.add([[-8,-12],[8,-12]],0,20);
  const {occluded, reflections:[front]} = map.trace(at(0,2,-3),at(0,2,0));
  assert.equal(occluded,false);
  assert.equal(front.kind,'facade');
  close(front.z,-12); close(front.length,21);
  assert.equal(map.trace(at(30,2,0),at(30,2,0)).reflections.length,0);
  const angled = new StreetAcoustics(), wall = angled.add([[-10,-10],[10,10]],0,8);
  const s = at(7,3,1), e = at(3,1,-3);
  const [ray] = angled.trace(s,e).reflections;
  close(ray.x,2); close(ray.y,2); close(ray.z,2); close(ray.length,Math.sqrt(108));
  close(Math.hypot(ray.nx,ray.ny,ray.nz),1);
  assert.equal(angled.trace(s,e).reflections[0].id,ray.id);
  angled.remove(wall);
  assert.equal(specularPoint(s,e,ray.facet),null);
  assert.deepEqual(angled.trace(s,e),{occluded:false,reflections:[]});
});

test('a facade reflects only at its actual height, including when the ear is above its top', () => {
  const map = new StreetAcoustics();
  map.add([[6,-8],[6,8]],0,6);
  assert.deepEqual(map.trace(at(0,18,0),at(0,2,0)).reflections,[]);
  const [ray] = map.trace(at(0,2,0),at(0,8,0)).reflections;
  close(ray.y,5); close(ray.x,6);
  assert.equal(specularPoint(at(0,18,0),at(0,2,0),ray.facet),null);
});

test('finite walls block the direct ray and either leg of a reflection at their intersection height', () => {
  const map = new StreetAcoustics();
  map.add([[-8,-12],[8,-12]],0,10);
  const s = at(4,2,0), e = at(0,2,0);
  const [front] = map.trace(s,e).reflections;
  for (const x of [1,3]) {
    const blocker = map.add([[x-.3,-6],[x+.3,-6]],0,4);
    const trace = map.trace(s,e);
    assert.equal(trace.occluded,false);
    assert.ok(!trace.reflections.some(hit => hit.id === front.id));
    map.remove(blocker);
  }
  map.add([[2,-1],[2,1]],0,4);
  assert.equal(map.trace(s,e).occluded,true);
  assert.equal(map.trace({...s,y:8},{...e,y:8}).occluded,false);
});

test('roofs, their undersides and courtyards have finite coverage and respect streamed geometry', () => {
  const map = new StreetAcoustics(), mounted = [];
  addBuildingWalls(map,rect(1,-5,9,5),[rect(4,-1,6,1)],3,6,mounted);
  const r = map.trace(at(0,10,2),at(10,10,2)).reflections.find(h => h.kind === 'roof');
  close(r.x,5); close(r.y,6); close(r.z,2); close(r.ny,1);
  const c = map.trace(at(0,1,2),at(10,1,2)).reflections.find(h => h.kind === 'ceiling');
  close(c.y,3);
  assert.ok(!map.trace(at(0,10,0),at(10,10,0)).reflections.some(h => h.kind === 'roof'));
  assert.equal(map.trace(at(5,1,2),at(5,12,2)).occluded,true);
  assert.equal(map.trace(at(5,1,0),at(5,12,0)).occluded,false);
  for (const wall of mounted) map.remove(wall);
  assert.deepEqual(map.trace(at(5,1,2),at(5,12,2)),{occluded:false,reflections:[]});
});

test('graded tunnel ceiling returns a sloped image; portals are acoustically open', () => {
  const map = new StreetAcoustics();
  map.add([[-5,0],[-5,16],[5,16],[5,0]],5,11.6,
    {x:0,z:0,y:5,dx:0,dz:16,dy:1.6,clearance:5});
  const ear = at(0,7.3,8);
  const {reflections} = map.trace(ear,ear);
  assert.equal(reflections.length,3);
  const top = reflections.find(hit => hit.kind === 'ceiling');
  close(top.length,7/Math.sqrt(1.01)); close(top.y,10+.1*top.z);
  close(top.ny,-1/Math.sqrt(1.01));
  assert.equal(map.trace(at(0,6,4),at(0,6,-6)).occluded,false);
  assert.equal(map.trace(ear,at(0,12,8)).occluded,true);
});

test('the mirrored ear queries the earlier emission and coplanar survey duplicates return a single echo', () => {
  const map = new StreetAcoustics(), e = at(0,2,0);
  for (let i=0; i<2; i++) map.add([[6,-8],[6,8]],0,8);
  const s = {...at(0,2,2), atImageEar(x,y,z) { close(x,12); close(y,2); close(z,0); return at(2,2,2); }};
  const {reflections} = map.trace(s,e);
  assert.equal(reflections.length,1);
  const [hit] = reflections;
  close(hit.x,6); close(hit.z,1.2); close(hit.length,Math.sqrt(104));
  assert.equal(hit.emitter.x,2);
});


test('the modeled Bund parking soffit returns a measured overhead bounce only under the promenade', () => {
  const map = new StreetAcoustics();
  for (const [base,top,ring,holes] of bundParkingWalls) addBuildingWalls(map,ring,holes,base,top);
  const sample = (u,v) => {
    const [x,z] = bundParkingToWorld(u,v), ear = at(x,2.2,z);
    return map.trace(ear,ear).reflections.find(h => h.kind === 'ceiling');
  };
  const overhead = sample(7,0);
  close(overhead.y,3.69); close(overhead.length,2*(3.69-2.2));
  assert.equal(sample(-4,-22),undefined);
});

test('streaming between two maps cannot identify a different wall or diffracting edge as the old one', () => {
  const first = new StreetAcoustics(), second = new StreetAcoustics();
  first.add([[0,-3],[0,10]],0,7);
  second.add([[1,-3],[1,10]],0,7);
  const source={...at(-4,1,-2),pedestrianDiffraction:true};
  const a=first.trace(source,source).reflections[0], b=second.trace(source,source).reflections[0];
  assert.notEqual(a.id,b.id);
  assert.equal(adjacentReflection(a,b),false);
  assert.notEqual(first.trace(source,at(4,1,-2)).edge.id,second.trace(source,at(4,1,-2)).edge.id);
});
