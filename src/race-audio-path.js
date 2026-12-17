import { airLayer, gain, target } from './engine-voice.js';
import { emissionAt, exteriorPressure, exhaustBassPressure, frequencyRatio, predictTravel, impactTravel, maxTravelTime, soundSpeed } from './sound-propagation.js';
import { placeSound, spatialOutput, disconnectSpatial, crossfade, TravelDelay } from './acoustic-output.js';
import { adjacentReflection, edgePath, specularPoint } from './acoustic-reflections.js';
import { AirAbsorption } from './atmospheric-absorption.js';
import { wallResponse } from './wall-acoustics.js';

export function reflectorSource(ray) {
  // A longer reflective path may have originated before the car turned or
  // climbed. The map tests the actual historical emitter against each facet.
  return ray.reflectorSource ??= {...ray.emitted,
    pedestrianDiffraction:ray.onFootMix === 1 && Math.hypot(ray.emitted.vx,ray.emitted.vy,ray.emitted.vz)<.05,
    atImageEar(x,y,z) {
    return emissionAt(ray.source,{x,y,z});
  }};
}

function diffractedArrival(edge, ray, ear) {
  if (!edge?.facet.surface.active || ray.onFootMix !== 1 ||
      Math.hypot(ray.emitted.vx,ray.emitted.vy,ray.emitted.vz) >= .05) return null;
  const p=edgePath(edge,ray.emitted,ear);
  const extra=Math.max(0,p.length-ray.distance);
  // Single-edge Maekawa approximation, N = 2 * excess distance / wavelength.
  const loss = hz => 3+40*extra*hz/soundSpeed;
  const transmission=1/Math.sqrt(loss(125));
  const gain=exteriorPressure(p.length,ray.playerSource,ray.exteriorRange,1)*transmission;
  const bassGain=ray.source.exhaustBass ? exhaustBassPressure(p.length,ray.playerSource,ray.bassRange,1)*transmission : gain;
  const dx=p.x-ear.x, dy=p.y-ear.y, dz=p.z-ear.z;
  const radial=(dx*ear.vx+dy*ear.vy+dz*ear.vz)/Math.max(.001,p.last);
  const predict=ahead => (p.first+Math.hypot(dx-ear.vx*ahead,dy-ear.vy*ahead,dz-ear.vz*ahead))/soundSpeed;
  return {id:edge.id,dx,dy,dz,length:p.length,gain,bassGain,shelfDb:10*Math.log10(loss(125)/loss(8000)),
    delay:p.length/soundSpeed,doppler:1+radial/soundSpeed,predict};
}

function reflectionAtEar(ray, ear, path) {
  const hit = path.facet ? specularPoint(reflectorSource(ray),ear,path.facet) : path;
  if (!hit || hit.length >= maxTravelTime*soundSpeed) return null;
  const {nx,ny,nz} = hit, e = hit.emitter ?? ray.emitted;
  const normalVelocity = 2*(nx*e.vx + ny*e.vy + nz*e.vz);
  const mirrorVelocity = {vx:e.vx-normalVelocity*nx, vy:e.vy-normalVelocity*ny, vz:e.vz-normalVelocity*nz};
  const dx=hit.x-ear.x, dy=hit.y-ear.y, dz=hit.z-ear.z, lastLeg=Math.hypot(dx,dy,dz);
  const doppler = frequencyRatio(dx,dy,dz,lastLeg,mirrorVelocity,ear);
  // The image source spreads over both legs of the reflection. The return
  // enters the cabin once, even when the direct engine has a body-borne feed.
  const pressure = exteriorPressure(hit.length,ray.playerSource,ray.exteriorRange,ray.onFootMix);
  const surface = wallResponse(hit);
  const chase = hit.kind === 'ceiling' ? .58 : .49;
  const reflection = chase + (surface.pressure-chase)*(ray.onFootMix ?? 0);
  const transmission = reflection * (1-.76*(ear.cabinSeal ?? Number(!!ear.cabin)));
  const volume = pressure*transmission;
  const bassVolume = ray.source.exhaustBass
    ? exhaustBassPressure(hit.length,ray.playerSource,ray.bassRange,ray.onFootMix)*transmission : volume;
  // The last leg points at the image source, which is the entire path away.
  const scale = hit.length / Math.max(.00001,lastLeg);
  const predict = impactTravel(ray.source,ear,hit) ?? predictTravel(dx*scale,dy*scale,dz*scale,hit.length/soundSpeed,mirrorVelocity,ear);
  return {id:hit.id,kind:hit.kind,dx,dy,dz,length:hit.length,doppler,volume,bassVolume,hit,predict,surface};
}

