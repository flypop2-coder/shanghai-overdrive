import {sampan,creekPoint,localCreek} from './huxi-launch.js';
// Western district, December 1936. Addresses on the old street grid, east/south metres.
// https://gis.sinica.edu.tw/showwmts/index.php?l=Shanghai_31580_1936&s=shanghai
// https://gis.sinica.edu.tw/showwmts/index.php?l=Shanghai_12K_1932&s=shanghai
// https://gis.sinica.edu.tw/showwmts/index.php?l=Shanghai_20K_1937_1&s=shanghai
// Industrial plots: https://www.shpt.gov.cn/yaowen/20250305/957338.html
// https://www.kankanews.com/detail/dZ2eMdaKJ2R
// https://www.shpt.gov.cn/tupianxinwen/20240109/932698.html
// Frontages, island radius, minor lanes and quay widths fitted to the old plates.
export const tower={x:-5806,z:-2003,r:5.02};
const yard='福新三厂便道',wharf='药水厂便道';
const pi=Math.PI,robin='劳勃生路',ferry='小沙渡路',mac='澳门路',ich='宜昌路',
 gordon='戈登路',river='西苏州路',poo='普陀路',mo='莫干山路',old='东京路',pen='槟榔路',
 ba='马白路',hart='赫德路',seymour='西摩路',north='造币厂沿河道';
export const circle='大自鸣钟环道';
export function huxiRoads(roads,book){
 const {x,z}=tower;
 if(!roads.some(r=>r[0]===robin&&r[3]===x&&r[4]===z)||roads.some(r=>r[0]===circle))return;
 // Split the four arms at the island. Street numbers stay stable for the
 // tram survey. No modern bridge at Ferry Rd. No route 24 yet.
 const ring=[];
 for(const [idx,src] of roads.entries()){
  const name=src[0];
  if(name!==ferry&&name!==robin)continue;
  const i=src[3]===x&&src[4]===z?3:src.at(-2)===x&&src.at(-1)===z?src.length-2:0;
  if(!i)continue;
  const j=i+(i===3?2:-2),a=Math.atan2(src[j+1]-z,src[j]-x);
  const r=roads[idx]=src.slice();
  r[i]=x+Math.round(Math.cos(a)*10.68);
  r[i+1]=z+Math.round(Math.sin(a)*10.68);
  ring.push([a,r[i],r[i+1]]);
 }
 ring.sort(([a],[b])=>a-b);
 const path=[];
 for(const [i,[a,X,Z]] of ring.entries()){
  const da=(ring[(i+1)%ring.length][0]-a+pi*2)%(pi*2);
  path.push(X,Z);
  for(let j=1;j<4;j++)path.push(x+Math.round(Math.cos(a+j*da/4)*10.68),z+Math.round(Math.sin(a+j*da/4)*10.68));
 }
 roads.push([circle,10.34,0,...path,...path.slice(0,2)]);
 book[circle]=['CLOCK TOWER','劳勃生路小沙渡路口'];
 book[robin]=['ROBISON ROAD','长寿路 ROBINSON ROAD'];
 // Five wooden openings at the 1929 mint crossing. The later replacement
 // was 20 m to the west. Do not extend Gordon Rd across the river on fill.
 // https://news.sina.com.cn/c/2011-11-25/041223522163.shtml
 roads.push([gordon,8.5,0,-5879,-2738,-5938,-2737],
  ['造币厂桥',6,0,-5938,-2737,-6008,-2763],
  [north,7.17,0,-6008,-2763,-6065,-2713,-6132,-2767,-6203,-2819,-6301,-2870,-6354,-2871,-6410,-2832,-6432,-2773,-6400,-2450,-6424,-2416],
  [north,7.17,0,-6008,-2763,-5942,-2950,-5892,-3117]);
 // The north and south delivery tracks are fitted along the banks.
 // Their widths and local names are game navigation aids.
 roads.push([yard,6.36,0,-6424,-2416,-6448,-2406,-6690,-2361,-6770,-2347],
  [wharf,6.46,0,-6306,-2321,-6380,-2299,-6627,-2248,-6734,-2222]);
 book[yard]=['FOH SING MILL 3','福新三厂北岸货道'];
 book[wharf]=['KIANGSU CHEMICAL WORKS','药水弄 宜昌路西段'];
 book[north]=['MINT','造币厂前沿河便道 光复西路'];
 book['造币厂桥']=['MINT BRIDGE','江宁路桥 戈登路桥 洋钿厂桥 银元厂桥'];
}
export function inHuxi(x,z){
 if(x> -6801&&x< -6330&&z> -2608&&z< -2046)return true;
 return x> -6480&&x< -4790&&z< -1440&&z> -3288&&
  (z< -2312?z>=-3090||x> -6010&&x< -5500:
   x>=-6280-(z+1820)*.36&&x< -4840-Math.max(0,z+2100)*.56&&z< -1420-Math.max(0,x+6000)*.37);
}
export const relative=(q,u,v)=>({x:q.x+q.a*u-q.b*v,z:q.z+q.b*u+q.a*v});

