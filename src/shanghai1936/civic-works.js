import {association,forecourt} from './aero-street.js';
import {collegeGate} from './fudan-campus.js';
import * as T from 'three';
import {hall} from './hall.js';
import {resident,gait} from './citizens.js';
import {arena,stairs} from './civic-plan.js';

// The archive views are frontal, except for the aerial view of the three
// sports grounds. Sides, rear elevations, glazing and colours are inferred.
const both=[-1,1],pi=Math.PI,tau=2*pi;
const lime=0xe1d4b6,stone=0xc0b397,stucco=0xe2d9be,grey=0x938875,ebony=0x342f29,
 glass=0x42565b,jade=0x266150,teal=0x2e6064,red=0x993727,brick=0x994a33,gold=0xcf932d,
 bronze=0x63432a,lit=0xffcd75,smoke=0x555656;
const reverse=t=>[...t].reverse().join('');
function label(h,x,y,z,w,height,t,ink=gold,back=0x203939,rot=0){
 h.sign(x,y,z,w,height,reverse(t),ink,back,rot);
}
function windowBay(h,x,y,z,w,height,night,i=0,rot=0){
 const sheet=night&&i%5===1,front=Math.cos(rot),side=Math.sin(rot);
 function put(u,v,d,W,H,D,c,kind){
  h.box(x+u*front+d*side,y+v,z-u*side+d*front,W,H,D,c,kind,rot);
 }
 put(0,0,0,w+.18,height+.19,.16,grey);
 put(0,0,.082,w,height,.1,sheet?lit:glass,sheet?'glow':'paint');
 for(const a of [-.5,0,.5])put(w*a,0,.15,.073,height,.068,ebony);
 put(0,height*.24,.16,w,.085,.07,ebony);
 put(0,-height*.5,.085,w+.37,.125,.34,lime);
}
// Four continuous roof planes. The hips, upturned eaves and raised tile
// ribs follow the same curve so they still meet when seen from above.
function tiles(h,x,y,z,w,d,rise,tint,ridge,tall=false){
 const end=w/2-ridge/2;
 function edge(s,t,side){
  const f=Math.abs(s)**6;
  return [x+(w*.5-end*t)*s,y+rise*(t*(.43+.57*t)+f*(.16-.11*t)),z+d*.5*(1-t)*side];
 }
 h.box(x,y-.35,z,w-.7,.5,d-.55,bronze);
 for(const side of both){
  const N=Math.round(w/.58);
  for(let i=0;i<N;i++){
   const a=i*2/N-1,b=a+2/N;
   for(let j=0;j<5;j++){
    const t=j/5,u=t+.2,A=edge(a,t,side),B=edge(b,t,side);
    h.quad(A,B,edge(b,u,side),edge(a,u,side),i%2?tint:tint===jade?0x316e59:tint===gold?0xe1a83b:tint);
    if(!j)h.quad(A,B,[B[0],y-.52,B[2]],[A[0],y-.52,A[2]],0x634331);
   }
  }
  for(let i=0;i<5;i++){
   const a=i/5,b=a+.2;
   const l=edge(side,a,-1),r=edge(side,a,1),L=edge(side,b,-1),R=edge(side,b,1);
   h.quad(l,r,R,L,tint);
   for(const [A,B] of [[l,L],[r,R]])h.rod(A,B,.16,tint);
  }
  const [u,v]=edge(side,1,1);
  h.rod([u,v,z],[u+side*.56,v+(tall?1.36:.8),z],.27,tint,'paint',8,.13);
  h.ball(u+side*.48,v+.65,z,.27,.3,.31,tint);
 }
 h.box(x,y+rise+.14,z,ridge+.7,.51,.54,tint);
 h.box(x,y+rise+.41,z,ridge+.86,.14,.63,tint);
}
function column(h,x,y,z,height,r){
 h.cyl(x,y+height/2,z,r,height,red,'paint',12,r*.92);
 h.cyl(x,y+.37,z,r*1.47,.76,lime);
 for(let i=0;i<4;i++){
  h.box(x,y+height-1.01+i*.275,z,r*(2.5+i),.29,r*(2.3+i),[teal,gold,teal,red][i]);
 }
}
// A shallow arch with an inset reveal. Interior of passage remains open.
function arch(h,x,y,z,width,spring,depth,top,c,open=false){
 const r=width/2,point=(j,v)=>[x+r*Math.cos(pi*j/12),y+spring+r*Math.sin(pi*j/12),z+v];
 for(let j=0;j<12;j++){
  const a=point(j,0),b=point(j+1,0);
  h.quad(a,b,[b[0],y+top,z],[a[0],y+top,z],c);
  h.quad(a,b,point(j+1,-depth),point(j,-depth),grey);
  if(!open)h.quad(point(j,-depth),point(j+1,-depth),[b[0],y+spring,z-depth],[a[0],y+spring,z-depth],glass);
 }
 for(const s of both)h.box(x+s*(r+.2),y+spring*.5,z-depth*.5,.42,spring,depth,c);
 if(!open){
  h.box(x,y+spring/2,z-depth,width,spring,.12,bronze);
  for(const s of both){
   h.box(x+s*r*.48,y+spring*.59,z-depth+.08,r*.84,spring*.74,.08,glass);
   h.rod([x+s*.13,y+1,z-depth+.18],[x+s*.13,y+1.48,z-depth+.18],.04,gold);
  }
 }
}
function government(h,n){
 // Municipal hall, south. White plinth, double colonnade and three stairs.
 h.box(0,2.94,-.6,92,6.23,27,stone);
 h.box(0,6.1,0,92.9,.52,28.2,lime);
 h.box(0,10.76,-1,85,9.7,20,brick);
 for(let i=-6;i<=6;i++){
  const x=i*6.4;
  for(const s of both){
   windowBay(h,x,3.04,12.94,1.56,2.42,n,i);
   for(let j=0;j<2;j++)windowBay(h,x,8.45+j*4.27,s>0?9:-11,4.94,3.36,n,i+2*j,s>0?0:pi);
   if(s>0){
    for(let k=-2;k<3;k++)h.box(x+k*1.13,8.43,9.22,.1,3.4,.09,red);
    h.box(x,10.66,10.74,6.38,.33,3.9,red);
    h.box(x,14.92,11.4,6.38,.64,5.12,teal);
    h.box(x,14.53,13.85,6.38,.12,.1,gold);
   }
  }
 }
 for(let i=-7;i<=6;i++){
  const x=(i+.5)*6.4;
  column(h,x,6.22,12.26,9.67,.47);
  column(h,x,6.22,-12.26,9.67,.47);
  if(![3.5,6.5].includes(Math.abs(i+.5)))continue;
  h.box(x,8.89,12.7,4,16.9,3.58,lime);
  for(const y of [3.1,8.6,13.05])windowBay(h,x,y,14.52,1.32,2.16,n,i);
 }
 for(const side of both){
  h.box(side*32.35,15.37,0,25.6,.68,26.4,teal);
  tiles(h,side*32,16.15,0,29,28,5,jade,9);
  for(let i=-2;i<=2;i++)windowBay(h,side*46,3.06,i*4.92,1.7,2.3,n,i,side*pi/2);
  for(let i=0;i<24;i++)h.box(side*(11+i*1.42),6.9,13.54,.26,1.18,.26,lime);
  h.box(side*28,7.48,13.54,34,.2,.31,lime);
 }
 h.box(0,15.96,0,42,1.13,27,teal);
 h.box(0,16.49,0,42.6,.16,27.8,gold);
 tiles(h,0,17.18,0,45,30,8.4,jade,30,true);
 label(h,0,13.22,13.45,6.9,1.8,'上海市政府');
 for(const x of [-8.4,-2.8,2.8,8.4]){
  h.rod([x,.4,25.6],[x,7.06,14],.32,stone);
  for(let i=0;i<=6;i++)h.box(x,6.78-i*1.05,14.2+i*1.84,.51,1.62,.51,lime);
 }
 for(let i=0;i<stairs.steps;i++){
  const height=(i+1)*stairs.rise;
  h.box(0,height/2,stairs.start-(i+.5)*stairs.tread,16.8,height,stairs.tread,i%2?stone:0xc7baa3);
 }
}
// The April 13 visitor account describes two working pools, a bronze
// doorway, gold paint and yellow tiles. Jet count and pattern are inferred.
function poolPoint(x,i,t){
 const a=tau*i/12,r=1.327+t*1.876;
 return [x+r*Math.cos(a),1.747+t*1.039-2.192*t*t,29+r*Math.sin(a)];
}
function fountain(h,X){
 h.cyl(X,.189,29,4.12,.539,stone,'paint',40);
 h.cyl(X,.383,29,4.039,.192,grey,'paint',40);
 h.cyl(X,.503,29,4.096,.155,lime,'paint',40);
 h.cyl(X,.574,29,3.831,.047,0x59858c,'paint',40);
 for(let j=0;j<32;j++){
  const a=tau*j/32;
  h.box(X+3.981*Math.sin(a),.561,29+3.981*Math.cos(a),.77,.091,.276,j%2?0xb9af9c:stone,'paint',a);
 }
 h.cyl(X,1,29,.57,1.37,lime,'paint',20,.357);
 h.cyl(X,1.493,29,.684,.363,stone,'paint',20,1.404);
 h.cyl(X,1.683,29,1.49,.106,lime,'paint',24);
 h.cyl(X,1.747,29,1.399,.036,0x679ba0,'paint',24);
 for(let i=0;i<12;i++)for(let j=0;j<8;j++)
  h.rod(poolPoint(X,i,j/8),poolPoint(X,i,(j+1)/8),.039-.002*j,0x93bdc4,'paint',5,.036-.002*j);
}
function poolSpray(root){
 const spray=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:0xd2e9e9}),96);
 spray.frustumCulled=false;spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
 const m=new T.Matrix4();root.add(spray);
 return (near,t)=>{
  spray.visible=near;if(!near)return;
  let k=0;
  for(const x of [-24,24])for(let i=0;i<12;i++)for(let j=0;j<4;j++){
   const f=(t*1.484+i*.181+j*.25)%1;
   const [a,b,c]=poolPoint(x,i,f);
   m.makeScale(.027+.015*f,.041+.032*f,.034).setPosition(a,b,c);
   spray.setMatrixAt(k++,m);
  }
  spray.instanceMatrix.needsUpdate=true;
 };
}
function exhibitionWalk(h){
 const paving=(x,z,w,d,c,y=-.047)=>{
  const p=(i,j)=>[x+i*w*.5,y,z+j*d*.5];
  h.quad(p(-1,-1),p(-1,1),p(1,1),p(1,-1),c,'aeroGround');
 };
 paving(0,40.79,8.16,42.41,0xa7a39b);
 paving(38.425,56.2,76.85,4.286,0xab9d88,-.044);
 for(const s of both){
  paving(s*17.337,30.77,25.891,20.937,0xada89c);
  for(let j=0;j<8;j++)paving(s*17.337,21.71+j*2.58,25.877,.023,0x77736f,-.04);
  for(let j=0;j<10;j++)paving(s*(5.747+j*2.571),30.728,.027,20.921,0x817c71,-.039);
  paving(s*4.231,30.682,.36,21.044,0x9b9584,-.038);
  paving(s*4.031,47.587,.126,13.176,0x888473,-.038);
  paving(s*16.59,47.628,24.31,11.741,0x40572b);
  for(let i=0;i<9;i++){
   h.ball(s*(5.923+i*2.702),.284,52.942,1.374,.475,.864,i%3?0x42562b:0x5a6b31,'paint',7);
   h.ball(s*(5.923+i*2.702),.223,42.664,1.442,.446,.823,0x4e6936,'paint',7);
  }
  for(const z of [24.47,39.97,51.03]){
   h.cyl(s*4.41,1.746,z,.083,3.575,ebony,'paint',9);
   h.ball(s*4.41,3.697,z,.251,.292,.251,lime,'glow');
  }
 }
 for(let i=0;i<13;i++){
  paving(0,20.89+2.477*i,8.07,.026,0x756f63,-.038);
  for(const s of both)paving(s*3.577,22.088+2.477*i,.392,2.382,0x897f70,-.035);
 }
}
function collections(h,n){
 const w=55,z=19.5;
 h.box(0,4.99,0,w-18,10.3,16,stucco);
 for(const s of both){
  const x=s*(w/2-5);
  h.box(x,4.98,-.3,10,10.36,2*z-.6,stucco);
  h.box(x,10.18,-.3,10.25,.33,2*z-.4,lime);
  h.box(x,.54,-.3,10.32,1.25,2*z-.35,stone);
  for(let i=-3;i<=3;i++)for(let j=0;j<2;j++){
   windowBay(h,x+s*5,2.89+4.57*j,i*4.69,1.47,j?3:2.3,n,i+j,s*pi/2);
   windowBay(h,x-s*5,2.89+4.57*j,i*4.69,1.25,2.5,n,i+j,-s*pi/2);
  }
  for(let j=-1;j<=1;j++)for(let k=0;k<2;k++){
   windowBay(h,s*(14.37+j*2.48),2.91+4.57*k,8,1.43,k?2.81:2.12,n,j+k);
   if(j||k)windowBay(h,x+j*2.92,2.89+4.38*k,z-.59,1.19,k?2.92:2.16,n,j+k);
  }
  arch(h,x,0,z+.3,2.78,2.15,.83,4.2,lime);
  h.box(x,4.34,z-.08,4.34,.32,1.93,lime);
  for(let i=-1;i<=1;i++)h.box(x+i*1.51,4.9,z+.6,.21,.9,.25,stone);
 }
 h.box(0,5.96,5,19.42,12.26,(z-5)*2,stucco);
 h.box(0,13.53,7,15,3.25,17,stucco);
 h.box(0,11.97,7,16.4,.43,18,stone);
 for(let i=-2;i<=2;i++){
  if(i!==0)windowBay(h,i*3.66,7.27,z,1.61,3.73,n,i);
  if(i)windowBay(h,i*3.66,2.45,z,1.26,1.93,n,i+1);
  h.box(i*3,12.76,15.68,.37,1.58,.37,lime);
 }
 for(let j=-1;j<=1;j++)arch(h,j*3.03,12.52,15.74,1.54,.87,.17,1.8,stone);
 arch(h,0,0,z+1.07,3.39,2.46,1,4.48,lime);
 h.box(0,4.57,z+.58,5.73,.39,1.66,lime);
 windowBay(h,0,7.26,z,1.73,3.67,n,1);
 for(const s of both)for(let k=0;k<6;k++)column(h,s*(1.3+1.19*k),14.23,15,1.46,.17);
 h.box(0,15.01,7,16.31,.47,17.64,teal);
 tiles(h,0,15.58,7,19.74,19.82,2.8,gold,10);
 h.box(0,18.09,7,12.9,2.42,13.2,red);
 h.box(0,18.95,7,14.04,.66,14.42,teal);
 tiles(h,0,19.58,7,16,16,3.17,gold,8);
 label(h,0,10.55,z+.15,10.31,1.43,'上海市圖書館',ebony,null);
}

