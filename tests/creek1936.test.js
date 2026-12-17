import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots} from '../src/shanghai1936/parcels.js';
import {directory} from '../src/shanghai1936/directory.js';
import {world,signedMargin} from '../src/shanghai1936/nanking-plan.js';
import {unproject} from '../src/shanghai1936/arcade-survey.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {openDoors,directions} from '../src/shanghai1936/venues.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors,aisle,walkable} from '../src/shanghai1936/room.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

import {onBridge,drawCreekBridge} from '../src/shanghai1936/creek-bridges.js';
import {berths,sailingLine} from '../src/shanghai1936/creek-life.js';
import {creekBuildings} from '../src/shanghai1936/creek-fronts.js';
import {towers,broadwayHeight} from '../src/shanghai1936/broadway-plan.js';

const n=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const p=setPlots(n);
p.district=commercialDistrict(n,p);
const venues=openDoors(n,p),index=directory(n,p,venues);
const {surfaces:{at,crossesWall}}=periodSpace(n,p);

test('quay addresses are unique and the bridge junction meets Museum Road',()=>{
 for(const q of p.creek.places){
  assert.equal(index.search(q.label).filter(o=>o.label===q.label).length,1,q.label);
  assert.ok(n.support(q.x,q.z)>1.66,q.label);
  assert.ok(directions(q)(n.visits[0]),q.label);
  if(q.stroll)assert.ok(n.support(q.stroll.x,q.stroll.z,true)>.37,q.label);
 }
 for(const [query,label]of [['浦江饭店','礼查饭店'],['上海大厦','百老汇大厦'],['Union Church','协和礼拜堂'],['二白渡桥','乍浦路桥东望']])
  assert.ok(index.search(query).some(q=>q.label===label),query);
 const chapoo=n.creekBridges.find(q=>q.type==='乍浦路桥');
 assert.ok(chapoo.segments[0].a.arms.some(q=>q.e.name==='博物院路'));
});

test('each bridge has one continuous surface across three street segments',()=>{
 assert.equal(n.creekBridges.length,9);
 assert.equal(n.creekBridges.find(b=>b.type==='造币厂桥').timber,5);
 for(const b of n.creekBridges.filter(q=>['乍浦路桥','四川路桥'].includes(q.type))){
  assert.deepEqual([b.length,b.width,b.walk,b.span],b.type==='乍浦路桥'?[72,12.9,2.6,36.6]:[70.97,12.8,2.7,36.6]);
  assert.equal(b.segments.length,3);
  assert.ok(b.segments.every(e=>e.canal===b&&e.w===b.width));
  assert.equal(b.bed(0).y+b.bed(b.len).y,0);
  const check=(...points)=>{
   for(const p of points)if(Array.isArray(p))assert.ok(p.length===3&&p.every(Number.isFinite));
  };
  let lamps=0;
  drawCreekBridge(b,{road:check,mark:check,steel:check,light:(...args)=>{check(...args);lamps++;}});
  assert.equal(lamps,4);
  for(const k of [-7.5,-4,0,4,7.5]){
   let last=0;
   for(let d=.04;d<b.len;d+=.25){
    const [x,y,z]=onBridge(b,d,k),s=at(x,z,0,y,Math.abs(k)>6?.28:1,1.8,true);
    assert.ok(n.deckAt(x,z)?.creek);
    assert.ok(!s.blocked&&Math.abs(y-s.floor)<.0001,b.type+' '+d);
    assert.ok(Math.abs(last-s.floor)<.036);
    last=s.floor;
   }
  }
 }
});
test('buildings clear the carriageway and water and do not occupy other plots',()=>{
 assert.equal(p.creek.lots.filter(q=>!q.upper).length,21);
 assert.equal(p.creek.lots.filter(q=>q.upper).length,9);
 for(const q of p.creek.lots){
  for(const [i,[u,v]] of q.polygon.entries()){
   const [U,V]=q.polygon[(i+1)%q.polygon.length];
   for(let j=0;j<32;j++){
    const a=world(q,u+(U-u)*j/32,v+(V-v)*j/32);
    assert.ok(!n.wet(a.x,a.z)&&n.support(a.x,a.z)<-2.97,q.key);
    for(const r of p.slots.at(a.x,a.z)){
     if(r===q||(r.reserved&&!r.stream&&!r.id))continue;
     const [x,z]=unproject(r,a.x,a.z);
     if(Math.abs(x)>=r.w/2||Math.abs(z)>=r.d/2)continue;
     assert.ok(r.polygon&&signedMargin(r.polygon,x,z)>-.01,q.key+' '+(r.key||r.id||r.type));
    }
   }
  }
 }
 const tower=venues.find(v=>v.id==='broadway').siteCenter;
 assert.equal(towers.reduce((m,[floors])=>m+floors,0),22);
 for(const [x,z,y]of [[0,0,76.7],[11.21,14.54,59.468],[32,0,5.52],[32,18,35.881],[0,16,72.951]]){
  const a=world(tower,x,z);
  assert.equal(broadwayHeight(x,z,0),y);
  assert.ok(Math.abs(at(a.x,a.z,0,82,.25,1.8,true).floor-y+.085)<.01);
 }
 const hotel=p.creek.lots.find(o=>o.key==='astor');
 assert.ok(crossesWall(hotel.x,hotel.z-53,hotel.x,hotel.z+44,16,1.1,1.8));
});

