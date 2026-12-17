import {boxRoute} from './box-route.js';
import {pavementFootprint} from './bund-junctions.js';
import {huangpuBridgeRoad} from './huangpu-bridge-roads.js';
import {junctionMouths} from './junction-mouths.js';
import { bundFootprint } from './bund-road-survey.js';
// The registered bridge models own their decks and footways. Older route
// extracts lack way IDs, but preserve both surveyed endpoints to the decimetre.
const bridgeLines = [
  [27498117, [-990.3,-2095.2], [-961.6,-2200]],
  [431722284, [-984.1,-2093.8], [-953.7,-2197.6]],
  [431722285, [-997,-2097.3], [-966.8,-2201.6]],
  [144965773, [-1202.2,-2280], [-1214.5,-2200.3]],
  [1467932122, [-1195.9,-2279.6], [-1207.9,-2199.2]],
  [1467932126, [-1209.1,-2281.6], [-1221.5,-2201.3]],
  [73897717, [-1662.9,-1998.8], [-1683.7,-2043.1]],
  [73897718, [-1627.6,-1933.9], [-1662.9,-1998.8]],
  [73897730, [-1692.3,-2033.2], [-1672.1,-1989]],
  [73897732, [-1672.1,-1989], [-1636.7,-1927.7]],
  [177594560, [-1394.4,-2182.6], [-1404.3,-2255.2]],
  [1467932127, [-1413.3,-2261.3], [-1400.6,-2155.2]],
  [1467932132, [-1385.5,-2164.2], [-1398.8,-2266.5]],
  [175300784, [-2278.4,-1959.7], [-2281.6,-1897.8]],
  [24577531, [-2281.6,-1897.8], [-2281.9,-1892.3]],
];
const gardenCut=pavementFootprint([[296,-1203],[307,-1238],[356,-1238],[375,-1190],
  [375,-1156],[354,-1138],[319,-1138],[296,-1164]].map(([x,z])=>[x,.23,z]));
// Beyond the finish the old pavement extrapolated the tangent of the
// eastbound lanes straight through w40784707. Their actual axes bend apart.
// Clip both the visible strip and its contact edges at the shared node.
const residenceCut=pavementFootprint([[222.8,-1200],[229,-1220],[312,-1220],
  [312,-1150],[232,-1150]].map(([x,z])=>[x,.23,z]));
const puchengMouth=pavementFootprint([[823.5,-1091],[832,-1092],[834,-1075],[824,-1074]]
  .map(([x,z])=>[x,.27,z]));
// The original race-side paving also contains the narrow median islands.
// Clip those polygons (and their contact surfaces) at the three zebras.
const ringCrossings=[
  [[72.66,-1142.86],[95.76,-1165.58],[121.75,-1157.26],[133.24,-1133.45],[100.46,-1103.87]],
  [[215.2,-952.5],[243.26,-974.3],[267.21,-960.3],[270.1,-930.94],[234.48,-917.87]],
  [[334.1,-1003.91],[384.43,-1008.32],[391.79,-930.07],[341.03,-925.22]],
].map(r=>pavementFootprint(r.map(([x,z])=>[x,.45,z])));
const bridgeWays = new Set(bridgeLines.map(([id]) => id));
export function registeredDeckWay(way, points, layer) {
  if (bridgeWays.has(way) || huangpuBridgeRoad(way)) return way;
  if (way != null || (layer != null && layer <= 0) || points.length < 2) return;
  // The original Bund basemap rounds to metres; regional extracts use decimetres.
  const tolerance = layer == null ? .65 : .2;
  const near = (p,q) => Math.abs(p[0]-q[0]) < tolerance && Math.abs(p[1]-q[1]) < tolerance;
  const a = points[0], b = points.at(-1);
  return bridgeLines.find(([,p,q]) => (near(a,p) && near(b,q)) || (near(b,p) && near(a,q)))?.[0];
}

