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
import {court,soffit,hallWidth,rooftop} from '../src/shanghai1936/east-plan.js';
import {streetStops} from '../src/shanghai1936/east-stops.js';
import {easternStreets} from '../src/shanghai1936/east-street.js';

const n=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const p=setPlots(n);
p.district=commercialDistrict(n,p);
p.district.stops.unshift(...p.places);
const venues=openDoors(n,p),index=directory(n,p,venues);
const {surfaces:{at,crossesWall},walkSurfaces}=periodSpace(n,p);
const stops=streetStops(n,p);
const hotels=p.scenic.filter(q=>q.bundHotel);
const sample=(q,u,v,y=100)=>{
 const a=world(q,u,v);
 return at(a.x,a.z,0,y,.24,1.8,true);
};
test('east end addresses resolve once and all approaches start on connected streets',()=>{
 for(const stop of [...stops,...venues.filter(o=>['palace','silver','photo'].includes(o.id))]){
  assert.equal(index.search(stop.label).filter(o=>o.label===stop.label).length,1,stop.label);
  assert.ok(n.support(stop.x,stop.z)>1.64,stop.label);
  assert.ok(directions(stop)(n.visits[0]),stop.label);
 }
 for(const [alias,key]of [['南京路378号','photo'],['南京东路432号','silver'],['黄浦滩路19号','palace']])
  assert.ok(index.search(alias).some(o=>o.id===key),alias);
});
test('eastern lots and both tapered hotel outlines leave the pavement and one another clear',()=>{
 assert.equal(p.east.length,115);
 assert.equal(hotels.length,2);
 for(const q of [...p.east,...hotels]){
  for(let i=0;i<q.polygon.length;i++){
   const [x,z]=q.polygon[i],[X,Z]=q.polygon[(i+1)%q.polygon.length];
   for(let j=0;j<36;j++){
    const a=world(q,x+(X-x)*j/36,z+(Z-z)*j/36);
    assert.ok(n.support(a.x,a.z)<-2.68,q.name+' '+n.support(a.x,a.z));
    for(const r of p.slots.at(a.x,a.z)){
     if(r===q||q.id&&q.id===r.id||r.reserved&&!r.east&&!r.merchant)continue;
     const [u,v]=unproject(r,a.x,a.z);
     if(Math.abs(u)>=(r.extent||r.w/2)-.002||Math.abs(v)>=r.d/2-.002)continue;
     assert.ok(r.polygon&&signedMargin(r.polygon,u,v)>-.002,q.name+' '+(r.name||r.type));
    }
   }
  }
 }
 for(const q of p.east.filter(a=>a!==court&&a.key!=='yard'))assert.ok(Math.abs(sample(q,0,0).floor-q.h)<.1,q.name);
 assert.ok(Math.abs(sample(hotels.find(q=>q.id==='palace'),29,34).floor-29.9)<.2);
});
test('east street meshes load once, clear the lanes and switch off away from the street',()=>{
 const scene=new T.Scene(),update=easternStreets(scene,p,false);
 update(4100,4340);assert.equal(scene.children.length,0);
 for(const q of p.east)update(q.x,q.z);
 assert.equal(scene.children.length,5);
 scene.updateMatrixWorld(true);
 const point=new T.Vector3(),m=new T.Matrix4();
 let min=Infinity,checked=0;
 scene.traverse(o=>{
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
 update(4100,4340);assert.ok(scene.children.every(o=>!o.visible));
 disposeObjects(scene);
});
test('all three Buddha Street entrances connect on foot, with a separate overhead slab and roof',()=>{
 const gates=stops.filter(q=>q.stroll&&q.label!=='佛陀街');
 assert.equal(gates.length,3);
 for(const s of gates)for(const [a,b] of [[s,s.stroll],[s.stroll,court]]){
  assert.ok(!crossesWall(a.x,a.z,b.x,b.z,0,.29,1.8),s.label);
  for(let j=0;j<=120;j++){
   const x=a.x+(b.x-a.x)*j/120,z=a.z+(b.z-a.z)*j/120;
   assert.ok(n.support(x,z,true)>.29,s.label);
   assert.ok(Math.abs(walkSurfaces.sample(x,z,0)?.y)<.1,s.label);
  }
 }
 assert.equal(sample(court,0,0,0).floor,0);
 assert.ok(Math.abs(sample(court,0,2,0).ceiling-(soffit-1.85))<1e-5);
 assert.ok(sample(court,0,0,0).ceiling<2.5);
 assert.ok(sample(court,5,0,0).ceiling<1.4);
 const a=world(court,1.5,0),b=world(court,15,0);
 assert.ok(crossesWall(a.x,a.z,b.x,b.z,1.7,.29,1.8));
 assert.ok(!crossesWall(a.x,a.z,b.x,b.z,.2,.29,1.8));
 assert.ok(sample(court,0,0,soffit-1.6).blocked);
 assert.ok(sample(court,-hallWidth-.46,0,0).blocked);
 assert.equal(sample(court,0,0).floor,court.h);
 for(const [u,v,,,H]of rooftop)assert.equal(sample(court,u,v).floor,H);
});

function make(id,level=1,book={}){
 const h=hall();h.level=level;h.book=book;h.venue=venues.find(v=>v.id===id);
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 interiors[id](h);h.get=key=>h.actions.find(a=>a.id===key);
 return h;
}
test('studio and hotel transfers land in walkable space facing into the room',()=>{
 for(const [id,count]of [['photo',4],['palace',2]]){
  const rooms=Array.from({length:count},(_,i)=>make(id,i+1));
  for(const h of rooms){
   for(const a of h.actions){
    if(!a.transfer)continue;
    const {level,p}=a.transfer,room=rooms[level-1];
    assert.ok(walkable(room,p.x,p.z));
    assert.ok(walkable(room,p.x+1.45*Math.sin(p.heading),p.z+1.45*Math.cos(p.heading)));
    for(const k of room.actions){
     const end=aisle(room,p,k)?.at(-1)??p;
     const d=o=>Math.hypot(end.x-o.x,end.z-o.z);
     assert.ok(d(k)<.401&&room.actions.every(o=>o===k||d(o)>d(k)),k.id);
    }
   }
  }
  if(id==='palace'){
   const h=rooms[0],a=h.get('steps'),path=aisle(h,{x:0,z:h.entry},a);
   let y=0;
   for(const q of path){
    const height=h.elevation(q.x,q.z);
    assert.ok(height>=y&&height-y<.25,q.z+' '+height+' '+y);y=height;
   }
   assert.ok(y>5.55);
   assert.equal(rooms[1].outlook.angle,h.outlook.angle);
  }
 }
});
test('a studio sitting yields a fresh negative and only a processed print can be collected',()=>{
 const h=make('photo',2),proof=make('photo').get('proof'),lab=make('photo',4);
 let visits=0,draws=0;
 const book={},body={visible:true},target={};
 const opts={book,t:16,audio:{stamp(){}},inspect(){visits++;},message(){}};
 const renderer={
  getRenderTarget:()=>target,setRenderTarget(t){this.current=t;},clear(){},
  render(){assert.equal(body.visible,false);draws++;},
  readRenderTargetPixels(t,x,y,w,h,buffer){buffer.fill(218,0,w*h*2);}
 };
 proof.use(opts);lab.get('develop').use(opts);assert.equal(visits,0);
 h.get('expose').use(opts);h.beforeDraw(renderer,null,{book},body);h.beforeDraw(renderer,null,{book},body);
 assert.ok(body.visible&&renderer.current===target&&draws===1);
 assert.equal(book.plate.image.length,384*480);
 assert.ok(book.plate.image[0]>book.plate.image.at(-1));
 proof.use(opts);assert.equal(visits,1);
 lab.get('negative').use(opts);lab.get('develop').use(opts);proof.use(opts);
 assert.ok(book.plate.developed);assert.equal(visits,4);
 const first=book.plate,room=make('palace',2,book);
 assert.ok(aisle(room,room.spawn,room.get('album'))?.length);
 assert.ok(!make('palace',2).get('album'));
 const couple=make('photo',3);couple.get('expose').use(opts);couple.beforeDraw(renderer,null,{book},body);
 assert.ok(book.plate.group&&!book.plate.developed&&draws===2);
 assert.ok(book.keepsake===first);
 const buffer=book.plate;
 h.get('expose').use({...opts,enabled:false});
 h.beforeDraw(renderer,null,{book},body);
 assert.ok(book.plate===buffer&&draws===2);
});

