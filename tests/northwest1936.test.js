import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {directory} from '../src/shanghai1936/directory.js';
import {world} from '../src/shanghai1936/nanking-plan.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {openDoors,nearDoor,directions} from '../src/shanghai1936/venues.js';
import {cars} from '../src/ui.js';
import {periodSpace,walkingLaunch,createTravel,advanceTravel,saloonRig} from '../src/shanghai1936/arrival.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors,aisle,walkable} from '../src/shanghai1936/room.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

import {westFronts} from '../src/shanghai1936/bubbling-street.js';
import {westGardens,gardenSpans,westBuildings,westPaths,westernWater} from '../src/shanghai1936/west-gardens.js';
const n=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const p=setPlots(n);
p.district=commercialDistrict(n,p);
const venues=openDoors(n,p),index=directory(n,p,venues);
const space=periodSpace(n,p),{surfaces:{at}}=space;

function clear(x,z){
 assert.ok(n.support(x,z,true)>.295,'no walking surface '+x+','+z);
 assert.equal(at(x,z,0,0,.26,1.78,true).blocked,false,'wall '+x+','+z);
}

test('Bubbling Well addresses are searchable, navigable and unobstructed',()=>{
 for(const o of p.westEnd.places){
  assert.equal(index.search(o.label).filter(r=>r.label===o.label).length,1,o.label);
  assert.ok(directions(o)(n.visits[0])?.distance>0,o.label);
  assert.ok(n.support(o.x,o.z)>1.3,o.label);
  if(!o.id)continue;
  assert.equal(nearDoor(venues,{...o.exit,foot:true})?.id,o.id);
  for(let j=0;j<=20;j++)clear(o.x+(o.door.x-o.x)*j/20,o.z+(o.door.z-o.z)*j/20);
 }
 for(const q of p.westEnd.lots){
  if(q.park)continue;
  for(const b of p.slots.at(q.x,q.z))if(b!==q)assert.ok(!overlaps(q,b,.01),q.name||q.road);
  for(const u of [-1,1])for(const v of [-1,1]){
   const {x,z}=world(q,q.w*u/2,q.d*v/2);
   assert.ok(!n.wet(x,z)&&n.support(x,z)<-.5,q.road);
  }
 }
 assert.equal(p.westEnd.places.length,9);
 for(const alias of ['百樂門大飯店','涌泉','沧州饭店','哈同花园','静安公园','Bubbling Well Cemetery'])
  assert.ok(index.search(alias).length,alias);
});

test('all garden paths and landings are dry, connected to the park surface and clear of buildings',()=>{
 assert.equal(p.westEnd.lots.filter(q=>q.park).length,westBuildings.length);
 assert.ok(p.westEnd.markers.length>120);
 for(const q of p.westEnd.markers)assert.ok(at(q.x,q.z,0,0,.26,1.78,true).blocked);
 for(const v of westGardens(n)){
  assert.equal(index.search(v.label)[0].label,v.label);
  assert.ok(n.support(v.x,v.z)>1);
  clear(v.stroll.x,v.stroll.z);
 }
 for(const line of [...westPaths,...gardenSpans]){
  for(let i=2;i<line.length;i+=2){
   const x=line[i-2],z=line[i-1],dx=line[i]-x,dz=line[i+1]-z;
   const m=Math.ceil(Math.hypot(dx,dz)*3);
   for(let j=0;j<=m;j++){
    const X=x+dx*j/m,Z=z+dz*j/m;
    assert.ok(n.garden(X,Z)&&!n.wet(X,Z),X+' '+Z);
    clear(X,Z);
   }
  }
 }
 for(const edge of westernWater)for(let j=0;j<edge.length;j+=2)assert.ok(n.garden(edge[j],edge[j+1]));
 assert.ok(n.wet(-4589,-135));
 assert.ok(n.support(-4589,-135,true)<0);
 assert.equal(at(-4589,-135,0,0,.26,1.78,true).floor,-Infinity);
 assert.ok(!n.wet(-4589,-129));
 clear(-4589,-129);
 for(const [x,z,X,Z] of gardenSpans){
  const a=(x+X)/2,b=(z+Z)/2;
  for(const s of [-1,1]){
   const dx=x===X?s:0,dz=z===Z?s:0;
   clear(a+dx,b+dz);
   assert.ok(at(a+dx*1.87,b+dz*1.87,0,0,.26,1.78,true).blocked);
  }
 }
});

test('all four park arrivals support equipping the existing suit on foot and taking off',()=>{
 const suit=cars.find(c=>c.armor);
 const landings=westGardens(n);
 assert.equal(landings.length,4);
 for(const stop of landings){
  const pos=walkingLaunch(space,stop.stroll);
  assert.ok(pos,stop.label);
  const ride=createTravel(space,suit,saloonRig,pos);
  for(let i=0;i<70;i++)advanceTravel(ride,pos,1/60,{ascend:true});
  assert.ok(pos.alt>4&&!ride.player.flight.landed,stop.label);
 }
});

test('nearby street and garden models load once and keep low geometry outside every road',()=>{
 const scene=new T.Scene(),update=westFronts(scene,p,false);
 for(const q of p.westEnd.lots)update(q.x,q.z);
 scene.updateMatrixWorld(true);
 const blocks=scene.children;
 const point=new T.Vector3(),m=new T.Matrix4();
 let min=Infinity,checked=0;
 for(const block of blocks)block.traverse(o=>{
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
 assert.ok(checked>100000&&min>1,'clearance '+min);
 const count=blocks.length;
 update(0,0);assert.ok(blocks.every(o=>!o.visible));
 for(const q of p.westEnd.lots)update(q.x,q.z);
 assert.equal(scene.children.length,count);
 disposeObjects(scene);
});
function make(id,level=1){
 const h=hall();h.level=level;h.venue=venues.find(v=>v.id===id);
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 interiors[id](h);h.get=key=>h.actions.find(a=>a.id===key);
 return h;
}
test('a ballroom stub can be carried into the Burlington reception',()=>{
 const slips=[],book={},ctx={book,receipt:(...p)=>slips.push(p)};
 make('paramount').get('admit').use(ctx);make('burlington').get('register').use(ctx);
 assert.ok(book.paramount&&book.banquet);
 assert.match(slips[1][2],/舞券/);
});
test('a walk from each action and both directions of each stair connection can be completed',()=>{
 for(const [id,count] of [['paramount',3],['ching',1],['burlington',1]]){
  const list=Array.from({length:count},(_,i)=>make(id,i+1));
  for(const h of list){
   const start=h.spawn||{x:0,z:h.entry||10.9};
   assert.ok(walkable(h,start.x,start.z));
   for(const a of h.actions){
    const end=aisle(h,start,a)?.at(-1)||start;
    assert.ok(Math.hypot(end.x-a.x,end.z-a.z)<a.radius,a.id);
    for(const b of h.actions)if(a!==b)assert.ok(aisle(h,end,b),a.id+' to '+b.id);
    if(a.transfer){
     const {level,p}=a.transfer,room=list[level-1];
     assert.ok(walkable(room,p.x,p.z));
     assert.ok(room.actions.some(act=>act.transfer?.level===h.level));
     for(const b of room.actions)assert.ok(aisle(room,p,b),a.id+' to '+b.id);
    }
   }
  }
 }
});