test('barges sit in water and the moving hull fits between the piers in both directions',()=>{
 const boats=berths(n),curve=sailingLine();
 assert.ok(boats.length>=60&&boats.some(q=>q.x< -1460&&q.mast));
 for(const q of boats)assert.ok(n.wet(q.x,q.z)&&!n.deckAt(q.x,q.z));
 const passed=new Set();
 for(let i=0;i<1400;i++){
  const t=i/1400,a=curve.getPointAt(t),v=curve.getTangentAt(t);
  for(const dx of [-5.65,0,5.65])for(const dz of [-1.39,1.39]){
   const x=a.x+v.x*dx-v.z*dz,z=a.z+v.z*dx+v.x*dz;
   assert.ok(n.wet(x,z));
   const deck=n.deckAt(x,z);
   if(deck){
    const q=n.creekBridges.find(o=>Math.abs(x-o.x)<22);
    if(q){
     assert.ok(Math.abs(deck.d-q.middle)<q.span/2-1.4);
     passed.add(q.type);
    }else passed.add('外白渡桥');
    assert.ok(deck.y>1.38);
   }
  }
  for(const b of boats){
   const u=Math.cos(b.yaw),w=Math.sin(b.yaw);
   const x=a.x-b.x,z=a.z-b.z;
   const gap=Math.hypot(Math.max(0,Math.abs(x*u+z*w)-b.r),Math.max(0,Math.abs(z*u-x*w)-b.r*.25));
   assert.ok(gap>5.76);
  }
 }
 assert.equal(passed.size,3);
});

test('visible batches are reused and no columns or street signs block a driving lane',()=>{
 const scene=new T.Scene(),update=creekBuildings(scene,p,n,false);
 update(4100,4340,0,true);assert.equal(scene.children.length,0);
 update(-1234,-2200,1,true);scene.updateMatrixWorld(true);
 const count=scene.children.length;
 assert.ok(count>9);
 const blocks=scene.children.filter(o=>!o.name.startsWith('苏州河')&&!o.name.includes('赛艇'));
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

 update(-1234,-2200,11,false);
 assert.equal(scene.children.length,count);
 assert.equal(scene.getObjectByName('苏州河 · 行船').visible,false);
 update(4100,4340,13,true);assert.ok(scene.children.every(o=>!o.visible));
 disposeObjects(scene);
});

function make(id,level=1){
 const h=hall();h.level=level;h.venue=venues.find(v=>v.id===id);
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 interiors[id](h);h.get=key=>h.actions.find(a=>a.id===key);
 return h;
}

test('terrace transfers and every indoor activity are reachable from either side',()=>{
 const hall=make('broadway'),terrace=make('broadway',18);
 const astor=make('astor'),postal=make('postal');
 assert.equal(terrace.outlook.y,towers[5][1]);
 assert.equal(postal.get('postView').outlook.panorama,true);
 assert.ok(!walkable(terrace,0,0)&&!walkable(terrace,16.62,15.42));
 assert.ok(!walkable(astor,3.71,13)&&walkable(astor,0,13));
 for(const h of [hall,terrace,astor,postal]){
  const start=h.spawn??{x:0,z:h.entry??10.9};
  assert.ok(walkable(h,start.x,start.z));
  for(const a of h.actions){
   const point=aisle(h,start,a)?.at(-1)??start;
   assert.ok(Math.hypot(point.x-a.x,point.z-a.z)<a.radius,a.id);
   if(a.transfer){
    const {level,p}=a.transfer,r=level===18?terrace:hall;
    assert.ok(walkable(r,p.x,p.z));
    for(const other of r.actions)assert.ok(aisle(r,p,other),other.id);
   }
  }
  disposeObjects(h.root);
 }
});

