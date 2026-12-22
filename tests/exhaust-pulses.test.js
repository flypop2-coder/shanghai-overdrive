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

test('lower chamber uses the existing gas pulses and pressure fades on lift at fixed RPM', () => {
  for (const id of Object.keys(exhaustProfiles)) {
    const profile = exhaustProfiles[id].pipe;
    if (!profile) continue;
    const {voice,engine,ctx} = rig(id);
    const {jets,chamber,body,lowpass} = voice.pulses.flow;
    assert.equal(chamber.input.input,jets,id);
    assert.equal(chamber.input.frequency.value,profile.chamber[0]);
    assert.ok(lowpass.frequency.value < profile.edge[0]);
    assert.equal(body.gain.value,0);
    const run = load => {
      Object.assign(engine,{rpm:.8*engine.spec.redline,load,pedal:load,braking:load===0});
      for (let i=0; i<75; i++) {
        ctx.currentTime+=1/60;
        voice.update(engine,1);
      }
      return {pressure:body.gain.value,volume:voice.exhaust.gain.value};
    };
    const pull = run(1), cruise = run(.31), coast = run(0);
    assert.ok(pull.pressure > coast.pressure && coast.pressure>0,id);
    assert.ok(pull.volume > cruise.volume && cruise.volume > coast.volume,id);
    assert.ok(coast.volume < .45*pull.volume,id);
    assert.equal(body.gain.smoothing,profile.decay);
  }
});

test('neutral refires stay aligned to the simulated cut cycle and release on pedal up', () => {
  for (const id of ['jesko','f488','veyron']) {
    let reference;
    for (const fps of [24,60,120]) {
      const {voice,engine,ctx} = rig(id);
      const events = [], gain = voice.manifold.gain;
      gain.setTargetAtTime = (v,t,tau) => events.push({v,t,tau});
      gain.cancelScheduledValues = t => {
        while (events.length && events.at(-1).t>=t) events.pop();
      };
      for (let i=1;i<=fps*2;i++) {
        ctx.currentTime=1+i/fps;
        engine.update(0,1,false,false,1/fps,false,true);
        voice.update(engine,1);
      }
      assert.ok(engine.refirePeriod > 0);
      const period = engine.refirePeriod;
      ctx.currentTime += 1/fps;
      engine.update(0,0,false,false,1/fps,false,true);
      voice.update(engine,1);
      assert.equal(engine.refirePeriod,0);
      assert.equal(events.at(-1).v,1);
      assert.equal(events.at(-1).t,ctx.currentTime);
      const times = events.filter(e=>e.v>1).map(e=>e.t);
      assert.ok(times.length>12,id);
      for (let i=1;i<times.length;i++) assert.ok(Math.abs(times[i]-times[i-1]-period)<1e-6,id);
      reference ??= times;
      for (let i=0; i<Math.min(times.length,reference.length); i++)
        assert.ok(Math.abs(times[i]-reference[i])<1e-6,id);
    }
  }
});

test('a downshift shorter than one frame has an audible rev match but a collision does not', () => {
  function run(contact) {
    const {voice,engine,ctx} = rig('zonda');
    Object.assign(engine,{rpm:6500,braking:true,shiftRemaining:engine.spec.shiftTime,shiftDirection:-1});
    ctx.currentTime+=1/24;
    voice.update(engine,1,0,1,0,null,contact);
    return voice.exhaust.gain.value;
  }
  assert.ok(run(false)>run(true)*1.15);
});

test('synthetic idle orders keep the Vitesse firing line and GT3 third harmonic', () => {
  const w = orders.veyron.bands.idle.orders, flat = orders.gt3.bands.idle.orders;
  assert.ok(w[15] > w[16] && w[15]-w[7] >= 12);
  assert.ok(flat[17]>flat[11] && flat[17]-flat[5] < 8);
});

test('LaFerrari keeps its two microphones and a continuous V12 firing line through the pull', () => {
  const {voice} = rig('laferrari');
  const db = (wave, order) => 20*Math.log10(Math.hypot(wave.re[order*2],wave.im[order*2]));
  for (const band of library.laferrari.bands.filter(b => b.exteriorOrdersDb)) {
    const source = orders.laferrari.bands[band.name];
    const {running} = voice.drive.find(b => b.rpm === band.rpm);
    for (const [wave,raw] of [[running.exteriorWave,source.exteriorOrders],[running.wave,source.orders]]) {
      const total = raw.reduce((sum,p) => sum + (p <= -90 ? 0 : 10**(p/10)),0);
      const output = wave.re.reduce((sum,x,i) => sum+x*x+wave.im[i]**2,0);
      assert.ok(Math.abs(10*Math.log10(output/total)) < .6,band.name);
      assert.ok(db(wave,6) >= db(wave,3)-.01,band.name);
      assert.ok(db(wave,3) > db(wave,6)-10,band.name);
    }
    assert.ok(db(running.exteriorWave,6) > db(running.exteriorWave,3)+2,band.name);
  }
  const {wave,exteriorWave} = voice.drive.at(-1).running;
  assert.ok(db(exteriorWave,12)-db(exteriorWave,6) > db(wave,12)-db(wave,6)+4);
});

test('Revuelto keeps the upper half-order harmonics distinct from the LaFerrari octave', () => {
  const {voice} = rig('revuelto');
  const running = voice.drive.at(-1).running;
  const level = o => Math.hypot(running.wave.re[2*o],running.wave.im[2*o]);
  const main = level(6);
  assert.ok(level(1.5) < .34 * main);
  for (const order of [4.5,7.5,10.5]) {
    assert.ok(level(order) > .3*main && level(order) < .6*main);
    assert.ok(level(order) > level(12));
  }
  assert.ok(level(9) < level(7.5));
});

test('V12 idle pressure blends with recorded idle and the blend clears under load', () => {
  for (const id of ['revuelto','laferrari']) {
    const {voice,engine,ctx} = rig(id);
    const {pressure,recording} = voice.pulses;
    assert.ok(!voice.drive[0].running);
    Object.assign(engine,{rpm:engine.spec.idle,pedal:0,load:0});
    voice.update(engine,1);
    assert.ok(pressure.gain.value > .12);
    assert.ok(recording.gain.value > .5 && recording.gain.value < .75);
    ctx.currentTime+=1/60;
    Object.assign(engine,{rpm:engine.spec.redline,pedal:1,load:1,gear:3});
    voice.update(engine,1);
    assert.ok(Math.abs(recording.gain.value-.82)<1e-6);
  }
});
