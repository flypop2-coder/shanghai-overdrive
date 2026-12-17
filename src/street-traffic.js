import {nearCruiseJunction} from './changzhi-junctions.js';
import {nearSouthJunction} from './lujiazui-south-junctions.js';
import {nearBankJunction} from './fucheng-junctions.js';
import {crossingRoom} from './street-crosswalks.js';
import {boxRoute} from './box-route.js';
import {onGardenCrossing} from './jinmao-junction.js';
import {followContactPath} from './vehicle-contact.js';
import {passengerVehicles,createPassengerVehicle} from './street-passenger-models.js';
import {createStreetCyclist} from './street-cyclist.js';
import {streetLane,streetThroughLane,streetPose,turnAngle,redLightDistance,overlapsTraffic,nextTrafficRoad,terminalSetback,canMaterializeTraffic,mergeTrafficDistance} from './street-traffic-lanes.js';

const cycle={id:'road-bicycle',kind:'bicycle',label:'公路骑手',width:.62,length:1.77,wheelbase:1.03};
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
// Slots are ordered so every density has both directions and the three imported models.
const cyclistSlots=new Set([3,8,21,32,43]);
const kinds=Array.from({length:54},(_,i)=>cyclistSlots.has(i) ? 'bicycle' : 'passenger');
const brandIndex=kinds.map((_,i)=>kinds.slice(0,i).filter(kind=>kind==='passenger').length);
export const trafficProfiles={
  normal:{desktop:12,mobile:8,pace:1,headway:1.35,spawn:3},
  peak:{desktop:32,mobile:21,pace:.84,headway:1.15,spawn:5},
  jam:{desktop:54,mobile:34,pace:.63,headway:.95,spawn:7},
};
const cruise={bicycle:5.9,passenger:13.4};

