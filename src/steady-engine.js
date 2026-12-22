import { continuousNoise } from './continuous-noise.js';

// One cycle of the crank covers 720 degrees on a four-stroke engine. All
// loaded and overrun orders share that phase even while RPM or gears change.
const centres = [80, 185, 400, 880, 1990, 4500, 9500];
const amplitude = db => db <= -90 ? 0 : 10 ** (db/20);
const waves = new WeakMap();

function crankWave(ctx, phases, orders, trimDb) {
  const re = new Float32Array(orders.length+1), im = new Float32Array(re.length);
  for (let order=1; order<re.length; order++) {
    // Share the reference take's relative harmonic phases across RPM anchors.
    const phi = (phases[order-1] ?? 0)*Math.PI/127;
    // Apply each microphone correction once, in the same two-turn
    // harmonic indices as the wave. Both views still share phase.
    const peak = amplitude(orders[order-1] + (trimDb?.[order] ?? 0));
    re[order] = peak*Math.cos(phi);
    im[order] = -peak*Math.sin(phi);
  }
  return ctx.createPeriodicWave(re,im,{disableNormalization:true});
}

export function measuredBand(ctx, phases, spectrum) {
  let cache = waves.get(ctx);
  if (!cache) waves.set(ctx, cache = new WeakMap());
  if (cache.has(spectrum)) return cache.get(spectrum);
  const band = {phases, wave:crankWave(ctx,phases,spectrum.orders,spectrum.cabinTrimDb),
    exteriorWave:spectrum.exteriorOrders && crankWave(ctx,phases,spectrum.exteriorOrders,spectrum.exteriorTrimDb),
    noisePower:spectrum.noise.map(db => amplitude(db)**2)};
  cache.set(spectrum,band);
  return band;
}

export class ExhaustTexture {
  constructor(ctx, destination, noise) {
    this.power = new Float64Array(centres.length);
    this.sampleCorrection = Math.sqrt(ctx.sampleRate/48000);
    this.bands = centres.map(frequency => {
      const filter = ctx.createBiquadFilter(), volume = ctx.createGain();
      filter.type = 'bandpass';
      filter.frequency.value = Math.min(frequency,ctx.sampleRate*.45);
      filter.Q.value = 1.15;
      volume.gain.value = 0;
      filter.connect(volume).connect(destination);
      const source = continuousNoise(ctx,noise,filter,() => { filter.disconnect(); volume.disconnect(); });
      return {source,volume};
    });
  }
  add(noisePower, weight) {
    for (let i=0; i<this.power.length; i++) this.power[i] += noisePower[i]*weight;
  }
  update(now, setTarget) {
    for (let i=0; i<this.bands.length; i++) {
      setTarget(this.bands[i].volume.gain, Math.sqrt(this.power[i])*this.sampleCorrection,now,.025);
    }
    this.power.fill(0);
  }
  stop(end) {
    for (const {source} of this.bands) source.stop(end);
  }
}
