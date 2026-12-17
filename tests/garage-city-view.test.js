import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { garageLandmarks, visibleFromGarage } from '../src/garage-city-view.js';
import { garageToWorld, garageToLocal } from '../src/north-bund-garage-site.js';

const {entries} = JSON.parse(readFileSync(new URL('../dist/assets/city-world/landmarks/catalog.json',import.meta.url)));

test('the mobile garage window looks out at the registered Lujiazui skyline and survey blocks', () => {
  const sites=garageLandmarks(entries,2650);
  for (const id of ['oriental-pearl','jin-mao','world-financial-center','shanghai-tower','bank-of-china']) {
    const [registered] = sites.filter(e=>e.id===id);
    assert.equal(registered,entries.find(e=>e.id===id));
    const [x,,z]=registered.position;
    assert.ok(garageToLocal(x,z)[1] < -400);
  }
  assert.ok(sites.some(e=>e.surveyIds && e.id.startsWith('waterfront-pudong')));
  assert.ok(sites.every(e=>e.id!=='bund-observation-deck'));
  const [x,z]=garageToWorld(0,120);
  assert.equal(visibleFromGarage([x-1,z-1,x+1,z+1],2650),false);
});
