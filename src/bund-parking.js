import {parkingContact} from './vehicle-contact.js';
import site from './bund-parking-layout.json' with { type: 'json' };

const len = Math.hypot(...site.bankAxis);
const vx = site.bankAxis[0]/len, vz = site.bankAxis[1]/len;
const ux = -vz, uz = vx;
const [left, front, right, back] = site.room;
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));

export function bundParkingToWorld(u,v) {
  return [site.origin[0]+u*ux+v*vx, site.origin[1]+u*uz+v*vz];
}
function local(x,z) {
  x -= site.origin[0]; z -= site.origin[1];
  return [x*ux+z*uz,x*vx+z*vz];
}
const drive = site.driveway.map(([x,z])=>local(x,z));
const [ax,az] = drive[0], [bx,bz] = drive[1];
const length = Math.hypot(bx-ax,bz-az), tx = (bx-ax)/length, tz = (bz-az)/length;
const reach = .5*site.width;
const [doorFront,doorBack] = site.opening;
const portal = site.portal;
const face = left+portal.outerOffset, throat = left+portal.throatOffset;
const doorCenter = (doorFront+doorBack)/2;
const returns = [[throat,doorFront-.42,throat+site.boothReturnLength,doorFront-.03],
  [throat,doorBack+.03,throat+site.boothReturnLength,doorBack+.42]];
const fixtures = [...returns,site.island];
const ribs = site.ribs, ribBottom = site.soffit+site.slabThickness-ribs.overallDepth;
const ribFootprints = ribs.longitudinalU.map(u=>[u-ribs.longWidth/2,front,u+ribs.longWidth/2,back]);
const transverse = new Set([front,back]);
for (let start=front;start<back;start+=ribs.segmentLength) {
  for (const v of ribs.crossOffsets) if(start+v<back) transverse.add(start+v);
}
for (const v of transverse) ribFootprints.push([left,Math.max(front,v-ribs.crossWidth/2),right,Math.min(back,v+ribs.crossWidth/2)]);
function lipSplay(u) { return portal.splay*clamp((throat-u)/(throat-face),0,1); }
function along(u,v) { return (u-ax)*tx+(v-az)*tz; }
// The mapped service road starts in a traffic lane. Its centreline locates the
// driveway. Its flared pavement starts at the surveyed kerb.
const kerb=site.apron.kerb.map(([,x,z])=>local(x,z));
function publicSide(u,v) {
  let i=1;
  while (i<kerb.length-1 && v>kerb[i][1]) i++;
  const [a,b]=[kerb[i-1],kerb[i]];
  return u<=a[0]+(b[0]-a[0])*(v-a[1])/(b[1]-a[1]);
}

function buildApron() {
  const crest=(along(...kerb[0])+along(...kerb.at(-1)))/2+site.apron.riseLength;
  const cu=ax+crest*tx, cv=az+crest*tz;
  const du=face-cu,dv=doorCenter-cv,dist=Math.hypot(du,dv);
  const crossAt=([u,v])=>(u-ax)*tz-(v-az)*tx;
  const a=crossAt(kerb[0]),b=crossAt(kerb.at(-1));
  const rows=kerb.map(([u,v])=>{
    const t=(crossAt([u,v])-a)/(b-a), lateral=reach*(1-2*t);
    const door=doorFront+(doorBack-doorFront)*t;
    return [[u,v,site.apron.streetY],[cu+tz*lateral,cv-tx*lateral,site.floor],
      [bx+dv/dist*lateral,bz-du/dist*lateral,site.floor],
      [face,door+(2*t-1)*lipSplay(face),site.floor],
      [left,door+(2*t-1)*lipSplay(left),site.floor]];
  });
  const triangles=[];
  for (let i=1;i<rows.length;i++) for (let j=1;j<rows[i].length;j++) {
    const a=rows[i-1][j], b=rows[i][j], c=rows[i][j-1], d=rows[i-1][j-1];
    triangles.push([a,b,c],[a,c,d]);
  }
  return triangles;
}
const paving=buildApron();
// The GLB generator uses these same triangles, including the slope under each tyre.
export const bundParkingApron=paving.map(tri=>tri.map(([u,v,y])=>{
  const [x,z]=bundParkingToWorld(u,v);
  return [x,y,z];
}));
const faces=paving.map(([a,b,c])=>{
  const [au,av,ay]=a,bu=b[0]-au,bv=b[1]-av,cu=c[0]-au,cv=c[1]-av;
  return {au,av,ay,bu,bv,cu,cv,by:b[2]-ay,cy:c[2]-ay,inv:1/(bu*cv-bv*cu),
    left:Math.min(au,b[0],c[0]),right:Math.max(au,b[0],c[0]),
    front:Math.min(av,b[1],c[1]),back:Math.max(av,b[1],c[1])};
});
function parkingHeight(u,v) {
  if (u>=face && u<=throat) {
    return v>=doorFront-lipSplay(u) && v<=doorBack+lipSplay(u) ? site.floor : null;
  }
  if (u>=left && u<=right && v>=front && v<=back) return site.floor;
  for (const p of faces) {
    if (u<p.left || u>p.right || v<p.front || v>p.back) continue;
    const du=u-p.au,dv=v-p.av;
    const s=(du*p.cv-dv*p.cu)*p.inv,t=(p.bu*dv-p.bv*du)*p.inv;
    if (s>=-1e-7 && t>=-1e-7 && s+t<=1+1e-7) return p.ay+s*p.by+t*p.cy;
  }
  return null;
}
const boundingRadius = 70;
function near(x,z) { return Math.abs(x-site.origin[0])<boundingRadius && Math.abs(z-site.origin[1])<boundingRadius; }

