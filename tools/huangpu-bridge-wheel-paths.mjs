// Use the same smoothed wheel paths as the game when cutting the curved approach mesh.
import {readFileSync} from 'node:fs';
import {Course} from '../src/course.js';
import bridges from '../src/huangpu-bridge-roads.json' with {type:'json'};

const network = JSON.parse(readFileSync(0, 'utf8'));
const frames = {};
for (const link of network.links) {
  const key = link.id.split('-')[0];
  const bridge = bridges[key], road = new Course(link);
  const [from, to] = link.modelDeck;
  const cuts = new Set([from, to]);
  for (let s = from; s < to; s += 4) cuts.add(s);
  for (const [s] of link.carriageway.rows) if (from < s && s < to) cuts.add(s);
  frames[link.id] = [...cuts].map(s => {
    const [x,z] = road.raw(s);
    const along = (x - bridge.center[0]) * bridge.direction[0] + (z - bridge.center[1]) * bridge.direction[1];
    const [left,right] = road.roadEdges(s).map(offset => road.at(s,offset));
    return [along,left.x,left.z,right.x,right.z];
  }).sort((a,b) => a[0] - b[0]);
}
process.stdout.write(JSON.stringify(frames));
