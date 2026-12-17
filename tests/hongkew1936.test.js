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

import {northWalks,spanStart,spanEnd,plank,rowPlan,tank} from '../src/shanghai1936/hongkew-plan.js';
import {streetsOfHongkew} from '../src/shanghai1936/hongkew.js';
import {hongkewPark} from '../src/shanghai1936/hongkew-park.js';

const n=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const p=setPlots(n);
p.district=commercialDistrict(n,p);
const venues=openDoors(n,p),index=directory(n,p,venues);
const {surfaces:{at}}=periodSpace(n,p);

const find=key=>p.hk.blocks.find(q=>q.key===key);
function clear(x,z){
 assert.ok(n.support(x,z,true)>.295,'no walking surface '+x+','+z);
 assert.equal(at(x,z,0,0,.26,1.78,true).blocked,false,'wall '+x+','+z);
}

test('the north tram terminus connects to both bends, all addresses and the new park entrance',()=>{
 for(const o of p.hk.sites){
  assert.equal(index.search(o.label).filter(r=>r.label===o.label).length,1,o.label);
  assert.ok(directions(o)(n.visits[0])?.distance>0,o.label);
  assert.ok(n.support(o.x,o.z)>1.3,o.label);
  if(o.stroll)clear(o.stroll.x,o.stroll.z);
  if(o.id)assert.equal(nearDoor(venues,{...o.exit,foot:true})?.id,o.id);
 }
 for(const [name,alias,length] of [['窦乐安路','多伦路',550],['施高塔路','山阴路',651]]){
  assert.ok(index.search(alias).some(o=>o.label===name),alias);
  const parts=n.edges.filter(e=>e.name===name);
  assert.ok(Math.abs(parts.reduce((sum,e)=>sum+e.len,0)-length)<9);
  for(const e of parts)assert.ok(e.a.arms.length>=2&&e.b.arms.length>=2);
 }
 const g=n.gates.find(o=>o.label==='虹口公园');
 assert.equal(n.nearest(g.x,g.z).e.name,'江湾路');
 for(const a of n.edges.filter(e=>e.northAddition)){
  for(const b of n.edges){
   if(a===b||a.a===b.a||a.a===b.b||a.b===b.a||a.b===b.b)continue;
   const det=a.u*b.v-a.v*b.u;
   if(Math.abs(det)<1e-7)continue;
   const u=((b.x-a.x)*b.v-(b.z-a.z)*b.u)/det,v=((b.x-a.x)*a.v-(b.z-a.z)*a.u)/det;
   assert.ok(!(u>0&&u<a.len&&v>0&&v<b.len),'unsplit '+a.name+' / '+b.name);
  }
 }
});

test('all six lanes open to Scott Road, with a separate approach to the ninth house',()=>{
 const q=find('dalu'),o=venues.find(a=>a.id==='study');
 assert.deepEqual(rowPlan(q.key).slice(1,3),[6,10]);
 for(let j=0;j<6;j++){
  const z=62.621-j*21.6,front=world(q,25,z),edge=n.nearest(front.x,front.z,'施高塔路');
  for(let i=0;i<=40;i++)clear(front.x+(edge.x-front.x)*i/40,front.z+(edge.z-front.z)*i/40);
  for(let u=-24;u<25;u+=.4){
   const a=world(q,u,z);
   clear(a.x,a.z);
   assert.ok(n.support(a.x,a.z)<0);
  }
 }
 assert.equal(nearDoor(venues,{...o.lane,foot:true})?.id,'study');
 assert.equal(nearDoor(venues,{...o.lane,foot:false}),undefined);
 assert.equal(nearDoor(venues,{...o.lane,foot:false},true)?.id,'study');
 const wall=world(q,-17.325,61.264);
 assert.ok(at(wall.x,wall.z,0,0,.25,1.8,true).blocked);
});

test('the approach from Darroch Road turns at the front of the former art college',()=>{
 const q=find('univ'),end=world(q,15,16.813);
 const a=n.nearest(end.x,end.z,'窦乐安路'),b=world(q,0,16.813);
 for(let j=0;j<=60;j++){
  clear(a.x+(b.x-a.x)*j/60,a.z+(b.z-a.z)*j/60);
  clear(b.x,b.z+(j-22)*.187);
 }
});

