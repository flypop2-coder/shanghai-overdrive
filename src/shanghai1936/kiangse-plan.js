// Registered to the four intersections on the 1936 street plan. The later
// school survey is used for outlines only, not for the postwar occupants.
// https://gis.sinica.edu.tw/shanghai/
// https://sghexport.shobserver.com/html/baijiahao/2020/11/27/304962.html
const angle=.295,a=Math.cos(angle),b=-Math.sin(angle),pi=Math.PI;
export const block={x:-1396,z:-1388,angle,a,b};
export function world(u,v,q=block){
 if(q.id==='municipal'){u*=q.w/120;v*=q.d/96;}
 return {x:q.x+q.a*u-q.b*v,z:q.z+q.b*u+q.a*v};
}
function local(x,z,q){
 return [(x-q.x)*q.a+(z-q.z)*q.b,(z-q.z)*q.a-(x-q.x)*q.b];
}
const parts=[
 // key, east, south, frontage in plan, depth, ridge, title
 ['nave',16.5,2,53,16,20.4,'圣三一堂'],
 ['northChoir',10,-8.5,12,5,18],['southChoir',10,12.5,12,5,18],
 ['vestry',-.5,11,9,5.6,7.1],['porch',45,2,4,11,6.48],
 ['tower',40,-17,7,7,48,'圣三一堂钟楼'],
 ['cloister',40,-9.75,3.6,7.5,5.76],
 ['school',-9,-26.5,79,13.6,17.24,'圣三一学校'],
 ['house',-21.5,19.7,28,14,12.48,'牧师住宅'],
 ['annex',-45,8,8,51,10.4],
 ['northRow',-60,-17,17.5,32,15.6],['southRow',-60,16.5,17.5,35,13.7]
];
export const lanes=[
 [[71.8,2],[47,2]],[[76,-34],[55,2],[63,32]],[[9,37],[9,29]],
 [[-9,-36.8],[-9,-33.85]],[[-9,37],[-9,29],[-39,29],[-39,-15],[-9,-15],[-9,-19.1]],
 [[-9,29],[48,29],[55,2]],[[46,-21],[55,-21],[63,-9]],
 [[-39,0],[-13,0]],[[40,-12.93],[40,-6.57]],[[40,-21],[46,-21]]
];
// The two diagonals lead to the splayed corners of the churchyard.
export const fence=[
 [-50,-34,-11.5,-34],[-6.5,-34,34,-34],[34,-34,66,-34],[71,-34,73,-34],[75,-29,69.1,-2],
 [68,6,63.3,27.5],[61.6,34,60.4,34],[55,34,11.7,34],[6.3,34,-6,34],[-12,34,-50,34]
];
export const orchard=[[53,-29,.83],[62,-23,.73],[67,-12,.8],[60,10,.61],[59,22,.82],
 [37,23,.69],[21,25,.64],[3,23,.66],[-29,-10,.62],[-21,8,.63],[-35,23,.6]];
