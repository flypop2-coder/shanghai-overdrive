import { smallBankRange, huangpuBankRange } from './waterfront-banks.js';
import { garageInteriorAt } from './north-bund-garage-site.js';
import { AirAbsorption } from './atmospheric-absorption.js';
import { gain, target } from './engine-voice.js';
import bank from '../dist/assets/audio/riverbank.json' with { type: 'json' };

const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));
const tracks = bank.tracks.map(({startFrame,frames}) => ({
  start: startFrame/bank.sampleRate, duration: frames/bank.sampleRate,
}));

// Four independently recorded intervals occupy different stretches of the bank.
// The two more distant positions represent an extended water surface and keep a
// diffuse stereo component even when the listener looks along the embankment.
const emitters = [
  {from:-20,to:0,near:true}, {from:0,to:26,near:true},
  {from:-85,to:-20,near:false}, {from:26,to:96,near:false},
];

// Squared pressure from uncorrelated shoreline elements sums as
// integral(ds / (r² + s²)). A finite bank tends to point-source spreading
// in the far field. The reference distance regularises the shoreline itself.
function bankPressure(a,b,r) {
  const reference=1.6;
  const d=Math.hypot(reference,r);
  const energy=(Math.atan(b/d)-Math.atan(a/d))/d;
  const baseline=(Math.atan(b/reference)-Math.atan(a/reference))/reference;
  return Math.sqrt(energy/baseline);
}

export function waterfrontMix(shore, ear, shelter = 0) {
  if (!shore) return null;
  const height = ear.y-(shore.waterY ?? -.23);
  const distance = Math.hypot(shore.distance, height);
  const small = shore.river !== 'huangpu';
  const reach = small ? smallBankRange : huangpuBankRange;
  if (!(distance < reach)) return null;
  const end = clamp((reach-distance)/(reach*.70),0,1);
  const fade = end*end*(3-2*end);
  const covered = clamp(shelter,0,1);
  const seal = ear.cabinSeal ?? Number(!!ear.cabin);
  const transmission = (1-.77*seal)*(1-.972*covered);
  const width = shore.width ?? (small ? 18 : 350);
  const open = clamp((width-45)/255,0,1);
  // Range masking is a mix choice in city noise; molecular absorption alone
  // cannot extinguish water 10 m away. Apply the atmosphere separately below.
  const cutoff = 8900*(1-.77*seal)*(1-.8*covered);
  const alongBank = clamp(Math.abs(shore.tx*ear.right.x + shore.tz*ear.right.z),0,1);
  const levels = emitters.map(({from,to,near:close}) => {
    const span = small ? .25 : 1;
    const offset = (from+to)*.5*span;
    const pressure=bankPressure(from*span,to*span,distance);
    const dx = shore.x + offset*shore.tx - ear.x;
    const dz = shore.z + offset*shore.tz - ear.z;
    const projection = (dx*ear.right.x + dz*ear.right.z - height*(ear.right.y ?? 0)) /
      Math.max(1, Math.hypot(dx,dz,height));
    const pan = close ? .94*projection : (.43+.49*alongBank)*projection +
      .54*(1-alongBank)*Math.sign(offset);
    return {pan:clamp(pan,-.98,.98), gain:pressure*fade*transmission*(small ? .62 : 1)*(close ? .94 : .24+.15*open)};
  });
  return {cutoff:Math.max(170,cutoff), distance, open, small, levels};
}

export class WaterfrontSound {
  constructor(ctx, destination) {
    this.ctx = ctx;
    this.destination = destination;
    this.next = 0;
    this.retryAt = 0;
  }

  load() {
    if (this.loading || this.buffer || this.ctx.currentTime < this.retryAt) return;
    this.loading = fetch('assets/audio/'+bank.file+'?v='+bank.revision)
      .then(response => {
        if (!response.ok) throw Error('无法读取江岸水声');
        return response.arrayBuffer();
      })
      .then(bytes => this.ctx.decodeAudioData(bytes))
      .then(buffer => { this.buffer = buffer; })
      .catch(() => { this.retryAt = this.ctx.currentTime+8; })
      .finally(() => { this.loading = null; });
    // Playback starts only from an active listener update, including after a
    // late decode or a retry. Muting or leaving the race during loading is safe.
  }

