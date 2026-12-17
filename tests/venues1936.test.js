import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {atlas} from '../src/shanghai1936/network.js';
import {site} from '../src/shanghai1936/wenmiao-plan.js';
import {point} from '../src/shanghai1936/mercier-plan.js';
import {bends} from '../src/shanghai1936/market-plan.js';
import {setPlots} from '../src/shanghai1936/parcels.js';
import {openDoors,directions,nearDoor} from '../src/shanghai1936/venues.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors,aisle,walkable} from '../src/shanghai1936/room.js';
import {periodSpace,createTravel,advanceTravel,saloonRig} from '../src/shanghai1936/arrival.js';
const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net),venues=openDoors(net,plots);
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {cars} from '../src/ui.js';
import {directory} from '../src/shanghai1936/directory.js';
import {letter} from '../src/shanghai1936/postal.js';
import {cascade,beat} from '../src/shanghai1936/greatworld.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

test('indoor attractions replace their outdoor directory entries and keep their street addresses',()=>{
 const data=directory(net,plots,venues);
 for(const v of venues){
  const all=data.search(v.label).filter(s=>s.label===v.label);
  assert.equal(all.length,1,v.label);
  assert.equal(all[0],v);
  assert.ok(net.support(v.door.x,v.door.z,true)>.36);
  assert.ok(net.support(v.exit.x,v.exit.z,true)>.36);
  assert.ok(net.support(v.exit.x,v.exit.z)<0);
  assert.equal(nearDoor(venues,{...v.exit,foot:true}),v);
  if(v.site){
   const q=v.site;
   const dx=v.front.x-q.x,dz=v.front.z-q.z;
   assert.ok(Math.abs(dx*q.a+dz*q.b)<q.w/2);
   assert.ok(Math.abs(-dx*q.b+dz*q.a-q.d/2)<2.1);
  }
 }
 const b=venues.find(a=>a.id==='bourgogne');
 const start={x:b.front.x+8.29*b.site.b,z:b.front.z-8.29*b.site.a};
 for(let i=0;i<=30;i++){
  const x=start.x+(b.lane.x-start.x)*i/30,z=start.z+(b.lane.z-start.z)*i/30;
  assert.ok(net.support(x,z,true)>.38);
  assert.ok(net.support(x,z)<0);
  assert.equal(nearDoor(venues,{x,z,foot:true}),b);
 }
});
test('a family letter cannot be delivered without first being written, stamped and posted',()=>{
 let stage=0;
 for(const [i,id]of ['write','stamp','send','receive'].entries()){
  for(const other of ['write','stamp','send','receive'])if(other!==id)assert.equal(letter(stage,other),i);
  stage=letter(stage,id);
  assert.equal(stage,i+1);
  assert.equal(letter(stage,id),stage);
 }
 const offices=venues.filter(a=>a.id==='postal'||a.id==='bourgogne');
 assert.ok(directions(offices[1])(offices[0]).distance>1000);
});
test('sloped walk follows the sixteen treads to the upper writing room in both directions',()=>{
 const h=hall();
 for(const k of ['box','ball','rod','cyl','quad','sign'])h[k]=()=>{};
 interiors.bourgogne(h);h.finish();
 const study=h.actions.find(a=>a.id==='study');
 let p={x:0,z:10.9};
 for(const a of [study,h.actions.find(a=>a.id==='stove'),study,h.actions[0]]){
  const path=aisle(h,p,a);
  let rise=0;
  for(const step of path){
   const delta=h.elevation(step.x,step.z)-h.elevation(p.x,p.z);
   assert.ok(Math.abs(delta)<.18);
   rise+=Math.abs(delta);p=step;
  }
  assert.ok(Math.abs(rise-2.88)<.001);
  assert.equal(h.elevation(p.x,p.z),a===study?2.88:0);
 }
 disposeObjects(h.root);
});
test('three-ball cascade is continuous through every hand-off and has gravitational flight',()=>{
 const mid=beat*.71,e=.0001;
 assert.ok(Math.abs((cascade(mid+e,0)[1]+cascade(mid-e,0)[1]-2*cascade(mid,0)[1])/e**2+9.81)<.0001);
 for(let i=0;i<3;i++)for(let j=0;j<=12;j++){
  const t=beat*(j/2);
  const a=cascade(t-e,i),b=cascade(t,i),c=cascade(t+e,i);
  assert.ok(Math.hypot(a[0]-c[0],a[1]-c[1])<.002);
  assert.ok(b[1]>.98&&b[1]<2.31);
 }
});

