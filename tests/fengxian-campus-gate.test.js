import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {insideRing} from '../src/acoustic-reflections.js';
import {createFengxianCampusGate} from '../src/fengxian-campus-gate.js';

function surfaceAt(group,x,z) {
  group.updateMatrixWorld(true);
  const sampled=[];
  group.traverse(o=>{if(o.isMesh && !o.isInstancedMesh && o.userData.walkSurface)sampled.push(o);});
  return new Raycaster(new Vector3(x,20,z),new Vector3(0,-1,0)).intersectObjects(sampled,false)[0];
}

test('the west-gate inscription and frame stand beside the Honghe approach and leave its crossing open',()=>{
  const group=createFengxianCampusGate(true);
  const gate=group.children[0];
  const hits=surfaceAt(gate,18382.9,33347.4);
  assert.ok(hits && Math.abs(hits.point.y-5.28)<.02);
  for(const x of [18357,18364,18372,18379,18385]) {
    const z=33329.54-(x-18354.04)*.275;
    assert.equal(surfaceAt(gate,x,z),undefined);
  }
  const body=gate.children.find(m=>m.userData.flightStructure);
  const direction=new Vector3(Math.sin(gate.rotation.y),0,Math.cos(gate.rotation.y));
  const view=gate.position.clone().addScaledVector(direction,15);
  const ray=new Raycaster(view,direction.clone().negate());
  ray.ray.origin.y=3.4;
  assert.equal(ray.intersectObject(body,false).length,0);
  ray.ray.origin.y=1.6;
  assert.ok(ray.intersectObject(body,false).length>0);
  group.userData.setNight(false);
  group.userData.dispose();
});

test('the circular library and the southern wing have individually landable roofs above the plaza',()=>{
  const group=createFengxianCampusGate();
  const library=group.children[1];
  const roof=surfaceAt(library,18520.3,33456.0);
  const extension=surfaceAt(library,18521.5,33514.1);
  assert.ok(roof && Math.abs(roof.point.y-9.04)<.02);
  assert.ok(extension && Math.abs(extension.point.y-6.5)<.02);
  const topsAt=(x,z)=>Math.max(...group.userData.walls.filter(w=>insideRing(w.ring,x,z)).map(w=>w.height));
  assert.equal(topsAt(18520.3,33456),9.04);
  assert.equal(topsAt(18521.5,33514.1),6.5);
  assert.equal(surfaceAt(library,18491,33451),undefined);
  group.userData.dispose();
});
