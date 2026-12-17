// Shanghai Race Club. U points along the home straight towards the
// clock tower, V points towards the recreation ground. All units metres.
// POI 跑馬俱樂部, Virtual Shanghai. Outline tied to 1936 Shanghai 1:31580,
// frontage and gates to Bi01-002 and JC-s063 (Historical Photographs of China).
// https://www.thepaper.cn/newsDetail_forward_1431927 (track and sports)
// https://whb-oss.oss-cn-shanghai.aliyuncs.com/zhuzhan/wybj/20180327/193412.html
import {southFence,cross,world} from './nanking-plan.js';
const a=-.429,b=-Math.sqrt(1-a*a);
export const raceBase={x:-2848,z:-749,a,b,angle:Math.atan2(-b,a)};
export const toStreet=(u,v)=>({x:-2848+a*u-b*v,z:-749+b*u+a*v});
export const toClub=(x,z)=>({u:a*(x+2848)+b*(z+749),v:a*(z+749)-b*(x+2848)});
export const nearClub=(x,z)=>x>=-2921&&x< -2243&&z>=-1185&&z<=-355;
export const boundary=[
 [51,-36],[76,9],[135,69],[182,128],[206,178],[251,309],[255,394],...southFence.map(([a,b])=>{
  const {x,z}=world(cross,a,b),{u,v}=toClub(x,z);return [u,v];
 }),
 [113,492],[33,496],[-183,511],[-285,518],[-336,499],[-382,474],[-415,451],
 [-448,423],[-470,395],[-506,323],[-513,277],[-516,205],[-478,125],
 [-418,30],[-367,-32],[-330,-49],[-237,-54],[-32,-54]
];
export const fieldRing=boundary.flatMap(([u,v])=>{const {x,z}=toStreet(u,v);return [x,z];});
export const straight=402.336;
const nodes=[[-344,49],[58.336,49],
 [155,49,235,244,235,369],[235,437,209,474,99,480],[-260,501.8],
 [-397,506.8,-500.66,340,-500.66,227],[-500.66,163,-427,49,-344,49]];