// Photo of the completed museum, taken from the west. The red columns
// are inside the court, above the stairs. The wings step down towards
// the two pools, leaving the middle five lights clear of the tower.
function cityMuseum(h,n){
 const wall=0xaa9f8d,ivory=0xd5ccba,plinth=0x8e8777;
 h.box(0,5,-6,58,10.28,28,wall);
 h.box(0,10.2,-6,58.26,.26,28.23,stone);
 h.box(0,5.97,6,20,12.21,28,0xbab1a2);
 for(const y of [9.775,10.057]){
  h.box(0,y,8.009,58.02,.077,.142,plinth);
  for(const s of both)h.box(s*29,y,-6,.131,.077,28,plinth);
 }
 for(const y of [1.154,3.916,4.836,9.512,11.326])
  h.box(0,y,20.01,20.009,.034,.019,0x978e7e);
 for(const s of both){
  for(let i=-3;i<=3;i++)for(let k=0;k<2;k++)
   windowBay(h,s*29,2.43+k*4.9,-6+3.66*i,1.31,2.44,n,i+k,s*pi/2);
  for(let j=-3;j<=3;j++)for(let k=0;k<2;k++)
   windowBay(h,s*(14.36+j*4),2.66+4.82*k,-20,1.438,2.32,n,j+k,pi);
  const x=s*24;
  h.box(x,2.32,14,10,4.93,12,ivory);
  h.box(x,.32,14,10.23,.79,12.38,plinth);
  h.box(x,4.79,14,10.19,.184,12.19,stone);
  for(let j=0;j<4;j++){
   const X=x+s*(j-1.5)*2.184;
   windowBay(h,X,2.297,20,1.14,1.809,n,j);
   h.box(X,3.37,20.13,1.71,.19,.37,stone);
   for(const k of both)h.box(X+k*.51,3.152,20.103,.128,.292,.205,plinth);
   windowBay(h,s*29,2.39,9.47+j*3,1.353,1.85,n,j,s*pi/2);
  }
  const mid=s*14.5;
  arch(h,mid,0,8.638,2.65,2.03,.571,3.64,ivory);
  for(const k of both){
   h.box(mid+k*2.978,2.369,8.237,2.978,4.975,.469,wall);
   h.box(mid+k*2.978,.4,8.283,2.93,.92,.61,plinth);
  }
  h.box(mid,4.091,8.264,3.05,.91,.508,wall);
  for(let i=0;i<3;i++)h.box(mid,4.612+i*.116,8.36,9,.109,.75-.089*i,stone);
  for(let i=0;i<4;i++)windowBay(h,s*10,7.47,9.561+i*2.85,1.39,2.98,n,i,s*pi/2);
  for(const [y,w] of [[.44,.86],[4.51,.16],[11.77,.387],[12.04,.157]])
   h.box(s*5.94,y,20.058,8.137,w,.261,y===.44?plinth:stone);
  for(const X of [3.31,5.65])windowBay(h,s*X,2.183,20,1.03,1.846,n,X===3.31?1:3);
  fountain(h,x);
 }
 for(let i=-2;i<=2;i++){
  const x=i*2.234;
  windowBay(h,x,7.189,20,1.314,3.849,n,i+2);
  for(let j=0;j<5;j++)h.box(x,5.671+j*.733,20.166,1.267,.053,.036,ebony);
 }
 arch(h,0,0,20.627,2.877,2.266,.585,3.87,ivory);
 h.box(0,4.26,20.293,3.69,.8,.737,ivory);
 for(const s of both){
  h.box(.701*s,1.152,20.24,1.386,2.279,.166,bronze,'metal');
  for(let j=0;j<5;j++)for(let i=0;i<3;i++)
   h.ball(s*(.202+i*.497),.25+.421*j,20.334,.05,.05,.043,gold,'metal');
  h.rod([s*.219,.96,20.402],[s*.219,1.389,20.402],.054,gold);
 }
 label(h,0,10.34,20.07,9.27,1.234,'上海市博物館',ebony,null);
 h.box(0,12.122,6,20.539,.221,28.61,lime);
 for(let i=-9;i<=9;i++){
  h.box(i*1.086,12.697,19.879,.171,1.057,.193,lime);
  h.ball(i*1.086,13.217,19.879,.123,.132,.123,stone);
  if(i!==9)h.box(i*1.086+.543,12.592,19.89,.921,.665,.126,stone);
 }
 h.box(0,13.012,19.88,19.73,.115,.189,lime);
 h.box(0,12.481,6.91,15.26,.63,16.39,stone);
 h.box(0,13.952,6.91,11.943,2.355,12.921,ebony);
 for(const s of both)for(let i=-4;i<=4;i++){
  column(h,i*1.697,12.807,6.91+s*7.62,2.631,.171);
  if(Math.abs(i)<4)column(h,s*6.788,12.807,6.91+i*1.905,2.631,.171);
 }
 h.box(0,15.327,6.91,15.21,.434,16.77,teal);
 tiles(h,0,15.953,6.91,18.62,19.81,3.18,gold,9.88);
 h.box(0,18.576,6.91,12.26,2.433,13.068,red);
 h.box(0,19.736,6.91,13.44,.666,14.07,teal);
 tiles(h,0,20.304,6.91,15.91,16.09,3.139,gold,8.486,true);
}

