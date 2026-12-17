import {roofAt as collegeTop,bridge as collegeBridge,archedWalk,collegeCeiling} from './fudan-plan.js';
import {height as weihaiRoof} from './weihai-plan.js';
import {top as joffreRoof,theatreTop} from './joffre-plan.js';
import {height as baxianRoof,worldRoof,soffit as arcadeLintel} from './baxian-plan.js';
import {mass as museumRoof} from './museum-plan.js';
import {terrace} from './jessfield-green.js';
import {estate,bridge as schoolBridge} from './jessfield-plan.js';
import {huxiRoof} from './huxi-plan.js';
import {waysideHeight} from './wayside-plan.js';
import {portRoof} from './pootung-plan.js';
import {roof as foochowRoof} from './foochow-plan.js';
import {worksTop} from './yangtszepoo-plan.js';
import {churchRoof,councilRoof} from './kiangse-plan.js';
import {wallTop,roof as mercierRoof} from './mercier-plan.js';
import {wenRoof,wenPassage} from './wenmiao-plan.js';
import {buildingTop,gardenTop} from './koukaza-plan.js';
import {northRoof,plank} from './hongkew-plan.js';
import {creekHeight} from './creek-plan.js';
import {broadwayHeight} from './broadway-plan.js';
import {soffit,eastHeight,passageCeiling} from './east-plan.js';
import {hotelRoof} from './bund-hotels.js';
import {departmentHeight} from './arcade-survey.js';
import {worldHeight,sunRing,signedMargin} from './nanking-plan.js';
import {nearClub,turfBed} from './race-plan.js';
import {civicHeight,inGate,civicStep} from './civic-plan.js';
import {RaceState} from '../physics.js';
import {project,headingOf,grid} from './network.js';
import {lungHeight,openHall,across} from './lunghwa-plan.js';
import {townHeight} from './zikawei-plan.js';
import {railwayClearance} from './rail-plan.js';
import {gardenObstacle,stand,bandFloor} from './garden-plan.js';
import {nearMarket,onPond,deckClearance,marketLevel,mounds} from './market-plan.js';
import {profile} from './garden-bridge.js';
import {fergusonRoof,arcadeCeiling} from './ferguson-plan.js';
import {bridgeRail} from './west-gardens.js';
import {westHeight} from './bubbling-plan.js';
import {derricks} from './bund-buildings.js';
export const saloon={id:'period',brand:'1936',full:'老式轿车',length:4.78,width:1.85,top:88.2,grip:72,accel:7.72,massKg:1720};
export const saloonRig={dimensions:{x:1.85,y:1.82,z:4.78},driverEye:[.33,1.39,.056],
 axles:{wheelbase:2.99,rearZ:1.47,frontHalfTrack:.772,rearHalfTrack:.772}};
