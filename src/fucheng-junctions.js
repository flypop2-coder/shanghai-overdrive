import {bankAxis,huayuanStation as h} from './fucheng-axis.js';
import {fuchengIslands,fuchengWay} from './fucheng-road.js';
import {renminJunctions,puchengGaps,puchengStops} from './renmin-junction.js';
import {ferryKerbs,dongchangCrossing,dongtaiCrossing,eastPavement,pumingPavement,
  northApron,southApron} from './dongchang-junctions.js';

// The official imagery has zebra strokes at the mouths of the minor
// streets. Only mapped signal junctions have a vehicle light programme.
// Each continuous junction surface is drawn by a single street fragment.
const road=bankAxis(fuchengWay),north=bankAxis(10639405),south=bankAxis(1126658976);
const shibuStreet=bankAxis(10211620),ming=bankAxis(1211164731);
const zebra=(r,s,w,reach=r.half(s)-.14)=>[r.at(s,-reach),r.at(s,reach),w];
const westCross={
  way:10639405,station:21,
  boundary:[[-275.48,-1434.01],[-268.68,-1437.03],[-261.82,-1425.31],[-258.61,-1423.2],
    [-255.08,-1422.93],[-260.21,-1418.93],[-256.9,-1413.5],[-263.72,-1409.99],
    [-267.04,-1416.48],[-270.08,-1417.82],[-273.92,-1417.46],[-278.3,-1425.01]],
  crossings:[zebra(north,20.9,4.17)],
};
const mingshang={
  way:10639405,station:140,
  boundary:[north.at(133,-3.8),[-204.97,-1314.81],[-202.18,-1313.01],
    [-198.98,-1312.36],ming.at(221,3.5),ming.at(221,-3.5),[-197.85,-1302.95],
    [-198.43,-1301.48],[-198.48,-1300.17],road.at(12,-3.8),road.at(12,3.8),north.at(133,3.8)],
  crossings:[zebra(north,138.7,3.62),zebra(ming,226.8,3.49),zebra(road,7.7,3.61)],
};
const aurora={
  way:fuchengWay,station:112.82,
  boundary:[road.at(93,-3.8),[-156.33,-1218.61],[-154.13,-1216.11],[-151.06,-1215.4],
    [-147.22,-1216.6],[-140.48,-1220.03],[-135.33,-1210.4],[-141,-1207.27],
    [-143.07,-1204.74],[-144.08,-1202.06],[-143.4,-1197.06],road.at(129,-4.6),
    road.at(129,4.6),[-154.16,-1192.61],[-159.51,-1197.12],[-164.21,-1205.25],
    [-164.36,-1212.91],road.at(93,3.8)],
  crossings:[zebra(road,98.54,4.28,3.78),[[-149.46,-1215.05],[-143.94,-1204.71],3.94],
    zebra(road,121.74,4.53,4.8)],
};
const riverside={
  way:fuchengWay,station:h,
  boundary:[road.at(h-24,-4.6),[-22.63,-1047.82],[-19.41,-1046.27],
    [-15.68,-1045.42],[-11.97,-1045.57],[-7.66,-1047.11],[-3.49,-1050.18],
    [14.3,-1033.3],[9.99,-1028.47],[7.61,-1024.04],[7.35,-1020.72],
    [8.53,-1016.61],road.at(h+29,-4.6),road.at(h+29,4.6),[-9.53,-1017.31],
    [-19.27,-1028.31],road.at(h-24,4.6)],
  crossings:[zebra(road,h-17.82,4.67,4.91),[[-8.63,-1044.02],[8.03,-1025.65],5.51],
    zebra(road,h+18.04,4.22,5.26)],
};
const shibu={
  way:10211620,station:101,
  boundary:[road.at(h+225,-5.3),[159.13,-875.5],[162.36,-873.81],[164.75,-873.46],
    [167.06,-873.66],shibuStreet.at(91,6.2),shibuStreet.at(91,-6.2),[181.37,-862.31],
    [180.98,-859.67],[181.44,-855.98],[182.51,-849.38],south.at(24,-6.4),
    south.at(24,6.4),[163.62,-845.91],[159.43,-854.64],road.at(h+225,5.3)],
  crossings:[zebra(road,h+229.55,4.42),[[162.95,-871.24],[178.71,-856.29],5.54],
    zebra(south,15.8,4.88)],
};
// The two one-way OSM lines on Dongchang Road flank the same wide
// paved bus terminal. Do not extrapolate the old kerbs between them.
const dongchang={
  way:1192341097,station:17,
  boundary:[south.at(180,-6.4),[306.17,-724.39],[311.8,-721.84],[317.92,-721.33],
    [322.57,-721.81],[338.23,-722.72],bankAxis(961322851).at(58,northApron(58)),ferryKerbs.a,
    ferryKerbs.b,...[48,41,23,15].map(s=>bankAxis(961322853).at(s,southApron(s))),
    [339.89,-680.76],[333.24,-680.79],[328.39,-680.15],
    [324.46,-681.73],[322.11,-684.83],[316.1,-692.95],[304.19,-705.92],
    south.at(180,6.4)],
  crossings:[zebra(south,188.19,4.91),[[327.58,-716.47],[342.52,-690.62],5.59]],
};
export const bankJunctions=[westCross,mingshang,aurora,riverside,shibu,dongchang,
  dongchangCrossing,dongtaiCrossing,eastPavement,pumingPavement];
