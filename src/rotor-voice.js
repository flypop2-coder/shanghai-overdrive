import { x2SpinDirections } from './fleet.js';
import { airLayer, gain, target } from './engine-voice.js';

// Blade-pass orders in dB. The Dubai airborne and descent measurements cover
// the bass; the isolated Guangzhou take resolves orders 3, 4, 6, 7 and 8.
const airborne = [
  0, -1.6, -4.8, -3.1, -8.9, -2.5, -2, -7.9, -10.5, -4.6, -11.5, -13,
  -13, -9.4, -13.5, -12.3, -14.8, -19.9, -17.9, -23, -21.5, -21.6, -19.2, -18.9,
];
const descending = [
  -2.8, 0, -2.7, -3.5, -3.4, -3.1, -5.7, -7.2, -8.1, -8.3, -10.7, -12.5,
  -12.3, -13, -11.1, -11.1, -11.7, -10.9, -12.7, -14.3, -14.2, -14.2, -14.3, -15.5,
];
const clamp01 = value => Math.max(0, Math.min(1, value));

function bladeWave(ctx, spectrum, offset) {
  const real = new Float32Array(spectrum.length + 1), imag = new Float32Array(real.length);
  const amplitudes = spectrum.map(db => 10 ** (db / 20));
  const norm = 1 / Math.hypot(...amplitudes);
  for (let i = 0; i < amplitudes.length; i++) {
    const order = i + 1;
    const phase = Math.PI * i * order / amplitudes.length + order * offset;
    real[order] = amplitudes[i] * norm * Math.sin(phase);
    imag[order] = amplitudes[i] * norm * Math.cos(phase);
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: true });
}

export class RotorVoice {
  constructor(ctx, destination, noise) {
    this.ctx = ctx;
    this.output = gain(ctx, destination);
    this.lift = gain(ctx, this.output);
    this.descent = gain(ctx, this.output);
    // Four coaxial pairs. Share the two spectra between arms but stagger
    // the upper and lower blade passes. Lift and descent stay in phase on
    // each individual propeller while it spins up, manoeuvres and coasts.
    const waves = [0, .82*Math.PI].map(offset =>
      [airborne,descending].map(s => bladeWave(ctx,s,offset)));
    const start = ctx.currentTime;
    this.rotors = x2SpinDirections.map((_,i) => {
      const tones = waves[i%2].map((wave,index) => {
        const source = ctx.createOscillator();
        source.setPeriodicWave(wave);
        source.frequency.value = 0;
        const volume = gain(ctx,index ? this.descent : this.lift);
        source.connect(volume);
        source.start(start);
        source.onended = () => { source.disconnect(); volume.disconnect(); };
        return {source,volume};
      });
      // A small non-repeating speed fluctuation prevents fixed RPM trims
      // from making a metronomic beat. Both spectra use the same deviation.
      const trim = airLayer(ctx,tones[0].source.detune,noise,2.7,.78);
      trim.volume.connect(tones[1].source.detune);
      // Approximately 8 cents RMS at the detune input, independent of rate.
      trim.volume.gain.value = 8 * Math.sqrt(3*.78*ctx.sampleRate/(Math.PI*2.7));
      return {tones,trim};
    });
    this.spread = [4,6,7].map(order => ({
      order, ...airLayer(ctx, this.output, noise, order * 60),
    }));
    this.wake = airLayer(ctx, this.output, noise, 850, 0.78);
    this.tips = airLayer(ctx, this.output, noise, 2800, 0.75);
  }

  update(engine, level, pan = 0, doppler = 1, cabinSeal = 0, flight) {
    const t = this.ctx.currentTime, relative = clamp01(engine.rpm / engine.spec.redline);
    const hzPerRpm = 2 / 60 * doppler, bladeHz = engine.rpm * hzPerRpm;
    // Two blades per shaft. Frequency follows collective RPM, detune
    // supplies each shaft's actual ratio. Distribute the measured sound
    // power by tip speed, taking pressure proportional to RPM².
    let power = 0, variance = 0;
    for (const rpm of engine.rotorSpeeds) {
      power += rpm**4;
      variance += (rpm - engine.rpm)**2;
    }
    const norm = Math.sqrt(power);
    for (const [i,rotor] of this.rotors.entries()) {
      const rpm = engine.rotorSpeeds[i];
      const cents = rpm && engine.rpm ? 1200*Math.log2(rpm/engine.rpm) : 0;
      for (const {source,volume} of rotor.tones) {
        target(source.frequency, bladeHz, t, .022);
        target(source.detune, cents, t, .022);
        target(volume.gain, norm ? rpm*rpm/norm : 0, t, .033);
      }
    }
    const unload = clamp01((0.57 - engine.load) / 0.24);
    // The measured in-flight pressure pulses come from driven rotors. Once
    // power is cut, carrying that same spectrum down into the bass produces
    // a train of heavy thuds. Let the loaded component decay while the blades
    // coast down on their existing phase clock and the wake follows actual RPM.
    const drive = clamp01(engine.pedal / .28);
    const liftFraction = drive * drive * (3 - 2 * drive);
    const bladePressure = liftFraction + (1 - liftFraction) * .08 * relative;
    target(this.lift.gain, 0.265 * (1 - unload) * bladePressure, t, 0.065);
    target(this.descent.gain, 0.245 * unload * bladePressure, t, 0.065);

    // Incoherent energy around the strongest measured mid-band orders
    // widens with the rotor speed spread during roll, pitch and yaw.
    const deviationHz = hzPerRpm * Math.sqrt(variance / engine.rotorSpeeds.length);
    for (const band of this.spread) {
      const center = Math.max(1, band.order * bladeHz);
      const width = Math.hypot(8, 2 * band.order * deviationHz);
      target(band.filter.frequency, center, t, 0.045);
      target(band.filter.Q, center / width, t, 0.045);
      // Keep integrated noise power steady as the bandwidth changes.
      const rms = (band.order === 4 ? .037 : .045) * relative;
      target(band.volume.gain, rms * Math.sqrt(3 * this.ctx.sampleRate / (Math.PI * width)), t, 0.055);
    }
    const forward = clamp01(engine.speedKmh / engine.spec.gearSpeeds[0]);
    const sink = clamp01(-(flight?.vy ?? 0)/8);
    const nearGround = flight ? 1-clamp01((flight.height ?? 2.5)/2.5) : 0;
    // Downwash returns from the ground at low clearance. In forward
    // flight the faster advancing blade tips contribute more broadband air.
    target(this.wake.filter.frequency, (310 + 580*relative - 185*nearGround) * doppler, t, .065);
    target(this.tips.filter.frequency, (900 + 1360*relative + 520*forward) * doppler, t, .065);
    target(this.wake.volume.gain, relative*(.39+.16*unload+.21*sink+.26*nearGround), t, .08);
    target(this.tips.volume.gain, relative*(.15+.12*forward+.04*engine.load)*(.55**cabinSeal), t, .055);
    target(this.output.gain, level * relative ** 1.8, t, 0.036);
  }

  stop() {
    if (this.closed) return;
    this.closed = true;
    const t = this.ctx.currentTime, end = t + 0.075;
    target(this.output.gain, 0, t, 0.008);
    for (const {tones,trim} of this.rotors) {
      for (const {source} of tones) source.stop(end);
      trim.source.stop(end);
    }
    for (const band of this.spread) band.source.stop(end);
    this.wake.source.stop(end);
    this.tips.source.stop(end);
    setTimeout(() => {
      this.lift.disconnect();
      this.descent.disconnect();
      this.output.disconnect();
    }, 160);
  }
}
