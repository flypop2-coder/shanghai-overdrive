import {exhibitMassKg} from './exhibit-masses.js';

// Operating masses (kg) for the traffic variants with representative loads.
// The race fleet shares the model-specific weights used by the garage.
const trafficMass = {'road-bicycle':10,'city-bus':13500};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const cross=(x,z,nx,nz)=>x*nz-z*nx;
const properties=new WeakMap();
function body(r) {
  const car=r.car;
  let p=properties.get(car);
  if(!p){
    const mass=car.massKg ?? ((trafficMass[car.id] ?? exhibitMassKg(car.id)) + 75);
    p={invMass:1/mass,invInertia:12/(mass*(car.length**2+car.width**2))};
    properties.set(car,p);
  }
  return p;
}

function axes(r) {
  const s=Math.sin(r.heading),c=Math.cos(r.heading);
  return [[c,s,r.car.width/2],[s,-c,r.car.length/2]];
}
function radius(frame,nx,nz) {
  return Math.abs(frame[0][0]*nx+frame[0][1]*nz)*frame[0][2]+Math.abs(frame[1][0]*nx+frame[1][1]*nz)*frame[1][2];
}
// The incident face is clipped against the ends and plane of the reference
// face. A flat bumper then acts at the middle of the shared patch, whereas
// first contact at a leading corner has a genuine moment arm.
function face(r,frame,nx,nz) {
  const d0=frame[0][0]*nx+frame[0][1]*nz,d1=frame[1][0]*nx+frame[1][1]*nz;
  const i=Math.abs(d0)>Math.abs(d1)?0:1;
  const [ux,uz,extent]=frame[i],[tx,tz,half]=frame[1-i];
  const sign=Math.sign(i===0?d0:d1);
  return {x:r.x+ux*sign*extent,z:r.z+uz*sign*extent,tx,tz,half};
}
function patch(incident,ref,nx,nz) {
  const dx=incident.x-ref.x,dz=incident.z-ref.z;
  let lo=-incident.half,hi=incident.half;
  const tangent=incident.tx*ref.tx+incident.tz*ref.tz,offset=dx*ref.tx+dz*ref.tz;
  if(Math.abs(tangent)>1e-9){
    const a=(-ref.half-offset)/tangent,b=(ref.half-offset)/tangent;
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
  }
  const slope=incident.tx*nx+incident.tz*nz,distance=dx*nx+dz*nz;
  if(Math.abs(slope)>1e-9){
    const edge=(.001-distance)/slope;
    if(slope>0)hi=Math.min(hi,edge);else lo=Math.max(lo,edge);
  }
  const u=clamp((lo+hi)*.5,-incident.half,incident.half);
  const x=incident.x+u*incident.tx,z=incident.z+u*incident.tz;
  const gap=(x-ref.x)*nx+(z-ref.z)*nz;
  return {x:x-nx*gap*.5,z:z-nz*gap*.5};
}
export function contactBetween(a,b) {
  const dx=b.x-a.x,dz=b.z-a.z,reach=(a.car.length+a.car.width+b.car.length+b.car.width)*.5;
  if(Math.abs(dx)>reach || Math.abs(dz)>reach || Math.abs((a.flight?.y??a.road?.y??0)-(b.flight?.y??b.road?.y??0))>1.7)return null;
  const aa=axes(a),bb=axes(b);
  let depth=Infinity,nx=0,nz=0,referenceA=true;
  for(const frame of [aa,bb])for(const [x,z] of frame){
    const offset=dx*x+dz*z,over=radius(aa,x,z)+radius(bb,x,z)-Math.abs(offset);
    if(over<0)return null;
    if(over<depth-1e-7){depth=over;const s=offset<0?-1:1;nx=x*s;nz=z*s;referenceA=frame===aa;}
  }
  const ref=referenceA?face(a,aa,nx,nz):face(b,bb,-nx,-nz);
  const inc=referenceA?face(b,bb,-nx,-nz):face(a,aa,nx,nz);
  return {...patch(inc,ref,referenceA?nx:-nx,referenceA?nz:-nz),nx,nz,depth};
}

