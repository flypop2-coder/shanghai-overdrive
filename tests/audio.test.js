import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { cars } from '../src/ui.js';
import { engines, Powertrain } from '../src/powertrain.js';
import { MotorSound, soundLibrary, auditionSeconds, stepAudition } from '../src/audio.js';
import { exhaustProfiles, motorProfiles, vehicleSourceGain } from '../src/sound-profiles.js';
import { continuousNoise } from '../src/continuous-noise.js';
import { EngineVoice } from '../src/engine-voice.js';
import { connectGameOutput } from '../src/audio-output.js';

test('the final mix retains stereo headroom for four nearby engines and rounds exceptional overloads', () => {
  const node = () => ({connect(next) { this.next = next; return next; }});
  const master = node(), destination = node();
  connectGameOutput({destination,sampleRate:48000,createGain:() => ({...node(),gain:{}}),createWaveShaper:node,
    createDelay:() => ({...node(),delayTime:{}}),createBiquadFilter:() => ({...node(),frequency:{},Q:{}})},master);
  const input = master.next.next.next, shaper = input.next;
  assert.equal(shaper.next,destination);
  assert.equal(shaper.oversample,'2x');
  const sample = peak => {
    const i = (Math.min(1,Math.max(-1,peak*input.gain.value))+1)*(shaper.curve.length-1)/2;
    const lo = Math.floor(i), hi = Math.ceil(i);
    return shaper.curve[lo]+(shaper.curve[hi]-shaper.curve[lo])*(i-lo);
  };
  const gain = sample(.5)/.5;
  // 1.22 is a measured four-car mix peak; reserve full linear travel for it.
  assert.ok(Math.abs(sample(1.22)-gain*1.22) < 1e-6);
  for (const peak of [.25,1,1.22,1.5,2,4]) {
    assert.ok(sample(peak) < .9 && Math.abs(sample(peak)+sample(-peak)) < 1e-6);
    assert.ok(sample(peak) >= sample(peak-.01));
  }
});

test('countdown tones start from silence and return to zero before the oscillator stops', () => {
  for (const high of [false,true]) {
    const events = [], now = 3;
    const gain = {value:1,setValueAtTime(v,t) { events.push([v,t]); },
      linearRampToValueAtTime(v,t) { events.push([v,t]); },
      exponentialRampToValueAtTime(v,t) { events.push([v,t]); }};
    const tone = {frequency:{},connect() {},start(t) { this.startTime=t; },stop(t) { this.endTime=t; }};
    const ctx = {currentTime:now,createOscillator:()=>tone,createGain:()=>({gain,connect() {}})};
    MotorSound.prototype.beep.call({enabled:true,ctx,master:{}},high);
    assert.equal(gain.value,0);
    assert.ok(tone.startTime > now);
    assert.deepEqual(events[0],[0,tone.startTime]);
    assert.ok(events[1][0] > 0 && events[1][1]-tone.startTime >= .010);
    assert.deepEqual(events.at(-1),[0,tone.endTime]);
    assert.equal(tone.frequency.value,high ? 920 : 570);
  }
});

test('every selectable vehicle has an attributable sound reference and a usable model-specific voice', () => {
  assert.deepEqual(Object.keys(soundLibrary).sort(), cars.map(c => c.id).sort());
  const revisions = new Set();
  for (const {id} of cars) {
    const bank = soundLibrary[id];
    assert.ok(bank.credit && bank.rpmNote && bank.referenceUrl.startsWith('https://') && bank.technicalSource.startsWith('https://'), id);
    if (engines[id].armoredFlight) {
      assert.ok(!motorProfiles[id] && !exhaustProfiles[id] && !bank.file);
      assert.ok(bank.extraLinks.some(link => link.url.endsWith('/armor-steps.json')));
      continue;
    }
    if (engines[id].rotorcraft) {
      assert.ok(!motorProfiles[id] && !exhaustProfiles[id]);
      assert.match(bank.referenceLabel, /实飞/);
      const take = bank.fieldTake;
      const wav = readFileSync(new URL('../dist/assets/audio/' + take.file, import.meta.url));
      assert.equal(createHash('sha256').update(wav).digest('hex').slice(0, 12), take.revision);
      assert.equal(wav.readUInt32LE(24), take.sampleRate);
      assert.ok(take.bladePassHz > 55 && take.bladePassHz < 64);
      assert.ok(bank.attribution && bank.licenseUrl && wav.readUInt32LE(40) > take.sampleRate * 2);
      continue;
    }
    if (engines[id].directDrive) {
      assert.ok(motorProfiles[id] && !bank.file, id);
      continue;
    }
    assert.ok(exhaustProfiles[id], id);
    const bytes = readFileSync(new URL('../dist/assets/audio/' + bank.file, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0, 12), bank.revision, id);
    assert.ok(!revisions.has(bank.revision), id);
    revisions.add(bank.revision);
    assert.equal(bytes.readUInt32LE(24), bank.sampleRate);
    const guard = bank.loopGuardFrames;
    assert.ok(guard >= 64, id);
    const samples = (start, end) => bytes.subarray(44 + start * 2, 44 + end * 2);
    let frames = 0;
    for (const band of bank.bands) {
      const start = band.firstFrame, end = start + band.frames;
      assert.equal(start, frames + guard, id);
      assert.deepEqual(samples(start - guard, start), samples(end - guard, end), id);
      assert.deepEqual(samples(end, end + guard), samples(start, start + guard), id);
      assert.ok(band.rpm > 0 && band.frames > bank.sampleRate * .08, id);
      frames = end + guard;
    }
    assert.equal(bytes.readUInt32LE(40), frames * 2, id);
    assert.ok(bank.bands.some(b => b.role === 'coast'), id);
    if (bank.bands.some(b => b.kind === 'recorded')) {
      assert.ok(bank.attribution && bank.licenseUrl, id);
    }
  }
});

