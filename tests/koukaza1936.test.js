import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {directory} from '../src/shanghai1936/directory.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {world} from '../src/shanghai1936/nanking-plan.js';
import {openDoors,nearDoor,directions} from '../src/shanghai1936/venues.js';
import {cars} from '../src/ui.js';
import {walkingLaunch,createTravel,advanceTravel,saloonRig,periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors,aisle,walkable} from '../src/shanghai1936/room.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

import {waterfowl} from '../src/shanghai1936/koukaza-birds.js';
import {streets} from '../src/shanghai1936/koukaza-street.js';
import {paris,ways,waters,parkName,nearWay,carpet} from '../src/shanghai1936/koukaza-park.js';

const n=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const p=setPlots(n);
p.district=commercialDistrict(n,p);
const venues=openDoors(n,p),index=directory(n,p,venues);
const {surfaces:{at}}=periodSpace(n,p);

function clear(x,z){
 assert.ok(n.support(x,z,true)>.295,'no walking surface '+x+','+z);
 assert.equal(at(x,z,0,0,.26,1.78,true).blocked,false,'wall '+x+','+z);
}

test('Koukaza addresses, public approaches and the two terrace heights on Route Massenet',()=>{
 assert.equal(p.koukaza.places.length,4);
 for(const o of [...p.koukaza.places,...p.walks]){
  assert.equal(index.search(o.label).filter(r=>r.label===o.label).length,1,o.label);
  assert.ok(directions(o)(n.visits[0])?.distance>0,o.label);
  if(o.stroll)clear(o.stroll.x,o.stroll.z);
  if(!o.id)continue;
  assert.equal(nearDoor(venues,{...o.exit,foot:true})?.id,o.id);
  for(let j=0;j<=32;j++)clear(o.x+(o.door.x-o.x)*j/32,o.z+(o.door.z-o.z)*j/32);
 }
 const houses=p.koukaza.lots.filter(q=>q.key==='credit');
 assert.equal(houses.length,23);
 assert.equal(houses.filter(q=>q.floorCount===3).length,17);
 assert.equal(houses.filter(q=>q.floorCount===4).length,6);
 for(const q of p.koukaza.lots){
  for(const b of p.slots.at(q.x,q.z))if(b!==q)assert.ok(!overlaps(q,b,.01),q.key);
  for(const u of [-1,1])for(const v of [-1,1]){
   const {x,z}=world(q,q.w*u/2,q.d*v/2);
   assert.ok(!n.wet(x,z)&&n.support(x,z)<-.5,q.road);
  }
 }
 for(const alias of ['复兴公园','法国公园','思南公馆','皋兰路16号','圣伯多禄加尼削堂','Koukaza'])
  assert.ok(index.search(alias).length,alias);
});
test('all mapped garden walks are dry and free of walls, ponds, tree trunks and shelters',()=>{
 assert.equal(carpet.length,6);
 assert.ok(ways.length>=43);
 const gate=n.gates.find(o=>o.label===parkName);
 for(const path of [gate.walk.stations,...ways.map(w=>w.path)]){
  for(let i=2;i<path.length;i+=2){
   const dx=path[i]-path[i-2],dz=path[i+1]-path[i-1];
   const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)));
   for(let j=0;j<=count;j++){
    const x=path[i-2]+dx*j/count,z=path[i-1]+dz*j/count;
    assert.equal(n.wet(x,z),false);
    clear(x,z);
   }
  }
 }
 for(const [x,z]of p.koukaza.trees)assert.ok(!nearWay(x,z,.24));
 assert.equal(waters.length,3);
 const entrances=n.forecourts.filter(a=>a.koukaza&&a.width===1.724);
 assert.equal(entrances.length,2);
 for(const {x,z,u,v,len} of [...entrances,gate])
  for(let t=0;t<len;t+=.25)clear(x+t*u,z+t*v);
 const pool=paris(36,249);
 assert.ok(n.wet(pool.x,pool.z));
 assert.ok(n.support(pool.x,pool.z,true)<0);
});
test('the eastern extension is continuous and the swans stay inside its water polygon',()=>{
 const root=new T.Group(),move=waterfowl(root);
 assert.equal(root.children.length,5);
 for(let i=0;i<121;i++){
  move(234,121,i*.41);
  for(const o of root.children){
   const {x,z}=paris(o.position.x,o.position.z);
   assert.ok(o.visible&&n.garden(x,z)===p.koukaza.park);
   assert.equal(n.wet(x,z),o.name==='天鹅');
  }
 }
 move(43,78,6);
 assert.ok(root.children.every(o=>!o.visible));
 disposeObjects(root);
});
test('walking or taking off from the nine different garden arrivals',()=>{
 const suit=cars.find(car=>car.armor),space=periodSpace(n,p);
 assert.equal(p.walks.length,9);
 for(const o of p.walks){
  const pos=walkingLaunch(space,o.stroll);
  assert.ok(pos&&Math.abs(pos.alt)<.05,o.label);
  const ride=createTravel(space,suit,saloonRig,pos);
  for(let i=0;i<70;i++)advanceTravel(ride,pos,1/60,{ascend:true});
  assert.ok(pos.alt>4&&!ride.player.flight.landed,o.label);
 }
});
test('nearby street and garden models load once and keep low geometry outside every road',()=>{
 const scene=new T.Scene(),update=streets(scene,p,false);
 for(const q of p.koukaza.lots)update(q.x,q.z);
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
 for(const q of p.koukaza.lots)update(q.x,q.z);
 assert.equal(scene.children.length,count);
 disposeObjects(scene);
});
function make(id,level=1){
 const h=hall();h.level=level;h.venue=venues.find(v=>v.id===id);
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 interiors[id](h);h.get=key=>h.actions.find(a=>a.id===key);
 return h;
}
test('inspect a specimen before handing in an observation and light the taper only once',()=>{
 const h=make('college',2),church=make('nicholas'),book={};
 let notes=0,view=0;
 const ctx={book,inspect(){view++;},message(){},receipt(){notes++;}};
 h.get('exercise').use(ctx);
 assert.equal(notes,0);
 h.get('glassJar').use(ctx);h.get('exercise').use(ctx);
 assert.ok(book.nature&&book.leafLesson);
 assert.equal(notes,1);
 const taper=church.root.children.find(q=>q.isGroup&&!q.visible);
 assert.ok(taper);
 church.get('candle').use(ctx);
 for(const fn of church.animations)fn(2,.02,ctx);
 assert.ok(book.wax&&taper.visible);
 assert.equal(view,2);
});
test('a walk from each action and both directions on the school stairs can be completed',()=>{
 for(const [id,count] of [['college',2],['peter',1],['nicholas',1]]){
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
