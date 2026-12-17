// Route Cardinal Mercier at Rue Bourgeat. Street frame from the 1936
// Sinica sheet and the 1932 French plan. Surviving outlines cross-checked
// against OSM tiles -4_0 (© OpenStreetMap contributors, ODbL). Register
// to the period street corners, not to the slightly displaced modern road.
// 建筑月刊 1934 2(1) pp.38-39 shows a proposal, including an unbuilt block.
// The completed south front and two gardens are checked against period views.
// https://www.thepaper.cn/newsDetail_forward_9710722
// https://www.virtualshanghai.net/photos/images?ID=458
import {signedMargin} from './nanking-plan.js';

export const angle=Math.atan2(96,338);
const C=Math.cos(angle),S=Math.sin(angle),pi=Math.PI;
export const point=(u,v)=>({x:-3867+C*u+S*v,z:366-S*u+C*v});
export const local=(x,z)=>[C*(x+3867)-S*(z-366),S*(x+3867)+C*(z-366)];
const transform=([x,z])=>{const p=point(x,z);return [p.x,p.z];};
const active=(x,z)=>x> -4052&&x< -3615&&z>315&&z<712;
export const reserves=[[-89,141,166,268],[86,142,160,246],[45,18,78,19],[22,266.5,32,6]];
export const grounds=[[-89,141,164,263],[85,145,155,242]];
export const paths=[
 [6.2,8.1,144.5,39,144.5],[2.41,30.46,145,30.46,178,66,178,89,191],
 [4,36,144.5,36,49,48.82,45.37,48.49,42.78],[3.8,36,128,69,128,69,51,36,49],[3.5,35,235,82,235,104,212],
 [3.8,37,178,37,260],[3.3,57,178,82,235,111,254],
 [4.1,36,259,82,235,88,198,89,191],[3.5,89,191,104,212,104,241,111,254],
 [6.8,-8.31,73,-16.74,73],[4.16,-15,74,-15,113,-64,113,-64,105],
 [3.7,-15,113,-15,241,-154,241,-154,124,-137,124,-136,113,-64,113],
 [3.5,-64,113,-64,241],[3.1,-15,181,-154,181],
 [3.5,-119,113,-119,45,-136,45,-136,113],
 [3.6,-15,57,-15,24,-162,24,-162,45,-136,45]
];
export const drives=paths.map(([, ...row])=>row.flatMap((n,i)=>i%2?transform([row[i-1],n]):[]));
export const courts=[[-42,151],[-42,209],[-91,151],[-132,151],[-91,209],[-132,209]];
export const lawns=[[-88,181,145,115],[50,91,28,65],[64,222,42,36]];
const outlines=[];
function hull(key,name,h,ring,other={}){
 const X=ring.map(p=>p[0]),Z=ring.map(p=>p[1]);
 const w=Math.max(...X)-Math.min(...X),d=Math.max(...Z)-Math.min(...Z);
 const u=Math.min(...X)+w/2,v=Math.min(...Z)+d/2;
 const q={key,name,u,v,w,d,h,polygon:ring.map(([x,z])=>[x-u,z-v]),...other};
 outlines.push(q);return q;
}
function block(key,name,u,v,w,d,h,other){
 return hull(key,name,h,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>[u+x*w/2,v+z*d/2]),other);
}
// The low building on the west side, without the modern hotel tower.
hull('cercle','法国总会',15.96,[[-117,48],[-25,48],[-25,41],[-18,41],[-18,99],[-51,99],[-56,102],[-64,103.4],[-72,102],[-77,99],[-110,99],[-110,94],[-117,94]]);
block('pavilion','',-150,115.8,16,9,5.2);
block('service','',-140,35,29,11,5.49);
block('keeper','',-12,64,6,6,4.86);

