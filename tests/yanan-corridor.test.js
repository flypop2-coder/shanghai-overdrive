import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { corridorIndex } from '../src/yanan-corridor.js';
import { landmarkLighting } from '../src/lujiazui-landmark-materials.js';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';

const base = new URL('../dist/assets/', import.meta.url);
const asset = path => readFileSync(new URL(path,base));
const json = path => JSON.parse(asset(path));
const all = json('city-world/landmarks/catalog.json').entries;
const towers = all.filter(e => e.kind === 'yanan-landmark');

test('all thirteen upgraded elevated-road destinations have one owner and a reachable carriageway',()=>{
  assert.equal(towers.length,13);
  const {main}=loadNetwork(fileURLToPath(base));
  main.addLandmarkPlaces(towers);
  for (const e of towers) {
    assert.ok(main.places.some(p=>p.id===e.id && p.road==='yanan-central'),e.id);
    for (const id of e.replaceIds) assert.equal(all.filter(other=>other.replaceIds.includes(id)).length,1,e.id);
    const data=asset(e.url.slice(7)), hash=createHash('sha256').update(data).digest('hex');
    assert.equal(e.revision,hash.slice(0,12),e.id);
    assert.equal(json(e.credit.slice(7)).sha256,hash,e.id);
    assert.ok(e.walls.every(([bottom,top,ring])=>bottom<top && ring.length>=3),e.id);
  }
  assert.ok(towers.find(e=>e.id==='yanan-mid-exhibition-centre').replaceIds.includes(-7469147));
  assert.ok(!all.some(e=>e.id==='xintiandi-jingan-site-3'));
  for (const entry of all.filter(e=>e.yananVariant)) {
    const variant=json(entry.yananVariant.slice(7));
    assert.ok(variant.buffers.some(b=>b.uri.includes('/routes/')),entry.id);
    assert.ok(variant.meshes.every(m=>m.primitives.length>0),entry.id);
  }
});

test('a surveyed relation and an image-derived roof keep one copy when crossing old tile boundaries',()=>{
  const ring=[[1025,20],[1028,20],[1027,25]];
  const a=[32,ring,0,0,[],-77,{levels:9,occupancy:'home'}];
  const aerial=[14,ring,0,0,[],2**48+57,{heightSource:'GloBFP'}];
  const map=corridorIndex({rows:[a,aerial],suppressed:[-45]});
  const ordinary=[55,[[400,1],[408,1],[407,4]],0,0,[],23,{}];
  assert.deepEqual(map.tileRows([ordinary,a],0,0),[ordinary]);
  assert.deepEqual(map.tileRows([],1,0).map(r=>r[5]),[-77,aerial[5]]);
  const legacy={buildingTags:{77:{material:'brick'}},buildings:[[17,0,ring,0,[],77],[12,0,ring,0,[],45]]};
  const native=map.nativeRows(legacy,[10,10,2048,1024]);
  assert.deepEqual(native.buildings.map(r=>r[5]),[-77,aerial[5]]);
  assert.equal(native.buildingTags[-77].levels,9);
  assert.equal(native.buildingTags[-77].material,'brick');
  assert.deepEqual(map.nativeRows(legacy,[-1800,0,-1500,100]).buildings.map(r=>r[5]),[-77]);
});

test('corridor heights retain their independent sources and roof colour samples',()=>{
  const {rows,stats,imageryIds}=JSON.parse(gunzipSync(asset('shanghai/yanan/corridor.json.gz')));
  const count=key=>rows.filter(r=>r[6].heightSource===key).length;
  for(const key of ['height','levels','estimate','CNBH','GloBFP'])assert.equal(count(key),stats[key],key);
  assert.equal(rows.filter(r=>r[6].levels>0).length,stats.floorRecords);
  assert.ok(stats.GloBFP>500 && stats.CNBH>500 && stats.roofColours>370);
  assert.equal(new Set(imageryIds.map(([id])=>id)).size,stats.imageryFootprints);
  assert.ok(imageryIds.every(([id])=>Number.isSafeInteger(id)&&id>=2**48));
  assert.ok(rows.every(([h,ring,base])=>h>base && ring.length>=3));
});

test('office emission switches off in daylight and inland HDR reflections stay local to each instance',()=>{
  const mat=new MeshStandardMaterial({color:0x587379,metalness:.42,roughness:.28,emissive:0xecddb5});
  mat.name='延安室内 · 办公房间';
  const group=new Group(),mesh=new Mesh(new BoxGeometry(),mat);group.add(mesh);
  const day=landmarkLighting(group,false,false,true);
  assert.equal(mesh.material.emissiveIntensity,0);
  const second=group.clone(true);second.children[0].material=mat;
  const evening=landmarkLighting(second,true,false,true);
  assert.equal(second.children[0].material.emissiveIntensity,mat.emissiveIntensity);
  assert.ok(second.children[0].material.envMapIntensity<mat.envMapIntensity);
  assert.equal(mesh.material.emissiveIntensity,0);
  evening.dispose();day.dispose();mesh.geometry.dispose();mat.dispose();
});

test('the public Exhibition Centre fountain square stays open in the imagery infill',()=>{
  const spec=json('shanghai/yanan/yanan-mid-exhibition-centre.json');
  const {rows}=JSON.parse(gunzipSync(asset('shanghai/yanan/corridor.json.gz')));
  assert.equal(spec.openCourts.length,5);
  const [[ax,az],[bx,bz],,[dx,dz]]=spec.openCourts[0];
  const inside=([x,z])=>{
    const u=((x-ax)*(bx-ax)+(z-az)*(bz-az))/((bx-ax)**2+(bz-az)**2);
    const v=((x-ax)*(dx-ax)+(z-az)*(dz-az))/((dx-ax)**2+(dz-az)**2);
    return u>0 && u<1 && v>0 && v<1;
  };
  assert.ok(inside([-4489,46]));
  assert.ok(!rows.some(r=>r[5]>=2**48 && r[1].some(inside)));
});