// Newly spawned vehicles must see the stop bar before they reach the
// apron, including the free turns at the unsignalised T intersections.
const corners=[[-264,-1423,14],[-205,-1304,14],[-153,-1207,19],[-12,-1032,23],
  [167,-857,23],[321,-702,25],[414,-735,38],[678,-807,35]];
export function nearBankJunction(x,z,margin){
  if(x>842&&x<989&&z> -955&&z< -822)return (x-921)**2+(z+887)**2<(39+margin)**2;
  return x> -299&&x<732&&z> -1464&&z< -652&&
    corners.some(([a,b,r])=>(x-a)**2+(z-b)**2<(r+margin)**2);
}
export function bankReturn(x,z,inside){
  if(x>812&&x<984&&z> -1053&&z< -826||x> -1250&&x< -1228&&z> -551&&z< -525)
    return renminJunctions.some(j=>inside(x,z,j.boundary));
  if(x< -281||z< -1440||x>716||z> -673)return false;
  return bankJunctions.some(j=>inside(x,z,j.boundary));
}

// Stop lines in full-way metres. No light is placed in the middle of
// the two short edges between the paired bus station approaches.
export const bankStops={
  ...puchengStops,
  10639405:[[24.4,-1,35]],
  1126658976:[[184.5,1,42]],
  1298335698:[],1192341096:[],
  1192341097:[[9.4,1,8]],
  961322853:[[67.5,1,6]],
  164957801:[[189.2,1,40]],47283775:[[27.7,1,40]],12655537:[[250.4,1,6]],
  1255166880:[[235.5,1,5]],961323188:[[74.4,1,39]],1255166896:[[181,1,5]],
  1126658994:[],1126658995:[],1126658996:[],961322852:[],1298040496:[],1255166895:[],
};
export function bankSignals(r,marks){
  const way=r.local&&r.data?.osmWays?.[0],bars=bankStops[way];
  if(!bars)return;
  marks.length=0;
  const origin=bankAxis(way).closest(r.xy[0],r.xy[1]).s;
  for(const [s,sign,phase] of bars)
    if(s>=origin&&s<=origin+r.length)marks.push({s:s-origin,sign,phase,plan:0});
}
const gaps={
  ...puchengGaps,
  10639405:[0,24.4,135,148],1211164731:[221.4,235],
  1211164737:[0,11.1,95.2,125.33,...fuchengIslands.slice(0,5).flatMap(([a,b])=>[h+a-.1,h+b+.1]),
    h-21.38,h+20.66,...fuchengIslands.slice(5).flatMap(([a,b])=>[h+a-.1,h+b+.1]),h+226,587],
  40784697:[0,15.4],168949178:[135.4,150],
  10211620:[93.74,110],1126658976:[0,19.62,184.5,202],
  1298335698:[0,16],1192341096:[0,22],1192341097:[9.4,33],
  961322851:[0,19.34],961322853:[0,18.64,67.5,92],
  164957801:[189.2,211],10639415:[0,18.4],
  961322852:[0,14],1126658994:[0,14],1126658995:[0,15],1126658996:[0,15],
  47283775:[0,4.9,27.7,64],47283776:[0,32.72,61,66],
  12655537:[0,39.57,250.4,277],1255166880:[0,23.6,235.5,265],
  961323188:[74.4,125],1255166896:[181,204],1192417731:[0,22],
  1298040496:[0,19],1255166895:[0,33],10211697:[0,15.5],
};
export function bankPaint(way,length,data){
  const cuts=gaps[way];
  if(!cuts)return data;
  const spans=[];
  for(const row of [data.gaps,cuts])
    for(let i=0;i<row.length;i+=2)spans.push([row[i],Math.min(length,row[i+1])]);
  const merged=[];
  for(const [a,b] of spans.sort((a,b)=>a[0]-b[0])){
    if(a>=b)continue;
    if(merged.length&&a<=merged.at(-1))merged[merged.length-1]=Math.max(b,merged.at(-1));
    else merged.push(a,b);
  }
  return {...data,gaps:merged,stops:bankStops[way]?.map(([s,sign,phase])=>[Math.round(10*s),sign,phase,0])??data.stops};
}
