// Street-level reconstruction. Raised eaves, galleries and the pre-1959
// belfry are drawn from the exterior and court views, not the rebuilt tower.
// https://www.shcn.gov.cn/col5820/20250725/1294947.html
// https://www.thepaper.cn/newsDetail_forward_14640500
// https://m.thepaper.cn/newsDetail_forward_11532516
import * as T from 'three';
import {frame} from './foochow-street.js';
import {dialTime} from './huxi-plan.js';
import {campus,bridgeAt,crossLength,bridgeHeight,gardens,trackRadius,trackStraight} from './jessfield-plan.js';
import {benches,parkFurniture} from './jessfield-park.js';
const pi=Math.PI,S=[-1,1],ink=0x22252b,tile=0x53555a,gray=0x978f85,rose=0xab503d,brick=0x93503e,
 stone=0xc1b5a2,porcelain=0xe8d8bb,walnut=0x6f3822,strip=0xcc8354,green=0x305445,gold=0xba8b3b;
const face=(h,q,j=0)=>frame(h,q,Math.sin(j*pi*.5)*q.w/2,Math.cos(j*pi*.5)*q.d/2,j*pi*.5);
// Four trapezoids narrowed in courses, with a curved sweep at the
// corners. Each eave and ridge bends in the horizontal plane as well.
function roof(h,f,w,d,y,H,sweep=.85,detailed=false){
 const a=w/2,b=d/2,m=Math.min(a,b),r=Math.max(a-m,.023),v=Math.max(b-m,.023);
 const corner=(s,k,t)=>f.p(s*(a-(a-r)*t),y+H*(t*.61+t*t*.39)+sweep*(1-t)**6,k*(b-(b-v)*t));
 for(const s of S){
  for(const k of S){
   for(let i=1;i<=5;i++)h.rod(corner(s,k,(i-1)/5),corner(s,k,i/5),.115,ink,'paint',6);
   if(detailed)h.rod(corner(s,k,0),f.p(s*(a+.096),y+sweep+.393,k*(b+.102)),.085,tile,'paint',6,.038);
  }
  for(const side of [0,1]){
   const L=side?b:a,curved=(j,t)=>{
    const base=side?v:r;
    const x=(2*j-1)*(L-(L-base)*t);
    const z=s*((side?a:b)-(m-.023)*t);
    const Y=y+H*(t*.61+t*t*.39)+sweep*(Math.abs(2*j-1)**6)*(1-t)**6;
    return side?f.p(z,Y,x):f.p(x,Y,z);
   };
   const N=detailed?Math.ceil(L*1.5):8,rows=detailed?5:3;
   for(let i=0;i<N;i++){
    const j=i/N,J=(i+1)/N;
    for(let k=0;k<rows;k++){
     const l=k/rows,U=(k+1)/rows;
     h.quad(curved(j,l),curved(J,l),curved(J,U),curved(j,U),i%4?tile:0x4e5156);
    }
    h.rod(curved(j,0),curved(J,0),.094,ink,'paint',6);
    if(detailed&&i%2===0)h.rod(curved(j,0),curved(j,.22),.043,0x676767,'paint',5);
   }
  }
 }
 f.box(0,y+H,0,r*2+.19,.212,v*2+.19,ink);
 f.box(0,y-.074,0,w-1.12,.186,d-1.12,walnut);
}
// Open arch spandrels: the inner jambs, the curved soffit and the red
// voussoirs have depth so it is possible to see daylight through the court.
function arch(h,f,x,z,w,Y,H,rise,trim=rose,outer=gray,skin=.546){
 const r=w/2-.214,cy=Y+H-.421-rise;
 const pt=(j,rr,k,y)=>f.p(x+Math.cos(pi*j/12)*(r+rr),y??cy+Math.sin(pi*j/12)*(rise+rr),z+k);
 const b=f.box;
 b(x-r-.214,Y+H*.5,z-skin*.5,.428,H+.015,skin,outer,'brick');
 b(x-r-.214,cy-.055,z-skin*.5,.578,.193,skin+.156,stone);
 b(x-r-.214,Y+.283,z-skin*.5,.54,.566,skin+.119,stone);
 for(let j=0;j<12;j++){
  h.quad(pt(j,0,0),pt(j,0,-skin),pt(j+1,0,-skin),pt(j+1,0,0),walnut);
  h.quad(pt(j,0,.006),pt(j+1,0,.006),pt(j+1,.208,.006),pt(j,.208,.006),j%3?trim:brick);
  h.quad(pt(j,.208,0),pt(j+1,.208,0),pt(j+1,.208,0,Y+H),pt(j,.208,0,Y+H),outer);
 }
}
function rail(f,x,y,z,w,c=walnut){
 for(const h of [.144,1.024])f.box(x,y+h,z,w,.112,.126,c);
 const n=Math.ceil(w/.22);
 for(let j=0;j<n;j++)f.box(x+((j+.5)/n-.5)*w,y+.568,z,.045,.869,.054,c);
 for(const k of S)f.rod(x+k*w*.48,y+.189,z,x-k*w*.48,y+.966,z,.033,c);
}
function gallery(h,f,width,N,Y,E,upper=false,cream=false){
 const L=width/N;
 for(let i=0;i<N;i++){
  const x=L*(i+.5)-width*.5;
  arch(h,f,x,.084,L,Y,E,upper?.786:1.488,cream?stone:rose,cream?porcelain:gray);
  if(upper)rail(f,x,Y,.11,L-.428,cream?stone:brick);
 }
 f.box(width/2-.008,Y+E/2,-.213,.432,E,.557,cream?porcelain:gray,'brick');
 f.box(0,Y+E-.115,-.092,width+.492,.226,.686,cream?stone:brick);
}
function wing(h,q,u,v,w,d,E,floors,night,opts={}){
 const f=frame(h,q,u,v),b=f.box,name=q.key,F=E/floors,science=name==='science',
  tint=opts.tint??(name==='yen'?0xd9b079:name==='low'?0x994c35:0x827e78),detail=q.name&&name!=='house';
 const g=opts.gallery||0;
 for(let k=0;k<floors;k++){
  b(0,F*(k+.5)-.043,-g/2,w,F+.093,d-g,tint,'brick');
  b(0,F*k-.042,0,w+.287,.234,d+.249,stone);
  b(0,F*(k+1)-.341,-g/2,w+.214,.209,d-g+.19,brick);
 }
 for(let j=0;j<4;j++){
  if(opts.skip?.includes(j))continue;
  const a=j*pi*.5,span=j%2?d-g:w;
  const face=frame(h,q,u+Math.sin(a)*w/2,v-g/2+Math.cos(a)*(d-g)/2,a);
  const n=opts.n&&!j?opts.n:Math.max(2,Math.round(span/(detail?3.52:4.33))),L=span/n;
  for(let k=0;k<floors;k++){
   for(let i=0;i<n;i++){
    const x=L*(i+.5)-span/2,door=!k&&!j&&i===Math.floor(n/2),lit=night&&((i+7*k+3*j+Math.abs(Math.round(q.x)))%11<3);
    const paneH=door?3.06:F*(science?.572:.535),y=door?1.501:F*(k+.523),W=L*(door?.687:science?.718:.536);
    face.pane(x,y,.039,W,paneH,door?'door':science?'arched':opts.window||'sash',lit);
    face.box(x,y+paneH*.5+.083,.067,W+.25,.157,.186,brick);
    face.box(x,y-paneH*.5-.061,.082,W+.298,.129,.273,stone);
    if(detail&&!(j===0&&g))face.box(x-.486*L,F*(k+.49),.067,.231,F-.223,.194,name==='yen'?stone:brick);
   }
  }
  if(!j&&g){
   const deck=frame(h,q,u,v+d/2);
   for(let k=0;k<floors;k++){
    if(k&&science)break;
    gallery(h,deck,span,n,k*F,F,k>0,name==='yen');
    deck.box(0,(k+1)*F-.087,-g/2,span+.23,.151,g+.512,stone);
   }
  }
 }
 roof(h,f,w+1.683,d+1.83,E,hip(q,E),detail?.843:.395,detail);
 if(detail)for(const i of S){
  b(i*w*.367,E+.221,.36,1.032,3.61,1.186,brick,'brick');
  b(i*w*.367,E+2.013,.36,1.236,.254,1.38,stone);
 }
}
const hip=(q,E)=>Math.max(1.6,Math.min(3.25,q.h-E));
function clockHall(h,q,night){
 const {w,d}=q,f=frame(h,q),E=9.59,y=4.798,depth=12.524,span=11.81,open=5.49;
 for(const s of S){
  const outer=frame(h,q,0,s*d/2,s>0?0:pi);
  const inner=frame(h,q,0,s*(d/2-depth),s>0?pi:0);
  for(const k of S){
   const W=(w-open)/2,x=k*(W+open)/2;
   outer.box(x,4.71,-depth*.5,W,9.534,depth-4.558,gray,'brick');
   for(const g of [outer,inner]){
    for(let i=0;i<6;i++)for(let m=0;m<2;m++){
     const X=x+W*((i+.5)/6-.5);
     g.pane(X,m*y+2.275,-2.203,1.998,2.824,i===2?'door':'sash',night&&(i+2*m+k*s)%4===1);
    }
   }
  }
  outer.box(0,7.041,-depth*.5,open+.08,5.014,depth-4.572,gray,'brick');
  outer.box(0,4.691,-depth/2,w+.136,.222,depth+.57,stone);
  outer.box(0,E-.312,-depth/2,w+.38,.485,depth+.62,brick);
  for(const g of [inner,outer]){
   const a=g===inner?w-2*span:w;
   const gap=7.251;
   for(const k of S){
    const L=(a-gap)*.5;
    const at=(x,Y,z)=>g.p(x+k*(L+gap)/2,Y,z);
    const box=(x,Y,z,...args)=>g.box(x+k*(L+gap)/2,Y,z,...args);
    const rod=(x,Y,z,X,Z,U,...args)=>g.rod(x+k*(L+gap)/2,Y,z,X+k*(L+gap)/2,Z,U,...args);
    const piece={box,p:at,rod};
    for(const upper of [false,true])gallery(h,piece,L,g===inner?3:6,upper?y:0,y,upper);
   }
   arch(h,g,0,.331,gap,0,y,2.482,brick,stone,.821);
   for(const k of S){
    g.box(k*gap/2,4.614,.027,.712,9.401,.835,stone);
    for(const Y of [.452,4.64,9.04])g.box(k*gap/2,Y,.131,.943,.45,1.054,porcelain);
   }
   g.box(0,7.046,-.032,6.89,4.616,.493,stone);
   g.pane(0,7.046,.253,3.596,3.382,'arched',night);
   g.face(0,4.932,.482,4.52,.631,'堂 施 懷',gold,walnut);
   g.box(0,9.314,.269,8.073,.372,1.117,porcelain);
   if(g===inner){
    g.box(0,10.08,-.04,7.991,1.36,.555,stone);
    for(const i of [-1,0,1]){
     const x=i*2.633;
     h.rod(g.p(x,10.047,.237),g.p(x,10.047,.315),.539,i===0?gold:rose,'paint',24);
     for(let j=0;j<6;j++)g.rod(x,10.047,.332,x+.461*Math.cos(pi/3*j),10.047+.461*Math.sin(pi/3*j),.332,.055,porcelain);
    }
    roof(h,frame(h,q,0,s*(d/2-depth)),9.758,5.87,10.7,1.76,.645);
   }
  }
  roof(h,frame(h,q,0,s*(d-depth)/2),w+1.96,depth+1.89,E,3.35,.872,true);
  const x=(w-span)*.5*s,Z=d-2*depth;
  f.box(x+s*.945,4.687,0,span-2.073,9.52,Z+.128,gray,'brick');
  f.box(x,4.628,0,span+.286,.24,Z+.13,stone);
  const inwards=frame(h,q,(w/2-span)*s,0,-s*pi/2),outwards=frame(h,q,s*w/2,0,s*pi/2);
  for(let k=0;k<2;k++){
   gallery(h,inwards,Z,11,k*y,y,k===1);
   for(let j=0;j<11;j++){
    const u=Z*((j+.5)/11-.5),lit=night&&(j+k)%4===1;
    inwards.pane(u,k*y+2.36,-1.923,1.917,2.71,j===5?'door':'sash',lit);
    outwards.pane(u,k*y+2.28,.022,1.97,2.882,'sash',lit);
    outwards.box(u,k*y+.796,.092,2.236,.201,.344,stone);
    outwards.box(u,k*y+3.84,.056,2.337,.233,.187,brick);
   }
   outwards.box(0,k*y+4.512,.067,Z,.356,.188,brick);
  }
  roof(h,frame(h,q,x,0),span+1.612,Z+9.06,E,2.992,.866,true);
 }
 const tower=frame(h,q,0,d/2-4.318),b=tower.box;
 b(0,11.929,0,7.473,5.618,7.37,stone,'brick');
 const hands=[];
 for(let j=0;j<4;j++){
  const a=pi/2*j,m=frame(h,q,3.791*Math.sin(a),d/2-4.318+3.791*Math.cos(a),a);
  for(const i of S)m.box(i*3.407,12.19,0,.363,5.295,.55,gray);
  for(const i of [-1,0,1])m.pane(i*1.816,10.632,.077,1.166,1.623,'arched',false);
  for(const [r,z,c] of [[1.486,.1,gray],[1.333,.201,ink],[1.206,.303,night?0xffebaf:porcelain]]){
   h.rod(m.p(0,13.074,z),m.p(0,13.074,z+.108),r,c,night&&r===1.206?'glow':'paint',36);
  }
  for(let k=0;k<12;k++){
   const t=k*pi/6;
   m.rod(.95*Math.sin(t),13.074+.95*Math.cos(t),.424,1.122*Math.sin(t),13.074+1.122*Math.cos(t),.424,.043,ink);
  }
  if(h.root){
   const group=new T.Group();group.position.set(...m.p(0,13.074,.461));group.rotation.y=q.angle+a;h.root.add(group);
   for(let k=0;k<2;k++){
    const L=k?1.002:.681;
    const hand=new T.Mesh(new T.BoxGeometry(k?.064:.087,L+.147,.032).translate(0,(L-.147)/2,.024*k),new T.MeshBasicMaterial({color:ink}));
    hand.name=k?'分针':'时针';group.add(hand);hands.push(hand);
   }
  }
 }
 roof(h,tower,9.507,9.42,14.892,2.935,1.28,true);
 b(0,17.078,0,4.95,1.926,4.97,gray,'brick');
 roof(h,tower,6.631,6.792,17.858,2.624,1.148,true);
 tower.rod(0,20.22,0,0,21.918,0,.058,ink);
 tower.ball(0,20.798,0,.198,gold);
 const update=t=>{const m=dialTime(t,night);for(const [i,tick]of hands.entries())tick.rotation.z=-pi*2*m/(i%2?60:720);};
 h.root.userData.campusTime=update;update(0);
}
const panels={
 science:'室 致 格',yen:'堂 顏 思',low:'館 書 圖 氏 羅',newScience:'館 學 科 新',athens:'室 育 體 念 紀 德 斐 顧',
 mann:'堂 孟 思',burk:'堂 門 西',unionHall:'室 誼 交',president:'處 公 辦 學 大',nursery:'堂 人 樹',clinic:'所 務 醫'
};
function campusHouse(h,q,night){
 const {w,d,h:H,key}=q,f=frame(h,q),b=f.box;
 if(key==='yen'){
  const depth=12.22,half=10.219;
  wing(h,q,0,(d-depth)/2,w,depth,H-2.8,2,night,{gallery:2.872,n:10});
  for(const s of S){
   wing(h,q,(w-half)*s/2,-depth/2,half,d-depth,H-2.783,2,night,{skip:[0]});
   b(s*(w/2-half*.5),9.958,d/2-.017,half,.589,.57,porcelain);
   for(let i=-6;i<=6;i++)b(s*(w/2-half*.5)+i*.751,10.523,d/2-.053,.216,.81,.253,stone);
   b(s*(w/2-half*.5),10.976,d/2-.02,half,.13,.335,stone);
  }
 }else if(key==='burk'){
  const D=10.6,W=11.35;
  for(const s of S)wing(h,q,0,s*(d-D)/2,w,D,H-2.66,2,night,{tint:0xa47b64});
  wing(h,q,(w-W)/2,0,W,d-2*D,H-2.66,2,night,{skip:[0,2]});
 }else if(key==='chapel'){
  wing(h,q,0,0,w,d,8.628,1,night,{window:'arched',tint:0xa58266});
  const x=w/2-4;
  b(x,7.069,0,6.79,14.271,6.74,brick,'brick');
  roof(h,frame(h,q,x,0),8.413,8.24,14.19,3.174,.468);
  f.rod(x,17.232,0,x,19.714,0,.108,ink);f.rod(x-.688,18.924,0,x+.688,18.924,0,.101,ink);
 }else{
  const high=['newScience','science'].includes(key),isClub=key==='unionHall';
  const style={tint:key==='low'?0x9e5439:key==='house'||key==='clinic'?0xb49b7a:0x89817c,
   gallery:key==='science'?2.074:0,window:key==='low'?'arched':'sash'};
  if(key==='science'){
   const side={...q,w:d,d:w,angle:q.angle-pi/2,a:-q.b,b:q.a};
   wing(h,side,0,0,d,w,H-2.8,3,night,{...style,n:9,tint:gray});
   const facade=face(h,q,3);
   for(const s of S){
    facade.box(s*(d/2-.094),8.263,-1.08,.222,8.306,2.196,gray,'brick');
    facade.box(s*(d/2-.104),6.24,-.206,.369,12.452,.431,brick,'brick');
   }
   for(let i=0;i<9;i++)for(let j=1;j<3;j++){
    const x=((i+.5)/9-.5)*d;
    facade.box(x,(j+.5)*4.12,.031,d/9,4.116,.192,gray,'brick');
    facade.pane(x,(j+.501)*4.12,.151,3.14,3.175,'arched',night&&(i+j)%6===0);
    for(let k=0;k<12;k++){
     const pt=i=>facade.p(x+1.587*Math.cos(i*pi/12),4.12*(j+.614)+1.22*Math.sin(i*pi/12),.211);
     h.rod(pt(k),pt(k+1),.081,brick,'paint',5);
    }
    for(const a of S)facade.box(x+1.661*a,(j+.5)*4.12,.357,.106,3.578,.101,rose);
   }
  }else wing(h,q,0,0,w,d,H-2.8,high?3:2,night,style);
  if(isClub){
   const g=face(h,q,2);
   g.box(0,4.566,.751,9.87,9.223,1.62,gray,'brick');
   g.pane(0,2.623,1.593,4.73,5.39,'arched',night);
   for(const s of S)g.box(s*2.742,2.737,1.549,.55,5.479,.556,stone);
   for(let i=0;i<18;i++){
    const a=i*pi/18,c=(i+1)*pi/18;
    g.rod(2.726*Math.cos(a),2.72+2.683*Math.sin(a),1.646,2.726*Math.cos(c),2.72+2.683*Math.sin(c),1.646,.282,stone);
   }
   for(let i=-15;i<=15;i++)g.box(i*.36,8.616,1.596,.117,.126,2.474,walnut);
   roof(h,frame(h,q,0,-d/2),11.993,6.417,8.829,2.51,.735,true);
  }
  if(['newScience','president','mann','low'].includes(key)){
   const g=face(h,q,key==='low'?1:key==='mann'?3:0);
   g.pane(0,1.544,.338,2.86,3.241,'door',night);
   g.box(0,3.411,.884,5.05,.237,1.962,stone);
   for(const s of S)g.box(s*2.18,1.577,1.424,.279,3.581,.307,brick,'brick');
  }
 }
 if(panels[key]){
  const near=key==='unionHall',g=face(h,q,key==='low'||key==='burk'||key==='clinic'?1:near?2:key==='science'||key==='mann'?3:0);
  g.face(0,near?6.393:3.992,near?1.768:.466,key==='athens'?9.2:5.63,.813,panels[key],gold,green);
 }
}
function span(h,night){
 const at=(d,s,y=0)=>{const {x,z}=bridgeAt(d,s);return [x,bridgeHeight(d)+y,z];};
 const N=248;
 for(let i=0;i<N;i++){
  const d=crossLength*(i+.5)/N;
  h.box(...at(d,0,-.069),4.135,.146,crossLength/N+.002,i%3?0x976b49:0x8a6143,'wood',.75*pi);
 }
 for(let i=1;i<=34;i++){
  const a=crossLength*(i-1)/34,b=crossLength*i/34;
  for(const s of S){
   const x=1.916*s;
   h.rod(at(a,x,-.236),at(b,x,-.236),.225,walnut,'paint',6);
   h.rod(at(b,x,-.1),at(b,x,1.184),.099,walnut,'paint',6);
   for(const y of [.158,.998])h.rod(at(a,x,y),at(b,x,y),.069,walnut,'paint',6);
   for(const k of S)h.rod(at(a,x,.583+k*.402),at(b,x,.583-k*.402),.047,walnut,'paint',6);
   if(i%4===1&&i!==17){
    const [X,Y,Z]=at(b,x*.779,-.318);
    h.cyl(X,Y/2-.42,Z,.211,Y+.91,0x583e2d,'wood',8);
    h.rod(at(b,x*.779,-.281),at(b,-x*.779,-.286),.227,walnut,'paint',8);
   }
  }
 }
 for(const t of [1,crossLength-1])for(const s of S){
  h.rod(at(t,s*2,0),at(t,s*2,3.83),.079,ink);
  h.ball(...at(t,s*2,3.765),.183,.241,.183,night?0xffdb99:porcelain,night?'glow':'paint',10);
 }
}
function grounds(h,q){
 const f=frame(h,q),b=f.box;
 b(0,-.092,0,q.w,.108,q.d,0x456430);
 if(q.key==='athletic'){
  const r=trackRadius,straight=trackStraight;
  for(const s of S){
   const W=5.8;
   b(s*(r+W*.5),-.026,0,W,.052,straight,0x9c6952);
   for(let j=0;j<=5;j++)b((r+W*j/5)*s,.009,0,.077,.014,straight,porcelain);
   for(let i=0;i<36;i++){
    const P=(k,R,y)=>f.p(s*R*Math.cos(k*pi/36),y,s*(straight*.5+R*Math.sin(k*pi/36)));
    h.quad(P(i,r,.001),P(i,r+W,.001),P(i+1,r+W,.001),P(i+1,r,.001),0x9c6952);
    for(let j=0;j<=5;j++)h.rod(P(i,r+j*W/5,.011),P(i+1,r+j*W/5,.011),.044,porcelain,'paint',4);
   }
  }
 }
 if(q.key==='courts'){
  for(const x of [-7.77,7.77])for(const z of [-13.42,13.42]){
   for(const s of S){
    for(const w of [5.485,4.115])b(x+s*w,0,z,.071,.038,23.77,porcelain);
    for(const d of [6.4,11.885])b(x,0,s*d+z,10.97,.038,.08,porcelain);
    b(x+s*5.974,.534,z,.091,1.102,.103,green);
   }
   b(x,0,z,.047,.038,12.8,porcelain);b(x,.971,z,12.041,.06,.056,porcelain);
   for(let j=0;j<8;j++)b(x,.157+j*.102,z,12,.023,.032,ink);
   for(let j=-39;j<=39;j++)b(x+j*.149,.524,z,.022,.94,.028,ink);
  }
 }else{
  const W=q.key==='athletic'?57:59,D=q.key==='athletic'?108:92;
  b(0,0,0,W,.033,.122,porcelain);
  for(const s of S){
   b(s*W/2,0,0,.124,.023,D,porcelain);b(0,0,s*D/2,W,.023,.113,porcelain);
   for(const a of S)b(3.66*a,1.22,D*s/2,.121,2.44,.121,porcelain);
   b(0,2.44,D*s/2,7.43,.121,.121,porcelain);
  }
 }
}
function quadGarden(h,map){
 const q=map.byKey.get('scholar'),f=frame(h,q);
 // Retain the open sightline and central gravel axis in the early photo.
 // No post-war statue in either court.
 for(const s of S){
  for(const [X,Z,W,D] of gardens){
   const x=X*s;
   f.box(x,.009,Z,W,.109,D,0x3f5b31);
   for(const k of S){
    f.box(x+W*k*.5,.123,Z,.228,.283,D+.16,stone);
    f.box(x,.127,Z+k*D*.5,W,.291,.237,stone);
    for(let j=0;j<Math.ceil(W*1.4);j++){
     const u=x-W/2+.43+j*.66;
     h.ball(...f.p(u,.27,Z+k*(D/2-.539)),.571,.32+.096*Math.sin(j),.536,j%3?0x456439:0x395130);
    }
   }
   for(let j=0;j<11;j++){
    const u=x+Math.cos(j*2.399)*W*.316,v=Z+Math.sin(j*2.399)*D*.293;
    h.ball(...f.p(u,.26,v),.547,.442,.515,j%3?0x577334:0x384f32);
    for(let i=0;i<4;i++)f.ball(u+.226*Math.cos(i*1.65),.691+.055*Math.sin(i+u),v+.224*Math.sin(i*1.65),.059,(j+i)%3?0xbf4b31:0xe7c66f);
   }
  }
  for(let i=0;i<7;i++){
   const z=i*3.278-10;
   f.box(s*1.673,-.024,z,.112,.092,3.24,stone);
  }
 }
}
export function precinct(h,map,night){
 for(const q of map.lots){
  if(q.park)continue;
  if(q.key==='scholar')clockHall(h,q,night);
  else if(['athletic','courts','football'].includes(q.key))grounds(h,q);
  else campusHouse(h,q,night);
 }
 quadGarden(h,map);
 span(h,night);
 const gate=campus(63,181);
 const f=frame(h,{...gate,angle:.234,a:Math.cos(.234),b:-Math.sin(.234)});
 for(const k of S){
  f.box(k*5,1.956,0,1.031,4.223,1.031,gray,'brick');
  f.box(k*5,4.02,0,1.252,.255,1.26,stone);
  f.ball(k*5,4.424,0,.293,night?0xffe1a2:porcelain,night?'glow':'paint');
  for(let j=0;j<40;j++)f.box(k*(5.421+j*.217),1.063,0,.066,2.247,.077,ink);
  for(const y of [.32,1.959])f.box(k*9.782,y,0,8.77,.097,.112,ink);
 }
 f.face(0,3.695,0,9.741,.948,'學  大  翰  約  聖',porcelain,green);
 f.title(0,3.026,.01,7.663,.326,"ST. JOHN'S UNIVERSITY",porcelain,green);
 for(const [u,v]of [[-38,52],[-24,58],[12,72],[-8,49]]){
  const p=campus(u,v);benches(h,p.x,p.z,.243);
 }
}
export function jessfieldModel(build,surface,plots,night){
 let college,park;
 return (x,z,t,traffic)=>{
  const campusNear=(x+7895)**2+(z+267)**2<1105**2;
  const gardenNear=(x+7796)**2+(z-242)**2<908**2;
  if(campusNear&&!college){
   college=build(surface,h=>precinct(h,plots.jess,night));
   college.name='圣约翰大学 · 河西与河东';
  }
  if(college){
   college.visible=campusNear;
   if(campusNear)college.userData.campusTime(t);
  }
  if(gardenNear&&!park){
   park=build(surface,h=>parkFurniture(h,plots.jess,night));
   park.name='兆丰公园 · 露天音乐台与动物园';
  }
  if(park){
   park.visible=gardenNear;
   if(gardenNear)park.userData.ensemble?.(t,traffic,x,z);
  }
 };
}
