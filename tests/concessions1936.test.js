import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {atlas,headingOf,contains,project,walkStreet} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {addresses,designs,envelope} from '../src/shanghai1936/places.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {streetSigns} from '../src/shanghai1936/stations.js';
import {extension} from '../src/shanghai1936/residents.js';
import {directory} from '../src/shanghai1936/directory.js';
import {openDoors,directions} from '../src/shanghai1936/venues.js';
import {cars} from '../src/ui.js';
import {periodSpace,createTravel,advanceTravel} from '../src/shanghai1936/arrival.js';
import {cargoWharves} from '../src/shanghai1936/public-works.js';
import {Group,Vector3} from 'three';

const plan=JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url))));
const net=atlas(plan),plots=setPlots(net),venues=openDoors(net,plots);
plots.district=commercialDistrict(net,plots);
plots.district.stops.unshift(...plots.places);
const guide=directory(net,plots,venues);
function reachable(start,accept=()=>true){
 const reached=new Set([start]);
 for(const e of reached)for(const n of [e.a,e.b])for(const a of n.arms)if(accept(a.e))reached.add(a.e);
 return reached;
}

test('1935 district surveys are polygon layers distinct from the 1936 driving graph',()=>{
 assert.deepEqual([0,1].map(i=>plan.blocks.filter(a=>a[0]===i).length),[43,274]);
 assert.equal(plan.limits.length,2);
 assert.equal(plan.parks.length,15);
 for(const [x,z,i] of [[-2196,-1215,0],[4080,-4510,0],[-3850,621,1],[-5128,1990,1],[-940,61,-1],[750,120,-1],[-1671,-3937,-1]]){
  assert.equal(net.district(x,z),i);
 }
 const visited=reachable(net.visits[0].e);
 let count=0;
 for(const e of net.edges){
  const x=(e.x+e.X)/2,z=(e.z+e.Z)/2;
  const index=plan.limits.findIndex(p=>contains(p,x,z));
  if(index<0)continue;
  assert.ok(visited.has(e),e.name);
  count++;
 }
 assert.ok(count>3000);
 assert.ok(!visited.has(net.visits.find(o=>o.label==='浦东渡口').e));
});

test('each numbered tram service is connected, with stations on the correct rail and no cross-service turns',()=>{
 assert.equal(Object.keys(plan.services).length,16);
 assert.equal(Object.keys(net.plan.services).length,20);
 for(const line in net.plan.services){
  const tracks=net.edges.filter(e=>e.lines.includes(line));
  const seen=reachable(tracks[0],e=>e.lines.includes(line));
  assert.equal(seen.size,tracks.length,line);
  for(const e of seen)for(const sign of [-1,1]){
   assert.ok(e.track);
   const next=extension(e,sign,'tram',line);
   assert.ok(!next||next.e.lines.includes(line));
  }
 }
 assert.equal(guide.stations.length,109);
 for(const a of guide.stations){
  const {x,z}=a.platform;
  for(const line of a.lines)assert.ok([...net.streets.near(x,z,5)].some(e=>e.lines.includes(line)&&project(e,x,z).dist<2),line);
 }
 const signs=streetSigns(net);
 assert.ok(signs.length>=900);
 assert.equal(signs.filter(s=>s.station).length,guide.stations.length);
 for(const s of signs)assert.ok(!net.wet(s.x,s.z)&&net.support(s.x,s.z)<=-1.35);
});

test('historic addresses, new street names, Latin labels and district filters select a connected street',()=>{
 for(const [term,old] of [['武康路','福开森路'],['淮海中路','霞飞路'],['南京西路','静安寺路'],['Avenue Joffre','霞飞路'],['四川北路','北四川路']]){
  assert.equal(guide.search(term)[0].name,old);
 }
 assert.equal(guide.search('国泰大戏院',0).length,0);
 assert.equal(guide.search('国泰大戏院',1)[0].name,'霞飞路');
 assert.equal(guide.search('杨树浦水厂',0)[0].name,'杨树浦路');
 for(const a of guide.search()){
  assert.ok(net.support(a.x,a.z)>1&&!net.wet(a.x,a.z),a.label);
  if(a.site){
   assert.equal(net.nearest(a.x,a.z).e.name,a.name);
   assert.ok(directions(a)(net.nearest(-1023,-1575)).distance>0,a.label);
  }
 }
});

test('facades fit their lots, and cargo sheds and piers keep driving lanes clear',()=>{
 assert.equal(plots.monuments.length,addresses.length);
 assert.equal(plots.docks.filter(q=>q.z< -2400).length,5);
 assert.deepEqual(plots.docks.filter(q=>q.z>= -2400).map(q=>q.name),['其昌西栈','其昌东栈']);
 assert.ok(plots.blocks.filter(a=>a.inner).length>20000);
 for(const a of [...plots.monuments,...plots.docks]){
  assert.ok(!net.wet(a.x,a.z)&&!net.garden(a.x,a.z));
  for(const b of plots.slots.near(a.x,a.z,Math.hypot(a.w,a.d)*.5))if(a!==b)assert.ok(!overlaps(a,b),a.name);
  if(!a.id)continue;
  const [w,d,H]=envelope[a.id];
  for(const night of [true,false]){
   let calls=0;
   const h={};
   for(const op of ['box','cyl','quad','ball','rod','sign','window'])h[op]=(...args)=>{
    calls++;
    for(const x of args.flat())if(typeof x==='number')assert.ok(Number.isFinite(x),a.name);
    const p=Array.isArray(args[0])?args[0]:args;
    assert.ok(Math.abs(p[0])<=w/2+1&&Math.abs(p[2])<=d/2+1&&p[1]<H+1,a.name+' '+op);
   };
   designs[a.id](h,night);assert.ok(calls>120&&calls<3000,a.name);
  }
 }
 const group=new Group(),v=new Vector3();
 cargoWharves(group,plots.docks);group.updateMatrixWorld();
 for(const o of group.children){
  const p=o.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
   if(v.y<4)assert.ok(net.support(v.x,v.z)<0,o.name);
  }
  o.geometry.dispose();o.material.dispose();
 }
});

test('both lilong gates connect to pedestrian-only lanes and the eastern bank supports flight',()=>{
 for(const label of ['步高里','建业里']){
  const o=guide.search(label)[0],a=o.site;
  const p={x:o.x,z:o.z,heading:a.angle+Math.PI,foot:true,speed:0,steer:0};
  for(let i=0;i<820;i++)walkStreet(net,p,1/60,{walkForward:1,run:true},headingOf(a.angle+Math.PI));
  assert.ok(Math.hypot(o.x-p.x,o.z-p.z)>56);
  assert.ok(net.support(p.x,p.z,true)>1&&net.support(p.x,p.z)<0);
  assert.ok(net.support(p.x+a.a*6,p.z+a.b*6,true)<0);
 }
 const a=guide.search('杨树浦发电厂')[0];
 const p={x:a.x,z:a.z,alt:92,heading:a.heading,steer:0,speed:0};
 const race=createTravel(periodSpace(net,plots),cars.find(c=>c.id==='xpeng-x2'),{},p);
 Object.assign(race.player.flight,{landed:false,floor:0,height:p.alt});
 for(let i=0;i<240;i++)advanceTravel(race,p,1/60,{gas:true});
 assert.ok(Math.hypot(a.x-p.x,a.z-p.z)>20);
});