test('the suit only emits a filtered electrical discharge, independent of airspeed', () => {
  const sources = [];
  const param = () => ({value:0,setTargetAtTime(value) { this.value = value; }});
  const node = () => ({connect(next) { this.next=next; return next; },disconnect() {},
    start() {},stop(t) { this.stopped=t; }});
  const sound = new MotorSound(true);
  sound.ctx = {
    currentTime:2,sampleRate:48000,
    createGain:() => ({...node(),gain:param()}),
    createBiquadFilter:() => ({...node(),frequency:param(),Q:param()}),
    createBufferSource() { const source = node(); sources.push(source); return source; },
    createOscillator() { assert.fail('no rumbling motor tone'); },
  };
  sound.master = node();
  sound.noise = {length:254400,sampleRate:48000};
  const engine = new Powertrain('iron-man'), flight = {landed:true,vy:0};
  const voice = sound.voice('iron-man',[],true);
  const update = () => {
    voice.update(engine,.8,0,1,0,flight);
    return [voice.ion,voice.corona,voice.arc].flatMap(b=>[b.filter.frequency.value,b.volume.gain.value]);
  };
  update();
  assert.equal(voice.output.gain.value,0);
  flight.landed = false;
  engine.load = engine.pedal = .32;
  const hover = update();
  assert.equal(voice.output.gain.value,.8);
  assert.equal(voice.highpass.type,'highpass');
  assert.ok(voice.highpass.frequency.value>600);
  assert.equal(voice.highpass.next,voice.output);
  assert.equal(voice.lowpass.next,voice.highpass);
  assert.equal(voice.ripple.volume.next,voice.flicker.gain);
  assert.ok([voice.ion,voice.corona,voice.arc].every(layer=>layer.filter.frequency.value>800));
  engine.speedKmh = engine.spec.gearSpeeds[0];
  assert.deepEqual(update(),hover);
  engine.load = engine.pedal = 1;
  const fast = update();
  assert.ok(fast[0]>hover[0] && fast[1]>hover[1]);
  flight.landed = true;
  update();
  assert.equal(voice.output.gain.value,0);
  voice.stop();
  assert.ok(sources.every(s=>s.stopped>sound.ctx.currentTime));
});

test('X2 cruise has a continuous blade clock and draws its texture from noise at every load', async () => {
  const sources = [], oscillators = [];
  const param = () => ({value:0,setTargetAtTime(value) { this.value = value; }});
  const node = () => ({connect(next) { return next; },start(time) { this.started=time; }});
  const sound = new MotorSound(true);
  sound.ctx = {
    currentTime:7,sampleRate:48000,createGain:() => ({...node(),gain:param()}),
    createBiquadFilter:() => ({...node(),frequency:param(),Q:param()}),
    createPeriodicWave:() => ({}),
    createOscillator() {
      const osc = {...node(),frequency:param(),detune:param(),setPeriodicWave() {}};
      oscillators.push(osc);
      return osc;
    },
    createBufferSource() {
      const buffer = node();
      sources.push(buffer);
      return buffer;
    },
  };
  sound.master = node();
  sound.noise = {length:254400,sampleRate:48000};
  const bank = sound.bank('xpeng-x2');
  assert.deepEqual(bank.buffers, []);
  assert.equal(await bank.ready, bank.buffers);
  const voice = sound.voice('xpeng-x2', bank.buffers, true);
  const engine = new Powertrain('xpeng-x2');
  for (const thrust of [0.54, 0.71, 0.34]) {
    for (let i = 0; i < 480; i++) engine.updateRotors(130 / 3.6, thrust, 1 / 60);
    voice.update(engine, 1);
    assert.ok(oscillators.length > 0 && oscillators.every(o =>
      o.frequency.value === engine.rpm * (2 / 60) && o.started === 7));
  }
  const narrow = voice.spread.map(band => band.filter.Q.value);
  const cruiseRpm = engine.rpm;
  for (let i = 0; i < engine.rotorSpeeds.length; i++) engine.rotorSpeeds[i] = cruiseRpm + (i % 2 ? 80 : -80);
  voice.update(engine, 1);
  assert.ok(voice.spread.every((band, i) => band.filter.Q.value < narrow[i]));
  assert.ok(oscillators.every(o => o.frequency.value === cruiseRpm * (2 / 60)));
  // The common centre remains constant, while each coaxial rotor follows
  // its own speed in both the climb and descent spectra.
  assert.equal(voice.rotors.length,8);
  let power = 0;
  for (const [i,rotor] of voice.rotors.entries()) {
    for (const {source} of rotor.tones) {
      const actualHz = source.frequency.value * 2**(source.detune.value/1200);
      assert.ok(Math.abs(actualHz-engine.rotorSpeeds[i]/30)<1e-6);
    }
    power += rotor.tones[0].volume.gain.value**2;
  }
  assert.ok(Math.abs(power-1)<1e-6);
  const aloft = voice.wake.volume.gain.value;
  voice.update(engine,1,0,1,0,{height:.5,vy:-5});
  assert.ok(voice.wake.volume.gain.value>aloft);
  voice.update(engine,1);
  assert.ok(sources.length > 0 && sources.every(source => source.buffer === sound.noise));
  // At the same rotor speed an unpowered disk still stirs air, but its
  // coherent in-flight blade pulses should no longer dominate the wind-down.
  engine.load = engine.pedal = .32;
  voice.update(engine,1);
  const driven = voice.descent.gain.value;
  const wake = voice.wake.volume.gain.value;
  engine.pedal = 0;
  voice.update(engine,1);
  assert.ok(voice.descent.gain.value > 0 && voice.descent.gain.value < .09 * driven);
  assert.equal(voice.wake.volume.gain.value,wake);
  assert.ok(oscillators.every(o => o.frequency.value === cruiseRpm * (2 / 60)));
  voice.update(new Powertrain('xpeng-x2'), 1);
  assert.equal(voice.output.gain.value, 0);
});

