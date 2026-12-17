const TAU = Math.PI * 2;
// Running speeds in metres per second, with the phase tied to travelled distance.
export const streetRunPace = style => 3.15 + 1.05 * style;
const reactions = [0, 1, 2, 0, 0, 0, 0, 3];
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const blend = (from, to, rate, dt) => from + (to - from) * -Math.expm1(-rate * dt);
export const angleBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function prepare(path) {
  const lengths = [0];
  for (let i = 1; i < path.points.length; i++) {
    const a = path.points[i - 1],
      b = path.points[i];
    lengths.push(lengths[i - 1] + Math.hypot(b[0] - a[0], b[2] - a[2]));
  }
  return { ...path, lengths, length: lengths.at(-1) };
}

function segmentAt(path, distance) {
  const { lengths } = path;
  let lo = 0,
    hi = lengths.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (lengths[mid] <= distance) lo = mid;
    else hi = mid;
  }
  return lo;
}

const behind = [0, 0, 0],
  ahead = [0, 0, 0];

function pointOnPath(path, d, out) {
  const i = segmentAt(path, d),
    p = path.points[i],
    q = path.points[i + 1];
  const u = clamp(
    (d - path.lengths[i]) / Math.max(0.0001, path.lengths[i + 1] - path.lengths[i]),
    0,
    1,
  );
  out[0] = p[0] + u * (q[0] - p[0]);
  out[1] = p[2] + u * (q[2] - p[2]);
  out[2] = path.widths ? path.widths[i] + u * (path.widths[i + 1] - path.widths[i]) : 0;
}

function sample(w, lateral) {
  const { path, distance } = w;
  const i = segmentAt(path, distance),
    a = path.points[i],
    b = path.points[i + 1];
  const t = clamp(
    (distance - path.lengths[i]) / Math.max(0.0001, path.lengths[i + 1] - path.lengths[i]),
    0,
    1,
  );
  const at = (v, q) => v + (q - v) * t;
  // Look through short mesh edges rather than steering to each triangle.
  pointOnPath(path, distance - 0.62, behind);
  pointOnPath(path, distance + 0.72, ahead);
  const tx = ahead[0] - behind[0],
    tz = ahead[1] - behind[1];
  const tangent = Math.atan2(tx, tz);
  const room = path.widths ? at(path.widths[i], path.widths[i + 1]) : 0;
  w.lateral = clamp(lateral ?? w.direction * w.lane, -room, room);
  w.x = at(a[0], b[0]) + Math.cos(tangent) * w.lateral;
  w.y = at(a[1], b[1]);
  w.z = at(a[2], b[2]) - Math.sin(tangent) * w.lateral;
  if (path.ground) w.y = path.ground(path.layer, w.x, w.z, w.y);
  w.tangent =
    tangent +
    Math.atan2(
      w.direction * (Math.min(w.lane, ahead[2]) - Math.min(w.lane, behind[2])),
      Math.max(0.01, Math.hypot(tx, tz)),
    );
  w.station = path.stations
    ? at(path.stations[i], path.stations[i + 1])
    : path.station[0] + ((path.station[1] - path.station[0]) * distance) / path.length;
  return tangent;
}

function stepCycle(w, travel, dt) {
  const speedFraction = clamp(travel / Math.max(0.001, dt * w.pace), 0, 1);
  w.stepScale = blend(w.stepScale, 0.34 + 0.66 * Math.sqrt(speedFraction), 8, dt);
  w.phase += (TAU * travel) / (w.stride * w.stepScale);
  w.motion = blend(w.motion, speedFraction, 7.5, dt);
}

// On a wide promenade an occasional stroller can return after a long stop.
// Walk a half-circle between the two lanes with zero angular speed at both ends.
function walkAround(w, dt) {
  const turn = w.turn;
  const previous = turn.angle;
  turn.elapsed = Math.min(turn.duration, turn.elapsed + dt);
  const u = turn.elapsed / turn.duration;
  turn.angle = Math.PI * u * u * (3 - 2 * u);
  w.distance = turn.origin + w.direction * turn.radius * Math.sin(turn.angle);
  const tangent = sample(w, w.direction * turn.radius * Math.cos(turn.angle));
  w.travelYaw = tangent + (w.direction < 0 ? Math.PI : 0) - turn.angle;
  const delta = angleBetween(w.heading, w.travelYaw);
  w.heading += delta;
  w.yawRate = dt > 0 ? delta / dt : 0;
  const travel = turn.radius * (turn.angle - previous);
  stepCycle(w, travel, dt);
  w.speed = dt > 0 ? travel / dt : 0;
  if (u >= 1) {
    w.direction = -w.direction;
    w.turn = null;
    w.yawRate = 0;
    w.arrival = 0;
    w.sinceTurn = 0;
    sample(w);
  }
}

