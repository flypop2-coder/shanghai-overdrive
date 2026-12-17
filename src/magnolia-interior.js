import {mix,pt,edges,circle} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {liftHall as at,lobbyLevel as sky,mallLevel as lg,transferLevel as change,
  polar,blueFoot,greenGate,magnolia} from './magnolia-site.js';
import {stageLifts} from './magnolia-lift.js';

const red=[0x700611,0xbb1220,0x220508,0xff5540,0xffb490],
  white=[0xc3cbd2,0xf9faff,0x939ca6,0xf8fbff,0x606779],
  blue=[0x072866,0x1853b5,0x081934,0x74dfff,0xecfdff],
  green=[0x0b593d,0x239668,0x07261f,0x66ffbe,0xe7fff4];

function door(ctx,link,y,palette,id){
  const {k,paint,wall,lamp,screen}=ctx,{x,d,sign}=link;
  const pos=(s,t=0)=>at(x+s*sign,d+sign*t);
  const [base,bright,dark,line,text]=palette;
  const a=pos(-2.52),b=pos(2.52);
  wall(a,b,y-.09,3.34);
  // Backlit push plate, powder coated frame and two brushed sliding leaves.
  const band=(l,r,t,h,c,batch=paint,depth=0)=>k.face(batch,pos(l,depth),pos(r,depth),y+t,h,c);
  band(-2.52,2.52,0,3.16,base);
  for(const i of [-1,1]){
    band(i*.966,i*1.08,0,2.47,dark,paint,.046);
    band(i*1.034,i*1.057,.035,2.396,line,lamp,.052);
    band(i*.92,i*.977,0,2.41,bright,paint,.06);
    for(let j=0;j<12;j++){
      const a=j/12,b=(j+1)/12;
      const c=new Uint8Array(3);
      for(let t=0;t<3;t++)c[t]=((bright>>(t*8))&255)*(.64+.23*Math.cos((.45+a)*6.1));
      band(i*(a*.93+.008),i*(b*.93+.008),.02,2.35,c[0]+c[1]*256+c[2]*65536,paint,.024);
    }
  }
  band(-1.08,1.08,2.365,.119,dark,paint,.037);
  band(-1.04,1.04,2.408,.026,line,lamp,.052);
  band(-1.01,1.01,0,.022,bright,paint,.07);
  band(1.29,1.44,.99,.33,dark,paint,.016);
  band(1.31,1.42,1.134,.078,line,lamp,.023);
  band(-1.2,1.2,2.57,.47,dark,paint,.026);
  k.sign(pos(-.88,.044),pos(.88,.044),y+2.658,.258,id,text);
  for(const i of [-1,1]){
    const p=pos(i*1.76,.012),q=pos(i*2.46,.012);
    screen(p,q,y+.07,y+.07,3.03,3.03,bright);
    k.face(lamp,pos(i*2.422,.024),pos(i*2.446,.024),y+.036,3.06,line);
  }
}

// Each corridor ends in its own colour sequence. Keep the transition
// landing level and large enough to turn back to the other lift bank.
function transfer(ctx){
  const {k,wall,lamp,terrazzo,paint,screen}=ctx,y=change;
  const room=at.rect(-8,-1.8,8,3);
  k.floor(room,y,0x202c42,terrazzo);
  k.floor(room,y+3.15,0x0c1c32,paint);
  for(const v of [-1,1]){
    const x=v*8,color=v<0?blue:green;
    const p=at(x,-1.8),q=at(x,3);
    screen(p,q,y,y,3.17,3.17,color[1]);wall(p,q,y-.1,3.29);
    for(let j=0;j<7;j++){
      const d=-1.8+j*.79;
      k.face(paint,at(x-.03*v,d),at(x-.03*v,d+.035),y,3.14,color[2]);
    }
    for(const r of [2.14,3.99,6.64,7.66]){
      k.floor(at.rect(v*r,-1.8,v*(r+.058),3),y+3.136,color[3],lamp);
      k.floor(at.rect(v*r,-1.8,v*(r+.035),3),y+.005,color[3],lamp);
    }
  }
  for(const z of [-1.8,3]){
    wall(at(-8,z),at(8,z),y-.12,3.35);
    k.face(paint,at(-2.84,z),at(2.84,z),y,3.15,0x102136);
    const t=z<0?.03:-.03;
    k.face(lamp,at(-2.8,z+t),at(2.8,z+t),y+.21,.026,0x61b8d1);
    const w=z<0?-1.65:1.65;
    k.sign(at(w,z+t),at(-w,z+t),y+1.45,.389,z<0?7:6);
  }
  for(const [i,l]of stageLifts.entries())door(ctx,l,y,i<2?blue:green,[5,2,5,3][i]);
}

