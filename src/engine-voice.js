import { continuousNoise } from './continuous-noise.js';
import { ExhaustPulses } from './exhaust-pulses.js';
import { ExhaustTexture } from './steady-engine.js';

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
function smoothstep(low, high, value) {
  const x = clamp((value - low) / (high - low), 0, 1);
  return x * x * (3 - 2 * x);
}

// Ramp destinations instead of restarting samples or jumping phase when torque changes.
const previousTarget = new WeakMap();
export function target(param, value, now, smoothing = 0.028) {
  if (previousTarget.get(param) === value) return;
  previousTarget.set(param, value);
  param.setTargetAtTime(value, now, smoothing);
}

export function gain(ctx, output, level = 0) {
  const node = ctx.createGain();
  node.gain.value = level;
  node.connect(output);
  return node;
}

export function noiseBuffer(ctx) {
  const result = ctx.createBuffer(
    1,
    2 * Math.round(ctx.sampleRate * 2.65),
    ctx.sampleRate,
  );
  const data = result.getChannelData(0);
  let seed = 18371;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    data[i] = seed / 2147483648 - 1;
  }
  return result;
}

export function airLayer(ctx, output, noise, frequency, resonance = 0.8) {
  const volume = gain(ctx, output);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = resonance;
  filter.connect(volume);
  const source = continuousNoise(ctx,noise,filter,() => {
    filter.disconnect();
    volume.disconnect();
  });
  return { source, volume, filter };
}

// Each compressor has its own broadband flow. Total acoustic power is shared
// across the open branches; adding rotors does not multiply pitch or volume.
class TurboInduction {
  constructor(ctx, destination, noise, count, profile) {
    this.profile = profile;
    this.primaryCount = profile.secondPairRpm ? count / 2 : count;
    this.bus = ctx.createBiquadFilter();
    this.bus.type = 'lowpass';
    this.bus.Q.value = -4;
    this.bus.frequency.value = profile.flowHz * 1.95;
    this.bus.connect(destination);
    this.units = Array.from({length:count}, (_, i) => ({
      ...airLayer(ctx,this.bus,noise,profile.flowHz,.86),
      // Duct paths colour broadband flow slightly differently at the microphone.
      colour: 1 + .18 * ((i % 2 ? 1 : -1) * (1 - Math.floor(i/2) * .52)),
      shaft: 0,
    }));
    this.relief = airLayer(ctx,this.bus,noise,profile.flowHz,.83);
    this.pressure = 0;
    this.gate = 0;
    this.started = false;
  }

  update(engine, shift, dt, t, doppler, cabin) {
    const p = this.profile, rpm = engine.rpm, pedal = engine.pedal;
    const follow = (value, demand, seconds) => this.started
      ? value + (demand-value)*-Math.expm1(-dt/seconds) : demand;
    const open = p.secondPairRpm ? smoothstep(p.secondPairRpm-200,p.secondPairRpm+200,rpm) : 0;
    this.gate = follow(this.gate,open,.12);
    const flowing = this.primaryCount + this.gate * (this.units.length-this.primaryCount);
    const flow = smoothstep(p.flowRpm[0],p.flowRpm[1],rpm);
    const exhaustFlow = engine.gear === 0 ? .14 + .20 * engine.freeRevEffort : 1;
    const drive = flow * Math.sqrt(engine.load) * exhaustFlow *
      (1 - (engine.shiftDirection > 0 ? shift * (1-p.shiftHold) : 0));
    let delivery = 0;
    for (const [i, unit] of this.units.entries()) {
      const inlet = i < this.primaryCount ? 1 : this.gate;
      const demand = drive * inlet;
      unit.shaft = follow(unit.shaft,demand,demand > unit.shaft ? p.rise : p.coast);
      delivery += unit.shaft * inlet / flowing;
      // The first two Chiron compressors carry more flow per unit before
      // the valves open to the second pair. Both pairs then share the load.
      const perUnit = p.secondPairRpm ? 1 + .19*(1-this.gate) : 1;
      const hz = p.flowHz * (.28 + .50*unit.shaft + .22*rpm/engine.spec.redline) * perUnit;
      target(unit.filter.frequency,hz*unit.colour*doppler,t,.037);
      target(unit.volume.gain,p.flowGain * unit.shaft * Math.sqrt(inlet/flowing) *
        (.21 + .79*engine.load),t,.025);
    }

    // A closing throttle unloads the pressurized intake. Shaft inertia and
    // pressure decay on different clocks. A held-pedal shift has no blow-off.
    const outlet = delivery * pedal;
    this.pressure = follow(this.pressure,outlet,outlet > this.pressure ? .055 : p.release);
    const excess = Math.max(0,this.pressure-outlet) * (1-pedal);
    target(this.relief.volume.gain,p.reliefGain * excess**1.5,t,.017);
    target(this.relief.filter.frequency,(p.reliefHz ?? p.flowHz)*(.52+.80*this.pressure)*doppler,t,.032);
    target(this.bus.frequency,p.flowHz*1.95*doppler*(.71**cabin),t,.045);
    this.started = true;
  }

