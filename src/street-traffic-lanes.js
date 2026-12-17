import {laneBoundary} from './motor-lanes.js';
import {crossingSetback} from './street-crosswalks.js';
import {boxRoute} from './box-route.js';

// Lane offsets are measured from the surveyed road axis. Vehicle dimensions
// and wheelbase are in metres and model fronts face local -Z.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const turnAngle=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

export function streetLane(road,s,sign,car,laneIndex=0) {
  if (!road || s<0 || s>road.length || road.id==='shanghai-circuit') return null;
  const name=road.name?.(s) ?? '', bike=car.kind==='bicycle';
  if (/跑道|滑行道|赛车场|观景台|步行街|停车库/.test(name)) return null;
  const express=/高速|高架|立交|匝道|隧道|快速路/.test(name) || !!road.elevatedRun?.(s);
  if (bike && (express || road.inUnderpass?.(s) || boxRoute(road))) return null;
  if (!bike && /北苏州路/.test(name)) return null;
  const cross=road.carriageway?.(s);
  const oneWay=road.data?.navigationOneway;
  const lanes=sign>0 ? cross?.forward : cross?.opposing;
  if (lanes===0 || (sign<0 && oneWay)) return null;
  const [left,right]=road.roadEdges(s),width=right-left;
  const all=(cross?.forward??1)+(cross?.opposing??(oneWay?0:1));
  const laneWidth=(width-(cross?.leftMargin??0)-(cross?.rightMargin??0))/Math.max(1,all);
  const inset=car.width/2+(bike ? .27 : .15);
  if(bike&&cross?.cycle&&sign>0)return cross.cycle;
  if(bike)return width<2.4?null:{offset:sign>0?right-inset:left+inset,left,right,express};
  // The Bund narrows at the Yan'an Road split. Check both bumpers and
  // the mirror envelope before selecting an outside lane, also for sedans.
  const bundCar=car.kind==='passenger' && road.id==='bund-lujiazui' &&
    road.bundSurvey && s<=road.bundSurvey.range[1];
  const vehicleWidth=bundCar ? (car.widthWithMirrors??car.width) : car.width;
  let bodyLeft=left, bodyRight=right;
  if(car.length>6 || bundCar){
    // The remaining asphalt at the fork includes the northbound branch.
    // It is not usable width for the southbound stream.
    if(bundCar && sign>0)bodyLeft=Math.max(bodyLeft,road.parallelSection(s)?.right??left);
    for(const direction of [-1,1]){
      const station=clamp(s+direction*car.length*.5,0,road.length);
      const [l,r]=road.roadEdges(station);
      const divider=bundCar && sign>0 ? road.parallelSection(station)?.right : null;
      bodyLeft=Math.max(bodyLeft,l,divider??l);bodyRight=Math.min(bodyRight,r);
    }
  }
  const sweep=car.length**2*Math.abs(road.curve?.(s)??0)/8;
  const clearance=vehicleWidth/2+Math.max(.1,sweep);
  const fits=offset=>offset>=bodyLeft+clearance && offset<=bodyRight-clearance;
  // The steering controller clamps using the physical body width.
  const mirror=(vehicleWidth-car.width)/2;
  const fitLane=offset=>({offset,left:bodyLeft+mirror,right:bodyRight-mirror,express});
  const requiredWidth=vehicleWidth+.2;
  const taper=cross && laneWidth<requiredWidth ? road.lanePattern?.(s,cross) : null;
  let bounds;
  if(taper && (taper.fraction<1 || cross.laneWidths)){
    const median=road.paintedMedian?.(s);
    bounds=[];
    for(let i=0;i<all;i++)bounds.push([laneBoundary(cross,i,taper,median,true),laneBoundary(cross,i+1,taper,median)]);
  }
  // The outer marked centre can belong to a turn pocket only part-way
  // through its taper. Use the next complete lane if this body cannot fit.
  for(let i=0;i<(lanes??1);i++){
    const index=(Math.min(laneIndex,(lanes??1)-1)+i)%(lanes??1);
    const offset=road.trafficLane?.(s,sign<0,index) ?? left+width*(oneWay ? .5 : sign>0 ? .75 : .25);
    if(!fits(offset))continue;
    if(laneWidth>=requiredWidth || bounds?.some(([l,r])=>offset>=l && offset<=r && r-l>=requiredWidth))return fitLane(offset);
  }
  // Some surveyed count changes omit a taper: all four painted centres
  // converge even though two usable lanes continue on the same one-way deck.
  if((lanes??0)>1 && cross.forward*cross.opposing===0 && laneWidth<requiredWidth){
    const ahead=clamp(s+sign*Math.max(28,2*car.length),0,road.length);
    const next=road.carriageway(ahead),remaining=sign>0?next?.forward:next?.opposing;
    if(remaining>0 && remaining<lanes){
      const slot=Math.min(remaining-1,Math.floor(Math.min(laneIndex,lanes-1)*remaining/lanes));
      const nextOffset=road.trafficLane(ahead,sign<0,slot);
      const [l,r]=road.roadEdges(ahead);
      const offset=left+(right-left)*(nextOffset-l)/(r-l);
      if(Number.isFinite(nextOffset) && fits(offset))return fitLane(offset);
    }
  }
  return null;
}

