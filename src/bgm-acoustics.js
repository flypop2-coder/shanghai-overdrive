import { cockpitSeal } from './cockpit-acoustics.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Relative to a pair of speakers in the player's car. Keep the stereo recording
// in the cabin; at the roadside its apparent width collapses to a single source.
export function musicField(car, listener, aperture, mode) {
  if (!car || !listener) return { gain: 1, cutoff: 19000, pan: 0, exterior: 0 };
  const ear = listener.position,
    right = listener.right;
  const dx = car.x - ear.x,
    dy = (car.flight?.y ?? car.road.y) + 0.85 - ear.y,
    dz = car.z - ear.z;
  const distance = Math.hypot(dx, dy, dz);
  const inside = listener.cabin ? 1 : 0;
  const cabinMix = listener.musicInterior ?? inside;
  const seal = car.car.armor ? 0 : cockpitSeal(car.car.id, aperture);
  const speakerOutside = mode === 'outdoor';
  const isolated = seal * (speakerOutside ? cabinMix : 1 - cabinMix);
  const reference = speakerOutside ? 5.5 : 3.4;
  const spread = reference / Math.hypot(reference, distance * (1 - cabinMix));
  const exterior = 1 - cabinMix;
  return {
    gain: spread * (1 - 0.73 * isolated),
    cutoff: clamp((19000 * (940 / 19000) ** isolated) / (1 + 0.0018 * distance * exterior), 320, 19000),
    pan:
      clamp((dx * right.x + dy * right.y + dz * right.z) / Math.max(1, distance), -1, 1) * 0.87 * exterior,
    exterior,
  };
}

export class MusicSpeakers {
  constructor(ctx, destination, audio) {
    this.ctx = ctx;
    const source = ctx.createMediaElementSource(audio);
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 19000;
    this.filter.Q.value = -0.5;
    this.volume = ctx.createGain();
    this.volume.gain.value = 0;
    this.stereo = ctx.createGain();
    this.mono = ctx.createGain();
    this.mono.channelCount = 1;
    this.mono.channelCountMode = 'explicit';
    this.pan = ctx.createStereoPanner();
    source.connect(this.filter);
    this.filter.connect(this.stereo).connect(this.volume);
    this.filter.connect(this.mono).connect(this.pan).connect(this.volume);
    this.volume.connect(destination);
  }
  update(field, volume) {
    const now = this.ctx.currentTime,
      smooth = (param, value) => param.setTargetAtTime(value, now, 0.055);
    smooth(this.volume.gain, volume * field.gain);
    smooth(this.filter.frequency, Math.min(field.cutoff, this.ctx.sampleRate * 0.47));
    smooth(this.stereo.gain, 1 - field.exterior);
    smooth(this.mono.gain, field.exterior);
    smooth(this.pan.pan, field.pan);
  }
}
