// Late 1936 elevations. The lot order, dates, principal materials and silhouette
// features are documented in bund-addresses.js and the source notes. Bay spacing,
// back elevations, signs and construction equipment are reconstructions.
import {bundSizes,newLots} from './bund-addresses.js';

const pale=0xe3d6bf,grey=0x938e86,greyStone=0xb1aaa0,ash=0x736f67,chalk=0xd5cabb,
 cream=0xcdb997,iron=0x3c4141,ink=0x273431,bronze=0x716148,copper=0x446865,
 coal=0x373739,oak=0x895e3e,tile=0x874933,red=0x974832,gold=0xe9c989;
const both=[-1,1],pi=Math.PI;
function row(n,width,fn){
 const d=width/n;
 for(let i=0;i<n;i++)fn((i-(n-1)/2)*d,d,i);
}
function rim(h,x,y,z,w,d,col){
 h.box(x,y-.19,z,w+.2,.23,d+.2,ash);
 h.box(x,y,z,w+.54,.21,d+.54,col);
 h.box(x,y+.149,z,w+.85,.116,d+.85,pale);
}
function post(h,x,z,low,top,r,tint=chalk){
 const {cyl,box,ball}=h;
 const up=top-low;
 box(x,low+.217,z,r*2.87,.434,r*2.87,greyStone);
 cyl(x,low+.52,z,r*1.27,.17,pale,'paint',10);
 cyl(x,(top+low)/2,z,r,up-1.1,tint,'paint',12,r*.88);
 cyl(x,top-.48,z,r*1.06,.19,greyStone,'paint',10);
 box(x,top-.192,z,r*2.57,.38,r*2.53,pale);
 for(const s of both)ball(x+s*r*.91,top-.271,z+r*1.06,.21,.2,.109,cream);
}
function arch(h,x,y,z,r,rise,col,pointed=false){
 const pt=i=>[x+r*Math.cos(i*pi/12),y+rise*Math.sin(i*pi/12)*(pointed?1-.42*Math.abs(Math.cos(i*pi/12)):1),z];
 for(let i=0;i<12;i++)h.rod(pt(i),pt(i+1),.14,col,'paint',6);
 h.box(x,y+rise,z,.42,.55,.385,pale);
}
function bell(h,x,y,z,r,up,col){
 h.cyl(x,y+.38,z,r*.93,.76,chalk,'paint',12);
 h.cyl(x,y+.81,z,r,.142,ash,'paint',12);
 const point=(i,g,H)=>[x+r*g*Math.sin(i*pi/8),y+.86+H*up,z+r*g*Math.cos(i*pi/8)];
 for(let i=0;i<16;i++){
  let last=1,k=0;
  for(const [f,t] of [[.92,.35],[.73,.62],[.46,.79],[.16,.88],[.04,1]]){
   h.quad(point(i,last,k),point(i+1,last,k),point(i+1,f,t),point(i,f,t),col,'metal');
   if(i%2===0)h.rod(point(i,last,k),point(i,f,t),.051,bronze,'metal',5);
   k=t;last=f;
  }
 }
 h.cyl(x,y+up+1.23,z,.071,.98,bronze,'metal',6);
 h.ball(x,y+up+1.73,z,.155,.221,.155,gold,'metal');
}
function roof(h,w,d,y,height,col){
 const x=w/2+.27,z=d/2+.28;
 for(const k of both){
  h.quad([-x,y,z*k],[x,y,z*k],[x*.71,y+height,0],[-x*.71,y+height,0],col);
  h.quad([x*k,y,-z],[x*k,y,z],[x*k*.71,y+height,0],[x*k*.71,y+height,0],col);
  for(const side of both)h.rod([x*k,y,side*z],[x*k*.71,y+height,0],.11,ash);
 }
 h.rod([-x*.71,y+height,0],[x*.71,y+height,0],.14,grey);
}
function terrace(h,x,y,z,w){
 h.box(x,y,z,w,.23,1.34,ash);
 h.box(x,y+.184,z,w+.27,.191,1.5,pale);
 h.box(x,y+1.2,z+.613,w,.155,.208,chalk);
 row(Math.ceil(w/.51),w,u=>h.cyl(x+u,y+.724,z+.61,.092,.889,chalk,'paint',6));
}
function label(h,x,y,z,width,str,night){
 h.box(x,y,z,width+.35,.948,.17,iron);
 h.box(x,y+.447,z+.095,width+.35,.064,.043,bronze);
 h.box(x,y-.447,z+.095,width+.35,.064,.043,bronze);
 h.sign(x,y,z+.114,width,.83,str,night?0xf7dca3:gold,ink);
 for(const s of both){
  const X=x+s*(width/2+.62);
  h.box(X,y-.54,z,.165,.83,.19,iron);
  h.rod([X,y-.83,z],[X,y-.67,z+.44],.055,bronze);
  h.cyl(X,y-.379,z+.43,.173,.538,night?0xffdeb2:0xe5d6b1,night?'glow':'paint',8);
  h.cyl(X,y-.098,z+.43,.237,.087,iron,'paint',8);
 }
}

