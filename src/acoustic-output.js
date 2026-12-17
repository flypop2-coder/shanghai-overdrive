import { target } from './engine-voice.js';

// The HRTF filters stay at fixed directions in head coordinates. Moving a
// native HRTF panner by a frame-sized step can change its delay by a sample
// and inject a click. Interpolate the fixed binaural outputs in pressure
// instead. All direct and reflected paths share the same ten directions.
const rings = 8, azimuthStep = 2*Math.PI/rings;
const spaces = new WeakMap(), sends = new WeakMap();

// Chromium can initially pass mono straight through an HRTF panner, then
// switch to an empty convolution buffer on a render-quantum boundary. Keep
// the native panners inaudible until a lateral probe reaches both ears with
// different waveforms. The probe itself only connects to a silent sink.
const databases = new WeakMap();

function binauralPanner(ctx,x,y,z) {
  const pan = ctx.createPanner();
  pan.panningModel = 'HRTF';
  pan.rolloffFactor = 0;
  if (pan.positionX) {
    pan.positionX.value=x; pan.positionY.value=y; pan.positionZ.value=z;
  } else pan.setPosition(x,y,z);
  return pan;
}

export function primeSpatial(ctx) {
  if (!ctx.createPanner || !ctx.createStereoPanner || !ctx.createAnalyser ||
      !ctx.createChannelSplitter) return null;
  if (!databases.has(ctx)) databases.set(ctx,{pan:binauralPanner(ctx,1,0,0),ready:false,spaces:0});
  return databases.get(ctx);
}

function startHrtfProbe(ctx, db) {
  const source=ctx.createOscillator(), splitter=ctx.createChannelSplitter(2), mute=ctx.createGain();
  source.frequency.value=1733;
  mute.gain.value=0;
  mute.connect(ctx.destination);
  source.connect(db.pan).connect(splitter);
  const ears=[0,1].map(i => {
    const analyser=ctx.createAnalyser();
    analyser.fftSize=256;
    splitter.connect(analyser,i).connect(mute);
    return analyser;
  });
  source.start();
  db.probe={ears,source,splitter,mute,samples:ears.map(()=>new Float32Array(256)),next:0,since:null};
}

function stopHrtfProbe(db) {
  const p=db?.probe;
  if (!p) return;
  p.source.stop();
  for (const node of [p.source,db.pan,p.splitter,...p.ears,p.mute]) node.disconnect();
  db.probe=null;
}

function nativeStereoReady(db,now) {
  if (db.ready) return true;
  const p=db.probe;
  if (!p || now < p.next) return false;
  p.next=now+.020;
  const [l,r]=p.samples;
  p.ears[0].getFloatTimeDomainData(l);
  p.ears[1].getFloatTimeDomainData(r);
  let left=0,right=0,difference=0;
  for (let i=0;i<l.length;i++) {
    left+=l[i]*l[i]; right+=r[i]*r[i]; difference+=(l[i]-r[i])**2;
  }
  // Reject silence, mono passthrough and simple hard-right panning.
  if (Math.min(left,right)<.001 || difference<.01*(left+right)) p.since=null;
  else if (p.since==null) p.since=now;
  else if (now-p.since>=.025) {
    db.ready=true;
    stopHrtfProbe(db);
  }
  return db.ready;
}

function updateSpatialStart(space,ctx) {
  if (!space.fallback) return;
  const now=ctx.currentTime;
  if (space.fadeEnd==null) {
    if (nativeStereoReady(space.db,now))
      space.fadeEnd=crossfade(space.fallback.gain,space.binaural.gain,now+.008,.060);
  } else if (now>=space.fadeEnd) {
    for (const dir of space.directions) {
      if (!dir?.stereo) continue;
      dir.input.disconnect(dir.stereo);
      dir.stereo.disconnect();
      dir.stereo=null;
    }
    space.fallback.disconnect();
    space.fallback=null;
  }
}

