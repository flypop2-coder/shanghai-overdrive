import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {directory} from '../src/shanghai1936/directory.js';
import {world} from '../src/shanghai1936/nanking-plan.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {openDoors,nearDoor,directions} from '../src/shanghai1936/venues.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors,aisle,walkable} from '../src/shanghai1936/room.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

import {extension} from '../src/shanghai1936/residents.js';
import {nantaoBuildings} from '../src/shanghai1936/nantao.js';
import {moorings,southPort,pontoonName} from '../src/shanghai1936/south-port.js';
const n=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const p=setPlots(n);
p.district=commercialDistrict(n,p);
const venues=openDoors(n,p),index=directory(n,p,venues);
const {surfaces:{at}}=periodSpace(n,p);

function clear(x,z){
 assert.ok(n.support(x,z,true)>.295,'no walking surface '+x+','+z);
 assert.equal(at(x,z,0,0,.26,1.78,true).blocked,false,'wall '+x+','+z);
}

test('all South Market addresses are searchable, navigable and unobstructed',()=>{
 for(const o of p.quay.places){
  assert.equal(index.search(o.label).filter(r=>r.label===o.label).length,1,o.label);
  assert.ok(directions(o)(n.visits[0])?.distance>0,o.label);
  assert.ok(n.support(o.x,o.z)>1.3,o.label);
  if(!o.id)continue;
  assert.equal(nearDoor(venues,{...o.exit,foot:true})?.id,o.id);
  for(let j=0;j<=20;j++)clear(o.x+(o.door.x-o.x)*j/20,o.z+(o.door.z-o.z)*j/20);
 }
 for(const q of p.quay.lots){
  for(const b of p.slots.at(q.x,q.z))if(b!==q)assert.ok(!overlaps(q,b,.01),q.road);
  for(const u of [-1,1])for(const v of [-1,1]){
   const {x,z}=world(q,q.w*u/2,q.d*v/2);
   assert.ok(!n.wet(x,z)&&n.support(x,z)<-.5,q.road);
  }
 }
 const church=p.quay.lots.find(q=>q.key==='tung');
 assert.deepEqual([church.w,church.d],[27.25,52.755]);
 assert.equal(p.quay.lots.filter(q=>q.name).length,9);
});

test('four Chinese tram services have consistent end points and a continuous East Gate approach',()=>{
 for(const [key,metres] of [['华商1',5008],['华商2',7708],['华商3',5270],['华商4',3487]]){
  const track=n.edges.filter(e=>e.lines.includes(key));
  const nodes=new Set(track.flatMap(e=>[e.a,e.b]));
  const degrees=[...nodes].map(a=>a.arms.filter(b=>b.e.lines.includes(key)).length);
  const forks={'华商1':0,'华商2':2,'华商3':0,'华商4':1}[key];
  assert.equal(degrees.filter(d=>d===1).length,key==='华商3'?0:2-forks);
  assert.equal(degrees.filter(d=>d===3).length,forks);
  assert.ok(degrees.every(d=>d>=1&&d<=3));
  assert.ok(Math.abs(track.reduce((s,e)=>s+e.len,0)-metres)<2);
 }
 const street=n.edges.filter(e=>e.name==='东门路');
 // The double track turns at Wai Ma Road, leaving the last block
 // towards the working ferry apron open to road traffic.
 assert.ok(street.every(e=>e.w===11.2));
 assert.equal(street.filter(e=>!e.track).length,1);
 assert.equal(street.find(e=>!e.track).x,-1);
 assert.ok(street.filter(e=>e.track).every(e=>e.lines.includes('华商1')&&e.lines.includes('华商2')));
 assert.ok(Math.abs(street.reduce((s,e)=>s+e.len,0)-338)<2);
 assert.ok(n.edges.filter(e=>e.southAddition).length>=130);
 for(const a of n.edges.filter(e=>e.southAddition)){
  for(const b of n.edges){
   if(a===b||a.a===b.a||a.a===b.b||a.b===b.a||a.b===b.b)continue;
   const det=a.u*b.v-a.v*b.u;
   if(Math.abs(det)<1e-7)continue;
   const u=((b.x-a.x)*b.v-(b.z-a.z)*b.u)/det,v=((b.x-a.x)*a.v-(b.z-a.z)*a.u)/det;
   assert.ok(!(u>0&&u<a.len&&v>0&&v<b.len),'unsplit '+a.name+' / '+b.name);
  }
 }
});

