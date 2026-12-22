import { additions, x2SpinDirections } from './fleet.js';

// Road-car data and explicitly modelled limits are credited per vehicle in the sound library.
// Gear speeds are tuned for the course.
export const engines = {
  ...Object.fromEntries(additions.map(c => [c.id, c.powertrain])),
  sf90: {
    cylinders: 8,
    idle: 1050,
    redline: 8000,
    shiftTime: 0.112,
    gearSpeeds: [77, 112, 149, 182, 219, 259, 299, 354],
    turboCount: 2,
    electric: 0.7,
  },
  jesko: {
    cylinders: 8,
    idle: 930,
    redline: 8500,
    shiftTime: 0.072,
    gearSpeeds: [86, 123, 162, 202, 245, 292, 342, 402, 475],
    turboCount: 2,
    electric: 0,
  },
  812: {
    cylinders: 12,
    idle: 900,
    redline: 8900,
    shiftTime: 0.136,
    gearSpeeds: [84, 121, 160, 201, 244, 295, 365],
    turboCount: 0,
    electric: 0,
  },
  revuelto: {
    cylinders: 12,
    idle: 1050,
    redline: 9500,
    shiftTime: 0.095,
    gearSpeeds: [80, 119, 158, 196, 235, 280, 325, 385],
    turboCount: 0,
    electric: 1,
  },
};

// Full-throttle neutral sweep, 90% lift-off decay, first-gear clutch bite and
// exhaust attack are game calibrations. The Jesko sweep is anchored to the
// manufacturer's 1,050–7,800 rpm / 0.213 s neutral demonstration (MVVBJG6Nt_I).
const revResponses = {
  jesko:    { sweep: .217, decay90: .43, bite: 3100, bark: 1.16, neutralLimit: 7800 },
  gt3:      { sweep: .49,  decay90: .58, bite: 3400, bark: 1.17 },
  '812':    { sweep: .57,  decay90: .70, bite: 3250, bark: 1.32 },
  revuelto: { sweep: .53,  decay90: .66, bite: 2700, bark: 1.20 },
  sf90:     { sweep: .60,  decay90: .65, bite: 2550, bark: .94 },
  f488:     { sweep: .69,  decay90: .73, bite: 2850, bark: .86 },
  laferrari: { sweep: .47,  decay90: .62, bite: 2400, bark: 1.24 },
  senna:    { sweep: .54,  decay90: .60, bite: 3020, bark: 1.11 },
  p918:     { sweep: .46,  decay90: .57, bite: 2500, bark: 1.05 },
  p1:       { sweep: .64,  decay90: .68, bite: 2680, bark: .99 },
  veyron:   { sweep: 1.02, decay90: .88, bite: 2500, bark: .69 },
  chiron:   { sweep: .89,  decay90: .83, bite: 2730, bark: .78 },
  zonda:    { sweep: .40,  decay90: .52, bite: 3600, bark: 1.36 },
  zx820rr:  { sweep: .36,  decay90: .48, bite: 4300, bark: 1.07 },
};