// A lap starts at the midpoint of the east straight. Parameter is arc
// length along the straights and proportional to angle on the two bends.
function ring(d,r,y){
 const a=arena.half,R=arena.track;
 const s=d<250||d>=500?1:-1,l=d%250;
 if(l<a)return [s*l,y,s*r];
 if(l>=250-a)return [s*(250-l),y,-s*r];
 const t=(l-a)/R;
 return [s*(a+r*Math.sin(t)),y,s*r*Math.cos(t)];
}
function belt(h,a,b,r,R,y,Y,c){
 h.quad(ring(a,r,y),ring(a,R,Y),ring(b,R,Y),ring(b,r,y),c);
}
function stands(h){
 for(let j=0;j<120;j++){
  const a=j*500/120,b=(j+1)*500/120;
  belt(h,a,b,0,arena.track,-.033,-.033,0x748946);
  belt(h,a,b,arena.track,arena.track+9.76,-.026,-.026,0xb46a45);
  belt(h,a,b,arena.track+9.76,74,-.032,-.032,0x99a064);
  for(let k=0;k<=8;k++){
   const r=arena.track+k*1.22;
   belt(h,a,b,r-.05,r+.05,-.017,-.017,lime);
  }
  const gate=Math.abs(((j+30)%60)-29.5)<4;
  if(gate)continue;
  belt(h,a,b,74,74,-.14,3.08,brick);
  for(let i=0;i<22;i++){
   const y=3.08+i*.36;
   belt(h,a,b,74+i,74+i,y,y+.36,i%6?grey:stone);
   belt(h,a,b,74+i,75+i,y+.36,y+.36,i%2?stone:0xb2a58f);
  }
  belt(h,a,b,96,96,-.16,10.9,brick);
  for(const y of [1.1,6.62,9.45,10.85])belt(h,a,b,96.16,96.16,y,y+.26,stone);
 }
 // 120 red brick arch bays, set out uniformly on the outer wall.
 const length=4*arena.half+tau*96,pitch=(length/2-34)/60;
 const point=s=>s<64?s:s<64+pi*96?64+(s-64)*arena.track/96:250-(length/2-s);
 for(const side of [0,250])for(let i=0;i<60;i++){
  const a=17+(i+.5)*pitch;
  const edge=(x,y)=>ring(side+point(a+x),96.12,y);
  h.quad(edge(-2.09,-.14),edge(2.09,-.14),edge(2.09,3.06),edge(-2.09,3.06),ebony);
  for(let k=0;k<9;k++){
   const cap=(j,r)=>edge(Math.cos(j*pi/9)*r,3.06+r*Math.sin(j*pi/9));
   h.quad(cap(k,2.09),cap(k+1,2.09),edge(0,3.06),edge(0,3.06),ebony);
   h.quad(cap(k,2.09),cap(k+1,2.09),cap(k+1,2.39),cap(k,2.39),stone);
  }
 }
 for(const s of both){
  const z=s*85;
  h.box(0,12.2,z,34,7.4,23,stucco);
  for(const x of [-15,-4,4,15]){
   h.box(x,4.16,z,Math.abs(x)>10?4:2.54,8.7,23,stucco);
  }
  for(const x of [-9,0,9]){
   for(const side of both)arch(h,x,0,z+side*11.5,5.45,5.48,side>0?.63:.5,8.59,lime,true);
   h.box(x,8.27,z,5.58,.48,22,grey);
   for(const side of both)h.box(x+side*3.16,4.07,z,.88,8.46,22.93,stone);
  }
  for(const side of both){
   const face=z+side*11.56;
   label(h,0,12.5,face,15.8,2.6,side===s?'上海市體育場':s>0?'我武維揚':'自強不息',bronze,null,side>0?0:pi);
   for(const x of [-14,-10,10,14])windowBay(h,x,12.71,face,1.17,2.3,false,0,side>0?0:pi);
  }
  for(const y of [8.61,15.79,16.26])h.box(0,y,z,35.1,.39,23.85,stone);
  for(const x of [-13,13]){
   h.box(x,16.97,z,4.57,1.18,5.6,lime);
   for(const a of both){
    h.cyl(x+a*.79,18,z,.18,1,bronze);
    h.box(x+a*1.62,19.32,z,.37,1.52,.41,bronze);
   }
   h.cyl(x,18.96,z,1.28,1.54,bronze,'paint',12,1.75);
   h.cyl(x,19.69,z,1.86,.19,bronze);
  }
  // White football goals and marked penalty areas.
  h.box(s*52.5,.005,0,.13,.016,68,lime);
  h.box(0,.005,s*34,105,.016,.12,lime);
  h.box(s*36,.005,0,.12,.016,40.3,lime);
  for(const v of both){
   h.box(s*44.25,.005,v*20.15,16.5,.016,.12,lime);
   h.cyl(s*52.5,1.22,v*3.66,.068,2.44,lime);
   h.rod([s*52.5,2.44,v*3.66],[s*54,0,v*3.66],.049,lime);
  }
  h.rod([s*52.5,2.44,-3.66],[s*52.5,2.44,3.66],.07,lime);
  for(let i=0;i<8;i++)h.box(s*(63-i*.83),.01,arena.track+.6+i*1.22,.14,.02,1.22,lime);
 }
 h.box(0,.006,0,.12,.02,68,lime);
 for(let i=0;i<40;i++){
  const p=j=>[9.15*Math.cos(j*tau/40),.012,9.15*Math.sin(j*tau/40)];
  h.rod(p(i),p(i+1),.06,lime);
 }
 for(const s of both){
  h.box(s*81,-.042,0,25,.05,22,s>0?0xcdb385:0xa66746);
  if(s>0)continue;
  for(const k of both){
   h.box(-81,.008,k*5.48,23.8,.018,.09,lime);
   h.box(-81+11.9*k,.008,0,.1,.018,11,lime);
   h.cyl(-81,.58,k*6,.056,1.17,grey);
   for(let j=0;j<9;j++)h.box(-81,.06+j*.11,0,.022,.022,12,ebony);
  }
 }
}
function waterSport(h,n){
 h.box(0,-.098,0,130,.16,89,stone);
 h.box(0,-.015,0,50,.03,20,0x3d8c90);
 for(let i=0;i<8;i++){
  h.box(0,.028,i*2.5-8.75,48,.023,.26,0x2a656e);
  if(i)h.box(0,.089,i*2.5-10,50,.04,.06,lime);
  for(const s of both){
   h.box(s*25.7,.32,i*2.5-8.75,.85,.63,.76,lime);
   h.box(s*25.7,.65,i*2.5-8.75,1,.12,.92,teal);
  }
 }
 for(const s of both){
  h.box(0,.13,s*10.36,51,.29,.68,stucco);
  for(let j=0;j<9;j++)h.box(0,.15+j*.24,s*(14+j*1.23),67,.4+j*.48,1.23,stone);
  h.box(s*49,3.63,0,21,7.66,68,lime);
  for(let i=-5;i<=5;i++){
   windowBay(h,s*49+i*1.55,4.55,34,1,2.56,n,i);
   windowBay(h,s*38.5,3.87,i*5.66,3.19,3.61,n,i,-s*pi/2);
  }
  for(let j=0;j<16;j++){
   h.cyl(j*4.4-33,4.69,s*25,.06,6.95,ebony);
   h.ball(j*4.4-33,8.11,s*25,.34,.34,.34,n?lit:lime,'glow');
  }
 }
 for(let i=0;i<3;i++){
  h.box(-30,1.6+i*1.4,0,.69,3.2+i*2.8,2.4,lime);
  h.box(-28,3.2+i*2.8,0,5,.28,2.41,stucco);
 }
}
function gym(h,n){
 h.box(0,6.17,0,62,12.74,78,lime);
 for(let i=-10;i<10;i++){
  const p=(k,z)=>[k*3.1,19.86-.074*k*k,z];
  h.quad(p(i,-39),p(i,39),p(i+1,39),p(i+1,-39),0x696d69);
  for(const s of both)h.quad(p(i,s*39),p(i+1,s*39),[(i+1)*3.1,12.46,s*39],[i*3.1,12.46,s*39],stone);
 }
 for(let j=0;j<10;j++)for(const s of both){
  h.box(s*12,18.75,j*7.5-34,3.63,1.79,3.29,glass);
  h.box(s*12,19.77,j*7.5-34,4.21,.35,3.64,stone);
  windowBay(h,s*31,7,j*7.48-34,2.52,6.77,n,j,s*pi/2);
 }
 for(let i=-4;i<=4;i++)windowBay(h,i*5.22,8.6,39,1.79,6.21,n,i);
 for(const x of [-5,0,5])arch(h,x,0,39.9,3.79,2.65,.79,5.1,lime);
 label(h,0,14.62,39.11,17,1.66,'上海市體育館',ebony,null);
}

