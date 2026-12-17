import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture } from 'three';
import { importedFacadeLighting } from '../src/imported-facade-night.js';
import { surveyWindowLayout } from '../src/surveyed-masonry-night.js';

test('a cropped district and a native race using the same GLB can switch their windows independently',async()=>{
  const original=new MeshStandardMaterial({map:new Texture()});
  original.name='Rob Li window band 2';
  const trim=new MeshStandardMaterial();
  const mesh=new Mesh(new BoxGeometry(),[original,trim]);
  const city=new Group(), native=new Group();
  city.add(mesh);native.add(mesh.clone());
  const shared=native.children[0];
  const [first,second]=await Promise.all([importedFacadeLighting([city]),importedFacadeLighting([native])]);
  first.setNight(true);
  assert.equal(shared.material[0],original);
  assert.ok(mesh.material[0].isMeshLambertMaterial);
  assert.equal(mesh.material[0].map,original.map);
  assert.equal(mesh.material[1],trim);
  second.setNight(true);
  first.dispose();
  assert.equal(mesh.material[0],original);
  assert.notEqual(shared.material[0],original);
  second.setNight(false);
  assert.equal(shared.material[0],original);
  second.dispose();
});

test('ordinary surveyed walls use one stable building ID and keep adjacent bay numbers across footprint edges',()=>{
  const batch={},tenant={id:'w292718774',use:'home'};
  surveyWindowLayout(batch,tenant,null,0);surveyWindowLayout(batch,tenant,null,8);
  assert.equal(batch.windowLayout.length,36);
  const [seed,use]=batch.windowLayout;
  assert.equal(use,1);
  for(let v=0;v<12;v++)assert.deepEqual(batch.windowLayout.slice(v*3,v*3+3),[seed,1,v<6?0:8]);
  const part={};
  surveyWindowLayout(part,{id:'w4567',parent:tenant.id},tenant,3);
  assert.deepEqual(part.windowLayout.slice(0,3),[seed,1,3]);
});
