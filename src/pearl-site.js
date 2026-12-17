import {centuryLocation} from './century-site.js';
import avenue from '../tools/surveys/century-crowns.json' with {type:'json'};
import trees from '../tools/surveys/pearl-crowns.json' with {type:'json'};

export function withPearlTrees(rows,x,z){
  if(z!==-2||(x!==-1&&x!==0))return rows;
  return rows.concat(trees.filter(([u])=>Math.floor(u/1024)===x),x===0?avenue:[]);
}

// Three independent numbers: the centre of the circular walk fitted to its
// OSM centreline, its documented design diameter and the centre of the island.
// The roundabout is offset to the north-east in the 2026 orthophoto too.
export const pearlWay=48876367;
export const pearlWalks=new Set([pearlWay,63127625,104439069,104439072,104439075,104441053,104441056,
  166125933,166125934,166125935,166125936,520629581,553692632,166547266,188703989,553692633]);
export const pearlCenter=[6.9531,-1573.6093],islandCenter=[11.9816,-1586.608];
export const pearlRadius=58.75,pearlWidth=9.7,pearlY=9;
export const polar=([x,z],angle,r)=>[x+r*Math.cos(angle),z+r*Math.sin(angle)];
export const circlePoint=(angle,across=0)=>polar(pearlCenter,angle,pearlRadius+across);
export const pearlStart={
  id:'pearl-ring',district:'浦东 · 陆家嘴',name:'陆家嘴 · 明珠环天桥（步行出发）',
  center:circlePoint(.92),heading:Math.atan2(-121,229),level:pearlY,street:'丰和路',
  launch:'从明珠环出发',via:'绕环俯瞰花坛，沿西北侧阶梯走向东方明珠',
  arrival:{way:10211568,point:[-55.61,-1620.56]},
};
export function pearlLocation(x,z,y){
  if(y>5.8&&Math.abs(Math.hypot(x-pearlCenter[0],z-pearlCenter[1])-pearlRadius)<6.2)return '陆家嘴 · 明珠环';
  if(Math.hypot(x-islandCenter[0],z-islandCenter[1])<25.2)return '陆家嘴环岛';
  return centuryLocation(x,z,y);
}