function hospital(h,n){
 h.box(0,6.19,-2,102,12.74,20,stucco);
 for(let i=-11;i<=11;i++)for(let j=0;j<3;j++){
  windowBay(h,i*4.37,2.21+j*4.06,8,2.35,2.72,n,i+3*j);
  windowBay(h,i*4.37,2.21+j*4.06,-12,2.35,2.72,n,i+2*j,pi);
 }
 for(const x of [-41,0,41]){
  h.box(x,6.88,11,18,14.16,6,stone);
  h.box(x,14,11,18.51,.52,6.36,lime);
  for(let i=-2;i<=2;i++)windowBay(h,x+i*3.5,9.64,14,1.48,7.64,n,i);
  for(let i=-1;i<=1;i++)arch(h,x+i*4,0,14.47,3.24,2.76,.43,4.67,stucco);
 }
 label(h,0,5.26,14.57,12,1.3,'上海市立醫院',ebony,stucco);
 h.box(0,15.29,11,.72,2.42,.27,red);h.box(0,15.29,11,2.42,.79,.27,red);
}
function depot(h,n){
 h.box(0,1.98,0,42,4.34,11,lime);
 for(let i=-6;i<=6;i++)for(const s of both){
  if(Math.abs(i)<2)h.box(i*3.14,1.68,5.54*s,2.13,3.43,.2,bronze);
  else windowBay(h,i*3.14,2.38,5.54*s,1.63,1.92,n,i,s>0?0:pi);
 }
 tiles(h,0,4.6,0,45,14,2.17,smoke,34);
 label(h,0,3.8,5.92,5,1.46,'江灣站',ebony,lime);
 // In station coordinates the adjacent ascent of the line is 13/245.
 h.box(0,.16,-25.64,80,.46,27,stone,'paint',13/245);
 h.box(0,.17,-9,54,.48,9,grey);
 for(let i=-5;i<=5;i++)for(const z of [-14,-31]){
  h.cyl(i*6.23,2.5,z,.1,4.19,ebony);
  h.rod([i*6.23,3.13,z],[i*6.23,4.55,z-1.41],.085,ebony);
 }
 h.box(0,4.62,-21,68,.25,25,smoke);
 for(let i=-4;i<=4;i++)h.box(i*7,1,-19,2.59,1,.85,bronze);
}
const works={hall:government,library:collections,museum:cityMuseum,
 turf:raceground,arena:stands,pool:waterSport,gym,hospital,aviation:association,fudan:collegeGate,station:depot};
