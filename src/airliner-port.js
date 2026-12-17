import {Vector3} from 'three';
import {acquireAirliner,airlinerDistance,airlinerDoor,airlinerStands,nearestParkedAirliner} from './pvg-aircraft.js';
import shaParking from '../dist/assets/shanghai/hongqiao/parking.json' with {type:'json'};
import {airportLayout,insidePvg} from './pvg-venue.js';
import {runwayAt} from './pvg-map.js';
import {airlinerCamera} from './airliner-camera.js';
import {airlinerSound} from './airliner-sound.js';
import {airlinerCanExit,newAirlinerFlight,runwayStart,stepAirliner} from './airliner-flight.js';
import {insideHongqiao,loadHongqiaoMap} from './hongqiao-venue.js';

function insideRing(x,z,ring){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
  }
  return inside;
}

const boardingRadius=7,boardingHeight=2.8;
function inReach(foot,stand) {
  return !!foot&&!foot.fast && Math.abs(stand.y-foot.y)<=boardingHeight &&
    airlinerDistance(foot,stand)<=boardingRadius;
}

export function createAirlinerPort({parent,passenger,camera,canvas,scene,night,mode,available,notice,
    onBoard,onLeave,sound}){
  let active=null,pending=false,ticket=0,closed=false,view,footTarget,timeout=0;
  const fields=new Map(), pendingFields=new Map();
  function flightLayout(airport){
    if(fields.has(airport))return Promise.resolve(fields.get(airport));
    if(!pendingFields.has(airport)){
      const pending=(airport==='SHA'?loadHongqiaoMap():airportLayout()).then(data=>{
        if(!closed)fields.set(airport,data);
        return data;
      }).finally(()=>pendingFields.delete(airport));
      pendingFields.set(airport,pending);
    }
    return pendingFields.get(airport);
  }
  const leases=new Map(),voice=airlinerSound(sound),focus=new Vector3();
  const chartStands=new WeakMap();
  function standsAt(layout,airport) {
    let stands=chartStands.get(layout);
    if(!stands){
      stands=airlinerStands(layout,airport==='SHA'?shaParking:undefined,airport);
      chartStands.set(layout,stands);
    }
    return stands;
  }
  function parkedPose({stand,f}){
    const {x,y,z,heading}=f;
    return {...stand,x,y,z,yaw:-heading,door:airlinerDoor(stand.kind,f,-heading),
      relocated:Math.hypot(x-stand.x,z-stand.z)>40};
  }
  function query(){
    if(active||pending||!available())return null;
    const foot=passenger?.location();
    if(!foot)return null;
    const radius=130,height=foot.flying?65:boardingHeight;
    let stand=nearestParkedAirliner(foot,radius,scene(),height),d=stand?airlinerDistance(foot,stand):radius;
    for(const r of leases.values()){
      if(Math.abs(r.f.y-foot.y)>height)continue;
      const moved=parkedPose(r);
      const delta=airlinerDistance(foot,moved);
      if(delta<d){stand=moved;d=delta}
    }
    if(!stand)return null;
    if(inReach(foot,stand))return {stand,ready:true,distance:d};
    const dx=stand.door.x-foot.x,dz=stand.door.z-foot.z;
    const angle=Math.atan2(dx,-dz)-foot.heading;
    const direction=['前方','右前方','右侧','右后方','后方','左后方','左侧','左前方'][(Math.round(angle*4/Math.PI)%8+8)%8];
    const hint=d>boardingRadius?direction+' '+Math.round(d)+' 米':
      foot.fast?'减速靠近客机':'下降至机坪';
    return {stand,distance:d,ready:false,hint:(stand.relocated?'已停放的客机':stand.ref+' 机位')+' · '+hint};
  }
  function departure(){
    if(!active||!available()||!airlinerCanExit(active.f))return null;
    const {x,z}=active.f;
    const layout=fields.get(insideHongqiao(x,z)?'SHA':'PVG');
    return layout && runwayStart(active.f,layout.runways,(x,z)=>{
      for(const r of leases.values()){
        if(r!==active && Math.hypot(x-r.f.x,z-r.f.z)<100)return true;
      }
      return false;
    });
  }
  function pose(r) {
    const {f,lease,stand}=r;
    const mainGear=stand.length*.38;
    lease.group.position.set(f.x,f.y+Math.sin(f.pitch)*mainGear,f.z);
    lease.group.rotation.set(f.pitch,-f.heading,f.roll,'YXZ');
  }
  function exitPoint(r){
    const {f,stand}=r;
    if(!airlinerCanExit(f))return null;
    const center=airlinerDoor(stand.kind,f,-f.heading);
    for(const distance of [0,1.15,2.25]){
      const x=center.x-distance*Math.cos(f.heading),z=center.z-distance*Math.sin(f.heading);
      const hit=passenger.sample(x,z,f.y);
      if(!hit || Math.abs(hit.y-f.y)>1.1 || passenger.blocked?.(x,z,hit.y))continue;
      return {x,z,y:hit.y,heading:f.heading+Math.PI*.72,route:hit.road,d:hit.s??0,boat:null,speed:0,surface:hit.surface??'paving'};
    }
    return null;
  }
  function detach(point){
    active.lease.group.visible=true;
    active.f.speed=active.f.thrust=0;
    view?.dispose();view=null;active=null;
    passenger.leave(point);
    voice.quiet();onLeave();
  }
  async function board(stand){
    const request=++ticket;pending=true;
    try {
      let r=leases.get(stand.key);
      if(!r){
        await flightLayout(stand.airport);
        if(request!==ticket||closed||!available())return;
        const lease=await acquireAirliner(stand);
        if(!lease)return;
        if(request!==ticket||closed||!available()||!inReach(passenger.location(),stand)){
          lease.release();return;
        }
        r={lease,stand,f:newAirlinerFlight(stand)};
        parent.add(lease.group);leases.set(stand.key,r);
      }
      active=r;active.f.home={x:r.f.x,y:r.f.y,z:r.f.z,yaw:-r.f.heading};
      r.lease.setNight(night());pose(r);
      passenger.board();
      view=airlinerCamera(camera,canvas,stand);
      void flightLayout(stand.airport==='SHA'?'PVG':'SHA').catch(()=>{});
      pending=false;onBoard();
      notice('已登机 · 可倒推或移至跑道');
    }catch(error){if(!closed && request===ticket){notice('客机载入失败，可再次登机');console.warn('客机载入失败',error)}}
    finally{if(request===ticket)pending=false}
  }
  const environment={
    runwayAt(x,z){
      for(const layout of fields.values()){const r=runwayAt(layout.runways,x,z);if(r)return r}
      return null;
    },
    blocked(f,last){
      const world=scene(),extent=world.userData.flightExtent;
      if(extent&&(f.x<extent[0]||f.z<extent[1]||f.x>extent[2]||f.z>extent[3]))return true;
      if(f.landed&&!insidePvg(f.x,f.z)&&!insideHongqiao(f.x,f.z))return true;
      if(f.y>690)return false;
      const length=active.stand.length,span=active.stand.span;
      // Probe the nose, both outboard wings and tail in their own sweep.
      // Leaving an already-overlapping gate is allowed when pushing back.
      const tips=[[0,-2.5],[span*.44,length*.45],[-span*.44,length*.45],[0,length*.82]];
      for(const wall of world.userData.walls?.nearby(f.x,f.z,length)??[]){
        if(wall.tunnel||wall.top<f.y+1.6||wall.base>f.y+length*.11+1.8)continue;
        for(const [u,v] of tips){
          const x=f.x+u*Math.cos(f.heading)-v*Math.sin(f.heading),z=f.z+u*Math.sin(f.heading)+v*Math.cos(f.heading);
          if(!insideRing(x,z,wall.ring))continue;
          const a=last.x+u*Math.cos(last.heading)-v*Math.sin(last.heading),b=last.z+u*Math.sin(last.heading)+v*Math.cos(last.heading);
          if(!insideRing(a,b,wall.ring))return true;
        }
      }
      return false;
    }
  };
  return {
    get active(){return active},get loading(){return pending},
    get holding(){return pending||!!active},
    get position(){return active ? focus.set(active.f.x,active.f.y,active.f.z):null},
    nearby:query,
    departure,
    lineUp(){
      const start=departure();
      if(!start)return false;
      active.f=newAirlinerFlight(start);
      active.f.runway=start.runway;
      pose(active);view.pause();
      notice('已对准 '+start.ref+' 跑道 · 按住加油门');
      return true;
    },
    chart(layout,airport){
      const stands=standsAt(layout,airport);
      if(!leases.size)return stands;
      const parked=stands.filter(s=>!leases.has(s.key));
      for(const r of leases.values()){
        if(r===active)continue;
        const contains=airport==='SHA'?insideHongqiao:insidePvg;
        if(contains(r.f.x,r.f.z))parked.push(parkedPose(r));
      }
      return parked;
    },
    async apronPoint(stop){
      if(!passenger || !stop)return null;
      const {airport,ref}=stop;
      const stand=standsAt(await flightLayout(airport),airport).find(s=>s.ref===ref);
      if(closed||!stand)return null;
      const door=stand.door;
      const c=Math.cos(stand.yaw),s=Math.sin(stand.yaw);
      const point={x:door.x-5.6*c-3.1*s,y:door.y,z:door.z+5.6*s-3.1*c};
      point.heading=Math.atan2(door.x-point.x,point.z-door.z);
      return point;
    },
    startAtApron(point){
      if(!point||closed)return false;
      const hit=passenger.sample(point.x,point.z,point.y);
      if(!hit||Math.abs(hit.y-point.y)>1.1)return false;
      passenger.start({...point,y:hit.y,route:hit.road,d:hit.s??0,surface:hit.surface,
        speed:0,boat:null});
      return true;
    },
    interact(){
      if(pending)return true;
      if(active){
        const at=exitPoint(active);
        if(at)detach(at);else notice(airlinerCanExit(active.f)?'舱门外空间不足，请换个位置':'请着陆并刹停后下机');
        return true;
      }
      const nearby=query();if(!nearby?.ready)return false;
      void board(nearby.stand);return true;
    },
    step(dt,input){
      if(!active)return;
      const message=stepAirliner(active.f,input,dt,environment);
      timeout=Math.max(0,timeout-dt);
      if(message&&timeout===0){notice(message);timeout=1.6}
    },
    update(dt){
      if(!active)return;
      const {f,stand,lease}=active;
      pose(active);
      lease.group.visible=mode()!=='cockpit';
      view.setMode(mode());view.update(f,dt);
      passenger.follow?.(f);
      footTarget??={player:true,parked:true,d:0,airliner:true};
      Object.assign(footTarget,{x:f.x,y:f.y,z:f.z,heading:f.heading,speed:f.speed,
        airlinerName:stand.name,flight:{y:f.y,landed:f.landed}});
      return footTarget;
    },
    audio(){if(active)voice.update(active.f,mode()==='cockpit')},
    setNight(value){for(const r of leases.values())r.lease.setNight(value)},
    pause(){voice.quiet();view?.pause();++ticket;pending=false},
    reset(){
      ++ticket;pending=false;
      if(active)detach(null);
      for(const r of leases.values()){r.lease.group.removeFromParent();r.lease.release()}
      leases.clear();
    },
    dispose(){closed=true;this.reset();voice.dispose()}
  };
}