// Opening an outer turn pocket changes every lane's ordinal index. Match
// the continuous through lane across that boundary before steering the body.
export function streetThroughLane(road,s,sign,car,laneIndex,currentOffset) {
  const lane=streetLane(road,s,sign,car,laneIndex);
  if(!lane)return null;
  const selected={...lane,laneIndex};
  if(Math.abs(lane.offset-currentOffset)<1.4)return selected;
  const cross=road.carriageway?.(s),count=sign>0?cross?.forward:cross?.opposing;
  for(let i=0;i<(count??1);i++){
    if(i===laneIndex)continue;
    const next=streetLane(road,s,sign,car,i);
    if(next && Math.abs(next.offset-currentOffset)<.85)return {...next,laneIndex:i};
  }
  return selected;
}

// When two bodies will need the same space, the one already in front has
// priority. A near-tie goes to the player or the lower persistent traffic slot.
export function mergeTrafficDistance(a,b,road) {
  const lead=(b.d-a.d)*a.sign;
  if(!Number.isFinite(lead) || lead<-.3 || lead>46 || Math.abs(lead)<=.3 && (b.slot??-1)>a.slot)return Infinity;
  if(Math.abs((b.flight?.y??b.road.y)-a.road.y)>2 || Math.cos(b.heading-a.heading)<.65)return Infinity;
  const reach=Math.max(12,Math.min(40,a.speed*1.7+8));
  if(lead>(a.car.length+b.car.length)/2+reach)return Infinity;
  const lateral=(a.car.width+b.car.width)/2+.52;
  for(const look of [0,reach*.5,reach]){
    const at=clamp(a.d+a.sign*Math.max(lead,0)+a.sign*look,0,road.length);
    const own=streetThroughLane(road,at,a.sign,a.car,a.laneIndex,a.lane);
    if(!own)continue;
    const neighbor=b.streetRoad?streetThroughLane(road,at,b.sign,b.car,b.laneIndex,b.lane):null;
    const offset=neighbor?.offset??b.lane;
    if(Math.abs(own.offset-offset)<lateral)return Math.max(0,lead-(a.car.length+b.car.length)/2-1.5);
  }
  return Infinity;
}

export function streetPose(road,s,sign,car,offset) {
  const cycle=car.kind==='bicycle'&&sign>0&&road.carriageway?.(s)?.cycle;
  const axle=d=>{
    const track=cycle&&road.carriageway(d)?.cycle;
    const p=road.at(d,track?offset+track.offset-cycle.offset:offset);
    if(track)p.y=track.height;
    return p;
  };
  const a=axle(s-sign*car.wheelbase/2),b=axle(s+sign*car.wheelbase/2);
  const p=road.at(s,offset),span=Math.hypot(b.x-a.x,b.z-a.z);
  if(cycle)p.y=cycle.height;
  return {...p,heading:span>.05?Math.atan2(b.x-a.x,a.z-b.z):p.heading+(sign<0?Math.PI:0),
    pitch:Math.atan2(b.y-a.y,Math.max(.05,span)),d:s,lane:offset};
}

export {redLightDistance} from './traffic-signal-stops.js';

export function overlapsTraffic(a,b) {
  const dx=b.x-a.x,dz=b.z-a.z;
  if(Math.abs((a.flight?.y??a.road.y)-b.road.y)>1.6 ||
    Math.hypot(dx,dz)>(Math.hypot(a.car.length,a.car.width)+Math.hypot(b.car.length,b.car.width))/2)return false;
  const half=(obj,h)=>(Math.abs(Math.cos(h-obj.heading))*obj.car.length+Math.abs(Math.sin(h-obj.heading))*obj.car.width)/2;
  for(const h of [a.heading,b.heading,a.heading+Math.PI/2,b.heading+Math.PI/2])
    if(Math.abs(dx*Math.sin(h)-dz*Math.cos(h))>=half(a,h)+half(b,h)-.085)return false;
  return true;
}

