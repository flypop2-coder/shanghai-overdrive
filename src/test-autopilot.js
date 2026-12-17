import {redLightDistance} from './traffic-signal-stops.js';
import {dividedApproach} from './fucheng-road.js';
import { steerToward } from './steering.js';
import { createPassingPilot } from './pilot-passing.js';
import {pilotReturns} from './pilot-returns.js';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const angleDelta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const previewDistances = [0, 5, 11, 19, 30, 48, 72, 104, 144];

function routePoint(road, s, sign, car, navigating, highSpeed) {
  const paired = road.parallelSection?.(s);
  const useOther = paired && ((paired.surveyed && sign<0) || car.oppositeRoad === road ||
    car.oppositeRoad === undefined && car.lane >= paired.left && car.lane <= paired.right);
  let [left, right] = useOther ? [paired.left, paired.right] :
    (highSpeed && road.raceLimits?.(s)) || road.roadEdges(s);
  const divider = highSpeed && road.medianBarrier?.(s);
  if (divider && !useOther) {
    if (car.lane < (divider[0] + divider[1]) / 2) right = Math.min(right, divider[0]);
    else left = Math.max(left, divider[1]);
  }
  const mid = (left + right) / 2;
  const cross = road.carriageway?.(s);
  const lanes = sign < 0 ? (useOther ? paired.lanes : cross?.opposing) : cross?.forward;
  // Use a through lane with space on either side. The extra clearance matters
  // at kerb tapers and on the partially pedestrianised portion of North Suzhou.
  const lane = road.id === 'shanghai-circuit' ? mid :
    road.trafficLane?.(s, sign < 0, Math.floor((Math.max(1, lanes ?? 1) - 1) / 2));
  const padding = car.car.width / 2 + .9;
  const lo = Math.min(mid, left + padding), hi = Math.max(mid, right - padding);
  const through = Number.isFinite(lane) && lane > left && lane < right ? lane : mid;
  // The shared street graph attaches its branches to surveyed centre lines.
  // Approach those mouths near the centre so an intersecting side street
  // does not capture the car while it is following the original through road.
  // A wide or long car needs room for its outside front corner while the
  // rear axle is still completing a tight street turn.
  const laneRoom = highSpeed ? clamp((right - left - car.car.width - car.car.length) / 6, .2, 1) : 1;
  let offset = mid + .70 * laneRoom * (through - mid);
  if (useOther && paired.surveyed && sign < 0) offset = through;
  else if (navigating && !useOther) {
    offset = clamp(through, -.45, .45);
    if(road.fuchengStart!=null)offset+=(through-offset)*dividedApproach(road.fuchengStart+s);
    if(road.eastDamingStart!=null||road.changzhi?.axis.way===71521593)offset=through;
  }
  const laneOffset = clamp(offset, lo, hi);
  const point = road.at(s, laneOffset);
  if(road.bendRadius)point.bendRadius=road.bendRadius;
  point.heading += sign < 0 ? Math.PI : 0;
  if (highSpeed) {
    point.legRoad = road;
    point.sign = sign;
    point.offset = laneOffset;
    let passLeft = left + (useOther ? paired.leftMargin ?? 0 : cross?.leftMargin ?? 0);
    let passRight = right - (useOther ? paired.rightMargin ?? 0 : cross?.rightMargin ?? 0);
    // Avoid opposing lanes that split away at the next median.
    if (cross?.forward && cross?.opposing && !useOther) {
      const division = passLeft + (passRight - passLeft) * cross.opposing / (cross.forward + cross.opposing);
      if (sign > 0) passLeft = division;
      else passRight = division;
    }
    point.passLeft = Math.max(lo, passLeft + car.car.width / 2 + .65);
    point.passRight = Math.min(hi, passRight - car.car.width / 2 - .65);
    point.leftEdge = left;
    point.rightEdge = right;
    point.clearance = Math.min(laneOffset - left, right - laneOffset) - car.car.width / 2;
  }
  return point;
}