export function spatialOutput(ctx, destination) {
  if (!ctx.createPanner) {
    const node=ctx.createStereoPanner?.() ?? ctx.createGain();
    node.connect(destination);
    return node;
  }
  let space = spaces.get(destination);
  if (!space) {
    const db=primeSpatial(ctx);
    space = {directions:[],users:0,db};
    if (db) db.spaces++;
    if (db && !db.ready) {
      if (!db.probe) startHrtfProbe(ctx,db);
      space.binaural=ctx.createGain();
      space.binaural.gain.value=0;
      space.binaural.connect(destination);
      space.fallback=ctx.createGain();
      space.fallback.connect(destination);
    }
    spaces.set(destination,space);
  }
  space.users++;
  const input = ctx.createGain();
  sends.set(input,{ctx,destination,space,gains:[],weights:new Float64Array(rings+2)});
  return input;
}

function speaker(send, i) {
  const {ctx,space,destination} = send;
  if (!space.directions[i]) {
    const x=i<rings ? Math.sin(i*azimuthStep) : 0;
    const y=i<rings ? 0 : i===rings ? 1 : -1;
    const z=i<rings ? -Math.cos(i*azimuthStep) : 0;
    const pan=binauralPanner(ctx,x,y,z);
    pan.connect(space.binaural ?? destination);
    if (space.fallback) {
      const input=ctx.createGain(), stereo=ctx.createStereoPanner();
      stereo.pan.value=x;
      input.connect(stereo).connect(space.fallback);
      input.connect(pan);
      space.directions[i]={input,pan,stereo};
    } else space.directions[i]={input:pan,pan};
  }
  return space.directions[i].input;
}

export function placeSound(input, ear, dx, dy, dz, center = 0, initial = false) {
  const r=ear.right, f=ear.forward ?? {x:r.z,y:0,z:-r.x}, u=ear.up ?? {x:0,y:1,z:0};
  const distance=Math.max(.001,Math.hypot(dx,dy,dz)), scale=(1-center)/distance;
  const x=scale*(dx*r.x+dy*r.y+dz*r.z);
  const send=sends.get(input);
  if (!send) {
    if (input.pan) {
      const pan = Math.max(-1,Math.min(1,x));
      if (initial) input.pan.value = pan;
      else target(input.pan,pan,input.context.currentTime,.022);
    }
    return;
  }
  updateSpatialStart(send.space,send.ctx);
  const y=scale*(dx*u.x+dy*u.y+dz*u.z);
  const front=scale*(dx*f.x+dy*f.y+dz*f.z)+center;
  const radius=Math.hypot(x,front);
  const turn=(Math.atan2(x,front)/azimuthStep+rings)%rings;
  const left=Math.floor(turn), offset=(turn-left)*azimuthStep;
  const a=radius*Math.sin(azimuthStep-offset)/Math.sin(azimuthStep);
  const b=radius*Math.sin(offset)/Math.sin(azimuthStep);
  const sum=a+b+Math.abs(y);
  const weights=send.weights;
  weights.fill(0);
  if (sum < .05) weights[0]=1;
  else {
    weights[left]=a/sum;
    weights[(left+1)%rings]=b/sum;
    weights[y>=0 ? rings : rings+1]=Math.abs(y)/sum;
  }
  for (let i=0;i<weights.length;i++) {
    let gain=send.gains[i];
    if (!gain && weights[i]>1e-6) {
      gain=send.ctx.createGain();
      gain.gain.value=0;
      input.connect(gain).connect(speaker(send,i));
      send.gains[i]=gain;
    }
    if (gain) {
      if (initial) gain.gain.value = weights[i];
      else target(gain.gain,weights[i],send.ctx.currentTime,.022);
    }
  }
}

export function disconnectSpatial(input) {
  input.disconnect();
  const send=sends.get(input);
  if (!send) return;
  for (const gain of send.gains) gain?.disconnect();
  if (--send.space.users===0) {
    for (const dir of send.space.directions) {
      if (!dir) continue;
      if (dir.input!==dir.pan) dir.input.disconnect();
      dir.pan.disconnect();
      dir.stereo?.disconnect();
    }
    send.space.fallback?.disconnect();
    send.space.binaural?.disconnect();
    if (send.space.db && --send.space.db.spaces===0) stopHrtfProbe(send.space.db);
    spaces.delete(send.destination);
  }
  sends.delete(input);
}

