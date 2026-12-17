import * as T from 'three';
import {illustration} from './hall.js';
import {random} from './network.js';

// Small in-world printed details. Use the same canvas for repeated copies.
export function print(h,x,y,z,w,d,design,angle=0,flat=false){
 if(typeof document==='undefined')return;
 const maps=h.prints??=new Map();
 if(!maps.has(design)){
  const lit=design===courtyard;
  const map=illustration(512,Math.round(512*d/w),(c,W,H)=>design(c,W,H,h.night));
  maps.set(design,lit?new T.MeshBasicMaterial({map,toneMapped:false}):new T.MeshStandardMaterial({map,roughness:.89}));
 }
 const mesh=new T.Mesh(new T.PlaneGeometry(w,d),maps.get(design));
 mesh.position.set(x,y,z);mesh.rotation.order='YXZ';mesh.rotation.y=angle;
 if(flat)mesh.rotation.x=-Math.PI/2;
 h.root.add(mesh);
}
const red='#872d1b',ink='#322620',paper='#fff0c7';
function text(c,title,x,y,F,color=ink){
 c.font='bold '+F+'px "Kaiti SC","Songti SC",serif';c.textAlign='center';c.textBaseline='middle';
 c.fillStyle=color;c.fillText(title,x,y);
}
export function manuscript(c,w,H){
 c.fillStyle=paper;c.fillRect(0,0,w,H);
 c.strokeStyle='#c7774a';c.lineWidth=1.25;c.strokeRect(26,31,460,H-65);
 for(let j=0;j<13;j++){
  const x=486-j*35.38;
  c.beginPath();c.moveTo(x,31);c.lineTo(x,H-34);c.stroke();
 }
 const story=['弄堂的早晨','天井裏晾着藍布衫','樓下的茶壺先醒了','細細的白汽','從壺嘴鑽了出來','我倚窗看弄口','有人騎單車經過','車鈴響了兩聲','　　民國廿五年冬'];
 for(const [j,line]of story.entries())for(let i=0;i<line.length;i++)text(c,line[i],467-j*35.38+(i%3),57+33*i+(j?24:0),26,j?ink:red);
 c.strokeStyle=red;c.lineWidth=3;c.strokeRect(122,H-136,40,42);text(c,'稿',142,H-115,32,red);
}
export function calendar(c,w,H){
 c.fillStyle=paper;c.fillRect(0,0,w,H);
 c.strokeStyle=red;c.lineWidth=8;c.strokeRect(14,14,w-28,H-28);
 text(c,'年五十二國民華中',256,67,42,red);
 text(c,'月 二 十',256,161,74);
 text(c,'D E C E M B E R     1 9 3 6',256,224,26,red);
 const shift=new Date(Date.UTC(1936,11,1)).getUTCDay();
 for(let i=0;i<7;i++)text(c,'日一二三四五六'[i],65+i*64,302,32,i?ink:red);
 for(let i=1;i<=31;i++){
  const k=i+shift-1;
  text(c,i,65+(k%7)*64,374+Math.floor(k/7)*63,39,k%7?ink:red);
 }
 text(c,'海 上　 •　 步 高 里',256,H-62,31);
}
export function courtyard(c,w,H,night){
 const rng=random(36),sky=c.createLinearGradient(0,0,0,H);
 sky.addColorStop(0,night?'#122236':'#a3c8e5');sky.addColorStop(1,night?'#69514a':'#fff0cf');
 c.fillStyle=sky;c.fillRect(0,0,w,H);
 for(let j=0;j<9;j++){
  const u=j*68-28,y=H*(.38+rng()*.41);
  c.fillStyle=night?'#212b31':'#b0b2a9';c.fillRect(u,y,78,H-y);
  for(let i=0;i<3;i++)for(let k=0;k<8;k++){
   c.fillStyle=night?(rng()<.19?'#f1be78':'#18212a'):'#737974';c.fillRect(u+6+i*21,y+7+29*k,13,20);
  }
 }
 for(let j=0;j<3;j++){
  const u=j*202-83,y=H*.75-22*Math.cos(j);
  c.fillStyle=night?'#2b2220':'#986552';c.fillRect(u,y,211,H);
  c.beginPath();c.moveTo(u-10,y+5);c.lineTo(u+96,y-48);c.lineTo(u+212,y+5);
  c.fillStyle=night?'#291d1a':'#784439';c.fill();
  c.fillStyle=night?'#161b21':'#533d34';c.fillRect(u+113,y-72,24,36);
  for(let k=0;k<3;k++){
   c.fillStyle=night&&j===1?'#ecae61':'#302d26';c.fillRect(u+16+62*k,y+18,35,62);
  }
 }
 c.strokeStyle=night?'#151318':'#4e4238';c.lineWidth=2;
 for(let i=0;i<3;i++){
  c.beginPath();c.moveTo(0,H*.43+21*i);c.quadraticCurveTo(225,H*(.58+.045*i),w,H*.36+16*i);c.stroke();
 }
}
export function playbill(c,w,H){
 c.fillStyle='#f5d7a1';c.fillRect(0,0,w,H);
 c.fillStyle=red;c.fillRect(20,20,w-40,H-40);c.fillStyle='#153536';c.fillRect(31,31,w-62,H-62);
 for(let j=0;j<16;j++){
  const a=Math.PI*j/8,b=a+Math.PI/16;
  c.beginPath();c.moveTo(256,388);
  for(const v of [a,b])c.lineTo(256+210*Math.cos(v),388+206*Math.sin(v));
  c.fillStyle='#336359';c.fill();
 }
 for(let j=0;j<3;j++){
  c.beginPath();c.arc(256+106*(j-1),309+(j%2?90:0),55,0,Math.PI*2);
  c.fillStyle=['#ffd155','#e15b36','#fff2b6'][j];c.fill();
 }
 text(c,'界 世 大',256,111,68,paper);
 text(c,'藝 雜',256,H-201,101,'#ffcc71');text(c,'場 央 中',256,H-82,54,paper);
}

