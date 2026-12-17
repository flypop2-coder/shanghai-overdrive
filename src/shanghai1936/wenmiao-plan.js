// Shanghai City Education Centre, municipal zoo and P'eng-lai Market.
// Frame in metres tied to the 1936 through street at the old West Gate.
// Siting: Academia Sinica 1936 and 1937 sheets, NLC416-08jh010127-9260
// (pp. 38–40 of the scan), and the more legible 1934 plan reproduced
// at https://oldkids.cn/blog/view.php?bid=1663102 . Lane widths are fits.
export const axis=Math.atan2(197,337);
const ca=Math.cos(axis),sa=Math.sin(axis);
export const site=(u,v)=>({x:-1210+ca*u+sa*v,z:706-sa*u+ca*v});
export const gridPoint=(x,z)=>[(x+1210)*ca-(z-706)*sa,(x+1210)*sa+(z-706)*ca];
const xy=(u,v)=>{const p=site(u,v);return [Math.round(p.x),Math.round(p.z)];};
function mapShape(...p){
 const ring=[];
 for(let j=0;j<p.length;j+=2){const {x,z}=site(p[j],p[j+1]);ring.push(x,z);}
 return ring;
}
export function wenmiaoStreets(roads,book,services){
 if(roads.some(r=>r[0]==='学前街'))return;
 const at=(road,x)=>roads.findIndex(r=>r[0]===road&&r[3]===x);
 const west=at('文庙路',-1458),north=at('学院路',-1532);
 if(west<0||north<0)return;
 // A point inserted on Chung Hwa must leave the segment index and
 // services in place. All four junctions share actual routing nodes.
 const old=xy(-94,0),academy=xy(41,0),alley=xy(3,0);
 const NW=xy(-94,-148),NE=xy(41,-142);
 const S=xy(3,75),E=xy(172,91),lane=xy(172,0);
 const left=[-1370,891],right=[-1109,1037];
 const lower=at('蓬莱路',-1262),market=xy(0,161);
 // Split additions at the end of the atlas so existing unrelated edge
 // ids (used to seed storefronts and traffic) do not shift.
 function split(id,change,...points){
  // Untouched survey records and service lists can still alias the input
  // atlas. Copy on write so returning to 1936 always starts from the same tile.
  const row=roads[id],part=Object.assign(row.slice(0,3),change),count=row.length-3;
  const next=roads.length;
  roads[id]=[...part,...points.slice(0,count)];
  roads.push([...part,...points.slice(count-2)]);
  for(const [line,entries] of Object.entries(services)){
   if(entries.includes(id))services[line]=[...entries,next];
  }
 }
 split(at('中华路',-1262),{},-1262,968,...left,-1458,829);
 split(west,{},-1458,829,...xy(-150,-5),...old,...alley,...academy,...lane,-849,497);
 split(north,['梦花街',5.8],-1532,614,...xy(-191,-176),...NW,...NE,-1216,555,-988,444);
 split(lower,['尚文路'],-1262,968,...xy(-87,213),-1072,892,-917,818,-769,799);
 roads.push(['老道前街',4.52,0,...NW,...old],['学宫街',4.71,0,...NE,...academy],
  ['学前街',5.18,0,...alley,...S,...market],
  ['永宁街',4.881,0,...xy(-87,213),...xy(-86,166),...market,...xy(61,170)],
  ['蓬莱路',7,0,...left,...xy(-183,75),...S,...E,...xy(238,132),-775,735],
  ['街巷',4.22,0,...lane,...E],
  ['街巷',4.42,0,...xy(61,170),...xy(76,193),-1072,892],
  ['街巷',4.61,0,...right,-1072,892]);
 Object.assign(book,{
  梦花街:['MOONHOU LEOU KA','梦花楼街'],老道前街:['','道前街'],学宫街:['','學宮街'],
  学前街:['','學前街'],尚文路:['SHANG WEN ROAD','尚文路'],蓬莱路:['PON LAI ROAD','蓬萊路'],
  文庙路:['WEN MIAO ROAD','文廟路']
 });
}