function filter(ctx, type, frequency, q) {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  return node;
}

// One shelf after the shared Doppler delay. Moving its midpoint with the
// gain ratio keeps the low-frequency pole at 160 Hz even as the broadband
// envelope reaches silence. This avoids summing delayed copies of the car.
function rangeShelf(ctx, output) {
  const shelf=filter(ctx,'highshelf',160,1);
  shelf.connect(output);
  return shelf;
}

function setPathLevel(level,shelf,full,bass,ctx,timeConstant) {
  const t=ctx.currentTime;
  if (shelf && bass>0) {
    const ratio=Math.min(1,Math.max(.0001,full/bass));
    if (shelf.rangeRatio!==ratio) {
      shelf.rangeRatio=ratio;
      const f=ctx.sampleRate/Math.PI;
      target(shelf.frequency,f*Math.atan(Math.tan(160/f)*ratio**-.25),t,timeConstant);
      target(shelf.gain,20*Math.log10(ratio),t,timeConstant);
    }
  }
  target(level.gain,shelf ? bass : full,t,timeConstant);
}

// Sweeping a live recursive filter from a closed cabin to Nyquist can leave a
// one-block tick in Firefox. Settle the new cutoff on the silent branch, then
// crossfade in pressure. Both branches implement the same cabin response.
class CabinLowpass {
  constructor(ctx, source, destination) {
    this.cutoff = ctx.sampleRate/2;
    this.active = 0;
    this.availableAt = 0;
    this.branches = [1,0].map(level => {
      const lowpass = filter(ctx,'lowpass',this.cutoff,-3.0103);
      const mix = gain(ctx,destination,level);
      source.connect(lowpass).connect(mix);
      return {lowpass,mix};
    });
  }

  setCutoff(hz, now) {
    if (now < this.availableAt || Math.abs(hz-this.cutoff) < .01) return;
    const next = 1-this.active;
    const from = this.branches[this.active], to = this.branches[next];
    to.lowpass.frequency.setValueAtTime(hz,now);
    this.availableAt = crossfade(from.mix.gain,to.mix.gain,now+.003,.055);
    this.active = next;
    this.cutoff = hz;
  }

  disconnect() {
    for (const {lowpass,mix} of this.branches) { lowpass.disconnect(); mix.disconnect(); }
  }
}

function reflectedArrivals(ray, listener, geometry, echoes) {
  const arrivals = [];
  let expired = false;
  for (const surface of geometry?.reflections ?? []) {
    const arrival = reflectionAtEar(ray,listener,surface);
    if (arrival && arrival.bassVolume > .002) arrivals.push(arrival);
    else if (!arrival && surface.facet && echoes.some(t => t.id === surface.id)) expired = true;
    if (arrivals.length === 3) break;
  }
  return {arrivals,expired};
}

// First returns from the two side windows. The listener sits left of
// centre, so the near and far returns have different delays. Work from the
// transmitted signal, after the direct travel delay, with no feedback.
class CabinReflections {
  constructor(ctx, source, destination, width) {
    this.band = filter(ctx,'bandpass',910,.65);
    this.send = gain(ctx,this.band);
    source.connect(this.send);
    this.taps = [-1,1].map(side => {
      const delay = ctx.createDelay(.02);
      const distance = .39*width + side*.34;
      delay.delayTime.value = 2*distance/soundSpeed;
      const pan = ctx.createStereoPanner();
      pan.pan.value = side*.78;
      const level = gain(ctx,pan,side < 0 ? .26 : .20);
      this.band.connect(delay).connect(level);
      pan.connect(destination);
      return {delay,pan,level};
    });
  }
  disconnect() {
    this.send.disconnect();
    this.band.disconnect();
    for (const {delay,pan,level} of this.taps) {
      delay.disconnect();
      level.disconnect();
      pan.disconnect();
    }
  }
}

