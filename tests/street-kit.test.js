import test from 'node:test';
import assert from 'node:assert/strict';
import { createStreetKit } from '../src/street-kit.js';

const items=[{id:'pistol'},{id:'sniper'}];
test('packing, equipping and removing equipment survive a fresh driving session',()=>{
  let saved;
  const kit=createStreetKit(items,null,state=>saved=state);
  assert.equal(kit.change('equip','missing'),false);
  kit.change('equip','sniper');
  assert.equal(kit.equipped,'sniper');
  kit.change('pack','sniper');
  assert.equal(kit.equipped,null);
  assert.equal(kit.change('equip','sniper'),false);
  const next=createStreetKit(items,saved,()=>{});
  assert.deepEqual(next.state().packed,['pistol']);
  assert.ok(next.change('pack','sniper') && next.change('equip','sniper'));
});
test('medical supplies are counted, used only when injured and capped on refill',()=>{
  const kit=createStreetKit(items,{kits:1,packed:['invalid','pistol'],equipped:'invalid'},()=>{});
  assert.equal(kit.equipped,null);
  assert.equal(kit.change('heal'),false);
  kit.impact(5);
  assert.equal(kit.state().health,40);
  assert.ok(kit.change('heal'));
  assert.equal(kit.state().health,85);
  assert.equal(kit.change('heal'),false);
  kit.change('stock'); kit.change('heal');
  assert.equal(kit.state().health,100);
  for(let i=0;i<9;i++)kit.change('stock');
  assert.equal(kit.state().kits,3);
});