// Three courtyards in a shared frame. Passable ground, navigation,
// overhead clearance and the mini-map all use these same records.
export const grounds=[[-26,-69,119,122],[-69,36,129.8,56],[-81,118,145,73]];
export const pondShapes=[
 [-67,-19,-51,-19,-51,-33,-58,-33,-65,-30,-68,-25],
 [-45,-19,-29,-19,-28,-25,-31,-30,-38,-33,-45,-33],
 [5,-82,13,-82,17,-80,21,-74,20,-68,15,-63,11,-62,6,-64,3,-71],
 [-74,14,-44,14,-42,20,-43,28,-49,38,-57,38,-57,34,-51,32,-48,26,-53,21,-61,20,-68,24,-70,30,-68,36,-59,37,-59,40,-70,40,-74,36,-72,28],
 [-84,35,-77,33,-72,41,-83,45,-90,42],
 [-78,46,-61,44,-66,48,-82,50]
];
export const wenWater=pondShapes.map(p=>mapShape(...p));
export const paths=[
 [5.1,-48,0,-48,-64],[3.1,-48,-37,-5,-37,-5,-40],[3.07,-5,-53,-5,-91],[4.92,-48,-86,-48,-104],
 [2.91,11,0,11,-23,-5,-23],[3.25,-48,-53,-5,-53,22,-53,22,-91],
 [2.661,-47,-92,-31,-92,-24,-86,-7,-86,1,-86,1,-73],
 [2.64,-48,-38,-73,-38,-73,-95,-48,-95],
 [2.44,-27,-38,-27,-90],[2.68,23,-86,24,-111,1,-111],
 [4.04,-22,0,-22,17,-30,20,-34,23,-36,32,-32,40,-20,41,-10,40,-9,29],
 [3.118,-33,20,-41,17,-42,12,-76,12,-78,22,-78,30,-76,32],
 [3.157,-36,32,-44,39,-52,42,-60,42,-73,43,-85,46,-101,46,-117,47,-124,45,-124,25,-79,25],
 [2.453,-32,40,-40,48,-64,52,-76,52,-95.81,52,-98,57,-104,59,-110,48],
 [2.522,-97.61,26,-97.61,46],[2.58,-59,42,-58,34],[2.61,-18,17,-18,23,-16,28,-21,33,-26,41],
 [2.331,-22,17,-27,24,-20,29,-10,30],
 [5.481,-151,120,-86,120,-6,120,2,120],[4.62,-88,75,-88,158],
 [3.219,-148,82,-148,153],[3.68,-34,82,-34,151]
];
export const pathsOnMap=paths.map(([w,...points])=>[w,mapShape(...points)]);
export const planLots=[];
const house=(key,u,v,w,d,h,label='',turn=0)=>planLots.push({key,u,v,w,d,h,label,turn});
// The former examination precinct. Respect the 1932 conversions.
// The slit down the middle of the reading rooms remains a through way.
house('reading',-57.5,-42.2,13,6.6,8.7,'大成门时事阅览室');
house('children',-38.5,-42.2,13,6.6,8.7,'儿童阅书室');
house('hall',-48,-75,31,18,15.3,'大成殿');
house('ancestral',-48,-111.4,26.47,11.52,10.6,'崇圣祠');
house('east',-16,-69.82,11.16,26.39,7.12,'东庑',-Math.PI/2);
house('west',-80.35,-69.82,7.48,33.146,7.12,'西庑',Math.PI/2);
house('ming',-4.7,-46.17,19.916,10,10.03,'明伦堂');
house('kuixing',19.45,-32.29,9.363,9.363,19.54,'魁星阁');
house('books',-5,-100,23.68,13.08,12.688,'尊经阁图书馆');
house('health',-22.31,-21.08,8.78,17.119,7.12,'健康教育展览室',Math.PI/2);
house('office',22.73,-16.33,13.5,7.372,6.33,'',Math.PI);
house('gallery',-21.068,-110.081,6.23,21.3,6.24,'',-Math.PI/2);
house('gallery',14.73,-115.496,23.925,5.372,6.24);
house('gallery',-67.168,-111.372,5.12,23.13,6.24,'',Math.PI/2);
// Zoo. The long southern sheds, two bird pavilions, island and gate
// face the same way as on the printed plan. A narrow dry neck links
// the island pavilion and its viewing terrace to the southern walk.
house('ticket',-30.14,10.781,9.65,5.425,5.37,'售券处',Math.PI);
house('staff',-15.878,10.781,6.86,5.425,5.37,'',Math.PI);
house('species',-54,59.28,30.78,9.08,6.082,'动物园标本室',Math.PI);
house('lab',-85.077,59.441,19.145,8.79,5.791,'',Math.PI);
house('officeZoo',-31.715,56.552,9.24,8.478,5.748,'',Math.PI);
house('beasts',-101.64,17.561,39.63,9.79,5.374,'猛兽棚');
house('bamboo',-128.382,29.422,5.829,31.38,4.966,'',Math.PI/2);
house('small',-110.41,37.718,20.712,9.724,3.968,'小动物棚');
house('small',-86.01,38.637,17.11,9.44,3.974,'小动物棚');
house('pens',-19.21,47.516,20.511,8.409,4.63,'鹿棚',Math.PI);
house('rock',-10.319,21.63,8.78,8.84,4.65,'');
house('crane',-29.082,31.46,5.73,5.73,5.42,'小鸟亭');
house('crane',-40.265,24.53,5.73,5.73,5.42,'小鸟亭');
house('island',-58,28.391,12.14,8.75,5.665,'水榭');
// P'eng-lai Market was still in use. Six double sided rows of 24
// single-storey shop bays. The arrangement within the block is inferred.
for(let j=0;j<6;j++)for(const s of [-1,1])
 house('shops',s<0?-117.75:-61.113,[88.95,100.59,112.22,127.659,138.64,149.313][j],s<0?49.873:43.353,6.66,4.323,'',j<3?0:Math.PI);
