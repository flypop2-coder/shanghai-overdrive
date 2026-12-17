import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {directory} from '../src/shanghai1936/directory.js';
import {openDoors,nearDoor} from '../src/shanghai1936/venues.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors,aisle,walkable} from '../src/shanghai1936/room.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';
import {drawJoffre,joffreStreet} from '../src/shanghai1936/joffre-street.js';
import {pelota} from '../src/shanghai1936/joffre-court.js';
import {terrace,world,top,cupolas} from '../src/shanghai1936/joffre-plan.js';
import {point} from '../src/shanghai1936/foochow-plan.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net);
plots.district=commercialDistrict(net,plots);
const venues=openDoors(net,plots),index=directory(net,plots,venues);
const {surfaces:{at}}=periodSpace(net,plots);
const {places,views,lots,byKey}=plots.joffre;
const sites=[...places,...views];
test('late 1936 shop names, street numbers and separate cinema and hotel visits',()=>{
 assert.equal(places.length,16);
 assert.equal(views.length,11);
 for(const a of sites){
  assert.equal(index.search(a.label).filter(o=>o.label===a.label).length,1,a.label);
  if(a.id)assert.equal(nearDoor(venues,{...a.door,foot:true})?.id,a.id);
  assert.ok(net.support(a.x,a.z)>1.6,a.label+' parking');
  assert.ok(net.support(a.stroll.x,a.stroll.z,true)>.21,a.label+' on foot');
  assert.ok(!at(a.stroll.x,a.stroll.z,0,0,.236,1.74,true).blocked,a.label+' view');
 }
 for(const [word,label] of [['Tchakalian Brothers','老大昌'],['淮海坊64号','霞飞坊六十四号'],['上海柴拉报','上海柴拉报编辑部'],['新乐路55号','圣母大堂'],['霞飞路795号','文艺复兴咖啡馆'],['国泰电影院','国泰大戏院']])
  assert.ok(index.search(word).some(a=>a.label===label),word);
 assert.equal(plots.monuments.filter(q=>q.id==='guotai').length,1);
 assert.notEqual(venues.find(a=>a.id==='cathay').label,venues.find(a=>a.id==='guotai').label);
});
function walk(A,B){
 const N=Math.ceil(Math.hypot(A.x-B.x,A.z-B.z)*4);
 for(let i=0;i<=N;i++){
  const x=A.x+(B.x-A.x)*i/N,z=A.z+(B.z-A.z)*i/N;
  assert.ok(net.support(x,z,true)>.17,'pavement '+x+' '+z);
  assert.ok(!at(x,z,0,0,.236,1.74,true).blocked,'passage '+x+' '+z);
 }
}
test('all three traverses, No. 64 courtyard and both through exits clear on foot',()=>{
 for(const a of places.filter(a=>a.id)){
  let prev=a;
  for(const dest of a.approach.concat(a.door)){walk(prev,dest);prev=dest;}
 }
 walk(world(76,10),terrace(0,118));
 for(const z of [74.725,95.466,116.207])walk(terrace(-21,z),terrace(119,z));
 walk(terrace(0,117),terrace(51,117));walk(terrace(51,117),terrace(51,179));
 const q=byKey.get('joffreEast1');
 assert.equal(q.first+q.entry.index,64);
 assert.equal(top(q,q.entry.u,q.d/2-.07,.233),0);
 assert.ok(top(q,q.entry.u+q.pitch,q.d/2-.07,.233)>1.6);
 assert.equal(top(q,0,-1.655),q.h+q.rise);
 for(const [key,floors] of [['joffreEast1',3],['lai10',4],['fen0',5],['astrid',8]])assert.equal(byKey.get(key).f,floors);
});
test('lots stay out of adjacent buildings and streets, including the corner cuts and the five domes',()=>{
 assert.ok(lots.length>750);
 for(const q of lots){
  for(const b of plots.slots.near(q.x,q.z,130))if(q!==b)assert.ok(!overlaps(q,b,.1),q.key+' & '+b.key);
  for(const [u,v] of q.polygon||[[-q.w/2,-q.d/2],[q.w/2,-q.d/2],[q.w/2,q.d/2],[-q.w/2,q.d/2]]){
   const {x,z}=point(q,u,v);
   assert.ok(net.support(x,z)< -2.1,q.key+' edge');
  }
 }
 const q=byKey.get('mother');
 assert.equal(cupolas.length,5);
 for(const [x,z,,y,H,t]of cupolas)assert.equal(top(q,x,z),y+H+t);
 assert.equal(top(q,16,16),0);
 assert.equal(top(byKey.get('astrid'),13.8,16),0);
 assert.equal(top(byKey.get('tchaka'),-13.1,10),0);
});
function space(id,level=1){
 const h=hall();h.level=level;h.book={};
 h.sign=h.screen=()=>{};
 interiors[id](h);
 return h;
}
function validate(h){
 h.finish();
 h.root.traverse(o=>{
  if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite),o.name);
 });
 disposeObjects(h.root);
}
test('day and night street batches stay finite across all elevations',()=>{
 for(const night of [false,true]){
  const h=hall();h.shingle=h.poster=h.window=h.sign=()=>{};
  drawJoffre(h,lots,night);validate(h);
 }
});
test('the flight of the pelota is continuous at both walls, bounces and exchanges',()=>{
 for(let j=0;j<2;j++){
  const start=j*2.187;
  for(const k of [0,.779,1.726,2.187]){
   const a=pelota(start+k+4.374-.00001),b=pelota(start+k+4.374+.00001);
   assert.ok(Math.hypot(...a.map((x,i)=>x-b[i]))<.001);
  }
  assert.ok(Math.abs(pelota(start+.779)[2]+27.901)<.00001);
  assert.ok(Math.abs(pelota(start+1.726)[1]-.069)<.00001);
 }
 for(let t=0;t<4.375;t+=.001){
  const [x,y,z]=pelota(t);
  assert.ok(x>-.9&&x<12.1&&y>.068&&z>=-28&&z<=28);
 }
});
test('all ground and upper floor interactions have safe approaches and returns',()=>{
 for(const [id,level,count] of [['guotai',1,4],['tchaka',1,4],['renaiss',1,4],['renaiss',2,2],['auditorium',1,4],['auditorium',2,2],['mother',1,4],['joffre64',1,4],['joffre64',2,4],['joffre64',3,2]]){
  const h=space(id,level),start=h.spawn??{x:0,z:h.entry};
  assert.equal(h.actions.length,count,id);
  if(h.rows)assert.equal(h.rows.reduce((sum,a)=>sum+a.rows*a.n,0),1100);
  for(const a of h.actions){
   const msg=id+' '+level+' '+a.id;
   assert.ok(walkable(h,a.x,a.z),msg);
   const path=aisle(h,start,a);
   assert.ok(path?.length,msg);
   if(a.transfer){
    const {p,level:other}=a.transfer,room=space(id,other);
    assert.ok(walkable(room,p.x,p.z),msg+' arrival');
    for(const dest of room.actions)assert.ok(aisle(room,p,dest),msg+' to '+dest.id);
    disposeObjects(room.root);
   }
   for(const cb of h.animations)cb(15,.016,{activity:a.id,book:{},elapsed:1.5});
  }
  validate(h);
 }
});
test('street sectors swap detail and silhouettes without stacking or rebuilding',()=>{
 const nodes=[];
 const update=joffreStreet(()=>{const group={visible:true,traverse(){}};nodes.push(group);return group;},null,plots.joffre,false);
 const pos=world(190,0);
 update(pos.x,pos.z);
 const count=nodes.filter(o=>o.visible).length;
 assert.ok(count>=3);
 update(0,0);assert.ok(!nodes.some(o=>o.visible));
 update(pos.x,pos.z);
 assert.equal(nodes.filter(o=>o.visible).length,count);
 const n=nodes.length;
 update(0,0);update(pos.x,pos.z);assert.equal(nodes.length,n);
});