// Scale exhibits use exactly the landmark silhouettes drawn by the street.
export function miniature(h,key){works[key](h,false);}
function approach(h,o,night){
 const p=o.walk,q=o.siteCenter,len=p.len-o.e.w/2-1.46,w=p.width*.82;
 function pt(d,k,y){
  const x=-p.u*d+p.v*k,z=-p.v*d-p.u*k;
  return [q.a*x+q.b*z,y,q.d/2+q.a*z-q.b*x];
 }
 if(q.civic==='aviation')return forecourt(h);
 if(q.civic==='museum')return exhibitionWalk(h);
 const start=q.civic==='arena'?-2.7:0;
 if(q.civic==='fudan')h.quad(pt(start,-w,-.048),pt(start,w,-.048),pt(len,w,-.048),pt(len,-w,-.048),0xa99879);
 else h.quad(pt(start,w,-.054),pt(start,-w,-.054),pt(len,-w,-.054),pt(len,w,-.054),0xb9a582);
 if(len>23&&q.civic!=='fudan'&&q.civic!=='turf'&&q.civic!=='arena'){
  for(const s of both){
   const outer=Math.min(31,q.w*.46);
   const bed=(a,b,k,K,c,y)=>h.quad(pt(a,s*k,y),pt(b,s*k,y),pt(b,s*K,y),pt(a,s*K,y),c);
   for(let d=4;d<len-8;d+=23){
    const end=Math.min(d+21,len-3);
    bed(d,end,w+1,outer,0x536136,-.082);
    bed(d+.24,end-.24,w+1.32,outer-.28,d%2?0x5f743a:0x60703b,-.077);
    if(q.civic==='pool'||q.civic==='aviation'||q.civic==='gym')continue;
    for(let i=d+1;i<end;i+=2){
     const [x,,z]=pt(i,s*(w+1.79),0);
     h.ball(x,.26,z,1.16,.47,1.11,i%3?0x3e572d:0x4a6131,'paint',7);
    }
   }
  }
 }
 for(const s of both)for(let i=17;i<len-3;i+=22){
  const [x,,z]=pt(i,s*(p.width+.79),0);
  h.cyl(x,1.88,z,.086,4.11,ebony);
  h.cyl(x,.46,z,.19,1.03,ebony);
  h.ball(x,4.14,z,.32,.36,.32,night?lit:lime,'glow');
 }
}
export function cityWorks(scene,plots,night){
 const active=new Map(),crowds=new Map();
 return (x,z,alt,t,traffic)=>{
  for(const o of plots.civic){
   const q=o.siteCenter,range=Math.min(1600,655+alt*1.24)+q.w*.5;
   let root=active.get(q);
   const visible=(x-q.x)**2+(z-q.z)**2<range**2;
   if(!root&&visible){
    const materials=new Map([['paint',new T.MeshLambertMaterial()],['glow',new T.MeshBasicMaterial({toneMapped:false})]]);
    if(q.civic==='aviation'||q.civic==='museum')materials.set('aeroGround',Object.assign(new T.MeshLambertMaterial(),{name:'aeroGround'}));
    const h=hall(materials);
    approach(h,o,night);works[q.civic](h,night);h.finish();root=h.root;
    root.name=q.name;root.position.set(q.x,0,q.z);root.rotation.y=q.angle;
    for(const mesh of root.children)if(mesh.isMesh&&!mesh.material.isMeshBasicMaterial)mesh.castShadow=mesh.receiveShadow=true;
    if(q.civic==='museum')root.userData.spray=poolSpray(root);
    if(materials.has('aeroGround')){
     for(const mesh of root.children)if(mesh.material?.name==='aeroGround')mesh.castShadow=false;
     materials.get('aeroGround').dispose();
    }
    scene.add(root);active.set(q,root);
   }
   if(!root)continue;
   root.visible=visible;
   root.userData.spray?.(visible&&alt<68&&Math.hypot(x-q.x,z-q.z)<148,t);
   const near=traffic&&visible&&alt<95&&Math.hypot(x-q.x,z-q.z)<(q.civic==='turf'?351:163);
   if(near&&!crowds.has(q))crowds.set(q,visitors(root,o));
   crowds.get(q)?.(near,t);
  }
 };
}

