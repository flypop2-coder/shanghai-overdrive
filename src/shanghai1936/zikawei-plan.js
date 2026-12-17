// The 1933 1:7800 Zi-ka-wei inset places the two groups on opposite
// banks. Positions use the historical POIs as ties, with local offsets
// for the entrances. Dimensions for ancillary blocks are estimates.
// https://www.virtualshanghai.net/maps/collection?ID=136
// https://www.thepaper.cn/newsDetail_forward_24886428
const east=Math.PI/2, north=Math.PI;
// Survey labels at these coordinates refer to the hand-placed sites.
// Keep unrelated points such as 電影公司 even at the closest zoom.
const pins=new Set(['聖母院','聖依納爵主教座堂','聖衣院','徐匯女中學','學校','徐家匯圖書館','徐匯公學','氣象台','土山灣慈母堂孤兒院','教堂']);
export function campusMarker(x,z,name){
 return x> -6280&&x< -5800&&z>3400&&z<4250&&pins.has(name);
}
export function zikaweiDistrict(x,z){
 return x< -5530&&x> -7400&&z>3150&&z<4380;
}
export const campus=[
 ['ignatius','徐家汇天主堂','徐汇中学通道',-6175,3663,east,44,83,57,'徐家汇大教堂 徐家汇天主教堂 徐家匯天主堂 聖依納爵主教座堂 圣依纳爵堂 天主堂街 徐家汇源 St Ignatius',
  '一九一〇年落成。正面向东，双尖塔之间是玫瑰窗。由西岸街巷可达教堂前庭，入内可沿中廊走到祭台前。'],
 ['bibliotheca','徐家汇藏书楼','蒲西路',-6041,3598,east,46,16,14,'徐家汇天主堂藏书楼 徐家匯圖書館 徐汇大书房 徐家汇图书馆 徐家匯藏書樓 徐保禄路 Bibliothèque de Zikawei',
  '耶稣会的两层书楼。平日不对外开放，今天随介绍人入内。底层中文书部有竹帘和卡片目录，上层存放西文书。'],
 ['college','徐汇中学','徐汇中学南廊通道',-6210,3486,0,103,34,24,'徐汇公学 崇思楼 徐匯公學 聖依納爵公學 圣依纳爵公学 虹桥路68号',
  '徐汇公学于一九三二年改名。崇思楼一九一八年落成，南面有长柱廊和两式老虎窗。由南廊通道可见正立面。'],
 ['residence','耶稣会住院','蒲西路',-6054,3652,east,42,18,20,'神父楼 徐家汇耶稣会总院 藏书楼南楼',
  '藏书楼以南的神父楼。一九三一年改建为四层外廊式楼房，木百叶门窗朝向院子。'],
 ['observatory','徐家汇观象台','文定公墓道',-6156,3768,0,52,22,35,'徐家汇天文台 上海气象博物馆 徐家汇气象台 氣象台 测风塔 Siccawei Observatory',
  '这里的气象观测与外滩信号台相连。砖木高塔已换成钢架测风塔，院内有百叶箱、雨量器和观测坪。'],
 ['paul','徐光启墓','文定公墓道',-6311,3796,east,73,74,10,'徐文定公墓 徐光启 光启公园 徐保禄 Paul Siu',
  '一九三三年逝世三百周年修墓后，十字架周围有铁栏。墓道、石像与树列按记载推绘。'],
 ['seminary','徐家汇小修院','文定公墓道',-6166,3961,north,97,25,15,'小修道院 耶稣会小修院 Petit Séminaire',
  '观象台以南的修院。沿天主堂街往文定公墓道，可见北侧入口。'],
 ['major','徐家汇大修院','土山湾工场通道',-6162,4030,0,96,46,22.8,'天主教大修院 徐汇区政府 徐家汇总修院 Grand Séminaire',
  '一九二八年奠基，次年落成。南面四层，中央山花上刻有奠基年份，北侧礼堂跨三层。'],
 ['tousewe','土山湾孤儿工艺院','土山湾工场通道',-6153,4174,north,109,46,15,'土山湾孤儿院 土山灣慈母堂孤兒院 土山湾博物馆 土山湾印书馆 土山湾画馆 Tousewe',
  '土山湾的印书、木工和绘画作坊集中于河湾里。院墙内布置了工棚、晾纸架与装运印件的手车。'],
 ['convent','徐家汇圣母院','蒲东路',-5846,3637,-east,67,92,18,'聖母院 圣母院 拯亡会 献堂会 徐汇女中',
  '蒲东路一侧的院群。主楼、翼廊、小堂隔水面向藏书楼，院内还设有女工场。'],
 ['school','启明女校','圣母院通道',-5832,3560,north+.28,92,22,17,'启明女中 启明楼 徐匯女中學 上海市第四中学 天钥桥路100号',
  '一九一七年建成的三层砖木校舍，教室之间有长廊。建筑位置参照圣母院一带的旧图。'],
 ['carmel','圣衣院','蒲东路',-5937,4193,-east,55,73,17,'聖衣院 徐家汇圣衣院 教堂 加尔默罗 Carmel',
  '河湾东侧的围院，西望土山湾。南侧小堂、回廊和院界按旧图位置推绘。'],
 // Old street and the sites of the magazine / normal school. The name
 // "徐汇师范" continued on maps after the merger in 1934.
 // https://m.thepaper.cn/newsDetail_forward_5522318
 // https://m.thepaper.cn/baijiahao_21440479
 ['bazaar','徐镇路菜市街','菜市街',-6037.53,3363.64,Math.atan2(45,-26),40,13,9.4,'徐家汇老街 徐镇路老街 菜市场 菜市街 早市 夜市 茶馆',
  '两排店屋沿街排列，楼上住家，楼下设店。白天卖菜，夜市点油灯卖熟食。路口和店屋依街史推绘，摊名为拟设。'],
 ['editor','圣教杂志社','蒲西路',-6058,3730,east,41,17,15,'聖教雜誌社 圣教杂志 博物院旧址',
  '原徐家汇博物院的三层楼。博物院迁往震旦大学后，旧楼改由《圣教杂志》社使用。'],
 ['normal','徐汇师范旧校舍','蒲西路',-6057,3778,east,43,20,14.8,'徐匯師範 徐汇师范学校 Normal School 徐家汇书院',
  '一九二五年扩建校舍，一九三四年并入徐汇公学。位置在杂志社与小学之间，图上沿用旧名。'],
 ['primary','汇师小学','蒲西路',-6069,3824,east,32,18,10.6,'类思小学 徐汇师范学校附属小学 徐家汇书院',
  '可从蒲西路北行经过师范校舍与杂志社。原类思小学曾作师范附小，简称汇师小学。'],
 ['sicca','徐家汇站','徐家汇站通道',-7205,3825,Math.atan2(875,-521),23,9,6.6,'徐家汇火车站 沪杭铁路 宜山路 凯旋路2115号 Siccawei Station',
  '京沪沪杭甬铁路沿线的小站。六十一次客车在此停靠，候车平房和月台依旧图与回忆资料推绘。']
];

