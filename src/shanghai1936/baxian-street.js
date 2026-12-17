// Local coordinates in metres, front on +Z. The old parcel and visible
// geometry share the same corner cuts, shoulders and arcade column pitch.
import {frame} from './foochow-street.js';
import {arcadeDepth,soffit} from './baxian-plan.js';
const pi=Math.PI,signs=[-1,1],marble=0xdbcbb5,white=0xf1e5cd,buff=0xc8ac89,cream=0xf4dfb2,
 grey=0x9f978a,granite=0xb1a89a,brick=0x985441,red=0x963223,ox=0x632824,jade=0x1e5345,
 ink=0x242629,blue=0x234867,slate=0x4c5355,gold=0xdeaa57,brass=0x9a6a34,wood=0x603724;
const lit=(a,b,night)=>night&&(Math.abs(a*41+23*b+13)%17<5);
const front=(h,q)=>frame(h,q,0,q.d*.5);
function frieze(f,w,y,c=marble,t=.234,r=.31){
 f.box(0,y,r*.383,w,t,r,c);
}
function arch(h,f,x,y,z,r,rise,t,c,N=14){
 const p=(j,w,depth=0)=>f.p(x+(r+w)*Math.cos(pi*j/N),y+(rise+w)*Math.sin(pi*j/N),z+depth);
 for(let j=0;j<N;j++){
  h.quad(p(j,0),p(j,t),p(j+1,t),p(j+1,0),c);
  h.quad(p(j,0),p(j+1,0),p(j+1,0,-.218),p(j,0,-.218),grey);
 }
}
function archLight(h,f,x,y,z,w,H,night,c=marble){
 const r=w/2,Y=y+H*.5-r;
 f.pane(x,y,z,w,H,'arched',night);
 arch(h,f,x,Y,z+.17,r,r,.186,c);
 for(const s of signs)f.box(x+s*(r+.083),y-r*.5,z+.131,.195,H-r,.16,c);
 f.box(x,y-H*.5,z+.114,w+.589,.155,.437,c);
 f.box(x,y+H*.5+.086,z+.258,.292,.36,.28,white);
}
function pillar(h,f,x,y,z,H,r,c){
 const piece=(t,R,b,C,n=14,end=R)=>h.cyl(...f.p(x,y+t,z),R,b,C,'paint',n,end);
 piece(H/2,r,H-.53,c,14,r*.866);
 for(const [Y,R,Hue]of [[.177,1.28,c],[.364,1.153,white],[H-.431,1.027,white],[H-.289,1.376,buff]]){
  piece(Y,R*r,.169,Hue);
 }
 for(const s of signs)f.ball(x+s*.887*r,y+H-.217,z+.857*r,.509*r,marble);
 f.box(x,y+H-.065,z,3.4*r,.183,3.134*r,white);
}
function cap(f,x,y,z,width,H,wall){
 f.box(x,y,z,width,H,.465,wall,'brick');
 f.box(x,y+H*.5,z,width+.479,.357,.834,marble);
 f.box(x,y+H*.5+.272,z,width+.223,.16,.693,grey);
}
function banner(f,x,y,z,w,H,title,night,bg=ox){
 f.box(x,y,z,w,H,.311,bg,'wood');
 for(const k of signs){
  f.box(x,y+k*H*.457,z+.177,w,.059,.059,night?cream:gold,night?'glow':'paint');
  f.box(x+k*w*.49,y,z+.177,.059,H,.059,gold);
 }
 f.title(x,y,z+.213,w*.913,H*.757,title,night?cream:white);
}
function surface(h,q,wall,night,kind='brick',crown=true){
 const m=frame(h,q),{w,d,h:H}=q;
 m.box(0,H*.5-.041,0,w,H+.082,d,wall,kind);
 if(crown)m.box(0,H-.133,0,w+.291,.282,d+.321,grey);
 for(const side of [-1,1,2]){
  const span=side===2?w:d,n=Math.round(span/4.373);
  const f=side===2?frame(h,q,0,-d/2,pi):frame(h,q,w*.5*side,0,side*pi/2);
  for(let j=0;j<q.f;j++){
   const step=H/q.f;
   if(j===0||j===q.f-1)frieze(f,span,(j+1)*step-.326,marble);
   for(let k=0;k<n;k++)f.pane(((k+.5)/n-.5)*span,(j+.521)*step,.039,span/n*.526,step*.564,'steel',lit(k,j,night));
  }
 }
}
function polygon(h,q,color){
 const m=frame(h,q),p=q.polygon,H=q.h;
 return p.map(([x,z],i)=>{
  const [X,Z]=p[(i+1)%p.length];
  h.quad(m.p(x,-.1,z),m.p(X,-.1,Z),m.p(X,H,Z),m.p(x,H,z),color,'brick');
  h.quad(m.p(x,H,z),m.p(X,H,Z),m.p(0,H,0),m.p(0,H,0),slate);
  return {f:frame(h,q,(x+X)/2,(z+Z)/2,Math.atan2(Z-z,x-X)),w:Math.hypot(X-x,Z-z)};
 });
}
function canopy(f,w,H,D,night){
 f.box(0,H,D/2,w,.469,D,ox);
 f.box(0,H+.362,D/2,w+.221,.261,D+.281,brass);
 for(let j=0;j<3;j++)f.box(0,H-.147+j*.172,D+.094,w+.077,.04,.095,night?cream:gold,night?'glow':'metal');
 const n=Math.floor(w/.791);
 for(let j=0;j<n;j++)f.ball(((j+.5)/n-.5)*w,H-.299,D-.275,.103,cream,night?'glow':'paint');
}
// https://www.meet-in-shanghai.net/cn/shanghai-cultural-relics-protection-unit/nanjing-grand-theatre-356075/
// The corner entrance was on the Marco Polo side. Preserve the three arches
// over the main entrance and the separate roof letters in the 1937 photograph.
function playhouse(h,q,night){
 const cinema=q.key==='nanking',walls=polygon(h,q,cinema?0xd5c3a5:0x954e39),H=q.h;
 for(const [i,{f,w}]of walls.entries()){
  const b=f.box,main=i===4,entrance=i===0;
  frieze(f,w,.48,granite,1,.258);
  frieze(f,w,H-.34,marble,.404,.651);
  const n=Math.max(1,Math.round(w/4.019));
  if(!cinema||!main)for(let j=0;j<n;j++){
   const x=((j+.5)/n-.5)*w;
   if(!entrance)f.pane(x,2.082,.205,w/n*.691,3.617,main?'shop':'door',night);
   for(let a=0;a<2;a++){
    const y=7.983+a*4.146;
    f.pane(x,y,.062,w/n*.461,2.722,'steel',lit(j,a,night));
    b(x,y-1.451,.175,w/n*.577,.204,.348,marble);
    if(!cinema)b(x,y+1.496,.144,w/n*.603,.273,.336,marble);
   }
   if(cinema)b(x-w/n*.434,8.191,.173,.372,14.141,.459,buff);
  }
  if(cinema){
   frieze(f,w,15.556,marble,.511,.757);
   frieze(f,w,15.992,white,.191,.892);
   for(let j=0;j<n;j++)for(const s of signs)f.pane(((j+.5)/n-.5)*w+s*.543,17.138,.059,.731,1.062,'sash',lit(j,1,night));
   if(entrance){
    h.poster(...f.p(0,9.819,.341),5.482,8.015,q.angle-pi/4,1);
    banner(f,0,4.923,.451,6.172,1.223,'NANKING',night,ink);
    f.pane(0,2.154,.214,4.32,4.303,'door',night);
   }
  }else frieze(f,w,14.954,marble,.284,.424);
  if(!cinema&&(i===1||main)){
   const a=i===1?-1:1;
   b(-a*(w/2-4.543),4.082,.912,9.124,.584,1.907,ox);
   for(const y of [3.911,4.209])b(-a*(w/2-4.543),y,1.862,9.124,.078,.129,gold,night?'glow':'metal');
   banner(f,-a*(w/2-4.54),5.131,.122,8.691,1.172,main?'今 晚 夜 場':'日 夜 兩 場',night,jade);
  }
 }
 if(cinema){
  const f=front(h,q),b=f.box;
  for(let j=-2;j<=2;j++){
   f.pane(j*3.031,2.457,.095,2.932,4.081,'door',night);
   b(j*3.031,4.402,.37,3.021,.418,.482,brass);
  }
  for(const j of [-1,0,1]){
   archLight(h,f,j*4.473,9.017,.16,3.755,7.438,night);
   for(let k=-3;k<=3;k++)b(j*4.473+k*.473,5.698,1.474,.143,1.37,.164,white);
  }
  for(const s of [-1.5,-.5,.5,1.5])pillar(h,f,s*4.473,5.171,.621,7.962,.376,marble);
  for(const y of [5.027,6.371])b(0,y,.882,15.321,.241,1.538,white);
  canopy(f,17.521,4.527,2.483,night);
  b(0,14.171,.237,15.213,1.729,.46,buff);
  for(let i=0;i<17;i++){
   const x=(i-8)*.845;
   f.ball(x,14.672,.531,.146,marble);
   f.rod(x,13.584,.51,x+.111*Math.sin(i),14.479,.55,.178,marble);
   for(const s of signs)f.rod(x,14.269,.527,x+s*.392,14.218+.417*Math.sin(i),.563,.085,white);
  }
  for(const x of [-9.782,9.782]){
   archLight(h,f,x,8.965,.091,1.762,3.691,night);
   h.poster(...f.p(x,2.605,.219),2.14,3.159,q.angle,2);
  }
  for(let j=-3;j<=3;j++){
   const x=j*2.737;
   b(x,20.131,-.669,.049,2.889,.099,ink);
   f.rod(x,21.026,-.642,x,19.117,-2.003,.048,ink);
   f.title(x,20.642,-.428,2.411,2.721,'NANKING'[j+3],night?cream:ink);
  }
  banner(f,-9.723,13.72,.537,3.671,1.057,'院 戲 大 京 南',night);
  frame(h,q).box(0,H+1.023,-5.1,24.528,2.45,26.24,slate);
 }else{
  const {f,w}=walls[0];
  for(let j=-1;j<=1;j++)f.pane(j*3.026,2.085,.129,2.865,4.141,'door',night);
  canopy(f,w+1.17,4.035,2.342,night);
  banner(f,0,4.735,2.289,w+.341,.914,'CRYSTAL  PALACE  THEATRE',night,ink);
  banner(f,0,7.219,.474,w*.963,3.061,'院 戲 大 金 黃',night);
  for(let k=-2;k<=2;k++)h.poster(...f.p(k*1.922,11.228,.384),1.836,3.863,q.angle-pi/4,(k+2)%6);
  for(const s of signs)for(let j=0;j<3;j++)f.title(s*(w/2-.722),13.911-j*1.57,.592,1.357,1.383,(s>0?'日夜場':'售票處')[j],gold);
  banner(f,0,14.481,.562,w*.717,1.873,'黃　金',night,ox);
 }
}

