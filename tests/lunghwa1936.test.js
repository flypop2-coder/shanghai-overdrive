import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {MeshLambertMaterial,PerspectiveCamera,Vector3} from 'three';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {openDoors,directions} from '../src/shanghai1936/venues.js';
import {directory} from '../src/shanghai1936/directory.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {local} from '../src/shanghai1936/zikawei-plan.js';
import {temple,bank,airstrip,runwayLength,halts,towerLevels} from '../src/shanghai1936/lunghwa-plan.js';
import {pagoda,monastery,fair} from '../src/shanghai1936/longhua-temple.js';
import {amphibian,douglas,rows,dcSpan,floatSpan} from '../src/shanghai1936/lunghwa-aircraft.js';
import {fieldMotion} from '../src/shanghai1936/lunghwa.js';
import {hall} from '../src/shanghai1936/hall.js';
import {southbound} from '../src/shanghai1936/airhaven.js';
import {aisle,walkable,interiors} from '../src/shanghai1936/room.js';

const n=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(n),{sites,properties}=plots.lung,doors=openDoors(n,plots),space=periodSpace(n,plots);
const {search}=directory(n,plots,doors),bund=n.visits.find(o=>o.label==='外滩');

test('Lunghwa is reachable both ways by road and the airport is a single searchable venue',()=>{
 assert.equal(sites.length,10);
 for(const o of sites){
  const matches=search(o.label).filter(v=>v.label===o.label);
  assert.equal(matches.length,1,o.label);
  assert.equal(o.e.name,o.road);
  assert.ok(directions(o)(bund)?.distance>9000&&directions(bund)(o)?.distance>9000,o.label);
  const k=o.stroll||o;
  assert.ok(n.support(k.x,k.z,true)>.38,o.label);
  if(o.stroll||o.lung==='pagoda')continue;
  const w=o.walk;
  for(let d=0;d<w.len-.86;d+=.24){
   const x=w.x+w.u*d,z=w.z+w.v*d;
   assert.ok(!n.wet(x,z)&&n.support(x,z,true)>.32,o.label);
  }
 }
 assert.equal(search('候机室')[0].id,'airhaven');
 assert.equal(properties.length,46);
 for(const q of properties){
  assert.ok(!n.wet(q.x,q.z)&&n.support(q.x,q.z)<0,q.lung);
  const hit=[...plots.slots.near(q.x,q.z,106)].find(b=>b!==q&&overlaps(q,b));
  assert.ok(!hit,q.lung+' / '+(hit?.lung||hit?.type));
 }
});
function stroll(q,segments){
 let y=0;
 for(let i=1;i<segments.length;i++){
  const [x,z]=segments[i-1],[X,Z]=segments[i],count=Math.ceil(Math.hypot(X-x,Z-z)/.083);
  for(let j=0;j<=count;j++){
   const u=x+(X-x)*j/count,v=z+(Z-z)*j/count,p=local(q,u,v);
   const next=space.walkSurfaces.sample(p.x,p.z,y);
   assert.ok(n.support(p.x,p.z,true)>.195&&next&&Math.abs(next.y-y)<.18,JSON.stringify({u,v,y,room:n.support(p.x,p.z,true),next}));
   y=next.y;
  }
 }
 return y;
}
test('from the old street over the temple bridge and through both gates to the main hall',()=>{
 const path=[[-13,30],[-13,20],[-10,8],[-10,-13],[0,-21],[0,-94],[1.79,-97],[1.79,-101],[0,-104],[0,-113]];
 assert.ok(Math.abs(stroll(temple,path)-1.428)<.002);
 assert.ok(stroll(temple,path.concat(path.slice(0,-1).reverse()))<.04);
 const water=local(temple,0,-34);
 assert.ok(n.wet(water.x,water.z));
 assert.equal(towerLevels.length,8);
 assert.equal(space.surfaces.at(temple.x,temple.z,0,80,.4,1.8,false).floor,41);
 const censer=local(temple,0,-99);
 assert.ok(n.support(censer.x,censer.z,true)<0);
});
test('turning beside a temple column preserves the walking camera direction at eye level',()=>{
 const p=local(temple,1.79,-110),eye=local(temple,5.65,-110);
 const camera=new PerspectiveCamera(),center=new Vector3(p.x,1.428+.985,p.z);
 camera.position.set(eye.x,center.y+.38,eye.z);
 camera.lookAt(center);
 const before=camera.quaternion.clone();
 space.clip(camera,center,center,1.17,true);
 assert.ok(Math.hypot(camera.position.x-p.x,camera.position.z-p.z)<.27);
 assert.ok(Math.abs(camera.position.y-1.428-1.62)<.05);
 assert.ok(before.angleTo(camera.quaternion)<.0001);
});
test('station fronts have stair access up to each canopy and the floating jetty spans water',()=>{
 for(const q of Object.values(halts)){
  const v=q===halts.longStation?5:6.5;
  assert.ok(Math.abs(stroll(q,[[0,12],[0,v+.4]])-.64)<.002);
 }
 assert.equal(stroll(bank,[[0,-10],[0,16],[9,16]]),.14);
 const mooring=local(bank,0,27.5);
 assert.ok(n.wet(mooring.x,mooring.z));
});
test('the 1936 flying field stays clear from end to end and its traffic accelerates before leaving the ground',()=>{
 assert.equal(runwayLength,1200);
 for(let v=-600;v<=600;v+=3)for(const u of [-34,-13,0,13,34]){
  const {x,z}=local(airstrip,u,v);
  assert.ok(!n.wet(x,z)&&n.lung.surface(x,z)?.floor<.05&&space.surfaces.at(x,z,0,95,.4,1.8,false).floor<.05,JSON.stringify({u,v,x,z}));
 }
 assert.ok(fieldMotion(30).y<.1&&fieldMotion(36).y>10);
 assert.ok(fieldMotion(21).v-fieldMotion(20).v>fieldMotion(14).v-fieldMotion(13).v);
 assert.equal(fieldMotion(0).v,fieldMotion(138).v);
});
function fixture(){
 const h=hall(new Map(['tiles','paint','paving','glow','wood','metal','velvet','marble'].map(k=>[k,new MeshLambertMaterial()])));
 h.sign=()=>{};
 return h;
}
test('air terminal gates the apron in both modes, then leads a passenger up the same ten steps and back',()=>{
 const h=fixture(),book={};interiors.airhaven(h);
 const action=id=>h.actions.find(a=>a.id===id);
 assert.ok(!h.admit(0,6,book));
 for(const next of ['service','weigh','boarding']){
  assert.equal(h.route('cabin',book,()=>{}),next);
  action(next).use({book,inspect(){},receipt(){}});
 }
 assert.ok(h.admit(0,6,book));
 assert.equal(h.route('cabin',book,()=>{}),'cabin');
 const route=['boarding','cabin','porthole','weigh'];
 let p=action(route[0]),y=0;
 for(const key of route.slice(1)){
  const path=aisle(h,p,action(key));
  assert.ok(path?.length,key);
  for(const {x,z}of path){
   const height=h.elevation(x,z);
   assert.ok(walkable(h,x,z)&&Math.abs(y-height)<.18,JSON.stringify({x,z,y,height}));
   y=height;p={x,z};
  }
  assert.equal(y,key==='weigh'?0:1.474);
 }
 assert.equal(southbound.length,7);assert.equal(southbound[5][1],'14:45');
 assert.equal(rows.length*2,14);assert.ok(Math.abs(dcSpan-85*.3048)<.002&&Math.abs(floatSpan-71.667*.3048)<.002);
});
test('the roofs, latticework, stalls and both historic aircraft produce finite geometry',()=>{
 for(const build of [pagoda,monastery,fair,amphibian,douglas,interiors.airhaven]){
  const h=fixture();
  build(h);h.finish();
  let instances=0;
  h.root.traverse(o=>{
   if(!o.isMesh)return;
   for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite),build.name);
   if(o.instanceMatrix){assert.ok(o.instanceMatrix.array.every(Number.isFinite));instances+=o.count;}
  });
  assert.ok(instances>50,build.name);
 }
});

