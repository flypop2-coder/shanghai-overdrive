// Shanghai Library's 1930s cross-river service table, reproduced here:
// https://m.thepaper.cn/newsDetail_forward_21206938 (table and vessels 2, 4)
// https://m.thepaper.cn/newsDetail_forward_12853061 (Wayside, moved in 1946)
// https://export.shobserver.com/toutiao/html/283901.html (Woosung long ferry)
// The street endpoints, ramps and berth offsets are reconstructions in metres.
// Service km and daily return trips are historical, the game clock is compressed.
import {landing,pierSpace,roofLevel} from './peking-pier.js';
const guide=[
 ['春北线',470,70,'1934 年初开春铜线，次年迁北京路，改称春北线。',['北京路码头','黄浦滩路',-992,-1808,90,'北京东路 外滩 春北'],['春江码头','春江码头通道',-392,-1776,220,'陆家嘴 春江栈']],
 ['东东线',470,65,'早期通陆家渡，1933 年 2 月 23 日改停东昌路。',['东门路码头','东门路',-1,-227,135,'小东门 十六铺 东门渡口'],['东昌路码头','东昌路',433,-543,-42,'烂泥渡 仁记里 东昌里']],
 ['塘董线',330,70,'1936 年 3 月 1 日开航，连接南市董家渡和浦东塘桥。',['董家渡码头','董家渡路',417,1597,58,'董家渡口 南市'],['塘桥码头','塘桥渡口通道',882,1659,-118,'北仓渡 塘桥渡口']],
 ['其威线',470,40,'1931 年接办。威赛公共码头在汇山一带，1946 年才改停秦皇岛路。',['威赛公共码头','怡和路',1103,-2863,0,'威赛公码头 威赛码头 汇山码头 Wayside 其秦线'],['其昌栈码头','其昌栈大街',1367,-2294,180,'横街 钱仓路 其昌东栈 其昌西栈']],
 ['庆定线',890,40,'1931 年 5 月通航，可在庆宁寺接上川铁路。',['定海桥码头','定海路',5632,-5299,45,'定海桥渡口 杨树浦'],['庆宁寺码头','庆宁寺通道',6200,-4757,-140,'庆宁寺渡口 上川铁路']],
 ['沪淞线',0,0,'沿江长渡，可在沿途五站上下船。站序参考《申报》一九三五年三月十六日，复原至一九三六年，具体班时及泊位为推定。',
  ['北京路长渡','黄浦滩路',-992,-1855,90,'吴淞 六号轮 外滩'],
  ['西渡码头','西渡通道',4775,-3455,-130,'洋泾 歇浦路 西渡长渡'],
  ['庆宁寺长渡','庆宁寺通道',6156,-4706,-135,'上川铁路 高庙'],
  ['东沟码头','东沟街',6818,-7258,-70,'东沟市 东沟镇 东沟长渡'],
  ['高桥码头','高桥码头路',5650,-12430,-36,'天灯口 高桥市轮渡 高桥港 清溪 高桥古镇 海高线'],
  ['光华码头','光华栈道',3890,-13379,-17,'光华火油公司 高桥沙 光华长渡'],
  ['吴淞码头','吴淞外马路',-58,-16570,86,'吴淞镇 吴淞口 吴淞长渡 吴淞客运 淞浦路 Woosung']
 ]
];
const hypot=Math.hypot;
export function local(q,u,v){
 return {x:q.x+q.b*u+q.a*v,z:q.z-q.a*u+q.b*v};
}
function project(q,x,z){
 x-=q.x;z-=q.z;
 return [q.b*x-q.a*z,q.a*x+q.b*z];
}
const normal=(x,z)=>[x/hypot(x,z),z/hypot(x,z)];
const time=(a,b,k)=>a+(b-a)*k;
function pointAt(a,b,t){return {x:time(a.x,b.x,t),z:time(a.z,b.z,t)};}
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>(3-2*t)*t*t;
export function ramp(v){return v<=-6?-.04:v<17?-.04+.88*(v+6)/23:.84;}
function quay(net,[label,street,x,z,degrees,alias],index,side){
 const hall=landing(label);
 const angle=hall?.angle??degrees*Math.PI/180,a=Math.sin(angle),b=Math.cos(angle);
 let lane=0;
 if(hall){
  lane=(hall.x-x)/a;
  z=hall.z-b*lane;
 }else while(lane<200&&!net.wet(x+a*lane,z+b*lane))lane+=.25;
 if(lane>=200)throw Error(label+' 无法找到岸线');
 const at={x:x+a*lane,z:z+b*lane,a,b,angle,lane,index,side,hall};
 const hit=net.nearest(x,z,street);
 const spur=hit.dist>7;
 // End the station reservation just outside the pavement. A lateral alley
 // connects the Wayside dock and the second landing at Chingning Ssu.
 const p=local(at,0,-lane),h={x:hit.x,z:hit.z};
 const q={...at,label,alias,street,entry:p,link:spur?{...p,to:h,len:hit.dist}:null};
 const face=local(q,0,15),sgn=Math.sign((face.x-hit.x)*hit.e.v-(face.z-hit.z)*hit.e.u)||1;
 const berth=net.place(hit,sgn);
 const apron=local(q,0,-Math.min(24,lane-10));
 const start=local(q,0,14);
 const destination={...berth,label,name:street,ferry:q,alias,
  stroll:{...apron,heading:angle},facade:face,siteCenter:start,
  desc:guide[index][3]};
 q.destination=destination;
 return q;
}
// Port calls in the 16 March 1935 municipal ferry notice:
// https://zh.wikisource.org/zh-hans/申報/1935/03/16
// Both directions use the same landings. The last heading on one leg is
// also the first on the next, even when the quay changes banks.
const reaches=[
 [[-792,-1954],[-584,-2103],[-347,-2224],[-137,-2326],[160,-2451],
  [490,-2515],[946,-2566],[1360,-2589],[1865,-2563],[2260,-2564],[2640,-2619],
  [2900,-2709],[3290,-2875],[3700,-3056],[4150,-3354],[4490,-3588],[4592,-3621]],
 [[4908,-3898],[5030,-4089],[5450,-4497],[5756,-4828],[5910,-4894]],
 [[6095,-5070],[6321,-5496],[6460,-5966],[6497,-6361],[6458,-6772],[6511,-7061]],
 [[6353,-7350],[6059,-7987],[5828,-8612],[5785,-9216],[5812,-10208],[5778,-10946],
  [5642,-11531],[5499,-11918],[5489,-12111]],
 [[5170,-12365],[4824,-12598],[4430,-12780],[4104,-12903]],
 [[3490,-13128],[3030,-13310],[2494,-13597],[1870,-13945],[1291,-14321],
  [866,-14636],[516,-15097],[297,-15552],[258,-15956],[283,-16351]]
];
function routeGeometry(stops,index,beam,long){
 const way=[],ends=[],distances=[];
 for(const q of stops){
  if(q.side){
   const bends=long?reaches[q.side-1]:index===4?[[5691,-5204],[5722,-5150],[5814,-5080],[6011,-4940]]:[];
   for(const [x,z]of bends)add({x,z});
  }
  add(local(q,0,25+beam/2+.23));
  distances.push(ends.at(-1));
 }
 function add(p){
  const prev=way.at(-1);
  ends.push(prev?ends.at(-1)+hypot(prev.x-p.x,prev.z-p.z):0);way.push(p);
 }
 return {way,ends,distances,length:ends.at(-1)};
}
function timetable(line){
 const legs=[],dwell=line.long?10:14;
 let clock=0;
 const add=(from,to)=>{
  const start=line.distances[from],end=line.distances[to];
  const duration=line.long?Math.max(32,Math.abs(end-start)/36):Math.max(24,line.length/13);
  const wait=line.long&&(from===0||from===line.stops.length-1)?23:dwell;
  legs.push({from,to,start,end,at:clock,leave:clock+wait,duration});
  clock+=wait+duration;
 };
 for(let i=1;i<line.stops.length;i++)add(i-1,i);
 for(let i=line.stops.length-1;i>0;i--)add(i,i-1);
 return {legs,cycle:clock};
}
export function ferryPlan(net){
 const docks=[],lines=[];
 for(const [index,[name,metres,trips,description,...stations]] of guide.entries()){
  const stops=stations.map((spec,side)=>quay(net,spec,index,side));
  const long=trips===0,beam=long?6.4:5.58;
  for(const q of stops){
   const d=q.destination;
   const other=stops[q.side===0?stops.length-1:0];
   const east=q.side!==0&&(!long||q.side<stops.length-1);
   q.bow=q.angle+(east?-1:1)*Math.PI/2;
   q.east=east;
   d.desc=name+' · '+(long?description:q.label+'至'+other.label+'。史载航程 '+metres+' 米，每日往返 '+trips+' 班。'+description);
   d.alias+=' 市轮渡 渡口 客渡 '+name+(long?' 长渡':' 对江渡');
   q.other=other.label;q.route=name;
   q.sign=long&&q.side!==0&&q.side!==stops.length-1?'北京路・吳淞':'往'+other.label;
   docks.push(q);
  }
  const line={index,name,stops,metres,trips,beam,long,...routeGeometry(stops,index,beam,long)};
  Object.assign(line,timetable(line));
  lines.push(line);
 }
 return {docks,lines};
}
function angleBetween(from,to,t){
 const delta=to-from;
 return from+Math.atan2(Math.sin(delta),Math.cos(delta))*t;
}
export function vesselAt(line,progress){
 const {length,way,ends,distances,stops}=line;
 const d=length*clamp(progress);
 let j=1;
 while(j<stops.length-1&&distances[j]<d)j++;
 const low=distances[j-1],high=distances[j];
 function position(m){
  m=Math.max(low,Math.min(high,m));
  if(m<=0)return way[0];if(m>=length)return way.at(-1);
  let i=1;while(ends[i]<m)i++;
  return pointAt(way[i-1],way[i],(m-ends[i-1])/(ends[i]-ends[i-1]));
 }
 const pos=position(d),span=line.long?60:9,start=position(d-span),end=position(d+span);
 const course=Math.atan2(end.x-start.x,end.z-start.z);
 let heading=course;
 if(d-low<76)heading=angleBetween(stops[j-1].bow,course,smooth(clamp((d-low-18)/58)));
 else if(high-d<76)heading=angleBetween(stops[j].bow,course,smooth(clamp((high-d-18)/58)));
 return {...pos,heading};
}
function tick(line,elapsed){
 const t=((elapsed%line.cycle)+line.cycle)%line.cycle;
 let leg=line.legs[0];
 for(const run of line.legs){if(t<run.at)break;leg=run;}
 const {from,to,leave,start,end,duration}=leg;
 const f=clamp((t-leave)/duration),r=.095;
 const fraction=(f<r?f*f/(2*r):f>1-r?1-r-(1-f)**2/(2*r):f-r*.5)/(1-r);
 const progress=time(start,end,fraction)/line.length;
 return {...vesselAt(line,progress),progress,side:from,to,docked:t<=leave,swell:Math.sin(Math.PI*fraction)};
}
export function ferryTraffic(lines){
 return lines.map((line,i)=>advanceShip({line,elapsed:line.cycle*[0,.3,.565,.4,.12,.155][i]},0));
}
export function advanceShip(state,dt){
 state.elapsed+=dt;
 return Object.assign(state,tick(state.line,state.elapsed));
}
export function catchBoat(ship,side,to){
 const {line}=ship;
 const sign=Math.sign(to-side);
 const trip=line.legs.find(l=>l.from===side&&l.to===side+sign);
 const last=line.legs.find(l=>l.to===to&&l.from===to-sign);
 if(!trip||!last)throw Error('无效的轮渡行程');
 const wait=(trip.leave-1.85-ship.elapsed%line.cycle+line.cycle)%line.cycle;
 advanceShip(ship,wait);
 return {ship,side,to,start:line.distances[side]/line.length,end:line.distances[to]/line.length,
  arrival:ship.elapsed+last.leave+last.duration-trip.leave+1.85,fast:false};
}
export function crossRiver(ride,dt){
 const {ship,arrival}=ride;
 const remaining=arrival-ship.elapsed;
 const advance=ride.fast?Math.max(dt,remaining-1.65):dt;
 advanceShip(ship,Math.min(remaining,advance));
 if(remaining<=advance+1e-8){
  advanceShip(ship,.001);
  return ship.line.stops[ride.to];
 }
}
// The approach, gangway, pontoon, ticket office and covered waiting space
// use these same signed distances in the renderer, foot tests and aircraft.
export function pierAt(docks,x,z){
 for(const q of docks){
  if(Math.abs(x-q.x)>q.lane+75||Math.abs(z-q.z)>q.lane+75)continue;
  const [U,v]=project(q,x,z),u=Math.abs(U);
  const inHall=q.hall&&v>=17&&v<=25.25;
  if(q.hall&&(Math.abs(U)>Math.abs(U+2*q.hall.offset)||Math.abs(U+q.hall.offset)>40.4))continue;
  const pier=q.hall?pierSpace(U+q.hall.offset,v):Math.min(16.5-u,4-Math.abs(v-21));
  const gangway=Math.min(1.95-u,19-v,v+7.1);
  const approach=Math.min(6.2-u,Math.min(v+q.lane,-v-6)+.8);
  let clearance=Math.max(approach,gangway,pier);
  const ticket=Math.max(Math.abs(U-4.11)-1.77,Math.abs(v+11)-2.45);
  const gate=Math.max(Math.abs(u-2.692)-.704,Math.abs(v+17)-.201);
  const board=Math.max(Math.abs(U+4.384)-1.406,Math.abs(v+12.66)-.397);
  const fixture=Math.min(gate,board,ticket);
  if(approach>0)clearance=Math.min(clearance,fixture);
  if(q.link){
   const l=q.link,[a,b]=normal(l.to.x-l.x,l.to.z-l.z);
   const along=(x-l.x)*a+(z-l.z)*b;
   clearance=Math.max(clearance,Math.min(along+.65,l.len-along+.5,2.2-Math.abs((x-l.x)*b-(z-l.z)*a)));
  }
  if(!inHall&&clearance<-.55&&fixture>.2&&!(v> -6&&v<26&&u<17.6))continue;
  const floor=pier>=0?.84:ramp(v);
  const roofed=v>17&&v<24.1&&u<15.06;
  const ceiling=roofed?3.87:Infinity;
  const roof=roofed?4.07+1.43*Math.sqrt(Math.max(0,1-((v-20.55)/3.58)**2)):null;
  if(inHall&&Math.abs(U+q.hall.offset)<40.12){
   return {q,u:U,v,clearance,floor:.84,roof:roofLevel,ceiling:4.24,obstacle:true};
  }
  return {q,u:U,v,clearance,floor,roof,ceiling,office:ticket<.2,obstacle:fixture<.2};
 }
}
export function ferryBoxes(q){
 const items=[];
 function add(a,b,c,d,w){
  const len=hypot(c-a,d-b);
  items.push({x:(a+c)/2,z:(b+d)/2,w,d:len,a:(d-b)/len,b:(a-c)/len,reserved:true,landing:true});
 }
 const end=local(q,0,11);
 add(q.entry.x,q.entry.z,end.x,end.z,14);
 if(q.link)add(q.link.x,q.link.z,q.link.to.x,q.link.to.z,5.7);
 return items;
}

// A passing junk stays on its own fairway. Predict the time of closest
// approach in the compressed game clock, including vessels still at berth.
// The two routes that cross the main junk channel are short, straight runs.
export function riverPace(position,dir,ships){
 const cruise=2.72;
 let pace=cruise;
 for(const ship of ships){
  const line=ship.line;
  const dx=ship.x-position.x,dz=ship.z-position.z;
  if(line.long||dx*dx+dz*dz>398**2)continue;
  for(let t=1;t<=22;t++){
   const future=tick(line,ship.elapsed+t);
   const x=future.x-position.x,z=future.z-position.z;
   const a=x*dir.x+z*dir.z,b=x*dir.z-z*dir.x;
   if(a<0||a>98||Math.abs(b)>31)continue;
   // Let a junk already crossing clear the line. Otherwise leave space
   // for the combined half-lengths, plus a brake margin on either side.
   if(a<t*cruise-3)continue;
   pace=Math.min(pace,Math.max(0,a-Math.sqrt(31**2-b*b)-3)/t);
  }
 }
 return pace;
}
