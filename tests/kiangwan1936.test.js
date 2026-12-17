import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots} from '../src/shanghai1936/parcels.js';
import {openDoors,directions} from '../src/shanghai1936/venues.js';
import {directory} from '../src/shanghai1936/directory.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {civicLots,arena} from '../src/shanghai1936/civic-plan.js';
import {runnerPoint} from '../src/shanghai1936/civic-works.js';
import {library} from '../src/shanghai1936/library.js';
import {hall} from '../src/shanghai1936/hall.js';
import {aisle} from '../src/shanghai1936/room.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net),venues=openDoors(net,plots);
const {search}=directory(net,plots,venues);
const surface=periodSpace(net,plots).surfaces;

test('all five roads meet at one node and the new district can be reached from the Bund',()=>{
 const five=[...net.nodes.values()].find(n=>n.x===1451&&n.z===-8406);
 assert.deepEqual(five.arms.map(a=>a.e.name).sort(),['淞沪路','翔殷西路','翔殷路','黄兴路','其美路'].sort());
 for(const [term,name] of [['邯郸路','翔殷西路'],['四平路','其美路'],['恒仁路','府前右路'],['民星路','五权路']]){
  assert.ok(search(term).some(q=>q.label===name),term);
 }
 assert.ok(!net.edges.some(e=>e.name==='新市路'&&e.bridge&&e.len>55));
 const drive=directions(net.visits[0]);
 assert.equal(plots.civic.length,11);
 assert.deepEqual(plots.civic.map(q=>q.civic),civicLots.map(q=>q[0]));
 for(const o of plots.civic){
  assert.equal(search(o.label)[0],o);
  assert.ok(drive(o)?.distance>0,o.label);
  assert.ok(net.support(o.x,o.z)>1.1,o.label);
  const p=o.walk;
  for(let i=0;i<p.len-.5;i+=.5){
   const x=p.x+p.u*i,z=p.z+p.v*i;
   assert.ok(net.support(x,z,true)>.2,o.label);
   assert.ok(!net.wet(x,z),o.label+' '+i);
  }
  if(o.stroll)assert.ok(net.support(o.stroll.x,o.stroll.z,true)>1);
 }
});

test('east gate is walkable under the arch and both the track and the infield stay open to the sky',()=>{
 const {x,z}=arena;
 for(let i=0;i<=109;i++){
  assert.ok(net.support(x+i,z,true)>.4);
  assert.equal(surface.at(x+i,z,0,0,.4,1.9,true).blocked,false);
 }
 const gate=surface.at(x+83,z,0,0,.4,1.9,true);
 assert.equal(gate.floor,0);
 assert.ok(gate.ceiling>3&&gate.ceiling<5);
 assert.equal(surface.at(x+83,z,0,24,.4,1.9,true).floor,20);
 assert.equal(surface.at(x+83,z+32,0,0,.4,1.9,true).blocked,true);
 const turf=plots.civic.find(o=>o.civic==='turf');
 assert.equal(surface.at(turf.siteCenter.x,turf.siteCenter.z,0,63,.4,1.9,true).floor,0);
 assert.equal(surface.at(x,z,0,63,.4,1.9,true).floor,0);
});

test('the eight lanes follow the 500 m inner circuit without a discontinuity at either bend',()=>{
 assert.ok(Math.abs(4*arena.half+2*Math.PI*arena.track-500)<1e-6);
 for(let i=0;i<8;i++){
  const length=500+Math.PI*2*1.22*(i+.5);
  const first=runnerPoint(i,0);
  let prev=first;
  for(let j=1;j<=2000;j++){
   const [u,y,v]=runnerPoint(i,length*j/2000);
   const travel=Math.hypot(u-prev[0],v-prev[2]);
   assert.ok(Math.abs(travel-length/2000)<.001);
   assert.ok(net.support(arena.x+v,arena.z-u,true)>5);
   prev=[u,y,v];
  }
  assert.ok(Math.hypot(first[0]-prev[0],first[2]-prev[2])<1e-6);
 }
});

test('1936 reading card, index, written slip and stack service require the previous step',()=>{
 const h=hall(),book={},receipts=[],redirect=[];
 for(const key of ['box','cyl','rod','ball','sign','lamp'])h[key]=()=>{};
 library(h);
 const use=id=>h.actions.find(a=>a.id===id).use({
  book,receipt:(...r)=>receipts.push(r),message(){},walkTo:name=>redirect.push(name)
 });
 use('borrow');assert.equal(redirect.pop(),'card');
 use('card');use('papers');use('journals');use('card');
 assert.equal(book.library,1);
 use('study');assert.equal(redirect.pop(),'catalogue');
 use('catalogue');use('borrow');assert.equal(redirect.pop(),'slip');
 use('slip');use('study');assert.equal(redirect.pop(),'borrow');
 use('borrow');use('study');
 assert.equal(book.library,5);
 assert.match(receipts.at(-1)[1],/五帝/);
 const path=aisle(h,{x:0,z:h.entry},h.actions.find(a=>a.id==='catalogue'));
 let y=0;
 for(const p of path){
  const next=h.elevation(p.x,p.z);
  assert.ok(next>=y&&next-y<.21);y=next;
 }
 assert.equal(y,4.4);
});

test('three flights meet the municipal plinth without a sudden drop or a pass-through rail',()=>{
 for(const x of [2398.4,2404,2409.6]){
  let height=0;
  for(let i=0;i<=252;i++){
   const z=-9901-i*.048;
   const floor=surface.at(x,z,0,height,.4,1.85,true).floor;
   assert.ok(net.support(x,z,true)>.25);
   assert.ok(floor>=height&&floor-height<.19);
   height=floor;
  }
  assert.ok(height>6.3&&height<6.5);
 }
 assert.ok(net.support(2406.8,-9906,true)<0);
});
