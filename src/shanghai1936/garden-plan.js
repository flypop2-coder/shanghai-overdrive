// Public Garden, May 1936, tracing 22902, 50 feet to 1 inch.
// https://www.virtualshanghai.net/maps/collection?ID=597
// North points RIGHT on the sheet. Hand-read control points on a 1720-wide
// reference, pinned to the two river banks, Peking Rd and the bridge ramp.
// Piecewise affine because the city-wide survey has a coarser shoreline.
// No scan is shipped. Lettering, planting, heights and colour are inferred.
const ties=[
 [379,792,-974,-1868],[622,807,-975,-1912],[944,773,-987,-1976],
 [1091,735,-1000,-2007],[1252,700,-1017,-2043],[1456,718,-1006,-2109],
 [1188,1396,-860,-2047],[855,1218,-888,-1988],[308,986,-924,-1879]
];
const centre=[769,977,-945,-1947];
export function survey(u,v){
 const [U,V,X,Z]=centre;
 for(let i=0;i<ties.length;i++){
  const [a,b,x,z]=ties[i], [A,B,l,t]=ties[(i+1)%ties.length];
  const det=(a-U)*(B-V)-(b-V)*(A-U);
  const m=((u-U)*(B-V)-(v-V)*(A-U))/det;
  const n=((v-V)*(a-U)-(u-U)*(b-V))/det;
  if(m>=-1e-6&&n>=-1e-6)return [X+m*(x-X)+n*(l-X),Z+m*(z-Z)+n*(t-Z)];
 }
 throw Error('Public Garden control points');
}
function outline(...pts){
 const p=[];
 for(let i=0;i<pts.length;i+=2)p.push(...survey(pts[i],pts[i+1]));
 return p;
}
export const gardenEdge=ties.flatMap(t=>t.slice(2));
export const lawns=[
 outline(390,802,473,811,523,814,588,818,669,840,714,829,756,873,799,829,858,839,905,832,967,797,1078,747,1109,773,1059,785,970,846,937,857,848,847,776,859,756,886,599,827,529,826,480,853,445,823,394,833),
 outline(583,826,751,904,787,856,829,849,896,863,969,872,1081,790,1121,793,1139,837,998,905,943,938,897,943,812,916),
 // The large open eastern lawn and the two long planted islands.
 outline(962,1131,977,1092,1102,1004,1162,966,1201,993,1268,971,1292,976,1269,1048,1230,1167,1190,1223,1138,1256,1070,1265,1002,1243,968,1201),
 outline(968,987,982,947,1036,911,1144,846,1191,828,1212,853,1203,873,1023,1001,988,1009),
 outline(1176,951,1204,930,1304,863,1333,875,1310,954,1257,948,1207,970),
 outline(1137,740,1212,713,1314,710,1441,724,1428,753,1356,742,1333,764,1295,747,1234,751,1213,764,1179,740),
 outline(1084,1293,1126,1284,1166,1266,1181,1266,1169,1345,1082,1311),
 outline(854,1178,947,1127,927,1218,886,1194),
 // South parterres beside the music pavilion.
 outline(498,856,520,833,580,849,550,905,512,887),
 outline(580,918,601,861,674,886,651,928,614,944),
 outline(684,941,702,895,752,913,718,947,718,987,691,976),
 outline(459,952,510,913,530,921,542,943,501,1003,470,986),
 outline(542,1009,576,954,611,972,616,996,600,1042),
 outline(637,1056,672,1014,726,1036,708,1085),
 outline(740,1100,756,1059,780,1045,807,1055,799,1093,817,1110,789,1115),
 outline(850,1014,816,1025,821,971,860,1000),
 outline(366,903,419,920,446,957,397,946,384,968,351,954)
];
export const drives=[
 [-1027,-2014,-1041,-2014,-1070,-2027,-1104,-2050,-1117,-2042,-1124,-2039],
 [-1117,-2042,-1104,-2028,-1070,-2027],
 [-1103,-2028,-1096,-1996,-1112,-1965,-1151,-1948,-1174,-1949]
];
export const consulateGreen=[-1179,-1943,-1170,-2014,-1125,-2007,-1117,-2057,
 -1095,-2059,-1074,-2044,-1052,-2037,-1033,-1996,-1016,-1965,-1012,-1928,-1101,-1928];
