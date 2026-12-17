// All lateral distances here are metres to the driver's right of the planned
// route. That frame also works on reverse navigation legs and on the far deck.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (u) => u * u * (3 - 2 * u);
function shiftAt(plan, advance) {
  if (!plan) return 0;
  const u = clamp((plan.travel + advance) / plan.length, 0, 1);
  return plan.from + (plan.to - plan.from) * smooth(u);
}
function laneRange(point) {
  return point.sign > 0
    ? [point.passLeft - point.offset, point.passRight - point.offset]
    : [point.offset - point.passRight, point.offset - point.passLeft];
}
function forwardTraffic(race, road, station, first, horizon, history) {
  const p = race.player,
    out = [],
    cos = Math.cos(first.heading),
    sin = Math.sin(first.heading);
  for (const other of race.streetVehicles ?? race.racers) {
    if (other === p || other.finish != null || Math.abs((other.flight?.y ?? other.road.y) - p.road.y) > 2.5)
      continue;
    const dx = other.x - first.x,
      dz = other.z - first.z;
    if (dx * dx + dz * dz > (horizon + 20) ** 2) continue;
    let along = dx * sin - dz * cos,
      side = dx * cos + dz * sin,
      bearing = first.heading;
    if (road === (other.streetRoad ?? race.course) && Number.isFinite(other.d)) {
      along = (other.d - station) * first.sign;
      if (road.closed) along -= Math.round(along / road.length) * road.length;
      const at = road.at(station + along * first.sign);
      side = (other.lane - first.offset) * first.sign;
      bearing = at.heading + (first.sign < 0 ? Math.PI : 0);
    }
    if (along < -65 || along > horizon || Math.abs(side) > 25) continue;
    const yaw = other.heading - bearing;
    let lateral = other.speed * Math.sin(yaw);
    if (road === (other.streetRoad ?? race.course) && Number.isFinite(other.lane)) {
      const last = history.get(other),
        elapsed = race.time - (last?.time ?? race.time);
      if (elapsed > 0 && elapsed < 0.3) {
        // Opponents can move sideways independently of their rendered heading.
        const observed = clamp((other.lane - last.lane) / elapsed, -6, 6);
        lateral = (last.rate + (observed - last.rate) * (1 - Math.exp(-elapsed / 0.14))) * first.sign;
      }
      history.set(other, { time: race.time, lane: other.lane, rate: lateral * first.sign });
    }
    out.push({
      other,
      along,
      side,
      speed: other.speed * Math.cos(yaw),
      lateral,
      length: (p.car.length + other.car.length) / 2,
      width: (p.car.width + other.car.width) / 2,
    });
  }
  return out;
}

