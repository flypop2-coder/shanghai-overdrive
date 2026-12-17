import {dongchang as east,pucheng as north,henan,fujian} from './renmin-alignments.js';
import {bankAxis} from './fucheng-axis.js';

// Keep both portals independent so crossing the river does not keep the
// other bank's vegetation and ground layer in the near pass.
export const renminSites=[
  {id:'dongchang-portal',name:'东昌路与浦城路 · 人民路隧道浦东段',
    bounds:[680,-1042,983,-730],radius:1190,replaceIds:[],shoreScene:'dongchang-portal'},
  {id:'huangpu-portal',name:'人民路 · 福建南路和河南南路匝道',
    bounds:[-1550,-655,-974,-390],radius:1160,replaceIds:[],shoreScene:'huangpu-portal'},
];
function walk(id,title,street,axis,s,d,goal,way,side,via){
  const center=axis.xy(s,d),p=axis.xy(...goal);
  const streetAxis=bankAxis(way);
  const stop=streetAxis.closest(...axis.xy(s,side));
  return {id,name:title+'（步行出发）',street,center,level:.21,
    district:center[0]<0?'黄浦 · 人民路':'浦东 · 陆家嘴',
    heading:Math.atan2(p[0]-center[0],center[1]-p[1]),launch:'从'+street+'出发',
    arrival:{way,point:streetAxis.at(stop.s)},via,orbitDistance:3.2,orbitY:-.22};
}
export const renminStops=[
  walk('dongchang-portal','东昌路 · 人民路隧道','东昌路',east,108.32,21.4,[46,4],10211697,13.54,
    '在东昌路南侧看隧道口，往西可去东泰路和东昌路渡口，往东过浦城路'),
  walk('pucheng-crossing','浦城路 · 东昌路口','浦城路',north,32,14.37,[-38,8.19],40784677,7.16,
    '沿浦城路东侧往南走到分段过街线，途中可看到人民路隧道出口'),
  walk('renmin-street','人民路 · 河南南路匝道','人民路',henan,87,19.1,[179,10.6],1064398308,2.91,
    '在河南南路与江西南路之间的人民路南侧看匝道，沿街向西是河南南路口'),
];
export function portalLocation(x,z,y){
  if(y< -1.2||y>5)return '';
  if(x>676&&x<992&&z> -1053&&z< -723){
    const [s,d]=east.sd(x,z),[u,v]=north.sd(x,z);
    if(s>209&&s<273&&d> -49&&d<22)return '陆家嘴 · 东昌路浦城路口';
    if(u> -46&&u<103&&Math.abs(v)<24)return '浦城路 · 人民路隧道出口';
    if(s>9&&s<211&&Math.abs(d)<28)return '东昌路 · 人民路隧道浦东口';
  }
  if(x> -1560&&x< -964&&z> -655&&z< -389){
    const [s,d]=fujian.sd(x,z),[u,v]=henan.sd(x,z);
    if(s> -46&&s<166&&Math.abs(d)<24)return '人民路 · 福建南路隧道口';
    if(u>0&&u<218&&v> -38&&v<23)return '人民路 · 河南南路匝道';
  }
  return '';
}