test('812 mid-to-high acceleration and engine braking use separate, closely spaced recorded anchors', () => {
  const bank = soundLibrary['812'];
  const coast = bank.bands.filter(b => b.role === 'coast');
  for (const rpm of [1500, 2400])
    assert.ok(coast.some(b => Math.abs(b.rpm - rpm) < 250), String(rpm));
  for (const coasting of [false, true]) {
    const bands = bank.bands.filter(b => (b.role === 'coast') === coasting);
    for (const rpm of [4500, 5500, 6500, 7500, 8500]) {
      const nearest = bands.reduce((a, b) =>
        Math.abs(Math.log(rpm / a.rpm)) < Math.abs(Math.log(rpm / b.rpm)) ? a : b);
      assert.equal(nearest.kind, 'recorded');
      assert.equal(nearest.take, 'olivier');
      assert.ok(Math.max(nearest.rpm / rpm, rpm / nearest.rpm) < 1.2, String(rpm));
      assert.ok(nearest.frames / bank.sampleRate >= .4, nearest.name);
    }
  }
});

function orderMagnitude(wav, bank, band, order) {
  const length = Math.round(bank.sampleRate * .26);
  let real = 0, imag = 0;
  for (let i = 0; i < length; i++) {
    const sample = wav.readInt16LE(44 + 2 * (band.firstFrame + i));
    const window = .5 - .5 * Math.cos(2 * Math.PI * i / (length - 1));
    const phase = 2 * Math.PI * order * band.rpm / 60 * i / bank.sampleRate;
    real += sample * window * Math.cos(phase);
    imag += sample * window * Math.sin(phase);
  }
  return Math.hypot(real, imag);
}

test('hub scooters have no gearbox or fixed carrier and stop emitting with the wheel', () => {
  const param = () => ({value:0,setTargetAtTime(value) { this.value = value; }});
  const node = () => ({connect(to) { return to; },start() {}});
  const sound = new MotorSound(true);
  sound.ctx = {currentTime:0,sampleRate:48000,createPeriodicWave:() => ({}),
    createGain:() => ({...node(),gain:param()}),createBufferSource:node,
    createBiquadFilter:() => ({...node(),frequency:param(),Q:param()}),
    createOscillator:() => ({...node(),frequency:param(),setPeriodicWave() {}})};
  sound.master = node();
  sound.noise = {length:254400,sampleRate:48000};
  for (const id of ['yadea','ninebot']) {
    const voice = sound.voice(id,[],true), engine = new Powertrain(id);
    assert.ok(!voice.mesh && !voice.carrier);
    engine.update(6,1,false,false,.1);
    voice.update(engine,1);
    assert.ok(voice.road.volume.gain.value > 0 && voice.rotor.volume.gain.value > 0);
    assert.ok(vehicleSourceGain(id) > 0 && vehicleSourceGain(id) < .075);
    engine.update(0,0,true,false,1/60);
    assert.ok(engine.rpm > 0);
    voice.update(engine,1);
    assert.equal(voice.road.volume.gain.value,0);
    assert.equal(voice.rotor.volume.gain.value,0);
  }
  assert.equal(vehicleSourceGain('su7'),1);
});

test('820RR keeps the stock idle harmonics and the measured loaded inline-triple firing order', () => {
  const bank = soundLibrary.zx820rr;
  const wav = readFileSync(new URL('../dist/assets/audio/'+bank.file,import.meta.url));
  const idle = bank.bands.find(b => b.name === 'idle');
  const idlePeak = orderMagnitude(wav,bank,idle,4.5);
  assert.ok(orderMagnitude(wav,bank,idle,.75) < .12*idlePeak);
  assert.ok(orderMagnitude(wav,bank,idle,3) > .3*idlePeak);
  const torque = bank.bands.find(b => b.rpm === 9198 && b.role !== 'coast');
  assert.ok(torque);
  const firing = orderMagnitude(wav,bank,torque,1.5);
  const secondDb = 20*Math.log10(orderMagnitude(wav,bank,torque,3)/firing);
  assert.ok(Math.abs(secondDb - (-9.3)) < 4);
  assert.ok(vehicleSourceGain('zx820rr') > .6 && vehicleSourceGain('zx820rr') < .85);
});

test('the measured Vitesse idle keeps its fourth crank order well below its eighth', () => {
  const bank = soundLibrary.veyron;
  const idle = bank.bands.find(b => b.name === 'idle');
  const wav = readFileSync(new URL('../dist/assets/audio/' + bank.file, import.meta.url));
  const magnitude = order => orderMagnitude(wav, bank, idle, order);
  assert.ok(magnitude(4) < magnitude(8) * .25);
});

test('a partial lift blends shared crank pulses in amplitude and independent exhaust texture in power', () => {
  const engine = new Powertrain('gt3');
  const param = () => ({value:0,setTargetAtTime(v) { this.value=v; }});
  const band = (running, rpm) => ({rpm,running,volume:{gain:param()},source:{playbackRate:param()}});
  const orders = {noisePower:[1]};
  const voice = Object.assign(Object.create(EngineVoice.prototype),{
    ctx:{currentTime:1},spec:engine.spec,profile:exhaustProfiles.gt3,lastTime:1,
    drive:[band(null,1000),band(orders,2000)],coast:[band(orders,2000)],
    filter:{frequency:param()},exhaust:{gain:param()},output:{gain:param()},
    texture:{power:0,add(spectrum,weight) { this.power+=spectrum[0]*weight; },update() {}},
  });
  for (const rpm of [1500,2000,3000]) for (const pedal of [0,.1,.19,.2275,.32,.5,1]) {
    Object.assign(engine,{rpm,load:pedal,pedal});
    voice.texture.power=0;
    voice.update(engine,1);
    const pcm = voice.drive[0].volume.gain.value;
    const synchronous = voice.drive[1].volume.gain.value + voice.coast[0].volume.gain.value;
    assert.ok(Math.abs(pcm**2+synchronous**2-1)<1e-9,`${rpm} rpm at pedal ${pedal}`);
    assert.ok(Math.abs(voice.texture.power-synchronous**2)<1e-9);
  }
});