test('route 2 takes a full outer lap in either direction and route 4 turns at the south terminus',()=>{
 for(const key of ['华商2','华商4'])for(const sign of [-1,1]){
  const tracks=n.edges.filter(e=>e.lines.includes(key));
  const first=tracks.find(e=>e.name==='和平路'),visited=new Set(),car={};
  let e=first,s=sign,length=0,turns=0;
  for(let j=0;j<2*tracks.length;j++){
   const next=extension(e,s,'tram',key,car);
   visited.add(e);length+=e.len;
   if(next){e=next.e;s=next.sign;}else{turns++;s*=-1;}
   if(e===first&&s===sign)break;
  }
  assert.ok(e===first&&s===sign);
  assert.equal(visited.size,tracks.length);
  assert.equal(turns,key==='华商2'?0:1);
  assert.ok(Math.abs(length-(key==='华商2'?8514:6504))<2);
 }
});

test('check the low meshes including balconies, posts and projecting shop signs against drivable space',()=>{
 const scene=new T.Scene(),update=nantaoBuildings(scene,p,false);
 for(const q of p.quay.lots)update(q.x,q.z);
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
 assert.ok(checked>50000);assert.ok(min>.6,'nearest piece '+min);
 const count=blocks.length;update(0,0);
 assert.equal(blocks.length,count);
 update(8503,-1234);
 assert.ok(blocks.every(o=>!o.visible));
 disposeObjects(scene);
});

test('river boats float offshore outside ferry approaches and stream back without duplicating the pier',()=>{
 const q=p.quay.lots.find(o=>o.key==='dada'),boats=moorings(n,q).flat();
 assert.ok(boats.length>100);
 for(const a of boats){
  for(const f of [-1,0,1]){
   const x=a.x+a.r*f*Math.cos(a.yaw),z=a.z+a.r*f*Math.sin(a.yaw);
   assert.ok(n.wet(x,z));
   for(const line of n.ferries.lines)for(const b of line.way)assert.ok(Math.hypot(x-b.x,z-b.z)>62);
  }
 }
 const scene=new T.Scene(),update=southPort(scene,n,p,true);
 const {x,z}=world(q,0,-129.22);
 assert.ok(n.wet(x,z));
 update(x,z,0);
 const pier=scene.getObjectByName(pontoonName),count=scene.children.length;
 assert.ok(pier.visible);
 update(8520,0,1);assert.ok(!pier.visible);
 update(x,z,2);assert.ok(pier.visible);assert.equal(scene.children.length,count);
 disposeObjects(scene);
});

function make(id,level=1){
 const h=hall();h.level=level;h.venue=venues.find(v=>v.id===id);
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 interiors[id](h);h.get=key=>h.actions.find(a=>a.id===key);
 return h;
}
test('a consignment can be checked at the same desk before and after visiting the guild',()=>{
 const d=make('dada'),book={},slips=[],hints=[];
 const ctx={book,receipt:(...v)=>slips.push(v),message:v=>hints.push(v)};
 d.get('cargo').use(ctx);
 assert.equal(hints.length,1);assert.equal(slips.length,0);
 d.get('fare').use(ctx);
 assert.equal(book.dadaPass,true);assert.equal(book.shipping,undefined);
 make('guild').get('tea').use(ctx);assert.equal(book.shipping,'tag');
 d.get('cargo').use(ctx);assert.equal(book.shipping,'claimed');
 assert.equal(slips[1][1],slips[2][1]);
 d.get('cargo').use(ctx);assert.match(slips[3][2],/已核销/);
 make('guild').get('tea').use(ctx);assert.equal(book.shipping,'claimed');
});

test('the passenger hall and gangway connect in both directions with no floor jumps',()=>{
 const pier=make('dada',2);
 for(let z=-121;z< -94;z+=.21){
  assert.ok(walkable(pier,0,z));
  assert.ok(Math.abs(pier.elevation(0,z)-pier.elevation(0,z+.21))<.02);
 }
 assert.ok(!walkable(pier,3,-100)&&!walkable(pier,0,-122));
 for(const [id,count] of [['dada',2]]){
  const list=Array.from({length:count},(_,i)=>make(id,i+1));
  for(const h of list){
   const start=h.spawn||{x:0,z:h.entry||10.9};
   assert.ok(walkable(h,start.x,start.z));
   for(const a of h.actions){
    const end=aisle(h,start,a)?.at(-1)||start;
    assert.ok(Math.hypot(end.x-a.x,end.z-a.z)<a.radius,a.id);
    for(const b of h.actions)if(a!==b)assert.ok(aisle(h,end,b),a.id+' to '+b.id);
    if(a.transfer){
     const {level,p}=a.transfer,room=list[level-1];
     assert.ok(walkable(room,p.x,p.z));
     assert.ok(room.actions.some(act=>act.transfer?.level===h.level));
     for(const b of room.actions)assert.ok(aisle(room,p,b),a.id+' to '+b.id);
    }
   }
  }
 }
});
