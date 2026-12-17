import {stationStairs} from './magnolia-station.js';
import {lesterIds} from './lester-site.js';

// East Changzhi frontage of 双狮汇. The two mapped building outlines
// include retail and terraces. Only the narrower shafts rise to full height.
export const lion=stationStairs[3].face;
export const lionIds=[1323407614,1323407615];
export const lionWest=lion.path([[-128.6,-50.3],[-69,-50.1],[-69,-11.6],[-136.1,-11.9],[-140.8,-17.7],[-140.3,-40.1]]);
export const lionEast=lion.rect(-36.53,-55.5,-2.62,-17.11);
export const lionJoin=lion.path([[-69,-50.1],[-69,-56.21],[-36.53,-55.5],[-36.53,-17.11],[-69,-11.6]]);
export const twinTowers=[[-107.27,-50.1,-73.41,-11.78],[-36.53,-55.5,-2.62,-17.11]].map(([l,t,r,b])=>({
  l,t,r,b,outline:lion.rect(l,t,r,b),center:lion((l+r)*.5,(t+b)*.5),
}));
export const lionStop={
  id:'twin-lion',name:'双狮汇 · 东长治路（步行出发）',district:'虹口 · 北外滩',
  center:lion(-47.14,5.04),level:.174,street:'东长治路',
  heading:Math.atan2(lion(-50,-16)[0]-lion(-47.14,5.04)[0],lion(-47.14,5.04)[1]-lion(-50,-16)[1]),
  orbitDistance:2.78,orbitY:.159,via:'从双狮汇广场向东，沿街走到国际客运中心站 4 号口',
  arrival:{way:1068447146,point:[-406.003,-2813.462]},launch:'从双狮汇出发',
};
export const changzhiSite={id:'east-changzhi',name:'北外滩 · 东长治路、双狮汇与雷士德',
  bounds:[-570,-3148,42,-2540],radius:1830,replaceIds:[...lionIds,...lesterIds],shoreScene:'changzhi'};
