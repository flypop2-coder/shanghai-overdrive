// Jessfield, viewed in December 1936. World axes east and south, in metres.
// 1918 campus plan and key: https://www.bnasie.eu/Asset/Source/bnBook_ID-2733_No-01.pdf#page=7
// Later survey of the retained fabric only (G8-03). Do not import the
// boundaries of the enlarged campus, replacement footbridge or Graves Hall.
// https://whlyj.sh.gov.cn/cmsres/1a/1a4769b5ccca4fe69f258cb217a463aa/d6ef3920b48ce0de4be34a048c978fd5.pdf#page=15
// Street and water controls: https://gis.sinica.edu.tw/showwmts/index.php?l=Shanghai_31580_1936&s=shanghai
// https://gis.sinica.edu.tw/showwmts/index.php?l=Shanghai_20K_1937_1&s=shanghai
import {parkLots,parkStops,parkDrives,planting,parkBed} from './jessfield-green.js';
const pi=Math.PI,axis=.234,A=Math.cos(axis),B=Math.sin(axis),road='极司非而路';
export const campus=(u,v)=>({x:-7895+A*u+B*v,z:-188-B*u+A*v});
const pair=(x,z)=>({x,z});
export const loc=(q,u,v)=>pair(q.x+q.a*u-q.b*v,q.z+q.b*u+q.a*v);
export function campusArea(x,z){
 return x> -8178&&x< -7530&&z> -780&&z<84;
}
export function footprint(x,z){
 if(x< -8182||x> -7430||z< -784||z>570)return false;
 return z<94&&x< -7530||z>=-32&&x> -8176&&z<562&&x< -7470;
}
// A pedestrian bridge only. Aligned on the gap between the old middle
// school and the gym, not the newer Huazheng bridge further upstream.
// https://www.ecupl.edu.cn/2023/1102/c13514a206550/page.htm
// https://www.shobserver.cn/wx/detail.do?id=595491
const diagonal=Math.SQRT1_2;
export const bridgeAt=(t,s=0)=>pair(-7861+diagonal*(t+s),-207+diagonal*(s-t));
export const pathY=-.058;
// The low timber ends sit flush with both gravel paths.
export function bridgeWalk(x,z){
 if(x< -7874||x> -7788||z< -280||z> -197)return;
 return bridge(x,z)?.y??pathY;
}
export const crossLength=86,trackRadius=35,trackStraight=(402.336-2*pi*trackRadius)/2;
export function bridgeHeight(t){
 const ramp=Math.min(t,crossLength-t);
 return pathY+Math.min(23,Math.max(0,ramp))*.106;
}
export function bridge(x,z){
 if(x< -7865||x> -7796||z< -272||z> -203)return null;
 const t=(x+7861-(z+207))*diagonal,s=(x+7861+z+207)*diagonal;
 if(t< -1e-8||t>crossLength+1e-8||Math.abs(s)>2.6)return null;
 return {t,s,y:bridgeHeight(t),room:1.768-Math.abs(s)};
}

