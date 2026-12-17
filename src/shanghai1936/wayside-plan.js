// Tilanqiao / Wayside, late 1936. Reconcile three independent surveys:
// https://gis.sinica.edu.tw/showwmts/index.php?l=Shanghai_10K_1935_3&s=shanghai
// https://gis.sinica.edu.tw/showwmts/index.php?l=Shanghai_31580_1936&s=shanghai
// https://gis.sinica.edu.tw/showwmts/index.php?l=Shanghai_12K_1932&s=shanghai
// Cinema parcel, school, playing field, market and the west frontage:
// https://sghexport.shobserver.com/html/toutiao/2020/10/21/282586.html
// Street widths, building depths, open passages and unsigned bays are
// interpolations. Width is the carriageway only, in game metres.
const ward='华德路',ways='汇山路',muir='茂海路',chusan='舟山路',kwen='昆明路',
 east='东百老汇路',yang='杨树浦路',baker='倍开尔路',pi=Math.PI;
const angle=Math.atan2(113,113),c=Math.cos(angle),s=Math.sin(angle);
// Local X follows Ward Rd, +Z follows Chusan Rd towards the wharves.
export function world(x,z){
 return {x:826+c*x+s*z,z:-3422-s*x+c*z};
}
export function offset(q,u,v){
 return {x:q.x+q.a*u-q.b*v,z:q.z+q.b*u+q.a*v};
}
export function waysideRoads(roads,book){
 if(!roads.some(q=>q[0]===ward&&q[3]===715))return;
 const old='西薛家浜';
 book[kwen]=['KWENMING ROAD',old+' 昆明路 KUNMING ROAD'];
 for(const [i,prior]of roads.entries()){
  if(![old,ways,east,muir,'街巷'].includes(prior[0]))continue;
  const r=roads[i]=prior.slice();
  if(r[0]===old)r[0]=kwen;
  // Road array positions are also the tram timetable's indices.
  // Restore the turning triangle by the East Broadway car stop.
  // A diagonal from Yangtszepoo Rd to Chusan Rd cut through the
  // post-office block. Neither prewar map shows a through road there.
  if(r[0]===ways&&r[3]===799&&r[5]===939)r.splice(5,0,869,-3235);
  if(r[0]===ways&&r[3]===934)r.splice(0,r.length,'街巷',6.4,0,887,-3132,881,-3185,869,-3235);
  if(r[0]==='街巷'&&r[3]===964&&r[5]===934)r.splice(0,r.length,'街巷',6.4,0,799,-3161,881,-3185);
  if(r[0]===east&&r[3]>=205)r[1]=12.8;
  if(r[0]===muir&&r[3]===799)r[1]=11.8;
  if(r[0]===ways&&r[3]<1160)r[1]=10.1;
 }
}
// Closed courtyards and the athletic field should not get the random
// back row of warehouses used in the outlying industrial blocks.
export function inWard(x,z){
 if(x<260||x>1650||z< -4050||z> -2775)return false;
 const u=c*(x-826)-s*(z+3422),v=s*(x-826)+c*(z+3422);
 return v>=-348&&v<=-195&&u> -102&&u< -9 ||
  v>=-191&&v<2&&u> -154-.27*v&&u<304-.14*v ||
  v>=0&&v<162&&u> -154-.32*v&&u<182-.11*v ||
  v>=160&&v<316&&u> -126&&u<146 ||
  x>=560&&x<=1598&&z> -3023-Math.max(0,850-x)*.17-Math.max(0,x-1115)*.17;
}
const rooms={
 eastSea:['东海戏院 · 茂海路','售票、放映与看台','影'],
 broadStage:['百老汇大戏院 · 汇山路','剧场、幕后与排演','戏'],
 ohel:['摩西会堂 · 华德路','门廊、礼堂与楼廊','堂'],
 shenMarket:['舟山路小菜场','鱼市、菜蔬、称量与结账','市']
};
// Edge start, side, centre measured down the street, width, depth,
// height, key, label, alternative search terms, source note, setback.
const addresses=[
 [muir,715,1,79,29.2,44,15.86,'eastSea','东海戏院','东海电影院 東海大戲院 东海大戏院 海门路144号 茂海路11号 Eastern Theatre',
  '1929年2月开幕。门洞上方并列中英文名，申培中学操场在戏院背后。'],
 [muir,715,1,40,22,21,11.7,'school','申培中学','申培中學 海门路',
  '参照东海戏院附近地籍图，临街为校舍，向内留出操场。'],
 [kwen,621,-1,42,33.3,45,12.48,'shrine','下海庙','下海廟 下海庵 昆明路73号 海门路',
  '下海浦边的旧庙，香客有渔民和邻近的码头工人。院落和两侧低矮小殿按战前记述推绘。'],
 [kwen,621,-1,19.3,9.4,14,7.65,'herbs','任和兴草药店','任和興 下海庙 草药',
  '庙旁的草药铺。方位按庙两侧旧商号的记载推定。'],
 [kwen,621,-1,65.4,10.7,15.8,8.08,'pastry','元昌饼号','元昌餅號 饼铺 下海庙',
  '下海庙一带早期的饼铺。门面与招牌按同类店铺推绘。'],
 [chusan,826,-1,108,39,43,7.65,'shenMarket','舟山路小菜场','小菜場 提篮桥菜场 舟山路 菜市 小菜市场',
  '旧地块图中，菜场在舟山路西侧，隔街对着华德路建筑群，摊位布局为推绘。'],
 [ward,715,1,118,19.6,20.3,12.48,'ohel','摩西会堂','摩西會堂 犹太会堂 长阳路62号 华德路62号 Ohel Moshe Synagogue',
  '1927年迁入原有住宅。青砖、红色腰线和叠拱门廊参照旧址，保留临街通道。',10.6],
 [ward,826,-1,89,146,166,26.96,'compound','华德路监狱','提篮桥监狱 提籃橋監獄 Ward Road Gaol 长阳路',
  '1935年大规模扩建后形成的街廓。只展示沿街外观和远处楼群。'],
 [ways,869,-1,23.2,28.46,48.6,16.13,'broadStage','百老汇大戏院','百老匯大戲院 东山影剧院 霍山路57号 Broadway Theatre',
  '1930年开幕。1936年1月31日，北平中国话剧社在这里公演五幕话剧《现代青年》。'],
 [muir,799,1,131,37.2,34,13.82,'station','汇山巡捕房','匯山巡捕房 Wayside station 提篮桥',
  '1935年港图标示在茂海路东侧、华德路口一带，绘制沿街立面。'],
 [ways,869,1,33,25.4,24.7,11.8,'post','提篮桥邮局','提籃橋郵局 汇山路 邮政支局',
  '汇山路口三角街块的邮政营业处，门面根据街图及同时期邮局推绘。'],
 // Historic building register 4F026. Two distinct three-storey
 // terrace houses with seven and thirteen units, not one per door sign.
 [ways,869,-1,61.8,44.21,13.7,12.48,'terrace','汇山路外廊住宅','霍山路71至95号 霍山路71-95号 4F026 汇山路联排住宅',
  '建于1910年代，临汇山路的七套住宅以三层连续外廊相接。'],
 [chusan,939,-1,77.5,106.6,14.66,12.48,'chusan','舟山路外廊住宅','舟山路21至81号 舟山路21-81号 4F026 青砖里弄',
  '十三套三层砖木住宅。临街是连续红砖拱券，后侧为灰砖墙和红砖腰线。'],
 [baker,1162,-1,70,51,51,15.2,'club','东区俱乐部旧楼','俱乐部 惠民路 日本海军俱乐部',
  '旧港图在倍开尔路北侧标出俱乐部。纪年与位置据历史建筑索引，立面为推绘。'],
 [yang,1239,-1,51.1,29,107,13,'depot','杨树浦路电车车库','电车厂 提篮桥电车场 电车库 电车公司车库 杨树浦路',
  '1935年港图中紧靠电车轨道的狭长车库，库内停放当年的双轨电车。'],
 [east,542,1,43,31,26,10.44,'hongkewShed','华顺码头','華順碼頭 华顺货栈 Shanghai Hongkew Wharf',
  '公平路口东侧有成片长仓，港图标有华顺码头公司。'],
 [east,799,1,52,26,37,14.1,'nyk','汇山码头','匯山碼頭 日邮码头 日本邮船 Wayside Wharf',
  '1913年至1917年重建。沿街的事务所、深处仓栈和江面泊位分层绘制，旁边的威赛公共码头另设过江轮渡。'],
 [yang,1239,1,43,22,26,12.3,'osaka','大阪商船码头','大阪商船碼頭 Osaka Shosen Kaisha',
  '怡和路以东的专用轮船码头，沿江是多列转运仓库。'],
 [yang,1124,1,48,16.1,15,8.73,'rice','协兴粥店','協興粥店 汇山码头',
  '汇山码头东侧早期商号之一，铺位为推定。']
];