export function local(q,u,v){
 return {x:q.x+q.a*u-q.b*v,z:q.z+q.b*u+q.a*v};
}
export function inCompound(x,z){
 return x> -6360&&x< -6060&&z>3437&&z<3868||
  x> -6240&&x< -6010&&z>3880&&z<4216||
  x> -5996&&x< -5720&&z>3500&&z<3830||
  x> -6110&&x< -5990&&z>3500&&z<3842||
  x> -7220&&x< -7040&&z>3690&&z<3970;
}
export function townLots(net,parcel,slots,barriers,clear,dry){
 const sites=[];
 function reserve(q,u,v,w,d){
  const {x,z}=local(q,u,v);
  barriers.add(parcel(x,z,q.angle,w,d,{}),x,z,x,z,Math.hypot(w,d)/2+13);
 }
 for(const [kind,label,road,x,z,angle,w,d,h,alias,desc] of campus){
  const q=parcel(x,z,angle,w,d,{sicca:kind,name:label,road,h,reserved:true});
  if(!clear(q)||!dry(q))throw Error('徐家汇地块冲突 · '+label);
  slots.add(q,x,z,x,z,Math.hypot(w,d)/2+16);
  const front=local(q,0,d/2),hit=net.nearest(front.x,kind==='observatory'?3880:front.z,road);
  const ux=front.x-hit.x,uz=front.z-hit.z,len=Math.hypot(ux,uz);
  const sign=Math.sign(ux*hit.e.v-uz*hit.e.u)||1;
  const stop=net.place(hit,sign),width=kind==='ignatius'?6:kind==='bibliotheca'?3.7:2.8;
  const walk={x:hit.x,z:hit.z,u:ux/len,v:uz/len,len:len-.41,width};
  const o={...stop,siteCenter:q,sicca:kind,walk,label,road,name:road,desc,alias,facade:front};
  if(kind==='ignatius'||kind==='bibliotheca'){
   Object.assign(o,{id:kind,site:q,angle,front,reach:len-hit.e.w/2,
    door:{...local(q,0,d/2+1.46),heading:angle+north},exit:{...local(q,0,d/2+4.41),heading:angle},
    title:kind==='ignatius'?'徐家汇天主堂 · 中廊':'徐家汇藏书楼 · 书库',
    event:kind==='ignatius'?'尖拱与玫瑰窗':'凭函访书',mark:kind==='ignatius'?'堂':'藏'});
  }
  if(kind==='bazaar'){
   const mirror=local(q,0,26.52);
   const sister=parcel(mirror.x,mirror.z,angle+north,w,d,{sicca:kind,name:label,road,h,reserved:true});
   if(!clear(sister)||!dry(sister))throw Error('菜市街东排地块冲突');
   slots.add(sister,sister.x,sister.z,sister.x,sister.z,41);
   o.annex=sister;
   const corner=net.nearest(-6014,3378,road);
   Object.assign(o,net.place(corner,corner.e.v<0?1:-1));
  }
  if(kind==='sicca')reserve(q,0,-20,192,35);
  const r=parcel((front.x+hit.x)/2,(front.z+hit.z)/2,Math.atan2(-uz,ux),len+1,2*width+2,{});
  barriers.add(r,front.x,front.z,hit.x,hit.z,15);
  net.forecourts.push(walk);sites.push(o);
 }
 return sites;
}