  stop(end) {
    for (const unit of this.units) unit.source.stop(end);
    this.relief.source.stop(end);
  }
}

function tonalLayer(ctx, destination) {
  const volume = gain(ctx, destination);
  const tone = ctx.createOscillator();
  tone.type = 'sine';
  tone.connect(volume);
  tone.start();
  tone.onended = () => {
    tone.disconnect();
    volume.disconnect();
  };
  return { tone, volume };
}

// Allocate acoustic power across RPM and pedal position. Measured orders
// share one crank phase even across the drive/overrun boundary.
function distributeBandPower(bands, rpm, share, loadedBand = null, pull = 0) {
  if (!bands.length) return 0;
  let low = 0;
  while (low + 1 < bands.length && bands[low + 1].rpm <= rpm) low++;
  const high = Math.min(low + 1, bands.length - 1);
  const fraction = low === high ? 0 : clamp(Math.log(rpm / bands[low].rpm) /
    Math.log(bands[high].rpm / bands[low].rpm), 0, 1);
  let lockedPower = 0;
  for (let i = 0; i < bands.length; i++) {
    const band = bands[i];
    const rpmWeight = i === low ? Math.cos(fraction*Math.PI/2)**2
      : i === high ? Math.sin(fraction*Math.PI/2)**2 : 0;
    // Under torque, use the drive-away take below its recorded speed. Its
    // orders still follow the actual crank. Idle and creeping retain their PCM.
    band.mixPower = share * (rpmWeight * (1 - pull) + (band === loadedBand ? pull : 0));
    if (band.running) lockedPower += band.mixPower;
  }
  return lockedPower;
}

// Live frames may arrive before the last sweep finishes. Resume from its
// interpolated RPM, using the same endpoints for the crank and idle PCM.
function pitchSweep(previous, rpm, t, dt) {
  if (previous?.to === rpm) return {...previous, unchanged:true};
  let from = previous?.to ?? rpm;
  const active = previous && previous.from !== from && t < previous.end;
  if (active) {
    const progress = (t - previous.start) / (previous.end - previous.start);
    from = previous.from + (from - previous.from) * progress;
  }
  return {from, to:rpm, start:t, end:t + clamp(dt,.008,.045), active};
}

function setPitch(param, rpm, reference, t, sweep) {
  const rate = rpm / reference;
  if (!sweep || !param.linearRampToValueAtTime) return target(param,rate,t,.017);
  if (sweep.unchanged) return;
  // The garage preview knows its timestamps ahead of playback.
  if (sweep.scheduled) return param.linearRampToValueAtTime(rate,t);
  if (sweep.active) param.cancelScheduledValues(t);
  param.setValueAtTime(sweep.from / reference,t);
  if (sweep.from !== rpm) param.linearRampToValueAtTime(rate,sweep.end);
}

