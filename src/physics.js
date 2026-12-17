import {collideVehicles,railImpulse,settleContactGroup} from './vehicle-contact.js';
import { FlightState } from './flight.js';
import { ArmorFlightState } from './armor-flight.js';
import { Powertrain } from './powertrain.js';
import {
  advanceCar,
  opponentSteering,
  startingPose,
} from './steering.js';
import { RoadBoundaries } from './road-boundaries.js';
import { drivePastFinish } from './finish-drive.js';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const reverseLimit = 30 / 3.6;
function flightFor(car, y) {
  return car.armor ? new ArmorFlightState(y) : new FlightState(y);
}

function fullThrottleAcceleration(car, speed, top) {
  const curve = car.accelerationCurve;
  if (curve) {
    const kmh = speed * 3.6;
    for (let i = 1; i < curve.length; i++) {
      const [high, end] = curve[i];
      if (kmh <= high) {
        const [low, start] = curve[i - 1];
        return start + (end - start) * (kmh - low) / (high - low);
      }
    }
    return curve.at(-1)[1];
  }
  const ratio = clamp(speed / top, 0, 1);
  return ((car.accelTo ?? 100) / (3.6 * car.accel)) * (1 - 0.83 * ratio ** 1.35);
}
// Kerb-to-kerb width can include marked cycle space or parking. Keep starting
// positions and the opponents' racing lines inside the motor-vehicle portion.
function motorEdges(course, s) {
  const cross = course.carriageway?.(s);
  if (cross) return [cross.left + cross.leftMargin, cross.right - cross.rightMargin];
  const half = course.section?.(s)[2] ?? 8.25;
  return [-half, half];
}

