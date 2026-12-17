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
import {cars} from '../src/ui.js';
import {walkingLaunch,createTravel,advanceTravel,saloonRig,periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors,aisle,walkable} from '../src/shanghai1936/room.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

import {fergusonFronts} from '../src/shanghai1936/ferguson-street.js';
import {arcade,bay,normanYaw,arcadeWalker,circuitLength} from '../src/shanghai1936/ferguson-plan.js';
import {walkStreet,headingOf} from '../src/shanghai1936/network.js';

const n=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const p=setPlots(n);
p.district=commercialDistrict(n,p);
const venues=openDoors(n,p),index=directory(n,p,venues);
const {surfaces:{at}}=periodSpace(n,p);

function clear(x,z){
 assert.ok(n.support(x,z,true)>.295,'no walking surface '+x+','+z);
 assert.equal(at(x,z,0,0,.26,1.78,true).blocked,false,'wall '+x+','+z);
}

test('Ferguson addresses are searchable, navigable and unobstructed',()=>{
 for(const o of p.ferguson.places){
  assert.equal(index.search(o.label).filter(r=>r.label===o.label).length,1,o.label);
  assert.ok(directions(o)(n.visits[0])?.distance>0,o.label);
  assert.ok(n.support(o.x,o.z)>1.3,o.label);
  if(!o.id)continue;
  assert.equal(nearDoor(venues,{...o.exit,foot:true})?.id,o.id);
  for(let j=0;j<=20;j++)clear(o.x+(o.door.x-o.x)*j/20,o.z+(o.door.z-o.z)*j/20);
 }
 for(const q of p.ferguson.lots){
  if(q.walls){
   for(const [u,v] of q.polygon)assert.ok(n.support(q.x+u,q.z+v)<-1,q.name);
   continue;
  }
  for(const b of p.slots.at(q.x,q.z)){
   if(b===q||!overlaps(q,b,.01))continue;
   // The Normandie wedge's bounding rectangle cuts across Joffre.
   // Check the actual pier and upper-floor polygons against this lot.
   assert.ok(b.walls,q.name||q.road);
   for(const m of b.walls)assert.ok(m.p.every(([u,v])=>
    (v+b.z-q.z)*q.a-(u+b.x-q.x)*q.b>q.d/2+1),q.name);
  }
  for(const u of [-1,1])for(const v of [-1,1]){
   const {x,z}=world(q,q.w*u/2,q.d*v/2);
   assert.ok(!n.wet(x,z)&&n.support(x,z)<-.5,q.road);
  }
 }
 assert.equal(p.ferguson.places.length,12);
 for(const alias of ['武康大楼','巴金故居','武康路232号','宋庆龄故居','淮海中路1843号','Midget Apartments','理髮店','Route Ferguson'])
  assert.ok(index.search(alias).length,alias);
});

test('the full arcade can be walked or flown through but the piers, ceiling and shop backs are solid',()=>{
 const {surfaces:{crossesWall}}=periodSpace(n,p);
 const inside=(s,d)=>{
  const {x,z}=arcade(s,d);
  assert.ok(n.support(x,z,true)<.2,[s,d].join(','));
  assert.ok(at(x,z,0,0,.26,1.78,true).blocked);
 };
 for(let i=0;i<15;i++){
  const mid=(i+.5)*bay;
  for(const d of [.684,0,-.5,-1.415,-1.821]){
   const {x,z}=arcade(mid,d);clear(x,z);
  }
  inside(mid,-2.71);
  if(i)inside(i*bay,-.32);
 }
 const u=arcade(1.4,-1.28),v=arcade(59,-1.28);
 assert.ok(Math.abs(at(u.x,u.z,0,0,.26,1.78,true).ceiling-1.818)<.01);
 assert.equal(at(u.x,u.z,0,31,.26,1.78,true).floor,30);
 assert.ok(crossesWall(u.x,u.z,v.x,v.z,2,.26,1.78));
 assert.ok(!crossesWall(u.x,u.z,v.x,v.z,0,.26,1.78));
 const walker={...u,heading:Math.PI/2+normanYaw};
 for(let i=0;i<775;i++)walkStreet(n,walker,1/60,{walkForward:1,run:true},headingOf(Math.PI/2+normanYaw));
 assert.ok(Math.hypot(walker.x-v.x,walker.z-v.z)<2.2);
});

