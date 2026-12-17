import {advanceShip,catchBoat,crossRiver,ferryTraffic,local} from './ferry-plan.js';
import {firstFloor,upperFloor,toAisle} from './peking-pier.js';
import {clamp,headingOf,wrap} from './network.js';

// Coordinates on the promenade deck are local to the moving vessel. When
// underway, velocity on the ground never enters the avatar's stride cycle.
export function onDeck(ride,p,dt,input,heading,t){
 const {ship}=ride;
 const {line}=ship;
 const x=input.walkX||0,z=input.walkForward||0;
 const k=dt*(input.run?3.46:1.55)/Math.max(1,Math.hypot(x,z));
 const relative=heading+ship.heading;
 const r=line.beam/2-1.155;
 const u=clamp(ride.u+k*(x*Math.cos(relative)+z*Math.sin(relative)),-r,r);
 const v=clamp(ride.v+k*(x*Math.sin(relative)-z*Math.cos(relative)),-1.68,line.long?7.92:4.86);
 const d=Math.hypot(u-ride.u,v-ride.v);
 if(d>.00001)ride.bearing+=wrap(Math.atan2(u-ride.u,v-ride.v)-ride.bearing)*-Math.expm1(-11*dt);
 ride.u=u;ride.v=v;
 const a=Math.sin(ship.heading),b=Math.cos(ship.heading);
 p.x=ship.x+b*u+a*v;
 p.z=ship.z-a*u+b*v;
 p.heading=ship.heading+ride.bearing;
 p.y=3.628+.044*ship.swell*Math.sin(t*1.67+line.index);
 p.speed=dt?d/dt:0;
}
export function riverPassage(net,p,foot,audio,message){
 const ships=ferryTraffic(net.ferries.lines);
 let ride,walking,choice,stairs,returnTo;
 function reset(){ride=walking=choice=stairs=returnTo=null;p.upstairs=false;}
 function restaurant(){
  const k=net.pier(p.x,p.z);
  if(!p.foot||ride||walking||stairs||!k?.q.hall||k.v<17)return false;
  const q=k.q,up=!p.upstairs;
  if(up)returnTo=q;
  const at=(u,v,y)=>({...local(q,u-q.hall.offset,v),y});
  const from=up?firstFloor:upperFloor,to=up?upperFloor:firstFloor;
  const u=k.u+q.hall.offset;
  // Both levels have an unobstructed longitudinal aisle. The stair
  // occupies the shore half of the concourse, clear of both openings.
  const path=toAisle(u,k.v,!up);
  if(!path){message('请先走到中央过道');return true;}
  const seq=[at(5.08,20.65,firstFloor),
   at(5.08,18.58,firstFloor),at(3.9,18.58,firstFloor),at(-3.9,18.58,upperFloor),
   at(-5.08,18.58,upperFloor),at(-5.08,20.65,upperFloor),at(-11.77,20.65,upperFloor)];
  if(!up){
   seq.reverse();seq.shift();
   seq.push(at((returnTo||q).hall.offset,20.65,to));
  }
  seq.unshift(...path.map(([x,z])=>at(x,z,from)));
  stairs={seq,up,q};p.vx=p.vz=0;
  look(q.angle+(up?-1:1)*Math.PI/2,.59);
  message(up?'沿楼梯前往水上饭店':'沿楼梯返回候船处',2.4);
  return true;
 }
 function climb(dt){
  const {seq,up,q}=stairs,goal=seq[0];
  const x=goal.x-p.x,z=goal.z-p.z,y=goal.y-p.y;
  const length=Math.hypot(x,z,y),span=Math.min(length,dt*(Math.abs(y)>.001?1.98:3.72)),k=span/(length||1);
  p.x+=k*x;p.z+=k*z;p.y+=k*y;p.speed=span/(dt||1);
  if(span>0)p.heading+=wrap(Math.atan2(x,z)-p.heading)*-Math.expm1(-10*dt);
  if(length<=span)seq.shift();
  if(!seq.length){
   stairs=null;p.upstairs=up;p.speed=0;
   p.heading=q.angle+(up?-Math.PI/2:0);look(p.heading,.61);
   message(up?'水上饭店　·　可步行至临江长廊':'已到候船处',3.1);
  }
 }
 function targetFor(q){
  const stops=ships[q.index].line.stops;
  if(choice?.q===q)return choice.to;
  return stops[q.side===0?stops.length-1:0];
 }
 function choose(q,to){
  if(ride||walking||!q||!to||q===to||!ships[q.index].line.stops.includes(to))return false;
  choice={q,to};return true;
 }
 function calling(){
  if(!ride||ride.fast)return;
  const {ship,side}=ride;
  if(ship.docked&&ship.side!==side)return ship.line.stops[ship.side];
 }
 function land(at){
  const start=ride.ship.line.stops[ride.side];
  Object.assign(p,local(at,0,20.63),{heading:at.angle+Math.PI,vx:0,vz:0,y:.84,speed:0});
  look(p.heading);audio.depart();
  message('抵达'+at.label+'　·　沿栈桥上岸',3.4);
  ride=null;choose(at,start);
 }
 function stepOff(){
  const q=calling();
  if(!q)return false;
  land(q);return true;
 }
 function berth(){
  if(!p.foot||ride||stairs||p.upstairs)return;
  const k=net.pier(p.x,p.z);
  if(!k||k.clearance<.19||k.v< -k.q.lane+1)return;
  return k;
 }
 function look(heading,y=.37){
  foot.initialWalkHeading=headingOf(heading);foot.initialOrbitY=y;
 }
 function board(q,t){
  const ship=ships[q.index];
  walking=null;
  const to=targetFor(q);
  ride={...catchBoat(ship,q.side,to.side),u:0,v:1.28,bearing:q.east?pi*.5:-pi*.5};
  p.vx=p.vz=0;
  onDeck(ride,p,0,{},0,t);look(p.heading,.56);
  audio.depart();
  message('已登船　'+ship.line.name+'　·　开往'+to.label,2.6);
 }
 function use(t){
  if(stairs)return true;
  if(p.upstairs)return restaurant();
  if(ride){ride.fast=true;return true;}
  if(walking){walking=null;return true;}
  const k=berth();
  if(!k)return false;
  const {q}=k;
  if(k.v>=16.93&&Math.abs(k.u)<2.23)board(q,t);
  else{
   // Walk through the gate and along the centre of the trussed gangway.
   const u=clamp(k.u,-1.15,1.15);
   const first=k.v>17?20.5:Math.max(-q.lane+2,k.v);
   const aisle=q.hall&&k.v>=17?toAisle(k.u+q.hall.offset,k.v,false):null;
   const path=aisle?[...aisle.map(([x,z])=>local(q,x-q.hall.offset,z)),local(q,0,20.65)]:k.v>=17?[local(q,k.u,20.5),local(q,0,20.5)]:
    [local(q,u,first),local(q,0,first),local(q,0,20.5)];
   if(k.v< -13.44&&k.u>1.55)path.unshift(local(q,k.u,Math.min(-14.11,k.v)));
   walking={q,path};look(q.angle);
   message('沿栈桥上船　·　可随时自行走动',2.4);
  }
  return true;
 }
 function step(dt,keys,heading,t){
  for(const ship of ships)if(ship!==ride?.ship)advanceShip(ship,dt);
  if(ride){
   const arrived=crossRiver(ride,dt);
   if(arrived)land(arrived);
   else{
    const stop=calling();
    if(stop&&ride.last!==stop){
     ride.last=stop;audio.depart();message('经停'+stop.label+'　·　可在本站下船',3.1);
    }
    onDeck(ride,p,dt,keys,heading,t);
   }
   return true;
  }
  if(stairs){climb(dt);return true;}
  if(!walking)return false;
  if(keys.walkForward||keys.walkX){walking=null;return false;}
  const {path,q}=walking;
  let left=dt*3.98;
  const x=p.x,z=p.z;
  while(path.length&&left>0){
   const dx=path[0].x-p.x,dz=path[0].z-p.z,l=Math.hypot(dx,dz);
   const span=Math.min(l,left),m=span/(l||1);
   const X=p.x+dx*m,Z=p.z+dz*m;
   if(net.support(X,Z,true)<.19){walking=null;message('请绕过验票处，沿通道登船。');return true;}
   p.x=X;p.z=Z;left-=span;
   if(span===l)path.shift();
  }
  p.vx=p.vz=0;p.speed=Math.hypot(p.x-x,p.z-z)/(dt||1);
  if(p.speed>.01)p.heading+=wrap(Math.atan2(p.x-x,p.z-z)-p.heading)*-Math.expm1(-dt*8);
  if(!path.length)board(q,t);
  return true;
 }
 const pi=Math.PI;
 return {ships,reset,step,use,berth,restaurant,get stairs(){return stairs;},choose,targetFor,calling,stepOff,get ride(){return ride;},get approach(){return walking;}};
}