// Keep the selected itinerary across a junction. A projection onto a side street
// can be momentarily closer than the intended road, especially under an aircraft.
function createRoute(race, highSpeed) {
  const drive = race.playerCourse, p = race.player;
  const nav = drive.navigation?.(), active = drive.active ?? drive;
  const fallbackRace = !nav && (drive.eventRoad || race.course.id !== 'shanghai-city');
  const sign = !fallbackRace && Math.cos(p.heading - p.road.heading) < 0 ? -1 : 1;
  const legs = nav ? drive.plan.legs.map(leg => ({
    ...leg, road:drive.network.road(leg.road), sign:Math.sign(leg.to - leg.from),
  })) : [];
  if (nav?.rejoining) {
    const road = drive.eventRoad;
    legs.push({road, from:drive.destination.s, to:road.length, sign:1});
  }
  if(nav&&!p.flight)pilotReturns(legs);
  const racing = !!fallbackRace || !!nav?.rejoining;
  const endRoad = nav ? drive.network.road(nav.place.road) : active;
  const endStation = nav ? nav.place.s : sign === 1 ? endRoad.length : 0;
  // A zero-length trip still has a physical stopping point (and a landing surface).
  if (!legs.length) legs.push({road:endRoad, from:nav ? endStation : p.d, to:endStation, sign});
  const after = new Float64Array(legs.length);
  for (let i = legs.length-2; i >= 0; i--)
    after[i] = after[i+1] + Math.abs(legs[i+1].to - legs[i+1].from);
  let index = 0, station = legs[0].from;
  function sample(ahead) {
    let i = index, s = station;
    while (i < legs.length - 1) {
      const leg = legs[i], metres = Math.max(0, (leg.to - s) * leg.sign);
      if (ahead < metres) break;
      ahead -= metres;
      s = legs[++i].from;
    }
    const leg = legs[i];
    s += ahead * leg.sign;
    if (!racing && (s - leg.to) * leg.sign > 0) s = leg.to;
    return routePoint(leg.road, s, leg.sign, p, !!nav || !!p.flight, highSpeed);
  }
  return {
    racing, reachable:nav?.reachable ?? true, sample,
    locate() {
      let leg = legs[index];
      let hit = leg.road === drive.active && Math.abs(p.d - station) < 20 ? {...p.road, d:p.d} :
        leg.road.project(p.x, p.z, station);
      station = hit.d;
      let remaining = Math.max(0, (leg.to - station) * leg.sign);
      const next = legs[index + 1];
      if (remaining < 14 && next) {
        const onto = next.road.project(p.x, p.z, next.from);
        const progress = (onto.d - next.from) * next.sign;
        if (remaining < .35 || progress > .6 && distance(p, onto) + .15 < distance(p, hit)) {
          index++;
          leg = next;
          hit = onto;
          station = onto.d;
          remaining = Math.max(0, (leg.to - station) * leg.sign);
        }
      }
      return {road:leg.road, station, miss:distance(p, hit), finish:racing ? Infinity : remaining + after[index]};
    },
  };
}

function cornerPace(points, maximum, acceleration) {
  let pace = maximum;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if(a.bendRadius<6.1||b.bendRadius<6.1)
      pace=Math.min(pace,Math.sqrt(3.35*(a.bendRadius??b.bendRadius)+12*Math.max(0,previewDistances[i-1]-5)));
    const bend = Math.abs(angleDelta(b.heading, a.heading));
    if (bend < .015) continue;
    const radius = Math.max(.6, distance(a, b) / (2 * Math.sin(bend / 2)));
    const brakingRoom = Math.max(0, previewDistances[i - 1] - 4);
    pace = Math.min(pace, Math.sqrt(acceleration * radius + 2 * 8 * brakingRoom));
  }
  return pace;
}

