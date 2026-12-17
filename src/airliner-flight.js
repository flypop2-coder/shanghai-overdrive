import {runwayAt} from './pvg-map.js';

// Game handling in metres, seconds and radians. The wheel reference stays
// fixed to the aircraft model's front gear when it is parked.
const profiles={
  a320:[60,215,5.4], b738:[63,222,5.2], a359:[69,245,4.5], b77w:[73,248,4.2],
};
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const approach=(v,w,rate,dt)=>v+(w-v)*-Math.expm1(-rate*dt);
export const apronLevel=.232;
const runwayLevel=.255;
export const rotationKmh=kind=>Math.ceil(profiles[kind][0]*3.6);

// Optional game shortcut. Compare both ends, keeping the whole aircraft
// past any displaced threshold and pointing down the actual centreline.
export function runwayStart(f,runways,occupied=()=>false) {
  if(!airlinerCanExit(f))return null;
  let best=null,cost=Infinity;
  const current=runwayAt(runways,f.x,f.z);
  for(const r of current?[current]:runways)for(let i=0;i<2;i++){
    const a=i?r.b:r.a,b=i?r.a:r.b,dx=b[0]-a[0],dz=b[1]-a[1];
    const offset=(85+(r.thresholdOffsets?.[i]??0))/Math.hypot(dx,dz);
    const x=a[0]+offset*dx,z=a[1]+offset*dz;
    const distance=Math.hypot(x-f.x,z-f.z);
    if(distance>=cost||occupied(x,z))continue;
    cost=distance;
    best={x,z,y:runwayLevel,yaw:-Math.atan2(dx,-dz),kind:f.kind,runway:r,ref:r.ref.split('/')[i]};
  }
  return cost<6?null:best;
}

export function airlinerGuidance(f){
  if(!f.landed)return f.runway?'跑道 '+f.runway.ref+' 上空':'空中巡航';
  if(f.runway){
    const speed=rotationKmh(f.kind);
    return f.speed*3.6>=speed?'可以抬头起飞':'加油门至 '+speed+' km/h · 按住抬头';
  }
  if(airlinerCanExit(f))return '倒推滑行或移至跑道';
  return f.speed<0?'松开倒推 · 刹车停稳':'滑向跑道';
}

export function newAirlinerFlight(stand) {
  return {kind:stand.kind,x:stand.x,y:stand.y,z:stand.z,heading:-stand.yaw,pitch:0,roll:0,
    speed:0,verticalSpeed:0,thrust:0,landed:true,floor:stand.y,turn:0,runway:null,
    home:{x:stand.x,y:stand.y,z:stand.z,yaw:stand.yaw}};
}
export function airlinerCanExit(f) {
  return f.landed && Math.abs(f.speed)<.45 && f.thrust<.13;
}

export function stepAirliner(f,input,dt,ground) {
  if(!(dt>0))return;
  const [rotation,limit,accel]=profiles[f.kind];
  const gas=!!input.gas,brake=!!(input.brakeReverse||input.brake||input.handbrake);
  const steering=clamp((Number(!!input.right)-Number(!!input.left)) || input.tilt || 0,-1,1);
  f.thrust=approach(f.thrust,gas&&!brake?1:0,gas?1.4:2.3,dt);
  f.turn=approach(f.turn,steering,3.5,dt);
  const lift=input.ascend?1:input.descend?-1:0;
  const previous={x:f.x,z:f.z,heading:f.heading};
  if(f.landed) {
    f.runway=ground.runwayAt(f.x,f.z);
    const reverse=input.reverse&&!gas&&!brake && f.speed<.6;
    if(reverse) f.speed=approach(f.speed,-3.8,1.05,dt);
    else {
      const resistance=.28+.00028*f.speed*f.speed+(brake?6.6:0);
      const sign=Math.sign(f.speed);
      const rolling=sign*Math.max(0,Math.abs(f.speed)-resistance*dt);
      f.speed=clamp(rolling+f.thrust*accel*dt,-4,rotation*1.62);
    }
    const nimble=f.kind==='a320'||f.kind==='b738';
    f.heading+=f.turn*f.speed/(nimble?14:23)/(1+(Math.abs(f.speed)/10)**1.8)*dt;
    f.pitch=approach(f.pitch,lift>0 && f.runway ? .12*clamp((f.speed/rotation-.70)/.30,0,1) : 0,1.8,dt);
    if(lift>0 && f.speed>rotation && f.pitch>.055 && f.runway) {
      f.landed=false;f.verticalSpeed=Math.max(2,f.speed*.055);
    }
  } else {
    f.speed=clamp(f.speed+(f.thrust*accel*(1-(f.speed/limit)**2)-.22-.000014*f.speed*f.speed-
      7.9*Math.sin(f.pitch)-(brake?2.6:0))*dt,rotation*.60,limit);
    const stall=clamp((rotation*.94-f.speed)/(rotation*.32),0,1);
    f.roll=approach(f.roll,-f.turn*.58,1.15,dt);
    f.heading-=9.81*Math.tan(f.roll)/Math.max(25,f.speed)*dt;
    f.pitch=approach(f.pitch,lift*(lift>0?.215:.18)-stall*.16,1.12,dt);
    f.verticalSpeed=approach(f.verticalSpeed,Math.sin(f.pitch)*f.speed-10*stall,1.45,dt);
    f.y=clamp(f.y+f.verticalSpeed*dt,f.floor,2800);
  }
  f.x+=Math.sin(f.heading)*f.speed*Math.cos(f.pitch)*dt;
  f.z-=Math.cos(f.heading)*f.speed*Math.cos(f.pitch)*dt;
  const runway=ground.runwayAt(f.x,f.z);
  const floor=runway ? runwayLevel : apronLevel;
  if(f.landed)f.y=f.floor=floor;
  if(ground.blocked?.(f,previous) || (!f.landed && f.y<=apronLevel+.02 && !runway)) {
    if(!f.landed){
      Object.assign(f,newAirlinerFlight({...f.home,kind:f.kind}));
      return '已返回出发机位';
    }
    Object.assign(f,previous);f.speed=0;f.thrust=0;
    return '前方通行空间不足';
  }
  if(!f.landed && f.y<=floor+.07 && f.verticalSpeed<=0 && runway) {
    f.y=f.floor=floor;f.verticalSpeed=f.roll=f.pitch=0;f.landed=true;
    return '已接地 · 按住刹车减速';
  }
  f.runway=runway;
}
