import {aeroSite,planeRoof,plane,planeSteps} from './aero-plan.js';
import {oldGate,gateHeight} from './fudan-plan.js';
// Positions in the atlas' east/south metre frame. The 1936 sheet is
// constrained by the municipal building, the two facing collections and
// the heritage register stadium point. Back walls and gates are estimates.
// https://yptimes.shyp.gov.cn/html/2015-08/11/content_4_5.htm
// https://www.thepaper.cn/newsDetail_forward_22528987
// https://www.jfdaily.com/wx/detail.do?id=1033
const east=Math.PI/2;
export const arena={x:1420,z:-9181,half:64,radius:96,track:(500-256)/(2*Math.PI)};
export const stairs={x:2404,z:-9927,start:25.78,tread:.34,rise:.188,steps:34};
export const civicLots=[
 ['hall','上海市政府新厦','市府广场',stairs.x,stairs.z,0,93,31,28,'绿瓦大楼 上海市政府大楼 市府大楼 江湾市中心 上海体育大学',
  '一九三三年十月十日落成。市府坐北朝南，东西长九十三米。中央为绿琉璃瓦歇山顶，两翼为庑殿顶。庭院与道路按旧图推绘。'],
 ['library','上海市图书馆','府前右路',2177,-9433,east,55,39,23,'旧上海市立图书馆 上海市立图书馆 杨浦区图书馆 恒仁路 伍连德',
  '一九三六年九月一日试行开放。到门厅领证、看报，再上楼查目录、填单取书。仅呈现当年建成的工字形部分，陈设依《申报》推绘。'],
 ['museum','上海市博物馆','府前左路',2642,-9435,-east,58,40,25,'旧上海市立博物馆 上海市立博物馆 长海医院影像楼 中国建筑展览会 旧上海市博物馆 中国营造学社 独乐寺观音阁 四月建筑展',
  '由府前左路进门，回看1936年4月12日至19日的中国建筑展览会。博物馆日常展览在1937年1月才开放。出门向南可步行到航空协会的材料展。'],
 ['arena','上海市体育场','国和路',arena.x,arena.z,east,320,196,20,'上海市體育場 江湾体育场 田径场 足球场 第六届全运会 上海市运动场',
  '一九三五年全国运动会的主场。环场八道，内圈五百米，东西为白石三券门。可从东门步行进场。看台弧度和场内划线推绘。'],
 ['pool','上海市游泳池','淞沪路',1217,-9256,-east,132,90,10,'江湾游泳场 江湾体育场游泳池 露天游泳池',
  '体育场西侧的露天游泳池。水池长五十米、宽二十米，白瓷池壁与台阶式看台。看台和附属更衣室推绘。'],
 ['gym','上海市体育馆','淞沪路',1221,-9127,-east,63,80,20,'江湾体育馆 篮球馆',
  '体育场旁的室内体育馆，弧形屋顶，设排窗采光。复原战前外观，门窗分格和进深推绘。'],
 ['hospital','上海市立医院','府东外路',2771,-9434,0,104,29,17,'市医院 旧上海市卫生试验所 长海医院',
  '市立医院与卫生试验所在市中心区东侧。临街病房、院落和门面为近似推绘。'],
 aeroSite,
 // https://yptimes.shyp.gov.cn/html/2018-04/12/content_4_4.htm
 ['turf','江湾跑马场','纪念路',-490,-8898,-.45,940,630,26,'万国体育会 江湾跑马厅 江灣跑馬場 万国体育场','江湾的万国体育会，曾设看台和自鸣钟。跑道据地形图和旧址标注推绘，钟楼细部、观众席和围栏为示意。'],
 ['station','江湾站','车站西路',-1661,-8054,-east,66,20,7.6,'淞沪铁路 江湾火车站','淞沪铁路江湾站在车站西路东端、道口以北。站台与候车室按旧线位置推绘。'],
 oldGate
];

const [, , ,tx,tz,ta]=civicLots.find(a=>a[0]==='turf');
const turf={x:tx,z:tz,a:Math.cos(ta),b:-Math.sin(ta)};