test('1936 venue parking faces the right pavement with a continuous path to the door',()=>{
 assert.deepEqual(venues.map(v=>v.id),['daxin','grand','cathay','postal','greatworld','bourgogne','aurore','cable','palace','wanzai','library','buildingFair','airGallery','airOffice','terminus','ignatius','bibliotheca','airhaven','world','worldsouth','wingon','newwing','sincere','sunsun','shendc','silver','photo','astor','capitol','broadway','assembly','press','sihang','books','study','cafe','tung','guild','dada','ching','burlington','paramount','normandie','coiffeur','college','peter','nicholas','newsroom','ritual','classics','specimens','cercle','mansions','grosvenor','modes','pumping','meters','weaving','trinity','cathedralSchool','metropole','chunghwa','worldBook','tienchan','shenbao','commercial','bonded','engineShop','paperMill','eastSea','shenMarket','ohel','broadStage','juxing','hongshou','pressWorks','union','scholar','low','unionHall','newScience','youth','ras','industrial','gibb','nanking','golden','baxMarket','baxYM','guotai','tchaka','renaiss','auditorium','joffre64','mother','zhangHall','gardenWu','chingVilla','yatesBank','qiuHouse','country','pingAn','sienchow','chien','firstHall','tsebin','eastHall','collegeGym','collegeMess','yenHouse','peilin']);
 for(const v of venues){
  assert.equal(v.e.name,v.road);
  assert.ok(net.support(v.x,v.z)>1.65);
  if(v.wen||v.mercier||v.works||v.kiangse||v.foochow||v.pootung||v.exhibition||v.futan||v.weihai||v.joffre||v.baxian||v.museum||v.jess||v.huxi||v.wayside){
   // Parking is shared between rooms. Walk the marked route across
   // the square or pond bridge to reach the actual doorway.
   assert.equal(nearDoor(venues,v),undefined);
   assert.equal(nearDoor(venues,{...v.door,foot:true}),v);
   assert.equal(nearDoor(venues,{...v.stroll,foot:true}),v);
   const path=[v,...v.works||v.kiangse||v.foochow||v.pootung||v.exhibition||v.futan||v.weihai||v.joffre||v.baxian||v.museum||v.jess||v.huxi||v.wayside?v.approach:v.approach.map(([u,w])=>(v.mercier?point:site)(u,w)),v.door];
   for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j],count=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*8);
    for(let k=0;k<=count;k++)assert.ok(net.support(a.x+(b.x-a.x)*k/count,a.z+(b.z-a.z)*k/count,true)>.2,v.label);
   }
   continue;
  }
  if(v.id==='wanzai'){
   assert.equal(nearDoor(venues,v),undefined);
   assert.equal(nearDoor(venues,{...v.door,foot:true}),v);
   const path=[[v.x,v.z],...bends.slice(0,9),[v.door.x,v.door.z]];
   for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[X,Z]=path[i],n=Math.ceil(Math.hypot(X-x,Z-z)*8);
    for(let j=0;j<=n;j++)assert.ok(net.support(x+(X-x)*j/n,z+(Z-z)*j/n,true)>.2);
   }
   continue;
  }
  assert.equal(nearDoor(venues,v),v);
  assert.equal(nearDoor(venues,{...v.door,foot:true}),v);
  for(let k=0;k<=40;k++){
   const x=v.x+(v.door.x-v.x)*k/40,z=v.z+(v.door.z-v.z)*k/40;
   assert.ok(net.support(x,z,true)>.2);
   if(k===40)assert.ok(net.support(x,z)<0);
  }
 }
});
test('wayfinding respects historical connectivity, including the ferry gap',()=>{
 for(const place of venues){
  const route=directions(place);
  for(const stop of [...net.visits,...venues]){
   const result=route(stop);
   const east=o=>!!o.pootung||o.label==='浦东渡口';
   if(east(place)!==east(stop)){assert.equal(result,null);continue;}
   assert.ok(Number.isFinite(result.distance));
   assert.equal(result.points.at(-1),place);
   if(stop===place)assert.equal(result.distance,0);
   for(let i=1;i<result.points.length;i++){
    const a=result.points[i-1],b=result.points[i];
    assert.ok(net.support((a.x+b.x)/2,(a.z+b.z)/2)>0);
   }
  }
 }
});
test('all public activities reachable on foot between real counters, stage and seat blocks',()=>{
 for(const [id,count]of [['daxin',6],['grand',2],['cathay',2],['postal',4],['greatworld',3],['bourgogne',4],['aurore',3],['cable',3],['palace',5],['wanzai',4],['library',7],['buildingFair',6],['airGallery',6],['airOffice',4],['terminus',10],['ignatius',4],['bibliotheca',5],['airhaven',6],['world',3],['worldsouth',3],['wingon',4],['newwing',4],['sincere',4],['sunsun',4],['shendc',4],['silver',4],['photo',4],['astor',5],['broadway',3],['assembly',3],['press',3],['sihang',4],['books',4],['study',5],['cafe',3],['tung',5],['guild',5],['dada',5],['ching',5],['burlington',5],['paramount',3],['normandie',5],['coiffeur',5],['college',4],['peter',4],['nicholas',4],['newsroom',4],['ritual',4],['classics',4],['specimens',4],['cercle',4],['mansions',4],['grosvenor',3],['modes',4],['pumping',4],['meters',4],['weaving',4],['trinity',4],['cathedralSchool',4],['chunghwa',4],['worldBook',4],['shenbao',4],['tienchan',4],['metropole',4],['bonded',4],['engineShop',4],['paperMill',4],['commercial',4],['eastSea',4],['broadStage',4],['ohel',4],['shenMarket',4],['juxing',4],['hongshou',4],['pressWorks',4],['union',4],['scholar',4],['low',4],['unionHall',4],['newScience',4],['ras',4],['youth',4],['capitol',5],['industrial',4],['gibb',4],['nanking',5],['golden',5],['baxMarket',4],['baxYM',4],['guotai',4],['tchaka',4],['renaiss',4],['auditorium',4],['joffre64',4],['mother',4],['zhangHall',4],['gardenWu',4],['chingVilla',3],['yatesBank',4],['qiuHouse',4],['country',4],['pingAn',4],['sienchow',4],['chien',4],['firstHall',4],['tsebin',4],['eastHall',4],['collegeGym',3],['collegeMess',3],['yenHouse',4],['peilin',4]]){
  const h=hall();
  for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
  interiors[id](h);
  assert.equal(h.actions.length,count);
  const start=h.spawn??{x:0,z:h.entry??10.9};
  assert.ok(walkable(h,start.x,start.z));
  for(const a of h.actions){
   const path=aisle(h,start,a);
   assert.ok(path?.length,a.id);
   const p=path.at(-1);
   assert.ok(Math.hypot(a.x-p.x,a.z-p.z)<a.radius);
   for(const step of path)assert.ok(walkable(h,step.x,step.z));
   for(const other of h.actions)assert.ok(aisle(h,p,other));
  }
  for(const fn of h.animations)fn(83,.017,{playing:true,book:{}});
 }
});
test('modern vehicles respect their own drive profiles on old streets and aircraft can land',()=>{
 for(const c of cars.filter(c=>!c.aircraft&&!c.armor)){
  const p={...venues[0],steer:0,speed:0,foot:false};
  const race=createTravel(periodSpace(net,plots),c,saloonRig,p);
  for(let i=0;i<120;i++)advanceTravel(race,p,.01,{gas:true});
  assert.ok(p.speed>0&&p.speed<=c.top/3.6);
 }
 const p={...venues[2],steer:0,speed:0,alt:0};
 const f=createTravel(periodSpace(net,plots),cars.find(c=>c.id==='xpeng-x2'),{},p);
 // Rotor spin-up consumes part of the first second, as in modern Shanghai.
 for(let i=0;i<300;i++)advanceTravel(f,p,.01,{ascend:true});
 assert.ok(p.alt>20&&f.player.engine.rpm>800);
 for(let i=0;i<1100;i++)advanceTravel(f,p,.01,{descend:true});
 assert.equal(p.alt,0);
 assert.ok(f.player.engine.rpm<10);
});

