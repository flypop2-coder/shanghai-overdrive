import * as T from 'three';
import {kit,finish} from './nanking-street.js';
import {globe,bench} from './garden-works.js';
import {practice} from './field-sports.js';
import {pool,pitch,spanStart,spanEnd,plank} from './hongkew-plan.js';
const iron=0x294239,cream=0xe2d7b2,wood=0x795234,pi=Math.PI;
function path(h,p,q,w,y,c){
 const x=q[0]-p[0],z=q[1]-p[1],scale=w*.5/(Math.hypot(x,z)||1);
 const point=(P,s)=>[P[0]+z*s*scale,y,P[1]-x*s*scale];
 h.quad(point(p,-1),point(p,1),point(q,1),point(q,-1),c);
}
function football(h){
 const [x,z]=pitch;
 h.box(x,-.092,z,68,.067,107,0x596e3c);
 const mark=(X,Z,U,V)=>path(h,[X+x,Z+z],[x+U,z+V],.143,-.026,cream);
 mark(-30.5,0,30.5,0);
 for(let i=0;i<48;i++){
  const a=i*pi/24,b=a+pi/24;
  mark(Math.cos(a)*9.15,Math.sin(a)*9.15,Math.cos(b)*9.15,Math.sin(b)*9.15);
 }
 for(const s of [-1,1]){
  mark(s*30.5,-51,s*30.5,51);
  mark(-30.5,s*51,30.5,s*51);
  for(const [u,v]of [[20.16,34.5],[9.16,45.5]]){
   mark(-u,s*v,u,s*v);for(const a of [-u,u])mark(a,s*v,a,s*51);
  }
  const Z=z+s*51;
  for(const a of [x-3.66,x+3.66]){
   h.rod([a,-.1,Z],[a,2.44,Z],.066,cream);
   h.rod([a,2.44,Z],[a,0,Z+s*1.851],.033,iron);
  }
  h.rod([x-3.69,2.44,Z],[x+3.69,2.44,Z],.069,cream);
  for(let j=-18;j<=18;j++)h.rod([x+j*.2,2.44,Z],[x+j*.2,0,Z+s*1.817],.009,cream,'paint',4);
  for(let j=0;j<13;j++)h.rod([x-3.66,2.44-.197*j,Z+s*.146*j],[x+3.66,2.44-.197*j,Z+s*.146*j],.009,cream,'paint',4);
 }
}
function bridge(h,night){
 const P=(x,j,y=0)=>[-1747+x,plank(-1747,spanStart+j)+y,spanStart+j];
 for(let i=0;i<spanEnd-spanStart;i++){
  for(let l=0;l<4;l++){
   const j=i+l*.25,k=j+.237;
   h.quad(P(-2.35,j),P(2.35,j),P(2.35,k),P(-2.35,k),l%2?0x98724d:0xa07a58);
  }
  for(const s of [-1,1]){
   const u=2.211*s;
   h.rod(P(u,i,-.139),P(u,i+1,-.139),.161,wood);
   if(i%2===0){
    h.rod(P(u,i,-.118),P(u,i,1.223),.082,iron);
    if(i%6===0)h.rod(P(u,i,-1.06),P(u,i,.132),.131,wood);
    for(const y of [.319,.992])h.rod(P(u,i,y),P(u,i+2,1.311-y),.037,wood);
   }
   for(const y of [.236,1.061])h.rod(P(u,i,y),P(u,i+1,y),.063,iron);
  }
 }
 for(const z of [spanStart,spanEnd])for(const x of [-1749.37,-1744.63])globe(h,x,z,night);
 for(let j=0;j<pool.length;j+=2){
  const i=(j+2)%pool.length;
  const x=pool[j],z=pool[j+1],dx=pool[i]-x,dz=pool[i+1]-z;
  const n=Math.ceil(Math.hypot(dx,dz)/1.7);
  for(let k=0;k<n;k++){
   const X=x+dx*k/n,Z=z+dz*k/n;
   if(Math.abs(X+1747)<4)continue;
   h.ball(X,-.142,Z,.693,.326+.119*Math.sin(k),.916,k%2?0x777364:0x635946,'paint',5);
   if(k%6===2)for(let l=0;l<11;l++)h.rod([X,0,Z],[X+.333*Math.sin(l),.61+.244*Math.cos(l*3),Z+.418*Math.cos(l)],.03,0x59643a,'paint',4,.006);
  }
 }
}

export function hongkewPark(scene,night){
 let root,players,drill;
 return (x,z,t,traffic)=>{
  const near=(x+1820)**2+(z+5214)**2<679**2;
  if(!near){if(root)root.visible=false;return;}
  if(!root){
   const h=kit();
   football(h);bridge(h,night);
   for(let i=0;i<20;i++){
    const a=i*pi/10;
    if(i%5===0||i===14)continue;
    const x=-1751+55*Math.sin(a),z=-5044+55*Math.cos(a);
    bench(h,x,z,a+pi);
    if(i%2)globe(h,x+2.82*Math.cos(a),z-2.82*Math.sin(a),night);
   }
   for(let i=0;i<16;i++){
    const a=i*pi/8,dx=Math.sin(a),dz=Math.cos(a);
    for(let k=-5;k<=5;k++){
     const r=22+2.811*Math.cos(k*.53),x=-1751+r*dx+k*1.03*dz,z=-5044+r*dz-k*1.03*dx;
     if(Math.abs(z+5044-.234*(x+1751))<3.9)continue;
     h.ball(x,.092,z,.708,.22,.681,0x40542c,'paint',6);
     h.ball(x,.24,z,.325,.149,.231,i%2?0x9e4130:0xd4a64c,'paint',6);
    }
   }
   root=finish(h,'虹口公园 · 操场与池桥');
   players=new T.Group();root.add(players);drill=practice(players,...pitch);
   scene.add(root);
  }
  root.visible=true;players.visible=!!traffic&&Math.hypot(x-pitch[0],z-pitch[1])<228;
  if(players.visible)drill(t);
 };
}
