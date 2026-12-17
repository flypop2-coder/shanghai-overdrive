// Positions are metres (+Y up). All kinematic timestamps use the same visual clock in seconds.
export const soundSpeed = 343;
export const maxTravelTime = 2.8;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export function vehicleMotion(racer) {
  const heading = racer.heading ?? 0, direction = heading + (racer.rearSlip ?? 0);
  const speed = racer.speed;
  const outlet = racer.car?.exhaustOutlet;
  const tail = racer.engine.spec.directDrive ? 0 : (outlet?.rear ?? (racer.car?.length ?? 4.4) * .28);
  const grade = racer.road?.grade ?? 0;
  const slope = grade * Math.cos(heading - (racer.road?.heading ?? heading));
  return {
    playerSource: !!racer.player, suit: !!racer.car?.armor,
    exhaustBass: racer.engine.spec.cylinders >= 6 && !racer.car?.twoWheeler,
    x: (racer.x ?? racer.lane) - Math.sin(heading) * tail,
    y: (racer.flight?.y ?? racer.road?.y ?? 0) + (outlet?.height ?? .55) - slope * tail,
    z: (racer.z ?? -racer.d) + Math.cos(heading) * tail,
    vx: racer.flight?.vx ?? Math.sin(direction) * speed,
    vy: racer.flight?.vy ?? grade * speed * Math.cos(direction - (racer.road?.heading ?? heading)),
    vz: racer.flight?.vz ?? -Math.cos(direction) * speed,
  };
}

// Check the sampled displacement against the endpoint velocities. A legitimate
// turn or gear change can occur anywhere inside the interval. A snapped pose,
// or a long video frame on which physics advanced only 95 ms, is a fresh path.
function motionJump(a,b,dt) {
  const residual = Math.hypot(
    b.x-a.x-(a.vx+b.vx)*dt/2,
    b.y-a.y-(a.vy+b.vy)*dt/2,
    b.z-a.z-(a.vz+b.vz)*dt/2,
  );
  const bend = Math.hypot(b.vx-a.vx,b.vy-a.vy,b.vz-a.vz)*dt/2;
  const speed = Math.max(Math.hypot(a.vx,a.vy,a.vz),Math.hypot(b.vx,b.vy,b.vz));
  return residual > 1.65 + bend + .04*dt*speed;
}

export function trackListener(player, playerMotion, view, previous, now) {
  const heading = player.heading ?? 0, cabin = typeof view === 'boolean' ? view : !!view?.cabin;
  const mode = view?.mode ?? (cabin ? 'cockpit' : 'chase');
  const following = !view?.trackside && mode !== 'on-foot';
  const follow = cabin ? 0 : 6.5;
  const p = view?.position ?? {
    x: (player.x ?? player.lane) - follow * Math.sin(heading),
    y: (player.flight?.y ?? player.road?.y ?? 0) + (cabin ? 1 : 2.1),
    z: (player.z ?? -player.d) + follow * Math.cos(heading),
  };
  const right = view?.right ?? {x:Math.cos(heading), y:0, z:Math.sin(heading)};
  const forward = view?.forward ?? {x:right.z, y:0, z:-right.x};
  const up = view?.up ?? {x:0, y:1, z:0};
  const dt = previous ? now - previous.time : 0;
  const mount = following && Number.isFinite(playerMotion.x+playerMotion.y+playerMotion.z) ? {...playerMotion} : null;
  const oldMount = mount && previous?.mount;
  const integrated = Math.min(dt,view?.simulationStep ?? dt);
  let dx = previous ? p.x-previous.x : 0, dy = previous ? p.y-previous.y : 0, dz = previous ? p.z-previous.z : 0;
  if (oldMount) {
    dx -= mount.x-oldMount.x;
    dy -= mount.y-oldMount.y;
    dz -= mount.z-oldMount.z;
  }
  const lastVx = (previous?.vx ?? 0)-(oldMount?.vx ?? 0);
  const lastVy = (previous?.vy ?? 0)-(oldMount?.vy ?? 0);
  const lastVz = (previous?.vz ?? 0)-(oldMount?.vz ?? 0);
  // Measure jumps in the car's frame. A wall can push the camera several
  // metres in one video frame, even when both world positions are close.
  const framingJump = oldMount && Math.hypot(dx-lastVx*dt,dy-lastVy*dt,dz-lastVz*dt) > 1.5+55*dt+500*dt*dt;
  const cut = !previous || mode !== previous.mode || dt < 0 || dt > .4 || framingJump ||
    (oldMount && motionJump(oldMount,mount,integrated)) ||
    distance(p, previous) > Math.max(7, dt * Math.max(192,following ? 1.25*Math.hypot(playerMotion.vx,playerMotion.vy,playerMotion.vz) : 0) + 2);
  let vx = following ? playerMotion.vx : 0, vy = following ? playerMotion.vy : 0,
    vz = following ? playerMotion.vz : 0;
  if (!cut) {
    // Smooth orbit/zoom velocity independently of the vehicle. A camera
    // bolted to the car shares its translation even after a delayed frame.
    const blend = -Math.expm1(-dt/.035), rate = blend/Math.max(.0001,dt);
    vx = (oldMount ? mount.vx : 0) + lastVx*(1-blend) + dx*rate;
    vy = (oldMount ? mount.vy : 0) + lastVy*(1-blend) + dy*rate;
    vz = (oldMount ? mount.vz : 0) + lastVz*(1-blend) + dz*rate;
  }
  return {x:p.x, y:p.y, z:p.z, vx,vy,vz, right, forward, up, mode, time:now, cut, cabin, mount,
    onFootMix:clamp(view?.onFootMix ?? Number(mode === 'on-foot'),0,1),
    cabinSeal:clamp(view?.cabinSeal ?? Number(cabin),0,1)};
}

