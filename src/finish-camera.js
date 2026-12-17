import { MathUtils, Vector3 } from 'three';
import { finishCuts } from './finish-drive.js';

// Fixed focal lengths and a level horizon. Cuts are timed in display seconds.
const lenses = [42, 48, 32];
const clamp = MathUtils.clamp;
function rivalInView(player, racers, from, to) {
  for (const rival of racers ?? []) {
    if (rival === player) continue;
    const x = from.x - rival.x, z = from.z - rival.z;
    if (Math.abs(x) + Math.abs(z) > 38) continue;
    // Test the line of sight against an oriented envelope around the body.
    const cos = Math.cos(rival.heading), sin = Math.sin(rival.heading);
    const w = rival.car.width * .58, l = rival.car.length * .55;
    const h = (rival.car.height ?? (rival.car.twoWheeler ? 1.65 : 1.36)) * .53;
    const ax = (x * cos + z * sin) / w, az = (z * cos - x * sin) / l;
    const ay = (from.y - (rival.flight?.y ?? rival.road.y) - h) / h;
    const dx = to.x - from.x, dz = to.z - from.z;
    const bx = (dx * cos + dz * sin) / w, bz = (dz * cos - dx * sin) / l, by = (to.y - from.y) / h;
    const t = MathUtils.clamp(-(ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz), 0, 1);
    if ((ax + bx * t) ** 2 + (ay + by * t) ** 2 + (az + bz * t) ** 2 < 1) return true;
  }
  return false;
}

export function createFinishCamera(camera, vehicle, wallClearance) {
  const rig = vehicle.userData.car, size = rig.dimensions;
  const height = Math.max(size.y, (rig.riderHelmet?.position.y ?? 0) + .17);
  const closeRange=Math.max(4.5,size.z*1.46,size.x*2.65);
  const scale=Math.max(1,size.z/4.8,size.x/3.4);
  const body=new Vector3(), eye=new Vector3(), aim=new Vector3(), candidate=new Vector3();
  let lastShot=-1,lastTime=-1,lastAspect,side=1;

  function bedAt(course,d,road) {
    const station=course?.sectionStation?.(d) ?? d;
    return course?.at?.(station) ?? road;
  }
  function place(point,d,along,across,lift,shoulder,p,course,walls,out) {
    const road=bedAt(course,d,p.road);
    const s=course?.sectionStation?.(d+along) ?? d+along;
    const bed=course?.at?.(s);
    const tx=road.tx,tz=road.tz;
    out.set(point.x+tx*along-tz*across,point.y+lift,point.z+tz*along+tx*across);
    const tunnel=course?.inUnderpass?.(s), floor=bed?.y ?? road.y;
    const covered=tunnel && s>=tunnel.covered[0] && s<=tunnel.covered[1] && point.y<floor+tunnel.clearance;
    const edges=course?.roadEdges?.(s);
    if(bed && edges && (covered || ((shoulder || lift<4) && (p.flight?.height ?? 0)<2))){
      const lane=(out.z-bed.z)*bed.tx-(out.x-bed.x)*bed.tz;
      const desired=shoulder && !covered ? (across>0 ? edges[1]+1 : edges[0]-1) :
        clamp(lane,edges[0]+.6,edges[1]-.6);
      out.x-=bed.tz*(desired-lane);out.z+=bed.tx*(desired-lane);
    }
    out.y=Math.max(floor+.32,out.y);
    if(covered) out.y=clamp(out.y,floor+.32,floor+tunnel.clearance-.32);
    body.set(point.x,point.y+height*.52,point.z);
    const clear=wallClearance(body,out,walls);
    out.lerp(body,1-clear);
    return clear;
  }

  function tripod(p,time,course,walls,racers,previewAt) {
    const passTime=time+(finishCuts[1]-time)*.78,leadTime=Math.max(time,passTime-.36);
    function predict(t){
      if(previewAt)return previewAt(t);
      const travel=Math.abs(p.speed??0)*(t-time);
      return {x:p.x+p.road.tx*travel,y:p.flight?.y??p.road.y,z:p.z+p.road.tz*travel,d:p.d+travel};
    }
    const pass=predict(passTime),approach=predict(leadTime);
    const dx=approach.x-pass.x,dz=approach.z-pass.z;
    const fraction=Math.min(1,8*scale/Math.max(.01,Math.hypot(dx,dz)));
    aim.set(pass.x+dx*fraction,pass.y+height*.55+(approach.y-pass.y)*fraction,pass.z+dz*fraction);
    let best=-Infinity;
    for(const sign of [-1,1]){
      const clear=place(pass,pass.d,0,sign*(size.x*.5+2.7),1.35,true,p,course,walls,candidate);
      const score=clear-(rivalInView(p,racers,body,candidate) ? .45 : 0)-.001*candidate.distanceTo(body);
      if(score>best){best=score;eye.copy(candidate);}
    }
    camera.position.copy(eye);camera.lookAt(aim);
  }

  return function updateFinish(p,time,walls,course,racers,previewAt){
    const index=time<finishCuts[0]?0:time<finishCuts[1]?1:2;
    const cut=index!==lastShot || time<lastTime;
    if(index===1){
      if(cut)tripod(p,time,course,walls,racers,previewAt);
    }else{
      const drone=index===2, start=drone ? finishCuts[1] : 0;
      const u=clamp((time-start)/(finishCuts[index]-start),0,1);
      const blend=u*u*(3-2*u);
      const along=drone ? -(26+13*blend)*scale : closeRange*(1.52-.52*blend);
      const across=Math.abs(along)*(drone ? .26 : .28);
      const lift=height*.52+Math.abs(along)*(drone ? .26 : .091);
      // Track the actual road tangent. A straight rail through a hairpin would
      // leave the vehicle behind or take the camera through the corner building.
      if(cut){
        let best=-Infinity;
        for(const trial of [1,-1,0]){
          const clear=place(vehicle.position,p.d,along,trial*across,lift,false,p,course,walls,candidate);
          const score=clear-(trial===0?.12:0)-(rivalInView(p,racers,body,candidate)?.35:0);
          if(score>best){best=score;side=trial;}
        }
      }
      const clear=place(vehicle.position,p.d,along,side*across,lift,false,p,course,walls,eye);
      if(clear<.60){
        // Narrow courtyards can hide the chosen side later in the shot.
        // An in-lane follow position keeps the lens clear of the body.
        if(place(vehicle.position,p.d,along,0,lift,false,p,course,walls,candidate)>clear) eye.copy(candidate);
      }
      camera.position.copy(eye);
      camera.lookAt(body);
    }
    if(cut || camera.aspect!==lastAspect){
      const tan=Math.tan(MathUtils.degToRad(lenses[index]/2));
      camera.near=.08;
      camera.fov=Math.min(104,MathUtils.radToDeg(2*Math.atan(tan/Math.max(.15,Math.min(1,camera.aspect)))));
      camera.updateProjectionMatrix();lastAspect=camera.aspect;
    }
    lastShot=index;lastTime=time;
    return index;
  };
}