export function createWalkers(data) {
  const walkers = [],
    random = seeded(86211),
    sections = [];
  for (const [index, raw] of data.paths.entries()) {
    const path = prepare(raw);
    path.ground = data.ground;
    if (path.length < 6) continue;
    // Wider promenades carry two streams. A confined sidewalk has one through direction.
    const widths = path.widths ?? [];
    const narrowDistance = widths
      .slice(1)
      .reduce(
        (sum, width, i) =>
          sum + (Math.min(width, widths[i]) < 0.2 ? path.lengths[i + 1] - path.lengths[i] : 0),
        0,
      );
    path.singleFile = narrowDistance > 1.5;
    path.preferred = path.side < 0 || path.layer === 'mapped-footway' ? 1 : -1;
    for (const [order, from, to, lo, hi] of raw.seeds ?? [
      [index, 0, path.length, ...path.station],
    ]) {
      sections.push({ order, from, to, lo, hi, path });
    }
  }
  sections.sort((a, b) => a.order - b.order);
  for (const { from, to, lo, hi, path } of sections) {
    const popular = lo < 850 || hi > 10900;
    const count = Math.max(1, Math.round((to - from) / (popular ? 13.8 : 23)));
    for (let i = 0; i < count; i++) {
      // These cells distribute initial arrivals. Every walker can use the entire connected pavement.
      const birthStart = from + (i * (to - from)) / count,
        birthEnd = from + ((i + 1) * (to - from)) / count;
      const style = walkers.length,
        preference = random();
      const direction = path.singleFile || preference < 0.73 ? path.preferred : -path.preferred;
      const start = 0.55,
        end = path.length - 0.55;
      const w = {
        id: style,
        path,
        start,
        end,
        distance: clamp(
          birthStart + (birthEnd - birthStart) * (0.08 + 0.84 * random()),
          start,
          end,
        ),
        direction,
        pace: 0.9 + 0.54 * random(),
        stride: 1.22 + 0.2 * random(),
        speed: 1,
        scale: 0.965 + 0.072 * random(),
        phase: TAU * random(),
        personality: reactions[style % reactions.length],
        patience: 8 + random() * 6,
        delay: 0.2 + 0.4 * random(),
        style: random(),
        mode: 'walk',
        target: -1,
        wait: 0,
        lost: 0,
        dwell: 0,
        age: 0,
        cooldown: 0,
        targetX: 0,
        targetZ: 0,
        gaze: 0,
        pitch: 0,
        phone: 0,
        motion: 1,
        stepScale: 1,
        yawRate: 0,
        arrival: 0,
        sinceTurn: 0,
        dismissed: new Set(),
        simulatedAt: 0,
      };
      w.gaitIndex = w.pace < 1.04 ? 0 : w.pace > 1.33 ? 2 : 1;
      if (w.id % 11 === 8 && !path.singleFile && path.length >= 60) {
        w.gaitIndex = 3;
        w.pace = streetRunPace(w.style);
        w.stride = 2.35 * w.scale;
        w.speed = w.pace;
      }
      w.lane = 0.31 + 0.065 * w.style;
      w.stroller = w.gaitIndex !== 3 && !path.singleFile && w.id % 9 === 5;
      sample(w);
      w.heading = w.tangent + (direction < 0 ? Math.PI : 0);
      walkers.push(w);
    }
  }
  return walkers;
}

// The body of the car must be at a real curb on this side. A street passing
// above a tunnel, the opposite carriageway and the centre of the race do not qualify.
export function curbCars(course, racers) {
  const cars = [];
  for (let i = 0; i < racers.length; i++) {
    const r = racers[i];
    if (r.flight?.height > 3 || course.inUnderpass(r.d) || r.road.y > 1.65) continue;
    const [left, right] = course.roadEdges(r.d);
    const half = (r.car?.width ?? 1.9) * 0.5;
    const toLeft = r.lane - left - half,
      toRight = right - r.lane - half;
    const nearest = Math.min(toLeft, toRight);
    if (nearest > Math.min(2.35, (right - left) / 2 - half - 0.55) || nearest < -3.2) continue;
    cars.push({
      id: i,
      side: toLeft < toRight ? -1 : 1,
      s: r.d,
      x: r.x,
      z: r.z,
      y: r.road.y,
      speed: Math.abs(r.speed),
    });
  }
  return cars;
}

