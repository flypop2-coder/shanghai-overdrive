import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';

const folder=new URL('../dist/assets/routes/pudong-airport/aircraft/',import.meta.url);
const readJson=path=>JSON.parse(readFileSync(new URL(path,folder),'utf8'));
function model(name){
  const data=readFileSync(new URL(name+'.glb',folder));
  assert.equal(data.toString('ascii',0,4),'glTF');
  return JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString());
}

test('parked jets keep a ground-level nosewheel anchor, real span and length, and a textured far LOD',()=>{
  for(const [type,span,length] of [['a320',34.10,37.57],['b738',35.79,39.47],['a359',64.75,66.80],['b77w',64.80,73.86]]){
    const near=model(type),far=model(type+'-far');
    for(const asset of [near,far]){
      const node=asset.nodes.find(n=>n.mesh!=null);
      const [part]=asset.meshes[node.mesh].primitives,position=asset.accessors[part.attributes.POSITION];
      const min=position.min.map((v,i)=>node.translation[i]+v*node.scale[i]);
      const size=position.max.map((v,i)=>(v-position.min[i])*node.scale[i]);
      assert.ok(Math.abs(size[0]-span)<.35 && Math.abs(size[2]-length)<.4,type);
      assert.ok(min[1]>=-.01 && min[1]<.06 && min[2]<-3 && min[2]>-7,type);
      assert.ok(part.attributes.TEXCOORD_0!=null && part.attributes.NORMAL!=null,type);
    }
    const triangleIndices=asset=>asset.accessors[asset.meshes[0].primitives[0].indices].count;
    assert.ok(triangleIndices(far)<triangleIndices(near)*.22);
    assert.equal(far.images,undefined); // The near texture is shared by the paired instance batches.
    assert.equal(near.images[0].uri,type+'.webp');
    assert.ok(statSync(new URL(near.images[0].uri,folder)).size>20000);
  }
});

test('parked fleet only occupies passenger stands of a compatible wingspan category',()=>{
  const stands=readJson('../airfield.json').stands, fleet=readJson('parking.json');
  const types=new Set(),points=new Set();
  for(const [ref,type] of Object.entries(fleet)){
    types.add(type);
    const stand=stands.find(s=>s.ref===ref && s.operation==='airline');
    assert.ok(stand,ref);
    assert.ok((type==='a359'||type==='b77w'?'EF':'CDEF').includes(stand.size),ref);
    const point=stand.point.join(',');
    assert.ok(!points.has(point),ref);points.add(point);
  }
  assert.equal(types.size,4);
  assert.equal(points.size,95);
});