// Storeys above the raised pavement, main block, bays, masonry, lettering.
const details={
 asiatic:[7,29.6,9,greyStone,'亞 細 亞 火 油 公 司'],
 union:[6,28.4,9,greyStone,'UNION  BUILDING'],
 nisshin:[6,26.8,9,0xb6a188,'日 清 汽 船 株 式 會 社'],
 commercial:[3,13.4,5,0xac8664,'中 國 通 商 銀 行'],
 northern:[4,18.3,5,pale,''],
 cable:[7,31.08,9,greyStone,'大 北 電 報 公 司'],
 steam:[3,14.6,7,red,'輪 船 招 商 局'],
 communications:[3,15.65,7,cream,'交 通 銀 行'],
 central:[3,16.9,5,0xcabcaa,'中 央 銀 行'],
 taiwan:[4,19.1,5,greyStone,'臺 灣 銀 行'],
 press:[10,39.7,7,0xafa79b,'NORTH-CHINA  DAILY  NEWS'],
 chartered:[5,24.2,5,0xd5c8af,'CHARTERED  BANK'],
 yangtze:[7,28.45,5,0xa5927d,'揚 子 水 火 保 險 公 司'],
 glen:[7,31.45,7,0xb2a895,'GLEN  LINE'],
 indochine:[3,17.4,5,0xdccdb6,"BANQUE  DE  L’INDOCHINE"],
 consulate:[2,11.6,11,0x924d38,'BRITISH  CONSULATE']
};
function elevation(h,night,id){
 const [W,D]=bundSizes[id];
 const [floors,H,n,wall,text]=details[id],w=W-2.4,d=D-3.8,A=w/2,Z=d/2;
 const {box,cyl,ball,window:win,quad,rod}=h;
 const brick=id==='steam'||id==='consulate',gothic=id==='commercial',news=id==='press';
 const art=brick?'brick':'paint',base=news?6.8:floors<4?5.6:5.9;
 const dy=(H-base)/(floors-1),step=(w-1.8)/n;
 const level=i=>i?base+(i-1)*dy:0;
 const ledge=(u,c=chalk)=>rim(h,0,u,0,w,d,c);
 if(id==='asiatic'){
  // Offices face both the Bund and an open light court.
  for(const k of both){
   box(0,H/2,k*(Z-5),w,H,10,wall);
   box(k*(A-4),H/2,0,8,H,d-20,wall);
   for(let j=0;j<floors;j++)row(5,w-17,x=>win(x,level(j)+1.94,k*(Z-10.03),1.62,2.3,'steel',k>0?pi:0));
  }
 }else box(0,H/2,0,w,H,d,wall,art);
 box(0,.46,0,w+.53,.92,d+.39,ash);
 if(!brick){
  box(0,base/2,0,w+.15,base,d+.15,id==='northern'?chalk:greyStone);
  for(let y=1;y<base-.2;y+=.542)box(0,y,Z+.085,w,.044,.04,ash);
 }
 // Return the fenestration around each corner instead of blank party walls.
 for(let j=0;j<floors;j++){
  const floor=level(j),height=j?dy:base,y=floor+height*.49;
  const tall=height*(j?.60:.659),yaw=pi/2;
  row(Math.max(4,Math.round(d/4.1)),d-1.2,(z,g,k)=>{
   for(const s of both){
    win(s*(A+.11),y,z,g*.54,tall,!j?'arched':brick?'sash':'steel',yaw*s,j===0&&k%4===1);
    if(!j||j===floors-1)box(s*(A+.16),y-tall*.5,z,.34,.126,g*.6,brick?cream:chalk);
   }
  });
  row(n,w-2,(x,g)=>win(-x,y,-Z-.14,g*.48,tall,'steel',pi));
  row(n,w-1.8,(x,g,i)=>{
   const entry=!j&&i===(n>>1);
   const pier=brick||gothic||!j&&id!=='press'||id==='central'&&j===1;
   const width=entry?Math.min(3.7,g*.9):g*(brick?.7:news?.75:.569);
   const high=entry?height-.91:tall,mid=entry?high/2+.23:y;
   box(x,mid,Z+.134,width+.25,high+.23,.121,ash);
   win(x,mid,Z+.207,width,high,entry?'door':pier?'arched':brick?'sash':'steel',0,entry||!j&&i%3===0);
   box(x,mid-high/2-.095,Z+.287,width+.41,.16,.45,brick?cream:chalk);
   if(j&&(!news||j===floors-1))box(x,mid+high/2+.17,Z+.226,width+.39,.166,.311,pale);
   if((!j||j===1&&brick)&&!entry&&pier){
    const spring=mid+high*.181,rise=high*.333;
    arch(h,x,spring,Z+.294,width*.531,rise,chalk,gothic);
    for(const s of both)box(x+s*width*.531,(mid-high/2+spring)/2,Z+.284,.202,spring-mid+high/2,.264,chalk);
   }
   if(j&&j<floors-1&&(id==='yangtze'||id==='glen'||news)){
    box(x,floor+.096,Z+.201,width-.20,.93,.218,news?0x716459:ash);
    for(const u of [-1,0,1])box(x+u*.397,floor+.096,Z+.337,.13,.72,.093,cream);
   }
  });
 }
 ledge(base);
 if(floors>=5)ledge(H-dy,greyStone);
 ledge(H);
 for(const s of both){
  box(s*(A-.22),H*.5,Z+.17,.73,H,.52,brick?cream:wall);
  box(s*(A-.13),H+.47,0,.305,.84,d,greyStone);
  box(0,H+.45,s*(Z-.135),w,.85,.294,greyStone);
  box(0,H+.898,s*(Z-.135),w+.1,.104,.445,pale);
  if(!brick&&!gothic)for(let k=0;k<4;k++){
   box(s*(A-2.23),H+.661,-Z+3+k*3,1.463,1.32,1.48,greyStone);
   box(s*(A-2.23),H+1.36,-Z+3+k*3,1.698,.158,1.71,pale);
  }
 }
 row(Math.ceil(w/.817),w-.59,x=>box(x,H-.41,Z+.195,.269,.45,.53,chalk));
 for(let j=0;j<3;j++)box(0,.12+j*.122,Z+1.56-j*.399,4.83-j*.32,.252,.742,greyStone);
 const number=newLots.find(q=>q[1]===id)?.[0];
 if(number)h.sign(-2.75,1.92,Z+.606,.441,.447,String(number),pale,iron);
 if(text)label(h,0,base-.764,Z+.56,Math.min(11.1,Math.max(4.12,text.length*.409)),/[A-Z]/.test(text)?text:[...text].reverse().join(''),night);

 if(id==='cable'){
  // Seven storeys, colossal order across the centre, different spandrels.
  // https://www.sheitc.sh.gov.cn/djjcdt/20240827/e6af8d5267b245469a35cdc8e055425f.html
  ledge(level(2));ledge(level(6));
  for(let i=-3;i<=3;i++){
   const x=step*i;
   if(Math.abs(i)<3)for(const j of [2,3,4,5]){
    const y=level(j)+.37;
    box(x,y,Z+.29,2.59,.64,.292,ash);
    box(x,y,Z+.447,2.353,.533,.083,cream);
    for(const u of both)box(x+u*.977,y,Z+.51,.171,.42,.102,greyStone);
    ball(x,y,Z+.515,.244,.206,.099,bronze);
   }
   if(i<3)post(h,x+step/2,Z+.854,level(2)+.252,level(6)-.29,.539);
  }
  for(const k of both){
   for(const m of [2.58,3.47])post(h,k*m,Z+.958,.48,base-.23,.351);
   box(k*12.83,H+1.293,0,4.06,.92,d-2,grey);
  }
  box(0,base+.184,Z+1.13,8.49,.25,2.064,ash);
  box(0,base+.432,Z+1.13,8.61,.247,2.119,chalk);
  box(0,H+1.387,-5,9.52,2.81,7.62,grey);
  box(0,H+2.732,-5,10.02,.339,8.19,chalk);
 }else if(id==='asiatic'){
  for(const k of both){
   for(const m of [2.83,3.77])post(h,k*m,Z+.97,.44,base-.12,.391);
   for(const m of [step*1.51,step*3.5])post(h,k*m,Z+.559,base+.26,level(5)-.056,.442);
   for(let j=0;j<11;j++){
    const pt=t=>[k*(1.36+3.11*t),base+1.54-1.38*t*t,Z+.99];
    rod(pt(j/11),pt((j+1)/11),.198,pale);
   }
  }
  terrace(h,0,level(5),Z+.68,w-2.21);
  box(0,base+.946,Z+.859,1.848,1.641,.668,greyStone);
  ball(0,base+1.08,Z+1.23,.64,.74,.21,cream);
 }else if(id==='northern'||id==='union'||id==='communications'){
  const tele=id==='northern',bank=id==='communications',r=tele?2.21:bank?3.17:3.47;
  for(const k of tele?both:[-1]){
   const x=k*(A-r+.45),z=Z-r+.52;
   cyl(x,H/2,z,r+.52,H,wall,'paint',14);
   const top=bank?H+4.24:H+1.14;
   cyl(x,top-1.4,z,r,3.04,chalk,'paint',14);
   for(let i=0;i<9;i++){
    const a=pi*i/4.5,dx=Math.sin(a),dz=Math.cos(a);
    win(x+r*dx,top-1.47,z+r*dz,r*.419,1.821,'arched',a);
   }
   bell(h,x,top,z,r+.17,tele?4.14:bank?6.15:5.98,tele?coal:copper);
  }
  for(let i=1;i<n;i++)box((i-n/2)*step,(base+H)/2,Z+.267,.538,H-base,.54,chalk);
  terrace(h,0,level(2),Z+.59,tele?step*2.7:w-3.61);
  if(bank)roof(h,w,d,H+.38,2.74,coal);
 }else if(gothic){
  roof(h,w,d,H+.42,6.43,coal);
  for(let i=0;i<3;i++){
   const x=(i-1)*step*1.72,g=3.05,high=i===1?7.14:5.23;
   const y=H+.33,z=Z+.42;
   quad([x-g,y-.76,z],[x+g,y-.76,z],[x,y+high,z],[x,y+high,z],0xbc9a79);
   for(const k of both){
    rod([x+k*g,y-.76,z+.135],[x,y+high,z+.135],.201,pale);
    quad([x+k*g,y-.76,z],[x,y+high,z],[x,y+high,-2],[x+k*g,y,-3],coal);
    cyl(x+k*g,H+1.11,z,.127,2.41,grey);
   }
   win(x,y+1.216,z+.053,1.82,2.568,'arched');
   arch(h,x,y+1.52,z+.16,1.032,1.559,pale,true);
   cyl(x,y+high+.31,z,.09,.95,iron);
  }
  for(const k of both)for(let i=0;i<4;i++)box(k*(A-.61),H+1.1,-Z+4.21+i*6.8,.758,2.3,.88,red,'brick');
 }else if(brick){
  roof(h,w,d,H+.34,id==='steam'?3.23:4.32,tile);
  const m=id==='consulate'?5:7,g=step*(m===5?1.2:.99);
  for(let j=0;j<floors;j++){
   const bottom=level(j),hgt=j?dy:base;
   row(m,g*m,(x,spacing)=>{
    if(!j||m===7)arch(h,x,bottom+hgt*.62,Z+1.536,spacing*.46,hgt*.34,pale);
    if(j)for(let k=-3;k<=3;k++)box(x+k*.463,bottom+.571,Z+1.541,.062,1.088,.092,iron);
   });
   for(let j=0;j<=m;j++)box((j-m/2)*g,bottom+hgt/2,Z+1.52,.421,hgt,.512,chalk);
   box(0,bottom+hgt,Z+1.03,m*g+.62,.269,1.966,cream);
   if(j)box(0,bottom+1.072,Z+1.49,m*g,.086,.161,iron);
  }
  if(m===5)for(const k of both){
   box(k*(A-5.3),H*.5,Z+.91,10,H,1.791,red,'brick');
   for(const i of [-1,0,1])for(let j=0;j<2;j++){
    const x=k*(A-5.3)+i*2.89;
    win(x,j?8.52:2.86,Z+1.838,1.72,3.25,'arched');
    arch(h,x,j?9.11:3.43,Z+1.89,.894,1.115,pale);
   }
   box(k*(A-5.3),H+.145,Z+1.06,10.5,.5,2.42,pale);
   box(k*(A-6.1),H+1.5,-Z+7.49,1.02,3.08,1.132,red,'brick');
  }
 }else if(id==='press'||id==='yangtze'||id==='nisshin'){
  const split=id==='nisshin'?level(3):base;
  if(split!==base)ledge(split);
  for(let i=0;i<=n;i++){
   const x=(i-n/2)*step;
   box(x,(H+split)/2,Z+.32,i===0||i===n?.92:.61,H-split,.736,news?greyStone:chalk);
   box(x,H-.89,Z+.569,.769,.43,.501,pale);
   if(news){
    ball(x,H-1.22,Z+.869,.381,.452,.356,chalk);
    box(x,H-2.09,Z+.79,.562,1.051,.541,cream);
    for(const k of both)rod([x+k*.176,H-1.662,Z+1.04],[x+k*.379,H-.662,Z+1.11],.114,pale);
   }
  }
  if(news){
   box(0,H+1.597,1,w*.7,2.311,d*.61,greyStone);
   rim(h,0,H+2.731,1,w*.7,d*.61,chalk);
  }else terrace(h,0,H-dy,Z+.694,w-1.45);
 }else{
  const count=id==='chartered'?8:4, span=id==='taiwan'?step*3:Math.min(w-3,step*(count-1));
  const low=id==='chartered'||id==='glen'?base+.2:1,upper=H-(floors>3?dy:1.2);
  for(let i=0;i<count;i++)post(h,span*(i/(count-1)-.5),Z+.931,low,upper,.455);
  terrace(h,0,upper,Z+.7,w-1.19);
  if(id==='glen'){
   box(0,H+2.85,0,10.4,5.73,10.57,greyStone);
   for(const s of both)for(const k of [-1,0,1])win(k*2.79,H+2.75,5.35*s,1.64,3.32,'arched',s>0?0:pi);
   rim(h,0,H+5.692,0,10.4,10.57,pale);
   box(0,H+6.584,0,8.17,1.51,8.65,wall);
  }else if(id==='indochine'||id==='central'){
   for(const s of both){
    rod([s*6.53,H+.29,Z+.29],[0,H+2.831,Z+.29],.214,pale);
    ball(s*(A-.66),H+1.41,Z-.52,.654,.571,.561,greyStone);
   }
   quad([-6.49,H+.296,Z+.221],[6.49,H+.296,Z+.221],[0,H+2.768,Z+.221],[0,H+2.768,Z+.221],wall);
   ball(0,H+1.231,Z+.446,.81,.706,.25,chalk);
  }
 }
}

