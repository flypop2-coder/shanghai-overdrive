// Game-world coordinates are east / up / south in metres. The flight controller
// owns X/Z and world height; roads only supply navigation and landing surfaces.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const approach = (value, target, step) => value + clamp(target - value, -step, step);
const gravity = 9.81;
const hoverYawRate = 1.45; // rad/s at full input
const bankAcceleration = gravity * Math.tan(36 * Math.PI / 180);
const thrustResponse = .22; // seconds, game flight-controller tuning
const pitchLimit = 16 * Math.PI / 180;

function inside(ring, x, z) {
  let hits = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0]-a[0]) * (z-a[1]) / (b[1]-a[1]) + a[0]) hits = !hits;
  }
  return hits;
}

export function waterTest(polygons) {
  const areas = polygons.map(([ring, holes]) => {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const [x,z] of ring) {
      left = Math.min(left,x); right = Math.max(right,x);
      top = Math.min(top,z); bottom = Math.max(bottom,z);
    }
    return {ring, holes, left, right, top, bottom};
  });
  return (x,z) => areas.some(a => x >= a.left && x <= a.right && z >= a.top && z <= a.bottom &&
    inside(a.ring,x,z) && !a.holes?.some(h => inside(h,x,z)));
}

function touches(ring, x, z, radius) {
  if (ring.length >= 3 && inside(ring,x,z)) return true;
  for (let i = 0; i < ring.length; i++) {
    const [ax,az] = ring[i], [bx,bz] = ring[(i+1) % ring.length];
    const dx = bx-ax, dz = bz-az;
    const u = clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1),0,1);
    if ((x-ax-u*dx)**2 + (z-az-u*dz)**2 < radius*radius) return true;
  }
  return false;
}

function buildings(space, x, z, y, radius, height) {
  let floor = -Infinity, ceiling = Infinity, blocked = false;
  for (const wall of space?.walls?.nearby(x,z,radius) ?? []) {
    if (wall.tunnel || !touches(wall.ring,x,z,radius)) continue;
    if (wall.top <= y+.035) floor = Math.max(floor,wall.top);
    else if (wall.base >= y+height) ceiling = Math.min(ceiling,wall.base-height);
    else blocked = true;
  }
  return {floor, ceiling, blocked};
}

export function landingGround(course, road, space, obstacles, x, z, y, bodyHeight) {
  const edges = course.roadEdges?.(road.d) ?? [-8,8];
  const along = (x-road.x)*road.tx + (z-road.z)*road.tz;
  const lane = (z-road.z)*road.tx - (x-road.x)*road.tz;
  const onRoad = Math.abs(along) < 4 && lane >= edges[0] && lane <= edges[1];
  const wet = !!space?.waterAt?.(x,z);
  let base = wet ? (space?.waterLevelAt?.(x,z) ?? 0) : obstacles.base ?? 0;
  let ceiling = Math.min(space?.ceiling ?? 650,obstacles.ceiling), roadSurface = false;
  if (onRoad) {
    const tunnel = course.inUnderpass?.(road.d);
    const covered = tunnel && road.d >= tunnel.covered[0] && road.d <= tunnel.covered[1];
    if (covered && y < road.y+tunnel.clearance) {
      base = road.y; ceiling = Math.min(ceiling,road.y+tunnel.clearance-bodyHeight);
      roadSurface = true;
    } else if (road.y > 3 && y+bodyHeight < road.y-1) {
      if (!space?.surfaces || !Number.isFinite(obstacles.ceiling))
        ceiling = Math.min(ceiling,road.y-1-bodyHeight);
    } else if (!space?.surfaces || (!Number.isFinite(obstacles.floor) && (!wet || road.y > .9))) {
      base = covered ? Math.max(0,road.y+tunnel.clearance+.4) : road.y;
      roadSurface = true;
    }
  }
  // A measured stone deck can be above the river mask, or above another
  // walkable layer. Only exposed water gets the river-hover clearance.
  const measured = Number.isFinite(obstacles.floor);
  const floor = space?.surfaces && measured ? obstacles.floor : Math.max(base,obstacles.floor);
  return {floor, ceiling, water:wet && !measured && !roadSurface,
    sx:measured ? obstacles.sx ?? 0 : 0, sz:measured ? obstacles.sz ?? 0 : 0};
}

