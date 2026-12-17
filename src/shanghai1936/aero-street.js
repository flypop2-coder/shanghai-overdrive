// Flight association west/east elevations and details. Compare plates 8–12,
// 29 and 30 of the 1936 dedication booklet. Stone, metal and paint colours
// are inferred. Front wing windows follow the as-built photograph.
import {plane as P,halfBody} from './aero-plan.js';
import {frame} from './foochow-street.js';
const pi=Math.PI,tau=2*pi,sides=[-1,1];
const wall=0xc1b9ad,cut=0x9d9688,shade=0x837b6d,rim=0xe4daca,ivory=0xf1e5ce,ink=0x243336,
 bronze=0x584433,metal=0x343534,timber=0x563424,gold=0xbd9556;
const origin={x:0,z:0,a:1,b:0,angle:0};
const turn=(h,x,z,a=0)=>frame(h,origin,x,z,a);
function ribbon(g,x,y,w,H,on,panes=4){
 g.box(x,y,.031,w+.193,H+.179,.125,cut);
 g.box(x,y,.099,w+.091,H+.092,.078,ink);
 g.box(x,y,.146,w,H,.023,on?0xe2b87a:0x415356,on?'glow':'paint');
 for(let j=0;j<=panes;j++)g.box(x+(j/panes-.5)*w,y,.181,.038,H+.042,.079,metal);
 g.box(x,y+H*.187,.181,w,.044,.08,metal);
 g.box(x,y-H*.5-.079,.123,w+.247,.113,.282,shade);
 g.box(x,y+H*.5+.076,.129,w+.203,.105,.277,wall);
}
function roundBlock(h,w,d,z,H,c,r=1.31){
 const y=H/2-.07;
 h.box(0,y,z,w-2*r,H+.14,d,c);
 for(const s of sides){
  h.box(s*(w-r)/2,y,z,r,H+.14,d-2*r,c);
  for(const t of sides)h.cyl(s*(w/2-r),y,z+t*(d/2-r),r,H+.14,c,'paint',28);
 }
 h.box(0,H+.018,z,w-2*r,.054,d+.072,cut);
}
// Low relief on the stone posts. Each sinuous shaft has a paired crest,
// whiskers and a recessed cloud motif between its coils.
function carvedGate(h,x,z){
 const b=h.box;
 for(const s of sides){
  const X=x+1.338*s;
  h.cyl(X,1.991,z,.299,3.309,cut,'paint',16);
  for(const y of [.491,3.456]){
   h.cyl(X,y,z,.359,.193,shade,'paint',16);
   h.cyl(X,y+.092,z,.387,.093,rim,'paint',16);
  }
  const point=(i,a=0,r=.31)=>{
   const t=i*.282+a;
   return [X+s*r*Math.sin(t),.588+i*.0516,z+r*Math.cos(t)];
  };
  for(let i=0;i<51;i++){
   h.rod(point(i),point(i+1),.074+.023*i/52,wall,'paint',7);
   if(i%2===0)h.rod(point(i,-.17),point(i+1,.063,.405),.048,ivory,'paint',5,.006);
   if(i%10===3)for(let k=0;k<8;k++){
    const q=n=>[X+.134*Math.cos(n*.69),.674+.0516*i+.136*Math.sin(n*.69),z+.31];
    h.rod(q(k),q(k+1),.023,rim,'paint',6);
   }
  }
  h.ball(X-.042*s,3.202,z+.301,.174,.152,.161,rim);
  h.ball(X-.176*s,3.141,z+.407,.137,.074,.094,wall);
  h.ball(X-.103*s,3.231,z+.444,.032,.029,.031,shade);
  for(const t of sides){
   h.rod([X,3.266,z+.334],[X+.169*s,3.445,z+.373+t*.096],.044,wall,'paint',6,.015);
   h.rod([X-.214*s,3.17,z+.47],[X-.289*s,3.088+t*.136,z+.496],.016,rim);
  }
  b(x+.537*s,2.002,z-.179,1.069,3.208,.133,timber);
  b(x+.544*s,2.439,z-.093,.937,1.982,.057,ink);
  for(let j=-1;j<=1;j++)b(x+(.544+.246*j)*s,2.439,z-.046,.039,1.987,.058,bronze);
  for(let j=0;j<4;j++)b(x+.544*s,1.711+j*.487,z-.04,.917,.044,.066,bronze);
  b(x+s*.132,1.527,z+.031,.054,.465,.051,gold);
 }
 b(x,2.02,z-.272,2.432,3.21,.116,ink);
 const g=turn(h,x,z);
 crest(h,g,4.029,.122,.384,bronze);
}
export function crest(h,g,y,z,r,c){
 for(const d of sides)for(let j=0;j<4;j++){
  const H=y+r*(.722-.349*j),w=r*(1.465-.232*j);
  g.box(d*(.929*r+w/2),H,z,w,.117*r,.063,c);
  g.rod(d*(.944*r+w),H,z,d*(1.112*r+w),H+.23*r,z,r*.063,c);
 }
 h.rod(g.p(0,y,z-.022),g.p(0,y,z+.046),r,c,'metal',32);
 h.rod(g.p(0,y,z+.047),g.p(0,y,z+.053),r*.916,wall,'paint',32);
 const pos=(j,a)=>g.p(Math.cos(j*pi/6)*r*a,y+Math.sin(j*pi/6)*r*a,z+.064);
 for(let j=0;j<12;j++)h.rod(pos(j,.811),pos(j,.429),r*.038,c);
 h.rod(g.p(0,y,z+.071),g.p(0,y,z+.079),r*.287,c,'metal',22);
}
// The three parapets above the well. The central glass admits daylight
// into the memorial gallery and the bottom of the rotunda.
export function altar(h,base=13.034,z=P.nose){
 for(const [j,r]of [6.19,4.683,3.445].entries()){
  const y=base+j*.427,segments=36-j*9;
  h.cyl(0,y,z,r,.589,rim,'paint',72);
  h.cyl(0,y+.214,z,r+.057,.111,cut,'paint',72);
  const pt=(i,y)=>[Math.sin(i*tau/segments)*(r-.105),y,z+Math.cos(i*tau/segments)*(r-.105)];
  for(let i=0;i<segments;i++){
   if(i===(segments>>1)||i===Math.floor((segments-1)/2))continue;
   const [x,Y,v]=pt(i,y+.534);
   h.box(x,Y,v,.128,.642,.13,wall,'paint',i*tau/segments);
   h.ball(x,Y+.333,v,.091,.106,.091,ivory,'paint',6);
   for(const H of [.364,.682])h.rod(pt(i,y+H),pt(i+1,y+H),.053,wall,'paint',8);
   for(const t of [.3,.7])h.rod(pt(i+t,y+.37),pt(i+t,y+.684),.038,cut);
  }
 }
 h.cyl(0,base+1.184,z,1.782,.259,bronze,'metal',48);
 h.cyl(0,base+1.296,z,1.648,.077,0x428fbe,'glow',48);
 for(let i=0;i<12;i++)h.rod([0,base+1.344,z],[Math.sin(i*pi/6)*1.68,base+1.344,z+Math.cos(i*pi/6)*1.68],.032,bronze);
}
function drum(h,n){
 const {r,nose:z}=P;
 h.cyl(0,6.392,z,r,13.117,wall,'paint',72);
 for(const [Y,R,H,c] of [[.164,r+.128,.358,cut],[12.417,r+.045,.211,shade],[12.772,r+.18,.22,cut],[12.961,r+.354,.167,rim]])h.cyl(0,Y,z,R,H,c,'paint',72);
 for(let i=0;i<72;i++){
  const a=i*pi/36;
  h.box(Math.sin(a)*(r+.11),12.559,z+Math.cos(a)*(r+.11),.164,.198,.226,bronze,'paint',a);
 }
 for(let j=-3;j<=3;j++){
  const a=j*.285,g=turn(h,Math.sin(a)*r,z+Math.cos(a)*r,a);
  ribbon(g,0,6.567,.822,2.429,n&&Math.abs(j)!==3,2);
 }
 carvedGate(h,0,z+r+.327);altar(h);
}
function body(h,n){
 const lo=P.back,hi=P.stage,X=halfBody(lo),U=halfBody(hi);
 const slope=1.916/(hi-lo);
 const ridge=(x,z)=>[x,7.872+slope*(z-lo)+.943*(1-(x/halfBody(z))**2),z];
 for(const s of sides){
  h.quad([X*s,-.154,lo],[U*s,-.154,hi],ridge(U*s,hi),ridge(X*s,lo),wall);
  const angle=s*(pi/2+Math.atan((U-X)/(hi-lo)));
  for(let i=0;i<6;i++){
   const z=lo+1.714+i*2.972;
   const f=turn(h,s*halfBody(z),z,angle);
   for(const y of [2.218,5.494])ribbon(f,0,y,2.018,1.162,n&&(i+Math.sign(s)+Math.round(y))%3===1);
  }
  for(const k of [-.121,.051])h.rod([s*X,7.852+k,lo],[s*U,9.768+k,hi],.104,shade);
  h.rod([s*(X+.16),-.088,lo+.535],[s*(X+.16),7.903,lo+.535],.069,shade);
 }
 for(let j=-8;j<8;j++){
  const u=j/8,v=(j+1)/8;
  h.quad(ridge(u*X,lo),ridge(v*X,lo),ridge(v*U,hi),ridge(u*U,hi),j%2?0x847e75:0x8c8a7f);
  h.rod(ridge(u*X,lo),ridge(u*U,hi),.0325,cut);
  h.quad([u*X,7.733,lo],[v*X,7.733,lo],ridge(v*X,lo),ridge(u*X,lo),cut);
 }
 h.box(0,4.817,8.394,9.54,9.942,3.327,wall);
 // Upper roof access leads through the small arch at the back of the drum.
 h.box(0,11.101,8.459,3.417,2.694,3.365,wall);
 const f=turn(h,0,6.762,pi);
 f.box(0,10.461,.044,1.295,1.623,.066,ink);
 h.rod(f.p(0,11.242,.026),f.p(0,11.242,.075),.649,ink,'paint',22);
 for(const s of sides){
  f.rod(.724*s,12.334,.059,1.68*s,11.189,.059,.078,shade);
  for(let i=0;i<8;i++)f.box(1.391*s,9.773+.157*i,2.166-.248*i,.544,.196,.293,wall);
 }
}
function tail(h,n){
 const rear=-20.288,D=P.back-rear;
 roundBlock(h,P.tail*2,D,rear+D/2,4.585,wall,1.107);
 h.box(0,4.042,(P.back-P.half)/2,7.602,8.314,P.half+P.back,wall);
 const g=turn(h,0,-P.half,pi);
 g.box(0,8.287,.109,7.26,.18,.282,rim);
 g.box(0,2.001,.018,2.681,3.367,.114,cut);
 for(const s of sides){
  const t=turn(h,P.tail*s,rear+D/2,pi/2*s);
  for(const k of sides){
   ribbon(t,1.48*k,2.314,1.636,1.134,n&&k>0);
   ribbon(g,(7.552+k*1.615)*s,2.378,2.117,1.203,n&&k*s===1);
  }
  g.box(.624*s,1.873,.14,1.21,2.998,.101,ink);
  g.box(.123*s,1.417,.251,.064,.494,.094,gold);
  ribbon(g,s*1.864,5.108,1.117,1.76,n,2);
 }
 ribbon(g,0,5.108,1.117,1.76,n,2);
 g.title(0,6.837,.055,5.842,1.061,'會 協 空 航 國 中',bronze);
}
export function association(h,n){
 const z=P.nose,w=P.wing,d=P.wingDepth;
 roundBlock(h,w*2,d*2,z,10.484,wall);
 for(const s of sides){
  const end=turn(h,w*s,z,s*pi/2);
  for(let j=0;j<2;j++){
   const y=3.317+j*3.765;
   for(let i=-1;i<=1;i++)ribbon(end,i*2.56,y,1.82,1.194,n&&i===0);
   for(const side of sides){
    const f=turn(h,0,z+d*side,side>0?0:pi);
    for(let i=0;i<4;i++)ribbon(f,s*(7.76+3.498*i),y,2.462,1.244,n&&(i+2*j+s+side+2)%4<2);
   }
  }
  for(let i=0;i<3;i++){
   const link=turn(h,0,s*P.half,s>0?0:pi);
   link.box(0,.0725+i*.145,(2.5-i)*.4,4.624,.145*(1+2*i),.401,cut);
  }
 }
 body(h,n);tail(h,n);drum(h,n);
}
export function forecourt(h){
 const rect=(x,z,w,d,c,y)=>h.quad([x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],c,'aeroGround');
 rect(0,36.974,6.53,32.39,0xb2a690,-.055);
 rect(0,-42.697,5.708,43.986,0xb5a99a,-.055);
 rect(0,-27.463,39.67,3.143,0xb5a999,-.065);
 rect(0,25.253,44.74,4.938,0xb6a98e,-.051);
 rect(-23.39,-.289,3.34,55.698,0xa69a83,-.058);
 for(const s of sides){
  const pad=s<0?15.811:16.66;
  rect(s*(3.673+pad/2),39.334,pad,22.628,0x49572b,-.064);
  for(let i=0;i<9;i++)rect(s*(3.673+(i+.5)*pad/9),39.329,pad/9,22.212,[0x42542c,0x45552e,0x47572d][i%3],-.059);
  for(let i=0;i<7;i++){
   const x=s*(5.242+i*2.322);
   h.ball(x,.135,50.764,1.54,.498,.662,[0x535e28,0x4b5824,0x5f7239][i%3],'paint',7);
  }
 }
 for(const [y,r,H] of [[.076,.746,.251],[.268,.512,.186],[.521,.344,.477]])h.cyl(-8.72,y,36.38,r,H,cut);
 h.cyl(-8.72,8.213,36.38,.107,15.226,shade,'paint',9,.062);
 h.ball(-8.72,15.875,36.38,.102,.118,.102,gold);
}
