import {followContactPath} from './vehicle-contact.js';
import {signalStops} from './traffic-signal-stops.js';
import {signalAspect,scramblePlan} from './traffic-signal-phases.js';
import { Powertrain } from './powertrain.js';
import { maxTravelTime, soundSpeed } from './sound-propagation.js';
import { cars } from './ui.js';

import { showCarModels as models } from './wukang-show-cars.js';
const specs = new Map(cars.map(c => [c.id,c]));
const mod = (s, length) => ((s % length) + length) % length;
const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));

function loop(route) {
  const pts = route.points.filter(([x,z],i,a) => !i || Math.hypot(x-a[i-1][0],z-a[i-1][1]) > .02);
  if (Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1]) < .02) pts.pop();
  const arcs = [0];
  for (let i=0;i<pts.length;i++) {
    const [x,z]=pts[i], next=pts[(i+1)%pts.length];
    arcs.push(arcs[i]+Math.hypot(next[0]-x,next[1]-z));
  }
  const length=arcs.at(-1);
  function position(station) {
    const s=mod(station,length);
    let lo=0, hi=pts.length;
    while (lo+1<hi) {
      const m=(lo+hi)>>>1;
      if (arcs[m]<=s) lo=m; else hi=m;
    }
    const a=pts[lo], b=pts[(lo+1)%pts.length], ratio=(s-arcs[lo])/(arcs[lo+1]-arcs[lo]);
    return [a[0]+ratio*(b[0]-a[0]),a[1]+ratio*(b[1]-a[1])];
  }
  function heading(s) {
    const a=position(s-1.25), b=position(s+1.25);
    return Math.atan2(b[0]-a[0],a[1]-b[1]);
  }
  return { length, position, heading, stops:route.signals ?? [] };
}

function carAt(id, index, place, parked) {
  const model=models[index%models.length], car=specs.get(model);
  return {id:'show-'+id, model, car, parked, speed:0, x:place.x,y:place.y??.035,z:place.z,
    heading:place.heading, road:{y:place.y??.035}, engine:null};
}

function footprint(car, heading, length, width) {
  const a=heading-car.heading;
  return Math.abs(Math.cos(a))*length/2 + Math.abs(Math.sin(a))*width/2;
}
// Separating axes of both oriented cars, including when one is crossing the street.
function touching(a,b) {
  const dx=a.x-b.x,dz=a.z-b.z;
  if (dx*dx+dz*dz>36) return false;
  for (const h of [a.heading,a.heading+Math.PI/2,b.heading,b.heading+Math.PI/2]) {
    const distance=Math.abs(dx*Math.sin(h)-dz*Math.cos(h));
    const span=footprint(a,h,a.car.length,a.car.width)+footprint(b,h,b.car.length,b.car.width);
    if (distance>=span-.14) return false;
  }
  return true;
}

