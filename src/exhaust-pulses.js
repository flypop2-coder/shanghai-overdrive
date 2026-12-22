import { continuousNoise } from './continuous-noise.js';

const waves = new WeakMap();

// One wave covers both turns of the crank. The two exhaust banks contribute
// at half the firing frequency as well as its multiples. Put the added
// pressure in quadrature with the measured orders so they cannot null out
// when crossing from one recording to the next.
function pressureWave(ctx, phases, cylinders, weights) {
  let cache = waves.get(ctx);
  if (!cache) waves.set(ctx, cache = new WeakMap());
  if (cache.has(weights)) return cache.get(weights);
  const bank = cylinders / 2;
  const harmonics = [...weights];
  for (let k = 5; k <= 14; k++) {
    const edge = weights[k % 2 ? 2 : 3];
    harmonics.push(edge * (4/k)**1.8);
  }
  const re = new Float32Array(bank * harmonics.length + 1), im = new Float32Array(re.length);
  const scale = Math.SQRT2 / Math.hypot(...harmonics);
  harmonics.forEach((amplitude, i) => {
    const order = (i + 1) * bank;
    const phi = (phases[order - 1] ?? 0) * Math.PI / 127;
    re[order] = -scale * amplitude * Math.sin(phi);
    im[order] = -scale * amplitude * Math.cos(phi);
  });
  const wave = ctx.createPeriodicWave(re, im, {disableNormalization:true});
  cache.set(weights, wave);
  return wave;
}

// Normalise a bandpassed white control signal to unit RMS. The noise source
// has variance 1/3. For a constant-peak biquad, mean squared gain is
// alpha / (1 + alpha). This keeps the modulation depth stable at 44.1/48 kHz.
function fluctuations(ctx, source, hz, q) {
  const filter = ctx.createBiquadFilter(), scale = ctx.createGain();
  filter.type = 'bandpass';
  filter.frequency.value = hz;
  filter.Q.value = q;
  const alpha = Math.sin(2*Math.PI*hz/ctx.sampleRate)/(2*q);
  scale.gain.value = Math.sqrt(3*(1+alpha)/alpha);
  source.connect(filter).connect(scale);
  return scale;
}

// Two exhaust banks reach the outlet with unequal strength. A positive
// envelope (1 + .25 cos x)(1 + .85 cos 2x) gives two smooth puffs per
// bank cycle. Modulate air, never mix this control oscillator into the sound.
function exhaustFlow(ctx, crank, ignition, cylinders, air, pipe, output) {
  const [hz] = pipe.edge;
  const bank = cylinders / 2;
  const coefficients = [1, .35625, .85, .10625];
  const rms = Math.sqrt((1 + Math.hypot(...coefficients)**2)/2);
  const re = new Float32Array((coefficients.length-1)*bank + 1);
  for (let i=1; i<coefficients.length; i++) re[i*bank] = coefficients[i]/rms;
  const gate = ctx.createOscillator();
  gate.setPeriodicWave(ctx.createPeriodicWave(re,new Float32Array(re.length),{disableNormalization:true}));
  gate.frequency.value = 0;
  crank.connect(gate.frequency);
  const jets = ctx.createGain();
  jets.gain.value = 1/rms;
  gate.connect(jets.gain);
  air.connect(jets);
  // Let the same uneven gas pulses excite the lower exhaust chamber.
  // A broad resonance adds body without a second pitched oscillator.
  const [center] = pipe.chamber;
  const chamber = fluctuations(ctx,jets,center,1.45);
  const body = ctx.createGain(), lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = center*2.2;
  lowpass.Q.value = -3.01;
  body.gain.value = 0;
  chamber.connect(lowpass).connect(body).connect(output);
  const turbulence = fluctuations(ctx,jets,hz,.92);
  const level = ctx.createGain();
  level.gain.value = 0;
  // Roll off only the turbulent jet above its pipe band. Preserve the
  // recorded high harmonics, even in a high-RPM throttle transient.
  const rolloff = ctx.createBiquadFilter();
  rolloff.type = 'lowpass';
  rolloff.frequency.value = Math.min(5700,1.85*hz);
  rolloff.Q.value = -3.01;
  turbulence.connect(rolloff).connect(level).connect(output);
  gate.start(ignition);
  return {gate,jets,chamber,lowpass,body,turbulence,rolloff,level};
}