function nearbyCar(w, cars) {
  // These riverside-district footways lie beyond the other motor carriageway.
  if (w.path.layer === 'mapped-footway') return null;
  let picked = null,
    best = Infinity;
  for (const c of cars) {
    if (
      w.dismissed.has(c.id) ||
      c.side !== w.path.side ||
      Math.abs(c.s - w.station) > 32 ||
      Math.abs(c.y - w.y) > 2.6
    )
      continue;
    const sq = (c.x - w.x) ** 2 + (c.z - w.z) ** 2;
    const range = c.id === w.target ? 18.5 : 15;
    if (sq > range * range) continue;
    if (c.id === w.target) return c;
    // Within the same group of spectators the player's car attracts priority.
    const score = sq - (c.id === 0 ? 23 : 0);
    if (score < best) {
      best = score;
      picked = c;
    }
  }
  return picked;
}

function leave(w) {
  if (w.target >= 0) w.dismissed.add(w.target);
  w.mode = 'walk';
  w.target = -1;
  w.wait = 0;
  w.age = 0;
  w.lost = 0;
  w.dwell = 0;
  w.cooldown = 3.7 + 4.5 * w.style;
}

const remaining = (w) => Math.max(0, w.direction > 0 ? w.end - w.distance : w.distance - w.start);

export function resumeWalker(w, elapsed) {
  if (w.turn && elapsed > 0) {
    const part = Math.min(elapsed, w.turn.duration - w.turn.elapsed);
    walkAround(w, part);
    elapsed -= part;
  }
  if (elapsed <= 0) return;
  // Project an unseen traveller along the same itinerary, including time spent
  // at its real destination. Re-entry is a separate visibility-checked event.
  const travel = Math.min(w.pace * elapsed, remaining(w));
  w.distance = clamp(w.distance + w.direction * travel, w.start, w.end);
  w.phase = (w.phase + (TAU * travel) / w.stride) % TAU;
  w.sinceTurn += elapsed;
  w.arrival = remaining(w) < 0.002 ? w.arrival + Math.max(0, elapsed - travel / w.pace) : 0;
  faceTravel(w);
}

function faceTravel(w) {
  sample(w);
  w.heading = w.tangent + (w.direction < 0 ? Math.PI : 0);
  w.travelYaw = w.heading;
  w.speed = w.arrival ? 0 : w.pace;
  w.motion = w.arrival ? 0 : 1;
  w.stepScale = w.arrival ? 0.34 : 1;
  w.yawRate = w.gaze = w.pitch = w.phone = 0;
  leave(w);
  w.cooldown = 0;
}

export function enterWalkway(w) {
  w.turn = null;
  w.distance = w.direction > 0 ? w.start : w.end;
  w.arrival = 0;
  w.sinceTurn = 0;
  w.dismissed.clear();
  w.target = -1;
  faceTravel(w);
}

function turnToward(w, desired, dt) {
  let error = angleBetween(w.heading, desired);
  // Choose one shoulder for a near half-turn. A moving gaze target may cross
  // the angle seam without changing which foot the person is turning over.
  if (Math.abs(error) > Math.PI - 0.2 && Math.abs(w.yawRate) > 0.25 && error * w.yawRate < 0)
    error += Math.sign(w.yawRate) * TAU;
  const limit = 2.05,
    acceleration = 4.8;
  const targetRate =
    Math.sign(error) *
    Math.min(limit, 3.8 * Math.abs(error), Math.sqrt(2 * acceleration * Math.abs(error)));
  const previous = w.yawRate;
  w.yawRate += clamp(targetRate - previous, -acceleration * dt, acceleration * dt);
  const step = (previous + w.yawRate) * 0.5 * dt;
  if (step * error >= 0 && Math.abs(step) >= Math.abs(error)) {
    w.heading += error;
    w.yawRate = 0;
  } else w.heading += step;
  return angleBetween(w.heading, desired);
}