// Sample each cubic once, then index the rail, the chart and runners by
// accumulated metres. A nonuniform parameter would speed horses up mid-bend.
function survey(){
 const line=[];
 for(let i=1;i<nodes.length;i++){
  const n=nodes[i],X=nodes[i-1].at(-2),Z=nodes[i-1].at(-1);
  const count=n.length===2?104:164;
  for(let j=i===1?0:1;j<=count;j++){
   const t=j/count,s=1-t;
   const value=(x,k)=>n.length===2?x*s+n[k]*t:
    x*s*s*s+3*n[k]*s*s*t+3*n[k+2]*s*t*t+n[k+4]*t*t*t;
   const u=value(X,0),v=value(Z,1),last=line.at(-1);
   line.push({u,v,d:last?last.d+Math.hypot(u-last.u,v-last.v):0});
  }
 }
 for(let i=0;i<line.length;i++){
  const prev=line[i-1]||line.at(-2),next=line[i+1]||line[1];
  const u=next.u-prev.u,v=next.v-prev.v,len=Math.hypot(u,v);
  line[i].du=u/len;line[i].dv=v/len;
 }
 return line;
}
export const oval=survey(),lap=oval.at(-1).d;
export function coursePoint(distance,lane=0){
 const d=(distance%lap+lap)%lap;
 let i=0,j=oval.length-1;
 while(i+1<j){
  const mid=(i+j)>>1;
  if(oval[mid].d<=d)i=mid;
  else j=mid;
 }
 const p=oval[i],q=oval[j],k=(d-p.d)/(q.d-p.d);
 const du=p.du+k*(q.du-p.du),dv=p.dv+k*(q.dv-p.dv);
 return {u:p.u+k*(q.u-p.u)-dv*lane,v:p.v+k*(q.v-p.v)+du*lane,du,dv};
}
export const courseBand=[-8.7,8.7,10.4,19.1,21.5,35.3];
export function courseRibbon(offset){
 return oval.map(p=>[p.u-offset*p.dv,p.v+offset*p.du]);
}
function rectangle(u,v,w,d){
 return {...raceBase,...toStreet(u,v),w,d};
}
// Intervals in the perimeter fence, and the crosswalk across the three
// tracks, are shared by the street model and the collision checks.
const extra=southFence.length-1;
export const entrances=[[0,.74,9.4],[22+extra,.28,9],[24+extra,.52,7.8],[5,.67,6.5],[19+extra,.44,7.5]];
export const gates=entrances.map(([i,t,w])=>{
 const [u,v]=boundary[i],[U,V]=boundary[(i+1)%boundary.length];
 const len=Math.hypot(U-u,V-v);
 return {i,w,d:t*len,u:u+(U-u)*t,v:v+(V-v)*t};
});
export const turfLots=[
 // The north end is the club entrance, not the road-facing colonnade.
 ['club',-.86,-6,109.72,30,21],['tower',48.28,-6,11.32,12.1,53.5],
 ['stand',-2,17.5,98,17,12.75],['public',-126,8,114,35,19.7],
 ['stalls',-257,-30,98,12,6.26],['stalls',-113,-34,83,11.8,6.26],
 ['pavilion',-109,124,38,14.6,9],['lodge',-358,186,25,12,6.8]
];
export const games=[
 ['cricket',-88,252,135,129],['football',-272,331,108,69],
 ['polo',-112,410,282,64],['tennis',-291,167,66,38],
 ['bowls',-288,222,40,40],['baseball',63,320,105,105]
];
export const positions=[
 ['clock','跑马总会','静安寺路',49,-6,17,17,null,'跑馬俱樂部 跑马总会大楼 跑马厅钟楼 上海跑马总会 上海市历史博物馆 Shanghai Race Club',
 '静安寺路转马霍路的四面钟楼。北门可步行进入门厅，沿两侧楼梯上楼，从咖啡室通往看台。'],
 ['lobby','跑马总会门厅','静安寺路',38,-6,29,29,[56,-6,-Math.PI/2,.21],'跑马厅门厅 大楼圆厅 领票厅',
 '由北门向内，两侧楼梯通往二楼。门厅、格梁与长柜依据一九三四年《建筑月刊》推绘。'],
 ['hall','跑马厅领票大厅','马霍路',-16,-6,62,28,[20,-6,-Math.PI/2,.19],'跑马厅大厅 领票处 售票处',
 '前面是分栏的长柜和悬钟。穿过圆厅可上楼看赛马。票板和陈设为场景设计。'],
 ['cafe','跑马总会咖啡室','马霍路',1,-7,32,13,[-2.25,-2.85,-Math.PI/2+.027,.64,6.46],'跑马厅咖啡室 咖啡馆 阅报室 会员室',
 '二楼临场一侧是走廊，内侧有砖砌壁炉、沙发和报架。可翻阅《申报》，沿走廊前往会员看台。'],
 ['grandstand','跑马厅会员看台','马霍路',-2,18,98,17,[-18,14.34,-.215,1.87,4.7],'看台 跑马总会看台 会员看台 草地赛马',
 '可在看台上观赛，按 E 用望远镜跟随马群。马匹、骑师与赛况为历史氛围演示。'],
 ['public','跑马厅来宾看台','马霍路',-126,8,114,35,[-117,17.89,.156,1.917,3.26],'公众看台 大看台 来宾席',
 '面向草地冲刺直道。相邻的会员看台在北侧，场内还有煤渣练习道和越障区。'],
 ['paddock','跑马厅马厩','马霍路',-256,-30,98,12,[-285,-13.67,Math.PI-.49,.69],'马厩 赛马棚 练马场',
 '西侧备马区与马房。木隔栏、草料和饮水槽按当时的用途推绘。'],
 ['recreation','跑马厅内场','静安寺路',-96,254,190,176,[-103,239,.91,.467],'公共体育场 西侨体育会 板球场 棒球场 足球场 高尔夫球场 马球场',
 '草地中有板球、足球、马球、网球、草地滚球与棒球设施。各球场边界、会所与附房位置为推绘。'],
 ['tennis','跑马厅网球场','跑马厅路',-291,167,74,40,[-315,181,Math.PI-.15,.74],'网球 球网 草地滚球',
 '三片网球场设白线与低网，再往南是草地滚球区。场数和球场布置为推绘。']
];
export function raceDistrict(net,slots){
 const properties=turfLots.map(([kind,u,v,w,d,h])=>{
  const q={...rectangle(u,v,w,d),turf:kind,h,reserved:true};
  slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(w,d)/2+6);return q;
 });
 const sites=positions.map(([turf,label,name,u,v,w,d,place,alias,desc])=>{
  const siteCenter=rectangle(u,v,w,d);
  const gate=gates[turf==='tennis'?4:turf==='public'||turf==='paddock'?1:turf==='cafe'||turf==='grandstand'||turf==='hall'?2:0];
  const g=turf==='clock'?toStreet(164,110):toStreet(gate.u,gate.v),hit=net.nearest(g.x,g.z,name);
  const sign=Math.sign((g.x-hit.x)*hit.e.v-(g.z-hit.z)*hit.e.u)||1;
  const o={...net.place(hit,sign),name,road:name,label,alias,desc,turf,siteCenter,facade:siteCenter};
  if(place)o.stroll={...toStreet(place[0],place[1]),heading:raceBase.angle+place[2],pitch:place[3],y:place[4]??.06};
  return o;
 });
 return {sites,properties};
}

