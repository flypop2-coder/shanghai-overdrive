import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createFlightSurfaces} from '../src/walk-surfaces.js';
import {createFengxianCampus} from '../src/fengxian-campus.js';

const data=JSON.parse(readFileSync(new URL('../dist/assets/shanghai/fengxian-campus.json',import.meta.url)));
test('the west residences, teaching wings and phase IV facilities have distinct mapped shells',()=>{
  assert.equal(data.buildings.filter(b=>b.kind==='residence').length,16);
  assert.equal(data.buildings.filter(b=>b.kind==='tower').length,3);
  assert.equal(data.buildings.filter(b=>/^中德楼/.test(b.name)).length,7);
  assert.equal(new Set(data.buildings.map(b=>b.id)).size,data.buildings.length);
  assert.equal(data.buildings.find(b=>b.id===538415289).external,true);
  assert.equal(data.tracks.length,2);
  assert.equal(data.surfaces.filter(s=>s.kind==='football').length,2);
  assert.equal(data.grounds.length,2);
});

test('the laboratory courtyard stays open and phase IV roof and sports grounds support vertical contact',()=>{
  const g=createFengxianCampus(data,false);
  g.updateMatrixWorld(true);
  const cast=(name,x,z)=>{
    const ray=new T.Raycaster(new T.Vector3(x,120,z),new T.Vector3(0,-1,0));
    return ray.intersectObject(g.getObjectByName('campus-'+name))[0]?.point.y;
  };
  const lab=data.buildings.find(b=>b.id==='phase4-training');
  const center=lab.holes[0].reduce(([x,z],[px,pz])=>[x+px/4,z+pz/4],[0,0]);
  assert.equal(cast('roof',...center),undefined);
  const edge=lab.ring[0], interior=edge.map((q,i)=>q*.86+center[i]*.14);
  assert.ok(Math.abs(cast('roof',...interior)-lab.height)<.1);
  const contact=createFlightSurfaces(g,()=>false);
  for(const track of data.tracks) {
    const floor=contact.at(...track.center,0,4,1.4,1.8,false);
    assert.equal(floor.kind,'grass');
    assert.ok(Math.abs(floor.floor-cast('pitch',...track.center))<.01);
  }
  const [a,b]=lab.holes[0], x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
  const wall=contact.at(x,z,0,3,1.4,1.8,true);
  assert.equal(wall.blocked,true);
  const lit=g.getObjectByName('campus-lit');
  g.userData.setNight(true);assert.ok(lit.material.emissiveIntensity>0);
  g.userData.setNight(false);assert.equal(lit.material.emissiveIntensity,0);
  assert.ok(g.children.length<=12);
  g.userData.dispose();
});