// The dated photographs cover two different construction stages.
// Use the paired piling frames from 1845 and a temporary timber site office.
// https://www.virtualshanghai.net/Photos/Images?ID=1845
// https://www.bankofchina.com/aboutboc/ab7/200809/t20080926_6924.html
export const derricks=[[-8,-6],[8,7]];
function piling(h,night){
 const {box,cyl,rod,window:win}=h;
 box(0,.13,0,37.6,.27,67.8,0x725b46);
 for(const s of both){
  box(18.44*s,1.176,0,.133,2.32,67,oak,'wood');
  box(0,1.145,33.28*s,37,2.26,.136,0x876e50,'wood');
  for(let j=-31;j<33;j+=2.5)box(18.47*s,1.29,j,.243,2.56,.14,iron);
  for(let j=-17;j<18;j+=2.2)box(j,1.16,33.42*s,.09,2.32,.092,ash);

  for(const i of [0,1])box(7.4*s+4.39*(i-.5),.61,0,.283,.39,55,iron,'metal');
 }
 for(let j=-12;j<13;j++)box(0,.355,j*2.25,29,.19,.364,oak);
 for(const [x,z] of derricks){
  const p=(i,k,y)=>[x+i*(4-.13*y),y,z+k*(4-.111*y)];
  box(x,.972,z,8.95,.63,8.92,oak,'wood');
  for(const s of both)for(const k of both){
   rod(p(s,k,1),p(s,k,27),.161,iron,'metal',6);
   for(let j=0;j<10;j++){
    const a=1+2.55*j,b=a+2.55;
    rod(p(s,k,a),p(-s,k,b),.058,grey,'metal',5);
    rod(p(s,k,a),p(s,-k,b),.059,iron,'metal',5);
    if(s===1)rod(p(s,k,a),p(-s,k,a),.122,iron);
    if(k===1)rod(p(s,k,a),p(s,-k,a),.122,iron);
   }
   rod(p(s,k,24),[x+7*s,.76,z+10*k],.036,coal);
  }
  box(x,26.92,z,3.33,.58,3.48,coal,'metal');
  box(x,13.91,z,.36,25.61,.38,ash);
  cyl(x,12.98,z,.561,3.11,iron,'metal',8);
  box(x-1.57,2.27,z,2.08,1.88,2.383,bronze,'metal');
  for(let j=0;j<5;j++)for(let k=0;k<3;k++)box(x+j*.47-1,.554+k*.55,z+9,.426,.43,8.44,oak);
 }
 for(let j=0;j<7;j++){
  const x=4.94*(j-3);
  box(x,2.59,31.45,.237,4.77,.204,chalk);
  for(const s of both)rod([x,2.46,31.44],[x+s*1.64,4.57,31.44],.093,chalk);
  win(x,5.76,31.91,1.21,1.34,'sash',0,night&&j===1);
 }
 box(0,5.854,29.72,34.7,2.649,4.261,0xb9aa92);
 box(0,7.27,29.72,35.75,.26,5.58,coal);
 h.sign(0,2.16,33.72,12.11,1.53,'處 程 工 廈 大 行 銀 國 中',pale,ink);
}
export const quayDesigns=Object.fromEntries(newLots.map(([,id])=>[id,
 id==='piling'?piling:(h,night)=>elevation(h,night,id)]));
quayDesigns.cable=(h,night)=>elevation(h,night,'cable');
