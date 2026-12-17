import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Raycaster,Scene,Vector3} from 'three';
import {Course} from '../src/course.js';
import {decodeLampInventory,districtLampStream,registeredDistrictLamps} from '../src/district-street-lamps.js';
import {nanpuLampPlacement} from '../src/nanpu-lamp-placement.js';

const asset=name=>readFileSync(new URL('../dist/assets/'+name,import.meta.url));
const bund=new Course({...JSON.parse(asset('track.json')),id:'bund-lujiazui'});
const place=nanpuLampPlacement(bund),bin=asset('shanghai/central-street-lamps.bin');
const inventory=decodeLampInventory(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength));
const posts=[...inventory.cells.values()].flat();

test('the mast in the measured 4218 m through lane moves as a complete fixture to the correct kerb',()=>{
  const mast=posts.find(p=>p.x===14.25 && p.z===1735.25),p=place(mast);
  const at=bund.project(p.x,p.z,4218),[left]=bund.roadEdges(at.d);
  assert.ok(at.lane<left-.65 && at.lane>left-.9);
  assert.ok(Math.abs(at.y-p.y)<.05);
  assert.ok(p.ux*(-at.tz)+p.uz*at.tx>.99);
  assert.ok(!p.underDeck);
  assert.equal(place(p),p);
});

test('registered stacked-deck lights retain their correct level and ground lights cannot pierce the upper driving surface',()=>{
  const upper=posts.find(p=>p.x===-.75 && p.z===1713);
  assert.equal(place(upper),upper);
  const lower=posts.find(p=>p.x===343.75 && p.z===1414.75),light=place(lower);
  assert.equal(light.underDeck,true);
  assert.equal(light.y,lower.y);
  assert.ok(light.height>=3.1 && light.height<lower.height);
  const toe=posts.find(p=>p.x===461 && p.z===1300.75);
  const kerb=place(toe);
  assert.equal(kerb.underDeck,false);
  assert.notEqual(kerb.x,toe.x);
  assert.ok(kerb.height>6);
});

test('the original forward sight ray is clear in the mounted lamp meshes and the kerbside mast is still present',()=>{
  const network={roads:new Map([[bund.id,bund]])};
  const survey=registeredDistrictLamps(inventory,network);
  const scene=new Scene(),lamps=districtLampStream(scene,survey,()=>()=>{},false);
  const base=bund.at(4209.35,1.61),eye=new Vector3(base.x,base.y+1.15,base.z);
  lamps.update(base);scene.updateMatrixWorld(true);
  const fixtures=scene.getObjectByName('黄浦虹口陆家嘴 · 道路照明').children;
  const cast=(x,y,z)=>{
    const dir=new Vector3(x,y,z).sub(eye).normalize();
    return new Raycaster(eye,dir,0,16).intersectObjects(fixtures,false);
  };
  assert.equal(cast(14.25,17.55,1735.25).length,0);
  const p=place(posts.find(p=>p.x===14.25 && p.z===1735.25));
  assert.ok(cast(p.x,p.y+1.15,p.z).length);
  lamps.dispose();
});