// The oval and the cinder approach are traced separately. The 1936
// sheet does not resolve the exact dimensions of the clock or stands.
function raceground(h,n){
 const m=288;
 const p=(i,r,y)=>{
  const t=i/m*2*pi,k=Math.cos(t);
  return [183*Math.max(-1,Math.min(1,k*3))+r*k,y,r*Math.sin(t)];
 };
 for(let i=0;i<m;i++){
  let a=0;
  for(const [b,c] of [[211,0x687e41],[225,0xb49565],[241,0x99714c],[256,0x577033]]){
   h.quad(p(i,a,-.057),p(i+1,a,-.057),p(i+1,b,-.057),p(i,b,-.057),c);a=b;
  }
  for(const b of [211,256]){
   if(Math.abs(p(i+.5,b,0)[0])<10&&i<m/2)continue;
   h.rod(p(i,b,-.06),p(i,b,1.32),.069,lime);
   for(const y of [.56,1.22])h.rod(p(i,b,y),p(i+1,b,y),.061,lime);
  }
 }
 for(const s of both){
  for(let j=0;j<16;j++)h.box(s*67,.35+.195*j,276+j*1.12,103,.78+j*.39,1.18,stone);
  h.box(s*67,3.26,300,103,6.74,13,brick);
  for(let j=0;j<13;j++){
   const x=s*(19+j*8);
   windowBay(h,x,3.56,306.5,4.21,2.65,n,j);
   h.cyl(x,5.18,277,.118,9.69,ebony);
   h.rod([x,7.11,277],[x,9.94,281],.088,ebony);
   h.box(x,8.27,295,.28,3.95,.31,red);
  }
  h.box(s*67,10.13,291,106,.39,36,smoke);
  h.box(s*67,9.84,272.92,106,.44,.32,bronze);
  h.box(s*67,9.86,309,106,.27,.28,bronze);
  for(let i=0;i<9;i++)h.rod([s*(16+i*12.78),1,275],[s*(16+i*12.78),7.26,293],.08,lime);
 }
 const x=-34,z=291;
 h.box(x,8.76,z,8.15,17.7,8.15,brick);
 for(const y of [11.27,18.08]){
  h.box(x,y,z,9.22,.58,9.22,lime);
  h.box(x,y+.47,z,9.73,.35,9.73,stone);
 }
 h.cyl(x,22.03,z,7.74,6.54,0x374c48,'paint',4,0);
 for(const s of both){
  for(const [r,d,c] of [[2.84,4.21,ebony],[2.58,4.32,0xffdf9b]]){
   h.rod([x,14.88,z+4*s],[x,14.88,z+d*s],r,c,'paint',32);
  }
  for(let i=0;i<12;i++){
   const a=i*pi/6;
   h.rod([x+2.14*Math.sin(a),14.88+2.14*Math.cos(a),z+4.37*s],[x+2.43*Math.sin(a),14.88+2.43*Math.cos(a),z+4.37*s],.084,ebony);
  }
  for(const [dx,dy]of [[-1.08,.71],[1.8,1.04]])h.rod([x,14.88,z+4.38*s],[x+dx,14.88+dy,z+4.38*s],.111,ebony);
  label(h,31,8.21,z+s*17.96,17,2.32,'萬國體育會',gold,teal,s<0?pi:0);
 }
}