// Join the route's measured widths and street-plan openings to the nodes at
// which the player can actually enter a connecting road in the city network.
export function connectedPlan(network, road, survey) {
  if (!network) return survey;
  const {intervals,beds}=junctionMouths(network,road,survey);
  function inside(s,rows){
    let lo=0,hi=rows.length;
    while(lo<hi){
      const i=(lo+hi)>>>1;
      if(rows[i][1]<s)lo=i+1;else hi=i;
    }
    return lo<rows.length && rows[lo][0]<=s;
  }
  function junctionAt(s,side=0){
    return (side<=0 && inside(s,intervals[0])) || (side>=0 && inside(s,intervals[1]));
  }
  const plan = Object.create(survey ?? null);
  plan.bundArea = bundFootprint(network);
  const bounds=road.bounds;
  plan.crossingBeds=plan.bundArea?.pavement.filter(b=>!bounds ||
    (b.x0<=bounds[2]+30 && b.x1>=bounds[0]-30 && b.z0<=bounds[3]+30 && b.z1>=bounds[1]-30));
  const riverBeds=plan.bundArea?.riverPavement?.filter(b=>!bounds ||
    (b.x0<=bounds[2]+30 && b.x1>=bounds[0]-30 && b.z0<=bounds[3]+30 && b.z1>=bounds[1]-30));
  plan.roadsideBeds=riverBeds?.length ? [...plan.crossingBeds,...riverBeds] : plan.crossingBeds;
  // The old route tile projected its raised footways halfway across
  // Yincheng. Cut the same footprint from pavement and contact edges.
  if(survey&&(!bounds||bounds[0]<440&&bounds[2]>220&&bounds[1]<-1080&&bounds[3]>-1270))
    plan.roadsideBeds=[...(plan.roadsideBeds??[]),gardenCut];
  if(survey&&road.id==='bund-lujiazui')
    plan.roadsideBeds=[...(plan.roadsideBeds??[]),residenceCut,puchengMouth,...ringCrossings];
  plan.walkCuts=beds.length ? [...(plan.roadsideBeds ?? []),...beds] : plan.roadsideBeds;
  plan.junctionAt = junctionAt;
  plan.junctionStations=[...new Set(intervals.flat(2))].sort((a,b)=>a-b);
  plan.width = (s) => survey ? survey.width(s) : road.roadEdges(s);
  // The exit lane flares into the left-hand lane before its centreline
  // meets the Ring. Stop the old 1.5 m sidewalk at the painted nose.
  const ringOpen=(s,side)=>road.id==='bund-lujiazui'?
    side<0&&s>=11266&&s<=11302 || s>=11459&&s<=11537 :
    road.id==='huaihai-east'&&side<0&&(s>=1032&&s<=1099||s>=803&&s<=833||s>=1185&&s<=1222);
  plan.street = (s, side = 0) => !!survey?.street(s) || junctionAt(s, side)||ringOpen(s,side);
  plan.openAt = (s, side) => !!survey?.openAt(s,side) || junctionAt(s,side)||ringOpen(s,side)
    || !!road.data.carriageway?.sideOpenings?.some(([a,b,dir]) => a<=s && s<b && (!dir || dir===side));
  plan.kindAt = (s, kind) => {
    const span = road.data.bridgeSpan ?? road.data.trussDeck?.span;
    if (span && s >= span[0] && s <= span[1]) return 'bridge';
    if (road.id !== 'bund-lujiazui') return kind;
    const tunnel = road.inUnderpass(s);
    return tunnel && s >= tunnel.covered[0] && s <= tunnel.covered[1] ? 'tunnel'
      : road.point(s).y > 3 ? 'elevated' : kind;
  };
  return plan;
}

// Main-network approaches have surveyed heights and widths, most noticeably at
// the ends of the bridges. Side streets already have source geometry in each map.
export function junctionApproaches(network, course) {
  if (!network) return [];
  const ranges = new Map();
  for (const node of network.stops.get(course.id) ?? []) for (const exit of node.exits) {
    const road = network.roads.get(exit.road);
    if (!road || road === course || road.id === course.id) continue;
    const a = Math.max(0, exit.s-115), b = Math.min(road.length, exit.s+115);
    if (!ranges.has(road)) ranges.set(road, []);
    ranges.get(road).push([a,b]);
    // Both ends see the complete bridge deck and its ramps under the same truss.
    if (road.data?.trussDeck) {
      const [start, end] = road.data.trussDeck.span;
      ranges.get(road).push([Math.max(0, start - 35), Math.min(road.length, end + 35)]);
    }
  }
  // A long merge can begin outside the default approach scenery window.
  for (const node of junctionMouths(network,course).extended) for (const exit of node.exits) {
    const road=network.roads.get(exit.road);
    if (ranges.has(road)) ranges.get(road).push([Math.max(0,exit.from-12),Math.min(road.length,exit.to+12)]);
  }
  // Riverfront races can see these bridges across the water before joining
  // their roads. Draw the same asphalt and ramps as the open-city renderer.
  for (const road of network.roads.values()) {
    if (!road.data?.suzhouBridge) continue;
    const [west,north,east,south] = road.bounds;
    const inView = course.points.some(([x,z]) =>
      Math.hypot(Math.max(west-x,0,x-east), Math.max(north-z,0,z-south)) < 1900);
    if (inView) ranges.set(road, [[0, road.length]]);
  }
  if (course.id==='bund-lujiazui') {
    const river=network.roads.get('north-suzhou');
    if(river)ranges.set(river,[[0,115],...(ranges.get(river)??[])]);
    // Both portals and both splits are visible from the circuit, even
    // though only the short Dongtai branch touches its forward lanes.
    for(const road of network.roads.values()){
      if(boxRoute(road))ranges.set(road,[[0,road.length]]);
      if(road.id==='xinjian-hongkou')
        ranges.set(road,[[0,road.data.underpasses[0].covered[0]+54],...(ranges.get(road)??[])]);
    }
  }
  const approaches = [];
  for (const [road, intervals] of ranges) {
    const merged = [];
    for (const [from,to] of intervals.sort((a,b)=>a[0]-b[0])) {
      const latest = merged.at(-1);
      if (latest && latest[1] >= from) latest[1] = Math.max(latest[1],to);
      else merged.push([from,to]);
    }
    const plan = connectedPlan(network,road);
    for (const [from,to] of merged) approaches.push({road,from,to,plan});
  }
  return approaches;
}
