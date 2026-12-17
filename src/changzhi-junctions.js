import {changzhiWay as axis} from './changzhi-road.js';
import {axis as local} from './river-culture-sites.js';
import {laneBoundary} from './motor-lanes.js';
import {bundMainPlan,bundCrossPlan} from './traffic-signal-phases.js';

const lushun=local(-453.3,-2797.85,104.3,-54.1),shangqiu=local(-275.8,-2888,.902,-.432),
  xinjian=local(-69,-2971,.911,-.412),daming=local(-349.5,-2613.5,.902,-.43);
const kerb=(way,s,left=false)=>{
  const a=axis(way),r=a.section(s);
  return a.at(s,left?r.left+.085:r.right-.085);
};
function zebra(way,s,w,skew=0){
  return [kerb(way,s-skew,true),kerb(way,s+skew),w];
}
// A crosswalk across the divided road is a single surveyed line. Keep
// the split refuge islands on Xinjian Road out of the painted surface.
export const cruiseJunctions=[
  {name:'东长治路 · 旅顺路',way:1068447146,s:7,at:lushun,
    boundary:lushun.path([[-21,-13.55],[-17,-14.61],[-12.05,-17.07],[-9.39,-21.33],
      [-9.47,-29],[5.11,-29.42],[5.54,-22.39],[7.21,-18.54],[10.51,-15.7],[16.36,-14.15],
      [22,-14.14],[22,14.43],[17.31,14.43],[13.54,15.58],[10.64,17.52],[8.18,21.34],
      [7.14,26.42],[-7.23,26.42],[-7.68,22.78],[-9.95,18.55],[-13.84,16.05],[-21,15.56]]),
    crossings:[[kerb(53672154,426.15),kerb(168993867,198.41),5.8],
      [kerb(53672154,396.21),kerb(1068447146,12.57),5.65],
      zebra(39688861,35.12,5.52,.52),zebra(1068447145,10.63,5.38,.54)]},
  {name:'东长治路 · 商丘路',way:35422924,s:81.75,at:shangqiu,
    boundary:shangqiu.path([[-29.38,-13.41],[-20.32,-13.46],[-14.75,-14.74],[-10.47,-17.21],
      [-8.25,-21.26],[-8.16,-25.57],[1.86,-25.89],[2.78,-20.39],[4.19,-17.19],[7,-14.63],
      [11.5,-13.14],[15.68,-12.79],[16,15.91],[8.33,15.75],[-30,15.55]]),
    crossings:[[kerb(53672154,238.73),kerb(35422924,53.39),5.43],
      [kerb(53672154,201.75),kerb(35422924,90.46),5.56],
      zebra(39688890,31.66,5.31,.17)]},
  {name:'东长治路 · 新建路',way:35422924,s:303.12,at:xinjian,
    boundary:xinjian.path([[-29,-18.04],[-25,-18.47],[-22.19,-19.76],[-20.11,-21.85],[-18.42,-26],
      [-18.64,-32.45],[9.24,-33.21],[11.17,-26.53],[13.54,-22.03],[17.1,-18.54],
      [21.36,-16.66],[26.29,-15.33],[30.29,-14.71],[30.42,13.07],[24.76,12.95],
      [21.83,13.38],[19.11,15.19],[16.72,18.37],[16.59,23.01],[-14.52,23.63],[-14.9,18.36],
      [-16.16,15.05],[-18.34,12.88],[-22.05,11.41],[-29,11.11]]),
    crossings:[[kerb(53672154,13.61),kerb(35422924,277.94),6.04],
      [kerb(1533388566,585.44),kerb(35422924,330.58),6.07],
      zebra(177714722,311.48,5.67),zebra(145007013,201.78,5.67),
      zebra(1533388567,30.68,5.78),zebra(145007013,148.61,5.78)]},
  {name:'东大名路 · 旅顺路',way:71521593,s:168,at:daming,
    boundary:daming.path([[-22.59,-8.13],[-17.33,-8.61],[-13.81,-10.12],[-11.31,-13.27],
      [-9.52,-19.99],[4.18,-21.58],[5.58,-17.95],[7.41,-14.57],[10.4,-12.03],[15.44,-10.96],
      [15.44,8.57],[-22.68,9.02]]),
    // The east crossing is supplied by the Dongdaming model.
    crossings:[zebra(71521593,158.31,6.09,.33),zebra(1068447144,151.06,6.16,-.92)]},
];

