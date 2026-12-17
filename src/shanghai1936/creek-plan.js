import {pose} from './network.js';
import {signedMargin,world} from './nanking-plan.js';
import {riverBend,bendHeight} from './suzhou-quarter.js';
import {onBridge} from './creek-bridges.js';

// Garden Bridge, Soochow Creek. Tangents and property lines are estimated
// in the local atlas frame. No present-day towers or roof additions.
// 1935 port chart, 1936 city plan, 1939 south-bank commercial block map
// https://gis.sinica.edu.tw/shanghai/
// 1935 and 1937 views from Broadway and behind the General Post Office
// https://ghzyj.sh.gov.cn/gzdt/20240517/cbd52398e2ba44379a76ba12e813e8dc.html
export const rectangle=(w,d,u=0,v=0)=>[[u-w/2,v-d/2],[u+w/2,v-d/2],[u+w/2,v+d/2],[u-w/2,v+d/2]];
const corner=(x,z,r,n)=>Array.from({length:n+1},(_,i)=>[x-r*Math.sin(i*Math.PI/(2*n)),z+r*Math.cos(i*Math.PI/(2*n))]);
const round=corner(-20.64,21.282,7.406,9);
export const astorRing=[[-17.4,-39],[31.1,-39],[21.52,30.718],...round,[-26.1,8.23]];
// North-west curve. The east and west walls converge at the north end.
// Centre of the roof lantern on the narrow, curved end of the building.
export const lantern={u:-1.081,v:-18.272};
const cinema=[[-.7,-26.8],[9.58,-20.83],[9.58,28.46],[-16.65,28.46],[-6.24,-19.76],[-5.22,-23.53],[-3.97,-25.039],[-2.78,-26.48]];
export const streetSites=[
 ['astor','礼查饭店','黄浦路',-943,-2266,0,62.4,78.4,24.85,[-.241,29.91],
  '礼查饭店 礼查 礼查酒店 浦江饭店 禮查飯店 中国证券博物馆 孔雀厅 Astor House Hotel',
  '黄浦路临街的转角饭店。进门可穿过玻璃顶内廊，走入孔雀厅。装饰及节目据照片推绘。',astorRing],
 ['russian','苏联领事馆','黄浦路',-944.24,-2204.19,-.264,39.7,16.42,16.41,[0,-8.21],
  '俄国领事馆 俄國領事館 苏联总领事馆 俄罗斯领事馆 驻沪总领事馆 黄浦路20号 Russian Consulate',
  '外白渡桥北堍、礼查饭店对面。沿江立面有拱廊、双坡折屋顶和角塔。'],
 ['rowing','划船总会','苏州路',-1169,-2175.82,-.409,83.28,14.16,10.54,[0,7.08],
  '划船俱乐部 划艇总会 上海划船总会 赛艇 船库 Rowing Club',
  '河边的红砖会所。西翼是室内泳池，东翼是船库，临水有赛艇下水的木台。'],
 ['church','协和礼拜堂','圆明园路',-1184,-2126.84,0,45.5,31.76,33,[-22.75,2],
  '协和堂 協和禮拜堂 新天安堂 天安堂 Union Church',
  '圆明园路北端的十字形礼拜堂。红砖和浅色砖带相间，中央有尖塔。',[
   [-22.75,-7.31],[-6.18,-7.31],[-6.18,-15.88],[6.18,-15.88],[6.18,-7.31],[22.75,-7.31],
   [22.75,7.31],[6.18,7.31],[6.18,15.88],[-6.18,15.88],[-6.18,7.31],[-22.75,7.31]]],
 ['capitol','光陆大戏院','苏州路',-1237.51,-2151.03,0,40,57,29.7,[-2.8,-26.47],
  '光陆大楼 光陸大戯院 光陸大戲院 光陆电影院 虎丘路142号 Capitol Theatre',
  '乍浦路桥南堍的弧形转角。下部是戏院，楼上是办公室和公寓，顶部设设备层和塔楼。',cinema]
];
// Brick stores, workshops, a hospital frontage and houses along the quays.
// The 1935 chart and the 1937 panorama show small premises west of Broadway.
// Parcel divisions and uses of individual anonymous premises are inferred.
const rows=[
 [-1413.71,-2307.28,.297,29,33,15,3],
 [-1378.3,-2320.71,.286,35.4,31,11,2],
 [-1345,-2328.22,.224,28.82,26,14.6,3],
 [-1303.54,-2330,.011,44,31,13.6,3],
 [-1261.35,-2330,-.047,27,35.1,12.56,3],
 [-1202,-2309.51,-.2623,36.51,18.717,9.23,2],
 [-1153.5,-2297.34,-.2623,52.717,20.1,11.47,2],
 [-1110.8,-2285.78,-.2623,24.34,19.58,10.34,2],
 [-937.52,-2319.25,-.173,31.82,23.13,13.94,3],
 [-878.11,-2253.02,.108,34.16,30.56,11.98,3],
 [-867.381,-2201.024,.089,46.74,21.51,13.67,3],
 [-1390.543,-2191.24,.214,37.24,14.736,10.65,2],
 [-1354.788,-2198.227,.215,27.73,13.19,9.617,2],
 [-1364.35,-2139.34,Math.PI+.215,79.26,42.21,20.57,4],
 [-1305,-2161,Math.PI+.147,42,24,15.374,3],
 [-1244.148,-2113.29,0,31.73,12.84,29.93,9,'pressPair']
];
function parcel(key,x,z,angle,w,d,h,shape){
 // Allow for long oblique corners before the broad-phase tests used
 // by both the parcel generator and the flight sampler.
 if(shape)for(const [u,v]of shape){
  w=Math.max(w,2*Math.abs(u));d=Math.max(d,2*Math.abs(v));
 }
 return {stream:true,reserved:true,key,x,z,angle,a:Math.cos(angle),b:-Math.sin(angle),w,d,h,polygon:shape||rectangle(w,d)};
}
function pin(n,q,front,entry){
 const {road,alias}=q,{e,d,x,z,dist}=n.nearest(front.x,front.z,road);
 const sign=Math.sign((front.x-x)*e.v-(front.z-z)*e.u);
 const angle=Math.atan2(x-front.x,z-front.z);
 const stop={...pose(e,d,sign,e.w/2-2.066),name:road,e,d,sign,road,label:q.name,siteCenter:q,
  creek:true,angle,alias,front,facade:front,desc:q.desc,reach:dist-e.w/2};
 if(!entry)return stop;
 // These two north-bank yards extend beyond the standard sidewalk.
 const inset=q.upper?stop.reach-1.43:2.18;
 if(q.upper)n.forecourts.push({x,z,u:-Math.sin(angle),v:-Math.cos(angle),len:dist-.36,width:1.882});
 const door={...pose(e,d,sign,e.w*.5+inset),heading:angle+Math.PI};
 const exit={...pose(e,d,sign,e.w*.5+inset-.862),heading:angle-1.514};
 return {...stop,...entry,door,exit};
}
export function riverProperties(n,slots,scenic){
 const lots=[],places=[];
 function add(q){
  lots.push(q);
  slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(q.w,q.d)*.5+18);
 }
 for(const [key,name,road,x,z,a,w,d,h,point,alias,desc,shape]of streetSites){
  const q={...parcel(key,x,z,a,w,d,h,shape),name,road,alias,desc};
  add(q);
  places.push(pin(n,q,world(q,...point),key==='astor'?{id:'astor',mark:'礼',event:'孔雀厅',title:'礼查饭店 · 玻璃廊'}:null));
 }
 for(const [i,[x,z,a,w,d,h,f,key]]of rows.entries())add({...parcel(key??'wharf'+i,x,z,a,w,d,h),row:i,f});
 const tower=scenic.find(o=>o.id==='broadway');
 Object.assign(tower,{key:'broadway',alias:'上海大厦 百老匯大廈 百老汇公寓 Broadway Mansions 北苏州路20号',
  desc:'北苏州路东端的公寓大厦。沿河望向两座桥，登高可看外滩、苏州河和黄浦江。',road:'北苏州路'});
 places.push(pin(n,tower,world(tower,0,24.892),{id:'broadway',mark:'百',event:'高层露台',title:'百老汇大厦 · 观景露台'}));
 for(const b of n.creekBridges){
  if(b.type!=='乍浦路桥'&&b.type!=='四川路桥')continue;
  // Leave the car at the dry northern approach, beside the east walk.
  // The walking pin itself is on the crown above the river.
  const e=b.segments.at(-1),d=e.len-7.36;
  const v={...pose(e,d,-1,e.w/2-1.82),e,d,sign:-1},east=b.type==='乍浦路桥';
  const [u,y,w]=onBridge(b,b.middle,-b.width/2-1.02);
  places.push({...v,label:b.type+'东望',name:b.type,alias:b.type+(east?' 二白渡桥':' 邮政局桥'),boulevard:true,
   facade:{x:-993,z:east?-2231:-2210},tilt:.149,
   desc:'沿桥上人行道向东望，'+(east?'百老汇大厦对岸为划船总会和协和礼拜堂。':'可以看到乍浦路桥、外白渡桥和黄浦江。'),
   stroll:{x:u,y,z:w,heading:east?1.636:1.824,pitch:.286}});
 }
 // Street-level panoramas. Keep these in the through lanes, so that a
 // driver can pull away and continue along the road after arrival.
 for(const [label,name,x,z,side,X,Z,tilt,desc]of [
  ['外白渡桥北望','外白渡桥',-986,-2221,1,-982,-2254,.437,'过桥后从左往右依次是百老汇大厦、礼查饭店与苏联领事馆。'],
  ['北苏州路东望','北苏州路',-1185,-2284,-1,-1034,-2286,.244,'路北的小街屋与尽头的阶梯状公寓。'],
  ['苏州路西望','苏州路',-1140,-2152,1,-1192,-2151,.189,'沿南岸可看到船库、会所、协和礼拜堂和光陆大戏院。'],
  ['黄浦路转角','北苏州路',-1021,-2241,-1,-965,-2241,.236,'向东看礼查饭店转角，黄浦路从饭店和领事馆中间穿过。']
 ]){
  const stop=n.place(n.nearest(x,z,name),side);
  places.push({...stop,label,name,alias:label,boulevard:true,facade:{x:X,z:Z},tilt,desc});
 }
 riverBend(n,add,places,parcel,pin,q=>slots.add(q,q.x,q.z,q.x,q.z,38));
 return {lots,places};
}
export function creekHeight(q,u,v,pad,y=0){
 if(signedMargin(q.polygon,u,v)>pad)return 0;
 if(q.upper)return bendHeight(q,u,v,pad,y);
 if(q.key==='church'){
  if(Math.hypot(u,v)<4.481+pad)return 33;
  return 9.42+Math.max(0,1-Math.min(Math.abs(v)/7.31,Math.abs(u)/6.18))*6.22;
 }
 if(q.key==='russian'&&Math.hypot(u+15,v+3.01)<3.45+pad)return 26.12;
 if(q.key==='astor'){
  const drum=Math.hypot(u+20.64,v-21.282);
  if(drum<4.742+pad)return 29.364;
  if(drum<5.492+pad)return 24.503;
  if(Math.abs(u-2)<2.935+pad&&Math.abs(v+5.05)<12.15+pad)return 26.317-.489*Math.max(0,Math.abs(u-2)-pad);
  return Math.abs(u-2)<12.211+pad&&Math.abs(v+5.146)<15.839+pad?24.837:23.675;
 }
 if(q.key==='capitol'&&Math.max(Math.abs(u-lantern.u),Math.abs(v-lantern.v))<4.68+pad)return 38.117;
 const roofFall=Math.max(0,Math.abs(v)-pad);
 if(q.key==='rowing')return Math.abs(u)<13.111+pad?
  10.54-2.556*Math.min(1,roofFall/7.271):7.383-2.371*Math.min(1,roofFall/7.271);
 if(q.row<13)return q.h-2.011*Math.min(1,roofFall/(q.d/2+.391));
 return q.h;
}
