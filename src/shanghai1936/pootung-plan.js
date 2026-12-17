// Pootung Point. Traced in chart coordinates, not present-day GPS.
// 1935 harbour sheet 3, checked against the 1936 topographic sheet,
// plus 1932 wharf labels. None of the scanned sheets ships with the game.
// https://gis.sinica.edu.tw/showwmts/index.php?l=Shanghai_10K_1935_3&s=shanghai
// https://gis.sinica.edu.tw/shanghai/
// https://www.thepaper.cn/newsDetail_forward_22032925
// https://m.thepaper.cn/newsDetail_forward_14449596
// Origin at the NW edge of the survey window. Fit to the game ferry
// landings and preserve the muddy foreshore outside the industrial walls.
const scale=1.30,pi=Math.PI;
export const xy=(u,v)=>[Math.round(scale*u-665),Math.round(scale*v-2438)];
const world=path=>path.flatMap(([u,v])=>xy(u,v));
const north='北护塘路',lane='厂栈通道',market='同兴街',main='烂泥渡路',engine='船厂通道';
const link=[-392,-1776],east=[1024,-1954],south=[515,-642];
// The creek separates the Custom House yard from the cotton mill. Its
// side channel continues past the cigarette works. Trace both banks of
// each branch; the mouth shares the main river polygon to avoid z-fighting.
const inlet=[
 [116,733],[152,725],[216,694],[388,594],[454,631],[487,659],[531,643],
 [546,648],[560,646],[571,682],[583,691],[627,702],[701,716],[728,727],
 [727,744],[666,935],[659,937],[657,932],[714,741],[710,733],[689,729],
 [619,714],[580,703],[563,694],[551,659],[543,660],[529,656],[487,674],
 [445,643],[387,608],[225,705],[154,743],[125,752]
];
export function portWater(water){
 return water.map(path=>{
  const i=path.findIndex((x,j)=>j%2===0&&x===-508&&path[j+1]===-1429);
  if(i<0||path[i+2]!==-525||path[i+3]!==-1534)return path;
  return [...path.slice(0,i),...world([[119,766],...inlet.slice().reverse(),[108,725],[105,669]]),...path.slice(i+4)];
 });
}
export function pootungRoads(roads,book){
 if(roads.some(q=>q[0]===market))return;
 const add=(name,w,...path)=>roads.push([name,w,0,...path.flat()]);
 const initial=roads.findIndex(r=>r[0]==='春江码头通道');
 const angled=roads.findIndex(r=>r[0]===main);
 const former=roads.findIndex(r=>r[0]==='街巷'&&r[3]===-290&&r[4]===-1540);
 if(Math.min(initial,angled,former)<0)return;
 // Replace the speculative diagonal through the wharves by lanes
 // behind the godowns. The ferry and Tungchang junction stay fixed.
 const A=xy(302,543),B=xy(436,425),C=xy(743,746),D=xy(763,949);
 roads[initial]=['春江码头通道',6,0,...link,...world([[225,529],[248,554]]),...A];
 roads[angled]=[main,6.2,0,...D,...world([[773,1037],[793,1149],[822,1240],[848,1309]]),...south,660,-477,784,-335];
 roads[former]=[north,6.4,0,...C,...world([[759,672],[777,607],[820,551],[860,510],[933,466],[1013,407],[1119,384],[1238,374]]),...east];
 add(main,6.2,C,xy(753,828),D);
 add(market,5.4,C,xy(719,820),xy(698,898),xy(681,944),xy(651,951));
 add(market,5.5,xy(651,951),xy(588,943),xy(550,921),xy(528,906));
 add(lane,5.3,xy(651,951),D);
 add(lane,5.7,xy(528,906),xy(486,949),xy(421,1014),xy(385,1059));
 add(lane,5.6,xy(793,1149),xy(753,1149),xy(729,1194));
 add(lane,5.2,xy(822,1240),xy(786,1247),xy(739,1274));
 add(engine,5.7,A,xy(286,513),xy(345,454),xy(397,402),B);
 add(engine,5.7,B,xy(526,500),xy(554,524),xy(627,455),xy(678,504),xy(749,457),xy(804,422));
 add(engine,5.9,xy(554,524),xy(596,563),xy(625,592),xy(703,610),xy(759,672));
 add('烟厂路',5.4,xy(820,551),xy(783,511),xy(749,457));
 add('烟厂路',5.4,xy(804,422),xy(830,415),xy(780,344),xy(743,282),xy(711,200));
 add(lane,5.5,xy(933,466),xy(889,398),xy(860,297),xy(827,170));
 add(lane,5.5,xy(1013,407),xy(987,332),xy(953,252),xy(932,149));
 add(lane,5.4,xy(1119,384),xy(1094,301),xy(1074,190),xy(1068,120));
 add(lane,5.3,xy(1238,374),xy(1214,300),xy(1194,172));
 add(lane,5.6,A,xy(361,575),xy(386,579),xy(468,621),xy(492,639),xy(570,601),xy(596,563));
 add('陆家嘴港桥',5.45,xy(386,579),xy(384,625));
 add(lane,5.6,xy(384,625),xy(440,674),xy(496,738),xy(530,765),xy(569,800));
 add(lane,5.1,xy(440,674),xy(351,718),xy(275,755),xy(202,794));
 add(lane,5.3,xy(569,800),xy(604,815),xy(666,841));
 add('厂浜桥',5.3,xy(666,841),xy(719,820));
 for(const [name,alias]of [[north,'北護塘路'],[market,'同興街'],['烟厂路','煙廠路'],[lane,'浦东货栈'],[engine,'浦东船厂通道'],['陆家嘴港桥','陸家嘴港'],['厂浜桥','廠浜']])book[name]=['',alias];
}
export function portRange(x,z){
 if(x< -534||z< -2362||x>1268||z> -632)return false;
 const u=(x+665)/scale,v=(z+2438)/scale;
 return v<1447&&u<1435&&u>Math.max(92,(v-678)*.628+59)&&v<Math.min(1464,2600-1.54*u);
}
export function industrial(x,z){
 if(!portRange(x,z))return false;
 const u=(x+665)/scale,v=(z+2438)/scale;
 return v<300&&u<1418||v<659&&u<1322||u<754&&v<945||u<797&&v<1294||u<846&&v<1409;
}

