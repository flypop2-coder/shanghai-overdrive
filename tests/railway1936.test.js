import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {openDoors,nearDoor,directions} from '../src/shanghai1936/venues.js';
import {directory} from '../src/shanghai1936/directory.js';
import {aisle,walkable} from '../src/shanghai1936/room.js';
import {departures,terminus} from '../src/shanghai1936/terminus.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {railPoint} from '../src/shanghai1936/rail-plan.js';
import {hall} from '../src/shanghai1936/hall.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net),venues=openDoors(net,plots),stops=plots.tracks.stops;
const {search}=directory(net,plots,venues);

test('the four station sites have street access and unique historical identities',()=>{
 const route=directions(net.visits[0]);
 assert.deepEqual(stops.map(o=>o.label),['上海北站','上海南站','上海西站','天通庵站']);
 for(const o of stops){
  assert.equal(search(o.label)[0],o);
  assert.equal(o.e.name,o.road);assert.ok(route(o)?.distance>0);
  assert.ok(net.support(o.x,o.z)>1.7);
  const p=o.approach;
  for(let i=0;i<p.len-.5;i+=.5){
   const x=p.x+p.u*i,z=p.z+p.v*i;
   assert.ok(net.support(x,z,true)>.33&&!net.wet(x,z));
   assert.ok(!plots.slots.at(x,z).some(q=>!q.id&&!q.reserved&&
    Math.abs((x-q.x)*q.a+(z-q.z)*q.b)<q.w/2&&Math.abs((z-q.z)*q.a-(x-q.x)*q.b)<q.d/2));
  }
 }
 assert.equal(search('梵王渡站')[0],stops[2]);
 assert.equal(search('南火車站')[0],stops[1]);
 assert.equal(search('老北站')[0],stops[0]);
 const q=stops[0];
 assert.equal(nearDoor(venues,{...q.exit,foot:true}),q);
 assert.deepEqual([q.site.w,q.site.d],[60.5,24.7]);
 assert.ok(Math.abs(Math.sin(q.site.angle-q.base.angle))>.999);
});

test('all six railway traces meet their junctions and remain clear of procedural houses',()=>{
 const paths=net.plan.rail;
 assert.equal(paths.length,6);
 const endpoint=(line,j)=>line.slice(j,j+2);
 for(const [line,j,base] of [[2,0,0],[4,0,2],[3,0,1],[5,0,1]]){
  const [x,z]=endpoint(paths[line],j);
  assert.ok(paths[base].some((n,i)=>i%2===0&&n===x&&paths[base][i+1]===z));
 }
 for(const {x,z,len,u,v} of plots.tracks.sections){
  const lane={x:x+u*len/2,z:z+v*len/2,a:u,b:v,w:len+.48,d:7.31};
  for(const q of plots.slots.near(lane.x,lane.z,len/2+32)){
   if(!q.reserved)assert.ok(!overlaps(lane,q),q.name||[q.x,q.z].join(','));
  }
 }
});

test('rail bridges clear road decks and long stretches of parallel track stay beside the carriageway',()=>{
 assert.equal(plots.tracks.bridges.length,13);
 for(const [a,b]of [[-6910,4347],[-2951,3245],[-3677,4411],[-3962,4801],[-4202,5275]])assert.ok(plots.tracks.bridges.some(p=>Math.hypot(p.x-a,p.z-b)<4));
 for(const {x,z,len,angle} of plots.tracks.bridges){
  assert.ok(net.wet(x,z));
  for(let i=-len/2;i<=len/2;i+=.5)assert.ok(net.support(x+i*Math.cos(angle),z-i*Math.sin(angle))< -5);
 }
 let metres=0;
 for(const {x,z,len,u,v,wake} of plots.tracks.sections){
  if(wake===0)metres=0;
  for(let i=0;i<len;i++){
   const a=x+u*i,b=z+v*i;
   const follows=net.streets.at(a,b).some(e=>{
    const r=Math.max(0,Math.min(e.len,(a-e.x)*e.u+(b-e.z)*e.v));
    return Math.abs(e.u*u+e.v*v)>.89&&Math.hypot(a-e.x-r*e.u,b-e.z-r*e.v)<e.w/2+2.45;
   });
   metres=follows?metres+1:0;
   assert.ok(metres<=40,[a,b,metres].join(','));
  }
 }
});