// All offsets below are in metres with the main entrance facing +Z.
// A block is [centre x,z, width,depth, eaves,rise,storeys]. The long axis
// of each roof is its ridge. Leave the intervening courtyards walkable.
export const townBlocks={
 ignatius:[[0,-1.5,28,80,12,0],[0,-17,44,14,17,8],[0,-1.5,13,80,19,8],
  [0,39.8,13,3.4,19,8],[-10.5,36.75,8,9.5,32,25],[10.5,36.75,8,9.5,32,25]],
 bibliotheca:[[0,0,46,16,10,4,2]],
 college:[[0,-6,102,21,16.5,5.4,4],[-44.5,10,14,14,16.5,5.4,4],[44.5,10,14,14,16.5,5.4,4],[0,10,18,14,17.4,6.6,4]],
 residence:[[0,0,42,18,16.8,3.2,4]],
 observatory:[[0,-2,52,18,9,3.4,2],[0,0,12,22,14,2.2,3]],
 seminary:[[0,-4,97,17,11.4,3.6,3],[-38,8.5,15,8,11.4,3.6,3],[38,8.5,15,8,11.4,3.6,3],[0,8.5,14,8,11.4,3.6,3]],
 major:[[0,13,66,16,15.6,3.91,4],[-40.5,2,15,42,15.6,3.91,4],[40.5,2,15,42,15.6,3.91,4],[0,14,14,18,15.6,6.28,4],[0,-9,13,28,15.6,4.72,4]],
 tousewe:[[0,-16,109,14,10.6,4,3],...[-47,-22,22,47].map(x=>[x,7,15,32,6.8,3.4,2])],
 convent:[[0,-38,67,16,12,4,3],[-26.5,0,14,60,10.5,3,2],[26.5,0,14,60,10.5,3,2],[0,38,67,16,13.5,4.5,3],[0,-13,13,34,9.2,5,2]],
 school:[[0,0,92,22,13.2,3.8,3]],
 carmel:[[0,-29,55,15,11,3.5,2],[-20,7.5,15,58,11,6,2],[21,7.5,13,58,9.6,3.4,2],[4,30,33,13,10.8,3.4,2]],
 sicca:[[0,0,23,9,4.2,2.4,1]],
 editor:[[0,0,41,17,11.62,3.38,3]],
 normal:[[0,0,43,20,11.44,3.36,3]],
 primary:[[0,0,32,18,7.73,2.87,2]],
 bazaar:[[0,0,40,13,7.11,2.29,2]],
 paul:[]
};
export function townHeight(q,u,v,y,pad=0){
 const s=q.sicca,a=Math.abs(u);
 if(s==='paul'){
  const t=(u/9)**2+((v+13)/10)**2;
  if(a<.47+pad&&Math.abs(v+3)<.45+pad)return 9.8;
  if(Math.abs(a-6)<.8+pad&&Math.abs(v-15)<9+pad)return 2.5;
  return 4.5*Math.sqrt(Math.max(0,1-t));
 }
 let top=s==='observatory'&&Math.max(a,Math.abs(v))<1.72+pad?35:0;
 for(const [x,z,w,d,e,r] of townBlocks[s]){
  const i=Math.abs(u-x),j=Math.abs(v-z);
  if(i>w/2+pad||j>d/2+pad)continue;
  const taper=e===32?Math.max(i/4,j/4.75):d>w?i*2/w:j*2/d;
  top=Math.max(top,e+r*Math.max(0,1-taper));
 }
 return top;
}
