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
import {mass} from '../src/shanghai1936/museum-plan.js';
import {fronts} from '../src/shanghai1936/museum-street.js';
import {point} from '../src/shanghai1936/foochow-plan.js';
import {lantern} from '../src/shanghai1936/creek-plan.js';
import {signedMargin} from '../src/shanghai1936/nanking-plan.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net);
plots.district=commercialDistrict(net,plots);
const venues=openDoors(net,plots),index=directory(net,plots,venues);
const {surfaces:{at}}=periodSpace(net,plots);
const {places,views,lots,byKey}=plots.museum;
const pair=byKey.get('pressPair');
const cinema=venues.find(o=>o.id==='capitol');
const sites=[...places,...views,cinema];

test('Museum Road addresses, cross-street aliases and original quay pin resolve only once',()=>{
 assert.equal(lots.length,53);
 assert.equal(places.length,20);
 assert.equal(views.length,11);
 for(const a of sites){
  assert.equal(index.search(a.label).filter(o=>o.label===a.label).length,1,a.label);
  if(a.id){
   const v=venues.find(v=>v.id===a.id);
   assert.ok(v,a.label);assert.equal(nearDoor(venues,{...a.door,foot:true}),v);
  }
 }
 for(const [text,label] of [['圆明园路55号','女青年会大楼'],['圆明园路133号','女青年会大楼'],['伍连德讲堂','亚洲文会大楼'],['虎丘路20号','亚洲文会大楼'],['光陆戏院','光陆大戏院'],['虎丘路128号','广学大楼'],['圆明园路209号','真光大楼']]){
  assert.ok(index.search(text).some(a=>a.label===label),text);
 }
 assert.equal(plots.creek.lots.filter(a=>a.key==='pressPair').length,1);
 assert.ok(!lots.includes(pair));
 assert.equal(plots.creek.places.filter(a=>a.id==='capitol').length,1);
});

test('Forecourts and all viewing points have ground support and the historic trades do not take up a road or overlap',()=>{
 for(const q of [...lots,pair]){
  for(const a of plots.slots.near(q.x,q.z,145)){
   if(q!==a)assert.ok(!overlaps(q,a,.12),q.key+' and '+a.key);
  }
  for(const i of [-.5,-.25,0,.25,.5])for(const j of [-.5,-.25,0,.25,.5]){
   const {x,z}=point(q,i*q.w,j*q.d);
   assert.ok(net.support(x,z)<-3,q.key);
  }
 }
 for(const a of sites){
  const {x,z}=a.stroll;
  assert.ok(net.support(a.x,a.z)>1.6,a.label);
  assert.ok(net.support(x,z,true)>.41,a.label);
  assert.ok(!at(x,z,0,0,.23,1.74,true).blocked,a.label);
 }
});
test('1932 publishers have different roof levels and one open light well. Other visitors can land on the correct steps',()=>{
 const roof=(q,u,v)=>{
  const {x,z}=point(q,u,v);
  return at(x,z,0,65,.21,1.77,false).floor;
 };
 assert.equal(roof(pair,9.658,0),25.6);
 assert.equal(roof(pair,10.207,-5.22),22.4);
 assert.equal(roof(pair,-9.709,0),29.93);
 assert.equal(roof(pair,0,-2.916),0);
 assert.equal(roof(pair,0,4.346),21.95);
 const youth=byKey.get('youth');
 for(const i of [0,1,2,3])assert.equal(roof(youth,0,youth.d/2-.79-2.02*i),22.35+3.7*i);
 const q=byKey.get('gibb');
 assert.ok(mass(q,q.w/2-3.32,q.d/2-3.313)>q.h);
 const t=byKey.get('capitol');
 for(const u of [-4.101,4.101])for(const v of [-3.996,3.996])assert.ok(signedMargin(t.polygon,lantern.u+u,lantern.v+v)<0);
 assert.equal(roof(t,lantern.u,lantern.v),38.117);
});
function space(id,level=1){
 const h=hall();h.level=level;h.book={};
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
test('Day and night exteriors and the independently batched alleys have finite transforms',()=>{
 for(const night of [false,true]){
  const h=hall();h.sign=h.window=()=>{};fronts(h,[...lots,pair],night);validate(h);
 }
});
test('Check every new room, all RAS floors, both directions of each landing and access to both exhibitions',()=>{
 for(const [id,levels] of [['ras',[1,2,3,4,5,6]],['youth',[1,4]],['capitol',[1]],['industrial',[1]],['gibb',[1]]]){
  for(const [i,level] of levels.entries()){
   const h=space(id,level),start={x:0,z:h.entry};
   assert.ok(walkable(h,0,h.entry),id);
   assert.equal(h.actions.find(a=>a.id==='upstairs')?.transfer?.level,levels[i+1]);
   assert.equal(h.actions.find(a=>a.id==='downstairs')?.transfer?.level,levels[i-1]);
   for(const a of h.actions){
    assert.ok(walkable(h,a.x,a.z),a.id);
    assert.ok(aisle(h,start,a),a.id);
    if(a.transfer){
     const to=space(id,a.transfer.level);
     assert.ok(walkable(to,a.transfer.p.x,a.transfer.p.z));
     disposeObjects(to.root);
    }
   }
   if(id==='capitol')assert.deepEqual(h.seats,{stalls:580,gallery:362,boxes:32});
   if(id==='industrial')assert.ok(Math.abs(h.elevation(0,3.9)-13*.143)<.001&&h.elevation(0,h.entry)===0);
   validate(h);
  }
 }
});
test('The tea order carries its selected mark to the bank and film admission is venue-specific',()=>{
 const tea=space('gibb'),bank=space('industrial'),film=space('capitol');
 const book={ticket:true};
 const use=(h,id)=>h.actions.find(a=>a.id===id).use({book,inspect(){},receipt(){}});
 use(bank,'draft');assert.equal(book.bankCopy,undefined);
 use(tea,'teaTin');const first=book.teaSample;
 use(tea,'teaTin');assert.notEqual(book.teaSample,first);
 use(tea,'teaBill');use(bank,'draft');assert.equal(book.bankCopy,book.teaSample);
 assert.equal(book.capitolTicket,undefined);use(film,'capTicket');assert.ok(book.capitolTicket);
 for(const h of [tea,bank,film])disposeObjects(h.root);
});
