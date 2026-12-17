import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {directory} from '../src/shanghai1936/directory.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {openDoors,directions,nearDoor} from '../src/shanghai1936/venues.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors} from '../src/shanghai1936/room.js';
import {point,roof} from '../src/shanghai1936/foochow-plan.js';
import {renderFronts} from '../src/shanghai1936/foochow-street.js';
import {seats} from '../src/shanghai1936/foochow-rooms.js';
import {streetSigns} from '../src/shanghai1936/stations.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net),smc=plots.monuments.find(q=>q.id==='municipal');
plots.district=commercialDistrict(net,plots);
const venues=openDoors(net,plots),index=directory(net,plots,venues);
const {surfaces:{at}}=periodSpace(net,plots);
const {lots,places,routes,views}=plots.foochow;
const floor=({x,z},height=0)=>at(x,z,0,height,.26,1.78,true);
function clear(p){
 const {x,z}=p;
 assert.ok(net.support(x,z,true)>.29,'walkway '+x+','+z);
 assert.equal(floor(p).blocked,false,'building '+x+','+z);
 assert.ok(!net.wet(x,z));
}
function route(path){
 for(let j=1;j<path.length;j++){
  const a=path[j-1],b=path[j],steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*5);
  for(let i=0;i<=steps;i++)clear({x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps});
 }
}

test('book markets, press street and the four-way junction have separate non-intersecting footprints',()=>{
 assert.equal(lots.filter(q=>q.key==='row').length,171);
 assert.equal(places.length,21);
 assert.equal(views.length,7);
 const one=key=>lots.find(q=>q.key===key);
 assert.ok(one('commercial').z>one('chunghwa').z);
 assert.ok(one('kwe').z>one('editors').z);
 assert.ok(one('shenbao').z>one('sinwan').z);
 assert.ok(one('metropole').x>smc.x);
 assert.equal(index.search('棋盘街')[0].label,'棋盘街书市');
 assert.ok(index.search('棋盘街').some(v=>v.id==='chunghwa'));
 assert.equal(index.search('汉口路309号')[0].id,'shenbao');
 for(const q of lots){
  for(const other of plots.slots.near(q.x,q.z,89)){
   if(other!==q)assert.ok(!overlaps(q,other,.04),q.key+' with '+other.key);
  }
 }
});
test('all addresses and reverse views have a drive and a continuous final walk',()=>{
 const signs=streetSigns(net);
 for(const o of [...places,...views]){
  assert.equal(index.search(o.label).filter(q=>q.label===o.label).length,1,o.label);
  assert.ok(net.support(o.x,o.z)>1.72,o.label);
  assert.ok(directions(o)(net.visits[0])?.distance>0,o.label);
  route([o,...o.approach,o.door||o.stroll]);
  clear(o.stroll);
  if(o.id){
   assert.equal(nearDoor(venues,{...o.stroll,foot:true}),o);
   assert.ok(net.support(o.exit.x,o.exit.z)<0);
   clear(o.exit);
   route([o.door,o.stroll]);
  }
  assert.ok(signs.every(q=>q.lines||Math.hypot(q.x-o.stroll.x,q.z-o.stroll.z)>=2.91));
 }
 for(const line of routes){
  const ends=[];
  for(let i=0;i<line.length;i+=2)ends.push({x:line[i],z:line[i+1]});
  route(ends);
 }
});
test('setbacks, curved corners and the arched theatre roof have separate landable heights',()=>{
 for(const q of lots.filter(q=>q.tiers)){
  assert.equal(q.tiers.at(-1).n,q.key==='development'?18:14);
  const a=point(q,-q.corner*(q.w/2-2),-q.d/2+3);
  const b=point(q,q.corner*(q.w/2-13),q.d/2-13);
  const corner=point(q,q.corner*(q.w/2-2),q.d/2-2);
  assert.ok(floor(b,100).floor>floor(a,100).floor+11,q.key);
  assert.equal(floor(corner,100).floor,0);
 }
 const q=lots.find(a=>a.key==='tienchan');
 assert.equal(roof(q,0,0,0),22.74);
 assert.ok(floor(q,32).floor>floor(point(q,18,0),32).floor+1);
 const t=lots.find(a=>a.key==='tahTung');
 assert.ok(Math.abs(floor(point(t,t.w/2-5,t.d/2-5),35).floor-25.64)<1e-6);
});
test('day and night geometry stays off streets, including fixed awnings and posts',()=>{
 for(const night of [false,true]){
  const h=hall(),p=new T.Vector3(),m=new T.Matrix4();
  h.sign=()=>{};h.window=()=>{};
  renderFronts(h,lots,night);h.finish();
  let count=0,min=Infinity;
  h.root.traverse(child=>{
   if(!child.isMesh)return;
   const pos=child.geometry.attributes.position;
   for(let k=0;k<(child.isInstancedMesh?child.count:1);k++){
    if(child.isInstancedMesh)child.getMatrixAt(k,m);
    for(let j=0;j<pos.count;j++){
     p.fromBufferAttribute(pos,j).applyMatrix4(m);
     assert.ok(Number.isFinite(p.x+p.y+p.z));
     if(p.y>6.6)continue;
     min=Math.min(min,-net.support(p.x,p.z));count++;
    }
   }
  });
  assert.ok(count>10000&&min>.36,count+' vertices, clearance '+min);
  disposeObjects(h.root);
 }
});
test('four tiers, continuous curtain motion, independent sleeves and isolated visitor keepsakes',()=>{
 assert.equal(seats({actor(){},box(){},ball(){}}),3917);
 const book={},slips=[];
 for(const key of ['tienchan','worldBook','shenbao','chunghwa','metropole']){
  const h=hall();h.sign=()=>{};interiors[key](h);
  for(const a of h.actions){
   let entered=!a.use;
   a.use?.({book,inspect(){entered=true;},receipt(...v){slips.push(v);}});
   assert.ok(entered);
   const run=()=>{
    for(const move of h.animations)move(4,.01,{book,activity:a.id,elapsed:3.6,playing:true});
   };
   run();
   if(a.id==='opera'){
    const before=h.root.children.map(o=>o.quaternion.clone());
    run();
    h.root.children.forEach((o,i)=>assert.ok(o.quaternion.angleTo(before[i])<.00001));
   }
  }
  disposeObjects(h.root);
 }
 assert.ok(book.parcel&&book.bound&&book.proofRead&&book.admission&&book.registered&&book.printed);
 assert.ok(slips.length>=7);
});
