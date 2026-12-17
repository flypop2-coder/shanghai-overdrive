import {linear} from './city-geometry.js';
import {mix,pt,circle} from './pujiang-detail.js';
import {magnolia,polar,stageLevel as roof,lobbyLevel as floor,blueAt,blueRun,
  blueFoot,greenAt as g,greenGate,stageRadius} from './magnolia-site.js';

const blue=0x1046ad,navy=0x072c81,green=0x1c8159,emerald=0x0f5945;
function interval(a,b,n){
  return Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
}
const span=4.2;
const ring=(from,to,r,n=Math.ceil((to-from)/3.75))=>interval(from,to,n).map(t=>polar(t,r));
const each=(arr,f)=>{for(let i=1;i<arr.length;i++)f(arr[i-1],arr[i],i-1);};

function riser({k,paint,terrazzo},a,b,c,d,y,H,tread,face){
  k.floor([a,b,c,d],H,tread,terrazzo);
  k.face(paint,a,b,y,H-y,face);
  k.face(paint,a,b,H-.014,.014,tread);
  k.floor([a,b,c,d],H-.216,face,paint);
  k.face(paint,c,d,H-.216,.216,face);
  k.face(k.solid,a,d,H-.22,.215,face);
  k.face(k.solid,b,c,H-.22,.215,face);
}

function stairSide({k,screen,paint,wall,lamp},a,b,y,Y,base,h,H,color,rib,inside=false){
  const lo=y-.2,hi=Y-.2;
  k.walls.quad(pt(a,lo),pt(b,hi),pt(b,Y+H),pt(a,y+h));
  if(!inside)screen(a,b,lo,hi,h+.2,H+.2,rib);
  else paint.quad(pt(a,lo),pt(b,hi),pt(b,Y+H),pt(a,y+h),linear(color));
  k.tube(a,b,lo,hi,.076,color);
  k.tube(a,b,y+h,Y+H,.044,color);
  k.tube(a,a,lo,y+h,.045,color);
  k.tube(a,b,y+.18,Y+.18,.035,color);
  if(!inside)k.tube(a,b,y+1.32,Y+1.32,.024,color);
}

