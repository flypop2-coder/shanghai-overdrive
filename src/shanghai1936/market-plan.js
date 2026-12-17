// Chinese city, December 1936. Registered by the four perimeter streets.
// Block 25/26/27/28 relationships from the 1933 South City parcel sheet,
// 1918 street map and early views. The 1947 shop sheet is a comparison,
// not an occupancy list for 1936. Alley widths and back lots are estimates.
// https://www.thepaper.cn/newsDetail_forward_32460708
// https://www.shda.gov.cn/dawh/csjy/202509/t20250919_75917.html
export const precinct=[-947,-460,-898,-463,-710,-466,-659,-457,-639,-247,-718,-242,-906,-216];
export const westGarden=[-846,-455,-674,-455,-664,-389,-665,-344,-759,-338,-764,-401,-845,-401];
export const innerGarden=[-711,-341,-663,-343,-658,-309,-668,-305,-705,-308];
export const pool=[-841,-394,-763,-394,-763,-345,-841,-345];
export const onPond=(x,z)=>x>-841&&x< -763&&z>-394&&z< -345;
export const nearMarket=(x,z)=>x>-950&&x< -635&&z>-469&&z< -212;

// West bank to the north shore. Consecutive right-angle legs are joined
// at a shared mitre. The longer middle span passes the teahouse door.
export const bends=[[-841,-358],[-834,-358],[-834,-362],[-826,-362],[-826,-366],
 [-819,-366],[-819,-369],[-812,-369],[-812,-373],[-795,-373],[-795,-378],
 [-788,-378],[-788,-382],[-781,-382],[-781,-386],[-777,-386],[-777,-390],[-773,-390],[-773,-394]];
