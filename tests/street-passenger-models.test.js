import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DefaultLoadingManager} from 'three';
import {createPassengerVehicle,passengerVehicles} from '../src/street-passenger-models.js';

const root=new URL('../dist/assets/city-passenger/',import.meta.url);
const ids=passengerVehicles.map(c=>c.id);

test('street fleet contains just the three new models and their credits',()=>{
  assert.deepEqual(ids,['mercedes-amg-eqe','bmw-m5-cs','audi-e-tron-gt']);
  const files=ids.map(id=>id+'.glb').sort();
  assert.deepEqual(readdirSync(root).filter(f=>f.endsWith('.glb')).sort(),files);
  const {models}=JSON.parse(readFileSync(new URL('credits.json',root)));
  assert.deepEqual(models.map(m=>m.file).sort(),files);
  for(const m of models)assert.ok(m.author && m.licenseUrl && m.source);
});

test('production GLBs have grounded wheels, independent light controls and a shared geometry per model',async t=>{
  if(!globalThis.ProgressEvent){
    globalThis.ProgressEvent=class extends Event {};
    t.after(()=>{delete globalThis.ProgressEvent});
  }
  DefaultLoadingManager.setURLModifier(url=>{
    const name=url.split('/').at(-1);
    const data=readFileSync(new URL(name,root));
    return 'data:model/gltf-binary;base64,'+data.toString('base64');
  });
  t.after(()=>DefaultLoadingManager.setURLModifier(undefined));
  for(const {id,length,wheelbase} of passengerVehicles){
    const [first,next]=await Promise.all([createPassengerVehicle(id),createPassengerVehicle(id,4)]);
    const geometry=first.root.geometry;
    assert.equal(geometry,next.root.geometry);
    assert.notEqual(first.root.material,next.root.material);
    geometry.computeBoundingBox();
    const {min,max}=geometry.boundingBox;
    assert.ok(Math.abs(min.y)<.02 && Math.abs(max.z-min.z-length)<.06,id);
    const {finish,hub,position}=geometry.attributes;
    const parts=new Set(finish.array),centres=new Map();
    for(const channel of [1,2,3,4,5,7])assert.ok(parts.has(channel),id+' channel '+channel);
    for(let i=0;i<hub.count;i++){
      if(!hub.getW(i))continue;
      const key=hub.getW(i)+':'+Math.sign(hub.getX(i));
      let point=centres.get(key)??{bottom:Infinity,z:hub.getZ(i)};
      point.bottom=Math.min(point.bottom,position.getY(i));
      centres.set(key,point);
    }
    assert.equal(centres.size,4);
    for(const {bottom} of centres.values())assert.ok(Math.abs(bottom)<.02,id+' '+bottom);
    assert.ok(Math.abs(centres.get('1:1').z-centres.get('2:1').z-wheelbase)<.005);
    first.update(1/30,{speed:10,steer:.1,night:true,braking:true});
    first.dispose();
    next.update(1/30,{speed:12});next.dispose();
  }
  await assert.rejects(createPassengerVehicle('unknown'),RangeError);
});
