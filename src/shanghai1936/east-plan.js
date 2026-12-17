import {row,unproject} from './arcade-survey.js';
import {world,signedMargin} from './nanking-plan.js';

// From Fukien Road to the Bund. Measurements follow the track axis in
// metres. Building lines are interpolated block by block from the 1939
// trade atlas (Academia Sinica, shanghai_1939) and cross-checked against
// period addresses. Gaps are side lanes. Anonymous signs are generic.
const runs=[
 // North, west to east. Weight each bay within its own measured block.
 [1,586.8,617.26,19,[
  [10,3,'南貨'],[7,3,'錢莊'],[9,2,'皮鞋'],[6,3,'帽莊']]],
 [1,640.4,678.45,22,[
  [18,5,'上海女子商业储蓄银行','womens','女子銀行',480,'女子银行 女子商業儲蓄銀行'],
  [18,4,'四明储蓄会','bank','四明儲蓄會',470,'四明银行 四明保險']]],
 [1,699.1,791.66,21,[
  [8,3,'洋貨'],[6,2,'鞋莊'],[3],[8,3,'綢緞'],[7,3,'皮貨'],
  [11,4,'交通银行南京路支行','bank','交通銀行',438],
  [13.6,3,'老凤祥银楼','silver','老鳳祥銀樓',432,'老凤祥 老鳳祥 銀樓 金银首饰'],
  [18,3,'老九章绸缎庄','silk','老九章綢緞莊',422,'老九章'],
  [11,3,'邵万生南货号','goods','邵萬生',414,'邵万生 邵萬生 糟貨'],
  [8,3,'銀樓']]],
 [1,814,933.25,23,[
  [10,3,'書局'],[7,2,'眼鏡'],[7,3,'綢緞'],[7,3,'修錶'],[10,3,'鞋帽'],[2.9],
  [12,4,'王开照相馆','photo','王開照相館',378,'王开 王開 照相馆 相馆'],
  [8,3,'女服'],[6,2,'瓷器'],[8,3,'禮品'],[10,3,'筆墨'],[4],[11,3,'西服'],[11,3,'茶室']]],
 [1,937.3,1026.5,21,[
  [11,4,'藥房'],[7,3,'書畫'],[7,3,'食品'],[8,3,'鐘錶'],[10,3,'綢緞'],
  [2.4],[19,4,'西藥房'],[8,3,'綢布'],[7,3,'洋貨'],
  [15,4,'亨达利钟表店','watch','亨達利',262,'亨达利 亨達利 钟表店']]],
 [1,1052.6,1109.5,23,[
  [10,4,'洋行'],[8,3,'藥房'],[6,3,'綢緞'],[8,3,'百貨'],[3],[9,3,'茶葉'],[10,3,'西服']]],
 [1,1112.4,1194.5,24,[
  [11,3,'攝影'],[9,3,'洋貨'],[7,3,'銀樓'],[9,3,'鐘錶'],[4.1],[8,2,'眼鏡'],
  [7,3,'紙行'],[11,3,'洋服'],[14,4,'洋行']]],
 [1,1221.02,1321.48,22.4,[
  [9,3,'理髮'],[8,4,'西服'],[9,4,'洋行'],[3.2],[8,3,'呢絨'],[5,3,'皮鞋'],
  [53,5,'慈安里大楼','victoria','福利公司',114,'慈安里 福利公司 福利男式部 Hall and Holtz 慈昌大楼']]],
 [1,1346.8,1455.28,30.4,[
  [40,5,'惠罗公司','whiteaway','惠羅公司',100,'惠罗 惠羅 惠罗大楼 Whiteaway Laidlaw'],
  [9,3,'洋行'],[9,4,'洋貨'],[14,3,'樂器行'],[3],[12,3,'西服'],
  [17,4,'谋得利洋行','music','謀得利',60,'谋得利 谋得利洋行 钢琴 MOUTRIE']]],
 // South, in the same west-to-east station order.
 [-1,591.68,629.5,18.3,[
  [9,3,'點心'],[8,3,'綢布'],[7,3,'煙紙'],[10,3,'西服']]],
 [-1,651.46,796.98,21.6,[
  [15,3,'綢緞局'],[10,2,'果品'],[8,3,'絲綢'],[7,3,'銀樓'],[3],[8,3,'皮貨'],
  [9,4,'百貨'],[8,3,'文具'],[10,3,'茶食'],[15,3,'綢布莊'],[3.4],
  [8,2,'茶葉'],[8,3,'洋貨'],[12,3,'綢緞'],[9,3,'鐘錶'],[10,4,'綢布莊']]],
 [-1,823.33,876.5,20.6,[
  [9,3,'綢緞'],[12,3,'中西點心'],[4],[7,3,'瓷器'],[9,3,'呢絨'],[10,4,'百貨']]],
 [-1,967,1030.2,27.5,[
  [9,3,'飯店'],[8,3,'皮具'],[10,3,'鐘錶'],[4],[10,4,'藥房'],[8,3,'洋服'],[12,4,'行棧']]],
 [-1,1057.88,1113.2,32.8,[
  [48,5,'哈同大楼','hardoon','老介福綢緞局',233,'老介福 老介福绸缎局 南京大楼 老介福商厦'],
  [8,3,'洋行']]],
 [-1,1118.1,1199.04,22,[
  [9,3,'綢緞'],[10,4,'洋服'],[8,3,'煙草'],[8,3,'西藥'],[3],[8,3,'旅行用品'],
  [8,4,'家具'],[18,4,'洋行']]],
 [-1,1224.25,1270.02,23,[
  [13,3,'洋行'],[10,3,'西服'],[7,3,'鐘錶'],[9,3,'食品'],[8,3,'鞋帽']]],
 [-1,1292.3,1326.73,25.1,[
  [11,3,'洋貨'],[11,3,'煙紙'],[9,3,'洋服']]],
 [-1,1352.4,1440.84,26.61,[
  [33,1,'四川路东南角工地','yard','營造工程',99,'迦陵大楼地块 嘉陵大楼地块 迦陵大楼'],
  [5],[10,3,'文具'],[9,3,'藥房'],[11,4,'鐘錶'],[10,3,'洋行'],[9,3,'服飾']]]
];

