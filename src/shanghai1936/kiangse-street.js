// East elevation and open porch after the early photographs reproduced in
// https://www.thepaper.cn/newsDetail_forward_1267252
// https://www.virtualshanghai.net/Photos/Images?ID=386
// https://www.ccctspm.org/churchinfo/396
import {fence,lanes} from './kiangse-plan.js';
const pi=Math.PI,R=pi/2,S=[-1,1],rust=0xb85a3b,ox=0x893522,clay=0xc96742,
 cream=0xe2cba4,stone=0xbca587,wood=0x583323,slate=0x414951,lead=0x364043,shade=0x352d29;
function facade(h,X,Z,t=0){
 const a=Math.cos(t),b=Math.sin(t);
 const p=(x,y,z)=>[X+a*x+b*z,y,Z-b*x+a*z];
 const box=(x,y,z,w,H,d,c,k='paint')=>h.box(...p(x,y,z),w,H,d,c,k,t);
 const window=(x,y,z,w,H,style='arched',lit=false)=>h.window(...p(x,y,z),w,H,style,t,lit);
 const line=(x,y,u,v,z,r,c)=>h.rod(p(x,y,z),p(u,v,z),r,c,'paint',6);
 const label=(x,y,z,w,H,text,c,bg)=>h.sign(...p(x,y,z),w,H,text,c,bg,t);
 function band(x,y,z,r,T,colour,spring=1,open=false){
  // Extrados, soffit and alternating brick/stone voussoirs. Leave the
  // entire space below an open arch free of opaque backdrop geometry.
  for(let j=0;j<14;j++){
   const pt=(i,k,d)=>p(x-Math.cos(pi*i/14)*k,y+Math.sin(pi*i/14)*spring*k,z+d);
   h.quad(pt(j,r,0),pt(j+1,r,0),pt(j+1,r+T,0),pt(j,r+T,0),j%2?colour:cream);
   if(open){
    h.quad(pt(j,r,-.53),pt(j+1,r,-.53),pt(j+1,r,0),pt(j,r,0),ox);
    h.quad(pt(j,r,-.03),pt(j+1,r,-.03),p(ptX(j+1),y+r*spring+T,z-.03),p(ptX(j),y+r*spring+T,z-.03),rust);
   }
  }
  function ptX(i){return x-r*Math.cos(pi*i/14);}
 }
 function lancet(x,y,w,H,lit=false){
  window(x,y,.038,w,H,'arched',lit);
  const sy=y+H*.234;
  band(x,sy,.074,w/2,.109,ox,H*.533/w);
  for(const s of S)box(x+s*(w+.114)*.5,sy-H*.365,.046,.104,H*.733,.112,ox);
  box(x,y-H*.5,.039,w+.39,.13,.28,cream);
 }
 return {p,box,window,band,line,label,lancet};
}
function cross(h,x,y,z,k=1){
 h.box(x,y+.68*k,z,.102*k,1.48*k,.102*k,0xc6aa6e,'metal');
 h.box(x,y+.94*k,z,.102*k,.099*k,.91*k,0xc6aa6e,'metal');
}
function portico(h,X,Z,t,n,step,height){
 const f=facade(h,X,Z,t),length=step*n;
 for(let i=0;i<=n;i++){
  const x=(i-n*.5)*step,[u,,v]=f.p(x,0,-.2),y=height-1.61;
  h.cyl(u,y*.5,v,.216,y,stone,'paint',10,.17);
  for(let k of [.25,y-.18])h.cyl(u,k,v,.293,.268,cream,'paint',10);
  f.box(x,y-.03,-.2,.664,.182,.61,stone);
  f.box(x,y+.825,-.2,.454,1.65,.45,rust,'brick');
  if(i<n)f.band(x+step/2,y,.065,(step-.42)*.5,.222,ox,2.72/(step-.42),true);
 }
 f.box(0,height+.108,-.2,length+.81,.221,.755,clay,'brick');
 f.box(0,height+.28,-.18,length+.99,.132,.94,cream);
 for(let j=0;j<2*n;j++)f.box((j+.5-n)*step/2,height-.07,.11,.124,.374,.16,ox);
}
function gable(h,x,z,t,w,eaves,top){
 const f=facade(h,x,z,t),tip=f.p(0,top,0);
 h.quad(f.p(-w/2,eaves,0),f.p(w/2,eaves,0),tip,tip,clay);
 for(const k of S){
  f.line(k*w/2,eaves,0,top,.037,.141,ox);
  f.line(k*w/2,eaves+.253,0,top+.253,.051,.095,cream);
  for(let j=1;j<10;j++)f.box(k*w*j/20,top-(top-eaves)*j/10-.472,.031,.129,.433,.232,rust);
 }
}
function rose(h,x,y,z,r,night){
 const point=(i,k,Y)=>[x+Y,y+r*k*Math.cos(i*pi/8),z+r*k*Math.sin(i*pi/8)];
 for(let j=0;j<16;j++){
  const m=night?'glow':'paint';
  h.quad(point(j,.23,.045),point(j+1,.23,.045),point(j+1,.87,.045),point(j,.87,.045),j%2?0x3e677c:0xad603a,m);
  h.quad(point(j,.865,.07),point(j+1,.865,.07),point(j+1,1.085,.07),point(j,1.085,.07),j%2?cream:ox);
  h.rod(point(j,.19,.08),point(j,.9,.08),.051,stone,'paint',5);
 }
 h.ball(x+.09,y,z,.09,r*.28,r*.28,cream);
}
function church(h,night){
 const b=h.box;
 // Basilica, raised nave and two lower side roofs. The transept interrupts
 // the regular bays and the west apse is faceted beneath a half-cone.
 b(18.7,5,2,48.6,10,16,rust,'brick');
 b(18.7,12.85,2,48.6,5.7,11,rust,'brick');
 b(10,6.8,2,12,13.6,26,rust,'brick');
 for(const s of S){
  const z=2+s*5.74;
  h.quad([-5.8,15.69,z],[43.2,15.69,z],[43.2,20.34,2],[-5.8,20.34,2],slate);
  h.quad([-5.7,10,2+s*8.23],[43.3,10,2+s*8.23],[43.3,12,2+s*5.4],[-5.7,12,2+s*5.4],slate);
  b(18.7,15.64,z,49.2,.173,.174,cream);
  b(18.7,9.99,2+s*8.13,49.2,.224,.28,cream);
  const t=s<0?pi:0,side=facade(h,18.7,2+8*s,t),upper=facade(h,18.7,2+5.5*s,t);
  for(let i=0;i<12;i++){
   const u=-3.55+4.041*i;
   if(u>3&&u<17)continue;
   side.lancet((u-18.7)*s,6.12,1.95,4.8,i%4===2);
   side.box((u-20.66)*s,4.14,.235,.621,8.28,.51,ox,'brick');
   side.box((u-20.66)*s,8.31,.204,.76,.215,.634,cream);
   for(const k of S)upper.lancet((u-18.7)*s+k*.815,13.75,1.018,2.56,true);
  }
  const x=10+s*6.14;
  h.quad([x,13.65,-11.2],[x,13.65,15.2],[10,18.51,15.2],[10,18.51,-11.2],slate);
  const end=facade(h,10,2+s*13,t);
  gable(h,10,2+s*13,t,12,13.58,18.52);
  for(let j=-2;j<3;j++){
   end.lancet(2*j,6.1,1.39,5.05,true);end.lancet(2*j,11.59,1.25,2.63);
  }
  for(let y of [1.33,9.12,13.5])end.box(0,y,.062,12.38,.22,.31,stone);
 }
 for(let i=0;i<9;i++){
  const p=(j,y)=>[-5.5-4.51*Math.sin(pi*j/9),y,2+5.45*Math.cos(pi*j/9)];
  const top=[-5.5,16.5,2];
  h.quad(p(i,0),p(i+1,0),p(i+1,13),p(i,13),rust,'brick');
  h.quad(p(i,13),p(i+1,13),top,top,slate);
  const [x,,z]=p(i+.5,0);
  facade(h,x,z,-pi*(i+.5)/9).lancet(0,8,1.15,4.42,true);
 }
 b(-.5,3.4,11,9,6.8,5.6,rust,'brick');b(-.5,6.9,11,9.3,.29,5.9,slate);
 for(let x of [-3,0,2])h.window(x,3.6,13.836,1.26,2.94,'arched');
 b(18.7,20.32,2,49.2,.18,.25,ox);
 for(const x of [-5.61,43.04])gable(h,x,2,x<0?-R:R,11,15.66,20.38);
 cross(h,43,20.66,2);
 const east=facade(h,43,2,R);
 for(let i=-3;i<=3;i++){
  east.lancet(i*1.443,13.19,.972,2.537,i%3===0);
  east.lancet(i*1.443,8.67,1.02,3.07,true);
 }
 for(let y of [5.87,10.88,15.43])east.box(0,y,.062,11.34,.188,.365,cream);
 for(let k of S){
  east.box(k*5.29,7.67,.11,.591,15.4,.51,clay,'brick');
  east.lancet(k*6.59,7.34,1.37,3.83,true);
  east.window(k*3.3,1.96,.019,1.9,3.89,'door',night);
 }
 east.window(0,2.06,.026,2.647,4.08,'door',night);
 east.band(0,3.03,.062,1.337,.293,ox);
 rose(h,43.065,17.48,2,1.27,night);
 b(45,.119,2,4.34,.24,11.35,stone);
 b(45,5.6,2,4.87,.34,11.77,slate);
 portico(h,47,2,R,3,3.58,5.25);
 for(const s of S){
  portico(h,45,2+5.37*s,s<0?pi:0,1,3.91,5.25);
  h.quad([43,6.41,2],[47.45,6.41,2],[47.45,5.76,2+5.9*s],[43,5.76,2+5.9*s],slate);
 }
 b(47.43,.076,2,.63,.15,11.7,stone);
 b(47.92,.042,2,.56,.091,12.1,stone);
}
function belfry(h,night){
 const b=h.box;
 b(40,12.91,-17,7,25.82,7,rust,'brick');
 for(const y of [.43,6.12,12.48,23.25,25.83]){
  b(40,y,-17,7.53,.27,7.53,cream);b(40,y-.21,-17,7.39,.2,7.39,ox);
 }
 for(let j=0;j<4;j++){
  const t=j*R,f=facade(h,40+3.5*Math.sin(t),-17+3.5*Math.cos(t),t);
  for(const s of S){
   f.lancet(1.49*s,18.41,2.23,7.64,false);
   for(let i=0;i<12;i++)f.box(1.49*s,14.97+i*.39,.08,2.04,.14,.097,shade);
   for(const y of [2.79,9.28])f.lancet(1.027*s,y,.967,2.58);
   f.box(s*3.16,11.481,.183,.57,22.96,.52,ox,'brick');
  }
  for(let i=-3;i<=3;i++)f.box(i*.882,24.5,.055,.358,1.39,.14,shade);
  f.box(0,13.31,.172,6.86,.263,.405,stone);
 }
 for(const s of S)for(const t of S){
  const x=40+3.11*s,z=-17+3.11*t;
  b(x,25.1,z,1.12,5.15,1.12,clay,'brick');
  b(x,27.55,z,1.28,.27,1.28,cream);
  h.cyl(x,29.62,z,.76,4,slate,'paint',4,.025);
  h.ball(x,31.66,z,.121,.183,.121,cream);
 }
 h.cyl(40,26.72,-17,3.66,1.71,rust,'brick',8,3.44);
 h.cyl(40,27.64,-17,3.695,.27,cream,'paint',8);
 for(let i=0;i<8;i++){
  const pt=(j,y,r)=>[40+r*Math.cos(j*pi/4),y,-17+r*Math.sin(j*pi/4)];
  const tip=pt(i,46.76,.019);
  h.quad(pt(i,27.7,3.7),pt(i+1,27.7,3.7),tip,tip,i%2?0x803c2e:0x9e4935);
  h.rod(pt(i,27.7,3.7),tip,.073,shade,'metal',5,.031);
  h.quad(pt(i,33.64,2.59),pt(i+1,33.64,2.59),pt(i+1,33.91,2.54),pt(i,33.91,2.54),stone);
 }
 cross(h,40,46.75,-17,.84);
 for(const s of S){
  portico(h,40+1.64*s,-9.75,s*R,2,3.72,4.41);
  h.quad([40,5.76,-13.62],[40,5.76,-5.97],[40+s*2.07,4.76,-5.97],[40+s*2.07,4.76,-13.62],slate);
 }
 b(40,.043,-9.75,3.73,.113,7.58,stone);
}
// Kiukiang Road 219, the 1928 school. Pale vertical surrounds carry
// through the two storeys of each group of narrow steel windows.
function school(h,night){
 const b=h.box,pale=0xd3c2a8,brown=0x86503d;
 b(-9,7.87,-26.5,79,15.74,13.6,brown,'brick');
 b(-9,15.84,-26.5,79.5,.298,14.19,stone);
 b(-9,15.998,-26.5,78,.14,13,slate);
 for(const s of S){
  const f=facade(h,-9,-26.5+s*6.8,s<0?pi:0);
  f.box(0,1.87,.046,79.27,3.74,.231,pale);
  f.box(0,3.76,.102,79.34,.19,.42,cream);
  f.box(0,.39,.114,79.4,.71,.25,0x746550);
  for(let i=-7;i<=7;i++){
   const x=i*5.17;
   if(i%3===0){
    f.box(x,9.76,.131,4.6,12.13,.391,pale);
    f.box(x,16.49,.156,4.7,1.28,.522,brown,'brick');
    for(const k of S){
     f.box(x+k*2.39,9.725,.175,.52,13.98,.59,brown,'brick');
     f.line(x+k*2.5,16.83,x,17.17,.491,.099,pale);
    }
   }else f.box(x,9.66,.058,4.36,11.34,.209,pale);
   for(let j=0;j<4;j++){
    const y=[2.01,5.79,9.71,13.68][j];
    if(j===0&&i===0){
     f.window(0,1.648,.18,2.57,3.29,'door',true);
     for(const k of S)f.box(k*1.61,1.613,.28,.455,3.22,.589,stone);
     f.box(0,3.611,.353,4.419,.697,.8,pale);
     f.label(0,3.624,.762,4.11,.452,'CATHEDRAL SCHOOL',shade);
     continue;
    }
    for(let k=-1;k<=1;k++)f.window(x+k*1.327,y,i%3===0?.356:.188,1.07,j===0?1.687:2.989,'steel',night&&(i+2*j)%7===0);
   }
  }
  for(let i=0;i<4;i++)for(let j=0;j<3;j++)h.window(-9+39.54*s,2.18+i*3.85,-31.1+j*4.61,2.44,2.61,'steel',s*R,night&&i===2);
 }
}
function residence(h,night){
 h.box(-21.5,4.88,19.7,28,9.76,14,0xa45536,'brick');
 h.box(-45,5,8,8,10,51,0x8c553a,'brick');
 h.box(-45,10.21,8,8.49,.377,51.4,slate);
 for(const s of S){
  const z=19.7+s*7.43,x=-21.5+s*14.375;
  h.quad([-36,9.74,z],[-7,9.74,z],[-11,12.47,19.7],[-32,12.47,19.7],slate);
  const tip=[-21.5+10.65*s,12.46,19.7];
  h.quad([x,9.74,12.27],[x,9.74,27.13],tip,tip,lead);
  h.box(-21.5+9.45*s,11.89,19.7,1.05,3,.84,ox,'brick');
  h.box(-21.5+9.45*s,13.29,19.7,1.27,.3,1.01,stone);
  const f=facade(h,-21.5,19.7+7*s,s<0?pi:0);
  for(let j=-3;j<=3;j++)for(let k=0;k<2;k++){
   const door=!j&&!k;
   f.window(j*3.82,door?1.78:2.89+k*4.61,.036,1.96,door?3.57:2.93,door?'door':'sash',night&&j===k-2);
  }
  for(let y of [.47,4.89,9.47])f.box(0,y,0,28.4,.233,.67,cream);
  for(let j=-3;j<=3;j++)h.cyl(-21.5+j*4.14,2.29,19.7+8.18*s,.127,4.58,stone,'paint',8);
  f.box(0,4.62,.88,26.6,.19,1.95,slate);
  for(let y of [2.5,7.17])for(let i=0;i<11;i++)h.window(-45+s*4.04,y,-15.1+i*4.66,2.14,2.84,'wood',R*s);
 }
 // The later plan shows occupants that only moved in after 1936.
 // Keep the narrow units on Honan Road, leaving the signs unidentified.
 const tones=[0xb1a189,0x945b42,0xb59775,0xa77a5b];
 for(let i=0;i<10;i++){
  const z=-29.65+i*6.7,H=[15.6,15.6,13.1,13.1,13.1,11.4,11.4,13.7,13.7,13.7][i];
  h.box(-60,H/2,z,17.5,H,6.7,tones[i%4],i%3?'brick':'paint');
  h.box(-60,H,z,18,.29,6.78,cream);
  const f=facade(h,-68.75,z,-R);
  f.box(0,.313,.09,6.71,.61,.27,shade);
  f.window(.87,2.02,.087,4.168,2.92,'shop',night);
  f.window(-2.07,1.77,.14,1.47,3.56,'door',night);
  f.box(0,3.86,.17,6.53,.433,.73,wood);
  f.box(0,4.346,.06,6.67,.47,.37,cream);
  const N=H>14.5?3:2;
  for(let j=0;j<N;j++)for(const k of S){
   const y=4.63+(H-4.87)*(j+.5)/N;
   f.window(k*1.62,y,.047,1.96,2.384,'sash',night&&(i+j)%3===0);
   f.box(k*1.62,y-1.24,.1,2.31,.17,.42,cream);
  }
  if(i===0||i===9)for(let j=-2;j<=2;j++)for(let k=0;k<3;k++)
   h.window(-60+3.23*j,k*3.88+2.87,i===0?-33.051:34.051,1.79,2.52,'sash',i===0?pi:0);
 }
}

