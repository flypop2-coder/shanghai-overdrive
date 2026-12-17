import data from '../tools/surveys/north-bund-park.json' with {type:'json'};
export {data as parkSurvey};
export const nauticalParkEntrance = {id:'north-bund-nautical-park', name:'北外滩航海公园 · 东大名路入口',
  district:'虹口 · 北外滩', center:[-269.2,-2642.9], arrival:{way:168993860,point:[-273.67,-2651.88]}};
export function insideNorthPark(x,z) {
  if(x < -316 || x > -175 || z < -2692 || z > -2472)return false;
  let inside=false;
  for(let i=0,j=data.outline.length-1;i<data.outline.length;j=i++){
    const [a,b]=data.outline[i],[c,d]=data.outline[j];
    if((b>z)!==(d>z) && x < (c-a)*(z-b)/(d-b)+a) inside=!inside;
  }
  return inside;
}

export const rainbowStart={
  id:'rainbow-bridge',district:'虹口 · 北外滩',name:'北外滩 · 彩虹桥（步行出发）',
  // Stand on the river half of the four-metre deck. The orbit eye also
  // has to stay inside the landward fins, even on a portrait display.
  center:[-244.35,-2548.59],level:7.8495,heading:Math.atan2(152,-1120),orbitY:-.09,orbitDistance:2.84,
  street:'东大名路',launch:'从彩虹桥出发',via:'在桥顶眺望陆家嘴，沿两翼台阶下到云影园',
  arrival:{way:168993860,point:[-268.032,-2654.778]},
};
export function rainbowLocation(x,z,y){
  if(x< -298||x> -193||z< -2570||z> -2498)return '';
  if(Math.hypot(x+246.8,z+2520.5)<10)return '北外滩 · 云影园';
  for(let i=1;i<data.bridge.length;i++){
    const [a,b,w,h]=data.bridge[i-1],[c,d,W,H]=data.bridge[i],u=c-a,v=d-b;
    const t=Math.min(1,Math.max(0,((x-a)*u+(z-b)*v)/(u*u+v*v)));
    if(Math.hypot(x-a-u*t,z-b-v*t)<(w+t*(W-w))/2+.35 &&
       (y==null||y>h+t*(H-h)-.15))return '北外滩 · 彩虹桥';
  }
  return '';
}