// The north bank is the return route, so visitors can keep walking without
// reversing at the door. Narrow corner tangents keep them inside both rails.
export const circuit=[[-844,-358],...bends,[-773,-398.6],[-844,-398.6]];
export const halfDeck=1.24;
export const bridge=bends.slice(1).map(([X,Z],i)=>{
 const [x,z]=bends[i],len=Math.hypot(X-x,Z-z);
 return {x,z,X,Z,len,u:(X-x)/len,v:(Z-z)/len};
});
export function deckClearance(x,z){
 let best=-Infinity;
 for(const e of bridge){
  const a=x-e.x,b=z-e.z,t=a*e.u+b*e.v;
  const gap=Math.max(-t,t-e.len,Math.abs(a*e.v-b*e.u));
  best=Math.max(best,halfDeck-gap);
 }
 // Broader platform in front of the tea room.
 return Math.max(best,Math.min(7.5-Math.abs(x+803.5),1.82-Math.abs(z+372.42)));
}
export function marketLevel(x,z){
 if(onPond(x,z))return deckClearance(x,z)>0?.415:-.04;
 if(z> -359.24&&z< -356.76&&x<=-841&&x>-845)return -.041+.456*(x+845)/4;
 if(x> -774.24&&x< -771.76&&z<=-394&&z>-398)return -.041+.456*(z+398)/4;
 return -.04;
}
export const structures=[];
function lot(key,x,z,w,d,h,type,name='',angle=0){
 const a=Math.cos(angle),b=-Math.sin(angle);
 const q={key,x,z,w,d,h,a,b,angle,type,name,reserved:true,market:true};
 structures.push(q);return q;
}
const north=Math.PI,east=north/2,west=-east;
// Aisles along the north shore and the walls of the separate guild courts.
export const teahouse=lot('wan',-803.5,-361.7,15,17.8,13.72,'tea','湖心亭',north);
lot('sansui',-810,-410.5,34,14,10.45,'hall','三穗堂');
lot('cuixiu',-833,-437,13,10,8.8,'hall','萃秀堂',east);
lot('dianchun',-706,-436,24,14,9.18,'hall','点春堂');
lot('stage',-706,-411,13,8,8.1,'stage','打唱台',north);
lot('wine',-749,-423,17,17,9.6,'court','酒业公所');
lot('cloth',-747,-369,24,22,10.4,'court','布业公所',west);
lot('xiangxue',-704,-370,30,20,9.52,'hall','香雪堂',west);
lot('money',-683,-323,23,15,8.1,'hall','钱业公所',west);
lot('jade',-705,-320,10,10,13.0,'pagoda','玉皇阁');
lot('china',-755,-439,16,11,7.6,'house');
lot('eastgallery',-671,-416,50,12,7.3,'house', '',west);
lot('northgallery',-859,-429,34,14,9.3,'shop','',east);
lot('littleworld',-895,-421,32,33,14.2,'playhouse','小世界',north);
// Distinct commercial fronts around the pond. Building-local +Z faces out.
lot('noodle',-854,-371,19,13,10.87,'shop','素香斋',east);
lot('steam',-854,-346,15.6,14,9.96,'shop','南翔馒头店',east);
lot('story',-787,-330,22,16,11.68,'stage','得意楼',north);
lot('qingfen',-812,-330,23,14,10.12,'shop','清芬堂',north);
lot('lepu',-835,-329,19,15,10.52,'shop','乐圃阆',north);
lot('restaurant',-853,-390,13,13,10.89,'shop','',east);
lot('bank',-758,-325,13,16,11.19,'shop','映水楼',west);
// South-facing temple precinct. Keep the axial gates open at ground level.
lot('temple',-719,-289,30,21,15,'sanctuary','城隍庙');
lot('eastwing',-697,-278,36,9,8,'house','',west);
lot('westwing',-741,-278,36,9,8,'house','',east);
lot('theatre',-719,-262,22,6.8,10.48,'arch','戏台',north);
lot('paifang',-719,-254,17,2.24,8.8,'arch','上海城隍庙');
lot('correct',-727,-368,32,5.8,6.18,'house','',west);
lot('fire',-674,-276,17,36,10.42,'shop','救火联合会',0);
lot('guard',-685,-360,7,21,7.6,'house');
lot('lao',-737,-317,10,16,8.44,'house');
// Rows of shallow shop houses, split at cross alleys. The original street
// frontage in this block was much more closely spaced than a villa block.
function row(id,x,z,n,pitch,depth,angle){
 for(let i=0;i<n;i++){
  const X=x+pitch*i*Math.cos(angle),Z=z-pitch*i*Math.sin(angle);
  lot(id+i,X,Z,pitch-.48,depth,[7.08,9.71,7.62,7.06,10.31][(i+id.length)%5],'row','',angle);
 }
}
row('north',-925,-447,5,11.21,11,0);
row('fuyou',-845,-451,6,13.18,8,0);
row('fu',-741,-450,5,12.66,8.6,0);
row('east',-671,-353,4,10.83,8,east);
row('an',-658.5,-320,6,10.8,7.5,west);
row('court',-869,-388,3,9.7,11,west);
row('west',-929,-433,6,10.93,10,west+.162);
row('cross',-907,-389,3,10.8,13,0);
row('south',-915,-342,9,10.57,10,west+.162);
row('back',-897,-343,9,10.42,11,west+.162);
row('southlane',-878,-340,8,10.13,9.4,west+.162);
row('middle',-854,-309,6,10.44,9.7,west+.15);
row('guild',-832,-307,7,10.1,11,0);
row('pearl',-837,-281,7,10.91,15.4,0);
row('smoke',-828,-259,4,10.74,11.32,0);
row('fang',-888,-234,11,11.42,10,.135);
row('old',-758,-286,3,12.72,9.22,west);
// Kiosks beside through aisles, not in the traffic lanes.
for(const [i,[x,z,angle]] of [[-879,-366,0],[-889,-368,0],[-857,-402,0],[-831,-340,north],
 [-779,-341,north],[-751,-345,west],[-869,-332,east],[-729,-251,0],[-707,-253,0],
 [-845,-301,east],[-787,-401,0],[-683,-398,north]].entries())lot('stand'+i,x,z,3.2,1.67,2.66,'kiosk','',angle);
export const gardens=[westGarden,innerGarden];
export const mounds=[[-820,-432,4.1,4.8,4.4],[-815,-434,5.4,6,6],[-812,-441,4,3.6,5],
 [-810,-436,4.7,6.4,9.7],[-805,-433,4,4,8.4],[-800,-434,5,4.1,5.1],[-795,-435,3.4,3.5,3.8],
 [-690,-403,3.1,3,3.2],[-688,-399,2,2.7,4.7],[-686,-396,2.8,2.2,3.7]];
export const grove=[[-827,-424],[-818,-444],[-800,-425],[-791,-437],[-780,-431],[-767,-441],
 [-725,-415],[-719,-425],[-694,-414],[-680,-420],[-721,-390],[-688,-389],[-695,-311],[-673,-337],
 [-757,-311],[-896,-400],[-737,-398],[-833,-401],[-866,-301]];

