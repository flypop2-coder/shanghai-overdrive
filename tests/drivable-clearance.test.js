import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Course} from '../src/course.js';
import {CityNetwork} from '../src/city-network.js';
import {waterfrontStreetRows} from '../src/shanghai-architecture.js';
import {streetBuildingRows,streetTrees,streetBarriers,fixtureOffset} from '../src/drivable-clearance.js';

const json=f=>JSON.parse(readFileSync(new URL('../dist/assets/'+f,import.meta.url)));
const catalog=json('routes/catalog.json');
const courses=catalog.map(({id})=>new Course(json(id==='bund-lujiazui'?'track.json':'routes/'+id+'/track.json')));
const network=new CityNetwork(courses,catalog,json('city-world/network.json'));
function inside(p,ring) {
  let on=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [x,z]=ring[i],[xx,zz]=ring[j];
    if((z>p.z)!==(zz>p.z) && p.x<(xx-x)*(p.z-z)/(zz-z)+x) on=!on;
  }
  return on;
}
function clear(road,a,b,buildings,opposing=false) {
  let samples=0;
  for(let s=a;s<b;s+=.9) {
    const bank=opposing && road.parallelSection(s);
    const [l,r]=bank ? [bank.left+bank.leftMargin,bank.right-bank.rightMargin] : road.roadEdges(s);
    for(let lane=l+.08;lane<=r-.08;lane+=.26) {
      const p=road.at(s,lane);
      for(const [h,y,ring,,holes] of buildings)
        if(y<p.y+1.85 && h>p.y+.1) assert.ok(!inside(p,ring)||holes.some(hole=>inside(p,hole)),road.id+' '+s+' '+lane);
      samples++;
    }
  }
  assert.ok(samples>1000);
}
test('Ruijin Rd keeps its four running lanes past the frontages in both renderers',()=>{
  const city=json('routes/xintiandi-jingan/city.json'), road=network.road('xintiandi-jingan');
  const lot=city.buildings.find(b=>b[5]===859424160);
  const native=streetBuildingRows([lot]);
  const asTile=row=>[row[0],row[2],row[1],...row.slice(3)];
  assert.deepEqual(streetBuildingRows([asTile(lot)],true).map(asTile),native);
  assert.equal(native[0][0],lot[0]); assert.equal(native[0][5],lot[5]);
  assert.notDeepEqual(native[0][2],lot[2]);
  clear(road,1570,1665,native);
});
test('station buildings and historic facades remain while the roadway passes beside or underneath',()=>{
  const at=(route,ids)=>json('routes/'+route+'/city.json').buildings.filter(b=>ids.includes(b[5]));
  const outer=streetBuildingRows(at('outer-ring',[460289574]));
  assert.equal(outer[0][1],10.9); clear(network.road('outer-ring'),91173,91243,outer);
  const airport=at('pudong-airport',[108731268]); clear(network.road('pudong-airport'),5335,5570,airport,true);
  const old=at('yanan-central',[325227693,325227694]);
  clear(network.road('huaihai-east'),468,580,old);
});
test('trunks and bus shelters register in metres and ordinary fixtures retain their source positions',()=>{
  const tree=[-2636.90,179.90,8,4];
  assert.notDeepEqual(streetTrees([tree])[0].slice(0,2),tree.slice(0,2));
  assert.deepEqual(streetTrees([tree])[0].slice(2),tree.slice(2));
  assert.ok(fixtureOffset('bund-lujiazui','stop',1004.77,-1173.97));
  assert.equal(fixtureOffset('north-suzhou','stop',1004.77,-1173.97),undefined);
});

test('public side-street clearances keep the station roof above East Jiangwan Road',()=>{
  const tiles=json('city-world/tiles/index.json');
  const find=(id)=> {
    for(const [x,z] of tiles.tiles) {
      const row=json('city-world/tiles/'+x+'_'+z+'.json').b.find(b=>b[5]===id);
      if (row) return row;
    }
  };
  const station=find(144554242), fitted=streetBuildingRows([station],true);
  const roof=fitted.find(b=>b[2]>2.7);
  assert.ok(roof && roof[0]===station[0]);
  assert.deepEqual(roof[1],station[1]);
  assert.ok(fitted.some(b=>b[2]===station[2] && b[0]===roof[2] && b[1]!==station[1]));
  // Survey contacts on the three different sides of the real station.
  const contacts=[[-2015.23,-5308.60],[-2026.25,-5289.83],[-2030.90,-5270.84]];
  for(const [x,z] of contacts){
    const p={x,z};
    assert.ok(inside(p,station[1]));
    assert.ok(!fitted.some(row=>row[2]<2.35 && inside(p,row[1]) && !row[4].some(h=>inside(p,h))));
  }
});

