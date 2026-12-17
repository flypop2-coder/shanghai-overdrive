import plan from '../tools/surveys/magnolia-station.json' with {type:'json'};
import {axis} from './river-culture-sites.js';

export const stationPlan=plan;
export const atrium=plan.ring;
export const hotelWell={...atrium.hotel,at:axis(...atrium.hotel.origin),id:6};
export const lowerWell={...atrium.stairs,at:axis(...atrium.stairs.origin),id:7};
export const streetWell={...plan.passage,at:axis(...plan.passage.origin),level:.159,id:5};
export const platformAxis=axis(...plan.origin);
export const stationStairs=plan.entrances.map(e=>{
  const face=axis(...e.face),pos=face(...e.start);
  const at=axis(...pos,e.sign*e.face[2],e.sign*e.face[3]);
  const run=plan.run,foot=at(run+3.88,0);
  const approach=e.id===1?[at(-6,0),at(-1,0)]:e.id===4?
    [face(0,4),face(0,-7.6),at(-.6,0)]:
    [face(-1.3,-2.5),face(-1.3,5.3),at(-.6,0)];
  return {...e,face,at,run,foot,approach};
});

export function onStationStair(x,z){
  if(x< -356||x> -142||z< -2978||z> -2748)return;
  for(const e of [streetWell,hotelWell,lowerWell]){
    const [u,v]=e.at.local(x,z);
    if(u>-.08&&u<e.run+.08&&Math.abs(v)<e.width+.11)return e;
  }
  for(const e of stationStairs){
    const [s,d]=e.at.local(x,z);
    if(s>-.04&&s<e.run+.03&&Math.abs(d)<e.width+.14)return e;
  }
}

export function stationPlace(x,z,y){
  if(x< -408||x> -121||z> -2736||z< -2980||y>4||y< -6.3)return '';
  for(const e of stationStairs){
    const [u,v]=e.face.local(x,z);
    if(e.id!==1 && Math.abs(u)<5.2&&Math.abs(v)<5.64)return '国际客运中心站 · '+e.id+' 号口';
    const [s,d]=e.at.local(x,z);
    if(s> -5.68&&s<e.run+5.13&&Math.abs(d)<e.width+1.34)return '国际客运中心站 · '+e.id+' 号口';
  }
  const [s,d]=platformAxis.local(x,z);
  if(y< -1.95){
    if(s> -155&&s<58&&d<3&&d> -58)return '12 号线 · 国际客运中心站';
    if(d>3&&d<110&&s<20&&s> -117)return '白玉兰广场 · LG1';
  }
  if(s> -217&&s< -107&&d< -28&&d> -86)return '北外滩 · 双狮汇';
  return '';
}
