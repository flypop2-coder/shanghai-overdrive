import test from 'node:test';
import assert from 'node:assert/strict';
import { cockpitSeal } from '../src/cockpit-acoustics.js';

test('cockpit enclosure follows the fitted roof and the full door travel', () => {
  for (const id of ['yadea', 'ninebot', 'zx820rr']) assert.equal(cockpitSeal(id), 0);
  for (const id of ['812', 'veyron', 'xpeng-x2']) assert.equal(cockpitSeal(id), 1);
  const roofOff = cockpitSeal('p918');
  assert.ok(roofOff > 0 && roofOff < 0.5);

  for (const id of ['812', 'p918']) {
    let previous = cockpitSeal(id);
    for (let i = 1; i <= 100; i++) {
      const current = cockpitSeal(id, i / 100);
      assert.ok(current < previous && previous - current < 0.02);
      previous = current;
    }
    assert.ok(previous > 0 && previous < 0.2);
    assert.equal(cockpitSeal(id, -0.1), cockpitSeal(id, 0));
    assert.equal(cockpitSeal(id, 1.1), previous);
  }
});
