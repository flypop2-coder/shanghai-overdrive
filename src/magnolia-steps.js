import {pt} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {arcade as street,arcadeLevels as levels,arcadeStairs,stairWay as f,stairSide} from './magnolia-arcade-site.js';
const steel=0x777b7b,black=0x262629,champagne=0xbfb4a4,brass=0xdbc168;
const {inside:l,edge:r,landing:L}=stairSide;

// Paired escalators from the north entry, one level each. The two lanes
// have separate black handrails at the centre, and no invisible ramp
// rises through the slab above. Treads are stationary for free walking.
function flight(ctx,{start:a,end:b,from,to}){
  const {k,wall,guard,lamp}=ctx;
  const h=levels[from],H=levels[to];
  const n=31,rise=(H-h)/n,tread=(b-a)/n;
  const point=(s,d)=>pt(f(s,d),h+(s-a)/(b-a)*(H-h));
  function landing(s,t,Y){
    const ring=[f(s,l),f(s,r),f(t,r),f(t,l)];
    k.floor(ring,Y,steel,k.deck);
    k.floor(ring,Y-.427,0x585346,k.solid);
    for(const u of [s,t]){
      k.face(k.solid,f(u,l),f(u,r),Y-.427,.418,champagne);
      k.beam(f(u,l),f(u,r),Y-.007,.082,.019,brass);
    }
    wall(f(t,l),f(t,r),Y-.38,.309);
  }
  if(from)landing(a-L,a,h);
  landing(b,b+L,H);
  // The footing at grade belongs to the walking street itself.
  for(let j=0;j<n;j++){
    const s=a+tread*j,t=s+tread,y=h+j*rise;
    k.floor([f(s,l),f(t+.007,l),f(t+.007,r),f(s,r)],y+rise,0x757977,k.deck);
    k.face(k.solid,f(s,l),f(s,r),y-.009,rise+.017,0x363d43);
    k.beam(f(s+.022,l),f(s+.022,r),y+rise,.033,.011,brass);
    for(const d of [l+.096,r-.096]){
      k.beam(f(s,d),f(t,d),y+rise,.036,.011,brass);
    }
  }
  street.span(a,b,(u,v)=>{
    const low=(s,w)=>{const a=point(s,w);a[1]-=.398;return a;};
    k.solid.quad(low(u,l),low(u,r),low(v,r),low(v,l),linear(steel));
  },.754);
  const mid=(l+r)*.5;
  const stop=a+(b-a)*(2.484/(H-h));
  // Counterface below the intermediate steps, with clearance above.
  wall(f(stop,l),f(stop,r),h-.047,1.992);
  for(const d of [l,mid,r]){
    const side=d===l?-1:d===r?1:0;
    street.span(a,b,(u,v)=>{
      const A=point(u,d),B=point(v,d);
      const p=y=>pt(f(u,d),A[1]+y),q=y=>pt(f(v,d),B[1]+y);
      k.solid.quad(p(-.429),q(-.429),q(.18),p(.18),linear(champagne));
      guard.quad(p(.16),q(.16),q(1.111),p(1.111),linear(0x94acb0));
      const rail=(w,y,radius,tone,batch=k.solid)=>k.tube(f(u,d+w),f(v,d+w),
        A[1]+y,B[1]+y,radius,tone,batch,5);
      rail(0,1.137,.058,black);
      if(!side)rail(.069,1.137,.044,black);
      rail(0,.142,.051,steel);rail(0,.242,.025,0xffe8ac,lamp);
      if(side)rail(side*.042,-.353,.019,0xffdfa2,lamp);
      // Do not allow the head of a walker under the lower part of a flight.
      const bottom=A[1]<h+2.714?h-.074:A[1]-.449;
      wall(f(u,d),f(v,d),bottom,B[1]+1.123-bottom);
    },.759);
    for(const [s,sgn,Y]of [[a,-1,h],[b,1,H]]){
      const p=f(s,d),q=f(s+sgn*.563,d);
      k.tube(p,q,Y+1.126,Y+1.126,.057,black);
      k.face(guard,p,q,Y,.996,0x9eb4b6);
      wall(p,q,Y-.093,1.202);
      for(let j=0;j<6;j++){
        const path=i=>f(s+sgn*(.563+.412*Math.sin(i*Math.PI/6)),d);
        const y=i=>Y+.716+.412*Math.cos(i*Math.PI/6);
        k.tube(path(j),path(j+1),y(j),y(j+1),.052,black);
        k.tube(path(j),p,y(j),Y+.603,.013,steel,k.solid,4);
      }
    }
  }
  // One side of each upper landing meets the gallery. The other
  // three edges keep the glass return outside the approach.
  for(const [s,t,Y]of [[a-L,a,h],[b,b+L,H]]){
    if(s===a-L&&!from)continue;
    for(const [p,q]of [[f(s,r),f(t,r)],[f(s===b?t:s,l),f(s===b?t:s,r)]]){
      wall(p,q,Y-.061,1.264);
      k.face(guard,p,q,Y,1.131,0x9eaea4);
      k.face(k.solid,p,q,Y-.39,.46,champagne);
      k.beam(p,q,Y+1.095,.066,.075,steel);
    }
  }
}
export function arcadeEscalators(ctx){
  for(const e of arcadeStairs)flight(ctx,e);
}