test('812 and 992 low-speed overrun follows the crank without replaying a short recording or high-RPM hiss', () => {
  const measured=JSON.parse(readFileSync(new URL('../dist/assets/audio/steady-orders.json',import.meta.url)));
  for (const [id,targets] of [['812',[1450,2500]],['gt3',[2500]]]) {
    for (const rpm of targets) {
      const anchor=soundLibrary[id].bands.find(b=>b.role==='coast' && Math.abs(b.rpm-rpm)<230);
      const spectrum=measured[id].bands[anchor?.name];
      assert.ok(spectrum,id+' rolling lift near '+rpm+' rpm');
      const firing=spectrum.orders[engines[id].cylinders-1]; // one period spans 720 crank degrees
      assert.ok(firing>=Math.max(...spectrum.orders)-6,id);
      assert.ok(spectrum.noise.slice(4).every(db=>db < -28),id+' high-band exhaust turbulence');
      if (id==='gt3') assert.ok(spectrum.orders[11]>firing-12,'flat-six second firing harmonic');
    }
  }
});

test('the GT3 uses only synthesized loops and preserves its measured six-cylinder high-RPM harmonics', () => {
  const bank = soundLibrary.gt3;
  const wav = readFileSync(new URL('../dist/assets/audio/' + bank.file, import.meta.url));
  assert.ok(bank.bands.every(b => b.kind === 'synthesized'));
  // The sixth crank order recedes relative to the firing order as the engine climbs.
  for (const [rpm, sixthDb] of [[6740, -5.6], [7540, -11.2], [8490, -18.5]]) {
    const band = bank.bands.find(b => b.rpm === rpm && b.role !== 'coast');
    assert.ok(band && band.frames > bank.sampleRate, String(rpm));
    const magnitude = order => orderMagnitude(wav, bank, band, order);
    const firing = magnitude(3);
    assert.ok(firing > 3 * magnitude(1), String(rpm));
    assert.ok(Math.abs(20 * Math.log10(magnitude(6) / firing) - sixthDb) < 5, String(rpm));
  }
});

test('high-frequency exhaust texture does not pulse like a switch on each firing', () => {
  for (const id of ['gt3','sf90','chiron','zonda']) {
    const bank = soundLibrary[id], idle = bank.bands.find(b => b.name === 'idle');
    const wav = readFileSync(new URL('../dist/assets/audio/'+bank.file,import.meta.url));
    const energy = new Float64Array(16), counts = new Uint32Array(16);
    const cyclesPerSample = idle.rpm*engines[id].cylinders/(120*bank.sampleRate);
    const pcm = i => wav.readInt16LE(44+2*(idle.firstFrame+i));
    for (let i=3; i<idle.frames; i++) {
      const phase = Math.floor(16*((i*cyclesPerSample)%1));
      // A third difference rejects most of the low exhaust pressure pulse.
      const air = pcm(i)-3*pcm(i-1)+3*pcm(i-2)-pcm(i-3);
      energy[phase] += air*air;
      counts[phase]++;
    }
    const power = energy.map((sum,i) => sum/counts[i]);
    assert.ok(10*Math.log10(Math.max(...power)/Math.min(...power)) < 6, id);
  }
});

// Capture the targets scheduled by the actual race voice before Web Audio smoothing.
function inductionRig(id, hz = 60, detailed = false) {
  const param = () => ({value:0,setTargetAtTime(value, time, smoothing) {
    this.value = value;
    this.smoothing = smoothing;
  }});
  const node = () => ({connect(next) { return next; },start() {},stop() {},disconnect() {}});
  const ctx = {currentTime:0,createGain:() => ({...node(),gain:param()}),
    createBiquadFilter:() => ({...node(),Q:param(),frequency:param(),gain:param()}),
    createBufferSource:node};
  const engine = new Powertrain(id);
  const voice = new EngineVoice(ctx,node(),engine.spec,exhaustProfiles[id],[],
    {length:254400,sampleRate:48000},detailed);
  return {engine, voice, turbo:voice.turbo, run(frames, rpm, pedal) {
    engine.rpm = rpm;
    engine.load = engine.pedal = pedal;
    for (let i=0; i<frames; i++) {
      ctx.currentTime += 1/hz;
      voice.update(engine,1);
    }
  }};
}

test('each vehicle has the compressor count of its powertrain, including rival voices', () => {
  const forced = {jesko:2,sf90:2,f488:2,senna:2,p1:2,chiron:4,veyron:4};
  for (const {id} of cars) {
    const count = forced[id] ?? 0;
    assert.equal(engines[id].turboCount,count,id);
    assert.equal(Boolean(exhaustProfiles[id]?.induction),count > 0,id);
    if (!engines[id].directDrive) assert.equal(inductionRig(id).turbo?.units.length ?? 0,count,id);
  }
});