// Keep the actual path of each emitter for at least one audible flight time.
// A note arriving after a corner or a gear change originated on the earlier street.
export class EmitterTrail {
  constructor() { this.points = []; this.first = 0; }
  record(motion, time, simulationStep) {
    const points = this.points, last = points.at(-1), dt = last ? time - last.time : 0;
    const integrated = Math.min(dt,simulationStep ?? dt);
    const cut = !last || dt < 0 || dt > .4 || motionJump(last,motion,integrated) || distance(motion,last) > Math.max(9, dt * Math.max(190,1.25*Math.hypot(motion.vx,motion.vy,motion.vz)) + 2);
    if (cut) { points.length = 0; this.first = 0; this.impactTime = undefined; }
    else if (time === last.time) points.pop();
    else if (integrated > 0 && dt-integrated > .001) {
      // A late video frame advances the world only for the capped physics
      // step. The emitter stayed at the last pose for the skipped interval.
      points.push({...last,time:time-integrated});
    }
    if (cut) this.fastUntil=-Infinity;
    if (Math.hypot(motion.vx,motion.vy,motion.vz)>=soundSpeed) this.fastUntil=time+maxTravelTime;
    points.push({...motion,time});
    while (this.first + 1 < points.length && points[this.first+1].time < time - maxTravelTime)
      this.first++;
    if (this.first >= 128) { points.splice(0,this.first); this.first = 0; }
    return {...motion,time,trail:this,cut};
  }
  impact(motion, time, integrated) {
    this.record(motion,time,integrated);
    this.impactTime = time;
  }
  // Select the straight segment whose emission reaches this ear at 'now'.
  segment(ear, now) {
    const p = this.points;
    let lo = this.first, hi = p.length-1;
    if (hi>lo && now<=this.fastUntil) {
      // At Mach 2 the wavefront can cross the flight path twice. Search from the
      // most recent actual segment for the youngest causal arrival at this ear.
      for (let i=hi;i>lo;i--) {
        const a=p[i-1],b=p[i],dt=b.time-a.time;
        if (dt<=0) continue;
        const vx=(b.x-a.x)/dt,vy=(b.y-a.y)/dt,vz=(b.z-a.z)/dt;
        const age=now-b.time;
        const x=b.x+age*vx-ear.x,y=b.y+age*vy-ear.y,z=b.z+age*vz-ear.z;
        const delay=travelSeconds(x,y,z,vx,vy,vz,age);
        if (delay<=age+dt+1e-7) return {x:b.x,y:b.y,z:b.z,time:b.time,vx,vy,vz,delay};
      }
      // Before the retained history, extrapolate only into its past.
      return {...p[lo],minimumDelay:now-p[lo].time};
    }
    if (hi === lo || distance(p[lo],ear) >= soundSpeed*(now-p[lo].time)) return p[lo];
    while (hi-lo > 1) {
      const mid = (hi+lo) >> 1;
      if (distance(p[mid],ear) > soundSpeed*(now-p[mid].time)) hi = mid;
      else lo = mid;
    }
    const a = p[lo], b = p[hi], dt = b.time-a.time;
    return {x:a.x, y:a.y, z:a.z, time:a.time, vx:(b.x-a.x)/dt, vy:(b.y-a.y)/dt, vz:(b.z-a.z)/dt};
  }
}

