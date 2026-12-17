import {pose} from './network.js';
import {world} from './nanking-plan.js';
import {onBridge} from './creek-bridges.js';

// North bank between Kiangse Road and Thibet Road. Coordinates fitted to
// the quay lines in the 1935 harbour sheet and 1936 city plan. The
// commercial buildings retain their pre-1937 uses and names.
// https://gis.sinica.edu.tw/shanghai/
// https://www.shhk.gov.cn/zjhk/001003/001003002/20140902/e6bbb4ce-8d6b-4d2f-b525-115b35d40766.html
// Clockwise in the X/east, Z/south chart. Two open courts, not a solid
// trapezoid. The crown sits at the change in direction on the river.
const ribbon=[
 [-40,-51],[71,-29],[76,-27],[78,-23],[78,-18],[72,3],[68,8],[64,10],
 [44,8],[43,12],[40,15],[34,17],[14,17],[10,18],[7,19],[3,20],
 [-73,28],[-78,27],[-80,25],[-79,21],[-75,15],[-71,12],
 [-12,5],[-46,1],[-49,-2],[-50,-8],[-46,-21],[-28,-19],[-30,-14],
 [55,-7],[58,-15],[-46,-36]
];
// Recess the central wing between the two return blocks.
const fronts=[
 ['embank','河滨大楼','北苏州路',-1664,-2134,.795,162,102,28.632,[1,20],
  '河滨公寓 河濱大樓 北苏州路400号 Embankment Building 沙逊公寓',
  '沿河的弯折公寓。底层为商铺，楼上有办公室和住宅。按八层推绘，旧式层号自零开始。',ribbon],
 ['tianhou','天后宫','北苏州路',-1756,-2084,.274,29.6,78.6,14.22,[0,39.3],
  '天妃宫 天后宮 天后宫戏台 北河南路 河南北路 出使行辕 妈祖',
  '在河南路桥北堍。沿中轴排列头门、戏楼和大殿，两侧有看楼与钟鼓亭。办学与集会曾共用这一带。'],
 ['assembly','上海市商会','北苏州路',-1801,-2025,.214,68,128,17.76,[0,63.4],
  '上海总商会 上海總商會 商会议事厅 北苏州路470号 中国商品陈列所 国货陈列馆 Chinese Chamber of Commerce',
  '旧称上海总商会。进石门走过甬道，可参观议事大厅和北楼的国货展柜。',[
   [-34,-64],[34,-64],[34,22],[20,29],[9,57],[5.95,64],[-5.95,64],[-9,57],[-15,25],[-34,22]]],
 ['shenyu','慎余里','天潼路',-2190,-2078,Math.PI+.146,71,118,11.174,[4.82,59],
  '慎餘里 天潼路847弄 唐家弄 过街楼 石库门 月份牌 慎余里印务铺 彩色石印',
  '过街楼旁可进入印务铺，套印一张月份牌。街廓依原址绘制，铺内按附近印刷业推绘。'],
 ['packing','怡和打包厂','北苏州路',-2400,-2021,.024,122,60,21.02,[0,30],
  '怡和打包行 北苏州路912号 怡和洋行 Jardine',
  '成排高窗和砖砌厂房，货包从河埠进入货门。'],
 ['industrial','中国实业银行仓库','北苏州路',-2621,-1957,.481,74.2,58,23.997,[0,29],
  '北苏州路1028号 中国实业银行堆栈 文安路 金融仓库',
  '北岸的金融仓栈。注意窗间长竖肋、卸货雨篷和顶层女儿墙。'],
 ['sihang','四行仓库','光复路',-2860,-1795,0,68,77,25,[-.5,32.11],
  '四行信托部沪分部仓库 四行倉庫 光复路21号 北四行 四行储蓄会 Sihang',
  '沿光复路的两座仓库。西部为四行信托部，东部是大陆银行。进西库看堆货、过秤和存栈凭单。',
  [[-34,-32.4],[30,-34.2],[30,15.75],[-21.22,43.32]]],
 ['continental','大陆银行仓库','光复路',-2808,-1808,0,44,60,24.75,[1.22,10.884],
  '大陸銀行倉庫 光复路1号 大陆仓库',
  '紧邻四行西库的东仓，按独立货栈处理，两座仓库各有装卸门。',
  [[-21.45,-21.23],[20,-26.22],[22,-4],[-21.45,28.267]]],
 ['gas','大英自来火房','苏州路',-2801,-1644,Math.PI,146,109,23.4,[0,39.45],
  '英商煤气公司 煤气厂 煤气包 大英自来火厂 Gas Works',
  '泥城一带的旧煤气厂地块。按港图绘出临河气柜、砖砌厂房和围墙，气柜高度为推估。',
  [[-73,-34],[-64,58],[-8,43],[68,9],[72,-46]]]
];
const bridgeStops=[
 ['江西路桥','江西路','自来水桥 自來水橋 Kiangse Road Bridge','木桥承托过河水管，桥面可走行人和轻便小车。',-1582,-2169],
 ['河南路桥','河南路','铁马路桥 铁大桥 天后宫桥 河南路桥北堍','三孔水泥桥，北端可看河滨大楼和天后宫。',-1712,-2091],
 ['山西路桥','山西路','盆汤弄桥 新木桥 盆湯弄橋','六孔木桥，供行人与轻便小车通行。',-1902,-1883],
 ['老闸桥','福建路','老閘橋 福建路桥 福建中路桥','这里仍是七孔木桥，过桥可去北福建路和天潼路。',-2074,-1852],
 ['浙江路桥','浙江路','垃圾桥 浙江路钢桥 浙江路鐵橋 Chekiang Road Bridge','从南堍沿双轨穿过鱼腹式钢桁架。两侧另有慢车道和人行道。',-2310,-1972],
 ['西藏路桥','虞洽卿路','新垃圾桥 西藏中路桥 西藏路桥北堍 Thibet Road Bridge','向西北过三孔混凝土桥，前方是光复路沿河仓库。',-2750,-1839]
];
export function riverBend(net,add,places,parcel,pin,parcelReserve){
 for(const [key,name,road,x,z,angle,w,d,h,point,alias,desc,shape]of fronts){
  const q={...parcel(key,x,z,angle,w,d,h,shape),upper:true,name,road,alias,desc};
  add(q);
  const entry=key==='assembly'?{id:'assembly',mark:'商',event:'议事厅和国货陈列',title:'上海市商会 · 甬道'}:
   key==='shenyu'?{id:'press',mark:'印',event:'套印月份牌',title:'慎余里 · 印务铺'}:
   key==='sihang'?{id:'sihang',mark:'仓',event:'沿河存栈',title:'四行仓库 · 西库'}:null;
  const building=pin(net,q,world(q,...point),entry);
  places.push(building);
  if(key==='tianhou'){
   // Reserve the approach as well as the walled compound so procedural
   // shops cannot fill in the space in front of the opera stage.
   const {x,z}=world(q,9.16,53.7);
   const court={x,z,angle:q.angle,a:q.a,b:q.b,w:26.2,d:29.18,reserved:true};
   parcelReserve(court);
   const e=world(q,0,38.547);
   net.forecourts.push({...e,u:Math.sin(building.angle),v:Math.cos(building.angle),len:35.1,width:2.59});
  }
  if(key==='shenyu'){
   const a=world(q,0,65);
   net.forecourts.push({...a,u:q.b,v:-q.a,len:123,width:1.99});
   for(let j=0;j<7;j++){
    const side=world(q,-33.8,alley(j));
    net.forecourts.push({...side,u:q.a,v:q.b,len:67.6,width:j===6?.741:1.367});
   }
   places.push({...pin(net,q,world(q,0,59)),label:'慎余里总弄',alias:'慎餘里總弄 过街楼下',boulevard:true,tilt:.139,
    desc:'从天潼路穿过沿街过街楼，步行进总弄，两侧是石库门和支弄。',
    stroll:{...world(q,0,60.64),y:0,heading:q.angle+Math.PI,pitch:.116}});
  }
  if(key==='embank'){
   const stop=net.place(net.nearest(-1588,-2057,'苏州路'),1);
   places.push({...stop,boulevard:true,tilt:.146,facade:world(q,0,18),label:'苏州路北望',name:'苏州路',
    desc:'从河南路桥与江西路桥之间的南岸看河滨大楼沿河转折的长翼。',alias:'河滨大楼远眺 苏州路北望'});
  }
 }
 for(const [label,road,alias,desc,x,z]of bridgeStops){
  const b=net.creekBridges.find(q=>q.type===label);
  const first=b.segments[0];
  const e=first.a.arms.find(a=>a.e.name===road).e;
  const sign=e.b===first.a?1:-1,dist=Math.min(e.len*.6,24);
  const spot=net.place({e,d:sign===1?e.len-dist:dist},sign);
  const pin={...spot,boulevard:true,label,alias,desc,name:road,tilt:.126,facade:{x,z}};
  if(b.lightOnly){
   const [u,y,v]=onBridge(b,b.middle,-.665);
   pin.stroll={x:u,y,z:v,heading:Math.atan2(x-u,z-v),pitch:.391};
  }
  places.push(pin);
 }
}
const alley=j=>j===6?44.61:-44.94+15.04*j;
export function bendHeight(q,x,z,pad,y=0){
 switch(q.key){
  case 'embank':return Math.hypot(x-2,z-12)<6.06+pad?35.77:q.h;
  case 'shenyu':{
   if(Math.abs(x)<2.26-pad&&(z<45.73-pad||y<4.05))return 0;
   for(let j=0;j<7;j++)if(Math.abs(z-alley(j))<(j===6?.893:1.567)-pad)return 0;
   if(z<45.69-pad){
    const row=Math.max(0,Math.min(6,Math.round((z+52.46)/15.04)));
    return 10.4-.417*Math.abs(z+52.46-row*15.04);
   }
   return q.h;
  }
  case 'tianhou':
   if(z>25-pad)return 10.633;
   if(z<-5+pad)return q.h;
   if(Math.abs(x)>8.91-pad)return 9.851;
   return 0;
  case 'assembly':
   if(z< -35+pad)return 15;
   if(Math.abs(x)<22+pad&&z> -23-pad&&z<10+pad)return q.h;
   if(z>59-pad)return 10.745;
   return 0;
  case 'gas':
   for(const [u,v,r,h] of gasHolders)if(Math.hypot(x-u,z-v)<r+pad)return h;
   return z< -7+pad?11.3:0;
  default:return q.h;
 }
}
export const gasHolders=[[-44,26,16.85,23.4],[-7,16,13.43,20.17],[21,9,10.21,16.764],[48,1,8.093,14.193]];
