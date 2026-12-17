import test from 'node:test';
import assert from 'node:assert/strict';
import { EngineVoice } from '../src/engine-voice.js';
import { Powertrain } from '../src/powertrain.js';
import { exhaustProfiles } from '../src/sound-profiles.js';
import { measuredBand } from '../src/steady-engine.js';
import library from '../dist/assets/audio/library.json' with { type: 'json' };
import orders from '../dist/assets/audio/steady-orders.json' with { type: 'json' };

function rig(id, detailed = true, sampleRate = 48000) {
  const param = () => ({setTargetAtTime(value, time, smoothing) {
    this.value = value;
    this.smoothing = smoothing;
  }});
  const node = () => ({
    connect(to) { to.input = this; return to; },
    start(time) { this.started = time; },
    stop(time) { this.stopped = time; },
    disconnect() {},
  });
  const ctx = {
    currentTime:1, sampleRate,
    createGain:() => ({...node(),gain:param()}),
    createBiquadFilter:() => ({...node(),frequency:param(),Q:param(),gain:param()}),
    createBufferSource:() => ({...node(),playbackRate:param(),detune:param()}),
    createOscillator:() => ({...node(),frequency:param(),setPeriodicWave(wave) { this.wave = wave; }}),
    createPeriodicWave:(re,im,options) => ({re,im,...options}),
    createConstantSource:() => ({...node(),offset:param()}),
  };
  const engine = new Powertrain(id), data = orders[id];
  const samples = library[id].bands.map(b => {
    const s = data.bands[b.name];
    return {...b, start:0, end:1, running:s && measuredBand(ctx,data.phases,s)};
  });
  const noise = {duration:5.3, length:5.3*sampleRate, sampleRate};
  const voice = new EngineVoice(ctx,node(),engine.spec,exhaustProfiles[id],samples,noise,detailed,false);
  return {voice, engine, ctx};
}

test('player exhaust is locked to each bank and cannot cancel a measured order', () => {
  for (const id of Object.keys(exhaustProfiles)) {
    assert.equal(rig(id,false).voice.pulses,undefined,id);
    const {voice,engine} = rig(id);
    if (id === 'zx820rr') {
      assert.equal(voice.pulses,undefined);
      continue;
    }
    const {low,high,detune} = voice.pulses;
    assert.equal(low.source.started,high.source.started,id);
    assert.notDeepEqual(low.source.wave.re,high.source.wave.re,id);
    for (const {source} of [low,high]) {
      const bank = engine.spec.cylinders/2;
      const {re,im,disableNormalization} = source.wave;
      assert.ok(disableNormalization && Math.hypot(re[bank],im[bank])>0,id);
      assert.equal(source.frequency.input,voice.crank);
      let power = 0;
      for (let i=0; i<re.length; i++) {
        if (i%bank || !i) assert.equal(Math.hypot(re[i],im[i]),0,id);
        power += (re[i]**2+im[i]**2)/2;
      }
      assert.ok(Math.abs(power-1)<1e-6,id);
      for (const band of voice.loops) {
        if (!band.running) {
          assert.equal(band.source.detune.input,detune);
          continue;
        }
        for (const tone of band.cabinTone ? [band,band.cabinTone] : [band]) {
          assert.equal(tone.source.started,source.started,id);
          assert.equal(tone.source.frequency.input,voice.crank);
          const wave = tone.source.wave;
          for (let i=bank; i<Math.min(re.length,wave.re.length); i+=bank)
            assert.ok(Math.abs(re[i]*wave.re[i]+im[i]*wave.im[i])<1e-7,id);
        }
      }
    }
    voice.stop();
    assert.equal(low.source.stopped,voice.crank.stopped);
    assert.equal(high.source.stopped,voice.crank.stopped);
  }
});

test('an early frame redirects the crank and idle sample at the same instantaneous RPM', () => {
  const {voice,engine,ctx} = rig('f488');
  const idle = voice.drive.find(b => !b.running);
  const record = (param,scale) => {
    const events = [];
    param.setValueAtTime = (v,t) => events.push(['set',Math.round(v*scale),t]);
    param.linearRampToValueAtTime = (v,t) => events.push(['ramp',Math.round(v*scale),t]);
    param.cancelScheduledValues = t => events.push(['cancel',t]);
    return events;
  };
  const crank = record(voice.crank.offset,120), sample = record(idle.source.playbackRate,idle.rpm);
  const step = (time,rpm) => {
    ctx.currentTime = time;
    engine.rpm = rpm;
    voice.update(engine,1,0,1.1);
  };
  step(1,2000);
  step(1.04,4000);
  step(1.06,2800);
  step(1.07,2800);
  assert.deepEqual(crank,sample);
  assert.deepEqual(crank.slice(-3),[['cancel',1.06],['set',3300,1.06],['ramp',3080,1.08]]);
});