// Solve v² = v_corner² + 2·a·distance for each bend along the actual lane.
// Braking range grows with speed, so a short hairpin beyond a long straight
// cannot vanish between increasingly distant look-ahead samples.
function fastPace(p, sample, first, finish, boostAvailable = false) {
  const top = (p.car.cruise ?? p.car.top) / 3.6 * (boostAvailable ? 1.18 : 1);
  const braking = p.flight ? (p.car.armor ? 35 : 5) : 23;
  const speed = Math.max(0, p.speed);
  const reaction = (p.flight ? .35 : .20) * speed + p.car.length / 2;
  const horizon = Math.min(finish, Math.max(54, (speed + 5) ** 2 / (2 * braking) + reaction + 18));
  const grip = p.car.grip / 91;
  const steeringRadius = p.flight ? 0 : p.axles.wheelbase / Math.tan(.57);
  let limit2 = top * top;
  let previous = first, previousBearing = null, travelled = 0;
  for (let s = 6; s < horizon + 6; s += 6) {
    const point = sample(Math.min(s, horizon));
    const length = distance(previous, point);
    if (length < .05) break;
    const bearing = Math.atan2(point.x - previous.x, previous.z - point.z);
    // A lane taper or a navigation junction can bend the driven line even
    // where the underlying road tangents point straight ahead.
    const turn = Math.max(Math.abs(angleDelta(point.heading, previous.heading)),
      previousBearing === null ? 0 : Math.abs(angleDelta(bearing, previousBearing)));
    if (turn > .001) {
      const radius = length / (2 * Math.sin(turn / 2));
      const clearance = Math.min(previous.clearance, point.clearance);
      const sweep = p.flight ? 0 : clamp((radius - 45) / 140, 0, 1) * clamp((clearance - .8) / 2.5, 0, 1);
      const reserve = clamp(.63 + .043 * clearance, .60, .88) + sweep * .19;
      const room = Math.max(0, travelled - reaction - 6 + .05 * speed * sweep);
      // Mirror the tyre model's high-speed grip falloff. Reserve steering travel
      // for correcting small tracking errors while the rack turns into a bend.
      let corner2 = Math.max(0, radius - steeringRadius) * 25 * grip * reserve;
      if (p.flight) corner2 = radius * (p.car.armor ? 15 : 3.6);
      else if (!p.car.twoWheeler && corner2 < (270 / 3.6) ** 2)
        corner2 += Math.min(corner2 * .55, ((270 / 3.6) ** 2 - corner2) * .35);
      limit2 = Math.min(limit2, Math.max(5, corner2) + 2 * (braking + 3 * sweep) * room);
    }
    travelled += length;
    previous = point;
    previousBearing = bearing;
  }
  if (!p.flight) {
    const yaw = p.heading + p.rearSlip - p.road.heading;
    const outward = Math.sin(yaw);
    const body = (p.car.width * Math.abs(Math.cos(yaw)) + p.car.length * Math.abs(outward)) / 2;
    const margin = (outward >= 0 ? first.rightEdge - p.lane : p.lane - first.leftEdge) - body;
    // A modest heading error on an open bend gives the front axle time to
    // recover. Apply the edge limit when the outward motion actually threatens it.
    if (Math.abs(outward) > .04 && margin < .55 + speed * Math.abs(outward) * .68) {
      const room = Math.max(0, margin - .25 - speed * Math.abs(outward) * .12);
      limit2 = Math.min(limit2, Math.max(6, 2 * braking * room / Math.abs(outward)));
    }
  }
  return Math.sqrt(limit2);
}

function followingPace(race, maximum) {
  const p = race.player, dx = Math.sin(p.heading), dz = -Math.cos(p.heading);
  let pace = maximum;
  for (const other of race.streetVehicles??race.racers) {
    if(other===p)continue;
    if (other.finish != null || Math.abs(p.road.y - other.road.y) > 2.5) continue;
    const x = other.x - p.x, z = other.z - p.z, along = x * dx + z * dz;
    if (along <= 0 || along > 75 ||
        Math.abs(x * -dz + z * dx) > (other.car.width + p.car.width) / 2 + .75) continue;
    const gap = along - (p.car.length + other.car.length) / 2 - 2;
    const leadSpeed = other.speed * Math.cos(other.heading - p.heading);
    pace = Math.min(pace, Math.max(0, leadSpeed + .67 * gap));
  }
  return pace;
}

