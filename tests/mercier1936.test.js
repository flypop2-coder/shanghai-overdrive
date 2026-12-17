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

import {point as site,local as gridPoint,folds,paths,shops} from '../src/shanghai1936/mercier-plan.js';
import {mercierStreet as town} from '../src/shanghai1936/mercier-street.js';
import {match} from '../src/shanghai1936/mercier-tennis.js';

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

function inspectPath(path){
 for(let j=2;j<path.length;j+=2){
  const [u,v,U,V]=path.slice(j-2,j+2),m=Math.ceil(Math.hypot(U-u,V-v)*2);
  for(let i=0;i<=m;i++){
   const {x,z}=site(u+(U-u)*i/m,v+(V-v)*i/m);
   assert.ok(!n.wet(x,z));clear(x,z);
  }
 }
}

test('Rue Mercier has two gardens, a folded apartment facade, one high tower and four entrances',()=>{
 assert.equal(p.mercier.places.length,13);
 assert.equal(p.mercier.places.filter(o=>o.id).length,4);
 assert.equal(p.mercier.lots.length,16);
 assert.equal(p.mercier.lots.filter(o=>o.key==='shops').length,shops.length);
 assert.equal(p.mercier.lots.filter(o=>o.key==='fold').length,folds.length);
 assert.equal(p.mercier.lots.filter(o=>o.h===78).length,1);
 for(const [, ...path] of paths)inspectPath(path);
 for(const q of p.mercier.lots)for(const a of p.slots.at(q.x,q.z)){
  if(!a.mercier&&!a.precinct)assert.ok(!overlaps(q,a,.14),q.key+' '+a.key);
 }
 for(const o of p.mercier.places){
  assert.equal(index.search(o.label).filter(r=>r.label===o.label).length,1,o.label);
  assert.ok(directions(o)(n.visits[0])?.distance>0,o.label);
  if(o.stroll)clear(o.stroll.x,o.stroll.z);
  if(!o.id)continue;
  assert.equal(nearDoor(venues,{...o.stroll,foot:true})?.id,o.id);
  inspectPath([...gridPoint(o.x,o.z),...o.approach.flat(),...gridPoint(o.door.x,o.door.z)]);
 }
});

test('nearby street and garden models load once and keep low geometry outside every road',()=>{
 const scene=new T.Scene(),update=town(scene,false);
 for(const q of p.mercier.lots)update(q.x,q.z,0,false);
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
 assert.ok(checked>100000&&min>.2,'clearance '+min);
 const count=blocks.length;
 update(0,0);assert.ok(blocks.every(o=>!o.visible));
 for(const q of p.mercier.lots)update(q.x,q.z,0,false);
 assert.equal(scene.children.length,count);
 disposeObjects(scene);
});
function make(id,level=1){
 const h=hall();h.level=level;h.venue=venues.find(v=>v.id===id);
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 interiors[id](h);h.get=key=>h.actions.find(a=>a.id===key);
 return h;
}
test('the two towers remain in view at a distance without duplicate shells',()=>{
 const scene=new T.Scene(),update=town(scene,false);
 const atDistance=d=>{
  const {x,z}=site(d-1,139); update(x,z,0,false);
  return scene.children.filter(o=>o.visible).map(o=>o.name);
 };
 assert.deepEqual(atDistance(945),['华懋公寓','峻岭公寓']);
 assert.deepEqual(atDistance(998),['迈尔西爱路远景']);
 assert.deepEqual(atDistance(1500),['迈尔西爱路远景']);
 assert.deepEqual(atDistance(1850),[]);
 assert.deepEqual(atDistance(870),['华懋公寓','峻岭公寓']);
 disposeObjects(scene);
});

test('each return meets the racket, clears the net and bounces in the opposite court',()=>{
 const parent=new T.Group(),play=match(parent),court=parent.children[0];
 const root=court.children[0],ball=root.children[2];
 const sample=t=>{play(-42,151,t);return ball.position;};
 for(let i=0;i<=8;i++){
  const t=i*1.442,p=sample(t),r=root.children[i%2].children.find(o=>o.name==='arm'&&o.position.x>0);
  const bat=r.children[0].children.at(-1);
  assert.ok(bat.localToWorld(new T.Vector3(.491,0,0)).distanceTo(court.localToWorld(p.clone()))<.001);
  assert.ok(sample(t+.721).y>1.02);
  const floor=sample(t+1.123);
  assert.ok(Math.abs(floor.y-.01)<1e-4);
  assert.ok(Math.abs(floor.x)<4.115&&Math.abs(floor.z)<11.885);
  assert.ok(floor.z*(i%2?-1:1)>0);
 }
 play(900,700,0);
 assert.equal(root.visible,false);
 disposeObjects(parent);
});

test('cloth selection invalidates old tailoring, and a receipt needs a completed dress',()=>{
 let notes=0;
 const h=make('modes'),book={},ctx={book,t:23,inspect(){},message(){},receipt(){notes++;}};
 const use=id=>h.get(id).use(ctx);
 use('sew');use('bill');assert.equal(notes,0);
 use('swatch');use('sew');use('bill');assert.equal(notes,0);
 use('patterns');use('sew');use('bill');assert.equal(notes,1);
 for(const i of [1,2,0]){
  use('swatch');assert.equal(book.fabric,i);assert.equal(book.sewn,false);
  use('bill');assert.equal(notes,1);
 }
 use('sew');use('bill');assert.equal(notes,2);
});
test('club cloakroom, stairs and ballroom connect in both directions',()=>{
 const lower=make('cercle'),upper=make('cercle',2),book={};
 const ctx={book,receipt(){}};
 lower.get('cloak').use(ctx);assert.ok(book.coat);
 for(const [h,key,target]of [[lower,'salon',upper],[upper,'foyer',lower]]){
  const {level,p}=h.get(key).transfer;
  assert.equal(level,target.level);assert.ok(walkable(target,p.x,p.z));
 }
 lower.get('cloak').use(ctx);assert.equal(book.coat,false);
});
test('all four interiors can be explored on foot, including the route between exhibits',()=>{
 for(const [id,count] of [['mansions',1],['cercle',2],['grosvenor',1],['modes',1]]){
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
