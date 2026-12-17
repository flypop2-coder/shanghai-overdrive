import {signalStops,stopStation} from './traffic-signal-stops.js';
import {signalAspect} from './traffic-signal-phases.js';
// Each duty post belongs to a surveyed crossing or to a grade-connected road junction.
const clamp = (x,low,high) => Math.max(low,Math.min(high,x));
export function siteSeed(x,z) {
  return (Math.imul(Math.round(x/8),73856093)^Math.imul(Math.round(z/8),19349663))>>>0;
}

function centralStreet(road,s) {
  const {x,y,z}=road.at(s);
  const name=road.name?.(s) ?? '';
  return x>-8250 && x<3700 && z>-6500 && z<5900 && y>-.75 && y<3.8 &&
    !road.inUnderpass?.(s) && !/高速|高架|隧道|大桥|赛车场|匝道/.test(name);
}

export function patrolSites(network,road,station,reach=145) {
  if (!road?.at || !centralStreet(road,station)) return [];
  const survey=road.bundSurvey;
  const mapped=(survey?.junctions ?? []).filter(j=>j.signals && Math.abs(j.s-station)<=reach);
  const entries=mapped.map(j=>{
    const crosswalks=survey.crosswalks.filter(c=>c.junction===j.id);
    const points=crosswalks.filter(c=>c.axis==='across').flatMap(c=>c.corners.map(p=>p[0]));
    return {s:j.s,name:j.name,crosswalks,phase:Math.round(j.s/10)%49,marks:survey.stops.filter(m=>m.junction===j.id),stop:[Math.min(j.s-7,...points)-1.1,Math.max(j.s+7,...points)+1.1],
      landmark:j.id==='east-nanjing'};
  });
  for(const n of network.exitsAt(road.id,station,reach)) {
    if(entries.some(j=>Math.abs(j.s-n.s)<27))continue;
    const p=road.at(n.s);
    // Degree-two splits of a single OSM way are not street junctions.
    if(!n.exits.some(e=>{
      const other=network.road(e.road); if(!other||other===road)return false;
      const q=other.at(e.s);
      return Math.abs(p.y-q.y)<1 && Math.abs(p.tx*q.tz-p.tz*q.tx)>.36;
    }))continue;
    entries.push({s:n.s,name:road.name?.(n.s) ?? '市区路口'});
  }
  return entries.filter(j=>centralStreet(road,j.s)).sort((a,b)=>Math.abs(a.s-station)-Math.abs(b.s-station))
    .map(j=>{
      const p=road.at(j.s), seed=siteSeed(p.x,p.z);
      const sign=j.s<35 ? 1 : j.s>road.length-35 ? -1 : (seed%5<2 ? -1 : 1);
      const side=(seed%7<3 ? -1 : 1);
      // Paving begins outside the junction mouth. Stop the walking beat at
      // the next crossing and keep both ends inside the source road.
      const closer=entries.filter(k=>(k.s-j.s)*sign>0).map(k=>(k.s-j.s)*sign);
      const end=Math.min(74,sign>0?road.length-j.s:j.s,...closer.map(gap=>gap-14));
      const start=j.stop ? Math.max(17,...j.stop.map(s=>(s-j.s)*sign+3)) : 19;
      if (end-start<7) return null;
      return {...j,road,side,sign,start,end,seed,key:road.id+'@'+Math.round(j.s),duty:j.landmark || seed%4===0};
    }).filter(Boolean);
}

export function pavementPoint(site,offset,side=site.side,track=0) {
  const road=site.road,s=site.s+site.sign*offset;
  const [left,right]=road.roadEdges(s), parallel=road.parallelSection?.(s);
  const outer=side<0 ? Math.min(left,parallel?.left??left) : Math.max(right,parallel?.right??right);
  const edge=road.walkEdge?.(s,side,outer)??outer;
  const width=road.walkWidth?.(s,side)??2;
  if(width<.55 || road.data?.carriageway?.sideOpenings?.some(([a,b,k])=>a<s && s<b && (!k||k===side)))return null;
  const centre=Math.min(1.45,width*.56), room=Math.max(0,Math.min(.43,centre-.32,width-.32-centre));
  const p=road.at(s,edge+side*(centre+room*track));
  return {...p,y:p.y+.135};
}

// Only warn about walking in a carriageway outside a crossing. An oblique
// zebra can extend well beyond the station of its junction's centre.
export function outsideCrossing(site,hit) {
  if (Math.abs(hit.d-site.s)<=13) return false;
  return !(site.crosswalks??[]).some(({corners})=>{
    const s=corners.map(p=>p[0]), u=corners.map(p=>p[1]);
    return hit.d>=Math.min(...s)-1 && hit.d<=Math.max(...s)+1 &&
      hit.lane>=Math.min(...u)-1 && hit.lane<=Math.max(...u)+1;
  });
}