export function createPassingPilot() {
  let plan = null,
    history = new WeakMap();
  function reset() {
    plan = null;
    history = new WeakMap();
  }
  function update(race, road, station, first, sample, pace, finish) {
    const p = race.player,
      sign = first.sign,
      speed = Math.max(0, p.speed);
    const position = (p.lane - first.offset) * sign;
    const horizon = Math.max(45, speed * 2.6 + 32, (speed * speed) / 46 + speed * 0.25 + 10);
    const traffic = forwardTraffic(race, road, station, first, horizon, history);
    if (plan && (plan.road !== road || plan.sign !== sign || Math.abs(station - plan.last) > 45)) reset();
    if (plan) {
      plan.travel += Math.max(0, (station - plan.last) * sign);
      plan.last = station;
      if (!plan.lead && plan.travel >= plan.length) reset();
    }
    function path(from, to) {
      // A faster approach starts the change farther back. This bounds lateral
      // acceleration while reserving enough grip for the road's own curvature.
      return {
        road,
        sign,
        last: station,
        travel: 0,
        from,
        to,
        length: Math.max(9, Math.max(7, speed) * Math.max(0.85, Math.sqrt((6 * Math.abs(to - from)) / 10))),
      };
    }
    function spaceFor(option, lead, returning = false) {
      for (const t of [0, 0.4, 0.75, 1, 1.35]) {
        const s = option.length * t,
          point = t ? sample(s) : first;
        if (point.legRoad !== road || s > finish - 4) return false;
        const [l, r] = laneRange(point);
        const shift = shiftAt(option, s);
        if (
          shift < Math.min(option.from, returning ? Math.min(l, 0) : l) - 0.02 ||
          shift > Math.max(option.from, returning ? Math.max(r, 0) : r) + 0.02
        )
          return false;
      }
      return traffic.every((o) => {
        if (o === lead) return true;
        const window = clamp(option.length / Math.max(8, speed) + 0.7, 1.2, 2.9);
        // The pursuit car can still be on throttle as we lift into a bend.
        const relative = o.speed - speed + (o.along < 0 ? clamp(speed - pace + 3, 0, 8) : 0),
          body = o.length + 3.2;
        let entry = 0,
          exit = window;
        if (Math.abs(relative) < 0.01) {
          if (Math.abs(o.along) > body) return true;
        } else {
          const a = (-body - o.along) / relative,
            b = (body - o.along) / relative;
          entry = Math.max(entry, Math.min(a, b));
          exit = Math.min(exit, Math.max(a, b));
          if (entry > exit) return true;
        }
        let last = null;
        for (const seconds of [entry, (entry + exit) / 2, exit]) {
          const side = o.side + clamp(o.lateral * seconds, -3, 3) - shiftAt(option, speed * seconds);
          if (Math.abs(side) < o.width + 0.65 || (last !== null && side * last < 0)) return false;
          last = side;
        }
        return true;
      });
    }
    const lead = traffic
      .filter(
        (o) =>
          o.along > 0 &&
          o.speed >= -1 &&
          Math.abs(o.side - position) < o.width + 1.0 &&
          o.along - o.length < Math.max(18, Math.max(0, speed - o.speed) * 2.6 + speed * 0.55) &&
          pace > o.speed + 2,
      )
      .sort((a, b) => a.along - b.along)[0];
    // Retain the chosen side until both bumpers have cleared. Look for a way
    // around a second slower car in a queue before returning to the through lane.
    if (plan?.lead) {
      const old = traffic.find((o) => o.other === plan.lead);
      if (!old || old.along < -old.length - 4 || (old.along > old.length + 8 && old.speed > speed + 2)) {
        const back = path(position, 0);
        if (spaceFor(back, null, true)) plan = Math.abs(position) < 0.15 ? null : back;
      }
    }
    if (lead && plan?.lead !== lead.other && (!plan?.lead || plan.travel >= plan.length * 0.75) && speed >= 2) {
      const [left, right] = laneRange(first),
        gap = lead.width + 0.95;
      const options = [lead.side - gap, lead.side + gap]
        .map((to) => path(position, clamp(to, left, right)))
        .filter((o) => Math.abs(o.to - lead.side) >= lead.width + 0.62)
        .sort(
          (a, b) =>
            Math.abs(a.to - position) - Math.abs(b.to - position) ||
            Math.min(b.to - left, right - b.to) - Math.min(a.to - left, right - a.to),
        );
      const chosen = options.find((o) => spaceFor(o, lead));
      if (chosen) {
        chosen.lead = lead.other;
        plan = chosen;
      }
    }
    // Hold lateral separation even after the front bumpers draw level. A
    // weaving opponent can close an initially usable gap while still alongside.
    let sideLimit = Infinity;
    const [left, right] = laneRange(first);
    if (left <= right) {
      for (const o of traffic) {
        const closing = o.along < 0 ? o.speed - speed + clamp(speed - pace + 2, 0, 8) : speed - o.speed;
        const proximity = o.length + Math.max(2, closing * (o.along < 0 ? 1.25 : 0.48));
        if (Math.abs(o.along) > proximity || o.speed < 0) continue;
        const away = Math.sign(position - o.side) || 1;
        const theirSide = o.side + clamp(o.lateral * 0.48, -1.2, 1.2);
        const needed = theirSide + away * (o.width + 0.8);
        if ((shiftAt(plan, Math.max(4, speed * 0.32)) - needed) * away >= 0) continue;
        const safe = clamp(needed, left, right);
        if ((safe - position) * away > -0.2 && (!plan || Math.abs(plan.to - safe) > 0.3)) {
          const avoid = path(position, safe);
          avoid.length = Math.max(5, speed * 0.55);
          if (spaceFor(avoid, o)) {
            avoid.lead = o.other;
            plan = avoid;
          }
        }
        if (o.along > 0 && (safe - theirSide) * away < o.width + 0.5)
          sideLimit = Math.min(sideLimit, Math.max(0, o.speed - 1.8));
      }
    }
    function offset(ahead) {
      const point = sample(ahead);
      if (!plan || point.legRoad !== road) return point;
      const [lo, hi] = laneRange(point);
      if (lo > hi) return point;
      const shift = clamp(shiftAt(plan, ahead), Math.min(lo, 0), Math.max(hi, 0));
      point.x += Math.cos(point.heading) * shift;
      point.z += Math.sin(point.heading) * shift;
      point.offset += sign * shift;
      point.clearance = Math.min(point.offset - point.leftEdge, point.rightEdge - point.offset) - p.car.width / 2;
      return point;
    }
    let limit = Math.min(pace, sideLimit);
    for (const o of traffic) {
      if (o.along <= 0) continue;
      const gap = o.along - o.length,
        closing = Math.max(0, speed - o.speed);
      const until = clamp(gap / Math.max(2, closing), 0, 2.3);
      // Include time spent alongside, even if the front bumpers already overlap.
      const overlap = clamp((gap + 2 * o.length) / Math.max(2, closing), 0.3, 1.4);
      const relativeNow = o.side - position;
      const separation = (t) => o.side + clamp(o.lateral * t, -3, 3) - shiftAt(plan, speed * t);
      const relativeEntry = separation(until),
        relativeExit = separation(Math.max(until, overlap));
      const now = Math.abs(relativeNow);
      const predicted =
        relativeEntry * relativeExit <= 0 ? 0 : Math.min(Math.abs(relativeEntry), Math.abs(relativeExit));
      if (now > o.width + 0.65 && predicted > o.width + 0.65 && relativeNow * relativeEntry > 0) continue;
      if (predicted > o.width + 0.65 && gap > Math.max(1.5, closing * 0.48)) continue;
      if (now > o.width + 0.65 && gap < 0 && predicted > o.width + 0.65) continue;
      const room = Math.max(0, gap - 1.2 - speed * 0.13);
      const leadSpeed = Math.max(0, o.speed);
      limit = Math.min(limit, Math.max(0, leadSpeed + (gap - 2.4) * 0.97), Math.sqrt(leadSpeed ** 2 + 52 * room));
    }
    return {
      sample: plan ? offset : sample,
      pace: Math.max(0, limit),
      changing: !!plan && plan.travel < plan.length,
    };
  }
  return { update, reset };
}