// The blue path follows the circular outer wall. Its end landings
// penetrate the outer edge of the disc only at their own elevations.
function curved(ctx){
  const {k,paint,terrazzo,wall,lamp,glass}=ctx;
  const R=blueAt,w=1.08,tread=(blueRun-2.4-2*1.47)/45,h=(roof-floor)/45;
  const spans=[];
  let s=-1.24,top=floor;
  function landing(d,end=0){
    const t=s+d,W=end?-2.56:-w;
    const ring=[R(s,W),R(s,w),R(t,w),R(t,W)];
    k.floor(ring,top,blue,terrazzo);
    k.floor(ring,top-.2,navy,paint);
    spans.push([s,t,top,top,end]);s=t;
  }
  landing(2.44,-1);
  for(let j=0;j<3;j++){
    for(let i=0;i<15;i++){
      const t=s+tread;
      riser(ctx,R(s,-w),R(s,w),R(t,w),R(t,-w),top,top+h,i%2?0x1d54bd:0x235bc6,navy);
      if(i%5===4)spans.push([t-5*tread,t,top-4*h,top+h,0]);
      s=t;top+=h;
    }
    if(j<2)landing(1.47);
  }
  landing(2.44,1);
  for(const [a,b,y,Y,end] of spans){
    const high=(t,v)=>Math.min(roof+2.09,Math.max(v+2.22,v+3.13-.06*t))-v;
    stairSide(ctx,R(a,w),R(b,w),y,Y,floor,high(a,y),high(b,Y),0x124490,0x6dc7ff);
    if(!end){
      stairSide(ctx,R(a,-w),R(b,-w),y,Y,floor,high(a,y),high(b,Y),blue,0,true);
      k.tube(R(a,-.99),R(b,-.99),y+.94,Y+.94,.047,0x173d86);
      k.tube(R(a,-.96),R(b,-.96),y+.97,Y+.97,.011,0xf6eed4,lamp);
    }
    k.tube(R(a,.992),R(b,.992),y+.89,Y+.89,.032,0x2c4a88);
    k.tube(R(a,.98),R(b,.98),y+.92,Y+.92,.012,0xd4f8ff,lamp);
    if(end){
      const u=end<0?a:b;
      if(end<0)stairSide(ctx,R(u,-1.22),R(u,w),y,Y,floor,2.12,2.12,navy,0x69c8ff);
      else {
        wall(R(u,-1.22),R(u,w),roof-.12,2.27);
        k.face(paint,R(u,-1.22),R(u,-.91),roof,2.04,navy);
        k.face(paint,R(u,.82),R(u,w),roof,2.04,navy);
      }
      const v=end<0?b:a;
      for(const t of [u,v]){
        const p=R(t,-1.05),q=R(t,end<0?-2.28:-1.34);
        wall(p,q,y-.13,2.19);
        k.face(paint,p,q,y,2.05,navy);
      }
    }
  }
  // Open blue door with a genuine circular cut-out and a tubular reveal.
  const a=R(s,-.91),b=R(s,.82),p=mix(a,b,.5);
  for(let i=0;i<32;i++){
    const points=t=>{
      const angle=t*Math.PI/16,co=Math.cos(angle),si=Math.sin(angle),m=Math.max(Math.abs(co),Math.abs(si));
      const at=(u,v)=>pt(mix(p,b,u),roof+1.16+v);
      return [at(.36*co,.31*si),at(co/m,.88*si/m)];
    };
    const [A,B]=points(i),[C,D]=points(i+1);
    paint.quad(A,B,D,C,linear(0x1056bf));
    k.tube([A[0],A[2]],[C[0],C[2]],A[1],C[1],.03,navy,paint,5);
  }
  k.face(paint,a,b,roof,.28,blue);
  k.tube(R(-1.24,w),R(-1.24,w),floor-.3,floor+2.53,.072,navy);
}

