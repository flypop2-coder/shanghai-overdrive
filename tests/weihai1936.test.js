import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {directory} from '../src/shanghai1936/directory.js';
import {openDoors,nearDoor} from '../src/shanghai1936/venues.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors,aisle,walkable} from '../src/shanghai1936/room.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';
import {drawQuarter,weihaiStreet} from '../src/shanghai1936/weihai-street.js';
import {billiards} from '../src/shanghai1936/weihai-rooms.js';
import {height,zhang,yatesGrid,clubGrid,garden,terrace} from '../src/shanghai1936/weihai-plan.js';
import {point} from '../src/shanghai1936/foochow-plan.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net);
plots.district=commercialDistrict(net,plots);
const venues=openDoors(net,plots),index=directory(net,plots,venues);
const {surfaces:{at}}=periodSpace(net,plots);
const {places,views,lots,byKey}=plots.weihai;
const sites=[...places,...views];
test('1936 street names, later aliases, parking and gates',()=>{
 assert.equal(places.length,16);
 assert.equal(views.length,13);
 for(const a of sites){
  assert.equal(index.search(a.label).filter(o=>o.label===a.label).length,1,a.label);
  if(a.id)assert.equal(nearDoor(venues,{...a.door,foot:true})?.id,a.id);
  assert.ok(net.support(a.x,a.z)>1.6,a.label+' parking');
  assert.ok(net.support(a.stroll.x,a.stroll.z,true)>.21,a.label+' on foot');
  assert.ok(!at(a.stroll.x,a.stroll.z,0,0,.236,1.74,true).blocked,a.label+' view');
 }
 for(const [word,label] of [['斜桥弄','纳物巷'],['吴江路','纳物巷'],['LOVE LANE','纳物巷'],['查公馆','邱氏住宅'],['威海路590弄77号','张家花园七十七号'],['同孚大樓','同孚大楼'],['平安大戏院','平安大楼'],['光明小学','张园大客堂'],['静安别墅室内','静安别墅住宅'],['泰兴大楼','麦特赫斯脱大楼']])
  assert.ok(index.search(word).some(a=>a.label===label),word);
 assert.equal(places.filter(a=>a.id).length,7);
 assert.ok(!index.search('平安大戏院').some(a=>a.label==='平安大戏院'));
});
function walk(A,B){
 const N=Math.ceil(Math.hypot(A.x-B.x,A.z-B.z)*4);
 for(let i=0;i<=N;i++){
  const x=A.x+(B.x-A.x)*i/N,z=A.z+(B.z-A.z)*i/N;
  assert.ok(net.support(x,z,true)>.17,'pavement '+x+' '+z);
  assert.ok(!at(x,z,0,0,.236,1.74,true).blocked,'passage '+x+' '+z);
 }
}
test('foot access from the street to every door, through lanes and the club grounds',()=>{
 for(const a of places.filter(a=>a.id)){
  let prev=a;
  for(const dest of a.approach.concat(a.door)){walk(prev,dest);prev=dest;}
 }
 for(const [grid,a,b] of [[zhang,[89,23.45],[200,23.45]],[zhang,[82,129.482],[161,129.482]],[yatesGrid,[0,272.402],[185,272.402]],[clubGrid,[13,82],[14,200]]])
  walk(grid.at(...a),grid.at(...b));
 const q=byKey.get('jingE4'),x=(q.visit+.5)*q.pitch-q.w/2;
 assert.equal(height(q,x,q.d/2-.08,.233),0);
 assert.equal(height(q,x+q.pitch,q.d/2-.08,.233),1.45);
});
test('both motor lanes join the surrounding network at both ends without a barrier',()=>{
 for(const [name,width] of [[garden,9],[terrace,6.42]]){
  const e=net.edges.find(e=>e.name===name);
  assert.equal(e.w,width);
  assert.ok(e.a.arms.length>=3&&e.b.arms.length>=3);
  for(let i=0;i<=Math.ceil(e.len);i++){
   const t=i/Math.ceil(e.len),x=e.a.x+(e.b.x-e.a.x)*t,z=e.a.z+(e.b.z-e.a.z)*t;
   assert.ok(net.support(x,z)>=width/2-.001,name+' at '+i);
   assert.ok(!at(x,z,Math.atan2(e.u,e.v),0,1.23,1.74,true).blocked,name+' at '+i);
  }
 }
});
test('rows, silhouettes and plot clearance along the two frontages',()=>{
 assert.ok(lots.length>600);
 const units=rows=>rows.reduce((sum,q)=>sum+q.n,0);
 assert.equal(units(lots.filter(q=>q.villa)),198);
 assert.equal(units(lots.filter(q=>/^da(West|East)/.test(q.key))),111);
 for(const [key,floors] of [['jingE4',3],['yatesBank',9],['pingAn',7],['dazhong',2]])assert.equal(byKey.get(key).f,floors);
 assert.equal(height(byKey.get('medhurst'),0,0),42.655);
 assert.equal(height(byKey.get('yatesBank'),-17,11),0);
 for(const q of lots){
  for(const b of plots.slots.near(q.x,q.z,130))if(q!==b)assert.ok(!overlaps(q,b,.1),q.key+' & '+b.key);
  for(const [u,v] of q.polygon||[[-q.w/2,-q.d/2],[q.w/2,-q.d/2],[q.w/2,q.d/2],[-q.w/2,q.d/2]]){
   const {x,z}=point(q,u,v);
   assert.ok(net.support(x,z)< -2.1,q.key+' edge');
  }
 }
});
function space(id,level=1){
 const h=hall();h.level=level;h.book={};
 h.venue=venues.find(a=>a.id===id);
 h.sign=h.screen=()=>{};
 interiors[id](h);
 return h;
}
function validate(h){
 h.finish();
 h.root.traverse(o=>{
  if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite),o.name);
 });
 disposeObjects(h.root);
}
test('day and night street batches stay finite across all elevations',()=>{
 for(const night of [false,true]){
  const h=hall();h.shingle=h.poster=h.window=h.sign=()=>{};
  drawQuarter(h,lots,night);validate(h);
 }
});
test('a straight billiard shot rebounds, transfers energy twice and comes to rest',()=>{
 let last=billiards(0),returned=false;
 for(let i=1;i<=25000;i++){
  const x=billiards(i*.001);
  assert.ok(x[0]>=-1.334001&&x[1]<=1.334001&&x[1]-x[0]>=.063999);
  assert.ok(Math.hypot(x[0]-last[0],x[1]-last[1])<=.002281);
  if(i>1100&&x[0]<last[0])returned=true;
  last=x;
 }
 assert.ok(returned);
 assert.deepEqual(billiards(20),billiards(600));
});
test('all ground and upper floor interactions have safe approaches and returns',()=>{
 for(const [id,level,count] of [['zhangHall',1,4],['gardenWu',1,4],['qiuHouse',1,4],['chingVilla',1,3],['chingVilla',2,3],['chingVilla',3,2],['yatesBank',1,4],['yatesBank',2,2],['country',1,4],['country',2,3],['pingAn',1,4]]){
  const h=space(id,level),start=h.spawn??{x:0,z:h.entry};
  assert.equal(h.actions.length,count,id);
  for(const a of h.actions){
   const msg=id+' '+level+' '+a.id;
   assert.ok(walkable(h,a.x,a.z),msg);
   const path=aisle(h,start,a);
   assert.ok(path?.length,msg);
   if(a.transfer){
    const {p,level:other}=a.transfer,room=space(id,other);
    assert.ok(walkable(room,p.x,p.z),msg+' arrival');
    for(const dest of room.actions)assert.ok(aisle(room,p,dest),msg+' to '+dest.id);
    disposeObjects(room.root);
   }
   for(const cb of h.animations)cb(15,.016,{activity:a.id,book:{},elapsed:1.5});
  }
  validate(h);
 }
});
test('street sectors swap detail and silhouettes without stacking or rebuilding',()=>{
 const nodes=[];
 const update=weihaiStreet(()=>{const group={visible:true,traverse(){}};nodes.push(group);return group;},null,plots.weihai,false);
 const pos=zhang.at(94,121);
 update(pos.x,pos.z);
 const count=nodes.filter(o=>o.visible).length;
 assert.ok(count>=3);
 const bank=byKey.get('yatesBank');
 const room=space('yatesBank',2);
 assert.equal(room.outside,true);
 assert.equal(nodes.filter(o=>o.visible&&room.outlook.omit.includes(o.name)).length,1);
 assert.equal(room.outlook.angle,bank.angle+Math.PI/2);
 assert.ok(Math.hypot(room.outlook.x-bank.x,room.outlook.z-bank.z)<bank.w/2);
 assert.ok(!space('yatesBank').outside);
 validate(room);
 update(0,0);assert.ok(!nodes.some(o=>o.visible));
 update(pos.x,pos.z);
 assert.equal(nodes.filter(o=>o.visible).length,count);
 const n=nodes.length;
 update(0,0);update(pos.x,pos.z);assert.equal(nodes.length,n);
});
