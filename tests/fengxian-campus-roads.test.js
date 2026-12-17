import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, MeshLambertMaterial } from 'three';
import { fileURLToPath } from 'node:url';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';
import { addFengxianCampusCrossing } from '../src/fengxian-campus-crossing.js';

const {main,graph} = loadNetwork(fileURLToPath(new URL('../dist/assets', import.meta.url)));

test('the twin Wahong bridge decks climb over the canal and return to the adjoining road level', () => {
  for (const way of [538422859,538422860]) {
    const i = graph.data.edges.findIndex(e => graph.data.ways[e[2]][0] === way);
    const road = graph.road('local-' + i);
    assert.ok(road.length > 160);
    assert.ok(road.height(0) < .15 && road.height(road.length) < .15);
    const centre = road.point(road.length / 2);
    assert.ok(centre.y > 5);
    const onDeck = road.closest(centre.x, centre.z, 0, road.length, centre.y);
    const below = road.closest(centre.x, centre.z, 0, road.length, .05);
    assert.ok(onDeck.cost < .001 && below.cost > 20);
  }
});

test('round trips to Zhangjiang use the continuous Xinfeng and Kangxin highway decks', () => {
  main.local = graph;
  const address = (id, way, point) => ({id, name:id, center:point, arrival:{way,point}});
  main.addLandmarkPlaces([
    address('campus-west-gate', 1336754105, [18359,33359]),
    address('campus-to-zhangjiang', 1338361251, [9507.59,2174.97]),
  ]);
  const gate = main.places.find(place => place.id === 'campus-west-gate');
  const city = main.places.find(place => place.id === 'campus-to-zhangjiang');
  for (const [from,to] of [[gate,city],[city,gate]]) {
    const plan = main.path(from,to);
    assert.ok(plan.length > 33000 && plan.length < 42000);
    const names = plan.legs.map(leg => graph.road(leg.road).name(leg.from));
    for (let i=1; i<plan.legs.length; i++) {
      const previous = plan.legs[i-1], next = plan.legs[i];
      const a = graph.road(previous.road), b = graph.road(next.road);
      if (a.campusBridge || b.campusBridge)
        assert.ok(Math.abs(a.point(previous.to).y - b.point(next.from).y) < .08);
    }
    for (const road of ['瓦洪公路','团青公路','新奉公路','康新公路']) {
      assert.ok(names.includes(road), road);
    }
  }
});

test('the measured campus intersection releases its meshes without disposing the shared asphalt', () => {
  const root = new Group(), material = new MeshLambertMaterial();
  const dispose = addFengxianCampusCrossing(root, material);
  const meshes = root.children[0].children, releases = [];
  let sharedReleased = false;
  material.addEventListener('dispose', () => { sharedReleased = true; });
  assert.equal(meshes.length, 3);
  for (const mesh of meshes) {
    mesh.geometry.addEventListener('dispose', () => releases.push(mesh));
    assert.ok(mesh.geometry.boundingSphere.radius > 10);
  }
  dispose();
  assert.equal(root.children.length, 0);
  assert.equal(releases.length, 3);
  assert.equal(sharedReleased, false);
  material.dispose();
});
