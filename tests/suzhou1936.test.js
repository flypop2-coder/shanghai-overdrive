import {calendar} from '../src/shanghai1936/shenyu.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots} from '../src/shanghai1936/parcels.js';
import {directory} from '../src/shanghai1936/directory.js';
import {world} from '../src/shanghai1936/nanking-plan.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {openDoors} from '../src/shanghai1936/venues.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors,aisle,walkable} from '../src/shanghai1936/room.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

import {onBridge,drawCreekBridge} from '../src/shanghai1936/creek-bridges.js';
import {bendBerths} from '../src/shanghai1936/creek-life.js';
import {creekBuildings} from '../src/shanghai1936/creek-fronts.js';
import {upstream} from '../src/shanghai1936/suzhou-spans.js';

const n=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const p=setPlots(n);
p.district=commercialDistrict(n,p);
const venues=openDoors(n,p),index=directory(n,p,venues);
const {surfaces:{at,crossesWall}}=periodSpace(n,p);

test('the seven west crossings agree with collision, access, truss clearance and walking decks',()=>{
 for(const name of Object.keys(upstream)){
  const b=n.creekBridges.find(k=>k.type===name);
  assert.ok(b&&b.segments.every(e=>e.canal===b&&e.w===b.width));
  let lamps=0,wires=0;
  function check(...args){
   for(const a of args)if(Array.isArray(a))assert.ok(a.length===3&&a.every(Number.isFinite),name);
  }
  drawCreekBridge(b,{road:check,mark:check,steel:check,light:(...p)=>{check(...p);lamps++;},wire:(...p)=>{check(...p);wires++;}});
  assert.ok(lamps>0,name);
  assert.equal(wires>0,!!b.truss);
  assert.equal(b.bed(0).y+b.bed(b.len).y,0);
  const [X,Y,Z]=onBridge(b,b.middle);
  assert.ok(n.wet(X,Z),name);
  if(b.lightOnly)assert.ok(n.support(X,Z)<0);
  else assert.ok(n.support(X,Z)>2.9);
  if(b.truss){
   const [a,y,c]=onBridge(b,b.middle,b.truss);
   assert.ok(at(a,c,0,y,.26,1.8,true).blocked);
   assert.ok(at(X,Z,0,Y,.26,1.8,true).ceiling>2);
  }
  for(const k of [0,-b.edge+.722,b.edge-.722]){
   let last=0;
   for(let d=.3;d<b.len-.1;d+=.35){
    const [x,y,z]=onBridge(b,d,k),r=at(x,z,0,y,.245,1.79,true);
    const info=b.type+' '+d.toFixed(2)+' '+k.toFixed(2);
    assert.ok(n.deckAt(x,z)?.creek,info);
    assert.ok(n.support(x,z,true)>.19,info);
    assert.ok(!r.blocked&&Math.abs(y-r.floor)<.0002,info);
    assert.ok(Math.abs(last-y)<.062,info);last=y;
   }
  }
 }
});

test('moored cargo hulls follow the actual bank without grounding or overlapping at bends',()=>{
 const boats=bendBerths(n);
 assert.ok(boats.length>=115);
 for(const [i,q]of boats.entries()){
  const c=Math.cos(q.yaw),s=Math.sin(q.yaw);
  for(const u of [-1,-.5,0,.5,1])for(const v of [-.242,.242]){
   const x=q.x+(u*c-v*s)*q.r,z=q.z+(u*s+v*c)*q.r;
   assert.ok(n.wet(x,z)&&!n.deckAt(x,z));
  }
  for(const k of boats.slice(0,i))assert.ok(Math.hypot(k.x-q.x,k.z-q.z)>k.r+q.r);
 }
});

test('all nine river properties load once and their low geometry clears drivable streets',()=>{
 const scene=new T.Scene(),update=creekBuildings(scene,p,n,false);
 for(const [x,z]of [[-1732,-2067],[-2190,-2080],[-2676,-1850]])update(x,z,1,true);
 scene.updateMatrixWorld(true);
 const blocks=p.creek.lots.filter(q=>q.upper).map(q=>scene.getObjectByName(q.name));
 assert.ok(blocks.every(Boolean));assert.equal(new Set(blocks).size,9);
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

 const count=scene.children.length;
 update(-1732,-2067,11,false);
 assert.equal(count,scene.children.length);
 update(4020,4190,12,true);
 assert.ok(scene.children.every(o=>!o.visible));
 disposeObjects(scene);
});