const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
// The free-rev limiter resumes injection at 99.2% of its stationary limit.
const resumeRatio = .992, cutTarget = .92, cutRate = 2.7;
const cutDuration = Math.log((1-cutTarget)/(resumeRatio-cutTarget))/cutRate;
// Small installation and trim differences spread the blade tones in a hover.
// These are game mix values. The public flight recording has no motor telemetry.
const x2HoverTrim = [0.988, 1.009, 0.995, 1.017, 0.983, 1.004, 0.998, 1.006];
export class Powertrain {
  constructor(id) {
    this.spec = engines[id];
    this.revResponse = revResponses[id];
    this.neutralLimit = this.revResponse?.neutralLimit ?? this.spec.redline;
    this.freeRevEffort = 0;
    this.gear = 1;
    this.rpm = this.spec.idle;
    this.load = 0;
    this.fuelCut = 0;
    this.neutralCut = false;
    this.refirePeriod = 0;
    this.refireIn = 0;
    this.pedal = 0;
    this.regen = 0;
    this.speedKmh = 0;
    this.shift = 0;
    this.shiftDirection = 0;
    this.shiftRemaining = 0;
    this.shiftLock = 0;
    if (this.spec.rotorcraft) this.rotorSpeeds = new Float32Array(x2SpinDirections.length);
  }
  updateRotors(speed, thrust, dt, pitch = 0, roll = 0, yaw = 0) {
    this.speedKmh = Math.abs(speed) * 3.6;
    this.pedal = thrust;
    this.load += (thrust - this.load) * -Math.expm1(-dt * 4.5);
    // Map the controller's collective to the recorded blade-passage range.
    // Drive both the visual blades and the acoustic pulses from these speeds.
    const collective = this.spec.redline * Math.sqrt(thrust) * (1 + 0.38 * (1 - thrust));
    // Electric spin-up can respond quickly below flying RPM. Blend back to
    // the normal governor as the rotors reach their working range.
    const spinUp = collective > this.rpm ? clamp((.84 - this.rpm / this.spec.redline) / .12, 0, 1) : 0;
    const response = -Math.expm1(-dt * (thrust ? 2.5 + 2.7 * spinUp : 1.95));
    let sum = 0;
    for (let i = 0; i < this.rotorSpeeds.length; i++) {
      const fore = i < 4 ? 1 : -1;
      const side = (i >> 1) % 2 ? 1 : -1;
      const trim = x2HoverTrim[i] + fore * pitch * 0.22 + side * roll * 0.15 + x2SpinDirections[i] * yaw * 0.018;
      const target = Math.min(this.spec.redline, collective * trim);
      this.rotorSpeeds[i] += (target - this.rotorSpeeds[i]) * response;
      sum += this.rotorSpeeds[i];
    }
    this.rpm = sum / this.rotorSpeeds.length;
  }
  updateThrusters(speed, thrust, dt) {
    this.speedKmh = Math.abs(speed)*3.6;
    this.pedal = thrust;
    this.load += (thrust-this.load)*-Math.expm1(-dt*8);
    this.rpm = 0;
  }
  updateFreeRev(dt) {
    const { idle } = this.spec, limit = this.neutralLimit, range = limit - idle;
    const { sweep, decay90 } = this.revResponse;
    const start = this.rpm;
    const target = idle + range * this.pedal * (1 + .08 * this.pedal ** 12);
    // Bound crank acceleration, then taper the last 24% of the approach to
    // target. With 8% overshoot the time to the limiter is exactly 'sweep'.
    const acceleration = range * (.84 + .24 * Math.log(3)) / sweep;
    const riseRate = acceleration / (.24 * range);
    let remaining = dt;
    if (target <= limit) this.neutralCut = false;
    else if (this.rpm >= limit) this.neutralCut = true;
    if (target < this.rpm && !this.neutralCut) {
      this.rpm += (target - this.rpm) * -Math.expm1(-dt * Math.LN10 / decay90);
    } else {
      if (!this.neutralCut) {
        const linearTime = Math.min(dt, Math.max(0, (target - .24 * range - this.rpm) / acceleration));
        this.rpm += acceleration * linearTime;
        remaining -= linearTime;
      }
      if (target <= limit) {
        this.rpm += (target - this.rpm) * -Math.expm1(-riseRate * remaining);
      } else {
        // Account for fractional cut/recovery frames, including selecting
        // neutral above a car's stationary limiter while it is still moving.
        let cutSeconds = 0;
        while (remaining > 1e-8) {
          const aim = this.neutralCut ? limit * cutTarget : target;
          const boundary = this.neutralCut ? limit * resumeRatio : limit;
          const rate = this.neutralCut ? cutRate : riseRate;
          const crossing = Math.max(0, Math.log((aim - this.rpm) / (aim - boundary)) / rate);
          const elapsed = Math.min(crossing, remaining);
          if (this.neutralCut) cutSeconds += elapsed;
          this.rpm += (aim - this.rpm) * -Math.expm1(-rate * elapsed);
          remaining -= elapsed;
          if (elapsed === crossing) {
            this.rpm = boundary;
            this.neutralCut = !this.neutralCut;
          }
        }
        this.fuelCut = dt > 0 ? cutSeconds / dt : Number(this.neutralCut);
        // A video frame can contain an entire cut and recovery. Give the
        // audio clock the time of the next ignition, even between frames.
        if (this.rpm >= resumeRatio * limit) {
          this.refirePeriod = cutDuration + Math.log((target-limit*resumeRatio)/(target-limit))/riseRate;
          this.refireIn = this.neutralCut
            ? Math.log((this.rpm-limit*cutTarget)/(limit*(resumeRatio-cutTarget)))/cutRate
            : cutDuration + Math.log((target-this.rpm)/(target-limit))/riseRate;
        }
      }
    }
    const rise = dt > 0 ? (this.rpm - start) / (dt * acceleration) : 0;
    this.freeRevEffort = clamp(rise, 0, 1) * clamp((resumeRatio * limit - this.rpm) / (.06 * range), 0, 1);
  }
  update(speed, pedal, braking, slipping, dt, reverse = speed < 0, neutral = false) {
    if (this.spec.armoredFlight) return this.updateThrusters(speed,braking || neutral ? 0 : pedal,dt);
    const { idle, redline, gearSpeeds, shiftTime } = this.spec;
    const kmh = Math.abs(speed) * 3.6;
    this.speedKmh = kmh;
    this.braking = braking && !neutral;
    const cutThrottle = neutral ? this.spec.directDrive : braking;
    this.pedal = cutThrottle ? 0 : clamp(pedal, 0, 1);
    this.load +=
      (this.pedal - this.load) *
      (1 - Math.exp(-dt * (this.pedal > this.load ? 11 : 17)));
    // Electric lift-off and brake regeneration have different level envelopes.
    const recovery = neutral ? 0 : braking ? 1 : .25 * (1 - this.pedal);
    this.regen += (Math.min(1, kmh / 14) * recovery - this.regen) * -Math.expm1(-dt * 12);
    this.shiftRemaining = Math.max(0, this.shiftRemaining - dt);
    this.shiftLock = Math.max(0, this.shiftLock - dt);
    // At a sudden stop the clutch has to open even during a locked shift.
    // Below first-gear idle speed there is nothing to rev-match. Preselect
    // first silently and let the existing RPM envelope settle the crank.
    const belowFirstIdle = !reverse && !this.spec.directDrive && kmh * redline <= idle * gearSpeeds[0];
    if (neutral || belowFirstIdle) {
      this.gear = neutral ? 0 : 1;
      this.shiftDirection = 0;
      this.shiftRemaining = 0;
      this.shiftLock = 0;
    }
    if (!neutral) this.neutralCut = false;
    this.fuelCut = 0;
    this.refirePeriod = this.refireIn = 0;
    if (this.spec.directDrive) {
      if (!neutral) this.gear = reverse ? -1 : 1;
      const motorRpm = redline * Math.min(1, kmh / gearSpeeds[0]);
      this.rpm += (motorRpm - this.rpm) * -Math.expm1(-dt * 20);
      return;
    }
    if (neutral) {
      this.updateFreeRev(dt);
      return;
    }
    this.freeRevEffort = 0;
    let nextGear = this.gear;
    if (reverse) nextGear = -1;
    else if (this.gear === 0) {
      const index = gearSpeeds.findIndex(limit => kmh <= limit * .94);
      nextGear = index < 0 ? gearSpeeds.length : index + 1;
    }
    else if (this.gear === -1) nextGear = 1;
    else if (this.shiftLock === 0) {
      const gearLimit = gearSpeeds[this.gear - 1];
      if (
        this.gear < gearSpeeds.length &&
        kmh > gearLimit * (0.89 + 0.083 * this.load)
      )
        nextGear++;
      else if (
        this.gear > 1 &&
        kmh < gearSpeeds[this.gear - 2] * (braking ? 0.83 : 0.71)
      )
        nextGear--;
    }
    if (nextGear !== this.gear) {
      const forwardShift = this.gear > 0 && nextGear > 0;
      this.shiftDirection = forwardShift ? Math.sign(nextGear - this.gear) : 0;
      this.gear = nextGear;
      if (forwardShift) this.shift++;
      this.shiftRemaining = forwardShift ? shiftTime : 0;
      this.shiftLock = shiftTime + 0.1;
    }
    // Clutch slip on launch and a short throttle blip on downshifts are audible in the same RPM used by the HUD.
    const redlineSpeed =
      this.gear < 0 ? gearSpeeds[0] * 0.58 : gearSpeeds[this.gear - 1];
    const wheelRpm = (redline * kmh) / redlineSpeed;
    let launchRpm = idle + this.load * (2200 + (this.spec.turboCount ? 180 : 380)) * Math.exp(-kmh / 29);
    if (this.gear === 1) {
      // Slip closes progressively as the input shaft catches the engine.
      // Its slope reaches zero at lockup, so steady throttle cannot give
      // a spurious RPM drop before the first real upshift.
      const bite = idle + this.load * (this.revResponse.bite - idle);
      const gap = Math.max(0, 1 - wheelRpm / (2 * bite));
      launchRpm = wheelRpm + this.load * bite * gap ** 2;
    }
    const downBlip =
      this.shiftDirection < 0
        ? (0.077 * redline * this.shiftRemaining) / shiftTime
        : 0;
    const requested = Math.max(launchRpm,wheelRpm) + downBlip + (slipping ? this.load*360 : 0);
    // Under load, only genuine overspeed calls for a soft cut. A road-speed
    // limit can hold the car well below this threshold in its highest gear.
    this.fuelCut = this.load*clamp((requested/redline-1)/.035,0,1)*clamp((this.rpm/redline-.98)/.02,0,1);
    const target = clamp(requested,idle,redline);
    this.rpm +=
      (target - this.rpm) * (1 - Math.exp(-dt * (target > this.rpm ? 12 : 18)));
  }
}
