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
import {block,world,passages} from '../src/shanghai1936/kiangse-plan.js';
import {cathedralClose} from '../src/shanghai1936/kiangse-street.js';
import {designs} from '../src/shanghai1936/west.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net),smc=plots.monuments.find(q=>q.id==='municipal');
plots.district=commercialDistrict(net,plots);
const venues=openDoors(net,plots),index=directory(net,plots,venues);
const {surfaces:{at}}=periodSpace(net,plots);
const {lots,places,routes}=plots.trinity;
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

test('the cathedral faces Kiangse, with the tower right of its east front and school on Kiukiang',()=>{
 const church=lots.find(q=>q.key==='nave'),tower=lots.find(q=>q.key==='tower'),school=lots.find(q=>q.key==='school');
 const door=venues.find(v=>v.id==='trinity').door;
 assert.ok(door.x>church.x&&tower.z<door.z);
 assert.equal(tower.h,48);
 assert.equal(net.nearest(school.x,school.z).e.name,'九江路');
 assert.equal(index.search('红礼拜堂')[0].id,'trinity');
 assert.equal(index.search('九江路219号')[0].id,'cathedralSchool');
 assert.ok(floor(tower,65).floor>47.8);
 for(const q of [...lots,smc]){
  for(const other of plots.slots.near(q.x,q.z,91)){
   if(other===q||other.kiangse)continue;
   assert.ok(!overlaps(q,other,.12),q.key+' '+other.type);
  }
 }
});
test('all stops have an address, a drive and an uninterrupted last walk from the parked car',()=>{
 assert.equal(places.length,11);
 for(const o of places){
  assert.equal(index.search(o.label).filter(q=>q.label===o.label).length,1,o.label);
  assert.ok(net.support(o.x,o.z)>1.72);
  assert.ok(directions(o)(net.visits[0])?.distance>0,o.label);
  route([o,...(o.approach||[]),o.door||o.stroll]);
  clear(o.stroll);
  if(o.id)assert.equal(nearDoor(venues,{...o.stroll,foot:true}),o);
 }
 for(const line of routes){
  const ends=[];
  for(let i=0;i<line.length;i+=2)ends.push({x:line[i],z:line[i+1]});
  route(ends);
 }
});
test('courtyard, two underpasses and east porch distinguish the ground from the roof above',()=>{
 const yard=world(-24,19,smc);
 assert.equal(floor(yard,50).floor,0);
 assert.ok(floor(world(5,-5,smc),50).floor>13);
 for(const [i,[A,B,U,V]]of passages.entries()){
  const start=places.find(o=>o.label===(i===0?'工部局北门':'工部局东南门')).stroll;
  const end=world(U,V,smc),d=Math.hypot(end.x-start.x,end.z-start.z)+1.5;
  const straight={x:start.x+d*Math.sin(start.heading),z:start.z+d*Math.cos(start.heading)};
  route([start,straight]);
  assert.ok(Math.hypot(straight.x-end.x,straight.z-end.z)<1.51);
  const q=world((A+U)*.5,(B+V)*.5,smc);
  clear(q);
  assert.ok(floor(q).ceiling>2.9&&floor(q).ceiling<3.55);
  assert.ok(floor(q,4.25).blocked);
  assert.ok(floor(q,51).floor>17);
 }
 const porch=world(45,2);
 clear(porch);
 assert.ok(floor(porch,1.91).blocked);
 assert.ok(floor(porch,8).floor>6);
 assert.ok(floor(world(46.8,3.79)).blocked);
});
function build(draw,p){
 const h=hall();h.sign=()=>{};h.window=()=>{};draw(h,false);h.finish();
 const o=h.root;o.position.set(p.x,0,p.z);o.rotation.y=p.angle;
 if(p===smc)o.scale.set(smc.w/120,1,smc.d/96);
 o.updateMatrixWorld(true);
 return o;
}
test('built walls and pillars stay off the roads and both passage openings are real holes through the mesh',()=>{
 const point=new T.Vector3(),m=new T.Matrix4();
 for(const [draw,q]of [[cathedralClose,block],[designs.municipal,smc]]){
  const o=build(draw,q);let count=0,min=Infinity;
  o.traverse(child=>{
   if(!child.isMesh)return;
   const attr=child.geometry.attributes.position;
   for(let k=0;k<(child.isInstancedMesh?child.count:1);k++){
    if(child.isInstancedMesh){child.getMatrixAt(k,m);m.premultiply(child.matrixWorld);}
    else m.copy(child.matrixWorld);
    for(let j=0;j<attr.count;j++){
     point.fromBufferAttribute(attr,j).applyMatrix4(m);
     assert.ok(Number.isFinite(point.x+point.y+point.z));
     if(point.y>6.6)continue;
     min=Math.min(min,-net.support(point.x,point.z));count++;
    }
   }
  });
  assert.ok(count>1000&&min>.41,'vertices '+count+' clearance '+min);
  if(q===smc)for(const [x,z,X,Z]of passages){
   const a=world(x,z,smc),b=world(X,Z,smc);
   const dir=new T.Vector3(b.x-a.x,0,b.z-a.z),len=dir.length();dir.normalize();
   for(const offset of [-.58,0,.58]){
    const origin=new T.Vector3(a.x+offset*dir.z,1.56,a.z-offset*dir.x).addScaledVector(dir,-2.5);
    const hits=new T.Raycaster(origin,dir,0,len+4).intersectObject(o,true);
    assert.equal(hits.length,0,'obstructed municipal arch '+x);
   }
  }
  disposeObjects(o);
 }
});
test('the classroom map uses the game survey and its bell has interactive sound and motion',()=>{
 const school=venues.find(v=>v.id==='cathedralSchool');
 assert.equal(school.lesson.roads,net.plan.roads);assert.equal(school.lesson.water,net.plan.water);
 const h=hall();h.venue=school;h.sign=()=>{};
 interiors.cathedralSchool(h);
 let rang=0,look=0;
 h.actions.find(a=>a.id==='handbell').use({audio:{schoolBell(){rang++;}},inspect(){look++;},t:10});
 for(const fn of h.animations)fn(10.01,.01,{});
 assert.equal(rang,1);assert.equal(look,1);
 assert.ok(h.root.children.some(o=>Math.abs(o.rotation.z)>.05));
 h.finish();disposeObjects(h.root);
});
