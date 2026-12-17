import {eastDoors} from './east-stops.js';
import {companyDoors} from './arcades.js';
import {pose,project} from './network.js';
import {lakeVisit} from './market-plan.js';
import {envelope} from './places.js';
import {stationDoor} from './rail-plan.js';

// Frontage offsets in the local coordinates of era-landmarks.js. The cinema's
// lobby is beside its illuminated tower, the store is on a rounded corner.
export const programs=[
 {id:'daxin',label:'大新公司',alias:'大新游乐场 漫画展 全国漫画展 四楼漫画展 自动扶梯 大新舞厅 屋顶花园 The Sun Co',event:'百货 · 漫画展 · 屋顶花园',road:'南京路',offset:0,recess:.75,mark:'商',title:'大新公司 · 底层营业厅',
  desc:'从南京路入内，乘扶梯到二、三楼。商场客梯通地室至四楼漫画展，游乐场专梯通舞厅、戏台与屋顶花园。'},
 {id:'grand',label:'大光明大戏院',event:'黑白电影',road:'静安寺路',offset:4.32,recess:1.52,mark:'影',title:'大光明 · 放映厅',
  desc:'静安寺路上的大光明。先在售票窗领票，沿中央过道入场，观看原创黑白短片《申城一日》。'},
 {id:'cathay',label:'华懋饭店',event:'爵士舞会',road:'黄浦滩路',offset:0,recess:0,mark:'舞',title:'华懋饭店 · 八楼舞厅',
  desc:'黄浦滩路一侧的大门通往八楼舞厅。乐队在台上演奏，可到舞池共舞，也可到台前点曲。'},
 {id:'postal',label:'上海邮政总局',event:'寄一封家书',road:'北苏州路',offset:13.41,recess:2,mark:'邮',title:'邮政总局 · 二楼营业大厅',
  desc:'从北苏州路上楼。先在写信台写好家书，去柜台称重贴票，再投进本埠邮筒。可前往步高里收信。左侧写信台有一张苏州河风景片。'},
 {id:'greatworld',label:'大世界游乐场',event:'哈哈镜与杂技',road:'爱多亚路',offset:39,recess:1.8,mark:'艺',title:'大世界 · 中央场',
  desc:'从爱多亚路入场，在哈哈镜里找找自己，去小吃摊尝一笼点心，再到露天舞台前看抛球杂技。'},
 {id:'bourgogne',label:'步高里',event:'石库门人家',road:'亚尔培路',offset:0,recess:1.42,mark:'家',title:'步高里 · 石库门人家',
  desc:'从亚尔培路穿过牌楼，沿总弄走到挂红灯的门前。进天井，去客堂听留声机，灶披间里正烧着水。'},
 {id:'aurore',label:'震旦博物院',event:'博物陈列',road:'吕班路',offset:10.4,recess:1.5,mark:'博',title:'震旦博物院 · 陈列室',
  desc:'吕班路上的震旦大学。走进标本陈列室，近看水鸟的羽翼、鹿角的分枝与瓷器的釉色。'},
 {id:'cable',label:'大北电报局',event:'发一份家电',road:'爱多亚路',offset:0,recess:1.7,mark:'电',title:'大北电报局 · 营业厅',
  desc:'1922 年从外滩迁来。填报、查码、交发一份报平安的电报。厅内格局与操作流程为游戏推绘。'},
 {id:'palace',label:'汇中饭店',event:'转门与老客梯',road:'黄浦滩路',offset:0,recess:0,mark:'汇',title:'汇中饭店 · 门厅',
  desc:'黄浦滩路十九号。进转门看钥匙格，听乐台，沿红木楼梯上楼，或搭客梯到临江客房。室内布局及住店手续为推绘。'}
];

