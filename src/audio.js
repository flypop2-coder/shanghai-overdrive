import { engines, Powertrain } from './powertrain.js';
import { EngineVoice, airLayer, noiseBuffer } from './engine-voice.js';
import { ElectricVoice } from './vehicle-audio.js';
import { RotorVoice } from './rotor-voice.js';
import { exhaustProfiles, motorProfiles, vehicleSourceGain } from './sound-profiles.js';
import { EmitterTrail, propagation, soundSpeed, trackListener, vehicleMotion } from './sound-propagation.js';
import { CargoHorns } from './cargo-horns.js';
import { WaterfrontSound } from './waterfront-audio.js';
import { RaceAudioPath, reflectorSource } from './race-audio-path.js';
import library from '../dist/assets/audio/library.json' with { type: 'json' };

import runningOrders from '../dist/assets/audio/steady-orders.json' with { type: 'json' };
import { measuredBand } from './steady-engine.js';
import { connectGameOutput } from './audio-output.js';
import { primeSpatial } from './acoustic-output.js';
import { Footsteps } from './footsteps.js';
import { ArmorFootsteps, ArmorVoice, armorPreviewEar, auditionArmor } from './armor-voice.js';

if (globalThis.document?.querySelector?.('meta[name="engine-bank-format"]')?.content==='flac') {
  for (const bank of Object.values(library)) {
    if (bank.file?.endsWith('-bank.wav')) bank.file=bank.file.replace(/\.wav$/,'.flac');
  }
}
export const soundLibrary = library;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// A single physics substep can lose tens of metres per second to an obstacle.
export function hardRoadImpact(before, after) {
  const loss = Math.abs(before) - Math.abs(after);
  return loss >= 20 && loss >= .35 * Math.abs(before);
}
export class MotorSound {
  constructor(enabled) {
    this.enabled = enabled;
    this.ctx = null;
    this.banks = new Map();
    this.voices = new Map();
    this.trails = new Map();
    this.preview = null;
  }
  unlock(forPreview = false) {
    if (!this.enabled && !forPreview) return null;
    try {
      if (!this.ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return null;
        // A four-car start can starve the 4 ms interactive output buffer
        // on Android even while the game's own rendered audio is continuous.
        const ctx = (this.ctx = new Audio({ latencyHint: .024 }));
        this.master = ctx.createDynamicsCompressor();
        this.master.threshold.value = -9;
        this.master.knee.value = 7;
        this.master.ratio.value = 4.5;
        this.master.attack.value = 0.004;
        this.master.release.value = 0.13;
        connectGameOutput(ctx,this.master)?.then(node => {
          this.impactDetector = node?.parameters.get('impact');
        });
        primeSpatial(ctx);
        this.cargoHorns = new CargoHorns(ctx,this.master);
        this.waterfront = new WaterfrontSound(ctx,this.master);
        this.footsteps = new Footsteps(ctx,this.master);
        this.noise = noiseBuffer(ctx);
        this.wind = airLayer(ctx, this.master, this.noise, 740, 0.58);
        this.tires = airLayer(ctx, this.master, this.noise, 1980, 2.3);
        // Road noise is emitted by the player vehicle, even on a cold sound-bank load.
        this.wind.volume.disconnect();
        this.tires.volume.disconnect();
      }
      this.ready =
        this.ctx.state === 'running'
          ? Promise.resolve(true)
          : this.ctx
              .resume()
              .then(() => true)
              .catch(() => false);
      return this.ctx;
    } catch {
      return null;
    }
  }