// A graph junction is generally at the axis of the crossing street. If we
// cannot turn there, stop with the entire body outside its running surface.
export function terminalSetback(network,road,sign,car,laneIndex=0) {
  const end=sign>0?road.length:0, lane=streetLane(road,end,sign,car,laneIndex);
  const bumper=crossingSetback(road,sign,car.length,car.length*.52);
  if(!lane)return bumper;
  const endpoint=road.at(end,lane.offset),crossings=[];
  for(const node of network.exitsAt(road.id,end,2.5))for(const exit of node.exits){
    const cross=network.road(exit.road);
    if(!cross || cross.id===road.id || !cross.project)continue;
    const q=cross.at(exit.s);
    if(Math.abs(q.y-endpoint.y)<1.8 && Math.abs(Math.sin(q.heading-endpoint.heading))>.25)
      crossings.push({road:cross,s:exit.s});
  }
  if(!crossings.length)return bumper;
  const limit=Math.min(road.length,56);
  for(let back=bumper;back<limit;back+=.5){
    const s=end-sign*back,p=streetPose(road,s,sign,car,streetLane(road,s,sign,car,laneIndex)?.offset??lane.offset);
    const clear=crossings.every(c=>{
      const hit=c.road.project(p.x,p.z,c.s),[left,right]=c.road.roadEdges(hit.d);
      const angle=hit.heading-p.heading;
      const extent=(Math.abs(Math.sin(angle))*car.length+Math.abs(Math.cos(angle))*car.width)/2+.65;
      return hit.lane+extent<left || hit.lane-extent>right;
    });
    if(clear)return back;
  }
  return limit;
}

// A model may finish loading after a fast player has reached its proposed
// spawn. Check space for perception and braking again on the installation frame.
export function canMaterializeTraffic(a,b,sharedRoad) {
  const speed=Math.abs(b.speed??0);
  if(speed<1 || Math.abs((b.flight?.y??b.road?.y??0)-a.road.y)>2)return true;
  const heading=b.heading+(b.speed<0?Math.PI:0),sin=Math.sin(heading),cos=Math.cos(heading);
  const dx=a.x-b.x,dz=a.z-b.z,bend=a.heading-heading;
  const halfWidth=(b.car.width+Math.abs(Math.cos(bend))*a.car.width+Math.abs(Math.sin(bend))*a.car.length)/2+.55;
  const halfLength=(b.car.length+Math.abs(Math.cos(bend))*a.car.length+Math.abs(Math.sin(bend))*a.car.width)/2;
  const closing=Math.max(0,speed-(a.speed??0)*Math.cos(bend));
  const needed=closing*.9+closing*closing/14+halfLength+2;
  const along=dx*sin-dz*cos;
  if(along>0 && along<needed && Math.abs(dx*cos+dz*sin)<halfWidth)return false;
  if(!sharedRoad || !Number.isFinite(b.d) || !Number.isFinite(b.lane))return true;
  const axis=sharedRoad.at(b.d),direction=Math.sign(Math.cos(heading-axis.heading));
  const stationGap=(a.d-b.d)*direction;
  const laneReach=(b.car.width+a.car.width)/2+.55;
  return !(stationGap>0 && stationGap<needed && Math.abs(a.lane-b.lane)<laneReach);
}

// Only cross a road-piece boundary along a connected, aligned continuation.
// These lane centres must meet at deck height, with room for the same body.
export function nextTrafficRoad(network,road,sign,car) {
  const end=sign>0?road.length:0, old=streetLane(road,end,sign,car);
  if (!old) return null;
  const p=road.at(end,old.offset);
  let best=null, cost=Infinity;
  for(const node of network.exitsAt(road.id,end,2.5)){
    for(const exit of node.exits){
      const next=network.road(exit.road);
      if(!next || next.id===road.id)continue;
      for(const nextSign of [1,-1]){
        if((nextSign>0?next.length-exit.s:exit.s)<Math.max(9,car.length))continue;
        const lane=streetLane(next,exit.s,nextSign,car);
        if(!lane)continue;
        const q=next.at(exit.s,lane.offset);
        const bend=Math.abs(turnAngle(p.heading+(sign<0?Math.PI:0),q.heading+(nextSign<0?Math.PI:0)));
        const gap=Math.hypot(p.x-q.x,p.z-q.z);
        if(bend>.42 || gap>2.0 || Math.abs(p.y-q.y)>.45)continue;
        const score=gap+4*bend;
        if(score>=cost)continue;
        // The local planner also owns OSM prohibited turns at segment ends.
        try{
          const route=network.path({road:road.id,s:end-sign*2},{road:next.id,s:exit.s+nextSign*3});
          if(!route.legs?.length || route.length>14) continue;
        }catch{continue;}
        best={road:next,sign:nextSign,s:exit.s};cost=score;
      }
    }
  }
  return best;
}