test('window shoppers turn through the arches without running into a pier or the carriageway',()=>{
 const k=1600,ds=circuitLength/k;
 for(let i=0;i<k;i++){
  const a=arcadeWalker(i*ds),b=arcadeWalker((i+1)*ds);
  clear(a.x,a.z);assert.ok(n.support(a.x,a.z)<-1.9);
  const x=b.x-a.x,z=b.z-a.z;
  assert.ok(Math.abs(Math.hypot(x,z)-ds)<.001);
  assert.ok((x*Math.sin(a.heading)+z*Math.cos(a.heading))/ds>.998);
 }
});

test('from Joffre to the rear lawn through the gate, around the east return of the house',()=>{
 for(const o of p.ferguson.walks){
  assert.equal(index.search(o.label).filter(r=>r.label===o.label).length,1,o.label);
  assert.ok(directions(o)(n.visits[0])?.distance>0,o.label);
  clear(o.stroll.x,o.stroll.z);
 }
 const q=n.joffre;
 const path=[[0,51],[0,32],[12.86,29.8],[12.86,5],[0,-19]];
 for(let i=1;i<path.length;i++){
  const [a,b]=path[i-1],[x,z]=path[i];
  for(let j=0;j<=100;j++){
   const m=world(q,a+(x-a)*j/100,b+(z-b)*j/100);
   clear(m.x,m.z);
  }
 }
 for(const [x,z] of [[0,18],[-16,22],[18,33],[4,41.911],[-28.52,1]]){
  const m=world(q,x,z);
  assert.ok(n.support(m.x,m.z,true)<.2);
  assert.ok(at(m.x,m.z,0,0,.26,1.78,true).blocked);
 }
});

test('walking arrivals keep the selected wearable at ground level and respect the arcade soffit',()=>{
 const suit=cars.find(car=>car.armor),space=periodSpace(n,p);
 assert.equal(p.ferguson.walks.length,3);
 for(const o of p.ferguson.walks){
  const pos=walkingLaunch(space,o.stroll);
  assert.ok(pos&&Math.abs(pos.alt)<.05,o.label);
  const ride=createTravel(space,suit,saloonRig,pos);
  for(let i=0;i<70;i++)advanceTravel(ride,pos,1/60,{ascend:true});
  if(o.label==='诺曼底骑楼')assert.ok(pos.alt>=0&&pos.alt<2.1,String(pos.alt));
  else assert.ok(pos.alt>4&&!ride.player.flight.landed,o.label);
 }
});
test('nearby street and garden models load once and keep low geometry outside every road',()=>{
 const scene=new T.Scene(),update=fergusonFronts(scene,p,false);
 for(const q of p.ferguson.lots)update(q.x,q.z);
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
 for(const q of p.ferguson.lots)update(q.x,q.z);
 assert.equal(scene.children.length,count);
 disposeObjects(scene);
});
function make(id,level=1){
 const h=hall();h.level=level;h.venue=venues.find(v=>v.id===id);
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 interiors[id](h);h.get=key=>h.actions.find(a=>a.id===key);
 return h;
}
test('a visiting card goes upstairs and the barber collects a separate numbered slip',()=>{
 const slips=[],book={},messages=[];
 const ctx={book,receipt:(...p)=>slips.push(p),message:m=>messages.push(m)};
 const hall=make('normandie'),flat=make('normandie',2),shop=make('coiffeur');
 hall.get('letter').use(ctx);shop.get('paid').use(ctx);
 assert.equal(messages.length,2);assert.ok(!book.callingCard);
 hall.get('call').use(ctx);hall.get('letter').use(ctx);flat.get('card').use(ctx);
 assert.ok(book.callingCard&&book.normandie);assert.match(slips[2][1],/留聲機/);
 shop.get('slip').use(ctx);shop.get('paid').use(ctx);assert.ok(book.trim&&!book.fitted);
 shop.get('chair').use({...ctx,inspect:()=>{}});assert.ok(book.fitted);
 shop.get('paid').use(ctx);
 assert.equal(book.trim,false);assert.match(slips.at(-1)[1],/收訖/);
 assert.ok(flat.outside&&flat.outlook.omit.includes('诺曼底公寓'));
});
test('a walk from each action and both directions of the lift can be completed',()=>{
 for(const [id,count] of [['normandie',2],['coiffeur',1]]){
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