export function openDoors(net,plots){
 return programs.map(info=>{
  const site=plots.monuments.find(a=>a.id===info.id);
  const q=site||plots.scenic.find(a=>a.id===info.id);
  // Use the same two independent scale factors as the district mesh.
  const [w,depth]=site?envelope[q.id]:[q.w,q.d];
  const a=info.offset*q.w/w,b=q.d*(.5-info.recess/depth);
  const x=q.x+a*q.a-b*q.b,z=q.z+a*q.b+b*q.a;
  const hit=net.nearest(x,z,info.road),{e,d}=hit;
  const sign=Math.sign((x-hit.x)*e.v-(z-hit.z)*e.u);
  const bay=pose(e,d,sign,e.w/2-1.95);
  const distance=site&&!site.alley?2.18:1.22;
  const door={x:x-q.b*distance,z:z+q.a*distance,heading:q.angle+Math.PI};
  const reach=hit.dist-e.w/2;
  // Leave room for the trailing camera between the pedestrian and the
  // shopfront. Stay on the pavement and within range of the entrance.
  const exitDistance=Math.min(4.42,reach-.8);
  const exit={x:x-q.b*exitDistance,z:z+q.a*exitDistance,heading:q.angle};
  // A real forecourt from the kerb to the entrance, foot traffic only.
  const curb=pose(e,d,sign,e.w/2);
  const length=Math.hypot(x-curb.x,z-curb.z);
  let lane;
  if(site?.alley){
   // The second house on the south side of the main lane. Allow
   // pedestrians to turn off the lane into its recessed porch.
   const start={x:x+q.b*8.29,z:z-q.a*8.29};
   net.forecourts.push({...start,u:-q.a,v:-q.b,len:4.3,width:1.26});
   lane={x:start.x-q.a*3.53,z:start.z-q.b*3.53,heading:q.angle+Math.PI/2};
  }
  if(!site?.alley)net.forecourts.push({x:curb.x,z:curb.z,u:(x-curb.x)/length,v:(z-curb.z)/length,
    len:length-(site?1.53:.48),width:site?1.56:4.1});
  return {...info,...bay,site,siteCenter:q.bundHotel?q:undefined,lane,e,d,sign,name:e.name,door,exit,reach,angle:q.angle,front:{x,z}};
 }).concat(lakeVisit(net),plots.civic.filter(v=>v.id),plots.aero.east,plots.tracks.stops.filter(o=>o.id),plots.sicca.filter(o=>o.id),plots.lung.sites.filter(o=>o.id),plots.corners.filter(o=>o.id),companyDoors(net,plots),eastDoors(net,plots),plots.creek.places.filter(o=>o.id),plots.hk.sites.filter(o=>o.id),plots.quay.places.filter(o=>o.id),plots.westEnd.places.filter(o=>o.id),plots.ferguson.places.filter(o=>o.id),plots.koukaza.places.filter(o=>o.id),plots.wen.places.filter(o=>o.id),plots.mercier.places.filter(o=>o.id),plots.works.places.filter(o=>o.id),plots.trinity.places.filter(o=>o.id),plots.foochow.places.filter(o=>o.id),plots.pootung.places.filter(o=>o.id),plots.ward.places.filter(o=>o.id),plots.huxi.places.filter(o=>o.id),plots.jess.places.filter(o=>o.id),plots.museum.places.filter(o=>o.id),plots.baxian.places.filter(o=>o.id),plots.joffre.places.filter(o=>o.id),plots.weihai.places.filter(o=>o.id),plots.futan.places.filter(o=>o.id));
}
export function atPorch(v,p,walking=false){
 return !!v.lane&&(p.foot||walking)&&Math.hypot(v.lane.x-p.x,v.lane.z-p.z)<4.25;
}
export function nearDoor(venues,p,walking=false){
 for(const v of venues){
  if(v.railway){
   if(stationDoor(v,p))return v;
   continue;
  }
  if(v.wen||v.mercier||v.works||v.kiangse||v.foochow||v.pootung||v.wayside||v.huxi||v.jess||v.exhibition||v.futan||v.weihai||v.joffre||v.baxian||v.museum){
   if((p.foot||walking)&&Math.hypot(p.x-v.door.x,p.z-v.door.z)<3.462)return v;
   continue;
  }
  if(v.onBridge){
   if((p.foot||walking)&&Math.hypot(p.x-v.door.x,p.z-v.door.z)<2.72)return v;
   continue;
  }
  const dx=p.x-v.front.x,dz=p.z-v.front.z;
  const side=dx*Math.cos(v.angle)-dz*Math.sin(v.angle),out=dx*Math.sin(v.angle)+dz*Math.cos(v.angle);
  if(atPorch(v,p,walking))return v;
  if(Math.abs(side)<(p.foot?4.6:10)&&out>-.25&&out<(p.foot?4.8:v.reach+4.8))return v;
 }
}

