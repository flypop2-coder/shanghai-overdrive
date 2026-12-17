import {bankAxis} from './fucheng-axis.js';
import {atStreetGrade} from './street-elevation.js';
import {dongchangLamp} from './dongchang-lamps.js';

// The two lamp inventories share these fittings. Keep the along-road
// spacing except where a lamp needs to clear a landing, stop or crossing.
const rows=[
  [10639405, 3.75, 2.65],
  [1211164737, 3.75, 2.65,[[114.7,108,10.56],[318.8,307],[474,465],[574,562.8]]],
  [10211620, 7, 4.25, [[13.4,25.3],[95.5,89]]],
  [1126658976,3.75,2.65, [[12.7,25.4],[189.1,181]]],
  // On the turning apron both carriageways share much wider outer
  // kerbs. The last column gives the actual offset from the OSM line.
  [1298335698,3.75,2.65, [[7.7,1.22,-12.91]]],
  [1192341097,3.75,2.65, [[16.4,8.6,13.54]]],
  [1192341096,3.75,2.65, [[10.8,12.2,10.97]]],
];
// Centrelines of the lamp wells in the tree strip, rounded to the
// nearest decimetre. Keep grates clear of both inventories.
const lampWells={
  10639405:[36.9,61.4,86.2,110.9,135.4],
  1211164737:[12.7,38.3,63.7,89.3,108,140.4,165.9,191,216.9,242.3,268.2,
    293.2,306.6,369.5,395,420.6,446.1,464.8,497.3,522.9,548.5,562.8],
  10211620:[25.7,41.1,68.4,89.1],
  1126658976:[26.1,38.6,63.6,88.6,114,139,164.2,181.1],
};
export function nearFuchengLamp(way,s,side){
  return side===(way===1126658976?-1:1)&&lampWells[way]?.some(v=>Math.abs(v-s)<2.22);
}
export function fuchengLamp(p){
  const fitted=dongchangLamp(p);
  if(fitted)return fitted;
  if(p.x< -290||p.x>423||p.z< -1440||p.z> -670||p.underDeck||p.y>1)return p;
  for(const [way,width,lateral,stations] of rows){
    if(p.width!==width)continue;
    const {at,closest,half,frame}=bankAxis(way);
    const hit=closest(p.x,p.z);
    if(hit.dist>lateral+.45||Math.abs(hit.d-lateral)>.39)continue;
    const [,s=hit.s,offset]=stations?.find(([at])=>Math.abs(hit.s-at)<3)??[];
    // The waterfront side is covered by the elevated path at the
    // coach bay. Mount its streetlights on the inland pavement.
    const sign=way===1126658976||way===1298335698?-1:1;
    const [x,z]=at(s,offset??sign*(half(s)+.96)),{dx,dz}=frame(s);
    return {...p,x,z,y:atStreetGrade(x,z),ux:sign*dz,uz:-sign*dx,width:2*half(s),
      tier:width===7||way!==10639405&&way!==1211164737?1:p.tier,
      height:Math.max(p.height,half(s)>5?9:7.5)};
  }
  return p;
}