// Ink-wash diptych for the parlour, drawn at the scale of the frame.
export function landscape(c,w,H,night,view=0){
 const r=random(1936+view);
 c.fillStyle='#e8d5ab';c.fillRect(0,0,w,H);
 c.fillStyle='#f9edca';c.fillRect(27,26,w-54,H-52);
 c.save();c.beginPath();c.rect(39,38,w-78,H-76);c.clip();
 const bank=(x,y,rx,ry,shade)=>{
  c.fillStyle=shade;
  c.beginPath();c.moveTo(x-rx,y);
  for(let j=-44;j<=44;j++){
   const u=j/44,f=Math.sqrt(Math.max(0,1-u*u))**1.6;
   c.lineTo(x+rx*u,y-ry*f*(.88+.037*Math.sin(u*12)+.065*r()));
  }
  c.lineTo(x+rx,y);c.fill();
 };
 c.fillStyle='#bb543a';c.beginPath();c.arc(view?126:327,144,26,0,Math.PI*2);c.fill();
 for(let j=0;j<8;j++)bank(25+76*j,353+j*4,123,75+138*r(),'#83949350');
 for(let j=0;j<5;j++)bank(122*j,415+j*4,119,74+97*r(),'#445e5a80');
 for(let j=0;j<120;j++){
  c.fillStyle='#47686433';c.fillRect(46+r()*392,439+r()*98,7+r()*71,.86+r());
 }
 const stem=(x,y,L,D,n)=>{
  const X=x+Math.sin(D)*L,Y=y-Math.cos(D)*L;
  c.strokeStyle='#1d3432dc';c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=n*n*.47;c.stroke();
  if(n>1){
   stem(X,Y,L*(.73+r()*.23),D-.39+.21*r(),n-1);
   stem(X,Y,L*(.64+r()*.34),D+.55*r(),n-1);
  }else{
   for(let i=0;i<23;i++){
    c.fillStyle=r()>.57?'#1a303075':'#42584789';c.beginPath();
    c.ellipse(X+25*r()-12,Y+17*r()-8,2+5*r(),2+r(),r()*3,0,Math.PI*2);c.fill();
   }
  }
 };
 const x=view?385:134;
 bank(x,610,197,123,'#4b6057');bank(x,661,276,123,'#293e38');
 stem(x,535,62,view?-.22:.56,6);stem(x-47,573,39,-.097,5);
 const v=view?187:311;
 bank(v,493,36,7,'#3f3933');
 c.fillStyle='#363835';c.fillRect(v,427,2,66);
 c.fillStyle='#b47749';c.beginPath();c.moveTo(v+3,430);c.lineTo(v+29,477);c.lineTo(v+2,473);c.fill();
 c.restore();
 for(let i=0;i<4;i++)text(c,(view?'山高水長':'江南煙雨')[i],428,85+33*i,27);
 text(c,'印',428,223,22,red);c.strokeStyle=red;c.lineWidth=2;c.strokeRect(414,208,29,29);
}
export const river=(c,w,H,n)=>landscape(c,w,H,n,1);