const boxes=new Map();
for(const q of structures){
 const r=Math.hypot(q.w,q.d)*.5+2;
 for(let i=Math.floor((q.x-r)/24);i<=Math.floor((q.x+r)/24);i++)
 for(let j=Math.floor((q.z-r)/24);j<=Math.floor((q.z+r)/24);j++){
  const key=i*100+j;
  if(!boxes.has(key))boxes.set(key,[]);
  boxes.get(key).push(q);
 }
}
const empty=[];
export function marketSupport(x,z){
 const water=onPond(x,z);
 let free=water?deckClearance(x,z)-.124:4;
 if(water&&free<0)return free;
 for(const q of boxes.get(Math.floor(x/24)*100+Math.floor(z/24))||empty){
  const dx=x-q.x,dz=z-q.z,u=Math.abs(dx*q.a+dz*q.b),v=Math.abs(dz*q.a-dx*q.b);
  if(q.type==='arch'){
   if(v<q.d/2+.28)for(const f of [.2,.426])free=Math.min(free,Math.abs(u-q.w*f)-.274);
  }else free=Math.min(free,Math.max(u-q.w/2,v-q.d/2)-.15);
 }
 if(x> -835&&z< -385)for(const [a,b,w,d] of mounds)free=Math.min(free,Math.max(Math.abs(a-x)-w*.83,Math.abs(b-z)-d*.83));
 for(const [a,b] of grove)if(Math.abs(a-x)<1.5&&Math.abs(b-z)<1.5)free=Math.min(free,Math.hypot(a-x,b-z)-.214);
 return free;
}
export function arrivalBay(net,name,x,z,towards){
 const hit=net.nearest(x,z,name),e=hit.e;
 const sign=Math.sign((towards[0]-hit.x)*e.v-(towards[1]-hit.z)*e.u);
 return {...net.place(hit,sign),name,facade:{x:towards[0],z:towards[1]}};
}
export function lakeVisit(net){
 const road='旧校场路';
 const spot=arrivalBay(net,road,-930,-358,[-840,-358]);
 spot.x-=spot.e.v*spot.sign*.45;spot.z+=spot.e.u*spot.sign*.45;
 const point={x:-803.5,z:-373,heading:0};
 return {...spot,id:'wanzai',label:'湖心亭',road,mark:'茶',event:'品茶听曲',title:'宛在轩 · 湖心亭茶楼',
  desc:'从旧校场路下车，沿市集东行到九曲桥。桥中段便是宛在轩，入内有红木桌、临窗雅座与丝竹演奏。',
  front:{x:-803.5,z:-370.6},stroll:point,door:point,exit:{...point,heading:Math.PI},onBridge:true};
}
export function marketStops(net){
 const notes=[
  ['九曲桥','旧校场路',-930,-358,[-840,-358],[-844.2,-358,-811,-366],'莲花池 · 湖心亭 · 豫园','从西堍登上暗红色水刷石桥，沿曲折桥面向东走到湖心亭。'],
  ['豫园','福佑路',-844,-465,[-844,-422],[-839,-399.3,-810,-411],'外园 三穗堂 豆米业公所 萃秀堂 大假山','三穗堂与大假山一带当时仍有行业公所。沿池北小街可通安仁街。'],
  ['点春堂','安仁街',-658,-392,[-701,-397],[-716,-415,-705,-436],'糖业公所 打唱台','循东侧庭院看点春堂与隔院相对的小戏台。'],
  ['内园','安仁街',-645,-338,[-703,-339],[-703,-337,-686,-324],'玉皇阁 钱业公会','庙东北侧的内园与外园分开。这里按当年的钱业公会地块推绘。'],
  ['得意楼','旧校场路',-925,-355,[-846,-358],[-795,-342.1,-790,-331],'书场 清芬堂 乐圃阆','池南书场与茶馆相邻，门前有食摊。'],
  ['小世界','福佑路',-895,-464,[-895,-420],null,'游乐场','按战前地址图标出的旧校场路以东地块推绘。']
 ];
 return notes.map(([label,name,x,z,look,p,alias,desc])=>{
  const spot=arrivalBay(net,name,x,z,look);
  const stroll=p?{x:p[0],z:p[1],heading:Math.atan2(p[2]-p[0],p[3]-p[1])}:null;
  return {...spot,label,alias,desc,stroll,market:true,siteCenter:stroll||spot.facade};
 });
}