// The exact zero at the end matters: a camera can cut again on the next frame.
export function crossfade(outgoing, incoming, now, duration = .026) {
  outgoing?.setValueAtTime(1,now);
  incoming.setValueAtTime(0,now);
  for (let i=1;i<=8;i++) {
    const fraction=i/8, gain=fraction*fraction*(3-2*fraction);
    const t=now+duration*fraction;
    outgoing?.linearRampToValueAtTime(1-gain,t);
    incoming.linearRampToValueAtTime(gain,t);
  }
  return now+duration;
}

// A straight-line pass has a curved propagation delay near the listener.
// Use more segments only where a straight chord misses that curve by over
// half a sample. Store each end time and delay to resume an interrupted ramp.
function fitDelay(knots, at, a, va, b, vb, tolerance) {
  const mid=(a+b)/2, value=at(mid);
  if (b-a > .0015 && Math.abs(value-(va+vb)/2) > tolerance) {
    fitDelay(knots,at,a,va,mid,value,tolerance);
    fitDelay(knots,at,mid,value,b,vb,tolerance);
  } else knots.push(b,vb);
}

function scheduledDelay(ramp, elapsed) {
  let a=0, va=ramp.from;
  if (ramp.knots) {
    for (let i=0; i<ramp.knots.length; i+=2) {
      const b=ramp.knots[i], vb=ramp.knots[i+1];
      if (elapsed <= b) return va+(vb-va)*(elapsed-a)/(b-a);
      a=b; va=vb;
    }
    return ramp.to;
  }
  return va+(ramp.to-va)*Math.min(1,elapsed/ramp.duration);
}

