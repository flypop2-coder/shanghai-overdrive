import {advanceContactMotion} from './vehicle-contact.js';
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const rackLock = 0.66; // Virtual wheel at the midpoint of the front axle, in radians.

export function startingPose(course, d, lane, axles) {
  const road = course.at(d);
  return {
    d,
    lane,
    road,
    axles,
    x: road.x - road.tz * lane,
    z: road.z + road.tx * lane,
    heading: road.heading,
    frontAngle: 0,
    buttonHold: 0,
    yawRate: 0,
    rearSlip: 0,
    sideSpeed: 0,
    spin: 0,
    railRecovery: 0,
  };
}

export function moveToLane(racer, lane) {
  const shift = lane - racer.lane;
  racer.x -= racer.road.tz * shift;
  racer.z += racer.road.tx * shift;
  racer.lane = lane;
  racer.road.lane = lane;
}

function smoothRamp(value, start, end) {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
}

// Blend from parking geometry to street handling, then ease back to the
// high-speed setup. Speeds inside the simulation are in metres per second.
function streetGripBlend(r) {
  if (r.car.twoWheeler) return 0;
  return smoothRamp(r.speed, 3, 12) * (1 - smoothRamp(r.speed, 200 / 3.6, 270 / 3.6));
}

function tyreSlipRadius(r, drifting, streetGrip) {
  const lateralGrip = (drifting ? 34 : 25 + 17 * streetGrip) * (r.car.grip / 91);
  return Math.max(0, r.speed * r.speed - 9) / lateralGrip;
}

// Pure pursuit from the rear axle, corrected for the simulated tyre slip.
// A target behind the axle also works when backing along a narrow street.
export function steerToward(r, target) {
  const sin = Math.sin(r.heading),
    cos = Math.cos(r.heading);
  const dx = target.x - (r.x - sin * r.axles.rearZ);
  const dz = target.z - (r.z + cos * r.axles.rearZ);
  const curve = (2 * (dx * cos + dz * sin)) / Math.max(0.01, dx * dx + dz * dz);
  const angle = Math.atan2(
    r.axles.wheelbase * curve,
    Math.max(0.01, 1 - tyreSlipRadius(r, false, streetGripBlend(r)) * Math.abs(curve)),
  );
  return clamp(angle / rackLock, -1, 1);
}

export function opponentSteering(course, r) {
  if (r.speed <= 0) return 0;
  const preview = Math.min(20, 6.5 + r.speed * 0.21);
  const target = course.at(r.d + preview, clamp(r.guideLane, -5.6, 5.6));
  return steerToward(r, target) * Math.min(1, r.speed / 5);
}

// Integrated rack speed for a held direction button. The first 50 ms use
// 18% speed. From there the rate rises linearly until 200 ms. Integrating
// the curve keeps a short tap the same size across physics step rates.
function buttonTravel(held) {
  const ramp = clamp(held - .05, 0, .15);
  return .18 * held + 1.4 * (ramp*ramp / .30 + Math.max(0, held - .20));
}

export function advanceCar(course, r, input, drifting, dt, buttons = false) {
  const { wheelbase, rearZ } = r.axles;
  const sin = Math.sin(r.heading),
    cos = Math.cos(r.heading);
  const rearWorldX = r.x - sin * rearZ,
    rearWorldZ = r.z + cos * rearZ;
  const demand = clamp(input, -1, 1) * rackLock;
  const oldAngle = r.frontAngle;
  const streetGrip = drifting ? 0 : streetGripBlend(r);
  const rackSpeed = 2.25 + 1.05 * streetGrip;
  let rackLimit = rackSpeed * dt;
  if (buttons && input) {
    const side = Math.sign(input);
    const held = Math.max(0, side * (r.buttonHold ?? 0));
    const travel = buttonTravel(held + dt) - buttonTravel(held);
    r.buttonHold = side * Math.min(.20, held + dt);
    // Countersteering unwinds the existing lock promptly. Only travel
    // beyond centre needs the fine-control rate of the new press.
    const unwind = demand * oldAngle < 0 ? Math.min(Math.abs(oldAngle), rackLimit) : 0;
    rackLimit = dt > 0 ? unwind + (rackLimit - unwind) * (travel / dt) : 0;
  } else r.buttonHold = 0;
  const rackStep = (demand - oldAngle) * -Math.expm1(-(20 + 7 * streetGrip) * dt);
  r.frontAngle += clamp(rackStep, -rackLimit, rackLimit);
  if (r.speed === 0 && !r.sideSpeed && !r.spin) {
    r.railRecovery = 0;
    r.yawRate = 0;
    r.rearSlip = 0;
    return;
  }

  // A rolling rear axle travels along the chassis heading. Turning the front axle
  // changes that heading by distance * tan(steer) / wheelbase (bicycle model).
  const geometricCurve = Math.tan((oldAngle + r.frontAngle) / 2) / wheelbase;
  // At walking speed the rear axle follows the geometric circle. As speed builds,
  // tyre slip increases the radius of that circle without changing the rack angle.
  const rollingYaw =
    (r.speed * geometricCurve) /
    (1 + tyreSlipRadius(r, drifting, streetGrip) * Math.abs(geometricCurve));
  // Braking in a turn unloads the rear tyres: the rear travels outside the arc
  // while the nose continues to rotate. The slip unwinds gradually on release.
  const cornerLoad = clamp(
    (r.speed * rollingYaw) / ((15 * r.car.grip) / 91),
    -1,
    1,
  );
  const slipTarget = drifting ? -0.68 * cornerLoad : 0;
  const oldSlip = r.rearSlip;
  r.rearSlip +=
    (slipTarget - r.rearSlip) * -Math.expm1(-dt * (drifting ? 7 : 4.8 + 3.6 * streetGrip));
  const slip = (oldSlip + r.rearSlip) / 2;
  r.yawRate =
    rollingYaw - slip * Math.min(1.25, 21 / Math.max(1, Math.abs(r.speed)));
  const yaw = r.yawRate * dt;
  const travelHeading = r.heading + yaw / 2 + slip;
  const travel =
    r.speed * dt * (Math.abs(yaw) < 0.0001 ? 1 : (2 * Math.sin(yaw / 2)) / yaw);
  r.heading = Math.atan2(Math.sin(r.heading + yaw), Math.cos(r.heading + yaw));
  r.x =
    rearWorldX + travel * Math.sin(travelHeading) + rearZ * Math.sin(r.heading);
  r.z =
    rearWorldZ - travel * Math.cos(travelHeading) - rearZ * Math.cos(r.heading);

  r.yawRate += r.spin ?? 0;
  if(r.sideSpeed || r.spin || r.railRecovery){
    const mu=course.parkingArea ? .78 : (course.active??course).id==='shanghai-circuit' ? 1.16 : 1.02;
    advanceContactMotion(r,dt,drifting,mu);
  }

  // The course projection measures progress and clearance after the driven pose is known.
  r.road = course.project(r.x, r.z, r.d);
  r.d = r.road.d;
  r.lane = r.road.lane;
}
