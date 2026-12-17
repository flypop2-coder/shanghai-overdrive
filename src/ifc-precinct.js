import data from '../tools/surveys/ifc-precinct.json' with {type:'json'};
import {centuryY} from './century-site.js';

export const ifcPlot=data.ways;
const ring=id=>ifcPlot[id].slice(0,-1);
export const podium=ring(526005642),skylight=ring(164968677),residence=ring(165166878);
export const southTower=ring(164968674),northTower=ring(423304682),eastPavilion=ring(964446779);
// The three independent street volumes south of the hotel are the
// neighbouring block. Keep the drive and lawn separate from the mall.
export const cornerBlocks=[[-12967274,20.6],[165166877,20.6],[964446774,15]].map(
  ([id,height])=>({id,height,ring:ring(id)}));
export const oldLawn=ring(964446777);
export const mallSite={id:'ifc-mall',name:'上海国金中心 · 商场与国金汇',shoreScene:'mall',
  bounds:[19,-1514,316,-1153],radius:3000,replaceIds:[526005642,164968677,165166878,964446779,...cornerBlocks.map(b=>b.id)]};
export const ifcDrives=[166128034,803292727,964451995,964446764,964446765,964446766,
  964446767,964446770,964446771,964446772,964446773];
export const ifcFootways=[964446768,964446769,964446778,964446780];
export const mallWays=new Set([...ifcDrives,...ifcFootways,166547298,964446776]);
// The OSM drive ends at the east side of the turning circle. Its outer
// kerb, central bed and the low roof south of it are visible in the
// 2024–26 Shanghai ortho layers. Only the kerb position is inferred here.
export const turningCentre=[190.26,-1272.08];
const [ex,ez]=ifcPlot[803292727][0],angle=Math.atan2(ez-turningCentre[1],ex-turningCentre[0]);
export const turningLoop=Array.from({length:49},(_,i)=>{
  const a=angle+i*Math.PI/24;
  return [turningCentre[0]+9.76*Math.cos(a),turningCentre[1]+9.76*Math.sin(a)];
});
export const southRoof=[[175.58,-1245.71],[193.14,-1246.36],[194.51,-1209.42],[176.95,-1208.77]];
// Street thresholds only. Exit 8 is underground, by the retail link.
// No. 7 comes from OSM n13463724558. No. 10 is a visual fit against
// the south-east corner of the roof, not a surveyed station coordinate.
export const ifcMetro=[
  {id:7,center:data.nodes[13463724558],axis:[.313,-.95]},
  {id:10,center:[201.67,-1213.46],axis:[.749,-.663]},
];
// The kerb follows the northern edge of the measured race section, then
// the right side of OSM w40784707 to the west zebra on Middle Yincheng.
export const gardenKerb=[
  [124.32,-1156.23],[131.52,-1159.5],[140.37,-1164.8],[149.91,-1169.87],
  [160,-1174.58],[170.1,-1178.46],[179.88,-1181.69],[189.64,-1184.93],
  [199.49,-1187.82],[209.25,-1190.45],[218.95,-1192.92],[223.82,-1194.04],
  [231.74,-1196.87],[238.34,-1197.15],[245.54,-1196.45],[266.33,-1194.78],
  [293.94,-1191.98],[298.64,-1193.07],[302.15,-1196.09],[305.81,-1202.23]
];
export const gardenWalk=gardenKerb.map(([x,z])=>[x,z-2.16]);
export const gardenStop=[data.nodes[10302136233][0],-1196.68]; // n10302136233, moved behind the kerb
export const southPaths=[
  [[162.26,-1185.49],[166.83,-1198.26],[168.61,-1235.48],[170.57,-1248.92],[172.61,-1266.51],[175.78,-1290.22],[180.23,-1308.92]],
  [[196.41,-1280.75],[202.46,-1276.26],[212.27,-1270.84],[222.71,-1264.9],[231.14,-1257.52],[238.83,-1247.27],[245.81,-1234.44]],
  [[167.43,-1194.1],[190.17,-1201.52],[206.27,-1204.83],[226.51,-1207.55],[238.64,-1207.95],[253.35,-1199.16],[278.2,-1198.68],[291.5,-1200.03]],
];
export const southBeds=[
  [[172.61,-1252.22],[174.21,-1269.8],[177.21,-1266.89],[180.82,-1261.47],[187.32,-1258.12],[196.72,-1258.66],[200.71,-1256.27],[201.36,-1251.81]],
  [[173.04,-1294.38],[176.67,-1301.91],[181.94,-1300.7],[184.42,-1289.08],[189.45,-1285.59],[181.37,-1282.39],[176.63,-1276.94],[174.17,-1276.82]],
  [[203.17,-1266.39],[215.25,-1261.41],[224.01,-1255.29],[229.38,-1247.72],[230.18,-1242.48],[218.85,-1244.31],[209.84,-1251.32],[202.92,-1256.46]],
  [[202.62,-1249.21],[213.28,-1243.47],[219.51,-1237.92],[222.89,-1230.54],[214.39,-1222.64],[209.64,-1220.81],[203.12,-1227.18]],
  [[246.63,-1241.17],[256.44,-1223.36],[247.18,-1225.63],[245.11,-1231.73]],
];
// w166547298 shares its first and last nodes with both overhead streets.
// The floor and ceiling between them are inferred from the bridge decks.
export const arcade=ifcPlot[166547298],arcadeY=centuryY,arcadeHalf=2.85;
export const mallLabels=[...ifcMetro.map(({id,center})=>['陆家嘴站 '+id+'号口',...center]),
  ['花园石桥路银城中路',...gardenStop],
  ['国金中心商场',184,-1361],['二层连廊',264,-1399],['国金汇',226,-1271],
  ['浦东丽思卡尔顿酒店',76,-1395],['国金中心二期',170,-1458]];
