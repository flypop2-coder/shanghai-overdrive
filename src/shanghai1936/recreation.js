// Recreation Ground, before the 1950s street through the enclosure.
import {oval,openRail,coursePoint,enclosure,games,courseBand} from './race-plan.js';
import {pi,pair,panes,plate,light,iron,wood,stone,wall,green,slate,red,brass} from './rail-buildings.js';
const chalk=0xe1dcc8,white=0xe8e0cc;
function strand(h,u,v,x,z,w,color,y=.059){
 const r=w*.5/Math.hypot(u-x,v-z),a=(z-v)*r,b=(u-x)*r;
 h.quad([u+a,y,v+b],[x+a,y,z+b],[x-a,y,z-b],[u-a,y,v-b],color);
}
function ovalGrass(h){
 const colors=[0x69743b,0x91875a,0x85674b,0x83834a,0x66703d];
 for(let i=1;i<oval.length;i++){
  const p=oval[i-1],q=oval[i];
  const a=(s,y)=>[p.u-p.dv*s,y,p.v+p.du*s],b=(s,y)=>[q.u-q.dv*s,y,q.v+q.du*s];
  const gap=openRail((p.d+q.d)*.5);
  for(let j=0;j<courseBand.length-1;j++){
   const l=courseBand[j],r=courseBand[j+1];
   h.quad(a(l,.039),b(l,.039),b(r,.039),a(r,.039),gap?0xac956d:colors[j]);
   if(j===2)for(const k of [11.16,13.12,14.86,17.82])h.quad(a(k,.044),b(k,.044),b(k+.37,.044),a(k+.37,.044),0x796047);
  }
  if(gap)continue;
  for(const s of [-8.7,8.7,19.1,35.3]){
   const y=s===35.3?.94:1.166;
   // Flat faces and mitred corners give a continuous white board even
   // when a rider is seen from the opposite side of the field.
   h.quad(a(s,y-.14),a(s,y),b(s,y),b(s,y-.14),white);
   h.quad(a(s-.061,y),b(s-.061,y),b(s+.061,y),a(s+.061,y),light);
   h.box(...a(s,y*.5),.107,y,.107,white);
  }
 }
 for(const d of [211,479,734,992,1207,1449,1692,1950]){
  const {u,v,du,dv}=coursePoint(d,28);
  const pt=(k,y)=>[u-dv*k,y,v+du*k];
  for(const s of pair)h.rod(pt(5.95*s,.02),pt(5.95*s,1.346),.092,wood);
  for(let i=-18;i<=18;i++)h.ball(...pt(i*.313,.61),.326,.494,.413,i%3?0x455634:0x556337);
  h.rod(pt(-6,.902),pt(6,.902),.057,wood);
 }
 for(let i=0;i<10;i++){
  const p=coursePoint(364-i*201.168,-10);
  h.cyl(p.u,1.316,p.v,.108,2.62,white);
  h.ball(p.u,2.7,p.v,.189,.153,.189,i%2?red:green);
 }
 for(const z of [39.38,58.64]){
  h.cyl(20,3.13,z,.109,6.17,light);
  for(let i=0;i<5;i++)h.cyl(20,2.3+i*.697,z,.112,.356,0x56251f);
  h.ball(20,6.26,z,.246,.282,.25,red);
 }
 h.box(20,.052,49,.16,.013,17.43,white);
}
function fences(h){
 for(const {u,v,du,dv,len}of enclosure){
  const n=Math.ceil(len/4.55),p=(i,y)=>[u+du*i*len/n,y,v+dv*i*len/n];
  h.quad(p(0,-.13),p(n,-.13),p(n,.578),p(0,.578),0x885340);
  for(const y of [.59,1.48,1.67])h.rod(p(0,y),p(n,y),y<1?.097:.039,y<1?stone:iron,'paint',5);
  for(let i=0;i<=n;i++){
   h.box(...p(i,.947),.295,2.016,.296,stone);
   h.box(...p(i,1.993),.36,.114,.36,light);
   if(i===n)continue;
   for(let j=1;j<=10;j++){
    const k=i+j/11;
    h.quad(p(k-.004,.61),p(k+.004,.61),p(k+.004,1.74),p(k-.004,1.74),iron);
   }
  }
 }
}
function gamesField(h,kind,u,v,w,d){
 const grass=kind==='polo'?0x748146:kind==='tennis'?0x8e835c:0x687a43;
 const line=(x,z,X,Z,width=.13,c=chalk)=>strand(h,x+u,z+v,X+u,Z+v,width,c);
 function bounds(x,z,a,b){
  for(const s of pair){
   line(x+s*a/2,z-b/2,x+s*a/2,z+b/2);
   line(x-a/2,z+s*b/2,x+a/2,z+s*b/2);
  }
 }
 const circle=(r,c=chalk)=>{for(let i=0;i<60;i++){
  const a=i*pi/30,b=(i+1)*pi/30;
  line(r*Math.sin(a),r*Math.cos(a),r*Math.sin(b),r*Math.cos(b),.158,c);
 }};
 if(kind!=='cricket'&&kind!=='baseball'){
  h.box(u,-.019,v,w,.125,d,grass);
  if(kind!=='tennis')bounds(0,0,w-1,d-1);
 }
 if(kind==='cricket'){
  circle(60,0xb8b687);
  h.box(u,-.022,v,23,.142,3.68,0xaf9966);
  for(const s of pair){
   for(const a of [8.84,10.058])line(s*a,-1.78,s*a,1.78);
   for(const z of [-.093,0,.093])h.cyl(u+s*10.058,.398,v+z,.019,.714,light);
   h.box(u+s*10.058,.763,v,.031,.037,.236,light);
   h.box(u+s*65,1.42,v,1.43,2.76,7.1,white);
  }
 }else if(kind==='football'){
  circle(9.15);line(0,-34,0,34);
  for(const s of pair){
   const x=u+53.5*s;
   for(const k of pair){
    h.cyl(x,1.26,v+k*3.66,.064,2.44,white);
    h.rod([x,2.482,v+k*3.66],[x+s*1.7,.04,v+k*3.66],.035,white);
   }
   h.box(x,2.48,v,.127,.12,7.42,white);
   bounds(45.25*s,0,16.5,40.31);bounds(50.75*s,0,5.5,18.32);
  }
 }else if(kind==='tennis'){
  for(let j=-22;j<=22;j+=22){
   bounds(j,0,10.97,23.77);bounds(j,0,8.23,12.8);line(j,-6.4,j,6.4);
   for(const s of pair)h.cyl(u+j+6.39*s,.578,v,.062,1.07,iron);
   for(let i=-31;i<32;i++)h.box(u+j+.2*i,.532,v,.023,.924,.023,iron);
   for(let i=1;i<7;i++)h.box(u+j,i*.137+.11,v,12.74,.023,.023,iron);
   h.box(u+j,1.04,v,12.89,.077,.056,white);
  }
 }else if(kind==='baseball'){
  for(const s of pair){
   line(0,42,52*s,-10);line(0,3.2,19.4*s,22.6);
   h.box(u+19.4*s,.061,v+22.6,.57,.073,.57,white,'paint',pi/4);
  }
  for(const z of [3.2,42])h.box(u,.061,v+z,.57,.073,.57,white,'paint',pi/4);
  h.cyl(u,.071,v+24,2.6,.113,0xa47c55);
 }else if(kind==='polo'){
  line(0,-31.5,0,31.5);
  for(const k of pair)for(const j of pair){
   h.cyl(u+k*140.5,2.39,v+3.66*j,.121,4.72,light);
   h.box(u+k*140.5,4.52,v+3.66*j+.52,.066,.46,.99,k<0?red:green);
  }
 }else{
  for(let i=-2;i<3;i++){
   line(i*6,-18,i*6,18,.076,0xa9ac6c);
   h.ball(u+i*6,.112,v+14,.083,.079,.083,iron);
  }
 }
}
function pavilion(h,u,v,w,d,night){
 h.box(u,2.418,v,w,4.864,d,wall);
 for(const s of pair){
  const z=v+s*d*.5;
  h.quad([u-w*.51,4.94,z+s*1.41],[u+w*.51,4.94,z+s*1.41],[u+w*.41,8.85,v],[u-w*.41,8.85,v],slate);
  for(let j=-4;j<=4;j++){
   panes(h,u+w*j/10,2.32,z+s*.11,w/14,2.9,night&&j%3!==1,s>0?0:pi);
   h.cyl(u+w*j/10,2.4,z+s*1.063,.107,4.84,light);
  }
  h.box(u,4.71,z+s*1.21,w+.71,.36,.26,white);
  h.quad([u+w*.51*s,4.94,v-d*.5-1.42],[u+w*.51*s,4.94,v+d*.5+1.42],[u+w*.41*s,8.85,v],[u+w*.41*s,8.85,v],slate);
 }
}
function stables(h,u,v,width){
 h.box(u,2.245,v-4.77,width,4.649,1.77,wall);
 const n=Math.floor(width/5);
 for(let j=0;j<=n;j++){
  const x=u+width*(j/n-.5);
  h.box(x,2.24,v,.144,4.54,11.9,wood);
  if(j===n)continue;
  const c=x+width/n*.5;
  const dz=v+5.8;
  h.box(c,.567,dz,width/n-.14,1.124,.101,wood,'wood');
  for(const y of [.18,1.01])h.box(c,y,dz+.073,width/n-.11,.111,.12,0x976d47);
  for(const k of [-1,1]){
   h.box(c+k*1.29,1.823,dz,.19,3.65,.18,wood);
   h.box(c+k*1.854,2.32,dz,1.094,2.45,.043,0x816049);
   for(const off of [-.864,.864])h.rod([c+.91*k-.8,.13,dz+.155],[c+.91*k+.8,.65+off*.45,dz+.155],.041,brass);
  }
  h.box(c,1.14,dz+.041,2.64,.102,.229,iron);
  h.box(c,3.525,dz+.017,3.12,.126,.226,wood);
  h.cyl(c,3.258,dz,.055,.542,iron);
  h.ball(c,2.974,dz,.142,.215,.143,0xffdb91,'glow');
  h.box(c,4.037,v+5.88,width/n-.35,.468,.138,light);
  h.sign(c,4.04,v+5.962,1.31,.361,String(j+1),iron);
  if(j%3===1)for(const k of [-1,0,1])h.box(c+k*1.04,.379,v+6.45,.892,.61,.81,0xb59454);
  if(j%4===0)h.cyl(c,.425,v+6.1,.396,.824,iron);
 }
 for(const k of pair)h.quad([u-width/2,4.37,v+6.85*k],[u+width/2,4.37,v+6.85*k],[u+width/2,6.234,v],[u-width/2,6.234,v],slate);
}
export function grounds(h,night){
 ovalGrass(h);fences(h);
 for(const item of games)gamesField(h,...item);
 pavilion(h,-109,124,38,14.6,night);pavilion(h,-358,186,25,12,night);
 stables(h,-257,-30,98);stables(h,-113,-34,83);
 // Five small greens in the leftover spaces, not full modern fairways.
 for(const [i,[x,z]] of [[99,186],[-200,291],[-383,276],[126,389],[-28,143]].entries()){
  h.cyl(x,-.043,z,9,.174,0x708648,'paint',32);
  h.cyl(x,1.06,z,.043,2.08,light);
  h.box(x,1.882,z+.47,.037,.469,.932,i%2?brass:red);
 }
}