// The western association on Montigny has a three-storey stone base,
// five brick floors and two tiers of blue tiles, not the Museum Road club.
function wings(h,q,y,W,D,Z,pitch){
 const m=frame(h,q);
 for(const j of [-1,0,1,2]){
  const a=j*pi/2,mid=Z+(j===0?D:j===2?-D:0)/2;
  const f=frame(h,q,Math.sin(a)*W/2,mid,a);
  const size=j===0||j===2?W:D;
  const n=Math.ceil(size/.326);
  const end=i=>[i*(size/2+pitch),y+.791*Math.abs(i)**8,pitch];
  for(let k=0;k<n;k++){
   const u=k*2/n-1,U=(k+1)*2/n-1;
   const top=v=>f.p(v*size/2,y+1.182,0);
   const e=v=>f.p(...end(v));
   h.quad(top(u),top(U),e(U),e(u),blue);
   h.rod(top(u),e(u),.068,k%3?0x184269:0x315470,'paint',5);
   h.rod(e(u),e(U),.113,blue,'paint',7);
   if(k%4===0){
    const x=u*size/2;
    for(let i=0;i<3;i++)f.box(x,y-1.093+i*.327,.237+i*.348,.333+i*.226,.189,.576+i*.424,i===0?red:i===1?jade:gold);
    f.rod(x,y-1.42,.016,x,y-.217,pitch-.206,.167,jade);
   }
  }
  frieze(f,size,y-1.329,marble,.248,.613);
 }
 m.box(0,y-.273,Z,W+.961,.438,D+.961,blue);
}
function youth(h,q,night){
 const {w,d}=q,m=frame(h,q);
 const bands=[[0,13.384,3,w,d,0,granite],[13.384,32.391,5,w,d,0,0x8c4535],[32.391,40.164,2,w-6.1,d-2.681,-.286,0x914b35]];
 for(const [y,Y,rows,W,D,z,c]of bands){
  m.box(0,(y+Y)/2,z,W,Y-y,D,c,y?'brick':'paint');
  for(const j of [0,1,2,-1]){
   const a=j*pi/2,f=frame(h,q,W*.5*Math.sin(a),z+D*.5*Math.cos(a),a);
   const size=j%2?D:W,n=j%2?10:y>30?7:9;
   const dy=(Y-y)/rows,dx=(size-2.971)/n;
   for(let k=0;k<rows;k++){
    for(let i=0;i<n;i++){
     const x=(i-(n-1)*.5)*dx,t=y+(k+.52)*dy;
     if(!j&&!y&&Math.abs(x)<6.063&&k<2)continue;
     const H=y?dy*.586:dy*.647;
     f.pane(x,t,.099,dx*.536,H,'steel',lit(i,k+j,night));
     f.box(x,t-H/2-.071,.146,dx*.619,.148,.309,y?buff:marble);
     if(!j&&y===13.384){
      f.box(x-dx*.5,t,.081,.397,dy,.174,0x693c32,'brick');
      f.box(x,t-1.639,.115,dx*.577,.749,.171,0x734231);
      f.box(x,t-1.64,.208,.391,.391,.042,brass,'paint');
     }
    }
    if(!y)for(let u=0;u<6;u++)frieze(f,size,y+(k+u/6)*dy,grey,.042,.091);
   }
   frieze(f,size,Y-.163,marble,.347,.512);
   for(const s of signs)f.box(s*(size/2-.538),(y+Y)/2,.192,1.083,Y-y,.442,y?brick:marble);
  }
 }
 const f=front(h,q);
 for(const i of [-1,0,1]){
  const x=i*4.09;
  f.pane(x,2.121,.154,3.497,4.196,'door',night);
  f.pane(x,7.157,.126,3.373,4.872,'steel',night);
  for(const s of signs)f.box(x+s*1.932,4.688,.398,.497,9.432,.711,marble);
  for(let k=-3;k<=3;k++)for(const s of signs)f.rod(x+k*.431,6.899,.213,x+k*.431+.217*s,7.319,.217,.027,brass);
 }
 for(const y of [4.54,9.67])f.box(0,y,.715,13.916,.392,1.644,marble);
 banner(f,0,10.689,.473,12.518,1.509,'會 年 青 教 督 基 海 上',night,jade);
 for(const s of signs){
  f.rod(6.45*s,3.381,.35,6.45*s,3.381,1.173,.058,ink);
  f.ball(6.45*s,2.965,1.151,.38,cream,night?'glow':'paint');
 }
 wings(h,q,31.156,w,d,0,2.229);
 wings(h,q,38.985,w-6.1,d-2.681,-.286,2.583);
 m.box(0,40.124,-.286,w-5.647,.247,d-2.17,blue);
}
// Ecole Franco-Chinoise after the second wing was added in 1923. A low
// iron fence, classroom windows and the central gate face Rue de Ningpo.
function school(h,q,night){
 const w=q.w/2,d=q.d/2,m=frame(h,q),H=q.h,yard=24.15-d;
 const b=m.box;
 b(0,.018,.026,w*2,.039,2*d,0xad9575);
 b(0,H/2,-d+6.932,q.w,H,13.864,0x99543b,'brick');
 const wall=(f,width,n,focus=false)=>{
  const dx=width/n;frieze(f,width,.387,granite,.799,.301);
  for(const Y of [5.34,10.381,14.879,15.173])frieze(f,width+.217,Y,marble,Y>14?.256:.133,Y>14?.567:.334);
  for(let i=0;i<n;i++){
   const x=(i+.5)*dx-width/2;
   const tall=focus&&i===1;
   archLight(h,f,x,2.706,.13,dx*.653,4.229,night,buff);
   for(let j=1;j<3;j++){
    const y=2.63+j*4.946;
    f.pane(x,y,.112,dx*.471,3.137,'french',lit(i,j,night));
    for(const s of signs)f.box(x+s*dx*.297,y,.174,dx*.106,3.16,.135,0x34453f,'wood');
    f.box(x,y-1.679,.138,dx*.782,.188,.278,white);
   }
   f.box(x-dx/2+.04,7.483,.164,.361,14.875,.372,marble);
   if(tall)arch(h,f,x,13.322,.513,1.456,1.112,.294,marble);
  }
 };
 for(const s of signs){
  const x=(w-7.035)*s;
  b(x,H/2,-d+19.007,14.07,H,10.286,brick,'brick');
  wall(frame(h,q,x,yard),14.07,3,true);
  wall(frame(h,q,s*w,-d+12.075,s*pi/2),24.15,5);
  wall(frame(h,q,s*(w-14.07),-d+19.007,-s*pi/2),10.286,2);
  wall(frame(h,q,s*((w-14.07+7.415)/2),-d+13.864),w-14.07-7.415,5);
  wall(frame(h,q,s*7.415,-d+19.007,s*pi/2),10.286,2);
 }
 b(0,H*.5,-d+19.007,14.83,H,10.286,brick,'brick');
 wall(frame(h,q,0,yard),14.83,3,true);
 wall(frame(h,q,0,-d,pi),q.w,19);
 cap(m,0,15.683,yard+.228,13.579,1.388,buff);
 m.title(0,15.658,yard+.485,12.913,.901,'ÉCOLE  FRANCO-CHINOISE',ink);
 // An open gate on the axis and a low perimeter wall on the sides.
 const fence=(f,L)=>{
  f.box(0,.545,-.179,L,1.091,.356,buff);
  f.box(0,1.988,-.169,L,.077,.136,ink);
  for(let i=0;i<L/.385;i++)f.box(i*.385-L/2,1.508,-.185,.031,1.014,.038,ink);
  for(let i=0;i<=L/4.262;i++){
   const x=i*4.262-L/2;
   f.box(x,1.04,-.209,.41,2.08,.422,brick,'brick');
   f.box(x,2.116,-.189,.523,.171,.556,white);
  }
 };
 for(const s of signs){
  fence(frame(h,q,(w+3.578)*.5*s,d),w-3.578);
  fence(frame(h,q,w*s,(yard+d)*.5,s*pi/2),d-yard);
  b(4.069*s,1.732,d-.274,.968,3.49,.888,brick,'brick');
  b(4.069*s,3.562,d-.28,1.151,.259,1.133,white);
  for(let k=0;k<4;k++)m.title(4.069*s,2.972-k*.603,d+.199,.557,.56,'中法學堂'[k],gold);
  for(const k of signs){
   b(s*18.362,.046,k*7.161+11.899,20.419,.025,.11,cream);
   b(s*18.362+10.204*k,.047,11.899,.109,.025,14.306,cream);
  }
  // Chalk circles in the exercise yard.
  const p=i=>m.p(s*18.362+Math.cos(i*pi/15)*2.178,.064,11.899+Math.sin(i*pi/15)*2.178);
  for(let k=0;k<30;k++)h.rod(p(k),p(k+1),.037,cream);
 }
}