export const stand=survey(769,977),basin=survey(655,973),northGate=survey(1172,764);
export const pavilions=[
 // lodge, promenade shelter, west shelter, gardener's hut, river lookout
 [northGate,7.6,3.66,-1.07],[survey(914,989),7.95,4.08,1.6],[survey(406,857),6.68,3,1.6],
 [survey(333,971),4.53,3.2,-1.25],[survey(1151,1318),4.1,4.1,0]
];
export const groves=[
 [404,817],[467,835],[587,825],[659,824],[702,837],[782,823],[841,818],
 [886,810],[932,791],[982,792],[1009,769],[1083,755],[1157,733],[1230,710],
 [1358,733],[1403,733],[1142,876],[987,976],[1067,915],[1200,947],[1309,889],
 [1072,822],[1293,933],[1277,988],[1259,1059],[1226,1155],[1194,1211],
 [1142,1248],[1081,1254],[1013,1237],[979,1185],[915,1190],[876,1171],
 [1103,1303],[1166,1278],[380,926],[418,938],[483,970],[523,869],
 [749,1075],[571,1001]
].map(a=>survey(...a));
export const bandRadius=4.96;
// The tide gauge on the May plan stands outboard of the low-water line.
export const gauge=[survey(574,1091),survey(559,1177)];
export const orchestra=postCircle(3.09);
export const postPositions=postCircle(4.62);
function postCircle(radius){
 return Array.from({length:8},(_,i)=>{
  const a=Math.PI*(i+.5)/4;
  return [stand[0]+Math.sin(a)*radius,stand[1]+Math.cos(a)*radius];
 });
}
// Three low risers follow the outline of the eight-sided plinth in the plan.
export function bandFloor(x,z){
 const u=Math.abs(x-stand[0]),v=Math.abs(z-stand[1]);
 const k=Math.max(u,v,(u+v)*Math.SQRT1_2)/Math.cos(Math.PI/8);
 return k<=bandRadius?.6:k<=bandRadius+.33?.433:k<=bandRadius+.66?.266:k<=bandRadius+.99?.099:0;
}
export const trees=groves.concat([[-1167,-1981],[-1151,-1976],[-1112,-2009],[-1102,-1991],[-1077,-1946],
 [-1046,-1943],[-1042,-1987],[-1057,-2029],[-1079,-2041],[-1106,-2054],[-1137,-1959],[-1165,-1952]]);
export function gardenObstacle(x,z,r=0){
 if(x< -1027||x> -855||z< -2110||z> -1860)return 0;
 for(const [[a,b],w,d,yaw] of pavilions){
  const u=x-a,v=z-b,c=Math.cos(yaw),s=Math.sin(yaw);
  if(Math.abs(c*u-s*v)<w*.5+r&&Math.abs(c*v+s*u)<d*.5+r)return 5;
 }
 if(Math.hypot(x-basin[0],z-basin[1])<3.22+r)return 2.38;
 const u=x-stand[0],v=z-stand[1];
 if(Math.abs(u)<6+r&&Math.abs(v)<6+r){
  for(const [a,b] of postPositions)if((x-a)**2+(z-b)**2<(.167+r)**2)return 6;
  const k=Math.max(Math.abs(u),Math.abs(v),Math.abs(u+v)*Math.SQRT1_2,Math.abs(u-v)*Math.SQRT1_2);
  if(Math.abs(k-4.62*Math.cos(Math.PI/8))<.065+r&&Math.abs(v)>1.6-r)return 1.51;
  for(const [a,b] of orchestra){
   if((x-a)**2+(z-b)**2<(.32+r)**2||(x-.786*a-.214*stand[0])**2+(z-.786*b-.214*stand[1])**2<(.237+r)**2)return 1.68;
  }
 }
 return 0;
}
export function gardenArrival(net){
 const [x,z]=survey(764,814);
 const hit=net.nearest(x,z,'黄浦滩路');
 return {...net.place(hit,-1),name:'黄浦滩路',siteCenter:{x:stand[0],z:stand[1]},
  facade:{x:stand[0],z:stand[1]},garden:true,alias:'黄浦公园',
  desc:'沿黄浦滩路下车，穿过花坛走向八边形乐台。园路和草坪参照 1936 年 5 月园图，亭顶按约 1930 年的照片推绘。'};
}