export class FlightState {
  constructor(y) {
    this.y = this.floor = y;
    this.height = this.vy = this.vx = this.vz = this.pitch = this.roll = this.forwardSpeed = 0;
    this.ax = this.az = 0;
    this.horizontalMode = 'coast';
    this.groundPitch = this.groundRoll = 0;
    this.landed = true;
    this.message = '';
  }
  advanceHorizontal(r, keys, turn, dt, matchDeck = false) {
    const forward = Number(!!keys.gas) - Number(!!(keys.reverse || keys.brakeReverse));
    const stop = !!(keys.brake || keys.handbrake || matchDeck);
    const coasting = !forward && !stop;
    this.horizontalMode = stop ? 'brake' : coasting ? 'coast' : 'powered';
    const top = r.car.top / 3.6;
    const targetSpeed = stop ? 0 : forward > 0 ? top : forward * 6;
    const speed = Math.hypot(this.vx, this.vz);
    const yawLimit = Math.min(hoverYawRate, bankAcceleration / Math.max(speed, 1));
    const targetYawRate = turn * yawLimit;
    const oldYawRate = r.yawRate;
    const yawResponse = .16;
    const yawBlend = -Math.expm1(-dt / yawResponse);
    r.yawRate += (targetYawRate - oldYawRate) * yawBlend;
    const yaw = targetYawRate * dt + (oldYawRate - targetYawRate) * yawResponse * yawBlend;
    r.heading += yaw;

    // An assisted turn banks into the new track. Limit a = v * yaw rate
    // so a full steering input cannot instantly swing cruise velocity around.
    const arc = stop ? 0 : clamp(yaw, -yawLimit * dt, yawLimit * dt);
    const arcRate = arc / dt, sinArc = Math.sin(arc), cosArc = Math.cos(arc);
    const vx = this.vx * cosArc - this.vz * sinArc;
    const vz = this.vx * sinArc + this.vz * cosArc;
    const sin = Math.sin(r.heading), cos = Math.cos(r.heading);
    const dx = targetSpeed * sin - vx, dz = -targetSpeed * cos - vz;
    const error = Math.hypot(dx,dz);
    // Specific rotor thrust and passive drag are separate forces. Recentring
    // the stick unloads the rotors while the moving hull still loses airspeed.
    // Linear rotor damping plus quadratic parasitic drag in still air (game tune).
    const dragRate = .024 + .00023*speed;
    let commandX=0, commandZ=0;
    if (!coasting) {
      const lateral = speed*arcRate;
      const available = Math.sqrt(Math.max(0,8.2**2-lateral**2));
      const acceleration = stop ? Math.min(12,1.4*error) :
        Math.min(available,forward>0 ? 5.5-1.4*(speed/top)**2 : 4.6);
      const scale = error>1e-8 ? acceleration/error : 0;
      commandX=dx*scale+vx*dragRate;
      commandZ=dz*scale+vz*dragRate;
    }

    // Exact step for a first-order thrust actuator and locally constant drag
    // coefficient. This also lets residual forward thrust decay after release.
    const blend=-Math.expm1(-dt/thrustResponse);
    const dragBlend=-Math.expm1(-dt*dragRate);
    const thrustTime=dragBlend/dragRate;
    const transientTime=(blend-dragBlend)/(1/thrustResponse-dragRate);
    const dvx=(commandX-vx*dragRate)*thrustTime+(this.ax-commandX)*transientTime;
    const dvz=(commandZ-vz*dragRate)*thrustTime+(this.az-commandZ)*transientTime;
    this.ax+=(commandX-this.ax)*blend;
    this.az+=(commandZ-this.az)*blend;
    // Capture the last centimetres per second only after the rotors unload.
    const hoverCaptured = stop && error<.018 && Math.hypot(this.ax,this.az)<.3;
    if (!coasting && (hoverCaptured || error<1e-8 || dvx*dx+dvz*dz>=error*error)) {
      this.vx=targetSpeed*sin; this.vz=-targetSpeed*cos;
      this.ax=this.vx*dragRate; this.az=this.vz*dragRate;
    } else {
      this.vx=vx+dvx; this.vz=vz+dvz;
      const ratio=Math.max(1,Math.hypot(this.vx,this.vz)/top);
      this.vx/=ratio; this.vz/=ratio;
    }

    // Only rotor thrust tilts the cabin. Air resistance acts on the airframe
    // without commanding a nose-up attitude to match the loss of speed.
    const ax = this.ax - vz * arcRate;
    const az = this.az + vx * arcRate;
    const thrustPitch = -Math.atan2(ax * sin - az * cos, gravity);
    const roll = -Math.atan2((ax * cos + az * sin) * Math.cos(thrustPitch), gravity);
    // Temper the pitch shown by the cabin at racing acceleration and under
    // braking. The lateral bank still follows the curvature of the flight path.
    const cabinPitch = pitchLimit * Math.tanh(thrustPitch / .49);
    this.pitch += (cabinPitch - this.pitch) * -Math.expm1(-dt / .17);
    this.roll += (roll - this.roll) * -Math.expm1(-dt / .12);
  }
  alignGround(ground, heading) {
    this.floor = ground.floor;
    const sin = Math.sin(heading), cos = Math.cos(heading);
    const side = ground.sx*cos+ground.sz*sin, back = -ground.sx*sin+ground.sz*cos;
    this.groundPitch = -Math.atan(back);
    this.groundRoll = Math.atan2(side, Math.hypot(1,back));
  }
  stayGrounded(r, course, space, keys, turn, climb, dt) {
    r.speed = 0;
    if (climb > 0 && r.engine.rpm >= r.engine.spec.redline*.72) return false;
    r.engine.updateRotors(0,climb > 0 ? .9 : 0,dt);
    return true;
  }
  verticalThrust(climb, clearance, dt) {
    const target = climb < 0 ? -Math.min(8,1.3+clearance*.58) : climb*11;
    let acceleration = climb > 0 ? 8 : 7;
    if (!climb) acceleration = 16;
    else if (this.vy*target < 0) acceleration = this.vy > 0 ? 9 : 12;
    this.vy = approach(this.vy,target,dt*acceleration);
  }
  updatePropulsion(r,dt,turn) {
    const thrust = this.landed ? 0 : clamp(.54+.31*this.vy/11+.17*r.speed/(r.car.top/3.6)+.03*Math.abs(turn),.28,1);
    r.engine.updateRotors(r.speed,thrust,dt,this.pitch,this.roll,r.yawRate / hoverYawRate);
  }
  step(r, course, space, keys, turn, dt) {
    if (dt <= 0) return;
    const climb = Number(!!keys.ascend) - Number(!!keys.descend);
    this.message = '';
    const radius = r.car.width / 2, bodyHeight = r.car.height;
    const sample = (x,z,moving,standingCeiling) => space?.surfaces
      ? space.surfaces.at(x,z,r.heading,this.y,radius,bodyHeight,moving,standingCeiling)
      : buildings(space,x,z,this.y,radius,bodyHeight);
    // The pedestrian controller owns both soles and body height from landing
    // until takeoff. A skid resample during a step would snap it back mid-air.
    const walking = r.car.armor && space?.walkSurfaces;
    if (this.landed && !walking) {
      if (space?.surfaces) {
        const obstacles = sample(r.x,r.z,false,this.standingCeiling ?? this.y+.32);
        if (obstacles.ready) {
          const ground = landingGround(course,r.road,space,obstacles,r.x,r.z,this.y,bodyHeight);
          this.boat=obstacles.boat;
          if (ground.water || obstacles.edge > ground.floor+.32) {
            this.landed = false;
          } else {
            this.alignGround(ground,r.heading);
            this.standingCeiling = ground.ceiling;
            this.pitch = this.groundPitch; this.roll = this.groundRoll;
          }
        }
      }
    }
    if (this.landed) {
      if (!walking) this.y = this.floor;
      if (this.stayGrounded(r,course,space,keys,turn,climb,dt)) return;
      if(this.boat && this.deckVelocity) {
        this.vx+=this.deckVelocity.x; this.vz+=this.deckVelocity.z;
        this.forwardSpeed=this.vx*Math.sin(r.heading)-this.vz*Math.cos(r.heading);
      }
      this.landed = false;
    }
    this.boat=null;
    this.deckVelocity=null;
    this.standingCeiling = undefined;
    const oldVx = this.vx, oldVz = this.vz;
    // In the final metres of a hands-off descent the X2 flight controller
    // matches the moving pad. Keep its normal thrust limits and pilot override.
    const target=climb<0 && !r.car.armor && !turn && !keys.gas && !keys.reverse &&
      !keys.brakeReverse && !keys.brake && !keys.handbrake && space?.deckDescent?.(r.x,this.y,r.z);
    const assist=target && Math.hypot(this.vx-target.vx,this.vz-target.vz)<8;
    if(assist){this.vx-=target.vx;this.vz-=target.vz;}
    this.advanceHorizontal(r, keys, turn, dt, assist);
    if(assist){this.vx+=target.vx;this.vz+=target.vz;}
    let x = r.x + (oldVx + this.vx) * dt / 2, z = r.z + (oldVz + this.vz) * dt / 2;
    const extent = space?.extent;
    if (extent && (x < extent[0] || z < extent[1] || x > extent[2] || z > extent[3])) {
      x = r.x; z = r.z; this.vx = this.vz = this.ax = this.az = 0;
      this.message = '已到地图边界';
    }
    let obstacles = sample(x,z,x !== r.x || z !== r.z);
    if (obstacles.blocked || (r.car.armor && space?.surfaces?.crossesWall?.(r.x,r.z,x,z,this.y,radius,bodyHeight))) {
      x = r.x; z = r.z; this.vx = this.vz = this.ax = this.az = 0;
      obstacles = sample(x,z,false);
      this.message = '前方建筑 · 转向或爬升';
    }
    const road = course.projectAir ? course.projectAir(x,z,r.d) : course.project(x,z,r.d);
    const ground = landingGround(course,road,space,obstacles,x,z,this.y,bodyHeight);
    this.alignGround(ground,r.heading);
    const {water, ceiling} = ground;
    const edge = obstacles.edge > this.floor+.32;
    const lower = Math.max(edge ? obstacles.edge+.06 : this.floor,
      water ? Math.min(this.floor+2.5,ceiling) : this.floor);
    // Arrest the existing climb or descent first when the pilot reverses the control.
    this.verticalThrust(climb,Math.max(0,this.y-lower),dt);
    if (obstacles.ready === false && this.vy < 0) {
      this.vy = 0; this.message = '正在载入着陆面';
    }
    this.y = clamp(this.y + this.vy*dt,lower,Math.max(lower,ceiling));
    this.height = Math.max(0,this.y-this.floor);
    if (this.y >= ceiling && this.vy > 0) this.vy = 0;
    if (this.y <= lower+.001 && this.vy <= 0) {
      const descending = this.vy < 0 || climb < 0;
      this.vy = 0;
      if (edge) this.message = r.car.armor ? '双脚未站稳 · 请移入平台' : '滑橇未落稳 · 请移入平台';
      else if (water) this.message = '水面悬停 · 请在陆地降落';
      else if (descending && obstacles.ready !== false) {
        this.landed = true;
        this.boat=obstacles.boat;
        this.standingCeiling = ceiling;
        this.vx = this.vz = this.ax = this.az = r.yawRate = 0;
        this.pitch = this.groundPitch; this.roll = this.groundRoll;
      }
    }
    if (!this.landed && !water && this.height < .8 && this.vy < 0) {
      const blend = (1-this.height/.8) * -Math.expm1(-18*dt);
      this.pitch += (this.groundPitch-this.pitch)*blend;
      this.roll += (this.groundRoll-this.roll)*blend;
    }
    r.x = x; r.z = z; r.road = road; r.d = road.d; r.lane = road.lane;
    r.speed = Math.hypot(this.vx,this.vz);
    this.forwardSpeed = this.vx*Math.sin(r.heading) - this.vz*Math.cos(r.heading);
    this.updatePropulsion(r,dt,turn);
  }
}