export function wayside(net,parcel,slots,clear,dry){
 const lots=[],routes=[],places=[],views=[];
 function put(q){
  q.wayside=q.reserved=true;
  slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(q.w,q.d)/2+12);
  lots.push(q);return q;
 }
 function edge(street,X){return net.edges.find(o=>o.name===street&&o.x===X&&o.z< -2790);}
 function byRoad(e,side,t,w,d,h,key,gap=4.14){
  const lane=(gap+e.w*.5+d/2)*side;
  return parcel(e.x+t*e.u-e.v*lane,e.z+t*e.v+e.u*lane,
   Math.atan2(e.v*side,-e.u*side),w,d,{h,key,type:key,side,t});
 }
 function address([street,X,side,t,w,d,h,key,label,alias,desc,inset]){
  const e=edge(street,X);
  const q=byRoad(e,side,t,w,d,h,key,inset);
  if(key==='terrace'||key==='chusan')q.units=key==='terrace'?7:13;
  q.name=label;put(q);
  const forward=k=>offset(q,0,d/2+k),front=forward(0),angle=q.angle;
  const stop=net.place({e,d:t+(t<e.len/2?6.6:-6.6)},-side);
  const k=(e.w*.5-1.92)*side;
  stop.x=e.x+stop.d*e.u-e.v*k;stop.z=e.z+stop.d*e.v+e.u*k;
  const curb=forward((inset??4.14)-1.18);
  const site={...stop,boulevard:true,wayside:true,label,alias,desc,front,facade:front,
   angle,siteCenter:q,name:street,road:street,approach:[curb],
   stroll:{...forward(4.31),heading:angle+pi,pitch:-.61,lookUp:.172}};
  if(rooms[key]){
   const [title,event,mark]=rooms[key];
   Object.assign(site,{id:key,title,event,mark,door:{...forward(2.16),heading:angle+pi},
    reach:0,exit:{...forward(2.445),heading:angle}});
  }
  routes.push([stop,curb,site.door||site.stroll].flatMap(o=>[o.x,o.z]));
  places.push(site);
 }
 for(const a of addresses)address(a);
 function fit(q){
  if(!dry(q)||!clear(q))return false;
  for(const site of places){
   // Leave the gate open, including the recessed synagogue entrance.
   for(const pt of [site.stroll,site.exit,...site.approach])if(pt){
    const x=pt.x-q.x,z=pt.z-q.z;
    if(Math.abs(x*q.a+z*q.b)<q.w/2+1.12&&Math.abs(z*q.a-x*q.b)<q.d/2+1.12)return false;
   }
  }
  put(q);return true;
 }
 function area(u,v,w,d,h,key,rot=0){
  const p=world(u,v);
  return parcel(p.x,p.z,angle+rot,w,d,{type:key,key,h});
 }
 // Shenpei's field on the block plan lies between the theatre and the
 // green market. Reserve its whole lot before generating the shop bays.
 const playing=area(-69,-84,24,124,0,'playing');
 fit(playing);
 function stand(q,label,desc,alias,site,x,z,aim,y=.046,fov=57){
  const base=places.find(o=>o.siteCenter.key===site),e=base.e;
  const hit=net.nearest(x,z,base.name);
  const side=(x-hit.x)*hit.e.v-(z-hit.z)*hit.e.u>0?1:-1;
  const stop=net.place({e:hit.e,d:hit.d+(hit.d<hit.e.len/2?23:-23)},side);
  const lane=(hit.e.w/2-1.884)*side;
  stop.x=hit.e.x+stop.d*hit.e.u+hit.e.v*lane;
  stop.z=hit.e.z+stop.d*hit.e.v-hit.e.u*lane;
  const heading=Math.atan2(aim.x-x,aim.z-z);
  const view={...stop,siteCenter:q,label,desc,alias,boulevard:true,wayside:true,
   front:{x,z},name:base.name,road:base.name,approach:[],
   stroll:{x,z,heading,pitch:.18,streetView:{heading,tilt:y,fov}}};
  if(stop.e!==e)view.name=view.road=stop.e.name;
  views.push(view);
  routes.push([stop.x,stop.z,x,z]);
 }
 for(const [key,name,alias,shift,tilt,fov]of [
  ['broadStage','百老汇大戏院街景','汇山路 霍山路',-5.2,.283,65],
  ['eastSea','东海戏院街景','茂海路 海门路',6.1,.306,64],
  ['shrine','下海庙山门','昆明路 提篮桥旧庙',-4.8,.142,67],
  ['ohel','华德路会堂街景','摩西会堂 街景',4.65,.228,52],
  ['depot','电车车库街景','杨树浦路 车库',-6.43,.118,60],
  ['shenMarket','舟山路菜场街景','提篮桥 舟山路',-9,.137,66],
  ['chusan','舟山路连拱街景','舟山路 外廊建筑',-39,.096,63]
 ]){
  const site=places.find(o=>o.id===key||o.siteCenter.key===key),q=site.siteCenter;
  const a=offset(q,shift,q.d/2+(key==='ohel'?10.6:4.14)+site.e.w+1.77);
  stand(q,name,'从街对面看'+site.label+'。',alias,key,a.x,a.z,site.front,tilt,fov);
 }
 const base=places.find(o=>o.siteCenter.key==='station');
 const A=offset(base.siteCenter,-12,base.siteCenter.d/2+2.69);
 stand(base.siteCenter,'提篮桥','沿茂海路向电车站和码头方向看。木桥在此前已经拆除。','提篮桥街口 提籃橋 海门路', 'station',A.x,A.z,{x:792,z:-3169},.048,66);

 // The harbour survey shows the storehouses in distinct groups,
 // with their long axes turning at the street and the basin.
 const sheds=[
  // Fair Road to the old Nippon frontage.
  [407,-2898,.412,31,20],[452,-2915,.412,42,32],[505,-2936,.412,42,34],
  [449,-2864,.39,26,43],[481,-2879,.39,23,43],[511,-2893,.39,26,43],
  [529,-2864,.39,70,18],[525,-2828,.32,73,19],
  [617,-2952,.37,21,62],[647,-2963,.37,20,56],[669,-2962,.37,12,36],
  [721,-2986,.32,16,29],[756,-3010,.37,28,26],[785,-3026,.37,22,27],
  [708,-3100,.409,108,17],[773,-3087,.51,21,31],[820,-3058,.51,23,85],
  [847,-3063,.51,23,68],[867,-3037,.51,16,44],[898,-3030,.51,20,45],
  [706,-2923,.31,81,21],[693,-2854,.27,14,33],[719,-2860,.27,15,33],
  [747,-2867,.27,15,33],[835,-2914,.18,47,19],[830,-2878,.09,38,17],
  // Wayside wharf and the separate Osaka sheds across the road.
  [890,-2957,.31,28,35],[920,-2958,.31,12,38],
  [950,-2951,.14,23,48],[981,-2954,.14,27,47],[1019,-2955,.14,37,48],
  [1062,-2960,.14,38,48],[961,-2906,0,24,34],[1023,-2905,0,61,22],
  [1101,-2910,0,46,33],[1111,-2860,0,23,41],
  [1202,-2916,.01,62,20],[1275,-2915,.01,65,22],[1312,-2939,.19,39,19],
  [1321,-2992,.21,62,16],[1361,-2947,.21,58,27],[1364,-2900,0,46,17],
  [1376,-2854,0,88,30],[1390,-2886,0,63,18],[1407,-3023,.224,16,69],
  [1389,-2982,.24,37,32],[1334,-3028,.26,59,12],[1544,-2976,.17,23,74]
 ];
 for(const [i,[x,z,yaw,w,d]] of sheds.entries()){
  fit(parcel(x,z,yaw,w,d,{key:'shed',type:'shed',unit:i,h:8.17+i%3*.59}));
 }
 // The streetfacing rows are placed bay by bay to preserve sublanes.
 let index=0;
 for(const e of net.edges){
  if(e.x<363||e.x>1500||e.z> -3000||e.z< -3850||e.bridge)continue;
  const main=[muir,chusan,ways,ward,kwen,east,baker,'麦克利克路','东熙华德路','保定路'].includes(e.name);
  if(!main&&e.name!=='华德路226弄')continue;
  const count=Math.floor((e.len-18)/7.02);
  for(const side of [-1,1])for(let j=0;j<count;j++){
   const b=(e.len-18)/count,t=9+b*(j+.5);
   const homes=e.name==='华德路226弄'||e.name===ways&&e.x>=939||
    e.name===chusan&&e.z> -3440||e.name===kwen&&e.x>=685;
   if(e.name===east&&side>0||e.name===muir&&e.x===715&&side===1&&t>58&&t<102)continue;
   const q=byRoad(e,side,t,b-.22,homes?10.87:11.09+index%3,homes?11.74:index%7?8.697:11.65,homes?'gable':'store');
   if(q.x<440||q.x>1360||q.z> -3050||q.z< -3760)continue;
   q.unit=index++;
   fit(q);
  }
 }
 // Interior lanes of the pre-war attached houses. No post-1937 signs.
 for(const [u,v,w,d,count]of [
  [-111,214,19,11,13],[-111,233,19,11,13],[-107,253,18,11,12],
  [-93,273,18,11,10],[-72,294,18,11,9],[4,259,22,11,5],[3,281,22,11,5],
  [82,223,16,10,8],[82,242,16,10,8],[82,260,16,10,8],[82,278,16,10,8],
  [-128,80,28,10,8],[-116,60,33,10,9],[-90,39,28,10,8],[-73,100,21,11,5],
  [15,21,37,10,13],[15,39,37,10,13],[15,57,37,10,13],[15,75,37,10,13],
  [15,93,37,10,13],[15,111,37,10,13],[15,129,37,10,13],[-106,-319,20,11,8],
  [-90,-299,22,12,8],[-87,-281,22,12,8],[-74,-262,21,10,8],
  [12,-275,23,11,10],[12,-256,23,11,10],[12,-236,23,11,10],[12,-218,23,11,10]
 ]){
  for(let k=0;k<count;k++){
   const q=area(u+w*.5+k*7.03,v,6.67,d,9.66,'lane');q.unit=index++;
   fit(q);
  }
 }
 for(const q of lots)if(['store','lane','gable'].includes(q.key)){
  q.ends=[];
  for(const s of [-1,1]){
   const {x,z}=offset(q,s*(q.w/2+1.35),0);
   if(!slots.at(x,z).some(t=>{
    const dx=x-t.x,dz=z-t.z;
    return t!==q&&t.h>1&&Math.abs(dx*t.a+dz*t.b)<t.w/2&&Math.abs(dz*t.a-dx*t.b)<t.d/2;
   }))q.ends.push(s);
  }
 }
 function ground(x,z,best){
  if(x<226||x>1635||z< -3990||z> -2750)return best;
  if(inWard(x,z)&&!net.wet(x,z)&&!net.garden(x,z))best=Math.max(best,1);
  for(const q of slots.at(x,z)){
   if(!q.wayside||q.key==='playing')continue;
   const dx=x-q.x,dz=z-q.z;
   const u=dx*q.a+dz*q.b,v=dz*q.a-dx*q.b;
   if(q.key==='ohel'&&v>q.d/2&&v<q.d/2+11){
    if(Math.abs(u)<5)best=Math.max(best,1);
    const wing=Math.max(Math.abs(Math.abs(u)-9.47)-.319,Math.abs(v-15)-5.04);
    const wall=Math.max(Math.abs(Math.abs(u)-6.233)-3.66,Math.abs(v-19.82)-.412);
    best=Math.min(best,wing,wall);
   }
   const dist=Math.max(Math.abs(u)-q.w/2,Math.abs(v)-q.d/2);
   if(dist<best)best=dist;
  }
  return best;
 }
 return net.wayside={lots,places,views,routes,ground};
}


