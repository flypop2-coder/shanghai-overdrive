import {hotel,hotelGardens,hotelPlanters,hotelRoute,hotelLocation,plinth} from './w-drive.js';
import {stationBeds} from './cruise-station-garden.js';
import {worksAreas,worksLabel} from './cruise-block.js';
import {lester,centralHall,lesterWings,lesterAnnex,auditorium,gardenAt,lesterIds} from './lester-site.js';
import garden from '../tools/surveys/lester-garden.json' with {type:'json'};
import {lion,lionIds,lionWest,lionEast,lionJoin,twinTowers} from './changzhi-site.js';
import {islandRings} from './changzhi-islands.js';
import {changzhiTrees} from './changzhi-frontage.js';
import {cruisePlatform} from './changzhi-platform.js';
import {stationStairs,streetWell,hotelWell} from './magnolia-station.js';
import {arcade,arcadeWalk,arcadeStairs,arcadeStairPath,arcadeLocation} from './magnolia-arcade-site.js';
import arcadePlan from '../tools/surveys/magnolia-arcade.json' with {type:'json'};
import {magnolia,magnoliaSite} from './magnolia-site.js';
import {court,westStreet as street,plazaStairs} from './magnolia-court-site.js';
import {officeBeds} from './magnolia-forecourt.js';
import {squareBeds,squareCycles} from './magnolia-square.js';
import {streetBeds} from './magnolia-apron.js';
import {sportGround} from './playground-site.js';

export const replacedChangzhi=new Set([...lionIds,...lesterIds,...magnoliaSite.replaceIds,1318376930]);

// At a walking start, frame the whole block from the west tower to gate 1.
// The ordinary road scale still applies when driving or picking a destination.
export function changzhiWalkView(player,w,h){
  const {x,z,y}=player;
  if(!player.parked||y<-.145||y>4.1||x< -466||x> -126||z< -3024||z> -2668)return;
  if(hotelLocation(x,z,y))return {x:-359,z:-2744,scale:Math.min(4.42,(w-69)/193,(h-53)/191)};
  if(arcadeLocation(x,z,y))return {x:-235,z:-2822,scale:Math.min(4.32,(w-66)/236,(h-43)/206)};
  if(z> -2775)return {x:-263,z:-2749,scale:Math.min(4.12,(w-76)/294,(h-51)/184)};
  const scale=Math.min(3.24,(w-82)/388,(h-53)/243);
  if(scale<.76)return;
  return {x:-292,z:-2898,scale};
}

// A single coarse polygon in the source spans the turf and all four
// garden paths. Keep any other greens in the tile, including future ones.
export function coarseLawn(outline){
  return outline.length===6&&outline.some(p=>Math.abs(p[0]+305)<.1&&Math.abs(p[1]+2951.2)<.1)&&outline.every(p=>{
    const [x,d]=lester.local(...p);
    return Math.abs(x)<43&&d>17&&d<62;
  });
}

export function changzhiMap({block,trail,green,site,features}){
  const mark=(name,[x,z],weight)=>features.push({name,x,z,weight,local:true});
  for(const shape of [centralHall,...lesterWings,lesterAnnex,auditorium,
    lester.rect(-13.78,8.94,13.78,14.39),lionWest,lionJoin,lionEast])block(shape);
  for(const bed of islandRings)green(bed);
  for(const bed of stationBeds)green(bed);
  for(const area of worksAreas)site(area);
  mark('67 街坊 · 建设用地',worksLabel,1016);
  mark('配送停放点',squareCycles.find(row=>row[5]),102);
  for(const ring of [garden.turf,...garden.beds])green(lester.path(ring));
  for(const path of garden.paths)trail(lester.path(path));
  trail(Array.from({length:81},(_,i)=>gardenAt(i*Math.PI/40,1.517)));
  trail(lester.path([[.12,60.125],[.12,49.33]]));
  trail(lester.path([[.12,22.98],[.12,11.38]]));
  trail(lester.path([[-14.29,11.38],[14.29,11.38]]));
  mark('雷士德工学院旧址',lester(0,-7.28),2350);
  mark('雷士德花园',lester(0,36.73),2110);
  mark('双狮汇',lion(-55,-24),2750);
  for(const [i,tower]of twinTowers.entries())mark(i?'东塔':'西塔',tower.center,92);
  mark('白玉兰观景台',magnolia,2410);
  for(const part of [...arcadePlan.hotel.ground,arcadePlan.parts[3][1]])block(part);
  trail(hotel.path([[92.31,-11.447],[90.17,13.448],[87.146,26.359],[90.495,32.142]]));
  trail(hotel.path([[87.146,26.359],[97.442,32.043],[109.94,41.683],[113.047,51.89],
    [116.454,58.622],[121.888,63.796],[131.311,66.176]]));
  trail(arcadeWalk);block(streetWell.cut);
  block(hotelWell.cut);
  mark('酒店连通口',hotelWell.at(-2,0),1637);
  for(let i=0;i<arcadeStairs.length;i++)trail(arcadeStairPath(i));
  mark('商业外街',arcade(27),1640);
  mark('下至 LG1',streetWell.at(0),1150);
  mark('空中球场电梯',sportGround,1558);
  for(const bed of [...officeBeds,...squareBeds,...streetBeds,...hotelGardens,...hotelPlanters])green(bed);
  trail(court.cut);
  block(plinth(1));trail(hotelRoute);
  mark('上海外滩 W 酒店',hotel(46,33),1760);
  mark('旅顺路落客区',hotel(29.821,85.59),1070);
  const stairs=plazaStairs[0];
  trail([stairs.at(-1,0),stairs.at(stairs.length,0)]);
  mark('下沉广场',street(6.13,-6.54),1930);
  mark('办公楼落客区',[-231.24,-2763.33],116);
  mark('国际客运中心站',[-253,-2893],2210);
  mark('东长治路旅顺路站',cruisePlatform.point,134);
  for(const e of stationStairs){
    block(e.cut);
    trail(e.approach);
    mark(e.id+' 号口',e.at(-.75,0),e.id===3?1660:1240);
  }
  return changzhiTrees;
}
