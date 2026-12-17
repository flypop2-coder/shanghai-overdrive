import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Course } from '../src/course.js';
import { createFinishDrive, drivePastFinish, finishDuration, finishCuts } from '../src/finish-drive.js';
import { RaceState } from '../src/physics.js';
import { startingPose } from '../src/steering.js';
import { cars } from '../src/ui.js';

const dt = 1/60;
const axles = {wheelbase:2.7,rearZ:1.34,frontHalfTrack:.86,rearHalfTrack:.88};
const road = new Course({points:[[0,0],[0,-250]],finishRoad:[[0,-250,.45,16.5],[0,-4750,.45,16.5]],stages:[[0,'测试直道']]});
const asset = path => JSON.parse(readFileSync(new URL('../dist/assets/' + path,import.meta.url)));
const wrapAngle = a => Math.atan2(Math.sin(a),Math.cos(a));
function place(racer, course, station, lane, speed) {
  Object.assign(racer,startingPose(course,station,lane,racer.axles),{speed});
}

test('finishers clear the timing line, and the twelve-second post-race edit keeps the official score and controls frozen', () => {
  const race = new RaceState(road,[cars[0],cars[1]],[axles,axles]);
  const [p,rival] = race.racers;
  place(p,road,road.length-27,-2.5,38);
  place(rival,road,road.length-1,2.5,33);
  race.driftDistance = 27.4;
  race.hits = 2;
  for (let i=0; i<100 && !race.result; i++) race.step(dt,{gas:true},false);
  assert.equal(race.result.rank,2);
  assert.ok(rival.finish<p.finish && rival.d>road.length+10);
  const score = {...race.result}, clock = race.time, line = p.d, lane = p.lane;
  const crossing=p.speed;
  const film = createFinishDrive(race);
  for (let i=0; i<finishDuration/.25; i++) {
    const previous = p.d;
    race.step(.25,{left:true,boost:true,handbrake:true,brakeReverse:true},false);
    assert.ok(film.advance(.25)>0 && p.d>previous && p.speed>0);
    assert.equal(p.lane,lane);
    if(film.elapsed<=finishCuts[1]) assert.equal(p.speed,crossing);
  }
  assert.equal(film.elapsed,finishDuration);
  assert.equal(film.advance(15),0);
  assert.equal(race.time,clock);
  assert.deepEqual(race.result,score);
  assert.equal(p.finish,score.time);
  assert.equal(race.hits,2);
  assert.equal(race.nitroUsed,0);
  assert.equal(race.steer,0);
  assert.ok(p.d>line+crossing*10 && p.d<line+crossing*12);
  assert.ok(Math.abs(p.engine.speedKmh-p.speed*3.6)<.001);
});

test('all nine finish roads carry the car across the gate at their real crossing speed, with continuous height and sidelines', () => {
  for (const {id} of asset('routes/catalog.json')) {
    const course = new Course({...asset(id==='bund-lujiazui'?'track.json':'routes/'+id+'/track.json'),id});
    const run = frame => {
      const race = new RaceState(course,[cars[1]],[axles]), p = race.player;
      const s = course.length+.35;
      const [l,r] = course.raceLimits(s) ?? course.roadEdges(s);
      place(p,course,s,(l+r)/2,98);
      const film = createFinishDrive(race);
      let lastHeight=p.road.y, lastD=p.d;
      const t0=film.advance(0);assert.equal(t0,0);
      while (film.elapsed<finishDuration) {
        film.advance(frame);
        assert.ok(p.d>=lastD && p.speed>0, id);
        if(film.elapsed<=finishCuts[1]) assert.equal(p.speed,98,id);
        const native = course.closed ? p.d%course.length : p.d;
        const expected = film.course.at(native,p.lane);
        assert.ok(Math.hypot(p.x-expected.x,p.z-expected.z)<.03, id);
        assert.ok(Math.abs(p.road.y-lastHeight)<.22*(p.d-lastD)+.25 && Math.abs(p.road.y-expected.y)<.001, id);
        const edges = film.course.raceLimits(native) ?? film.course.roadEdges(native);
        assert.ok(p.lane>=edges[0] && p.lane<=edges[1], id);
        lastD=p.d; lastHeight=p.road.y;
      }
      assert.ok(p.d>s+1030 && p.d<s+98*finishDuration && p.speed<76,id);
      return p;
    };
    const normal=run(1/60), slow=run(.223);
    assert.ok(Math.abs(normal.d-slow.d)<.12, id);
    // A rival that finished much earlier can enter the following lap, or
    // finish braking on an open apron without running beyond its pavement.
    for (let i=0;i<150/dt;i++) drivePastFinish(course,normal,dt);
    if (course.closed) {
      const at=course.at(normal.d%course.length,normal.lane);
      assert.ok(normal.d-course.length>180 && Math.hypot(normal.x-at.x,normal.z-at.z)<.04,id);
    } else {
      assert.ok(normal.d<=course.length+course.finishPath.length+.001 && normal.speed<.03,id);
    }
  }
});

