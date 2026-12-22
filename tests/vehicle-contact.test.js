import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceContactMotion,collideVehicles,contactBetween,followContactPath,railImpulse,velocityAt} from '../src/vehicle-contact.js';
import {RaceState} from '../src/physics.js';
import {Course} from '../src/course.js';
import {startingPose} from '../src/steering.js';
import {cars} from '../src/ui.js';
import {exhibitMassKg} from '../src/exhibit-masses.js';

const dt=1/120;
const car=(id,x,z,speed,heading=0)=>({car:{id,length:4.6,width:2,grip:91},x,z,speed,heading,road:{y:0},sideSpeed:0,spin:0,yawRate:0,axles:{wheelbase:2.8,rearZ:1.4}});
const near=(actual,expected,tol=1e-6)=>assert.ok(Math.abs(actual-expected)<=tol,actual+' vs '+expected);
function state(r){
  const m=exhibitMassKg(r.car.id)+75,v=velocityAt(r,r.x,r.z),inertia=m*(r.car.length**2+r.car.width**2)/12;
  return {px:m*v.x,pz:m*v.z,energy:.5*(m*(v.x*v.x+v.z*v.z)+inertia*r.yawRate**2)};
}

test('a centred rear bumper loads over time, with mass-dependent changes of speed and no invented lateral jump',()=>{
  const a=car('jesko',0,0,18),b=car('su7',0,-4.59,12);
  const first=collideVehicles(a,b,dt);near(first,6);assert.ok(a.speed>15 && b.speed<15 && b.speed>12);
  near((18-a.speed)/(b.speed-12),(2205+75)/(1420+75));
  for(let i=0;i<50;i++){a.z-=a.speed*dt;b.z-=b.speed*dt;collideVehicles(a,b,dt);}
  near(a.x,0);near(b.x,0);near(a.spin,0);near(b.spin,0);
  const combined=((1420+75)*18+(2205+75)*12)/(1420+2205+150);
  near(a.speed,combined,.06);near(b.speed,combined,.06);
  assert.ok(Math.abs(b.z-a.z)>4.57);
});

test('oblique side strikes conserve linear momentum, dissipate energy and reverse yaw between front and rear',()=>{
  const spins=[];
  for(const offset of [-1.4,1.4]){
    const a=car('jesko',-3.28,offset,20,Math.PI/2),b=car('chiron',0,0,0);
    const initial=state(a);assert.ok(collideVehicles(a,b,dt)>19);
    const one=state(a),two=state(b);
    near(one.px+two.px,initial.px);near(one.pz+two.pz,initial.pz);
    assert.ok(one.energy+two.energy<=initial.energy && b.sideSpeed>0);
    spins.push(b.spin);
  }
  assert.ok(spins[0]>0 && spins[1]<0);
});

test('carrying the same speed side by side and driving on separate decks produce no new impulse',()=>{
  const a=car('jesko',0,0,24),b=car('su7',1.999,0,24);
  near(collideVehicles(a,b,dt),0);near(a.speed,24);near(a.sideSpeed,0);near(a.x,0);
  b.road.y=6;
  assert.equal(contactBetween(a,b),null);
});

test('a shallow rail contact preserves travel along the wall and the next contact cannot pull the car back',()=>{
  const a=car('jesko',0,0,40,.035);
  const before=velocityAt(a,0,0);
  railImpulse(a,1,0);
  const after=velocityAt(a,0,0);
  assert.ok(after.x<before.x && Math.abs(after.z)>Math.abs(before.z)*.97);
  assert.ok(a.spin<0);
  a.heading=0;a.sideSpeed=-2;a.yawRate=a.spin=0;
  near(railImpulse(a,1,0),0);near(a.sideSpeed,-2);
});

test('tyre friction arrests a sideways slide over a distance that depends on surface grip',()=>{
  function slide(mu,hz){
    const a=car('jesko',0,0,0);a.sideSpeed=8;
    for(let i=0;i<hz*4;i++)advanceContactMotion(a,1/hz,false,mu);
    near(a.sideSpeed,0,.003);near(a.spin,0,.003);
    return a.x;
  }
  const dry=slide(1.02,120),smooth=slide(.78,120);
  assert.ok(dry>2.9 && dry<3.5 && smooth>dry*1.25);
  near(slide(1.02,60),dry,.05);
});

test('a route-driven NPC carries its displaced pose into following updates',()=>{
  const a=car('jesko',-3.28,-1.3,14,Math.PI/2),bus=car('city-bus',0,0,4);
  collideVehicles(a,bus,dt,{traffic:true});
  const displaced=bus.x;
  followContactPath(bus,{x:0,z:-4*dt,heading:0},dt);
  assert.ok(bus.x>displaced && bus.heading>0);
});

test('22 running cars transmit a chain impact without squeezing through the cars ahead',()=>{
  const course=new Course({points:[[0,0],[0,-4000]],sections:[[0,'street',21,6]]});
  const carsOnRoad=cars.filter(c=>!c.aircraft&&!c.twoWheeler);
  const fleet=Array.from({length:22},(_,i)=>({...carsOnRoad[i%carsOnRoad.length],entrantId:'entrant-'+i}));
  const axles={rearZ:1.37,wheelbase:2.75};
  const race=new RaceState(course,fleet,fleet.map(()=>axles));
  for(const [i,r] of race.racers.entries()){
    const lane=(i%2?1:-1)*1.35,station=500+Math.floor(i/2)*6.8;
    Object.assign(r,startingPose(course,station,lane,axles),{speed:i<2?80:i<8?29:16,guideLane:lane});
  }
  while(race.time<5){
    race.step(race.contactStep(),{},false);
    for(const [i,a] of race.racers.entries()){
      assert.ok([a.x,a.z,a.speed,a.sideSpeed,a.spin].every(Number.isFinite));
      for(let j=i+1;j<fleet.length;j++)assert.ok((contactBetween(a,race.racers[j])?.depth??0)<.06);
    }
  }
  assert.ok(race.hits>0);
});

test('high speed rail impacts settle without a spin or an uncontrolled slide across the road',()=>{
  const course=new Course({points:[[0,0],[0,-3000]]});
  const axles={wheelbase:2.8,rearZ:1.4};
  const model=cars.find(c=>c.id==='812');
  for(const side of [-1,1])for(const angle of [8,30,60,80,90])for(const hz of [60,120]){
    const race=new RaceState(course,[model],[axles]),p=race.player;
    const heading=side*angle*Math.PI/180;
    Object.assign(p,startingPose(course,180,side*5,axles),{speed:70,heading});
    for(let i=0;i<hz*2;i++){
      race.step(1/hz,{},false);
      assert.ok(Math.abs(p.spin)<1.7 && Math.abs(p.sideSpeed)<5);
      assert.ok(side*p.lane>0);
      if(angle>=80)assert.ok(Math.abs(p.heading-heading)<.04);
    }
    assert.ok(race.hits>=1);
    assert.ok(Math.abs(p.sideSpeed)<.1 && Math.abs(p.spin)<.05);
    if(angle===8)assert.ok(p.speed>48);
    if(angle>=80)assert.ok(Math.abs(p.speed)<.1);
  }
});