const clamp=(d,a,b)=>Math.max(a,Math.min(b,d));
export const stairFlight=40,tread=.35,rise=.16;
export const clubSteps=[-12.4,.4],seatAisles=[-41,-16,9,34];
const clampFloor=i=>.06+rise*clamp(i,0,stairFlight);
export const frontStep=v=>clampFloor(Math.floor((26-v)/.4));
export const clubStep=u=>clampFloor(Math.floor((35-u)/tread));
export const loungeTables=[[-8,-13],[-1,-13],[6,-13],[13,-13],[-8,1],[-1,1],[6,1],[13,1]];
export const desks=[[-44,-6],[-32,-6],[-20,-6],[-8,-6],[4,-6]];
export const enclosure=[];
for(const [i,[u,v]]of boundary.entries()){
 const [U,V]=boundary[(i+1)%boundary.length],length=Math.hypot(U-u,V-v);
 const gate=gates.find(o=>o.i===i);
 const du=(U-u)/length,dv=(V-v)/length;
 for(const [s,t] of gate?[[0,gate.d-gate.w/2],[gate.d+gate.w/2,length]]:[[0,length]]){
  enclosure.push({u:u+du*s,v:v+dv*s,du,dv,len:t-s});
 }
}
export const gaps=[75,1293];
export function openRail(d){
 return gaps.some(k=>Math.abs(k-d)<3.7);
}
const rails=new Map();
const index=(i,j)=>i*256+j;
for(let i=0;i<oval.length-1;i++){
 const p=oval[i],q=oval[i+1];
 for(const offset of [-8.7,8.7,19.1,35.3]){
  if(openRail((q.d+p.d)/2))continue;
  const u=p.u-p.dv*offset,v=p.v+p.du*offset;
  const du=q.u-q.dv*offset-u,dv=q.v+q.du*offset-v;
  const len=Math.hypot(du,dv),segment={u,v,du:du/len,dv:dv/len,len};
  for(let a=Math.floor((u-6)/20);a<=Math.floor((u+6)/20);a++)
   for(let b=Math.floor((v-6)/20);b<=Math.floor((v+6)/20);b++){
    const k=index(a,b);if(!rails.has(k))rails.set(k,[]);rails.get(k).push(segment);
   }
 }
}
function fromLine(u,v,p){
 const x=u-p.u,z=v-p.v,t=clamp(x*p.du+z*p.dv,0,p.len);
 return Math.hypot(x-t*p.du,z-t*p.dv);
}
function within(u,v,ring){
 let found=false;
 for(let k=0,j=ring.length-1;k<ring.length;j=k++){
  const [x,z]=ring[k],[X,Z]=ring[j];
  if((z>v)!==(Z>v)&&u<(X-x)*(v-z)/(Z-z)+x)found=!found;
 }
 return found;
}
export function turfBed(x,z,y=0){
 if(!nearClub(x,z))return null;
 const {u,v}=toClub(x,z);
 const inside=within(u,v,boundary);
 let room=inside?2:-Infinity,ceiling=Infinity,roof=0,floor=.036;
 let label='跑马厅',cafe=false;
 for(const p of enclosure){
  if(Math.abs(v-p.v)>p.len+6||Math.abs(u-p.u)>p.len+6)continue;
  const clear=fromLine(u,v,p)-.12;
  if(!inside&&clear<5.8)room=clear;
  if(inside)room=Math.min(room,clear);
 }
 if(!inside){
  if(!Number.isFinite(room)){
   if(!gates.some(g=>Math.hypot(u-g.u,v-g.v)<10.2))return null;
   room=1.21;
  }
  return {floor:-.034,room,ceiling,roof};
 }
 const lines=rails.get(index(Math.floor(u/20),Math.floor(v/20)));
 if(lines)for(const p of lines)room=Math.min(room,fromLine(u,v,p)-.096);
 const obj=(a,b,w,d)=>room=Math.min(room,Math.max(Math.abs(u-a)-w/2,Math.abs(v-b)-d/2));
 const rail=(a,b,w,d)=>obj(a,b,w,d);
 const post=(x,z,r)=>room=Math.min(room,Math.hypot(u-x,v-z)-r);
 if(u> -58&&u<56&&v>=-23&&v<=27){
  const tower=u>42.6&&u<53.94&&Math.abs(v+6)<6.05;
  const hall=u>=-55.72&&u<=54&&v>=-21&&v<=9;
  if(hall){
   roof=tower?53.5:21;
   const run=clubSteps.find(t=>Math.abs(v-t)<1.81);
   const steps=run!==undefined&&u>21&&u<35;
   const upper=steps?false:y>=6.13;
   floor=upper?6.46:steps?clubStep(u):.06;
   ceiling=steps||upper||u>35&&Math.abs(v+6)<8?12.49:6.18;
   label=upper?'跑马总会 · 咖啡室':steps?'总会楼梯':u>24?'跑马总会 · 北门':'跑马厅 · 领票大厅';
   // Only the north vestibule has a street door. Opening through the
   // upper eastern gallery connects both flights to the live stands.
   if(!upper||Math.abs(u+2)>45)rail(-.86,9,109.72,.42);
   if(upper||Math.abs(v+6)>2.04)rail(54,-6,.42,30);
   for(const s of [-1,1]){
    rail(54,s*8.61-6,.51,12.7);
    if(u>36)for(const k of [-1,1])post(42+k*6.3,-6+s*9.28,.51);
   }
   rail(-.86,-21,110,.53);rail(-55.72,-6,.65,30);
   for(const t of clubSteps){
    for(const k of [-1,1])rail(28,t+1.82*k,14.22,.136);
    if(!steps)rail(upper?35:21,t,.17,3.72);
   }
   if(upper){
    cafe=u>=-13.45&&u<=18&&v>=-17.7&&v<=5.7;
    if(u>35)rail(35,-6,.24,30);
    for(const [a,b] of loungeTables)obj(a,b,4.11,3.49);
    obj(-14.27,-6,1.66,4.84);
    for(const k of [-1,1]){
     obj(-14.27,-6+k*3.76,.54,2.78);
     obj(-14.27,-6+k*11.17,.62,6.37);
     obj(-13.41,-6+k*3.63,1.39,1.72);
     obj(6.22+2.48*k,-19.9,4.77,.8);
     obj(-10.82,-6+k*7.39,.65,.65);
    }
    for(const j of [-43,-32,-22])obj(j,-6,6.73,4.69);
    for(let j=-5;j<=5;j++)post(j*8,7.95,.27);
   }else if(!steps){
    for(const t of [-16.17,4.17])for(let j=0;j<9;j++)post(16-8*j,t,.38);
    for(const t of [-13.41,1.41])obj(-17,t,66.22,1.34);
    for(const [x,z] of desks)obj(x,z,3.2,1.68);
    obj(-52.36,-6,2.4,28);
   }
  }else if(v<9){
   if(u>54&&Math.abs(v+6)>2.34)rail(54,-6,.52,30);
   if(u< -55)rail(-55.7,-6,.54,30);
   if(v< -21)rail(0,-21,109,.51);
   for(let i=-4;i<4;i++)post(9.4*(i+.5),-23.32,.61);
  }
 }
 for(const [start,half,title]of [[-2,49,'会员看台'],[-126,57,'来宾看台']]){
  const d=Math.abs(u-start);
  if(d>half+1||v< -11||v>27)continue;
  if(v>9&&v<26&&d<half){
   floor=frontStep(v);ceiling=12.06;roof=12.74;label='跑马厅 · '+title;
   if(v<22)room=Math.min(room,half-d);
   if(v>11&&v<23.14&&seatAisles.every(k=>Math.abs(u-start-k)>1.23))room=Math.min(room,.032);
   if(title==='来宾看台')rail(start,9,half*2,.4);
  }else if(title==='来宾看台'&&d<half&&v<=9){
   roof=19.7;room=-1;
  }else if(d>=half&&v<22&&(v>9||title==='来宾看台'))room=Math.min(room,d-half);
 }
 for(const [kind,a,b,w,d,h]of turfLots.slice(4)){
  if(Math.abs(u-a)>w/2+2||Math.abs(v-b)>d/2+3)continue;
  if(Math.abs(u-a)<=w/2&&Math.abs(v-b)<=d/2)roof=h;
  obj(a,b,w,d);
 }
 if(u< -203&&u> -312&&v< -8){
  label='跑马厅 · 马厩';obj(-284,-19.82,2.78,1.43);
  if(v< -22.98&&v> -24.34)obj(-257,-23.67,98,1.06);
 }
 if(v>115&&v<449&&u> -377&&u<144){
  if(inside&&label==='跑马厅')label='跑马厅内场';
  for(const [k,a,b,w,d]of games){
   if(Math.abs(u-a)>w/2+2||Math.abs(v-b)>d/2+2)continue;
   label=({tennis:'网球场',cricket:'板球场',football:'足球场',bowls:'草地滚球场',polo:'马球场',baseball:'棒球场'})[k];
   if(k==='tennis')for(const j of [-22,0,22])obj(a+j,b,13,.09);
  }
 }
 return {floor,room,ceiling,roof,label,cafe};
}
export function turfFoot(x,z,best,y=0){
 const bed=turfBed(x,z,y);
 return bed?bed.room<.2?bed.room:Math.max(best,bed.room):best;
}