export function createStreetTraffic({parent,network,compact,changed}){
  const moving=[],pending=new Map(),rounds=kinds.map(()=>0),tried=kinds.map(()=>false);
  const retry=new Map();
  let clock=0,nextSpawn=0,closed=false,serial=0,profile=trafficProfiles.normal;
  function release(a){
    a.rig.root.removeFromParent();a.rig.dispose();
  }
  function remove(i){release(moving[i]);moving.splice(i,1);changed(moving);}
  function reset(){
    pending.clear();retry.clear();tried.fill(false);rounds.fill(0);
    for(const a of moving)release(a);
    moving.length=0;changed(moving);nextSpawn=0;
  }
  function install(a,rig){
    a.rig=rig;rig.root.name=a.car.label;
    rig.root.userData.trafficKind=a.car.kind;
    rig.root.position.set(a.x,a.road.y,a.z);
    rig.root.rotation.set(a.road.pitch,-a.heading,0,'YXZ');
    parent.add(rig.root);moving.push(a);changed(moving);
  }
  function free(a,others,margin){
    for(const b of others){
      if(a===b || Math.abs((b.flight?.y??b.road.y)-a.road.y)>1.8)continue;
      const dx=b.x-a.x,dz=b.z-a.z;
      const reach=(a.car.length+b.car.length)*.5+margin;
      if(dx*dx+dz*dz>reach*reach)continue;
      if(overlapsTraffic({...a,car:{...a.car,length:a.car.length+2*margin,width:a.car.width+.25}},b))return false;
    }
    return true;
  }
  function safeSpawn(a,frame,others,margin){
    return free(a,others,margin) && others.every(b=>{
      const shared=b.streetRoad ?? (b===frame.player || frame.racers.includes(b)?frame.course:null);
      return canMaterializeTraffic(a,b,shared?.id===a.streetRoad.id?shared:null);
    });
  }
  function create(slot,frame,roads){
    const kind=kinds[slot],index=rounds[slot];
    const def=kind==='bicycle' ? cycle : passengerVehicles[(index+brandIndex[slot])%passengerVehicles.length];
    const eye=frame.walker??frame.player;
    const others=[...frame.racers,...moving,...pending.values()];
    const direction=slot%3===1?-1:1;
    // At an open-cut departure the player accelerates straight into a
    // confined lane. Give the first traffic wave the normal moving gap.
    const confined=frame.course&&(frame.course.data?.xinjian||boxRoute(frame.course));
    const minimum=tried[slot]||confined?65:17;
    const distance=minimum+((slot*37+index*31)%149);
    const first=slot%5<3 ? 0 : (slot+index)%roads.length;
    for(let n=0;n<roads.length;n++)for(const side of [direction,-direction]){
      const {road,s}=roads[(n+first)%roads.length];
      if(road.length<def.length+8)continue;
      const station=clamp(s+side*distance,def.length*.55,road.length-def.length*.55);
      for(const sign of [slot%2===0?1:-1,slot%2===0?-1:1]){
        const laneIndex=kind==='passenger'?(slot+Math.floor(brandIndex[slot]/3)+index)%3:0;
        const lane=streetLane(road,station,sign,def,laneIndex);
        if(!lane || (sign>0?road.length-station:station)<Math.min(34,def.length*2.4+5))continue;
        const pose=streetPose(road,station,sign,def,lane.offset),range=Math.hypot(pose.x-eye.x,pose.y-(eye.flight?.y??eye.y??eye.road?.y??0),pose.z-eye.z);
        if(range<(minimum===65?54:12) || range>225 || onGardenCrossing(pose,def.length) ||
           (pose.y<1&&pose.y> -1&&(nearSouthJunction(pose.x,pose.z,def.length/2)||
             nearBankJunction(pose.x,pose.z,def.length/2)||nearCruiseJunction(pose.x,pose.z))))continue;
        const a={id:'city-traffic-'+(++serial),slot,car:{...def,full:def.label},streetRoad:road,sign,
          d:station,lane:lane.offset,laneIndex,x:pose.x,z:pose.z,heading:pose.heading,road:pose,speed:0,
          travelSpeed:cruise[kind]*(.93+.04*((slot+index)%5)),next:null,endChecked:false};
        if(!safeSpawn(a,frame,others,3))continue;
        if((sign>0?road.length-station:station)<46){
          a.endChecked=true;a.next=nextTrafficRoad(network,road,sign,def);
          if(!a.next){
            a.setback=terminalSetback(network,road,sign,def,laneIndex);
            if((sign>0?road.length-station:station)<a.setback+3)continue;
          }
        }
        pending.set(slot,a);
        const load=kind==='bicycle'?createStreetCyclist({variant:index+slot}):
          createPassengerVehicle(def.id,index+slot+Math.floor(brandIndex[slot]/3));
        Promise.resolve(load).then(rig=>{
          if(closed || pending.get(slot)!==a){rig.dispose();return;}
          pending.delete(slot);
          if(!latest || !safeSpawn(a,latest,[...latest.racers,...moving],2) || Math.hypot(a.x-latest.listener.position.x,a.z-latest.listener.position.z)>235){rig.dispose();return;}
          install(a,rig);rounds[slot]++;tried[slot]=true;
        }).catch(error=>{
          if(pending.get(slot)!==a)return;
          pending.delete(slot);retry.set(slot,clock+5);console.warn('街道交通模型暂未载入',def.id,error);
        });
        return;
      }
    }
  }
  function candidates(frame){
    const roads=[{road:frame.course,s:clamp(frame.station,0,frame.course.length)}];
    const seen=new Set([frame.course.id]);
    for(const n of network.exitsAt(frame.course.id,frame.station,145)){
      for(const branch of n.exits){
        if(seen.has(branch.road))continue;
        const road=network.road(branch.road);
        if(!road || road.length<20)continue;
        seen.add(road.id);roads.push({road,s:branch.s});
        if(roads.length===7)return roads;
      }
    }
    return roads;
  }
  function clearance(a,others,walker){
    let gap=Infinity;
    const sin=Math.sin(a.heading),cos=Math.cos(a.heading);
    const check=(x,y,z,length,width,h)=>{
      if(Math.abs(y-a.road.y)>2.1)return;
      const dx=x-a.x,dz=z-a.z,along=dx*sin-dz*cos;
      if(along<=0 || along>65)return;
      const bend=h-a.heading;
      const across=Math.abs(dx*cos+dz*sin);
      const halfWidth=(Math.abs(Math.cos(bend))*width+Math.abs(Math.sin(bend))*length+a.car.width)*.5;
      if(across>=halfWidth+.25)return;
      const halfLength=(Math.abs(Math.cos(bend))*length+Math.abs(Math.sin(bend))*width+a.car.length)*.5;
      gap=Math.min(gap,Math.max(0,along-halfLength-1.5));
    };
    for(const b of others)if(a!==b)check(b.x,b.flight?.y??b.road.y,b.z,b.car.length,b.car.width,b.heading);
    if(walker)check(walker.x,walker.y,walker.z,.65,.65,0);
    return gap;
  }
  function advance(a,dt,time,others,frame){
    const road=a.streetRoad,sign=a.sign,car=a.car;
    const room=sign>0?road.length-a.d:a.d;
    if(room<46 && !a.endChecked){
      a.endChecked=true;a.next=nextTrafficRoad(network,road,sign,car);
      if(!a.next)a.setback=terminalSetback(network,road,sign,car,a.laneIndex);
    }
    let obstacle=Math.min(clearance(a,others,frame.walker),frame.temporaryStop?.(a,time)??Infinity);
    if(!a.next)obstacle=Math.min(obstacle,Math.max(0,room-(a.setback??car.length*.52)));
    obstacle=Math.min(obstacle,redLightDistance(road,a.d,sign,a.lane,time,car.length,car.kind==='bicycle'));
    if(a.next && room<45){
      const next=a.next,lane=streetLane(next.road,next.s,next.sign,car,a.laneIndex);
      if(lane){
        const line=redLightDistance(next.road,next.s,next.sign,lane.offset,time,0,car.kind==='bicycle');
        obstacle=Math.min(obstacle,Math.max(0,room+line-car.length*.5));
      }
    }
    const ahead=clamp(a.d+sign*(car.length*.55+2+a.speed*.64),0,road.length);
    const lane=streetThroughLane(road,ahead,sign,car,a.laneIndex,a.lane);
    for(const b of others){
      if(b===a || (b.streetRoad??frame.course)!==road || b.streetRoad && b.sign!==sign)continue;
      if(Math.abs(b.lane-a.lane)>7 || Math.abs(b.z-a.z)>50 || Math.abs(b.x-a.x)>50)continue;
      obstacle=Math.min(obstacle,mergeTrafficDistance(a,b,road));
    }
    const curvature=Math.abs(road.curve?.(ahead)??0);
    // Reject an ending lane or a corner whose outer front and rear overhang
    // would swing farther than the lateral clearance to the kerb.
    const overhang=car.length*car.length*curvature/8;
    if(!lane || Math.min(lane.offset-lane.left,lane.right-lane.offset)<car.width*.5+overhang)
      obstacle=Math.min(obstacle,Math.max(0,Math.abs(ahead-a.d)-car.length*.5-2));
    obstacle=crossingRoom(road,a.d,sign,car.length,obstacle,frame.walker);
    const desired=Math.min(a.travelSpeed*profile.pace*(lane?.express?1.64:1),obstacle/profile.headway,Math.sqrt(2.25/Math.max(.0001,curvature)),Math.sqrt(4.8*obstacle));
    const old=a.speed;
    a.speed+=clamp(desired-old,-5.1*dt,1.75*dt);
    const travel=Math.min(obstacle,(old+a.speed)*.5*dt);
    if(obstacle<.025)a.speed=0;
    a.atEnd=(!a.next && room<(a.setback??car.length*.52)+1 && a.speed<.1) ? (a.atEnd??0)+dt : 0;
    a.d+=sign*travel;
    if(a.next && (a.d<=0 || a.d>=road.length)){
      const excess=sign>0?a.d-road.length:-a.d;
      const end=road.at(sign>0?road.length:0,a.lane);
      a.streetRoad=a.next.road;a.sign=a.next.sign;a.d=a.next.s+a.sign*Math.max(0,excess);
      a.lane=streetLane(a.streetRoad,a.next.s,a.sign,car,a.laneIndex).offset;
      const start=a.streetRoad.at(a.next.s,a.lane);
      a.join={x:end.x-start.x,y:end.y-start.y,z:end.z-start.z,weight:1};
      a.next=null;a.endChecked=false;a.setback=null;
    }
    const here=streetThroughLane(a.streetRoad,a.d,a.sign,car,a.laneIndex,a.lane);
    if(here)a.laneIndex=here.laneIndex;
    const offset=here ? clamp(a.lane+clamp(here.offset-a.lane,-2.1*dt,2.1*dt),here.left+car.width*.5,here.right-car.width*.5) : a.lane;
    const pose=streetPose(a.streetRoad,a.d,a.sign,car,offset);
    if(a.join){
      const j=a.join;j.weight=Math.max(0,j.weight-travel/Math.max(4,car.wheelbase));
      pose.x+=j.x*j.weight;pose.y+=j.y*j.weight;pose.z+=j.z*j.weight;
      if(!j.weight)a.join=null;
    }
    const axisChange=turnAngle(a.heading,pose.heading);
    // Map heading increases clockwise; the models steer about local +Y.
    const steer=travel>.0005 ? clamp(-Math.atan(car.wheelbase*axisChange/travel),-.52,.52) : 0;
    followContactPath(a,pose,dt);a.lane=offset;a.road=pose;
    const root=a.rig.root;
    root.position.set(a.x,pose.y,a.z);root.rotation.set(pose.pitch,-a.heading,0,'YXZ');
    a.rig.update(dt,{speed:a.speed,steer,braking:desired+.3<old || a.speed<.1,night:frame.night});
  }
  let latest=null;
  return {
    moving,reset,
    setDensity(value){
      profile=Object.hasOwn(trafficProfiles,value)?trafficProfiles[value]:trafficProfiles.normal;
      nextSpawn=0;
      const cap=compact?profile.mobile:profile.desktop;
      for(const slot of pending.keys())if(slot>=cap)pending.delete(slot);
      for(let i=moving.length-1;i>=0;i--)if(moving[i].slot>=cap)remove(i);
    },
    setOption(key,on){
      if(key!=='cyclists' && key!=='passengerTraffic')return;
      for(let i=0;i<kinds.length;i++){
        if(kinds[i] !== (key==='cyclists' ? 'bicycle' : 'passenger'))continue;
        tried[i]=false;
        if(!on){pending.delete(i);const at=moving.findIndex(a=>a.slot===i);if(at>=0)remove(at);}
      }
      nextSpawn=0;
    },
    update(dt,frame,options){
      latest=frame;clock+=dt;
      const limit=compact?profile.mobile:profile.desktop;
      const on=slot=>slot<limit && (kinds[slot]==='bicycle'?options.cyclists:options.passengerTraffic!==false);
      const eye=frame.listener.position;
      for(let i=moving.length-1;i>=0;i--){
        const a=moving[i];
        const forward=frame.listener.forward;
        const behind=a.atEnd>12 && forward && (a.x-eye.x)*forward.x+(a.z-eye.z)*forward.z < -42;
        if(!on(a.slot) || behind || Math.hypot(a.x-eye.x,a.road.y-eye.y,a.z-eye.z)>245)remove(i);
      }
      for(const [slot,a] of pending)if(!on(slot) || Math.hypot(a.x-eye.x,a.road.y-eye.y,a.z-eye.z)>245)pending.delete(slot);
      if(!frame.course?.at || frame.course.id==='shanghai-circuit')return;
      if(clock>=nextSpawn){
        const roads=candidates(frame);nextSpawn=clock+.32;
        let scheduled=0;
        for(let i=0;i<limit && scheduled<profile.spawn;i++){
          if(!on(i)||pending.has(i)||moving.some(a=>a.slot===i)||(retry.get(i)??0)>clock)continue;
          create(i,frame,roads);
          if(pending.has(i))scheduled++;
        }
      }
      const others=moving.concat(frame.racers);
      if(frame.patrolVehicle)others.push(frame.patrolVehicle);
      for(const a of moving)advance(a,dt,frame.signalTime??frame.wallTime,others,frame);
    },
    contact(player,before){
      if(player.flight?.height>=1.7)return false;
      return moving.some(a=>overlapsTraffic(player,a) && (!before ||
        Math.hypot(a.x-player.x,a.z-player.z)<=Math.hypot(a.x-before.x,a.z-before.z)));
    },
    dispose(){closed=true;latest=null;reset();},
  };
}