test('Chiron brings in its second pair progressively, while Vitesse keeps four active', () => {
  for (const id of ['chiron','veyron']) {
    const {turbo,run} = inductionRig(id);
    let lowPower = 0;
    for (const rpm of [3300,3600,3800,4000,4400]) {
      run(240,rpm,1);
      const gains = turbo.units.map(unit => unit.volume.gain.value);
      assert.ok(gains[0] > 0 && gains[1] > 0);
      if (id === 'chiron' && rpm <= 3600) assert.deepEqual(gains.slice(2),[0,0]);
      else if (id === 'chiron' && rpm === 3800) {
        assert.ok(Math.abs(turbo.gate-.5) < .001);
        assert.ok(gains[2] > 0 && gains[2] < gains[0]);
      } else assert.ok(Math.abs(gains[2]-gains[0]) < .001);
      const power = gains.reduce((sum,x) => sum+x*x,0);
      if (rpm === 3300) lowPower = power;
      if (rpm === 4400) assert.ok(Math.abs(power/lowPower-1) < .001,id);
    }
  }
});

test('relief follows stored pressure on a real lift, with a smoothed onset and no held-pedal shift vent', () => {
  for (const hz of [30,60,120]) {
    const {engine,turbo,run} = inductionRig('p1',hz);
    run(2*hz,6500,1);
    engine.shiftDirection=1;
    engine.shiftRemaining=engine.spec.shiftTime;
    run(1,6500,1);
    assert.equal(turbo.relief.volume.gain.value,0);
    engine.shiftRemaining=0;
    run(hz,6500,1);
    run(1,6500,0);
    const fullLift = turbo.relief.volume.gain.value;
    assert.ok(fullLift > .25 && turbo.relief.volume.gain.smoothing >= .01);
    run(hz,6500,0);
    assert.ok(turbo.relief.volume.gain.value < .001*fullLift);
    run(2*hz,6500,1);
    run(2*hz,6500,.23);
    run(1,6500,0);
    assert.ok(turbo.relief.volume.gain.value < .06*fullLift);
    engine.gear=0;
    run(3*hz,6500,1);
    assert.ok(Math.abs(turbo.pressure-.14) < .01);
    engine.freeRevEffort=1;
    run(2*hz,6500,1);
    assert.ok(Math.abs(turbo.pressure-.34) < .01);
  }
});

test('a short reapplication of power spins up Jesko faster than P1 at the same rpm', () => {
  const shaftAfter = id => {
    const {turbo,run} = inductionRig(id);
    run(60,6000,0);
    run(12,6000,1);
    return turbo.units[0].shaft;
  };
  assert.ok(shaftAfter('jesko') > shaftAfter('p1') + .25);
});

test('Jesko suppresses discrete exhaust reports through service braking and rail contact, then rearms on power', () => {
  const {voice,engine,run} = inductionRig('jesko',60,true);
  let reports = 0;
  voice.burst = () => reports++;
  run(60,6600,1);
  engine.update(45,0,true,false,1/60);
  run(15,6600,0);
  assert.equal(reports,0);
  engine.update(40,1,false,false,1/60);
  run(60,6600,1);
  engine.shiftDirection = 1;
  engine.shift++;
  voice.update(engine,1,0,1,0,null,true);
  run(10,6600,0);
  assert.equal(reports,0);
  run(60,6600,1);
  run(15,6600,0);
  assert.equal(reports,1);
});

test('488 exhaust only reports an abrupt lift while energy remains from heavy load', () => {
  const {voice,run} = inductionRig('f488',60,true);
  const strengths = [];
  voice.burst = (_start,_end,strength) => strengths.push(strength);
  run(120,6500,1);
  run(30,6500,0);
  assert.equal(strengths.length,1);
  assert.ok(strengths[0] > .01);
  run(120,6500,1);
  run(111,6500,.23);
  run(30,6500,0);
  assert.equal(strengths.length,2);
  assert.ok(strengths[1] < .001*strengths[0]); // Below the burst scheduler's minimum gain.
});

test('loaded V12 orders keep the LaFerrari microphones distinct and the Zonda trackside harmonics audible', () => {
  const spectra = JSON.parse(readFileSync(new URL('../dist/assets/audio/steady-orders.json',import.meta.url)));
  for (const band of soundLibrary.laferrari.bands.filter(b => b.exteriorOrdersDb)) {
    const {orders,exteriorOrders} = spectra.laferrari.bands[band.name];
    const measured = Object.entries(band.exteriorOrdersDb);
    const inside = measured.reduce((sum,[o]) => sum + 10**(orders[2*o-1]/10),0);
    const outside = measured.reduce((sum,[o]) => sum + 10**(exteriorOrders[2*o-1]/10),0);
    assert.ok(Math.abs(10*Math.log10(outside/inside)) < .6, band.name);
    for (const [o,level] of measured)
      assert.ok(Math.abs(exteriorOrders[2*o-1] - exteriorOrders[11] - level) <= 1, band.name);
  }
  const full = spectra.laferrari.bands['full-load'];
  assert.ok(full.exteriorOrders[23]-full.exteriorOrders[11] > full.orders[23]-full.orders[11]+6);
  for (const name of ['low','clutch-pull','mid']) {
    const band = soundLibrary.laferrari.bands.find(b => b.name === name);
    const {orders,exteriorOrders} = spectra.laferrari.bands[name];
    for (const [order, db] of Object.entries(band.cabinOrdersDb))
      assert.ok(Math.abs(orders[2*order-1] - orders[11] - db) <= 1, name);
    // Both banks stay audible as the outside microphone follows the pull.
    assert.ok(exteriorOrders[5] > -18 && exteriorOrders[11] > -32, name);
  }
  for (const name of ['upper','high','top']) {
    const {orders,exteriorOrders} = spectra.zonda.bands[name];
    assert.ok(exteriorOrders[29]-exteriorOrders[11] > -12, name); // Fifteenth order in the Monza acceleration.
    assert.ok(orders[20]-orders[11] > exteriorOrders[20]-exteriorOrders[11]+5, name); // Cabin order 10.5 at COTA.
    assert.ok(orders[33] < -42 && orders[37] < -42, name); // No leakage into orders 17 and 19.
  }
});

