import {courseForFinish} from './finish-path.js';
export const finishDuration = 12;
export const finishCuts = [3.8,7.9,finishDuration];
const brakeStart=finishCuts[1];
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const angle = x => Math.atan2(Math.sin(x), Math.cos(x));
const openRunout = 108; // The shortest native finish apron extends 120 m beyond the gate.
function exitSpeed(run,t,car){
  if(t<=brakeStart) return run.crossing;
  const duration=finishDuration-brakeStart;
  const u=clamp((t-brakeStart)/duration,0,1);
  const deceleration=car.armor ? 35 : car.aircraft ? 5 : car.twoWheeler ? 6.5 : 10;
  const drop=Math.min(run.crossing*.57,deceleration*duration/1.5);
  return run.crossing-drop*u*u*(3-2*u);
}
function passingLane(course,r,lead,traffic,reach){
  const s=stationAt(course,r.d), [left,right]=course.raceLimits?.(s) ?? course.roadEdges(s);
  const gap=(lead.car.width+r.car.width)/2+.75,margin=r.car.width/2+.25;
  const lanes=[lead.lane-gap,lead.lane+gap].sort((a,b)=>Math.abs(a-r.lane)-Math.abs(b-r.lane));
  return lanes.find(lane=>lane>=left+margin && lane<=right-margin &&
    traffic.every(other=>other===r || other===lead || Math.abs(other.d-r.d)>reach+12 ||
      Math.abs(other.lane-lane)>(other.car.width+r.car.width)/2+.45));
}
const stationAt = (road, d) => road.closed && d >= road.length ? d % road.length : d;

