import test from 'node:test';
import assert from 'node:assert/strict';
import { EmitterTrail, emissionAt, impactTravel, predictTravel, propagation, soundSpeed, trackListener } from '../src/sound-propagation.js';

import { TravelDelay, spatialOutput, placeSound, disconnectSpatial } from '../src/acoustic-output.js';
import { StreetAcoustics } from '../src/street-acoustics.js';
import { hardRoadImpact, MotorSound } from '../src/audio.js';

const ear = {x:0, y:1, z:0, vx:0, vy:0, vz:0, right:{x:1,y:0,z:0}, cabin:false};
const car = {x:0, y:1, z:100, vx:0, vy:0, vz:-54};

test('a pedestrian hears a localized exhaust from either car, including the first metres from the door', () => {
  const outside = {...ear,mode:'on-foot'}, stopped={...car,vz:0,playerSource:true};
  const at = (metres, own=true) => propagation({...stopped,z:metres,playerSource:own},outside,false);
  for (const metres of [2,5,10,20,40,80]) {
    const near=at(metres), far=at(2*metres);
    const loss=20*Math.log10(near.gain/far.gain);
    assert.ok(loss>5.3 && loss<=6.021,metres+' m doubling: '+loss);
    assert.equal(near.gain,at(metres,false).gain);
    assert.ok(Math.abs(near.delay-metres/soundSpeed)<1e-9);
  }
  const update=mix=>propagation({...stopped,z:3},{...ear,onFootMix:mix},true).gain;
  assert.ok(Math.abs(update(.5)-(update(0)+update(1))*.5)<1e-12);
  assert.ok(at(300).gain>0 && at(600).gain<at(300).gain);
});

test('Doppler uses both world velocities, including oncoming and parallel passes', () => {
  const movingEar = {...ear, vz:-32};
  const oncoming = {...car, z:-100, vz:54};
  const approach = propagation(oncoming,movingEar,false);
  assert.ok(Math.abs(approach.doppler - (soundSpeed+32)/(soundSpeed-54)) < 1e-8);
  const receding = propagation({...oncoming,z:100},movingEar,false);
  assert.ok(Math.abs(receding.doppler - (soundSpeed-32)/(soundSpeed+54)) < 1e-8);
  const overtaking = propagation({...car,z:100,vz:-72},movingEar,false);
  const overtaken = propagation({...car,z:-100,vz:-72},movingEar,false);
  assert.ok(Math.abs(overtaking.doppler - (soundSpeed-32)/(soundSpeed-72)) < 1e-8);
  assert.ok(Math.abs(overtaken.doppler - (soundSpeed+32)/(soundSpeed+72)) < 1e-8);
  const alongside = propagation({...car,x:5,z:0,vz:-32},movingEar,false);
  assert.equal(alongside.doppler, 1);
});

test('a distant pass fades into earshot and changes stereo side when the camera turns', () => {
  // A stationary source isolates the distance envelope from its propagation delay.
  const rival = {...car, x:12, z:155, vz:0};
  const ray = propagation(rival,ear,false);
  assert.ok(ray.gain > .04 && ray.pan > 0);
  assert.equal(propagation({...rival,z:300},ear,false).gain, 0);
  assert.equal(propagation(rival,{...ear,right:{x:-1,y:0,z:0}},false).pan, -ray.pan);
  const near = propagation({...rival,x:0,z:3},ear,true);
  const far = propagation({...rival,x:0,z:18},ear,true);
  const differenceDb = 20*Math.log10(near.gain/far.gain);
  assert.ok(differenceDb > 8 && differenceDb < 12);
  const fast = propagation({...car,z:370,vz:-240/3.6},ear,false);
  assert.ok(fast.distance > 450 && fast.gain > .02);
  assert.equal(fast.delay,fast.distance/soundSpeed);
});

test('a camera cut resets camera velocity and the attached engine keeps its pitch', () => {
  const player = {x:0,z:0,speed:35,heading:0,road:{y:0,heading:0}};
  const source = {...car, z:0, vz:-35};
  const old = trackListener(player,source,{position:{x:1,y:2,z:6},mode:'chase'},null,0);
  const seat = trackListener(player,source,{position:{x:0,y:1,z:0},mode:'cockpit',cabin:true},old,1/60);
  assert.equal(seat.vz, -35);
  assert.equal(propagation(source,seat,true).doppler, 1);
});

