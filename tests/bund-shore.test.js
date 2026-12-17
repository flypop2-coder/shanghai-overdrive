import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleBundShore, bundDeckLimits, bundDeckSection} from '../src/bund-shore.js';

test('river ambience follows both mapped banks and does not follow a water-tile seam', () => {
  const bund = sampleBundShore({x:-926,z:-1643});
  const suzhou = sampleBundShore({x:-1108,z:-2237});
  assert.ok(bund.distance < 3 && bund.width > 350 && bund.river === 'huangpu');
  assert.ok(suzhou.distance < 1 && suzhou.width < 100 && suzhou.river === 'suzhou');
  assert.ok(Math.abs(Math.hypot(bund.tx,bund.tz)-1) < 1e-8);
  const left = sampleBundShore({x:-530,z:-1024.01});
  const right = sampleBundShore({x:-530,z:-1023.99});
  assert.ok(left.distance > 160 && Math.abs(left.distance-right.distance)<.021);
  assert.equal(sampleBundShore({x:-2413,z:-359}),null);
  assert.equal(sampleBundShore({x:33000,z:12000}),null);
});

test('walkers and their feet follow the raised crest and descend beyond the garage', async () => {
  const {createBundGround} = await import('../src/pedestrian-ground.js');
  const ground = createBundGround({vertices:[],triangles:[],flat:{'waterfront-upper':2.45,'waterfront-lower':.53}});
  const slope = {};
  assert.equal(ground('waterfront-upper',-934,-1640,0,slope),4.03);
  const h = ground('waterfront-upper',-739,-994,0,slope);
  assert.ok(h>2.45 && h<4.03 && slope.gz<0);
  assert.equal(ground('waterfront-upper',-600,-824,0,slope),2.45);
  assert.equal(ground('waterfront-lower',-934,-1640,0),.53);
});

test('the raised Huangpu Park crest and ferry approach meet the surveyed garage frontage', async () => {
  const {default:site}=await import('../src/bund-parking-layout.json', {with:{type:'json'}});
  const [vx,vz]=site.bankAxis, len=Math.hypot(vx,vz);
  for(const z of [-1062,-1042.5,-1030,-1020]) {
    const s=bundDeckSection(z), [x,y,landZ]=s.at(-s.width,s.top);
    const u=(-(x-site.origin[0])*vz+(landZ-site.origin[1])*vx)/len;
    assert.ok(Math.abs(u-(site.room[0]-.31))<.025, 'parking fascia at '+z);
    assert.ok(y>site.soffit);
  }
  const [north,south]=bundDeckLimits;
  assert.equal(bundDeckSection(north-.01),null);
  assert.equal(bundDeckSection(south+.01),null);
  assert.ok(bundDeckSection(south).top<bundDeckSection(-1014).top);
  assert.equal(bundDeckSection(north).top,bundDeckSection(-1900).top);
  assert.equal(bundDeckSection(north).top,4.03);
});