test('the bath water, bamboo gateway and gallery gap agree with the walking surface',()=>{
 const q=find('baths'),o=p.hk.sites.find(a=>a.siteCenter===q);
 for(let j=0;j<100;j++)clear(o.x+(o.front.x-o.x)*j/100,o.z+(o.front.z-o.z)*j/100);
 for(let u=-31.5;u< -8;u+=.24){
  const a=world(q,u,0);clear(a.x,a.z);
 }
 assert.deepEqual([tank.w,tank.d],[22.86,53.34]);
 for(const s of [-1,1])for(const [x,z] of [[tank.w/2,0],[0,tank.d/2]]){
  const wet=world(q,tank.u+s*x*.991,s*z*.991);
  assert.equal(n.wet(wet.x,wet.z),true);
  assert.ok(n.support(wet.x,wet.z,true)<0);
  // The north lip has a concrete diving stand. Walk beside the
  // stand and verify its footprint separately.
  if(z&&s<0){
   const tower=world(q,tank.u,-28.99);
   assert.ok(at(tower.x,tower.z,0,0,.26,1.78,true).blocked);
  }
  const rim=world(q,tank.u+s*x*1.06+(z&&s<0?3.39:0),s*z*1.06);
  assert.equal(n.wet(rim.x,rim.z),false);
  clear(rim.x,rim.z);
 }
});

test('park paths stay walkable, the bridge carries pedestrians and the pitch follows the crowd switch',()=>{
 for(const path of northWalks)for(let i=2;i<path.length;i+=2)for(let j=0;j<17;j++){
  const x=path[i-2]+(path[i]-path[i-2])*j/16,z=path[i-1]+(path[i+1]-path[i-1])*j/16;
  clear(x,z);
 }
 assert.ok(n.wet(-1747,-5160)&&n.support(-1747,-5160)<0);
 assert.ok(n.wet(-1740,-5160)&&n.support(-1740,-5160,true)<0);
 for(let z=spanStart;z<=spanEnd;z+=.25){
  const y=plank(-1747,z);
  assert.equal(at(-1747,z,0,y,.25,1.78,true).floor,y);
  assert.ok(at(-1744.91,z,0,y,.26,1.78,true).blocked);
  assert.ok(!at(-1747,z,0,y,.26,1.78,true).blocked);
 }
 const scene=new T.Scene(),update=hongkewPark(scene,false);
 update(-1759,-5296,1.7,true);
 const root=scene.getObjectByName('虹口公园 · 操场与池桥'),players=root.children.at(-1);
 assert.ok(players.visible&&players.children.length);
 update(-1759,-5296,2,false);assert.equal(players.visible,false);
 update(0,0,3,true);assert.equal(root.visible,false);
 disposeObjects(scene);
});

test('north buildings have reserved plots and the actual street-level mesh stays off the road',()=>{
 for(const q of p.hk.blocks)for(const a of [...p.hk.blocks,...p.blocks]){
  if(a!==q)assert.equal(overlaps(q,a,.25),false,q.name);
 }
 const scene=new T.Scene(),update=streetsOfHongkew(scene,p,false);
 update(-1660,-4490);update(-1955,-5535);
 const blocks=scene.children;
 assert.equal(blocks.length,10);
 scene.updateMatrixWorld(true);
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

 update(0,0);
 assert.ok(!blocks.some(a=>a.visible));
 update(-1660,-4490);
 assert.equal(scene.children.length,10);
 disposeObjects(scene);
});

function make(id,level=1){
 const h=hall();h.level=level;h.venue=venues.find(v=>v.id===id);
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 interiors[id](h);h.get=key=>h.actions.find(a=>a.id===key);
 return h;
}
test('book choices carry into the upstairs cafe and every landing connects in both directions',()=>{
 for(const [id,count] of [['books',1],['cafe',2],['study',3]]){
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
 const books=make('books'),read=make('cafe',2).get('read'),book={};
 let opened=0;
 const inspect=()=>opened++;
 read.use({book,inspect,message:()=>{}});
 assert.equal(opened,0);
 for(const [i,title] of ['故事新编','木刻纪程','引玉集'].entries()){
  books.get('pick'+i).use({book,receipt:(_,name)=>assert.equal(name,title)});
  assert.equal(book.volume,i);
  read.use({book,inspect});
  assert.equal(opened,i+1);
 }
});
