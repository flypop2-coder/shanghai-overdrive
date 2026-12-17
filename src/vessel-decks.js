// Boats and the race share metre coordinates. Re-evaluate contact in the ship's
// frame so its tide, translation and yaw carry the occupant by exactly the same motion.
import {deckAt, vesselLayouts} from './vessel-layout.js';

function world(boat,x,y,z) {
  return {x:boat.x+boat.cos*x+boat.sin*z, y:boat.y+y, z:boat.z-boat.sin*x+boat.cos*z};
}
function local(boat,x,z) {
  const dx=x-boat.x,dz=z-boat.z;
  return {x:boat.cos*dx-boat.sin*dz, z:boat.sin*dx+boat.cos*dz};
}

export function setVesselFrame(boat, root, seconds) {
  const previous=boat.frame;
  const {x,y,z}=root.position, yaw=root.rotation.y;
  boat.frame={x,y,z,yaw,sin:Math.sin(yaw),cos:Math.cos(yaw),seconds};
  boat.previous=previous ?? boat.frame;
}

export function carryWithVessel(boat,body) {
  if(!boat?.frame || !boat.previous) return;
  const a=boat.previous,b=boat.frame, p=local(a,body.x,body.z);
  const next=world(b,p.x,0,p.z), dt=b.seconds-a.seconds;
  const deltaYaw=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
  if(body.flight) {
    body.flight.deckVelocity=dt>0 ? {x:(next.x-body.x)/dt,z:(next.z-body.z)/dt} : body.flight.deckVelocity;
    body.flight.y+=b.y-a.y; body.flight.floor+=b.y-a.y;
  } else body.y+=b.y-a.y;
  body.x=next.x;body.z=next.z;body.heading-=deltaYaw;
}

export function createDeckRegistry(boats) {
  function candidates(x,z) {
    return boats.filter(boat=>boat.ready && boat.frame &&
      Math.abs(boat.frame.x-x)<boat.launch.userData.vesselLength*.5+4 &&
      Math.abs(boat.frame.z-z)<boat.launch.userData.vesselLength*.5+4);
  }
  function walk(x,z,y) {
    for(const boat of candidates(x,z)){
      const frame=boat.frame,p=local(frame,x,z);
      const floor=deckAt(boat.kind,p.x,p.z,y-frame.y+.32,.20);
      if(floor===null || frame.y+floor<y-.95 || boat.payload?.cargoAt?.(p.x,floor,p.z,.23,1.8)) continue;
      return {y:frame.y+floor,surface:'deck',road:null,s:0,boat};
    }
    return null;
  }
  function support(x,z,heading,y,armor) {
    for(const boat of candidates(x,z)){
      const frame=boat.frame,p=local(frame,x,z),layout=vesselLayouts[boat.kind];
      const h=y-frame.y, shoulder=armor ? .23 : .72, body=armor ? 1.8 : 1.362;
      let obstacleTop=-Infinity;
      for(const solid of layout.solids??[]) {
        if(Math.abs(p.x-solid.x)>=solid.halfWidth+shoulder || Math.abs(p.z-solid.z)>=solid.halfLength+shoulder) continue;
        if(h<solid.top-.13 && h+body>solid.bottom+.07) return {blocked:true};
        if(solid.top<=h+.05) obstacleTop=Math.max(obstacleTop,solid.top);
      }
      if(boat.payload?.cargoAt?.(p.x,h,p.z,shoulder,body)) return {blocked:true};
      if(armor){
        const floor=deckAt(boat.kind,p.x,p.z,y-frame.y+.32,.17);
        if(floor!==null) return {floor:frame.y+floor,boat};
      } else {
        const pad=vesselLayouts[boat.kind].pad;
        if(!pad || Math.abs(p.x-pad.x)>pad.halfWidth+2.6 || Math.abs(p.z-pad.z)>pad.halfLength+2.6) {
          const deck=deckAt(boat.kind,p.x,p.z,h+.045);
          const top=Math.max(obstacleTop,deck??-Infinity);
          if(Number.isFinite(top)) return {edge:frame.y+top};
          continue;
        }
        // The rounded 5.17 x 5.12 m rotor envelope must clear fittings and rails.
        // The radius also covers the much narrower pair of actual landing skids.
        const rel=heading+frame.yaw, c=Math.abs(Math.cos(rel)), s=Math.abs(Math.sin(rel));
        const fits=Math.abs(p.x-pad.x)+1.647*c+1.671*s+.915<=pad.halfWidth &&
          Math.abs(p.z-pad.z)+1.647*s+1.671*c+.915<=pad.halfLength;
        if(frame.y+pad.y>y+.32) continue;
        if(fits) return {floor:frame.y+pad.y,boat};
        if(Math.abs(p.x-pad.x)<pad.halfWidth+.7 && Math.abs(p.z-pad.z)<pad.halfLength+.75)
          return {edge:frame.y+pad.y};
      }
    }
    return null;
  }
  function descentTarget(x,y,z) {
    for(const boat of candidates(x,z)){
      const pad=vesselLayouts[boat.kind].pad, a=boat.previous, b=boat.frame;
      if(!pad || !a || !(b.seconds>a.seconds)) continue;
      const target=world(b,pad.x,pad.y,pad.z), height=y-target.y;
      const dx=target.x-x,dz=target.z-z,d=Math.hypot(dx,dz);
      if(height<-.05 || height>7 || d>Math.min(pad.halfWidth,pad.halfLength)+1.4) continue;
      const prev=world(a,pad.x,pad.y,pad.z),dt=b.seconds-a.seconds;
      const recenter=Math.min(.85,1.6/Math.max(.1,d));
      return {vx:(target.x-prev.x)/dt+dx*recenter,vz:(target.z-prev.z)/dt+dz*recenter};
    }
    return null;
  }
  function boarding(boat) {
    const a=vesselLayouts[boat.kind].boarding,b=boat.frame;
    const edge=world(b,a.edgeX??a.x,a.y,a.edgeZ??a.z);
    return {...world(b,a.x,a.y,a.z),edgeX:edge.x,edgeZ:edge.z,nx:b.cos*a.nx+b.sin*a.nz,nz:-b.sin*a.nx+b.cos*a.nz};
  }
  return {walk,support,boarding,descentTarget,boats};
}