test('Tientung Road connects through the shikumen arch to the central lane at ground level',()=>{
 const li=p.creek.lots.find(k=>k.key==='shenyu');
 assert.ok(index.search('慎余里总弄').some(s=>s.stroll));
 for(let v=63;v>=-56;v-=.33){
  const {x,z}=world(li,0,v);
  assert.ok(n.support(x,z,true)>.4&&n.support(x,z)<0);
  const b=at(x,z,0,0,.27,1.8,true);
  assert.ok(!b.blocked&&b.floor===0);
  if(v>46&&v<58)assert.ok(Math.abs(b.ceiling-2.25)<.001);
 }
 const a=world(li,0,63),b=world(li,0,36);
 assert.ok(!crossesWall(a.x,a.z,b.x,b.z,0,.29,1.81));
 assert.ok(crossesWall(a.x,a.z,b.x,b.z,3.42,.29,1.81));
});

function make(id,level=1){
 const h=hall();h.level=level;h.venue=venues.find(v=>v.id===id);
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 interiors[id](h);h.get=key=>h.actions.find(a=>a.id===key);
 return h;
}

test('both wings are walkable from the gate and sample receipts survive the trip to the warehouse',()=>{
 const rooms=[1,2,3].map(i=>make('assembly',i)),stock=make('sihang');
 for(const h of [...rooms,stock]){
  const start=h.spawn??{x:0,z:h.entry??10.9};
  for(const a of h.actions){
   const path=aisle(h,start,a);
   assert.ok(path&&path.every(p=>walkable(h,p.x,p.z)),a.id);
   if(!a.transfer)continue;
   const {level,p}=a.transfer;
   assert.ok(walkable(rooms[level-1],p.x,p.z),a.id);
  }
 }
 const show=rooms[2],printed=[],book={};
 const use=a=>a.use({book,receipt:(...v)=>printed.push(v),message:()=>{}});
 for(const id of ['weigh','deposit'])use(stock.get(id));
 assert.equal(printed.length,0);
 for(const i of [0,1,2]){
  use(show.get('goods'+i));assert.equal(book.cargo,i);
  use(stock.get('deposit'));assert.equal(book.shipment,1);
  use(stock.get('weigh'));assert.equal(book.shipment,2);
  use(stock.get('deposit'));assert.equal(book.shipment,3);
  assert.ok(printed.at(-1)[1].includes(['缎匹','茶箱','瓷箱'][i]));
  use(stock.get('weigh'));assert.equal(book.shipment,3);
 }
 disposeObjects(stock.root);
});

test('all fourteen branches in the residential alley stay open under the eaves',()=>{
 const li=p.creek.lots.find(k=>k.key==='shenyu');
 for(let i=0;i<7;i++)for(const side of [-1,1]){
  const v=i===6?44.61:-44.94+i*15.04;
  for(let u=0;u<33;u+=.34){
   const a=world(li,u*side,v);
   assert.ok(n.support(a.x,a.z,true)>.47&&n.support(a.x,a.z)<0);
   const s=at(a.x,a.z,0,0,.3,1.8,true);
   assert.ok(!s.blocked&&s.floor===0&&s.ceiling>1);
  }
 }
});

test('colour press cannot double-strike and the same visitor can finish the proof on returning',()=>{
 const book={},a=make('press'),b=make('press');
 let count=0;
 const strike=(room,t)=>room.get('press').use({t,book,inspect:()=>count++,message:()=>{}});
 strike(a,1);strike(a,1.016);assert.equal(book.proof,1);
 strike(b,0);assert.equal(book.proof,2);assert.equal(count,0);
 strike(b,2);assert.equal(book.proof,3);assert.equal(count,1);
 for(const fn of b.animations)fn(2.58,.032,{book});
 strike(b,3.5);assert.equal(book.proof,1);
 disposeObjects(a.root);disposeObjects(b.root);
});

test('September 1936 proof numbers all thirty dates and sets Sundays in red',()=>{
 const dates=new Map(),c=new Proxy({fillText(v,x,y){
  if(y>=936)dates.set(Number(v),[x,y,this.fillStyle]);
 }},{get:(o,k)=>o[k]??(()=>{})});
 calendar(c,3);assert.equal(dates.size,30);
 for(let i=1;i<=30;i++){
  const [x,y,ink]=dates.get(i);
  assert.equal(y,936+Math.floor((i+1)/7)*39);
  assert.equal(x,116+89*((i+1)%7));
  assert.equal(ink,[6,13,20,27].includes(i)?'#b03e29':'#163942');
 }
});