  start() {
    const ctx = this.ctx, nodes = [];
    const own = node => { nodes.push(node); return node; };
    const output = own(gain(ctx,this.destination,1));
    const tone = own(ctx.createBiquadFilter());
    tone.type = 'lowpass';
    tone.Q.value = .64;
    const airPath=new AirAbsorption(ctx,output);
    tone.connect(airPath.input);
    const reflection = own(ctx.createBiquadFilter());
    reflection.type = 'lowpass';
    reflection.frequency.value = 1250;
    reflection.Q.value = .55;
    // A single quiet return from across the water. Crossfade fixed propagation
    // paths at the confluence; moving a delay head would bend the water's pitch.
    const returns = [.10,.33,2.04].map(seconds => {
      const delay = own(ctx.createDelay(2.1));
      delay.delayTime.value = seconds;
      const level = own(gain(ctx,tone));
      reflection.connect(delay).connect(level);
      return level.gain;
    });
    const voices = tracks.map(({start,duration},i) => {
      const source = own(ctx.createBufferSource());
      source.buffer = this.buffer;
      source.loop = true;
      source.loopStart = start;
      source.loopEnd = start+duration;
      const pan = own(ctx.createStereoPanner?.() ?? ctx.createGain());
      const volume = own(gain(ctx,pan));
      source.connect(volume);
      if (emitters[i].near) {
        pan.connect(reflection);
        pan.connect(tone);
      } else {
        // Far water carries less of the close, percussive splash.
        const air = own(ctx.createBiquadFilter());
        air.type = 'lowpass';
        air.frequency.value = 1650;
        air.Q.value = .6;
        pan.connect(air).connect(tone);
      }
      source.start(0,start+(ctx.currentTime%duration));
      return {source, pan:pan.pan, volume:volume.gain};
    });
    this.field = {output,tone,returns,voices,nodes,airPath};
  }

  update(ear, view) {
    const now = this.ctx.currentTime;
    if (view?.inTunnel || garageInteriorAt(ear.x, ear.y, ear.z)) {
      this.silence();
      this.next=now;
      return;
    }
    // While audible, check range each rendered frame: at 200 km/h an 85 ms
    // throttle would carry the old water bed almost 5 m past a small creek.
    if (!this.field && now < this.next) return;
    const shore = view?.sampleShore?.(ear);
    const mix = waterfrontMix(shore,ear,view?.shoreShelter);
    if (!mix) { this.next=now+.085; this.silence(); return; }
    if (now < this.next) return;
    this.next=now+.085;
    if (!this.buffer) { this.load(); return; }
    if (!this.field) this.start();
    const {tone,returns,voices,airPath} = this.field;
    airPath.setDistance(mix.distance,now);
    target(tone.frequency,mix.cutoff,now,.11);
    target(returns[0],mix.small && (shore.width ?? 18)<32 ? .022 : 0,now,.11);
    target(returns[1],mix.small && (shore.width ?? 18)>=32 ? .035 : 0,now,.11);
    target(returns[2],mix.small ? 0 : .031*mix.open,now,.11);
    for (let i=0; i<voices.length; i++) {
      const voice = voices[i], level = mix.levels[i];
      target(voice.volume,level.gain,now,.105);
      if (voice.pan) target(voice.pan,level.pan,now,.13);
    }
  }

  silence() {
    const field = this.field;
    if (!field) return;
    this.field = null;
    const now = this.ctx.currentTime;
    field.output.gain.setValueAtTime(field.output.gain.value,now);
    field.output.gain.linearRampToValueAtTime(0,now+.012);
    let pending = field.voices.length;
    for (const {source} of field.voices) {
      source.onended = () => {
        if (--pending === 0) {
          field.airPath.disconnect();
          for (const node of field.nodes) node.disconnect();
        }
      };
      source.stop(now+.014);
    }
  }
}