export function velocityAt(r,x,z) {
  const h=r.heading+(r.rearSlip??0),s=Math.sin(h),c=Math.cos(h);
  const side=r.sideSpeed??0,omega=r.yawRate??0;
  // Resolve the chassis translation at its centre; yaw contributes only
  // through the lever arm to the contact patch.
  return {x:r.speed*s+side*c-omega*(z-r.z),z:-r.speed*c+side*s+omega*(x-r.x)};
}
function impulse(r,jx,jz,point) {
  const {invMass,invInertia}=body(r),h=r.heading+(r.rearSlip??0),s=Math.sin(h),c=Math.cos(h);
  r.speed+=(jx*s-jz*c)*invMass;
  r.sideSpeed=(r.sideSpeed??0)+(jx*c+jz*s)*invMass;
  const dw=cross(point.x-r.x,point.z-r.z,jx,jz)*invInertia;
  r.spin=(r.spin??0)+dw;
  r.yawRate=(r.yawRate??0)+dw;
}
function effective(r,p,nx,nz) {
  if(!r)return 0;
  const m=body(r),arm=cross(p.x-r.x,p.z-r.z,nx,nz);
  return m.invMass+arm*arm*m.invInertia;
}
// n points from a toward b. A missing b is an immovable road structure.
function solve(a,b,p,fixedA=false,dt=0) {
  const {nx,nz,x,z}=p;
  const va=velocityAt(a,x,z),vb=b?velocityAt(b,x,z):{x:0,z:0};
  const closing=(va.x-vb.x)*nx+(va.z-vb.z)*nz;
  if(closing<=0)return 0;
  const apply=(jx,jz)=>{if(!fixedA)impulse(a,-jx,-jz,p);if(b)impulse(b,jx,jz,p);};
  const inverse=(x,z)=>(fixedA?0:effective(a,p,x,z))+effective(b,p,x,z);
  // Deforming bodywork absorbs most of the normal energy. Suppress even
  // the small vehicle rebound at parking speeds and on sustained contact.
  const restitution=b ? .035*clamp((closing-1)/3,0,1):0;
  const effectiveMass=1/inverse(nx,nz);
  // A short compression interval distributes a bumper nudge over ticks.
  // Limit virtual crush travel at high closing speeds to keep shells in contact.
  const compressionTime=Math.min(Math.sqrt(effectiveMass/1.5e6),.16/closing);
  const fraction=b ? -Math.expm1(-dt/compressionTime) : 1;
  const normal=(1+restitution)*closing*effectiveMass*fraction;
  apply(normal*nx,normal*nz);
  const tx=-nz,tz=nx,after=velocityAt(a,x,z),other=b?velocityAt(b,x,z):{x:0,z:0};
  const slip=(after.x-other.x)*tx+(after.z-other.z)*tz;
  const limit=normal*(b ? .32 : .24);
  const drag=clamp(slip/inverse(tx,tz),-limit,limit);
  apply(drag*tx,drag*tz);
  return closing;
}

function separate(a,b,p,shift,fixedA) {
  const wa=fixedA?0:body(a).invMass,wb=body(b).invMass;
  const da=shift*wa/(wa+wb),db=shift-da;
  a.x-=p.nx*da;a.z-=p.nz*da;b.x+=p.nx*db;b.z+=p.nz*db;
}

export function collideVehicles(a,b,dt,{fixedA=false,traffic=false,keepSpeed=false}={}) {
  const p=contactBetween(a,b);
  if(!p)return null;
  if(traffic && !b.contactPath)b.contactPath={x:b.x,z:b.z,heading:b.heading};
  const speed=a.speed;
  const closing=solve(a,b,p,fixedA,dt);
  if(keepSpeed)a.speed=speed;
  // Geometric drift correction is separate from momentum. Bound its speed
  // so even a restored overlapping pose is released over several ticks.
  separate(a,b,p,Math.min(Math.max(0,p.depth-.004),12*dt),fixedA);
  return closing;
}

// A car sandwiched between two bumpers couples both constraints. Propagate
// their impulses along the line within this tick, before the next movement.
export function settleContactGroup(pairs,dt,fixed,keepSpeed) {
  const seen=new Set(),shared=new Set(),moved=new Set();
  for(const pair of pairs)for(const r of pair){
    if(seen.has(r))shared.add(r);
    seen.add(r);
  }
  const coupled=pairs.filter(([a,b])=>shared.has(a)||shared.has(b));
  for(let pass=0;pass<14 && coupled.length;pass++){
    let worst=0;
    for(let i=0;i<coupled.length;i++){
      const [a,b]=coupled[pass%2?i:coupled.length-1-i],p=contactBetween(a,b);
      if(!p || p.depth<=.008)continue;
      worst=Math.max(worst,p.depth);
      const speed=a.speed;
      solve(a,b,p,a===fixed,dt);
      if(a===keepSpeed)a.speed=speed;
      separate(a,b,p,Math.min(p.depth-.004,6*dt),a===fixed);
      if(a!==fixed)moved.add(a);
      moved.add(b);
    }
    if(worst<=.008)break;
  }
  return moved;
}

export function railImpulse(r,nx,nz,wall) {
  const inc=face(r,axes(r),nx,nz);
  let point;
  if(wall){
    const dx=wall.bx-wall.ax,dz=wall.bz-wall.az,len=Math.hypot(dx,dz);
    const ref={x:(wall.ax+wall.bx)/2,z:(wall.az+wall.bz)/2,tx:dx/len,tz:dz/len,half:len*.5};
    point=patch(inc,ref,-nx,-nz);
  }else{
    const slope=inc.tx*nx+inc.tz*nz;
    const u=Math.abs(slope)<.008?0:Math.sign(slope)*inc.half;
    point={x:inc.x+u*inc.tx,z:inc.z+u*inc.tz};
  }
  const closing=solve(r,null,{...point,nx,nz});
  if (closing>0 && !r.car.twoWheeler) {
    r.railRecovery=.35;
    // A bumper can straddle two short rail segments. A first impulse at
    // one corner must not spin the car around before the other one touches.
    const h=r.heading+(r.rearSlip??0);
    const headOn=Math.abs(Math.sin(h)*nx-Math.cos(h)*nz);
    const glancing=clamp((.98-headOn)/.28,0,1);
    const limit=1.65*glancing;
    const spin=clamp(r.spin,-limit,limit);
    r.yawRate+=spin-r.spin;
    r.spin=spin;
    const lateral=4.5*glancing;
    r.sideSpeed=clamp(r.sideSpeed,-lateral,lateral);
    // Absorb the remaining forward motion on near-square impacts, where
    // rotation of the first contact patch had taken most of the impulse.
    if (glancing<1 && Math.abs(r.speed)>1) r.speed*=glancing;
  }
  return closing*body(r).invMass/effective(r,point,nx,nz);
}

