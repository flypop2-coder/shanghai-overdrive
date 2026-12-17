// Distances measured west from each junction in the period street graph.
// Building allocation uses the 1936 plan and the later 1939 parcel index;
// the latter does not establish who traded at that address before the war.
// https://gis.sinica.edu.tw/shanghai/
// https://www.thepaper.cn/newsDetail_forward_18832593
// https://www.ccphistory.org.cn/shds/shhm/content/ffdbb6fd-049e-4e10-83b5-41f36aa79f10.html
import {signedMargin} from './nanking-plan.js';
const pi=Math.PI;
export function point(q,u,v){
 return {x:q.x+q.a*u-q.b*v,z:q.z+q.b*u+q.a*v};
}
const foo='福州路',hankow='汉口路';
// Road segment start, side (+ north), frontage start/end, depth, floors,
// roof, street corner sign, relief of the entrance, index and gazetteer.
const survey=[
 [-1127,1,108,146,35,14,49.98,-1,14,'metropole','都城饭店','Metropole Hotel 新城饭店 江西路180号','东侧两幢姊妹楼隔街相对。花岗石门框上方的浅色墙身逐级退台。'],
 [-1127,-1,107,143,37,14,50,1,14,'hamilton','汉弥尔登大楼','汉弥尔顿大楼 汉密尔登 福州大楼 Hamilton House','东南角设公寓和办公用房。转角主入口朝向街心，两翼低于中央。'],
 [-1280,-1,13,59,44,18,71,-1,16,'development','建设大楼','建设大厦 Development Building 中国建设银公司 美国总领事署','1936 年建成的西南角新楼。两层花岗石基座之上，黑色窗框和竖向窗间墙一直延伸到退台。'],
 [-1280,-1,62,97,26.2,7,28.2,0,0,'american','美国总会','美國總會 花旗总会 American Club','福州路上的美侨俱乐部。七层棕色面砖建筑，底层三开间门廊，二层设阳台。'],
 [-1427,-1,10.3,40.6,18.7,5,21.8,-1,4.9,'chunghwa','中华书局','中華書局 棋盘街 棋盤街 中华书局总发行所 陆费逵','棋盘街西南角的发行所，南邻商务印书馆。店内可翻阅出版目录、选书和包书。'],
 [-1427,1,29,47,13.5,4,16.47,0,0,'editors','开明书店编辑部','福州路272弄3号 开明书店编辑所','沿门市西侧的里弄走到编辑部。北面的四层小楼与临街门市分开。'],
 [-1427,1,32.4,38.9,8,2,8.15,0,0,'kwe','开明书店','開明書店 开明书局 福州路268号 福州路278号','福州路北侧的二层门市部，编辑部在后方弄内。'],
 [-1546,1,63.4,83,23.6,3,12.8,0,0,'paperhouse','福州路纸号','纸庄 笺扇 文房四宝','书局之间也有出售纸张与文具的窄面店铺。'],
 [-1546,-1,17.2,45.1,17,3,13.1,-1,7.8,'dispensary','中西大药房','Great China Dispensary 山东路药房 望平街口药房','山东路口的药房。玻璃橱窗朝向福州路，门设在圆角处。'],
 [-1634,1,9.7,42.1,35.4,3,25.64,1,4.96,'tahTung','大东书局','大東書局 时报馆旧址 時報館 小白楼 福州路310号','原时报馆的三层小白楼。东南角八角塔楼有挑台和飞檐，楼顶设有花园。'],
 [-1634,1,62.3,102.2,32.3,4,17.8,0,0,'worldBook','世界书局','世界書局 怀远里 红屋 福州路390号 沈知方','红色门面与通长招牌，按原先的四层楼配置。进门可看童书、教材和装订间。'],
 [-1634,-1,107.1,143.3,38,5,20.6,0,0,'wu','吴宫饭店','吳宮飯店 福州路饭店','福建路东侧的旅店与餐厅，街面上方有挑檐。'],
 [-1887,1,15.1,48.9,36.2,4,18,1,4,'shih','时报馆','時報館 浙江路 小花园','时报馆从山西路口的塔楼迁到浙江路一带。报纸陈列在门口的报栏中。'],
 [-1887,-1,18.2,61.3,29,3,13.3,-1,4,'dankwei','丹桂第一台旧址','湖北路 大新街 丹桂戏院 丹桂第一臺','大新街口的老戏院已停业。沿街按改作商铺后的样貌推绘。'],
 [-2210,-1,8.5,52.2,50.2,4,22.74,-1,12.8,'tienchan','天蟾舞台','天蟾舞臺 大新舞台 福州路701号 云南路 京剧 生死恨','从云南路口的弧形门厅入场。楼座绕着池座展开，台上可看开幕和戏曲身段。'],
 [-2210,-1,57,101,24,5,21.7,1,6,'greatChina','大中华饭店','大中華飯店 西藏路 虞洽卿路','福州路西头、跑马厅对面的旅馆，东邻天蟾舞台。'],
 [-1568,-1,15.1,48,31,5,22.2,-1,4.62,'shenbao','申报馆','申報館 申报 望平街 汉口路309号 史量才','从汉口路与山东路交界的东北门进入印刷工场，找铅字、校样，再看卷筒纸轮转机。',hankow],
 [-1462,1,68,97.1,32,4,17.5,-1,3.63,'sinwan','新闻报馆','新聞報 漢口路274號 望平街 新闻报','汉口路北侧、望平街口的报馆，与申报馆隔街相望。',hankow],
 [-1568,1,8.4,70,54,0,1.64,-1,2.65,'burial','山东路公墓','山東路公墓 外国坟山 Shantung Road Cemetery','汉口路以北的老公墓。行道树后是低墙、石碑和尖顶礼拜堂。',hankow],
 // The east-facing façades below use the southbound section of Honan and
 // Shantung Roads. Distances are still taken from the first survey point.
 [-1410,-1,8.25,29.8,32,5,21.58,0,0,'commercial','商务印书馆发行所','商務印書館 河南路211号 棋盘街 商务印书馆总发行所','与中华书局毗邻，面朝河南路。此处办理本埠和外埠发售，印刷厂另设。','河南路'],
 [-1541,-1,3,34,64,6,25.8,0,0,'lester','仁济医院','仁濟醫院 雷士德医院 Lester Hospital 施医院 山东路145号','1932 年启用的六层院楼，病房沿长翼展开。临街主入口在山东路。','山东路']
];
// Each frontage interval is divided into separate tenancies; no invented
// occupants are assigned to the unconfirmed bays on the later directory.
const rows=[
 [-1127,1,15,104,8],[-1127,-1,11,104,9],[-1280,-1,101,141,5],
 [-1427,1,11,31.9,3],[-1427,1,44,110,10],[-1427,-1,44,117,12],
 [-1546,1,8,61,8],[-1546,-1,48,87,6],
 [-1634,1,44,60,2],[-1634,1,105,181,9],[-1634,-1,5,103,14],[-1634,-1,146,176,4],
 [-1818,1,14,64,6],[-1818,-1,10,62,6],
 [-1887,1,51,146,12],[-1887,-1,65,149,11],
 [-2031,1,11,81,8],[-2031,-1,15,71,6],[-2109,1,2,33,4],[-2109,-1,8,34,3],
 [-2149,1,9,57,6],[-2149,-1,11,57,6],[-2210,1,12,108,13]
];
const roomData={
 commercial:['商务印书馆 · 河南路发行所','选样、书目与外埠发售','商'],
 chunghwa:['中华书局 · 棋盘街发行所','选书、看图与包书','书'],
 worldBook:['世界书局 · 红屋','教材、儿童读物和装订','册'],
 shenbao:['申报馆 · 印刷工场','铅字架、校样与轮转机','报'],
 tienchan:['天蟾舞台 · 观众厅','戏单、池座与开场','戏'],
 metropole:['都城饭店 · 大堂','接待处、房牌和会客间','店']
};
const towers=new Set(['metropole','hamilton','development']);
export function height(q,n){
 const {key,floors}=q;
 const base=key==='development'?5.3:4.59;
 if(!n)return 0;
 return base+(q.h-base-.71)*(n-1)/(floors-1);
}
export function rings(q){
 // Tower centre stays over the corner as the two office wings recede.
 const bands=q.key==='development'?[[8,1],[11,.82],[14,.697],[17,.59],[18,.5]]:
  [[q.key==='hamilton'?9:8,1],[11,.782],[13,.607],[14,.49]];
 let start=0;
 return bands.map(([n,f])=>{
  const ring=outline(q,f),b={ring,n,start,bottom:height(q,start),top:height(q,n)};
  start=n;return b;
 });
}
function outline(q,f=1){
 const W=q.w/2,D=q.d/2,c=q.corner||1,R=q.cut;
 const x=c*(W-2*W*f),z=D-2*D*f;
 const pts=[[x,z],[x,D]];
 const curved=towers.has(q.key),rounded=['dispensary','tienchan','greatChina'].includes(q.key);
 if(R){
  const n=curved?7:rounded?9:1;
  for(let i=0;i<=n;i++){
   const t=i*pi/(2*n);
   const dx=rounded?1-Math.sin(t):Math.cos(t),dz=rounded?1-Math.cos(t):Math.sin(t);
   pts.push([c*(W-R*dx),D-R*dz]);
  }
 }else pts.push([c*W,D]);
 pts.push([c*W,z]);return pts;
}
export function roof(q,u,v,pad){
 if(signedMargin(q.polygon,u,v)>pad)return 0;
 if(q.tiers){
  for(let i=q.tiers.length-1;i>=0;i--){
   const b=q.tiers[i];
   if(signedMargin(b.ring,u,v)<=pad)return b.top+.68;
  }
 }
 if(q.key==='burial'){
  if(Math.abs(u+11)<5.5+pad&&Math.abs(v+6)<9+pad)return 10.2-Math.abs(u+11)*.8;
  return signedMargin(q.polygon,u,v)>-1-pad?1.64:0;
 }
 if(q.key==='tahTung'){
  const r=Math.hypot(u-q.w/2+5,v-q.d/2+5);
  return r<4.5+pad?25.64-r*1.12:13.94;
 }
 if(q.key==='tienchan')return 18.77+3.97*Math.sqrt(Math.max(0,1-(2*u/q.w)**2));
 return q.h;
}
export function foot(q){
 const i=Math.ceil(q.polygon.length/2);
 const [x,z]=q.polygon[i-1],[X,Z]=q.polygon[i];
 return q.cut?[(x+X)/2,(z+Z)/2]:[0,q.d*.5];
}
export function bookStreet(net,parcel,slots){
 const places=[],lots=[],routes=[],trees=[];
 function plot(X,side,l,r,d,floors,h,corner,cut,key,name,alias,desc,street=foo){
  const e=net.edges.find(o=>o.name===street&&o.x===X);
  const mid=(l+r)*.5,ang=Math.atan2(e.v*side,-e.u*side);
  const z0=side*(e.w*.5+4.1+d*.5+(key==='editors'?24:0));
  let x=e.x+mid*e.u-e.v*z0,z=e.z+mid*e.v+e.u*z0;
  let yaw=ang;
  if(key==='lester'){
   // The long ward block is parallel to Foochow, set back from Shantung.
   yaw=pi/2+.312;
   x=e.x+mid*e.u-Math.sin(yaw)*(d/2+12.23);
   z=e.z+mid*e.v-Math.cos(yaw)*(d/2+12.23);
  }
  const q=parcel(x,z,yaw,r-l,d,{key,name,h,floors,corner,cut,reserved:true,foochow:true,sector:X});
  q.polygon=outline(q);
  if(towers.has(key))q.tiers=rings(q);
  slots.add(q,x,z,x,z,Math.hypot(q.w,d)*.5+16);lots.push(q);
  if(!name)return;
  const [u,v]=foot(q),front=point(q,u,v),angle=yaw+corner*pi/4;
  const shift=k=>({x:front.x+Math.sin(angle)*k,z:front.z+Math.cos(angle)*k});
  // Car and pedestrian share the surveyed address. A diagonal door
  // opens onto a splayed pavement, never onto the vehicle lane.
  const near=shift(2),station=key==='editors'?41.44:Math.max(l+2,Math.min(r-2,(near.x-e.x)*e.u+(near.z-e.z)*e.v));
  // Keep the parked saloon out of the walking camera's line of sight.
  const parking=key==='editors'?station:station+(station>e.len*.59?-7:7);
  const bay=net.place({e,d:parking},-side);
  const k=side*(e.w/2-1.82);
  bay.x=e.x+bay.d*e.u-e.v*k;bay.z=e.z+bay.d*e.v+e.u*k;
  const curb={x:e.x+station*e.u-e.v*side*(e.w*.5+1.31),z:e.z+station*e.v+e.u*side*(e.w*.5+1.31)};
  const marker={...bay,label:name,alias,desc,foochow:true,boulevard:true,siteCenter:q,
   name:street,road:street,angle,front,facade:front,approach:[curb]};
  const spec=roomData[key];
  if(spec){
   const [title,event,mark]=spec;
   Object.assign(marker,{id:key,title,event,mark,door:{...near,heading:pi+angle},reach:0,exit:{...shift(2.22),heading:angle}});
   routes.push([curb.x,curb.z,near.x,near.z]);
  }
  const pos=shift(spec?4.79:3.32);
  marker.stroll={...pos,heading:angle+pi,pitch:-.87,lookUp:.214};
  if(key==='editors'){
   const gate=point(q,-3.44,q.d*.5+11.3);
   marker.approach.push(gate);
   routes.push([curb.x,curb.z,gate.x,gate.z,pos.x,pos.z]);
  }
  places.push(marker);
  if(key==='burial'){
   for(const [i,j]of [[-21,7],[-24,-17],[25,-12],[22,11],[7,-16],[6,18],[-14,17]]){
    const t=point(q,i,j);trees.push([t.x,t.z,.79]);
   }
  }
 }
 for(const row of survey)plot(...row);
 for(const [X,s,l,r,N] of rows){
  for(let i=0;i<N;i++){
   const w=(r-l)/N,seed=Math.abs(X+s*13+17*i),depth=14+(seed%9)*.51;
   const floors=seed%11<2?2:seed%5===0?4:3;
   plot(X,s,l+w*i+.043,l+w*(i+1)-.043,depth,floors,4.9+(floors-1)*3.32,0,0,'row');
  }
 }
 // The doorstep and the view of the whole façade need separate
 // stopping places. Use a pavement across the intersection for the latter.
 const views=[];
 for(const [key,d,label,desc] of [
  ['tienchan',33,'天蟾舞台街景','从福州路对面望向弧形戏牌和云南路转角。'],
  ['chunghwa',30,'棋盘街书市','看中华书局转角和河南路的发售门面。'],
  ['shenbao',36,'望平街报馆街景','隔着汉口路看申报馆和山东路。'],
  ['metropole',43,'福州路圆形街口','从建设大楼一侧望都城饭店和工部局。'],
  ['development',45,'建设大楼街景','在江西路对面看新落成的十八层高楼。'],
  ['tahTung',30,'四马路书街','看大东书局白楼、转角塔和沿街小铺。'],
  ['worldBook',19.6,'红屋街景','从街南看世界书局通长的红色门面。']
 ]){
  const target=places.find(o=>o.siteCenter.key===key);
  const {angle,front}=target;
  const x=front.x+d*Math.sin(angle),z=front.z+d*Math.cos(angle);
  const hit=net.nearest(x,z),e=hit.e;
  const sign=(x-hit.x)*e.v-(z-hit.z)*e.u>0?1:-1;
  const bay=net.place({e,d:hit.d+(hit.d>e.len/2?-7:7)},sign);
  const curb={x:e.x+bay.d*e.u+sign*(e.w/2+1.17)*e.v,z:e.z+bay.d*e.v-sign*(e.w/2+1.17)*e.u};
  bay.x=e.x+bay.d*e.u+sign*(e.w/2-1.831)*e.v;bay.z=e.z+bay.d*e.v-sign*(e.w/2-1.831)*e.u;
  const high=Math.atan2(target.siteCenter.h-1.64,d),low=Math.atan2(-1.64,d);
  const elevation=(high+low)*.5;
  const streetView={heading:angle+pi,tilt:elevation,fov:Math.max(51,(high-low)*180/pi+10)};
  views.push({...bay,label,desc,name:e.name,road:e.name,alias:target.label+'全景',boulevard:true,front,
   foochow:true,siteCenter:{x,z},approach:[curb],stroll:{x,z,heading:angle+pi,pitch:-.59,streetView}});
 }
 const editorial=lots.find(q=>q.key==='editors');
 function ground(x,z,best){
  if(x< -2355||x> -1090||z< -1416||z> -756)return best;
  const editor=editorial;
  const a=(x-editor.x)*editor.a+(z-editor.z)*editor.b,b=(z-editor.z)*editor.a-(x-editor.x)*editor.b;
  if(a> -5.59&&a<3&&b>6.7&&b<31.92)best=Math.max(best,1);
  for(const q of slots.at(x,z)){
   if(!q.foochow)continue;
   const u=(x-q.x)*q.a+(z-q.z)*q.b,v=(z-q.z)*q.a-(x-q.x)*q.b;
   if(Math.abs(u)>q.w/2+6||Math.abs(v)>q.d/2+6)continue;
   const d=signedMargin(q.polygon,u,v);
   if(d<0)return d;
   if(v>q.d/2-q.cut-2||Math.abs(u)>q.w/2-1)best=Math.max(best,Math.min(d,1));
  }
  return best;
 }
 return net.foochow={places,lots,routes,trees,ground,views};
}