function skyRoom(ctx){
  const {k,paint,lamp,wall,screen}=ctx;
  // A shared core behind the elevator doors. Stairs at either end
  // remain connected by an unobstructed crossover in front of them.
  const y=sky,core=at.rect(-8.05,3,8.05,6.9);
  edges(core,(a,b,i)=>{
    wall(a,b,y-.06,3.22);
    if(i)screen(a,b,y,y,3.18,3.18,i===3?0x295a91:0x338063);
  });
  k.face(paint,at(-2.84,3),at(2.84,3),y,3.18,0x253d50);
  k.sign(at(2,2.96),at(-2,2.96),y+1.51,.434,4);
  door(ctx,stageLifts[1],y,blue,5);
  door(ctx,stageLifts[2],y,green,3);
  for(const [angle,col,id]of [[blueFoot,blue,2],[greenGate,green,8]]){
    const a=polar(angle-4.2,14.75),b=polar(angle+4.2,14.75);
    k.sign(mix(a,b,.07),mix(a,b,.93),y+2.389,.237,id,col[4]);
  }
  for(let i=0;i<3;i++){
    const r=circle(magnolia,5+3.97*i,72),s=circle(magnolia,5.098+3.97*i,72);
    k.floor(s,y+3.16,0xe7feff,lamp,[r]);
  }
  for(let i=-10;i<=10;i+=2)
    k.floor(at.rect(i,-12,i+.015,12),y+3.169,0x627487,paint);
}

export function reception(ctx){
  const {k,wall,paint,lamp,terrazzo,screen}=ctx,y=lg;
  const room=at.rect(-8.8,-1.8,8.8,12);
  k.floor(room,y,0x9199a0,terrazzo);
  k.floor(room,y+3.15,0x171519,paint);
  for(const v of [-1,1]){
    const theme=v<0?red:white;
    const left=v*2.84,right=v*7.86,x=v*5.35;
    const up=v<0;
    const rect=at.rect(left,-1.8,right,12);
    k.floor(rect,y+.008,up?0x290910:0xd0d3db,terrazzo);
    k.floor(rect,y+3.142,theme[0],paint);
    wall(at(left,-1.8),at(right,-1.8),y-.09,3.3);
    door(ctx,stageLifts[up?0:3],y,theme,up?6:9);
    for(const b of [left,right]){
      const a=at(b,-1.8),end=at(b,12);
      wall(a,end,y-.09,3.27);
      k.face(paint,a,end,y,3.17,theme[0]);
      const inward=(x-b)*.016;
      for(let j=0;j<15;j++){
        const z=-1.8+j*.92;
        if(!up){
          for(let h=0;h<5;h++)k.face(lamp,at(b+inward,z+.014),at(b+inward,z+.906),y+h*.63+.013,.604,0xeff2fa);
        }else{
          const r=at(b+inward,z),s=at(b+inward,z+.91);
          k.face(paint,r,s,y,.88,0x39070c);
          screen(r,s,y+.89,y+.89,2.26,2.26,0xa20714);
          for(let h=0;h<7;h++){
            const col=linear(0xcc1024).map(c=>c*Math.exp(-.43*h));
            const p=at(b+inward*1.8,z),q=at(b+inward*1.8,z+.92);
            const Y=y+3.07-.12*h;
            paint.quad(pt(p,Y),pt(q,Y),pt(q,Y-.122),pt(p,Y-.122),col);
          }
        }
      }
      for(const h of [.09,3.005]){
        const s=at(b+inward*2.3,-1.8),t=at(b+inward*2.3,12);
        k.face(lamp,s,t,y+h,.034,theme[3]);
      }
      for(const q of [.26,.62]){
        const c=b+q*(x-b);
        k.floor(at.rect(c,-1.8,c+.04,12),y+.014,up?0x91182a:0xdfe9f9,paint);
      }
    }
    for(const z of [1,5.6,9.28]){
      const face=at(x-1.81,z);
      k.face(paint,face,at(x+1.81,z),y+2.48,.67,theme[0]);
      k.sign(at(x-1.15,z+.018),at(x+1.15,z+.018),y+2.606,.316,up?1:9,theme[4]);
      k.sign(at(x+1.15,z-.018),at(x-1.15,z-.018),y+2.606,.316,up?0:9,theme[4]);
      for(const s of [-1,1]){
        const p=x+s*1.79;
        k.face(paint,at(p,z),at(p+.72*s,z),y,3.14,theme[0]);
        k.face(paint,at(p,z),at(p,z+.25),y,3.14,theme[1]);
        k.face(paint,at(p,z+.25),at(p+.72*s,z+.25),y,3.14,theme[0]);
        wall(at(p,z),at(p+.72*s,z),y,3.14);
      }
      k.floor(at.rect(x-1.8,z,x+1.8,z+.26),y+2.475,theme[3],lamp);
    }
  }
}

export function stageInterior(ctx){
  transfer(ctx);skyRoom(ctx);
}
