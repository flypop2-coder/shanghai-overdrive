// Koukaza (French Park), end of 1936. Coordinates are metres in a
// park frame. Redrawn from the PREWAR panel I-FX, not the present park:
// https://www.jstage.jst.go.jp/article/jila/73/5/73_5_453/_pdf/-char/ja (figs. 1–2)
// https://gis.sinica.edu.tw/shanghai/ (1936 and 1937, Rue Voyron)
// 上海工务, 1947 no.5 p.20, describes the glass light tower lost during the war.
// The points are fitted to the actual game kerbs; small features are estimates.
export const angle=Math.atan2(33,94.4);
const A=Math.cos(angle),B=Math.sin(angle);
export function paris(u,v){return {x:-3181+A*u+B*v,z:643-B*u+A*v};}
export function uv(x,z){return [(x+3181)*A-(z-643)*B,(x+3181)*B+(z-643)*A];}
export function outline(a){
 const out=[];
 for(let i=0;i<a.length;i+=2){const p=paris(a[i],a[i+1]);out.push(p.x,p.z);}
 return out;
}
export function ellipse(x,z,a,b,n=44){
 const p=[];
 for(let i=0;i<=n;i++){
  const t=2*Math.PI*i/n;
  p.push(x+a*Math.cos(t),z+b*Math.sin(t));
 }
 return p;
}
const pond=[20,238,24,231,30,230,36,235,44,235,50,239,63,240,68,245,67,251,61,254,53,252,48,256,40,256,35,254,30,261,25,260,24,253,18,249,17,242];
const creek=[61,246,72,249,77,256,88,257,94,264,98,273,104,277,114,278,119,285,120,292,133,297,140,304,142,310,140,312,137,311,135,306,131,301,116,295,114,288,111,282,102,281,94,276,90,266,86,261,74,260,70,254,61,251];
// The unbridged branch is shallow, but remains water for landing tests.
// The 1916 waterfowl garden. Not the much enlarged menagerie of 1938.
// The shoreline is an interpretation, the east extension follows I–FX.
const birds=ellipse(240,110,11.394,7.872,32).slice(0,-2);
export const waters=[pond,creek,birds].map(outline);
export const basins=[[43,78,3.32],[137,80,2.73],[137,139,7.72]];
export const lawns=[
 [86,55,188,55,188,106,86,106],
 [90,166,188,166,188,276,178,289,161,290,147,284,137,279,117,276,103,271,97,256,90,248,85,239,84,228,85,211,92,195,92,184],
 [17,121,28,115,46,114,61,128,66,156,55,174,39,180,22,181,12,164,11,139]
].map(outline);
export const ways=[];
function line(width,...p){ways.push({width,path:outline(p)});}
line(6.3,189,29,190,46,194,54,194,322,188,343);
line(3.43,207,54,207,286,204,309,194,322);
line(4.71,76,48,76,192,70,207,62,214,47,217,22,216,15,216,-3,221.1);
line(3.25,43,-1,43,43);
line(4.09,4,78,19,78,37,78);
line(4.09,49,78,76,78);
line(3.41,43,43,43,72);
line(3.41,43,84,43,113);
line(3.715,...ellipse(43,78,24.9,36.1));
line(3.297,43,43,59,42,76,51,194,51);
line(3.185,63,56,76,71,94,66);
line(3.8,55,110,76,110,194,110);
line(3.615,76,116,194,116);
line(4.021,76,162,194,162);
line(3.314,76,168,194,168);
line(3.63,137,86,137,128);
line(3.63,137,150,137,168);
for(const i of [-1,1])for(const j of [-1,1])line(3.381,137+i*5.121,80+j*2.611,137+i*51,80.5+j*25.5);
line(3.624,76,139,126,139);
line(3.624,148,139,194,139);
line(3.875,...ellipse(137,139,11.1,11.1));
line(3.07,...ellipse(137,80,5.831,5.831));
line(3.17,...ellipse(43,78,6.071,6.071));
line(3.58,43,113,26,116,16,121,8,139,7,158,11,175,15,184,21,197,22,208,14,216,7,230,7,245,8,263,23,276,36,284,59,285,75,284,90,280,97,283,107,297,135,317,167,332,188,343);
line(2.881,19,193,32,201,50,201,60,193,67,179,76,168);
line(2.328,17,184,18,170,28,164,38,151,45,148,58,126);
line(2.417,15,218,27,223,45,225,59,228,71,237,81,251,92,252,98,263,110,271,119,275,125,287,149,300,161,316,170,333);
line(2.52,35,274,42,267,54,263,65,265,81,263,89,272,90,280);
line(2.217,76,192,80,193,80,207,78,219,75,225,59,228);
line(2.716,7,245,3,266,6,290,16,299,33,297,46,289,59,285);
line(2.357,21,297,32,306,54,310,73,310,82,304,107,297);
line(2.361,119,275,145,285,165,296,182,294,194,287);
line(3.05,51,24,65,25,120,25,173,25,187,27,194,29);
line(3.09,120,25,120,14);
line(3.128,191,51,186,41,184,30,185,25);
line(3.122,207,64,218,76,217,97,211,111,207,135);
line(3.121,207,112,220,111,223,105,228,98,242,94,253,96,258,104,255,116,243,128,229,126,221,119,220,111);
line(2.83,228,98,220,92,218,76);
line(2.71,243,128,226,152,207,165);
line(2.359,229,126,226,152);
export const carpet=[];
for(const s of [-1,1]){
 for(const u of [104,170])carpet.push(outline([u-16,139+s*2.5,u+16,139+s*2.5,u+16,139+s*16.9,u-16,139+s*16.9]));
 carpet.push(outline([125,139+s*13.7,149,139+s*13.7,149,139+s*18.11,125,139+s*18.11]));
}
// Open paths are shared by guide map, planting, tiles and entrances.
export function nearWay(x,z,pad=1){
 for(const {path:p,width} of ways)for(let i=2;i<p.length;i+=2){
  const dx=p[i-2]-x,dz=p[i-1]-z,u=p[i]-p[i-2],v=p[i+1]-p[i-1];
  const j=Math.max(0,Math.min(1,-(u*dx+v*dz)/(u*u+v*v)));
  if((dx+u*j)**2+(dz+v*j)**2<(pad+width/2)**2)return true;
 }
 return false;
}
export const parkName='顾家宅公园';
export function parkLayout(net){
 const gate=net.gates.find(o=>o.label===parkName);
 if(!gate)return [];
 const end=uv(gate.x+gate.u*(gate.len-.42),gate.z+gate.v*(gate.len-.42));
 gate.walk={stations:outline([...end,185,26,187,28,192,29]),width:3.54,rows:[],beds:carpet,seats:[]};
 const newGates=[];
 for(const [name,u,v,U,V] of [['莫利爱路',0,215,15,216],['辣斐德路',188,343,190,338]]){
  const a=paris(u,v),p=paris(U,V),hit=net.nearest(a.x,a.z,name);
  const l=Math.hypot(p.x-hit.x,p.z-hit.z),sign=Math.sign((a.x-hit.x)*hit.e.v-(a.z-hit.z)*hit.e.u);
  net.forecourts.push({x:hit.x,z:hit.z,u:(p.x-hit.x)/l,v:(p.z-hit.z)/l,len:l+1,width:1.724,koukaza:true});
  newGates.push(net.place(hit,sign));
 }
 const pins=[
  ['顾家宅公园花坛',126.45,136.297,144,146,-.093,'沉床花坛 玻璃塔 法国公园喷泉','从花坛步道看成组的花床、细叶绿篱与中央喷泉，入夜看玻璃小塔透出彩光。'],
  ['椭圆玫瑰园',61,102,34,82,.194,'月季园 玫瑰花坛','花坛分成四瓣，直径小路在喷泉交会，四周由环路串联。'],
  ['法童学校操场',152,39,137,0,-.135,'科学会堂草地 École française','从学校南面看红瓦顶、老虎窗、连廊与两侧增建的校舍。'],
  ['环龙纪念碑',18.739,111,24.652,100,-.249,'环龙碑 環龍 法国飞行家 Vallon','纪念碑依公董局关于移往玫瑰园的记录推绘。具体落位与基座尺寸未能确证。'],
  ['大草坪北端',194,193,114,246,.134,'法国公园草坪','草坪东北沿林荫道展开，在西南侧沿假山、水岸转折。'],
  ['顾家宅公园水禽池',231.88,121.46,232.891,106,.23,'鹤 天鹅 鸟园 法国公园小动物园','大道东面的小动物园。根据早期饲养鹤和天鹅的记载布置，池形、木舍和数量为推绘。'],
  ['顾家宅公园荷池',35,224.5,29,252,.115,'荷花池 石壁 假山 曲溪','从西边莫利爱路进园，沿池岸看陡石、小瀑布与东南方向的溪流。',1],
  ['顾家宅公园南门',193,317,191,214,.084,'法国公园南门 复兴中路 辣斐德路','从辣斐德路进园，沿东侧林荫大道向北走。',2],
  ['顾家宅公园音乐亭',77,193,84,208,-.125,'演奏台 乐亭','草坪西北角的音乐亭。亭位依园图推绘，亭顶和演奏用的座椅为推绘。']
 ];
 return pins.map(([label,u,v,U,V,pitch,alias,desc,which=0])=>{
  const a=paris(u,v),b=paris(U,V),stop=which?newGates[which-1]:gate.stop;
  return {...stop,label,name:stop.e.name,siteCenter:a,boulevard:true,alias,desc,
   stroll:{...a,pitch,heading:Math.atan2(b.x-a.x,b.z-a.z)}};
 });
}