house('theatre',-20.82,102.42,19.374,28.44,14.704,'蓬莱大戏院');
house('commerce',-20.723,138.39,19.739,21.377,7.311,'',Math.PI);
// Entrances appear as pairs of piers. Do not give a lintel a solid
// footprint at walking height.
export const walls=[];
const wall=(u,v,w,d,h=2.34)=>walls.push({u,v,w,d,h});
for(const [x,y,W,D]of grounds.slice(0,2)){
 for(const s of [-1,1])wall(x+s*W/2,y,.341,D);
 wall(x,y+(y<0?-1:1)*D/2,W,.348);
}
for(const [l,r]of [[-85.5,-56.4],[-39.6,8.46],[13.54,33.5]])wall((l+r)/2,-8,r-l,.379);
for(const [l,r]of [[-133.9,-25.241],[-18.979,-4.1]])wall((l+r)/2,8,r-l,.461,1.946);
for(const x of [-56.4,-51.443,-44.557,-39.6])wall(x,-8,.683,.679,6.527);
for(const x of [-50.948,-45.052])wall(x,-42.216,.514,6.418,7.783);
for(const v of [116.75,127.36])wall(-10.747,v,.587,.671,5.384);
export const through=[[-10.747,122.055,.704,10.61,4.135,5.384],[ -48,-8,16.88,.73,4.71,6.54],[-48,-42.2,6.1,7.215,4.375,8.794],
 [11,-8,5.56,1.44,3.851,6.216],[-22,10.781,6.411,5.417,3.927,5.444]];
export function quarterName(x,z){
 if(!active(x,z))return '';
 const [u,v]=gridPoint(x,z);
 for(const [index,[a,b,w,d]] of grounds.entries())
  if(Math.abs(u-a)<w/2&&Math.abs(v-b)<d/2)return ['文庙公园','市立动物园','蓬莱市场'][index];
 return '';
}
const active=(x,z)=>x> -1433&&x< -1022&&z>512&&z<965;
const rails=[-1,1].map(s=>({u:-48+s*2.716,v:-25.875,w:.33,d:13.526,h:1.439}));
const obstacles=[...rails,...walls];
function margin(q,u,v){return Math.max(Math.abs(u-q.u)-q.w*.5,Math.abs(v-q.v)-q.d*.5);}
export function wenPassage(x,z,pad=0){
 if(!active(x,z))return Infinity;
 const [u,v]=gridPoint(x,z);
 for(const [a,b,w,d,y]of through)if(Math.abs(u-a)<w*.5+pad&&Math.abs(v-b)<d*.5+pad)return y;
 return Infinity;
}
export function wenRoof(x,z,pad=0,y=0){
 if(!active(x,z))return 0;
 const [u,v]=gridPoint(x,z);
 let H=0;
 for(const [a,b,w,d,ceiling,top]of through)if(y>=ceiling&&Math.abs(u-a)<w*.5+pad&&Math.abs(v-b)<d*.5+pad)H=top;
 for(const o of obstacles)if(margin(o,u,v)<pad)H=Math.max(H,o.h);
 return H;
}

