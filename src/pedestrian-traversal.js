// A grounded capsule has an authoritative tread height and a continuous visual
// sole height. Both characters retain the former while their knees take up a step.
const clamp=n=>Math.max(0,Math.min(1,n));
function ease(a,b,value){
  const t=clamp((value-a)/(b-a));
  return t*t*(3-2*t);
}
function along(p,phase) {
  const down=p.rise<0;
  const u=down?ease(.02,.54,phase):ease(.48,.94,phase);
  const lift=down?ease(.50,.94,phase):ease(.14,.53,phase);
  const arc=p.kind==='hop' ? .115*Math.sin(Math.PI*clamp((phase-.26)/.68)) : 0;
  return {x:p.startX+(p.x-p.startX)*u,z:p.startZ+(p.z-p.startZ)*u,
    y:p.startY+p.rise*lift+arc,advance:p.travel*u};
}
export class PedestrianTraversal {
  constructor(){this.reset();}
  reset(){this.pose=null;this.action=null;this.stair=null;this.last=null;this.lead=1;this.retry=0;this.nearStair=0;this.footprints=[];}
  get busy(){return !!this.action;}
  remember(x,y,z,hit,distance){
    this.last={x,y,z,support:hit.y};
    if(!this.action && !this.stair && !hit.boat && !hit.seam && Math.abs(y-hit.y)<.025){
      const recent=this.footprints.at(-1);
      if(!recent || Math.hypot(x-recent.x,z-recent.z)>.13){
        this.footprints.push({x,y,z});
        if(this.footprints.length>7)this.footprints.shift();
      }
    }
    return {x,y,z,hit,distance};
  }
  move(surfaces,pos,dx,dz,dt,options={}){
    const {x,y,z}=pos,blocked=options.blocked;
    if(this.last && Math.abs(this.last.x-x)+Math.abs(this.last.z-z)+Math.abs(this.last.y-y)>.035)this.reset();
    const floor=this.last?.support??y;
    this.retry=Math.max(0,this.retry-dt);
    if(this.action)return this.advance(surfaces,pos,dt,blocked);
    const length=Math.hypot(dx,dz),tx=x+dx,tz=z+dz;
    if(!length && !this.stair)return null;
    if(blocked?.(tx,tz,floor))return null;
    let hit=surfaces.sample(tx,tz,floor);
    if(!hit || hit.y<floor-.325){
      if(length && !this.retry && options.allowActions!==false){
        const repaired=surfaces.recover?.(x,z,floor);
        if(repaired && repaired.y>floor+.09){
          this.stair={startY:y,endY:repaired.y,phase:0,duration:.24,lead:this.lead,advance:0};
          return this.step(x,z,repaired,0,dt);
        }
        const ledge=surfaces.ledge?.(x,z,floor,dx/length,dz/length);
        if(ledge){
          const rise=ledge.hit.y-floor,kind=Math.abs(rise)<=.325?'stairs':rise<0?'drop':rise<.72?'hop':'climb';
          const p={...ledge,startX:x,startY:y,startZ:z,endY:ledge.hit.y,rise:ledge.hit.y-y,
            kind,phase:0,lead:1-this.lead,heading:Math.atan2(dx,-dz),
            duration:kind==='stairs'?.26:kind==='climb'?.71+.39*rise:kind==='hop'?.48+.15*rise:.46+.16*Math.abs(rise)};
          // Check the entire lift and crossing, not just an isolated point at the far end.
          let clear=true;
          for(let i=0;i<=12;i++){
            const q=along(p,i/12);
            if(!surfaces.room(q.x,q.z,q.y) || blocked?.(q.x,q.z,q.y)){clear=false;break;}
          }
          if(clear){
            this.lead=p.lead;this.action=p;this.stair=null;
            return this.advance(surfaces,pos,dt,blocked);
          }
        }
        // Tiles may be replaced after the centre has already crossed a join.
        // Only retreat if the current support has actually disappeared, the
        // previous footprint still exists and the whole short return is clear.
        if(surfaces.room && !surfaces.sample(x,z,floor) && surfaces.room(x,z,y)){
          for(let i=this.footprints.length-1;i>=0;i--){
            const safe=this.footprints[i],d=Math.hypot(safe.x-x,safe.z-z);
            if(d<.04 || d>.8 || Math.abs(safe.y-y)>.32)continue;
            const contact=surfaces.sample(safe.x,safe.z,safe.y);
            if(!contact || contact.seam || Math.abs(contact.y-safe.y)>.075)continue;
            const count=Math.ceil(d/.09);
            let clear=true;
            for(let k=1;k<=count;k++){
              const t=k/count,px=x+t*(safe.x-x),pz=z+t*(safe.z-z),py=y+t*(contact.y-y);
              if(!surfaces.room(px,pz,py)||blocked?.(px,pz,py)){clear=false;break;}
            }
            if(clear){this.reset();return this.remember(safe.x,contact.y,safe.z,contact,0);}
          }
        }
        this.retry=.12;
      }
      return null;
    }
    const rise=hit.y-floor;
    if(Math.abs(rise)>.045 && Math.abs(rise)>.68*length){
      this.lead=1-this.lead;
      this.stair={startY:y,endY:hit.y,phase:0,duration:Math.min(.16+.26*Math.abs(rise),Math.max(.045,.27*dt/(length||.001))),lead:this.lead,advance:0};
    }
    return this.step(tx,tz,hit,length,dt);
  }
  step(x,z,hit,length,dt){
    const s=this.stair;
    this.nearStair=s?.phase<1 ? .85 : Math.max(0,this.nearStair-length);
    if(!s){this.pose=null;return this.remember(x,hit.y,z,hit,length);}
    s.phase=clamp(s.phase+dt/s.duration);s.advance+=length;
    const rootY=hit.y+(s.startY-s.endY)*(1-ease(0,1,s.phase));
    this.pose={kind:'stairs',phase:s.phase,lead:s.lead,rise:s.endY-s.startY,startY:s.startY,endY:s.endY,
      rootY,travel:.32,edge:.13,advance:s.advance};
    if(s.phase>=1){this.stair=null;this.pose=null;}
    return this.remember(x,rootY,z,hit,length);
  }
  advance(surfaces,pos,dt,blocked){
    const p=this.action;
    const phase=clamp(p.phase+dt/p.duration),q=along(p,phase);
    const hit=surfaces.sample(p.x,p.z,p.endY);
    if(!hit || Math.abs(hit.y-p.endY)>.065 || !surfaces.room(q.x,q.z,q.y) || blocked?.(q.x,q.z,q.y)){
      // A streamed ledge can disappear or traffic can enter mid-action.
      // Return to the launch contact only if it is still usable.
      this.reset();
      const start=surfaces.sample(p.startX,p.startZ,p.startY);
      if(start && !blocked?.(p.startX,p.startZ,start.y))return this.remember(p.startX,start.y,p.startZ,start,0);
      return null;
    }
    p.phase=phase;
    this.pose={kind:p.kind,phase,lead:p.lead,rise:p.rise,rootY:q.y,startY:p.startY,endY:p.endY,
      travel:p.travel,edge:p.edge,advance:q.advance,heading:p.heading};
    if(phase>=1){this.action=null;this.pose=null;q.y=hit.y;}
    return this.remember(q.x,q.y,q.z,hit,Math.hypot(q.x-pos.x,q.z-pos.z));
  }
}
