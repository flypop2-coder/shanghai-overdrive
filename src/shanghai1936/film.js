import * as T from 'three';
import {illustration} from './hall.js';
import {random} from './network.js';

// Original silent city symphony, drawn on the cinema screen at 18 fps.
export function projector(root,x,y,z,w,h,eastern=false){
 const map=illustration(822,600,()=>{}),ctx=map.image.getContext('2d');
 map.generateMipmaps=false;map.minFilter=T.LinearFilter;
 const screen=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}));
 screen.position.set(x,y,z);root.add(screen);
 const ink='#232326',mist='#e1ddcf';
 const frameLight=ctx.createRadialGradient(411,291,159,411,291,493);
 frameLight.addColorStop(0,'rgba(19,14,8,0)');frameLight.addColorStop(1,'rgba(19,14,8,.48)');
 const box=(a,b,c,d,k)=>{ctx.fillStyle=k;ctx.fillRect(a,b,c,d);};
 function text(msg,Y,font){
  ctx.fillStyle=mist;ctx.textAlign='center';ctx.font='bold '+font+'px Georgia, "Songti SC",serif';ctx.fillText(msg,411,Y);
 }
 function circle(X,Y,r,k){
  ctx.fillStyle=k;ctx.beginPath();ctx.arc(X,Y,r,0,6.29);ctx.fill();
 }
 function town(t){
  const rng=random(55);
  box(0,0,822,600,mist);circle(690,99,49,'#fffefa');
  const start=93-t*19;
  for(let i=-2;i<21;i++){
   const a=start+65*i,height=75+rng()*107;
   box(a,347-height,66,height,'#77756f');
   box(a-3,347-height,70,11,'#504e4d');
   if(i===4){
    box(a+3,124,57,138,'#585556');box(a-4,114,71,15,ink);
    box(a+27,56,6,64,ink);circle(a+31,153,21,mist);box(a+30,136,3,18,ink);box(a+30,153,14,3,ink);
   }
   if(i===10){
    box(a-4,132,76,207,'#505151');
    ctx.fillStyle=ink;ctx.beginPath();ctx.moveTo(a-6,132);ctx.lineTo(a+33,49);ctx.lineTo(a+74,132);ctx.fill();
   }
   for(let r=0;r<4;r++)for(let k=0;k<3;k++)box(a+10+17*k,303-r*17,9,13,ink);
  }
  box(0,334,822,21,ink);
 }
 function quay(t){
  town(t);
  const rng=random(128);
  box(0,355,822,245,'#b8b7b0');
  for(let i=0;i<142;i++)box((rng()*930+t*13)%930-67,359+rng()*240,10+53*rng(),1+rng()*3,i%2?'#7c7b74':mist);
  ctx.save();ctx.translate(-213+t*132,423+Math.sin(t*4)*3);
  box(-126,-75,248,74,ink);box(-149,-49,288,26,mist);
  for(let i=-5;i<6;i++)box(i*21-6,-44,12,17,ink);
  box(-40,-118,29,49,ink);box(-42,-111,33,9,mist);
  for(let i=0;i<9;i++)circle(-35-i*17,-123-i*6+Math.sin(t*4+i)*7,7+i,'#96948c');
  for(let i=0;i<7;i++)box(i*6-172,-5+i*6,338-12*i,7,ink);
  ctx.restore();
 }
 // Fictional silent actuality for the Eastern. The main scene retains
 // its daylight colours regardless of the film stock in the projector.
 function river(t){
  town(t*.37);box(0,346,822,254,'#939999');
  for(let i=0;i<78;i++){
   const x=(i*73+57*t*(i%2?1:.5))%898-60,y=351+(i*51)%239;
   box(x,y,10+8*(i%6),2,'#dce1da');
  }
  for(let i=0;i<6;i++){
   const X=46+i*173-t*9;
   box(X,201,68,133,ink);box(X-8,185,85,23,ink);
   for(let k=0;k<3;k++)for(let j=0;j<4;j++)box(X+9+j*14,221+k*32,6,17,mist);
   if(i%2)box(X+38,102,10,99,ink);
  }
  const x=946-t*132;
  ctx.save();ctx.translate(x,464+Math.cos(t*3.4)*2);
  for(let j=0;j<8;j++)box(-168+j*4,-9+j*6,336-8*j,6,ink);
  box(-124,-48,238,39,mist);box(-166,-53,308,7,ink);box(-73,-95,168,43,ink);
  for(let i=-4;i<=4;i++)box(i*24,-38,15,17,ink);
  for(let i=-2;i<4;i++)box(i*24-4,-85,18,19,mist);
  box(-22,-142,32,48,ink);box(-24,-132,36,9,mist);box(-119,-186,5,148,ink);
  ctx.restore();
  for(let i=0;i<6;i++)box((i*202-t*75+820)%1212-90,422,21,178,ink);
  box(0,487,822,9,ink);
 }
 function street(t){
  town(t);box(0,352,822,246,'#8e8c87');
  for(const j of [491,509,552,581])box(0,j,822,6,ink);
  box(0,88,822,3,ink);
  ctx.save();ctx.translate(1092-t*185,423+Math.sin(t*17));
  ctx.strokeStyle=ink;ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(0,-178);ctx.lineTo(146,-333);ctx.stroke();
  for(let i of [-132,132]){circle(i,36,33,ink);circle(i,36,12,mist);}
  box(-222,-177,444,212,ink);box(-232,-181,464,14,ink);box(-216,-77,432,99,mist);
  for(let i=-4;i<=4;i++){
   box(i*47-20,-151,40,64,mist);
   if(i%3){circle(i*47,-107,9,ink);box(i*47-13,-97,26,13,ink);}
  }
  box(-194,-54,35,73,ink);circle(-213,-47,14,'#fffdea');
  ctx.fillStyle=ink;ctx.font='bold 36px "Songti SC",serif';ctx.textAlign='center';ctx.fillText('路 京 南',0,-14);
  ctx.restore();
  for(let i=0;i<5;i++)box(((t*305+i*346)%1730)-32,0,13,562,ink);
 }
 let last=-2;
 return (seconds,playing)=>{
  const frame=playing?Math.floor(seconds*18):-1;
  if(frame===last)return;last=frame;
  const t=frame/18,rng=random(frame);
  ctx.save();ctx.translate(0,rng()*1.8-.9);
  if(t<3||t>=20){
   box(-1,-1,825,605,ink);
   ctx.strokeStyle=mist;
   for(const n of [31,40,44])ctx.strokeRect(n,n,822-2*n,600-2*n);
   text('上　海　·　一 九 三 六',171,30);
   text(t<3?(eastern?'江 上 晨 光':'申 城 一 日'):'終',335,110);
   text(t<3?(eastern?'M O R N I N G   O N   T H E   R I V E R':'A   D A Y   I N   S H A N G H A I'):'F I N',453,23);
  }else if(t<11)quay(t-3);else if(eastern)river(t-11);else street(t-11);
  if(playing){
   for(let i=0;i<45;i++)box(822*rng(),600*rng(),1+2*rng(),2,rng()<.5?ink:mist);
   if(frame%13<3)box(137+frame*.3,0,1,600,'#bbbbbb');
  }
  box(0,0,822,600,frameLight);ctx.restore();map.needsUpdate=true;
 };
}
