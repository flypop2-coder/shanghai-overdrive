import {associationStreets,courtRoom} from './aero-plan.js';
import {connectInlet} from './fudan-plan.js';
import {gardenRoads} from './weihai-plan.js';
import {boulevards} from './baxian-plan.js';
import {bridgeWalk} from './jessfield-plan.js';
import {parkWater} from './jessfield-green.js';
import {huxiRoads,circle,tower} from './huxi-plan.js';
import {waysideRoads} from './wayside-plan.js';
import {pootungRoads,portWater} from './pootung-plan.js';
import {wenWater} from './wenmiao-plan.js';
import {waters as frenchWater} from './koukaza-park.js';
import {yardSupport} from './joffre-garden.js';
import {westernWater} from './west-gardens.js';
import {southStreets} from './nantao-roads.js';
import {northRoads,pool,plank,bathWalk,bathWater} from './hongkew-plan.js';
import {creekSurvey,designs as crossings} from './creek-bridges.js';
import {passageSupport} from './east-plan.js';
import {registerShoppingStreet} from './arcade-survey.js';
// All scene units are metres. X east, Z south, heading from +Z towards +X.
// Tracks, traffic, wheels, map picking and parcel clearance use the same edges.
import {insideCorner,cornerPavement} from './nanking-plan.js';
import {fieldRing,turfFoot,turfBed,nearClub} from './race-plan.js';
import {inStadium,municipalClearance} from './civic-plan.js';
import {upperSupport} from './peking-pier.js';
import {ferryPlan,pierAt} from './ferry-plan.js';
import {nearMarket,precinct,marketSupport,westGarden,innerGarden,onPond} from './market-plan.js';
import {gardenObstacle} from './garden-plan.js';
import {bridgeSurvey,footway} from './garden-bridge.js';
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Period meshes point along +Z, the modern solver measures right turns from -Z.
// The same conversion works in either direction.
export const headingOf=a=>wrap(Math.PI-a);
export const random=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
export const key=(x,z)=>x*65536+z;
export const stops=[
 ['外滩','黄浦滩路',-1023,-1575, -1,'沙逊大厦的绿铜屋顶下是华懋饭店。对岸仍是栈房和码头。'],
 ['南京路','南京路',-1990,-1315,-1,'电车穿过百货公司街区。先施、永安、新新和大新在这一年已经相继开业。'],
 ['江海关','黄浦滩路',-936,-1213,-1,'沿江向北经过汇丰银行和海关钟楼。'],
 ['外白渡桥','外白渡桥',-1022,-2089,-1,'跨过苏州河，北岸的百老汇大厦是虹口的新地标。'],
 ['跑马厅','静安寺路',-2605,-1136,-1,'跑道北面是国际饭店和大光明大戏院。'],
 ['霞飞路','霞飞路',-3975,797,1,'花园住宅、弄堂与沿街铺面交错。'],
 ['诺曼底公寓','霞飞路',-6014,2250,1,'在福开森路和霞飞路相交处看红砖公寓。'],
 ['老城厢','方浜路',-1050,-180,1,'沿着填浜筑成的街道向小东门方向走。'],
 ['十六铺','外马路',91,21,1,'沿江货栈和渡口连接南市与浦东。'],
 ['浦东渡口','烂泥渡路',566,-663,1,'由烂泥渡向东，街道渐渐过渡到厂房和田地。'],
 ['虹口','北四川路',-1450,-2361,-1,'北四川路上的有轨电车连接虹口与市中心。'],
 ['静安寺路','静安寺路',-4933,-73,-1,'沿静安寺路向西进入沪西住宅区。'],
 ['杨树浦','杨树浦路',2489,-3028,1,'沿江一带分布着纱厂、仓栈和工人住宅。'],
 ['外滩信号台','黄浦滩路',-891,-1110,1,'岸边塔楼以桅杆和报时球向过往船只传递信号。'],
 ['城隍庙','方浜路',-724,-242,1,'由庙前入内，沿正中穿过牌坊与戏台便是大殿。绕到西北侧可往莲花池与九曲桥。'],
];
export const precincts=['公共租界','法租界'];
// The racecourse and the two historic Yu Garden precincts are hand traced.
// The other gardens use the projection of the parcels and city chart.
const infield=fieldRing;
const yuyuan=westGarden;
export function contains(p,x,z){
 let on=false;
 for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
  if((p[i+1]>z)!==(p[j+1]>z) && x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i])on=!on;
 }
 return on;
}
export function project(e,x,z){
 const d=clamp((x-e.x)*e.u+(z-e.z)*e.v,0,e.len);
 const a=e.x+e.u*d,b=e.z+e.v*d;
 return {e,d,x:a,z:b,dist:Math.hypot(x-a,z-b)};
}
export function pose(e,d,sign=1,offset=0){
 return {x:e.x+e.u*d+sign*offset*e.v,z:e.z+e.v*d-sign*offset*e.u,
   heading:Math.atan2(sign*e.u,sign*e.v)};
}
export function lane(e,slow=false){
 if(e.canal?.truss)return slow?4.692:1.63;
 if(e.canal?.lightOnly)return .808;
 return slow ? e.w/2-.95 : e.track && e.w>=13 ? Math.min(5.1,e.w/2-1.49) : Math.min(3,e.w/4);
}
export function grid(size=100){
 const index=new Map();
 function add(o,x,z,x1=x,z1=z,r=0){
  for(let i=Math.floor((Math.min(x,x1)-r)/size);i<=Math.floor((Math.max(x,x1)+r)/size);i++)
   for(let j=Math.floor((Math.min(z,z1)-r)/size);j<=Math.floor((Math.max(z,z1)+r)/size);j++){
    const id=key(i,j);
    if(!index.has(id))index.set(id,[]);
    index.get(id).push(o);
   }
 }
 const empty=[];
 function at(x,z){return index.get(key(Math.floor(x/size),Math.floor(z/size)))||empty;}
 function near(x,z,r){
  const all=new Set();
  for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)
   for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++){
    const bucket=index.get(key(i,j));
    if(bucket)for(const o of bucket)all.add(o);
   }
  return all;
 }
 return {add,at,near};
}
function stationIndex(net){
 const byEdge=new Map();
 const stations=net.plan.halts.map(([x,z,name,lines])=>{
  let hit;
  for(const e of net.streets.near(x,z,15)){
   if(!e.lines.some(l=>lines.includes(l)))continue;
   const p=project(e,x,z);
   if(!hit||p.dist<hit.dist)hit=p;
   if(p.dist>1.5)continue;
   if(!byEdge.has(e))byEdge.set(e,[]);
   byEdge.get(e).push({d:p.d,lines});
  }
  if(!hit||hit.dist>2)throw Error('电车路线未接入站点 '+name);
  return {...net.place(hit),platform:{x,z},lines,label:'电车站',name:hit.e.name,desc:lines.join('、')+' · '+name};
 });
 return {stations,byEdge};
}
export function atlas(plan){
 plan=registerShoppingStreet(plan);
 // Huangpu gazetteer: Chihli Lane became Chihli Road in 1943.
 // Preserve the input record, tram line indices and every shared node.
 const lanes={'直隶路':['直隶弄',5.02],'致远街':['五福弄',4.86]};
 const book={...plan.book};
 const roads=plan.roads.map(r=>{
  // The north tip of Museum Road meets the south approach to Chapoo
  // Bridge. The geocoder snapped its last block to a different quay node.
  if(r[0]==='博物院路'&&r[3]===-1274&&r[4]===-2094&&r.at(-1)===-2189)
   return [...r.slice(0,5),-1268,-2120,-1256,-2156,-1247,-2192];
  if(crossings[r[0]])return [r[0],crossings[r[0]].width,...r.slice(2)];
  const a=lanes[r[0]];if(!a)return r;
  const [name,w]=a;
  book[name]??=[...(plan.book[r[0]]||[]).filter(t=>t!==name),r[0]];
  return [name,w,...r.slice(2)];
 });
 // Append without shifting the original tram timetable's road ids.
 if(!roads.some(q=>q[0]==='江西路桥')){
  roads.push(['江西路桥',crossings['江西路桥'].width,0,-1534,-2103,-1540,-2111.25,-1576,-2160.75,-1582,-2169]);
  book['江西路桥']=['KIANGSE ROAD BRIDGE','自来水桥'];
 }
 // The base record is also used for repeat visits in the same tab.
 for(let i=0;i<roads.length;i++)if(roads[i]===plan.roads[i]&&['敏体尼荫路','恺自尔路'].includes(roads[i][0]))roads[i]=roads[i].slice();
 associationStreets(roads,book);
 boulevards(roads,book);
 huxiRoads(roads,book);
 gardenRoads(roads,book);
 const firstNorth=roads.length;
 northRoads(roads,book);
 pootungRoads(roads,book);
 waysideRoads(roads,book);
 // Ping An's cinema opened in February 1939. A dedicated site now
 // covers the shop arcade and the Country Club on their original lots.
 plan={...plan,water:portWater(plan.water),poi:plan.poi.filter(([x,z,name])=>
  !(name==='平安大戯院'&&x===-4361&&z===-317||name==='斜橋總會'&&x===-3350&&z===-702))};
 plan={...southStreets(plan,roads,book),water:connectInlet(plan.water.includes(pool)?plan.water:[...plan.water,pool,bathWater,...westernWater,...frenchWater,...wenWater,...parkWater])};
 const forecourts=[],gardens=grid(100),census=grid(200);
 const greens=[infield,yuyuan,innerGarden,...plan.parks.map(p=>p[1])];
 function insert(index,value,path){
  let x=Infinity,z=Infinity,X=-Infinity,Z=-Infinity;
  for(let i=0;i<path.length;i+=2){x=Math.min(x,path[i]);X=Math.max(X,path[i]);z=Math.min(z,path[i+1]);Z=Math.max(Z,path[i+1]);}
  index.add(value,x,z,X,Z);
 }
 for(const g of greens)insert(gardens,g,g);
 for(const b of plan.blocks)insert(census,b,b[2]);
 const garden=(x,z)=>gardens.at(x,z).find(g=>contains(g,x,z));
 const district=(x,z)=>census.at(x,z).find(b=>contains(b[2],x,z))?.[0]??-1;
 const service=plan.roads.map(()=>[]);
 for(const [line,roads] of Object.entries(plan.services))for(const i of roads)service[i].push(line);
 const edges=[],nodes=new Map(),streets=grid(56),hydro=grid(280);
 for(const path of plan.water)insert(hydro,path,path);
 const wet=(x,z)=>onPond(x,z)||hydro.at(x,z).some(p=>contains(p,x,z));
 function end(x,z){
  const id=key(x,z);
  if(!nodes.has(id))nodes.set(id,{x,z,arms:[]});
  return nodes.get(id);
 }
 const existing=new Set();
 for(const [idx,[name,w,track,...p]] of plan.roads.entries())for(let i=0;i<p.length-2;i+=2){
  const x=p[i],z=p[i+1],X=p[i+2],Z=p[i+3],len=Math.hypot(X-x,Z-z);
  if(len<.5)continue;
  const a=key(x,z),b=key(X,Z),id=Math.min(a,b)+':'+Math.max(a,b);
  if(existing.has(id))continue;
  existing.add(id);
  const e={x,z,X,Z,name,w,len,u:(X-x)/len,v:(Z-z)/len,track:!!track,lines:service[idx],id:edges.length,
   bridge:name.endsWith('桥')||wet((x+X)*.5,(z+Z)*.5),a:end(x,z),b:end(X,Z)};
  if(name===circle)e.circle=true;
  if(idx>=plan.firstSouth)e.southAddition=true;
  else if(idx>=firstNorth)e.northAddition=true;
  e.a.arms.push({e,sign:1});e.b.arms.push({e,sign:-1});
  edges.push(e);streets.add(e,x,z,X,Z,20);
 }
 const gardenBridge=edges.find(e=>e.name==='外白渡桥');
 const {sites:creekBridges,sample:deckAt}=creekSurvey(edges,bridgeSurvey(gardenBridge));
 function nearest(x,z,name){
  let best=null;
  for(const e of (name?edges:streets.at(x,z))){
   if(name && e.name!==name)continue;
   const p=project(e,x,z);
   if(!best||p.dist<best.dist)best=p;
  }
  if(!best&&!name){
   for(const e of edges){const p=project(e,x,z);if(!best||p.dist<best.dist)best=p;}
  }
  return best;
 }
 // Radius of the union, not the nearest centre. A broad street keeps
 // its full width when a narrower side lane enters at an acute angle.
 function support(x,z,foot=false,y=0){
  let best=foot?Math.max(inStadium(x,z),passageSupport(x,z)):-1e6;
  if(foot&&z< -5480){
   const bath=bathWalk(x,z);
   if(bath!==null)return bath;
  }
  if(foot&&plank(x,z)!==null)return 2.297-Math.abs(x+1747);
  if(foot)for(const entry of forecourts){
   const dx=x-entry.x,dz=z-entry.z,d=dx*entry.u+dz*entry.v;
   best=Math.max(best,Math.min(d+1,entry.len-d,(entry.width??4.1)-Math.abs(dx*entry.v-dz*entry.u)));
  }
  if(foot&&nearMarket(x,z)&&contains(precinct,x,z)){
   const room=marketSupport(x,z);
   if(room<.2)return room;
   best=Math.max(best,room);
  }
  if(foot){
   const g=garden(x,z);
   if(g&&g!==yuyuan&&g!==innerGarden&&g!==infield&&!wet(x,z))best=Math.max(best,1);
   if(gardenObstacle(x,z,.22))return -1;
  }
  if(foot&&x>-1080&&x<-770&&z>-2050&&z<-1030&&!wet(x,z)){
   // Garden / quayside promenade east of Bund Road
   for(const e of streets.near(x,z,126)){
    if(e.name!=='黄浦滩路'||(x-e.x)*e.v-(z-e.z)*e.u>=0)continue;
    if(project(e,x,z).dist<108){best=1;break;}
   }
  }
  for(const e of streets.at(x,z)){
   const dx=x-e.x,dz=z-e.z,d=clamp(dx*e.u+dz*e.v,0,e.len);
   if(!foot&&e.canal?.lightOnly)continue;
   const r=e.w/2+(foot?(e===gardenBridge?footway-.18:e.canal?e.canal.walk-.372-(e.canal.skew||0)*Math.sign(dx*e.v-dz*e.u):e.bridge?1.38:3.25):0)-Math.hypot(dx-e.u*d,dz-e.v*d);
   if(r>best)best=r;
  }
  if(foot){
   for(const g of net.gates){
    if(Math.abs(g.x-x)>30||Math.abs(g.z-z)>30)continue;
    for(const post of g.posts){
     const dx=x-post.a,dz=z-post.b;
     const u=dx*g.u+dz*g.v,v=(dx*g.v-dz*g.u)*post.side;
     best=Math.min(best,Math.hypot(u,v)-.45);
     if(post.fence&&v>0&&v<3.76)best=Math.min(best,Math.abs(u)-.12);
    }
   }
   const pier=net.pier(x,z);
   if(pier){
    if(pier.obstacle||pier.v> -5)return pier.clearance;
    best=Math.max(best,pier.clearance);
   }
   const deck=deckAt(x,z);
   if(deck&&Number.isFinite(deck.roof))best=Math.min(best,Math.abs(deck.side-(deck.rib||5.88))-.23);
  }
  if(foot&&insideCorner(x,z))best=cornerPavement(x,z,best);
  if(foot&&nearClub(x,z))best=turfFoot(x,z,best,y);
  if(foot&&net.works&&x>2100&&z<-2710)best=net.works.ground(x,z,best);
  if(Math.abs(x-tower.x)<22&&Math.abs(z-tower.z)<22)best=Math.min(best,Math.hypot(x-tower.x,z-tower.z)-tower.r);
  if(foot&&z< -9300)best=courtRoom(x,z,best);
  if(foot&&net.futan)best=net.futan.ground(x,z,best);
  if(foot&&net.weihai)best=net.weihai.ground(x,z,best);
  if(foot&&net.joffreStreet)best=net.joffreStreet.ground(x,z,best);
  if(foot&&net.baxian)best=net.baxian.ground(x,z,best);
  if(foot&&net.museum)best=net.museum.ground(x,z,best);
  if(foot&&net.jess)best=net.jess.ground(x,z,best);
  if(foot&&net.huxi)best=net.huxi.ground(x,z,best);
  if(foot&&net.wayside)best=net.wayside.ground(x,z,best);
  if(foot&&net.pootung)best=net.pootung.ground(x,z,best);
  if(foot&&net.foochow)best=net.foochow.ground(x,z,best);
  if(foot&&net.kiangse)best=net.kiangse.ground(x,z,best);
  if(foot&&net.mercier)best=net.mercier.clearance(x,z,best);
  if(foot&&net.wenmiao)best=net.wenmiao.ground(x,z,best);
  if(foot&&net.koukaza)best=net.koukaza.clearance(x,z,best);
  if(foot&&net.joffre)best=Math.max(best,yardSupport(net.joffre,x,z));
  if(foot&&net.arcadeSupport)best=net.arcadeSupport(x,z,best);
  if(foot&&net.lung)best=net.lung.clearance(x,z,best);
  return foot?municipalClearance(x,z,best):best;
 }
 function place(hit,sign=1){
  const e=hit.e,d=clamp(hit.d,Math.min(e.len*.5,6),Math.max(e.len*.5,e.len-6));
  return {...pose(e,d,sign,lane(e)),e,d,sign};
 }
 const visits=stops.map(([label,name,x,z,direction,desc])=>{
  const hit=nearest(x,z,name);
  if(!hit)throw Error(name);
  const e=hit.e;
  const orientation=Math.sign(Math.abs(e.u)>Math.abs(e.v)?e.u:e.v);
  return {label,name,desc,...place(hit,direction*orientation)};
 });
 const atEntrance=(x,z)=>passageSupport(x,z)>-1.7||forecourts.some(p=>project(p,x,z).dist<5.5);
 const net={plan,greens,garden,district,streets,nodes,wet,edges,nearest,support,place,visits,forecourts,atEntrance,deckAt,creekBridges,gates:[]};
 net.ferries=ferryPlan(net);
 const pontoons=grid(100);
 for(const q of net.ferries.docks)pontoons.add(q,q.x,q.z,q.x,q.z,q.lane+76);
 net.pier=(x,z)=>pierAt(pontoons.at(x,z),x,z);
 net.tram=stationIndex(net);
 return net;
}
// Input is relative to the orbit camera, so looking around never rotates the walker.
export function walkStreet(net,p,dt,input,heading){
 if(dt<=0)return;
 const u=input.walkX||0,v=input.walkForward||0;
 const speed=(input.run?4.45:1.62)/Math.max(1,Math.hypot(u,v));
 const sin=Math.sin(heading),cos=Math.cos(heading);
 const dx=(u*cos+v*sin)*speed-(p.vx||0),dz=(u*sin-v*cos)*speed-(p.vz||0);
 const k=Math.min(1,(u||v?5.6:10)*dt/(Math.hypot(dx,dz)||1));
 p.vx=(p.vx||0)+dx*k;p.vz=(p.vz||0)+dz*k;
 const x=p.x,z=p.z,n=Math.max(1,Math.ceil(Math.hypot(p.vx,p.vz)*dt/.13));
 const room=(x,z)=>p.upstairs?upperSupport(net.pier(x,z)):net.support(x,z,true,p.y);
 for(let i=0;i<n;i++){
  const a=p.x+p.vx*dt/n,b=p.z+p.vz*dt/n;
  if(room(a,b)>=.2){p.x=a;p.z=b;continue;}
  const {e}=net.nearest(p.x,p.z);
  const amount=e.u*(a-p.x)+e.v*(b-p.z);
  const X=p.x+amount*e.u,Z=p.z+amount*e.v;
  if(room(X,Z)>=.2){p.x=X;p.z=Z;}
 }
 p.speed=Math.hypot(p.x-x,p.z-z)/dt;
 if(net.jess)p.y=bridgeWalk(p.x,p.z)??p.y;
 if(nearClub(p.x,p.z))p.y=turfBed(p.x,p.z,p.y)?.floor??0;
 if(p.speed>.001)p.heading+=wrap(Math.atan2(p.x-x,p.z-z)-p.heading)*-Math.expm1(-12*dt);
}