// Positive travel time for a source with current separation (x,y,z) and
// constant velocity. Rationalizing the quadratic root also works at zero range.
function travelSeconds(x,y,z,vx,vy,vz,minimum=0) {
  const d2=x*x+y*y+z*z, along=x*vx+y*vy+z*vz;
  if (!d2 && !minimum) return 0;
  const c2=soundSpeed**2-vx*vx-vy*vy-vz*vz, disc=along*along+c2*d2;
  if (disc<0) return Infinity;
  const root=Math.sqrt(disc), denominator=root+along;
  const first=denominator>0 ? d2/denominator : Infinity;
  if (Number.isFinite(first) && first>=minimum-1e-7) return first;
  const second=c2<0 ? (-along-root)/c2 : Infinity;
  return second>=minimum-1e-7 ? second : Infinity;
}

// The ray points to the emission position. First advance it to reception time,
// then move both endpoints. A reflected ray supplies its moving image source.
export function predictTravel(dx,dy,dz,seconds,emitter,ear) {
  const {vx,vy,vz}=emitter;
  const x=dx+vx*seconds, y=dy+vy*seconds, z=dz+vz*seconds;
  const rx=vx-ear.vx, ry=vy-ear.vy, rz=vz-ear.vz;
  return ahead => travelSeconds(x+rx*ahead,y+ry*ahead,z+rz*ahead,vx,vy,vz);
}

// Forecast at reception time. After a collision the last arriving wave may
// still be travelling from the fast approach. Follow the stored path until
// the current pose's wavefront arrives, then extend only its new velocity.
// For a reflection the receiver is mirrored into the source's half-space.
export function impactTravel(source, ear, wall) {
  if (!source.trail || !(source.time - source.trail.impactTime <= maxTravelTime)) return null;
  let {x,y,z,vx,vy,vz} = ear;
  if (wall) {
    const {nx,ny,nz} = wall;
    const offset = 2*((x-wall.x)*nx + (y-wall.y)*ny + (z-wall.z)*nz);
    const motion = 2*(vx*nx + vy*ny + vz*nz);
    x -= offset*nx; y -= offset*ny; z -= offset*nz;
    vx -= motion*nx; vy -= motion*ny; vz -= motion*nz;
  }
  const receiver = {x,y,z};
  return ahead => {
    receiver.x=x+vx*ahead; receiver.y=y+vy*ahead; receiver.z=z+vz*ahead;
    const dx=source.x-receiver.x, dy=source.y-receiver.y, dz=source.z-receiver.z;
    if (ahead>=0 && dx*dx+dy*dy+dz*dz <= (soundSpeed*ahead)**2)
      return travelSeconds(dx+source.vx*ahead,dy+source.vy*ahead,dz+source.vz*ahead,source.vx,source.vy,source.vz);
    const time=source.time+ahead, s=source.trail.segment(receiver,time), dt=time-s.time;
    return travelSeconds(s.x+s.vx*dt-receiver.x,s.y+s.vy*dt-receiver.y,s.z+s.vz*dt-receiver.z,s.vx,s.vy,s.vz);
  };
}

// Positive root of |S(now - τ) - ear(now)| = c τ on the selected segment.
// A mirrored ear gives the retarded emission point for a static reflecting plane.
export function emissionAt(source, ear) {
  const s = source.trail?.segment(ear, source.time) ?? source;
  const vx = s.vx ?? 0, vy = s.vy ?? 0, vz = s.vz ?? 0;
  const dt = source.time !== undefined && s.time !== undefined ? source.time-s.time : 0;
  const x=s.x+vx*dt, y=s.y+vy*dt, z=s.z+vz*dt;
  const delay = s.delay ?? travelSeconds(x-ear.x,y-ear.y,z-ear.z,vx,vy,vz,s.minimumDelay);
  if (!Number.isFinite(delay)) return {x,y,z,vx,vy,vz,delay:0,shadow:true};
  return {x:x-vx*delay, y:y-vy*delay, z:z-vz*delay, vx,vy,vz, delay};
}