export const courtInset=.645;
// Follow the concave corner of the SE carriage arch from the street to
// the corresponding inner bay. Both faces must be cut at the same angle.
export const passageX=-44+103*8.5/19,cut=[-59+5*(Math.sin(pi/3)+.5),-46.8+5*(Math.cos(pi/3)+Math.cos(pi/6))];
export const passages=[
 [passageX,46.8,passageX,46.8*courtInset,1.91],
 [cut[0],cut[1],cut[0]*courtInset,cut[1]*courtInset,1.48]
];
function distance(u,v,[x,z,X,Z]){
 const dx=X-x,dz=Z-z,k=Math.max(0,Math.min(1,((u-x)*dx+(v-z)*dz)/(dx*dx+dz*dz)));
 return Math.hypot(u-x-k*dx,v-z-k*dz);
}
function wall(u,v,x,z,w,d){return Math.max(Math.abs(u-x)-w/2,Math.abs(v-z)-d/2);}
function posts(key,x,z){
  if(key==='porch'){
   const near=Math.min(Math.hypot(x-1.8,Math.abs(z)-1.79),Math.hypot(x-1.8,Math.abs(z)-5.37));
   return Math.min(near,Math.hypot(x+1.96,Math.abs(z)-5.17))-.286;
  }
  return Math.hypot(Math.abs(x)-1.44,Math.min(Math.abs(z),Math.abs(Math.abs(z)-3.72)))-.286;
}
function council(u,v){
 const hall=wall(u,v,5,-5,40,26);
 const yard=Math.min(38.055-Math.abs(u),30.186-Math.abs(v),
  u< -28&&v>20?Math.hypot(u+38.055,v-30.186)-9.675:100,
  u< -31&&v< -23?Math.hypot(u+38.055,v+30.186)-6.45:100);
 const out=Math.max(Math.abs(u)-59,Math.abs(v)-46.8,
  u< -49&&v< -36.8?9.64-Math.hypot(u+59,v+46.8):-100);
 return Math.min(hall,Math.max(yard,out,...passages.map(p=>p[4]-distance(u,v,p))));
}
export function councilRoof(q,u,v,pad,y){
 u*=120/q.w;v*=96/q.d;
 if(wall(u,v,5,-5,40,26)<pad)return 13.53-Math.min(4.55,Math.abs(v+5)*.335);
 if(council(u,v)>=pad&&(y<4.9||passages.every(p=>distance(u,v,p)>p[4]+pad)))return 0;
 if(v>30-pad&&(Math.abs(u+29)<13+pad||Math.abs(u-42)<13.5+pad)||
   v< -30+pad&&Math.abs(u-42)<13.5+pad||u< -42+pad&&Math.abs(v+18)<12.5+pad)return 22.4;
 return 17.4;
}
export function churchRoof(q,u,v,pad,y){
 if(q.key==='tower')return Math.max(28.1,47.96-5.25*Math.max(0,Math.hypot(u,v)-pad));
 if((q.key==='porch'||q.key==='cloister')&&y<3.3&&posts(q.key,u,v)>pad)return 0;
 if(q.key==='nave'){
  if(Math.abs(u+6.5)<6+pad)return Math.max(18-Math.abs(u+6.5)*.68,20.36-Math.abs(v)*.835);
  return Math.abs(v)<5.5+pad?20.36-Math.abs(v)*.835:11.9-(Math.abs(v)-5.5)*.51;
 }
 return q.h;
}
export function kiangse(net,parcel,slots,barriers,smc){
 const lots=[],places=[],routes=[];
 for(const [key,u,v,w,d,h,name]of parts){
  const {x,z}=world(u,v);
  const q=parcel(x,z,angle,w,d,{key,u,v,h,name,reserved:true,kiangse:true});
  slots.add(q,x,z,x,z,Math.hypot(w,d)*.5+14);lots.push(q);
 }
 // Keep the courts free of infill. A reservation is not a solid roof.
 for(const [u,v,w,d]of [[0,0,142,73],[70,-21,12,30]]){
  const {x,z}=world(u,v);
  barriers.add(parcel(x,z,angle,w,d,{}),x,z,x,z,Math.hypot(w,d)*.5+14);
 }
 function ground(x,z,best){
  if(x< -1506||x> -1250||z< -1472||z> -1178)return best;
  const [u,v]=local(x,z,block);
  if(v> -39&&v<39.4&&u> -74&&u<75.1-v*.22){
   best=Math.max(best,1);
   for(const q of lots){
    const d=q.key==='porch'||q.key==='cloister'?posts(q.key,u-q.u,v-q.v):wall(u,v,q.u,q.v,q.w,q.d);
    best=Math.min(best,d);
   }
   best=Math.min(best,wall(u,v,64,-1.764,.18,1.941));
   for(const f of fence)best=Math.min(best,distance(u,v,f)-.19);
   for(const [a,b,r]of orchard)best=Math.min(best,Math.hypot(u-a,v-b)-r*.36);
  }
  if(smc){
   const [i,j]=local(x,z,smc);
   if(Math.abs(i)<smc.w/2+6.6&&Math.abs(j)<smc.d/2+6.8)best=Math.min(Math.max(1,best),council(i*120/smc.w,j*96/smc.d));
  }
  return best;
 }
 function addRoute(path,q){
  routes.push(path.flatMap(([u,v])=>{const {x,z}=world(u,v,q);return [x,z];}));
 }
 for(const path of lanes)addRoute(path,block);
 function stop(label,road,alias,desc,walk,q=block,target){
  const [u,v,U,V,pitch=-1.013,lookUp=.13]=walk,A=world(u,v,q),B=world(U,V,q);
  const {x,z}=target||A,hit=net.nearest(x,z,road),e=hit.e;
  const sign=(x-hit.x)*e.v-(z-hit.z)*e.u>=0?1:-1;
  const bay=net.place(hit,sign),k=sign*(e.w/2-1.85);
  const o={...bay,x:hit.x+k*e.v,z:hit.z-k*e.u,d:hit.d,road,name:road,label,alias,desc,
   siteCenter:A,facade:B,kiangse:true,boulevard:true,stroll:{...A,pitch,lookUp,heading:Math.atan2(B.x-A.x,B.z-A.z)}};
  places.push(o);return o;
 }
 function enter(o,id,key,title,event,mark,door,yaw,route){
  const front=world(...door),dir=angle+yaw;
  const shift=d=>({x:front.x+d*Math.sin(dir),z:front.z+d*Math.cos(dir)});
  Object.assign(o,{id,title,event,mark,front,angle:dir,reach:0,siteCenter:lots.find(q=>q.key===key),
   approach:route.map(([x,z])=>world(x,z)),door:{...shift(1.75),heading:dir+pi},exit:{...shift(2.11),heading:dir}});
 }
 const trinity=stop('圣三一堂','江西路','紅禮拜堂 红礼拜堂 圣三一大礼拜堂 Holy Trinity Cathedral',
  '从江西路沿草坪中间的石径走到东门。穿过拱廊，西端的圣坛、唱诗席和彩窗依次展开。',[50,2,43,2,-1.12,.16]);
 enter(trinity,'trinity','nave','圣三一堂 · 礼拜堂','彩窗、唱诗席与管风琴','堂',[47,2],pi/2,[[72,2],[58,2]]);
 const school=stop('圣三一学校','九江路','圣三一男童学校 英童公学 九江路219号 Cathedral School 雷士德',
  '从九江路二一九号北门入校。四层红砖校舍临南院，窗套与门廊用浅色石材。',[-9,-36.24,-9,-30,-1.213,.21]);
 enter(school,'cathedralSchool','school','圣三一学校 · 地理课','班级课桌、校钟和上海挂图','校',[-9,-33.3],pi,[[-9,-37]]);
 school.lesson={roads:net.plan.roads,water:net.plan.water,rail:net.plan.rail};
 for(const args of [
  ['圣三一堂全景','江西路','江西路九江路口 钟塔全景','站在江西路东侧人行道，隔街回望红砖礼拜堂和北面的钟楼。',[94.5,-30,37,-7,-.39,.25],block,world(91,-13)],
  ['圣三一堂东门','江西路','红礼拜堂东门 江西路 教堂','从江西路隔草坪看整座东立面，右手是独立的尖顶钟楼。',[67.3,2.9,41,-3,-.77,.258]],
  ['圣三一堂钟楼','九江路','八音钟 钟塔 钟楼回廊','自九江路转角看方形钟楼、四角小尖顶与通向教堂的连廊。',[68.45,-31.5,40,-17,-.834,.424]],
  ['圣三一堂南园','汉口路','牧师住宅 南草坪 汉口路210号','从汉口路看耳堂、南草坪和牧师住宅。',[9,28,21,0,-.813,.167]],
  ['圣三一学校南院','汉口路','校舍南面 英童公学南面','从汉口路入园，绕过住宅西墙，回望校舍的长窗。',[-27,-4,-11,-27,-.88,.15],block,world(-9,39)],
  ['河南路沿街铺面','河南路','河南路东侧 河南路九江路','街西是河南路，东侧窄铺连续成排。店名随年份变化，未确定的招牌留白。',[-72,6,-64,-4,-1.06,.13]]
 ])stop(...args);
 const yard=places.find(o=>o.label==='圣三一学校南院');
 yard.approach=[[-9,37],[-9,29],[-39,29],[-39,-4]].map(([x,z])=>world(x,z));
 if(smc){
  const north=[passageX,52],south=[cut[0]*1.08,cut[1]*1.08];
  addRoute([north,[passageX,20],[-25,20],[-25,-18],cut,south],smc);
  stop('工部局北门','汉口路','工部局双柱门廊','沿汉口路经双柱门廊走进内院。北面隔街是红礼拜堂。',[passageX,49.45,passageX,21,-.83,.111],smc,world(passageX+9,50,smc));
  const square=stop('工部局内院','汉口路','工部局内广场 工部局操场','沿三层楼围合的内院绕行，转向东南角可走到福州路。',[-24,19,14,0,-.94,.13],smc,world(...north,smc));
  square.approach=[north,[passageX,19]].map(([x,z])=>world(x,z,smc));
  stop('工部局东南门','福州路','工部局过街楼 江西路福州路','由福州路、江西路口的过街楼向西北走入工部局。',[...south,cut[0]*.5,cut[1]*.5],smc);
 }
 function ceiling(x,z,r){
  if(x< -1506||x> -1250||z< -1472||z> -1178)return Infinity;
  const [u,v]=local(x,z,block);
  if(wall(u,v,45,2,4,11)<r||wall(u,v,40,-9.75,3.6,7.5)<r)return 3.3;
  if(smc){
   const [i,j]=local(x,z,smc);
   if(passages.some(p=>distance(i*120/smc.w,j*96/smc.d,p)<p[4]+r))return 4.9;
  }
  return Infinity;
 }
 return net.kiangse={ground,ceiling,places,lots,routes,trees:orchard.map(([u,v,s])=>{const {x,z}=world(u,v);return [x,z,s];})};
}