// Long axis endpoints and span of each hatch on the port sheet.
// Densely connected wings are split at changes of roof direction. The
// heights and materials are estimates from contemporary oblique views.
export const yards=[
 ['custom','江海关浦东库房','海關庫房 海关栈房 Customs Depot 陆家嘴角','河浜北岸的海关货栈。沿着货台到库内看栈单、台秤和验货桌。',[
 [124,652,154,654,10,'custom',9],[158,713,169,708,5,'hut'],
 [178,609,190,603,10,'office'],[187,629,220,612,8],[218,656,230,677,9,'hut'],[204,663,215,682,7,'hut'],
 [235,610,256,598,8,'hut'],[258,653,283,638,10],[293,628,304,622,6,'hut'],
 [306,606,324,597,6,'hut'],[320,614,337,604,5,'hut'],[339.5,573.5,368.5,594.5,9]]],
 ['signal','陆家嘴信号所','信號所 浦东信号站','面向黄浦江弯道，沿海关库房后方的通道可达。',[
 [239,582,264,563,10,'signal',12],[267,585,304,564,9],[192,579,214,568,14],
 [165,561,175,593,13],[316,539,348,558.5,9.2],[306,582,319,577,6,'hut']]],
 ['arnold','安利洋行浦东栈','安利洋行 Arnold & Co','仓棚顺着江湾转向。木排架、桩脚和靠岸的吊货架按码头旧照推绘。',[
 [164.5,501.5,214.5,529.5,10],[197.5,478,230.5,502,10],[222,459,254,483,6],
 [257,461,277,475,8,'hut'],[254.5,487,283,510.5,18],[280,430,295,441,9,'hut'],
 [304,393,331,418,14],[363,457,397,483,17],[340,479,402,524,22],
 [331,525,375,560,20],[407,492,427,505,15],[425,520,499,572,20],
 [396,548,469,604,22],[475,599.5,511.5,618.5,18],[535,553,554.5,530.5,10],[551,567.5,570,545,10],
 [564,580.5,584.5,558.5,12],[521,573,508,592,10],[462.5,627.5,490.5,654.5,8]]],
 ['dock','英联船厂祥生工场','祥生船厂 祥生铁厂 耶松船厂 英联船坞公司 Shanghai Dock Engineering','陆家嘴北岸的祥生旧厂区。1936 年合并经营，仍能辨认旧厂房、下水坡道和修船工棚。',[
 [462,415,513,458,15,'machine',13],[498,412,556,462,23,'machine'],
 [542,422.5,574,451.5,15,'machine'],[563,493,609,453,19,'machine'],
 [368,374,389,391,8,'hut'],[417.5,401.5,435.5,415.5,8,'hut'],[442,439,465,459,5.4],
 [510.5,462.5,544,493,9,'machine'],[526,359,562,399,13,'machine'],[597.5,431.5,614.5,449.5,10,'hut']]],
 ['newyard','英联船厂瑞镕工场','瑞鎔船廠 瑞熔船厂 瑞镕造船所 瑞瑢 New Engineering Shipbuilding Works','与祥生旧厂相邻。修船棚和机器间沿两条斜向通道分开。',[
 [698,389,741,444,13,'machine',12],[675,355,692,381,9,'hut'],[736.5,413.5,762,443.5,6.4],
 [744,381,769,416,14,'machine'],[708,336,735,370,14,'machine']]],
 ['oliver','东兴洋行浦东栈','東興洋棧 Oliver & Co','瑞镕东侧的洋行仓区，库墙与码头呈斜角。',[
 [696.5,201,716.5,253.5,19],[727.5,266,738,299.5,9],[679,335,697,322,7,'hut'],
 [657,225,676,219,8,'hut'],[773.5,351,806.5,416,11],[805,344,848,423,10]]],
 ['paper','天章造纸厂东厂','上海造纸厂 上海制浆造纸 Shanghai Pulp and Paper Company 天章紙廠 华章造纸厂 宝源造纸厂东厂','沿北护塘路进入纸厂。旧称华章、宝源。来看纸卷的运行，选道林纸、对光检视，再领取送样单。',[
 [830,355,859,407,18,'paper',13],[756,196,784,192,13],[760,223,791,217,17,'office'],
 [804,198,812,220,16],[763,256,807,251,16,'machine'],[816,248,834,298,17],
 [767,277,794,310,25,'paper'],[804,316.5,828,354.5,11],[834,317,851,352,11],
 [859,376,876.5,408,9.9,'paper'],[885,415,907,450,12],[861,407,882,442,11],[913.5,419.5,930,446.5,8],
 [892,324,929,381,14],[937.5,345,976.5,322,19],[934,367.5,985.5,342.5,13],
 [948,388,987,366,11],[957,417,990,401,12],[973.5,279,997.5,313,9,'hut']]],
 ['tai','中华泰同码头','中華泰同碼頭 泰同栈 Chung Hua Tai Doong Wharf','成列栈桥沿北岸伸入黄浦江，腹地留作露天堆场。',[
 [901,306,912,323,8,'hut'],[919,274,937,268,6,'hut'],[875,315.5,888.5,345.5,8,'hut']]],
 ['mitsubishi','三菱浦东栈','三菱浦東棧 Mitsubishi','北岸两座码头间的仓场。图中大片未标房屋的地段保留为堆场。',[
 [1022,294,1038,328,11,'hut'],[1017,155,1027,193,15],[1053,141,1062,190,12]]],
 ['iron','大通煤栈南侧铁厂','鐵廠 Chung Chong Iron Co','煤栈南侧成组排列的小厂棚，具体厂名待考。',[
 [1133,281,1145,306,13,'machine'],[1151,275,1164,300,13,'machine'],[1167,263,1180,292,12,'machine'],
 [1146,312,1159,337,11],[1164,308,1177,333,12],[1179,302,1192,329,11]]],
 ['coal','大通煤栈码头','大通煤棧 Tai Tung Coal Co','卸煤栈桥、露天煤堆和轨道小车，煤堆数量随转运情景推绘。',[
 [1233,131,1254,130,12,'office'],[1279,246,1292,244,7,'hut']]],
 ['mitsui','三井浦东堆栈','三井第二栈 三井洋行 Mitsui Bussan','大通煤栈东侧的成组库房。',[[1358,110,1360,145,19],[1365,157,1371,191,19],[1340,207,1345,247,19],[1368,200,1375,241,21]]],
 ['nikka','日华纱厂','日華紗廠 日华纺织厂 Nikka Cotton','江边细长的锯齿顶厂房。厂区西侧的空地尚未辟成浦东公园。',[
 [235,716,357,642,23,'mill',10],[260,730,271,723,6,'hut'],[305,694,322,684,7,'hut'],
 [339,692.5,362.5,673.5,10,'mill'],[276,745,310,723,10],[318,716,349,699,9,'mill'],
 [184,792,206,780,7.2,'hut'],[172,813,194,799,13,'hut']]],
 ['jardine','怡和船厂','怡和船廠 Jardine Matheson','紧邻日华纱厂的船作场地，南侧是通向江面的装卸口。',[
 [276,761,288,782,11,'machine'],[213.5,800.5,227.5,789.5,8,'hut'],[230.5,769,248.5,760,9,'hut']]],
 ['bat','英美烟厂陆家嘴厂区','英美煙公司 British Cigarette Co','沿内河排列的厂楼和机房。隔着河浜可望见北面的另一片厂区。',[
 [626,722,666,734,12,'mill',14],[617,747,649,759,13,'mill'],[613,770,647,781,12,'mill'],
 [605,792,637,807,14,'mill'],[686.5,729.5,656.5,811,12,'mill'],[607,838,655.5,844,6,'hut']]],
 ['batNorth','英美烟厂北厂区','英商烟公司 上海英美烟厂','沿北护塘路布置的折形厂楼。',[
 [825,456,851,488,14,'office'],[843,460,874,442,10,'mill'],[856,481.5,892.5,456.5,10]]],
 ['mack','隆茂栈','隆茂棧 Mackenzie 隆茂栈码头','沿江的长排仓库、支栈桥和货台。与相邻的太古洋行码头分界。',[
 [292,854,394,803,16],[405,795,473,762,16],[470,798,495,789,15],
 [265,874,244,896,12],[283,894,258,915,13],[279,918,328,971,17],
 [336,927,372,897,14],[348,951,397,914,17],[352,987,484,879,20],[502,875,536,853,7],
 [336,863,370,846,14],[348,883,385,868,12],[375,846,400,834,15],[402,832,437,815,13],
 [396,869,447,846,16],[408,899,436,881,12],[467,831,480,862,12]]],
 ['taikoo','太古浦东码头','太古浦東碼頭 太古浦东栈 China Navigation Pootung Wharf','大跨双坡屋顶下设货门，数条栈桥通往黄浦江。',[
 [459,982,507.5,1031,16],[477,969,528,1021,16],[501,961,551,1012,13],
 [414,1071,462,1024,14],[454,1065,509,1119,18],[515,1039,557,1080.5,11.7],
 [536,1024,574,1063,15],[527,1071,576,1116,13],[544,1128,577,1159,14],[603,1085,631,1112,10]]],
 ['lan','怡和烂泥渡堆栈','怡和爛泥渡堆棧 Lannitu Wharf','在太古浦东栈以南，沿街数排货栈呈扇状转向烂泥渡。',[
 [662,1163,687,1220,21],[693,1149,717,1203,19],[626,1209,658,1195,10],[631,1226,664,1212,10]]],
 ['hoong','鸿兴公司烂泥渡码头','鴻興公司 Hoong Shin Wharf','伸入江面的短栈桥和靠近大路的库房。',[
 [686,1244,697,1265,16],[708,1226,722,1242,12],[678,1297,697,1289,15],[703,1281,723,1272,16],
 [716,1291,739,1334,15],[741,1280,760,1319,16],[749,1334,781,1315,11]]],
 ['watung','太古华通码头','華通棧 华通栈 Watung Wharf','东昌路渡站附近的小型仓场。图上可辨与浦东栈不同的出货口。',[
 [785,1379,822,1347,14],[802,1394,838,1363,15],[820,1409,847,1385,15]]]
];

