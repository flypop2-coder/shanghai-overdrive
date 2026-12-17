import {stationPlan} from './magnolia-station.js';
import {axis} from './river-culture-sites.js';

export const court=stationPlan.court;
export const westStreet=axis(...court.origin);
export const streetLevel=.129,lowerLevel=-10.109;
export const plazaStairs=court.stairs.map(stair=>({...stair,at:axis(...stair.origin)}));
const upper=plazaStairs[0],lower=plazaStairs[1];
export const courtWalk=[upper.at(-2.29,0),upper.at(upper.length+2.29,0),
  ...westStreet.path([[12.03,5.487],[8.177,4.238]]),lower.at(-1.56,0),
  lower.at(lower.length+2.7,0),westStreet(.19,-22.56)];
export const courtBridge=[upper.at(upper.length+2.29,0),
  ...westStreet.path([[12.54,5.444],[10.235,2.423],[10.422,-2.687],[13.774,-6.528],
    [17.073,-8.483],[21.323,-9.173]]),...court.link];
export function courtLocation(x,z,y){
  if(x< -334||x> -220||z< -2803||z> -2690||y>6.9||y< -11.1)return '';
  const [s,v]=westStreet.local(x,z);
  if(y<-.23&&s>=23.8&&s<52&&v<3&&v> -34)return '白玉兰广场 · LG1 南通道';
  if(s< -15.6||s>36||v>21||v< -36.6)return '';
  if(y< -5.49)return '白玉兰广场 · 下沉广场 LG2';
  if(y<-.23)return '白玉兰广场 · 下沉广场 LG1';
  return '白玉兰广场 · 西商业街';
}
export function courtStair(x,z){
  if(x< -305||x> -230||z< -2765||z> -2716)return;
  for(const e of plazaStairs){
    const [s,d]=e.at.local(x,z);
    if(s>-.4&&s<e.length+.4&&Math.abs(d)<e.half+.15)return e;
  }
}