export function civicAddress(net,q){
 const {x,z,a,b,angle,d,name,alias,desc,road}=q;
 const front={x:x-b*d/2,z:z+a*d/2};
 const hit=net.nearest(front.x,front.z,road);
 const sign=Math.sign((front.x-hit.x)*hit.e.v-(front.z-hit.z)*hit.e.u)||1;
 const dx=front.x-hit.x,dz=front.z-hit.z;
 const reach=Math.hypot(dx,dz),stop=net.place(hit,sign);
 const walk={x:hit.x,z:hit.z,u:dx/reach,v:dz/reach,len:reach-.32,width:q.civic==='hall'?10:5.8};
 net.forecourts.push(walk);
 const o={...stop,road,label:name,alias,desc,name:road,facade:front,siteCenter:q,civic:q.civic,walk};
 if(q.civic==='hall')net.forecourts.push({x,z:z+13.68,u:0,v:1,len:14,width:8.17});
 if(q.civic==='library'){
  const at=(k,heading)=>({x:front.x-b*k,z:front.z+a*k,heading});
  Object.assign(o,{id:'library',site:q,door:at(1.84,angle+Math.PI),exit:at(4.64,angle),front,angle,
   event:'领证阅报与查书',mark:'书',title:'上海市图书馆 · 阅览处',reach:reach-hit.e.w/2});
 }
 if(q.civic==='turf'){
  const at=(u,v)=>({x:x+a*u-b*v,z:z+b*u+a*v});
  // An opening in both rails connects the infield to the cinder road.
  net.forecourts.push({...at(0,199),u:-b,v:a,len:120,width:7.8});
  o.stroll={...at(0,245),heading:angle-.67};
 }
 if(q.civic==='arena'){
  // The east gate and its tunnel lie on the same axis as the public walk.
  net.forecourts.push({x:x+66,z,u:1,v:0,len:36,width:2.14});
  o.stroll={x:x+46,z:z+20,heading:-2.7};
 }
 return o;
}
// Three flights share a plinth. Keep the feet and the mesh on the
// same risers, and leave clearance for all four handrails.
export function civicStep(x,z){
 if(x>2608&&x<2618&&z< -9380){
  const r=Math.hypot(x-2613,Math.abs(z+9435)-24);
  if(r<4.12)return r<1.664?1.848:.591;
 }
 if(x>2609&&x<2657&&Math.abs(z-plane.z)<2.32)return planeSteps(z-plane.z,plane.x-x);
 const u=Math.abs(x-stairs.x),v=z-stairs.z;
 if(u>8.4||v<13.6||v>stairs.start)return 0;
 return Math.min(stairs.steps,Math.floor((stairs.start-v)/stairs.tread)+1)*stairs.rise;
}
export function municipalClearance(x,z,r){
 const v=z-stairs.z;
 if(v<13.6||v>26.11)return r;
 const u=Math.abs(x-stairs.x);
 return Math.min(r,Math.abs(u-2.8)-.3,Math.abs(u-8.4)-.3);
}
export function inGate(x,z,r){
 const v=Math.abs(x-arena.x);
 return v>73-r&&v<97+r&&Math.abs(z-arena.z)+r<2.35;
}
export function inStadium(x,z){
 if(x>-1100&&x<128&&z<-8340&&z>-9450){
  const q=turf,dx=x-q.x,dz=z-q.z,u=q.a*dx+q.b*dz,v=q.a*dz-q.b*dx;
  return 211-Math.hypot(Math.max(0,Math.abs(u)-183),v);
 }
 const dx=Math.abs(x-arena.x),dz=Math.abs(z-arena.z);
 if(dx>100||dz>166)return -1e6;
 return 73-Math.hypot(dx,Math.max(0,dz-arena.half));
}
// A rectangular roof over the infield would leave an aircraft hanging
// above the grass. The continuous radial profile follows the terraces.
export function civicHeight(q,u,v,y,pad){
 if(q.civic==='arena'){
  const a=Math.abs(u),b=Math.abs(v),r=Math.hypot(Math.max(0,a-arena.half),b);
  if(r>96+pad)return 0;
  if(a<18+pad&&b>73-pad){
   if(y<5.6&&a+pad<2.35)return 0;
   return 20;
  }
  if(r+pad<74)return 0;
  return 3.08+Math.min(22,Math.ceil(r+pad-74))*.36;
 }
 const a=Math.abs(u)-pad,b=Math.abs(v)-pad;
 if(q.civic==='turf'){
  if(Math.abs(u+34)<5+pad&&Math.abs(v-291)<5+pad)return 26;
  if(a<120&&a+2*pad>15&&Math.abs(v-291)<16+pad)return 11.4;
  return 0;
 }
 if(q.civic==='museum'){
  if(v<=8+pad)return a<10&&v> -8-pad?museumTower(a,v,pad):10.33;
  if(a<10)return museumTower(a,v,pad);
  if(a+2*pad>19)return 4.882;
  return 0;
 }
 if(q.civic==='library'){
  if(a+2*pad>q.w/2-10||b<8&&a>10)return 10.32;
  if(a<10&&v>-9-pad)return q.h;
  return 0;
 }
 if(q.civic==='hall'){
  if(v>13.6&&a<8.4)return civicStep(q.x+u,q.z+v);
  return a>22?21.71:26.2;
 }
 if(q.civic==='pool'){
  if(Math.abs(a-49)<11+pad&&b<34)return 7.47;
  if(a<34&&b>13-2*pad&&b<24)return 4.44;
  return 0;
 }
 if(q.civic==='aviation')return planeRoof(u,v,pad);
 if(q.civic==='station')return a<23&&b<7?7.6:v<-8+pad?4.74:0;
 if(q.civic==='fudan')return gateHeight(u,v,y,pad);
 return q.h;
}
function museumTower(a,v,pad){
 const d=Math.abs(v-6.91)-pad;
 if(a>=9.31||d>=9.905)return 12.233;
 if(a>=7.955||d>=8.045)return 15.953+3.18*Math.max(0,1-d/9.905);
 return 20.304+3.139*Math.min(1-d/8.045,(7.955-a)/3.712);
}
export function onCivicGround(x,z){
 return x>1040&&x<1600&&z<-8970&&z>-9368||
  x>2105&&x<3150&&z< -9320&&z> -10094||
  x>1624&&x<2160&&z< -9650&&z> -9829;
}
