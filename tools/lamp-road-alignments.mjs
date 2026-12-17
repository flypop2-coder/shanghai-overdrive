// Supply the game's actual kerbs and deck elevations to the offline pole layout.
import { readFileSync } from 'node:fs';
import { loadNetwork } from './audit_local_street_network.mjs';
import { bundRoadSurveys } from '../src/bund-road-survey.js';

const {main} = loadNetwork(process.argv[2]);
const districts = JSON.parse(readFileSync(new URL('./surveys/central-shanghai-boundaries.json', import.meta.url)));
const points = Object.values(districts.districts).flatMap(d => d.polygons.flat(2));
const xs=points.map(p=>p[0]), zs=points.map(p=>p[1]);
const bounds=[Math.min(...xs)-80,Math.min(...zs)-80,Math.max(...xs)+80,Math.max(...zs)+80];
const output=[];
for (const road of main.roads.values()) {
  const ways=road.data.osmWays ?? road.data.sourceWayIds ?? [];
  if (!ways.length) continue;
  const segments=[], reserved=bundRoadSurveys.get(road.id)?.range;
  for (let s=0; s<road.length; s+=7) {
    const end=Math.min(s+7,road.length), mid=(s+end)/2;
    const a=road.point(s), b=road.point(end);
    if (a.x<bounds[0] || a.x>bounds[2] || a.z<bounds[1] || a.z>bounds[3]) continue;
    const opposite=road.parallelSection(mid);
    segments.push([a.x,a.z,b.x,b.z,a.y,b.y,...road.roadEdges(mid),
      ...(opposite?[opposite.left,opposite.right]:[null,null]),
      !!road.inUnderpass(mid) || !!(reserved && mid>=reserved[0] && mid<=reserved[1])]);
  }
  if (segments.length) output.push({ways,opposing:road.data.opposingWayIds??[],segments});
}
process.stdout.write(JSON.stringify(output));
