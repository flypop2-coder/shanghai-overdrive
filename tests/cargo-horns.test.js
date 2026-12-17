import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { createHuangpuTraffic } from '../src/huangpu-traffic.js';
import { CargoHorns, hornPressure } from '../src/cargo-horns.js';
import { StreetAcoustics } from '../src/street-acoustics.js';
import { soundLineBlocked } from '../src/acoustic-reflections.js';

test('only moving cargo vessels expose horn positions, on their own raised bridge, including the tide',()=>{
  const scene=new Group(), fleet=createHuangpuTraffic(scene);
  const shore={x:-200,y:5,z:-1390};
  try {
    fleet.update(3,.3,1,shore);
    assert.ok(fleet.horns.length>=2);
    const sample=fleet.horns[0], ship=scene.children[0].children[2*sample.id];
    assert.ok(ship.userData.vesselType.startsWith('cargo-') && sample.y>ship.position.y+5);
    const before={...sample};
    fleet.update(3.2,.31,1,shore);
    assert.ok(fleet.horns.includes(sample) && Math.abs(sample.x-before.x)+Math.abs(sample.z-before.z)>.3);
    assert.ok(Math.abs(sample.y-before.y-.01)<1e-7);
    assert.ok(Math.abs((sample.x-before.x)/.2-sample.vx)<1e-6);
    fleet.update(4,0,1,{x:-100000,z:0});
    assert.equal(fleet.horns.length,0);
  } finally { fleet.dispose(); }
});

test('long-range pressure and direct visibility respond to height, buildings and an enclosed ear',()=>{
  const field=new StreetAcoustics(),from={x:0,y:8,z:0},to={x:860,y:8,z:0};
  field.add([[400,-20],[484,-20],[484,20],[400,20]],0,32);
  assert.ok(soundLineBlocked(field,from,to));
  assert.ok(!soundLineBlocked(field,{...from,y:70},{...to,y:70}));
  const at=d=>hornPressure(d,0,false,0);
  assert.ok(at(800)/at(400)>.5 && at(800)/at(400)<.502);
  assert.ok(hornPressure(400,1,true,0)<.12*at(400));
  assert.equal(at(1900),0);
  const horns=new CargoHorns({},null,()=>.4);
  assert.equal(horns.choose([{x:1,y:1850,z:0}],from),null);
  assert.equal(horns.choose([to],from),to);
});
