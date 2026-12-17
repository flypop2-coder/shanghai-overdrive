import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {directory} from '../src/shanghai1936/directory.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {openDoors,directions,nearDoor} from '../src/shanghai1936/venues.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors} from '../src/shanghai1936/room.js';
import {yards,local,portRoof,portWater,industrial} from '../src/shanghai1936/pootung-plan.js';
import {circuit,cargoTraffic} from '../src/shanghai1936/pootung-life.js';
import {factoryFronts} from '../src/shanghai1936/pootung-street.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net);
plots.district=commercialDistrict(net,plots);
const venues=openDoors(net,plots),index=directory(net,plots,venues);
const {surfaces:{at}}=periodSpace(net,plots);
const {lots,places,views,boats,decking}=plots.pootung;
const floor=({x,z},height=0)=>at(x,z,0,height,.26,1.78,true);
function clear(p){
 const {x,z}=p;
 assert.ok(net.support(x,z,true)>.29,'walkway '+x+','+z);
 assert.equal(floor(p).blocked,false,'building '+x+','+z);
 assert.ok(!net.wet(x,z)||decking(x,z));
}
function route(path){
 for(let j=1;j<path.length;j++){
  const a=path[j-1],b=path[j],steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*5);
  for(let i=0;i<=steps;i++)clear({x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps});
 }
}

