import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {addBlockStreet} from '../src/block-ground.js';
import {Batch} from '../src/city-geometry.js';
import {mergeBlockWater,createFlightWater} from '../src/flight-water.js';
import {waterTest} from '../src/flight.js';

const resource=name=>readFileSync(new URL('../dist/assets/city-world/'+name,import.meta.url));
test('background streets stay on their own side of negative tile boundaries',()=>{
  const row=[4,'',0,[[-1060,-57],[-990,-26],[-985,-11]]];
  function areaFor(bounds){
    const roads=new Batch(),solid=new Batch();
    addBlockStreet(solid,roads,row,bounds);
    let area=0;
    for(const {p} of [roads,solid]){
      assert.ok(p.length);
      for(let i=0;i<p.length;i+=3){
        assert.ok(p[i]>=bounds[0] && p[i]<=bounds[2] && p[i+2]>=bounds[1] && p[i+2]<=bounds[3]);
      }
      for(let i=0;i<p.length;i+=9){
        const a=(p[i+5]-p[i+2])*(p[i+6]-p[i])-(p[i+3]-p[i])*(p[i+8]-p[i+2]);
        assert.ok(a>0);
        area+=a/2;
      }
    }
    return area;
  }
  const split=areaFor([-2048,-1024,-1024,0])+areaFor([-1024,-1024,0,0]);
  assert.ok(Math.abs(split-areaFor([-2048,-1024,0,0]))<1e-6);
  const ground=new Batch(),asphalt=new Batch(),box=[-2048,-1024,0,0];
  addBlockStreet(ground,asphalt,[0,'',-1,row[3]],box);
  assert.equal(ground.p.length+asphalt.p.length,0);
  addBlockStreet(ground,asphalt,[6,'',0,row[3]],box);
  assert.equal(asphalt.p.length,0);
  assert.ok(ground.p.length>0);
});

test('supplementary shoreline respects island holes and excludes all detailed 3D tiles',()=>{
  const base=JSON.parse(resource('flight-water.json'));
  const extra=JSON.parse(gunzipSync(resource('blocks/water.json.gz')));
  const original=new Set(JSON.parse(resource('tiles/index.json')).tiles.map(([x,z])=>x+'_'+z));
  const merged=mergeBlockWater(base,extra);
  assert.throws(()=>mergeBlockWater(base,{...extra,size:1}),/尺寸/);
  assert.equal(merged.tiles['-1_-1'],base.tiles['-1_-1']);
  let count=0;
  for(const [key,shapes] of Object.entries(extra.tiles)){
    assert.ok(!original.has(key));
    assert.equal(merged.tiles[key].length,(base.tiles[key]?.length??0)+shapes.length);
    const [x,z]=key.split('_').map(Number);
    for(const [ring,holes] of shapes){
      count++;
      for (const path of [ring,...holes]){
        assert.ok(path.length>=3);
        for (const [u,v] of path) assert.ok(u>=x*extra.size && u<=(x+1)*extra.size && v>=z*extra.size && v<=(z+1)*extra.size);
      }
    }
  }
  assert.equal(count,extra.counts.polygons);
  assert.equal(Object.keys(extra.tiles).length,extra.counts.cells);
  assert.ok(count>2000);
  const lake='0_-20',wet=waterTest(merged.tiles[lake]);
  const flight=createFlightWater({size:merged.size,tiles:{[lake]:merged.tiles[lake]}},false);
  for(const [x,z,expected] of [[815,-19965,true],[577.9,-19886,false]]){
    assert.equal(wet(x,z),expected);
    assert.equal(flight.waterAt(x,z),expected);
  }
  flight.dispose();
});
