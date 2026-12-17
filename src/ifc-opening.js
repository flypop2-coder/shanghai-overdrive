import {passageCourts} from './financial-passage.js';
import {pavementFootprint,trimCrossingBeds} from './bund-junctions.js';
import {plazaCenter,front,stairHalf,arcAt,upperLip,courtRadius} from './ifc-site.js';

// Two overlapping convex openings. Cutting only a disk would leave
// a false floor over the fan stair between the pavement and the lower court.
const cut=ring=>pavementFootprint(ring.map(([x,z])=>[x,0,z]));
const a=front-stairHalf;
export const ifcCuts=[
  cut(arcAt(courtRadius,a,a+Math.PI*2,120).slice(1)),
  cut([...upperLip,plazaCenter]),
];
export const passageCuts=passageCourts.map(c=>cut(c.outline));
export const financialCuts=[...ifcCuts,...passageCuts];
export function trimCourtGround(batches){
  for(const batch of batches)trimCrossingBeds(batch,financialCuts);
}