function closeGround(h,night){
 const b=h.box;
 h.quad([-50,-.083,-34],[74,-.083,-34],[60,-.083,34],[-50,-.083,34],0x4e7435);
 for(const [i,p]of lanes.entries())for(let j=1;j<p.length;j++){
  const [x,z]=p[j-1],[u,v]=p[j],L=Math.hypot(u-x,v-z),a=Math.atan2(z-v,u-x);
  b((x+u)/2,-.124+i*.002,(z+v)/2,L+1.01,.143,i===0?4.82:2.59,0xbca883,'paint',a);
 }
 for(const [x,z,X,Z]of fence){
  const n=Math.ceil(Math.hypot(X-x,Z-z)/5.8),a=Math.atan2(z-Z,X-x);
  const span=Math.hypot(X-x,Z-z)/n;
  for(let j=0;j<=n;j++){
   const u=x+(X-x)*j/n,v=z+(Z-z)*j/n;
   b(u,.823,v,.412,1.752,.412,rust,'brick',a);
   b(u,1.71,v,.522,.18,.522,cream,'paint',a);
   if(!j||j===n)h.ball(u,1.986,v,.174,.26,.174,night?0xffd591:cream,night?'glow':'paint',8);
   if(j===n)break;
   const m=facade(h,u,v,a);
   m.box(span/2,.221,0,span,.567,.275,rust,'brick');
   for(const y of [.549,1.42])m.box(span/2,y,0,span,.067,.093,lead);
   for(let k=1;k<14;k++)m.box(k*span/14,1.029,0,.037,1.046,.037,lead);
  }
 }
 for(let j=0;j<5;j++){
  const x=[57,57,29,3,-29][j],z=[-8,9,20,18,5][j];
  for(let k=0;k<17;k++){
   const t=k*2.41,u=x+Math.cos(t)*1.83,v=z+Math.sin(t)*.78;
   h.ball(u,.22,v,.429,.344,.42,k%2?0x44642d:0x506636,'paint',6);
   h.ball(u,.541,v,.16,.16,.169,[0xda5037,0xffc567,0xc34456][(k+j)%3],'paint',6);
  }
 }
 const board=facade(h,64,-1.764,R);
 for(const s of S)board.box(.846*s,.758,0,.093,1.65,.093,wood);
 board.box(0,1.306,0,1.94,.719,.163,wood);
 board.label(0,1.412,.089,1.784,.25,'HOLY TRINITY',cream);
 board.label(0,1.155,.089,1.596,.206,'CATHEDRAL',cream);
}
export function cathedralClose(h,night){
 church(h,night);belfry(h,night);school(h,night);residence(h,night);closeGround(h,night);
}
