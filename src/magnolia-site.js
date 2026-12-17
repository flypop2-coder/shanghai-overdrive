import {stationPlace,stationStairs,onStationStair} from './magnolia-station.js';
import {courtLocation,courtStair,westStreet} from './magnolia-court-site.js';
import {officeLoop,forecourtTitles} from './changzhi-road.js';
import {axis} from './river-culture-sites.js';
import {playLocation,playgroundStart} from './playground-site.js';
import {arcade,arcadeLocation,onArcadeStair} from './magnolia-arcade-site.js';
import {atriumLocation} from './magnolia-atrium-site.js';
import {hotel,hotelArrival,hotelName,hotelWay,hotelLocation} from './w-drive.js';

// Keep the centre of the four surveyed office corners. The apparent
// displacement of the roof in aerial imagery is relief displacement.
export const magnolia=[-225.74,-2810.2975],officeId=442978949;
export const stageLevel=319.5,discLevel=320.04,lobbyLevel=311.52,transferLevel=296.4,mallLevel=-5.1;
export const stageRadius=15.8;
const rad=Math.PI/180;
export function polar(angle,r=stageRadius){
  return [magnolia[0]+r*Math.cos(angle*rad),magnolia[1]+r*Math.sin(angle*rad)];
}
export function radial(angle){
  return axis(...magnolia,Math.cos(angle*rad),Math.sin(angle*rad));
}
export const liftHall=radial(28),lookout=radial(108);
export const deckGap=11.25;
export const projection=stageRadius*Math.cos(deckGap*rad);
export const lookoutWidth=stageRadius*Math.sin(deckGap*rad);

// The upper entrance is curved. The other stair wraps around a central
// balustrade in four flights. Stations use metres along each stair.
export const blueFoot=236.25,blueHead=180,blueRadius=16.94,blueRun=(blueFoot-blueHead)*rad*blueRadius;
export const blueAt=(s,d=0)=>polar(blueFoot-s/rad/blueRadius,blueRadius+d);
export const greenAt=radial(37.5),greenGate=26.25;
export const magnoliaSite={id:'magnolia-view',name:'北外滩 · 白玉兰观景台与国际客运中心站',
  bounds:[-492,-3010,-46,-2620],replaceIds:[611989032],radius:2250,shoreScene:'magnolia'};