test('fixed and moving chase cameras use the sampled frame time when audio blocks drift across frames', () => {
  const quantum = 128 / 48000;
  for (const speedKmh of [240, 414]) {
    const speed = speedKmh / 3.6;
    const sound = new MotorSound(true), player = {id:'chiron', player:true, speed,
      heading:0, x:0, z:0, rearSlip:0, car:{length:4.544}, engine:{spec:{}}};
    sound.ctx = {currentTime:0};
    const param = {setTargetAtTime(){}};
    sound.wind = sound.tires = {volume:{gain:param},filter:{frequency:param}};
    const state = {player,racers:[player],steer:0};
    let ray, firstDelay;
    sound.voices.set(player.id,{voice:{update(){}}, path:{update(next){ray=next;}}});
    for (let i = 0; i < 145; i++) {
      const t = i / 60 + Math.sin(i * 1.47) * .002;
      player.z = -speed*t;
      sound.ctx.currentTime = 3 + Math.ceil(t/quantum)*quantum;
      // The steady second half of the dolly moves the camera 3 m/s closer
      // to the tail while the whole assembly continues down the straight.
      const z = player.z + 12 - 3*Math.max(0,t-1.2);
      sound.drive(state,{mode:'manual',position:{x:0,y:.55,z}},520+t);
      if (i === 6) firstDelay = ray.delay;
      if (i > 6 && t < 1.2) {
        assert.ok(Math.abs(ray.delay-firstDelay) < 1e-10, String(speedKmh));
        assert.ok(Math.abs(ray.doppler-1) < 1e-9, String(speedKmh));
      }
      if (t > 1.7) {
        const expected = (soundSpeed+speed+3)/(soundSpeed+speed);
        assert.ok(Math.abs(ray.doppler-expected) < 1e-7, String(speedKmh));
      }
    }
  }
});

test('an approaching read head follows the acoustic clock continuously between render samples', () => {
  const param = () => ({value:0, cancelScheduledValues(){}, setValueAtTime(){}, linearRampToValueAtTime(){}});
  const node = () => ({connect(next){return next;}});
  const ctx = {
    sampleRate:48000,createDelay: () => ({...node(),delayTime:param()}),
    createGain: () => ({...node(),gain:param()}),
  };
  const line = new TravelDelay(ctx,node(),node(),1), quantum = 128/48000;
  const initial = .54, rate = -.24;
  for (let i = 0; i <= 80; i++) {
    const visual = i/60 + .0021*Math.sin(i*1.51);
    const audio = Math.ceil(visual/quantum)*quantum, previous = line.ramp;
    line.set(initial+rate*visual,1-rate,audio,i===0,840+visual);
    if (previous) {
      const elapsed = line.ramp.start-previous.start;
      const carried = previous.from+(previous.to-previous.from)*Math.min(1,elapsed/previous.duration);
      assert.ok(Math.abs(carried-line.ramp.from)<1e-12);
    }
    const scheduled = line.ramp;
    const exactEnd = initial+rate*(scheduled.start+scheduled.duration);
    assert.ok(Math.abs(scheduled.to-exactEnd)<.000085);
  }
});

test('a head-on pass stays inside the physical Doppler range through a late video frame', () => {
  const param = () => ({cancelScheduledValues() {},setValueAtTime() {},linearRampToValueAtTime() {}});
  const node = () => ({connect(to) { return to; }});
  const ctx = {sampleRate:48000,createGain:() => ({...node(),gain:param()}),
    createDelay:() => ({...node(),delayTime:param()})};
  const line = new TravelDelay(ctx,node(),node(),2.8), closest = .42;
  const source = t => ({...car,x:2.4,z:110*(t-closest),vz:110});
  const listener = t => ({...ear,z:-80*(t-closest),vz:-80});
  const minimum = (soundSpeed-80)/(soundSpeed+110), maximum = (soundSpeed+80)/(soundSpeed-110);
  for (const t of [0,.05,.1,.16,.19,.23,.28,.34,.527,.57,.62]) {
    const ray = propagation(source(t),listener(t),false);
    const predict = predictTravel(ray.dx,ray.dy,ray.dz,ray.delay,ray.emitted,listener(t));
    const audio = Math.ceil(t*ctx.sampleRate/128)*128/ctx.sampleRate;
    line.set(ray.delay,ray.doppler,audio,t===0,t,predict);
    const ramp = line.ramp;
    assert.ok(ramp.duration >= .187); // The next visual frame can arrive 187 ms later.
    let from=0, v=ramp.from;
    for (let i=0; i<ramp.knots.length; i+=2) {
      const until=ramp.knots[i], next=ramp.knots[i+1];
      const pitch=1-(next-v)/(until-from);
      assert.ok(pitch >= minimum-.002 && pitch <= maximum+.002, 'nonphysical pitch '+pitch);
      const mid=ramp.start+(from+until)/2;
      const truth=propagation(source(mid),listener(mid),false);
      assert.ok(Math.abs((v+next)/2-truth.delay) < .00006);
      v=next; from=until;
    }
  }
});

