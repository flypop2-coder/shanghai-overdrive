import {parkingContact} from './vehicle-contact.js';
import {
  northBundGarageSite as site,
  garageToLocal,
  garageContains,
  garageWalls,
} from './north-bund-garage-site.js';

const entrance = site.outdoorDriveway.map(([x, z]) => garageToLocal(x, z));
const [end, next] = entrance;
const streetBearing = Math.atan2(next[0] - end[0], next[1] - end[1]);
const across = [Math.cos(streetBearing), -Math.sin(streetBearing)];
const along = [Math.sin(streetBearing), Math.cos(streetBearing)];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const gaoyangWaterfront = {
  id: 'gaoyang-waterfront',
  name: '高阳路滨江',
  district: '虹口 · 北外滩',
  arrival: { way: site.osmWay, point: site.roadConnection },
  center: site.roadConnection,
};

function distanceToDrive(x, z) {
  let best = Infinity;
  for (let i = 1; i < entrance.length; i++) {
    const [ax, az] = entrance[i - 1],
      [bx, bz] = entrance[i];
    const dx = bx - ax,
      dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}

function publicSide(x, z) {
  return (x - end[0]) * along[0] + (z - end[1]) * along[1] < 0;
}

function paved(x, z) {
  if (publicSide(x, z)) {
    // The rear axle can still be on the real public street at the join.
    return Math.abs((x - end[0]) * across[0] + (z - end[1]) * across[1]) <= site.drivewayWidth / 2;
  }
  const [left, front, right, back] = site.room;
  return (
    (x >= left && x <= right && z >= front && z <= back) ||
    (x >= site.door.left && x <= site.door.right && z > back && z <= site.door.z) ||
    distanceToDrive(x, z) <= site.drivewayWidth / 2
  );
}

export function atGarageAccess(x, z, road) {
  if (
    Math.abs(x - site.origin[0]) > 22 ||
    Math.abs(z - site.origin[1]) > 30 ||
    !road?.data?.osmWays?.includes(site.osmWay)
  )
    return false;
  const [lx, lz] = garageToLocal(x, z);
  return !publicSide(lx, lz) && paved(lx, lz);
}

export function garageFloor(x, z, streetY) {
  const [, lz] = garageToLocal(x, z);
  return streetY + (site.floorY - streetY) * clamp((end[1] - lz) / (end[1] - site.door.z), 0, 1);
}

function bodyFits(x, z, heading, car) {
  const [cx, cz] = garageToLocal(x, z);
  const a = heading + site.rotationY,
    fx = Math.sin(a),
    fz = -Math.cos(a);
  const rx = -fz,
    rz = fx,
    hw = car.width / 2,
    hl = car.length / 2;
  for (const w of [-hw, hw])
    for (const l of [-hl, hl]) if (!paved(cx + rx * w + fx * l, cz + rz * w + fz * l)) return false;
  for (const {
    local: [x0, z0, x1, z1],
    base,
  } of garageWalls) {
    if (base >= site.floorY + (car.height ?? 1.8)) continue;
    const dx = cx - (x0 + x1) / 2,
      dz = cz - (z0 + z1) / 2,
      hx = (x1 - x0) / 2,
      hz = (z1 - z0) / 2;
    if (
      Math.abs(dx) >= hx + Math.abs(rx) * hw + Math.abs(fx) * hl ||
      Math.abs(dz) >= hz + Math.abs(rz) * hw + Math.abs(fz) * hl ||
      Math.abs(dx * rx + dz * rz) >= hw + hx * Math.abs(rx) + hz * Math.abs(rz) ||
      Math.abs(dx * fx + dz * fz) >= hl + hx * Math.abs(fx) + hz * Math.abs(fz)
    )
      continue;
    return false;
  }
  return true;
}

// Normal road constraints still own the street. Once the car crosses its end,
// sweep the oriented body through the apron, jambs and workshop equipment.
export function resolveGarage(drive, r, previous, onContact) {
  const road = drive.active,
    was = previous && atGarageAccess(previous.x, previous.z, road);
  if (!was && !atGarageAccess(r.x, r.z, road)) return null;
  if (!previous) return 0;
  const dx = r.x - previous.x,
    dz = r.z - previous.z;
  const angle = Math.atan2(
    Math.sin(r.heading - previous.heading),
    Math.cos(r.heading - previous.heading),
  );
  const steps = Math.max(
    1,
    Math.ceil((Math.hypot(dx, dz) + (Math.abs(angle) * r.car.length) / 2) / 0.5),
  );
  const fits = (t) =>
    bodyFits(previous.x + dx * t, previous.z + dz * t, previous.heading + angle * t, r.car);
  for (let i = 1; i <= steps; i++) {
    if (fits(i / steps)) continue;
    let lo = (i - 1) / steps,
      hi = i / steps;
    for (let j = 0; j < 9; j++) {
      const t = (lo + hi) / 2;
      if (fits(t)) lo = t;
      else hi = t;
    }
    r.x = previous.x + dx * lo;
    r.z = previous.z + dz * lo;
    r.heading = previous.heading + angle * lo;
    parkingContact(r,bodyFits,onContact,dx,dz);
    r.road = drive.project(r.x, r.z, r.d);
    r.d = r.road.d;
    r.lane = r.road.lane;
    return 1;
  }
  return 0;
}

export function garageRoomName(x, z) {
  return Math.abs(x - site.origin[0]) < 16 && Math.abs(z - site.origin[1]) < 16 && garageContains(x, z)
    ? site.name
    : '';
}
