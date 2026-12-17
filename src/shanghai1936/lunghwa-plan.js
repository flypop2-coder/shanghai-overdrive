// Lung-hwa: 1936 survey sheets (see tools/lunghwa_1936.py). The old
// town, station yards and airport all share the street coordinate frame.
import {local} from './zikawei-plan.js';
const axis=.424,pi=Math.PI;
export const frame=(x,z,angle=0)=>({x,z,angle,a:Math.cos(angle),b:-Math.sin(angle)});
export const temple=frame(-4612,5575,axis),airstrip=frame(-3810,6205,.235);
export const bank=frame(-3930,5166,pi+.139);
export const ground=frame(-3744,5596);
export const across=(q,x,z)=>({u:(x-q.x)*q.a+(z-q.z)*q.b,v:(z-q.z)*q.a-(x-q.x)*q.b});
export const inLung=(x,z)=>x> -5925&&x< -3290&&z>4438&&z<7300;
export const oldLungPin=(x,z,label)=>inLung(x,z)&&['新龍華站','機場'].includes(label);
export function keepField(x,z){
 if(!inLung(x,z))return false;
 return x> -4400&&z>5160||x< -5200&&z>6580||
  x> -4880&&x< -4370&&z>5210&&z<5830||
  z>5960&&z<6380&&Math.abs(x+5014)<159;
}
// Measured alongside the contemporary aerial views, not present-day plots.
// A building is [kind,u,v,width,depth,height] inside a local site.
export const halls=[
 ['gate',0,-57,24,12,10.75],['kings',0,-85,28,14,11.41],
 ['buddha',0,-118,35,20,17.8],['saints',0,-154,31,16,13.47],
 ['sutras',0,-187,36,17,15.1],
 ...[-1,1].flatMap(s=>[
  [s>0?'bell':'drum',s*28,-72,14.5,14.5,15.75],
  ['cloister',s*42,-124,9,140,6.06],
  ['cloister',s*28,-123,12,45,8.4],['cloister',s*27,-174,11,37,8.22],
  ['screen',s*26,-53,27.54,.54,3.12]
 ])
];
export const booths=[-76,-69,-62,-55,-48,-41,-34,-27,-20,22,29,36,43,50,57,64];
export const townHouses=[-81,-67,-53,-39,-25,-11,3,17,31];
export const runwayLength=1200;
export const halts={
 longStation:frame(-4321,5766,1.246),newStation:frame(-5644,6995,-2.433)
};
export const stations=[
 ['longStation','龙华站','龙华站前路',36,10,7.8,'龍華站 老龙华站 老龙华火车站 沪杭甬铁路',
 '由老南站沿沪杭甬铁路出城，过龙华港铁桥后到达龙华站。此处与新龙华站是两处车站。'],
 ['newStation','新龙华站','新龙华站通道',44,13,8.9,'新龍華站 龙华新站 新龙华火车站 沪杭铁路',
 '北站六十一次客车经上海西站、徐家汇到此。站位按旧图和线路校准，站房与货棚为推绘。']
];
export const yard=frame(-3832,5470,pi+.379);
export const schoolGarden=frame(-5014,6164,.642);
export function lungSites(net,parcel,slots,barriers,clear,dry){
 const properties=[],sites=[];
 const roadBarrier=(p,w,d)=>barriers.add(parcel(p.x,p.z,p.angle,w,d,{}),p.x,p.z,p.x,p.z,Math.hypot(w,d)/2+18);
 function lot(anchor,[key,u,v,w,d,h],region,skipWater=false){
  const {x,z}=local(anchor,u,v),q=parcel(x,z,anchor.angle,w,d,{lung:key,h,reserved:true,region});
  if(!clear(q)||!skipWater&&!dry(q))throw Error('龙华地块冲突 '+key+' '+Math.round(x)+','+Math.round(z));
  properties.push(q);slots.add(q,x,z,x,z,Math.hypot(w,d)/2+15);
  return q;
 }
 function add(kind,label,road,q,alias,desc,aim=local(q,0,q.d/2),from=aim){
  const hit=net.nearest(from.x,from.z,road);
  const dx=aim.x-hit.x,dz=aim.z-hit.z,l=Math.hypot(dx,dz);
  const sign=Math.sign(dx*hit.e.v-dz*hit.e.u)||1,where=net.place(hit,sign);
  const width=kind==='airhaven'?4:2.52;
  const walk={x:hit.x,z:hit.z,u:dx/l,v:dz/l,len:l-.43,width};
  const o={...where,lung:kind,siteCenter:q,label,road,name:road,desc,alias,facade:aim,walk};
  if(kind!=='pagoda'&&kind!=='fair'&&kind!=='monastery'&&kind!=='airstrip'&&kind!=='hangar'){
   const b=parcel((hit.x+aim.x)/2,(hit.z+aim.z)/2,Math.atan2(-dz,dx),l+1,width*2+3,{});
   barriers.add(b,hit.x,hit.z,aim.x,aim.z,14);
   net.forecourts.push(walk);
  }
  sites.push(o);return o;
 }
 for(const row of halls)lot(temple,row,'temple');
 const tower=lot(temple,['pagoda',0,0,16,16,41],'temple');
 add('pagoda','龙华塔','龙华镇路',tower,'龍華塔 龙华宝塔 龙华古塔 Lung-hwa Pagoda 龙华镇',
  '龙华老街旁的八角七层塔。各层塔门错开，木栏平座之上是挑檐，檐角悬铃。穿过塔旁牌楼，可步行往寺前桥。',temple,local(temple,-35,31));
 const monastery={...frame(-4664,5460,axis),w:104,d:151};
 const court=add('monastery','龙华寺','龙华镇路',monastery,'龍華寺 龍華古剎 寺前桥 大雄宝殿 龙华古刹 钟鼓楼',
  '可由寺前桥穿过山门，过钟鼓楼、天王殿，步入大雄宝殿，在院内看台基、回廊和香炉。屋宇顺序与陈设参照旧影推绘。',local(temple,0,-50),local(temple,15,31));
 court.stroll={...local(temple,0,-25.2),heading:axis+pi};
 const stalls={...frame(-4663,5613,axis),w:67,d:13};
 const fair=add('fair','龙华庙会','龙华镇路',stalls,'龙华老街 龙华镇路 龙华镇 龙华庙市 桃花 游春',
  '这里表现农历三月的庙市。塔前设茶棚、糕点摊、花木摊，旧街南侧仍有店屋。摊名与具体位置为游戏设计。',local(temple,-49,13));
 fair.stroll={...local(temple,-55,23),heading:axis+pi/2};
 for(const u of townHouses)lot(temple,['shop',u,46,13.73,13.26,9.68],'temple');
 for(const u of booths)lot(temple,['stall',u,14,5.94,4.4,3.9],'temple');
 for(const [key,label,road,w,d,h,alias,desc] of stations){
  const anchor=halts[key],q=lot(anchor,['depot',0,0,w,d,h],key);
  add(key,label,road,q,alias,desc,local(q,0,d/2),key==='longStation'?{x:-4276,z:5730}:undefined);
  roadBarrier({...local(q,0,-17),angle:q.angle},150,31);
 }
 const main=lot(yard,['airhaven',0,0,41,16,8.8],'field');
 const entry=add('airhaven','龙华机场','龙华机场通道',main,'龙华航空站 龙华水陆航空站 龍華機場 機場 中国航空公司 欧亚航空公司 候机室 航空港 龙华飞行港 Lungwha Lunghwa Airport',
  '一九三六年，水上飞机和陆上客机在龙华起降。走入候机室，可查看航线、办乘机手续、过秤行李和登上客机。');
 Object.assign(entry,{id:'airhaven',site:main,front:entry.facade,angle:yard.angle,reach:entry.walk.len-entry.e.w/2,
  door:{...local(main,0,9.52),heading:yard.angle+pi},exit:{...local(main,0,12),heading:yard.angle},title:'龙华水陆航空站 · 候机室',event:'候机与登机',mark:'航'});
 const hangar=lot(ground,['hangar',0,0,91,43,14],'field');
 const shed=add('hangar','龙华机库','飞行港通道',hangar,'修理厂 机库 停机坪 飞机库 DC-2',
  '从停机坪看向江边的修理机库和库前的双发客机。机型、舱窗、起落架与桁架参照当年照片推绘。');
 shed.stroll={...local(ground,33,65),heading:pi+.42};
 const runway={...airstrip,w:72,d:runwayLength};
 const flying=add('airstrip','龙华飞行场','龙华机场通道',runway,'龙华跑道 草地跑道 龙华机场跑道 龙华大操场',
  '一九三六年陆地跑道已长约一千二百米。从西侧草地可见风向袋和两端标志。跑道轴线及地面材质为推绘。',local(airstrip,-40,-542),{x:-4038,z:5654});
 flying.stroll={...local(airstrip,-22,-586),heading:airstrip.angle+.542};
 const landing=add('float','龙华水上机场','龙华港东岸',{...bank,w:38,d:25},'中航水上飞机 水陆两用飞机 龙华浮码头 水上航空站 龙华港',
  '沿龙华港可见木浮码头、缆桩和停泊的水陆两用客机。浮桥从南岸伸向水面。',local(bank,0,-4));
 landing.stroll={...local(bank,-1.16,7),heading:bank.angle+.144};
 const gardens=lot(schoolGarden,['garden',0,0,48,23,9.75],'garden');
 add('garden','惠家花园','天钥桥南段',gardens,'惠家花園 潘河浜','旧地名录在潘河浜旁标出惠家花园。园内的宅楼、院墙、花木与水榭为推绘。');
 return {sites,properties};
}