export class RaceAudioPath {
  constructor(ctx, destination, noise, own, exhaustBass = false, width) {
    this.ctx = ctx;
    this.destination = destination;
    this.own = own;
    this.noise = noise;
    this.input = ctx.createGain();
    this.input.channelCount = 1;
    this.input.channelCountMode = 'explicit';
    this.direct = spatialOutput(ctx,destination);
    this.cabinShelf = filter(ctx,'highshelf',1800,.7);
    this.cabinBody = filter(ctx,'peaking',175,.8);
    this.shell = new CabinLowpass(ctx,this.cabinShelf,this.cabinBody);
    this.cabinBody.connect(this.direct);
    if (own && exhaustBass && width && ctx.createStereoPanner) this.cabinWidth = width;
    this.air = new AirAbsorption(ctx,this.cabinShelf);
    this.rangeShelf = exhaustBass ? rangeShelf(ctx,this.air.input) : null;
    this.level = gain(ctx,this.rangeShelf ?? this.air.input);
    this.travel = new TravelDelay(ctx,this.input,this.level,maxTravelTime);
    this.echoes = [];
    if (!own) this.pass = airLayer(ctx,this.input,noise,650,.8);
  }

  createEcho() {
    const ctx=this.ctx, pan=spatialOutput(ctx,this.destination);
    const cabinShelf=filter(ctx,'highshelf',1800,.7), wall=filter(ctx,'lowpass',5000,-3.0103);
    const air=new AirAbsorption(ctx,cabinShelf);
    const shelf=this.rangeShelf ? rangeShelf(ctx,air.input) : null;
    const level=gain(ctx,shelf ?? air.input), gate=gain(ctx,level,1);
    cabinShelf.connect(wall).connect(pan);
    const tap = {pan,air,cabinShelf,wall,level,gate,rangeShelf:shelf,travel:new TravelDelay(ctx,this.input,gate,maxTravelTime)};
    this.echoes.push(tap);
    return tap;
  }

