import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { createVesselPayload } from '../src/vessel-payload.js';

test('cargo can be unloaded and reloaded on every class while retaining other vessels and free deck space',()=>{
  const kinds=['launch','yacht','cruise','cargo-bulk','cargo-container','cargo-cement','cargo-pusher'];
  const boarding=[[0,-20],[0,-18.6],[-1.35,-29],[4.5,-17.1],[4.65,-18.1],[4.8,-19],[4.65,-14.3]];
  for(const [i,kind] of kinds.entries()){
    const ship=new Group(), load=createVesselPayload(ship,kind,i);
    const mesh=ship.children.find(child=>child.isInstancedMesh);
    assert.ok(load.cargoCount()>0 && mesh.count>0);
    assert.equal(load.changeCargo(0),0);
    assert.equal(load.changeCargo(-99),-1-i%Math.max(1,load.capacity-1));
    assert.equal(load.cargoCount(),0);assert.equal(mesh.visible,false);
    assert.equal(load.changeCargo(99),load.capacity);
    const [x,z]=boarding[i];
    assert.equal(load.cargoAt(x,-1,z,.32,20),false,kind+' boarding gate');
    const rendered=mesh.count;
    assert.equal(load.changeCargo(1),0);
    assert.equal(mesh.count,rendered);
    const before=mesh.localToWorld(new Vector3());
    ship.position.set(20,1,4);ship.rotation.y=.82;
    assert.deepEqual(mesh.localToWorld(new Vector3()).sub(before).toArray(),[20,1,4]);
    load.dispose();load.dispose();
    assert.equal(ship.children.length,0);
  }
});

test('full size cargo boxes occupy their upper tier and a passenger in an empty slot keeps it clear',()=>{
  const ship=new Group(),load=createVesselPayload(ship,'cargo-container',0);
  load.changeCargo(-99);
  const standing={x:2.57,y:4.44,z:-14.15};
  assert.equal(load.changeCargo(99,standing),load.capacity-1);
  assert.equal(load.cargoAt(standing.x,standing.y,standing.z,.24,1.8),false);
  assert.equal(load.changeCargo(1,standing),0);
  assert.equal(load.changeCargo(1),1);
  assert.equal(load.cargoAt(standing.x,standing.y,standing.z+2.8,.24,1.8),true);
  assert.equal(load.cargoAt(standing.x,standing.y+2.65,standing.z,.24,1.8),false);
  load.dispose();
});