// Animate only the closest compounds, respecting the street population switch.
// Lane offsets change the arc length on bends, so advance by each runner's
// own path distance instead of rotating everybody at one angular velocity.
export function runnerPoint(lane,distance){
 const r=arena.track+(lane+.5)*1.22,half=2*arena.half+pi*r;
 const arc=distance%(2*half),d=arc%half;
 const along=d<64?d:d<half-64?64+(d-64)*arena.track/r:250-(half-d);
 return ring(along+(arc>=half?250:0),r,.017);
}
function visitors(root,o){
 const q=o.siteCenter,group=new T.Group(),cast=[];
 function add(id,x,z,yaw){
  const actor=resident(id);
  actor.position.set(x,.01,z);actor.rotation.y=yaw;
  gait(actor,0,0);group.add(actor);cast.push(actor);
 }
 const field=q.civic==='arena';
 if(field){
  for(const id of [5,13,5])add(id,0,0,0);
  add(7,-9,35.1,.6);add(14,-10,35.3,1.65);
  add(10,-46,17,1.2);add(4,-5,55.5,pi);
 }else if(q.civic==='turf'){
  for(const s of both){
   add(3,16*s,268,pi);add(6,17*s,269,-2.9*s);
   add(10,33*s,261,pi);add(15,30*s,260,-2.7*s);
  }
 }else if(!['pool','hospital','museum'].includes(q.civic)){
  const p=o.walk,limit=Math.min(48,p.len-o.e.w-1);
  for(const [id,s,t]of [[4,-1,.18],[10,1,.35],[3,1,.41],[0,-1,.78]]){
   const u=-p.u*limit*t+p.v*s*2.16,v=-p.v*limit*t-p.u*s*2.16;
   if(q.civic==='hall'&&limit*t<12)continue;
   add(id,q.a*u+q.b*v,q.d/2+q.a*v-q.b*u,Math.atan2(p.u,p.v)-q.angle+(id===10?pi:0));
  }
 }
 root.add(group);
 return (near,t)=>{
  group.visible=near;
  if(!near||!field)return;
  for(let i=0;i<3;i++){
   const speed=3.88+.26*i,d=t*speed+14+i*7,lane=2*i+1;
   const a=runnerPoint(lane,d),b=runnerPoint(lane,d+.16);
   cast[i].position.fromArray(a);
   cast[i].rotation.y=Math.atan2(b[0]-a[0],b[2]-a[2]);
   gait(cast[i],t*(8.76+i*.37)+i,speed);
  }
 };
}