// Campus coordinates are tied to the court of Schereschewsky Hall.
// The bend in the creek is digitized at lower resolution than the site plan.
// Bank-side buildings are individually fitted instead of stretching the wings.
const halls=[
 ['scholar',0,0,50.72,63.94,20.48,'怀施堂','聖約翰大學 韬奋楼 懷施堂 41号楼 大钟楼 Schereschewsky Hall','一八九五年落成，围院四周是两层课室。正门上方保留重檐钟楼。穿过门洞可进庭院。'],
 ['yen',-59,-4,44.6,54.8,12.4,'思颜堂','思顏堂 颜永京 40号楼 Yen Hall','一九〇四年落成，三面围合。楼上曾用作大会堂。'],
 ['science',49,38,24.5,37.96,15.21,'格致楼','格致室 老科学馆 科学堂 格致樓 Science Hall','一八九九年的三层科学馆，底层是连续圆拱，上两层用玻璃窗封廊。'],
 ['mann',78,79,18,41,12.136,'思孟堂','思孟樓 Mann Hall 学生宿舍','河西依着河湾走向的学生宿舍，位置参照校图第五号。'],
 ['low',-78,122,19.7,39.6,12.46,'罗氏图书馆','罗氏兄弟图书馆 紅樓 羅氏圖書館 Low Library 纪念堂','一九一六年建成。馆内可查卡片、索书，去增设的阅览处读书。'],
 ['president',-31,134,32,19,11.46,'大学办公处','校政厅 卜舫济 校长住宅 校务处','大草坪南缘的办公处和住宅，旁边小路通往校门。'],
 ['chapel',-133,76,40,16.6,13.38,'圣约翰座堂','约大礼拜堂 聖約翰座堂 Pro-Cathedral','依早期平面图在西南侧保留礼拜堂。立面和钟架为推绘。'],
 ['unionHall',-28,91,38.5,18.5,11.86,'圣约翰大学交谊室','交谊楼 交谊室 范文照 约大学生会','范文照设计的学生交谊楼，入口有圆拱，出檐下排列木椽。'],
 ['athens',-25,-97,25.64,27.496,12.54,'顾斐德纪念体育室','体育馆 顧斐德紀念體育室 健身房 Gymnasium','河西的体育馆，在通往南北宿舍的路上。'],
 ['nursery',-3,-53,39,20,11.186,'树人堂','樹人堂 宿舍','怀施堂北面的教学与宿舍区。'],
 ['burk',-89,-122,55,44,12.674,'西门堂','西門堂 圣玛利亚书院旧舍 东风楼','河湾内的老校舍，保留向西开敞的庭院。'],
 ['newScience',-7752,-259,38.4,18.7,16.22,'新科学馆','新科學館 光复西路1347号 河东科学馆','一九二三年启用。三层歇山顶校舍，一楼设阶梯教室。由学堂桥往返河西。',-.796],
 ['athletic',-7928,-587,91,183,.14,'圣约翰大学运动场','四分之一英里跑道 约大田径场 球场','河东四分之一英里环形跑道，内场为草地。跑道按图示周长和场形推绘。',.192],
 ['courts',-7683,-222,33,55,.13,'圣约翰大学网球场','草地网球 Tennis Courts','河东沿岸的网球场，北面通往大运动场。',.747],
 ['football',-7654,-344,62,97,.15,'圣约翰大学足球场','Football Field 河东球场','按早期校园图保留河东训练场。',.262]
];
// Gate school and infirmary, houses on both sides of the athletics grounds,
// former girls' school, sheds and teachers' houses near the narrow tip.
const dwellings=[
 ['clinic',39,157,13.6,22.43,8.89,'校门医务所','门房 义塾 医务室'],['house',-11,131,6.5,13,7.6],
 ['house',-117,123,25,22.31,9.27],['house',-184,129,12,17.4,8.48],
 ['house',-109,23,19.3,14.8,9.46],['house',-140,21,19,21.3,10.47],
 ['house',-130,-26,25.4,26.7,9.68,'教员住宅','河西教员宅舍'],
 ['house',-80,-69,18.17,12.64,8.963,'中华全国体育协进会旧址','体育协进会 26号楼 27号楼','一九二四年协进会曾借用校园里的住宅办公。'],
 ['house',-113,-69,18,14,9],['house',-134,-70,14,14,8],['house',-99,-157,23.4,14,7.53],
 ['house',-42,-147,14.74,23.6,9.317],['house',-83,-180,36.4,15.52,9.227],
 ['house',-129,-193,15.24,37.61,9.26],['house',-107,-213,13.6,27.83,8.129],
 ['house',-83,-223,17.583,15.29,9.8],['house',-111,-252,18.334,18.72,9.64],
 ['house',-123,-286,14.64,11.15,7.39],['house',-157,-263,14.3,12.44,8.198],
 ['house',-7887,-418,16,22.65,9.61,'河东职员住宅','河东职员住宅楼','河东运动场南侧，沿河布置的两层住宅。',-.754],
 ['house',-7856,-412,17.145,13.227,8.79,'','','',-.75],
 ['house',-7812,-367,23.6,15.123,9.248,'','','',-.75]
];
export const rooms={
 scholar:['怀施堂 · 课室','讲台、课桌与钟楼','课'],
 low:['罗氏图书馆 · 阅览室','索引、借书与阅览','书'],
 newScience:['新科学馆 · 阶梯教室','光学课与观察台','光'],
 unionHall:['交谊室 · 学生会','阅报、茶座与唱片','乐']
};
const walk=(...a)=>a.map(([x,z])=>campus(x,z));
const path=(...a)=>a.map(([x,z])=>pair(x,z));
const approach=walk([66,188],[54,168],[46,139],[26,110],[12,83],[.1,64],[0,43]);
const row=walk([-48,44],[-92,41],[-121,51],[-154,50]);
const back=walk([31,42],[31,2],[31,-14]);
const north=walk([31,-36],[-28,-36],[-50,-38],[-56,-91]);
const far=path([-7792,-277],[-7829,-319],[-7863,-367],[-7913,-417],[-7911,-480]);
const lab=[...back,bridgeAt(0),bridgeAt(crossLength),far[0]];
const runup=walk([6,90],[1,108],[-36,112],[-52,111]);
const lawn=walk([0,73],[-30,71],[-67,69],[-87,75]);
const side=walk([-97,41],[-94,-11],[-94,-49]);
const lane=walk([49,12],[69,15]);
const drives=[
 [5.2,approach],[4.3,[approach.at(-1),...row]],[4,[approach.at(-1),...lab,...far.slice(1)]],
 [3.5,[lab[2],...north]],[3.3,[back[1],...lane]],[3.3,[approach[4],...runup]],
 [3.2,[runup[0],...lawn,row[1]]],[3.4,[row[1],...side]],[3.2,walk([0,43],[0,30],[0,5],[0,-14],[0,-36])],
 [3.1,walk([-52,111],[-58,147],[-72,154],[-110,151],[-134,142],[-158,109],[-161,57])],
 [3.45,[lab.at(-1),...path([-7756,-294],[-7716,-289],[-7681,-277])]],
 [3.5,[far[4],...path([-7852,-516],[-7859,-575],[-7881,-672])]]
];
const angles={burk:pi/2,clinic:pi/2,unionHall:pi,mann:-pi/2,science:-pi/2,low:pi/2};
const lawns= new Set(['courts','athletic','football']);
export const gardens=[[7.55,4,6.42,17.7],[10.38,53,12.86,9.52],[7.52,39,6.88,3.58]];
export function estate(q,u,v,r=0,alt=0){
 const a=Math.abs(u),b=Math.abs(v),{w,d,h,key}=q;
 if(a>w/2+r||b>d/2+r)return 0;
 if(lawns.has(key))return 0;
 if(q.park)return parkBed(q,u,v,r,alt);
 if(key==='scholar'){
  if(a<w*.5-11.8-r&&b<d*.5-12.54-r)return 0;
  if(alt<4.22&&a<2.674-r)return 0;
  if(a<3.9+r&&v>d*.5-10-r)return h;
 }
 if(key==='yen'&&a<w*.5-10.28-r&&v<d/2-12.2-r)return 0;
 if(key==='burk'&&u<w/2-11.32-r&&b<d/2-10.65-r)return 0;
 const edge=Math.max(0,Math.min(w/2-a,d/2-b));
 return h-(key==='scholar'?7.33:0)-Math.max(0,2.8-edge*.45);
}
export function jessfield(net,parcel,slots){
 const lots=[],places=[],views=[],byKey=new Map(),routes=[];
 const park=net.plan.parks.find(q=>q[0]==='兆丰公园')[1];
 const within=(x,z)=>net.garden(x,z)===park||campusArea(x,z);
 const gate=net.gates.find(q=>q.label==='兆丰公园');
 function reserve(spec,isPark=false){
  const [key,u,v,w,d,h,label,alias,desc,absolute]=spec;
  const pos=absolute===undefined?campus(u,v):pair(u,v);
  const q=parcel(pos.x,pos.z,absolute??axis,w,d,{h,key,type:key,reserved:true,jess:true,park:isPark,name:label});
  slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(w,d)*.5+16);
  lots.push(q);if(key!=='house')byKey.set(key,q);
  return q;
 }
 const e=net.edges.find(e=>e.name===road&&e.x===-7742);
 const car=net.place({e,d:e.len-12},1);
 const doorStop=net.place({e,d:e.len-13},1);
 const lead=[pair(-7778,-26),...approach];
 function watch(label,alias,desc,pos,aim,tilt=.104,fov=62,match,way=[],inPark=false){
  const stop=inPark?gate.stop:car,heading=Math.atan2(aim.x-pos.x,aim.z-pos.z);
  const name=stop.e.name;
  views.push({...stop,name,road:name,label,alias,desc,jess:true,boulevard:true,siteCenter:match||aim,facade:aim,
   approach:way,stroll:{...pos,heading,pitch:.1,streetView:{heading,tilt,fov}}});
 }
 for(const spec of [...halls,...dwellings]){
  const q=reserve(spec);
  if(!q.name)continue;
  const [key,,,,,,label,alias,desc]=spec;
  const angle=q.angle+(angles[key]||0);
  const depth=(angles[key]===pi/2||angles[key]===-pi/2)?q.w/2:q.d/2;
  const outside=r=>pair(q.x+Math.sin(angle)*(depth+r),q.z+Math.cos(angle)*(depth+r));
  const pos=outside(2.276),front=outside(0);
  const site={...doorStop,boulevard:true,jess:true,road,name:road,label,alias:alias||'',front,angle,siteCenter:q,
   facade:front,desc:desc||'校图所标的教学与居住建筑，窗式、层高及门廊为推绘。',approach:lead,
   stroll:{...pos,heading:angle+pi,pitch:-.44,lookUp:.174}};
  if(rooms[key]){
   const [title,event,mark]=rooms[key];
   site.approach=key==='newScience'?[...lead,...lab]:key==='unionHall'?[...lead.slice(0,-2),runup[0],lawn[0],lawn[1]]:
    key==='low'?[...lead.slice(0,-2),...runup]:lead;
   Object.assign(site,{id:key,title,event,mark,door:{...pos,heading:angle+pi},exit:{...outside(2.88),heading:angle},reach:0});
  }
  places.push(site);
 }
 for(const [label,alias,desc,u,v,key,tilt,fov]of [
  ['圣约翰大学','约大 聖約翰大學 华东政法大学 华政 万航渡路1575号 圣约翰书院','由极司非而路进校。大草坪北面是怀施堂，经侧道可上学堂桥。',1,80,'scholar',.15,52],
  ['怀施堂中庭','韬奋楼内院','走过钟楼下的门洞，回望上下两层外廊。',3,-9,'scholar',.226,68],
  ['思颜堂街景','思颜堂南面','从草坪西北角看思颜堂。',-44,57,'yen',.135,57],
  ['格致楼拱廊','格致楼街景','在怀施堂旁看科学馆的半圆形拱廊。',31,7,'science',.186,68],
  ['交谊室门廊','交谊楼门楼','从草坪望向交谊室。',-20,52,'unionHall',.16,62]
 ]){
  const q=byKey.get(key);
  watch(label,alias,desc,campus(u,v),key==='scholar'?loc(q,0,q.d*.5):q,tilt,fov,q);
 }
 watch('学堂桥','華政橋 华政桥 校园桥 约大木桥','一九三四年建成的人行木桥。步行过桥可到新科学馆。',bridgeAt(-3),bridgeAt(76),.025,63,bridgeAt(43));
 watch('新科学馆河景','河东实验楼','临河看一九二三年的三层新科学馆。',pair(-7782,-262),byKey.get('newScience'),.16,66);
 for(const spec of parkLots)reserve(spec,true);
 for(const stop of parkStops){
  const [label,alias,desc,x,z,key,tilt,fov]=stop,q=byKey.get(key);
  watch(label,alias,desc,pair(x,z),q,tilt,fov,q,[],true);
 }
 for(const [width,points]of [...drives,...parkDrives]){
  routes.push({width,line:points.flatMap(p=>[p.x,p.z])});
 }
 function ground(x,z,best){
  if(!footprint(x,z)||!within(x,z))return best;
  const deck=bridge(x,z);
  if(deck)return deck.room;
  if(net.wet(x,z))return Math.min(best,-1);
  const u=Math.abs(A*(x+7895)-B*(z+188)),v=A*(z+188)+B*(x+7895);
  if(u<18&&v> -6&&v<60)for(const [X,Z,w,d]of gardens){
   if(Math.abs(u-X)<w*.5+.289&&Math.abs(v-Z)<d*.5+.289)return -1;
  }
  best=Math.max(best,1.15);
  for(const q of slots.at(x,z)){
   if(!q.jess)continue;
   const u=(x-q.x)*q.a+(z-q.z)*q.b,v=(z-q.z)*q.a-(x-q.x)*q.b;
   if(estate(q,u,v,.235)>0)return -1;
  }
  return best;
 }
 return net.jess={park,lots,views,places,routes,byKey,ground,gate,trees:planting(net,lots,routes,park)};
}