// Silhouette of the 1935 city block seen from Ward Road. Only the
// street wall and roof groups are drawn. No interior is accessible.
// https://www.jiemian.com/article/2654164.html
export const courtRoofs=[
 [-26,51,43,21,17.4],[28,51,51,15,13.5],
 [-48,-17,14,77,16.8],[-21,-19,14,92,16.8],[7,-12,16,71,17.6],
 [36,-21,17,91,17.7],[57,-28,12,82,17.7],[42,43,24,19,20.2],
 [-20,-69,32,10,8.65],[2,32,15,17,26.96]
];
export function waysideHeight(q,u,v){
 if(q.units)return q.h-1.74*Math.abs(2*v/q.d);
 if(q.key==='compound'){
  for(const [x,z,w,d,h]of courtRoofs)if(Math.abs(u-x)<w/2&&Math.abs(v-z)<d/2)return h;
  return 5.7;
 }
 if(q.key==='depot')return 9.45+3.55*(1-Math.abs(u*2/q.w));
 if(q.key==='ohel')return 11.52+Math.max(0,1-2*Math.abs(v/q.d))*.96;
 if(q.key==='lane'||q.key==='gable')return q.h-1.72*Math.abs(2*u/q.w);
 if(q.key==='shed'||q.key==='shenMarket')return q.h-2.12*Math.abs(2*v/q.d);
 if(q.key==='broadStage'||q.key==='eastSea')return q.h-(v>q.d/2-4?0:1.54);
 return q.h;
}
