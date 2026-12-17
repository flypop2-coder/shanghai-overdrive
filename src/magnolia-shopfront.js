import {elevation} from './magnolia-fronts.js';
import {linear} from './city-geometry.js';
import {pt,circle,edges} from './pujiang-detail.js';

export const platinum=0xc2bdb2,trim=0x494743,warm=0xffdaa1,pale=0xfff9e2,slate=0x34383c;

// Wayfinding motif in the metal reveal. Four fluted lobes, picked out
// by the overlap of blue and lime strips on either side of the ribs.
export function flowerMark(ctx,f,s,d,h,size){
  const {lamp,k}=ctx;
  const point=(j,i)=>{
    const theta=Math.PI*2*j/80;
    const r=(.814-.118*Math.cos(theta*4+i*.143))*(.76+.052*i)*size;
    return pt(f(s+r*Math.cos(theta),d+i*.019),h+r*Math.sin(theta));
  };
  for(let i=0;i<6;i++)for(let j=0;j<80;j++){
    const mix=.5+.5*Math.sin(j*Math.PI/10-i*.31);
    const colors=[0x7dcaee,0x6da5de,0x5c92d0,0x79b75c,0xb4dc60,0xe8f0a2];
    const col=linear(colors[Math.min(5,Math.floor(mix*5.99))]);
    lamp.quad(point(j,i),point(j+1,i),point(j+1,i+1),point(j,i+1),col);
  }
  for(const i of [0,6])for(let j=0;j<80;j++){
    const [x,y,z]=point(j,i),[X,Y,Z]=point(j+1,i);
    k.tube([x,z],[X,Z],y,Y,.012*size,pale,lamp,3);
  }
}

export function entranceLeaves(ctx,f,a,b,d,y,H,groups=2){
  const {k,lamp,guard}=ctx;
  const frame=(s,h=H)=>k.tube(f(s,d+.052),f(s,d+.052),y,y+h,.057,trim,k.solid,4);
  const step=(b-a)/groups;
  for(let i=0;i<groups;i++){
    const l=a+i*step,c=l+step/2;
    const w=Math.min(step*.233,1.174);
    frame(l);
    for(const u of [-1,1]){
      const p=f(c+u*.014,d+.082),q=f(c+u*w,d+.082);
      k.face(guard,p,q,y,2.783,0x849c9d);
      for(const h of [.038,2.718])k.beam(p,q,y+h,.13,.087,trim);
      frame(c+u*.028,2.771);frame(c+u*w,2.771);
      const pos=v=>f(c+u*.139,d+v);
      k.tube(pos(.224),pos(.224),y+.88,y+1.618,.025,platinum,k.solid,8);
      for(const h of [.926,1.563])k.tube(pos(.084),pos(.224),y+h,y+h,.025,trim);
    }
    const A=f(l,d+.077),B=f(l+step,d+.077);
    k.beam(A,B,y+2.766,.271,.297,platinum);
    k.tube(A,B,y+2.741,y+2.741,.041,warm,lamp,5);
    k.beam(f(c-.077,d+.219),f(c+.077,d+.219),y+2.797,.01,.063,0x3b3837);
  }
  frame(b);
}

export function soffit(ctx,f,a,b,d,y,depth,spacing=1.68){
  const {k,lamp}=ctx,{strip,rim,panel}=elevation(ctx,f);
  strip(a,b,.009,d,y,0xbeac8a);
  strip(a,b,.009,d,y+depth,platinum);
  panel(a,b,d,y,y+depth,platinum,false,2.49);
  rim(a,b,d+.018,y+.012,.039,trim);
  rim(a,b,d-.169,y-.024,.022,0xffcf82,lamp);
  const n=Math.ceil((b-a)/spacing);
  for(let i=0;i<=n;i++){
    const x=a+(b-a)*i/n;
    k.beam(f(x,.045),f(x,d-.043),y-.03,.04,.088,trim);
    if(i<n){
      const c=x+(b-a)/n*.5;
      k.tube(f(c,d*.139),f(c,d*.808),y-.031,y-.031,.041,pale,lamp,4);
    }
  }
}
export function streetPot(ctx,p,y=.151){
  const {k,wall}=ctx;
  const pot=circle(p,.412,12);
  k.block(pot,y,.684,0xc4beb5);
  k.block(circle(p,.373,12),y+.686,.053,0x4e453d);
  edges(pot,(a,b)=>wall(a,b,y-.051,1.122));
  k.tube(p,p,y+.677,y+1.11,.042,0x503d35);
  k.tuft(p,y+.913,.485,1.058,0x527737,10);
  k.tuft(p,y+1.453,.308,.825,0x496629,9);
}

export function shopRun(ctx,f,a,b,d,y,Y,modules=3,label=-1){
  const {panel,rim,lettering}=elevation(ctx,f);
  const {k,lamp}=ctx,span=(b-a)/modules;
  panel(a,b,d,y,Y,0xc8ac82,true,1.412,a/3.51);
  rim(a,b,d+.024,y+.05,.101,trim);
  rim(a,b,d+.036,Y-.144,.033,warm,lamp);
  for(let i=0;i<modules;i++){
    const l=a+span*i,r=l+span,mid=(l+r)*.5;
    const u=Math.min(2.36,span*.406);
    if(i>0)panel(l-.158,l+.158,d+.078,y,Y,trim);
    if((i%3===0&&span>7.4)||modules===1)entranceLeaves(ctx,f,mid-u,mid+u,d+.023,y,Y-y,1);
    if(i===0&&label!==-1){
      panel(mid-2.906,mid+2.906,d+.192,Y-.843,Y,slate);
      lettering(mid-2.618,mid+2.618,d+.234,Y-.732,.59,label,pale,false);
    }
    if(i%3===2){
      const p=f(l+.614,d+.117);
      k.tube(p,p,y,Y,.093,slate);
      panel(r-1.394,r-.179,d+.168,y+.441,Y-.52,trim);
      lettering(r-1.283,r-.311,d+.218,y+.597,Y-y-1.223,ctx.artStart+3+i%2,pale,false);
    }
  }
}
