import {hall} from './hall.js';
import {pastryShop,shops} from './shop-plan.js';
import {pose} from './network.js';
import {row,chekiang,galleries} from './arcade-survey.js';
import {world} from './nanking-plan.js';

// Full-width shop fronts and their kerbs. Both bridge landings use the
// same Chekiang frame as the street mesh and the indoor walking surface.
const stops=[
 ['wingon','永安公司','四楼过街天桥','南京路',chekiang,-36.4,8.51,Math.PI,'从老永安四楼，经有顶的天桥横过浙江路。门窗和陈列按史料推绘。','老永安 大东旅馆 倚云阁 天桥 浙江路天桥'],
 ['newwing','永安新厦','七重天与连桥','浙江路',chekiang,9.327,66.41,-Math.PI/2,'浙江、湖北、九江三路间的三角形新厦。从四楼的连桥可往七重天。','新永安 新永安大楼 七重天 永安新廈'],
 ['sincere','先施公司','摩星塔与屋顶花园','南京路',row,352.87,-11.73,0,'沿街骑楼上方是挑出的铸铁阳台。东南角自鸣钟上有三层透空的摩星塔。','先施乐园 摩星塔 东亚旅馆 东亚饭店'],
 ['sunsun','新新公司','玻璃电台','南京路',row,234.81,-11.74,0,'从六楼游乐场进入玻璃电台旁的听众席，可隔着玻璃观看播音演示。','新新百货 玻璃电台 新新电台 新都饭店 新新旅馆 玻璃播音室'],
 ['shendc','沈大成','糕团与堂食','南京路',pastryShop,0,pastryShop.d/2,0,'南京路浙江路口的点心铺。左手开锅，右手糕团柜，往里是客座。店内按民国点心铺记述推绘。','沈大成点心店 沈大成糕团店 日升楼 糕团 馄饨 汤团']
];
export function companyDoors(net,plots){
 return stops.map(([id,label,event,road,q,u,v,yaw,desc,alias])=>{
  const front=world(q,u,v),hit=net.nearest(front.x,front.z,road),{e,d}=hit;
  const sign=Math.sign((front.x-hit.x)*e.v-(front.z-hit.z)*e.u);
  const angle=q.angle+yaw,reach=hit.dist-e.w/2;
  const door={...pose(e,d,sign,e.w/2+Math.min(2.75,reach-1.19)),heading:angle+Math.PI};
  const exit={...pose(e,d,sign,e.w/2+1.54),heading:angle+(id==='newwing'?1.37:-1.41)};
  return {id,label,road,name:road,desc,alias,event,title:label+' · '+event,mark:label[0],
   front,facade:front,angle,reach,door,exit,retail:true,e,d,sign,...pose(e,d,sign,e.w/2-2.15),
   siteCenter:id==='shendc'?pastryShop:plots.scenic.find(a=>a.id===id)};
 });
}
// Approach along the tram line rather than placing a car across the rails.
export function boulevardStops(net){
 return [
  ['南京路百货街','南京路',135,3,302,-6,.197,'过劳合路，沿电车轨向东，左手是新新、先施，右手是永安。','百货街 四大公司 南京路中段'],
  ['浙江路天桥北望','浙江路',403,98,393,0,.173,'从九江路一侧向北看两座连桥，左手老永安，右手新厦。','浙江路过街桥 连桥'],
  ['南京路浙江路口','南京路',480,4,345,-4,.192,'从福建路方向沿南京路西行，过龙泉园，可见永安和先施的角塔。','浙江路口 百货公司街']
 ].map(([label,name,u,v,a,b,tilt,desc,alias])=>{
  const src=world(row,u,v),facade=world(row,a,b),hit=net.nearest(src.x,src.z,name);
  const sign=Math.sign((facade.x-src.x)*hit.e.u+(facade.z-src.z)*hit.e.v);
  return {label,name,facade,boulevard:true,tilt,desc,alias,...net.place(hit,sign)};
 });
}
export function namedShops(net){
 return ['taichang','louz'].map(key=>{
  const siteCenter=shops.find(q=>q.key===key),wood=key==='taichang';
  const facade=wood?siteCenter.front:world(row,196.46,-49.03),name=wood?'南京路':'贵州路';
  const hit=net.nearest(facade.x,facade.z,name);
  const sign=Math.sign((facade.x-hit.x)*hit.e.v-(facade.z-hit.z)*hit.e.u);
  return {siteCenter,retail:true,facade,name,...net.place(hit,sign),
   label:wood?'泰昌木器公司':'老闸巡捕房',alias:wood?'泰昌木器 泰昌洋货 南京路740号':'老闸捕房 老閘捕房 贵州路101号',
   desc:wood?'南京路七四〇号，四层洋楼。沿街摆放六只陈列橱，橱内家具为推绘。':'南京路旧门于三十年代初砌封，由贵州路一侧进出。院内为三层红砖楼与弧形楼梯间。'};
 });
}
export function commercialDistrict(net,plots){
 const q=plots.scenic.find(a=>a.id==='park'),front=world(q,0,q.d/2);
 const {e,d,x,z}=net.nearest(front.x,front.z,'静安寺路');
 const sign=Math.sign((front.x-x)*e.v-(front.z-z)*e.u);
 const park={label:'国际饭店',desc:'静安寺路上深色面砖的高楼，临街可望见跑马厅。',e,sign,d,facade:front,name:e.name,...pose(e,d,sign,e.w/2-2.1)};
 return {spans:galleries,stops:[...companyDoors(net,plots),park]};
}
export function skywalks(scene,spans,night){
 for(const a of spans){
  const h=hall(),{box:b,rod}=h,w=a.len;
  const dark=0x453933,lime=0xc5ac8d,brown=0x89654a;
  const n=6,dx=w/n,D=a.width/2;
  b(w/2,(a.deck+a.base)*.5,0,w,a.deck-a.base,a.width,brown);
  const count=a.index===0?2:1,H=(a.top-a.deck)/count;
  for(let j=0;j<count;j++){
   const floor=a.deck+H*j;
   b(w/2,floor+H*.5,0,w,H,a.width-.558,lime);
   for(const y of [.193,H-.349,H-.104])b(w/2,floor+y,0,w,.187,a.width,y<1?brown:dark);
   for(let i=0;i<n;i++){
    const x=dx*(i+.5);
    for(const k of [-1,1]){
     b(x,floor+H*.59,k*(D-.235),dx-.531,1.685,.116,night?(i%4===0?0x86684b:0xf4c481):0x3c4d4a,night?'glow':'mirror');
     b(x,floor+H*.64,k*(D-.142),dx,.072,.138,brown);
     for(const s of [-1,1])b(x+s*dx*.14,floor+H*.59,k*(D-.15),.082,1.69,.156,brown);
     b(i*dx,floor+H*.5,k*(D-.184),.36,H,.331,stoneColour);
     b(i*dx,floor+.568,k*(D-.177),.526,.61,.389,brown);
     rod([i*dx,floor+.169,k*(D-.138)],[i*dx+.457,floor+.61,k*(D-.258)],.054,brown);
    }
    b(x,floor-.798,0,.18,.112,a.width-.258,dark);
   }
  }
  h.root.position.set(a.x,0,a.z);h.root.rotation.y=Math.atan2(-a.v,a.u);
  h.root.name='浙江路 · 永安四楼连桥';h.finish();scene.add(h.root);
 }
}
const stoneColour=0xd5c3a2;
