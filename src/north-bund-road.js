import survey from '../tools/surveys/north-bund-road.json' with { type: 'json' };

import { insideNorthPark } from './north-bund-park-site.js';
export { survey as northBundRoad };
const ways = new Set(survey.ways);
export const isEastDaming = way => ways.has(way);
function interval(values,s,key) {
  let lo = 0, hi = values.length-1;
  while (lo+1 < hi) {
    const mid = (lo+hi)>>1;
    if (key(values[mid]) <= s) lo = mid;
    else hi = mid;
  }
  const a=values[lo], b=values[lo+1];
  return [lo,Math.max(0,Math.min(1,(s-key(a))/(key(b)-key(a))))];
}

const value = n => n, first = row => row[0];
const mix = (a,b,t) => a+(b-a)*t;
function streetAxis(axis) {
  const stations=[0];
  for(let i=1;i<axis.length;i++)stations.push(stations[i-1]+Math.hypot(axis[i][0]-axis[i-1][0],axis[i][1]-axis[i-1][1]));
  function centre(s) {
    const [i,t]=interval(stations,s,value),a=axis[i],b=axis[i+1];
    return [mix(a[0],b[0],t),mix(a[1],b[1],t)];
  }
  return {
    stations,
    point(s,u=0) {
      const [x,z]=centre(s),a=centre(s-1.5),b=centre(s+1.5);
      const length=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
      const tx=(b[0]-a[0])/length,tz=(b[1]-a[1])/length;
      return {x:x-tz*u,y:.058,z:z+tx*u,tx,tz};
    },
    project(x,z) {
      let nearest=Infinity,result=0;
      for(let i=1;i<axis.length;i++) {
        const [ax,az]=axis[i-1],dx=axis[i][0]-ax,dz=axis[i][1]-az;
        const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
        const d=(x-ax-t*dx)**2+(z-az-t*dz)**2;
        if(d<nearest) { nearest=d;result=mix(stations[i-1],stations[i],t); }
      }
      return result;
    },
  };
}
const damingAxis=streetAxis(survey.axis);
export const eastDamingPoint=damingAxis.point, northBundRoadLength=damingAxis.stations.at(-1);
export const northBundKnots=[...new Set([...damingAxis.stations,...survey.sections.map(row=>row[0])])]
  .filter(s=>s<=northBundRoadLength).sort((a,b)=>a-b);
export const huangpuAxis=streetAxis(survey.huangpuFrontage.axis);
export function huangpuEdges(s) {
  const edges=survey.huangpuFrontage.edges,[i,t]=interval(edges,s,first),a=edges[i],b=edges[i+1];
  return [mix(a[1],b[1],t),mix(a[2],b[2],t)];
}

export function eastDamingSection(s) {
  const [i,t]=interval(survey.sections,s,first), a=survey.sections[i], b=survey.sections[i+1];
  return {left:mix(a[1],b[1],t), median:mix(a[2],b[2],t), right:mix(a[3],b[3],t)};
}
export const eastDamingMedianHalf = .41;
export const hasFlowerRail = s => survey.medianRuns.some(([a,b]) => a<=s && s<=b);
export function eastDamingApproach(s,side) {
  // Far-side signals face approaching traffic. Crossings remain clear along the kerb.
  return survey.crossings.some(([at,w])=>Math.abs(at-s)<w/2+2) ||
    survey.junctions.some(([at],i)=>i!==1 && Math.abs(at-s)<(i===2?31:10)) ||
    survey.drivewayOpenings.some(([lo,hi,d]) => d===side && s>=lo && s<=hi);
}

export function localNorthBundSection(way,x,z) {
  if (!ways.has(way)) return null;
  return damingAxis.project(x,z);
}

// Four motor lanes share the signed centre divider. Outside the solid edge lines
// the varying pavement width provides room for cycle traffic and bus stops.
export function eastDamingLane(s,reverse,index=0) {
  const {left,median,right}=eastDamingSection(s);
  const side = reverse ? -1 : 1;
  const span = Math.min(6.8,Math.abs((reverse?left:right)-median)-eastDamingMedianHalf-.12);
  return median+side*(eastDamingMedianHalf+span*(index ? .25 : .75));
}

export function hasNorthBundCrown(x,z) {
  if(insideNorthPark(x,z))return true;
  if (x< -385 || x>850 || z> -2580 || z< -3165) return false;
  return survey.trees.some(([a,b])=>(x-a)**2+(z-b)**2<3.6**2);
}


// The legacy course sites also supply approximate street furniture. Restrict
// suppression to the measured cross section so adjoining streets keep their lamps.
export function northBundStreetOwnsLight(x,z) {
  if(x< -975 || x>853 || z> -2199 || z< -3165)return false;
  for(const [axis,margin,west,east,south,north] of [
    [damingAxis,15,-369,852,-2594,-3160], [huangpuAxis,6.6,-967,-530,-2209,-2414],
  ]) {
    if(x<west || x>east || z>south || z<north)continue;
    const p=axis.point(axis.project(x,z));
    if(Math.hypot(x-p.x,z-p.z)<margin)return true;
  }
  return false;
}
