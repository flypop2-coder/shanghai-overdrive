import {world} from './nanking-plan.js';
// This property was already on Joffre by 1936. Do not add the postwar
// museum, garage exhibits, sculpture, flags, nameplate or commemorative trees.
// https://data.library.sh.cn/entity/architecture/4eqww5yazhokuxt6
// https://www.shda.gov.cn/dawh/zdjq/202509/t20250919_74947.html
// 4,830 m² is an extent constraint. The two sides and private paths
// are reconstructed, not a plot-by-plot cadastral survey.
export function villaGround(net,parcel){
 const {x,z,e}=net.nearest(-5908,2208,'霞飞路');
 const angle=Math.atan2(-e.v,e.u),v=53.763;
 const q=parcel(x+e.v*v,z-e.u*v,angle,57.36,84.21,{
  key:'jardin',ferguson:true,reserved:true,h:11.94,name:'霞飞路1803号花园住宅',road:'霞飞路'});
 const a=world(q,0,41.93);
 // Draw the house, including its short return, as a building on the
 // paper map rather than colouring the whole garden as a solid block.
 q.polygon=[[-11.954,11.17],[11.954,11.17],[11.954,25.545],[5.04,25.545],[5.04,27],[-5.04,27],[-5.04,25.545],[-11.954,25.545]];
 q.lawn=[[-28.678,-42.1],[28.678,-42.1],[28.678,42.1],[-28.678,42.1]];
 net.forecourts.push({x:x+e.v*8,z:z-e.u*8,u:e.v,v:-e.u,len:5.61,width:2.015,ferguson:true});
 q.gate=a;
 net.joffre=q;
 return q;
}
export function yardLevel(x,z,pad=0){
 const a=Math.abs(x);
 if(a>28.41-pad||z< -41.83+pad||z>41.78-pad&&a>2.514-pad)return 2.235;
 if(a<12.016+pad&&z>11.17-pad&&z<25.545+pad||a<5.054+pad&&z>25.532-pad&&z<27+pad)
  return Math.min(11.94,7.617+Math.max(0,7.03-Math.abs(z-18.39))*.614);
 if(x< -11.89+pad&&x> -20.68-pad&&z>12.131-pad&&z<28.427+pad)return 4.322;
 if(x>13.492-pad&&x<23.851+pad&&z>31.214-pad&&z<38.583+pad)return 3.672;
 return 0;
}
export function yardSupport(q,x,z){
 if(Math.abs(x-q.x)>52||Math.abs(z-q.z)>52)return -Infinity;
 const u=(x-q.x)*q.a+(z-q.z)*q.b,v=(z-q.z)*q.a-(x-q.x)*q.b;
 if(Math.abs(u)>28.687||Math.abs(v)>42.114||yardLevel(u,v,.206))return -Infinity;
 return Math.min(28.473-Math.abs(u),42.064+v,Math.abs(u)<2.25?2.25:41.93-v);
}
export function gardenPins(q,o){
 return [
  ['霞飞路1803号后园',-7,-22,.073,0,12,'从草坪向北望主楼的窗廊、阳台与三扇弧顶老虎窗。院内步行是游戏游览安排。'],
  ['霞飞路1803号前庭',4.74,38.91,.064,0,25.77,'从大门沿车道来到北面门廊。主楼与附屋都保留宅院时期的用途。']
 ].map(([label,u,v,pitch,X,Z,desc])=>{
  const p=world(q,u,v),b=world(q,X,Z);
  const {x,z,e,d,sign,heading}=o;
  return {label,alias:'鲍尔花园宅院',name:q.road,x,z,e,d,sign,heading,boulevard:true,siteCenter:p,desc,
   stroll:{...p,pitch,heading:Math.atan2(b.x-p.x,b.z-p.z)}};
 });
}
