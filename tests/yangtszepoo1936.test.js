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

import {east,west,gate,station,yards,worksTop} from '../src/shanghai1936/yangtszepoo-plan.js';
import {estate,workday} from '../src/shanghai1936/yangtszepoo-street.js';
import {piston,shuttle} from '../src/shanghai1936/yangtszepoo-rooms.js';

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


function line(a,b){
 const count=Math.ceil(2*Math.hypot(a.x-b.x,a.z-b.z));
 for(let i=0;i<=count;i++){
  const x=a.x+(b.x-a.x)*i/count,z=a.z+(b.z-a.z)*i/count;
  clear(x,z);assert.ok(!n.wet(x,z));
 }
}

test('both industrial frontages are on the historical side of each cross street',()=>{
 const stationLot=p.monuments.find(q=>q.id==='turbine'),works=p.monuments.find(q=>q.id==='waterworks');
 assert.equal(p.works.places.length,17);
 const power=east.world(station.u,station.v);
 assert.ok(Math.hypot(stationLot.x-power.x,stationLot.z-power.z)<.001);
 const upstream=west.world(gate.u,gate.v);
 assert.ok(Math.hypot(works.x-upstream.x,works.z-upstream.z)<.001);
 // Survey coordinates increase towards the east. Project the two bounding
 // streets at the depth of the boiler house, rather than comparing longitude.
 const uAt=(s,road,depth)=>{
  for(const q of n.edges.filter(a=>a.name===road)){
   const [u,v]=s.local(q.x,q.z),[U,V]=s.local(q.X,q.Z);
   if(Math.min(v,V)<=depth&&depth<=Math.max(v,V))return u+(U-u)*(depth-v)/(V-v);
  }
  assert.fail(road);
 };
 assert.ok(station.u+80<uAt(east,'洞庭路',station.v));
 assert.ok(station.u-80>uAt(east,'腾越路',station.v));
 for(const q of east.rows.filter(q=>q.key==='weave'))assert.ok(q.u-q.w/2>uAt(east,'洞庭路',q.v));
 const ewo=west.rows.find(q=>q.key==='ewo');
 assert.ok(ewo.u+ewo.w/2<uAt(west,'华盛路',ewo.v));
 assert.ok(gate.u-54>uAt(west,'华盛路',gate.v));
 for(const [key,count] of [['rapid',3],['covered',5],['settler',7],['sand',26]])
  assert.equal(west.rows.filter(a=>a.key===key).length,count);
 assert.equal(worksTop(stationLot,42-23.25,21),69.96);
 assert.ok(worksTop(stationLot,42,21)<45);
 assert.equal(worksTop(works,0,27),0);
});

test('works remain dry, avoid generic parcels and have reachable entrances',()=>{
 for(const q of [...p.works.lots,...p.monuments.filter(o=>o.works)]){
  for(const nbor of p.slots.near(q.x,q.z,Math.hypot(q.w,q.d)*.5))
   if(q!==nbor)assert.ok(!overlaps(q,nbor,.09),q.key+' '+nbor.key);
  for(const i of [-1,0,1])for(const j of [-1,0,1]){
   const x=q.x+(i*q.a*q.w-j*q.b*q.d)*.5,z=q.z+(i*q.b*q.w+j*q.a*q.d)*.5;
   assert.ok(!n.wet(x,z)&&n.support(x,z)<-.6,q.key);
  }
 }
 for(const s of yards)for(const [, ...a]of s.walks)for(let j=2;j<a.length;j+=2)
  line(s.world(a[j-2],a[j-1]),s.world(a[j],a[j+1]));
 for(const o of p.works.places){
  assert.equal(index.search(o.label).filter(q=>q.label===o.label).length,1,o.label);
  assert.ok(directions(o)(n.visits[0])?.distance>0,o.label);
  clear(o.stroll.x,o.stroll.z);assert.ok(!n.wet(o.stroll.x,o.stroll.z));
  if(!o.id)continue;
  assert.equal(nearDoor(venues,{...o.stroll,foot:true})?.id,o.id);
  const route=[o,...o.approach,o.door];
  for(let i=1;i<route.length;i++)line(route[i-1],route[i]);
 }
});
function build(s,night=false){
 const h=hall();h.sign=()=>{};h.window=()=>{};estate(h,s,night);h.finish();
 h.root.name=s===west?'W':'P';h.root.position.set(s.x,0,s.z);h.root.rotation.y=s.angle;
 return h.root;
}
test('low vertices including quay rails and all paving keep clear of the roads',()=>{
 const scene=new T.Scene();
 for(const s of yards)scene.add(build(s));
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
 assert.ok(checked>230000&&min>.55,'clearance '+min);
 disposeObjects(scene);
});

test('factory workers stay on dry ground with traffic on and hide with traffic off',()=>{
 for(const s of yards){
  const group=new T.Group(),advance=workday(group,s,false);
  const crew=group.children.at(-1);
  let samples=0;
  for(let t=0;t<321;t+=3.611)for(const x of [-130,48,202,376,505])for(const z of [52,161,310]){
   advance(x,z,t,true);
   if(!crew.visible)continue;
   for(const actor of crew.children)if(actor.visible){
    const q=s.world(actor.position.x,actor.position.z);
    assert.ok(!n.wet(q.x,q.z)&&n.support(q.x,q.z,true)>.33);samples++;
   }
  }
  assert.ok(samples>2000);
  advance(160,160,45,false);assert.equal(crew.visible,false);
  disposeObjects(group);
 }
});

test('the crank pin remains attached and sheds cross only with the shuttle at a side',()=>{
 for(let j=0;j<1000;j++){
  const t=j/39,p=piston(t),w=shuttle(t);
  assert.ok(Math.abs(Math.hypot(p.x-p.end,p.y)-3.111)<1e-7);
  assert.ok(Math.abs(Math.hypot(p.x,p.y)-.923)<1e-7);
  if(Math.abs(w.shed)<.999)assert.ok(Math.abs(w.x)>1.27);
 }
});
function make(id,level=1){
 const h=hall();h.level=level;h.venue=venues.find(v=>v.id===id);
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 interiors[id](h);h.get=key=>h.actions.find(a=>a.id===key);
 return h;
}

test('an incomplete shift or unfinished swatch cannot yield a signed slip',()=>{
 const book={};let slips=0;
 const ctx={book,t:0,inspect(){},message(){},receipt(){slips++;}};
 const use=(room,ids)=>{for(const key of ids)room.get(key).use(ctx);};
 const board=make('meters'),loom=make('weaving');
 use(board,['log','dials','log']);assert.equal(slips,0);
 use(board,['shift','log']);assert.equal(slips,1);
 use(loom,['sample','loom','sample','yarn','sample']);assert.equal(slips,1);
 use(loom,['loom','yarn','sample']);assert.equal(slips,1);
 use(loom,['loom','sample']);assert.equal(slips,2);
 use(make('pumping'),['register']);assert.equal(slips,3);
});
test('all three factory rooms can be explored on foot, including the route between exhibits',()=>{
 for(const [id,count] of [['pumping',1],['meters',1],['weaving',1]]){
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
