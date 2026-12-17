
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {atlas} from '../src/shanghai1936/network.js';
import {directory} from '../src/shanghai1936/directory.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {openDoors,nearDoor} from '../src/shanghai1936/venues.js';
import {periodSpace,createTravel,advanceTravel,saloonRig} from '../src/shanghai1936/arrival.js';
import {bridge,bends,circuit,marketStops,marketLevel,structures,grove} from '../src/shanghai1936/market-plan.js';
import {wanzai} from '../src/shanghai1936/wanzai.js';
import {hall} from '../src/shanghai1936/hall.js';
import {walkable,aisle} from '../src/shanghai1936/room.js';
import {cars} from '../src/ui.js';
import {moveAnalogStick} from '../src/steering-buttons.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net),venues=openDoors(net,plots),space=periodSpace(net,plots);
const v=venues.find(o=>o.id==='wanzai');

test('the market shares its footprints with the street survey and has no duplicate or obstructing parcels',()=>{
 assert.equal(new Set(structures.map(o=>o.key)).size,structures.length);
 assert.ok(structures.length>=144);
 for(const [i,q] of structures.entries()){
  assert.ok(plots.slots.at(q.x,q.z).includes(q));
  for(const other of structures.slice(i+1))assert.ok(!overlaps(q,other,.2),q.key+' '+other.key);
  for(const other of plots.slots.at(q.x,q.z))if(!other.reserved)assert.ok(!overlaps(q,other),q.key);
  for(const u of [-.5,0,.5])for(const t of [-.5,0,.5]){
   const x=q.x+q.a*q.w*u-q.b*q.d*t,z=q.z+q.b*q.w*u+q.a*q.d*t;
   assert.ok(net.support(x,z)<-3,q.key);
  }
  for(const [x,z] of grove)assert.ok(!overlaps(q,{x,z,a:1,b:0,w:1.1,d:1.1}),q.key);
 }
});
test('every turn, approach and exit has continuous ground and the same sole and landing height',()=>{
 assert.equal(bridge.length,18);
 const path=[[-845,-358],...bends,[-773,-398]];
 let y=-.04;
 for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[X,Z]=path[i],n=Math.ceil(Math.hypot(X-x,Z-z)*10);
  for(let j=0;j<=n;j++){
   const a=x+(X-x)*j/n,b=z+(Z-z)*j/n,floor=marketLevel(a,b);
   assert.ok(net.support(a,b,true)>.4);
   assert.ok(Math.abs(y-floor)<.016);
   assert.ok(Math.abs(space.walkSurfaces.sole(a,b,y)-floor)<.042);
   if(i>1&&i<path.length-1)assert.ok(Math.abs(space.surfaces.at(a,b,0,2,.41,1.91,false).floor-.415)<1e-9);
   y=floor;
  }
 }
 for(const [x,z] of [[-803.5,-374.55],[-825,-370],[-833,-381]]){
  assert.ok(net.support(x,z,true)<0);
  assert.equal(space.walkSurfaces.sample(x,z,.415),null);
  assert.equal(space.surfaces.at(x,z,0,2,.41,1.91,false).floor,-Infinity);
 }
 for(let i=0;i<circuit.length;i++){
  const [x,z]=circuit[i],[X,Z]=circuit[(i+1)%circuit.length];
  for(let k=0;k<=100;k++)assert.ok(net.support(x+(X-x)*k/100,z+(Z-z)*k/100,true)>.4);
 }
});
test('1936 bridge destinations keep normal vehicles on a street and allow walking armor at the door',()=>{
 const index=directory(net,plots,venues);
 assert.equal(index.search('宛在轩')[0],v);
 for(const stop of [...marketStops(net),v]){
  assert.equal(index.search(stop.label)[0].label,stop.label);
  assert.ok(net.support(stop.x,stop.z)>1,stop.label);
  if(stop.stroll)assert.ok(net.support(stop.stroll.x,stop.stroll.z,true)>.2,stop.label);
 }
 const p={...v.stroll,alt:.415},race=createTravel(space,cars.find(c=>c.armor),saloonRig,p);
 for(let i=0;i<70;i++)advanceTravel(race,p,1/60,{});
 assert.equal(p.alt,.415);
 assert.equal(nearDoor(venues,p,true),v);
 assert.equal(nearDoor(venues,p,false),undefined);
 for(let i=0;i<70;i++)advanceTravel(race,p,1/60,{ascend:true});
 assert.ok(p.alt>4&&!race.player.flight.landed);
});
test('the stair is the only walking route to the upper gallery, with a continuous rise',()=>{
 const h=hall();
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 wanzai(h);
 const start={x:0,z:h.entry};
 assert.ok(!walkable(h,2.74,-2.5));
 for(const goal of h.actions){
  const path=aisle(h,start,goal);
  let y=0;
  for(const {x,z} of path){
   const next=h.elevation(x,z);
   assert.ok(Math.abs(next-y)<.18);
   y=next;
  }
  assert.equal(y,goal.z<0?3.22:0);
 }
});
test('modern and historical thumbstick coordinates have the same dead zone, sign and circular limit',()=>{
 const stick={},box={left:100,top:40,width:100,height:100};
 assert.equal(moveAnalogStick(stick,box,154,90),36);
 assert.equal(stick.x,0);
 moveAnalogStick(stick,box,150,72);assert.equal(stick.forward,.5);
 moveAnalogStick(stick,box,100,40);
 assert.ok(stick.x<0&&stick.forward>0&&Math.abs(Math.hypot(stick.x,stick.forward)-1)<1e-8);
});