// Reconstruct promenading on the open gravel, away from the roadway.
// The outer loop follows the river. The short loop circles the parterres.
export const strolls=[
 [[493,1050],[612,1106],[755,1165],[918,1233],[1111,1327],[1173,1355],
  [1190,1282],[1254,1132],[1308,980],[1356,835],[1315,805],[1203,916],[994,1065],[819,1153],[690,1114],[542,1055],[422,997]],
 [[552,939],[590,849],[720,897],[837,935],[904,961],[956,973],[954,1027],
  [865,1084],[813,1131],[723,1105],[617,1054],[522,1014]]
].map(list=>list.map(a=>survey(...a)));


// A perimeter is not an entrance survey. Fit short pedestrian approaches
// to the existing rights of way, in clear ground only. The two cemeteries
// and the private gardens retain their own labels and plot boundaries.
export function approaches(net,slots){
 const gates=[];
 for(const [label,ring] of net.plan.parks){
  if(label==='外滩公园')continue;
  const valid=(x,z)=>{
   if(net.wet(x,z))return false;
   for(const q of slots.at(x,z)){
    const dx=x-q.x,dz=z-q.z;
    if(Math.abs(dx*q.a+dz*q.b)<q.w/2+1.9&&Math.abs(dz*q.a-dx*q.b)<q.d/2+1.9)return false;
   }
   return true;
  };
  let best;
  for(let i=0;i<ring.length;i+=2){
   const j=(i+2)%ring.length,dx=ring[j]-ring[i],dz=ring[j+1]-ring[i+1];
   const n=Math.ceil(Math.hypot(dx,dz)/4.5);
   for(let k=0;k<n;k++){
    const t=(k+.5)/n,X=ring[i]+dx*t,Z=ring[i+1]+dz*t;
    const hit=net.nearest(X,Z),{e,d,dist}=hit;
    const gap=dist-e.w/2;
    if(e.bridge||gap<1.8||gap>21||d<5||d>e.len-5||net.support(hit.x,hit.z)<1.8)continue;
    const u=(X-hit.x)/dist,v=(Z-hit.z)/dist;
    const x=X-u*gap,z=Z-v*gap;
    const side=Math.sign(e.v*u-e.u*v);
    // Hongkew's historic gate stood on Kiangwan Road, south of the
    // circular walk. Prefer that entrance over the western rail edge.
    const approach=label==='虹口公园'?Math.hypot(X+1767,Z+4952):label==='舟山公园'?Math.hypot(X-954,Z+3303):0;
    const score=approach+Math.abs(gap-4.9)+Math.abs(t-.5)*.48+Math.max(0,15-e.w)*.18+(e.name==='街巷'?3:0);
    if(best&&score>=best.score)continue;
    const len=gap+6;
    let clear=true;
    for(let m=1;m<=len+.5;m++){
     const a=x+u*m,b=z+v*m;
     if(!valid(a,b)||net.support(a,b)>.1||m>gap+1&&net.garden(a,b)!==ring){clear=false;break;}
    }
    if(!clear)continue;
    const px=x+u*(len-4.81),pz=z+v*(len-4.81);
    if([-1,1].some(k=>net.garden(px+u*4.81+k*v*2.46,pz+v*4.81-k*u*2.46)!==ring))continue;
    if(!valid(px+v*2.01,pz-u*2.01)||!valid(px-v*2.01,pz+u*2.01))continue;
    const end=net.place(hit,side);
    if(net.wet(end.x,end.z)||net.nearest(end.x,end.z).e.name!==e.name)continue;
    best={x,z,u,v,len,width:1.72,score,label,entrance:{x:X+u*2.8,z:Z+v*2.8},stop:end};
   }
  }
  if(best){
   const {x,z,u,v,len,width}=best;
   best.posts=[];
   for(const side of [-1,1]){
    const a=x+u*(len-4.81)+v*side*(width+.29),b=z+v*(len-4.81)-u*side*(width+.29);
    if(net.support(a,b)>-2.5||!valid(a,b))continue;
    const A=a+side*v*3.6,B=b-side*u*3.6;
    const fence=net.support(A,B)<-3.3&&valid(A,B)&&valid((a+A)/2,(b+B)/2);
    best.posts.push({side,a,b,A,B,fence});
   }
   best.walk=entryWalk(net,best,ring);
   gates.push(best);
  }
 }
 return gates;
}

