import {axis} from './river-culture-sites.js';

// Four OSM ways end at four distinct nodes around a single junction.
// Setbacks are from the last node, not from the nominal centre, since
// the north and south refuges are different widths. Timing is simulated.
const incoming=new Map([
  [1108464060,{end:[560.1,-1823.1],back:29.8,phase:9}],
  [166332793,{end:[586.5,-1823.6],back:38.1,phase:9}],
  [964451991,{end:[575.4,-1835.7],back:29.6,phase:43}],
  [1108464058,{end:[567.2,-1805.8],back:31.3,phase:43}],
]);
export const junctionFrame=axis(573,-1822,.795,-.606);
export const crossingSurface=junctionFrame.path([
  [-38,-11],[-19,-13],[-13,-18],[-12,-31],[16,-31],[16,-18],[21,-13],[32,-12],
  [32,10],[20,12],[15,19],[13,36],[-21,36],[-20,25],[-24,20],[-38,19]]);
export function yinchengStop(way,length,x,z){
  const arm=incoming.get(way);
  if(!arm||length<=arm.back||Math.hypot(x-arm.end[0],z-arm.end[1])>.45)return;
  return {s:Math.round((length-arm.back)*10)/10,phase:arm.phase,sign:1,plan:0};
}
export function localYinchengStop(road){
  const way=road.data?.osmWays?.at(-1);
  if(!road.local||!incoming.has(way))return;
  const p=road.at(road.length);
  return yinchengStop(way,road.length,p.x,p.z);
}


// Rounded noses of the planted islands. Preserve the two through gaps
// on each crossing and end the southeast bed before the open tunnel cut.
export const refugeBeds=[
 junctionFrame.path([[-8.4,36.92],[-8.4,31.16],[-7.1,28.98],[-5.51,27.64],[-2.8,27.18],[-.63,27.62],[1.47,28.89],[2.61,31.41],[2.91,37.46]]),
 junctionFrame.path([[-36.57,-.51],[-34.01,-.58],[-32.41,.46],[-31.83,2.62],[-32.24,5.31],[-33.18,7.16],[-36.85,7.92]]),
 junctionFrame.path([[-1.1,-31.6],[-1.11,-28.67],[-.61,-27.22],[1.12,-26.42],[3.05,-26.48],[4.85,-27.41],[5.32,-28.88],[5.34,-31.58]]),
 junctionFrame.path([[39.35,-2.08],[40.91,-2.76],[81.04,-1.48],[81.47,-.87],[80.54,-.26],[41.26,.49],[39.55,-.33]])];

// The original four-node road mesh assigned lamps to its internal kerbs.
// Move the fixtures and their lighting footprints together to the refuges.
const posts=[
  [564.25,-1833.75,1.96,-29.68,-1,0],
  [558.25,-1812.25,-34.63,3.46,0,1],
  [585.25,-1833.5,42.83,-1.14,0,-1],
  [580.75,-1810.5,-2.67,32,1,0],
  [562.25,-1791.25,-28.3,21.39,0,-1],
  [546,-1818.25,-26.44,-15.55,0,1],
  [603,-1829.5,26.63,15.67,0,-1],
  [570.5,-1790.25,-24.8,25.7,1,0],
  [572.5,-1851,20.2,-26.4,-1,0],
  [599.25,-1814.5,19.84,26.53,-1,0],
  [583,-1848.25,32.4,-16.7,0,1],
];
export function eastLamp(p){
  if(p.x<542||p.x>607||p.z< -1852||p.z> -1787||p.underDeck||p.y>1)return p;
  const row=posts.find(([x,z])=>p.x===x&&p.z===z);
  if(!row)return p;
  const [,,u,v,du,dv]=row,[x,z]=junctionFrame(u,v),[X,Z]=junctionFrame(u+du,v+dv);
  return {...p,x,z,ux:X-x,uz:Z-z};
}