export function createShowTraffic(layout, crossingOccupied = () => false, edition = 'january', network) {
  const paths=layout.routes.map(loop), moving=[], candidates=[];
  const parked=layout.parking.map((p,i)=>carAt('park-'+i,3*i+Math.floor(i/10),p,true));
  const phases=new Map(layout.signals.map(s=>[s.key,s.phase??0]));
  const cycle = (key,t) => mod(t+(phases.get(key)??0),68);
  const programs=new Map(), temporary=[];
  for(const path of paths)for(const stop of path.stops){
    const record=layout.signals.find(r=>r.key===stop.key);
    if(!record)continue;
    const [x,z]=path.position(stop.s),h=path.heading(stop.s),dx=Math.sin(h),dz=-Math.cos(h);
    if(record.temporary){temporary.push({x,z,dx,dz,key:stop.key});continue;}
    const hit=network?.local?.nearest(x,z,{radius:12});if(!hit)continue;
    const nearby=[{road:hit.road,s:hit.s}];
    for(const node of network.exitsAt(hit.road.id,hit.s,36))for(const branch of node.exits)
      nearby.push({road:network.road(branch.road),s:branch.s});
    let best=28;
    for(const arm of nearby)for(const mark of signalStops(arm.road)){
      if(Math.abs(mark.s-arm.s)>35)continue;
      const p=arm.road.at(mark.s),dist=Math.hypot(x-p.x,z-p.z);
      if(dist>=best || (dx*p.tx+dz*p.tz)*mark.sign<.73)continue;
      programs.set(stop.key,mark);best=dist;
    }
  }
  const vehiclePhase = (key,t) => {
    const mark=programs.get(key);
    if(mark){
      const aspect=signalAspect(t,mark.phase,mark.plan);
      return aspect==='green'?0:aspect==='amber'?30:67;
    }
    const phase=cycle(key,t);
    return phase<32 && crossingOccupied(key) ? 67 : phase;
  };
  const walkSignal = (key,t) => {
    const mark=programs.get(key);
    if(mark?.plan===scramblePlan)return mod(t+mark.phase%34,86)>=68;
    if(mark)return signalAspect(t,(mark.phase+34)%68,mark.plan)==='green';
    const phase=cycle(key,t);return phase>=34 && phase<56;
  };
  function temporaryStop(car,time){
    let gap=Infinity;
    for(const s of temporary){
      const dx=s.x-car.x,dz=s.z-car.z;
      if(Math.abs(dx*s.dz-dz*s.dx)>2.65 || Math.abs(car.road.y) >2.2)continue;
      const heading=Math.sin(car.heading)*s.dx-Math.cos(car.heading)*s.dz;
      if(heading<.78)continue;
      const d=dx*s.dx+dz*s.dz-car.car.length/2;
      if(d>=0 && d<65 && vehiclePhase(s.key,time)>=29)gap=Math.min(gap,d);
    }
    return gap;
  }
  function pose(car,dt=0) {
    const [x,z]=car.path.position(car.s);
    followContactPath(car,{x,z,heading:car.path.heading(car.s)},dt);
  }
  paths.forEach((path,k)=>{
    const count=Math.max(4,Math.round(path.length/177));
    for(let i=0;i<count;i++) {
      const index=i*3+k, s=mod((i+.24+k*.29)*path.length/count,path.length);
      const car=carAt('run-'+k+'-'+i,index,{x:0,z:0,heading:0},false);
      Object.assign(car,{path,s,cruise:edition==='february'?6.1+(index*7%9)*.44:9.8+(index*7%9)*.73,speed:edition==='february'?6:8.5,engine:new Powertrain(car.model)});
      pose(car);
      if(!moving.some(other=>Math.hypot(other.x-car.x,other.z-car.z)<12)) moving.push(car);
    }
  });
  // Each return street merges into the main parade at the start of its circuit.
  // Reserve those junctions before the nose enters, leaving space for a turning
  // car's rear overhang. The approach and exit distances are along each route.
  const merges=[];
  for(const path of paths) {
    const [x,z]=path.position(0), stations=new Map();
    for(const route of paths) {
      let distance=Infinity, best=0;
      for(let s=0;s<route.length;s+=2) {
        const [xx,zz]=route.position(s), d=(xx-x)**2+(zz-z)**2;
        if(d<distance){distance=d;best=s;}
      }
      if(distance<36) stations.set(route,best);
    }
    if(stations.size>1)merges.push({stations,owner:null});
  }
  const all=parked.concat(moving);
  const exhibitors=parked.filter((car,i)=>i%9===2);
  exhibitors.forEach(car=>{car.engine=new Powertrain(car.model);});
  let now=0, selected=new Set(), featuredTime=0;
  function step(dt,t,player,walker) {
    now=t;
    if (dt<=0) return;
    featuredTime+=dt;
    for(const gate of merges) {
      let next=null,nearest=Infinity;
      for(const c of moving) {
        if(!gate.stations.has(c.path))continue;
        const ahead=mod(gate.stations.get(c.path)-c.s+c.path.length/2,c.path.length)-c.path.length/2;
        if(c===gate.owner && (ahead < -11 || ahead > 45))gate.owner=null;
        if(ahead>=-10 && ahead<34 && ahead<nearest){nearest=ahead;next=c;}
      }
      gate.owner??=next;
    }
    for(const [i,c] of moving.entries()) {
      const speed=c.speed;
      const look=5+speed*.8, h=c.path.heading(c.s+look)-c.heading;
      const angle=Math.abs(Math.atan2(Math.sin(h),Math.cos(h)));
      let target=Math.min(c.cruise,Math.sqrt(3.7*look/Math.max(.045,angle)));
      let gap=Infinity, leaderSpeed=0;
      for(const gate of merges) {
        if(!gate.owner || gate.owner===c || !gate.stations.has(c.path))continue;
        const ahead=mod(gate.stations.get(c.path)-c.s,c.path.length);
        if(ahead>5 && ahead<47)gap=Math.min(gap,Math.max(0,ahead-14));
      }
      for (const stop of c.path.stops) {
        const distance=mod(stop.s-c.s,c.path.length)-c.car.length*.5;
        const phase=vehiclePhase(stop.key,t);
        // Cars already inside the junction clear it through amber.
        if (distance>=-.01 && distance<gap && (phase>=29 || crossingOccupied(stop.key))) {
          gap=Math.max(0,distance);leaderSpeed=0;
        }
      }
      const fx=Math.sin(c.heading),fz=-Math.cos(c.heading);
      function follow(other, radius, half, speedAlong) {
        const dx=other.x-c.x,dz=other.z-c.z;
        if(Math.abs(dx)>40 || Math.abs(dz)>40) return;
        const ahead=dx*fx+dz*fz;
        if(ahead<=.2 || Math.abs(dx*fz-dz*fx)>radius) return;
        const free=ahead-half-c.car.length*.5-.65;
        if(free<gap){gap=Math.max(0,free);leaderSpeed=speedAlong;}
      }
      for(const other of moving) {
        if(other===c) continue;
        const dot=Math.cos(other.heading-c.heading);
        if(dot>.42) follow(other,1.85,other.car.length*.49,Math.max(0,other.speed*dot));
        else if(Math.abs(dot)<.7 && (other.id<c.id || other.speed>c.speed+1.5))
          follow(other,2.4,1.4,0);
      }
      if (!player.flight || player.flight.height<1.7) follow(player,(player.car.width+c.car.width)*.46,player.car.length*.49,Math.max(0,player.speed*Math.cos(player.heading-c.heading)));
      if(walker && Math.abs(walker.y-c.y)<2) follow(walker,c.car.width*.5+.4,.35,0);
      if(Number.isFinite(gap)) target=Math.min(target, Math.sqrt(leaderSpeed**2+2*3.1*gap), leaderSpeed+gap*.84);
      const before=c.speed;
      c.speed=clamp(target,Math.max(0,before-6.7*dt),before+(2.9+(i%4)*.34)*dt);
      const advance=Math.min(c.speed*dt,gap+leaderSpeed*dt);
      if(advance<c.speed*dt) c.speed=advance/dt;
      const prior=c.s;
      c.s=mod(c.s+advance,c.path.length);
      pose(c,dt);
      // Distinct circuits share merges. Check the proposed footprint as well
      // as longitudinal headway so two cars cannot clip through one another.
      if(advance>0 && moving.some(other=>other!==c && touching(c,other))) {
        c.s=prior;c.speed=0;pose(c);
      }
      c.engine.update(c.speed,clamp(.20+(c.speed-before)/dt*.25,.02,.97),c.speed<before-.02,false,dt);
    }
    for(const c of parked){
      if(!c.contactPath || !(c.speed || c.sideSpeed || c.spin))continue;
      const old=c.speed;
      c.speed-=Math.sign(old)*Math.min(Math.abs(old),6.8*dt);
      const ds=(c.speed+old)*.5*dt;
      c.x+=Math.sin(c.heading)*ds;c.z-=Math.cos(c.heading)*ds;
      followContactPath(c,c.contactPath,dt);
    }
    exhibitors.forEach((c,i)=>{
      const age=mod(featuredTime+i*7.35,32);
      const rev=age<1.1 ? Math.sin(Math.PI*age/1.1)*.62 : 0;
      c.engine.update(0,rev,false,false,dt,false,true);
    });
  }
  function audible(ears, limit) {
    candidates.length=0;
    // The mixer applies each moving car's frequency-dependent range and
    // time of flight. Keep the 2/3-voice budget without cutting off an
    // otherwise audible pass when there is a gap in the parade.
    const horizon=maxTravelTime*soundSpeed;
    for (const c of moving) {
      const range=Math.hypot(c.x-ears.x,c.y-ears.y,c.z-ears.z);
      if (range<horizon) candidates.push({c, score:range + (c.speed<.5 ? 18 : 0) - (selected.has(c)?15:0)});
    }
    for (const c of exhibitors) {
      const range=Math.hypot(c.x-ears.x,c.y-ears.y,c.z-ears.z);
      if (range>=horizon) continue;
      const rev=(c.engine.rpm-c.engine.spec.idle)/(c.engine.spec.redline-c.engine.spec.idle);
      const idlePenalty=Math.max(0,range-32)*(2-1.6*rev);
      candidates.push({c,score:range+12+idlePenalty-(selected.has(c)?10:0)});
    }
    candidates.sort((a,b)=>a.score-b.score);
    const sources=candidates.slice(0,limit).map(a=>a.c);
    selected=new Set(sources);
    return sources;
  }
  return {all, parked, moving, step, audible, temporaryStop, walkSignal:key=>walkSignal(key,now),signalPhase:key=>vehiclePhase(key,now),
    contact(p) {
      if(p.flight && p.flight.height>1.7) return false;
      return all.some(c=>Math.abs((p.flight?.y??p.road.y)-c.y)<1.7 && touching(p,c));
    }};
}