function switchback(ctx){
  const {k,wall,screen,terrazzo,paint,lamp,glass}=ctx;
  const inner=15.83,spine=17.6,outer=19.37,end=4.23,half=1.77;
  const h=(roof-floor)/48,D=2*half/12;
  const thickness=.22;
  for(let i=0;i<4;i++){
    const out=i%2,dir=out?-1:1;
    const left=out?spine:inner,right=out?outer:spine;
    const y=floor+i*h*12;
    for(let j=0;j<12;j++){
      const a=dir*(j*D-half),b=a+dir*D;
      riser(ctx,g(left,a),g(right,a),g(right,b),g(left,b),
        y+j*h,y+(j+1)*h,0x349a68,emerald);
    }
    for(const u of [left+.078,right-.078]){
      k.tube(g(u,-half*dir),g(u,half*dir),y+.94,y+12*h+.94,.038,0xcbd4ce);
      for(let n=0;n<=12;n+=4){
        const p=g(u,dir*(n*D-half));
        k.tube(p,p,y+n*h,y+n*h+.95,.031,0x8baf9c);
      }
    }
    const p=g(spine,-dir*half),q=g(spine,dir*half);
    k.walls.quad(pt(p,y-.07),pt(q,y+h*12-.07),pt(q,y+h*12+1.09),pt(p,y+1.09));
    ctx.guard.quad(pt(p,y),pt(q,y+h*12),pt(q,y+h*12+.92),pt(p,y+.92),linear(0x85d2ce));
    k.tube(g(spine,-dir*half),g(spine,dir*half),y+.04,y+12*h+.04,.076,emerald);
  }
  for(let i=0;i<=4;i++){
    const u=i%2?1:-1,y=floor+i*12*h;
    const deck=g.rect(i===0||i===4?14.24:inner,u*half,outer,u*end);
    k.floor(deck,y,green,terrazzo);k.floor(deck,y-thickness,emerald,paint);
    k.face(paint,deck[0],deck[1],y-thickness,thickness,emerald);
    for(const v of [inner,outer])k.beam(g(v,u*half),g(v,u*end),y-.23,.092,.232,emerald);
    if(i===0||i===4)for(const t of [-half,-end]){
      const a=g(i===0?14.42:15.12,t),b=g(inner,t);
      k.face(paint,a,b,y,2.09,green);wall(a,b,y,2.09);
    }
    if(i===0||i===4)wall(g(spine,-half),g(i===0?outer:inner,-half),y,2.12);
  }
  function surround(a,b,y,Y,n=1){
    for(let i=0;i<n;i++){
      const p=mix(a,b,i/n),q=mix(a,b,(i+1)/n);
      if(Y-y>.1){
        screen(p,q,y,y,Y-y,Y-y,0x61daad);
        wall(p,q,y,Y-y);
        for(let z=y;z<Y;z+=1.25)k.beam(p,q,z,.062,.055,emerald);
        k.beam(p,q,Y-.04,.062,.048,emerald);
        k.box(p,y,.082,.082,Y-y,emerald);
      }
    }
  }
  for(const s of [-end,end]){
    surround(g(inner,s),g(outer,s),floor-.2,roof,2);
    glass(g(outer,s),g(inner,s),roof,2.12);
  }
  surround(g(outer,-end),g(outer,end),floor-.22,roof,6);
  surround(g(inner,-half),g(inner,end),floor-.22,roof,4);
  surround(g(inner,-end),g(inner,-half),floor+2.69,roof-.26,2);
  for(const u of [inner,outer]){
    const high=u===inner?-.04:0;
    glass(g(u,-half),g(u,end),roof,2.12);
    if(u===outer)glass(g(u,-end),g(u,-half),roof,2.12);
    k.tube(g(u,-end),g(u,-end),floor-.12,roof+high,.05,emerald);
  }
  for(const z of [floor+2.82,floor+6.9,roof-.09]){
    k.tube(g(inner+.07,end-.05),g(outer-.07,end-.05),z,z,.029,0xaffcdd,lamp);
  }
}

export function stageStairs(ctx){
  const {k,paint,terrazzo,lamp,wall}=ctx,r=14.92;
  k.floor(circle(magnolia,r+.17,112),floor,0x405876,terrazzo);
  k.floor(circle(magnolia,r+.04,112),floor+3.18,0x9daebe,paint);
  // Openings for the radial passages are directly below the two
  // projections. No slab spans either flight.
  for(const [a,b] of [[greenGate+span,blueFoot-span],[blueFoot+span,360+greenGate-span]]){
    const line=ring(a,b,r);
    each(line,(p,q)=>{
      k.face(k.solid,p,q,floor-.18,roof-floor-.19,0x354250);
      wall(p,q,floor-.12,3.24);
    });
    const inside=ring(a,b,r-.059);
    each(inside,(p,q)=>{
      const color=p[0]<magnolia[0]?0x1956ad:0x137859;
      k.face(paint,p,q,floor,3.19,color);
      k.face(lamp,p,q,floor+.12,.025,0xffefcd);
      k.face(lamp,p,q,floor+3.036,.06,0xeef5fc);
    });
  }
  for(const [angle,tint] of [[blueFoot,blue],[greenGate,green]]){
    const a=polar(angle-span,r),b=polar(angle+span,r);
    k.face(k.solid,a,b,floor+2.73,roof-floor-3.1,0x354250);
    k.face(paint,a,b,floor+2.29,.46,tint);
    for(let i=-1;i<=1;i+=2)k.tube(polar(angle+i*span,r),polar(angle+i*span,15.99),floor+2.34,floor+2.34,.045,0xe3f8ff,lamp);
  }
  curved(ctx);switchback(ctx);
}
