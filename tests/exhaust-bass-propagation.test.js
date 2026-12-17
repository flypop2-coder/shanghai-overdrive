import test from 'node:test';
import assert from 'node:assert/strict';
import { MotorSound } from '../src/audio.js';
import { Powertrain } from '../src/powertrain.js';
import { maxTravelTime, propagation, soundSpeed, vehicleMotion } from '../src/sound-propagation.js';
import { StreetAcoustics } from '../src/street-acoustics.js';
import { cars } from '../src/ui.js';
import { createShowTraffic } from '../src/wukang-show-traffic.js';

const ear = {x:0, y:1, z:0, vx:0, vy:0, vz:0, right:{x:1,y:0,z:0}, mode:'on-foot'};
const decibels = ratio => 20*Math.log10(ratio);

function vehicle(model, player=false) {
  const car = cars.find(car => car.id === model);
  return {id:player ? 'player' : 'rival', model, player, engine:new Powertrain(model),
    car:{...car,exhaustOutlet:{rear:0,height:1}}, x:0,z:0,heading:0,speed:0,
    road:{y:0,heading:0}, rearSlip:0};
}

function hear(motion, distance, listener=ear, attached=false) {
  return propagation(motion,{...listener,z:distance},attached);
}

test('six-cylinder, hybrid and larger exhausts reach beyond the broadband traffic limit', () => {
  for (const model of ['812','gt3','sf90','laferrari','chiron']) {
    const motion = vehicleMotion(vehicle(model));
    const inside = hear(motion,100), outside = hear(motion,300);
    assert.ok(inside.bassGain > inside.gain,model);
    assert.equal(outside.gain,0,model);
    assert.ok(outside.bassGain > 0 && outside.range > outside.exteriorRange,model);
    assert.ok(outside.range < maxTravelTime*soundSpeed,model);
    assert.equal(hear(motion,outside.range+1).bassGain,0,model);
  }
  for (const model of ['zx820rr','yadea','ninebot','su7','visiongt','xpeng-x2','iron-man']) {
    const motion = vehicleMotion(vehicle(model));
    for (const distance of [5,100,300]) {
      const ray = hear(motion,distance);
      assert.equal(ray.bassGain,ray.gain,model);
      assert.equal(ray.range,ray.exteriorRange,model);
    }
  }
});

test('exhaust bass keeps the near reference, distance loss, flight time and cabin isolation', () => {
  const motion = vehicleMotion(vehicle('812',true));
  for (const [mode,attached] of [['on-foot',false],['manual',true],['chase',true]]) {
    const listener = {...ear,mode};
    const at = d => hear(motion,d,listener,attached);
    for (const d of [1,5,12]) assert.equal(at(d).bassGain,at(d).gain);
    const distances = [5,12,25,50,100,200,350,500];
    const gains = distances.map(d => at(d).bassGain);
    assert.ok(gains.every((value,i) => !i || value < gains[i-1]),mode);
    assert.ok(decibels(at(100).bassGain/at(100).gain) > 2);
    assert.ok(decibels(at(100).bassGain/at(100).gain) < 3);
    assert.ok(Math.abs(decibels(at(100).bassGain/at(200).bassGain)-6.02) < .025);
    assert.equal(at(250).delay,250/soundSpeed);
    const overhead = propagation(motion,{...listener,x:0,y:201,z:150},attached);
    assert.equal(overhead.bassGain,at(250).bassGain);
  }
  const cockpit = hear(motion,100,{...ear,mode:'cockpit',cabin:true,cabinSeal:1},true);
  assert.equal(cockpit.bassGain,cockpit.gain);
  const rolling = {...motion,vz:-50};
  const withBass = hear(rolling,300), withoutBass = hear({...rolling,exhaustBass:false},300);
  assert.equal(withBass.doppler,withoutBass.doppler);
  assert.equal(withBass.delay,withoutBass.delay);
});

// These nodes expose their scheduled targets. The real race mixer, ray tracer,
// image-source delays and frequency weighting still run through MotorSound.drive.
function audioContext() {
  const param = () => ({value:0, setTargetAtTime(v) { this.value=v; },
    setValueAtTime(v) { this.value=v; }, linearRampToValueAtTime(v) { this.value=v; },
    cancelScheduledValues() {}});
  const node = () => ({connect(to) { return to; },disconnect() {}});
  return {currentTime:1,sampleRate:48000,
    createGain:() => ({...node(),gain:param()}),
    createBiquadFilter:() => ({...node(),frequency:param(),Q:param(),gain:param()}),
    createDelay:() => ({...node(),delayTime:param()}),
    createBufferSource:() => ({...node(),start() {},stop() {}})};
}