test('yard traces, cargo, actual road edges and the two bridges across the inlet',()=>{
 assert.equal(yards.reduce((n,v)=>n+v[4].length,0),156);
 assert.equal(places.length,21);
 assert.equal(lots.filter(q=>q.type==='landing').length,21);
 assert.ok(lots.filter(q=>q.type==='shop').length>170);
 const named=key=>lots.find(q=>q.key===key&&q.name);
 assert.ok(named('custom').z<named('nikka').z);
 assert.ok(named('mack').z<named('taikoo').z);
 assert.ok(named('dock').x<named('paper').x);
 assert.equal(index.search('宝源造纸厂')[0].id,'paperMill');
 assert.ok(index.search('祥生船厂').some(q=>q.id==='engineShop'));
 assert.deepEqual(portWater(net.plan.water),net.plan.water);
 const bridges=new Set();
 for(const e of net.edges){
  if(!industrial(e.x,e.z)&&!industrial(e.X,e.Z))continue;
  for(let t=0;t<=e.len;t+=.94)for(const j of [-.5,0,.5]){
   const x=e.x+e.u*t+j*e.v*e.w,z=e.z+e.v*t-j*e.u*e.w;
   if(!net.wet(x,z))continue;
   assert.ok(e.bridge,e.name);bridges.add(e.name);
   assert.ok(net.support(x,z,true)>-.12,e.name);
  }
 }
 assert.deepEqual(bridges,new Set(['陆家嘴港桥','厂浜桥']));
 for(const q of lots){
  for(const other of plots.slots.near(q.x,q.z,112)){
   if(other!==q)assert.ok(!overlaps(q,other,.25),q.key+' with '+other.key);
  }
  if(q.type==='landing')continue;
  assert.ok(net.support(q.x,q.z,true)<0,q.key+' '+q.type);
 }
});
test('routes from both eastern ferry stops include a continuous final walk to each destination',()=>{
 assert.equal(views.length,5);
 const docks=net.ferries.docks.map(q=>q.destination).filter(q=>['春江码头','东昌路码头'].includes(q.label));
 assert.equal(docks.length,2);
 for(const o of [...places,...views]){
  assert.equal(index.search(o.label).filter(q=>q.label===o.label).length,1,o.label);
  assert.ok(net.support(o.x,o.z)>1.5,o.label);
  const drive=directions(o);
  for(const pier of docks)assert.ok(drive(pier)?.distance>0,o.label);
  assert.equal(drive(net.visits[0]),null);
  route([o,...o.approach,...(o.door?[o.door]:[]),o.stroll]);
  if(o.id){
   assert.equal(nearDoor(venues,{...o.stroll,foot:true}),o);
   clear(o.exit);assert.ok(net.support(o.exit.x,o.exit.z)<0);
  }
  if(o.stroll.streetView){
   const q=o.siteCenter;
   assert.ok(net.wet(o.stroll.x,o.stroll.z));
   assert.equal(decking(o.stroll.x,o.stroll.z),q.h);
   const past=local(q,0,q.d/2+.2);
   assert.equal(decking(past.x,past.z),null);
   const post=local(q,2.607,0);
   assert.ok(net.support(post.x,post.z,true)<0);
  }
 }
});
test('the two-way carrying path stays clear of pier edges, cranes, cargo and shore gaps',()=>{
 const scene=new T.Group(),update=cargoTraffic(scene,plots.pootung,false);
 for(const q of lots.filter(a=>a.type==='landing')){
  const c=circuit(q),end=c.at(c.length),zero=c.at(0);
  assert.ok(Math.hypot(end.x-zero.x,end.z-zero.z)<1e-6);
  for(let i=0;i<c.length;i+=.12){
   const p=c.at(i),a=c.at(i+.121);
   const turn=Math.cos(a.heading-p.heading);
   assert.ok(turn>.98&&Math.hypot(p.x-a.x,p.z-a.z)<.123);
   assert.ok(net.support(p.x,p.z,true)>.61,q.unit+' '+i);
   clear(p);
  }
 }
 update(0,0,2,true);assert.equal(scene.children[0].children.length,0);
 update(0,-1300,8,false);assert.ok(!scene.children[0].visible);
});
test('moored hulls stay in water and outside scheduled ferry runs',()=>{
 assert.ok(boats.length>=30);
 for(const a of boats){
  const c=Math.cos(a.yaw),s=Math.sin(a.yaw);
  for(const i of [-1,0,1])for(const j of [-.27,.27]){
   const x=a.x+a.r*(i*c-j*s),z=a.z+a.r*(i*s+j*c);
   assert.ok(net.wet(x,z)&&!net.pier(x,z));
  }
  for(const b of boats)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>a.r+b.r+2.9);
  for(const {way} of net.ferries.lines)for(let i=1;i<way.length;i++){
   const p=way[i-1],u=way[i].x-p.x,v=way[i].z-p.z;
   const t=Math.max(0,Math.min(1,((a.x-p.x)*u+(a.z-p.z)*v)/(u*u+v*v)));
   assert.ok(Math.hypot(a.x-p.x-t*u,a.z-p.z-t*v)>=a.r+16);
  }
 }
 const mill=lots.find(q=>q.type==='mill');
 assert.ok(portRoof(mill,0,-mill.d/2)<mill.h-1);
});
test('the courier requires both drying and inspection before delivery and a receipt',()=>{
 const book={},slips=[];
 function visitor(id){
  const h=hall();h.sign=()=>{};
  interiors[id](h);
  assert.equal(h.actions.length,4);
  return {use(key){
   h.actions.find(o=>o.id===key).use({book,inspect(){},receipt(...v){slips.push(v);}});
  },close:()=>disposeObjects(h.root)};
 }
 const mill=visitor('paperMill'),shop=visitor('commercial');
 shop.use('compare');shop.use('receipt');
 assert.equal(book.sheetCourier,undefined);
 mill.use('sample');mill.use('drums');mill.use('sample');
 assert.equal(book.sheetCourier,undefined);
 mill.use('fibre');mill.use('sample');mill.close();
 assert.equal(book.sheetCourier,'out');
 shop.use('receipt');assert.equal(book.sheetCourier,'out');
 shop.use('compare');assert.equal(book.sheetCourier,'received');
 shop.use('receipt');assert.equal(book.sheetCourier,'complete');
 assert.match(slips.at(-1).join(''),/已完成/);
 shop.close();
});

test('day and night geometry stays off streets, including fixed awnings and posts',()=>{
 for(const night of [false,true]){
  const h=hall(),p=new T.Vector3(),m=new T.Matrix4();
  h.sign=()=>{};h.window=()=>{};
  factoryFronts(h,lots,night);h.finish();
  let count=0,min=Infinity;
  h.root.traverse(child=>{
   if(!child.isMesh)return;
   const pos=child.geometry.attributes.position;
   for(let k=0;k<(child.isInstancedMesh?child.count:1);k++){
    // Quads already contain world coordinates.
    if(child.isInstancedMesh)child.getMatrixAt(k,m);else m.identity();
    for(let j=0;j<pos.count;j++){
     p.fromBufferAttribute(pos,j).applyMatrix4(m);
     assert.ok(Number.isFinite(p.x+p.y+p.z));
     if(p.y>6.6)continue;
     min=Math.min(min,-net.support(p.x,p.z));count++;
    }
   }
  });
  assert.ok(count>10000&&min>.36,count+' vertices, clearance '+min);
  disposeObjects(h.root);
 }
});