test('a delayed return uses the real facet and the full emitter–wall–ear length', () => {
  const city = new StreetAcoustics();
  city.add([[-7,-10],[-7,10]],0,15);
  city.add([[15,-10],[15,10]],0,15);
  const [near,far] = city.trace(ear,ear).reflections;
  assert.equal(near.length/soundSpeed,14/soundSpeed);
  assert.equal(far.length/soundSpeed,30/soundSpeed);
  assert.ok(near.x<0 && far.x>0);
});

test('a stationary camera stays stationary as the player passes, while a manual dolly changes own pitch', () => {
  const source={...car,x:0,z:-100,vz:60}, view={mode:'finish-1',trackside:true,position:ear};
  let listener;
  for(let n=0;n<24;n++) {
    listener=trackListener({x:0,z:source.z,road:{y:0}},source,view,listener,n/60);
    source.z++;
  }
  assert.equal(listener.vz,0);
  assert.ok(Math.abs(propagation(source,listener,false).doppler - soundSpeed/(soundSpeed-60))<1e-8);
  const stopped={...car,z:-10,vz:0}, moving={...ear,vz:-10};
  assert.equal(propagation(stopped,moving,true).doppler,(soundSpeed+10)/soundSpeed);
});

test('the arriving waveform uses recorded positions before a corner and discards a teleport', () => {
  const trail = new EmitterTrail();
  let motion;
  // Accelerate across +X, then turn along -Z while the receiver is 343 m away.
  for(let i=0;i<=120;i++){
    const t=i/60, vx=t<1.3 ? 15 : 0, vz=t<1.3 ? 0 : -12;
    motion=trail.record({x:15*Math.min(1.3,t),y:1,z:-12*Math.max(0,t-1.3),vx,vy:0,vz},t);
  }
  const seat={...ear,x:0,z:343}, hit=emissionAt(motion,seat);
  assert.equal(hit.z,0);
  assert.ok(Math.abs(hit.x-(2-hit.delay)*15)<1e-8);
  assert.ok(Math.abs(Math.hypot(hit.x,343)-soundSpeed*hit.delay)<1e-8);
  const jumped=trail.record({...motion,x:2200,z:1000,vx:0,vz:0},2.03);
  assert.ok(jumped.cut);
  assert.equal(emissionAt(jumped,seat).x,2200);
});

test('race voices emit at native RPM in every view; the moving delay alone applies receiver Doppler', () => {
  const sound=new MotorSound(true);
  sound.ctx={currentTime:1};
  const param={setTargetAtTime() {}};
  sound.wind=sound.tires={volume:{gain:param},filter:{frequency:param}};
  const player={id:'812',player:true,x:0,z:0,speed:0,heading:0,rearSlip:0,
    road:{y:0,heading:0},car:{length:4.7},engine:{spec:{}}};
  const rival={...player,id:'senna',player:false,z:50,speed:45};
  const state={racers:[player,rival],player,steer:0};
  const calls=[];
  for (const r of state.racers) sound.voices.set(r.id,{
    voice:{update(...args){calls.push([r.id,args[3],args[4]])}},path:{update(){}},nextTrace:0,
  });
  for(const seal of [0,.35,1]) {
    sound.drive(state,{position:ear,right:ear.right,mode:seal?'cockpit':'chase',cabin:!!seal,cabinSeal:seal});
    assert.deepEqual(calls.splice(0),[['812',1,seal],['senna',1,0]]);
    sound.ctx.currentTime+=.016;
  }
});