// North building along Rue Bourgeat. Two rearward wings surround the
// service court. The local depth axis runs perpendicular to the façade.
export const cathayYaw=-Math.atan2(27,302);
const north=([a,b])=>[49+a*Math.cos(cathayYaw)+b*Math.sin(cathayYaw),31-a*Math.sin(cathayYaw)+b*Math.cos(cathayYaw)];
hull('mansions','华懋公寓',57,[[-34,-10],[-23,-10],[-23,-19.1],[-10,-19.1],[-10,-10],[10,-10],[10,-19.1],[23,-19.1],[23,-10],[34,-10],[34,10],[-34,10]].map(north));

// Fold the five façades around the south garden. Offset and miter the
// rear wall, retaining the inner angles for the map and rooftop contacts.
const chain=[[32,170],[63,170],[81,177.46],[102.54,199],[110,217],[110,241]];
export const folds=chain.slice(1).map(([X,Z],i)=>{
 const [x,z]=chain[i],r=Math.hypot(X-x,Z-z),a=(X-x)/r,b=(Z-z)/r;
 return {u:(x+X)/2,v:(z+Z)/2,a,b,yaw:-Math.atan2(b,a),w:r,levels:[13,14,16,14,13][i]};
});
const rear=chain.map(([x,z],i)=>{
 const a=folds[i-1]||folds[0],b=folds[i]||a;
 const k=15.62/(1+a.a*b.a+a.b*b.b);
 return [x+k*(a.b+b.b),z-k*(a.a+b.a)];
});
for(const [i,f] of folds.entries()){
 const ring=[chain[i],chain[i+1],rear[i+1],rear[i]];
 const h=[52.39,56.24,78,56.24,52.39][i];
 hull('fold',i===2?'峻岭公寓':'',h,ring,{i});
 f.ring=ring.map(([x,z])=>[(x-f.u)*f.a+(z-f.v)*f.b,(z-f.v)*f.a-(x-f.u)*f.b]);
}
// Shops on the street floor, three residential floors above. The gap
// separates the two frontages and leads towards the apartment portico.
export const shops=[68.8,97.63,126.46,169.4,204.41,239.42];
for(const [i,v] of shops.entries()){
 const span=i<3?28.78:34.96;
 const t=span/2;
 hull('shops',i===0?'茂名公寓':'',18,[[11,v-t],[29,v-t],[29,v+t],[11,v+t],[11,v+6.7],[9.06,v+4.5],[9.06,v-4.5],[11,v-6.7]],{i});
}
export const fences=[];
const fence=(u,v,w,d,h=1.32)=>fences.push({u,v,w,d,h});
for(const row of [[-7.88,37.8,.36,61.6],[-7.88,177,.36,197.4],[-90,8.4,164,.39],[-90,274,164,.39],[-171,141,.4,266]])fence(...row);
for(const v of [68.28,77.79])fence(-8.27,v,1.08,1.15,4.31);
for(const [u,v]of courts)for(const s of [-1,1])fence(u,v+16.8*s,17.8,.09,3.5);
for(const [u,v]of courts)fences.push({u,v,w:12.9,d:.092,h:1.04,net:true});
const wall=(q,u,v)=>Math.max(Math.abs(q.u-u)-q.w/2,Math.abs(q.v-v)-q.d/2);
function inside(q,u,v){return signedMargin(q.polygon,u-q.u,v-q.v);}
export function roof(q,u,v){
 if(q.key==='fold'&&q.i===2){
  const f=folds[2],x=Math.abs((u+q.u-f.u)*f.a+(v+q.v-f.v)*f.b);
  return x<5?78:x<8.3?71.64:63.94;
 }
 if(q.key==='mansions'){
  const x=Math.abs(u*Math.cos(cathayYaw)-v*Math.sin(cathayYaw));return x<10?57:52.51;
 }
 return q.h;
}
export function wallTop(x,z,r){
 if(!active(x,z))return 0;
 const [u,v]=local(x,z);let best=0;
 for(const q of fences)if(wall(q,u,v)<r)best=Math.max(best,q.h);
 return best;
}
export function district(net,slots,parcel){
 const lots=[],places=[],trees=[];
 for(const [u,v,w,d]of reserves){
  const {x,z}=point(u,v);slots.add(parcel(x,z,angle,w,d,{reserved:true,precinct:true}),x,z,x,z,Math.hypot(w,d)/2+12);
 }
 for(const o of outlines){
  const {x,z}=point(o.u,o.v),q=parcel(x,z,angle,o.w,o.d,{...o,mercier:true,reserved:true});
  lots.push(q);slots.add(q,x,z,x,z,Math.hypot(q.w,q.d)/2+14);
 }
 function clearance(x,z,best){
  if(!active(x,z))return best;
  const [u,v]=local(x,z);
  if(!reserves.some(([a,b,w,d])=>Math.abs(u-a)<w/2+5&&Math.abs(v-b)<d/2+5))return best;
  best=Math.max(best,1);
  for(const q of lots)if(wall(q,u,v)<best)best=Math.min(best,inside(q,u,v));
  for(const q of fences)best=Math.min(best,wall(q,u,v));
  return best;
 }
 function stop(label,alias,desc,v,walk,road='迈尔西爱路',sign=1){
  const hint=point(0,v),hit=net.nearest(hint.x,hint.z,road);
  const bay=net.place(hit,sign),a=hit.e.w/2-1.85;
  bay.x=hit.x+sign*a*hit.e.v;bay.z=hit.z-sign*a*hit.e.u;bay.d=hit.d;
  const [u,z,U,V,pitch,lookUp=0]=walk,A=point(u,z),B=point(U,V);
  const o={...bay,road,name:road,label,alias,desc,siteCenter:A,facade:B,mercier:true,boulevard:true,
   stroll:{...A,pitch,lookUp,heading:Math.atan2(B.x-A.x,B.z-A.z)}};
  places.push(o);return o;
 }
 function enter(o,id,key,title,event,mark,door,yaw,polyline,i){
  const front=point(...door),dir=angle+yaw;
  const shift=d=>({x:front.x+d*Math.sin(dir),z:front.z+d*Math.cos(dir)});
  Object.assign(o,{id,title,event,mark,front,reach:0,angle:dir,approach:polyline,
   siteCenter:lots.find(q=>q.key===key&&(i==null||q.i===i)),
   door:{...shift(1.74),heading:dir+pi},exit:{...shift(2.03),heading:dir}});
 }
 const club=stop('法国总会','花园饭店 法国体育俱乐部 法商球场总会 Cercle Sportif Français',
  '从东门进入，沿园道到南面，回望两层柱廊。会所里可登楼赴舞会。',73,[-14.25,72.52,-28,73,-.843,.148],'迈尔西爱路',-1);
 enter(club,'cercle','cercle','法国总会 · 会所','门厅、寄衣处与二楼舞会','舞',[-18,73],pi/2,[[-5,73],[-14,73]]);
 const m=stop('华懋公寓','华懋大厦 十三层楼 锦江饭店北楼 Cathay Mansions',
  '蒲石路口的红褐色高层公寓。由南门进楼，到楼上的起居室看窗外。',49,[48.82,45.37,49,31,-1.23,.19]);
 enter(m,'mansions','mansions','华懋公寓 · 临园住宅','起居室、餐桌与钢窗','寓',north([0,10]),cathayYaw,[[7,49],[32,49],[48,46]]);
 const g=stop('峻岭公寓','峻岭寄庐 高纳公寓 格林文纳大厦 锦江饭店 Grosvenor House',
  '穿过两排沿街店铺之间的通道，看主楼向两翼层层收低。主入口面朝南园。',145,[89.92,189.85,94.15,185.15,-1.383,.19]);
 enter(g,'grosvenor','fold','峻岭公寓 · 大堂','信件格、电梯与南园','厅',[91.77,188.23],-pi/4,[[6,145],[30.46,145],[30.46,178],[66,178],[89,191]],2);
 const shop=stop('迈尔西爱路时装店','SALON DES MODES 时装沙龙 俄侨女装店 高纳花园',
  '沿街成双的大玻璃橱窗。可看纸样、挑布料和操作缝纫机。铺位与室内陈设为推绘。',116,[7.39,116.34,14,116,-.184,.137]);
 enter(shop,'modes','shops','迈尔西爱路 · 时装沙龙','量裁、选料与缝纫','衣',[11,116.34],-pi/2,[[7.4,116.34]],2);

 const street=stop('迈尔西爱路','茂名南路 Route Cardinal Mercier 南昌路口','北望两排花园公寓，两座剧院分立于蒲石路和霞飞路的街角。',280,[6.7,266,8.5,121,-.51],'迈尔西爱路',-1);
 delete street.stroll;
 street.siteCenter=point(3,181);street.tilt=.106;
 stop('法国总会花园','法国总会柱廊 花园饭店南园','沿两排网球场中间的路往北走，正对弧形露台和栏杆。',73,[-64,156,-64,90,-.628,.043],'迈尔西爱路',-1);
 stop('法国总会网球场','球场 运动 网球 草地','从南侧球场沿东西园道看球。球场相对位置与场数按旧照推绘。',73,[-60,161,-42,151,.80],'迈尔西爱路',-1);
 stop('总会南露台','双柱 外廊 弧窗','从东南角看两层拱窗、栏板、双柱与屋顶平台。',73,[-28,116,-74,90,-.927,.125],'迈尔西爱路',-1);
 stop('华懋公寓南园','蒲石路 长乐路 红砖高层','从花园看住宅南侧的高窗、竖向砖带和屋顶。',49,[51,111,49,24,-1.472,.276]);
 stop('峻岭公寓南园','峻岭花园 大草地 高纳公寓南园','在花园南端看折向两侧的翼楼和后退的屋顶。',145,[46,250,96,182,-1.665,.378]);
 stop('茂名公寓','高纳花园 Grosvenor Gardens 茂名南路65号 商铺','三层住宅架在商铺上方，楼梯间顺着街道向外凸出。',146,[-6.25,150,12,207,-.741,.161]);
 stop('霞飞路商店街','时装橱窗 美容院 化妆品 霞飞路国泰电影院','从国泰大戏院向北看成排商品橱窗和楼上的公寓。',255,[6.43,258,12,203,-.33]);
 stop('蒲石路南望','长乐路 长乐路口 茂名南路 路口','站在兰心大戏院附近看街对面的华懋公寓和法国总会院门。',17,[8.13,9.83,30,76,-1.098,.294]);
 for(const [u,v,size] of [[-142,68,.83],[-127,77,.76],[-140,98,.68],[-114,33,.64],[-42,31,.55],[-22,28,.89],[-156,99,.62],[42,59,.55],[71,79,.83],[69,121,.64],[89,131,.73],[40,180,.64],[46,203,.58],[104,233,.71],[39,247,.53],[35,252,.52],[121,261,.82]]){
  const P=point(u,v);trees.push([P.x,P.z,size]);
 }
 for(const [u,v,size] of [[31.7,76,.59],[31.7,104,.67],[31.7,132,.65],[75,61,.7],[77,104,.82],[96,94,.67],[113,61,.79],[142,73,.81],[143,112,.73],[147,171,.88],[150,205,.73],[130,239,.64],[40,213,.57],[64,228,.44],[52,238,.46],[32,187,.51],[32,218,.65],[92,257,.76]]){
  const P=point(u,v);trees.push([P.x,P.z,size]);
 }
 for(let i=0;i<14;i++)for(const [u,v]of [[-159,50+i*15],[-21,129+i*10],[-160+10*i,252]]){
  const P=point(u,v);trees.push([P.x,P.z,.57+.13*Math.sin(i*5.46)]);
 }
 return net.mercier={lots,places,trees,clearance};
}
