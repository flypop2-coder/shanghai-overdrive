import {pavementFootprint} from './bund-junctions.js';
import {drapeGroundTriangle,streetDatum} from './street-elevation.js';
import axes from '../tools/surveys/century-axes.json' with {type:'json'};

// Remove the two old footway tips that extended into the southbound turn
// and the eastbound stop line. These are the swept paved widths of local
// 8953 and 7866, clipped to the Bund turning apron. Leave room for the
// underpass beneath the intersection.
const footprint=(points,y)=>pavementFootprint(points.map(([x,z])=>[x,y,z]));
// When the main road streams in before the survey tile, its provisional
// curb must also leave the parallel lane and the graded approaches clear.
function strip(way,r,count=Infinity){
  const line=axes[way];
  return line.slice(1,count+1).map(([u,v],i)=>{
    const [x,z]=line[i],d=Math.hypot(u-x,v-z),dx=(u-x)/d,dz=(v-z)/d;
    const p=(s,w)=>[x+s*dx-w*dz,z+s*dz+w*dx];
    return footprint([p(-.22,-r),p(d+.22,-r),p(d+.22,r),p(-.22,r)],.45);
  });
}
export const centuryApron=[
  ...strip(1192417724,6.74),...strip(1123874582,5.65),
  ...strip(666886091,5.89),...strip(1262056993,5.04),
  ...strip(1217052984,2.013),
  ...strip(1217052983,6.76),...strip(967985514,6.76),...strip(10689621,6.74),
  ...strip(1217052985,7.38,1),...strip(1262056994,2.02,2),...strip(1262056992,2.02),
  footprint([[804.47,-1265.77],[814.47,-1267.3],[817.43,-1248.62],[807.42,-1247.15]],.45),
  footprint([[793.81,-1247.22],[798.15,-1259.98],[815.4,-1254.08],[811.06,-1241.32]],.45),
  footprint([[808.26,-1250.56],[817.12,-1269.95],[855.37,-1252.74],[848.97,-1232.41]],.45),
  footprint([[813.76,-1241.34],[818.48,-1253.27],[862.64,-1237.85],[857.78,-1225.22]],.45),
  footprint([[807.17,-1256.21],[839.65,-1258.53],[844.1,-1211.6],[812.4,-1207.05]],.45),
  footprint([[1164.65,-1163.05],[1182.41,-1172.5],[1199.08,-1145.35],[1177.25,-1134.15]],.45),
  footprint([[1171.11,-1152.54],[1211,-1150.17],[1242.32,-1122.71],[1204.18,-1094.56]],.45),
];
export function approachKerbs(course,beds,start,end){
  if(course.id!=='bund-lujiazui'||end<10530||start>11199)return beds;
  return [...(beds??[]),...centuryApron];
}
export const ringCrossingCut=footprint(
  [[808.21,-1213.77],[826.17,-1216.52],[824.33,-1201.6],[810.17,-1202.55]],.45);

// The original roadside junction polygons own the top layer over the
// vector streets. Use the same ground triangles for these mouths, else the
// legacy approach slope cuts away the top 12 cm of the new carriageway.
export function centuryAsphalt(batch){
  const base=p=>[p[0],streetDatum-.004,p[2]];
  return {tri(a,b,c,tint,...uv){
    const x=(a[0]+b[0]+c[0])/3,z=(a[2]+b[2]+c[2])/3;
    if((x>772&&x<896&&z>-1326&&z< -1181||x>1135&&x<1294&&z>-1201&&z< -1034)&&
        Math.max(Math.abs(a[1]),Math.abs(b[1]),Math.abs(c[1]))<.65)
      drapeGroundTriangle(batch,base(a),base(b),base(c),tint);
    else batch.tri(a,b,c,tint,...uv);
  }};
}
// The west kerb of southbound Dongtai follows the turn pocket as it
// opens from 10.2 to 13.2 m. Keep the walking strip outside the taper.
export const dongtaiPocket=[
  footprint([[571.50,-1245.07],[575.2,-1245.07],[575.2,-1224.7],[569.91,-1224.7]],.08),
  footprint([[569.91,-1224.74],[575.2,-1224.74],[575.2,-1199.52],[569.81,-1199.52]],.08),
];
