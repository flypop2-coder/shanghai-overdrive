import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {decodeBlock,blockName} from '../src/modern-blocks.js';
import {planBlock} from '../src/block-map.js';

const load=name=>readFileSync(new URL('../dist/assets/city-world/'+name,import.meta.url));
const packed=name=>gunzipSync(load('blocks/'+name));
const index=JSON.parse(packed('index.json.gz'));
const base=JSON.parse(load('tiles/index.json'));
const key=([x,z])=>x+'_'+z;

test('every regional block decodes, stays outside the original survey, and retains its height attribution',()=>{
  const original=new Set(base.tiles.map(key)),files=new Map();
  const originalIds=new Set();
  for(const name of original){
    for(const row of JSON.parse(load('tiles/'+name+'.json')).b)originalIds.add(row[5]);
  }
  assert.equal(index.size,base.size);
  const [west,north,east,south]=index.extent, observed={};
  let world=0,count=0,rings=0;
  const envelopes=new Map(index.bounds.map(row=>[key(row),row.slice(2)]));
  for(const tile of index.tiles){
    const [x,z,offset,len]=tile;
    assert.ok(!original.has(key(tile)));
    const name=blockName(index,x,z);
    if(!files.has(name))files.set(name,packed(name));
    const bytes=files.get(name);
    assert.ok(offset>=0 && len>0 && offset+len<=bytes.length);
    const [l,t,r,b]=envelopes.get(key(tile));
    const active=x*index.size>=west && z*index.size>=north && (x+1)*index.size<=east && (z+1)*index.size<=south;
    for(const [h,ring,baseY,style,holes,id,tags] of decodeBlock(bytes,index,tile)){
      count++;
      if(active)world++;
      assert.ok(Number.isSafeInteger(id) && id!==0 && !originalIds.has(id));
      assert.ok(h>baseY && h<=650 && style>=0 && style<=3);
      assert.ok(index.sources.includes(tags.heightSource));
      observed[tags.heightSource]=(observed[tags.heightSource]??0)+1;
      for(const points of [ring,...holes]){
        rings++;
        assert.ok(points.length>=3);
        assert.ok(points.every(([u,v])=>u>=l&&u<=r&&v>=t&&v<=b));
      }
    }
  }
  assert.equal(count,index.counts.newFootprints);
  assert.equal(world,index.counts.inWorld);
  assert.equal(rings,index.counts.newRings);
  assert.ok(count>60000 && world>36000 && rings>count+100);
  for(const k of index.sources)assert.equal(observed[k],index.counts[k]);
  const names=JSON.parse(packed('names.json.gz'));
  assert.equal(Object.keys(names).length,index.counts.labels);
  assert.equal(names[228035340],'湖心亭');
  assert.equal(names[428179901],'三穗堂');
  const first=index.tiles[0];
  assert.throws(()=>decodeBlock(new Uint8Array(0),index,first),/不完整/);
});

test('plan polygons preserve inner courtyards regardless of winding',()=>{
  const old=globalThis.Path2D;
  class Path{
    rings=[];
    moveTo(x,y){this.rings.push([[x,y]]);}
    lineTo(x,y){this.rings.at(-1).push([x,y]);}
    closePath(){}
  }
  try{
    globalThis.Path2D=Path;
    const outer=[[0,0],[0,12],[12,12],[12,0]],inner=[[2,2],[2,5],[6,5],[6,2]];
    const tile=planBlock({b:[[16,outer,0,1,[inner],987654321]],g:[],r:[]});
    assert.deepEqual(tile.buildings.rings,[outer.toReversed(),inner]);
    assert.deepEqual(outer[0],[0,0]);
    assert.equal(tile.features[0].id,987654321);
  }finally{
    if(old)globalThis.Path2D=old;
    else delete globalThis.Path2D;
  }
});

test('the high zoom plan shows both raised crossings, station exits and the park level',()=>{
  const old=globalThis.Path2D;
  globalThis.Path2D=class{
    moveTo(){} lineTo(){} closePath(){} arc(){} ellipse(){}
  };
  try{
    for(const [x,z,names] of [
      [0,-2,['东方浮庭','世纪天桥','陆家嘴站','1号口','2号口','3号口','4号口','5号口','6号口']],
      [-1,-3,['彩虹桥','云影园']],
      [0,-1,['富都绿地','东昌栈桥','东昌路渡口','东金线','东复线','东昌路游艇码头']],
    ]){
      const tile=JSON.parse(load('tiles/'+x+'_'+z+'.json'));
      const labels=planBlock(tile,x,z).features.filter(f=>f.local);
      for(const name of names)assert.equal(labels.filter(f=>f.name===name).length,1,name);
    }
  }finally{
    if(old)globalThis.Path2D=old;
    else delete globalThis.Path2D;
  }
});