// Temple floor, bridges and through portals are shared by feet, camera
// collision and aerial landing. Keep the springing of the roof overhead.
export const openHall=k=>k==='gate'||k==='kings'||k==='buddha'||k==='saints'||k==='hangar';
export const towerLevels=[.4,6.31,11.04,15.65,20.16,24.51,28.69,33.72];
export function templeFloor(u,v){
 if(v> -23)return .018;
 if(v> -45)return .018+.53*Math.sin(pi*(-23-v)/22);
 if(v>=-50)return .018+.12*Math.min(5,Math.floor((-45-v)*1.24));
 if(Math.abs(u)<18&&v<-103&&v> -133)return .618+.162*Math.min(5,Math.floor(Math.min(-v-103,133+v)*1.28));
 return .618;
}
export function depotLevel(q,u,v){
 const old=q===halts.longStation,edge=(old?30.63:28)-2.54,end=(old?5:6.5)+4.58;
 if(v>=-edge&&v<end&&Math.abs(u)<21)return .04+.15*Math.min(4,Math.floor((end-v)/.916));
 return v>=-edge&&v<=-edge+5.36&&Math.abs(u)<65?.64:null;
}
function clears(k,u,v,r){
 const a=Math.abs(u);
 if(k==='hangar')return (a<41-r&&v> -19+r)&&!(a<2.2+r&&v>18-r);
 if(k==='buddha')return a<15.9-r&&v>-8+r&&!(a<10+r&&v<.9+r)&&
  (Math.abs(v)<6.41-r||a<2.16-r||Math.abs(a-12.62)<1.5-r);
 if(k==='saints')return a<3-r&&v>1+r;
 return a<2.46-r;
}
export function lungHeight(q,u,v,y,pad=0){
 const k=q.lung;
 if(k==='pagoda'){
  const radius=Math.hypot(u,v);
  if(radius>8+pad)return 0;
  if(radius<.63+pad)return 41;
  for(let i=6;i>=0;i--)if(radius<7.81-.399*i+pad)return towerLevels[i+1];
  return 0;
 }
 if(openHall(k)&&clears(k,u,v,pad)&&y<q.h*.55)return 0;
 if(k==='stall'||k==='screen')return q.h;
 return q.h-Math.min(1,Math.abs(2*v/q.d))*Math.min(q.h*.31,4.15);
}
function templeLabel(u,v){
 if(v> -23)return v>8&&Math.abs(u)>18?'龙华庙会':'龙华塔前';
 if(v> -45)return '寺前桥';
 if(v> -63)return '龙华寺 · 山门';
 if(v> -78)return '钟鼓楼前';
 if(v> -92)return '天王殿';
 if(v> -132)return '大雄宝殿';
 return v> -169?'三圣殿':'藏经楼';
}
export function makeLungGround(net,plots){
 const {slots}=plots;
 function surface(x,z){
  if(!inLung(x,z))return null;
  if(x> -4800&&x< -4400&&z>5320&&z<5690){
   const {u,v}=across(temple,x,z),a=Math.abs(u);
   if(v< -23&&v> -45){
    if(a<=3.61)return {floor:templeFloor(u,v),room:3.61-a,label:'寺前桥'};
   }else if(v<=-45&&v>=-201&&a<46.3||v>=-23&&v<30&&u>=-88&&u<=74){
    if(net.wet(x,z))return null;
    const width=v<=-45?46.3:Math.min(u+88,74-u)+a;
    let room=Math.min(v+201,width-a);
    if(v>-23&&v< -20&&a>3.5)room=Math.min(room,v+23);
    if(v<=-45&&v>=-49&&a>3.46)room=Math.min(room,-45-v);
    // Side gates, wellheads and stone censers.
    for(const i of [-1,1]){
     room=Math.min(room,Math.hypot(u-11-i*4.2,v-11)-.48,Math.hypot(u-11-i*8.1,v-10.8)-1.07);
    }
    if(v< -80)room=Math.min(room,Math.hypot(u,v+99)-1.16);
    return {floor:templeFloor(u,v),room,label:templeLabel(u,v)};
   }
  }
  if(Math.abs(x-schoolGarden.x)<62&&Math.abs(z-schoolGarden.z)<62){
   const {u,v}=across(schoolGarden,x,z);
   const room=Math.max(Math.min(35.7-Math.abs(u),v+17.5,18.6-v),
    Math.min(u-18.6,26.1-u,v+24.7,-v-14));
   if(room>=0){
    const wall=Math.hypot(Math.max(0,2.6-Math.abs(u)),v-18.6)-.16;
    const hedge=Math.hypot(Math.max(0,3.5-Math.abs(u),Math.abs(u)-22),v-15)-.884;
    return {floor:.019,label:'惠家花园',room:Math.min(room===18.6-v?2:room,hedge,wall)};
   }
  }
  if(x> -4010&&x< -3840&&z>=5110&&z<5215){
   const {u,v}=across(bank,x,z);
   const room=Math.max(Math.min(v+12,15-v,1.94-Math.abs(u)),Math.min(21-v,v-13,18-Math.abs(u)));
   if(room>=0)return {room,floor:.14,label:'水上飞机码头'};
  }
  if(x>-4300&&x< -3440&&z>5320&&z<6850){
   const {u,v}=across(airstrip,x,z);
   if((Math.abs(u)<83&&Math.abs(v)<620||x> -3970&&x< -3660&&z>5380&&z<5752)&&!net.wet(x,z))
    return {room:1.3,floor:.012,label:Math.abs(u)<83&&Math.abs(v)<620?'龙华飞行场':z<5540?'龙华航空站':'龙华机库'};
  }
  for(const p of Object.values(halts)){
   if(Math.abs(x-p.x)>96||Math.abs(z-p.z)>96)continue;
   const {u,v}=across(p,x,z);
   const floor=depotLevel(p,u,v);
   if(floor!==null)return {room:.9,floor,label:p===halts.longStation?'龙华站':'新龙华站'};
   if(v> -20&&v<43&&Math.abs(u)<24&&!net.wet(x,z))return {room:1,floor:0};
  }
  return null;
 }
 function clearance(x,z,best){
  if(!inLung(x,z))return best;
  const bed=surface(x,z);
  if(bed)best=Math.max(best,bed.room);
  if(best<0)return best;
  if(bed&&bed.room<.21)return bed.room;
  for(const q of slots.at(x,z)){
   if(!q.lung&&!bed)continue;
   const {u,v}=across(q,x,z);
   const dist=Math.max(Math.abs(u)-q.w*.5,Math.abs(v)-q.d*.5);
   if(dist>.28||openHall(q.lung)&&clears(q.lung,u,v,.23))continue;
   best=Math.min(best,q.lung==='pagoda'?Math.hypot(u,v)-5.5:dist);
  }
  return best;
 }
 return {surface,clearance};
}
