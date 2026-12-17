import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots} from '../src/shanghai1936/parcels.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {directory} from '../src/shanghai1936/directory.js';
import {openDoors,nearDoor} from '../src/shanghai1936/venues.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors,aisle,walkable} from '../src/shanghai1936/room.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';
import {fore,plane,planeRoof,planeSteps} from '../src/shanghai1936/aero-plan.js';
import {civicHeight} from '../src/shanghai1936/civic-plan.js';
import {miniature} from '../src/shanghai1936/civic-works.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net);
plots.district=commercialDistrict(net,plots);
const venues=openDoors(net,plots),index=directory(net,plots,venues);
const {surfaces:{at}}=periodSpace(net,plots);
const {west,east,museum,views}=plots.aero;
test('1936 exhibition venues replace their old markers and share one plane footprint',()=>{
 assert.equal(west.siteCenter,east.siteCenter);
 assert.equal(plots.civic.filter(q=>q.civic==='aviation').length,1);
 assert.equal(plots.civic.filter(q=>q.civic==='museum').length,1);
 assert.equal(views.length,7);
 for(const [k,id] of [['飞机楼','airGallery'],['机尾','airOffice'],['中国建筑展览会','buildingFair']])
  assert.equal(index.search(k)[0].id,id);
 for(const a of [west,east,museum,...views]){
  assert.equal(index.search(a.label).filter(o=>o.label===a.label).length,1,a.label);
  if(a.id)assert.equal(nearDoor(venues,{...a.door,foot:true})?.id,a.id);
  assert.ok(net.support(a.x,a.z)>1.6,a.label+' parking');
  assert.ok(net.support(a.stroll.x,a.stroll.z,true)>.21,a.label+' on foot');
  assert.ok(!at(a.stroll.x,a.stroll.z,0,0,.236,1.74,true).blocked,a.label+' view');
 }
 assert.equal(west.road,'府前左路');assert.equal(east.road,'府南左路');
 assert.ok(west.door.x<east.door.x&&museum.door.z<west.door.z);
});
function walk(A,B){
 const N=Math.ceil(Math.hypot(A.x-B.x,A.z-B.z)*4);
 for(let i=0;i<=N;i++){
  const x=A.x+(B.x-A.x)*i/N,z=A.z+(B.z-A.z)*i/N;
  assert.ok(net.support(x,z,true)>.17,'pavement '+x+' '+z);
  assert.ok(!at(x,z,0,0,.236,1.74,true).blocked,'passage '+x+' '+z);
 }
}

test('the two April venues are joined on foot, with no crossing through a pool or flagstaff',()=>{
 const path=[west.door,fore(0,47.47),fore(-76.85,47.47),museum.door];
 for(let i=1;i<path.length;i++)walk(path[i-1],path[i]);
 for(const p of [fore(-8.72,36.38),fore(0,14.665),fore(-18,14),{x:2613,z:-9435+24},{x:2613,z:-9435-24}]){
  assert.ok(net.support(p.x,p.z,true)<0,'water, building or flagstaff');
 }
 walk({x:2620.34,z:-9445},{x:2620.34,z:-9425});
});
test('the central drum, wings, tail, museum returns and the open corners have distinct clearances',()=>{
 for(const s of [-1,1]){
  assert.equal(planeRoof(15*s,plane.nose),10.527);
  assert.equal(planeRoof(15*s,0),0);
  assert.equal(planeRoof(9*s,-15),4.63);
  assert.deepEqual([.2,.6,1,1.5].map(d=>planeSteps(0,s*(plane.half+d))),[.435,.29,.145,0]);
  assert.equal(civicHeight(museum.siteCenter,24*s,14,0,0),4.882);
  assert.equal(civicHeight(museum.siteCenter,14*s,14,0,0),0);
 }
 assert.ok(planeRoof(0,plane.nose)>14);
 assert.ok(civicHeight(museum.siteCenter,0,6.91,0,0)>23);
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

test('the east office has a separate 350 seat auditorium, the museum has an open stairwell',()=>{
 const office=space('airOffice'),hallway=space('airOffice',2),gallery=space('buildingFair',2);
 assert.equal(office.officeCount,8);assert.equal(hallway.seats,350);
 assert.equal(walkable(gallery,0,0),false);
 assert.equal(walkable(gallery,0,-7.3),true);
 assert.ok(gallery.floorOpening);
 for(const h of [office,hallway,gallery])validate(h);
 for(const key of ['aviation','museum']){
  const h=hall();h.sign=()=>{};miniature(h,key);validate(h);
 }
});
test('all ground and upper floor interactions have safe approaches and returns',()=>{
 for(const [id,level,count] of [['airGallery',1,6],['airGallery',2,4],['airGallery',3,4],['airGallery',4,3],['airGallery',5,3],['airOffice',1,4],['airOffice',2,4],['buildingFair',1,6],['buildingFair',2,6]]){
  const h=space(id,level),start=h.spawn??{x:0,z:h.entry};
  assert.equal(h.actions.length,count,id);
  for(const a of h.actions){
   const msg=id+' '+level+' '+a.id;
   assert.ok(walkable(h,a.x,a.z),msg);
   const path=aisle(h,start,a);
   assert.ok(path?.length,msg);
   for(const b of h.actions)if(a!==b)assert.ok(aisle(h,a,b),msg+' to '+b.id);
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