function market(h,q,night){
 const m=frame(h,q),walls=polygon(h,q,0xcdbda6);
 for(const [i,{f,w}]of walls.entries()){
  const b=f.box,n=i%2===0?1:i===3||i===7?9:5;
  for(const y of [.424,4.626,5.254,9.305,10.334])frieze(f,w,y,y===.424?granite:white,y===.424?.88:.286,.374);
  for(let j=0;j<n;j++){
   const x=w*((j+.5)/n-.5);
   if(j===(n-1)/2&&n>1){
    f.pane(x,2.212,.28,4.096,4.44,'door',night);
    banner(f,x,5.053,.487,6.795,1.492,'場 菜 橋 仙 八',night,jade);
    b(x,4.115,.756,6.417,.213,1.642,jade);
    f.title(x,9.764,.268,7.161,.454,'MARCHÉ  DE  MONTIGNY',ink);
   }else{
    f.pane(x,2.357,.061,w/n*.754,3.023,'factory',night&&i%2===0);
    b(x,.977,.31,w/n*.835,.171,.63,marble);
   }
   archLight(h,f,x,7.101,.17,w/n*.69,2.936,lit(i,j,night),marble);
   for(const s of signs)b(x+s*w/n*.479,4.928,.14,.384,9.86,.385,granite);
  }
 }
 m.box(0,q.h+.706,0,9.624,1.462,q.d-10.42,buff);
 m.box(0,q.h+1.621,0,9.744,.46,q.d-10.4,slate);
 for(const s of signs){
  const f=frame(h,q,s*4.812,0,s*pi/2);
  for(let j=-5;j<=5;j++)f.pane(j*3.833,11.386,.086,3.339,1.172,'factory',false);
 }
}
function older(h,q,night){
 const f=front(h,q),b=f.box,H=q.h,d=q.w/q.n;
 const empire=q.key==='empire',hall=q.key==='grandOpera'||q.key==='central';
 const tint=empire?0xdfb780:hall?brick:q.key==='exchange'?0x845035:q.key==='charity'?0xa9a395:0xc3b293;
 surface(h,q,night,tint,empire?'paint':'brick');
 for(let i=0;i<q.n;i++){
  const x=d*(i+.5)-q.w/2;
  const door=Math.abs(x)<d*.55;
  f.pane(x,2.09,.142,d*.779,4.158,door?'door':'shop',night);
  b(x-d*.473,H/2,.129,.329,H,.347,buff);
  if(hall&&!door)h.poster(...f.p(x,2.41,.233),2.381,3.477,q.angle,i%6);
  for(let j=1;j<q.f;j++){
   const y=5.673+(H-6.316)/(q.f-1)*(j-.48);
   if(j===q.f-1)archLight(h,f,x,y,.082,d*.593,empire?5.071:3.012,lit(i,j,night));
   else f.pane(x,y,.061,d*.536,2.287,'steel',lit(i,j,night));
   b(x,y-1.447,.118,d*.688,.181,.283,white);
  }
 }
 frieze(f,q.w,4.928,marble,.442,.834);
 frieze(f,q.w,H-.37,marble,.583,1.161);
 canopy(f,hall?19.113:11.187,4.084,1.827,night);
 const words={exchange:'司 公 話 電 海 上',grandOpera:'場 劇 班 京 大',empire:'院 戲 大 亞 派 恩',
  central:'院 戲 大 央 中',charity:'堂 善 濟 仁',orient:'店 飯 方 東',farEast:'店 飯 東 遠'};
 banner(f,0,5.187,.662,Math.min(q.w*.82,14.541),1.706,words[q.key],night,hall?ox:jade);
 if(empire){
  const m=frame(h,q);
  h.ball(...m.p(0,H,-1.67),11.55,6.768,11.55,0x4d716c,'metal',28);
  for(let i=0;i<20;i++){
   const p=j=>m.p(11.56*Math.cos(i*pi*.1)*Math.cos(j*pi/16),H+6.81*Math.sin(j*pi/16),11.56*Math.sin(i*pi*.1)*Math.cos(j*pi/16)-1.67);
   for(let j=0;j<8;j++)h.rod(p(j),p(j+1),.086,brass,'metal',5);
  }
  for(const s of signs){
   cap(f,s*12.807,10.66,.235,3.83,9.734,brick);
   archLight(h,f,s*12.807,11.03,.63,2.36,4.14,night);
  }
  f.title(0,H-.751,.713,16.687,1.633,'EMPIRE  THEATRE',ink,marble);
 }
}
// One texture for the whole avenue. These are types of trades, not
// purported addresses of particular owners.
export const trades=['茶 莊','棉 布 號','果 品','南 北 貨','銀 樓','西 服 店','筆 墨','餅 家','綢 緞','皮 鞋','煙 紙 店','京 貨',
 '照 相 館','香 燭','錢 莊','參 茸','書 局','雜 貨','眼 鏡','中 西 藥 房','樂 器','五 金','鐘 錶','米 行'];