export const bundParkingPlace = {
  id:'bund-parking', name:'外滩停车库 · 中山东一路49号', district:'黄浦 · 外滩与苏州河',
  center:site.driveway[2], arrival:{course:'bund-lujiazui',way:site.publicWay,point:site.publicPoint},
};
export function atBundParking(x,z,road) {
  if (!near(x,z) || road?.id !== 'bund-lujiazui') return false;
  const [u,v]=local(x,z);
  return !publicSide(u,v) && parkingHeight(u,v)!=null;
}
export function bundParkingRoomName(x,z) {
  if (!near(x,z)) return '';
  const [u,v]=local(x,z);
  return u>=left && u<=right && v>=front && v<=back ? '外滩停车库' : '';
}
export function bundParkingFloor(x,z,streetY) {
  const [u,v]=local(x,z);
  return publicSide(u,v) ? streetY : parkingHeight(u,v) ?? streetY;
}
function obstacle(u0,v0,u1,v1,base,top) {
  return [base,top,[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>bundParkingToWorld(u,v)),[]];
}
export const bundParkingWalls = [
  // Surveyed gallery soffit and the concrete lid in the parking GLB.
  obstacle(left-.29,front-.32,right+.29,back+.32,site.soffit,site.soffit+site.slabThickness),
  ...[[front,doorFront-portal.splay,doorFront,front],[doorBack+portal.splay,back,back,doorBack]].map(([a,b,c,d])=>
    [site.floor,3.98,[[face,a],[face,b],[throat,c],[throat,d]].map(([u,v])=>bundParkingToWorld(u,v)),[]]),
  obstacle(face,doorFront-portal.splay,throat,doorBack+portal.splay,site.floor+portal.lintelClearance,3.98),
  obstacle(face+.08,doorFront-portal.splay,face+.15,doorBack+portal.splay,site.floor+portal.clearance,site.floor+portal.clearance+.065),
  ...returns.map(rect=>obstacle(...rect,site.floor,site.floor+portal.lintelClearance)),
  obstacle(...site.island,site.floor,site.floor+.11),
  ...ribFootprints.map(rect=>obstacle(...rect,ribBottom,site.soffit)),
  obstacle(right,front,right+.29,back,site.floor,3.98),
  obstacle(left,front-.3,right,front,site.floor,3.98),
  obstacle(left,back,right,back+.3,site.floor,3.98),
  ...site.columns.map(([u,v])=>obstacle(u-site.columnRadius,v-site.columnRadius,u+site.columnRadius,v+site.columnRadius,site.floor,site.soffit)),
];
function bodyFits(x,z,heading,car) {
  const [u,v]=local(x,z);
  const fx=Math.sin(heading),fz=-Math.cos(heading);
  const forwardU=fx*ux+fz*uz, forwardV=fx*vx+fz*vz;
  const rightU=-fz*ux+fx*uz, rightV=-fz*vx+fx*vz;
  const halfW=car.width/2,halfL=car.length/2;
  const extentU=Math.abs(halfW*rightU)+Math.abs(halfL*forwardU);
  if (car.height>portal.clearance && u-extentU<=face+.15 && u+extentU>=face+.08) return false;
  if (car.height>portal.lintelClearance && u-extentU<=throat && u+extentU>=face) return false;
  if (u-extentU<=throat && u+extentU>=face) {
    // A long car can cross the thin flared wall between two sampled corners.
    // Test its exact edge intersection at each end of the linear splay.
    const corners=[[-halfW,-halfL],[halfW,-halfL],[halfW,halfL],[-halfW,halfL]].map(([w,l])=>
      [u+w*rightU+l*forwardU,v+w*rightV+l*forwardV]);
    for (const cut of [face,throat]) for (let i=0;i<4;i++) {
      const [ax,av]=corners[i],[bx,bv]=corners[(i+1)%4];
      if ((ax<cut)===(bx<cut)) continue;
      const alongV=av+(bv-av)*(cut-ax)/(bx-ax);
      if (alongV<doorFront-lipSplay(cut) || alongV>doorBack+lipSplay(cut)) return false;
    }
  }
  for (const w of [-halfW,0,halfW]) for (const l of [-halfL,0,halfL]) {
    const cu=u+w*rightU+l*forwardU, cv=v+w*rightV+l*forwardV;
    if (!publicSide(cu,cv) && parkingHeight(cu,cv)==null) return false;
  }
  for (const [x,z] of site.columns) {
    const du=x-u, dv=z-v;
    const dx=Math.max(0,Math.abs(du*rightU+dv*rightV)-halfW);
    const dz=Math.max(0,Math.abs(du*forwardU+dv*forwardV)-halfL);
    if (dx*dx+dz*dz < site.columnRadius**2) return false;
  }
  const extentV=Math.abs(halfW*rightV)+Math.abs(halfL*forwardV);
  for (const [u0,v0,u1,v1] of fixtures) {
    if (u+extentU<=u0 || u-extentU>=u1 || v+extentV<=v0 || v-extentV>=v1) continue;
    const du=(u0+u1)/2-u,dv=(v0+v1)/2-v,hu=(u1-u0)/2,hv=(v1-v0)/2;
    if (Math.abs(du*rightU+dv*rightV)<halfW+hu*Math.abs(rightU)+hv*Math.abs(rightV) &&
        Math.abs(du*forwardU+dv*forwardV)<halfL+hu*Math.abs(forwardU)+hv*Math.abs(forwardV)) return false;
  }
  return true;
}