test('a hard stop releases a locked shift without successive downshift blips at rest', () => {
  for (const [id,spec] of Object.entries(engines)) {
    if (spec.directDrive) continue;
    for (const pedal of [0,1]) {
      const engine = new Powertrain(id);
      Object.assign(engine,{gear:spec.gearSpeeds.length, rpm:spec.redline, load:1,
        shiftDirection:1, shiftRemaining:spec.shiftTime, shiftLock:spec.shiftTime+.1});
      for (let i=0; i<150; i++) {
        const previous = engine.rpm;
        engine.update(0,pedal,false,false,1/60);
        assert.equal(engine.gear,1,id);
        assert.equal(engine.shift,0,id);
        assert.equal(engine.shiftDirection,0,id);
        assert.equal(engine.shiftRemaining,0,id);
        assert.ok(engine.rpm <= previous && engine.rpm >= spec.idle,id);
      }
      assert.ok(Math.abs(engine.rpm - (pedal ? engine.revResponse.bite : spec.idle)) < 1,id);
    }
  }
});

test('normal braking still rev-matches and the clutch opens below first-gear idle', () => {
  const engine = new Powertrain('jesko');
  const {idle,redline,gearSpeeds} = engine.spec;
  engine.gear = 3;
  engine.update(80/3.6,0,true,false,1/60);
  assert.equal(engine.gear,2);
  assert.equal(engine.shiftDirection,-1);
  assert.equal(engine.shift,1);
  engine.update(.9*gearSpeeds[0]*idle/redline/3.6,0,true,false,1/60);
  assert.equal(engine.gear,1);
  assert.equal(engine.shift,1);
  assert.equal(engine.shiftRemaining,0);
  engine.update(0,0,false,false,1/60,true);
  assert.equal(engine.gear,-1);
  engine.update(0,0,false,false,1/60,false,true);
  assert.equal(engine.gear,0);
});

test('a throttle opening briefly accents low exhaust orders, and a shift with the pedal held keeps the loaded take', () => {
  // Use the race voice at a fixed RPM to isolate pedal/shift behaviour from pitch.
  const param = () => ({ value: 0, setTargetAtTime(value) { this.value = value; } });
  const band = () => ({ rpm: 6000, source: { playbackRate: param() }, volume: { gain: param() } });
  for (const id of ['f488', '812', 'veyron']) {
    const engine = new Powertrain(id);
    const voice = Object.assign(Object.create(EngineVoice.prototype), {
      ctx: { currentTime: 1 }, spec: engine.spec, profile: exhaustProfiles[id], lastTime: 0,
      drive: [band()], coast: [band()], filter: { frequency: param() },
      body: { gain: param() }, exhaust: { gain: param() }, output: { gain: param() },
    });
    engine.rpm = 6000;
    engine.load = .55;
    voice.update(engine, 1);
    assert.equal(voice.coast[0].volume.gain.value, 0, id);
    const loadedGain = voice.exhaust.gain.value;
    engine.shiftDirection = 1;
    engine.shiftRemaining = engine.spec.shiftTime;
    voice.update(engine, 1);
    assert.equal(voice.coast[0].volume.gain.value, 0, id);
    assert.ok(voice.exhaust.gain.value < loadedGain, id);
    engine.shiftRemaining = 0;
    engine.load = 0;
    voice.update(engine, 1);
    assert.equal(voice.drive[0].volume.gain.value, 0, id);
    assert.ok(voice.coast[0].volume.gain.value > .5, id);
    // At the middle of an unloaded rev match, the recorded overrun still
    // carries most of the pressure. Returning to wide-open throttle would
    // pulse the high-frequency noise bed at every braking downshift.
    engine.shiftDirection = -1;
    engine.shiftRemaining = engine.spec.shiftTime/2;
    voice.update(engine,1);
    assert.ok(voice.coast[0].volume.gain.value > .8*(voice.profile.coastGain ?? 1), id);
    assert.ok(voice.drive[0].volume.gain.value < .55, id);
    engine.shiftRemaining = 0;
    engine.rpm = engine.spec.idle;
    voice.update(engine, 1);
    assert.equal(voice.coast[0].volume.gain.value, 0, id);
    assert.equal(voice.drive[0].volume.gain.value, 1, id);

    engine.rpm = 6000;
    engine.load = 1;
    voice.ctx.currentTime += 1 / 60;
    voice.update(engine, 1);
    const onsetBass = voice.body.gain.value;
    for (let frame = 0; frame < 90; frame++) {
      voice.ctx.currentTime += 1 / 60;
      voice.update(engine, 1);
    }
    assert.ok(onsetBass > voice.body.gain.value + 1, id);
    assert.ok(voice.body.gain.value > 0, id);
  }
});

test('turbo flow has no synthetic carrier and high-RPM voicing follows firing rate at the source', () => {
  const param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; } });
  const gain = () => ({ gain: param(), connect() {} });
  const ctx = {
    currentTime: 1, createGain: gain,
    createBiquadFilter: () => ({ ...gain(), frequency: param(), Q: param() }),
    createBufferSource: () => ({ connect() {}, start() {} }),
    createOscillator() { throw Error('Standalone tone in a non-hybrid combustion voice'); },
  };
  for (const id of ['jesko', '812', 'zonda', 'gt3', 'chiron']) {
    const engine = new Powertrain(id);
    const voice = new EngineVoice(ctx, gain(), engine.spec, exhaustProfiles[id], [], { duration: 1, length:48000,sampleRate:48000 }, true);
    // A coasting or neutral engine should not acquire high-RPM EQ just because the car is moving.
    engine.speedKmh = 240;
    voice.update(engine, 1);
    assert.equal(Math.abs(voice.upperOrders.gain.value), 0, id);
    engine.rpm = engine.spec.redline * .94;
    voice.update(engine, 1);
    const firingHz = engine.rpm * engine.spec.cylinders / 120;
    assert.ok(voice.upperOrders.frequency.value > firingHz, id);
    assert.ok(voice.upperOrders.gain.value <= -4, id);
    assert.equal(Boolean(voice.turbo), Boolean(engine.spec.turboCount), id);
  }
});

