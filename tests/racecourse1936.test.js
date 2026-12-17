import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {atlas,contains,walkStreet,headingOf} from '../src/shanghai1936/network.js';
import {setPlots} from '../src/shanghai1936/parcels.js';
import {directory} from '../src/shanghai1936/directory.js';
import {directions,openDoors} from '../src/shanghai1936/venues.js';
import {periodSpace,walkingLaunch,advanceTravel,createTravel,saloonRig} from '../src/shanghai1936/arrival.js';
import {cars} from '../src/ui.js';
import {raceBase,toClub,toStreet,coursePoint,courseRibbon,lap,straight,games,gates,fieldRing,turfBed,nearClub} from '../src/shanghai1936/race-plan.js';
import {followRace,canWatch} from '../src/shanghai1936/racecourse.js';
import {racePose,entries,herd,hoofAt,hoofBuffer,hoofTrack,fieldPeriod} from '../src/shanghai1936/gallop.js';
import {clubShell,clubRooms,seatedCrowd} from '../src/shanghai1936/race-club.js';
import {grounds} from '../src/shanghai1936/recreation.js';
import {hall} from '../src/shanghai1936/hall.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net),space=periodSpace(net,plots),{search}=directory(net,plots,openDoors(net,plots));
const point=(u,v,y=0)=>({...toStreet(u,v),y});
test('the club occupies the west side of the grounds and each stop has a real parking bay and route',()=>{
 const stops=plots.turf.sites;
 assert.equal(stops.length,9);
 for(const a of stops){
  const hits=search(a.label).filter(o=>o.label===a.label);
  assert.equal(hits.length,1,a.label);
  assert.equal(hits[0],a);
  const s=a.stroll||a;
  assert.ok(net.support(a.x,a.z)>1.31&&net.support(s.x,s.z,true,s.y)>.2&&!net.wet(s.x,s.z),a.label);
  if(a.stroll)assert.ok(Math.abs(turfBed(s.x,s.z,s.y).floor-s.y)<.04,a.label);
  assert.ok(directions(net.visits[0])(a)?.distance>1000&&directions(a)(net.visits[0])?.distance>1000,a.label);
 }
 assert.equal(search('跑馬俱樂部').length,1);
 assert.ok(search('跑马厅').some(o=>o.label==='跑马厅'));
 const tower=plots.turf.properties.find(o=>o.turf==='tower');
 assert.ok(tower.z<raceBase.z);
 assert.equal(space.surfaces.at(tower.x,tower.z,0,90,.4,1.78,false).floor,53.5);
 assert.ok(!plots.blocks.some(q=>nearClub(q.x,q.z)&&contains(fieldRing,q.x,q.z)));
});
test('the 1¼ mile grass course, its quarter-mile straight and the sports pitches fit within the street perimeter',()=>{
 assert.ok(Math.abs(lap-1.25*1609.344)<.1);
 for(let d=0;d<lap;d+=.5){
  const p=coursePoint(d,-8.7),q=toStreet(p.u,p.v);
  assert.ok(nearClub(q.x,q.z)&&contains(fieldRing,q.x,q.z),String(d));
  const road=net.nearest(q.x,q.z);
  assert.ok(road.dist-road.e.w/2>4.8,road.e.name);
  if(d<straight-.03)assert.ok(Math.abs(p.v-40.3)<.001);
 }
 const pitch=courseRibbon(35.31).flat();
 for(const [kind,u,v,w,h] of games){
  for(let j=-.5;j<=.5;j+=.05)for(const s of [-.5,.5]){
   assert.ok(contains(pitch,u+j*w,v+s*h)&&contains(pitch,u+s*w,v+j*h),kind);
  }
 }
});
function path(list){
 let y=0;
 for(let i=1;i<list.length;i++){
  const [a,b]=list[i-1],[A,B]=list[i];
  const length=Math.ceil(Math.hypot(A-a,B-b)/.119);
  for(let j=0;j<=length;j++){
   const u=a+(A-a)*j/length,v=b+(B-b)*j/length,{x,z}=point(u,v);
   const next=space.walkSurfaces.sample(x,z,y),clearance=net.support(x,z,true,y);
   assert.ok(clearance>=.2&&next&&Math.abs(next.y-y)<.175,JSON.stringify({u,v,y,next,clearance}));
   y=next.y;
  }
 }
 return y;
}
test('both flights connect the street entrance, rotunda, cafe, stepped stand and infield on foot',()=>{
 const gate=gates[0],r=net.nearest(...Object.values(toStreet(gate.u,gate.v)),'静安寺路');
 const {u,v}=toClub(r.x,r.z);
 for(const lane of [-12.4,.4]){
  const toCafe=[[u,v],[gate.u,gate.v],[58,-6],[40,-6],[40,lane],[20,lane],[20,-6],[14,-6]];
  assert.equal(path(toCafe),6.46);
  const west=[...toCafe,[10,-6],[10,5],[5,5],[5,10],[7,10],[7,28],[7,32],[-269,32],[-269,95],[-157,139]];
  assert.ok(path(west.concat(west.slice(0,-1).reverse()))<.1);
  assert.equal(path([[37,lane],[37,-6],[19,-6],[15,-6]]),.06);
 }
 assert.ok(canWatch({foot:true,...point(7,20)}));
 assert.ok(!canWatch({foot:false,...point(7,20)}));
});
test('equipping on a walking pin keeps the intended storey and heading, including both stands and the floating hall',()=>{
 const gear=cars.find(c=>c.armor);
 let count=0;
 for(const stop of search('')){
  const s=stop.stroll;
  if(!s)continue;
  const start=walkingLaunch(space,s);
  assert.ok(start,stop.label);
  assert.deepEqual([start.x,start.z,start.heading],[s.x,s.z,s.heading]);
  const race=createTravel(space,gear,saloonRig,start);
  for(let i=0;i<22;i++)advanceTravel(race,start,1/60,{});
  assert.ok(race.player.flight.landed,stop.label);
  const surface=space.walkSurfaces.sample(s.x,s.z,s.y||0,.55,.55);
  assert.ok(surface&&Math.abs(start.alt-surface.y)<.002,stop.label);
  if(stop.turf==='cafe')assert.ok(start.alt===6.46&&turfBed(start.x,start.z,start.alt).cafe);
  if(stop.turf==='grandstand'||stop.turf==='public')assert.ok(start.alt>3&&canWatch(start,true));
  count++;
 }
 assert.ok(count>=35);
 assert.equal(walkingLaunch(space,point(-14,-6,6.46)),null);
});
test('both sides of the wall allow passage from the reading tables to the billiards room',()=>{
 for(const z of [-12.12,.12]){
  // Turn into the main aisle before reaching the first row of sofas.
  for(let i=0;i<=150;i++){
   const u=Math.min(-11.5,-19+i*.1),v=z+(-6-z)*Math.max(0,(i-75)/75);
   const q=toStreet(u,v);
   assert.ok(space.walkSurfaces.sample(q.x,q.z,6.46),JSON.stringify({u,v}));
  }
 }
});
test('player steering updates the floor reference on both ends of a flight',()=>{
 const p={...point(37,-12.4),heading:0,foot:true};
 function go(s,n){
  p.vx=p.vz=0;
  for(let i=0;i<n;i++)walkStreet(net,p,.035,{walkForward:s,run:true},headingOf(raceBase.angle-Math.PI/2));
 }
 go(1,139);assert.equal(p.y,6.46);
 go(-1,139);assert.ok(p.y<.1);
});
test('galloping contacts follow the ground and all eight horses fit a lap of landscape and portrait tracking',()=>{
 for(const w of [5.934,6.135])for(let i=0;i<20;i++){
  const a=hoofAt(i*.01,w),b=hoofAt((i+1)*.01,w);
  assert.ok(a.plant&&b.plant&&Math.abs(a.z-b.z-.01*w)<1e-7&&a.h===.064);
 }
 const root=new T.Group(),move=herd(root);
 for(const aspect of [1.65,844/390,390/844]){
  const camera=new T.PerspectiveCamera(57,aspect,.14,1500);
  for(let t=0;t<fieldPeriod;t+=.372){
   followRace(camera,t);camera.updateMatrixWorld();
   assert.ok(Number.isFinite(camera.fov)&&camera.fov<105);
   for(let i=0;i<entries;i++){
    const p=racePose(i,t);
    assert.ok(Math.abs(p.lane)<7.31);
    const {x,z}=toStreet(p.u,p.v);
    const v=new T.Vector3(x,1.1,z).project(camera);
    assert.ok(Math.abs(v.x)<=.94&&Math.abs(v.y)<.81&&v.z<1);
   }
  }
 }
 move(41,0,0,true);
 assert.ok(root.children.slice(0,entries).every(o=>o.visible));
 move(0,800,800,false);
 assert.ok(root.children.slice(0,entries).every(o=>!o.visible));
});
test('hoof envelopes start and finish quietly and cannot accumulate missed beats after a pause',()=>{
 for(const sampleRate of [44100,48000])for(let j=0;j<4;j++){
  const wave=new Float32Array(Math.ceil(.169*sampleRate));hoofBuffer(wave,sampleRate,j);
  assert.ok(wave[0]===0&&wave.at(-1)===0&&wave.every(x=>Math.abs(x)<.91));
 }
 const step=hoofTrack(),camera=new T.PerspectiveCamera(),calls=[];
 const audio={enabled:true,hoof(...params){calls.push(params);}};
 for(let i=0;i<60;i++){followRace(camera,i/60);step(camera,i/60,audio);}
 assert.ok(calls.length>45&&calls.length<96);
 assert.ok(calls.every(([,gain,pan,delay])=>gain>0&&gain<.04&&Math.abs(pan)<=1&&delay>=0&&delay<.26));
 calls.length=0;step(camera,20,audio);assert.equal(calls.length,0);
 camera.position.set(0,50,130);step(camera,20.017,audio);assert.equal(calls.length,0);
});
test('clock, hall, both stands, cricket ground and stable batches are finite',()=>{
 for(const build of [clubShell,clubRooms,seatedCrowd,grounds]){
  const h=hall(new Map(['paint','wood','metal','glow','velvet','marble'].map(k=>[k,new T.MeshLambertMaterial()])));
  h.sign=()=>{};build(h,true);h.finish();
  let instances=0;
  h.root.traverse(o=>{
   if(!o.isMesh)return;
   for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite),build.name);
   if(o.instanceMatrix){assert.ok(o.instanceMatrix.array.every(Number.isFinite));instances+=o.count;}
  });
  assert.ok(instances>500,build.name);
 }
});