// Building, street segment (initial X), side, frontage station, dimensions.
// Cross-check the footprint with the factory inventory, not just its pin.
// The factory and the bookshop on Foochow Road are different premises.
const addresses=[
 // https://ahc.sjtu.edu.cn/Show.aspx?flag=2&info_id=79&info_lb=32
 // https://www.whb.cn/zhuzhan/kandian/20160819/66518.html
 ['third',yard,-6448,-1,47,26.62,13.71,14.66,'福新第三面粉厂','光复西路145号 福新三厂 福新第三麵粉廠 荣氏面粉厂 兵船牌','小沙渡浜北的福新三厂，三层砖木办公楼用四坡顶。便道、栈房和装卸场为推绘。',5.54],
 ['kiangsu',wharf,-6380,1,177,22.44,17.08,10.14,'江苏药水厂','宜昌路550号 小红楼 江蘇藥水廠 药水弄','南岸药水厂的红砖洋房，双烟囱、青瓦顶。厂栈、便道及棚屋位置为推绘。',9.35],
 ['juxing',robin,-5799,-1,28,19.4,19.3,8.38,'聚兴园酒菜馆','长寿路290号 聚興園 大自鸣钟饭店','一九二九年开出的本帮馆子，靠近钟塔。店堂和菜单按当时同类酒馆布置。'],
 ['hongshou',robin,-5813,-1,40,27,13.2,8.61,'鸿寿坊','鴻壽坊 长寿路石库门','一九三三年起营建的二层石库门，临街店铺与弄内住宅、作坊相邻。'],
 ['sakura',hart,-6018,1,93,44.3,12,8.19,'北樱华里','北桜華里 常德路','参照一九一七年的建筑点位，街边可见成排的低层住宅。'],
 ['southern',hart,-5894,-1,25,22,13.4,8.41,'南樱华里','南桜華里 常德路','与北樱华里分开的住宅街坊，屋面和门窗为推绘。'],
 ['relief',robin,-5326,-1,91,33,29,13.26,'劳勃生路潘宅','长寿路170号 潘氏住宅','一九二七年建造的三层石库门独宅，平面三面围合。'],
 ['jade',pen,-5228,1,85,52,76,13.67,'玉佛寺','玉佛禅寺 玉佛禪寺 安远路 槟榔路','按战前街块复原山门、殿堂、两侧厢房和旧轴线。'],
 ['hospital',ferry,-5534,1,58,34,22,12.76,'上海劳工医院','上海労工醫院 西康路','一九二七年医院旧址，窗口、门廊和庭院为推绘。'],
 ['central',ba,-5368,1,59,29,32,11.9,'中央殡仪馆','中央殯儀館 新会路','一九三四年标注的礼堂，临马白路。'],
 ['naigai',ich,-6074,1,167,83,20,13.85,'内外棉会社','内外棉株式会社 内外綿會社 上海内外綿會社 宜昌路','宜昌路北侧的事务所和后方沿河厂区。'],
 ['homes',seymour,-5885,-1,143,58,13,8.65,'内外棉社宅','内外棉住宅 上海内外綿會社住宅 陕西北路','西摩路与小沙渡路之间的厂属住宅。'],
 ['dokow',gordon,-5697,-1,71,75,25,10.2,'同兴纱厂','日本同興紗廠 同兴棉纺厂','西摩路、戈登路间的同兴棉纺厂，沿宜昌路是门房和纵深厂房。'],
 ['fifth',mac,-5378,1,103,79,23,10.52,'内外棉第五工厂','内外棉五厂 內外棉第五廠 内外綿第五工廠 澳门路','东京路以西的厂区，旧图标有第五工场及染色工场。'],
 ['dye',mac,-5541,1,83,75,22,11.16,'内外棉染色工场','内外棉染厂 染色工場','厂房后面为成片的纺织车间，北面到宜昌路。'],
 ['pressWorks',mac,-5885,-1,94,28,16,16.66,'中华书局印刷总厂','澳门路477号 中华书局印刷厂 中華書局 總廠','一九三五年建成的澳门路总厂。办公楼重竖线，工场、仓库配横向钢窗。'],
 ['shenxin',mac,-5178,1,34,46,18,13.04,'申新纺织第九厂','申新九厂 申新紡織九廠 申新紡織九厰 澳门路150号 金双马','一九三三年迁至澳门路。可见一九三五年竣工的女工宿舍南楼。'],
 ['cotton',mo,-5118,-1,56,61,32,8.9,'莫干山路棉花仓库','莫干山路50号 信和纱厂旧址 M50','原有的棉花仓库。信和纱厂尚未在这里投产。'],
 ['fuxin',river,-5065,-1,55,64,28,17.65,'福新面粉厂','福新麵粉廠 莫干山路','一九一三年的面粉厂点位，在莫干山路北面的河湾。'],
 ['foofung',river,-4854,-1,65,73,30,19.66,'阜丰面粉厂','阜豐麵粉厰 阜丰机器面粉厂','河湾东侧的阜丰面粉厂，栈房和装卸口依水岸排列。'],
 ['hsinyu',mac,-5031,-1,131,53,18,11.66,'新裕第二纺织厂','新裕二厂 新裕二厰 新裕紡織第二廠','澳门路南侧的厂房与北侧申新九厂隔街相望。'],
 ['candle',robin,-5062,1,103,45,27,10.45,'白礼氏洋烛厂','白禮氏洋燭場 长寿路','劳勃生路东段的洋烛厂，仓院按同类厂房推定。'],
 ['union',ich,-5730,1,47,57,21,20.91,'上海啤酒厂','上海啤酒公司 啤酒有限公司 友啤 UNION BREWERY 宜昌路130号','一九三五年投产的河湾新厂。由临街灌装楼往北是酿造楼和厂栈。'],
 ['brigade',ich,-5879,-1,76,26.38,30.2,34.91,'宜昌路救火会','宜昌路216号 消防瞭望塔 宜昌路消防站','一九三二年起建。底层三个车库门，白色瞭望塔朝向苏州河。'],
 ['mint',north,-6008,-1,108,86,36.3,19.84,'中央造币厂','上海造币厂 中央造幣廠 光复西路17号','苏州河北岸的造币厂主楼。可从五孔木桥望见入口山花与古典柱廊。',12]
];
const rooms={
 juxing:['聚兴园 · 劳勃生路','堂吃、灶间与柜账','食'],
 pressWorks:['中华书局 · 澳门路总厂','排字、校样与印刷','印'],
 union:['上海啤酒厂 · 宜昌路','铜锅、管道与灌装线','厂'],
 hongshou:['鸿寿坊 · 石库门','弄堂、天井与缝纫作坊','弄']
};
function roadLot(parcel,e,side,t,w,d,h,key,gap=4.29){
 const k=(gap+e.w/2+d/2)*side;
 return parcel(e.x+t*e.u-e.v*k,e.z+t*e.v+e.u*k,Math.atan2(e.v*side,-e.u*side),
  w,d,{h,key,type:key,side,t,gap});
}
export function huxi(net,parcel,slots,clear,dry){
 const lots=[],places=[],views=[],routes=[],byKey=new Map();
 function put(q){
  q.huxi=q.reserved=true;
  slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(q.w,q.d)*.5+6);
  lots.push(q);return q;
 }
 const clock=put(parcel(tower.x,tower.z,.811,4.13,4.13,{name:'大自鸣钟',type:'tower',key:'clock',h:14.46}));
 for(const [key,name,X,side,t,w,d,h,label,alias,desc,gap]of addresses){
  const e=net.edges.find(o=>o.name===name&&o.x===X&&o.z< -1450&&(key!=='mint'||o.Z<o.z));
  if(!e)throw Error('missing '+name+' '+key);
  const q=roadLot(parcel,e,side,t,w,d,h,key,gap);
  q.name=label;put(q);byKey.set(key,q);
  const outside=k=>relative(q,0,d/2+k),front=outside(0),angle=q.angle;
  const stop=net.place({e,d:t+(t<e.len*.5?7:-7)},-side);
  const point=outside(q.gap-1.224);
  const site={...stop,boulevard:true,huxi:true,label,alias,desc,front,facade:front,angle,
   name,road:name,siteCenter:q,approach:[point],stroll:{...point,heading:angle+pi,pitch:-.56,lookUp:.194}};
  if(rooms[key]){
   const [title,event,mark]=rooms[key];
   Object.assign(site,{id:key,title,event,mark,door:{...outside(2.13),heading:angle+pi},
    reach:0,exit:{...outside(2.63),heading:angle}});
  }
  routes.push([stop,point,site.door||site.stroll].flatMap(o=>[o.x,o.z]));
  places.push(site);
 }
 function fit(q){
  if(!clear(q)||!dry(q))return;
  return put(q);
 }
 function annex(key,u,v,w,d,h,kind,yaw=0){
  const q=byKey.get(key),p=relative(q,u,v);
  return fit(parcel(p.x,p.z,q.angle+yaw,w,d,{key:kind,h,type:'factory',parent:key}));
 }
 // The bottling line faces Ichang. North wing: nine storeys with
 // a much lower five-storey range, still intact in 1936.
 annex('union',41,-48,18,81,18.26,'unionOffice');
 annex('union',-37,-48,15,68,13.8,'unionSide');
 annex('union',-1,-108,38,31,36.2,'brew');
 annex('union',39,-108,36,31,21.28,'brewLow');
 annex('union',22,-151,47,32,8.1,'storehouse');
 // Shipping entrance and steel window bands, reference photograph in
 // https://www.shpt.gov.cn/yaowen/20250305/957338.html
 for(const i of [-1,1]){
  annex('pressWorks',i*34,-5,32,24,16.68,'pressWing');
  annex('pressWorks',i*26,-41,47,20,16.68,'pressWing');
 }
 annex('pressWorks',0,-68,76,12,6.3,'storehouse');
 // South dormitory only. The conjoined north building dates from 1946.
 annex('shenxin',-45,-23,18,46,15.34,'dorm');
 for(let i=0;i<4;i++)annex('shenxin',-6,-31-17*i,54,15,7.453,'looms');
 // These ranges are separately registered to allow landings in the courts.
 for(const [name,n,space,length,depth] of [
  ['fifth',7,25,72,22],['dye',5,23,60,20],['dokow',5,20,54,17],
  ['naigai',7,22,76,20],['hsinyu',5,17,57,14],['cotton',4,19,58,16],
  ['fuxin',3,15,71,13],['foofung',6,15,68,13],['candle',3,14,46,12],
  ['mint',5,22,95,19],['homes',4,17,53,11],['sakura',3,16,48,12],
  ['southern',4,16,38,12]
 ]){
  const houses=['homes','sakura','southern'].includes(name);
  const q=byKey.get(name);
  for(let i=0;i<n;i++){
   const v=-q.d*.5-depth/2-7.6-i*space;
   annex(name,0,v,length,depth,houses?8.111:8.851,houses?'terraceRow':name==='mint'?'mintShop':'looms');
  }
 }
 // Leave an apron for porters between the office, the flour mill and its godowns.
 annex('third',-1,50,48,20,18.2,'millShop');
 annex('third',35,48,12,15,19.47,'millShop');
 annex('third',45,65,6.5,6.5,29.3,'stack');
 for(let j=0;j<3;j++)annex('third',71+j*54,89,45,18,9.416,'storehouse');
 for(let j=0;j<2;j++)annex('third',3,78+j*24,66,18,9.646,'storehouse');
 for(const u of [-56,56,119,182])annex('third',u,-.26,55,13,8.94,'storehouse');
 annex('kiangsu',-35,1,28,18,10.024,'storehouse');
 annex('kiangsu',-42,54,31,24,12.692,'millShop');
 annex('kiangsu',-17,47,6,6,27.13,'stack');
 for(let j=0;j<3;j++)annex('kiangsu',27,51+j*21,57,17,8.128,'storehouse');
 // A through passage with shop-houses on the main street and smaller
 // residential courts at right angles behind the stone gate.
 for(let k=0;k<5;k++)for(const sign of [-1,1])
  annex('hongshou',sign*17.1,-18.51-k*15.43,28.11,10.82,8.166,'terraceRow');
 for(const k of ['dokow','naigai','fifth','shenxin','candle','union','hsinyu']){
  const q=byKey.get(k);
  for(const side of [-1,1]){
   if(annex(k,side*(q.w/2+9),-q.d/2-8,6,6,k==='union'?37.1:29.44,'stack'))break;
  }
 }
 function watch(q,label,alias,desc,road,x,z,aim,tilt=.16,fov=60){
  const hit=net.nearest(x,z,road),e=hit.e;
  const side=(x-hit.x)*e.v-(z-hit.z)*e.u>0?1:-1;
  const stop=net.place({e,d:hit.d+(hit.d<e.len/2?25:-25)},side);
  const heading=Math.atan2(aim.x-x,aim.z-z);
  views.push({...stop,boulevard:true,huxi:true,label,alias,desc,name:road,road,front:{x,z},siteCenter:q,approach:[],
   stroll:{x,z,heading,pitch:.18,streetView:{heading,tilt,fov}}});
  routes.push([stop.x,stop.z,x,z]);
 }
 function roadside(q,label,alias,desc,road,X,t,side,aim,tilt,fov){
  const e=net.edges.find(o=>o.name===road&&o.x===X&&o.z< -1450);
  const a=e.w/2+1.72;
  watch(q,label,alias,desc,road,e.x+e.u*t+e.v*a*side,e.z+e.v*t-e.u*a*side,aim,tilt,fov);
 }
 roadside(clock,'大自鸣钟','大自鳴鐘 钟楼 鐘樓 川村纪念塔 长寿路西康路口 沪西',
  '四面钟盘在劳勃生路和小沙渡路交会处。刻钟报时，游戏内时间加快。',robin,-5813,21,1,clock,.184,54);
 roadside(clock,'小沙渡路钟影','西康路望大自鸣钟','从小沙渡路向北望钟塔和工厂烟囱。',
  ferry,-5733,29,-1,clock,.109,49);
 const bridge={x:-5973,z:-2750};
 roadside(bridge,'造币厂桥','造幣廠橋 江宁路桥 洋钿厂桥 银元厂桥',
  '一九二九年架起的五孔木桥，从戈登路通往北岸。',gordon,-5879,49,1,bridge,.026,54);
 const landing=creekPoint(30),back=creekPoint(88);
 watch(landing,'小沙渡','西康渡 小沙渡渡口 西康路桥 Ferry Road',
  '苏州河边的小沙渡。按提示乘渡船到北岸。',ferry,landing.x,landing.z,back,-.112,63);
 watch(back,'小沙渡北岸','小沙渡回程','面向小沙渡路，招船回到公共租界。',north,back.x,back.z,landing,-.088,64);
 for(const [key,label,shift,tilt,fov] of [
  ['pressWorks','澳门路印刷厂街景',-11,.284,65],['hongshou','鸿寿坊弄口',9,.124,59],
  ['third','福新三厂街景',-9,.28,66],['kiangsu','药水厂小红楼',7,.146,64],
  ['union','上海啤酒厂街景',-18,.334,70],['jade','玉佛寺山门',7,.181,65],
  ['brigade','宜昌路瞭望塔',18,.457,71],['mint','造币厂柱廊',-21,.28,64],
  ['shenxin','申新九厂街景',13,.232,61]]){
  const q=byKey.get(key),base=places.find(a=>a.siteCenter===q);
  const a=relative(q,shift,q.d/2+q.gap+base.e.w+1.73);
  watch(q,label,base.label,'从街边看'+base.label+'。',base.name,a.x,a.z,base.front,tilt,fov);
 }
 // Fit the smaller residential blocks and sheds after the mapped parcels.
 // Keep the fire tower apron, three street corners and riverside open.
 const links=[...places,...views].map(s=>[s.x,s.z,s.stroll.x,s.stroll.z]);
 let unit=0;
 function extra(q){
  const {d,s}=localCreek(q.x,q.z);
  if(d> -10&&d<126&&Math.abs(s)<11+Math.hypot(q.w,q.d)/2)return;
  if(!inHuxi(q.x,q.z)||Math.hypot(q.x-tower.x,q.z-tower.z)<25)return;
  if(!dry(q)||!clear(q))return;
  // The clearance boxes end square but the driving envelope at a junction is rounded.
  for(const u of [-.5,.5])for(const v of [-.5,.5]){
   const p=relative(q,q.w*u,q.d*v);
   if(net.support(p.x,p.z)>-2.1)return;
  }
  for(const [x,z,X,Z] of links){
   const t=Math.max(0,Math.min(1,((q.x-x)*(X-x)+(q.z-z)*(Z-z))/((x-X)**2+(z-Z)**2)));
   const i=x+t*(X-x)-q.x,j=z+t*(Z-z)-q.z;
   if(Math.abs(i*q.a+j*q.b)<q.w/2+1.23&&Math.abs(j*q.a-i*q.b)<q.d/2+1.23)return;
  }
  q.unit=unit++;put(q);
 }
 const retail=[robin,ba,pen,gordon,ferry,poo,hart,seymour,old,'胶州路'];
 for(const e of net.edges){
  if(e.len<25||e.bridge||!inHuxi((e.x+e.X)/2,(e.z+e.Z)/2))continue;
  const housing=retail.includes(e.name)&&e.z> -2350&&e.Z> -2360;
  if(housing){
   const n=Math.floor((e.len-18)/7.292),w=(e.len-18)/n;
   for(const side of [-1,1])for(let j=0;j<n;j++){
    const shop=[robin,ferry,gordon].includes(e.name)||unit%9<3;
    const key=shop?'store':e.name===ba||e.name===poo?'lane':'gable';
    extra(roadLot(parcel,e,side,9+w*(j+.5),w-.269,11.06+unit%3,shop?unit%11===5?11.64:8.41:10.983,key));
   }
   continue;
  }
  if(![old,mo,mac,ich,river,seymour,gordon,ferry,north].includes(e.name))continue;
  const count=Math.floor((e.len-21)/36);
  for(const s of [-1,1])for(let i=0;i<count;i++){
   const w=(e.len-21)/count;
   const x=10.5+w*(i+.5);
   if(e.name===north&&e.x===-6008&&e.Z<e.z)continue;
   const k=e.name===river||e.name===north?'storehouse':i%3?'looms':'millShop';
   extra(roadLot(parcel,e,s,x,w-3.75,k==='looms'?25:16.31,k==='millShop'?12.3:8.75,k));
  }
 }
 // The riverside workers' settlement was still patchy before the summer of 1937.
 // Keep the lanes open and leave empty ground between the small clusters.
 for(const [x,z,rows,n,yaw] of [
  [-6390,-2272,3,7,.242],[-6462,-2247,4,7,.137],[-6508,-2218,3,4,.18],
  [-6419,-2306,1,5,.193],[-6562,-2281,1,7,.208],[-6689,-2253,1,8,.211],
  [-6593,-2222,3,4,.171],[-6655,-2202,3,6,.218],[-6749,-2207,4,5,.326],
  [-6340,-2221,4,7,.484],[-6476,-2162,2,6,-.136],[-6652,-2115,3,6,.271]
 ]){
  for(let l=0;l<rows;l++)for(let j=0;j<n;j++){
   const u=(j-n/2)*6.21,v=l*9.762+Math.cos(4*j+l)*.876,k=j+3*l;
   if(k%9===6)continue;
   extra(parcel(x+Math.cos(yaw)*u+Math.sin(yaw)*v,z+Math.cos(yaw)*v-Math.sin(yaw)*u,
    yaw+(l%2?pi:0)+.072*Math.cos(k),4.257+(k%3)*.421,5.117+(k%5)*.268,
    {key:'hut',type:'cottage',h:2.928+(k%4)*.227}));
  }
 }
 // Deep blocks of mill terraces, set back from the commercial strips.
 for(const e of net.edges){
  if(e.len<55||e.bridge||e.name===north||e.name===yard||e.name===wharf||!inHuxi((e.x+e.X)/2,(e.z+e.Z)/2))continue;
  const large=e.z< -2360&&e.Z< -2220;
  const width=large?46:29.64;
  for(const s of [-1,1])for(let k=0;k<(large?4:3);k++){
   const n=Math.floor((e.len-16)/width);
   for(let i=0;i<n;i++){
    const u=8+(i+.5)*(e.len-16)/n;
    const lot=roadLot(parcel,e,s,u,width-1.96,large?19.873:11.147,
     large?8.68:8.219,large?'looms':'terraceRow',(large?33:23)+k*(large?25:16.074));
    if(large&&lot.z< -2802&&lot.x> -5890&&lot.x< -5530)continue;
    if(!large&&lot.z> -2385&&lot.z< -2230&&lot.x< -5260&&lot.x> -5710)continue;
    extra(lot);
   }
  }
 }
 for(const q of lots)if(['store','lane','gable'].includes(q.key)){
  q.ends=[];
  for(const sign of [-1,1]){
   const {x,z}=relative(q,sign*(q.w/2+1.22),0);
   if(!slots.at(x,z).some(o=>o!==q&&Math.abs((x-o.x)*o.a+(z-o.z)*o.b)<o.w/2&&
    Math.abs((z-o.z)*o.a-(x-o.x)*o.b)<o.d/2))q.ends.push(sign);
  }
 }
 function ground(x,z,best){
  if(!inHuxi(x,z))return best;
  if(!net.wet(x,z))best=Math.max(best,1);
  for(const q of slots.at(x,z)){
   if(q.reserved&&!q.huxi)continue;
   const dx=x-q.x,dz=z-q.z;
   best=Math.min(best,Math.max(Math.abs(dx*q.a+dz*q.b)-q.w/2,Math.abs(dx*q.b-dz*q.a)-q.d/2));
  }
  if(Math.abs(x-tower.x)<20&&Math.abs(z-tower.z)<20)best=Math.min(best,Math.hypot(x-tower.x,z-tower.z)-tower.r);
  return best;
 }
 return net.huxi={lots,places,views,routes,ground,boat:sampan()};
}