test('the Raffles north service approach ends at the traced retail wing, leaving its outdoor paving',async ()=>{
  const {outdoorAsphalt}=await import('../src/retail-street-walls.js');
  const {Batch,WHITE}=await import('../src/city-geometry.js');
  const data=json('shanghai/hongkou/raffles-city-the-bund.json');
  const wing=data.retailWings.at(-1),batch=new Batch();
  assert.equal(outdoorAsphalt(batch,0),batch);
  const clip=outdoorAsphalt(batch,1101727311);
  const xs=wing.map(p=>p[0]), zs=wing.map(p=>p[1]);
  const loX=Math.min(...xs)-3,hiX=Math.max(...xs)+3;
  const loZ=Math.min(...zs)-3,hiZ=Math.max(...zs)+3;
  clip.quad([loX,0,loZ],[hiX,0,loZ],[hiX,0,hiZ],[loX,0,hiZ],WHITE);
  let visibleArea=0;
  for(let i=0;i<batch.p.length;i+=9) {
    const [x,,z,a,,b,c,,d]=batch.p.slice(i,i+9);
    visibleArea+=Math.abs((a-x)*(d-z)-(b-z)*(c-x))/2;
    assert.ok(!inside({x:(x+a+c)/3,z:(z+b+d)/3},wing));
  }
  const wingArea=Math.abs(wing.reduce((sum,[x,z],i)=>{
    const [a,b]=wing[(i+1)%wing.length]; return sum+x*b-z*a;
  },0))/2;
  assert.ok(Math.abs((hiX-loX)*(hiZ-loZ)-wingArea-visibleArea)<.01);
});


test('the Pudong roadside fence keeps its enclosure but opens across the public surface',()=>{
  const row=json('routes/pudong-airport/city.json').barriers.find(r=>r[1][0][0]===28892.9);
  const parts=streetBarriers([row]);
  assert.equal(parts.length,2);
  assert.deepEqual(parts[0][1].slice(0,-1),row[1].slice(0,-1));
  assert.deepEqual(parts[1][1].at(-1),row[1].at(-1));
  assert.ok(Math.hypot(...parts[0][1].at(-1).map((v,i)=>v-parts[1][1][0][i]))>3.5);
  const elevated=[row[0],row[1],row[2],1];
  assert.deepEqual(streetBarriers([elevated]),[elevated]);
});


test('adjacent Lingang building wings retain their own walls when their first vertex is shared',()=>{
  const rows=json('routes/dishu-disney/city.json').buildings.filter(b=>b[5]===19847830);
  assert.equal(rows.length,2);
  assert.deepEqual(rows[0][2][0],rows[1][2][0]);
  for(const row of rows){
    const low=Math.min(...row[2].map(p=>p[1]))-.01, high=Math.max(...row[2].map(p=>p[1]))+.01;
    const fitted=streetBuildingRows([row]);
    assert.ok(fitted.length);
    assert.ok(fitted.every(b=>b[2].every(p=>p[1]>=low && p[1]<=high)));
  }
});


test('the waterfront renderer leaves the mapped passage under New Continental Plaza open',()=>{
  const plaza=json('shanghai/districts.json').buildings.find(b=>b.id==='r13024713');
  const point={x:1655.44,z:-621.50}, floors=waterfrontStreetRows(plaza,plaza.h,plaza.base??.08);
  assert.ok(inside(point,plaza.poly[0][0]));
  const occupied=floors.filter(b=>inside(point,b[2]) && !b[4].some(h=>inside(point,h)));
  assert.ok(occupied.length && occupied.every(b=>b[1]>2.7));
  assert.ok(occupied.some(b=>b[0]===plaza.h && b[2]===plaza.poly[0][0]));
});
