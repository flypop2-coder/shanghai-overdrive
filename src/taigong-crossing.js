import {CatmullRomCurve3,Vector3} from 'three';
import {sailPath,gongping,taitong} from './taigong-site.js';

// Resample the mapped bends by distance. Shorten the first and last legs to
// allow for the length of the ferry against each passenger gate.
let route;
const clamp=(x,l,h)=>Math.max(l,Math.min(x,h));
function build(){
  const curve=new CatmullRomCurve3(sailPath.map(([x,z])=>new Vector3(x,0,z)),false,'centripetal');
  curve.arcLengthDivisions=2048;
  const length=curve.getLength(),count=Math.ceil(length/1.5),ds=length/count;
  const path=curve.getSpacedPoints(count);
  const date=[0],yaw=[],speed=[];
  const point=i=>path[clamp(i,0,count)];
  for(let i=0;i<=count;i++){
    const a=point(i-4),b=point(i+4);
    const weight=clamp(Math.min(i,count-i)*ds/10,0,1);
    const heading=i<count/2?gongping.yaw:taitong.yaw;
    yaw.push(heading+(Math.atan2(b.x-a.x,b.z-a.z)-heading)*weight);
  }
  for(let i=0;i<=count;i++){
    const bend=Math.abs(yaw[Math.min(count,i+6)]-yaw[Math.max(0,i-6)])/(12*ds);
    const v=Math.min(4.11,Math.sqrt(.45/(bend+.0001)),Math.sqrt(Math.min(i,count-i)*ds*1.32));
    speed.push(v);
    if(i)date.push(date[i-1]+2*ds/(v+speed[i-1]));
  }
  return {path,yaw,ds,speed,date,length,duration:date[count]};
}
export function crossing(){
  return route??=build();
}
export function sailAt(t,reverse=false,rate=1){
  const {duration,path,date,speed,yaw,ds}=crossing();
  const time=clamp(reverse?duration-t*rate:t*rate,0,duration);
  let a=0,b=date.length-1;
  while(b-a>1){
    const m=(a+b)>>1;
    if(date[m]>time)b=m;else a=m;
  }
  const dt=time-date[a],v=speed[a]+(speed[b]-speed[a])*dt/(date[b]-date[a]);
  const u=dt*(v+speed[a])/(2*ds);
  return {x:path[a].x+u*(path[b].x-path[a].x),z:path[a].z+u*(path[b].z-path[a].z),
    yaw:yaw[a]+u*(yaw[b]-yaw[a]),velocity:v*rate*(reverse?-1:1)};
}

// Test candidate departure times against the actual simulated fleet. Its
// longitudinal motion is deterministic, including the two turning reaches.
// Reserve a disc round the ferry and a capsule round each merchant vessel.
export function scheduleCrossing(time,reverse,clear){
  const {duration}=crossing();
  for(let delay=0;delay<=320;delay+=4){
    for(const rate of [1,.93,.86,.78,.69]){
      let free=true;
      for(let t=0;t<duration/rate;t+=.75){
        const {x,z}=sailAt(t,reverse,rate);
        if(!clear(time+delay+t,x,z,33)){free=false;break;}
      }
      if(free)return {delay,rate,duration:duration/rate};
    }
  }
  return null;
}