// The saloon body is authored nose toward +Z and rotated a half turn
// under its vehicle root. Express the tyre offsets in the solver frame.
export function saloonChassis(body){
 const wheels=body.children.filter(o=>o.name==='wheel');
 const steering=wheels.filter(o=>o.position.z>0).map(pivot=>({pivot,offset:-pivot.position.x}));
 return {...saloonRig,wheels,steering,radius:.385,dir:1};
}
function oldMotor(){
 return {load:0,update(speed,load,braking,slide,dt,reverse,neutral){
  this.load+=(load*(neutral?1.6:1)-this.load)*-Math.expm1(-dt*7);
 }};
}
const heights={bank:34,shop:25,villa:16,factory:19,old:13,shikumen:15};
export function periodSpace(net,plots){
 const extent=net.edges.reduce((a,e)=>[Math.min(a[0],e.x,e.X),Math.min(a[1],e.z,e.Z),Math.max(a[2],e.x,e.X),Math.max(a[3],e.z,e.Z)],[0,0,0,0])
  .map((k,i)=>k+(i<2?-125:125));
 function road(x,z){
  // Outside the street index the aircraft only needs an altitude reference.
  // Avoid a scan of every street at flight speed.
  let hit;
  for(const e of net.streets.at(x,z)){
   const q=project(e,x,z);
   if(!hit||q.dist<hit.dist)hit=q;
  }
  if(!hit)return {x,z,y:0,tx:0,tz:-1,grade:0,heading:0,lane:0,d:0};
  const {e,d}=hit;
  const deck=e.canal&&net.deckAt(x,z);
  const bed=deck?{y:deck.y,grade:deck.grade}:e.canal?e.canal.bed(e.chain+d):e.name==='外白渡桥'?profile(e,d):{y:0,grade:0};
  return {e,x:hit.x,z:hit.z,...bed,d,tx:e.u,tz:e.v,heading:Math.atan2(e.u,-e.v),lane:(z-hit.z)*e.u-(x-hit.x)*e.v};
 }
 // Keep a car on the union of the carriageways. Do not steer or snap it to
 // a segment at an intersection. The shared impulse solver handles the wheel slip.
 function resolve(r,prior,hit){
  const radius=r.car.width*.5+.08,offset=Math.max(0,r.car.length*.5-radius);
  for(const k of [0,1,-1]){
   const dx=k*offset*Math.sin(r.heading),dz=-k*offset*Math.cos(r.heading);
   const x=r.x+dx,z=r.z+dz;
   const clearance=net.support(x,z);
   if(clearance>=radius)continue;
   // Outward normal of the actual edge, including the arcs at a fork.
   const nx=net.support(x-.04,z)-net.support(x+.04,z);
   const nz=net.support(x,z-.04)-net.support(x,z+.04);
   const len=Math.hypot(nx,nz);
   if(len<1e-5){r.x=prior.x;r.z=prior.z;r.speed*=.9;break;}
   const amount=(radius-clearance+.002)/len;
   r.x-=amount*nx;r.z-=amount*nz;
   hit(nx/len,nz/len);
  }
  if(net.support(r.x,r.z)<radius-.01){r.x=prior.x;r.z=prior.z;}
  r.road=road(r.x,r.z);r.d=r.road.d;r.lane=r.road.lane;
 }
 const spans=plots.district?.spans||[];
 const lane=plots.creek?.lots.find(q=>q.key==='shenyu');
 function underGate(x,z,r){
  if(!lane||Math.abs(x-lane.x)>74||Math.abs(z-lane.z)>74)return false;
  const dx=x-lane.x,dz=z-lane.z,u=dx*lane.a+dz*lane.b,v=dz*lane.a-dx*lane.b;
  return Math.abs(u)<2.42+r&&v>45.73-r&&v<59+r;
 }
 const station=plots.sicca?.find(o=>o.sicca==='sicca')?.siteCenter;
 const railway=plots.tracks&&railwayClearance(plots.tracks.stops,grid(56));
 function roof(x,z,pad=0,y=0){
  let top=civicStep(x,z)||gardenObstacle(x,z,pad)||worldHeight(x,z,pad);
  const club=nearClub(x,z)&&turfBed(x,z,y);
  if(club?.roof&&(y>=club.ceiling||club.room<Math.max(.02,pad)))top=Math.max(top,club.roof);
  const pier=net.pier?.(x,z);
  if(pier?.office)top=Math.max(top,3.399);
  if(pier?.roof&&y>pier.ceiling)top=Math.max(top,pier.roof);
  if(y>=5.57&&Math.hypot(x-stand[0],z-stand[1])<5.93+pad)top=10.4;
  top=Math.max(top,gardenTop(x,z,pad),wenRoof(x,z,pad,y),wallTop(x,z,pad));
  for(const q of plots.slots.at(x,z)){
   if(q.reserved&&!q.futan&&!q.weihai&&!q.joffre&&!q.baxian&&!q.museum&&!q.jess&&!q.huxi&&!q.wayside&&!q.pootung&&!q.foochow&&!q.kiangse&&!q.works&&!q.mercier&&!q.wen&&!q.hongkew&&!q.ferguson&&!q.koukaza&&!q.westEnd&&!q.nantao&&!q.stream&&!q.east&&!q.merchant&&!q.civic&&!q.wharf&&!q.market&&!q.sicca&&!q.lung)continue;
   const u=(x-q.x)*q.a+(z-q.z)*q.b,v=(z-q.z)*q.a-(x-q.x)*q.b,side=Math.abs(u);
   if(q.bundHotel){
    top=Math.max(top,hotelRoof(q,u,v,pad)-.085);continue;
   }
   if(side>=q.w/2+pad||Math.abs(v)>=q.d/2+pad)continue;
   if(q.futan){top=Math.max(top,collegeTop(q,u,v,pad,y));continue;}
   if(q.weihai){top=Math.max(top,weihaiRoof(q,u,v,pad));continue;}
   if(q.joffre){top=Math.max(top,joffreRoof(q,u,v,pad));continue;}
   if(q.id==='guotai'){top=Math.max(top,theatreTop(q,u,v,pad));continue;}
   if(q.id==='greatworld'){top=Math.max(top,worldRoof(u,v,pad));continue;}
   if(q.baxian){top=Math.max(top,baxianRoof(q,u,v,pad,y));continue;}
   if(q.museum){top=Math.max(top,museumRoof(q,u,v,pad));continue;}
   if(q.jess){top=Math.max(top,estate(q,u,v,pad,y));continue;}
   if(q.huxi){top=Math.max(top,huxiRoof(q,u,v));continue;}
   if(q.wayside){top=Math.max(top,waysideHeight(q,u,v));continue;}
   if(q.pootung){top=Math.max(top,portRoof(q,u,v));continue;}
   if(q.foochow){top=Math.max(top,foochowRoof(q,u,v,pad));continue;}
   if(q.kiangse){top=Math.max(top,churchRoof(q,u,v,pad,y));continue;}
   if(q.id==='municipal'){top=Math.max(top,councilRoof(q,u,v,pad,y));continue;}
   if(q.works){top=Math.max(top,worksTop(q,u,v,pad));continue;}
   if(q.mercier){
    if(signedMargin(q.polygon,u,v)<pad)top=Math.max(top,mercierRoof(q,u,v));
    continue;
   }
   if(q.wen){top=Math.max(top,q.h);continue;}
   if(q.koukaza){top=Math.max(top,buildingTop(q,u,v,pad));continue;}
   if(q.ferguson){top=Math.max(top,fergusonRoof(q,u,v,pad,y));continue;}
   if(q.westEnd){
    top=Math.max(top,westHeight(q,u,v,pad,y));continue;
   }
   if(q.nantao){
    let level=q.h;
    if(q.key==='tung'){
     level=v>23-pad?(side<.42+pad?24.98:side<5+pad?16.91:13.28):side<5+pad?14.58:10.69;
    }else if(q.key==='guild'){
     level=u< -14+pad?8.85:v< -9.5+pad||v>17-pad?14.6:u< -5+pad||u>20-pad?7.55:0;
    }else if(q.key==='watch')level=side<3.4+pad&&Math.abs(v)<3.4+pad?35.2:5.28;
    else if(q.key==='shed')level=7.16-2.31*side/(q.w*.5);
    top=Math.max(top,level);continue;
   }
   if(q.hongkew){top=Math.max(top,northRoof(q,u,v,pad));continue;}
   if(q.stream){top=Math.max(top,creekHeight(q,u,v,pad,y));continue;}
   if(q.id==='broadway'){top=Math.max(top,broadwayHeight(u,v,pad)-.085);continue;}
   if(q.east){top=Math.max(top,eastHeight(q,u,v,pad,y));continue;}
   if(q.merchant){top=Math.max(top,q.h-.085);continue;}
   if(q.ring&&q.polygon){
    top=Math.max(top,departmentHeight(q,u,v,pad)-.085);continue;
   }
   if(q.id==='daxin'){
    if(signedMargin(sunRing,u,v)>pad)continue;
    const roof=side<13.8+pad&&v< -21.39+pad||Math.hypot(side-7.61,v+12.34)<4.37+pad;
    const pavilion=Math.hypot(u+13,v-17)<4.575+pad||Math.hypot(u-18,v-20)<5.736+pad;
    const arbor=side<11.16+pad&&Math.abs(v-10.87)<3.21+pad;
    const shaft=(Math.abs(v-33.528)<.61+pad||Math.abs(side-28.956)<.61+pad);
    top=Math.max(top,(shaft||pavilion?q.h:roof?42.27:arbor?42.12:38.71)-.085);
    continue;
   }
   if(q.lung){top=Math.max(top,lungHeight(q,u,v,y,pad));continue;}
   if(q.sicca){top=Math.max(top,townHeight(q,u,v,y,pad));continue;}
   if(q.civic){top=Math.max(top,civicHeight(q,u,v,y,pad));continue;}
   if(q.market&&q.type==='arch'&&y<4.2&&Math.min(Math.abs(side-q.w*.2),Math.abs(side-q.w*.426))>.29+pad)continue;
   if(q.alley&&side<q.alley-pad&&y<3.8)continue;
   if(q.id==='piling'){
    // Air above the open yard is clear between the two tapering frames.
    top=Math.max(top,v>q.d*.399-pad?7.31:2.54);
    for(const [dx,dz] of derricks){
     const r=Math.max(1.58,4.32-y*.099);
     if(Math.abs(u-dx*q.w/38)<r*q.w/38+pad&&Math.abs(v-dz*q.d/68)<r*q.d/68+pad)top=27.16;
    }
    continue;
   }
   top=Math.max(top,q.h||heights[q.type]||39);
  }
  if(nearMarket(x,z)&&z<-385)for(const [a,b,w,d,h] of mounds){
   if(Math.abs(a-x)<w*.83+pad&&Math.abs(b-z)<d*.83+pad)top=Math.max(top,h);
  }
  if(station&&Math.abs(x-station.x)<102&&Math.abs(z-station.z)<102){
   const u=Math.abs((x-station.x)*station.a+(z-station.z)*station.b),v=(z-station.z)*station.a-(x-station.x)*station.b;
   if(u<90+pad&&Math.abs(v+22.22)<2.74+pad)top=Math.max(top,.65);
   // The bridge from the shelter to the waiting room and the top
   // stair must still overlap after the walking footprint contracts.
   if(u<11.5+pad&&Math.abs(v+12.25)<7.93+pad)top=Math.max(top,.65);
   if(Math.abs(v+13)<2+pad&&u>=11.5+Math.min(0,pad)&&u<13.38)
    top=Math.max(top,.65-.153*Math.max(0,Math.min(3,Math.floor((u-11.5)/.46))));
   if(y>4.5&&Math.abs(v+21.3)<3.4+pad&&u<16.3+pad)top=Math.max(top,5.76-Math.abs(v+21.3)*.29);
  }
  return railway?Math.max(top,railway(x,z,pad,y)):top;
 }
 function at(x,z,heading,y,r,h,moving){
  // A footprint hanging over an edge cannot land until fully supported.
  const small=r<.75,reach=small?.22:r*.81;
  const level=roof(x,z,0,y),max=roof(x,z,reach,y);
  const water=net.wet(x,z)&&net.support(x,z,true)<0;
  const deck=net.deckAt?.(x,z);
  let floor=level||deck?.y||bandFloor(x,z)||(water?-Infinity:0),ceiling=Infinity,edge=-Infinity;
  let blocked=moving&&max>y+.32;
  if(y<1&&bridgeRail(x,z,reach)){edge=.976;if(moving)blocked=true;}
  if(y<arcadeLintel&&net.baxian){
   ceiling=Math.min(ceiling,net.baxian.ceiling(x,z,reach)-h);
   if(moving&&y>ceiling)blocked=true;
  }
  if(y<3.65){
   ceiling=Math.min(ceiling,arcadeCeiling(x,z,reach)-h,wenPassage(x,z,reach)-h);
   if(moving&&y>ceiling)blocked=true;
  }
  const woodDeck=plank(x,z);
  if(woodDeck!==null){
   floor=woodDeck;
   if(Math.abs(x+1747)+reach>2.21){edge=woodDeck+1.05;if(moving&&y<edge)blocked=true;}
  }
  if(y<soffit){
   ceiling=Math.min(ceiling,passageCeiling(x,z,reach)-h-.05);
   if(moving&&y>ceiling)blocked=true;
  }
  if(railway){
   ceiling=Math.min(ceiling,railway(x,z,reach,y,true)-h);
   if(moving&&y>ceiling)blocked=true;
  }
  if(!level)floor=terrace(x,z)??floor;
  if(net.jess&&x> -7970&&x< -7550&&z> -251&&z<306&&y<6){
   const q=net.jess.byKey.get('scholar'),u=(x-q.x)*q.a+(z-q.z)*q.b,v=(z-q.z)*q.a-(x-q.x)*q.b;
   if(Math.abs(u)<2.674+reach&&Math.abs(v)>q.d*.5-12.54-reach&&Math.abs(v)<q.d*.5+reach){
    ceiling=Math.min(ceiling,4.22-h);
    if(moving&&y>ceiling)blocked=true;
   }
   if(terrace(x,z)!=null){ceiling=Math.min(ceiling,5.93-h);if(moving&&y>ceiling)blocked=true;}
  }
  if(y<3.08){
   ceiling=Math.min(ceiling,collegeCeiling(x,z,reach)-h);
   if(moving&&y>ceiling)blocked=true;
  }
  const arch=archedWalk(x,z);
  if(arch){
   floor=Math.max(floor,arch.y);
   if(arch.room<reach){edge=arch.y+.84;if(moving&&y<edge)blocked=true;}
  }
  const narrow=collegeBridge(x,z);
  if(narrow!==null&&narrow<reach){edge=1.03;if(moving&&y<edge)blocked=true;}
  const span=schoolBridge(x,z);
  if(span){floor=span.y;if(span.room<reach){edge=span.y+1.06;if(moving)blocked=true;}}
  const field=turfBed(x,z,y);
  if(field&&!level){
   floor=field.floor;ceiling=Math.min(ceiling,field.ceiling-h);
   if(field.room<reach)edge=floor+.47;
   if(moving&&y>ceiling)blocked=true;
  }
  const bed=net.lung?.surface(x,z);
  if(bed&&!level){
   floor=bed.floor;
   if(bed.room<reach)edge=floor+.47;
   for(const q of plots.slots.at(x,z)){
    if(!openHall(q.lung)||y>=q.h*.55)continue;
    const {u,v}=across(q,x,z);
    if(Math.abs(u)<q.w/2+reach&&Math.abs(v)<q.d/2+reach)ceiling=Math.min(ceiling,q.h*.55-h);
   }
   if(moving&&y>ceiling)blocked=true;
  }
  if(y<4.9&&net.kiangse){
   ceiling=Math.min(ceiling,net.kiangse.ceiling(x,z,reach)-h);
   if(moving&&y>ceiling)blocked=true;
  }
  if(y<4.05&&underGate(x,z,reach)){
   ceiling=Math.min(ceiling,4.05-h);
   if(moving&&y>ceiling)blocked=true;
  }
  if(y<5.6&&inGate(x,z,reach)){
   ceiling=5.6-h;
   if(moving&&y>ceiling)blocked=true;
  }
  const dock=net.pier?.(x,z);
  if(dock&&!level){
   if(dock.clearance>=0){
    floor=dock.floor;
    if(dock.clearance<reach)edge=floor+.44;
   }
   if(dock.roof&&y<=dock.ceiling){
    ceiling=Math.min(ceiling,dock.ceiling-h);
    if(moving&&y>ceiling)blocked=true;
   }
  }
  if(nearMarket(x,z)){
   if(!level&&!water)floor=Math.max(floor,marketLevel(x,z));
   if(onPond(x,z)&&!level&&!water&&deckClearance(x,z)<reach)edge=floor+.46;
   for(const q of plots.slots.at(x,z))if(q.market&&q.type==='arch'&&y<4.2&&Math.abs(x-q.x)<q.w/2+reach&&Math.abs(z-q.z)<q.d/2+reach){
    ceiling=Math.min(ceiling,4.2-h);
    if(moving&&y>ceiling)blocked=true;
   }
  }
  if(y<5.57&&Math.hypot(x-stand[0],z-stand[1])<5.93+reach){
   ceiling=5.43-h;
   if(moving&&y>ceiling)blocked=true;
  }
  if(deck&&Number.isFinite(deck.roof)){
   const low=deck.roof-(deck.rib?.36:1.41);
   if(y<low){
    ceiling=low-h;
    if(moving&&(y>ceiling||Math.abs(deck.side-(deck.rib||5.88))<reach+.27))blocked=true;
   }else if(y<deck.roof+.32&&moving)blocked=true;
   else edge=deck.roof+.37;
  }
  if(max>level)edge=max;
  if(level>0&&roof(x,z,-reach,y)<level)edge=level+.42;
  for(const bridge of spans){
   const distance=project(bridge,x,z).dist;
   if(distance>bridge.width/2+reach)continue;
   if(y<bridge.base){
    ceiling=Math.min(ceiling,bridge.base-h-.09);
    if(moving&&y>ceiling)blocked=true;
   }else{
    if(moving&&y<bridge.top)blocked=true;
    floor=Math.max(floor,bridge.top);
    if(distance+reach>bridge.width/2)edge=bridge.top+.425;
   }
  }
  return {floor,ceiling,ready:true,blocked,edge,sx:deck?.sx,sz:deck?.sz,kind:net.support(x,z)>=0?'asphalt':'paving'};
 }
 // At Mach 2 a step can span an entire gallery. Test the interior of
 // that segment too. The flight solver has already checked its endpoint.
 function crossesWall(x,z,X,Z,y,r,h){
  const n=Math.ceil(Math.hypot(X-x,Z-z)/.75);
  for(let i=1;i<n;i++){
   const a=x+(X-x)*i/n,b=z+(Z-z)*i/n;
   if(y<arcadeLintel&&y+h>arcadeLintel&&net.baxian?.ceiling(a,b,r)===arcadeLintel)return true;
   if(y<3.65&&y+h>arcadeCeiling(a,b,r))return true;
   if(y+h>3.14&&y<soffit&&y+h>passageCeiling(a,b,Math.max(.4,r))-.05)return true;
   if(y<4.05&&y+h>4.05&&underGate(a,b,r))return true;
   if(railway&&railway(a,b,r,y,true)<y+h)return true;
   if(roof(a,b,r,y)>y+.32||y<5.6&&y+h>5.6&&inGate(a,b,r))return true;
   const dock=net.pier?.(a,b);
   if(dock?.roof&&y<dock.roof&&y+h>dock.ceiling)return true;
   if(y+h>5.43&&y<10.4&&Math.hypot(a-stand[0],b-stand[1])<5.93+r)return true;
   const deck=net.deckAt?.(a,b);
   if(deck&&Number.isFinite(deck.roof)&&y<deck.roof+.32&&(y+h>deck.roof-(deck.rib?.36:1.41)||Math.abs(deck.side-(deck.rib||5.88))<r+.27))return true;
   if(spans.some(span=>y+h>span.base-.09&&y<span.top&&project(span,a,b).dist<span.width/2+r))return true;
  }
  return false;
 }
 function clip(camera,center,focus,minimum=1.4,walking=false){
  // The floating hall is hollow below the roof. The on-board orbit
  // limiter handles its decks without the solid rooftop landing volume.
  const pier=net.pier?.(center.x,center.z);
  if(pier?.q.hall&&pier.v>=16.7&&pier.v<=25&&center.y<8.26)return;
  const dx=camera.position.x-center.x,dz=camera.position.z-center.z,dy=camera.position.y-center.y;
  const length=Math.hypot(dx,dy,dz);
  for(let d=.15;d<length;d+=.265){
   const x=center.x+dx*d/length,z=center.z+dz*d/length,y=center.y+dy*d/length;
   const deck=net.deckAt?.(x,z);
   if(roof(x,z,.145,y)<=y&&!(deck&&y<deck.y+.1)&&!spans.some(q=>y>q.base-.12&&y<q.top+.085&&project(q,x,z).dist<q.width/2+.17))continue;
   const available=Math.max(.075,d-.26);
   camera.position.lerp(center,1-available/length);
   if(walking&&available<minimum&&(net.lung?.surface(center.x,center.z)||nearClub(center.x,center.z))){
    // Beside a column, move toward the walker's eyes without aiming
    // the lens down at their feet. Preserve the requested orbit angle.
    const t=1-available/minimum;
    camera.position.y+=(center.y+.635-camera.position.y)*t*t*(3-2*t);
    return;
   }
   if(available<minimum){
    // A wall just behind the subject must not push the lens inside it.
    // Lift the shortened boom and keep looking at the subject.
    camera.position.y=center.y+Math.sqrt(Math.max(0,minimum**2-
      (center.x-camera.position.x)**2-(center.z-camera.position.z)**2));
    camera.lookAt(center.x,center.y,center.z);
   }else camera.lookAt(focus.x,focus.y,focus.z);
   break;
  }
 }
 // Feed the same foot placement and stair controller as the modern map.
 // Sample the level under the boots, never a roof through a covered passage.
 function sample(x,z,y,rise=.32,down=.325){
  if(x<extent[0]||x>extent[2]||z<extent[1]||z>extent[3])return null;
  const h=at(x,z,0,y,.4,1.90,true);
  if(h.blocked||h.floor>y+rise||h.floor<y-down||h.edge>h.floor+.32||h.ceiling<h.floor)return null;
  const dock=net.pier?.(x,z);
  if(dock&&h.floor<1&&dock.v> -5&&dock.clearance<.2)return null;
  if(nearMarket(x,z)&&h.floor<1&&net.support(x,z,true)<.19)return null;
  return {y:h.floor,sx:h.sx,sz:h.sz,surface:h.kind};
 }
 const walkSurfaces={sample,sole:(x,z,ref)=>sample(x,z,ref,.3,.38)?.y??ref};
 return {extent,walkSurfaces,waterAt:net.wet,surfaces:{at,crossesWall},clip,course:{id:'1936',length:Infinity,pavementStart:-Infinity,outsideEvent:true,
  project:road,projectAir:road,roadEdges:()=>[-1,1],resolve}};
}