function mixBands(bands, level, orderScale, rpm, sweep, t, texture, cabinSeal) {
  for (const band of bands) {
    // Independent PCM and turbulence add in power. Split the total amplitude
    // of the synchronous crank orders in proportion to their assigned power
    // so a half-open throttle cannot briefly double a shared exhaust pulse.
    const weight = band.running ? band.mixPower * orderScale : Math.sqrt(band.mixPower);
    // Both microphones' orders share a crank phase. Interpolate amplitude so
    // a camera move never doubles the firing order or retriggers a sample.
    const cabin = band.cabinTone ? cabinSeal : 0;
    target(band.volume.gain, level * weight * (1 - cabin), t, .025);
    if (band.cabinTone) target(band.cabinTone.volume.gain, level * weight * cabin, t, .025);
    if (band.running) {
      if (band.mixPower) texture.add(band.running.noisePower,level**2*band.mixPower);
    } else setPitch(band.source.playbackRate,rpm,band.rpm,t,sweep);
  }
}

export class EngineVoice {
  constructor(ctx, destination, spec, profile, samples, noise, detailed, stereo = true) {
    this.ctx = ctx;
    this.spec = spec;
    this.profile = profile;
    this.noise = noise;
    this.shiftSerial = null;
    this.lastTime = ctx.currentTime;
    this.pan = stereo ? ctx.createStereoPanner?.() : null;
    this.pan?.connect(destination);
    const spatialOutput = this.pan ?? destination;
    if (profile.bodyHz) {
      // Shape the whole car, including the parallel intake and turbo paths.
      this.treble = ctx.createBiquadFilter();
      this.treble.type = 'highshelf';
      this.treble.frequency.value = profile.trebleHz ?? 1550;
      this.treble.gain.value = profile.trebleDb ?? -5.8;
      this.treble.connect(spatialOutput);
      this.upperOrders = ctx.createBiquadFilter();
      this.upperOrders.type = 'highshelf';
      this.upperOrders.frequency.value = 1050;
      this.upperOrders.connect(this.treble);
      this.body = ctx.createBiquadFilter();
      this.body.type = 'lowshelf';
      this.body.frequency.value = profile.bodyHz;
      this.body.gain.value = 1.4;
      this.body.connect(this.upperOrders);
    }
    this.output = gain(ctx, this.body ?? spatialOutput);
    this.exhaust = gain(ctx, this.output);
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.Q.value = .68;
    // Stationary pipe modes colour the moving engine orders. Keep the
    // intake and turbo out of this branch so they retain their own tone.
    if (profile.pipe) {
      this.pipeMode = ctx.createBiquadFilter();
      this.pipeMode.type = 'peaking';
      this.pipeMode.frequency.value = profile.pipe.mode[0];
      this.pipeMode.Q.value = 1.55;
      this.filter.connect(this.pipeMode);
      this.pipeMode.connect(this.exhaust);
    } else this.filter.connect(this.exhaust);
    // Both paths hear actual cylinder pulses. The intake resonance colours those
    // pulses under load without substituting broadband noise for the engine.
    this.manifold = gain(ctx, this.filter, 1);
    const running = samples.find(band => band.running)?.running;
    if (running) {
      this.crank = ctx.createConstantSource();
      this.crank.offset.value = spec.idle/120;
      this.crank.start();
      this.texture = new ExhaustTexture(ctx,this.manifold,noise);
    }
    // Schedule the added pressure wave and all measured orders together,
    // even when Web Audio renders a quantum while we build the graph.
    const addPulses = detailed && running?.phases && profile.pulse;
    const ignition = ctx.currentTime + (addPulses ? .012 : 0);
    if (addPulses) {
      this.pulses = new ExhaustPulses(ctx,this.manifold,noise,this.crank,ignition,
        running.phases,spec.cylinders,profile);
    }
    const recording = this.pulses?.recording ?? this.manifold;
    this.loops = samples.map(({rpm, buffer, role, loadedFloor, start, end, running}) => {
      if (running) {
        const startTone = wave => {
          const source = ctx.createOscillator(), volume = gain(ctx,recording);
          source.setPeriodicWave(wave);
          source.frequency.value = 0;
          this.crank.connect(source.frequency);
          source.connect(volume);
          source.start(ignition);
          return {source,volume};
        };
        const tone = startTone(running.exteriorWave ?? running.wave);
        const cabinTone = running.exteriorWave && detailed ? startTone(running.wave) : null;
        return {rpm,role,...tone,cabinTone,running,loadedFloor};
      }
      const source = ctx.createBufferSource();
      this.pulses?.detune.connect(source.detune);
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = start;
      source.loopEnd = end;
      const volume = gain(ctx, recording);
      source.connect(volume);
      source.start(0, start + (detailed ? 0 : Math.random() * (end - start)));
      return { rpm, role, source, volume };
    });
    this.drive = this.loops.filter(s => s.role !== 'coast').sort((a,b) => a.rpm - b.rpm);
    this.loadedBand = this.drive.find(band => band.loadedFloor);
    this.coast = this.loops.filter(s => s.role === 'coast').sort((a,b) => a.rpm - b.rpm);
    if (spec.turboCount) this.turbo = new TurboInduction(ctx,this.output,noise,spec.turboCount,profile.induction);
    if (detailed) {
      this.intake = ctx.createBiquadFilter();
      this.intake.type = 'bandpass';
      this.intake.Q.value = 1.25;
      this.intakeGain = gain(ctx, this.output);
      this.manifold.connect(this.intake);
      this.intake.connect(this.intakeGain);
      if (spec.electric) this.inverter = tonalLayer(ctx, this.output);
    }
  }