// Keep the timing station unwrapped. Only the road sample wraps onto the next
// lap, so a finished rival can still be ahead of a player approaching the line.
export function drivePastFinish(nativeCourse, r, dt, traffic = [], animate = true) {
  const course=courseForFinish(nativeCourse);
  const axis = r.road, flight = r.flight;
  if (!r.runout) {
    const reverse = (flight ? flight.forwardSpeed : r.speed) < 0;
    const dx = r.x - axis.x, dz = r.z - axis.z;
    const lateral = flight ? -axis.tz * flight.vx + axis.tx * flight.vz :
      r.speed * Math.sin(r.heading + r.rearSlip - axis.heading);
    r.runout = {reverse, crossing:Math.abs(r.speed), elapsed:0, lane:r.lane, lateral, along:dx*axis.tx + dz*axis.tz};
  }
  const run = r.runout, speed = Math.abs(r.speed);
  run.elapsed+=dt;
  const room = course.closed ? Infinity : Math.max(0, course.length + (course.finishPath?.length ?? openRunout) - r.d);
  if (room <= .01 && speed === 0 && !flight) return;
  // Earlier finishers clear the gate and brake progressively on finite streets.
  // The powered suit's horizontal braking authority is much higher than a
  // road car's. A car stopping-distance limit would slow it at the gate.
  const stoppingDecel = r.car.armor ? 90 : r.car.aircraft ? 8 : 7.5;
  let target = Math.min(exitSpeed(run,run.elapsed,r.car),Math.sqrt(2*stoppingDecel*room));
  let braking = Math.max(r.car.armor ? 38 : 11, speed * speed / (2 * Math.max(.05,room)));
  let clearance = room;
  // Clear a slower finisher via an available lane while there is time. In a
  // boxed-in photo finish bumper clearance overrides the cinematic speed.
  for (const other of traffic) {
    const ahead = other.d-r.d;
    if (other === r || ahead <= 0 || ahead > 150 ||
        Math.abs(other.lane-r.lane) > (other.car.width+r.car.width)/2+.22 ||
        Math.abs((other.flight?.y ?? other.road.y) - (flight?.y ?? axis.y)) > 2.5 ||
        Math.hypot(other.x-r.x,other.z-r.z) > ahead+12) continue;
    const gap = ahead - (r.car.length+other.car.length)/2 - .55;
    const closing=speed-Math.abs(other.speed);
    if(closing>1 && gap>closing*.9+3){
      const lane=passingLane(course,r,other,traffic,ahead);
      if(lane!=null){run.lane=lane;continue;}
    }
    const lead = Math.max(0, Math.abs(other.speed) + Math.min(0,gap)*2);
    const free = Math.max(0,gap);
    target = Math.min(target, Math.sqrt(lead*lead + 7*free));
    braking = Math.max(braking, (speed*speed-lead*lead)/(2*Math.max(.05,free)));
    clearance = Math.min(clearance, free + lead*dt);
  }
  const next = speed + clamp(target-speed, -braking*dt, 2.8*dt);
  const travel = .5 * (speed + next) * dt;
  const settle = -Math.expm1(-2.8*dt - travel*.09);
  const reverseYaw = run.reverse ? Math.PI : 0;
  const travelYaw = angle(r.heading + reverseYaw + r.rearSlip - axis.heading);
  const distance = Math.min(clearance, travel * Math.max(0, Math.cos(travelYaw)));
  r.d += distance;
  const s = stationAt(course, r.d), road = course.at(s);
  const [left,right] = course.raceLimits?.(s) ?? course.roadEdges(s);
  const middle = (left+right)/2, margin = r.car.width/2 + .25;
  const lo = Math.min(left+margin,middle), hi = Math.max(right-margin,middle);
  const laneTarget = clamp(run.lane,lo,hi);
  // Preserve the incoming slide and off-axis pose. Bleed both away as the
  // driver straightens the car, without snapping it to the centre of a lane.
  r.lane += run.lateral*dt + clamp((laneTarget-r.lane)*settle,-3.8*dt,3.8*dt);
  r.lane = clamp(r.lane, Math.min(lo,axis.lane ?? run.lane), Math.max(hi,axis.lane ?? run.lane));
  run.lateral *= 1-settle;
  run.along *= 1-settle;
  const oldX = r.x, oldZ = r.z, oldHeading = r.heading;
  r.x = road.x - road.tz*r.lane + road.tx*run.along;
  r.z = road.z + road.tx*r.lane + road.tz*run.along;
  const roadTurn=angle(road.heading-axis.heading);
  r.heading=angle(r.heading+roadTurn+angle(axis.heading+reverseYaw-r.heading)*settle);
  r.yawRate = angle(r.heading-oldHeading)/dt;
  r.rearSlip *= 1-settle;
  road.d = r.d;
  road.lane = r.lane;
  r.road = road;
  r.speed = (run.reverse && !flight ? -1 : 1) * (room <= .01 ? 0 : next);
  if (flight) {
    // Keep the height and momentum of the crossing, including a backwards
    // flight. The rotor controller continues to drive both the mesh and voice.
    flight.vx = (r.x-oldX)/dt;
    flight.vz = (r.z-oldZ)/dt;
    const gradeChange = road.y-axis.y;
    flight.floor += gradeChange;
    flight.vy *= 1 - settle;
    flight.y = Math.max(flight.floor, flight.y + gradeChange + flight.vy*dt);
    flight.height = flight.y-flight.floor;
    flight.forwardSpeed = next*(run.reverse ? -1 : 1);
    flight.roll *= 1-settle;
    flight.pitch += (-.1*flight.forwardSpeed/(r.car.top/3.6) - flight.pitch)*settle;
    if (!animate) return;
    if (r.car.armor) {
      if (flight.landed) {
        flight.groundSpeed = flight.forwardSpeed;
        flight.stride(r,Math.hypot(r.x-oldX,r.z-oldZ),dt);
      }
      if (next < speed-.001*dt) flight.supersonicDrive = false;
      flight.updatePropulsion(r,dt);
    } else r.engine.updateRotors(next, .54 + .17*next/(r.car.top/3.6), dt, flight.pitch, flight.roll);
  } else {
    if (!animate) return;
    const steer = Math.atan(r.axles.wheelbase * course.curve(s))*(run.reverse ? -1 : 1);
    r.frontAngle += (steer-r.frontAngle)*settle;
    const applyingBrake=next<speed-.001*dt;
    run.braking=applyingBrake;
    const cruiseLoad=.19+.48*Math.min(1,next/(r.car.top/3.6))**2;
    r.engine.update(r.speed, applyingBrake ? 0 : cruiseLoad, applyingBrake, false, dt, run.reverse);
  }
}

export function createFinishDrive(race) {
  function advanceField(racers, dt, animate) {
    const steps = Math.ceil(dt * 60);
    for (let i = 0; i < steps; i++)
      for (const racer of racers) drivePastFinish(race.course, racer, dt / steps, racers, animate);
  }
  let elapsed = 0;
  race.boosting = race.drifting = false;
  return {
    course:courseForFinish(race.course),
    get elapsed() { return elapsed; },
    // Plant each camera once using the same braking, lane and traffic rules as the live take.
    previewAt(time) {
      const copies = race.racers.map(r => ({...r, road:{...r.road},
        runout:r.runout && {...r.runout}, flight:r.flight && {...r.flight}}));
      advanceField(copies, clamp(time,elapsed,finishDuration)-elapsed, false);
      const p = copies[race.racers.indexOf(race.player)];
      return {x:p.x, y:p.flight?.y ?? p.road.y, z:p.z, d:p.d};
    },
    advance(seconds) {
      const before = elapsed;
      elapsed = Math.min(finishDuration, elapsed + Math.max(0,seconds));
      const dt = elapsed-before;
      advanceField(race.racers, dt, true);
      return dt;
    },
  };
}
