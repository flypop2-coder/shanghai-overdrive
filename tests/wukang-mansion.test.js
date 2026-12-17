import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Scene } from 'three';
import { StreetAcoustics } from '../src/street-acoustics.js';
import { addSurveyedWalls } from '../src/surveyed-buildings.js';
import { createWalkSurfaces } from '../src/walk-surfaces.js';

test('the fifteen Huaihai arcade openings lead to one continuous covered walk, with solid shops and piers', () => {
  const catalog = JSON.parse(readFileSync(new URL('../dist/assets/city-world/landmarks/catalog.json', import.meta.url)));
  const entry = catalog.entries.find(row => row.id === 'hengfu-wukang-mansion');
  const scene = new Scene();
  scene.userData.walkBase = 0;
  scene.userData.walls = new StreetAcoustics();
  addSurveyedWalls(scene.userData.walls, [entry]);
  const walk = createWalkSurfaces({ scene, network: { nearby: () => [] },
    survey: { extent: [-6100,2100,-5800,2300], wet: () => false } });
  // Metre grid. The straight frontage starts at the east party wall and
  // meets the surveyed tangent of the rounded prow 60.88 m to its southwest.
  const east = [-5896.459,2189.619], corner = [-5946.141,2226.502];
  const length = Math.hypot(corner[0]-east[0],corner[1]-east[1]);
  const tx = (corner[0]-east[0])/length, tz = (corner[1]-east[1])/length;
  const at = (s, depth) => walk.sample(east[0]+tx*s+tz*depth,east[1]+tz*s-tx*depth,0);
  const pitch = 60.88/15;
  for (let i=0; i<15; i++) {
    const center = (i+.5)*pitch;
    for (const depth of [.55,0,-.54,-1.34,-1.86]) assert.ok(at(center,depth), 'arch '+i);
    assert.equal(at(center,-2.72), null, 'shop '+i);
    if (i) assert.equal(at(i*pitch,-.32), null, 'pier '+i);
  }
  for (let s=.8; s<60; s+=.4) assert.ok(at(s,-1.35), 'covered walk at '+s);
});