export class RaceState {
  constructor(
    course,
    entrants,
    layouts,
    boundaries = new RoadBoundaries(course),
    playerCourse = course,
    engineFor = car => new Powertrain(car.id),
  ) {
    this.course = course;
    this.playerCourse = playerCourse;
    this.playerBoundaries = playerCourse === course ? boundaries : playerCourse;
    this.boundaries = boundaries;
    this.car = entrants[0];
    this.time = 0;
    this.result = null;
    this.hits = 0;
    this.contactReports = new WeakMap();
    this.driftDistance = 0;
    this.driftRun = 0;
    this.nitroUsed = 0;
    this.flash = '';
    const lanes = [-2.8, 2.75, -3.6, 1.7];
    const gridLane = (i, car) => {
      const s = 7.5 * i;
      const measuredLane = course.id !== 'shanghai-circuit' && course.trafficLane?.(s, false, i);
      if (Number.isFinite(measuredLane)) return measuredLane;
      const [left, right] = motorEdges(course, s);
      const center = (left + right) / 2, clearance = car.width / 2 + .4;
      return clamp(lanes[i % lanes.length], Math.min(center, left + clearance), Math.max(center, right - clearance));
    };
    const gridPose = (car, i) => {
      const slot = course.data?.startingGrid?.[entrants.length - 1 - i];
      if (!slot) return startingPose(course, 7.5 * i, gridLane(i, car), layouts[i]);
      const station = slot.front - (car.length ?? 4.7) / 2 - .15;
      return startingPose(course, station, slot.lane, layouts[i]);
    };
    this.racers = entrants.map((car, i) => ({
      ...gridPose(car, i),
      car,
      id: car.entrantId ?? car.id,
      model: car.id,
      player: i === 0,
      skill: [1, 0.88, 0.94, 0.99][i % 4],
      seed: [0, 2.3, 5.9, 9.1][i % 4] + Math.floor(i / 4) * 1.71,
      speed: 0,
      engine: engineFor(car),
    }));
    for (const opponent of this.racers.slice(1))
      opponent.guideLane = opponent.lane;
    if (this.car.aircraft) this.player.flight = flightFor(this.car,this.player.road.y);
    this.nitro = 100;
    this.cooldown = 0;
    this.noticeTime = 0;
    this.steer = 0;
    this.drifting = false;
    this.touchDriftTime = 0;
    this.boosting = false;
    this.boostLocked = false;
    this.revParked = false;
    this.keepBarrierSpeed = false;
    this.keepVehicleSpeed = false;
  }
  teleportPlayer({road, s, point}) {
    const drive = this.playerCourse, p = this.player;
    drive.track(road, s, point.x, point.z);
    if (drive.destination) {
      drive.reroute();
      drive.startDistance = drive.plan.length;
    }
    const next = drive.plan?.legs[0];
    const reverse = (next?.road === road.id && next.to < next.from) ||
      (road.local && !road.forward && !!road.opposing);
    const lane = road.trafficLane?.(s, reverse) ?? 0;
    Object.assign(p, startingPose(road, s, lane, p.axles));
    if (reverse) p.heading += Math.PI;
    p.speed = 0;
    delete p.oppositeRoad;
    p.road = drive.track(road, s, p.x, p.z);
    p.engine = new Powertrain(p.id);
    if (p.flight) p.flight = flightFor(p.car,p.road.y);
    this.steer = this.touchDriftTime = this.driftRun = this.cooldown = 0;
    this.contactReports = new WeakMap();
    this.drifting = this.boosting = this.revParked = false;
    this.notice('已传送到所选道路');
  }
  get player() {
    return this.racers[0];
  }
  get rank() {
    const progress = this.playerCourse.eventRoad ? this.playerCourse.eventStation : this.player.d;
    return (
      1 +
      this.racers
        .slice(1)
        .filter((a) => a.finish != null || a.d > progress).length
    );
  }
  notice(text) {
    this.flash = text;
    this.noticeTime = 1.15;
  }
  updateSteeringInput(dt, keys) {
    let turn = Number.isFinite(keys.tilt) ? clamp(keys.tilt, -1, 1) : 0;
    if (keys.left || keys.right)
      turn = Number(!!keys.right) - Number(!!keys.left);
    const inputStep = dt * (turn === 0 ? 5.2 : 4.2);
    this.steer += clamp(turn - this.steer, -inputStep, inputStep);
    return turn;
  }
  steerOnGrid(dt, keys) {
    if (this.player.flight) return;
    const turn = this.updateSteeringInput(dt, keys);
    const neutral = this.selectNeutral(keys);
    this.player.engine.update(0, Number(!!keys.freeRev), false, false, dt, false, neutral);
    advanceCar(this.playerCourse, this.player, turn, false, dt, keys.left || keys.right);
  }
  selectNeutral(keys) {
    if (keys.freeRev) {
      if (this.player.speed === 0) this.revParked = true;
      return true;
    }
    if (keys.gas || keys.reverse || keys.brakeReverse || keys.boost) this.revParked = false;
    return this.revParked;
  }
  updatePlayerSpeed(dt, manualGas, auto, reverse, braking, poweredSlide, cruiseSpeed, analogThrottle, serviceBrake) {
    const p = this.player;
    if (p.speed < 0 || (reverse && p.speed === 0)) {
      // Release to coast in manual throttle, or slow to a stop before driving forward.
      let acceleration = auto || manualGas ? 15 : 5.8;
      if (braking) acceleration = 31;
      if (reverse)
        acceleration = -6.4 * (1 - (0.65 * Math.abs(p.speed)) / reverseLimit);
      p.speed = clamp(p.speed + acceleration * dt, Math.min(-reverseLimit,p.speed), 0);
      return reverse ? 1 : 0;
    }
    const top = this.car.top / 3.6,
      gas = auto || manualGas || this.boosting;
    const power = fullThrottleAcceleration(this.car,p.speed,top);
    const coast = 4.8;
    // A cruise controller can supply just enough torque to overcome drag.
    // Alternating full gas and lift at frame rate also fires false exhaust pops.
    const cruise = Number.isFinite(cruiseSpeed) && !braking && !reverse;
    let pedal = cruise ? clamp((coast+2*(cruiseSpeed-p.speed))/(coast+power),0,1) : Number(!!gas);
    if(Number.isFinite(analogThrottle))pedal=clamp(analogThrottle,0,1);
    let acceleration = pedal*(coast+power)-coast;
    if (this.boosting) acceleration += 18;
    if (braking) {
      const slideDrag = 5.5 + Math.min(5, p.speed * 0.085);
      if (poweredSlide) {
        // Drive torque keeps the rear tyres sliding. Full lock settles into a
        // tight circle and a shallower steering angle carries more speed.
        const curvature = Math.max(0.035, Math.abs(Math.tan(p.frontAngle)) / p.axles.wheelbase);
        const slideSpeed = Math.min(top * 0.8, Math.sqrt((30 * this.car.grip) / (91 * curvature)));
        acceleration = clamp((slideSpeed - p.speed) * 1.6, -slideDrag, acceleration);
      } else {
        acceleration = serviceBrake>0 ? -31*clamp(serviceBrake,0,1) : this.drifting ? -slideDrag : -31;
      }
    } else if (auto && !manualGas && !this.boosting) {
      const cornerPace =
        this.playerCourse.cornerSpeed(p.d) * Math.sqrt(this.car.grip / 91);
      acceleration = Math.min(
        acceleration,
        Math.max(-22, (cornerPace - p.speed) * 2),
      );
      pedal = clamp((acceleration+coast)/(power+coast),0,1);
    }
    const cap = top * (this.boosting ? 1.18 : 1);
    if (p.speed > cap)
      acceleration = Math.min(acceleration, -8 - (p.speed - cap) * 0.55);
    // Hold the limiter without oscillating around it. After a boost, bleed
    // surplus speed progressively instead of snapping to the normal limit.
    p.speed = clamp(p.speed + acceleration * dt, 0, Math.max(cap, p.speed));
    return poweredSlide ? 1 : p.speed > cap ? 0 : pedal;
  }
  drivePlayer(dt, keys, auto, turn) {
    const p = this.player;
    const neutral = this.selectNeutral(keys);
    const manualGas = keys.gas && !neutral;
    const autoGas = auto && !neutral && !this.playerCourse.parkingArea;
    const reverseInput = keys.brakeReverse || keys.reverse;
    const reverse = !!reverseInput && !neutral && !keys.gas && !keys.brake && !keys.handbrake;
    const braking = !!(keys.serviceBrake>0 || keys.brake || keys.handbrake || (reverseInput && (!reverse || p.speed > 0)));
    // On a phone the service brake doubles as the drift control. Allow a tap
    // for trail braking, and require a deliberate turn and hold to break grip.
    const touchTurn = Math.abs(turn) > (this.drifting ? 0.18 : 0.38);
    const driftHold = 0.16;
    this.touchDriftTime = keys.brake && touchTurn ? Math.min(driftHold, this.touchDriftTime + dt) : 0;
    const driftBrake = this.car.twoWheeler
      ? braking
      : keys.handbrake || (manualGas && keys.brakeReverse) || this.touchDriftTime >= driftHold;
    const wheelCommitted = !(keys.left || keys.right) || Math.abs(p.frontAngle) > .055;
    const steeringBrake =
      braking && driftBrake && !keys.reverse && Math.abs(turn) > 0.12 && Math.abs(this.steer) > 0.12 && wheelCommitted;
    // S overrides automatic throttle so it can stop and back up even with
    // steering held. Space and the touch brake can use automatic throttle in a turn.
    const poweredSlide = steeringBrake && p.speed >= 0 && (manualGas || (autoGas && !reverseInput));
    // A driven rear axle breaks traction earlier and can sustain slip through
    // a tight, slow part of the arc. A stationary car earns no drift distance.
    const rollingThreshold = Math.min(8, (this.car.top / 3.6) * 0.45);
    const engageSpeed = rollingThreshold * (poweredSlide ? 0.6 : 1);
    const releaseSpeed = poweredSlide ? 0.6 : rollingThreshold * (5.5 / 8);
    this.drifting = steeringBrake && p.speed >= (this.drifting ? releaseSpeed : engageSpeed);
    if (!keys.boost) this.boostLocked = false;
    if (this.nitro <= 0.1) this.boostLocked = true;
    this.boosting =
      !!keys.boost &&
      !neutral &&
      !this.boostLocked &&
      this.nitro > 0.1 &&
      !braking &&
      !reverseInput &&
      p.speed >= 0;
    if (this.boosting) {
      this.nitro = Math.max(0, this.nitro - 25 * dt);
      this.nitroUsed += dt;
    }
    const pedal = this.updatePlayerSpeed(dt, manualGas, autoGas, reverse, braking, poweredSlide, neutral ? undefined : keys.cruiseSpeed,neutral ? 0 : keys.throttle,keys.serviceBrake);
    const oldX = p.x,
      oldZ = p.z, oldHeading = p.heading;
    advanceCar(this.playerCourse, p, turn, this.drifting, dt, keys.left || keys.right);
    const backStop = (this.playerCourse.eventRoad && !this.playerCourse.outsideEvent
      ? this.course.pavementStart : this.playerCourse.pavementStart) + this.car.length / 2;
    if (p.d < backStop) {
      p.d = backStop;
      p.road = this.playerCourse.at(backStop);
      p.x = p.road.x - p.road.tz * p.lane;
      p.z = p.road.z + p.road.tx * p.lane;
      if(!this.keepBarrierSpeed)railImpulse(p,-p.road.tx,-p.road.tz);
    }
    this.resolveRail(p,this.playerBoundaries,{x:oldX,z:oldZ,heading:oldHeading});
    let recharge = p.speed > 10 ? 2.7 * dt : 0;
    if (this.drifting) {
      const metres =
        Math.hypot(p.x - oldX, p.z - oldZ) *
        Math.min(1, Math.abs(p.rearSlip) / 0.12);
      this.driftRun += metres;
      this.driftDistance += metres;
      recharge = Math.min(20 * dt, metres * 1.35);
    } else this.driftRun = 0;
    if (!this.boosting) this.nitro = Math.min(100, this.nitro + recharge);
    // A brake or contact can bring the car to rest on the last frame of a rev.
    if (keys.freeRev && p.speed === 0) this.revParked = true;
    p.engine.update(
      p.speed,
      neutral ? Number(!!keys.freeRev) : pedal,
      braking && !poweredSlide,
      this.drifting,
      dt,
      p.speed < 0 || (reverse && p.speed === 0),
      neutral,
    );
  }
  noteContact(label,closing,key,threshold=.75) {
    let report=this.contactReports.get(key);
    if(!report || this.time-report.time>.18){
      report={time:this.time,counted:false};
      this.contactReports.set(key,report);
    }
    report.time=this.time;
    if(closing<threshold || report.counted || this.cooldown>0)return;
    report.counted=true;
    this.hits++;
    this.cooldown=.7;
    this.notice(label);
  }
  resolveRail(r,boundary,previous) {
    let closing=0,touched=false;
    const speed=Math.abs(r.speed);
    boundary.resolve(r,previous,(nx,nz,wall)=>{
      touched=true;
      if(r.player && this.keepBarrierSpeed){
        const direction=r.heading+(r.rearSlip??0);
        closing=Math.max(closing,r.speed*(Math.sin(direction)*nx-Math.cos(direction)*nz));
      }else closing=Math.max(closing,railImpulse(r,nx,nz,wall));
    });
    // Contact constraints run even for a slow rub. Score damage only on a
    // significant normal impact or a fast scrape, once per continuous touch.
    if(r.player && touched)this.noteContact('擦碰护栏',closing,boundary,speed>12 ? .75 : 3);
  }
  projectBody(r,course,boundary) {
    r.road=course.project(r.x,r.z,r.d);
    r.d=r.road.d;
    r.lane=r.road.lane;
    this.resolveRail(r,boundary);
  }
  vehicleContact(a,b,dt,parked=false,traffic=false) {
    const fixedA=a.player && parked;
    const closing=collideVehicles(a,b,dt,{fixedA,traffic,keepSpeed:a.player && this.keepVehicleSpeed});
    if(closing===null)return;
    if(!fixedA)this.projectBody(a,a.player?this.playerCourse:this.course,a.player?this.playerBoundaries:this.boundaries);
    if(!traffic)this.projectBody(b,this.course,this.boundaries);
    if(a.player)this.noteContact('车身擦碰',closing,b);
    return true;
  }
  streetContacts(traffic,exhibits,dt,parked) {
    const p=this.player;
    let pairs;
    for(const fleet of [traffic,exhibits]){
      if(!fleet)continue;
      for(const other of fleet){
        if(this.vehicleContact(p,other,dt,parked,true))(pairs??=[]).push([p,other]);
      }
    }
    if(pairs?.length>1){
      const moved=settleContactGroup(pairs,dt,parked?p:null,this.keepVehicleSpeed?p:null);
      if(moved.has(p))this.projectBody(p,this.playerCourse,this.playerBoundaries);
    }
  }
  contactStep() {
    // Bound translation across a thin body in one detection pass, including
    // a crossing motorbike at high speed. Ordinary city speeds remain at 60 Hz.
    let interval=1/60;
    for(const r of this.racers){
      if(r.flight)continue;
      const edge=Math.min(.85,r.car.width*.44);
      const rate=Math.hypot(r.speed,r.sideSpeed??0)+Math.abs(r.yawRate??0)*r.car.length*.5;
      if(rate>0)interval=Math.min(interval,edge/rate);
    }
    return interval;
  }
  step(dt, keys, auto = true, parked = false) {
    if (this.result) return;
    this.time += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.noticeTime = Math.max(0, this.noticeTime - dt);
    const p = this.player;
    const old = p.d;
    const wasOutside = this.playerCourse.outsideEvent;
    if (parked) {
      p.buttonHold = 0;
      this.boosting = this.drifting = false;
      this.driftRun = this.touchDriftTime = 0;
      p.engine.update(0, 0, false, false, dt, false, true);
    } else {
      const turn = this.updateSteeringInput(dt, keys);
      if (p.flight) p.flight.step(p, this.playerCourse, this.flightSpace, keys, turn, dt);
      else this.drivePlayer(dt, keys, auto, turn);
    }
    const atFinish = !p.flight || Math.hypot(p.x-p.road.x,p.z-p.road.z) < 35;
    if (!parked && p.finish == null && !wasOutside && !this.playerCourse.outsideEvent && p.d >= this.course.length && atFinish)
      p.finish =
        this.time -
        dt *
          clamp((p.d - this.course.length) / Math.max(0.001, p.d - old), 0, 1);
    for (let i = 1; i < this.racers.length; i++) {
      const a = this.racers[i];
      if (a.finish != null) {
        drivePastFinish(this.course,a,dt,this.racers);
        continue;
      }
      const tuning = a.car.rival;
      const cap = tuning ? tuning.speed : Math.min(this.car.top, a.car.top);
      const corner = tuning?.corner ?? (Math.sqrt(a.car.grip / 91) * a.skill);
      const preview = Math.min(26, 6 + a.speed * .38);
      const curvePace = tuning ? Math.min(this.course.cornerSpeed(a.d),this.course.cornerSpeed(a.d+preview)) : this.course.cornerSpeed(a.d);
      const cornerTarget = curvePace * corner;
      let target = Math.min(cap / 3.6 * (tuning ? 1 : a.skill), cornerTarget);
      // Brake when the closing distance exceeds the remaining bumper gap.
      // A pass remains available as soon as the two body widths clear.
      for(const other of this.racers){
        if(other===a || other.flight || other.finish!=null || (other.player && this.playerCourse.outsideEvent))continue;
        const ahead=other.d-a.d;
        if(ahead<=0 || ahead>80 || Math.abs(other.lane-a.lane)>(other.car.width+a.car.width)*.5+.18)continue;
        const leadingSpeed=Math.max(0,other.speed*Math.cos(other.heading-a.heading));
        const closing=a.speed-leadingSpeed,gap=ahead-(a.car.length+other.car.length)*.5;
        if(closing>1 && gap<closing*.45+closing*closing/24){
          target=Math.min(target,leadingSpeed+Math.max(0,gap-1)*.55);
        }
      }
      const headingError=Math.atan2(Math.sin(a.heading-a.road.heading),Math.cos(a.heading-a.road.heading));
      // After a crash, a nose against a rail cannot turn by applying more gas.
      // Back up under opposite lock, then drive toward the racing line again.
      if(!a.backing && Math.abs(headingError)>.62 && Math.abs(a.speed)<1.2){
        a.blockedTime=(a.blockedTime??0)+dt;
        if(a.blockedTime>.32){a.backing=1.45;a.reverseRack=Math.sign(headingError);}
      }else a.blockedTime=0;
      if(a.backing){
        a.backing=Math.max(0,a.backing-dt);
        if(Math.abs(headingError)<.25)a.backing=0;
      }
      const power = (tuning?.acceleration ?? 11.5) * (1 - .77 * clamp(a.speed / Math.max(.01,target),0,1));
      const acceleration = a.backing ? clamp((-4.4-a.speed)*3,-7,5) : clamp((target-a.speed)*2,-22,power);
      a.speed = clamp(a.speed + acceleration*dt, Math.min(a.backing?-4.4:0,a.speed), Math.max(a.speed,Math.min(cap,a.car.top) / 3.6));
      a.engine.update(a.speed,clamp((acceleration+4.8)/(power+4.8),0,1),false,false,dt,a.speed<0);
      let line = Math.sin(a.d / (102 + i * 28) + a.seed) * 3.7;
      for (const other of this.racers) {
        if (
          other === a || (other.player && this.playerCourse.outsideEvent) ||
          other.d < a.d ||
          other.d - a.d > 17 ||
          Math.abs(other.lane - a.lane) > 2.5
        )
          continue;
        line = other.lane > 0 ? -4.1 : 4.1;
        break;
      }
      const ahead = [0, 12, 28, 48].map((offset) => motorEdges(this.course, a.d + offset));
      const left = Math.max(...ahead.map(([l]) => l)), right = Math.min(...ahead.map(([, r]) => r));
      const half = Math.max(0, (right - left) / 2), middle = (right + left) / 2;
      const limit = Math.max(0, half - a.car.width / 2 - .65);
      if (tuning) {
        // Set up for narrow junctions before reaching their kerbs; taking a
        // full overtaking line into a right-angle street wastes the turning radius.
        const scale = clamp((curvePace - 18) / 29, 0, 1) * clamp((half - 2.7) / 3.5, 0, 1);
        line *= scale;
      }
      line = middle + clamp(line, -limit, limit);
      // While cars overlap longitudinally, leave the neighbouring car its
      // current lane, including a faster driver arriving from behind.
      let freeLeft=middle-limit,freeRight=middle+limit;
      for(const other of this.racers){
        if(other===a || other.finish!=null || (other.player && (this.playerCourse.outsideEvent || other.flight)))continue;
        const delta=other.d-a.d;
        const closing=delta>=0 ? a.speed-other.speed : other.speed-a.speed;
        const window=(a.car.length+other.car.length)*.5+5+clamp(closing,0,40)*1.1;
        const separation=a.lane-other.lane;
        if(Math.abs(delta)>window || Math.abs(separation)<.35)continue;
        const space=(a.car.width+other.car.width)*.5+.5;
        if(separation<0)freeRight=Math.min(freeRight,other.lane-space);
        else freeLeft=Math.max(freeLeft,other.lane+space);
      }
      if(freeLeft<=freeRight)line=clamp(line,freeLeft,freeRight);
      a.guideLane += clamp(line - a.guideLane, -2.5 * dt, 2.5 * dt);
      const before = a.d;
      advanceCar(this.course, a, a.backing?a.reverseRack:opponentSteering(this.course, a), false, dt);
      this.resolveRail(a,this.boundaries);
      if (a.d >= this.course.length) {
        a.finish =
          this.time -
          dt *
            clamp(
              (a.d - this.course.length) / Math.max(0.001, a.d - before),
              0,
              1,
            );
        continue;
      }
    }
    let contacts;
    for(let i=0;i<this.racers.length-1;i++){
      const a=this.racers[i];
      if(a.finish!=null || (a.player && (a.flight || this.playerCourse.outsideEvent)))continue;
      for(let j=i+1;j<this.racers.length;j++){
        const b=this.racers[j];
        if(b.finish==null && this.vehicleContact(a,b,dt,parked)) (contacts??=[]).push([a,b]);
      }
    }
    if(contacts?.length>1){
      const moved=settleContactGroup(contacts,dt,parked?p:null,this.keepVehicleSpeed?p:null);
      for(const r of moved)this.projectBody(r,r.player?this.playerCourse:this.course,r.player?this.playerBoundaries:this.boundaries);
    }
    if (p.finish != null) {
      this.result = {
        rank:
          1 +
          this.racers
            .slice(1)
            .filter((a) => a.finish != null && a.finish <= p.finish).length,
        time: p.finish,
        id: this.car.id,
        drift: Math.round(this.driftDistance),
        hits: this.hits,
        date: new Date().toISOString(),
      };
    }
  }
}
