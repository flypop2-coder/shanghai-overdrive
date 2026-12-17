import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BoxGeometry, Group, Mesh } from 'three';
import { StreetAcoustics } from '../src/street-acoustics.js';
import { Course } from '../src/course.js';

test('building reflections respect the actual side, distance and elevation, and unloaded tiles fall silent', () => {
  const map = new StreetAcoustics();
  const ring = [[12,-15],[24,-15],[24,15],[12,15]];
  const facade = map.add(ring, 0, 9);
  map.add([[-8,-6],[-5,-6],[-5,6],[-8,6]], 5, 14);
  assert.deepEqual(map.sample(0,2,0,0), {left:null, right:12, ceiling:null});
  assert.deepEqual(map.sample(0,7,0,0), {left:5, right:12, ceiling:null});
  assert.equal(map.sample(0,2,0,Math.PI).left, 12);
  assert.equal(map.sample(-100,2,0,0).right, null);
  map.remove(facade);
  assert.deepEqual(map.sample(0,2,0,0), {left:null, right:null, ceiling:null});
});

test('a site model can contribute a facade absent from the map footprint layer', () => {
  const map = new StreetAcoustics(), root = new Group(), hall = new Mesh(new BoxGeometry(8,12,32));
  root.position.set(50,0,80);
  hall.position.set(20,6,0);
  root.add(hall);
  for (const wall of map.addModel(root)) assert.ok(wall);
  assert.equal(map.sample(50,2,80,0).right, 16);
  assert.equal(map.sample(50,13,80,0).right, null);
  hall.geometry.dispose();
  hall.material.dispose();
});

test('the covered South Zhongshan underpass has two walls and measured headroom; its approach is open', () => {
  const track = JSON.parse(readFileSync(new URL('../dist/assets/track.json', import.meta.url)));
  const course = new Course(track), map = new StreetAcoustics();
  map.addTunnels(course, s => course.roadEdges(s), true);
  const at = (s, height) => {
    const p = course.at(s);
    return map.sample(p.x, p.y + height, p.z, p.heading);
  };
  const covered = at(3000, 1.5);
  assert.ok(Math.abs(covered.ceiling - 1.7) < .03);
  assert.ok(covered.left > 2 && covered.left < 15);
  assert.ok(covered.right > 2 && covered.right < 15);
  assert.equal(at(2560,1.5).ceiling, null);
  assert.equal(at(3000,5).ceiling, null);
  for (const [station,up,expected] of [[2560,1.5,false],[2610,1.5,true],[3000,3.4,false],[3430,1.5,true],[3470,1.5,false]]) {
    const p=course.at(station);
    assert.equal(map.insideTunnel(p.x,p.y+up,p.z),expected);
  }
  const beside=course.at(3000,32);
  assert.equal(map.insideTunnel(beside.x,beside.y+1.5,beside.z),false);
});