// Distances to both ends of every approach are computed once per destination.
// Choosing the cheaper endpoint again on every street also handles missed turns.
export function directions(target){
 const back=new Map(),queue=[];
 function offer(node,d,next){
  if((back.get(node)?.d??Infinity)<=d)return;
  const entry={node,d,next};back.set(node,entry);
  let lo=0,hi=queue.length;
  while(lo<hi){const i=(lo+hi)>>1;if(queue[i].d>d)lo=i+1;else hi=i;}
  queue.splice(lo,0,entry);
 }
 offer(target.e.a,target.d,null);offer(target.e.b,target.e.len-target.d,null);
 while(queue.length){
  const item=queue.pop();
  if(item!==back.get(item.node))continue;
  for(const {e,sign} of item.node.arms)if(!e.canal?.lightOnly&&(!e.circle||sign<0))offer(sign===1?e.b:e.a,item.d+e.len,item);
 }
 return p=>{
  const {e}=p,points=[p];
  if(e===target.e)return {points:[p,target],distance:Math.abs(target.d-p.d)};
  const a=back.get(e.a),b=back.get(e.b);
  if(!a&&!b)return null;
  const da=e.circle?Infinity:p.d+(a?.d??Infinity),db=e.len-p.d+(b?.d??Infinity);
  for(let n=da<db?a:b;n;n=n.next)points.push(n.node);
  points.push(project(target.e,target.x,target.z),target);
  return {points,distance:Math.min(da,db)};
 };
}

// Keep the two driving graphs physically disconnected. If direct guidance
// fails, route only as far as a landing and name the passenger transfer.
export function passageGuide(net,target){
 const direct=directions(target);
 let transfers;
 return start=>{
  const route=direct(start);
  const local=start.ferry&&target.ferry&&target.ferry!==start.ferry&&target.ferry.index===start.ferry.index;
  if(route&&!local)return route;
  if(!transfers){
   transfers=[];
   for(const line of net.ferries.lines){
    const exits=line.stops.map(q=>direct(q.destination));
    for(const q of line.stops){
     // The same shore can have several piers. Build the road tree once
     // per access point, then compare all valid disembarkation stops.
     const options=[];
     for(const to of line.stops){
      const farther=exits[to.side];
      if(q===to||!farther)continue;
      const distance=Math.abs(line.distances[q.side]-line.distances[to.side]);
      options.push({to,farther,cost:distance+farther.distance});
     }
     if(options.length)transfers.push({line,q,options});
    }
   }
  }
  let best;
  for(const transfer of transfers){
   const {line,q,options}=transfer;
   if(local&&q!==start.ferry)continue;
   transfer.approach??=directions(q.destination);
   const leg=transfer.approach(start);
   if(!leg)continue;
   for(const {to,farther,cost} of options){
    if(local&&to!==target.ferry)continue;
    const total=leg.distance+cost;
    if(!best||best.total>total)best={...leg,total,line,change:q,to,farther};
   }
  }
  return best??route;
 };
}
