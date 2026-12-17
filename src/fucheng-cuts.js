import {pavementFootprint} from './bund-junctions.js';
import {bankAxis} from './fucheng-axis.js';

// Only the old street-level landing and kerb intrude into Fucheng.
// Keep the elevated Super Brand Mall bridge in both pedestrian meshes.
const {at}=bankAxis(10639405);
export const mallStreetCut=pavementFootprint([
  at(13,-3.84),at(64,-3.84),at(64,3.84),at(13,3.84)
].map(([x,z])=>[x,.24,z]));