export class ExhaustPulses {
  constructor(ctx, output, noise, crank, ignition, phases, cylinders, profile) {
    const {pulse, lowPulse, pipe} = profile;
    this.pipe = pipe;
    this.recording = ctx.createGain();
    this.recording.connect(output);
    this.pressure = ctx.createGain();
    this.pressure.gain.value = 0;
    this.pressure.connect(output);
    // Both spectra start on the same crank angle. Crossfade their amplitudes
    // without resetting the phase or doubling a shared harmonic.
    const cycles = ctx.createGain();
    const start = (weights, initial) => {
      const source = ctx.createOscillator(), level = ctx.createGain();
      source.frequency.value = 0;
      source.setPeriodicWave(pressureWave(ctx,phases,cylinders,weights));
      crank.connect(source.frequency);
      level.gain.value = initial;
      source.connect(level).connect(cycles);
      source.start(ignition);
      return {source,level};
    };
    this.low = start(lowPulse,1);
    this.high = start(pulse,0);

    // Slow crank-speed scatter and faster cycle-to-cycle pressure variation
    // run on the audio clock. Neither pattern repeats at the PCM loop seam.
    const random = ctx.createGain();
    this.flow = exhaustFlow(ctx,crank,ignition,cylinders,random,pipe,output);
    const slow = fluctuations(ctx,random,8,.8);
    const fast = fluctuations(ctx,random,56,.75);
    this.scatter = ctx.createGain();
    this.scatter.gain.value = 0;
    slow.connect(this.scatter).connect(crank.offset);
    // The idle loops use playback rate. Give those sources the same slow
    // pitch wander, in cents, while the crank takes its deviation in Hz.
    this.detune = ctx.createGain();
    this.detune.gain.value = 0;
    slow.connect(this.detune);
    this.roughness = ctx.createGain();
    this.roughness.gain.value = 0;
    fast.connect(this.roughness).connect(this.recording.gain);
    const pulseVariation = ctx.createGain();
    pulseVariation.gain.value = .33;
    fast.connect(pulseVariation).connect(cycles.gain);
    cycles.connect(this.pressure);
    this.noise = continuousNoise(ctx,noise,random,() => {
      for (const node of [random,slow,fast,this.scatter,this.detune,this.roughness,pulseVariation,cycles,
        this.recording,this.pressure,this.high.source,this.high.level,this.low.source,this.low.level,
        ...Object.values(this.flow)]) node.disconnect();
    });
  }

  update(now, target, crankHz, rev, load, attack, coast, seal, opening) {
    const effort = load * (.72 + .28*rev);
    // Ease out of a loaded pull as the throttle closes. Shifts keep their
    // short cut, and a rolling engine brake retains a quieter pulse train.
    const idle = Math.max(0,1-rev/.21)**2 * (1-load);
    // The outlet opens under hard acceleration before boost has fully built.
    const bright = opening*(.32 + .68*load*(1.45-.45*load));
    target(this.low.level.gain,1-bright,now,.028);
    target(this.high.level.gain,bright,now,.028);
    // Balance the recorded idle against phase-locked bank pulses. A strong
    // firing line in a cold-start loop can mask the alternating banks at
    // warm idle. Leave the moving engine and overrun mix alone.
    const idleMix = this.pipe.idleMix;
    const pressure = .022 + .025*rev + .096*effort + .055*attack + .044*coast
      + (idleMix?.pulse ?? .058)*idle;
    target(this.pressure.gain, pressure * .74**seal, now, .022 + this.pipe.decay*coast);
    target(this.recording.gain, 1 - .18*effort - .06*coast - (idleMix?.trim ?? .22)*idle, now, .024);
    target(this.roughness.gain, .073 + .041*effort + .061*coast + .093*idle, now, .045);
    // Increase speed scatter in the crossover into the open pipe. At
    // steady high speed the crank settles but the outlet still breathes.
    const spread = .0028 + .006*(1-rev)**3 + .0018*coast
      + .006*opening*(1-opening)*effort;
    target(this.scatter.gain, crankHz*spread, now, .035);
    target(this.detune.gain, 1200*Math.log2(1+spread), now, .035);
    // Strong gas flow on the throttle, followed by a softer, short tail.
    // Use the same torque cut as the recordings. Never retrigger on a shift.
    const energy = load*(.13 + .87*opening) + .18*attack + .12*coast*rev;
    target(this.flow.level.gain, this.pipe.edge[1]*energy*.72**seal, now, coast > 0 ? this.pipe.decay : .024);
    const body = .41*idle + load*(1.14-.26*rev) + .64*attack + .39*coast;
    target(this.flow.body.gain, this.pipe.chamber[1]*body*.84**seal, now,
      coast > 0 ? this.pipe.decay : .028);
  }

  stop(end) {
    this.high.source.stop(end);
    this.low.source.stop(end);
    this.flow.gate.stop(end);
    this.noise.stop(end);
  }
}