export function huxiRoof(q,u,v){
 if(q.key==='hut')return q.h-.967*Math.min(1,Math.abs(v)/(q.d*.5+.295));
 if(q.key==='third'||q.key==='kiangsu'){
  const ridge=q.key==='third'?2.62:2.383;
  if(q.key==='third'&&Math.abs(u)<2.684&&Math.abs(v)<2.841)return q.h-.008;
  const edge=Math.min(q.w/2+.514-Math.abs(u),q.d/2+.514-Math.abs(v));
  return q.h-ridge*(1-edge/(q.d/2+.514));
 }
 if(q.key==='brigade')return Math.abs(u)<2.525&&Math.abs(v-q.d*.5+4.7)<2.52?q.h:13.3;
 if(q.key==='jade')return Math.abs(v)<14?13.67:8.39;
 if(q.key==='looms')return q.h-2.1*((v/q.d+.5)*3%1);
 return q.h;
}

// Four real seconds for a game minute. The hands and chimes share the
// simulation time, including after pausing, a teleport or a day/night change.
export const dialTime=(t,night)=>(night?20:10)*60+42.5+t/4;
export const struckQuarter=(a,b)=>b>=a&&b-a<2&&Math.floor(dialTime(a,false)/15)<Math.floor(dialTime(b,false)/15);