export function frequencyRatio(dx,dy,dz, length, emitter, ear) {
  if (length < .03) return 1;
  const radial = v => (dx*v.vx + dy*v.vy + dz*v.vz) / length;
  return (soundSpeed+radial(ear)) / Math.max(1, soundSpeed+radial(emitter));
}

// Pressure follows 1/r in the far field (6 dB per doubling). The calibrated
// near-field radius keeps the finite vehicle audible at a bounded level when
// the camera is beside the exhaust. A distant rival also fades at voice range.
export function exteriorPressure(metres, playerSource, range = Infinity, onFootMix = 0) {
  const d = Math.max(0,metres);
  const chase = playerSource ? Math.min(1.18, .98*9/Math.hypot(d,6.5)) : .72*21/Math.hypot(d,21);
  // A listener beside the vehicle hears a localized source, including a rival's
  // exhaust. Use a finite radiating region and a common two-metre mix reference.
  const pedestrian = 2.6 / Math.hypot(d,.85);
  const pressure = chase + (pedestrian-chase)*onFootMix;
  if (d <= .75*range) return pressure;
  const fade = clamp((range-d)/(.25*range),0,1);
  return pressure*fade*fade*(3-2*fade);
}

// Mixer reach, in metres. The furthest low-frequency arrival must still fit
// in the emitter history and the propagation delay on every output device.
export function exhaustBassRange(range) {
  return Math.min(range*1.4, maxTravelTime*soundSpeed*.98);
}

export function exhaustBassPressure(metres, playerSource, range, onFootMix) {
  // Calibrate the distant exhaust body against the existing near-car mix.
  // Past the transition it again loses 6 dB per doubling, before range fade.
  const x = clamp((metres-12)/78,0,1);
  return exteriorPressure(metres,playerSource,range,onFootMix) * (1 + .334*x*x*(3-2*x));
}

export function propagation(source, listener, attached) {
  const onboard = attached && (listener.cabin || (source.suit && listener.mode==='cockpit'));
  const emitted = onboard ? source : emissionAt(source,listener);
  const dx=emitted.x-listener.x, dy=emitted.y-listener.y, dz=emitted.z-listener.z;
  const d=Math.hypot(dx,dy,dz);
  const right = listener.right;
  const seal = listener.cabinSeal ?? Number(!!listener.cabin);
  const relativeSpeed = Math.hypot(source.vx-listener.vx,source.vy-listener.vy,source.vz-listener.vz);
  const approachSpeed = Math.max(relativeSpeed, Math.hypot(source.vx,source.vy,source.vz)*.65);
  const playerSource = source.playerSource ?? attached;
  const onFootMix = listener.onFootMix ?? Number(listener.mode === 'on-foot');
  const trafficRange = 280 + Math.min(300, approachSpeed*4.35);
  const fullRange = trafficRange + (playerSource ? onFootMix*(maxTravelTime*soundSpeed*.94-trafficRange) : 0);
  const range = source.exhaustBass ? exhaustBassRange(fullRange) : fullRange;
  const exteriorRange = attached ? Infinity : fullRange;
  const bassRange = attached ? Infinity : range;
  const outside = exteriorPressure(d,playerSource,exteriorRange,onFootMix);
  const gain = emitted.shadow ? 0 : attached ? outside + (.88-outside)*seal : outside*(1-.42*seal);
  const extraBass = source.exhaustBass && !emitted.shadow
    ? exhaustBassPressure(d,playerSource,bassRange,onFootMix)-outside : 0;
  const bassGain = gain + extraBass*(attached ? 1-seal : 1-.42*seal);
  const projected = (dx*right.x+dy*right.y+dz*right.z) / Math.max(.01,d);
  return {source, emitted, attached, onboard, playerSource, exteriorRange, bassRange, onFootMix, dx,dy,dz, distance:d, delay:d/soundSpeed, gain, bassGain,
    pan:clamp(projected*(onboard ? 1-seal : 1),-.99,.99), relativeSpeed, range,
    doppler:onboard ? 1 : frequencyRatio(dx,dy,dz,d,emitted,listener)};
}
