// Measure the deck that the tyres actually follow. CityNetwork eases each
// connector into its destination after loading its original height survey.
import { loadNetwork } from './audit_local_street_network.mjs';
const { main } = loadNetwork(process.argv[2]);
const result = {};
for (const [id,road] of main.roads) {
  if (!road.data.elevatedWayRuns?.length && !road.data.parallelRuns?.length) continue;
  result[id] = {start:-90, step:road.step, heights:road.samples.map(p=>Math.round(p.y*1000)/1000)};
}
process.stdout.write(JSON.stringify(result));