// The entry walks below are fitted scenery, not surveyed paths. Jessfield's
// curvilinear paths, Koukaza's formal planting and recreation grounds follow
// https://www.virtualshanghai.net/Texts/Articles?ID=59 and
// https://m.thepaper.cn/newsDetail_forward_3101770
export function entryWalk(net,gate,ring){
 const {x,z,u,v,len,label}=gate;
 const formal=label==='顾家宅公园'||label==='舟山公园',western=label==='兆丰公园',sports=/虹口|胶州/.test(label);
 const curve=western||/丁香|爱俪|汇山/.test(label);
 const point=(d,t=0)=>[x+d*u+t*v,z+d*v-t*u];
 const inside=([a,b])=>net.garden(a,b)===ring&&net.support(a,b)<-3.85&&!net.wet(a,b);
 const width=formal?4.8:western?3.8:sports?4.35:2.88;
 const stations=[],rows=[],beds=[],seats=[];
 let offset=0;
 for(let i=0;i<(label==='虹口公园'?12:western?7:sports?42:formal?16:23);i++){
  const d=len-.54+i*3;
  const t=curve?Math.sin(i*.247)*Math.min(8,i*.42):0;
  if(![t,offset,0].some(a=>{
   if(!inside(point(d,a-width/2))||!inside(point(d,a+width/2)))return false;
   offset=a;return true;
  }))break;
  const a=point(d,offset);
  stations.push(...a);
  for(const side of [-1,1]){
   const tree=point(d,offset+side*(formal?14.6:5.1+1.13*Math.sin(i*1.5)));
   if(i%3===1&&inside(tree))rows.push(tree);
   const seat=point(d,offset+side*(formal?12.3:width/2+1.12));
   if(i%9===3&&inside(seat))seats.push([...seat,Math.atan2(-side*v,side*u)]);
  }
 }
 // Chusan's path sits near the western boundary. The narrow side
 // still fits a row of small trees, beyond the hedge.
 if(label==='舟山公园')for(let j=0;j<7;j++){
  const tree=point(len+2.8+j*6.093,-5.674+.31*Math.cos(2.6*j));
  if(inside(tree))rows.push(tree);
 }
 if(formal)for(const side of [-1,1])for(const d of [7,21,35]){
  const corners=[[d-5,3.06],[d-5,10.86],[d+5,10.86],[d+5,3.06]].map(([k,t])=>point(len+k,t*side));
  if(corners.every(inside))beds.push(corners.flat());
 }
 return {stations,width,rows,seats,beds};
}