const walls=[0xa99d87,0xc39777,0xb47e56,0xb49779,0x928d81,0x8a6455,0xc2aa8b];
function rowHouse(h,q,night){
 const {w,d,h:H,n,f:count,seed,arcade,lane}=q,dx=w/n,g=frame(h,q),f=front(h,q);
 const step=(H-(arcade?5.041:3.815))/(count-1);
 const paint=walls[seed%walls.length],base=arcade?soffit:3.74,r=arcade?arcadeDepth:0;
 const wall=arcade?0xcbb997:paint,awning=seed%2?jade:ox;
 if(arcade){
  g.box(0,soffit/2-.031,-r/2,w,soffit+.062,d-r,grey);
  g.box(0,(soffit+H)/2,0,w,H-soffit,d,wall);
  f.box(0,soffit+.103,-r/2,w,.206,r,marble);
  f.box(0,.016,-r/2,w+.454,.031,r+.121,0xa49e91);
  for(let k=0;k<=n;k++){
   const x=k*dx-w/2;
   f.box(x,soffit*.5,-.33,.501,soffit,.618,buff);
   f.box(x,.316,-.33,.618,.661,.721,granite);
   f.box(x,4.334,-.33,.752,.531,.767,white);
   f.box(x,4.463,-1.761,.331,.308,3.36,white);
  }
  for(let j=0;j<n;j++){
   const x=(j+.5)*dx-w/2;
   arch(h,f,x,3.764,-.029,dx/2-.225,.782,.164,marble,9);
   f.box(x,4.467,-1.914,.789,.109,.319,cream,night?'glow':'paint');
  }
 }else g.box(0,H/2-.046,0,w,H+.092,d,paint,'brick');
 if(lane){
  for(const s of signs)h.quad(g.p(-w/2,H,d/2*s),g.p(w/2,H,d/2*s),g.p(w/2,H+1.66,0),g.p(-w/2,H+1.66,0),seed%2?slate:brick);
  for(const x of [-w/2,w/2])h.quad(g.p(x,H,-d/2),g.p(x,H,d/2),g.p(x,H+1.66,0),g.p(x,H+1.66,0),paint);
 }else{
  g.box(0,H-.075,0,w+.16,.173,d+.243,slate);
  frieze(f,w,H-.191,marble,.291,.612);frieze(f,w,base+.199,buff,.256,.56);
  if(arcade||seed%3===2)frieze(f,w,H-.477,marble,.086,.453);
 }
 for(const s of [-1,1,2]){
  const u=s===2?w:d,S=s===2?n:Math.max(2,Math.round(d/5.31));
  const side=s===2?frame(h,q,0,-d/2,pi):frame(h,q,s*w/2,0,s*pi/2);
  for(let j=0;j<count;j++)for(let l=0;l<S;l++){
   if(arcade&&s!==2&&j===0&&l===(s===1?0:S-1))continue;
   side.pane((l+.5)*u/S-u/2,j?(base+(j-.5)*step):1.953,.031,Math.min(2.19,u/S*.52),1.971,
    lane?'wood':'steel',lit(l+seed,j+s,night));
  }
 }
 for(let k=0;k<n;k++){
  const x=dx*(k+.5)-w/2;
  if(!lane){
   const y=base-.542;
   f.pane(x,1.541,-r+.069,dx*.887,3.044,(k+seed)%3?'shop':'door',night);
   f.box(x,y,-r+.148,dx*.961,.827,.172,awning);
   h.shingle?.(...f.p(x,y,-r+.253),dx*.901,.747,q.angle,(seed+k*5)%trades.length);
   if(!arcade&&seed%3===0){
    f.box(x,2.703,.52,dx*.953,.165,1.286,awning);
    f.box(x,2.548,1.096,dx*.963,.239,.113,cream);
   }
  }else f.pane(x,1.621,.069,dx*.462,3.342,k%2?'door':'wood',night);
  for(let j=1;j<count;j++){
   const y=base+step*(j-.427),style=seed%3===1?'french':j===count-1&&seed%2?'arched':'sash';
   f.pane(x,y,.082,dx*.612,step*.609,style,lit(seed+k,j,night));
   f.box(x,y-.35*step,.133,dx*.747,.121,.261,marble);
   if(j===1&&!lane&&seed%4===1){
    f.box(x,y-1.241,.426,dx*.811,.187,.832,granite);
    f.box(x,y-.568,.819,dx*.806,.071,.089,ink);
    for(let t=-2;t<=2;t++)f.box(x+t*.176*dx,y-.95,.818,.041,.698,.042,ink);
   }
  }
 }
}
export function drawBays(h,lots,night){
 for(const q of lots){
  if(q.key==='nanking'||q.key==='golden')playhouse(h,q,night);
  else if(q.key==='baxMarket')market(h,q,night);
  else if(q.key==='baxYM')youth(h,q,night);
  else if(q.key==='ecole')school(h,q,night);
  else if(q.name)older(h,q,night);
  else rowHouse(h,q,night);
 }
}
// Sector-batched shopfronts. Keep the high landmarks independent from the
// shorter streets and avoid creating objects again after a round trip.
export function baxianStreet(build,material,plan,night){
 return streetSectors(build,material,plan,night,drawBays,q=>!!q.name,'八仙桥');
}
export function streetSectors(build,material,plan,night,draw,landmark,title){
 const groups=new Map();
 for(const q of plan.lots){
  const main=landmark(q);
  // A façade with a live interior view must be hidden independently.
  const id=q.outsideShell||(main?'town':Math.floor((q.x+2445)/236)+'/'+Math.floor((q.z+810)/231));
  if(!groups.has(id))groups.set(id,{lots:[],x:0,z:0,range:main?1282:512});
  const g=groups.get(id);
  g.x+=q.x;g.z+=q.z;g.lots.push(q);
 }
 for(const g of groups.values()){g.x/=g.lots.length;g.z/=g.lots.length;}
 return (x,z)=>{
  for(const g of groups.values()){
   // Switch each complete row in one decision. The cheaper distant
   // silhouette must never overlap the recessed shopfronts at street level.
   const r2=(x-g.x)**2+(z-g.z)**2;
   const near=r2<(g.range+(g.group?.visible?38:0))**2;
   const distant=!near&&r2<(night?1370:1980)**2;
   if(distant&&!g.distant){
    g.distant=build(material,h=>{
     for(const q of g.lots){
      const color=q.house||q.row?brick:q.name||q.weihai&&!q.fill?q.key==='baxYM'?brick:granite:q.arcade?0xcbb997:walls[q.seed%walls.length];
      h.box(q.x,q.h/2-.076,q.z,q.w,q.h,q.d,color,'paint',q.angle);
     }
    });
    g.distant.name=title+' · 远景街廓';
    g.distant.traverse(o=>{o.castShadow=false;});
   }
   if(g.distant)g.distant.visible=distant;
   if(near&&!g.group){
    g.group=build(material,h=>draw(h,g.lots,night));
    g.group.name=g.lots[0].outsideShell||title+(g.range>550?' · 沿街地标':' · 街铺与里弄');
   }
   if(g.group)g.group.visible=near;
  }
 };
}