export function drivingOffence(site,car,previous,wallTime) {
  const road=site.road, centre=road.at(site.s);
  const y=car.flight?.y??car.road?.y??centre.y;
  if(Math.abs(y-centre.y)>2.1 || Math.hypot(car.x-centre.x,car.z-centre.z)>46)return null;
  const along=(car.x-centre.x)*centre.tx+(car.z-centre.z)*centre.tz;
  // Course.project searches only a few mesh samples around its hint. Centre
  // that search on the vehicle, not the junction a full stop line away.
  const hit=road.project(car.x,car.z,clamp(site.s+along,0,road.length));
  if(Math.abs((car.x-hit.x)*hit.tx+(car.z-hit.z)*hit.tz)>2)return null;
  if(Number.isFinite(car.road?.tx) && Math.abs(car.road.tx*hit.tx+car.road.tz*hit.tz)<.6)return null;
  const [l,r]=road.roadEdges(hit.d), parallel=road.parallelSection?.(hit.d);
  const inMain=hit.lane>=l-.4 && hit.lane<=r+.4;
  const inOther=parallel && hit.lane>=parallel.left-.4 && hit.lane<=parallel.right+.4;
  if(!inMain&&!inOther)return null;
  const forward=Math.cos(car.heading-hit.heading)*Math.sign(car.speed);
  // Simulation limits, in km/h. Fine amounts are awarded in game points.
  const speed=Math.abs(car.speed)*3.6,limit=r-l>=12?50:30;
  const sign=Math.sign(forward);
  const bumper=hit.d+sign*(car.car?.length??0)/2;
  const previousBumper=previous+sign*(car.car?.length??0)/2;
  let crossed=false;
  for(const mark of signalStops(road)){
    if(mark.sign!==sign || Math.abs(mark.s-site.s)>46 || signalAspect(wallTime,mark.phase,mark.plan)!=='red')continue;
    const line=stopStation(mark,hit.lane,.45);
    if(line!=null && Number.isFinite(previous) && (bumper-line)*sign>=0 && (previousBumper-line)*sign<0){crossed=true;break;}
  }
  const section=road.carriageway?.(hit.d);
  let wrongLane=false;
  if(inMain && section?.forward>0 && section.opposing>0 && Math.abs(hit.d-site.s)>10){
    const f=road.trafficLane(hit.d,false,section.forward-1),r=road.trafficLane(hit.d,true,section.opposing-1);
    if(Number.isFinite(f)&&Number.isFinite(r)&&f>r+1.5){
      const divider=(f+r)/2;
      wrongLane=forward>.75 && hit.lane<divider-.85 || forward<-.75 && hit.lane>divider+.85;
    }
  }
  const wrongWay=wrongLane || (inMain && section && (forward<-.65 && !section.opposing || forward>.65 && !section.forward)) ||
    (inOther && forward>.65 && !parallel.forward && parallel.opposing);
  return {station:hit.d,limit,speed:Math.round(speed),speeding:speed>limit+2,
    warning:crossed && speed>4?'闯红灯':wrongWay && speed>8?'逆行':null};
}

const canRun=(road,from,to)=>{
  if(to<from && (road.data?.navigationOneway || road.local&&!road.opposing))return false;
  return !(to>from && road.local && !road.forward);
};

export function responseRoute(network,road,station) {
  station=clamp(station,0,road.length);
  // Find a legal run-in to a stopping point near the reported sound.
  const candidates=[];
  function lane(road,from,to) {
    if(!canRun(road,from,to)||Math.abs(to-from)<3)return null;
    return {road:road.id,from,to};
  }
  function add(legs) {
    const length=legs.reduce((sum,l)=>sum+Math.abs(l.to-l.from),0);
    if(length>6)candidates.push({legs,length});
  }
  for(const sign of [1,-1]){
    const dest=clamp(station-sign*7,1,Math.max(1,road.length-1));
    const first=lane(road,clamp(dest-sign*118,0,road.length),dest);
    if(first)add([first]);
    if(first && Math.abs(first.to-first.from)>100) return [first];
  }
  for(const n of network.exitsAt(road.id,station,105)){
    const sign=Math.sign(station-n.s)||1;
    const dest=clamp(station-sign*Math.min(7,Math.abs(station-n.s)/2),0,road.length);
    if(!canRun(road,n.s,dest))continue;
    for(const exit of n.exits){
      const branch=network.road(exit.road);if(!branch||branch===road)continue;
      for(const sense of [1,-1]){
        const start=clamp(exit.s-sense*95,0,branch.length);
        if(Math.abs(exit.s-start)<15 || !canRun(branch,start,exit.s))continue;
        // The planner enforces turn restrictions and one-way approaches.
        let legs;
        try{legs=network.path({road:branch.id,s:start},{road:road.id,s:dest}).legs;}catch{continue;}
        const total=legs.reduce((sum,l)=>sum+Math.abs(l.to-l.from),0);
        if(total>=65 && total<195)return legs;
      }
    }
  }
  return candidates.sort((a,b)=>b.length-a.length)[0]?.legs ?? [];
}

export function patrolCarPose(road,station,reverse) {
  const [l,r]=road.roadEdges(station);
  const lane=road.trafficLane?.(station,reverse,0)??(l+r)/2+(reverse?-1:1)*(r-l)*.2;
  const p=road.at(station,lane);
  return {...p,y:p.y+.035,heading:p.heading+(reverse?Math.PI:0)};
}
