import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
import {createPvgAirfield} from '../src/pvg-airfield.js';

const dir=new URL('../dist/assets/routes/pudong-airport/',import.meta.url);
const airfield=JSON.parse(readFileSync(new URL('airfield.json',dir)));
const geometry=JSON.parse(gunzipSync(readFileSync(new URL('airfield-geometry.json.gz',dir))));
geometry.infields=JSON.parse(gunzipSync(readFileSync(new URL('airfield-infields.json.gz',dir))));

test('all Pudong runway ends have the published orientation and physical dimensions, including the narrower eastern strip',()=>{
  const expected={'17R/35L':[3400,60],'17L/35R':[4000,60],'16R/34L':[3800,60],'16L/34R':[3800,60],'15/33':[3400,45]};
  assert.equal(airfield.runways.length,5);
  for(const {ref,a,b,width,referenceLength} of airfield.runways){
    assert.deepEqual([referenceLength,width],expected[ref]);
    assert.ok(Math.abs(Math.hypot(b[0]-a[0],b[1]-a[1])-referenceLength)<11,ref);
    assert.ok(a[1]<b[1] && b[0]>a[0]);
  }
  const westToEast=airfield.runways.toSorted((l,r)=>l.a[0]-r.a[0]);
  assert.deepEqual(westToEast.map(r=>r.ref),Object.keys(expected));
  assert.ok(Math.abs(westToEast[3].a[0]-westToEast[2].a[0]-420)<8);
});

test('the compiled airport preserves source stands, signs, pavement islands and airport-scale paint/light stratification',()=>{
  assert.equal(airfield.stands.length,343);
  assert.equal(airfield.linearFeatures,3831);
  assert.equal(geometry.signs.length,1065);
  assert.ok(airfield.stands.some(s=>s.ref==='10'&&s.size==='E'&&s.type==='gate'&&s.heading>70&&s.heading<76));
  assert.equal(airfield.windsocks.length,10);
  assert.equal(geometry.infields.ways.length,165);
  let triangles=0,marks=0,lights=0;
  for(const [x,z,t] of geometry.tiles){
    const floor=t.floor??[],line=t.line??[],light=t.light??[];
    assert.equal(floor.length%7,0);assert.equal(line.length%6,0);assert.equal(light.length%3,0);
    triangles+=floor.length/7;marks+=line.length/6;lights+=light.length/3;
    for(let i=0;i<floor.length;i+=7){
      const [,ax,az,bx,bz,cx,cz]=floor.slice(i,i+7);
      // Quantization must retain upward-facing pavement on both sides of a tile.
      assert.ok((bx-ax)*(cz-az)-(bz-az)*(cx-ax)<0,'tile '+[x,z]);
    }
  }
  assert.ok(triangles>5500&&marks>32000&&lights>25000);
});

test('the uploaded layout can be mounted, driven through, switched between day/night and disposed',async()=>{
  const world=await createPvgAirfield({airfield,geometry,night:false});
  const positions=airfield.runways.flatMap(r=>[r.a,r.b]);
  let plane;
  world.traverse(o=>{if(o.userData.walkSurface && !plane) plane=o});
  assert.ok(plane);
  for(const night of [true,false]) {
    world.userData.setNight(night);
    for(const [x,z] of positions){world.userData.update({x,y:20,z});}
  }
  let freed=0;world.traverse(o=>o.geometry?.addEventListener('dispose',()=>freed++));
  world.userData.dispose();
  assert.ok(freed>40);
});
