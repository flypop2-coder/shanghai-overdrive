import * as T from 'three';
import {bulb,clock,desk,pot,stop,teapot,counterLamp,sides,brass,black,ivory,walnut} from './fittings.js';

const plaster=0xe4cdab,red=0x802217,wood=0x532d20,gold=0xe2b14a,jade=0x207064,pearl=0xfde9d0,
 green=0x16352d,navy=0x2b383b,copper=0xa56237,silver=0xc3c5bd,ink=0x211d1a,pi=Math.PI;

// Small public rooms share a casework palette and fittings. Use different
// plans and clearances for the counter, studios and hotel.
export function shell(h,W,D,H,paint=plaster,openBack=false){
 const b=h.box;
 h.width=W-.159;h.depth=D-.166;h.entry=D-1.512;h.pitch=-.065;
 b(0,-.101,0,W*2,.202,D*2,0xc1a98b,'marble');
 b(0,H+.118,0,W*2,.236,D*2,ivory);
 for(const s of sides){
  b(W*s,H/2,0,.225,H,2*D,paint);
  if(!openBack||s>0)b(0,H/2,D*s,2*W,H,.222,paint);
  b((W-.169)*s,.58,0,.146,1.165,D*2,walnut,'wood');
  b(0,.58,(D-.169)*s,W*2,1.165,.153,walnut,'wood');
  for(const y of [.183,1.16,H-.41,H-.234]){
   b((W-.206)*s,y,0,.194,.081,D*2,y>2?ivory:brass);
   b(0,y,(D-.206)*s,W*2,.081,.201,y>2?ivory:brass);
  }
  for(let i=Math.ceil(-D/2)+1;i<D/2;i++){
   b((W-.227)*s,1.96,i*2,.136,3.898,.169,wood,'wood');
   b(0,H-.073,i*2,W*2,.168,.181,walnut,'wood');
  }
  b(.665*s,1.581,D-.204,1.313,3.162,.18,wood,'wood');
  b(.665*s,1.945,D-.31,1.082,2.022,.08,navy);
  b(.141*s,1.113,D-.423,.042,.436,.122,brass,'metal');
 }
 for(const z of [-D*.68,0,D*.68])for(const s of sides)bulb(h,s*W*.48,H-.857,z,.787,1.242);
}
export function plaque(h,x,y,z,width,text,tint=green,yaw=0){
 const H=Math.min(.877,.23*width);
 h.box(x,y,z,width+.103,H+.124,.106,copper,'metal',yaw);
 h.sign(x+.059*Math.sin(yaw),y,z+.059*Math.cos(yaw),width,H,text,ivory,tint,yaw);
}
export function close(h,id,short,x,z,label,caption,eye,target,fov,extra={}){
 stop(h,id,short,x,z,label,caption,target,{camera:[eye,target,fov],note:caption,...extra});
}
export function landing(h,id,short,x,z,label,level,X,Z,look,heading=pi){
 stop(h,id,short,x,z,label,'前往'+short,look,{transfer:{level,p:{x:X,z:Z,heading}}});
}
function jewels(h,x,y,z,k){
 const loop=(radius,r,tint,dx=0)=>{
  for(let j=0;j<20;j++){
   const pt=i=>[x+dx+radius*Math.sin(i*pi/10),y+.022,z+radius*Math.cos(i*pi/10)];
   h.rod(pt(j),pt(j+1),r,tint,'metal',6);
  }
 };
 if(k%3===0){
  for(const m of sides){
   loop(.113,.014,k%2?gold:silver,.132*m);
   for(let j=-2;j<=2;j++)h.ball(x+.132*m+j*.025,y+.04,z+.102,.018,.016,.02,j?gold:jade,'paint',8);
  }
 }else if(k%3===1){
  for(let j=0;j<29;j++){
   const a=j*2*pi/29;
   h.ball(x+.202*Math.sin(a),y+.026,z+.162*Math.cos(a),.021,.023,.021,pearl,'paint',8);
  }
  h.ball(x,y+.027,z+.188,.039,.027,.047,jade);
 }else{
  loop(.144,.021,jade);loop(.174,.008,gold);
  for(const s of sides)h.ball(x+s*.152,y+.039,z,.029,.021,.042,gold,'metal');
 }
}
function showcase(h,x,z,w,d,a=0){
 const b=h.box;
 const place=(u,y,v,W,H,D,c,m)=>b(x+u*Math.cos(a)+v*Math.sin(a),y,z-u*Math.sin(a)+v*Math.cos(a),W,H,D,c,m,a);
 place(0,.404,0,w,.804,d,wood,'wood');
 place(0,.833,0,w-.021,.065,d-.031,red,'velvet');
 for(const s of sides){
  for(const k of sides)place(s*(w*.5-.037),1.075,k*(d*.5-.034),.051,.493,.044,brass,'metal');
  place(0,1.071,s*(d*.5-.043),w-.066,.426,.015,0xc7ccc2,'glass');
  for(const y of [.136,.751,1.302])place(0,y,s*d/2,w,.055,.047,brass,'metal');
 }
 place(0,1.334,0,w,.022,d,ivory,'glass');
}
export function silverRoom(h){
 const b=h.box;
 shell(h,6.604,9.32,4.32);
 h.title='老凤祥银楼 · 南京路四三二号';
 // Huangpu heritage record: three bays, two glass windows and a
 // horseshoe plan. The displayed wares and the order slips are inferred.
 plaque(h,0,3.22,-9.089,5.23,'樓 銀 祥 鳳 老',red);
 for(const s of sides){
  const x=s*3.281;
  showcase(h,x,-2.588,8.832,1.074,pi/2);
  h.solid(x,-2.588,1.12,8.951);
  for(let j=-5;j<=5;j++){
   const z=j*.747-2.491;
   b(x,.898,z,.783,.047,.588,j%2?green:0x742320,'velvet');
   jewels(h,x,.92,z,j+(s<0?9:10));
  }
  for(const k of [-1,0,1]){
   const z=k*3.956-.118;
   b(s*6.173,2.072,z,.297,2.885,3.232,wood,'wood');
   for(let j=0;j<4;j++){
    const y=1.076+j*.64;
    b(s*5.984,y,z,.416,.063,3.172,brass);
    for(let i=-2;i<=2;i++){
     b(s*5.932,y+.256,z+i*.602,.253,.411,.522,green,'velvet');
     for(let l=-4;l<=4;l++)h.ball(s*5.779,y+.281-.128*Math.cos(l*.411),z+i*.602+.131*Math.sin(l*.411),.024,.024,.026,ivory,'paint',8);
    }
   }
  }
  b(s*3.853,1.714,8.883,4.273,2.811,.152,h.night?0x4e5149:0x849088);
  b(s*3.853,.481,8.434,4.123,.967,.607,wood,'wood');
  h.solid(s*3.853,8.434,4.123,.607);
  for(let j=-2;j<=2;j++)jewels(h,s*3.853+j*.663,.976,8.411,j+3);
  pot(h,s*5.421,0,6.358,.385);
  h.actor(s>0?0:3,s*2.321,-.741,s*pi/2,'clerk');
  h.actor(s>0?4:7,s*4.669,-4.228,-s*pi/2);
  h.lamp(s*3,3.292,0,0xffdc96,12,9);
 }
 for(let j=0;j<13;j++){
  const a=pi*((j+.5)/13-.5),x=3.281*Math.sin(a),z=1.828+3.281*Math.cos(a);
  showcase(h,x,z,.831,1.074,a);
  h.solid(x,z,1.115,1.107);
  jewels(h,x,.898,z,j);
 }
 b(0,.789,-6.656,3.766,1.579,.921,wood,'wood');
 h.solid(0,-6.656,3.804,.933);
 for(let j=-3;j<=3;j++)for(let c=0;c<4;c++){
  const x=j*.524,y=c*.339+.278;
  b(x,y,-6.181,.488,.304,.066,walnut,'wood');
  b(x,y,-6.129,.16,.051,.081,brass,'metal');
 }
 // Abacus, sales docket and brass balance.
 desk(h,0,-2.734,2.441,1.224,.924,walnut);
 b(-.611,.954,-2.781,.887,.056,.523,wood);
 for(let k=0;k<10;k++){
  const x=-.983+k*.081;
  h.rod([x,1.013,-3.01],[x,1.013,-2.56],.008,brass);
  for(let j=0;j<6;j++)h.ball(x,1.013,-2.987+j*.057+(j>=k%4?.122:0),.032,.024,.027,black);
 }
 b(.278,.934,-2.63,.61,.023,.762,ivory);
 for(let j=-3;j<=3;j++)b(.282,.947,-2.621+j*.086,.456,.006,.008,red);
 h.cyl(.753,1.285,-2.897,.034,.744,brass,'metal');
 b(.753,1.637,-2.897,.848,.044,.048,brass,'metal');
 for(const s of sides){
  const x=.753+s*.377;
  h.cyl(x,1.266,-2.897,.14,.029,gold,'metal',16);
  for(const k of sides)h.rod([x,1.637,-2.897],[x+.131*k,1.283,-2.897],.007,brass,'metal');
 }
 h.actor(10,0,3.728,0,'clerk');
 clock(h,0,2.182,-9.06,.529);
 close(h,'jade','东柜',4.712,-.879,'看玉镯和珠链','马蹄柜 · 玉镯与珠串为推绘',[3.638,1.897,-.464],[3.27,.94,-.626],47);
 close(h,'metal','西柜',-4.757,-1.882,'看成对手镯','马蹄柜 · 玻璃下的镯饰',[-3.628,1.891,-2.83],[-3.272,.941,-2.78],45);
 close(h,'ledger','账台',0,-1.298,'看算盘与天平','账台 · 算珠、薄册和天平',[-.133,1.788,-.941],[.112,1.26,-2.684],50);
 stop(h,'purchase','开单',0,6.112,'开一张饰物单','留存一张拟制货单',[0,1.174,4.309],{
  use:({book,receipt})=>{book.jewellery=(book.jewellery??0)%3+1;receipt('老 鳳 祥 銀 樓',['','銀鐲　壹對','玉鐲　壹隻','珠鏈　壹串'][book.jewellery],'南京路四三二號　·　遊戲擬單');}
 });
}
