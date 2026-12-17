import green from '../tools/surveys/lujiazui-green.json' with {type:'json'};
import quay from '../tools/surveys/matrix-quay.json' with {type:'json'};
import {insideRing} from './acoustic-reflections.js';
export {green,quay};
export const greenStart={
  id:'central-green',district:'浦东 · 陆家嘴',name:'陆家嘴 · 中心绿地（步行出发）',
  center:[598.8,-1632.5],heading:Math.atan2(-128,-44),orbitY:-.51,level:.14,
  street:'陆家嘴环路',launch:'从中心绿地出发',via:'从犇腾广场沿湖漫步，穿过白篷去看回翔绿洲与陈桂春住宅',
  arrival:{way:40784465,point:[666.953,-1653.714]},
};
export const matrixY=17.72;
export const matrixStart={
  id:'magic-matrix',district:'虹口 · 北外滩',name:'北外滩 · 魔都矩阵（步行出发）',
  center:[-171.3,-2540.5],heading:Math.atan2(323,-1080),level:matrixY,orbitY:-.12,orbitDistance:3.55,
  street:'东大名路',launch:'从魔都矩阵出发',via:'从魔天岛看陆家嘴，沿楼梯下到滨江步道，向东走到滴水园',
  arrival:{way:168993860,point:[-160.827,-2717.262]},
};
export const greenWays=new Set([...Object.keys(green.paths),...Object.keys(green.plazas)].map(Number));
export const parkScenes=[
  {id:'lujiazui-central-green',name:'陆家嘴 · 中心绿地',bounds:[366,-1774,747,-1399],
    replaceIds:Object.keys(green.structures).map(Number),radius:1460,shoreScene:'lake'},
  {id:'matrix-quay',name:'北外滩 · 魔都矩阵与国客中心东段',bounds:[-203,-2657,36,-2500],
    replaceIds:[656626143],radius:1220,shoreScene:'matrix'},
];
export const parkBuildings=new Set(parkScenes.flatMap(e=>e.replaceIds));
export const terminalBody=[...quay.outline.slice(0,9),quay.outline[11],...quay.outline.slice(14)];
export const eastArm=[[-18.41,-2612.98],[25.94,-2614.44]];
export const northArm=[[-16.75,-2616.85],[5.31,-2626.73]];
export function matrixPoint(s,d=0){
  return [-173.5+.901*s+.434*d,-2544.25-.434*s+.901*d];
}
export const matrixOutline=[[-15,-7],[15,-7],[15,7],[-15,7]].map(p=>matrixPoint(...p));
export function parkSiteLocation(x,z,y){
  if(x>365&&x<748&&z> -1775&&z< -1397){
    if(insideRing(green.structures[165168180],x,z)||Math.hypot(x-625,z+1407)<10)return '陈桂春住宅 · 吴昌硕纪念馆';
    if(!insideRing(green.park,x,z))return '';
    if(Math.hypot(x-614,z+1629)<13)return '陆家嘴 · 犇腾';
    if(Math.hypot(x-565,z+1539)<17)return '陆家嘴 · 回翔绿洲';
    if(insideRing(green.structures[166544770],x,z))return '中心绿地 · 湖畔白篷';
    return '陆家嘴 · 中心绿地';
  }
  if(x>=-197&&x<32&&z> -2640&&z< -2507){
    if(insideRing(matrixOutline,x,z))return y>=matrixY-.25?'北外滩 · 魔天岛观景台':'北外滩 · 魔都矩阵';
    if(insideRing(quay.outline,x,z)&& (x< -17||y>.45))return '国客中心 · 2号楼';
    if(Math.abs(z+2607+.48*x)<6)return '北外滩 · 滨江步道';
  }
  return '';
}
