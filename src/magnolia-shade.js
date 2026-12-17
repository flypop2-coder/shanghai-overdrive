import {circle,pt,edges} from './pujiang-detail.js';
import {axis} from './river-culture-sites.js';
import {linear} from './city-geometry.js';
import {westStreet as plaza} from './magnolia-court-site.js';

// Western side of the office tower, looking down the café lane.
// The shelter is free-standing, with paired granite benches under
// a scalloped steel canopy. Dimensions fitted from the HMA views.
const f=axis(-259.37,-2792.12,-.367,.929);
const silver=0xaaa9a5,gunmetal=0x535656,smoke=0x363b39;
function shelter({k,retail,lamp,wall}){
  const curve=(i,inset=0)=>{
    const t=i*Math.PI/42,c=Math.cos(t),s=Math.sin(t);
    const w=1.024-.089*Math.pow(Math.cos(3*t),10);
    return f((5.816-inset)*c*w,(2.71-inset)*s*w);
  };
  const shape=Array.from({length:84},(_,i)=>curve(i));
  k.floor(shape,3.981,0x65716f,k.solid);
  k.floor(shape,3.666,gunmetal,k.solid);
  edges(shape,(p,q,i)=>{
    const a=curve(i,.064),b=curve(i+1,.064);
    retail.panel(retail.metal,p,q,3.936,3.981,i/8,(i+1)/8,silver);
    retail.panel(retail.metal,p,q,3.843,3.938,i/8,(i+1)/8,0x494e54);
    retail.panel(retail.metal,a,b,3.667,3.844,i/8,(i+1)/8,0x7c8587);
    k.beam(a,b,3.654,.034,.025,0x3e4146);
    const r=curve(i,.416),s=curve(i+1,.416);
    k.solid.quad(pt(a,3.659),pt(b,3.659),pt(s,3.64),pt(r,3.64),linear(0x4d4e4a));
  });
  for(let i=-4;i<=4;i++){
    const d=i%2===0?.52:-1.43;
    k.beam(f(i,d),f(i,d+.93),3.607,.054,.054,0x27272c);
    k.tube(f(i,d+.05),f(i,d+.89),3.601,3.601,.015,0xffedc6,lamp,4);
  }
  for(const s of [-2.097,2.097]){
    const ring=(scale=1)=>Array.from({length:18},(_,i)=>{
      const t=i*Math.PI/9;
      return f(s+.432*scale*Math.sin(t),.123+.987*scale*Math.cos(t));
    });
    k.block(ring(.92),.148,.362,0x716e69);
    k.block(ring(),.51,.089,0xa39f94);
    edges(ring(),(a,b)=>wall(a,b,.14,.43));
    for(const t of [-.599,.826]){
      const q=f(s,t);
      k.tube(q,q,.589,3.666,.097,silver,k.solid,9);
      k.tube(q,q,.594,.642,.113,0x696968);
    }
    // Small petal-shaped stainless street furniture near the outer lip.
    const centre=f(s,1.527);
    const petal=(i,r,h,wave=0)=>{
      const t=i*Math.PI/18;
      return pt([centre[0]+r*Math.cos(t),centre[1]+r*Math.sin(t)],h+wave*Math.sin(6*t));
    };
    k.block(circle(centre,.24,16),.146,.063,0x7c7a71);
    for(let i=0;i<36;i++){
      const tone=linear([0x69696b,0x979894,0xdcd8ce,0xb7b7b3,0x87878a,0x747373][i%6]);
      for(const [r,h,R,H,w]of [[.167,.184,.269,.702,0],[.269,.702,.248,1.157,.042]])
        k.solid.quad(petal(i,r,h),petal(i+1,r,h),petal(i+1,R,H,w),petal(i,R,H,w),tone);
    }
    k.floor(circle(centre,.246,22),1.077,0x303434,k.solid);
    edges(circle(centre,.271,10),(a,b)=>wall(a,b,.141,1.016));
  }
}
function hedge({k,wall},s,v,ds,dv,turn=0){
  const here=axis(...f(s,v),Math.cos(turn+1.947),Math.sin(turn+1.947));
  const shape=Array.from({length:20},(_,i)=>{
    const t=i*Math.PI/10;
    const soft=u=>Math.sign(u)*Math.pow(Math.abs(u),.521);
    return here(ds*soft(Math.cos(t)),dv*soft(Math.sin(t)));
  });
  k.block(shape,.148,.548,0x353636);
  edges(shape,(a,b)=>{wall(a,b,.14,.968);k.beam(a,b,.635,.028,.032,gunmetal);});
  for(let j=0;j<2;j++){
    const n=Math.ceil(ds*2/.459);
    for(let i=0;i<n;i++){
      const u=i*2/n-1+1/n;
      k.tuft(here(u*ds,(j-.5)*dv*.893),.649,.442+(i%2)*.078,
        .439+.076*Math.sin(j+17*i),[0x41582b,0x65713b,0x294427,0x4f6731][(i+3*j)%4],7);
    }
  }
}
function flag({k,streetStart,artStart,lamp,wall},s,v){
  const p=plaza(s,v);
  k.block(circle(p,.282,16),.142,.175,gunmetal);
  k.tube(p,p,.29,4.61,.051,smoke,k.solid,8);
  k.tube(p,p,4.527,4.693,.32,gunmetal,k.solid,12);
  k.floor(circle(p,.289,14),4.501,0xffecd3,lamp);
  k.beam(plaza(s-1.37,v),plaza(s+1.37,v),4.312,.081,.064,silver);
  for(const side of [-1,1]){
    const a=plaza(s+.098*side,v),b=plaza(s+1.288*side,v);
    k.face(k.solid,a,b,2.253,2.041,side===1?0x555e8e:0x954352);
    for(const u of [-.012,.012]){
      const l=u<0?1.237:.13,r=u<0?.13:1.237;
      k.sign(plaza(s+l*side,v+u*side),plaza(s+r*side,v+u*side),2.394,.181,streetStart+4);
      k.sign(plaza(s+l*side,v+u*side),plaza(s+r*side,v+u*side),2.636,1.565,artStart+(side>0?3:4));
    }
  }
  edges(circle(p,.186,8),(a,b)=>wall(a,b,.153,2));
}
export function magnoliaShade(ctx){
  shelter(ctx);
  hedge(ctx,-.374,-1.938,4.772,.597);
  hedge(ctx,-6.534,.143,1.58,1.936);
  hedge(ctx,6.808,-.366,1.171,1.754,-.18);
  hedge(ctx,10.163,-1.714,1.854,.972,-.446);
  flag(ctx,22.44,-1.917);
  flag(ctx,19.267,-9.678);
}
