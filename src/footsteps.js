import streetSteps from '../dist/assets/audio/footsteps.json' with { type: 'json' };
import { spatialOutput, placeSound, disconnectSpatial } from './acoustic-output.js';
import { raceAtmosphere } from './atmospheric-absorption.js';
import { soundSpeed } from './sound-propagation.js';
import { wallResponse } from './wall-acoustics.js';

const clamp = (v,low,high) => Math.max(low,Math.min(high,v));
const airLow = raceAtmosphere.lossAt(500), airHigh = raceAtmosphere.lossAt(8000);

export class Footsteps {
  constructor(ctx, destination, bank = streetSteps) {
    this.ctx = ctx;
    this.destination = destination;
    this.bank = bank;
    this.groups = new Map();
    this.playing = new Set();
    this.retryAt = 0;
    for (const clip of bank.clips) {
      const key = [clip.surface,clip.gait,clip.side].join('/');
      if (!this.groups.has(key)) this.groups.set(key,{clips:[],last:-1});
      this.groups.get(key).clips.push(clip);
    }
  }

  load() {
    if (this.buffer || this.loading) return this.buffer ?? this.loading;
    if (this.ctx.currentTime < this.retryAt) return;
    const bank = this.bank;
    this.loading = fetch('assets/audio/'+bank.file+'?v='+bank.revision)
      .then(r => {
        if (!r.ok) throw Error('无法读取脚步录音');
        return r.arrayBuffer();
      })
      .then(b => this.ctx.decodeAudioData(b))
      .then(buffer => (this.buffer = buffer))
      .catch(() => { this.retryAt = this.ctx.currentTime+4; })
      .finally(() => { this.loading = null; });
    return this.loading;
  }

  play(contact, ear, field) {
    if (!this.buffer || this.ctx.state !== 'running' || contact.speed < .15) return;
    // Change gait on a planted foot. Separate thresholds avoid flipping between
    // takes at each contact while the walker is accelerating or turning.
    this.running = contact.gait ? contact.gait === 'run' : contact.speed > (this.running ? 2.35 : 2.95);
    const gait = this.running ? 'run' : 'walk';
    const suffix = '/'+gait+'/'+contact.side;
    const group = this.groups.get(contact.surface+suffix) ?? this.groups.get('paving'+suffix);
    const count = group.clips.length;
    const index = group.last < 0 ? Math.floor(Math.random()*count) :
      (group.last+1+Math.floor(Math.random()*(count-1)))%count;
    group.last = index;
    const clip = group.clips[index];
    const effort = clamp(contact.speed/4.45,0,1);
    const level = (.36+.13*effort)*clamp(contact.speed/.85,.24,1)*(contact.level ?? 1);
    const rate = clamp(.94+.06*contact.speed/(this.running ? 4.45 : 1.62),.94,1.08);
    const foot = contact.position, trace = field?.trace(foot,ear);
    const emittedAt = this.ctx.currentTime+.004;
    const distance = Math.hypot(foot.x-ear.x, foot.y-ear.y, foot.z-ear.z);
    const send = (point, metres, pressure, shelfDb, occluded = false) => {
      const amplitude = level*pressure*10**(-airLow*metres/20)/Math.max(.65,metres);
      this.arrival(clip,rate,ear,point,metres,amplitude,shelfDb-(airHigh-airLow)*metres,occluded,emittedAt);
    };
    send(foot,distance,trace?.occluded ? .35 : 1,0,trace?.occluded);
    for (const hit of trace?.reflections ?? []) {
      const wall = wallResponse(hit);
      // A footstep is a quiet point source. Cull returns already over 33 dB
      // below its direct path before allocating any transient audio nodes.
      if (distance*wall.pressure/hit.length < .022) continue;
      send(hit,hit.length,wall.pressure,wall.shelfDb);
    }
  }

  arrival(clip, rate, ear, point, metres, amplitude, shelfDb, occluded, emittedAt) {
    const ctx = this.ctx, source = ctx.createBufferSource();
    const level = ctx.createGain(), tone = ctx.createBiquadFilter();
    const pan = spatialOutput(ctx,this.destination);
    placeSound(pan,ear,point.x-ear.x,point.y-ear.y,point.z-ear.z,0,true);
    source.buffer = this.buffer;
    source.playbackRate.value = rate;
    level.gain.value = amplitude;
    tone.type = occluded ? 'lowpass' : 'highshelf';
    tone.frequency.value = occluded ? 1250 : 3500;
    tone.Q.value = -3.0103;
    tone.gain.value = shelfDb;
    source.connect(tone).connect(level).connect(pan);
    const playing = {source,level};
    this.playing.add(playing);
    source.onended = () => {
      this.playing.delete(playing);
      source.disconnect(); tone.disconnect(); level.disconnect(); disconnectSpatial(pan);
    };
    // Every path carries the same shoe strike and playback rate; only its
    // delay, direction and transfer change. The asset includes its own lead/tail.
    source.start(emittedAt+metres/soundSpeed,clip.startFrame/this.bank.sampleRate,clip.frames/this.bank.sampleRate);
  }

  silence() {
    this.running = false;
    for (const {source,level} of this.playing) {
      level.gain.setTargetAtTime(0,this.ctx.currentTime,.006);
      source.stop(this.ctx.currentTime+.04);
    }
  }
}