test('the opening crossfade changes tone at constant pitch without adding two full waves', () => {
  const {voice,engine,ctx} = rig('senna');
  const {low,high} = voice.pulses;
  const step = (rpm,load) => {
    ctx.currentTime += .04;
    Object.assign(engine,{rpm,load,pedal:load});
    voice.update(engine,1);
    assert.equal(voice.crank.offset.value,rpm/120);
    assert.equal(low.level.gain.value + high.level.gain.value,1);
    return high.level.gain.value;
  };
  assert.equal(step(engine.spec.idle,0),0);
  const full = step(7800,1);
  assert.ok(full > .9);
  assert.ok(step(7800,.3) < full);
});

test('the baked orders preserve different V8 overtone balances and a stable pitch on lift', () => {
  const db = (car,band,order) => orders[car].bands[band].orders[2*order-1];
  for (const band of ['low','mid','high','top']) {
    assert.ok(db('f488',band,4) > db('f488',band,2));
    assert.ok(db('f488',band,4) > db('f488',band,8));
  }
  assert.ok(db('senna','high',8) > db('senna','high',4));
  assert.ok(db('p1','high',3) > db('p1','high',8) + 6);
  for (const [car,band,order] of [['senna','overrun1',4],['senna','overrun2',4],
    ['revuelto','overrun',6],['812','coasthigh',6],['zonda','lift-low',6],['chiron','lift-low',8]]) {
    assert.equal(db(car,band,order),Math.max(...orders[car].bands[band].orders),car);
  }
});

test('throttle, shift, cabin and trailing throttle change pressure without changing pitch', () => {
  for (const rate of [44100,48000]) {
    const {voice,engine,ctx} = rig('gt3',true,rate);
    const {pressure,scatter,detune} = voice.pulses;
    const step = (seal = 0) => {
      ctx.currentTime += 1/60;
      voice.update(engine,1,0,1,seal);
      assert.equal(voice.crank.offset.value,engine.rpm/120);
      assert.ok(Math.abs(2**(detune.gain.value/1200)-1-scatter.gain.value*120/engine.rpm)<1e-9);
      return pressure.gain.value;
    };
    Object.assign(engine,{rpm:8100,load:1,pedal:1});
    const pull = step();
    assert.ok(step(1)<pull);
    Object.assign(engine,{shiftDirection:1,shiftRemaining:engine.spec.shiftTime});
    const cut = step(), cutTime = pressure.gain.smoothing;
    assert.ok(cut<pull*.65);
    Object.assign(engine,{shiftRemaining:0,load:0,pedal:0,braking:true});
    const coast = step();
    assert.ok(coast>0 && coast<pull && pressure.gain.smoothing>cutTime);
    const highScatter = detune.gain.value;
    engine.rpm = engine.spec.idle;
    assert.ok(step()<coast && detune.gain.value>highScatter);
  }
});

test('outlet airflow follows the crank, opens under load and eases off on overrun', () => {
  for (const [id,profile] of Object.entries(exhaustProfiles)) {
    if (id === 'zx820rr') continue;
    const {ctx,engine,voice} = rig(id);
    const {gate,jets,level} = voice.pulses.flow;
    const {ramp,mode,edge,decay} = profile.pipe;
    assert.ok(engine.spec.idle < ramp[0] && ramp[0] < ramp[1] && ramp[1] < engine.spec.redline,id);
    assert.equal(voice.pipeMode.frequency.value,mode[0]);
    assert.equal(gate.started,voice.pulses.high.source.started);
    assert.equal(gate.frequency.input,voice.crank);
    assert.equal(jets.gain.input,gate);
    // The envelope has unit RMS and cannot reverse the flow at a trough.
    const dc = jets.gain.value, h = gate.wave.re;
    let sum = 0;
    for (let i=0; i<256; i++) {
      const angle = 2*Math.PI*i/256;
      let sample = dc;
      for (let k=1; k<h.length; k++) sample += h[k]*Math.cos(k*angle);
      assert.ok(sample >= -1e-6,id);
      sum += sample**2;
    }
    assert.ok(Math.abs(sum/256-1) < 1e-6,id);
    const run = (rpm,load,seal=0) => {
      ctx.currentTime += .05;
      Object.assign(engine,{rpm,pedal:load,load});
      voice.update(engine,1,0,1,seal);
      return level.gain.value;
    };
    const low = run(ramp[0],1), high = run(ramp[1],1);
    assert.ok(low > 0 && low < .25*high && high <= edge[1],id);
    assert.ok(run(ramp[1],1,1) < high,id);
    engine.braking = true;
    assert.ok(run(ramp[1],0) < .25*high,id);
    assert.equal(level.gain.smoothing,decay,id);
    assert.equal(run(engine.spec.idle,0),0,id);
    voice.stop();
    assert.equal(gate.stopped,voice.crank.stopped);
  }
});

test('cancelling an armed audition fades immediately even with a cached final zero', () => {
  const {voice,engine,ctx} = rig('gt3');
  const output = voice.output.gain, events = [];
  output.cancelScheduledValues = time => events.push(['cancel',time]);
  output.setTargetAtTime = (v,time) => events.push(['target',v,time]);
  voice.renderAt(1.1,engine,.9);
  voice.renderAt(8.7,engine,0);
  ctx.currentTime = 2;
  voice.stop();
  assert.deepEqual(events.slice(-2),[['cancel',2],['target',0,2]]);
});
