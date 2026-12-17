import { patrolSites, pavementPoint, outsideCrossing, drivingOffence, responseRoute, patrolCarPose } from './street-duty.js';
import { patrolCrowd, patrolSedan } from './patrol-actors.js';
import { patrolAudio } from './patrol-audio.js';

const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function createCityPatrol({parent,network,sound,compact,notify}){
  const options={morePedestrians:true,trafficPolice:true,policeResponse:true};
  const slots=new Map(), passes=new Map(), audio=patrolAudio(sound);
  let crowd,sedan,call=null,ctx,clock=0,nextPlan=0,lastRoad,sites=[],lastWhistle=-20,closed=false;
  let tickets=0,totalFines=0,lastTicket='';
  const dispatch=()=>!call?'待命':call.state==='approach'?'警车赶往现场':'警车已到场';
  function clearCall(){call=null;sedan?.hide();audio.pause()}
  function plan(road,s){
    const wanted=new Set();
    sites=patrolSites(network,road,s);
    for(const site of sites){
      const civilCount=options.morePedestrians?(compact?2:3):0;
      const staffed=site.duty&&options.trafficPolice;
      for(let i=staffed?-1:0;i<civilCount;i++){
        const key=site.key+'/'+i;
        wanted.add(key);
        if(slots.has(key))continue;
        const seed=(site.seed+((i+2)*7777))>>>0,officer=i<0;
        const band=i===2?.54:i===0?.04:.26;
        const offset=officer?site.start+1:site.start+(site.end-site.start)*(band+.40*((seed%73)/74));
        slots.set(key,{key,site,seed,officer,side:i===1?-site.side:site.side,
          track:i===2?1:i===0?-1:0,
          offset,sign:i===1?-1:1,steps:seed%9,wait:0,gesture:0,motion:0,visible:false,checkAt:0,ground:null});
      }
      if(wanted.size>=(compact?7:12))break;
    }
    for(const key of slots.keys())if(!wanted.has(key))slots.delete(key);
    for(const [key,record] of passes)if(clock-record.time>75)passes.delete(key);
  }
  function positionPeople(dt,ear){
    if(!slots.size&&!crowd)return;
    crowd??=patrolCrowd(parent);
    let probes=0;
    for(const slot of slots.values()){
      const site=slot.site;
      let speed=0;
      if(!slot.officer && clock>=slot.wait){
        speed=.98+(slot.seed%31)/65;
        slot.offset+=dt*speed*slot.sign;
        if(slot.offset>=site.end || slot.offset<=site.start){
          slot.offset=clamp(slot.offset,site.start,site.end);slot.sign*=-1;slot.wait=clock+1.4;
        }
        slot.steps+=dt*speed;
      }
      const p=pavementPoint(site,slot.offset,slot.side,slot.track);
      if(!p || Math.hypot(p.x-ear.x,p.y-ear.y,p.z-ear.z)>(compact?95:135)){slot.visible=false;continue;}
      Object.assign(slot,{x:p.x,y:p.y,z:p.z});
      if(ctx.surfaces?.sample && clock>=slot.checkAt && probes<2){
        probes++;
        const floor=ctx.surfaces.sample(p.x,p.z,p.y,.6,.6);
        slot.ground=floor && floor.surface!=='asphalt' ? floor.y : null;
        slot.checkAt=clock+(slot.officer?1.6:.63);
      }
      slot.visible=!ctx.surfaces?.sample || Number.isFinite(slot.ground);
      if(Number.isFinite(slot.ground))slot.y=slot.ground;
      const heading=slot.officer?Math.atan2(p.tz*slot.side,-p.tx*slot.side):
        Math.atan2(p.tx*site.sign*slot.sign,p.tz*site.sign*slot.sign);
      slot.heading=slot.heading==null?heading:slot.heading+turn(slot.heading,heading)*-Math.expm1(-dt*5);
      slot.motion=speed>0?1:0;
    }
    crowd.update(slots,clock,ear,compact);
  }
  function warn(officer,message){
    if(clock-lastWhistle<2.4)return;
    lastWhistle=clock;officer.gesture=clock+1;audio.whistle(officer);
    if(message)notify?.(message);
  }
  function enforce(){
    for(const officer of slots.values()){
      if(!officer.officer || !officer.visible || !crowd?.present(officer.key))continue;
      const site=officer.site, walker=ctx.walker;
      if(walker && walker.surface==='asphalt' && Math.abs(walker.y-officer.y)<.9 && distance(walker,officer)<14){
        const foot=site.road.project(walker.x,walker.z,site.s);
        if(clock>=(officer.walkWarn??0) && outsideCrossing(site,foot)){
          warn(officer,'交警鸣哨 · 请走人行道');officer.walkWarn=clock+12;
        }
      }
      for(const car of ctx.racers??[ctx.player]){
        if(car===ctx.player&&walker || Math.abs(car.speed)<.55 || distance(car,officer)>62)continue;
        const key=site.key+':'+car.id,previous=passes.get(key);
        const result=drivingOffence(site,car,previous&&clock-previous.time<.55?previous.station:null,ctx.signalTime??performance.now()/1000);
        if(!result)continue;
        const record=previous??{fineAt:-90,warnAt:-15};
        record.time=clock;record.station=result.station;passes.set(key,record);
        const self=car===ctx.player;
        if(result.speeding && clock-record.fineAt>=60){
          record.fineAt=clock;
          const name=self?'玩家':(car.car?.full??'参赛车辆');
          const fine=result.speed>=result.limit+30?200:100;
          const line=name+' · '+site.name+' · '+result.speed+' / 限速 '+result.limit+' km/h · '+fine+' 积分';
          tickets++;totalFines+=fine;lastTicket=line;
          if(self)notify?.('超速罚单 · '+line);
          warn(officer,null);
        }else if(result.warning && clock-record.warnAt>=8){
          record.warnAt=clock;warn(officer,self?'交警鸣哨 · '+result.warning:null);
        }
      }
    }
  }
  function reportShot(foot,fallbackRoad){
    if(closed || !options.policeResponse || !foot)return false;
    const road=foot.route?.at?foot.route:(fallbackRoad??ctx?.road);
    if(!road)return false;
    const target=clamp(Number.isFinite(foot.d)?foot.d:road.project(foot.x,foot.z,ctx?.station??0).d,0,road.length);
    const incident=road.at(target);
    if(call && (distance(incident,call.incident)<72 || clock-call.reportedAt<1.5)){
      if(call.state==='arrived')call.stay=18;
      return true;
    }
    let legs;
    if(call){
      const current={road:call.legs[call.index].road,s:call.s};
      try{legs=network.path(current,{road:road.id,s:target}).legs.filter(l=>Math.abs(l.to-l.from)>.15)}catch{}
      if(legs?.length){
        const last={...legs.at(-1)};
        last.to-=Math.sign(last.to-last.from)*Math.min(7,Math.abs(last.to-last.from)*.45);
        legs=[...legs.slice(0,-1),last];
      }
    }
    if(!legs?.length)legs=responseRoute(network,road,target);
    if(!legs.length)return false;
    call={legs,index:0,s:legs[0].from,state:'approach',speed:call?.speed??0,stay:18,pose:call?.pose??null,
      incident,reportedAt:clock};
    sedan??=patrolSedan(parent);notify?.('警情通报 · 巡逻警车正在赶往现场');
    return true;
  }
  function moveCar(dt){
    if(!call)return null;
    let leg=call.legs[call.index],road=network.road(leg.road);
    if(!road){clearCall();return null;}
    let direction=leg.to>=leg.from?1:-1;
    if(call.state==='approach'){
      const remaining=Math.abs(leg.to-call.s);
      const final=call.index===call.legs.length-1;
      let desired=final?Math.min(15,Math.sqrt(7*remaining)):Math.min(15,9+remaining*.28);
      // A stationary player car can already occupy the response lane. Stop
      // short at the scene instead of letting both vehicle shells overlap.
      const probe=patrolCarPose(road,clamp(call.s+direction*5,0,road.length),direction<0);
      if(ctx.racers?.some(v=>Math.abs(v.speed)<1 && Math.abs((v.road?.y??0)-probe.y)<2 && distance(v,probe)<3.9)){
        desired=0;call.blocked=(call.blocked??0)+dt;
      }else call.blocked=0;
      call.speed+=clamp(desired-call.speed,-5.5*dt,4.4*dt);
      const travel=call.speed*dt;
      if(travel>=remaining-.06 || call.blocked>.9 && call.speed<.2){
        if(call.blocked>.9 || final){
          if(!call.blocked)call.s=leg.to;
          call.state='arrived';call.speed=0;notify?.('警车已到场');
        }else{
          call.index++;leg=call.legs[call.index];road=network.road(leg.road);call.s=leg.from;
          direction=leg.to>=leg.from?1:-1;
        }
      }else call.s+=direction*travel;
    }else{
      call.stay-=dt;
      if(call.stay<=0){
        // Keep a dispatched vehicle in view, retiring it after the player leaves.
        if(!call.pose || distance(call.pose,ctx.walker??ctx.player)>90){clearCall();return null;}
      }
    }
    let p=patrolCarPose(road,call.s,direction<0);
    if(call.pose){
      // Lane centres do not meet exactly at a legal turn. Ease the physical
      // sedan onto the outgoing lane, with a bounded displacement per frame.
      const dx=p.x-call.pose.x,dz=p.z-call.pose.z,dy=p.y-call.pose.y;
      const f=Math.min(1,(call.speed+2)*dt/Math.max(.001,Math.hypot(dx,dy,dz)));
      p={...p,x:call.pose.x+dx*f,y:call.pose.y+dy*f,z:call.pose.z+dz*f,
        heading:call.pose.heading+turn(call.pose.heading,p.heading)*-Math.expm1(-dt*8)};
    }
    p.reverse=direction<0;call.pose=p;sedan.update(p,clock,dt,call.speed,true,ctx.night);
    return call.state==='approach'?p:null;
  }
  function reactToPunch(foot){
    if(!foot)return false;
    const fx=Math.sin(foot.heading),fz=-Math.cos(foot.heading);
    let target,nearest=1.65;
    for(const a of slots.values()){
      if(!a.visible || !crowd?.present(a.key) || Math.abs(foot.y-a.y)>.7)continue;
      const dx=a.x-foot.x,dz=a.z-foot.z,d=Math.hypot(dx,dz);
      if(d<nearest && dx*fx+dz*fz>d*.35){target=a;nearest=d}
    }
    if(!target)return false;
    target.wait=clock+1.55;target.gesture=clock+1.1;
    if(!target.officer)target.sign*=-1;
    const witness=[...slots.values()].find(a=>a.officer && a.visible && crowd?.present(a.key) && distance(a,foot)<25);
    if(witness)warn(witness,'交警鸣哨 · 请停止挥拳');
    return true;
  }
  return {
    update(dt,frame){
      if(closed)return;
      const road=frame.course?.id==='shanghai-city'?frame.drive.active:frame.course??frame.drive?.active;
      ctx={...frame,road};clock+=Math.min(.2,Math.max(0,dt));
      if(!road)return;
      if(road!==lastRoad || clock>=nextPlan){
        plan(road,ctx.station);lastRoad=road;nextPlan=clock+.7;
      }
      const ear=ctx.listener?.position??ctx.walker??ctx.player;
      positionPeople(dt,ear);enforce();
      const siren=moveCar(dt);audio.update(ctx.listener,siren,call?.speed??0);
    },
    get vehicle(){
      const p=call?.pose;
      return p ? {x:p.x,z:p.z,heading:p.heading,road:p,car:{length:4.964,width:1.91}} : null;
    },
    reportShot,reactToPunch,
    setOption(key,value){
      if(!Object.hasOwn(options,key))return;
      options[key]=!!value;nextPlan=0;
      if(key==='policeResponse'&&!value)clearCall();
    },
    status(){const visible=[...slots.values()].filter(s=>s.visible && crowd?.present(s.key));
      return {tickets,totalFines,lastTicket,dispatch:dispatch(),pedestrians:visible.filter(s=>!s.officer).length,officers:visible.filter(s=>s.officer).length}},
    pause(){audio.pause()},
    reset(){clearCall();slots.clear();passes.clear();lastRoad=null;nextPlan=0;ctx=null;lastWhistle=-20;crowd?.update(slots,clock,{x:0,y:0,z:0},compact)},
    dispose(){closed=true;audio.pause();slots.clear();passes.clear();crowd?.dispose();sedan?.dispose();ctx=null},
  };
}