export function wenmiao(net,slots,parcel){
 const lots=[],places=[];
 for(const [u,v,w,d]of grounds){
  const a=site(u,v),plot=parcel(a.x,a.z,axis,w,d,{reserved:true,precinct:true});
  slots.add(plot,a.x,a.z,a.x,a.z,Math.hypot(w,d)*.5+21);
 }
 for(const o of planLots){
  const {x,z}=site(o.u,o.v);
  const q=parcel(x,z,axis,o.w,o.d,{...o,name:o.label,reserved:true,wen:true});
  slots.add(q,x,z,x,z,Math.hypot(q.w,q.d)*.5+14);
  lots.push(q);
 }
 function stop(label,road,u,v,sign,alias,desc,walk){
  const p=site(u,v),at=net.nearest(p.x,p.z,road),o=net.place(at,sign);
  const space=at.e.w*.5-1.863;
  o.x=at.x+sign*space*at.e.v;o.z=at.z-sign*space*at.e.u;o.d=at.d;
  const dest={...o,name:road,road,label,wenStreet:true,tilt:road==='学前街'?.11:.207,boulevard:true,alias,desc,siteCenter:p,facade:p};
  if(walk){
   const [a,b,U,V,pitch]=walk,A=site(a,b),B=site(U,V);
   dest.stroll={...A,heading:Math.atan2(B.x-A.x,B.z-A.z),pitch};
   dest.siteCenter=A;
  }
  places.push(dest);return dest;
 }
 const hall=stop('上海文庙','文庙路',-48,-8,1,'上海市立民众教育馆 孔庙 文廟公園 学宫 棂星门 文庙路215号',
  '由棂星门过泮池，穿过大成门的中间过道可到礼器陈列所。民众教育馆免费开放。');
 const zoo=stop('上海市立动物园','文庙路',-22,8,-1,'市立动物园 上海市市立动物园 動物園 芹圃 文庙路200号',
  '一九三三年开放的南市动物园。进正门，绕过鸟亭往西看水榭、猛兽棚和标本室。');
 const market=stop('蓬莱市场','学前街',-6.02,120,-1,'蓬萊市場 国货商场 黄泥墙',
  '市场里有一百四十四间平房店面。沿横街可看国货铺面，市场东面还有蓬莱大戏院。');
 function walk(at,label,path,alias,desc){
  const [u,v,U,V,pitch]=path,a=site(u,v),b=site(U,V);
  const dest={...at,label,alias,desc,siteCenter:a,stroll:{...a,pitch,heading:Math.atan2(b.x-a.x,b.z-a.z)}};
  places.push(dest);return dest;
 }
 function room(at,key,id,title,event,mark,path,alias,desc,approach){
  const q=lots.find(o=>o.key===key),o=walk(at,q.name,path,alias,desc);
  const face=q.turn? -1:1,v=q.v+q.d*.5*face,angle=axis+q.turn;
  Object.assign(o,{title,event,mark,id,wen:true,angle,approach,
   siteCenter:q,front:site(q.u,v),door:{...site(q.u,v+1.78*face),heading:angle+Math.PI},
   exit:{...site(q.u,v+2.12*face),heading:angle},reach:0});
 }
 const main=[[-48,-8],[-48,-36.67]],court=[...main,[-48,-53.1]];
 room(hall,'reading','newsroom','大成门 · 时事阅览室','报架、阅览桌与儿童读物','阅',[-57.533,-34.281,-55,-42,-.664],
  '报刊 民众教育馆 大成门 儿童阅书室','大成门改作阅览、儿童读书和民众娱乐空间。',[...main,[-57.5,-36.67]]);
 room(hall,'hall','ritual','大成殿 · 礼器陈列所','看礼器、拓片与展柜','殿',[-48,-61.361,-51,-74,-.921],
  '祀孔彝器陈列所 禮器','沿泮池中间的石桥向北，穿过阅览室间的过道。大成殿用来陈列祀孔彝器。',court);
 room(hall,'books','classics','文庙公园 · 图书馆','索书、查目录、读书','书',[-5,-88.831,-7,-98,-.929],
  '尊经阁 尊經閣 上海文庙图书馆 市立图书馆','尊经阁旧址上重建的馆舍。参考《建筑月刊》照片绘制上层拱窗和临水的小桥。',[...court,[-5,-53.1],[-5,-87.13]]);
 room(zoo,'species','specimens','市立动物园 · 标本室','辨认羽毛、卵壳与实物标本','标',[-54,49.884,-52,59,-.618],
  '动物标本 自然教育 博物','沿水池东面往南，到标本室看陈列。柜内的品种和数量按教学用途推绘。',[[-22,8],[-22,17],[-34,20],[-36,35],[-45,42],[-54,47]]);
 walk(hall,'文庙棂星门',[-54.43,-17.64,-50.31,-8,-.769],'棂星门 櫺星門 大钟','石柱牌坊中央悬挂时钟，两边设有布告栏。');
 walk(hall,'文庙泮池',[-57.17,-15.362,-51,-29,1.421],'石桥 泮桥 半圆池','过泮池前循中路看石栏和水面。');
 walk(hall,'魁星阁',[12.32,-59.561,19,-29,-.853],'奎星阁 魁星閣','八角楼阁的位置参考文庙东园的旧影。');
 walk(hall,'大成殿前院',[-55.7,-50.569,-41,-80,-.846],'月台','从大成门过道北面看大成殿和两侧庑廊。');
 walk(hall,'明伦堂',[-2,-26,-13,-48,-.521],'明倫堂 学门','沿学门进去可见明伦堂，旁边是东园和魁星阁。');
 walk(hall,'图书馆南院',[-9,-68,0,-103,-.638],'文庙公园馆舍','从南院向北，馆舍上层的连续拱窗面向庭园。');
 walk(zoo,'动物园水榭',[-56,42,-64,27,.097],'动物园水池 水禽池','水池中间有一座水榭，池岸有假山和水禽。');
 walk(zoo,'猛兽棚',[-105.5,28.917,-108,19,.228],'老虎 黑熊 虎棚','循池西侧往西，在长棚外看虎、熊等动物。');
 walk(zoo,'动物园鹿棚',[-20,38.22,-24,47.36,.214],'鹿麂 梅花鹿','从鸟亭绕向南面的鹿棚。');
 walk(market,'蓬莱大戏院',[-34.64,122.216,-19,115.201,-1.143],'蓬莱电影院 蓬萊大戲院','市场东首的戏院，门面参考早期电影院式样推绘。');
 walk(market,'蓬莱市场横街',[-39,120,-87,115,.087],'蓬莱国货铺 中法药房 冠生园','市场中间的过道，沿街看布匹、鞋帽、药房和食品柜台。');
 const shrubs=[];
 function plant(u,v,size){const {x,z}=site(u,v);shrubs.push([x,z,size]);}
 for(const u of [-72,-23])for(const v of [-48,-57,-68,-79,-94])plant(u,v,.46+.13*Math.cos(v));
 for(const [x,z] of [[-80,-22],[-73,-18],[-74,-30],[-34,-14],[16,-56],[18,-93],[11,-105],[-28,-97],[-33,-118],[7,-48],[-39,16],[-48,44],[-29,53],[-110,56],[-74,55],[-118,29],[-117,53],[-24,27]])plant(x,z,.393);
 function ground(x,z,best){
  if(!active(x,z))return best;
  const [u,v]=gridPoint(x,z);
  let valid=false;
  for(const [a,b,w,d] of grounds)if(Math.abs(u-a)<w*.5+6.12&&Math.abs(v-b)<d*.5+6.12){valid=true;break;}
  if(!valid)return best;
  if(net.wet(x,z))return -1;
  best=Math.max(best,1);
  for(const o of lots)best=Math.min(best,margin(o,u,v));
  for(const o of obstacles)best=Math.min(best,margin(o,u,v));
  return best;
 }
 return net.wenmiao={lots,places,ground,shrubs};
}
