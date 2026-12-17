// The west front, stair hall and ceiling are based on the completion
// photographs. No measured interior plan is known for the April fair.
import {sides,bulb} from './fittings.js';
const pi=Math.PI,warm=0xe3d4b5,stone=0xbaae98,teal=0x23615d,blue=0x264354,red=0x8a3021,
 dark=0x472a21,gold=0xe0af52,ivory=0xf3e6c9;
export const floor=4.45,well=6.65,front=7.39,back=-8.43;

// Draw the same room below the balustrade when upstairs. This also allows
// the city models to share the room's geometry batches at display scale.
export function place(h,X,Y,Z,s=1){
 const p=([x,y,z])=>[X+x*s,Y+y*s,Z+z*s];
 return {
  box(x,y,z,w,H,d,c,m,a){h.box(...p([x,y,z]),w*s,H*s,d*s,c,m,a);},
  ball(x,y,z,w,H,d,c,m,n){h.ball(...p([x,y,z]),w*s,H*s,d*s,c,m,n);},
  rod(a,b,r,c,m,n,end=r){h.rod(p(a),p(b),r*s,c,m,n,end*s);},
  cyl(x,y,z,r,H,c,m,n,end=r){h.cyl(...p([x,y,z]),r*s,H*s,c,m,n,end*s);},
  quad(a,b,c,d,tint,kind){h.quad(p(a),p(b),p(c),p(d),tint,kind);},
  sign(x,y,z,w,H,...rest){if(s===1)h.sign(...p([x,y,z]),w,H,...rest);}
 };
}
function stairRail(h,a,b,bays){
 const pt=(i,dy)=>a.map((v,k)=>v+(b[k]-v)*i/bays+(k===1?dy:0));
 for(let j=0;j<=bays;j++){
  const [x,y,z]=pt(j,0);
  h.box(x,y+.415,z,.154,1.041,.154,dark,'wood');
  h.ball(x,y+.972,z,.107,.119,.107,gold,'metal',8);
  if(j===bays)break;
  for(const d of [.131,.729,.88])h.rod(pt(j,d),pt(j+1,d),.054,dark,'wood',6);
  for(let k=1;k<6;k++)h.rod(pt(j+k/6,.125),pt(j+k/6,.734),.029,dark,'wood',6);
  h.rod(pt(j+.27,.457),pt(j+.73,.457),.044,gold,'metal');
 }
}
function doubleFlight(h){
 // Upper cross landing, central arch and the two halves of the return stair.
 h.box(0,floor-.185,-7.492,3.39,.37,1.994,stone);
 for(const s of sides){
  h.box(s*1.365,2.074,-7.492,.683,4.146,1.96,warm);
  for(let i=0;i<12;i++){
   const a=(i/12)*pi/2,b=(i+1)*pi/24;
   const edge=(theta,z)=>[s*1.04*Math.cos(theta),2.077+1.035*Math.sin(theta),z];
   const A=edge(a,-6.52),B=edge(b,-6.52);
   h.quad(A,B,[B[0],4.089,-6.52],[A[0],4.089,-6.52],warm);
   h.quad(A,B,edge(b,-8.42),edge(a,-8.42),stone);
  }
  h.box(s*5.49,1.346,-7.46,2.24,2.692,1.95,stone);
  for(let i=0;i<16;i++){
   const H=(i+1)*2.692/16;
   h.box(s*5.49,H*.5,-1.053-(i+.5)*.34,2.24,H,.342,ivory,'marble');
  }
  for(let j=0;j<10;j++){
   const H=2.692+(j+1)*(floor-2.692)/10;
   h.box(s*(4.375-(j+.5)*.268),H/2,-7.457,.269,H,1.94,warm,'marble');
  }
  stairRail(h,[s*4.389,.127,-1.07],[s*4.389,2.692,-6.485],5);
  stairRail(h,[s*4.389,2.692,-6.485],[s*1.701,floor,-6.485],3);
 }
 stairRail(h,[-1.701,floor,-6.485],[1.701,floor,-6.485],3);
}
function mosaic(h,z){
 for(const [r,y,c]of [[2.126,.013,blue],[2.045,.018,ivory],[1.98,.021,teal],[1.771,.026,ivory],[1.726,.031,stone],[1.67,.036,0xe7d7b7]])
  h.cyl(0,y-.021,z,r,.042,c,'paint',64);
 for(let i=0;i<48;i++){
  const a=i*pi/24;
  h.box(1.884*Math.sin(a),.044,z+1.884*Math.cos(a),.067,.008,.153,gold,'paint',a+.283);
  if(i%3)continue;
  const pt=(t,r)=>[r*Math.sin(t),.042,z+r*Math.cos(t)];
  h.quad(pt(a,.2),pt(a-.168,.942),pt(a,1.548),pt(a+.168,.942),i%2?teal:blue);
  h.quad(pt(a,.559),pt(a-.064,.952),pt(a,1.37),pt(a+.064,.952),gold);
 }
 h.cyl(0,.039,z,.36,.024,red,'paint',24);
}
function balcony(h){
 const slab=(x,z,w,d)=>{
  h.box(x,floor-.182,z,w,.364,d,warm,'marble');
  for(const [y,c]of [[.309,teal],[.12,gold]])
   h.box(x,floor-y,z,w+.035,.052,d+.035,c);
 };
 slab(0,(front+14.71)/2,24,14.71-front);
 slab(0,(back-14.71)/2,24,14.71+back);
 for(const s of sides){
  slab(s*9.325,-.52,5.35,front-back);
  stairRail(h,[s*well,floor,back],[s*well,floor,front],14);
  stairRail(h,[s*1.7,floor,back],[s*well,floor,back],5);
 }
 stairRail(h,[-well,floor,front],[well,floor,front],12);
 const posts=(x,z)=>{
  h.cyl(x,6.516,z,.203,4.16,red,'paint',12);
  h.cyl(x,4.695,z,.267,.49,stone,'marble');
  for(const [up,d,c]of [[.04,.55,gold],[.175,.72,blue],[.31,.796,gold],[.422,1.035,teal],[.56,1.226,red]])
   h.box(x,7.933+up,z,d,.133,d,c);
 };
 for(const s of sides){
  for(let j=0;j<=4;j++)posts(s*well,back+j*(front-back)*.25);
  for(let i=-1;i<=1;i++)posts(i*well*.5,s>0?front:back);
 }
}
function coffers(h){
 h.box(0,9.339,0,24.49,.243,29.6,teal);
 for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
  const x=i*3.325,z=j*3.955-.52;
  for(const [w,d,y,tint]of [[3.295,3.926,8.581,blue],[3.05,3.68,8.551,gold],[2.974,3.604,8.526,teal],[2.615,3.246,8.5,warm],[2.312,2.94,8.479,blue],[2.183,2.813,8.45,0x528072]])
   h.box(x,y+.379,z,w,.762,d,tint);
  for(const s of sides)for(const t of sides)
   h.box(x+s*.836,8.418,z+t*1.068,.26,.076,.26,gold,'paint',pi/4);
  h.cyl(x,8.414,z,.532,.087,gold,'paint',8);
  h.cyl(x,8.359,z,.416,.062,red,'paint',8);
  if(i%2===0&&j%2===0)bulb(h,x,7.983,z,.4,.786);
 }
 // Coloured cross beams run from capital to capital below the panels.
 for(let j=-3;j<=4;j++){
  const z=j*3.955-.52-1.9775;
  for(const [y,H,w,c]of [[8.291,.571,.274,teal],[8.447,.043,.295,gold],[8.097,.061,.299,gold],[8.007,.115,.389,red]])h.box(0,y,z,23.88,H,w,c);
  for(let k=-3;k<=3;k++){
   h.box(k*3.325,8.271,z,1.858,.212,.282,blue);
   for(let i=-1;i<=1;i++)h.box(k*3.325+i*.851,8.271,z,.127,.143,.303,gold,'paint',pi/4);
  }
 }
 for(let i=-3;i<=4;i++){
  const x=(i-.5)*3.325;
  h.box(x,8.298,0,.239,.566,29.11,teal);
  h.box(x,8.109,0,.276,.059,29.11,gold);
 }
}
export function stairHall(h,up){
 h.width=11.871;h.depth=14.49;h.entry=12.625;h.pitch=.11;
 const dy=up?-floor:0,t=place(h,0,dy,0);
 t.box(0,-.116,0,24,.232,29.415,0xcbbda6,'marble');
 for(const sign of sides){
  for(const [y,H,c,d]of [[4.692,9.41,warm,.202],[.52,1.123,stone,.278],[1.058,.085,dark,.336],[4.953,1.057,dark,.273],[5.514,.103,gold,.34]]){
   t.box(sign*12,y,0,d,H,29.3,c);
   t.box(0,y,sign*14.64,24,H,d,c);
  }
  for(let j=-3;j<=3;j++){
   t.box(11.78*sign,6.766,j*3.961,.137,2.07,1.62,h.night?0x384864:0xbbdcf1,'glow');
   for(const k of [-1,0,1])t.box(11.674*sign,6.756,j*3.961+k*.798,.098,2.27,.061,dark);
   t.box(11.664*sign,7.268,j*3.961,.084,.074,1.67,dark);
  }
  t.box(sign*.854,1.683,14.314,1.697,3.369,.26,dark,'wood');
  t.box(sign*.239,1.22,14.151,.067,.578,.089,gold,'metal');
 }
 for(let i=-2;i<=2;i++){
  const x=i*2.234;
  t.box(x,6.767,14.445,1.363,2.947,.112,h.night?0x394762:0xc5e4f9,'glow');
  for(const k of [-1,0,1])t.box(x+k*.685,6.767,14.339,.052,2.989,.105,dark);
  for(let j=-2;j<=2;j++)t.box(x,6.767+j*.528,14.352,1.353,.044,.091,dark);
 }
 mosaic(t,5.149);doubleFlight(t);balcony(t);coffers(t);
 if(up){
  h.floorOpening=[-well,back,well*2,front-back];
  h.access=(x,z,r)=>Math.abs(x)>well+r+.086||z>front+r+.086||z<back-r-.086||Math.abs(x)<1.564-r&&z<-6.61-r;
 }else{
  for(const s of sides){
   h.solid(s*5.476,-4.732,2.289,7.458);
   h.solid(s*2.526,-7.465,3.051,1.954);
  }
 }
 h.lamp(1.53,dy+6.7,2.455,0xfff1c9,24,15);
 h.lamp(-2.115,dy+3.165,-11.226,0xffeac7,13,8);
 return t;
}
