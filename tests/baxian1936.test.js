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
import {drawBays,baxianStreet} from '../src/shanghai1936/baxian-street.js';
import {height,soffit,worldRoof} from '../src/shanghai1936/baxian-plan.js';
import {point} from '../src/shanghai1936/foochow-plan.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net);
plots.district=commercialDistrict(net,plots);
const venues=openDoors(net,plots),index=directory(net,plots,venues);
const {surfaces:{at}}=periodSpace(net,plots);
const {places,views,lots,byKey,arcadeLots}=plots.baxian;
const sites=[...places,...views];
test('the old names, current lookups and the independent entrance at Great World are unambiguous',()=>{
 assert.equal(places.length,13);
 assert.equal(views.length,10);
 for(const a of sites){
  assert.equal(index.search(a.label).filter(o=>o.label===a.label).length,1,a.label);
  if(!a.id)continue;
  assert.equal(nearDoor(venues,{...a.door,foot:true})?.id,a.id);
 }
 for(const [word,label] of [['上海音乐厅','南京大戏院'],['华洋菜场','八仙桥菜场'],['大众剧场','黄金大戏院'],['光明中学','中法学堂'],['西藏南路123号','八仙桥青年会']]){
  assert.ok(index.search(word).some(a=>a.label===label),word);
 }
 assert.equal(views.find(o=>o.label==='淮海东路').road,'宁波路');
 assert.equal(lots.filter(o=>o.name).length,12);
 assert.ok(!lots.some(o=>o.key==='commonStage'));
});
test('market, theatres and street blocks leave pavements and clear approaches on both sides',()=>{
 assert.ok(lots.length>=510);
 for(const q of lots){
  for(const b of plots.slots.near(q.x,q.z,130))if(q!==b)assert.ok(!overlaps(q,b,.1),q.key+' & '+b.key);
  for(const u of [-.5,-.25,0,.25,.5])for(const v of [-.5,-.25,0,.25,.5]){
   const {x,z}=point(q,q.w*u,q.d*v);
   assert.ok(net.support(x,z)<(q.name?-3.45:-2.1),q.key);
  }
 }
 for(const a of sites){
  const {x,z}=a.stroll;
  assert.ok(net.support(a.x,a.z)>1.6,a.label+' parking');
  assert.ok(net.support(x,z,true)>.38,a.label+' on foot');
  assert.ok(!at(x,z,0,0,.23,1.74,true).blocked,a.label);
 }
});
function sample(q,u,v,y=0){
 const {x,z}=point(q,u,v);
 return at(x,z,0,y,.23,1.77,true);
}
test('all the covered footways pass under the upper rooms, with solid piers, shop windows and ceilings',()=>{
 assert.ok(arcadeLots.length>=54);
 assert.ok(arcadeLots.reduce((sum,q)=>sum+q.w,0)>1150);
 for(const q of arcadeLots){
  for(let i=0;i<12;i++){
   const a=(i/12-.5)*q.w,b=q.d/2-1.9,{x,z}=point(q,a,b);
   const p=sample(q,a,b);
   assert.equal(p.blocked,false,q.key);
   assert.ok(net.support(x,z,true)>.22,q.key+' pavement');
   assert.ok(Math.abs(p.ceiling-(soffit-1.77))<.0001,q.key+' ceiling '+p.ceiling);
  }
  const u=q.w/q.n-q.w/2;
  assert.ok(sample(q,u,q.d/2-.33).blocked,q.key+' pillar');
  assert.ok(sample(q,0,q.d/2-3.77).blocked,q.key+' window');
  assert.ok(sample(q,0,q.d/2-1.77,66).floor>soffit,q.key+' roof');
 }
});
test('the playground, three wings, market skylight, dome, corner and lantern follow their silhouettes',()=>{
 const q=byKey.get('ecole'),m=byKey.get('baxMarket'),g=byKey.get('golden'),e=byKey.get('empire');
 for(let v=-6;v<q.d/2+1.89;v+=.46){
  const {x,z}=point(q,0,v);
  assert.ok(net.support(x,z,true)>.22,'court '+v);
  assert.ok(!sample(q,0,v).blocked);
 }
 for(const x of [0,36,-36])assert.ok(sample(q,x,-12).blocked);
 assert.equal(sample(q,15,-12,62).floor,0);
 assert.ok(sample(q,7,q.d/2-.15).blocked);
 assert.equal(sample(m,0,0,56).floor,m.h+1.851);
 assert.equal(sample(m,8,0,56).floor,m.h);
 assert.ok(sample(e,0,-1.67,50).floor>e.h+6);
 assert.equal(height(g,-g.w/2+.3,g.d/2-.3),0);
 assert.equal(worldRoof(35,27),55.3);
 assert.equal(worldRoof(-36,-28),20.22);
 assert.equal(worldRoof(0,0),0);
 assert.equal(worldRoof(0,9),6.185);
 assert.equal(worldRoof(-30,0),17.51);
});
test('far blocks and detailed models are exclusive even when reversing over the draw boundary',()=>{
 const roots=[];
 const q=arcadeLots[0];
 const update=baxianStreet((_,paint)=>{
  const h=hall();h.shingle=h.poster=h.window=h.sign=()=>{};
  paint(h);h.finish();roots.push(h.root);return h.root;
 },null,{lots:[q]},false);
 for(const d of [1828,527,490,521,563,549,452,0,1503,2100]){
  update(q.x+d,q.z);
  const visible=roots.filter(o=>o.visible);
  assert.equal(visible.length,d>1980?0:1);
  if(d<500)assert.ok(visible[0].name.includes('里弄'));
  if(d>555&&d<1980)assert.ok(visible[0].name.includes('远景'));
 }
 assert.equal(roots.length,2);
 for(const root of roots)disposeObjects(root);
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
test('day and night street batches stay finite across all elevations',()=>{
 for(const night of [false,true]){
  const h=hall();h.shingle=h.poster=h.window=h.sign=()=>{};
  drawBays(h,lots,night);validate(h);
 }
});
test('stairs, gallery, stalls, print workshop and all return routes can be walked',()=>{
 for(const [id,level,count] of [['nanking',1,5],['nanking',2,4],['golden',1,5],['baxYM',2,4],['baxYM',9,4],['baxMarket',1,4],['baxMarket',2,4]]){
  const h=space(id,level),start={x:0,z:h.entry};
  assert.equal(h.actions.length,count,id);
  if(h.rows)assert.equal(h.rows.reduce((sum,a)=>sum+a.rows*a.n,0),id==='golden'?1575:1540);
  if(h.elevation){
   assert.equal(h.elevation(0,4.2),0);
   assert.equal(h.elevation(0,-2),2.4);
   for(const s of [-1,1])assert.ok(Math.abs(h.elevation(s*8,-2)-4.64)<1e-7);
   assert.equal(walkable(h,4,1),true);
   assert.equal(h.elevation(4,1),0);
   assert.equal(walkable(h,2.19,1),false);
  }
  for(const a of h.actions){
   const msg=id+' '+level+' '+a.id;
   assert.ok(walkable(h,a.x,a.z),msg);
   const path=aisle(h,start,a);
   assert.ok(path?.length,msg);
   let last=0;
   for(const p of path)if(h.elevation){
    const y=h.elevation(p.x,p.z);
    assert.ok(Math.abs(y-last)<.19,msg+' step');
    last=y;
   }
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
