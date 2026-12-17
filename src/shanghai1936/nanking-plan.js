// Corner of Nanking / Bubbling Well and Yu Ya Ching Roads, autumn 1936.
// Local X follows the trams east along Bubbling Well Road, Z faces the turf.
// Building plans in 建築月刊 1935 v3 n6, plates 5–18. Heights from
// 基泰工程司, 申報 1936-01-10, corrected for occupied floors in 1936.
const angle=Math.atan2(26,94);
export const cross={x:-2511,z:-1184,a:Math.cos(angle),b:-Math.sin(angle),angle};
export function world(q,u,v){return {x:q.x+q.a*u-q.b*v,z:q.z+q.b*u+q.a*v};}
export function localCorner(x,z){
 x-=cross.x;z-=cross.z;
 return [x*cross.a+z*cross.b,z*cross.a-x*cross.b];
}
export const storeWidth=57.912,storeDepth=67.056;
export const heights=[-2.744,0,6.1,10.88,15.41,19.92,24.31,28.71,33.39,38.71];
const edge={...cross,a:Math.cos(.2386),b:-Math.sin(.2386),angle:.2386};
export const sunSite={...edge,...world(edge,10.98+storeWidth/2,-10.36-storeDepth/2),
 id:'daxin',name:'大新公司',w:storeWidth,d:storeDepth,h:42.672};