// Intersect the head-to-eye segment with the ferry in deck coordinates.
// Only adjust the rendered eye. Preserve the orbit radius and pinch state.
export function limitFerryCamera(camera,p,ride,pier){
 const eye=camera.position,y=p.y+1.03;
 if(!ride){
  if(pier?.q.hall&&pier.v>16.7&&pier.v<25){
   const yTop=p.upstairs||p.y>=upperFloor-.12?7.79:p.y+2.32;
   const q=pier.q,delta=(eye.x-p.x)*q.a+(eye.z-p.z)*q.b;
   const z=clamp(pier.v+delta,17.39,24.58);
   eye.x+=q.a*(z-pier.v-delta);eye.z+=q.b*(z-pier.v-delta);
   const dx=eye.x-p.x,dz=eye.z-p.z;
   const along=pier.u+q.hall.offset,du=dx*q.b-dz*q.a;
   const across=z-pier.v;
   // Keep the orbit in the room even beside a solid end wall or office.
   for(let i=1;i<=28;i++){
    const k=i/28,U=along+du*k,V=pier.v+across*k;
    if(Math.abs(U)>39.43||V<21.73&&p.upstairs&&(U>15.95||U< -33.88)){
     eye.x=p.x+dx*(i-1)/28;eye.z=p.z+dz*(i-1)/28;break;
    }
   }
   eye.y=Math.min(eye.y,yTop);camera.lookAt(p.x,y,p.z);return;
  }
  if(!pier||pier.v<10||pier.v>25||eye.y<3.55)return;
  const q=pier.q;
  const v=(eye.x-q.x)*q.a+(eye.z-q.z)*q.b;
  if(Math.max(pier.v,v)<16.72||Math.min(pier.v,v)>24.25)return;
  eye.y=3.55;
  camera.lookAt(p.x,y,p.z);return;
 }
 const {ship,u,v}=ride;
 const dx=eye.x-p.x,dz=eye.z-p.z,dy=eye.y-y;
 const a=Math.sin(ship.heading),b=Math.cos(ship.heading);
 const du=dx*b-dz*a,dv=dx*a+dz*b;
 let scale=1;
 function wall(x0,x1,z0,z1,top){
  let lo=0,hi=scale;
  function slice(x,d,l,h){
   if(Math.abs(d)<1e-7)return x>=l&&x<=h;
   let s=(l-x)/d,t=(h-x)/d;
   lo=Math.max(lo,Math.min(s,t));hi=Math.min(hi,Math.max(s,t));
   return hi>=lo;
  }
  if(slice(u,du,x0,x1)&&slice(v,dv,z0,z1)&&slice(1.03,dy,0,top))scale=lo;
 }
 const half=ship.line.beam*.5;
 wall(-half,half,(ship.line.long?8.564:5.49)-.43,17,2.84);
 wall(-1.38,1.38,-4.8,-2.17,1.96);
 wall(-1.96,1.96,-4.43,-2.84,3.24);
 wall(-.96,.96,-4.56,-2.48,4.48);
 wall(-.19,.19,-2.86,-2.45,7.65);
 if(scale<1){
  eye.set(p.x+dx*scale,y+dy*scale,p.z+dz*scale);
  camera.lookAt(p.x,y,p.z);
 }
}