const through='through',lt='left',rt='right',L='left through',R='through right';
// Arrow sequences on obscured lanes are inferred from the connected arms.
// The offsets and groups retain the existing game signal programme.
const arms=[
  [168993867,193.63,1,0,[L,through,R]],
  [53672154,391.86,1,0,[lt,through,R]],
  [39688861,39.75,-1,34,['left through right']],
  [1068447145,5.89,1,34,[L,R]],
  [35422924,49.12,1,3,[L,through,through]],
  [53672154,197.31,1,3,[through,through,R]],
  [39688890,36.03,-1,37,['left right']],
  [35422924,272.76,1,7,[lt,through,through,R]],
  [1533388566,581.19,1,7,[lt,through,R]],
  [177714722,306.57,1,41,[lt,through,R]],
  [145007013,144.08,1,41,[lt,through,R]],
  [71521593,153.18,1,0,[lt,rt],bundCrossPlan],
  [1068447144,146.01,1,0,[L,through],bundMainPlan],
];

export const cruiseArms=arms.map(([way,s,sign,phase,turns,plan=0])=>{
  const a=axis(way),section=a.section(s);
  const start=sign>0?section.opposing:0,end=start+(sign>0?section.forward:section.opposing);
  const l=laneBoundary(section,start)+.08,r=laneBoundary(section,end)-.08;
  const mast=sign<0?section.left-.852:section.right+.852;
  return {way,s,sign,phase,plan,turns,l,r,mast,at:a.at};
});
export const cruiseLines={
  168993867:[[134,193.63]],1068447146:[[16.32,118]],
  35422924:[[0,49.12],[94.31,272.76],[335.21,386]],
  1533388566:[[512,581.19]],53672154:[[17.85,197.31],[242.86,391.86],[430.82,481]],
  39688861:[[39.75,69.7]],1068447145:[[0,5.89]],39688890:[[36.03,97]],
  145007013:[[53,144.08],[206.69,211]],177714722:[[204,306.57]],1533388567:[[35.16,110]],
  71521593:[[0,153.18]],1068447144:[[106,146.01]],
  1323408309:[[14.34,40.35]],1323408310:[],
};
export function cruiseSignals(road,stops){
  if(!road.changzhi)return;
  const {axis:a,start}=road.changzhi;
  for(let i=stops.length-1;i>=0;i--)if(a.within(start+stops[i].s))stops.splice(i,1);
  for(const {way,s,sign,phase,plan,l,r} of cruiseArms){
    if(a.way!==way||s<start-.001||s>start+road.length+.001)continue;
    const at=s-start;
    stops.push({s:at,sign,phase,plan,points:[[at,l],[at,r]]});
  }
}
export function cruiseGaps(way,paint){
  const a=axis(way);
  if(!a)return paint;
  const gaps=[];
  for(let i=0;i<paint.gaps.length;i+=2){
    const x=paint.gaps[i],z=paint.gaps[i+1];
    if(x<a.lo)gaps.push(x,Math.min(z,a.lo));
    if(z>a.hi)gaps.push(Math.max(x,a.hi),z);
  }
  gaps.push(a.lo,a.hi);
  const outside=([d])=>!a.within(d/10);
  return {...paint,gaps:gaps.sort((x,z)=>x-z),stops:paint.stops.filter(outside),
    crossings:paint.crossings.filter(outside)};
}
export function nearCruiseJunction(x,z){
  return x> -502&&x< -18&&z< -2578&&z> -3028&&cruiseJunctions.some(j=>{
    const [s,t]=j.at.local(x,z);
    return Math.abs(s)<37&&Math.abs(t)<40;
  });
}