test('Nanking Road galleries join the shops above the traffic envelope and remain clear during flight',()=>{
 const district=commercialDistrict(net,plots);
 assert.equal(district.spans.length,2);
 assert.equal(district.stops.length,6);
 for(const stop of district.stops){
  assert.ok(net.support(stop.x,stop.z)>1.7);
  assert.ok(directions(stop)(net.visits[0]));
 }
 const wing=plots.scenic.find(a=>a.id==='newwing');
 for(let i=0;i<wing.polygon.length;i++){
  const [a,b]=wing.polygon[i],[c,d]=wing.polygon[(i+1)%wing.polygon.length];
  for(let k=0;k<=32;k++){
   const u=a+(c-a)*k/32,v=b+(d-b)*k/32;
   const x=wing.x+u*wing.a-v*wing.b,z=wing.z+u*wing.b+v*wing.a;
   assert.ok(net.support(x,z)<-2);
   assert.ok(!plots.slots.at(x,z).some(q=>!q.id&&!q.reserved&&Math.abs((x-q.x)*q.a+(z-q.z)*q.b)<q.w/2&&Math.abs((z-q.z)*q.a-(x-q.x)*q.b)<q.d/2));
  }
 }
 const space=periodSpace(net,{...plots,district});
 for(const span of district.spans){
  let p;
  for(let k=0;k<=span.len;k+=.1){
   const x=span.x+k*span.u,z=span.z+k*span.v;
   if(net.support(x,z)>2&&net.nearest(x,z).e.name==='浙江路'){p={x,z,alt:0,speed:0,steer:0,heading:0};break;}
  }
  assert.ok(p);
  const f=createTravel(space,cars.find(c=>c.id==='xpeng-x2'),{},p);
  for(let i=0;i<300;i++)advanceTravel(f,p,.01,{ascend:true});
  assert.ok(p.alt>5&&p.alt+f.player.car.height<13.67);
 }
});
