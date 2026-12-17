import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots} from '../src/shanghai1936/parcels.js';
import {directory} from '../src/shanghai1936/directory.js';
import {world,signedMargin} from '../src/shanghai1936/nanking-plan.js';
import {departments,registerShoppingStreet,row,chekiang,galleries,unproject} from '../src/shanghai1936/arcade-survey.js';
import {companyFacade} from '../src/shanghai1936/arcade-architecture.js';
import {commercialDistrict,boulevardStops,skywalks,namedShops} from '../src/shanghai1936/arcades.js';
import {shops} from '../src/shanghai1936/shop-plan.js';
import {tradeFronts} from '../src/shanghai1936/shop-rows.js';
import {openDoors,nearDoor,directions} from '../src/shanghai1936/venues.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors,aisle,walkable} from '../src/shanghai1936/room.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

const source=JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url))));
const roads=JSON.stringify(source.roads);
const n=atlas(source),p=setPlots(n);
p.district=commercialDistrict(n,p);
const venues=openDoors(n,p),index=directory(n,p,venues);
const {at,crossesWall}=periodSpace(n,p).surfaces;
const stores=Object.values(departments);
const sample=(q,u,v,y=100)=>{
 const a=world(q,u,v);
 return at(a.x,a.z,0,y,.24,1.8,true);
};
function make(id,level=1){
 const h=hall();h.level=level;
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 interiors[id](h);h.get=id=>h.actions.find(a=>a.id===id);
 return h;
}
test('the tram line and junctions share corrected endpoints without modifying the source tile',()=>{
 assert.equal(JSON.stringify(source.roads)===roads,true);
 assert.equal(JSON.stringify(registerShoppingStreet(n.plan).roads)===JSON.stringify(n.plan.roads),true);
 const links=n.edges.filter(e=>e.name==='南京路'&&unproject(row,e.x,e.z)[0]<580);
 assert.ok(links.length>=8);
 const seen=new Set();
 for(const e of links){
  assert.ok(Math.abs(e.u*row.b-e.v*row.a)<.105);
  for(const [x,z] of [[e.x,e.z],[e.X,e.Z]]){
   const id=[x,z].join();
   if(seen.has(id))continue;
   seen.add(id);
   if(unproject(row,x,z)[0]>0)assert.ok(n.edges.some(k=>k!==e&&(k.x===x&&k.z===z||k.X===x&&k.Z===z)),id);
  }
 }
 for(const stop of [...boulevardStops(n),...namedShops(n),...venues.filter(o=>o.retail)]){
  assert.equal(index.search(stop.label).filter(o=>o.label===stop.label).length,1,stop.label);
  assert.ok(n.support(stop.x,stop.z)>1.64);
  assert.ok(directions(stop)(n.visits[0]));
  if(stop.id)assert.equal(nearDoor(venues,{...stop.exit,foot:true})?.id,stop.id);
 }
 for(const [alias,id] of [['摩星塔','sincere'],['新新电台','sunsun'],['七重天','newwing'],['汤团','shendc']])
  assert.ok(index.search(alias).some(o=>o.id===id),alias);
});
test('Nanking and Hubeh plots have a clear pavement, unique buildings and no bank generated inside a historic footprint',()=>{
 assert.equal(shops.length,65);
 for(const q of [...shops,...stores]){
  if(q.id)assert.equal(p.scenic.filter(a=>a.id===q.id).length,1);
  for(let i=0;i<q.polygon.length;i++){
   const [x,z]=q.polygon[i],[X,Z]=q.polygon[(i+1)%q.polygon.length];
   for(let j=0;j<36;j++){
    const a=world(q,x+(X-x)*j/36,z+(Z-z)*j/36);
    assert.ok(n.support(a.x,a.z)<-2.68,q.name);
    for(const r of p.slots.at(a.x,a.z)){
     if(r===q||q.id&&q.id===r.id||r.reserved&&!r.merchant)continue;
     const [u,v]=unproject(r,a.x,a.z);
     if(Math.abs(u)>=r.w/2-.002||Math.abs(v)>=r.d/2-.002)continue;
     assert.ok(r.polygon&&signedMargin(r.polygon,u,v)>-.002,q.name+' '+(r.name||r.type));
    }
   }
  }
 }
 for(const [x,z,h] of [[21.83,67.79,85.0392],[27,67,75.92],[29,74,54.42],[25,94,29.12]])
  assert.ok(Math.abs(sample(chekiang,x,z).floor-h)<.1);
 assert.equal(sample(chekiang,42,50).floor,0);
 const ridge=sample(row,234.72,-49.97).floor;
 assert.ok(ridge>29.5&&sample(row,240.87,-49.97).floor<ridge-.9);
 for(const q of shops)assert.ok(Math.abs(sample(q,0,0).floor-q.h)<.09);
});
test('low shop geometry, the pillars, canopies and sign supports all clear vehicle lanes',()=>{
 const scene=new T.Scene();
 const update=tradeFronts(scene,false);
 update(4400,4400);assert.equal(scene.children.length,0);
 update(row.x,row.z);update(row.x,row.z);assert.equal(scene.children.length,1);
 for(const q of stores){
  const mesh=companyFacade(q,false);
  mesh.position.set(q.x,0,q.z);mesh.rotation.y=q.angle;scene.add(mesh);
 }
 skywalks(scene,galleries,false);
 scene.updateMatrixWorld(true);
 const pt=new T.Vector3(),m=new T.Matrix4();
 let checked=0,min=Infinity;
 scene.traverse(o=>{
  if(!o.isMesh)return;
  const a=o.geometry.attributes.position;
  for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){
   if(o.isInstancedMesh){o.getMatrixAt(k,m);m.premultiply(o.matrixWorld);}
   else m.copy(o.matrixWorld);
   for(let i=0;i<a.count;i++){
    pt.fromBufferAttribute(a,i).applyMatrix4(m);
    assert.ok(Number.isFinite(pt.x+pt.y+pt.z));
    if(pt.y>6.6)continue;
    min=Math.min(min,-n.support(pt.x,pt.z));checked++;
   }
  }
 });
 assert.ok(checked>50000);assert.ok(min>.6,'nearest piece '+min);
 disposeObjects(scene);
});
test('both galleries have headroom, block crossing at deck height and line up with the walkable fourth floor',()=>{
 const old=make('wingon'),fresh=make('newwing');
 assert.ok(old.spawn.x<0&&fresh.spawn.x>0);
 for(const g of galleries){
  assert.ok(Math.abs(g.len-Math.hypot(g.end.x-g.x,g.end.z-g.z))<.01&&g.len<20);
  const z=old.get(g.index?'southSpan':'northSpan').z;
  const point=new T.Vector3(0,0,z).applyAxisAngle(new T.Vector3(0,1,0),old.outlook.angle);
  point.x+=old.outlook.x;point.z+=old.outlook.z;
  assert.ok(Math.hypot(point.x-(g.x+g.end.x)/2,point.z-(g.z+g.end.z)/2)<.02);
  for(let i=-56;i<=56;i++)assert.ok(walkable(old,i*.25,z));
  assert.ok(!walkable(old,0,0));
  const low=sample(chekiang,0,g.start,1);
  assert.ok(low.ceiling>11&&!low.blocked);assert.equal(low.floor,0);
  assert.ok(sample(chekiang,0,g.start,15).blocked);
  assert.equal(sample(chekiang,0,g.start).floor,g.top);
  const a=world(chekiang,0,g.start-6),b=world(chekiang,0,g.start+6);
  for(const [h,hit]of [[2,false],[15,true],[26,false]])
   assert.equal(crossesWall(a.x,a.z,b.x,b.z,h,.4,1.82),hit);
 }
 const up=old.get('seventh').transfer;
 const rest=make('wingon',up.level);
 assert.equal(up.level,7);assert.ok(walkable(rest,up.p.x,up.p.z));
 for(const a of rest.actions)assert.ok(aisle(rest,up.p,a),a.id);
 const down=rest.get('fourth').transfer;
 assert.ok(walkable(fresh,down.p.x,down.p.z));
 assert.equal(old.exitStore(down.p),'newwing');
 assert.equal(fresh.exitStore(old.spawn),'wingon');
 assert.ok(aisle(fresh,down.p,old.spawn));
 for(const h of [old,fresh,rest])disposeObjects(h.root);
});
test('the Sun Sun programme toggles, and the pastry counter switches the meal served at the table',()=>{
 const h=make('sunsun'),s=make('shendc');
 const book={},args={book,message(){},receipt(){},inspect(){book.atTable=true;}};
 h.get('broadcast').use(args);assert.ok(h.concert(book));
 h.get('radioSet').use(args);assert.equal(book.band,1);
 h.get('broadcast').use(args);assert.ok(!h.concert(book));
 s.get('supper').use(args);assert.ok(!book.atTable);
 for(const choice of [1,2]){
  s.get('boiling').use(args);assert.equal(book.dish,choice);
  s.get('supper').use(args);assert.ok(book.atTable);
  for(const fn of s.animations)fn(11,.02,{book});
  assert.equal(s.root.children.filter(a=>a.isGroup&&a.visible).length,1);
 }
 disposeObjects(h.root);disposeObjects(s.root);
});

