import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3} from 'three';
import {pvgVenues,insidePvg,pvgNativeHalls} from '../src/pvg-venue.js';
import {runwayAt} from '../src/pvg-map.js';
import {replacementGroups} from '../src/city-landmarks.js';
import {createPvgSouth} from '../src/pvg-south.js';

const read=name=>JSON.parse(readFileSync(new URL('../dist/assets/routes/pudong-airport/'+name,import.meta.url)));
const field=read('airfield.json');

test('every Pudong runway is registered at its physical width in the flight map',()=>{
  assert.equal(field.runways.length,5);
  assert.deepEqual(pvgVenues[0].bounds,field.bounds);
  for(const runway of field.runways){
    const {a,b,width}=runway;
    const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
    assert.ok(insidePvg(x,z));
    const d=Math.hypot(b[0]-a[0],b[1]-a[1]);const nx=(a[1]-b[1])/d,nz=(b[0]-a[0])/d;
    for(const sign of [-1,1]){
      assert.equal(runwayAt(field.runways,x+nx*sign*(width/2-.2),z+nz*sign*(width/2-.2)),runway);
      assert.equal(runwayAt(field.runways,x+nx*sign*(width/2+.2),z+nz*sign*(width/2+.2)),null);
    }
  }
});

test('native terminal shells yield to the shared airport only while its replacement is mounted',()=>{
  const registry=replacementGroups(pvgVenues);
  for(const id of pvgNativeHalls.values()){
    const mesh={visible:true},free=registry.bind(registry.forId(id),mesh);
    registry.toggle('pvg-terminals',1);assert.equal(mesh.visible,false);
    registry.toggle('pvg-terminals',-1);assert.equal(mesh.visible,true);free();
  }
  assert.equal(registry.forId(230069192),undefined); // Landside rail interchange.
});

test('south-side maintenance halls retain all three map footprints and the T3 worksite remains south of the satellite',async t=>{
  const data=read('south-survey.json');
  t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify(data)));
  const root=await createPvgSouth({night:false});
  for(const h of data.hangars){
    const model=root.getObjectByName(h.name);assert.ok(model);
    const bounds=new Box3().setFromObject(model);
    for(const [x,z] of h.ring){
      assert.ok(x>=bounds.min.x-.1&&x<=bounds.max.x+.1);
      assert.ok(z>=bounds.min.z-.1&&z<=bounds.max.z+.1);
    }
    assert.ok(bounds.max.y>=h.height-.01);
  }
  const box=new Box3().setFromObject(root.getObjectByName('浦东机场四期 · T3 在建航站区'));
  assert.ok(box.min.z>10500 && box.max.y>45 && box.max.z<12600);
  root.userData.setNight(true);
});
