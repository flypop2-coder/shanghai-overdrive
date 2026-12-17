import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Course} from '../src/course.js';
import {RaceState} from '../src/physics.js';
import {cars} from '../src/ui.js';
import {soundSpeed} from '../src/sound-propagation.js';
import {preferredView,saveView,insideLabel,cycleView} from '../src/drive-views.js';
import {drivingInput,driveFrame,SteeringButtons} from '../src/steering-buttons.js';
import {walkStreet,headingOf} from '../src/shanghai1936/network.js';
import {Group} from 'three';
import {applyVehiclePose} from '../src/vehicle-pose.js';
import {eraVehicle} from '../src/shanghai1936/era-vehicles.js';
import {periodSpace,createTravel,advanceTravel,saloon,saloonChassis,saloonRig} from '../src/shanghai1936/arrival.js';

// Isolate the controls from differences in street width and traffic. Both
// maps have a clear level road pointing due north, with the same starting lane.
const road=new Course({id:'level-street',points:[[0,0],[0,-18000]],heights:[[0,0],[18000,0]],stages:[[0,'测试路']]});
const edges=[{x:0,z:0,X:0,Z:-18000,u:0,v:-1,len:18000}];
const net={edges,streets:{at:()=>edges},wet:()=>false,support:()=>100};
const space=periodSpace(net,{slots:{at:()=>[]}});
function pair(car){
 const reference=new RaceState(road,[car],[saloonRig.axles],{resolve(){}});
 const {x,z,heading}=reference.player;
 const p={x,z,heading:headingOf(heading)};
 const race=createTravel(space,car,saloonRig,p);
 function run(frames,keys){
  for(let i=0;i<frames;i++){
   advanceTravel(race,p,1/60,keys);
   reference.step(1/60,keys,false);
  }
  const r=reference.player;
  for(const k of ['speed','x','z','heading','frontAngle','yawRate','rearSlip']){
   assert.ok(Math.abs(race.player[k]-r[k])<1e-7,car.id+' '+k);
  }
  assert.equal(p.speed,r.speed);
  assert.equal(p.heading,headingOf(r.heading));
  assert.equal(race.drifting,reference.drifting);
  assert.equal(race.nitro,reference.nitro);
  assert.equal(race.player.engine.rpm,r.engine.rpm);
  if(r.flight){
   assert.equal(p.alt,r.flight.y);
   assert.equal(race.player.flight.landed,r.flight.landed);
  }
 }
 return {race,p,run};
}

test('every modern road vehicle retains its throttle, rack, brake, drift, boost and reverse response in 1936',()=>{
 for(const car of cars.filter(c=>!c.aircraft)){
  const {run,p,race}=pair(car);
  run(48,{freeRev:true});
  assert.equal(p.speed,0);
  run(80,{gas:true});
  run(5,{gas:true,right:true});
  assert.ok(race.player.frontAngle>0);
  run(21,{gas:true,right:true,handbrake:true});
  run(40,{gas:true,boost:true,left:true});
  run(160,{brakeReverse:true});
  assert.ok(p.speed<0,car.id);
 }
});

test('the same aircraft controls lift off, turn, brake to a hover and touch down in both eras',()=>{
 for(const car of cars.filter(c=>c.aircraft)){
  const {run,p,race}=pair(car);
  if(car.armor){
   run(60,{walkForward:1});
   run(83,{walkForward:1,run:true});
   assert.ok(race.player.flight.stepCount>2&&p.speed>5.9);
  }
  run(155,{ascend:true});
  assert.ok(p.alt>10);
  run(37,{gas:true,right:true});
  run(55,{handbrake:true});
  run(680,{handbrake:true,descend:true});
  assert.ok(race.player.flight.landed);
  assert.equal(p.alt,0);
 }
});

test('the armor can reach Mach 2 but cannot tunnel across a narrow historical facade',()=>{
 const {run,p,race}=pair(cars.find(c=>c.armor));
 run(190,{ascend:true});
 run(460,{supersonic:true});
 assert.ok(race.player.flight.supersonicDrive);
 assert.ok(Math.abs(p.speed-2*soundSpeed)<1e-6);
 const wall={x:0,z:-5,w:4,d:1,a:1,b:0,h:12};
 const {surfaces}=periodSpace(net,{slots:{at:()=>[wall]}});
 assert.ok(surfaces.crossesWall(0,0,0,-11,4,.3,1.8));
 assert.ok(!surfaces.crossesWall(0,0,0,-11,13,.3,1.8));
});