export function resolveBundParking(drive,r,previous,onContact) {
  if (drive.active?.id!=='bund-lujiazui' || !near(r.x,r.z) && !(previous && near(previous.x,previous.z))) return null;
  if (!atBundParking(r.x,r.z,drive.active) && !(previous && atBundParking(previous.x,previous.z,drive.active))) {
    // Let the bumper cross the dropped kerb before the car centre reaches the apron.
    // A body travelling wholly within the public road stays with its road resolver.
    const [u,v]=local(r.x,r.z), reach=r.car.length+r.car.width;
    if (v<kerb[0][1]-reach || v>kerb.at(-1)[1]+reach || u<kerb.at(-1)[0]-reach) return null;
    const fx=Math.sin(r.heading),fz=-Math.cos(r.heading);
    let crosses=false;
    for (const side of [-.5,.5]) for (const end of [-.5,0,.5]) {
      const x=r.x-fz*side*r.car.width+fx*end*r.car.length;
      const z=r.z+fx*side*r.car.width+fz*end*r.car.length;
      if (atBundParking(x,z,drive.active)) crosses=true;
    }
    if (!crosses) return null;
  }
  if (!previous) return 0;
  const dx=r.x-previous.x,dz=r.z-previous.z;
  const angle=Math.atan2(Math.sin(r.heading-previous.heading),Math.cos(r.heading-previous.heading));
  const steps=Math.max(1,Math.ceil((Math.hypot(dx,dz)+Math.abs(angle)*r.car.length*.5)/.38));
  const fits=t=>bodyFits(previous.x+t*dx,previous.z+t*dz,previous.heading+t*angle,r.car);
  for (let i=1;i<=steps;i++) {
    if (fits(i/steps)) continue;
    let lo=(i-1)/steps,hi=i/steps;
    for (let j=0;j<9;j++) {const t=(lo+hi)*.5;if(fits(t))lo=t;else hi=t;}
    r.x=previous.x+lo*dx; r.z=previous.z+lo*dz;
    r.heading=previous.heading+lo*angle;
    parkingContact(r,bodyFits,onContact,dx,dz);
    r.road=drive.project(r.x,r.z,r.d);r.d=r.road.d;r.lane=r.road.lane;
    return 1;
  }
  return 0;
}
export function limitBundParkingCamera(position,focus) {
  if (focus.y>site.soffit || !bundParkingRoomName(focus.x,focus.z)) return;
  const inside = (x,y,z) => {
    const [u,v]=local(x,z);
    if (u>=face && u<=throat && y>site.floor+portal.clearance-.07) return false;
    if (y>ribBottom-.06 && ribFootprints.some(([a,b,c,d])=>u>=a && u<=c && v>=b && v<=d)) return false;
    if (y<site.floor+portal.lintelClearance && returns.some(([a,b,c,d])=>u>=a && u<=c && v>=b && v<=d)) return false;
    return (publicSide(u,v) || parkingHeight(u,v)!=null) && (u<left || y<site.soffit-.08) && y>site.floor+.10;
  };
  const dx=position.x-focus.x,dy=position.y-focus.y,dz=position.z-focus.z;
  // Cast from the subject, so the camera can look back through the open portal.
  const steps=Math.ceil(Math.hypot(dx,dy,dz)/.20);
  for (let i=1;i<=steps;i++) {
    const t=i/steps;
    if (inside(focus.x+t*dx,focus.y+t*dy,focus.z+t*dz)) continue;
    const s=(i-1)/steps;
    position.set(focus.x+s*dx,focus.y+s*dy,focus.z+s*dz);
    return true;
  }
}
