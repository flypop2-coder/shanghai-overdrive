import {stationStairs,stationPlan} from './magnolia-station.js';
import {pavementFootprint} from './bund-junctions.js';

const {cut,parts}=stationPlan.court;
const footprint=points=>pavementFootprint(points.map(([x,z])=>[x,0,z]));
export const magnoliaCourtCuts=parts.map(indices=>footprint(indices.map(i=>cut[i])));
export const stationCuts=[...stationStairs.map(e=>footprint(e.cut)),...magnoliaCourtCuts,
  footprint(stationPlan.passage.cut),footprint(stationPlan.ring.hotel.cut)];
