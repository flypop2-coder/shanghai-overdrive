import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,MeshBasicMaterial} from 'three';
import {blockStream,gridStream,mapWork,finishWork} from '../src/map-work.js';
import {Batch} from '../src/city-geometry.js';
import {MountedRoadAsphalt,roadAsphalt} from '../src/asphalt-coverage.js';

test('a fast approach prepares the next blocks early and a U-turn cancels unfinished work',()=>{
  const scene=new Group(),cells=new Set(['-1,0','0,0','1,0','2,0','2,1']);
  let time=0;
  const work=mapWork(()=>time);
  function* build(key){
    for(let i=0;i<4;i++){time++;yield;}
    const g=new Group();g.name=key;return g;
  }
  const stream=gridStream(scene,null,cells,480,1,build,g=>g.removeFromParent());
  const move=x=>stream.update({x,z:240},work);
  const live=()=>scene.children.map(g=>g.name);
  stream.update({x:240,z:240});
  assert.equal(live().length,3);
  const start=time;
  move(380);
  work.run(3);
  assert.equal(time-start,3);
  assert.equal(live().length,3);
  move(300);
  work.run(Infinity);
  assert.equal(time-start,3);
  move(400);
  work.run(Infinity);
  assert.ok(live().includes('2,0') && live().includes('-1,0'));
  move(500);
  move(476);
  work.run(Infinity);
  assert.equal(time-start,11);
  move(660);
  work.run(Infinity);
  assert.ok(!live().includes('-1,0'));
  stream.clear();
  assert.equal(live().length,0);
});

test('a partially clipped road stays intact until commit and cancellation never removes the old road',()=>{
  const layer=new MountedRoadAsphalt({roads:new Map([['deck',1],['branch',2]])});
  const scene=new Group(),material=new MeshBasicMaterial();
  function mesh(id,left,right) {
    const b=new Batch();
    for(let i=0;i<160;i++)b.quad([left,0,i],[right,0,i],[right,0,i+1],[left,0,i+1]);
    return roadAsphalt(b.mesh(material),id);
  }
  const branch=mesh('branch',0,4),deck=mesh('deck',-2,2);
  const original=branch.geometry;
  scene.add(layer.mount(branch));
  const load=layer.mountSteps(deck);
  for(let i=0;i<4;i++)assert.equal(load.next().done,false);
  assert.equal(branch.geometry,original);
  load.return();
  assert.equal(layer.entries.length,1);
  assert.equal(branch.geometry,original);
  scene.add(finishWork(layer.mountSteps(deck)));
  assert.notEqual(branch.geometry,original);
  const next=mesh('deck',-4,-2);
  scene.add(finishWork(layer.mountSteps(next,deck)));
  scene.remove(deck);
  assert.equal(layer.entries.length,2);
  assert.equal(branch.geometry,original);
  layer.removeTogether(()=>scene.clear());
  assert.equal(layer.entries.length,0);
});

test('a nearby missing chunk bypasses the budget and a stale plan cannot replace it',()=>{
  const scene=new Group(),work=mapWork(()=>0);
  let revision=1;
  const stream=blockStream(scene,null,function* (id,version){
    yield;
    const group=new Group();group.name=String(version);return group;
  },g=>g.removeFromParent(),()=>revision);
  const want=new Set(['A']);
  stream.set(want,work);
  work.run(0);
  assert.equal(scene.children.length,0);
  stream.set(want,work,()=>true);
  assert.equal(scene.children[0].name,'1');
  revision=2;
  stream.set(want,work);
  work.run(0);
  revision=3;
  stream.set(want,work);
  assert.equal(scene.children[0].name,'1');
  work.run();
  assert.deepEqual(scene.children.map(g=>g.name),['3']);
  stream.clear();
});

test('background clipping yields to paints, discards a cancelled tile and resumes the next one',async()=>{
  const frames=[];
  let now=0,active=true,released=0;
  const queue=mapWork(()=>now,fn=>frames.push(fn));
  function* clip(){
    try {
      for(let i=0;i<5;i++){now++;yield;}
      return 'ready';
    } finally {released++;}
  }
  const first=queue.prepare(clip(),()=>active),second=queue.prepare(clip(),()=>true);
  assert.equal(frames.length,1);
  frames.shift()();
  assert.equal(now,3);
  active=false;
  while(frames.length)frames.shift()();
  assert.equal(await first,null);
  assert.equal(await second,'ready');
  assert.equal(now,8);
  assert.equal(released,2);
});
