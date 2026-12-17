import {BoxGeometry,Mesh,MeshLambertMaterial} from 'three';
import {gongping,taitong} from './taigong-site.js';
import {sailAt,scheduleCrossing} from './taigong-crossing.js';
import {ferryModel,lower,upper,cabinFloor} from './taigong-boat.js';
import {setVesselFrame} from './vessel-decks.js';
import {makeWake} from './huangpu-traffic.js';

const ports=[gongping,taitong],names=['公平路','泰同栈'];
const distance=(p,q)=>Math.hypot(p.x-q[0],p.z-q[1]);
const heading=(dx,dz)=>Math.atan2(dx,-dz);
export function nearFerry(p){
  return ports.some(f=>distance(p,f.gate)<290);
}

export function createTaigong(parent,driver,race,traffic,focus){
  const model=ferryModel(),launch=model.group,foot=driver.foot;
  const boat={kind:'taigong',launch,ready:true};
  const wake=makeWake(26.8);
  const ramp=new Mesh(new BoxGeometry(),new MeshLambertMaterial({color:0x777e83}));
  ramp.name='泰公线 · 登船过渡板';
  parent.add(launch,wake,ramp);
  let dock=distance(focus,gongping.gate)<distance(focus,taitong.gate)?0:1;
  let trip=null,assist=null,time=0,fast=false;
  function local(p){
    const b=boat.frame,x=p.x-b.x,z=p.z-b.z;
    return [b.cos*x-b.sin*z,p.y-b.y,b.sin*x+b.cos*z];
  }
  function world([x,y,z]){
    const b=boat.frame;
    return {x:b.x+b.cos*x+b.sin*z,y:b.y+y,z:b.z+b.cos*z-b.sin*x};
  }
  const riding=()=>foot.boat===boat;
  // The dedicated service is not a generic tender destination or helipad.
  // Only the actual passenger receives these two storeys as moving floors.
  const oldWalk=traffic.decks.walk;
  function walk(x,z,y){
    if(!riding())return oldWalk(x,z,y);
    const [u,h,v]=local({x,y,z}),level=cabinFloor(u,v,h);
    if(level==null||Math.abs(level-h)>.33)return null;
    return {boat,y:boat.frame.y+level,surface:'deck',road:null,s:0};
  }
  traffic.decks.walk=walk;

  function atGate(index){
    const f=ports[index];
    return driver.state==='walking'&&!foot.boat&&Math.abs(foot.y-.36)<.22&&distance(foot,f.gate)<3.38;
  }
  function menu(){
    if(assist)return {label:null,options:[]};
    if(!trip&&atGate(dock))return {label:'泰公线',options:[['ferry-board','登船去'+names[1-dock]+'渡口']]};
    if(!riding()){
      if(!atGate(1-dock))return null;
      if(!trip)return {label:'泰公线',options:[['ferry-call','从'+names[dock]+'渡口调船']]};
      const seconds=Math.ceil((trip.end-time)/(fast?4:1));
      return {label:'接船 '+seconds+'秒',options:[['ferry-rate',fast?'恢复正常航速':'四倍速接船']]};
    }
    const upstairs=local(foot)[1]>(lower+upper)/2;
    const options=[];
    if(!trip)options.push(['ferry-leave','下船到'+names[dock]+'渡口'],['ferry-return','乘回'+names[1-dock]+'渡口']);
    options.push(['ferry-level',upstairs?'下楼到一层':'上楼看江景']);
    if(trip)options.push(['ferry-rate',fast?'恢复正常航速':'四倍速过江']);
    const label=trip?(fast?'4× ':'')+(time<trip.start?'待发 ':'至'+names[1-dock]+' ')+
      Math.ceil(Math.max(0,(time<trip.start?trip.start:trip.end)-time)/(fast?4:1))+'秒':'泰公线 · 靠岸';
    return {label,options};
  }
  function depart(){
    const plan=scheduleCrossing(time,dock===1,traffic.crossingClear);
    if(!plan){race.notice('航道繁忙，稍后可再选返航');return;}
    const start=time+plan.delay;
    trip={...plan,start,end:start+plan.duration};
    fast=false;
    race.notice(!riding()?'渡船已调往'+names[1-dock]+'渡口':plan.delay?'等待过往船只 · '+plan.delay+' 秒后开航':'开往'+names[1-dock]+'渡口 · 可上楼看江景');
  }
  function guide(type){
    const [x,y,z]=local(foot),f=ports[dock],end=-f.sign;
    const path=[[x,y,z]];
    const add=(x,y,z)=>path.push([x,y,z]);
    const gateZ=end*13.35;
    // Boarding and alighting use the actual end facing the pontoon.
    if(type==='board'){
      add(0,'shore',end*16.84);add(0,'shore',end*15.94);
      add(0,lower,gateZ);add(0,lower,end*10.18);
    }else{
      const stair=x>=2.31&&x<=3.68&&z>=-3.2&&z<=2.4,high=y>(upper+lower)/2;
      if(type==='leave'||high){
        if(!stair&&high){
          // Reach the central aisle before passing the rows of seats.
          add(0,upper,z);
          add(0,upper,3.43);add(3.02,upper,3.43);add(3.02,upper,2.4);
        }
        if(high||stair){
          add(3.02,lower,-3.2);add(3.02,lower,-3.91);add(0,lower,-3.91);
        }else add(0,lower,z);
        if(type==='leave'){
          add(0,lower,gateZ);add(0,'shore',end*15.94);add(0,'shore',end*(14.5+Math.abs(f.outer-(dock===0?5.6:0))));
        }
      }else{
        if(!stair){add(0,lower,z);add(0,lower,-3.91);add(3.02,lower,-3.91);add(3.02,lower,-3.2);}
        add(3.02,upper,2.4);add(3.02,upper,3.43);add(0,upper,3.43);
        add(0,upper,dock===0?10.32:-10.32);
      }
    }
    assist={type,path,offset:0};
    driver.inTender=true;driver.velocity.set(0,0,0);
    driver.traversal?.reset();
    Object.assign(foot,{route:null,d:0,speed:0});
  }

  function action(key){
    if(assist||driver.state!=='walking')return;
    if(key==='ferry-call'&&!trip&&atGate(1-dock))depart();
    else if(key==='ferry-board'&&!trip&&atGate(dock))guide('board');
    else if(key==='ferry-rate'&&trip&&(riding()||atGate(1-dock)))fast=!fast;
    else if(riding()){
      if(key==='ferry-level')guide('level');
      if(key==='ferry-leave'&&!trip)guide('leave');
      if(key==='ferry-return'&&!trip)depart();
    }
  }
  function handoff(dt){
    if(!assist)return;
    const {type,path}=assist;
    const pos=([x,y,z])=>world([x,y==='shore'?.36-boat.frame.y:y,z]);
    assist.offset+=dt*2.58;
    while(path.length>1){
      const a=pos(path[0]),b=pos(path[1]),dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
      const l=Math.hypot(dx,dy,dz);
      if(l<.001||assist.offset>=l){assist.offset-=l;path.shift();continue;}
      const t=assist.offset/l;
      Object.assign(foot,{x:a.x+t*dx,y:a.y+t*dy,z:a.z+t*dz,heading:heading(dx,dz),speed:2.58});
      return;
    }
    Object.assign(foot,pos(path[0]),{speed:0});
    driver.inTender=false;assist=null;
    if(type==='leave'){
      const f=ports[dock];
      Object.assign(foot,{x:f.gate[0],z:f.gate[1],y:.36,boat:null,surface:'paving'});
      race.notice('已到'+names[dock]+'渡口');
    }else{
      foot.boat=boat;foot.surface='deck';
      if(type==='board'){
        driver.initialWalkHeading=foot.heading;
        driver.initialOrbitY=.37;driver.initialOrbitDistance=2.38;
        depart();
      }
      if(type==='level'&&foot.y>boat.frame.y+upper-.1){
        const aim=dock===0?[-50,-1410]:[-270,-2750];
        driver.initialWalkHeading=foot.heading=heading(aim[0]-foot.x,aim[1]-foot.z);
        driver.initialOrbitDistance=2.68;driver.initialOrbitY=.12;
      }
    }
  }
  function updateWake(p,tide,t){
    wake.visible=!!trip&&Math.abs(p.velocity)>.28;
    if(!wake.visible)return;
    const {position}=wake.geometry.attributes;
    const dir=dock===0?1:-1;
    const axis=boat.frame,scale=wake.userData.wakeScale;
    for(let i=0;i<position.count;i+=2){
      const along=145*i/(position.count-2)*scale;
      const back=Math.max(0,along-12.4);
      const old=sailAt(t-back/Math.max(1,Math.abs(p.velocity)),dock===1,trip.rate);
      const c=Math.cos(old.yaw),s=Math.sin(old.yaw);
      const x=old.x+Math.max(0,12.4-along)*axis.sin*dir;
      const z=old.z+Math.max(0,12.4-along)*axis.cos*dir;
      const w=Math.min(2+along*.34,2+Math.max(0,t*3.5-back)*.7);
      position.setXYZ(i,x+w*c,0,z-w*s);position.setXYZ(i+1,x-w*c,0,z+w*s);
    }
    position.needsUpdate=true;
    wake.position.y=tide+.025;
    wake.material.uniforms.speed.value=Math.min(1,Math.abs(p.velocity)/4);
    wake.material.uniforms.clock.value=time;
  }
  function update(seconds,tide){
    time=seconds;
    if(trip&&time>=trip.end){
      dock=1-dock;trip=null;fast=false;
      if(riding()||atGate(dock))race.notice('已靠'+names[dock]+'渡口 · 点「泰公线」'+(riding()?'下船':'登船'));
    }
    const f=ports[dock],t=trip?time-trip.start:0;
    const p=trip?sailAt(t,dock===1,trip.rate):{x:f.berth[0],z:f.berth[1],yaw:f.yaw,velocity:0};
    launch.position.set(p.x,tide,p.z);launch.rotation.y=p.yaw;
    setVesselFrame(boat,launch,seconds);
    updateWake(p,tide,t);
    if(!riding()&&trip&&!atGate(1-dock))fast=false;
    model.openGate(!trip?-f.sign:0);
    ramp.visible=!trip;
    if(ramp.visible){
      const a=f(0,f.outer-f.sign*1.44),b=f(0,f.outer+f.sign*1.15),dy=tide+lower-.36;
      ramp.position.set((a[0]+b[0])/2,.326+dy/2,(a[1]+b[1])/2);
      ramp.rotation.set(-Math.atan2(dy*f.sign,2.59),f.yaw,0,'YXZ');
      ramp.scale.set(3.46,.077,Math.hypot(2.59,dy));
    }
  }
  return {boat,update,menu,action,handoff,
    multiplier:()=>fast&&trip?4:1,
    setNight(value){model.setNight(value);wake.material.uniforms.night.value=Number(!!value);},
    dispose(){
      if(assist)driver.inTender=false;
      if(riding())foot.boat=null;
      traffic.decks.walk=oldWalk;
      model.release();
      for(const mesh of [wake,ramp]){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();}
    },
  };
}