  burst(frequency, endHz, strength, duration, resonance, t) {
    if (strength < .003) return;
    const ctx = this.ctx;
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    const envelope = gain(ctx, this.output);
    source.buffer = this.noise;
    filter.type = 'bandpass';
    filter.Q.value = resonance;
    filter.frequency.setValueAtTime(frequency, t);
    filter.frequency.exponentialRampToValueAtTime(endHz, t + duration);
    source.connect(filter);
    filter.connect(envelope);
    envelope.gain.setValueAtTime(.0001, t);
    // A short pressure front excites the pipe before the turbulent tail.
    // Keep the attack rounded and vary the noise offset on each event.
    if (!this.front) {
      this.front = ctx.createBuffer(1, Math.ceil(ctx.sampleRate*.0016), ctx.sampleRate);
      const samples = this.front.getChannelData(0);
      for (let i=0; i<samples.length; i++)
        samples[i] = Math.sin(Math.PI*i/(samples.length-1))**2;
    }
    const front = ctx.createBufferSource();
    front.buffer = this.front;
    front.connect(filter);
    front.start(t + .001);
    front.onended = () => front.disconnect();
    envelope.gain.linearRampToValueAtTime(strength, t + .0015);
    envelope.gain.exponentialRampToValueAtTime(strength*.25, t + duration*.42);
    envelope.gain.exponentialRampToValueAtTime(.0001, t + duration);
    source.start(t, Math.random() * (this.noise.duration - duration));
    source.stop(t + duration + .002);
    source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); };
  }

  update(engine, level, pan = 0, doppler = 1, cabinSeal = 0, flight, contact = false) {
    this.renderAt(this.ctx.currentTime,engine,level,pan,doppler,cabinSeal,contact,true);
  }

  // Schedule pressure recovery on the manifold, so both intake and exhaust
  // hear the same firing events. Never restart a loop or mute it abruptly.
  freeRevLimiter(t, engine) {
    const gain = this.manifold.gain;
    const period = engine.refirePeriod;
    if (engine.gear !== 0 || !(period >= .035 && period <= .1)) {
      if (this.nextRefire != null) {
        gain.cancelScheduledValues(t);
        gain.setTargetAtTime(1,t,.012);
        this.nextRefire = null;
      }
      return false;
    }
    if (this.nextRefire == null) {
      this.nextRefire = t;
      gain.setTargetAtTime(.61,t,.009);
    }
    // Cover at least one 24 Hz frame. Ignore the same predicted event
    // arriving again a render quantum earlier or later.
    for (let at = t + Math.max(0,engine.refireIn); at < t+.075; at += period) {
      if (at < this.nextRefire) continue;
      gain.setTargetAtTime(1.19,at,.0035);
      gain.setTargetAtTime(.61,at+.29*period,.008);
      this.nextRefire = at+.5*period;
    }
    return true;
  }

  renderAt(t, engine, level, pan = 0, doppler = 1, cabinSeal = 0, contact = false, live = false) {
    const spec = this.spec, p = this.profile;
    const dt = clamp(t - this.lastTime, 0, .15);
    this.lastTime = t;
    const rpm = engine.rpm, load = engine.load;
    const rev = clamp((rpm - spec.idle) / (spec.redline - spec.idle), 0, 1);
    if (this.upperOrders) {
      // A four-stroke's firing frequency is RPM * cylinders / 120. Keep its
      // fundamental below the shelf as the engine climbs. The trim is source
      // EQ calibrated against the loop mix, independently of propagation.
      const firingHz = rpm * spec.cylinders / 120;
      target(this.upperOrders.frequency, Math.max(1000, 1.55 * firingHz), t, .045);
      target(this.upperOrders.gain, -(p.upperTrimDb ?? 6) * smoothstep(.4, .85, rev), t, .045);
    }
    const change = clamp(engine.shiftRemaining / spec.shiftTime, 0, 1);
    // A short shift (20 ms on the Zonda) can fit inside one video frame.
    // Integrate the rev-match envelope over the frame so we still hear the
    // middle of the blip. Do not prolong a torque interruption on slow frames.
    const span = dt / spec.shiftTime;
    const cut = engine.shiftDirection > 0 ? 1 - p.cut * change / Math.max(1,span) : 1;
    let blip = 0;
    if (!contact && engine.shiftDirection < 0 && change > 0) {
      const end = Math.max(0,change-span);
      blip = .38 * (span > .001
        ? (Math.cos(Math.PI*end)-Math.cos(Math.PI*change))/(Math.PI*span)
        : Math.sin(change*Math.PI));
    }
    const pedal = Math.max(load, blip);
    const neutral = engine.gear === 0;
    // With the clutch open, accelerating the crank needs much more cylinder
    // pressure than sustaining revs. Keep the pressure and the pitch independent.
    const charge = neutral ? .31 + .69 * engine.freeRevEffort : 1;
    const throttle = pedal * cut * charge;
    this.turbo?.update(engine,change,dt,t,doppler,cabinSeal);
    const cylinderLoad = this.turbo ? throttle*(.80+.20*this.turbo.pressure) : throttle;
    // Rev matching spins up an unloaded engine. Keep the overrun recording
    // present through the blip instead of switching to full-load turbulence.
    // A torque cut with the pedal held keeps the loaded take at reduced level.
    const coast = this.coast.length
      ? (1 - smoothstep(.035, .42, load)) * (1 - .65*blip) * smoothstep(0, .17, rev)
      : 0;
    const heardRpm = rpm*doppler;
    if (this.pulses) this.sweep = live ? pitchSweep(this.sweep,heardRpm,t,dt) : {scheduled:true};
    if (this.crank) setPitch(this.crank.offset,heardRpm,120,t,this.sweep);
    const pull = this.loadedBand && rpm < this.loadedBand.rpm && engine.gear > 0
      ? smoothstep(.18, .76, load) * smoothstep(.15, .7, engine.pedal) : 0;
    const drivePower = distributeBandPower(this.drive,rpm,1-coast,this.loadedBand,pull);
    const coastPower = distributeBandPower(this.coast,rpm,coast);
    const lockedPower = drivePower + coastPower;
    const orderScale = lockedPower > 0 ? 1/Math.sqrt(lockedPower) : 0;
    mixBands(this.drive,1,orderScale,heardRpm,this.sweep,t,this.texture,cabinSeal);
    mixBands(this.coast,p.coastGain ?? 1,orderScale,heardRpm,this.sweep,t,this.texture,cabinSeal);
    this.texture?.update(t,target);
    // The road-speed governor and a settled high gear do not chop the exhaust.
    // When the drivetrain actually requests more than redline, the soft
    // limiter progressively reduces combustion energy with the excess demand.
    const timedCut = this.pulses && this.freeRevLimiter(t,engine);
    const limiter = timedCut ? 1 : 1 - (neutral ? .22 : .37) * (engine.fuelCut ?? 0);
    // The street 820RR has an electronic exhaust valve. Its opening curve
    // is modelled: an unloaded blip and a loaded pull need different timbres.
    const valve = p.valveRpm
      ? .14 * cylinderLoad + smoothstep(...p.valveRpm, rpm) * (.16 + .70 * cylinderLoad)
      : clamp(.15 * rev + cylinderLoad * (.36 + .61 * rev), 0, 1);
    const cutoff = p.cutoff[0] + valve * (p.cutoff[1] - p.cutoff[0]);
    target(this.filter.frequency, cutoff * .59 ** cabinSeal, t, .041);
    let exhaustLevel = .46 + .23 * rev + .38 * cylinderLoad;
    // Briefly accent existing firing pulses as the throttle opens. Gradually
    // return to the normal on-road mix once the clutch has caught.
    const launch = engine.gear === 1 ? 1 - smoothstep(10, 55, engine.speedKmh) : 0;
    const response = engine.revResponse;
    const accent = 1 + (response.bark - 1) * (neutral ? 1 : launch);
    const settled = this.settledThrottle ?? throttle;
    const attack = Math.max(0, throttle - settled) * accent;
    const responseTime = throttle > settled ? (neutral ? .13 + .23 * response.sweep : .30) : .065;
    this.settledThrottle = settled + (throttle - settled) * -Math.expm1(-dt / responseTime);
    if (this.pipeMode) {
      const {ramp,mode,decay} = p.pipe;
      const opening = smoothstep(ramp[0],ramp[1],rpm);
      const flow = cylinderLoad*(.45 + .55*opening) + .23*attack + .26*coast;
      target(this.pipeMode.gain,mode[1]*flow*(1-.36*cabinSeal),t,coast > 0 ? decay : .034);
      this.pulses?.update(t,target,rpm*doppler/120,rev,cylinderLoad,attack,coast,cabinSeal,opening);
      // At equal RPM an unloaded engine pumps less gas. Allow the pressure
      // to decay through this car's pipe on lift. Retain the short rev-match
      // in the loaded branch without firing a one-shot during braking.
      const idle = 1-smoothstep(0,.18,rev);
      const closed = .56 + .23*idle + .08*rev;
      const demand = closed + (1-closed)*Math.sqrt(pedal);
      const previous = this.delivery ?? demand;
      const tau = demand < previous ? decay : .024;
      this.delivery = previous + (demand-previous)*-Math.expm1(-dt/tau);
      exhaustLevel *= this.delivery;
    }
    if (this.body) {
      // Let the higher firing orders come forward as the engine winds out.
      const bass = this.pulses ? 2.8 - 2.5*rev**2 : 2.8;
      target(this.body.gain, 1.4 + bass * throttle + 3.6 * attack, t, .020);
      exhaustLevel *= .77 + .24 * throttle + (this.pulses ? .30 : .45) * attack;
    } else {
      exhaustLevel *= 1 + .19 * attack;
    }
    target(this.exhaust.gain, exhaustLevel * cut * limiter *
      (.83 ** cabinSeal), t, neutral ? .026 : .012);
    target(this.output.gain, level, t, .029);
    if (this.pan) target(this.pan.pan, pan, t, .05);
    if (!this.intake) return;
    // Track the selected intake order with the crank so that its resonance
    // follows the existing engine harmonics through an upshift.
    const intakeHz = p.intakeOrder ? rpm / 60 * p.intakeOrder : p.intakeHz * (.53 + .95 * rev);
    target(this.intake.frequency, intakeHz * doppler, t, .036);
    target(this.intakeGain.gain, p.intakeGain * (.055 + cylinderLoad * (.38 + .72 * rev)) *
      (1 + (p.intakeAttack ?? 0)*attack) * ((p.cabinIntake ?? 1.5) ** cabinSeal) * cut, t, .027);

    if (this.inverter) {
      // Front axle motors follow road speed through a gear change. The HY-KERS
      // and P1 motor are coupled to the combustion drivetrain.
      const motion = p.axleMotor ? engine.speedKmh / 310 : rpm / spec.redline;
      target(this.inverter.tone.frequency, (72 + motion * 1540) * doppler, t, .034);
      const motorLevel = spec.electric * Math.min(1, engine.speedKmh / 15);
      target(this.inverter.volume.gain, motorLevel *
        (.018 * load * (1 - .93 * rev) + .016 * engine.regen), t, .055);
    }
    const shifted = this.shiftSerial !== null && this.shiftSerial !== engine.shift;
    // Service brakes cut torque and a rail contact can force a gear change.
    // Neither is a request to play a lift-off or loaded-upshift one-shot.
    const allowReport = !engine.braking && !contact;
    if (allowReport && shifted && engine.shiftDirection > 0 && engine.pedal > .3 && load > .39 && p.report > 0) {
      // SF90 XX raises combustion pressure during a loaded mid/high-RPM
      // upshift. Its brief exhaust accent is independent of throttle relief.
      const hot = p.hotShift ? smoothstep(.48,.85,rev)*load : 0;
      this.burst(145+.018*rpm+220*hot,81+100*hot,
        (.05+.35*p.report)*load*rev*(1+.25*hot),.064+.024*hot,.85,t + .22 * engine.shiftRemaining);
    }
    if (neutral || !allowReport) this.lastLoaded = null;
    else if (load > .55 && engine.pedal > .48) this.lastLoaded = t;
    if (this.lastLoaded != null && load < .22 && engine.pedal < .15) {
      // Residual exhaust energy dissipates while the driver feathers the pedal.
      const residual = Math.exp(-(t-this.lastLoaded)/.25);
      this.lastLoaded = null;
      if (rev > .22 && p.pipe) {
        const {chamber,mode,decay} = p.pipe;
        const onset = (280 + rev*650)*.6 + Math.min(mode[0],1250)*.4;
        this.burst(onset,chamber[0],p.report * rev * .4 * residual,.05 + .62*decay,.82,t);
      }
    }
    this.shiftSerial = engine.shift;
  }

  stop() {
    if (this.closed) return;
    this.closed = true;
    const now = this.ctx.currentTime, end = now + .075;
    if (this.lastTime > now) this.output.gain.cancelScheduledValues(now);
    // A cancelled preview already had a final target of zero. Always
    // schedule a fresh fade here, including any pending shift reports.
    this.output.gain.setTargetAtTime(0, now, .008);
    for (const band of this.loops) {
      for (const tone of band.cabinTone ? [band,band.cabinTone] : [band]) {
        tone.source.onended = () => { tone.source.disconnect(); tone.volume.disconnect(); };
        tone.source.stop(end);
      }
    }
    this.pulses?.stop(end);
    this.texture?.stop(end);
    if (this.crank) {
      this.crank.onended = () => this.crank.disconnect();
      this.crank.stop(end);
    }
    this.turbo?.stop(end);
    this.inverter?.tone.stop(end);
    setTimeout(() => {
      for (const node of [this.manifold, this.exhaust, this.filter, this.pipeMode, this.intake, this.intakeGain, this.output, this.body, this.upperOrders, this.treble, this.pan, this.turbo?.bus])
        node?.disconnect();
    }, 160);
  }
}
