import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Group,Mesh,MeshBasicMaterial,Scene,Texture} from 'three';
import {flightSkyline,readFlightSkyline} from '../src/flight-skyline.js';
import {flightTextureUploads} from '../src/flight-texture-upload.js';

test('aerial blocks extend beyond the ground tiles and yield to mounted detailed geometry',()=>{
  const bytes=gunzipSync(readFileSync(new URL('../dist/assets/city-world/flight-skyline.bin.gz',import.meta.url)));
  const data=readFlightSkyline(bytes);
  assert.equal(data.size,1024);
  assert.ok(data.cells.size>100);
  const scene=new Scene(), full=new Set(), eye={x:-995,y:0,z:-1705};
  const horizon=flightSkyline(scene,data,new Texture(),[-28672,-20480,45056,40960]);
  const root=scene.getObjectByName('飞行远景街区');
  horizon.update(eye,full);assert.equal(root.visible,false);
  eye.y=250;horizon.update(eye,full);assert.equal(root.visible,true);
  const distant=root.children.find(m=>m.scale.x===.5 && Math.hypot(m.position.x+512-eye.x,m.position.z+512-eye.z)>4500);
  assert.ok(distant && distant.geometry.attributes.position.count>0);
  const key=distant.position.x/data.size+'_'+distant.position.z/data.size;
  full.add(key);horizon.changed();horizon.update(eye,full);
  assert.ok(!root.children.includes(distant));
  full.clear();horizon.changed();horizon.update(eye,full);
  assert.ok(root.children.some(m=>m.position.equals(distant.position)));
  horizon.setNight(true); eye.y=0;horizon.update(eye,full);assert.equal(root.visible,false);
  horizon.dispose();assert.equal(root.parent,null);
});

test('landmark uploads share a per-frame budget and discard cancelled requests',async()=>{
  const frames=[],seen=[],props=new WeakMap();
  const renderer={properties:{get:t=>props.get(t)??{}},initTexture(t){seen.push(t);props.set(t,{__version:t.version});}};
  const {prepare:upload,close}=flightTextureUploads(renderer,fn=>frames.push(fn));
  const tex=()=>new Texture({width:512,height:512}),one=tex(),two=tex(),three=tex(),root=new Group(),other=new Group();
  for(const map of [one,two,one]) root.add(new Mesh(undefined,new MeshBasicMaterial({map})));
  other.add(new Mesh(undefined,new MeshBasicMaterial({map:three})));
  let wanted=true;
  const ready=Promise.all([upload(root,()=>true),upload(other,()=>wanted),upload(root,()=>true)]);
  wanted=false;
  while(frames.length) {const count=seen.length;frames.shift()();assert.ok(seen.length-count<=1);}
  await ready;
  assert.deepEqual(new Set(seen),new Set([one,two]));assert.equal(seen.length,2);
  const interrupted=upload(other,()=>true);close();await interrupted;
  frames.shift()?.();assert.equal(seen.length,2);
});

test('street panorama expands at altitude and returns without travelling horizontally',()=>{
  const bytes=gunzipSync(readFileSync(new URL('../dist/assets/city-world/flight-skyline.bin.gz',import.meta.url)));
  const data=readFlightSkyline(bytes);
  const scene=new Scene(), eye={x:-985,z:-1498,y:1.5};
  const full=new Set(['-1_-2']);
  const sky=flightSkyline(scene,data,new Texture(),[-28672,-20480,45056,40960],{streetView:true});
  const group=scene.getObjectByName('飞行远景街区');
  const shells=()=>group.children.filter(m=>m.scale.x===.5);
  sky.update(eye,full);
  assert.ok(group.visible && shells().length>0);
  const count=shells().length;
  eye.y=220;sky.update(eye,full);
  assert.ok(shells().length>count);
  assert.ok(shells().some(m=>Math.hypot(m.position.x+512-eye.x,m.position.z+512-eye.z)>6300));
  assert.ok(!shells().some(m=>m.position.x===-1024 && m.position.z===-2048));
  eye.y=2;sky.update(eye,full);assert.equal(shells().length,count);
  sky.dispose();
});
