import {atrium,hotelWell,lowerWell} from './magnolia-station.js';
import {play} from './playground-site.js';
import {mix} from './pujiang-detail.js';
import {insideRing} from './acoustic-reflections.js';

export const screenCenter=play(-182.228,48.735);
export const balconyEdge=atrium.well;
export const galleryLoop=(scale=1.313)=>balconyEdge.map(p=>mix(screenCenter,p,scale));
export const ringPath=[...atrium.east,play(-173.172,59.226),play(-181.126,59.716),
  play(-188.837,60.219),lowerWell.at(-1.39,0)];
export const hotelPath=[hotelWell.foot,...play.path([[-197.581,55.636],[-192.341,58.201],[-188.837,60.219]]),lowerWell.at(-1.39,0)];
export const courtPath=[lowerWell.foot,...atrium.exit.slice(1),play(-181.934,86.56),play(-181.674,91.409)];
export function atriumLocation(x,z,y=0){
  if(x< -352||x> -269||z< -2823||z> -2750||y>4.7||y< -10.54)return '';
  const [s,d]=hotelWell.at.local(x,z);
  if(s> -4.7&&s<16.253&&Math.abs(d)<3.142&&y> -5.24)return '白玉兰广场 · 酒店连通口';
  if(y>-.124)return '';
  const [u,v]=lowerWell.at.local(x,z);
  if(u>-.18&&u<lowerWell.run+.12&&Math.abs(v)<lowerWell.width+.172)return '白玉兰广场 · 中庭扶梯';
  if(atrium.bottom.some(([ring])=>insideRing(ring,x,z)))
    return y< -5.48?'白玉兰广场 · LG2 环屏中庭':'白玉兰广场 · LG1 环廊';
  return '';
}