test('a moving delay closes its old ramp, and a rapid second cut only retunes an inaudible head', () => {
  const param = () => ({
    events:[], cancelScheduledValues(t) { this.events.push(['cancel',t]); },
    setValueAtTime(v,t) { this.events.push(['step',v,t]); },
    linearRampToValueAtTime(v,t) { this.events.push(['ramp',v,t]); },
  });
  const node = () => ({connect(next) { return next; }});
  const ctx = {sampleRate:48000,createDelay:() => ({...node(),delayTime:param()}),
    createGain:() => ({...node(),gain:param()})};
  const line = new TravelDelay(ctx,node(),node(),2);
  line.set(.08,1.05,0,true);
  line.set(.0795,1.05,.01,false);
  const first = line.heads[0];
  assert.deepEqual(first.delay.delayTime.events.slice(-3,-1),
    [['cancel',.01+line.scheduleLead],['ramp',line.ramp.from,.01+line.scheduleLead]]);
  assert.equal(line.scheduleLead,3*128/ctx.sampleRate);
  line.set(.005,1,.02,true);
  const fadedAt = first.mix.gain.events.at(-1);
  assert.equal(fadedAt[0],'ramp');
  assert.equal(fadedAt[1],0);
  const count = first.delay.delayTime.events.length;
  line.set(.025,1,.028,true);
  line.set(.055,1,.036,true);
  assert.equal(first.delay.delayTime.events.length,count);
  line.set(.056,1,fadedAt[2]+.001,false);
  assert.equal(line.active,0);
  assert.deepEqual(first.delay.delayTime.events.slice(-2)[0],['step',.056,fadedAt[2]+.001+line.scheduleLead]);
});

test('binaural sends share fixed head-relative directions through camera cuts and release the last bus', () => {
  const made = [];
  const node = () => ({outputs:[], connect(to) { this.outputs.push(to); return to; },
    disconnect() { this.outputs=[]; }});
  const param = () => ({value:0,setTargetAtTime(v) { this.value=v; }});
  const ctx = {currentTime:1,createGain:() => ({...node(),gain:param()}),createPanner() {
    const pan={...node(),positionX:param(),positionY:param(),positionZ:param()};
    made.push(pan);
    return pan;
  }};
  const destination = node(), direct = spatialOutput(ctx,destination), echo = spatialOutput(ctx,destination);
  const pose = {...ear,x:9100,z:-17000};
  placeSound(direct,pose,0,0,-1);
  placeSound(echo,pose,0,0,-1);
  assert.equal(made.length,1);
  const front=made[0];
  closeTo(front.positionZ.value,-1);
  placeSound(direct,{...pose,x:-19300,right:{x:-1,y:0,z:0}},0,0,-1);
  placeSound(echo,pose,0,1,0);
  assert.equal(made.length,3);
  closeTo(front.positionZ.value,-1);
  closeTo(direct.outputs.map(g=>g.gain.value).reduce((a,b)=>a+b,0),1);
  disconnectSpatial(direct);
  assert.ok(front.outputs.includes(destination));
  disconnectSpatial(echo);
  assert.ok(made.every(p=>p.outputs.length===0));
  function closeTo(a,b) { assert.ok(Math.abs(a-b)<1e-10); }
});

test('audio-rate travel control settles off-air before a cut and never filters the engine signal', () => {
  const param = () => ({events:[],cancelScheduledValues() {},setValueAtTime(v,t) { this.events.push([v,t]); },
    linearRampToValueAtTime(v,t) { this.events.push([v,t]); }});
  const node = () => ({outputs:[],connect(to) { this.outputs.push(to); return to; },disconnect() {}});
  const ctx = {sampleRate:48000,createGain:() => ({...node(),gain:param()}),
    createDelay:() => ({...node(),delayTime:param()}),
    createBiquadFilter:() => ({...node(),frequency:param(),Q:param()}),
    createConstantSource:() => ({...node(),offset:param(),start(){},stop(){this.stopped=true;}})};
  const signal=node(),bus=node(),path=new TravelDelay(ctx,signal,bus,2.8);
  path.set(.13,1,1,true);
  path.set(.04,1,1.1,true);
  const h=path.heads[path.active];
  // A new echo first writes a fade into both empty delay lines, even if the
  // engine was already loud. The boundary arrives after its own travel time.
  assert.deepEqual(signal.outputs,[path.feed]);
  assert.deepEqual(path.feed.outputs,path.heads.map(head=>head.delay));
  assert.equal(path.feed.gain.events[0][0],0);
  assert.equal(path.feed.gain.events.at(-1)[0],1);
  assert.ok(path.feed.gain.events.at(-1)[1]-path.feed.gain.events[0][1] >= .016);
  assert.deepEqual(h.control.outputs,[h.filter]);
  assert.deepEqual(h.filter.outputs,[h.delay.delayTime]);
  assert.equal(h.delay.delayTime.events.length,0);
  assert.ok(h.parameter.events.length);
  const firstGainStart=h.mix.gain.events[0][1];
  assert.ok(Math.abs(firstGainStart-1.1-path.scheduleLead-.010)<1e-8);
  assert.equal(h.mix.gain.events[0][0],0);
  assert.equal(h.mix.gain.events.at(-1)[0],1);
  path.dispose();
  assert.ok(path.heads.every(head=>head.control.stopped));
});

