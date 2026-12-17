import {pose} from './network.js';
import {world} from './nanking-plan.js';
import {row} from './arcade-survey.js';
import {court} from './east-plan.js';

const notes={
 womens:'街坊西端的女子银行，沿街五层。直隶弄往里可到保安坊一带。',
 bank:'沿南京路的金融商号，立面和门窗为推绘。',
 silver:'三开间店面，中悬紫铜横匾。店堂内的马蹄形柜台、橱窗和首饰按民国银楼推绘。',
 silk:'紧邻老凤祥的绸缎庄。沿街陈列与铜字店招为推绘。',
 goods:'山西路口附近的南货号，与老九章和老凤祥相邻。',
 photo:'街坊里的照相馆。可进店看木制座机、布景、照相底片，体验玻璃干版冲印演示。',
 watch:'河南路口的钟表店。陈列品与钟面为游戏推绘。',
 hardoon:'河南路东南角的新楼，老介福绸缎局已迁入底层。',
 whiteaway:'英商惠罗百货，临南京路与四川路转角。按早期五层楼的体量推绘。',
 victoria:'清水砖、白色腰线和屋顶老虎窗，转角的男装店参考一九三六年福利公司广告资料。',
 yard:'迦陵大楼后来所在的地块。按一九三七年底竣工的记载，暂绘施工围板和基础，具体进度待考。',
 music:'钢琴与乐器行。门牌来自相近年份的行号图，开间与招牌为推绘。'
};
function curb(n,q,front,road='南京路'){
 const hit=n.nearest(front.x,front.z,road),{e,d}=hit;
 const sign=Math.sign((front.x-hit.x)*e.v-(front.z-hit.z)*e.u);
 return {...pose(e,d,sign,e.w/2-2.116),e,d,sign,name:road,road,siteCenter:q,
  front,facade:front,reach:hit.dist-e.w/2,retail:true};
}
function shop(n,q){
 const v=curb(n,q,q.front);
 const address='南京路'+q.number+'号';
 return {...v,label:q.name,alias:q.alias+' '+address+' 南京东路'+q.number+'号',
  desc:address+'，'+notes[q.key]};
}
const doors={silver:['银','马蹄形柜台'],photo:['照','玻璃底片']};
export function eastDoors(n,plots){
 return plots.east.filter(q=>doors[q.key]).map(q=>{
  const a=shop(n,q),{e,d,sign}=a;
  const [mark,event]=doors[q.key];
  const angle=q.angle;
  const door={...pose(e,d,sign,e.w/2+2.138),heading:angle+Math.PI};
  const exit={...pose(e,d,sign,e.w/2+1.372),heading:angle-1.499};
  return {...a,door,exit,id:q.key,event,mark,title:q.name+' · '+event,angle};
 });
}
export function streetStops(n,plots){
 const stops=plots.east.filter(q=>q.key&&!doors[q.key]&&q!==court).map(q=>shop(n,q));
 // Street destinations keep a road edge for driving directions. The
 // pedestrian branch is only a starting pose for the map's stroll action.
 for(const [name,x,z,t,u,v,road]of [
  ['大陆商场',0,-29.6,0,0,-33.14,'南京路'],['佛陀街山东路口',26.113,0,-Math.PI/2,29,0,'山东路'],
  ['佛陀街九江路口',0,39.078,Math.PI,0,42.106,'九江路'],['佛陀街',0,-29.6,0,0,-8.221,'南京路']
 ]){
  const a=curb(n,court,world(court,x,z),road);
  stops.push({...a,label:name,alias:name===court.name?'南京路353号 南京东路353号 慈淑大楼 大陸商場':'佛陀街 商场通道',
   desc:'一九三四年加层后的大陆商场。底层佛陀街呈丁字形，沿灯列可以步行通往南京路、山东路和九江路。',
   stroll:{...world(court,u,v),y:0,heading:court.angle+t}});
 }
 for(const [label,u,v,x,z,tilt,desc]of [
  ['南京路银楼街',682,-1,818,-29,.139,'从女子银行东行，向北看交通银行、老凤祥、老九章和邵万生。'],
  ['南京路河南路口',995,-56,1126,-64,.177,'从亨达利和老介福之间沿着双轨电车向东。'],
  ['南京路四川路口',1253,-87,1390,-101,.172,'沿街向东看慈安里与惠罗，斜对面为迦陵大楼工地。'],
  ['南京路外滩口',1402,-94,1524,-85,.243,'南京路两侧分别是沙逊大厦和汇中饭店。'],
  ['南京路东望',1168,-75,1371,-97,.147,'从江西路口一带往外滩看南京路。']
 ]){
  const a=world(row,u,v),facade=world(row,x,z),hit=n.nearest(a.x,a.z,'南京路');
  const s=Math.sign((facade.x-a.x)*hit.e.u+(facade.z-a.z)*hit.e.v);
  stops.push({...n.place(hit,s),name:'南京路',boulevard:true,alias:label==='南京路外滩口'?'南京路东段 南京路东口':label,label,desc,facade,tilt});
 }
 return stops;
}
