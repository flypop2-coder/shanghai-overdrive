import {liftHall as at,mallLevel,transferLevel,lobbyLevel,blueFoot,polar} from './magnolia-site.js';
import {play,courtDoor,sportGround,sportRoof,gardenLevel} from './playground-site.js';

// Two separate lifts per direction. The section published by Studio MH
// shows a change of cars under the crown. Lobby dimensions and accelerated
// ride times are for the game, not operating information about the building.
function lift(x,d,sign,from,to,action,notice,target){
  const approach=at(x,d+sign*1.38);
  const cabin=at(x,d-sign*1.57);
  return {x,d,sign,from,to,action,notice,approach,cabin,target,
    time:Math.abs(to-from)>100?6.6:2.9,
    direction:Math.atan2(approach[0]-cabin[0],cabin[1]-approach[1])};
}
export const stageLifts=[
  lift(-5.35,-1.8,1,mallLevel,transferLevel,'上行 · 换乘厅','直行到对面，换乘蓝色电梯',at(-5.35,3)),
  lift(-5.35,3,-1,transferLevel,lobbyLevel,'上行 · 观景台','向前走，沿蓝色旋梯登上露台',polar(blueFoot,15)),
  lift(5.35,3,-1,lobbyLevel,transferLevel,'下行 · 换乘厅','直行到对面，换乘绿色电梯',at(5.35,-1.8)),
  lift(5.35,-1.8,1,transferLevel,mallLevel,'下行 · 商场','已回到白玉兰广场，沿白色长廊离开',at(5.35,12)),
];
// The retail lift has opposed doors. Riders enter on the street side
// and leave towards the roof terrace on the far side of the same car.
export const courtLifts=[true,false].map(up=>{
  const approach=up?sportGround:sportRoof,landing=up?sportRoof:sportGround;
  const cabin=courtDoor(0,0);
  return {court:true,cabin,approach,landing,from:up?.152:gardenLevel,to:up?gardenLevel:.152,
    direction:Math.atan2(landing[0]-cabin[0],cabin[1]-landing[1]),time:3.75,
    action:up?'上行 · 空中球场':'下行 · 地面',target:up?play(7.21,50.21):play(21.55,32.84),
    notice:up?'已到五楼，向南走到空中球场和透明球馆':'已回到地面，向北前往东长治路和地铁站'};
});
export function availableLift(driver){
  if(driver?.state!=='walking'||driver.lift||driver.inTender||driver.traversal.busy)return;
  const {x,z,y}=driver.foot;
  if(x> -139&&x< -122&&z> -2888&&z< -2874){
    const [s,d]=courtDoor.local(x,z);
    if(Math.abs(s)<1.32&&Math.abs(d)>1.61&&Math.abs(d)<4.14){
      const link=courtLifts[d<0?0:1];
      if(Math.abs(y-link.from)<.25)return link;
    }
  }
  if(x< -239||x> -212||z< -2822||z> -2798)return;
  const [s,v]=at.local(x,z);
  return stageLifts.find(l=>Math.abs(y-l.from)<.24&&Math.abs(l.x-s)<1.39&&
    (v-l.d)*l.sign>0&&(v-l.d)*l.sign<2.32);
}
export function boardLift(driver,link,cab){
  if(!cab||availableLift(driver)!==link)return false;
  const {foot:f}=driver,[x,z]=link.landing??link.approach;
  // Resolve the landing before closing the doors. A failed or unloaded
  // transfer room must not strand a walker in the shaft.
  const hit=driver.surfaces.sample(x,z,link.to);
  if(!hit||Math.abs(hit.y-link.to)>.12)return false;
  const [cx,cz]=link.cabin;
  const heading=Math.atan2(link.target[0]-x,z-link.target[1]);
  const ascent=link.to>link.from;
  driver.traversal.reset();driver.velocity.set(0,0,0);
  Object.assign(f,{x:cx,z:cz,heading:link.direction,speed:0,boat:null,surface:'paving',route:null,d:0});
  let elapsed=0;
  driver.lift={
    link,
    get label(){return (ascent?'上行 ':'下行 ')+Math.max(0,Math.round(f.y))+' 米';},
    view(camera){
      const u=Math.sin(f.heading),v=-Math.cos(f.heading);
      camera.position.set(cx+.31*u,f.y+1.615,cz+.31*v);
      camera.lookAt(cx+u*1.42,f.y+2.236,cz+v*1.42);
    },
    update(dt){
      elapsed=Math.min(link.time,elapsed+dt);
      const t=elapsed/link.time,p=t*t*(3-2*t);
      f.y=link.from+(link.to-link.from)*p;
      cab.present(link,f.y,p);
      if(t<1)return;
      this.cancel();
      Object.assign(f,{x,z,y:hit.y,heading,surface:hit.surface,d:hit.s??0,route:hit.road});
      driver.initialWalkHeading=heading;driver.initialOrbitY=.32;driver.initialOrbitDistance=2.45;
      driver.race.notice(link.notice);
    },
    cancel(){cab.hide();driver.lift=null;},
  };
  driver.lift.update(0);
  return true;
}