test('a cold HRTF renderer stays muted through mono passthrough and fades in after stereo is stable', () => {
  const node = () => ({outputs:[],connect(to) { this.outputs.push(to); return to; },
    disconnect(to) { this.outputs=to ? this.outputs.filter(n=>n!==to) : []; }});
  const param = () => ({value:1,ramps:[],setTargetAtTime(v) { this.value=v; },setValueAtTime() {},
    linearRampToValueAtTime(value,time) { this.ramps.push([value,time]); }});
  const native=[], stereo=[];
  let side=0, haveHrtf=false;
  const ctx={currentTime:0,destination:node(),
    createGain:()=>({...node(),gain:param()}),createChannelSplitter:node,
    createOscillator:()=>({...node(),start() {},stop() {},frequency:param()}),
    createAnalyser() {
      const right=side++%2;
      return {...node(),getFloatTimeDomainData(samples) { samples.fill(right && haveHrtf ? .1 : .4); }};
    },
    createStereoPanner() { const n={...node(),pan:param()};stereo.push(n);return n; },
    createPanner() { const n={...node(),positionX:param(),positionY:param(),positionZ:param()};native.push(n);return n; }};
  const destination=node(), direct=spatialOutput(ctx,destination);
  const tick=t=>{ctx.currentTime=t;placeSound(direct,ear,1,0,0);};
  tick(0);
  const nativeGain=native[1].outputs[0].gain, fallback=stereo[0].outputs[0].gain;
  assert.equal(nativeGain.value,0);
  assert.equal(fallback.value,1);
  tick(.5);
  assert.equal(nativeGain.ramps.length,0);
  haveHrtf=true;
  tick(.55);
  assert.equal(nativeGain.ramps.length,0);
  tick(.60);
  assert.equal(nativeGain.ramps.at(-1)[0],1);
  assert.equal(fallback.ramps.at(-1)[0],0);
  assert.ok(nativeGain.ramps.at(-1)[1] > .65);
  tick(.75);
  assert.deepEqual(stereo[0].outputs,[]);
  disconnectSpatial(direct);
  // The same live AudioContext can start another race with the filters ready.
  const next=spatialOutput(ctx,destination);
  placeSound(next,ear,1,0,0);
  assert.equal(stereo.length,1);
  assert.equal(native.at(-1).outputs[0],destination);
  disconnectSpatial(next);
});

test('Mach 2 passes retain their history; listeners ahead hear no direct arrival and following ears stay continuous',()=>{
  const trail=new EmitterTrail(), speed=2*soundSpeed, dt=1/30;
  let source, listener;
  for(let i=0;i<=60;i++){
    const time=i*dt, motion={x:time*speed,y:0,z:0,vx:speed,vy:0,vz:0};
    source=trail.record(motion,time);
    listener=trackListener({},motion,{position:{x:motion.x-12,y:0,z:0},right:{x:0,y:0,z:1}},listener,time);
    if (i) assert.ok(!listener.cut && !source.cut);
  }
  const rear=emissionAt(source,listener);
  assert.ok(Math.abs(rear.delay-12/(speed+soundSpeed))<1e-7);
  const ahead={...listener,x:source.x+25};
  assert.ok(emissionAt(source,ahead).shadow);
  assert.equal(propagation(source,ahead,true).gain,0);
  const attached=propagation({...source,suit:true},{...ahead,mode:'cockpit'},true);
  assert.ok(attached.onboard && attached.gain>0);
});

