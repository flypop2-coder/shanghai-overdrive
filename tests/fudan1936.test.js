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
import {drawCollege,circuit,collegeGate} from '../src/shanghai1936/fudan-campus.js';
import {freeThrow} from '../src/shanghai1936/fudan-rooms.js';
import {roofAt,local,site,inlet,through,arch,gardenSpan,archedWalk} from '../src/shanghai1936/fudan-plan.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net);
plots.district=commercialDistrict(net,plots);
const venues=openDoors(net,plots),index=directory(net,plots,venues);
const {surfaces:{at}}=periodSpace(net,plots);
const {places,views,lots,byKey,entry}=plots.futan;
const sites=[entry,...places,...views];
test('the 1936 campus keeps a single street gate, period names and searchable aliases',()=>{
 assert.equal(places.length,12);
 assert.equal(views.length,10);
 assert.equal(lots.length,16);
 assert.equal(plots.civic.filter(o=>o.civic==='fudan'||o.label===entry.label).length,1);
 for(const a of sites){
  assert.equal(index.search(a.label).filter(o=>o.label===a.label).length,1,a.label);
  if(a.id)assert.equal(nearDoor(venues,{...a.door,foot:true})?.id,a.id);
  assert.ok(net.support(a.x,a.z)>1.6,a.label+' parking');
  assert.ok(net.support(a.stroll.x,a.stroll.z,true)>.21,a.label+' on foot');
  assert.ok(!at(a.stroll.x,a.stroll.z,0,0,.236,1.74,true).blocked,a.label+' view');
 }
 for(const [word,label]of [['南轩','登辉园'],['相伯堂','复旦第五宿舍'],['奕住堂','仙舟图书馆'],['零号门','复旦大学江湾校址'],['校医院','佩琳院']])
  assert.ok(index.search(word).some(a=>a.label===label),word);
 assert.equal(places.filter(a=>a.id).length,9);
});
function walk(A,B){
 const N=Math.ceil(Math.hypot(A.x-B.x,A.z-B.z)*4);
 for(let i=0;i<=N;i++){
  const x=A.x+(B.x-A.x)*i/N,z=A.z+(B.z-A.z)*i/N;
  assert.ok(net.support(x,z,true)>.17,'pavement '+x+' '+z);
  assert.ok(!at(x,z,0,0,.236,1.74,true).blocked,'passage '+x+' '+z);
 }
}
test('the way to each front door passes through the open side gate',()=>{
 for(const a of places){
  let from=a;
  for(const to of [...a.approach,a.stroll]){walk(from,to);from=to;}
 }
 const hit=(u,y)=>{const {x,z}=site(29.35+u,93.8);return at(x,z,0,y,.236,1.76,true);};
 assert.ok(hit(0,0).blocked);
 for(const u of [-3.75,3.75]){
  assert.ok(through(u,.22));
  assert.ok(!hit(u,0).blocked);
  assert.ok(hit(u,1.5).blocked);
 }
 const [u,v]=local(arch.x,arch.z);
 assert.ok(Math.hypot(u-29.35,v-93.8)<1e-6);
});
test('roof clearance follows the wings, recessed centre and portico',()=>{
 for(const [i,a]of lots.entries()){
  for(const b of lots.slice(i+1))assert.ok(!overlaps(a,b,.31),a.key+' and '+b.key);
  assert.ok(roofAt(a,0,0)>=a.h-.01,a.key);
  assert.ok(!net.wet(a.x,a.z));
 }
 const lib=byKey.get('sienchow'),t=byKey.get('tsebin');
 assert.equal(roofAt(lib,0,7.01),0);
 assert.ok(roofAt(lib,11.32,7.01)>8);
 assert.equal(roofAt(t,0,8.125),0);
 assert.ok(roofAt(t,2.03,8.125)>10);
 assert.ok(roofAt(t,0,8.125,0,11)>11);
 assert.equal(byKey.get('fifthHall').f,3);
});
test('two crossings connect dry banks without a gap or a duplicate water sheet',()=>{
 for(const i of [0,inlet.length-2]){
  const t=(inlet[i]+282)/405;
  assert.ok(t>=0&&t<=1);
  assert.ok(Math.abs(inlet[i+1]+8302+162*t)<1e-6);
 }
 const x=(inlet[0]+inlet.at(-2))/2,z=(inlet[1]+inlet.at(-1))/2;
 const creek=net.plan.water.filter(p=>p.includes(inlet[0]));
 assert.equal(creek.length,1);
 assert.ok(creek[0].includes(-8464)&&creek[0].includes(inlet.at(-2)));
 for(const delta of [-2,-.2,0,.2,2])assert.ok(net.wet(x,z+delta));
 walk(site(166,67),site(236,67));
 const {u,v,half,r}=gardenSpan;
 const foot=periodSpace(net,plots).walkSurfaces;
 for(const dir of [1,-1]){
  let y=0;
  for(let i=-110;i<=110;i++){
   const {x,z}=site(u,v+dir*i*half/100);
   const sample=foot.sample(x,z,y);
   assert.ok(sample,'step '+i);
   assert.ok(Math.abs(sample.y-y)<.03);
   assert.ok(Math.abs(sample.y-(archedWalk(x,z)?.y||0))<.001);
   y=sample.y;
  }
 }
 for(const dx of [-r,r]){
  const {x,z}=site(u+dx,v);
  assert.ok(at(x,z,0,.755,.236,1.76,true).blocked);
  assert.ok(!at(x,z,0,6,.236,1.76,true).blocked);
 }
});
test('perimeter walkers keep their speed through all four rounded corners',()=>{
 const lap=2*(49.35+103.98)+10*Math.PI;
 for(let i=0;i<lap;i+=.5){
  const [u,v,a]=circuit(i),[U,V]=circuit(i+.5);
  assert.ok(Math.abs(Math.hypot(u-U,v-V)-.5)<.001);
  for(const offset of [-.84,.84]){
   const {x,z}=site(u+offset*Math.cos(a),v-offset*Math.sin(a));
   assert.ok(net.support(x,z,true)>.21&&!at(x,z,0,0,.236,1.76,true).blocked);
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
  drawCollege(h,lots,night);collegeGate(h,night);validate(h);
 }
});
test('reading room capacity and shelf rows span two floors',()=>{
 const a=space('sienchow'),b=space('sienchow',2);
 assert.equal(a.readingSeats+b.readingSeats,400);
 assert.equal(b.stackCount,40);
 assert.ok(a.outside&&b.outside&&a.outlook.y<b.outlook.y);
 validate(a);validate(b);
});
test('the ball reaches the rim and settles above the gym floor',()=>{
 assert.deepEqual(freeThrow(1.09),[0,3.05,-10.812]);
 const [x,y,z]=freeThrow(0);assert.deepEqual([x,y,z],[0,1.813,-6.566]);
 for(let i=1;i<=600;i++){
  const [x,y,z]=freeThrow(i/100),[X,Y,Z]=freeThrow((i-1)/100);
  assert.ok(y>=.119-1e-7&&Math.hypot(x-X,y-Y,z-Z)<.102);
 }
 assert.equal(freeThrow(7)[1],.119);
});
test('all ground and upper floor interactions have safe approaches and returns',()=>{
 for(const [id,level,count] of [['sienchow',1,4],['sienchow',2,3],['chien',1,4],['chien',2,3],['firstHall',1,4],['firstHall',2,4],['firstHall',3,3],['eastHall',1,4],['eastHall',2,3],['tsebin',1,4],['tsebin',2,3],['collegeGym',1,3],['collegeMess',1,3],['yenHouse',1,4],['yenHouse',2,3],['peilin',1,4],['peilin',2,4],['peilin',3,3]]){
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
