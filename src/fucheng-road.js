// Distances along the *complete* Fucheng axis, relative to the OSM split at
// Huayuan Shiqiao. The strip is broken at entrances and ends before a zebra.
// Shyx 2023–26 orthophotos, approximate kerb positions in metres.
export const fuchengWay=1211164737;
export const fuchengIslands=[
  [-210.6,-194.8],[-186.2,-129.1],[-116.9,-104.3],
  [-89.6,-61.8],[-47.9,-25.9],[21.1,132.7],[150.5,185.4],[201.8,221.6],
];
export const fuchengOrigin=84488206;
export const shibuWays=new Set([10211620,1126658977,10639405,fuchengWay,1126658976,1298335698,1192341096]);
export function islandHalf(station){
  for(const [a,b] of fuchengIslands){
    if(station<a)return 0;
    if(station<=b){
      const radius=.78;
      const d=Math.max(0,radius-Math.min(station-a,b-station));
      return Math.sqrt(radius*radius-d*d);
    }
  }
  return 0;
}

// Give a driver time to line up with a raised island before reaching its
// nose. The gap still admits turns and physical contact ends at the kerb.
export function dividedApproach(station){
  let nearest=Infinity;
  for(const [from,to] of fuchengIslands){
    nearest=Math.min(nearest,Math.max(from-station,station-to));
    if(station<to)break;
  }
  return Math.max(0,Math.min(1,(19-nearest)/12));
}
