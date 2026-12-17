import entries from '../../dist/assets/streets/hengfu/wukang-entries.json' with {type:'json'};
import {signedMargin,world} from './nanking-plan.js';
import {villaGround,yardLevel,gardenPins} from './joffre-garden.js';
import {pose} from './network.js';

// The old route sheet and the WGS84 scans disagree by a few tens of metres.
// Register each block to its own kerb, translate its collision faces with
// the shell, and leave the modern coordinates untouched.
const pi=Math.PI;
export const normanYaw=Math.atan2(36.288,48.881),bay=60.88/15;
export function arcade(s,d){
 const a=Math.cos(normanYaw),b=Math.sin(normanYaw);
 return {x:-5963.34+a*s+b*d,z:2197.907-b*s+a*d};
}
export function arcadePoint(x,z){
 const a=Math.cos(normanYaw),b=Math.sin(normanYaw),u=x+5963.34,v=z-2197.907;
 return [u*a-v*b,u*b+v*a];
}

// Two semicircular turns run through the centres of the first and
// last arches. Keeping this route in metres makes walking speed and
// footfall independent of the curvature and the length of a shopfront.
const radius=1.208,span=14*bay-2*radius,turn=pi*radius;
export const circuitLength=2*(span+turn);
export function arcadeWalker(distance){
 const t=(distance%circuitLength+circuitLength)%circuitLength;
 const back=t>=span+turn,d=back?t-span-turn:t;
 const a=back?pi:0,l=bay*.5+radius,r=l+span;
 const theta=Math.max(0,d-span)/radius;
 const s=back?r-Math.min(d,span)-radius*Math.sin(theta):l+Math.min(d,span)+radius*Math.sin(theta);
 const offset=-.095-radius*Math.cos(a+theta);
 return {...arcade(s,offset),heading:pi*.5+normanYaw-a-theta};
}
const fit=[
 ['mansion','诺曼底公寓',-18,-28,30],
 ['midan','密丹公寓',-24.4,-13.74,16.6],
 ['bajin','福开森路花园住宅',-27.77,-15.62,11.1],
 ['guofumen','国富门公寓',-29.54,-4.51,13.82]
];
// The contemporary fifth floor on the 1936 corner block and the 1940
// Kempton next door have no place on the 1936 street.
function outline(parcel,[key,name,dx,dz,h]){
 const data=entries.find(o=>o.id==='hengfu-wukang-'+key);
 const [X,Z]=data.center,x=X+dx,z=Z+dz;
 const walls=data.walls.map(([y,top,ring])=>{
  const p=ring.map(([x,z])=>[x-X,z-Z]),xs=p.map(v=>v[0]),zs=p.map(v=>v[1]);
  return {y,top:Math.min(top,h),p,l:Math.min(...xs),r:Math.max(...xs),a:Math.min(...zs),b:Math.max(...zs)};
 });
 const polygon=walls.at(-1).p;
 return parcel(x,z,0,2*Math.max(...walls.flatMap(v=>[v.r,-v.l]))+.13,2*Math.max(...walls.flatMap(v=>[v.b,-v.a]))+.13,
  {key,name,h,walls,polygon,ferguson:true,reserved:true,url:key==='guofumen'?null:data.url});
}
export function fergusonRoof(q,u,v,r,y){
 if(q.key==='jardin')return yardLevel(u,v,r);
 if(!q.walls)return q.h;
 // The two service courts and the fifteen arcades are empty below
 // the spring level. A single solid roof rectangle would close both.
 let height=0;
 for(const w of q.walls){
  if(w.y>y+.06||w.top<=height||u<w.l-r||u>w.r+r||v<w.a-r||v>w.b+r)continue;
  if(signedMargin(w.p,u,v)<=r)height=w.top;
 }
 return height;
}
export function arcadeCeiling(x,z,r){
 if(x< -5973||x> -5911||z<2156||z>2202)return Infinity;
 const [s,d]=arcadePoint(x,z);
 return d<=r+.176&&d> -2.56-r&&s> -3.344-r&&s<60.91+r?3.598:Infinity;
}
const nearness=(net,front,road)=>{
 const hit=net.nearest(front.x,front.z,road),{e,d,x,z,dist}=hit;
 const sign=Math.sign(e.v*(front.x-x)-e.u*(front.z-z)),angle=Math.atan2(x-front.x,z-front.z);
 const street=pose(e,d,sign,e.w/2-1.976);
 return {...street,sign,angle,e,d,reach:dist-e.w/2,name:road,road,front,facade:front,ferguson:true,boulevard:true};
};
function place(net,q,front,road,alias,desc,entry=null){
 const o=nearness(net,front,road);
 Object.assign(o,{alias,desc,label:q.name,siteCenter:q});
 if(!entry)return o;
 const [id,label,mark,event]=entry,angle=o.angle;
 const point=d=>({x:front.x+Math.sin(angle)*d,z:front.z+Math.cos(angle)*d,heading:angle});
 Object.assign(o,{id,label,mark,event,title:label,door:{...point(1.053),heading:angle+pi},exit:point(1.29)});
 const len=Math.hypot(o.x-front.x,o.z-front.z);
 net.forecourts.push({x:o.x,z:o.z,u:-Math.sin(angle),v:-Math.cos(angle),len,width:1.235,ferguson:true});
 return o;
}
export function avenue(net,parcel,slots,clear,dry){
 const lots=[],places=[];
 // The street grid also covers the circular ends of blind roads. Test
 // their true distance to the rotated lot, including the front fence.
 function available(q){
  if(!clear(q)||!dry(q))return false;
  for(const e of net.streets.near(q.x,q.z,Math.hypot(q.w,q.d)*.5+13)){
   for(const p of [e.a,e.b]){
    const X=p.x-q.x,Z=p.z-q.z;
    const u=Math.max(0,Math.abs(X*q.a+Z*q.b)-q.w/2);
    const v=Math.max(0,Math.abs(Z*q.a-X*q.b)-q.d/2);
    if(u*u+v*v<(e.w*.5+2.15)**2)return false;
   }
  }
  return true;
 }
 function add(q){
  lots.push(q);slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(q.w,q.d)/2+19);
  return q;
 }
 const [main,mid,home,corner]=fit.map(row=>add(outline(parcel,row)));
 // Ordinary pedestrians use the street margin (flight uses the
 // multi-level surfaces). Trim the forecourt to the same piers and
 // shop backs, never the overhanging residential floors.
 net.arcadeSupport=(x,z,best)=>{
  const u=x-main.x,v=z-main.z;
  if(Math.abs(u)>main.w/2+.6||Math.abs(v)>main.d/2+.6)return best;
  for(const w of main.walls){
   if(w.y>0||u<w.l-.6||u>w.r+.6||v<w.a-.6||v>w.b+.6)continue;
   best=Math.min(best,signedMargin(w.p,u,v));
  }
  return best;
 };
 const at=arcade(0,-1.294);
 net.forecourts.push({...at,u:Math.cos(normanYaw),v:-Math.sin(normanYaw),len:61.12,width:2.676,ferguson:true});
 places.push(
  place(net,main,arcade(7.5*bay,-2.302),'霞飞路','武康大楼 武康大樓 东美特公寓 诺曼底大楼 萬國儲蓄會 諾曼底公寓 Normandie Apartments Wukang Mansion',
   '福开森路南端的八层红砖公寓。走过连续拱券，到门厅看八角拼花与半圆形层显盘，登楼参观住宅。',
   ['normandie','诺曼底公寓','寓','门厅与楼上住宅']),
  place(net,main,arcade(2.5*bay,-2.302),'霞飞路','理髮店 武康大楼理发店 剃头铺 理发厅 Barber',
   '沿骑楼向转角走，店里放有转椅、壁镜和热毛巾。位置与营业情景为推演。',
   ['coiffeur','骑楼理发店','剪','镜台与理发椅']),
  place(net,mid,{x:mid.x-3.09,z:mid.z+3.93},'福开森路','密丹大楼 密丹公寓 武康路115号 朱尔典路 朱邇典路 Midget Apartments',
   '居尔典路口的五层小公寓。根据街口旧影片重画正面钢窗、凸檐与侧面装饰带。'),
  place(net,home,{x:home.x-7,z:home.z+1.97},'福开森路','武康路113号 巴金故居',
   '建于一九二三年的花园住宅。作家巴金一家到一九五五年才迁来。南侧窗墙按老宅保留部分推绘。'),
  place(net,corner,{x:corner.x+5.47,z:corner.z-8.18},'福开森路','武康路232号 國富門公寓 湖南路',
   '一九三六年初建时的四层转角公寓，窗口间以深浅分带，阳台朝向路口。南侧尚未建开普敦公寓。')
 );
 // A separate view preserves the familiar approach to the prow from the west.
 const junction=net.visits.find(o=>o.label==='诺曼底公寓');
 if(junction)Object.assign(junction,{label:'福开森路南口',alias:'武康路口 Route Ferguson',boulevard:true,desc:'从霞飞路西侧看诺曼底公寓的圆角、石栏与骑楼。'});
 // Small setbacks are reserved before the procedural villas are placed.
 const keep=(x,z,w,d,angle)=>slots.add(parcel(x,z,angle,w,d,{reserved:true}),x,z,x,z,Math.hypot(w,d)/2+20);
 keep(-5774,1791,19,19,1.311);
 keep(-5730,1706,25,21,1.353);
 // Parcel-side controls are tied to the historical road, not today's
 // street numbers. 40/1 and 40/2 are neighbouring plots behind one gate.
 const sites=[
  ['dayu','董大酉设计花园住宅',1331,-1,25,21,8.5,11.3,'武康路40弄1号 董大酉住宅 唐绍仪旧居','小巷东首的住宅，与西侧另一栋一同由董大酉事务所设计。'],
  ['company','正广和大班住宅',1621,1,26,19,9.7,12.3,'正廣和 武康路99号 刘靖基旧居','斜坡瓦顶的独立花园住宅，近街的院墙与花木隔开车道。'],
  ['espana','西班牙式花园住宅',1691,-1,20,17,3.74,12.8,'武康路210号 西班牙住宅','三层住宅，折线山墙、浅色粉刷、绿釉窗饰与红瓦屋面。'],
  ['pair','双联住宅',2057,-1,32,17,6.9,11.8,'武康路374号 武康路376号 张翼旧居','两座相邻的住宅，同在一九二六年建成。'],
  ['isola','地中海式别墅',2101,-1,28.2,22,10.2,11.71,'武康路390号 意大利总领事官邸','西侧白墙别墅，沿二层回廊可见一排拱券，屋面为低坡红瓦。'],
  ['court','福开森路南段公馆',2094,1,24,18,6.5,15.12,'黄兴旧居 武康路393号 黃興 興公館','院中南楼为早期住宅，一九三三年增建的临街楼采用深色墙体和浅色竖向线脚。']
 ];
 function anchored(z,s,w,d,margin,height,key,name,offset=0){
  const e=net.edges.find(a=>a.name==='福开森路'&&a.z<z&&a.Z>=z);
  const p=pose(e,(z-e.z)/e.v+offset,s,e.w/2+margin+d*.5);
  const q=parcel(p.x,p.z,Math.atan2(-s*e.v,s*e.u),w,d,
   {name,key,h:height,ferguson:true,reserved:true,road:e.name,margin});
  return available(q)?q:null;
 }
 for(const [key,name,z,s,w,d,margin,h,alias,desc] of sites){
  let q;
  for(const offset of [0,3,-3,6,-6,9,-9,12,-12,16,-16]){
   q=anchored(z,s,w,d,margin,h,key,name,offset);
   if(q)break;
  }
  if(!q)throw Error('福开森路地块 '+name);
  add(q);
  const front=world(q,0,d/2);
  places.push(place(net,q,front,'福开森路',alias,desc));
  const gate=world(q,0,d/2+margin/2);
  keep(gate.x,gate.z,w+1,margin-.047,q.angle);
  if(key==='dayu'){
   const twin=anchored(z,s,24,18,34.2,11.27,'dayu2','董大酉设计西幢');
   if(twin)add(twin);
  }
  if(key==='court'){
   const wing=anchored(z+17,s,19,16,34,14.93,'huang','公馆南楼');
   if(wing)add(wing);
  }
 }
 const garden=add(villaGround(net,parcel));
 const gate=place(net,garden,garden.gate,'霞飞路','淮海中路1843号 宋庆龄故居 宋慶齡故居 鲍尔住宅 霞飞路1803号 霞飛路一八〇三號',
  '一九二〇年建成的花园住宅，主楼有红瓦屋面与三扇老虎窗。可从围墙开口步行进入，绕到南侧草坪。');
 places.push(gate);
 const walks=gardenPins(garden,gate);
 const porch=arcade(6.026,-1.295),{x,z,e,d,sign,heading}=places[1];
 walks.push({x,z,e,d,sign,heading,name:'霞飞路',siteCenter:porch,label:'诺曼底骑楼',
  alias:'武康大楼骑楼 諾曼底騎樓 拱廊',boulevard:true,
  desc:'沿骑楼向东走，先到理发店，再到公寓门厅。可从拱券之间回到人行道。',
  stroll:{...porch,heading:pi/2+normanYaw,pitch:.021}});
 // Fill one street frontage at a time so back gardens cannot be claimed
 // by the generic shikumen pass. No shop or historic name is assigned.
 for(const e of net.edges){
  const f=e.name==='福开森路';
  const row=e.name==='霞飞路'&&e.x< -4870&&e.x> -6160;
  const cross=['居尔典路','白赛仲路','巨泼来斯路','爱棠路','劳利育路','雷上达路','姚主教路','高逖爱路','汶林路','麦尼尼路'].includes(e.name)
   &&e.x> -6370&&e.x< -5260&&e.z>1100&&e.z<2570;
  if(!f&&!row&&!cross||e.len<29)continue;
  const count=Math.ceil(e.len/(row?28:37)),step=e.len/count;
  for(let j=0;j<count;j++)for(const s of [-1,1]){
   const seed=Math.abs(Math.round(e.x*39+e.z*73+97*s+j*11));
   for(const scale of [1,.84,.67]){
    const w=Math.min(28,step-2.214)*scale,d=(row?14:17)*scale;
    const margin=row?3.333:4.12+seed%5;
    const p=pose(e,step*(j+.5),s,e.w/2+margin+d/2);
    const a=parcel(p.x,p.z,Math.atan2(-s*e.v,s*e.u),w,d,{seed,key:row&&seed%5?'stores':'cottage',margin,road:e.name,
     h:seed%3===1?12:9,ferguson:true,reserved:true});
    if(!clear(a)||!dry(a))continue;
    const garden=world(a,0,(margin-2.83)/2);
    const estate=parcel(garden.x,garden.z,a.angle,w+.35,d+margin-2.83,{reserved:true});
    if(!available(estate))continue;
    add(a);break;
   }
  }
 }
 return {places,lots,walks};
}