  bank(id) {
    let entry = this.banks.get(id);
    if (!entry || performance.now() >= entry.retryAt) {
      entry = { buffers: null, retryAt: Infinity };
      this.banks.set(id, entry);
      const bank = library[id];
      if (engines[id].directDrive) {
        entry.buffers = [];
        entry.ready = Promise.resolve(entry.buffers);
        return entry;
      }
      entry.ready = fetch('assets/audio/' + bank.file + '?v=' + bank.revision)
        .then((response) => {
          if (!response.ok) throw Error('无法读取引擎采样');
          return response.arrayBuffer();
        })
        .then((data) => this.ctx.decodeAudioData(data))
        .then((buffer) => {
          entry.buffers = bank.bands.map(
            ({ name, rpm, role, loadedFloor, firstFrame, frames }) => ({
              running: runningOrders[id]?.bands[name] && measuredBand(this.ctx,runningOrders[id].phases,runningOrders[id].bands[name]),
              rpm,
              role,
              loadedFloor,
              buffer,
              start: firstFrame / bank.sampleRate,
              end: (firstFrame + frames) / bank.sampleRate,
            }),
          );
          return entry.buffers;
        })
        .catch(() => {
          entry.retryAt = performance.now() + 3000;
          return entry.buffers;
        });
    }
    return entry;
  }
  prime(ids) {
    if (!this.enabled || !this.ctx) return;
    if (engines[ids[0]]?.armoredFlight) this.armorBoots().load();
    else this.footsteps?.load();
    for (const id of ids) this.bank(id);
  }
  armorBoots() {
    return this.armorSteps ??= new ArmorFootsteps(this.ctx,this.master);
  }
  voice(id, buffers, detailed, path = null) {
    const spec = engines[id];
    const bus = path?.input ?? this.master;
    if (spec.armoredFlight) return new ArmorVoice(this.ctx,bus,this.noise);
    if (spec.rotorcraft) return new RotorVoice(this.ctx, bus, this.noise);
    return spec.directDrive
      ? new ElectricVoice(this.ctx, bus, spec, motorProfiles[id], this.noise, detailed, !path)
      : new EngineVoice(this.ctx, bus, spec, exhaustProfiles[id], buffers, this.noise, detailed, !path);
  }
  set(enabled) {
    this.enabled = enabled;
    if (enabled) this.unlock();
    else {
      this.stopPreview();
      this.idle();
    }
  }
  idle() {
    this.cargoHorns?.silence();
    this.waterfront?.silence();
    this.footsteps?.silence();
    this.armorSteps?.silence();
    for (const {voice,path} of this.voices.values()) {
      voice.stop();
      path.stop();
    }
    this.voices.clear();
    this.listener = null;
    this.trails.clear();
    if (this.ctx)
      for (const layer of [this.wind, this.tires])
        layer.volume.gain.setTargetAtTime(0, this.ctx.currentTime, 0.012);
  }
  roadImpact(racer,time,integrated) {
    if (!this.ctx || !this.enabled) return;
    const trail = this.trails.get(racer.id);
    trail?.impact(vehicleMotion(racer),time,integrated);
    const nearby = this.voices.get(racer.id);
    // A remote ear still receives the approach and its echoes in travel-time
    // order. At a mounted ear the receiver itself has just lost its velocity.
    if (this.listener?.mount) {
      const now = this.ctx.currentTime;
      if (this.impactDetector) {
        this.impactDetector.cancelScheduledValues(now);
        this.impactDetector.setValueAtTime(1,now);
        this.impactDetector.setValueAtTime(0,now+.55);
      }
      for (const entry of this.voices.values()) {
        entry.path.travel.holdAtImpact(now);
        for (const tap of entry.path.echoes) tap.travel.holdAtImpact(now);
        entry.nextTrace = 0;
      }
      this.listener = null;
    } else if (nearby) nearby.nextTrace = 0;
  }
  drive(state, view, frameTime, traffic) {
    if (!this.enabled || !this.ctx) return;
    const player = state.player,
      ctx = this.ctx,
      now = ctx.currentTime;
    // The car and camera positions were sampled together on the render clock.
    // AudioContext.currentTime advances in blocks and would give those same
    // positions alternating world velocities at a steady road speed.
    const poseTime = frameTime ?? now;
    const playerMotion = vehicleMotion(player);
    // A single road hit already cleared the mount at the exact substep.
    // Also catch losses spread over several steps, flight and older maps
    // that report only the final pose. Camera motion alone is irrelevant.
    const prior = this.listener?.mount;
    if (prior && poseTime > this.listener.time && poseTime - this.listener.time <= .4 &&
        hardRoadImpact(Math.hypot(prior.vx,prior.vy,prior.vz),
          Math.hypot(playerMotion.vx,playerMotion.vy,playerMotion.vz))) {
      this.roadImpact(player,poseTime,view?.simulationStep);
    }
    const listener = trackListener(player,playerMotion,view,this.listener,poseTime);
    this.listener = listener;
    this.waterfront?.update(listener,view);
    this.cargoHorns?.update(listener,view);
    if (listener.cut) {
      this.footsteps?.silence();
      this.armorSteps?.silence();
    }
    const inArmor = player.engine.spec.armoredFlight;
    if (inArmor && player.flight) {
      const boots = this.armorBoots();
      boots.load();
      boots.follow(player.flight,player,listener,view?.acoustics);
    } else if (listener.onFootMix) {
      this.footsteps?.load();
      if (view?.footfall) this.footsteps?.play(view.footfall,listener,view.acoustics);
    }
    if (traffic) {
      // A convoy can contain several identical cars. Keep a propagation history
      // per physical emitter, and release its delay lines after it leaves earshot.
      const audible = new Set(traffic.map(car => car.id));
      for (const key of this.trails.keys()) {
        if (!key.startsWith('show-') || audible.has(key)) continue;
        const entry = this.voices.get(key);
        entry?.voice.stop();
        entry?.path.stop();
        this.voices.delete(key);
        this.trails.delete(key);
      }
    }
    const emitters = traffic?.length ? state.racers.concat(traffic) : state.racers;
    // With a full grid, keep the physical histories of every engine but spend
    // real-time filters and reflection delay lines on the closest four rivals.
    // Give currently sounding cars a few metres of hysteresis during overtakes.
    let nearby;
    if (state.racers.length > 5) {
      const byDistance=state.racers.slice(1).map(r=>({id:r.id,
        distance:Math.hypot(r.x-listener.x, (r.road.y+.55)-listener.y, r.z-listener.z)-
          (this.voices.has(r.id) ? 7 : 0)}));
      byDistance.sort((a,b)=>a.distance-b.distance);
      nearby=new Set(byDistance.slice(0,4).map(source=>source.id));
    }
    for (const [i,racer] of emitters.entries()) {
      let trail = this.trails.get(racer.id);
      if (!trail) {
        trail = new EmitterTrail();
        this.trails.set(racer.id,trail);
      }
      const source = trail.record(racer.player ? playerMotion : vehicleMotion(racer),poseTime,view?.simulationStep);
      const attached = racer.player && listener.onFootMix < 1 && !view?.trackside;
      const ray = propagation(source,listener,attached);
      let entry = this.voices.get(racer.id);
      // Start the emitter before it becomes audible so even its first quiet
      // arrival reads a populated delay line. Retire distant voices with hysteresis.
      const warm = 25 + 1.65*ray.relativeSpeed*(ray.range/soundSpeed + .18);
      const tooFar = !attached && ray.distance > ray.range + warm + (entry ? 65 : 0);
      if ((i > 0 && i < state.racers.length && nearby && !nearby.has(racer.id)) || tooFar || (!racer.player && racer.finish != null && Math.abs(racer.speed)<.2)) {
        if (entry) {
          entry.voice.stop();
          entry.path.stop();
          this.voices.delete(racer.id);
        }
        continue;
      }
      if (!entry) {
        const model = racer.model ?? racer.id;
        const { buffers } = this.bank(model);
        if (!buffers) continue;
        const path = new RaceAudioPath(ctx,this.master,this.noise,racer.player,source.exhaustBass,racer.car?.width);
        path.input.gain.value = vehicleSourceGain(model);
        if (racer.player) {
          for (const layer of [this.wind,this.tires]) {
            layer.volume.disconnect();
            layer.volume.connect(path.input);
          }
        }
        entry = {voice:this.voice(model,buffers,racer.player,path),path,nextTrace:0};
        this.voices.set(racer.id, entry);
      }
      const field = view?.acoustics;
      const refresh = entry.field !== field || listener.cut || source.cut;
      const retrace = field && ray.bassGain > .0001 ? () => {
        entry.geometry = field.trace(reflectorSource(ray),listener);
        entry.nextTrace = now + .085 + (refresh ? .014*i : 0);
        return entry.geometry;
      } : null;
      const traceDue = retrace && (refresh || now >= entry.nextTrace);
      if (traceDue) {
        retrace();
      } else if (!retrace) {
        entry.geometry = null;
        entry.nextTrace = 0;
      }
      entry.field = field;
      // Emit at the engine's actual RPM. Reading the waveform at its moving
      // direct/reflected travel time supplies the receiver-side Doppler shift.
      entry.voice.update(racer.engine,1,0,1,racer.player ? listener.cabinSeal : 0,racer.flight,
        racer.player && state.cooldown > 0);
      entry.path.update(ray,listener,entry.geometry,racer.speed,traceDue ? null : retrace);
    }
    const seal = listener.cabinSeal;
    const speed = inArmor ? 0 : Math.abs(player.speed);
    this.wind.volume.gain.setTargetAtTime(
      (speed * 0.00039 + (state.boosting && !inArmor ? 0.10 : 0)) * (1-.57*seal),
      now,
      0.12,
    );
    this.wind.filter.frequency.setTargetAtTime(
      ((state.boosting ? 1150 : 450) + speed * 5.4) * (1-.31*seal),
      now,
      0.14,
    );
    this.tires.volume.gain.setTargetAtTime(
      Math.min(0.27, Math.abs(player.rearSlip) * 0.44) * Math.min(1, speed / 8) * (1-.58*seal),
      now,
      0.045,
    );
    this.tires.filter.frequency.setTargetAtTime(
      (1200 + speed * 8 + Math.abs(state.steer) * 240) * (1-.35*seal),
      now,
      0.055,
    );
  }
  stopPreview(reason = 'stopped') {
    const demo = this.preview;
    if (!demo) return;
    this.preview = null;
    cancelAnimationFrame(demo.frame);
    demo.voice?.stop();
    demo.boots?.silence();
    demo.onMotion?.(null,0,null);
    demo.done(reason);
  }
  async audition(id, done, onMotion) {
    this.stopPreview();
    const ctx = this.unlock(true);
    if (!ctx) {
      done('unavailable');
      return;
    }
    const spec = engines[id], boots = spec.armoredFlight ? this.armorBoots() : null;
    const demo = {id, done, boots, onMotion:spec.rotorcraft || boots ? onMotion : null, voice:null, frame:0};
    this.preview = demo;
    const [buffers, resumed, bootSamples] = await Promise.all([
      this.bank(id).ready,
      this.ready,
      boots?.load(),
    ]);
    if (this.preview !== demo) return;
    if (!buffers || !resumed || (boots && !bootSamples)) {
      this.stopPreview('unavailable');
      return;
    }
    demo.voice = this.voice(id, buffers, true);
    const engine = new Powertrain(id), start = ctx.currentTime;
    // The garage knows the entire pull in advance. Schedule the same voice
    // on the audio clock so loading a model cannot skip a shift or leave a
    // stationary tone hanging. Video frames only retire the finished demo.
    if (exhaustProfiles[id]?.pipe) {
      const at = start + .06;
      const trim = vehicleSourceGain(id);
      for (let i = 0; i <= Math.round(auditionSeconds*60); i++) {
        const elapsed = i/60;
        const level = stepAudition(engine,elapsed,i ? 1/60 : 0);
        demo.voice.renderAt(at+elapsed,engine,level*trim);
      }
      const finish = () => {
        if (this.preview !== demo) return;
        if (ctx.currentTime >= at+auditionSeconds) this.stopPreview('finished');
        else demo.frame = requestAnimationFrame(finish);
      };
      demo.frame = requestAnimationFrame(finish);
      return;
    }
    let last = start;
    const tick = () => {
      if (this.preview !== demo) return;
      const t = ctx.currentTime - start,
        dt = clamp(ctx.currentTime - last, 0, 0.1);
      last = ctx.currentTime;
      if (t >= auditionSeconds) {
        this.stopPreview('finished');
        return;
      }
      const level = stepAudition(engine,t,dt), flight = engine.auditionFlight;
      demo.voice.update(engine,level * vehicleSourceGain(id),0,1,0,flight);
      if (flight) demo.boots.follow(flight,{x:0,z:0},armorPreviewEar,null);
      demo.onMotion?.(engine,dt,flight);
      demo.frame = requestAnimationFrame(tick);
    };
    tick();
  }
  driverCue(kind) {
    if (!this.enabled || this.ctx?.state !== 'running') return;
    const ctx = this.ctx, start = ctx.currentTime;
    // Two short noise impulses give the latch its click and the closed panel
    // its lower resonance.
    const impulse = (delay, duration, frequency, q, gain) => {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), envelope = ctx.createGain();
      source.buffer = this.noise;
      filter.type = 'bandpass'; filter.frequency.value = frequency; filter.Q.value = q;
      const t = start + delay;
      envelope.gain.setValueAtTime(.0001, t);
      envelope.gain.exponentialRampToValueAtTime(gain, t + .004);
      envelope.gain.exponentialRampToValueAtTime(.0001, t + duration);
      source.connect(filter).connect(envelope).connect(this.master);
      source.start(t, Math.random() * Math.max(0, this.noise.duration - duration), duration);
      source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); };
    };
    if (kind === 'open') {
      impulse(0, .055, 2100, 1.6, .12);
      impulse(.038, .09, 510, .8, .20);
    } else if (kind === 'close') {
      impulse(0, .15, 125, 1.2, .70);
      impulse(.015, .07, 1020, .85, .21);
    }
  }

  beep(high = false) {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx, tone = ctx.createOscillator(), gain = ctx.createGain();
    // Queue the whole note before starting it, including on a busy first frame.
    const t = ctx.currentTime + .012, end = t + (high ? .35 : .13);
    tone.frequency.value = high ? 920 : 570;
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(.052, t + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, end - .006);
    gain.gain.linearRampToValueAtTime(0, end);
    tone.connect(gain);
    gain.connect(this.master);
    tone.start(t);
    tone.stop(end);
    tone.onended = () => {
      tone.disconnect();
      gain.disconnect();
    };
  }
}