// The rack and tyres still own the car's pose. Reversing lock on the second
// leg of a three-point turn keeps the nose rotating in the same direction.
function turnAround(p, road, heading, turn) {
  const [left, right] = road.roadEdges(p.d);
  const error = angleDelta(heading, p.heading), slip = p.heading - p.road.heading;
  if (!turn && Math.abs(error) < 2 || turn && Math.abs(error) < .60) return null;
  if (right - left < p.car.length + 2.2 && !turn) return { backing: true };
  if (!turn) {
    const across = p.lane < (left + right) / 2 ? 1 : -1;
    const side = Math.abs(error) < 2.72 ? Math.sign(error) : across * Math.sign(Math.cos(slip) || 1);
    turn = { side, reverse: false };
  }
  const width = Math.abs(Math.cos(slip)) * p.car.width + Math.abs(Math.sin(slip)) * p.car.length;
  // Include a short look along the current steering arc before the body reaches the kerb.
  const lateral = Math.sin(slip + turn.side * (turn.reverse ? -.23 : .23));
  const clearance = turn.reverse === (lateral > 0) ? p.lane - left : right - p.lane;
  if (Math.abs(lateral) > .22 && clearance < width / 2 + .8) turn.reverse = !turn.reverse;
  return { turn, pace: turn.reverse ? -2.7 : 3.1, tilt: turn.side * (turn.reverse ? -1 : 1) };
}

function pedals(p, pace, tilt) {
  const keys = { tilt };
  if (pace > 0) keys.cruiseSpeed = pace;
  if (pace === 0) keys.brake = true;
  else if (pace < 0) {
    if (p.speed > pace + .12) keys.reverse = true;
    else if (p.speed < pace - .7) keys.brake = true;
  } else if (p.speed < pace - .12) keys.gas = true;
  // The reverse pedal is the service brake while the wheels move forwards.
  // The handbrake and combined mobile drift gesture stay released through a bend.
  else if (p.speed > pace + 1.1) keys.reverse = true;
  return keys;
}