export function survey(yard,make){
 const [key,name,,,lines]=yard;
 return lines.map(([u,v,U,V,d,type='shed',h],i)=>{
  const x=(u+U)/2*scale-665,z=(v+V)/2*scale-2438;
  const angle=Math.atan2(v-V,U-u);
  const w=Math.hypot(U-u,V-v)*scale;
  const rise=h??({hut:5,mill:11,office:12,machine:13,paper:11}[type]||7.9+(i%3)*.638);
  return make(x,z,angle,w,d*scale,{key,name:i?null:name,unit:i,h:rise,type,pootung:true,reserved:true});
 });
}
export function local(q,x,z){
 return {x:q.x+x*q.a-z*q.b,z:q.z+x*q.b+z*q.a};
}

// Front face numbers are clockwise quarter turns from local +Z.
// Parking points are on the drivable network. No car is teleported
// through the gate, and each labelled pedestrian path stays in the yard.
const gates={
 custom:[1,-349,-1724],
 signal:[2,-336,-1719],
 arnold:[2,-384,-1765],
 dock:[0,-55,-1850],
 newyard:[1,315,-1848],
 oliver:[2,266,-2161],
 paper:[2,479,-1961],
 tai:[3,460,-2027],
 mitsubishi:[0,615,-2012],
 iron:[0,760,-2038],
 coal:[3,888,-2205],
 mitsui:[0,888,-2205],
 nikka:[1,-161,-1620],
 jardine:[3,-319,-1450],
 bat:[3,94,-1390],
 batNorth:[1,459,-1779],
 mack:[2,-277,-1471],
 taikoo:[3,-63,-1175],
 lan:[1,303,-786],
 hoong:[2,303,-786],
 watung:[2,430,-755]
};
const halls={
 custom:['bonded','江海关 · 浦东库房','理货、称量与验单','关'],
 dock:['engineShop','英联船厂 · 机器间','传动、制模与船台','船'],
 paper:['paperMill','天章造纸厂 · 东厂','抄纸、烘干与送样','纸']
};
export function wall(q,side,distance){
 const angle=q.angle+side*pi/2,k=distance+(side%2?q.w:q.d)/2;
 return {x:q.x+Math.sin(angle)*k,z:q.z+Math.cos(angle)*k,angle};
}
export function portRoof(q,u,v){
 if(q.type==='tank'||q.type==='landing'||q.type==='load'||q.type==='tram'||q.type==='ways')return q.h;
 if(q.type==='heap'){
  const i=Math.min(8,Math.max(0,Math.round(u/8.47+4))),j=Math.min(5,Math.max(0,Math.round(v/8.112+2.5)));
  return .406+coalHeight(i,j)*Math.sqrt(Math.max(.1,1-((u-(i-4)*8.47)/6.77)**2-((v-(j-2.5)*8.112)/6.3)**2));
 }
 if(q.type==='stack')return Math.hypot(u,v)<=q.w/2?q.h:0;
 const h=Math.min(3.57,q.d*.16);
 const roofs=q.type==='mill'||q.type==='paper'?Math.max(2,Math.round(q.d/6.2)):1;
 const f=(v/q.d+.5)*roofs;
 return q.h-h*Math.abs(2*(f-Math.floor(f)) - 1);
}
// Point features. The chart locates the groups of marginal piers,
// spans, tank and factory yards. Pile spacing and stack heights are
// inferred from period photographs, not attributed to survey soundings.
const features=[
 ['dock',504,386,4.5,44],['newyard',684,392,4.1,37],['paper',792,318,4.8,48],
 ['paper',958,303,3.6,32],['iron',1173,233,4,37],['nikka',265,716,4.6,38],
 ['bat',605,779,5.2,47],['batNorth',860,488,4.2,36],['mack',362,887,3.6,26],
 ['taikoo',537,1122,6.78,24,'tank']
];
const wharves=[
 [137,657,-1,0,'custom'],[172,842,-.923,.385,'jardine'],
 [235,905,-.735,.677,'mack'],[278,960,-.735,.677,'mack'],
 [328,1018,-.682,.731,'mack'],[373,1063,-.682,.731,'taikoo'],[420,1101,-.682,.731,'taikoo'],
 [476,1148,-.682,.731,'taikoo'],[545,1209,-.682,.731,'taikoo'],
 [619,1261,-.682,.731,'lan'],[684,1309,-.682,.731,'hoong'],
 [348,386,-.452,-.892,'dock'],[422,329,-.452,-.892,'dock'],[457,309,-.449,-.894,'dock'],
 [672,222,-.273,-.962,'oliver'],[764,204,-.273,-.962,'paper'],
 [884,169,-.273,-.962,'tai'],[1055,134,-.062,-.998,'mitsubishi'],
 [1169,131,-.064,-.998,'coal'],[1243,121,-.046,-.999,'coal'],[1351,117,-.026,-1,'mitsui']
];
export const coalHeight=(i,j)=>2.641+.713*((7*i+j)%5);
function harbour(net,insert,parcel){
 for(const [key,u,v,w,h,type='stack']of features){
  const [x,z]=xy(u,v);
  insert(parcel(x,z,0,w,w,{type,key,h,pootung:true,reserved:true}));
 }
 for(const [i,[u,v,dx,dz,key]] of wharves.entries()){
  const [x,z]=xy(u,v),a=Math.atan2(dx,dz),sn=Math.sin(a),cs=Math.cos(a);
  // Fit to the wet edge used by the tide shader, not the point at
  // which the surveyor marked the platform head on the printed sheet.
  let d=-28;
  while(d<106&&!net.wet(x+sn*d,z+cs*d))d+=.25;
  if(d< -25||d>=106)continue;
  const span=24+5*(i%3);
  insert(parcel(x+sn*(d+span/2-8),z+cs*(d+span/2-8),a,8.24,span,
    {type:'landing',unit:i,key,h:.147,pootung:true,reserved:true}));
 }
}
export function berths(net,parcel,slots,clear,dry){
 const lots=[],places=[],routes=[];
 const insert=q=>{
  const r=Math.hypot(q.w,q.d)/2+9;
  slots.add(q,q.x,q.z,q.x,q.z,r);lots.push(q);
 };
 for(const yard of yards){
  const [key,label,alias,desc]=yard,parts=survey(yard,parcel);
  for(const q of parts)insert(q);
  if(!gates[key])continue;
  const [side,X,Z,...via]=gates[key],q=parts[0];
  q.gate=side;
  const front=wall(q,side,0),angle=front.angle;
  const hit=net.nearest(X,Z),e=hit.e;
  const sign=(front.x-hit.x)*e.v-(front.z-hit.z)*e.u>0?1:-1;
  const stop=net.place(hit,sign),stroll=wall(q,side,4.453);
  const lane=Math.max(.72,e.w/2-1.855)*sign;
  stop.x=e.x+stop.d*e.u+lane*e.v;stop.z=e.z+stop.d*e.v-lane*e.u;
  const approach=via.map(([x,z])=>({x,z}));
  const site={...stop,label,alias,desc,siteCenter:q,boulevard:true,pootung:true,
   name:e.name,road:e.name,angle,front,facade:front,approach,
   stroll:{...stroll,heading:angle+pi,pitch:-.439,lookUp:.115}};
  if(halls[key]){
   const [id,title,event,mark]=halls[key];
   Object.assign(site,{id,title,event,mark,door:{...wall(q,side,2.21),heading:angle+pi},
    exit:{...wall(q,side,2.49),heading:angle},reach:0});
  }
  places.push(site);
  routes.push([site,...approach,site.door||site.stroll].flatMap(v=>[v.x,v.z]));
 }
 harbour(net,insert,parcel);
 // The concessions' directories do not cover this Chinese jurisdiction.
 // Fill the street walls with anonymous shop units, leaving gates and
 // crossing sightlines open rather than copying Puxi business names.
 function open(q){
  const D=q.d/2-1;
  for(const path of routes)for(let j=2;j<path.length;j+=2){
   const x=path[j-2],z=path[j-1],a=path[j]-x,b=path[j+1]-z;
   const t=Math.max(0,Math.min(1,((q.x-x)*a+(q.z-z)*b)/(a*a+b*b||1)));
   if(Math.hypot(q.x-x-a*t,q.z-z-b*t)<D+6)return false;
  }
  return true;
 }
 let seed=0;
 for(const e of net.edges){
  if(!(e.name===market||e.name===main&&e.z< -860||e.name===north&&e.x<470||e.name==='烟厂路'))continue;
  const count=Math.floor((e.len-16)/7.4);
  for(const side of [-1,1])for(let j=0;j<count;j++){
   const pitch=(e.len-16)/count,l=8+(j+.5)*pitch;
   const index=seed++,d=10.6+index%4,k=(e.w/2+3.74+d/2)*side;
   const x=e.x+l*e.u-e.v*k,z=e.z+l*e.v+e.u*k;
   if(!industrial(x,z)&&e.name!==market)continue;
   const q=parcel(x,z,Math.atan2(e.v*side,-e.u*side),pitch-.16,d,
    {key:'shop',type:'shop',reserved:true,pootung:true,h:index%5===1?5.868:8.861,unit:index});
   if(!open(q)||!dry(q)||!clear(q))continue;
   insert(q);
  }
 }
 function ground(x,z,best){
  if(x< -600||x>1280||z< -2440||z> -600)return best;
  for(const q of slots.at(x,z))if(q.pootung&&q.type==='landing'){
   const dx=x-q.x,dz=z-q.z;
   const X=dx*q.a+dz*q.b,Z=dz*q.a-dx*q.b;
   const d=Math.min(q.w/2-.28-Math.abs(X),q.d/2-Math.abs(Z));
   // The sloping dry apron overlaps the bank even at the oblique end
   // of the Jardine jetty. Never extend this allowance into open water.
   if(Z<=-q.d/2&&Z>-q.d/2-3&&Math.abs(X)<q.w/2-.28&&!net.wet(x,z))
    best=Math.max(best,Math.min(1,q.w/2-.28-Math.abs(X)));
   if(d>0){
    const cargo=q.unit%3===1?Infinity:Math.max(Math.abs(X+2.867)-.761,Math.abs(Z)-2.391);
    const crane=q.unit%2===0||q.unit===11?Math.max(Math.abs(X-2.607)-1.071,Math.abs(Z)-2.272):
    Math.hypot(X-2.607,Z+.42)-.113;
    return Math.min(cargo,crane,Math.max(d,best,net.wet(x,z)?0:1));
   }
  }
  if(!portRange(x,z))return best;
  // Yards are accessible on foot from the towpath and factory gates.
  // Retain the two bridge decks and the ferry's own clearance.
  if(net.wet(x,z))return best;
  if(industrial(x,z))best=Math.max(best,1);
  for(const q of slots.at(x,z)){
   if(!q.type||q.type==='landing'||!q.w||!q.d)continue;
   const dx=x-q.x,dz=z-q.z;
   const d=Math.max(Math.abs(dx*q.a+dz*q.b)-q.w/2,Math.abs(dz*q.a-dx*q.b)-q.d/2);
   if(d<best)best=d;
  }
  return best;
 }
 const views=[];
 // Walk the last few metres along the same piles shown on the chart.
 for(const [unit,X,Z,label,desc,turn] of [
  [2,-393,-1411,'隆茂栈看外滩','从浦东过江货栈隔水看海关钟楼与外滩。',-.881],
  [6,-156,-1071,'太古浦东栈桥','走到栈桥外端看码头和沿岸货船。',.29],
  [11,-162,-1902,'祥生船台','从吊架旁看修船架和北岸码头。',pi+.514],
  [16,413,-2206,'泰同码头江景','从北岸栈桥望向虹口。',.27],
  [18,888,-2205,'大通煤栈栈桥','由煤堆与仓房间的小路走到江边。',pi+.346]
 ]){
  const q=lots.find(a=>a.type==='landing'&&a.unit===unit);
  const hit=net.nearest(X,Z),e=hit.e,bay=net.place(hit);
  const lane=Math.max(.716,e.w/2-1.878);
  bay.x=e.x+bay.d*e.u+e.v*lane;bay.z=e.z+bay.d*e.v-e.u*lane;
  const facingShore=unit===11||unit===18;
  const head=local(q,facingShore?-.66:0,q.d/2-(facingShore?2.808:4.671)),heading=q.angle+turn;
  const approach=[local(q,0,-q.d/2-4.48),local(q,0,-q.d/2+.33)];
  const streetView={heading,tilt:facingShore?.043:-.042,fov:54};
  views.push({...bay,label,desc,name:e.name,road:e.name,siteCenter:q,front:head,
   approach,boulevard:true,pootung:true,alias:'浦东陆家嘴江景',
   stroll:{...head,heading,pitch:.328,streetView}});
  routes.push([bay,...approach,head].flatMap(a=>[a.x,a.z]));
 }
 // Keep both the marked paths and the survey walls clear when placing
 // low cargo. Reuse the same footprints for walking and vehicle contact.
 // The exact state of the hull and the number of tubs are illustrative.
 // Place the work areas before loose cargo and reserve them for collision.
 const slip=lots.find(q=>q.type==='landing'&&q.unit===11);
 if(slip){
  const {x,z}=local(slip,-20,-27);
  insert(parcel(x,z,slip.angle+.21,9.4,34,{type:'ways',key:'dock',h:5.133,reserved:true,pootung:true}));
 }
 const [x,z]=xy(1134,180);
 insert(parcel(x+25.57,z+20.28,0,81.6,53.2,{type:'heap',key:'coal',h:5.9,reserved:true,pootung:true}));
 insert(parcel(x+8.619,z-14,0,20,1.72,{type:'tram',key:'coal',h:1.484,reserved:true,pootung:true}));
 const boats=[];
 const loaded=(q,u,v,w,d,unit,h)=>{
  const {x,z}=local(q,u,v);
  const a=parcel(x,z,q.angle,w,d,{h,unit,type:'load',key:q.key,reserved:true,pootung:true});
  if(!industrial(x,z)||!open(a)||!clear(a)||!dry(a))return;
  insert(a);
 };
 for(const q of lots.slice()){
  if(q.type==='landing'){
   for(let j=-3;j<=3;j++)if(j){
    const coal=q.key==='coal';
    loaded(q,j*10.578,-q.d/2-2.732,8.25,5.1,coal?2:Math.abs(j)%2,coal?3.11:1.75);
    loaded(q,j*9.928,-q.d/2-13.78,7.73,4.49,coal?2:1,coal?3.11:1.58);
   }
   const r=5.3+(q.unit*19%6)*.68;
   for(const s of [-1,1]){
    if(s<0&&q.unit%4===1)continue;
    const a=local(q,s*(4.7+r),q.d*.5-3.36),tie=local(q,s*3.95,q.d/2-3.171);
    if(boats.some(b=>Math.hypot(b.x-a.x,b.z-a.z)<r+b.r+3))continue;
    const wet=[-r,0,r].every(x=>[-.27*r,.27*r].every(z=>{
     const b=local(q,s*(4.7+r)+x,q.d/2-3.36+z);
     return net.wet(b.x,b.z)&&!net.pier(b.x,b.z);
    }));
    if(!wet||net.ferries.lines.some(line=>line.way.some((end,i)=>{
     if(!i)return false;
     const start=line.way[i-1],u=end.x-start.x,v=end.z-start.z;
     const l=Math.max(0,Math.min(1,((a.x-start.x)*u+(a.z-start.z)*v)/(u*u+v*v)));
     return Math.hypot(a.x-start.x-u*l,a.z-start.z-v*l)<r+16;
    })))continue;
    boats.push({...a,yaw:-q.angle,r,kind:(q.unit+1+(s<0?2:0))%4,tie:[tie.x,.53,tie.z],mast:q.unit%4===0});
   }
  }else if(q.type==='shed'||q.type==='machine'){
   for(let k=-1;k<=1;k+=2)loaded(q,k*q.w*.302,q.d/2+3.702,6.181,3.89,q.unit%2,1.529);
  }
 }
 function decking(x,z){
  if(x< -600||x>1280||z< -2440||z> -600)return null;
  for(const q of slots.at(x,z))if(q.pootung&&q.type==='landing'){
   const dx=x-q.x,dz=z-q.z;
   if(Math.abs(dx*q.a+dz*q.b)<q.w/2&&Math.abs(dz*q.a-dx*q.b)<q.d/2)return q.h;
  }
  return null;
 }
 return net.pootung={lots,places,views,routes,ground,decking,boats};
}
