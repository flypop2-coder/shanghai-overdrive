import * as T from 'three';
import { Batch, linear } from './city-geometry.js';
import survey from './nanpu-approaches.json' with {type:'json'};

export const nanpuApproachRange = [3540, 7520];
export function nanpuSupportsOwned(course, s) {
  return !!course.data.bridgeSurvey && s >= nanpuApproachRange[0] && s <= nanpuApproachRange[1];
}
const concrete=linear('#aaa696'), soffit=linear('#99998f'), edge=linear('#c1bbab'), bearing=linear('#454749');
const upper=linear('#514f4b'), light=linear('#ffc18b');
function ringFaces(batch,lower,upper,color) {
  for(let i=0;i<lower.length;i++){
    const j=(i+1)%lower.length;batch.quad(lower[i],lower[j],upper[j],upper[i],color);
  }
}
export function addNanpuApproaches(scene, night) {
  const root = new T.Group();root.name='南浦大桥 · 浦西螺旋与浦东引桥';scene.add(root);
  const structure=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const strips=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const ends=[{concrete:new Batch(),lights:new Batch()},{concrete:new Batch(),lights:new Batch()}];
  for(const rows of survey.runs){
    const batch=ends[Number(rows[0][0]>80000)],beam=batch.concrete;
    let previous;
    for(const row of rows){
      const [x,z,xx,zz,y]=row.map(n=>n/100), width=Math.hypot(xx-x,zz-z);
      // Taper the box girder into the abutment at the low end. A full
      // 1.78 m section here ran through traffic on Zhongshan South Rd.
      const depth=Math.max(.14,Math.min(1.78,y-3.55));
      const point=(across,dy)=>[x+(xx-x)*across,y+Math.max(-depth,dy),z+(zz-z)*across];
      const inset=Math.min(.23,1.45/Math.max(width,1));
      const cross=[point(0,-.09),point(0,-.48),point(inset,-.65),point(inset+.048,-1.78),
        point(1-inset-.048,-1.78),point(1-inset,-.65),point(1,-.48),point(1,-.09)];
      if(previous){
        for(let k=0;k+1<cross.length;k++) beam.quad(previous[k],cross[k],cross[k+1],previous[k+1],k===3?soffit:concrete);
        // The waterproofing is visible from above until a distant map tile supplies the asphalt.
        beam.quad(previous[0],cross[0],cross[7],previous[7],upper);
        for(const side of [0,1]){
          const a=side?6:1,b=side?7:0;
          const lip=(q,t)=>q[a].map((v,k)=>v+(q[b][k]-v)*t);
          if(y>7){const push=(p)=>[p[0]+(side?1:-1)*(xx-x)/width*.018,p[1],p[2]+(side?1:-1)*(zz-z)/width*.018];
            batch.lights.quad(push(lip(previous,.40)),push(lip(cross,.40)),push(lip(cross,.74)),push(lip(previous,.74)),light);}
        }
      }
      previous=cross;
    }
  }
  for(const [x,z,y,tx,tz,half,offset] of survey.piers){
    const batch=ends[Number(x>800)].concrete;
    const ring=(u,h,w,l,corner)=>[[w-corner,l],[w,l-corner],[w,-l+corner],[w-corner,-l],[-w+corner,-l],[-w,-l+corner],[-w,l-corner],[-w+corner,l]]
      .map(([a,b])=>[x-(u+a)*tz+b*tx,h,z+(u+a)*tx+b*tz]);
    const neck=ring(0,y-3.22,1.05,.87,.23), shoulder=ring(-offset,y-2.48,half*.73,.97,.19);
    ringFaces(batch,ring(0,-.34,1.16,.98,.24),neck,soffit);
    ringFaces(batch,neck,shoulder,concrete);
    const cap=ring(-offset,y-2.10,half*.73,.97,.19);
    ringFaces(batch,shoulder,cap,edge);
    for(let i=1;i<cap.length-1;i++)batch.tri(cap[0],cap[i],cap[i+1],concrete);
    for(const side of [-1,1]){
      const u=side*half*.43-offset;
      ringFaces(batch,ring(u,y-2.10,.55,.51,.02),ring(u,y-1.72,.55,.51,.02),bearing);
    }
  }
  for(const end of ends){for(const [b,m] of [[end.concrete,structure],[end.lights,strips]]){
    const mesh=b.mesh(m);if(mesh){mesh.receiveShadow=m===structure;root.add(mesh);}
  }}
  function setNight(on){strips.color.setScalar(on?1.85:.32);structure.emissive.setHex(on?0x28201c:0);}
  setNight(night);return setNight;
}
