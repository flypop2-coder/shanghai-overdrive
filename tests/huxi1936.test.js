import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {atlas,pose} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {directory} from '../src/shanghai1936/directory.js';
import {openDoors,nearDoor,directions} from '../src/shanghai1936/venues.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors} from '../src/shanghai1936/room.js';
import {extension} from '../src/shanghai1936/residents.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';
import {huxiFronts} from '../src/shanghai1936/huxi-street.js';
import {sampan,creekPoint,ferryStop,localCreek,wharfBoats} from '../src/shanghai1936/huxi-launch.js';
import {tower,relative,dialTime,struckQuarter} from '../src/shanghai1936/huxi-plan.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net);
plots.district=commercialDistrict(net,plots);
const venues=openDoors(net,plots),index=directory(net,plots,venues);
const {surfaces:{at}}=periodSpace(net,plots);
const {places,views,lots}=plots.huxi;
const find=key=>lots.filter(q=>q.key===key);
function route(a,b){
 const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*5));
 for(let j=0;j<=steps;j++){
  const x=a.x+(b.x-a.x)*j/steps,z=a.z+(b.z-a.z)*j/steps;
  assert.ok(net.support(x,z,true)>.25&&!net.wet(x,z)&&!at(x,z,0,0,.26,1.78,true).blocked,[x,z].join(' '));
 }
}
test('addresses resolve to the correct 1936 premises with a continuous final walk',()=>{
 assert.equal(places.length,25);assert.equal(views.length,14);
 for(const [name,expected]of [['光复西路145号','福新第三面粉厂'],['宜昌路550号','江苏药水厂'],
   ['江宁路桥','造币厂桥'],['西康路桥','小沙渡'],['澳门路477号','中华书局印刷总厂'],
   ['玉佛禅寺','玉佛寺'],['中华书局','中华书局'],['川村纪念塔','大自鸣钟'],['宜昌路130号','上海啤酒厂']]){
  assert.equal(index.search(name)[0]?.label,expected,name);
 }
 for(const a of [...places,...views]){
  assert.ok(index.search(a.label).includes(a),a.label);
  assert.ok(net.support(a.x,a.z)>1.48,a.label);
  assert.ok(directions(a)(net.visits[0])?.distance>0,a.label);
  const path=[a,...a.approach,...(a.door?[a.door]:[]),a.stroll];
  for(let i=1;i<path.length;i++)route(path[i-1],path[i]);
  if(a.door)assert.equal(nearDoor(venues,{...a.stroll,foot:true}),a);
 }
});
test('industrial footprints, offices and factory housing remain on land and clear of one another',()=>{
 assert.equal(find('pressWing').length,4);assert.equal(find('pressWorks').length,1);
 assert.equal(find('dorm').length,1);assert.equal(find('brew').length,1);
 assert.ok(find('brew')[0].h>find('brewLow')[0].h);
 assert.ok(find('looms').length>100&&find('terraceRow').length>100);
 assert.equal(find('cotton').length,1);
 const north=find('third')[0],south=find('kiangsu')[0];
 // The frontage follows a bend. Cast a transect through the two buildings.
 let channel=0;
 for(let i=1;i<160;i++)if(net.wet(north.x+(south.x-north.x)*i/160,north.z+(south.z-north.z)*i/160))channel++;
 assert.ok(north.z<south.z&&channel>36&&channel<115);
 assert.ok(find('hut').length>30);
 for(const e of net.edges.filter(e=>e.name.endsWith('便道')&&e.x< -6300)){
  for(let i=0;i<=e.len;i++)for(const r of [-1,1])assert.ok(!net.wet(e.x+e.u*i-e.v*r*(e.w/2+2.2),e.z+e.v*i+e.u*r*(e.w/2+2.2)));
 }
 for(const q of lots){
  const r=Math.hypot(q.w,q.d)*.5+18;
  for(const other of plots.slots.near(q.x,q.z,r))if(other!==q){
   assert.ok(!overlaps(q,other,.12),q.key+' / '+other.key);
  }
  for(const u of [-.5,0,.5])for(const v of [-.5,0,.5]){
   const p=relative(q,q.w*u,q.d*v);
   assert.ok(!net.wet(p.x,p.z),q.key);
   if(q.key!=='clock')assert.ok(net.support(p.x,p.z)<-1.43,q.key+' '+p.x+' '+p.z);
  }
  assert.ok(at(q.x,q.z,0,64,.28,1.76,true).floor>0,q.key);
 }
});
test('all four approaches circle the clock without cutting through the pedestal',()=>{
 const centre=(q)=>Math.hypot(q.x-tower.x,q.z-tower.z);
 const circle=net.edges.filter(e=>e.circle);
 const arms=net.edges.filter(e=>!e.circle&&Math.min(centre(e.a),centre(e.b))<13);
 assert.equal(arms.length,4);assert.equal(circle.length,16);
 for(const foot of [false,true])assert.ok(net.support(tower.x,tower.z,foot)<-4.9);
 for(const e of circle){
  for(let d=0;d<=e.len;d+=.34){
   const q=pose(e,d,1,.636);
   assert.ok(centre(q)>8.65&&net.support(q.x,q.z)>3.7);
  }
 }
 for(const approach of arms){
  const sign=centre(approach.a)<13?-1:1,id={};
  let arm=extension(approach,sign,'sedan',null,id),count=0;
  while(arm?.e.circle&&count<20){
   assert.equal(arm.sign,1);count++;
   arm=extension(arm.e,arm.sign,'sedan',null,id);
  }
  assert.equal(count,8);assert.equal(arm.e.name,approach.name);assert.notEqual(arm.e,approach);
  const to=net.place({e:arm.e,d:arm.e.len/2});
  const path=directions(to)(net.place({e:approach,d:approach.len/2})).points;
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i];
   if(centre(a)>37&&centre(b)>37)continue;
   for(let j=0;j<=12;j++)assert.ok(centre({x:a.x+(b.x-a.x)*j/12,z:a.z+(b.z-a.z)*j/12})>8.1);
  }
 }
});
test('quarter hours trigger once through a slow frame, synchronized with all four dials',()=>{
 assert.equal(struckQuarter(9.984,10.033),true);
 assert.equal(struckQuarter(10.033,10.126),false);
 assert.equal(struckQuarter(69.99,70),true);assert.equal(struckQuarter(5,30),false);
 assert.equal(dialTime(10,false),645);
 assert.equal(dialTime(10,true),1245);
 const h=hall();huxiFronts(h,find('clock'),false);h.finish();
 const hands=[];
 h.root.traverse(o=>{if(o.name==='分针')hands.push(o);});
 assert.equal(hands.length,4);h.root.userData.setDial(10);
 for(const a of hands)assert.ok(Math.abs(Math.sin(a.rotation.z)-1)<1e-6);
 h.root.userData.setDial(70);
 for(const a of hands)assert.ok(Math.abs(Math.sin(a.rotation.z))<1e-6);
 disposeObjects(h.root);
});
test('quayside lighters are moored clear of the oar arc, the slipways, each other and dry ground',()=>{
 const boats=wharfBoats(net);
 assert.ok(boats.length>12);
 for(const [i,b]of boats.entries()){
  const {d,s}=localCreek(b.x,b.z);
  assert.ok(Math.hypot(s,Math.max(30-d,0,d-88))>b.r+8);
  for(const q of boats.slice(0,i))assert.ok(Math.hypot(q.x-b.x,q.z-b.z)>q.r+b.r+3);
  const a=Math.cos(b.yaw),c=Math.sin(b.yaw);
  for(const u of [-b.r,0,b.r])for(const v of [-1.6,1.6]){
   const x=b.x+u*a-v*c,z=b.z+u*c+v*a;
   assert.ok(net.wet(x,z)&&!net.deckAt(x,z));
  }
 }
});
test('Hsiao Sha remains a water gap: hail, cross, walk ashore, return and reset',()=>{
 for(const start of [0,1]){
  const p={foot:true,...creekPoint([30,88][start])},f=sampan();
  assert.equal(ferryStop(p),start);
  assert.ok(!f.use({...p,foot:false}));
  for(let turn=0;turn<2;turn++){
   assert.ok(f.use(p));
   assert.equal(f.calling,start===1&&!turn);
   let land=false,wet=0;
   for(let j=0;j<2000&&f.active;j++){
    const prev={...p};if(turn===1&&j===80)f.use(p);
    land=f.step(p,.023,.023*j);
    const {d,s}=localCreek(p.x,p.z);
    assert.ok(Math.abs(s)<.01&&d>29.9&&d<88.1);
    assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<.92);
    if(net.wet(p.x,p.z)){
     wet++;assert.ok(p.y>-.082);
     if(d>41&&d<76)assert.ok(Math.abs(f.d-d)<1e-7&&net.support(p.x,p.z)<0);
    }
   }
   assert.ok(land&&wet>50);assert.equal(ferryStop(p),turn===start?1:0);
  }
  f.use(p);f.step(p,9,0);f.reset();assert.ok(!f.active);
 }
 assert.equal(net.creekBridges.find(b=>b.type==='造币厂桥').timber,5);
});
test('the Foochow shop order can be picked up in the print shop, and the meal can only be settled after serving',()=>{
 const book={},ctx={book,inspect(){},message(){},receipt(){}};
 function room(id){
  const h=hall();h.sign=()=>{};
  interiors[id](h);h.finish();disposeObjects(h.root);
  return key=>h.actions.find(a=>a.id===key).use(ctx);
 }
 const pick=room('chunghwa'),print=room('pressWorks'),dine=room('juxing');
 pick('pickbook');pick('pickbook');
 print('printRun');assert.equal(book.macCopy,undefined);
 for(const id of ['order','sort','proof','printRun'])print(id);
 assert.equal(book.macCopy,'辭書');
 dine('settle');assert.ok(!book.paid);dine('orderFood');dine('stove');dine('settle');assert.ok(book.paid);
 dine('orderFood');assert.ok(!book.paid&&book.served==null);
 const fabric=room('hongshou');fabric('swatch');fabric('swatch');assert.equal(book.swatch,1);
});