// The 1934 addition and the T passage predate the 1938 name change.
// +Z to Kiukiang Rd, +X to Shantung Rd. Entrance widths are independent
// of the setbacks. One set of axes serves meshes, street map and walk.
export const court={
 ...row,...world(row,913,2),name:'大陆商场',key:'continent',alias:'佛陀街 佛陀路 慈淑大楼 大陸商場 大陆商场佛陀街',number:353,
 h:29.44,w:56,d:79,east:true,reserved:true,
 polygon:[[-28,-23.85],[23.68,-35.44],[26.67,-32.26],[25.61,35.76],[22.02,38.894],[-28,39.287]]
};
export const hallWidth=3.054,soffit=5.14;
// Shared lamp, guide and lintel positions for the model and clearance tests.
export const guides=[['路 京 南',0,-5.03,0],['路 江 九',0,5.03,Math.PI],['路 東 山',5,0,-Math.PI/2]];
export const pendants=[
 ...Array.from({length:13},(_,i)=>[0,(i-5)*5.022,4.546,.251]),
 ...[5,10,15,20,25].map(x=>[x,0,4.591,.239])
];
export function passageCeiling(x,z,r){
 const a=x-court.x,b=z-court.z;
 if(Math.abs(a)>48||Math.abs(b)>52)return Infinity;
 const u=a*court.a+b*court.b,v=b*court.a-a*court.b;
 if(passageMargin(u,v)<-r)return Infinity;
 const edge=signedMargin(court.polygon,u,v);
 if(edge>2+r)return Infinity;
 if(edge>=-.22-r)return 3.549;
 let y=soffit;
 for(const [,dx,dz]of guides){
  if(Math.abs(u-dx)<(dx?.123:1.632)+r&&Math.abs(v-dz)<(dx?1.632:.123)+r)return 3.195;
 }
 for(const [dx,dz,base,radius]of pendants){
  if((dx-u)**2+(dz-v)**2<(radius+r)**2)return base-1.17*radius;
  if(Math.abs(dx?dx-u:dz-v)<.142+r)y=soffit-.189;
 }
 return y;
}
export function passageMargin(u,v){
 return Math.max(hallWidth-Math.abs(u),Math.min(u+hallWidth,hallWidth-Math.abs(v)));
}
export function passageSupport(x,z){
 if(Math.abs(x-court.x)>58||Math.abs(z-court.z)>64)return -Infinity;
 const [u,v]=unproject(court,x,z);
 return Math.min(passageMargin(u,v),u+hallWidth,39-u,49-v,v+42);
}
export const rooftop=[[-19,-15,12,9,32.97],[16.04,4.43,18.48,18.02,37.78]];
export function eastHeight(q,u,v,pad,y){
 if(signedMargin(q.polygon,u,v)>pad)return 0;
 if(q===court){
  if(y<soffit&&passageMargin(u,v)>pad)return 0;
  for(const [a,b,w,d,h]of rooftop)if(Math.abs(u-a)<w/2+pad&&Math.abs(v-b)<d/2+pad)return h;
 }
 if(q.key==='yard'){
  if(Math.abs(u)<q.w/2-1-pad&&Math.abs(v)<q.d/2-1-pad)return 1.128;
 }
 return q.h;
}
export function eastLots(net){
 const track=net.edges.filter(e=>e.name==='南京路').map(e=>{
  const [u,v]=unproject(row,e.x,e.z),[x,z]=unproject(row,e.X,e.Z);
  return {u,v,x,z};
 });
 function at(u,side){
  const seg=track.find(q=>u>=Math.min(q.u,q.x)&&u<=Math.max(q.u,q.x));
  return seg.v+(seg.z-seg.v)*(u-seg.u)/(seg.x-seg.u)-11.899*side;
 }
 const out=[];
 for(const [i,[side,start,end,d,shops]]of runs.entries()){
  const offset=side===-1&&start===651.46?1.65:0;
  const v=at(start,side)+offset,z=at(end,side)+offset;
  const left=world(row,start,v),right=world(row,end,z),L=Math.hypot(end-start,z-v);
  const a=side*(right.x-left.x)/L,b=side*(right.z-left.z)/L;
  const scale=L/shops.reduce((n,[w])=>n+w,0);
  let t=0;
  for(const [j,[size,floors,name,key,title,number,alias]]of shops.entries()){
   const m=(t+size*.5)*scale/L;t+=size;
   if(!name)continue;
   const front={x:left.x+(right.x-left.x)*m,z:left.z+(right.z-left.z)*m};
   const w=size*scale-.074,x=front.x+b*d/2,z0=front.z-a*d/2;
   const style=(i*7+j*3)%7,level=key?4.079:3.46+(style%4)*.169;
   const h=key==='yard'?3.38:5.494+(floors-1)*level;
   const cut=key==='hardoon'?7.22:key==='victoria'||key==='whiteaway'?3.139:key==='watch'?2.69:0;
   const polygon=[[-w/2,-d/2],[w/2,-d/2]];
   if(cut&&(j===0&&side<0||j>0&&side>0))polygon.push([w/2,d/2-cut],[w/2-cut,d/2]);
   else polygon.push([w/2,d/2]);
   if(cut&&j===0&&side>0)polygon.push([cut-w/2,d/2],[-w/2,d/2-cut]);
   else polygon.push([-w/2,d/2]);
   out.push({w,d,x,z:z0,a,b,angle:Math.atan2(-b,a),polygon,level,h,key,style,number,alias:alias||name,
    east:true,reserved:true,front,floors,name,title:title||name,side,block:i,bay:j,west:j===0,eastEnd:j===shops.length-1});
  }
 }
 return [...out,court];
}
