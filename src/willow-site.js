import garden from '../tools/surveys/century-willow.json' with {type:'json'};
import {insideRing} from './acoustic-reflections.js';
export {garden as willow};
export const willowWays=new Set([...Object.keys(garden.paths).map(Number),1300193608]);
export const willowTrees=[...garden.peaks,...garden.inferred];
const [west,east]=garden.bridge.slice(3,5);
export const willowStart={
  id:'century-willow',district:'浦东 · 陆家嘴',name:'陆家嘴 · 世纪大道柳园（步行出发）',
  // Both walker and trailing camera start on the straight, clear of the
  // inside handrail at the east bend of the bridge.
  center:east.map((v,i)=>v*.57+west[i]*.43),
  heading:Math.atan2(west[0]-east[0],east[1]-west[1]),level:.227,orbitY:.535,orbitDistance:3.38,
  street:'陆家嘴东路',launch:'从柳园木桥出发',
  via:'沿水面上的木桥看金茂和环球金融中心，向东接陆家嘴环路人行道',
  arrival:{way:40784645,point:[715.202,-1388.029]},
};
export function willowPoolAt(x,z){
  return x>=659&&x<=753&&z>=-1357&&z<=-1314&&insideRing(garden.pond,x,z);
}
export const willowScene={
  id:'century-willow-park',name:'陆家嘴 · 世纪大道柳园与分流花带',
  bounds:[346,-1475,814,-1242],replaceIds:[],radius:1150,shoreScene:'willow',
};
export function willowLocation(x,z,y=0){
  if(y>8||x<539||x>800||z< -1398||z> -1267)return '';
  if(willowPoolAt(x,z))return '世纪大道柳园 · 水上木桥';
  if(insideRing(garden.park,x,z))return '陆家嘴 · 世纪大道柳园';
  return '';
}
