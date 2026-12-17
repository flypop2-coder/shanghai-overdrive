import bridges from './huangpu-bridge-roads.json' with {type:'json'};

// These exact OSM carriageways have their own deck, approach slab and paint.
// Xupu uses the existing S20 racing surface and owns only the superstructure.
const owners = new Map();
for (const bridge of Object.values(bridges)) {
  for (const road of bridge.carriageways) {
    for (const way of road.ways) owners.set(way, bridge);
  }
}
export const huangpuBridgeRoad = way => owners.get(way);

export function huangpuBridgeSurface(way, x, z) {
  const bridge = huangpuBridgeRoad(way);
  if (!bridge) return null;
  const s = (x - bridge.center[0]) * bridge.direction[0] + (z - bridge.center[1]) * bridge.direction[1];
  const knots = bridge.profile;
  for (let i=1; i<knots.length; i++) {
    const [end,b] = knots[i];
    if (s>end) continue;
    const [start,a] = knots[i-1];
    return a + (b-a)*Math.max(0,(s-start)/(end-start));
  }
  return knots.at(-1)[1];
}