export const passageX=-37;
export const newWorld=[
 // Facades, followed by the reverse side. Clockwise on the printed map.
 {kind:'north',label:'新世界北楼',road:'静安寺路',anchor:[-18,-18],h:14.58,
 ring:[[-78,-54],[-11.8,-54],[-11.8,-23.4],[-24,-11.5],[-78,-11.5]]},
 {kind:'south',label:'新世界南楼',road:'虞洽卿路',anchor:[-16,16],h:13.56,
 ring:[[-63,11.42],[-23.8,11.42],[-7.4,23.41],[3.76,65.11],[-.45,66.28],[-7.9,54.51],[-19.1,41.61],[-32.31,31.07],[-46.8,24.28],[-63,19.56]]},
 {kind:'jin',label:'晋隆西菜社',road:'南京路',anchor:[29,16],h:13.24,
 ring:[[18.48,21.25],[23.87,13.69],[71,18.01],[68.41,53.5],[27.18,53.5]]}
];
export const insideCorner=(x,z)=>x>-2615&&x<-2406&&z>-1256&&z< -1101;
export const southFence=[[-67,11.4],[-66,21.95],[-50,25.8],[-37,31.2],[-24.15,39.55],[-12.7,51.1],[-3,65.28],[5.4,81.7],[12.2,90.4]];
// The back galleries of the narrow south building face the racecourse.
// Separate the tower from the three-storey wings for landings and cameras.
export const towerRing=[[-23.8,11.42],[-7.4,23.41],[-14.74,33.45],[-31.14,21.46]];
export function signedMargin(ring,u,v){
 let inside=false,dist=Infinity;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [x,z]=ring[j],[X,Z]=ring[i],dx=X-x,dz=Z-z;
  const t=Math.max(0,Math.min(1,((u-x)*dx+(v-z)*dz)/(dx*dx+dz*dz)));
  dist=Math.min(dist,(u-x-dx*t)**2+(v-z-dz*t)**2);
  if((v<z)!==(v<Z)&&u<x+dx*(v-z)/dz)inside=!inside;
 }
 return Math.sqrt(dist)*(inside?-1:1);
}
export function worldHeight(x,z,pad=0){
 if(!insideCorner(x,z))return 0;
 const [u,v]=localCorner(x,z);
 for(const q of newWorld)if(signedMargin(q.ring,u,v)<=pad)
  return q.kind==='south'&&signedMargin(towerRing,u,v)<=pad?22.1:q.h;
 return 0;
}
export function cornerPavement(x,z,best){
 const [u,v]=localCorner(x,z);
 for(const {ring}of newWorld){
  const clear=signedMargin(ring,u,v);
  if(clear<.5)return Math.min(best,clear);
  if(clear<5.1)best=Math.max(best,Math.min(2,clear));
 }
 return best;
}
export function retailBlocks(net,slots){
 const sites=[];
 for(const o of newWorld){
  const {kind,ring,road,label}=o;
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
  const lo=Math.min(...xs),hi=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs);
  const sum=(a,b)=>(a+b)/2;
  const siteCenter={...cross,...world(cross,sum(lo,hi),sum(top,bottom)),w:hi-lo,d:bottom-top,h:o.h,reserved:true,corner:kind};
  slots.add(siteCenter,siteCenter.x,siteCenter.z,siteCenter.x,siteCenter.z,Math.hypot(hi-lo,bottom-top)/2+8);
  const facade=world(cross,...o.anchor);
  const view=world(cross,...(kind==='north'?[-47,0]:kind==='south'?[11,42]:[48,4.4]));
  const hit=net.nearest(view.x,view.z,road);
  const sign=Math.sign((facade.x-hit.x)*hit.e.v-(facade.z-hit.z)*hit.e.u)||1;
  const q={...net.place(hit,sign),road,name:road,label,facade,siteCenter,corner:kind,
   alias:kind==='north'?'上海新世界 新世界游乐场 新世界城 新世界商场 新世界游戏场 地下通道 金鱼缸 金鱼廊':kind==='south'?'新世界饭店 皇后剧院 新世界南楼': '晉隆西菜社 晋隆西餐社 大庆里',
   desc:kind==='north'?'三层北楼与跑马场边的南楼隔街相对。上海新世界于一九三六年四月十二日重新开业。':
    kind==='south'?'弓形楼房面向跑马场，临街转角升至五层。皇后剧院在新世界饭店底层演出。':'大庆里一侧的西菜社。浅墙、铁栏和小山花参照街口明信片推绘。'};
  if(kind!=='jin'){
   const north=kind==='north',side=north?-1:1,angle=cross.angle+(north?0:Math.PI);
   const front=world(cross,passageX,north?-11.5:11.42);
   const approach=net.nearest(front.x,front.z,'静安寺路');
   Object.assign(q,net.place(approach,side),{
    id:north?'world':'worldsouth',name:'静安寺路',road:'静安寺路',front,angle,sign:side,
    reach:approach.dist-approach.e.w/2,passage:side,mark:north?'北':'南',
    door:{...world(cross,passageX,side*9.85),heading:angle+Math.PI},
    exit:{...world(cross,passageX,side*9.34),heading:cross.angle+Math.PI/2-.192*side},
    title:label+' · 地下通道',event:'地下金鱼廊',
    desc:q.desc+' 地下通道可步行过街，鱼缸陈设据早年记载推绘。'
   });
  }
  sites.push(q);
 }
 const aim=world(cross,17,-15),stop=world(cross,-54,0);
 sites.push({...net.place(net.nearest(stop.x,stop.z,'静安寺路'),1),facade:aim,corner:'cross',label:'南京路口',name:'静安寺路',road:'静安寺路',
  alias:'南京路西口 虞洽卿路口 西藏路口 静安寺路口',desc:'从跑马厅沿静安寺路向东，经过南北新世界，望见大新公司弧形转角。'});
 return sites;
}

const X=storeWidth*.5,Z=storeDepth*.5;
function corner(x,z,r,offset,n){
 return Array.from({length:n+1},(_,j)=>{
  const a=offset+j*Math.PI*.5/n;
  return [x+r*Math.cos(a),z+r*Math.sin(a)];
 });
}
export const sunRing=[[-X,-Z],[X,-Z],...corner(X-6.6,Z-6.6,6.6,0,3),...corner(-X+15.4,Z-15.4,15.4,Math.PI/2,6)];