test('enquiry, issue, ticket inspection, cloakroom, access steps and carriage work in both directions',()=>{
 const h=hall(),book={},events=[];
 for(const k of ['box','cyl','ball','rod','quad','sign','lamp'])h[k]=()=>{};
 terminus(h);
 const use=id=>h.actions.find(a=>a.id===id).use({
  book,message(){},receipt(){},walkTo:id=>events.push(id)
 });
 assert.deepEqual(departures.map(d=>[d.no,d.leave,d.lung]),[[31,'07:10','07:43'],[11,'08:35','09:06'],[61,'09:05','09:46']]);
 assert.equal(h.route('coach',book,()=>{}),'enquiry');
 assert.equal(h.admit(-6.3,49.78,book),false);
 use('booking');assert.equal(events.pop(),'enquiry');assert.equal(book.pass,undefined);
 use('enquiry');use('enquiry');use('booking');assert.equal(book.pass.no,11);
 use('enquiry');assert.equal(book.pass.no,11);use('booking');assert.equal(book.pass.no,61);
 use('bags');assert.equal(book.stored,true);use('bags');assert.equal(book.stored,false);
 use('platform');assert.equal(events.pop(),'coach');
 assert.equal(h.route('coach',book,()=>{}),'coach');
 const [gate,car]=['platform','coach'].map(id=>h.actions.find(a=>a.id===id));
 for(const [from,to] of [[gate,car],[car,gate]]){
  const steps=aisle(h,from,to);
  assert.ok(steps?.length);
  let y=h.elevation(from.x,from.z);
  for(const p of steps){
   assert.ok(walkable(h,p.x,p.z)&&h.admit(p.x,p.z,book));
   const next=h.elevation(p.x,p.z);
   assert.ok(Math.abs(next-y)<.17);y=next;
  }
  assert.ok(Math.abs(y-h.elevation(to.x,to.z))<.015);
 }
 assert.equal(walkable(h,-6,54),false);
 disposeObjects(h.root);
});

test('both flight rigs see the station roofs, coach and bridge while preserving the path below each shelter',()=>{
 const {surfaces}=periodSpace(net,plots);
 const [north,south,west,tian]=stops.map(o=>o.siteCenter);
 const read=(q,u,v,y=28,r=.41,h=1.9)=>{
  const p=railPoint(q,u,v);
  return surfaces.at(p.x,p.z,0,y,r,h,true);
 };
 for(const [i,o] of stops.entries()){
  const q=o.siteCenter;
  for(const r of [.41,2.35]){
   assert.equal(read(q,0,0,28,r).floor,[12.274,8.255,7.63,7.63][i]);
   assert.ok(read(q,0,0,1,r).blocked);
   assert.equal(surfaces.at(o.x,o.z,o.heading,0,r,1.9,true).floor,0);
  }
  const a=railPoint(q,0,q.d),b=railPoint(q,0,-q.d);
  assert.ok(surfaces.crossesWall(a.x,a.z,b.x,b.z,2,.42,1.91));
  assert.ok(!surfaces.crossesWall(a.x,a.z,b.x,b.z,24,.42,1.91));
 }
 assert.equal(read(north,21,0).floor,8.34);
 assert.equal(read(north,-22.5,92).floor,4.19);
 assert.equal(read(north,-32,80).floor,4.826);
 assert.equal(read(north,-32,80,.661).floor,.661);
 assert.equal(read(north,-32,80,.661).blocked,false);
 assert.equal(read(north,-32,80,3).blocked,true);
 assert.equal(read(north,0,15,0).blocked,false);
 assert.equal(read(south,7,-35).floor,7.645);
 assert.equal(read(south,7,-35,0).floor,0);
 assert.equal(read(south,37,-17).floor,15.8);
 assert.equal(read(west,0,-15.15).floor,4.826);
 assert.equal(read(tian,14.49,-4).floor,4.826);
 assert.equal(read(tian,14.49,-13).floor,.661);
});