test('the same audition input exercises a real shift or continuous electric drive and brake regeneration', () => {
  for (const {id} of cars) {
    const engine = new Powertrain(id);
    let maxRpm = 0, maxLoad = 0, coasting = false, recovering = false;
    for (let i = 0; i <= auditionSeconds * 60; i++) {
      const t = i / 60, level = stepAudition(engine, t, 1 / 60);
      assert.ok(Number.isFinite(level) && level >= 0 && level <= 1, id);
      if (t > 4.7 && t < 5.3) coasting ||= engine.load < .1 && engine.speedKmh > 0;
      if (t > 5.8) recovering ||= engine.regen > .85;
      maxRpm = Math.max(maxRpm, engine.rpm);
      maxLoad = Math.max(maxLoad, engine.load);
      assert.ok(engine.rpm <= engine.spec.redline && engine.rpm >= engine.spec.idle, id);
    }
    if (engine.spec.armoredFlight) {
      assert.equal(maxRpm,0);
      assert.ok(maxLoad>.8 && engine.load<.02);
      assert.ok(engine.auditionFlight.stepCount>=5 && engine.auditionFlight.landed);
      assert.equal(engine.regen,0);
    } else if (engine.spec.rotorcraft) {
      assert.equal(engine.regen,0);
      assert.ok(maxRpm > engine.spec.redline*.85 && engine.rpm < maxRpm*.55);
    } else assert.ok(coasting && recovering && maxRpm > engine.spec.redline * .78, id);
    assert.ok(engine.spec.directDrive ? engine.shift === 0 : engine.shift >= 2, id);
    assert.equal(engine.speedKmh, 0);
  }
});

test('steady high-RPM anchors run on one crank clock across gears and carry vehicle-specific texture', () => {
  const orders = JSON.parse(readFileSync(new URL('../dist/assets/audio/steady-orders.json',import.meta.url)));
  const param = () => ({value:0,setTargetAtTime(value) { this.value = value; }});
  const node = () => ({connect(to) { return to; },start() {},disconnect() {}});
  const ctx = {
    currentTime:4,sampleRate:48000,createGain:() => ({...node(),gain:param()}),
    createBiquadFilter:() => ({...node(),frequency:param(),Q:param(),gain:param()}),
    createBufferSource:() => ({...node(),playbackRate:param()}),
    createOscillator:() => ({...node(),frequency:param(),setPeriodicWave() {},start(t) { this.started=t; }}),
    createConstantSource:() => ({...node(),offset:param()}),
  };
  for (const {id} of cars.filter(c => !engines[c.id].directDrive)) {
    const info = soundLibrary[id], data = orders[id], engine = new Powertrain(id);
    const speed = .9*engine.spec.gearSpeeds.at(-1)/3.6;
    for (let i=0;i<480;i++) engine.update(speed,1,false,false,1/60);
    const bands = info.bands.map(b => {
      const s = data.bands[b.name];
      if (!s) return {...b,start:0,end:1};
      assert.equal(s.noise.length,7,id);
      assert.ok(s.orders.some(db => db > -35),id);
      return {...b,running:{wave:{},exteriorWave:s.exteriorOrders && {},noisePower:s.noise.map(db => 10**(db/10))}};
    });
    const bothMics = id === 'laferrari' || id === 'zonda';
    const voice = new EngineVoice(ctx,node(),engine.spec,exhaustProfiles[id],bands,{duration:5.3,length:254400,sampleRate:48000},bothMics,false);
    voice.update(engine,1);
    assert.equal(voice.crank.offset.value,engine.rpm/120,id);
    for (const anchor of voice.drive.filter(b => b.volume.gain.value > 0)) {
      assert.ok(anchor.running,id);
      assert.equal(anchor.source.started,ctx.currentTime,id);
    }
    assert.equal(voice.texture.bands.length,7,id);
    if (bothMics) {
      if (id === 'laferrari') {
        const lower = voice.drive.find(b => b.rpm === 1250);
        engine.rpm = lower.rpm;
        engine.gear = 1;
        engine.load = engine.pedal = 1;
        voice.update(engine,1);
        assert.equal(lower.volume.gain.value,0);
        assert.equal(voice.loadedBand.volume.gain.value,1);
        assert.equal(voice.crank.offset.value,lower.rpm/120);
        // Free-revving and low-load creeping still use their own recording.
        engine.gear = 0;
        voice.update(engine,1);
        assert.equal(lower.volume.gain.value,1);
        engine.gear = 1;
        engine.load = engine.pedal = .08;
        voice.update(engine,1);
        assert.ok(lower.volume.gain.value > .5);
        assert.equal(voice.loadedBand.volume.gain.value,0);
        engine.load = engine.pedal = 1;
      }
      engine.rpm = voice.drive.at(-1).rpm;
      voice.update(engine,1);
      const top = voice.drive.at(-1);
      assert.ok(top.cabinTone && top.volume.gain.value > .99);
      assert.equal(top.cabinTone.source.started, top.source.started);
      for (const seal of [.35, 1, 0]) {
        voice.update(engine,1,0,1,seal);
        assert.ok(Math.abs(top.cabinTone.volume.gain.value - seal) < 1e-6);
        assert.ok(Math.abs(top.volume.gain.value - (1-seal)) < 1e-6);
      }
    }
  }
});