test('a capped physics frame preserves a rigid chase rig and the pitch of its engine', () => {
  for (const speed of [20,118]) {
    const trail=new EmitterTrail();
    let listener,source,z=0,time=3;
    for (const elapsed of [0,.016,.016,.33,.016,.016]) {
      const step=Math.min(.095,elapsed);
      z+=speed*step; time+=elapsed;
      const motion={x:0,y:1,z,vx:0,vy:0,vz:speed};
      source=trail.record(motion,time,step);
      listener=trackListener({},motion,{mode:'manual',position:{x:0,y:1,z:z-5},simulationStep:step},listener,time);
      const ray=propagation(source,listener,true);
      assert.ok(Math.abs(ray.doppler-1)<1e-10);
      assert.ok(Math.abs(listener.vz-speed)<1e-9);
      if (elapsed===.33) assert.equal(source.cut,false);
    }
  }
});

test('a sudden same-view camera clearance correction cuts the delay while a continuous dolly keeps its Doppler shift', () => {
  const motion={x:0,y:1,z:0,vx:0,vy:0,vz:0};
  const view=z=>({mode:'manual',position:{x:0,y:1,z}});
  let listener=trackListener({},motion,view(7),null,0);
  for(let frame=1;frame<60;frame++) {
    listener=trackListener({},motion,view(7-frame/120),listener,frame/120);
    assert.equal(listener.cut,false);
  }
  assert.ok(listener.vz<-.99);
  listener=trackListener({},motion,view(12),listener,.5);
  assert.equal(listener.cut,true);
  assert.equal(listener.vz,0);
});


test('hard contact hands direct and reflected waves from the fast approach to the stopped source, even across a 400 ms frame', () => {
  const trail = new EmitterTrail();
  const at = (x, vx) => ({...car,x,y:0,z:0,vx,vz:0});
  for (let i=0; i<60; i++) trail.record(at(141*(i/60-1),141),i/60);
  const end = at(0,0);
  trail.impact(end,1,1/60);
  const source = trail.record(end,1,0);
  const wall = {x:25,y:0,z:0,nx:1,ny:0,nz:0};
  for (const listenerX of [-6,3]) {
    const receiver = {...ear,x:listenerX,y:0,z:0};
    for (const plane of [null,wall]) {
      const predict=impactTravel(source,receiver,plane);
      const imageX = plane ? 2*wall.x-listenerX : listenerX;
      for (const ahead of [0,.003,.009,.018,.04,.12,.22,.4]) {
        const delay=predict(ahead), emission=ahead-delay;
        const x = 141*Math.min(0,emission);
        assert.ok(Math.abs(Math.abs(x-imageX)-soundSpeed*delay) < 1e-8, 'retarded path reaches the ear');
      }
      assert.ok(Math.abs(predict(.399)-predict(.4))<1e-12, 'no pitch sweep during the stationary hold');
    }
  }
  assert.ok(hardRoadImpact(141,3));
  assert.ok(!hardRoadImpact(141,138));
  assert.ok(!hardRoadImpact(18,0));
  assert.ok(!hardRoadImpact(141,141));
});

test('a mounted stop arms the output once for a substep, a full frame or flight', () => {
  for (const kind of ['substep','frame','flight']) {
    const sound = new MotorSound(true);
    const player = {id:'player',player:true,x:0,z:0,heading:0,rearSlip:0,speed:60,engine:{spec:{}}};
    if (kind === 'flight') player.flight = {vx:0,vy:-40,vz:0,y:40};
    const state = {player,racers:[player],steer:0};
    const param = {setTargetAtTime(){}}, events = [], holds = [];
    sound.ctx = {currentTime:1};
    sound.wind = sound.tires = {volume:{gain:param},filter:{frequency:param}};
    sound.impactDetector = {
      cancelScheduledValues(time) { events.push(['cancel',time]); },
      setValueAtTime(value,time) { events.push([value,time]); },
    };
    const travel = {holdAtImpact(time) { holds.push(time); }};
    sound.voices.set(player.id,{voice:{update(){}},path:{travel,echoes:[{travel}],update(){}}});
    sound.drive(state,{mode:'chase'},2);
    sound.drive(state,{mode:'cockpit'},2.02);
    assert.deepEqual(events,[]);
    if (player.flight) player.flight.vy = 0; // Ground speed alone misses this stop.
    else player.speed = 0;
    if (kind === 'substep') sound.roadImpact(player,2.03,.01);
    sound.drive(state,{mode:'cockpit'},2.04);
    sound.drive(state,{mode:'cockpit'},2.06);
    assert.equal(sound.trails.get(player.id).impactTime,kind === 'substep' ? 2.03 : 2.04);
    assert.deepEqual(events,[['cancel',1],[1,1],[0,1.55]]);
    assert.deepEqual(holds,[1,1]);
  }
});
