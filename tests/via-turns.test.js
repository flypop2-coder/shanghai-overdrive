import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalStreetNetwork } from '../src/local-street-network.js';

function fixture(only) {
  const data={
    version:1,main:[],ports:[],names:['测试路'],turns:[],
    nodes:[[0,0,10],[100,0,11],[200,0,12],[300,0,13],[400,0,14],[500,0,15],[100,100,16],[300,100,17],[400,100,18]],
    ways:[100,101,102,103,104,105,106].map(id=>[id,0,1,1,0]),
    edges:[[0,1,0,65],[1,2,1,65],[2,3,1,65],[3,4,2,65],[4,5,3,65],[6,1,4,65],[3,7,5,65],[4,8,6,65]],
    viaTurns:[[20,only,[100,101,102,103],[11,13,14]]],
  };
  return new LocalStreetNetwork(data,{roads:new Map(),stops:new Map(),path(){},names:new Map()});
}
const at=(n,s=4)=>({road:'local-'+n,s});
test('a two-way-sequence ban survives a split via road, a partial destination and live rerouting',()=>{
  const g=fixture(false);
  assert.throws(()=>g.path(at(0),at(4)));
  assert.ok(g.path(at(0),at(3)).length>0);
  assert.ok(g.path(at(5),at(4)).length>0);
  assert.ok(g.path(at(1),at(4)).length>0);
  const state=g.trackTurn(at(0,9.9),at(1,0),10,0);
  assert.ok(state>0);
  const middle=g.trackTurn({...at(1,9.9),viaState:state},at(2,0),20,0);
  assert.equal(middle,state);
  assert.throws(()=>g.path({...at(2),viaState:middle},at(4)));
  assert.ok(g.path(at(2),at(4)).length>0);
});
test('only-turn keeps the signed multi-way exit and permits a side street to leave the same via',()=>{
  const g=fixture(true);
  assert.ok(g.path(at(0),at(4)).length>0);
  assert.throws(()=>g.path(at(0),at(6)));
  assert.throws(()=>g.path(at(0),at(7)));
  assert.ok(g.path(at(5),at(7)).length>0);
});
