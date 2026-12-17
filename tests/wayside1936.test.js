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
import {offset} from '../src/shanghai1936/wayside-plan.js';
import {waysideFronts,chusanGarden} from '../src/shanghai1936/wayside-street.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net);
plots.district=commercialDistrict(net,plots);
const venues=openDoors(net,plots),index=directory(net,plots,venues);
const {surfaces:{at}}=periodSpace(net,plots);
const {lots,places,views}=plots.ward;
const floor=({x,z},height=0)=>at(x,z,0,height,.26,1.78,true);
function clear(p){
 const {x,z}=p;
 assert.ok(net.support(x,z,true)>.29,'walkway '+x+','+z);
 assert.equal(floor(p).blocked,false,'building '+x+','+z);
 assert.ok(!net.wet(x,z));
}
function route(path){
 for(let j=1;j<path.length;j++){
  const a=path[j-1],b=path[j],steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*5);
  for(let i=0;i<=steps;i++)clear({x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps});
 }
}

test('1936 street names, theatre addresses and a single Chusan Park at the end of Chusan Road',()=>{
 for(const [query,label]of [['海门路144号','东海戏院'],['霍山路57号','百老汇大戏院'],['长阳路62号','摩西会堂'],
  ['霍山公园','舟山公园'],['司德来公园','舟山公园'],['西薛家浜','昆明路'],['提篮桥','提篮桥'],['下海庙','下海庙']]){
  assert.equal(index.search(query)[0]?.label,label,query);
 }
 const gate=net.gates.find(o=>o.label==='舟山公园');
 assert.ok(gate.walk.beds.length>=3&&gate.walk.rows.length>=11);
 const {u,v,entrance:g}=gate;
 const inside=(d,l)=>({x:g.x+d*u+v*l,z:g.z+d*v-u*l});
 route([g,inside(47,0),inside(47,48),inside(1.3,48),inside(1.3,0),g]);
 assert.equal(gate.stop.e.name,'汇山路');
 assert.ok(Math.hypot(gate.x-939,gate.z+3309)<15);
 assert.equal(net.plan.parks.filter(([name])=>/舟山|斯塔德利/.test(name)).length,1);
 assert.ok(net.edges.some(o=>o.name==='昆明路'&&o.x===621));
 assert.ok(!net.edges.some(o=>o.name==='西薛家浜'||o.x===934&&o.z===-3192));
 for(const [x,z]of [[799,-3161],[869,-3235],[887,-3132],[881,-3185]]){
  const arms=net.edges.filter(a=>a.x===x&&a.z===z||a.X===x&&a.Z===z);
  assert.ok(arms.length>=3);
 }
 assert.ok(net.edges.some(e=>e.name==='东百老汇路'&&e.x===799&&e.lines.includes('英电8')));
});
test('market, schoolyard, cinemas, warehouse groups and side alleys have separate surveyed sites',()=>{
 assert.equal(places.length,19);
 assert.equal(views.length,8);
 const find=key=>lots.find(q=>q.key===key);
 assert.ok(lots.filter(o=>o.key==='shed').length>=35);
 assert.ok(lots.filter(o=>['store','gable','lane'].includes(o.key)).length>=1000);
 assert.equal(find('chusan').units,13);
 assert.equal(find('terrace').units,7);
 assert.ok(find('eastSea').z>find('shenMarket').z);
 assert.ok(find('eastSea').x<find('broadStage').x);
 assert.ok(find('nyk').x<find('osaka').x);
 const middle=find('playing');
 assert.equal(floor(middle,30).floor,0);
 for(const q of lots){
  for(const other of plots.slots.near(q.x,q.z,Math.hypot(q.w,q.d)*.51+25)){
   if(other!==q)assert.ok(!overlaps(q,other,.148),q.key+' overlaps '+other.key);
  }
  if(q.h>0)assert.ok(floor(q,44).floor>0,q.key+' is missing');
 }
 const q=find('depot');
 assert.ok(floor(q,40).floor>floor(offset(q,q.w/2-1,0),40).floor+2.2);
});
test('cross-street views and doors are navigable from Wayside ferry, including the last few steps',()=>{
 const pier=net.ferries.docks.find(o=>o.destination.label==='威赛公共码头').destination;
 for(const a of [...places,...views]){
  assert.equal(index.search(a.label).find(o=>o===a)?.label,a.label);
  assert.ok(net.support(a.x,a.z)>1.53,a.label);
  const dir=directions(a);
  assert.ok(dir(pier)?.distance>0,a.label);
  assert.ok(dir(net.visits[0])?.distance>0,a.label);
  route([a,...a.approach,...(a.door?[a.door]:[]),a.stroll]);
  if(a.door){
   assert.equal(nearDoor(venues,{...a.stroll,foot:true}),a);
   clear(a.exit);
  }
  if(a.stroll.streetView)assert.ok(Math.hypot(a.x-a.stroll.x,a.z-a.stroll.z)>15,a.label);
 }
});
test('a ticket at the Eastern belongs to this theatre and the curtains retract smoothly',()=>{
 const h=hall();h.sign=()=>{};let projection;
 h.screen=(...coords)=>projection=coords;
 interiors.eastSea(h);
 const book={ticket:true},receipts=[];
 assert.equal(book.eastTicket,undefined);
 h.actions.find(o=>o.id==='eastTicket').use({inspect(){},receipt(...r){receipts.push(r);},book});
 assert.ok(book.eastTicket&&projection[5]);
 assert.match(receipts[0].join(''),/江上晨光/);
 disposeObjects(h.root);
 const stage=hall();stage.sign=()=>{};
 interiors.broadStage(stage);
 const move=t=>{
  for(const f of stage.animations)f(t,.017,{activity:'raise',elapsed:t,book});
  return stage.root.children.filter(o=>o.name==='幕布').map(q=>q.position.x);
 };
 const begin=move(0),mid=move(2),end=move(4);
 assert.equal(begin.length,2);
 assert.ok(begin[0]>mid[0]&&mid[0]>end[0]&&end[0]<-7);
 assert.ok(begin[1]<mid[1]&&mid[1]<end[1]&&end[1]>7);
 assert.deepEqual(move(6),end);assert.deepEqual(move(0),begin);
 disposeObjects(stage.root);
});
test('the small market issues a slip for actual selections and clears the basket once',()=>{
 const h=hall(),book={},slips=[];h.sign=()=>{};
 interiors.shenMarket(h);
 const tap=key=>h.actions.find(o=>o.id===key).use({book,inspect(){},receipt(...a){slips.push(a);}});
 tap('payment');assert.equal(book.marketSlip,undefined);
 for(const key of ['greens','fruit','greens','fish'])tap(key);
 tap('payment');
 assert.deepEqual(book.marketSlip,['青菜','鲜果','鲜鱼']);
 assert.equal(book.basket.size,0);assert.match(slips.at(-1).join(''),/已过秤/);
 disposeObjects(h.root);
});
test('day and night geometry stays off streets, including fixed awnings and posts',()=>{
 for(const night of [false,true]){
  const h=hall(),p=new T.Vector3(),m=new T.Matrix4();
  h.sign=()=>{};h.window=()=>{};
  waysideFronts(h,lots,night);
  chusanGarden(h,net.gates.find(g=>g.label==='舟山公园'));
  h.finish();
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