// A map pin is offset into a driving lane. A wider vehicle may fit the
// same road even if it cannot fit at that exact lateral offset. Never
// jump across a kerb, change streets, or move an already fitting car.
export function fitVehicle(net,point,car){
 const {x,z}=point,r=car.width/2+.082;
 if(car.armor||net.support(x,z)>=r)return {x,z};
 if(net.support(x,z)<0)return null;
 const hit=net.nearest(x,z);
 if(!hit||hit.e.w/2<r||hit.dist<.001)return null;
 const k=Math.max(0,hit.dist-hit.e.w/2+r)/hit.dist;
 const a=x+(hit.x-x)*k,b=z+(hit.z-z)*k;
 if(net.support(a,b)<r-.001||net.wet(a,b)&&!hit.e.bridge)return null;
 return {x:a,z:b};
}

// A wearable can be put on at a walking pin or beside the parked
// vehicle. Use the actual storey, including elevated terraces and piers.
// An occupied / unsupported point must not spawn the player on the roof.
export function walkingLaunch(space,point){
 const {x,z,heading,y=0}=point;
 const ground=space.walkSurfaces.sample(x,z,y,.55,.55);
 return ground?{x,z,heading,alt:ground.y}:null;
}

export function createTravel(space,car,rig,spawn){
 const course={...space.course,at:()=>space.course.project(spawn.x,spawn.z),cornerSpeed(){
  // Match the modern local street's 10 m turn sample across graph edges.
  const {e,d}=r.road;
  let curvature=0;
  if(e){
   const sign=Math.cos(r.heading-r.road.heading)>=0?1:-1;
   if((sign>0?e.len-d:d)<5){
    let best=-1;
    for(const arm of (sign>0?e.b:e.a)?.arms||[]){
     if(arm.e!==e)best=Math.max(best,sign*arm.sign*(e.u*arm.e.u+e.v*arm.e.v));
    }
    curvature=Math.acos(Math.min(1,best))/10;
   }
  }
  return Math.sqrt(16/Math.max(.0009,curvature));
 }};
 const race=new RaceState(course,[car],[rig.axles],course,course,car===saloon?oldMotor:undefined);
 race.flightSpace={...space,ceiling:car.armor?1400:650};
 const r=race.player;
 Object.assign(r,{x:spawn.x,z:spawn.z,heading:headingOf(spawn.heading),lane:r.road.lane,d:r.road.d});
 if(r.flight){
  r.flight.y=r.flight.floor=spawn.alt||r.road.y;
 }
 return race;
}

export function advanceTravel(race,p,dt,keys,traffic,auto=false){
 const r=race.player;
 race.step(dt,keys,auto);
 if(!r.flight&&traffic?.length)race.streetContacts(traffic,null,dt,false);
 p.x=r.x;p.z=r.z;p.heading=headingOf(r.heading);
 p.alt=r.flight?.y??0;p.steer=-race.steer;p.speed=r.speed;
}