// Apply lateral tyre forces at the axles. Their sum changes lateral velocity,
// their moments arrest the spin. Each patch is limited by its share of μmg.
export function advanceContactMotion(r,dt,drifting=false,roadFriction=1.02) {
  let side=r.sideSpeed??0,omega=r.spin??0;
  const recovery=Math.min(dt,r.railRecovery??0);
  if(recovery)r.railRecovery-=recovery;
  if(!side && !omega)return;
  const baseYaw=(r.yawRate??0)-omega;
  const rear=r.axles?.rearZ??(r.car.wheelbase??r.car.length*.61)/2;
  const front=(r.axles?.wheelbase??r.car.wheelbase??r.car.length*.61)-rear;
  const mu=clamp((r.car.grip??91)/91,.65,1.35)*roadFriction*(drifting ? .59 : 1);
  const ratio=body(r).invInertia/body(r).invMass;
  const oldSide=side,oldSpin=omega;
  for(const arm of [front,-rear]){
    const share=(arm>0?rear:front)/(front+rear);
    const dv=clamp(-(side+omega*arm)/(1+arm*arm*ratio),-mu*9.81*share*dt,mu*9.81*share*dt);
    side+=dv;omega+=dv*arm*ratio;
  }
  if(recovery){
    omega*=Math.exp(-12*recovery);
    side*=Math.exp(-7*recovery);
  }
  if(Math.abs(side)<.002 && Math.abs(omega)<.002)side=omega=0;
  const h=r.heading+(r.rearSlip??0),travel=(oldSide+side)*dt*.5;
  r.x+=Math.cos(h)*travel;r.z+=Math.sin(h)*travel;
  const angle=(oldSpin+omega)*dt*.5,c=Math.cos(angle),s=Math.sin(angle),forward=r.speed;
  r.heading+=angle;
  // Changing chassis orientation does not rotate its linear momentum in space.
  r.speed=forward*c+side*s;r.sideSpeed=side*c-forward*s;
  if(Math.abs(r.sideSpeed)<1e-7)r.sideSpeed=0;
  r.spin=omega;r.yawRate=baseYaw+omega;
}

// Traffic AI advances a guide point on its lane. Carry the displaced body
// between ticks, then let a moving driver ease back to that guide line.
export function followContactPath(r,pose,dt) {
  const old=r.contactPath;
  if(!old){r.x=pose.x;r.z=pose.z;r.heading=pose.heading;return;}
  const offset=Math.atan2(Math.sin(r.heading-old.heading),Math.cos(r.heading-old.heading));
  const dx=pose.x-old.x,dz=pose.z-old.z,c=Math.cos(offset),s=Math.sin(offset);
  r.x+=dx*c-dz*s;r.z+=dx*s+dz*c;r.heading=pose.heading+offset;
  r.yawRate=r.spin??0;
  advanceContactMotion(r,dt);
  if(!r.parked && Math.abs(r.spin??0)<.15 && Math.abs(r.sideSpeed??0)<.6){
    const x=pose.x-r.x,z=pose.z-r.z,distance=Math.hypot(x,z),travel=Math.hypot(dx,dz);
    const gain=Math.min(1,travel*.30/Math.max(.001,distance),dt*1.4);
    r.x+=x*gain;r.z+=z*gain;
    r.heading+=clamp(Math.atan2(Math.sin(pose.heading-r.heading),Math.cos(pose.heading-r.heading)),-travel*.08,travel*.08);
    if(distance<.012 && Math.abs(offset)<.002 && !r.spin && !r.sideSpeed){r.contactPath=null;}
  }
  Object.assign(old,{x:pose.x,z:pose.z,heading:pose.heading});
}

// Parking walls include curved fixtures and jambs. Sample the existing swept
// footprint at first contact to recover the outward normal of its boundary.
export function parkingContact(r,fits,onContact,dx,dz) {
  if(!onContact)return;
  let nx=0,nz=0;
  for(let i=0;i<32;i++){
    const angle=i*Math.PI/16,x=Math.cos(angle),z=Math.sin(angle);
    if(!fits(r.x+x*.035,r.z+z*.035,r.heading,r.car)){nx+=x;nz+=z;}
  }
  if(Math.hypot(nx,nz)<.1){nx=dx;nz=dz;}
  const len=Math.hypot(nx,nz);
  if(len>1e-8)onContact(nx/len,nz/len);
}
