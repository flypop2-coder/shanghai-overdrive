import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { waterTest } from '../src/flight.js';
import { huangpuBanks, huangpuChannel, huangpuTideWeight, huangpuWaterPolygon, huangpuWaterWeight } from '../src/huangpu-channel.js';

const flight=JSON.parse(readFileSync(new URL('../dist/assets/city-world/flight-water.json',import.meta.url)));
const cells=new Map();
function wet(x,z) {
  const key=Math.floor(x/flight.size)+'_'+Math.floor(z/flight.size);
  if(!cells.has(key)) cells.set(key,waterTest(flight.tiles[key]??[]));
  return cells.get(key)(x,z);
}

test('downstream reverses its east-west component around the Bund without flipping across tiles',()=>{
  const locations=[[700,1700],[-527.9,-1076.3],[-630,-1450],[-620,-1600],[100,-2360],[1124,-2772]];
  let last=-Infinity;
  for(const point of locations){
    assert.ok(wet(...point));
    const data=huangpuChannel(...point);
    assert.ok(data.station>last);
    assert.ok(Math.abs(Math.hypot(data.downstreamX,data.downstreamZ)-1)<1e-9);
    last=data.station;
  }
  assert.ok(huangpuChannel(-630,-1450).downstreamZ<-.9);
  assert.ok(huangpuChannel(1124,-2772).downstreamX>.97);
  const a=huangpuChannel(-528,-1024.001),b=huangpuChannel(-528,-1023.999);
  assert.ok(Math.abs(a.station-b.station)<.01);
  assert.ok(Math.abs(a.downstreamX-b.downstreamX)<.001);
});

test('known water can retain the tidal classification at a rounded shore vertex',()=>{
  assert.equal(huangpuWaterWeight(-895.1,-1350),1);
  assert.equal(huangpuChannel(-895.1,-1350),null);
  assert.equal(huangpuWaterWeight(-898,-1350),0);
  for(const p of [[-1100,-1450],[-26200,-12520],[-5750,780]]){
    assert.equal(huangpuTideWeight(...p),0);
    assert.equal(huangpuChannel(...p),null);
  }
  const main=[[-870,-1360],[-695,-1360],[-695,-1330],[-870,-1330]];
  assert.ok(huangpuWaterPolygon(main,[[[-825,-1358],[-730,-1358],[-730,-1332],[-825,-1332]]]));
  assert.ok(!huangpuWaterPolygon([[-1110,-2210],[-1090,-2210],[-1100,-2190]]));
});

test('tidal water levels connect continuously at the mouth and decay only within Suzhou Creek',()=>{
  let previous=1;
  for(let x=-850;x>=-1190;x--){
    const z=-2104+(x+900)*.47;
    assert.ok(wet(x,z),x);
    const weight=huangpuTideWeight(x,z);
    assert.ok(weight<=previous+1e-6 && previous-weight<.006,x);
    if(x===-850) assert.equal(weight,1);
    if(x===-1030) assert.ok(weight>.5 && weight<.6 && !huangpuChannel(x,z));
    previous=weight;
  }
  assert.equal(previous,0);
  assert.equal(huangpuTideWeight(-1030,-2090),0);
});

test('the Huangpu quay follows land-to-water transitions through the city, with open tile boundaries and confluences',()=>{
  let supported=0, count=0;
  for(const bank of huangpuBanks) for(let i=1;i<bank.length;i++){
    const [ax,az]=bank[i-1],[bx,bz]=bank[i];
    const x=(ax+bx)/2,z=(az+bz)/2,length=Math.hypot(bx-ax,bz-az);
    if(Math.abs(x)>3000 || z< -4600 || z>3600 || length<5) continue;
    count++;
    const dx=(bz-az)*3/length,dz=(ax-bx)*3/length;
    if(wet(x+dx,z+dz)!==wet(x-dx,z-dz)) supported++;
    // At the shared edge, a wall would cut across the Shanghai shipping channel.
    if(Math.abs(ax-bx)<.2 && Math.abs(ax/1024-Math.round(ax/1024))<.0002) assert.fail('tile wall');
    assert.ok(Math.hypot(x+890,z+2114)>37,'Suzhou mouth closure');
  }
  assert.ok(count>300);
  // Widths under 3 m at a handful of piers can leave both probe points wet.
  assert.ok(supported/count>.98);
});