// The garage exercises the same gearbox and voices as a race. Leave time for
// the first full-throttle upshift, lift without braking, then brake to a stop.
export const auditionSeconds = 7.6;
export function stepAudition(engine, seconds, dt) {
  const spec = engine.spec;
  const level = .91 * clamp(Math.min(seconds / .09, (auditionSeconds - seconds) / .27), 0, 1);
  if (spec.armoredFlight) {
    auditionArmor(engine,seconds,dt);
    return level;
  }
  if (spec.rotorcraft) {
    // Spin up, lift vertically, hover, descend and touch down in the showroom.
    const spin = clamp((seconds - .25) / 1.4, 0, 1);
    const settle = clamp((seconds - 2.05) / .8, 0, 1);
    const descend = clamp((seconds - 4.6) / .7, 0, 1);
    const thrust = seconds < 6.05 ? spin * (.9 - .36 * settle - .19 * descend) : 0;
    engine.updateRotors(0, thrust, dt);
    return level;
  }
  const peak = spec.gearSpeeds[0] / 3.6 * (spec.directDrive ? .83 : 1.43);
  const run = clamp((seconds - .72) / 3.78, 0, 1);
  const coast = clamp((seconds - 4.55) / .86, 0, 1);
  const stop = clamp((seconds - 5.41) / 1.72, 0, 1);
  const speed = peak * run * (1 - .13 * coast) * (1 - stop);
  const pedal = seconds < .72 || seconds >= 4.55 ? 0 : seconds < 1.42 ? .52 : 1;
  engine.update(speed, pedal, stop > 0, false, dt);
  return level;
}