export const mallStops=[
  {id:'ifc-mall',name:'国金中心商场 · 世纪天桥入口',center:[268.81,-1443.26],level:arcadeY,
   heading:Math.atan2(-9.9,-23.6),street:'世纪大道',orbitY:-.06,
   arrival:{way:1211152408,point:[256.226,-1485.957]},launch:'从世纪天桥南段出发',
   via:'穿过三角拼花幕墙下的二层入口，沿室内弯廊去世纪连廊和金茂大厦'},
  {id:'ifc-east',name:'国金中心商场 · 银城中路入口',center:[289.02,-1322.27],level:.097,
   heading:Math.atan2(-23,12),street:'银城中路',orbitY:-.23,
   arrival:{way:964451984,point:[300.22,-1344.94]},launch:'从商场东侧落客区出发',
   via:'看玻璃挑檐和折面幕墙，沿落客区向北走到世纪连廊下方'},
  {id:'ifc-residence',name:'国金汇 · 花园石桥路',center:[228.8,-1262.6],level:.097,
   heading:Math.atan2(-11.4,8.72),street:'花园石桥路',orbitY:-.115,
   arrival:{way:40784707,point:[245.2,-1192]},launch:'从国金汇门前出发',
   via:'从弧形落客道走到玻璃雨棚下，沿南侧步道到丽思卡尔顿酒店车道'},
  {id:'ifc-hotel',name:'国金中心一期 · 酒店环形车道',center:[67,-1330.1],level:.097,
   heading:Math.atan2(12.5,43),street:'陆家嘴环路',orbitY:-.23,
   arrival:{way:1211164733,point:[24.12,-1354.7]},launch:'从酒店环形车道出发',
   via:'沿汇丰银行大楼西侧向北走，经过下沉广场，前往国金中心二期'}
].map(s=>({...s,name:s.name+'（步行出发）',district:'浦东 · 陆家嘴',orbitDistance:3.25}));

export function arcadeDistance(x,z){
  let best=Infinity;
  for(let i=1;i<arcade.length;i++){
    const [a,b]=arcade[i-1],dx=arcade[i][0]-a,dz=arcade[i][1]-b;
    const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    best=Math.min(best,Math.hypot(x-a-t*dx,z-b-t*dz));
  }
  return best;
}
export function mallLocation(x,z,y){
  if(x<32||x>299||z< -1501||z> -1195)return '';
  if(y!=null&&y>=5.8&&y<=10.8&&arcadeDistance(x,z)<3.34)return '国金中心商场 · 二层连廊';
  if(y!=null&&(y>2||y< -1))return '';
  if(Math.hypot(x-gardenStop[0],z-gardenStop[1])<6)return '花园石桥路银城中路 · 公交站';
  for(const {id,center:[a,b]} of ifcMetro)if(Math.hypot(x-a,z-b)<8.1)return '陆家嘴站 · '+id+'号口';
  if(x>250&&x<277&&z> -1452&&z< -1422&&(y==null||y>5))return '国金中心商场 · 世纪天桥入口';
  if(z> -1286&&z< -1218&&x>176&&x<281)return '上海国金汇';
  if(z> -1383&&z< -1303&&x<106)return '上海浦东丽思卡尔顿酒店';
  if(z< -1451&&x>135&&x<210)return '上海国金中心 · 二期';
  if(x>253&&z> -1412&&z< -1304)return '国金中心商场 · 银城中路';
  if(x>93&&x<151&&z> -1459&&z< -1426)return '国金中心商场 · 下沉广场南侧';
  return '';
}
// The standard outside orbit is wider than the corridor at its two
// turns. Leave the orbit free once the camera has passed either door.
export function limitArcadeCamera(foot,focus,eye){
  if(foot.y<6.1||foot.y>7||foot.x<246||foot.x>283||foot.z< -1429||foot.z> -1376)return;
  const steps=Math.ceil(eye.distanceTo(focus)/.09);
  for(let i=1;i<=steps;i++){
    const t=i/steps,x=focus.x+t*(eye.x-focus.x),z=focus.z+t*(eye.z-focus.z);
    if((z+1422.173)<.35*(x-256.514)||(x-275.4)>-.34*(z+1386.16))continue;
    const y=focus.y+t*(eye.y-focus.y);
    if(arcadeDistance(x,z)>arcadeHalf-.18||y>arcadeY+3.93||y<arcadeY+.19){
      eye.lerp(focus,1-(i-1)/steps);
      return;
    }
  }
}