  update(ray, listener, geometry, speed, retrace) {
    const ctx=this.ctx, t=ctx.currentTime, d=ray.distance;
    const seal=listener.cabinSeal ?? Number(!!listener.cabin);
    const cut=listener.cut || ray.source.cut;
    // Reacquire on the first frame a valid reflected path leaves its finite
    // face. A physical opening still produces no return in a fresh map trace.
    let reflected = reflectedArrivals(ray,listener,geometry,this.echoes);
    if (reflected.expired && retrace) {
      geometry=retrace();
      reflected=reflectedArrivals(ray,listener,geometry,this.echoes);
    }
    const {arrivals} = reflected;
    const blocked=geometry?.occluded;
    const edge = blocked ? diffractedArrival(geometry.edge,ray,listener) : null;
    const arrival = edge ?? ray;
    const predict = edge?.predict ?? (ray.onboard || ray.emitted.shadow ? null :
      impactTravel(ray.source,listener) ?? predictTravel(ray.dx,ray.dy,ray.dz,ray.delay,ray.emitted,listener));
    this.travel.set(arrival.delay,arrival.doppler,t,cut || this.edgeId !== edge?.id,ray.source.time,predict);
    this.edgeId = edge?.id;
    const visibility=blocked && !edge ? .35 : 1;
    setPathLevel(this.level,this.rangeShelf,arrival.gain*visibility,arrival.bassGain*visibility,ctx,.022);
    placeSound(this.direct,listener,arrival.dx,arrival.dy,arrival.dz,ray.attached ? seal : 0);
    this.air.setDistance(edge?.length ?? d,t,cut);
    target(this.cabinShelf.gain,edge?.shelfDb ?? -seal*(this.own ? 5.5 : 10),t,.034);
    target(this.cabinShelf.frequency,edge ? 1000 : 1800,t,.034);
    const nyquist=ctx.sampleRate/2;
    const cabinLimit=nyquist*(Math.min(nyquist,this.own ? 3950 : 2250)/nyquist)**seal;
    this.shell.setCutoff(Math.min(cabinLimit,blocked && !edge ? 1250 : Infinity),t);
    target(this.cabinBody.gain,this.own ? 2.5*seal : 0,t,.04);
    const inside = ray.onboard ? seal : 0;
    if (inside && this.cabinWidth && !this.windows)
      this.windows = new CabinReflections(ctx,this.cabinBody,this.destination,this.cabinWidth);
    if (this.windows) target(this.windows.send.gain,inside,t,.032);
    // Tyre/air displacement belongs at the emitter. Every part of the voice
    // crosses the same travel delay, so its pitch shifts exactly once.
    if (!this.pass && !ray.attached && !ray.source.suit && Math.abs(speed)>2)
      this.pass=airLayer(ctx,this.input,this.noise,650,.8);
    if (this.pass) {
      const rolling = Math.min(1,Math.abs(speed)/78), crossing=Math.min(1,ray.relativeSpeed/65);
      target(this.pass.filter.frequency,390+rolling*670,t,.037);
      target(this.pass.volume.gain,ray.attached || ray.source.suit ? 0 : rolling**1.8*(.07+.42*crossing),t,.035);
    }

    // Reserve the previous head for the same reflecting plane across mesh
    // seams. Other reflecting planes, different heights and real openings
    // still retire their outgoing tap and start a separate arrival.
    for (const tap of this.echoes) {
      if (tap.id == null || arrivals.some(a=>a.id===tap.id)) continue;
      const next=arrivals.find(a=>!this.echoes.some(t=>t.id===a.id) && adjacentReflection(tap.hit,a.hit));
      if (next) tap.id=next.id;
    }
    for (const a of arrivals) {
      // A wall replaced within this same update is still audible: crossfade
      // its two propagation heads. A wall lost on an earlier frame instead
      // completes its independent release before its muted hardware is reused.
      let tap=this.echoes.find(v=>v.id===a.id) ??
        this.echoes.find(v=>v.id!=null && !arrivals.some(next=>next.id===v.id)) ??
        this.echoes.find(v=>v.id==null && t>=v.availableAt);
      // At most three current arrivals and three finishing release tails.
      if (!tap && this.echoes.length<6) tap=this.createEcho();
      if (!tap) continue;
      const reused=tap.id==null && tap.availableAt!==undefined;
      const changed = cut || tap.id !== a.id;
      tap.travel.set(a.length/soundSpeed,a.doppler,t,changed,ray.source.time,a.predict,reused);
      if (reused) tap.gate.gain.setValueAtTime(1,t+tap.travel.scheduleLead);
      tap.availableAt=undefined;
      tap.id = a.id;
      tap.hit = a.hit;
      placeSound(tap.pan,listener,a.dx,a.dy,a.dz);
      tap.air.setDistance(a.length,t,changed);
      const walking = ray.onFootMix ?? 0;
      target(tap.cabinShelf.gain,-8*seal + walking*a.surface.shelfDb,t,.05);
      target(tap.cabinShelf.frequency,1800-1350*walking,t,.05);
      const surfaceCut = a.kind === 'ceiling' ? 4100 : 6400;
      const cutoff = Math.min(nyquist,surfaceCut*0.48**seal);
      target(tap.wall.frequency,cutoff+(nyquist-cutoff)*walking,t,.05);
      setPathLevel(tap.level,tap.rangeShelf,a.volume,a.bassVolume,ctx,.034);
    }
    for (const tap of this.echoes) if (tap.id != null && !arrivals.some(a => a.id === tap.id)) {
      const start=t+tap.travel.scheduleLead;
      tap.availableAt=start+.026;
      tap.gate.gain.setValueAtTime(1,start);
      tap.gate.gain.linearRampToValueAtTime(0,tap.availableAt);
      tap.id=null;
    }
  }

  stop() {
    const t=this.ctx.currentTime;
    target(this.level.gain,0,t,.008);
    for (const tap of this.echoes) target(tap.level.gain,0,t,.008);
    this.pass?.source.stop(t+.065);
    setTimeout(() => {
      this.travel.dispose();
      for (const tap of this.echoes) {
        tap.travel.dispose();
        disconnectSpatial(tap.pan);
        tap.rangeShelf?.disconnect();
        for (const node of [tap.gate,tap.level,tap.air,tap.cabinShelf,tap.wall]) node.disconnect();
      }
      this.echoes.length=0;
      disconnectSpatial(this.direct);
      this.windows?.disconnect();
      this.rangeShelf?.disconnect();
      for (const node of [this.input,this.level,this.air,this.cabinShelf,this.shell,this.cabinBody]) node.disconnect();
    },120);
  }
}
