import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {directory} from '../src/shanghai1936/directory.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {openDoors,nearDoor,directions} from '../src/shanghai1936/venues.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors,aisle,walkable} from '../src/shanghai1936/room.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

import {site,paths,gridPoint,wenPassage,wenRoof} from '../src/shanghai1936/wenmiao-plan.js';
import {town} from '../src/shanghai1936/wenmiao-street.js';

const raw=gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)));
const source=JSON.parse(raw);
const n=atlas(source);
const p=setPlots(n);
p.district=commercialDistrict(n,p);
const venues=openDoors(n,p),index=directory(n,p,venues);
const {surfaces:{at}}=periodSpace(n,p);

function clear(x,z){
 assert.ok(n.support(x,z,true)>.295,'no walking surface '+x+','+z);
 assert.equal(at(x,z,0,0,.26,1.78,true).blocked,false,'wall '+x+','+z);
}

test('revisiting town preserves survey roads and route assignments',()=>{
 assert.deepEqual(source,JSON.parse(raw));
 const again=atlas(source);
 assert.deepEqual(again.plan.roads,n.plan.roads);
 assert.deepEqual(again.plan.services,n.plan.services);
});
function inspectPath(path){
 for(let j=2;j<path.length;j+=2){
  const [u,v,U,V]=path.slice(j-2,j+2),m=Math.ceil(Math.hypot(U-u,V-v)*2);
  for(let i=0;i<=m;i++){
   const {x,z}=site(u+(U-u)*i/m,v+(V-v)*i/m);
   assert.ok(!n.wet(x,z));clear(x,z);
  }
 }
}

test('Wenmiao, the municipal zoo and Penglai market have distinct, reachable lots',()=>{
 assert.equal(p.wen.places.length,18);
 assert.equal(p.wen.lots.length,42);
 assert.equal(p.wen.lots.filter(q=>q.key==='shops').length*12,144);
 for(const q of p.wen.lots)for(const a of p.slots.at(q.x,q.z)){
  if(q!==a&&!a.precinct)assert.ok(!overlaps(q,a,.14),q.key+' '+a.key);
 }
 for(const o of p.wen.places){
  assert.equal(index.search(o.label).filter(r=>r.label===o.label).length,1,o.label);
  assert.ok(directions(o)(n.visits[0])?.distance>0,o.label);
  if(o.stroll)clear(o.stroll.x,o.stroll.z);
  if(!o.id)continue;
  assert.equal(nearDoor(venues,{...o.stroll,foot:true})?.id,o.id);
  inspectPath([...gridPoint(o.x,o.z),...o.approach.flat(),...gridPoint(o.door.x,o.door.z)]);
 }
});

test('paths cross the dry part of the bridge and pass underneath gates',()=>{
 for(const [, ...path] of paths)inspectPath(path);
 for(const [u,v] of [[-48,-8],[-48,-42.2],[11,-8],[-22,10.781],[-10.747,122.055]]){
  const {x,z}=site(u,v),level=wenPassage(x,z);
  assert.ok(level>3&&level<6);
  assert.equal(wenRoof(x,z,.15,0),0);
  assert.ok(wenRoof(x,z,.15,level)>level);
  clear(x,z);
 }
});

test('nearby street and garden models load once and keep low geometry outside every road',()=>{
 const scene=new T.Scene(),update=town(scene,false);
 for(const q of p.wen.lots)update(q.x,q.z);
 scene.updateMatrixWorld(true);
 const blocks=scene.children;
 const point=new T.Vector3(),m=new T.Matrix4();
 let min=Infinity,checked=0;
 for(const block of blocks)block.traverse(o=>{
  if(!o.isMesh)return;
  const a=o.geometry.attributes.position;
  for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){
   if(o.isInstancedMesh){o.getMatrixAt(k,m);m.premultiply(o.matrixWorld);}
   else m.copy(o.matrixWorld);
   for(let i=0;i<a.count;i++){
    point.fromBufferAttribute(a,i).applyMatrix4(m);
    assert.ok(Number.isFinite(point.x+point.y+point.z));
    if(point.y>6.6)continue;
    min=Math.min(min,-n.support(point.x,point.z));checked++;
   }
  }
 });
 assert.ok(checked>100000&&min>1,'clearance '+min);
 const count=blocks.length;
 update(0,0);assert.ok(blocks.every(o=>!o.visible));
 for(const q of p.wen.lots)update(q.x,q.z);
 assert.equal(scene.children.length,count);
 disposeObjects(scene);
});
function make(id,level=1){
 const h=hall();h.level=level;h.venue=venues.find(v=>v.id===id);
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 interiors[id](h);h.get=key=>h.actions.find(a=>a.id===key);
 return h;
}
test('catalogue and both observation cards require their individual exhibits',()=>{
 const book={};let notes=0;
 const ctx={book,inspect(){},message(){},receipt(){notes++;}};
 make('newsroom').get('catalogSlip').use(ctx);
 assert.equal(book.studyNote,true);
 for(const [id,end,flag,steps] of [
  ['classics','orderBook','naturalHistory',['cards']],
  ['ritual','ritualList','bronzeDone',['bronzeDing','bronzeGui','bronzeHu']],
  ['specimens','collect','zooVisit',['eggCase','wingCase','quillCase']]
 ]){
  const h=make(id);
  for(const k of steps){
   h.get(end).use(ctx);assert.ok(!book[flag]);
   h.get(k).use(ctx);
  }
  h.get(end).use(ctx);assert.ok(book[flag]);
 }
 assert.equal(notes,4);
});
test('all four interiors can be explored on foot, including the route between exhibits',()=>{
 for(const [id,count] of [['newsroom',1],['ritual',1],['classics',1],['specimens',1]]){
  const list=Array.from({length:count},(_,i)=>make(id,i+1));
  for(const h of list){
   const start=h.spawn||{x:0,z:h.entry||10.9};
   assert.ok(walkable(h,start.x,start.z));
   for(const a of h.actions){
    const end=aisle(h,start,a)?.at(-1)||start;
    assert.ok(Math.hypot(end.x-a.x,end.z-a.z)<a.radius,a.id);
    for(const b of h.actions)if(a!==b)assert.ok(aisle(h,end,b),a.id+' to '+b.id);
   }
  }
 }
});
