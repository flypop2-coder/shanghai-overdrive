import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {atlas,walkStreet} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {directory} from '../src/shanghai1936/directory.js';
import {openDoors,nearDoor,directions} from '../src/shanghai1936/venues.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors} from '../src/shanghai1936/room.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';
import {precinct} from '../src/shanghai1936/jessfield-campus.js';
import {circuits} from '../src/shanghai1936/jessfield-walk.js';
import {parkFurniture} from '../src/shanghai1936/jessfield-park.js';
import {bridge,bridgeAt,bridgeHeight,pathY,crossLength,trackStraight,trackRadius,loc,campus} from '../src/shanghai1936/jessfield-plan.js';
import {marble,terrace,parkWater} from '../src/shanghai1936/jessfield-green.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net);
plots.district=commercialDistrict(net,plots);
const venues=openDoors(net,plots),index=directory(net,plots,venues);
const {surfaces:{at}}=periodSpace(net,plots);
const {places,views,lots,routes,byKey}=plots.jess;
function ground({x,z}){
 const deck=bridge(x,z),y=deck?.y??terrace(x,z)??0;
 assert.ok(net.support(x,z,true)>.235,[x,z].join(' '));
 assert.ok(!net.wet(x,z)||deck);
 const hit=at(x,z,0,y,.23,1.73,true);
 assert.ok(!hit.blocked&&hit.ceiling>=y);
 if(deck)assert.equal(hit.floor,y);
}
function straight(a,b){
 const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*4));
 for(let i=0;i<=steps;i++)ground({x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps});
}
test('Jessfield addresses, historic and modern aliases, and separate entrances on both banks',()=>{
 assert.equal(places.length,19);assert.equal(views.length,14);
 for(const [term,label]of [['学堂桥','学堂桥'],['韬奋楼','怀施堂'],['罗氏图书馆','罗氏图书馆'],
  ['中山公园','兆丰公园'],['圣约翰大学','圣约翰大学'],['大理石亭','兆丰公园大理石亭'],['新科学馆','新科学馆']])
  assert.equal(index.search(term)[0]?.label,label,term);
 for(const a of [...places,...views]){
  assert.ok(index.search(a.label).includes(a),a.label);ground(a.stroll);
  assert.ok(net.support(a.x,a.z)>1.44,a.label);
  assert.ok(directions(a)(net.visits[0])?.distance>0,a.label);
  if(a.id){
   assert.equal(nearDoor(venues,{...a.stroll,foot:true}),a);
   const via=[a,...a.approach,a.stroll];
   for(let i=1;i<via.length;i++)straight(via[i-1],via[i]);
  }
 }
});
test('all mapped parcels avoid streets, water, other campus blocks and default city buildings',()=>{
 assert.equal(lots.length,47);
 for(const q of lots){
  for(const a of plots.slots.near(q.x,q.z,Math.hypot(q.w,q.d)*.5+30)){
   if(a!==q)assert.ok(!overlaps(q,a,.12),q.key+' '+a.key);
  }
  for(const i of [-.5,0,.5])for(const j of [-.5,0,.5]){
   const {x,z}=loc(q,q.w*i,q.d*j);
   assert.ok(!net.wet(x,z)&&net.support(x,z)<-2,q.key);
  }
 }
 assert.deepEqual([byKey.get('scholar').w,byKey.get('scholar').d],[50.72,63.94]);
 assert.ok(Math.abs(2*(trackRadius*Math.PI+trackStraight)-402.336)<1e-6);
});
test('the wooden bridge carries pedestrians in both directions, without creating a motor road',()=>{
 let wet=0;
 for(let i=0;i<crossLength;i+=.25){
  const {x,z}=bridgeAt(i+1e-3);
  ground({x,z});assert.ok(net.support(x,z)<0);
  if(net.wet(x,z))wet++;
  const edge=bridgeAt(i,1.82);
  assert.ok(net.support(edge.x,edge.z,true)<.2);
  assert.ok(Math.abs(bridgeHeight(i+.25)-bridgeHeight(i))<.027);
 }
 assert.ok(wet>40);
 for(const sign of [-1,1]){
  const p={...bridgeAt(sign>0?0:crossLength),heading:0,y:pathY};
  for(let i=0;i<640;i++){
   const old=p.y;
   walkStreet(net,p,1/30,{walkForward:sign,run:true},Math.PI/4);
   assert.equal(p.y,bridge(p.x,p.z)?.y??pathY);
   assert.ok(Math.abs(old-p.y)<.026);
  }
  const end=bridgeAt(sign>0?crossLength:0);
  assert.ok(sign*(p.x-end.x)>2);
 }
});
test('routes, courtyard, garden stairs and walking circuits respect the path and bank geometry',()=>{
 assert.equal(routes.length,23);
 for(const {line:p}of routes)for(let i=2;i<p.length;i+=2)
  straight({x:p[i-2],z:p[i-1]},{x:p[i],z:p[i+1]});
 straight(campus(0,45),campus(0,-36));
 for(const q of circuits(plots.jess))for(let i=0;i<q.length;i+=.468)ground(q.pose(i));
 for(const p of parkWater){
  const x=p.filter((_,i)=>i%2===0),z=p.filter((_,i)=>i%2!==0);
  assert.ok(x.some((u,j)=>net.wet(u+.3,z[j])||net.wet(u-.3,z[j])));
 }
 assert.deepEqual([marble.w,marble.d,marble.h],[18,7,7]);
 let height=0;
 for(let i=0;i<68;i++){
  const x=marble.x+1.33,z=marble.z+3.48-i*.087;
  ground({x,z});
  const y=terrace(x,z);
  assert.ok(y>=height&&y-height<=.151);height=y;
 }
 assert.ok(height>.81);
});
test('the bell tower has four ticking dials and the park animals share a single instance batch',()=>{
 const h=hall();h.window=h.sign=()=>{};
 precinct(h,plots.jess,false);parkFurniture(h,plots.jess,true);h.finish();
 const hands=[];
 h.root.traverse(o=>{
  if(o.name==='分针')hands.push(o);
  if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite));
 });
 assert.equal(hands.length,4);
 const a=hands[0].rotation.z;
 h.root.userData.campusTime(240);
 assert.ok(Math.abs(a-hands[0].rotation.z-2*Math.PI)<1e-6);
 const show=h.root.userData.ensemble,zoo=h.root.getObjectByName('兆丰公园 · 动物园');
 show(3,true,-8107,130);assert.ok(zoo.count>190&&zoo.count<=zoo.instanceMatrix.count);
 show(5,false,-8107,130);assert.equal(zoo.parent.parent.visible,false);
 disposeObjects(h.root);
});
test('loan transaction, optical demonstration, stepped floor and pendulum retain working state',()=>{
 const book={},ctx={book,inspect(){},message(){},receipt(){}};
 for(const id of ['scholar','low','unionHall','newScience']){
  const h=hall();h.sign=()=>{};interiors[id](h);h.finish();
  const play=key=>h.actions.find(a=>a.id===key).use(ctx);
  if(id==='scholar'){play('bob');assert.equal(book.lengthIndex,1);play('bob');assert.equal(book.lengthIndex,0);}
  if(id==='low'){
   play('indexBox');play('indexBox');play('loanDesk');play('poem');assert.equal(book.loan,1);
   play('giveBack');assert.equal(book.loan,undefined);
  }
  if(id==='newScience'){
   play('refraction');assert.equal(book.prismOn,true);play('refraction');assert.equal(book.prismOn,false);
   assert.ok(h.elevation(0,9.2)>1.4&&h.elevation(0,-5)===0);
  }
  disposeObjects(h.root);
 }
});