test('the takeover carries the incoming drift or reverse pose without straightening the chassis in one frame', () => {
  for (const reverse of [false,true]) {
    const race = new RaceState(road,[cars[0]],[axles]), p=race.player;
    place(p,road,road.length+.09,1.6,reverse?-6:32);
    p.heading+=reverse?Math.PI+.12:.33;
    p.rearSlip=-.08;
    p.frontAngle=.27;
    const heading=p.heading, lane=p.lane;
    const film=createFinishDrive(race);
    film.advance(dt);
    assert.ok(Math.abs(wrapAngle(p.heading-heading))<.04);
    assert.ok(Math.abs(p.lane-lane)<.15 && p.frontAngle>.2);
    film.advance(finishDuration);
    assert.ok(p.d>road.length+17);
    assert.equal(Math.sign(p.speed),reverse?-1:1);
    assert.ok(Math.abs(wrapAngle(p.heading-(reverse?Math.PI:0)))<.005 && Math.abs(p.rearSlip)<.01);
  }
});

test('a faster finisher matches a slower rival ahead without driving through its body on camera', () => {
  const race = new RaceState(road,cars.slice(0,2),[axles,axles]);
  const [p,rival] = race.racers;
  place(p,road,road.length+.2,1,45);
  place(rival,road,p.d+12,1,21);
  const film=createFinishDrive(race);
  const snapshot = r => JSON.stringify([r.x,r.z,r.d,r.speed,r.runout,r.engine]);
  const before = race.racers.map(snapshot);
  const predicted = film.previewAt(3.8);
  assert.deepEqual(race.racers.map(snapshot), before, 'planting a camera cannot run the live powertrain or move another racer');
  const bodyLength=(p.car.length+rival.car.length)/2;
  for (let i=0;i<finishDuration/dt;i++) {
    film.advance(dt);
    if (i === Math.round(3.8/dt)-1) assert.ok(Math.abs(p.d-predicted.d)<.10, [p.d,predicted.d]);
    assert.ok(rival.d-p.d>bodyLength && p.speed>0);
  }
  assert.ok(p.d>road.length+190 && p.speed<45);
});

test('slow two-wheelers keep rolling throughout the sequence, and an airborne X2 keeps its altitude and rotor motion', () => {
  const scooter=cars.find(c=>c.twoWheeler && c.top<50);
  const bikeRace=new RaceState(road,[scooter],[axles]);
  place(bikeRace.player,road,road.length,.7,.3);
  const film=createFinishDrive(bikeRace);
  film.advance(finishDuration);
  assert.ok(bikeRace.player.d>road.length+2.8 && bikeRace.player.speed>0 && bikeRace.player.speed<.3);
  const craft=cars.find(c=>c.aircraft),race=new RaceState(road,[craft],[null]),p=race.player;
  for (let i=0;i<3/dt;i++) race.step(dt,{ascend:true});
  for (let i=0;i<60/dt && !race.result;i++) race.step(dt,{gas:true});
  assert.ok(race.result && p.flight.height>3);
  const altitude=p.flight.y, d=p.d, sequence=createFinishDrive(race);
  sequence.advance(finishDuration);
  assert.ok(p.d>d+30 && p.flight.height>3 && !p.flight.landed && Math.abs(p.flight.y-altitude)<.1);
  assert.ok(p.engine.rotorSpeeds.every(rpm=>rpm>800));
});


test('the suit at 1260 km/h keeps real flight speed until the last cut on an open Shanghai road',()=>{
  const suit=cars.find(car=>car.armor);
  const course=new Course({...asset('routes/north-suzhou/track.json'),id:'north-suzhou'});
  const race=new RaceState(course,[suit],[null]),p=race.player,speed=suit.sprint/3.6;
  const gate=course.at(course.length);
  Object.assign(p,{x:gate.x,z:gate.z,d:course.length,lane:0,speed,heading:gate.heading,road:gate});
  Object.assign(p.flight,{landed:false,y:gate.y+120,height:120,floor:gate.y,forwardSpeed:speed,vx:speed*gate.tx,vz:speed*gate.tz});
  const film=createFinishDrive(race);
  film.advance(finishCuts[1]);
  assert.equal(p.speed,speed);
  assert.ok(Math.abs(p.d-course.length-speed*finishCuts[1])<.02);
  film.advance(finishDuration-finishCuts[1]);
  assert.ok(p.speed<speed && p.speed>0 && p.d<course.length+course.finishPath.length);
  assert.ok(p.flight.height>115 && !p.flight.landed);
});
