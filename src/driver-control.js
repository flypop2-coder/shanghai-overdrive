import { MathUtils, Quaternion, Vector3 } from 'three';
import { doorwayPassage, footThroughDoor } from './driver-passage.js';
import { PedestrianTraversal } from './pedestrian-traversal.js';
import { steeringTravel } from './cockpit-steering.js';

const walkSpeed = 1.62, runSpeed = 4.45, transferTime = 2.9;
const up = new Vector3(0, 1, 0);
const smooth = (start, end, t) => MathUtils.smoothstep(t, start, end);
const angleTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export class CarDriver {
  constructor({ vehicle, door, avatar, surfaces, race, shadow }) {
    this.vehicle = vehicle;
    this.door = door;
    this.avatar = avatar;
    this.surfaces = surfaces;
    this.race = race;
    this.shadow = shadow;
    this.state = 'driving';
    this.t = 0; // 0 at the wheel, 1 standing beside the closed door.
    this.aperture = 0;
    this.latchProgress = 0;
    this.latchTarget = 0;
    this.approachLatch = false;
    this.approachPath = [];
    this.transferStartsOpen = false;
    this.elapsed = 0;
    this.lastSeatPose = -Infinity;
    this.lastSteer = 0;
    this.stride = 0;
    this.traversal=new PedestrianTraversal();
    this.walkOptions={allowActions:true,blocked:(x,z,y)=>this.blockedByVehicle(x,z,y)};
    this.stepFloors=[0,0];
    this.foot = { x: 0, y: 0, z: 0, heading: 0, speed: 0, d: 0, route: null, parked: race.player };
    this.size = vehicle.userData.car.dimensions;
    this.seat = new Vector3(...door.seat);
    const wheel = door.wheel ?? [this.seat.x, this.seat.y + .37, this.seat.z - .43];
    this.wheel = [wheel[0] - this.seat.x, wheel[1], wheel[2] - this.seat.z];
    this.wheelHub = new Vector3(...wheel);
    this.passage = doorwayPassage(door, this.size.x);
    this.sill = new Vector3(door.side * this.passage.inner, this.passage.sill + .015, this.passage.z + .12);
    this.movingWheel = [];
    this.brace = [];
    this.headroom = door.ceiling ?? this.size.y - .055;
    this.doorstep = new Vector3();
    this.seatBase = new Vector3();
    this.rotation = new Quaternion();
    this.local = new Vector3();
    this.openHandle = new Vector3();
    this.handle = [];
    this.plants = avatar.standingFeet?.map(() => new Vector3());
    this.landing = new Vector3();
    this.feet = [[], []];
    this.contactPoint = new Vector3();
    this.footfall = null;
    this.velocity = new Vector3();
  }

  get parked() { return this.state !== 'driving' && this.state !== 'stopping'; }
  get holdingCar() { return this.parked || this.latchProgress > 0 || this.latchTarget === 1; }
  get usingLatch() { return this.latchProgress !== this.latchTarget; }
  get onFoot() { return this.state === 'walking' || this.state === 'approaching'; }
  get cameraMix() { return smooth(0, .20, this.t); }

  seatAfterTeleport() {
    this.lift?.cancel();
    this.traversal.reset();
    this.state = 'driving';
    this.t = this.aperture = this.latchTarget = this.latchProgress = 0;
    this.approachLatch = this.queueTransfer = this.transferStartsOpen = false;
    this.approachPath.length = 0;
    this.foot.speed = 0;
    this.foot.boat = null;
    this.velocity.set(0, 0, 0);
    this.lastSeatPose = -Infinity;
    this.door.setOpen(0);
  }

  anchors() {
    this.seatBase.set(this.seat.x, 0, this.seat.z);
    this.vehicle.localToWorld(this.seatBase);
    this.doorstep.fromArray(this.door.outside);
    this.vehicle.localToWorld(this.doorstep);
  }

  carDistance() {
    return Math.hypot(this.foot.x - this.doorstep.x, this.foot.z - this.doorstep.z);
  }

  canEnter() {
    if (this.lift || this.traversal.busy || this.carDistance() > 1.75 || Math.abs(this.foot.y - this.doorstep.y) > .55) return false;
    const { x, y, z } = this.foot;
    this.vehicle.worldToLocal(this.local.set(x, y, z));
    return this.local.x * this.door.side > this.size.x * .39;
  }

  blockedByVehicle(x, z, y, includeOwn = true) {
    for (const p of this.race.streetVehicles ?? this.race.racers) {
      if ((p.player && !includeOwn) || Math.abs(y - p.road.y) > 1.85) continue;
      const dx = x - p.x, dz = z - p.z;
      const cos = Math.cos(p.heading), sin = Math.sin(p.heading);
      const wide = p.player ? this.size.x : p.car.width, long = p.player ? this.size.z : p.car.length;
      if (Math.abs(dx)+Math.abs(dz) > Math.max(7.5,(long+wide)*.72+1)) continue;
      // A capsule at the driver's feet against a rounded vehicle footprint.
      // Leave the mirror envelope above the waist out of the footprint.
      const u = Math.max(0, Math.abs(dx * cos + dz * sin) - (wide * .46 - .18));
      const v = Math.max(0, Math.abs(-dx * sin + dz * cos) - (long * .49 - .18));
      if (u * u + v * v < .36 * .36) return true;
    }
    if (includeOwn && this.door.hinge === 'swing' && this.aperture > .2 && this.onFoot &&
        Math.abs(y - this.vehicle.position.y) < 1.5) {
      const p = this.vehicle.worldToLocal(this.local.set(x,y,z));
      const [hx, , hz] = this.door.pivot;
      const end = this.door.getHandlePosition(this.openHandle);
      const dx = end.x-hx, dz = end.z-hz;
      const along = MathUtils.clamp(((p.x-hx)*dx+(p.z-hz)*dz)/(dx*dx+dz*dz), 0, 1.1);
      if (Math.hypot(p.x-hx-along*dx, p.z-hz-along*dz) < .20) return true;
    }
    return false;
  }

  beginExit() {
    const player = this.race.player;
    player.speed = player.yawRate = player.rearSlip = 0;
    this.race.revParked = true;
    this.race.boosting = this.race.drifting = false;
    this.anchors();
    const ground = this.surfaces.sample(this.doorstep.x, this.doorstep.z, this.doorstep.y);
    const midway = this.local.lerpVectors(this.seatBase, this.doorstep, .70);
    if (!ground || !this.surfaces.sample(midway.x, midway.z, midway.y) ||
        this.blockedByVehicle(this.doorstep.x, this.doorstep.z, ground.y, false)) {
      this.state = 'driving';
      this.race.notice('驾驶侧空间不足，请挪车后下车');
      return;
    }
    this.doorstep.y = ground.y;
    const standingHeading = player.heading - this.door.side * .65;
    this.plants?.forEach((point, i) => {
      point.fromArray(this.avatar.standingFeet[i]).applyAxisAngle(up, -standingHeading).add(this.doorstep);
      const sole = this.surfaces.sample(point.x, point.z, ground.y);
      point.fromArray(this.avatar.standingAnkles[i]).applyAxisAngle(up, -standingHeading).add(this.doorstep);
      point.y = sole?.y ?? ground.y;
    });
    Object.assign(this.foot, { x: this.doorstep.x, y: ground.y, z: this.doorstep.z,
      d: ground.s, route: ground.road, surface:ground.surface, heading: player.heading, speed: 0 });
    this.beginTransfer('exiting');
  }

  beginTransfer(state) {
    this.traversal.reset();
    this.transferStartsOpen = this.latchProgress === 1;
    this.latchProgress = this.latchTarget = 0;
    this.state = state;
  }

  approachDoor(latch) {
    this.approachLatch = latch;
    this.approachPath.length = 0;
    this.state = 'approaching';
    if (this.door.hinge !== 'swing' || this.aperture <= .2) return;
    const start = this.vehicle.worldToLocal(this.local.set(this.foot.x,this.foot.y,this.foot.z));
    const [hx, , hz] = this.door.pivot;
    const tip = this.door.getHandlePosition(this.openHandle);
    const dx = tip.x - hx, dz = tip.z - hz, length = Math.hypot(dx,dz);
    const signed = (x,z) => ((z-hz)*dx - (x-hx)*dz)/length;
    const [gx,,gz] = this.door.outside;
    const from = signed(start.x,start.z), to = signed(gx,gz);
    if (from * to >= 0) return;
    const crossing = from / (from-to);
    const along = ((MathUtils.lerp(start.x,gx,crossing)-hx)*dx +
      (MathUtils.lerp(start.z,gz,crossing)-hz)*dz) / (length*length);
    if (along < 0 || along > 1.1 + .22/length) return;
    // Round the free end of the open leaf on the same side as the walker
    // before switching sides. Keep both corners outside its swept edge.
    const ux = dx / length, uz = dz / length;
    for (const side of [Math.sign(from), Math.sign(to)]) {
      const p = new Vector3(hx + 1.1*dx + .28*ux - side*.28*uz, 0,
        hz + 1.1*dz + .28*uz + side*.28*ux);
      this.approachPath.push(this.vehicle.localToWorld(p));
    }
  }

  toggleDoor() {
    if (this.usingLatch) return false;
    if (this.state === 'walking') {
      if (!this.canEnter()) return false;
      this.approachDoor(true);
      return true;
    }
    if (this.state !== 'driving') return false;
    if (Math.abs(this.race.player.speed) > .15) {
      this.race.notice('停稳后可以开门');
      return false;
    }
    this.anchors();
    if (!this.latchProgress && !this.surfaces.sample(this.doorstep.x, this.doorstep.z, this.doorstep.y)) {
      this.race.notice('驾驶侧空间不足，请挪车后开门');
      return false;
    }
    this.race.player.speed = this.race.player.yawRate = this.race.player.rearSlip = 0;
    this.race.revParked = true;
    this.latchTarget = 1 - this.latchTarget;
    return true;
  }

  interact() {
    if (this.usingLatch) {
      this.queueTransfer = true;
      return true;
    }
    if (this.state === 'driving') {
      if (Math.abs(this.race.player.speed) > .15) this.state = 'stopping';
      else this.beginExit();
    } else if (this.state === 'stopping') this.state = 'driving';
    else if (this.state === 'walking') {
      if (!this.canEnter()) {
        this.race.notice('走到驾驶侧车门旁即可上车');
        return false;
      }
      this.approachDoor(false);
    } else return false;
    return true;
  }

  move(dx,dz,dt) {
    const f=this.foot;
    this.walkOptions.allowActions=this.state==='walking';
    const move=this.traversal.move(this.surfaces,f,dx,dz,dt,this.walkOptions);
    if(!move)return null;
    const {x,y,z,hit}=move;
    Object.assign(f,{x,y,z,route:hit.road,d:hit.s,surface:hit.surface,boat:hit.boat});
    return move.distance;
  }

  walk(dt, input, cameraHeading) {
    const f = this.foot;
    let vx, vz;
    if (this.state === 'approaching') {
      const next = this.approachPath[0] ?? this.doorstep;
      const dx = next.x - f.x, dz = next.z - f.z;
      const distance = Math.hypot(dx, dz);
      if (distance < .035) {
        if (this.approachPath.length) {
          this.approachPath.shift();
          return;
        }
        const targetHeading = this.race.player.heading + this.door.side * -.65;
        const turn = angleTo(f.heading, targetHeading);
        f.heading += turn * -Math.expm1(-dt * 14);
        this.velocity.set(0, 0, 0);
        f.speed = 0;
        if (Math.abs(turn) < .018) {
          if (this.approachLatch) {
            this.approachLatch = false;
            this.latchTarget = 1 - this.latchTarget;
            this.state = 'walking';
          } else this.beginTransfer('entering');
        }
        return;
      }
      const factor = Math.min(1.6, distance / dt) / distance;
      vx = dx * factor; vz = dz * factor;
      this.velocity.set(vx, 0, vz);
    } else {
      const x = input.walkX ?? 0, forward = input.walkForward ?? 0;
      const scale = (input.run ? runSpeed : walkSpeed) / Math.max(1, Math.hypot(x, forward));
      const sin = Math.sin(cameraHeading), cos = Math.cos(cameraHeading);
      vx = (x * cos + forward * sin) * scale;
      vz = (x * sin - forward * cos) * scale;
      const acceleration = x || forward ? 5.6 : 10;
      const dx = vx - this.velocity.x, dz = vz - this.velocity.z;
      const change = Math.min(1, acceleration * dt / (Math.hypot(dx, dz) || 1));
      this.velocity.x += dx * change; this.velocity.z += dz * change;
    }
    const dx = this.velocity.x * dt, dz = this.velocity.z * dt;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .13));
    const x = f.x, z = f.z;
    let metres = 0;
    for (let i = 0; i < steps; i++) {
      const distance = this.move(dx / steps, dz / steps, dt/steps);
      if (distance!==null) metres += distance;
      else if (this.state === 'approaching') {
        this.state = 'walking';
        this.velocity.set(0, 0, 0);
        this.race.notice('车门旁有障碍，请换个位置');
        break;
      } else {
        if(dx)metres += this.move(dx / steps, 0, 0) ?? 0;
        if(dz && !this.traversal.busy)metres += this.move(0, dz / steps, 0) ?? 0;
      }
    }
    f.speed = metres / dt;
    this.stride += metres;
    if (metres > 1e-5 || this.traversal.busy) {
      const wanted = this.traversal.pose?.heading ?? Math.atan2(f.x - x, z - f.z);
      f.heading += angleTo(f.heading, wanted) * -Math.expm1(-12 * dt);
    }
  }

  update(dt, input, cameraHeading, cockpit, sound) {
    this.footfall = null;
    this.elapsed += dt;
    if (this.state === 'stopping' && Math.abs(this.race.player.speed) <= .15) this.beginExit();
    if (!this.parked) this.anchors();
    if (this.state === 'driving' && this.latchTarget && (input.gas || input.reverse || input.brakeReverse || input.boost)) {
      this.latchTarget = 0;
    }
    if (this.usingLatch) {
      const travel = dt / .84;
      this.latchProgress += MathUtils.clamp(this.latchTarget - this.latchProgress, -travel, travel);
      if (!this.usingLatch && this.queueTransfer) {
        this.queueTransfer = false;
        this.interact();
      }
    }
    if (this.state === 'exiting' || this.state === 'entering') {
      const direction = this.state === 'exiting' ? 1 : -1;
      this.t = MathUtils.clamp(this.t + direction * dt / transferTime, 0, 1);
      if (this.t === 1 && direction > 0) {
        this.state = 'walking';
        this.foot.heading = this.race.player.heading - this.door.side * .65;
        this.velocity.set(0, 0, 0);
      } else if (this.t === 0 && direction < 0) this.state = 'driving';
    } else if (this.lift) this.lift.update(dt);
    else if (this.onFoot && !this.inTender && !this.usingLatch && dt > 0) this.walk(dt, input, cameraHeading);

    const t = this.t, seated = 1 - smooth(.46, .79, t);
    const reach = Math.max(this.usingLatch ? Math.sin(Math.PI * this.latchProgress) : 0,
      smooth(.005, .09, t) * (1 - smooth(.25, .40, t)) +
      smooth(.69, .80, t) * (1 - smooth(.94, 1, t)));
    const atWheel = smooth(.055, .25, t), outside = 1 - smooth(.79, .985, t);
    let aperture = atWheel * outside;
    if (this.transferStartsOpen && this.state === 'exiting') aperture = outside;
    if (this.transferStartsOpen && this.state === 'entering') aperture = atWheel;
    if (this.state === 'driving' || this.onFoot) aperture = smooth(0, 1, this.latchProgress);
    this.door.setOpen(aperture);
    if (aperture > 0 && this.aperture === 0) sound?.driverCue('open');
    if (aperture === 0 && this.aperture > 0) sound?.driverCue('close');
    this.aperture = aperture;
    const root = this.avatar.root;
    const swivel = -this.door.side * (1.02 * smooth(.24, .51, t) - 1.67 * smooth(.60, .86, t));
    if (this.onFoot) {
      const f = this.foot;
      root.position.set(f.x, f.y, f.z);
      root.rotation.set(0, -f.heading, 0);
    } else {
      const slide = smooth(.335, .735, t);
      root.position.lerpVectors(this.seatBase, this.doorstep, slide);
      if (t > .12 && t < .735) {
        const tuck = smooth(.12, .265, t) * (1 - smooth(.32, .45, t));
        const centre = (this.seat.z + this.door.outside[2]) / 2;
        // Draw the pelvis inward off the bolster before lifting it over
        // the sill. The shoulder can then clear the rear edge of the opening.
        this.local.set(-this.door.side * .080 * tuck, 0,
          4 * slide * (1-slide) * (this.passage.z + .085 - centre) - .07 * tuck);
        root.position.add(this.local.applyQuaternion(this.vehicle.quaternion));
      }
      root.quaternion.copy(this.vehicle.quaternion).multiply(this.rotation.setFromAxisAngle(up, swivel));
      this.rotation.setFromAxisAngle(up, -this.race.player.heading + swivel);
      root.quaternion.slerp(this.rotation, smooth(.42, .75, t));
    }
    this.avatar.setCockpit(cockpit && this.cameraMix < .025);
    if (reach && this.door.getHandlePosition) {
      this.door.getHandlePosition(this.local, t < .50);
      this.vehicle.localToWorld(this.local);
      root.worldToLocal(this.local).toArray(this.handle);
    }
    const transfer = t > 0 && t < 1;
    if (transfer) {
      this.plants?.forEach((point, i) => {
        this.vehicle.worldToLocal(this.landing.copy(point));
        footThroughDoor(this.local, this.door, this.passage, this.landing, i, t);
        root.worldToLocal(this.vehicle.localToWorld(this.local)).toArray(this.feet[i]);
      });
      root.worldToLocal(this.vehicle.localToWorld(this.local.copy(this.wheelHub))).toArray(this.movingWheel);
      root.worldToLocal(this.vehicle.localToWorld(this.local.copy(this.sill))).toArray(this.brace);
    }
    const turn = this.onFoot ? 0 : steeringTravel(this.race.player.frontAngle);
    const atRestSeat = !this.parked && !this.usingLatch && !reach;
    // The chassis transform always follows the physics tick. While driving
    // straight only the driver's slow breathing changes between steering inputs.
    if (!atRestSeat || this.elapsed - this.lastSeatPose >= .08 || Math.abs(turn - this.lastSteer) > .013) {
      this.lastSeatPose = atRestSeat ? this.elapsed : -Infinity;
      this.lastSteer = turn;
      let traversal=this.onFoot ? this.traversal.pose : null;
      if(this.onFoot && (traversal?.kind==='stairs' || (!traversal && this.traversal.nearStair>0)) &&
          this.surfaces.sole && this.avatar.getFootPoint){
        for(const [i,side] of ['left','right'].entries()){
          const point=this.avatar.getFootPoint(side,this.contactPoint);
          this.stepFloors[i]=this.surfaces.sole(point.x,point.z,this.traversal.last.support)-root.position.y;
        }
        if(!traversal && Math.max(...this.stepFloors.map(Math.abs))>.026){
          traversal={kind:'stairs',phase:1,rise:this.stepFloors[0]-this.stepFloors[1],lead:this.traversal.lead};
        }
        if(traversal)traversal.groundFeet=this.stepFloors;
      }
      const gait = this.avatar.pose({
        traversal,
        seat: seated, hipAboveOrigin: this.seat.y, headroom: this.headroom,
        floorHeight: this.passage.floor, leftPedal: this.passage.leftPedal,
        passage: this.onFoot ? undefined : this.passage, vehicle: this.vehicle,
        liftHip: Math.max(0, this.passage.sill + .145 - this.seat.y) *
          smooth(.275, .385, t) * (1 - smooth(.55, .72, t)),
        wheel: transfer ? this.movingWheel : this.wheel, wheelFit: this.onFoot ? undefined : this.door.wheelFit,
        brace: transfer ? this.brace : undefined,
        braceWeight: smooth(.30, .40, t) * (1 - smooth(.62, .75, t)),
        doorSide: this.door.side, swivel, stepOut: this.onFoot ? undefined : t, reach,
        handle: reach && this.handle.length ? this.handle : undefined,
        feet: transfer && this.plants ? this.feet : undefined,
        stride: this.stride, speed: this.onFoot ? this.foot.speed : 0, time: this.elapsed, turn,
      });
      if (this.onFoot && gait?.footfall) {
        const p = this.avatar.getFootPoint(gait.footfall, this.contactPoint);
        const ground = this.surfaces.sample(p.x, p.z, this.foot.y);
        p.y = (ground?.y ?? this.foot.y) + .018;
        this.footfall = {position:p, side:gait.footfall, speed:this.foot.speed,
          surface:ground?.surface ?? this.foot.surface ?? 'paving'};
      }
    }
    this.shadow.update(this.elapsed, smooth(.48, .76, t));
  }

  actionText() {
    switch (this.state) {
      case 'stopping': return '取消停车';
      case 'exiting': return this.t < .28 ? '开门中' : this.t > .78 ? '关门中' : '下车中';
      case 'entering': return this.t > .77 ? '开门中' : this.t < .28 ? '关门中' : '上车中';
      case 'approaching': return '走向车门';
      case 'walking': return this.canEnter() ? '上车' : '座驾 ' + Math.round(this.carDistance()) + ' 米';
      default: return Math.abs(this.race.player.speed) > .15 ? '停车下车' : '下车';
    }
  }

  dispose() {
    this.lift?.cancel();
    this.avatar.dispose();
    this.door.dispose();
    this.shadow.dispose();
  }
}