test('key and touch controls share flight and manual driving commands, street walking tracks the orbit heading',()=>{
 const none=()=>false,stick={forward:0,x:0};
 const held=(...codes)=>codes.some(k=>['KeyE','KeyK','ShiftLeft'].includes(k));
 const tap=k=>['ascend','armor-mach','armor-fast'].includes(k);
 const a=drivingInput(held,none,{},0,stick,true),b=drivingInput(none,tap,{},0,stick,true);
 for(const key of ['ascend','supersonic','run'])assert.ok(a[key]&&b[key]);
 assert.ok(!drivingInput(held,none,{},0,stick,false).supersonic);
 const p={x:0,z:0,heading:0};
 for(let i=0;i<60;i++)walkStreet(net,p,1/60,{walkForward:1},Math.PI/2);
 assert.ok(p.x>1&&Math.abs(p.z)<1e-6);
});

test('assisted throttle is opt-in and a heavier traffic body absorbs more longitudinal momentum',()=>{
 function hit(massKg){
  const {race,p}=pair(cars.find(c=>c.id==='su7'));
  advanceTravel(race,p,1/60,{});
  assert.equal(p.speed,0);
  for(let i=0;i<60;i++)advanceTravel(race,p,1/60,{},null,true);
  assert.ok(p.speed>2);
  const length=4.8;
  const other={x:p.x,z:p.z-(race.car.length+length)/2,heading:0,speed:0,car:{massKg,length,width:1.84}};
  advanceTravel(race,p,1/60,{gas:true},[other]);
  assert.ok(other.speed>0&&other.contactPath);
  assert.equal(race.hits,1);
  return p.speed;
 }
 assert.ok(hit(1720)>hit(14600));
});


test('the complete fleet uses one input mapping with independent flight, steering and stick axes',()=>{
 for(const car of cars){
  const buttons=new SteeringButtons(),stick={x:-.58,forward:.36};
  buttons.set(true,false,9);buttons.set(false,false,14);
  const keyboard=driveFrame((...ids)=>ids.some(k=>['KeyE','KeyK','KeyM','KeyW'].includes(k)),()=>false,buttons,0,16,.32,stick,car);
  assert.equal(!!keyboard.steeringSpans,!car.aircraft);
  assert.equal(keyboard.tilt,.32);assert.equal(keyboard.walkX,stick.x);
  assert.equal(keyboard.walkForward,1);assert.equal(!!keyboard.supersonic,!!car.armor);
  const touch=driveFrame(()=>false,id=>['ascend','armor-mach','free-rev','gas'].includes(id),buttons,16,32,.32,stick,car);
  for(const k of ['supersonic','ascend','gas','tilt','freeRev'])assert.equal(touch[k],keyboard[k]);
  assert.equal(touch.walkForward,.36);
 }
});

test('vehicle views use the same C cycle and independent preferences when changing travel modes',t=>{
 const values=new Map();
 const existing=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}});
 t.after(()=>existing?Object.defineProperty(globalThis,'localStorage',existing):delete globalThis.localStorage);
 const roadCar=cars[0],suit=cars.find(c=>c.armor),x2=cars.find(c=>c.aircraft&&!c.armor);
 assert.equal(preferredView(roadCar),'chase');
 assert.equal(cycleView('chase'),'cockpit');
 assert.equal(cycleView('cockpit'),'manual');
 assert.equal(cycleView('manual'),'chase');
 saveView(roadCar,'manual');saveView(suit,'cockpit');saveView(x2,'bad');
 assert.equal(preferredView(x2),'manual');
 assert.equal(preferredView(suit),'cockpit');
 assert.equal(insideLabel(x2),'座舱');
 assert.equal(insideLabel(suit),'头盔');
 assert.equal(insideLabel(cars.find(c=>c.twoWheeler)),'骑手');
});

test('the historic saloon rolls with the chassis and tracks the same turning centre with both front hubs',()=>{
 const root=new Group(),sedan=eraVehicle('sedan',0,true);
 sedan.rotation.y=Math.PI;root.add(sedan);
 const rig=root.userData.car=saloonChassis(sedan);
 const race=createTravel(space,saloon,rig,{x:0,z:-85,heading:Math.PI});
 const r=race.player;
 assert.equal(rig.wheels.length,4);
 assert.equal(rig.steering.length,2);
 for(const side of [1,-1]){
  r.speed=9;r.yawRate=side*.6;r.frontAngle=side*.34;
  applyVehiclePose(root,r,1/60);
  assert.ok(root.rotation.z*side>0);
  for(const {pivot,offset} of rig.steering){
   const centre=offset+rig.axles.wheelbase/Math.tan(-pivot.rotation.y);
   assert.ok(Math.abs(centre-rig.axles.wheelbase/Math.tan(r.frontAngle))<1e-6);
  }
  for(const wheel of rig.wheels){
   assert.ok(wheel.rotation.x>0);
   if(wheel.position.z<0)assert.equal(wheel.rotation.y,0);
  }
 }
 r.speed=-9;r.yawRate=0;r.frontAngle=0;
 applyVehiclePose(root,r,2/60);
 assert.ok(rig.wheels.every(w=>Math.abs(w.rotation.x)<1e-8&&!w.rotation.y));
});