// A moving read head emits the waveform recorded τ seconds ago. Its playback
// ratio is 1−dτ/dt: distance delay and Doppler are a single resampling operation.
export class TravelDelay {
  constructor(ctx, source, destination, maximum) {
    this.maximum = maximum;
    this.scheduleLead = 3*128/ctx.sampleRate;
    this.source = source;
    this.tolerance = .5/ctx.sampleRate;
    // A new reflection can start recording an already loud engine. Taper
    // the first samples written to the FIFO: a moving read head may reach
    // this boundary long after the receive-side crossfade has finished.
    this.feed = ctx.createGain();
    this.feed.gain.value = 0;
    crossfade(null,this.feed.gain,(ctx.currentTime ?? 0)+this.scheduleLead,.018);
    source.connect(this.feed);
    const cutoff=200;
    const smooth=typeof ctx.createConstantSource === 'function';
    // The control voltage carries travel time, in seconds. Smoothing it
    // removes block-edge outliers without filtering the car's audio.
    this.groupDelay = smooth ? 1/(Math.PI*cutoff) : 0;
    this.settle = smooth ? .010 : 0;
    this.active = 0;
    this.heads = [1,0].map(level => {
      const delay = ctx.createDelay(maximum), mix = ctx.createGain();
      mix.gain.value = smooth ? 0 : level;
      this.feed.connect(delay).connect(mix).connect(destination);
      if (!smooth) return {delay,mix,parameter:delay.delayTime};
      const control=ctx.createConstantSource(), filter=ctx.createBiquadFilter();
      control.offset.value=0;
      filter.type='lowpass';
      filter.frequency.value=cutoff;
      filter.Q.value=-6.0206; // critically damped Web Audio lowpass (Q in dB)
      control.connect(filter).connect(delay.delayTime);
      control.start();
      return {delay,mix,control,filter,parameter:control.offset};
    });
  }
  set(seconds, ratio, now, cut, observedAt = now, predict = null, fromSilence = false) {
    const bounded = t => Math.max(0,Math.min(this.maximum,t));
    const boundedRate = rate => Math.max(-3,Math.min(.94,rate));
    // Give the audio thread three render quanta to receive a complete ramp.
    // A main-thread write at currentTime may arrive during that very block.
    // Project the physical delay to the scheduled instant to retain Doppler.
    const offset = now-observedAt;
    now += this.scheduleLead;
    if (fromSilence) {
      // The caller has faded this entire return to exact zero. The FIFO is
      // still the right emitter's history, but neither old wall head may
      // fade back in when a new wall arrives.
      for (const head of this.heads) {
        head.mix.gain.cancelScheduledValues(now);
        head.mix.gain.setValueAtTime(0,now);
      }
      this.ramp = null;
      this.pendingCut = false;
      this.fadeEnd = -Infinity;
    }
    const previous = this.ramp;
    // A further camera cut can arrive before the outgoing head is silent.
    // Keep only the latest requested pose until that head is safe to retune.
    const jumpRequested = cut || this.pendingCut;
    const dt = previous ? Math.max(0,now-previous.start) : 0;
    const rate = boundedRate(1-ratio);
    // A rendered pose may land between audio blocks. Project its measured
    // delay to the actual scheduling instant, including for image-source echoes.
    // Follow slow device clock drift without following the block quantisation.
    if (!previous || jumpRequested || dt > .4 || Math.abs(offset-this.clockOffset) > .15)
      this.clockOffset = offset;
    else this.clockOffset += (offset-this.clockOffset)*-Math.expm1(-dt/8);
    const advance = this.scheduleLead+this.groupDelay+offset-this.clockOffset;
    const desired = bounded(predict ? predict(advance) : seconds+rate*advance);
    let current = previous ? scheduledDelay(previous,dt) : desired;
    const jumped = jumpRequested || Math.abs(current-desired) > .062 || dt > .4;
    if (jumped && now < this.fadeEnd) {
      this.pendingCut = true;
      return;
    }
    this.pendingCut = false;
    if (previous && jumped) {
      // Both delay lines have recorded the same input. Cut to a different
      // distance through a short overlap, without pitching through a teleport.
      const next = 1-this.active;
      this.fadeEnd = crossfade(this.heads[this.active].mix.gain,this.heads[next].mix.gain,now+this.settle);
      this.active = next;
      current = desired;
    } else if (!previous && (this.settle || fromSilence)) {
      this.fadeEnd = crossfade(null,this.heads[this.active].mix.gain,now+this.settle);
    }
    const horizon = predict ? Math.max(.24,Math.min(.30,dt*2)) : Math.max(.036,Math.min(.18,dt*2));
    let end, knots = null;
    if (predict) {
      // Continue exactly where the previous schedule left off. Reconcile a
      // new motion estimate gradually, keeping a forecast across late frames.
      const error = current-desired;
      const at = ahead => bounded(predict(advance+ahead)+error*(1-ahead/horizon));
      end = at(horizon);
      knots = [];
      fitDelay(knots,at,0,current,horizon,end,this.tolerance);
    } else {
      end = bounded(desired+rate*horizon);
    }
    const delay = this.heads[this.active].parameter;
    if (!previous || previous.from !== previous.to || previous.to !== end || current !== end || knots?.length > 2 || cut) {
      delay.cancelScheduledValues(now);
      // Truncate the previous linear ramp with another ramp at its actual
      // value. A step here makes some renderers read one stale sample at the
      // block boundary, even when the two nominal delay values match.
      if (previous && !jumped) delay.linearRampToValueAtTime(current,now);
      else delay.setValueAtTime(current,now);
      if (knots) {
        for (let i=0; i<knots.length; i+=2) delay.linearRampToValueAtTime(knots[i+1],now+knots[i]);
      } else delay.linearRampToValueAtTime(end,now+horizon);
    }
    this.ramp = {from:current,to:end,start:now,duration:horizon,knots};
    this.heads[this.active].ramp = this.ramp;
  }
  holdAtImpact(now) {
    // Physics knows the car has stopped before the scene and camera finish
    // updating. Truncate both heads in place, including an outgoing fade.
    const at = now + this.scheduleLead;
    for (const head of this.heads) {
      if (!head.ramp) continue;
      const value = scheduledDelay(head.ramp,Math.max(0,at-head.ramp.start));
      head.parameter.cancelScheduledValues(at);
      head.parameter.linearRampToValueAtTime(value,at);
      head.ramp = {from:value,to:value,start:at,duration:.1,knots:null};
    }
    this.ramp = this.heads[this.active].ramp;
    this.pendingCut = true;
  }
  dispose() {
    for (const {delay,mix,control,filter} of this.heads) {
      control?.stop();
      control?.disconnect();
      filter?.disconnect();
      delay.disconnect();
      mix.disconnect();
    }
    this.source.disconnect(this.feed);
    this.feed.disconnect();
  }
}