// Cars stay on the registered approach lanes or the forecourt loop.
// The pedestrian stop can be underground or on the crown above the car.
const approaches={
  'cruise-terminal-station':{way:35422924,point:[-306.09,-2864.18]},
  'magnolia-lobby':{way:35422924,point:[-161.684,-2925.214]},
  'magnolia-stage':{way:53672154,point:[-114.3924,-2961.6435]},
  'magnolia-arcade':{way:53672154,point:[-212.595,-2921.454]},
  'magnolia-court':{way:officeLoop,point:[-233.168,-2763.117]},
  'w-shanghai':{access:hotelWay,point:hotelArrival},
};
export function magnoliaStop(id,name,center,level,target,via,orbitY=.22,orbitDistance=3.26){
  const street=approaches[id].access===hotelWay?hotelName:forecourtTitles.get(approaches[id].way)??'东长治路';
  return {id,name:name+'（步行出发）',district:'虹口 · 北外滩',street,center,level,via,
    heading:Math.atan2(target[0]-center[0],center[1]-target[1]),orbitDistance,orbitY,arrival:approaches[id],
    launch:'从'+name.split(' · ')[0]+'出发'};
}
export const magnoliaStops=[
  magnoliaStop('cruise-terminal-station','国际客运中心站 · 3 号口',stationStairs[2].face(0,-4.75),.15,
    stationStairs[2].face(0,4),'下楼去白玉兰广场 LG1，沿标识可到观景台入口',-.07,3.08),
  magnoliaStop('magnolia-stage','白玉兰观景台 · The Stage',polar(92,13.75),stageLevel,
    [165,-1392],'从圆台看陆家嘴，向右走上玻璃挑台，沿绿色楼梯回到转换层',.54,3.34),
  magnoliaStop('magnolia-lobby','白玉兰广场 · 观景台入口',liftHall(-5.35,5.85),mallLevel,
    liftHall(-5.35,-1.8),'沿红色长廊走到电梯口，按上行进入换乘厅，再换乘蓝色电梯',.23,2.72),
  magnoliaStop('magnolia-court','白玉兰广场 · 下沉广场',westStreet(7.82,16.52),.156,
    westStreet(14,-16),'沿玻璃栏杆向右走到宽台阶，下至 LG1 可通往观景台入口和地铁站',-.17,3.45),
  magnoliaStop('magnolia-arcade','白玉兰广场 · 商业外街',arcade(7.52,-1.124),.152,
    arcade(34.1,.575),'沿拱顶下的外街走到下沉广场，左边的扶梯上二楼连桥，右边下到 LG1',-.29,3.36),
  playgroundStart,
  magnoliaStop('w-shanghai','上海外滩 W 酒店 · 旅顺路',hotel(29.214,38.41),.152,
    hotel(34.486,51.814),'沿雨篷看江对岸的陆家嘴，向北沿旅顺路步行可到国际客运中心站',.107,3.01),
];
export function magnoliaLocation(x,z,y){
  if(x< -440||x> -45||z< -3020||z> -2610)return '';
  if(Math.hypot(x-magnolia[0],z-magnolia[1])<21.5){
    if(y>stageLevel-.05){
      const [r,t]=lookout.local(x,z);
      return r>=projection&&Math.abs(t)<lookoutWidth?'白玉兰观景台 · 玻璃挑台':'白玉兰观景台 · The Stage';
    }
    if(y>lobbyLevel+.01)return x<magnolia[0]?'白玉兰观景台 · 蓝色旋梯':'白玉兰观景台 · 绿色折梯';
    if(y>lobbyLevel-.4)return '白玉兰观景台 · 屋顶电梯厅';
    if(Math.abs(y-transferLevel)<.3)return '白玉兰观景台 · 换乘厅';
    if(y< -3.35)return x<magnolia[0]?'白玉兰观景台 · 入口':'白玉兰观景台 · 出口';
    if(y>1)return '白玉兰观景台 · 电梯';
    return '北外滩 · 白玉兰广场';
  }
  return playLocation(x,z,y)||atriumLocation(x,z,y)||hotelLocation(x,z,y)||courtLocation(x,z,y)||arcadeLocation(x,z,y)||stationPlace(x,z,y);
}

// On a switchback a third-person orbit can pass through the outer
// screen or through the flight overhead. Use a standing eye only in
// those confined spaces. The ordinary orbit remains free on the disc.
export function magnoliaEye(foot,target,eye){
  const {x,z,y}=foot;
  if(x< -434||x> -43||z< -3020||z> -2610)return false;
  const r=Math.hypot(x-magnolia[0],z-magnolia[1]);
  if(y<.8&&onStationStair(x,z))return true;
  if(onArcadeStair(x,z,y))return true;
  if(y<.31&&courtStair(x,z))return true;
  if(y<-.27&&(courtLocation(x,z,y)||atriumLocation(x,z,y)))eye.y=Math.min(eye.y,y+2.56);
  else if(y< -2.4&&(stationPlace(x,z,y)||arcadeLocation(x,z,y)))eye.y=Math.min(eye.y,mallLevel+3.02);
  else if(y>4.68&&y<11.46&&arcadeLocation(x,z,y))eye.y=Math.min(eye.y,y+3.08);
  else if(y< -2.4&&r<23)eye.y=Math.min(eye.y,mallLevel+2.235);
  else if(y>transferLevel-.5&&y<transferLevel+1)eye.y=Math.min(eye.y,transferLevel+2.94);
  else if(y>lobbyLevel-.3&&y<stageLevel+.12){
    if(r<14&&y<lobbyLevel+.1)eye.y=Math.min(eye.y,lobbyLevel+2.95);
    if(r>13.88&&y<stageLevel-.016 || r>15.35&&x>magnolia[0]&&y<=stageLevel+.08)return true;
    if(r>15.35&&x<magnolia[0]&&Math.abs(z-magnolia[1])<2.7)return true;
  }else return false;
  return Math.hypot(target.x-eye.x,target.z-eye.z)<1.92;
}