test('neutral pickup, lift and high-speed clutch opening follow the selected engine across frame rates', () => {
  for (const {id} of cars.filter(c => !engines[c.id].directDrive)) {
    const results = [];
    for (const hz of [30, 60, 120]) {
      const e = new Powertrain(id);
      const advance = (pedal, frames) => {
        for (let i = 0; i < frames; i++) e.update(0,pedal,false,false,1/hz,false,true);
      };
      advance(1, hz / 6);
      const pickup = e.rpm;
      assert.ok(e.freeRevEffort > .2 && pickup > e.spec.idle, id);
      advance(1, 2 * hz);
      assert.ok(e.freeRevEffort < .01 && e.rpm >= .992 * e.neutralLimit, id);
      const limit = e.rpm;
      advance(0, hz / 2);
      assert.equal(e.freeRevEffort, 0);
      const release = (e.rpm-e.spec.idle)/(limit-e.spec.idle);
      results.push([pickup,release]);
    }
    for (const [pickup,release] of results) {
      assert.ok(Math.abs(pickup-results[0][0]) < 1e-6, id);
      assert.ok(Math.abs(release-results[0][1]) < 1e-8, id);
    }
  }
  const jesko = new Powertrain('jesko');
  jesko.rpm = 1050;
  jesko.update(0,1,false,false,.213,false,true);
  assert.ok(Math.abs(jesko.rpm-7800) < 12);
  jesko.rpm = 8450;
  jesko.update(40,1,false,false,1/60,false,true);
  assert.ok(jesko.rpm < 8450 && jesko.rpm > 7800);
});

test('road speed and true over-rev produce separate limiter states, with frame-independent neutral cuts', () => {
  for (const {id,top} of cars.filter(c => !engines[c.id].directDrive)) {
    const engine = new Powertrain(id);
    for (let i=0;i<600;i++) engine.update(top/3.6,1,false,false,1/60);
    const [gear,rpm] = [engine.gear,engine.rpm];
    for (let i=0;i<300;i++) {
      engine.update(top/3.6,1,false,false,1/60);
      assert.equal(engine.fuelCut,0,id);
      assert.equal(engine.gear,gear,id);
      assert.equal(engine.rpm,rpm,id);
    }
    const limit = engine.spec.gearSpeeds.at(-1);
    for (let i=0;i<200;i++) engine.update(1.0175*limit/3.6,1,false,false,1/60);
    assert.ok(Math.abs(engine.fuelCut-.5) < 1e-6,id);
  }
  const run = hz => {
    const engine = new Powertrain('chiron');
    let cut = 0;
    for (let i=0;i<8*hz;i++) {
      engine.update(0,1,false,false,1/hz,false,true);
      cut += engine.fuelCut/hz;
    }
    return [engine.rpm,cut];
  };
  const [rpm,cut] = run(24), fine = run(120);
  assert.ok(cut > 0 && Math.abs(cut-fine[1])<1e-6 && Math.abs(rpm-fine[0])<1e-5);
});

test('continuous exhaust and wind noise cannot replay when either PCM region wraps', () => {
  const sources = [], gains = [];
  const node = () => ({connect(to) { this.dest=to; },disconnect() {}});
  const ctx = {currentTime:11,
    createGain() { const g={...node(),gain:{value:0}}; gains.push(g); return g; },
    createBufferSource() {
      const s={...node(),start(t,offset) { this.offset=offset; },stop(t) { this.end=t; }};
      sources.push(s); return s;
    }};
  const sampleRate=48000, n=127200, output=node();
  const voice=continuousNoise(ctx,{length:n*2,sampleRate},output);
  const [a,b]=sources, [product,depth]=gains;
  assert.equal(a.dest,product);
  assert.equal(b.dest,depth);
  assert.equal(depth.dest,product.gain);
  assert.equal(product.dest,output);
  assert.equal(product.gain.value,0);
  assert.ok(a.loopEnd <= b.loopStart);
  const periods = sources.map(s => Math.round((s.loopEnd-s.loopStart)*sampleRate));
  assert.deepEqual(periods,[n,n-1]);
  assert.ok(n*(n-1)/sampleRate > 3*86400);
  voice.stop(13);
  assert.ok(sources.every(s => s.end===13));
});

test('garage schedules the entire pull even when the model blocks the next video frame', async t => {
  const saved = [globalThis.requestAnimationFrame,globalThis.cancelAnimationFrame];
  let callback;
  t.after(() => {
    for (const [i,key] of ['requestAnimationFrame','cancelAnimationFrame'].entries()) {
      if (saved[i]) globalThis[key] = saved[i];
      else delete globalThis[key];
    }
  });
  globalThis.requestAnimationFrame = fn => { callback=fn; return 1; };
  globalThis.cancelAnimationFrame = () => {};
  const sound = new MotorSound(true), events = [];
  sound.ctx = {currentTime:1};
  sound.unlock = () => sound.ctx;
  sound.ready = Promise.resolve(true);
  sound.bank = () => ({ready:Promise.resolve([])});
  sound.voice = () => ({
    renderAt(time,engine,level) { events.push({time,gear:engine.gear,rpm:engine.rpm,level}); },
    stop(){},
  });
  let reason;
  await sound.audition('gt3',value=>{reason=value;});
  assert.equal(events[0].level,0);
  assert.equal(events.at(-1).level,0);
  assert.equal(events.at(-1).time-events[0].time,auditionSeconds);
  assert.ok(events.some(e=>e.gear===2 && e.level>.8));
  assert.ok(events.some(e=>e.rpm>8000 && e.level>.8));
  sound.ctx.currentTime += 12;
  callback();
  assert.equal(reason,'finished');
  assert.equal(sound.preview,null);
});