function raceMixer() {
  const sound = new MotorSound(true), ctx = audioContext();
  sound.ctx=ctx;
  sound.master=ctx.createGain();
  sound.noise={length:256,sampleRate:ctx.sampleRate};
  sound.wind={volume:ctx.createGain(),filter:ctx.createBiquadFilter()};
  sound.tires={volume:ctx.createGain(),filter:ctx.createBiquadFilter()};
  sound.bank=() => ({buffers:{}});
  sound.voice=() => ({update() {}});
  return sound;
}

test('the suit has no road wind or pass-by rumble at a trackside camera', () => {
  const sound = raceMixer(), player = vehicle('iron-man',true);
  player.speed = 300;
  player.z = 4;
  sound.drive({racers:[player],player,steer:0,boosting:true},
    {...ear,position:ear,trackside:true},sound.ctx.currentTime);
  assert.equal(sound.wind.volume.gain.value,0);
  assert.equal(sound.voices.get('player').path.pass,undefined);
});

test('a bass-only rival still traces a facade, using the return length for its gain and delay', () => {
  const sound = raceMixer();
  const map = new StreetAcoustics();
  map.add([[35,-20],[35,400]],0,15);
  map.add([[-145,-20],[-145,400]],0,15);
  const rival = vehicle('gt3'), player = vehicle('812',true);
  player.z=300;
  const view = {...ear,position:{x:0,y:1,z:300},acoustics:map};
  sound.drive({racers:[player,rival],player,steer:0},view,sound.ctx.currentTime);
  const direct = hear(vehicleMotion(rival),300);
  assert.equal(direct.gain,0);
  assert.ok(direct.bassGain>0);
  const path = sound.voices.get(rival.id).path;
  assert.ok(path.level.gain.value>0);
  assert.equal(path.echoes.length,1,'only the nearer facade lies within bass range');
  const echo = path.echoes[0], length = Math.hypot(300,70);
  assert.ok(Math.abs(echo.travel.ramp.from-length/soundSpeed)<1e-9);
  assert.equal(echo.air.metres,Math.round(length));
  assert.ok(echo.level.gain.value>0 && echo.level.gain.value<path.level.gain.value);
  assert.ok(echo.rangeShelf.gain.value < -50 && path.rangeShelf.gain.value < -50);
});


test('a stationary rival around a finite wall edge uses the diffracted bass arrival', () => {
  const sound = raceMixer(), map = new StreetAcoustics();
  map.add([[0,-3],[0,12]],0,8);
  const rival = vehicle('812'), player = vehicle('gt3',true);
  rival.x=-150; rival.z=-2;
  player.x=150; player.z=-2;
  const view = {...ear,position:{x:150,y:1,z:-2},acoustics:map};
  sound.drive({racers:[player,rival],player,steer:0},view,sound.ctx.currentTime);
  const path = sound.voices.get(rival.id).path;
  const direct = propagation(vehicleMotion(rival),{...ear,...view.position},false);
  assert.equal(direct.gain,0);
  assert.ok(path.edgeId);
  assert.ok(Math.abs(path.travel.ramp.from-2*Math.hypot(150,1)/soundSpeed)<1e-9);
  assert.ok(path.level.gain.value>0 && path.level.gain.value<direct.bassGain);
  assert.ok(path.rangeShelf.gain.value < -50 && path.cabinShelf.gain.value < 0);
});

test('Wukang includes revving display cars and distant moving cars within its voice budget', () => {
  const parking = Array.from({length:3}, () => ({x:0,z:0,heading:0}));
  const routes = [{points:[[0,0],[150,0],[150,150],[0,150]]}];
  const traffic = createShowTraffic({routes,parking,signals:[]});
  for (const car of traffic.all) Object.assign(car,{x:2000,z:0});
  const moving = traffic.moving[0], display = traffic.parked.find(car => car.engine);
  moving.x=300;
  display.x=60;
  assert.deepEqual(traffic.audible(ear,2),[display,moving]);
  moving.x=160;
  display.x=100;
  assert.deepEqual(traffic.audible(ear,1),[moving]);
  display.engine.rpm=display.engine.spec.redline;
  assert.deepEqual(traffic.audible(ear,1),[display]);
  moving.x=display.x=1000;
  assert.deepEqual(traffic.audible(ear,2),[]);
});

test('a show car still gets a voice beside a full race grid', () => {
  const sound=raceMixer(), player=vehicle('812',true);
  const racers=[player];
  for(let i=1;i<=21;i++) racers.push({...vehicle('gt3'),id:'rival-'+i,z:10*i});
  const exhibitor={...vehicle('p918'),id:'show-display',z:85};
  sound.drive({player,racers,steer:0},{...ear,position:ear},1,[exhibitor]);
  assert.ok(sound.voices.has(exhibitor.id));
  assert.equal(racers.slice(1).filter(racer=>sound.voices.has(racer.id)).length,4);
});