// Guidance is refreshed up to 24 Hz in fast road mode; pedals use live wheel
// speed on each physics step so braking never accidentally selects reverse.
export function createTestAutopilot(race) {
  let delay, demand, turnaround, arrived, destination, blockedAt, route;
  let highSpeed = false;
  const passing = createPassingPilot();
  function reset() {
    passing.reset();
    delay = 0;
    demand = null;
    route = null;
    turnaround = null;
    arrived = false;
    destination = race.playerCourse.destination;
    blockedAt = null;
  }
  reset();
  function guidance() {
    const p = race.player, flight = p.flight;
    route ??= createRoute(race, highSpeed);
    if (!route.reachable) return { pace: 0, tilt: 0 };
    let location = route.locate();
    if (location.miss > (flight ? 65 : 29) && race.playerCourse.destination) {
      // Replan only after a genuine departure from the intended street.
      route = createRoute(race, highSpeed);
      location = route.locate();
    }
    const {road, station, finish} = location, {sample} = route;
    const points = highSpeed && !flight ? [sample(0), sample(5)] : previewDistances.map(sample);
    const endpoint = Number.isFinite(finish) && finish < 30 ? sample(finish) : null;
    if (endpoint && finish < 2.2 && distance(p, endpoint) < (flight ? 4 : 4.8)) arrived = true;
    if (arrived) return { pace: 0, tilt: 0, descend: flight && p.speed < .4 };
    const look = flight ? 6 + p.speed * .85 : 4.8 + Math.abs(p.speed) * .29;
    let target = sample(look);
    const roadKind = road.section?.(station)[1];
    const fast = ['circuit', 'highway', 'elevated'].includes(roadKind);
    const boostAvailable = highSpeed && !flight && (race.boosting || race.nitro > 20);
    let pace = highSpeed ? fastPace(p, sample, points[0], finish, boostAvailable) : cornerPace(points, Math.min(p.car.top / 3.6, flight ? 18 : fast ? 57 : 32),
      flight ? 1.45 : p.car.twoWheeler ? 5.4 : 8.5);
    if (Number.isFinite(finish)) {
      const toStop = Math.max(finish, endpoint ? distance(p, endpoint) : 0);
      pace = Math.min(pace, Math.sqrt(2 * (flight ? 2.1 : 5.8) * Math.max(0, toStop - 1.2)));
    }
    if (flight) {
      const bearing = Math.atan2(target.x - p.x, p.z - target.z);
      // The X2 retains lateral momentum when it yaws. Aim into that drift
      // before crossing the path, using the measured ground velocity.
      const crossSpeed = flight.vx * Math.cos(bearing) + flight.vz * Math.sin(bearing);
      const correction = Math.atan2(-2.1 * crossSpeed, Math.max(2, pace));
      const error = angleDelta(bearing + correction, p.heading);
      if (flight.message?.includes('建筑')) blockedAt = { x:p.x, z:p.z, height:flight.y + 8 };
      if (blockedAt && distance(blockedAt, p) > 25) blockedAt = null;
      const height = Math.max(...points.slice(0, 6).map(point => point.y + 13), blockedAt?.height ?? -Infinity);
      const verticalError = height - (flight.y + .32 * flight.vy);
      return {
        pace: flight.landed || flight.height < 1.6 || Math.abs(error) > 1.02 ? 0 : pace * Math.max(.18, Math.cos(error)),
        tilt: clamp(error * 1.85 - p.yawRate * .23, -1, 1),
        ascend: flight.landed || verticalError > .8,
        descend: !flight.landed && verticalError < -1.1,
      };
    }
    const maneuver = turnAround(p, road, points[1].heading, turnaround);
    turnaround = maneuver?.turn ?? null;
    if (turnaround) {
      if (Math.abs(p.speed) > 5.5) return { pace:0, tilt:0 };
      return maneuver;
    }
    let boost = false;
    if (highSpeed && !maneuver) {
      const line = passing.update(race, road, station, points[0], sample, pace, finish);
      pace = line.pace;
      if (line.sample !== sample) {
        target = line.sample(look);
        pace = Math.min(pace, fastPace(p, line.sample, line.sample(0), finish, boostAvailable));
      }
      // Use the car's real nitro reserve where the clear road can take the
      // extra speed. Release on turn-in, when braking, or during a lane change.
      const atLimiter = pace >= p.car.top / 3.6 * 1.179;
      const onThrottle = pace > p.speed + (race.boosting ? 1.4 : 4.5) || (race.boosting && atLimiter);
      const speedRoom = atLimiter || pace > p.speed + 11;
      boost = boostAvailable && race.nitro > .4 && !line.changing &&
        p.speed > 18 && onThrottle && speedRoom && Math.abs(p.frontAngle) < .12;
    }
    const tilt = steerToward(p, target);
    if (maneuver?.backing) return { pace:-Math.min(4, pace), tilt };
    return { pace: highSpeed ? pace : followingPace(race, pace), tilt, boost };
  }
  function inputs(dt, fast = false, signalTime) {
    if (fast !== highSpeed) {
      highSpeed = fast;
      reset();
    }
    const drive = race.playerCourse;
    if (destination !== drive.destination) {
      if (!route?.racing || drive.customDestination) reset();
      destination = drive.destination;
    }
    if ((delay -= dt) <= 0 || !demand) {
      demand = guidance();
      delay = highSpeed && !race.player.flight ? 1 / 24 : 1 / 15;
    }
    const p = race.player;
    if (!p.flight) {
      let pace=demand.pace;
      if(Number.isFinite(signalTime) && pace>0){
        const road=drive.active??race.course,sign=Math.cos(p.heading-p.road.heading)<0?-1:1;
        const gap=redLightDistance(road,p.d,sign,p.lane,signalTime,p.car.length,false,Math.max(125,p.speed*p.speed/18+20));
        pace=Math.min(pace,Math.sqrt(12*Math.max(0,gap-.65)),Math.max(0,gap-.45)*1.4);
      }
      const keys = pedals(p, pace, demand.tilt);
      if (pace>=demand.pace && demand.boost && !keys.reverse && !keys.brake) keys.boost = true;
      return keys;
    }
    return { tilt: demand.tilt, gas: demand.pace > .1 && p.speed < demand.pace,
      brake: demand.pace <= .1 || p.speed > demand.pace + .7,
      ascend: !!demand.ascend, descend: !!demand.descend };
  }
  return { inputs, reset };
}
