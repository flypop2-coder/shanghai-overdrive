import { airLayer, gain, target } from './engine-voice.js';

const motorLevel = 10 ** (-4 / 20);

function motorTone(ctx, bus, harmonics) {
  const real = new Float32Array(harmonics.length + 1);
  const imag = Float32Array.from([0, ...harmonics]);
  const tone = ctx.createOscillator();
  tone.setPeriodicWave(ctx.createPeriodicWave(real, imag));
  const volume = gain(ctx, bus);
  tone.connect(volume);
  tone.start();
  tone.onended = () => { tone.disconnect(); volume.disconnect(); };
  return { tone, volume };
}

export class ElectricVoice {
  constructor(ctx, destination, spec, profile, noise, detailed, stereo = true) {
    this.ctx = ctx;
    this.spec = spec;
    this.profile = profile;
    this.output = gain(ctx, destination);
    this.pan = stereo ? ctx.createStereoPanner?.() : null;
    if (this.pan) {
      this.output.disconnect();
      this.output.connect(this.pan);
      this.pan.connect(destination);
    }
    this.rotor = motorTone(ctx, this.output, profile.harmonics);
    if (profile.mesh) this.mesh = motorTone(ctx, this.output, [.9, .16]);
    if (detailed) {
      this.road = airLayer(ctx, this.output, noise, 620, .68);
      if (profile.front) this.front = motorTone(ctx, this.output, [1, .1, .03]);
    }
  }

  update(engine, level, pan = 0, doppler = 1, cabinSeal = 0) {
    const t = this.ctx.currentTime, p = this.profile;
    // Hub motors stop with the wheel, even while the HUD's RPM readout settles.
    const relative = !p.mesh && engine.speedKmh === 0 ? 0 : engine.rpm / this.spec.redline;
    const motion = Math.min(1, relative * 15);
    const rotation = engine.rpm / 60;
    const frequency = Math.max(15, rotation * p.order) * doppler;
    const drive = engine.load, regen = engine.regen;
    const sweep = (0.24 + .76 * Math.sqrt(relative)) * motion;
    const set = (layer, hz, amplitude) => {
      target(layer.tone.frequency, Math.min(hz, this.ctx.sampleRate * .4), t, .024);
      target(layer.volume.gain, amplitude * motorLevel, t, .036);
    };
    set(this.rotor, frequency, motion * (.013 + p.drive * drive + p.regen * .38 * regen));
    if (this.mesh) set(this.mesh, frequency * p.mesh, sweep * (.009 + .021 * drive + p.regen * regen));
    if (this.front) set(this.front, Math.max(16, rotation * p.front) * doppler,
      motion * (.009 + .045 * drive ** 2 + .022 * regen));
    if (this.road) {
      target(this.road.filter.frequency, 340 + relative * 970, t, .08);
      target(this.road.volume.gain, p.rolling * Math.sqrt(relative) * (.62 ** cabinSeal), t, .07);
    }
    target(this.output.gain, level, t, .035);
    if (this.pan) target(this.pan.pan, pan, t, .045);
  }

  stop() {
    if (this.closed) return;
    this.closed = true;
    const now = this.ctx.currentTime, end = now + .075;
    target(this.output.gain, 0, now, .008);
    for (const layer of [this.rotor, this.mesh, this.front]) layer?.tone.stop(end);
    this.road?.source.stop(end);
    setTimeout(() => { this.output.disconnect(); this.pan?.disconnect(); }, 160);
  }
}
