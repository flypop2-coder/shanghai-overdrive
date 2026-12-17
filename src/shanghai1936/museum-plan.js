// The four corners at Peking, Paifoo, Hongkong and Soochow Roads are the
// controls. Dimensions between the corners are interpolated from the 1936
// street plan and the 1939 trade sheet. The latter is not a 1936 tenant list.
// https://gis.sinica.edu.tw/showwmts/index.php?l=Shanghai_31580_1936&s=shanghai
// https://gis.sinica.edu.tw/showwmts/index.php?l=shanghai_1939&s=shanghai
// https://www.shanghaisights.com/zh/paths/bund-origin/
// https://www.shobserver.cn/wx/detail.do?id=890529
import {pose} from './network.js';
import {point} from './foochow-plan.js';
const pi=Math.PI,M='博物院路',Y='圆明园路',H='香港路',P='北京路',R='仁记路',B='倍福路',S='四川路';
// The long axis is the street frontage. Front faces the local +z direction.
// key, road, point on street, outward normal (E N S W), width, depth, floors,
// eaves, number of bays, name, aliases and the note for the map.
const list=[
 ['andrews',P,-1222,-1860,'S',33.5,21.7,3,14.4,9,'美丰洋行','美豐洋行 美丰大楼 北京东路100号 北京东路114号 通和洋行',
  '北京路转角的三层洋行。沿街是连续拱廊和三处山花，楼上为住宅。'],
 ['arnhold',Y,-1192,-1918,'E',23.93,23.842,4,17.58,7,'安培洋行','安培洋行大楼 圆明园路97号',
  '清水红砖立面。三层中间是向外挑出的圆弧窗，两端为露台。'],
 ['apartments',Y,-1198,-1953,'E',32.5,23.72,4,17.26,7,'圆明园公寓','圓明園公寓 圆明园路115号',
  '倍福路口以南的公寓。临街窗洞、转角与檐线参考街景推绘。'],
 ['youth',Y,-1205,-2008.2,'E',22.049,29.46,9,33.45,7,'女青年会大楼','女青会 中华基督教女青年会全国协会 圆明园路55号 圆明园路133号 女青年會全國協會 YWCA 画展',
  '李锦沛设计。六层以上逐层后退，门楣、莲瓣和窗下回纹采用中式装饰。进楼可到四层参观一九三六年春季画展的回顾展。'],
 ['somekh',Y,-1209,-2030.92,'E',20.02,22.26,7,27.38,7,'沙弥大楼','哈密大楼 沙咪大楼 沙彌大樓 圆明园路149号 Somekh Building',
  '女青年会以北的办公楼。沿用早期七层主体，不纳入后加楼层与战后报社。'],
 ['missions',Y,-1213,-2054.6,'E',25.42,22.03,6,24.43,8,'协进大楼','协进会 中华全国基督教协进会 協進 圆明园路169号 Missions Building',
  '两对门柱围出入口。三楼有协进会的办公室、会议室与展览室，出版与建筑机构也在此办公。'],
 ['lyceum',Y,-1217,-2079,'E',20.07,20.17,5,21.06,6,'兰心大楼','蘭心大樓 圆明园路185号 Lyceum Building',
  '香港路口有小塔的砖石建筑。这里保留兰心的旧名，演出剧院已经迁到蒲石路。'],
 ['ras',M,-1275,-1931.6,'W',19.42,31.1,6,24.7,5,'亚洲文会大楼','上海博物院 亚洲文会博物院 亞州文會 亞洲文會 伍连德讲堂 虎丘路20号 虎丘路 上海外滩美术馆 皇家亚洲文会 北中国支会 RAS Museum Road',
  '一九三三年分批开放。二楼讲堂、三楼图书馆、四五楼博物院，六楼办公室。门前的三道券门和八角窗朝向博物院路。'],
 ['industrial',P,-1304,-1860,'S',36.45,30.22,6,25.62,7,'中国实业银行','中国实业银行总行 中实大楼 中實大樓 大英书信馆 北京东路130号',
  '北京路口的花岗石基座和青铜拉门。总行一九三二年迁来上海，塔上刻有一九二九年。'],
 ['bankers',H,-1327,-2089,'N',29.98,35.45,5,23.41,7,'上海银行公会','上海銀行公會 银行俱乐部 香港路59号 银行公会大楼',
  '一九二五年落成，过养默设计。香港路一面竖立四根约十米高的科林斯式柱。'],
 ['ymca',M,-1267,-2116,'E',28.15,28.52,6,23.84,11,'青年协会大楼','中华基督教青年会全国协会 虎丘公寓 青年会大楼 虎丘路131号 YMCA',
  '博物院路北段的青年会办公楼。立面向内凹，玻璃方格门前有两根圆柱。'],
 ['abraham',P,-1122.73,-1858,'N',123.87,19.06,5,22.47,32,'益丰洋行','益豐洋行 益丰大楼 北京东路31号 北京东路91号 Abraham Building',
  '北京路南侧绵延约一百二十四米的红砖长楼，分段山花、拱窗和折线坡屋顶。'],
 ['gibb',R,-1240,-1733,'S',35.73,30.26,3,14.2,7,'仁记洋行','仁記洋行 仁记大楼 滇池路100号 Gibb Livingston 茶叶 出口',
  '到仁记路转角看尖锥塔顶，沿红砖券廊进楼。可以看茶样、核对装箱单和办理托运。'],
 ['bankersClub',H,-1299,-2092,'N',22.17,34.78,4,18.678,5,'银行公会俱乐部','香港路 银行公会附楼',
  '公会东侧的俱乐部，沿街轮廓依行号图推绘。'],
 ['lyceumStore',M,-1274,-2073,'W',24.98,14.36,3,13.682,5,'兰心栈房','兰心货栈 Lyceum Godown',
  '香港路南的栈房，与圆明园路的办公楼背靠背。库门、吊货装置据同类建筑推绘。'],
 ['museumStore',M,-1274,-2043,'W',32.87,16.372,3,13.86,7,'博物院路栈房','货栈 Museum Godown',
  '博物院路的仓储建筑。楼层和货物陈设为推绘。'],
 ['bStore',M,-1274,-2014.25,'W',19.652,16.38,3,13.73,4,'英商货栈','BM Godown',
  '从街边看货门和吊货梁，向南通往倍福路。仓库名称及立面为推绘。'],
 ['bethel',M,-1274,-1964.38,'W',10.973,18.614,4,16.81,6,'倍福路转角楼','博物院路五十号',
  '以街图南面的圆角楼和通向女青年会的短街定位。楼层与商户为推绘。']
];
const programs={
 ras:['亚洲文会 · 门厅','讲堂、图书馆与博物院','博'],
 youth:['女青年会 · 门厅','藻井门厅和四楼画展','画'],
 industrial:['中国实业银行 · 营业厅','存折、算盘与柜台','银'],
 gibb:['仁记洋行 · 贸易部','样茶、绸样和货单','茶'],
 capitol:['光陆大戏院 · 观众厅','电影、包厢和放映室','映']
};
// Keep the 1932 pair connected on Hongkong Road, with the light well
// opening towards the cinema. The two wings have different floor counts.
// https://www.daowen.com/lilun/1862373.html
export const split=6.32;
// The lower and upper pitches meet at the same shoulder used by the mesh.
export const roofShoulder=5.734;
export function mansard(depth,z){
 const e=depth/2,r=roofShoulder;
 return z<=r?3.538-(3.538-2.277)*z/r:2.277*Math.max(0,(e-z)/(e-r));
}
export function mass(q,u,v,pad=0){
 const x=Math.abs(u),z=Math.abs(v),a=q.w/2,d=q.d/2;
 if(x>a+pad||z>d+pad)return 0;
 switch(q.key){
  case 'pressPair':return x<split-pad?v<1.72-pad?0:21.95:u>0?v<-3.42-pad?22.4:25.6:29.93;
  case 'youth':return 22.35+3.7*Math.max(0,Math.min(3,Math.floor((d-v+pad)/2.02)));
  case 'gibb':{
   const r=Math.hypot(u-a+3.32,v-d+3.313);
   return r<3.815+pad?19.713+Math.max(0,5.93-r*1.55):q.h;
  }
  case 'ras':return x<3.024+pad&&v>d-4.08-pad?27.41:q.h;
  case 'lyceum':return Math.abs(u-a+2.921)<2.52+pad&&v>d-5.8-pad?q.h+3.65:q.h;
  case 'industrial':return x<5.117+pad&&v>d-6.35-pad?q.h+2.377:q.h;
  case 'abraham':return q.h+mansard(q.d,z);
  case 'ymca':return x<a*.452-pad&&z<d*.41-pad?0:q.h;
  default:return q.shop>=29?q.h+1.128*Math.max(0,1-z/d):q.h;
 }
}
const facing={E:1,W:-1,N:-1,S:1};
export function district(net,parcel,slots,creek){
 const lots=[],places=[],views=[],byKey=new Map();
 function add(q){
  lots.push(q);if(q.name)byKey.set(q.key,q);
  slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(q.w,q.d)*.5+18);
 }
 function door(q,road,front,name,alias,desc,id=q.key){
  const {e,d,x,z,dist}=net.nearest(front.x,front.z,road),s=Math.sign((front.x-x)*e.v-(front.z-z)*e.u);
  const angle=Math.atan2(x-front.x,z-front.z),stop=pose(e,d,s,e.w/2-2.122);
  const near=pose(e,d,s,e.w*.5+1.951);
  const stroll={...near,heading:angle+pi,pitch:-.451,lookUp:.178};
  const site={...stop,e,d,sign:s,name:road,road,label:name,alias,desc,angle,front,facade:front,siteCenter:q,
   museum:true,boulevard:true,reach:dist-e.w/2,approach:[],stroll};
  if(programs[id]){
   const [title,event,mark]=programs[id];
   Object.assign(site,{id,title,event,mark,door:stroll,exit:{...near,heading:angle}});
  }
  places.push(site);return site;
 }
 function lot(row,extra=false){
  const [key,road,x,z,face,w,d,f,h,n,name,alias,desc]=row;
  const hit=net.nearest(x,z,road),e=hit.e,s=facing[face]*Math.sign(face==='E'||face==='W'?e.v:-e.u);
  const angle=Math.atan2(s*e.v,-s*e.u);
  const front=pose(e,hit.d,-s,e.w*.5+3.911);
  const center=pose(e,hit.d,-s,e.w*.5+3.911+d*.5);
  const q=parcel(center.x,center.z,angle,w,d,{key,museum:true,reserved:true,h,n,f,name,road});
  add(q);
  if(!extra)door(q,road,front,name,alias,desc);
  return q;
 }
 for(const row of list)lot(row);
 // The pre-existing placeholder along Hongkong Road occupied the shared
 // building plot. Retain just one registered footprint for the two wings.
 const pair=creek.lots.find(q=>q.key==='pressPair');
 pair.museum=true;
 byKey.set('pressPair',pair);
 for(const [s,key,name,road,alias]of [[1,'baptist','真光大楼',Y,'圆明园路209号 浸会书局 真光杂志 邬达克'],[-1,'literature','广学大楼',M,'虎丘路128号 廣學大樓 广学会']]){
  const a=point(pair,s*pair.w/2,0);
  const site=door(pair,road,a,name,alias,'邬达克设计的连通办公楼。圆明园路一侧是浸会书局的真光大楼，博物院路一侧是广学会的广学大楼。',key);
  site.siteCenter={...a,name};byKey.set(key,site.siteCenter);
 }
 // Other trade-front parcels, yards and terraces. The division of the
 // block west of Museum Road preserves the narrow east-west passages.
 const sideRows=[
  [Y,-1205,-1762,'W',20,19.1,4,6],
  [Y,-1202,-1785,'W',20.32,30.6,3,6],
  [M,-1274,-2030,'E',21.64,17.04,5,6],
  [M,-1274,-1995.1,'E',16.2,15.4,3,4],
  [M,-1274,-1970,'E',13.4,15.9,3,4],
  [M,-1274,-1943,'E',14.62,15.77,3,4],
  [M,-1274,-1917,'E',16.65,16.3,3,5],
  [M,-1274,-1949,'W',12.76,18.1,3,4],
  [M,-1274,-1909,'W',18.91,24.7,6,5],
  [M,-1274,-1885.7,'W',23.94,25.96,5,5],
  [Y,-1199,-1808,'W',20.33,26.334,4,6],
  [Y,-1203,-1780,'E',21.77,22.26,4,5],
  [Y,-1200,-1804,'E',21.64,18.886,4,6],
  [P,-1216,-1860,'N',21.78,24.26,4,5],
  [P,-1240,-1860,'N',23.6,24.587,3,6],
  [P,-1260.6,-1860,'N',14.58,28.94,4,4],
  [P,-1286,-1862,'N',23.58,22.81,4,6],
  [P,-1306.4,-1859,'N',14.85,18.52,4,5],
  [S,-1379,-2003,'E',20,27,4,6],
  [S,-1371,-1976,'E',26.45,22,4,6],
  [S,-1362,-1948,'E',26.69,22,3,6],
  [S,-1352,-1917,'E',24.1,21,4,6],
  [S,-1344,-1890,'E',23.61,18.3,3,6],
  [S,-1313,-1790,'W',12.91,26,4,4],
  [S,-1306,-1778,'W',11.67,21,3,4]
 ];
 for(const [i,[street,x,z,s,w,d,f,n]]of sideRows.entries()){
  const q=lot(['front'+i,street,x,z,s,w,d,f,1.35+3.54*f,n],true);
  q.shop=i;
 }
 for(const [i,[x,z,w]]of [[-1328,-2025,52],[-1325,-1995,46],[-1322,-1970,39],[-1318,-1942,32],[-1314,-1916,24]].entries()){
  for(const s of [-1,1])add(parcel(x,z+s*5.32,pi,.998*w,8.657,{key:'lane'+i+s,shop:i+29,museum:true,reserved:true,f:2,n:Math.round(w/4.686),h:8.47}));
 }
 const cinema=creek.places.find(o=>o.siteCenter?.key==='capitol');
 const c=door(cinema.siteCenter,cinema.road,cinema.front,cinema.label,cinema.alias+' 光陆戏院 虎丘路146号',
  '苏州路转角的光陆大戏院。池座、楼座及东西八间包厢共九百七十四席，场内放映原创短片。','capitol');
 byKey.set('capitol',cinema.siteCenter);
 // The old quayside pin remains the same object for saved street tours.
 Object.assign(cinema,c);places.pop();
 function watch(label,alias,road,x,z,key,tilt=.21,fov=61){
  const q=byKey.get(key),{e,d,x:a,z:b}=net.nearest(x,z,road),signed=Math.sign((x-a)*e.v-(z-b)*e.u)||1,
   heading=key==='capitol'?Math.atan2(q.x-3.376-x,q.z-22-z):Math.atan2(q.x-x,q.z-z);
  // Prefer the stretch behind the observer. A parked saloon next to
  // the eye otherwise obscures the sill, labels and first floor.
  const back=Math.sign((q.x-x)*e.u+(q.z-z)*e.v)||1;
  const distance=Math.abs(d-back*15-e.len/2)<e.len/2-4?d-back*15:d+back*15;
  const parked=Math.min(e.len-3.8,Math.max(3.8,distance));
  const stop=pose(e,parked,signed,e.w*.5-2.021);
  views.push({...stop,label,alias,e,d:parked,sign:signed,name:road,road,siteCenter:q,facade:q,boulevard:true,museum:true,
   desc:'在'+road+'看'+q.name+'。靠人行道行走，可沿街继续参观。',stroll:{x,z,heading,pitch:.23,streetView:{heading,tilt,fov}}});
 }
 for(const a of [
  ['博物院路街景','虎丘路街景 Museum Road 外滩源',M,-1280.6,-1883,'ras',.23,59],
  ['亚洲文会正面','亚洲文会八角窗',M,-1280.45,-1937.8,'ras',.617,87],
  ['圆明园路北望','教会街 圆明园路街景 外滩源北望',Y,-1193,-1971,'youth',.333,59],
  ['美丰洋行拱廊','美丰街景',P,-1188.6,-1852,'andrews',.191,63],
  ['益丰洋行街景','北京路东望',P,-1190,-1865,'abraham',.172,58],
  ['仁记路塔楼','仁记路东口 滇池路',R,-1198.4,-1724.18,'gibb',.244,61],
  ['上海银行公会柱廊','银行公会街景',H,-1336,-2093.8,'bankers',.467,78],
  ['实业银行街景','中实大楼街景',P,-1294,-1855,'industrial',.419,71],
  ['香港路西望','香港路口',H,-1280,-2098,'bankers',.184,55],
  ['香港路东望','广学大楼街景',H,-1284,-2089,'literature',.266,59],
  ['光陆大楼转角','光陆大戏院街景','苏州路',-1265,-2198.7,'capitol',.427,66]
 ])watch(...a);
 function ground(x,z,best){
  if(x< -1407||x> -1044||z< -2169||z> -1717)return best;
  for(const q of slots.at(x,z)){
   if(!q.museum)continue;
   const u=(x-q.x)*q.a+(z-q.z)*q.b,v=(z-q.z)*q.a-(x-q.x)*q.b;
   if(mass(q,u,v,.225))return -1;
  }
  return best;
 }
 return net.museum={lots,places,views,byKey,ground};
}
