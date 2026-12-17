const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// Cartographic tiles contain footpaths and water too. Select from the same road
// geometry that supports the vehicle, including local streets and elevated decks.
export function pickTeleportRoad(drive, x, z, radius) {
  let best, score = Infinity;
  function consider(hit) {
    if (!hit || hit.cost > radius * radius) return;
    // Break close ties on overlapping streets in favour of the current course.
    const cost = Math.sqrt(hit.cost) - (hit.road === drive.active ? 2 : hit.road.local ? 0 : 1);
    if (cost < score) { best = hit; score = cost; }
  }
  for (const chunk of drive.network.nearby(x, z, radius))
    consider(drive.closest(chunk.road, x, z, chunk.start, chunk.end));
  consider(drive.network.local?.nearest(x, z, {radius}));
  return best ? {road:best.road.id, s:best.s} : null;
}

export function teleportSite(drive, target, racers) {
  const road = drive.network.road(target?.road);
  if (!road || !Number.isFinite(target.s)) return null;
  const player = racers[0];
  const margin = Math.min(road.length / 2, player.car.length / 2 + 1);
  const step = Math.max(7, player.car.length + 2);
  const offsets = [0];
  for (let i = 1; i <= racers.length + 1; i++) offsets.push(step * i, -step * i);
  const rivals = racers.slice(1);
  for (const offset of offsets) {
    const s = clamp(target.s + offset, margin, road.length - margin);
    const at = road.at(s);
    // Navigation chooses the direction after replanning. Check both possible
    // lane centres against opponents, including those on intersecting streets.
    const occupied = [false,true].some(reverse => {
      const lane = road.trafficLane?.(s,reverse) ?? 0, x = at.x - at.tz*lane, z = at.z + at.tx*lane;
      return rivals.some(r => Math.abs(r.road.y - at.y) < 2.5 && Math.hypot(r.x-x,r.z-z) <
        (Math.hypot(r.car.length,r.car.width) + Math.hypot(player.car.length,player.car.width)) / 2 + .5);
    });
    if (occupied) continue;
    return {road, s, point:at};
  }
  return null;
}