export function advanceWalker(w, dt, cars, headway = Infinity) {
  if (dt <= 0) return;
  if (w.turn) {
    walkAround(w, dt);
    return;
  }
  w.sinceTurn += dt;
  for (const id of w.dismissed) {
    if (!cars.some((c) => c.id === id && Math.hypot(c.x - w.x, c.z - w.z) < 23))
      w.dismissed.delete(id);
  }
  const car = nearbyCar(w, cars);
  w.cooldown = Math.max(0, w.cooldown - dt);
  if (car) {
    const switched = w.target !== car.id;
    if (switched && !w.cooldown) {
      w.target = car.id;
      w.wait = 0;
      w.dwell = 0;
      w.age = 0;
      w.mode = 'walk';
    }
    if (w.target === car.id) {
      w.targetX = car.x;
      w.targetZ = car.z;
      w.lost = 0;
      w.wait += dt;
      w.dwell = car.speed < 5.3 ? w.dwell + dt : 0;
      if (w.mode === 'walk' && w.wait > (car.speed > 8 ? w.delay * 0.25 : w.delay))
        w.mode = 'glance';
      if (w.mode === 'glance' && w.dwell > w.delay + 0.58 && w.personality !== 0) {
        const toward = (car.x - w.x) * Math.sin(w.tangent) + (car.z - w.z) * Math.cos(w.tangent);
        const spacing = (w.id % 2 ? 1 : -1) * (0.9 + 0.65 * w.style);
        const ahead = clamp(toward * w.direction + spacing, 0.52 + 0.45 * w.style, 5.2);
        w.spot = clamp(w.distance + w.direction * ahead, w.start, w.end);
        w.mode = 'approach';
      }
      if (w.mode !== 'walk') w.age += dt;
      if (w.age > w.patience || (w.personality === 0 && w.age > 2.4)) leave(w);
    }
  } else if (w.target >= 0) {
    w.lost += dt;
    if (w.lost > (w.mode === 'photo' || w.mode === 'watch' ? 1.35 : 0.6)) leave(w);
  }
  if (w.mode === 'approach' && headway < 0.18 && Math.hypot(w.targetX - w.x, w.targetZ - w.z) < 12)
    w.spot = w.distance;
  if (w.mode === 'approach' && Math.abs(w.spot - w.distance) < 0.13)
    w.mode = w.personality === 2 || w.personality === 3 ? 'photo' : 'watch';

  const stationary = w.mode === 'watch' || w.mode === 'photo';
  const targetYaw = Math.atan2(w.targetX - w.x, w.targetZ - w.z);
  if (
    w.arrival > 20 + 22 * w.style &&
    w.sinceTurn > 82 + 50 * w.style &&
    w.stroller &&
    w.mode === 'walk' &&
    Math.abs(w.lateral) > 0.28 &&
    headway > 0.72
  ) {
    w.turn = {
      origin: w.distance,
      radius: Math.abs(w.lateral),
      angle: 0,
      elapsed: 0,
      duration: 2.8 + 0.3 * w.style,
    };
    walkAround(w, dt);
    return;
  }
  const dir = w.direction;
  const travelYaw = w.tangent + (dir < 0 ? Math.PI : 0);
  w.travelYaw = travelYaw;
  const rearward = w.mode === 'glance' ? angleBetween(travelYaw, targetYaw) : 0;
  const shoulderTurn = Math.sign(rearward) * clamp(Math.abs(rearward) - 1.05, 0, 0.2);
  const turn = turnToward(w, stationary ? targetYaw : travelYaw + shoulderTurn, dt);
  const toSpot = w.mode === 'approach' ? Math.max(0, dir * (w.spot - w.distance)) : Infinity;
  const available = Math.min(remaining(w), toSpot, headway);
  const cruise = w.mode === 'approach' ? w.pace * 0.85 : w.pace;
  const goal = stationary
    ? 0
    : Math.min(cruise, Math.sqrt(1.65 * Math.max(0, available))) *
      clamp(1.5 - Math.abs(turn), 0, 1);
  w.speed = blend(w.speed, goal, stationary ? 8 : 5.5, dt);
  const facing = clamp((Math.cos(turn) - 0.4) / 0.6, 0, 1);
  const travel = stationary ? 0 : Math.min(w.speed * dt * facing, available);
  w.distance = clamp(w.distance + dir * travel, w.start, w.end);
  if (travel) sample(w);
  w.arrival = remaining(w) < 0.002 ? w.arrival + dt : 0;
  stepCycle(w, travel, dt);
  const observing = w.mode !== 'walk';
  let look = angleBetween(w.heading, targetYaw);
  if (Math.abs(look) > Math.PI - 0.25 && Math.abs(w.gaze) > 0.35 && look * w.gaze < 0)
    look = Math.sign(w.gaze) * Math.abs(look);
  w.gaze = blend(w.gaze, observing ? clamp(look, -1.63, 1.63) : 0, 6.0, dt);
  const separation = Math.hypot(w.targetX - w.x, w.targetZ - w.z);
  w.pitch = blend(
    w.pitch,
    observing ? clamp(Math.atan2(0.82, separation), 0.03, 0.26) : 0,
    5.5,
    dt,
  );
  w.phone = blend(w.phone, w.mode === 'photo' ? 1 : 0, w.mode === 'photo' ? 2.5 : 3.8, dt);
}
