import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {openDoors,directions} from '../src/shanghai1936/venues.js';
import {directory} from '../src/shanghai1936/directory.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {local,townBlocks} from '../src/shanghai1936/zikawei-plan.js';
import {hall} from '../src/shanghai1936/hall.js';
import {aisle,walkable,interiors} from '../src/shanghai1936/room.js';

const n=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(n),places=plots.sicca,doors=openDoors(n,plots),space=periodSpace(n,plots);
const {search}=directory(n,plots,doors),bund=n.visits.find(o=>o.label==='外滩');
const lot=s=>places.find(v=>v.sicca===s).siteCenter;
function roof(q,u,v){
 const {x,z}=local(q,u,v);
 return space.surfaces.at(x,z,0,90,.4,1.8,false).floor;
}
test('Zikawei destinations can be found by name, driven to from the Bund and reached from the kerb',()=>{
 assert.equal(places.length,17);
 const blocks=places.flatMap(o=>o.annex?[o.siteCenter,o.annex]:[o.siteCenter]);
 for(const q of blocks){
  assert.ok(townBlocks[q.sicca]);
  assert.ok(!n.wet(q.x,q.z),q.name);
  assert.ok(![...plots.slots.near(q.x,q.z,111)].some(b=>b!==q&&overlaps(q,b)),q.name);
 }
 for(const o of places){
  assert.equal(search(o.label)[0]?.label,o.label);
  assert.equal(o.e.name,o.road);
  const trip=directions(o)(bund);assert.ok(trip?.distance>1000,o.label);
  assert.ok(directions(bund)(o).distance>1000);
  const w=o.walk;
  for(let d=0;d<w.len-.5;d+=.27){
   const x=w.x+w.u*d,z=w.z+w.v*d;
   assert.ok(!n.wet(x,z)&&n.support(x,z,true)>.2&&space.walkSurfaces.sample(x,z,0),o.label+' '+d);
  }
 }
 assert.equal(search('崇思楼')[0].sicca,'college');
 assert.equal(search('徐汇大书房')[0].id,'bibliotheca');
 for(const [alias,id]of [['徐家匯圖書館','bibliotheca'],['聖依納爵主教座堂','ignatius']]){
  assert.deepEqual(search(alias).map(o=>o.id),[id]);
 }
});
test('the tram terminus is on the north bank with continuous decks on the way to both campuses',()=>{
 const stop=n.tram.stations.find(v=>v.platform.x===-5927&&v.platform.z===3351);
 assert.ok(stop&&!n.wet(stop.x,stop.z));
 for(const name of ['徐家汇桥','圣母院便桥','土山湾便桥','天钥桥','肇嘉浜便桥']){
  const route=n.edges.filter(e=>e.name===name);
  assert.ok(route.length&&route.every(e=>e.bridge),name);
  let water=0;
  for(const e of route)for(let k=0;k<e.len;k+=.48){
   const x=e.x+e.u*k,z=e.z+e.v*k;
   if(n.wet(x,z))water++;
   assert.ok(n.support(x,z)>1.29&&space.walkSurfaces.sample(x,z,0),name);
  }
  assert.ok(water>10,name);
 }
});
test('cross-shaped nave, spires, weather mast and open yards have distinct landing levels',()=>{
 const church=lot('ignatius');
 for(const s of [-1,1]){
  assert.ok(Math.abs(roof(church,s*10.5,36.75)-57)<.001);
  assert.equal(roof(church,s*19,0),0);
  assert.ok(roof(church,s*19,-17)>21);
 }
 assert.equal(roof(church,0,0),27);
 assert.equal(roof(lot('observatory'),0,0),35);
 assert.equal(roof(lot('major'),19,-5),0);
 assert.ok(roof(lot('major'),0,-12)>19);
 for(const key of ['carmel','tousewe'])assert.equal(roof(lot(key),0,0),0);
 assert.equal(roof(lot('bibliotheca'),0,0),14);
});
test('both staircases lead from road level to the station platform and back',()=>{
 const q=lot('sicca');
 for(const s of [-1,1]){
  const way=[];
  for(let i=0;i<=100;i++)way.push(local(q,s*(15-.05*i),-13));
  for(let i=1;i<=90;i++)way.push(local(q,s*10,-13-.1*i));
  let y=0;
  for(const p of way.concat(way.slice().reverse())){
   const floor=space.walkSurfaces.sample(p.x,p.z,y);
   assert.ok(floor,JSON.stringify(p));
   assert.ok(Math.abs(floor.y-y)<.205);y=floor.y;
   if(p===way.at(-1))assert.equal(y,.65);
  }
  assert.equal(y,0);
 }
});
test('the introduction applies to manual entry and guided visits, with a continuous stair to the Western room',()=>{
 const h=hall(),book={};
 for(const k of ['box','ball','rod','cyl','quad','sign'])h[k]=()=>{};
 interiors.bibliotheca(h);
 const route=k=>h.route(k,book,()=>{});
 assert.ok(!h.admit(0,11,book));assert.equal(route('gallery'),'introduce');
 let view=0;
 for(const a of h.actions){
  if(a.id!=='gallery')assert.equal(route('gazetteer'),a.id);
  const read=()=>a.use({book,inspect:()=>view++,receipt:()=>{}});
  read();const before=book.introduced;read();assert.equal(book.introduced,before);
  assert.ok(h.admit(0,11,book));
  assert.equal(route('gallery'),'gallery');
 }
 assert.equal(view,8);
 const goal=h.actions.at(-1),path=aisle(h,{x:0,z:11},goal);
 let y=0;
 for(const {x,z}of path){
  const h2=h.elevation(x,z);assert.ok(Math.abs(h2-y)<.2);y=h2;
 }
 assert.ok(Math.abs(y-4.32)<.01);
 assert.ok(!walkable(h,3,-4));
});
