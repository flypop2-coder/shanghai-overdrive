// The 1931 river and coal yard views inform the gable spacing,
// dark machinery and painted brickwork. No photographic backdrops.
// https://www.hpcbristol.sjtu.edu.cn/visual/ep01-090
// https://www.hpcbristol.sjtu.edu.cn/visual/ep01-081
// https://www.hpcbristol.sjtu.edu.cn/visual/sw01-031
import {barge} from './creek-life.js';
import {frame} from './foochow-street.js';
import {coalHeight} from './pootung-plan.js';
const pi=Math.PI,S=[-1,1],slate=0x4c575b,iron=0x313c40,green=0x1e403a,ox=0x892f23,
 stone=0xc5b9a1,cream=0xf2e6cf,plaster=0xdbc9a9,wood=0x795234,pine=0x946845,
 brass=0xc99948,grey=0x747875,black=0x272b2e,rust=0x895442,glow=0xffdb91;
const brick=[0xab5c40,0x914e37,0xa07250,0xa24d32,0xba7152,0xcba887];
const names={custom:'房 庫 關 海 江',signal:'所 號 信',arnold:'行 洋 利 安',dock:'場 工 生 祥　廠 船 聯 英',
 newyard:'場 工 鎔 瑞　廠 船 聯 英',oliver:'行 洋 興 東',paper:'廠 東　廠 紙 造 章 天',
 tai:'頭 碼 同 泰 華 中',mitsubishi:'棧 東 浦 菱 三',iron:'廠 鐵',coal:'棧 煤 通 大',mitsui:'棧 堆 東 浦 井 三',
 nikka:'廠 紗 華 日',jardine:'廠 船 和 怡',bat:'司 公 煙 美 英',batNorth:'司 公 煙 美 英',mack:'棧 茂 隆',
 taikoo:'頭 碼 東 浦 古 太',lan:'棧 堆 渡 泥 爛 和 怡',hoong:'頭 碼 興 鴻',watung:'頭 碼 通 華 古 太'};
const latin={custom:'CUSTOMS DEPOT',paper:'SHANGHAI  PULP  AND  PAPER',dock:'ENGINE WORKS',
 mack:'MACKENZIE  &  CO.',taikoo:'CHINA NAVIGATION Co.',jardine:'JARDINE MATHESON',nikka:'NIKKA COTTON'};
function rooftops(h,q,g,E,N){
 const W=q.w/2,step=q.d/N;
 for(let i=0;i<N;i++){
  const mid=-q.d/2+(i+.5)*step,H=q.h,pt=(x,y,z)=>g.p(x,y,z+mid);
  for(const s of S){
   const z=step*.5*s,k=(N>1&&s<0);
   const a=pt(-W-.25,H,0),b=pt(W+.25,H,0);
   h.quad(a,b,pt(W+.25,E-.023,z),pt(-W-.25,E-.023,z),k?0x72868b:slate);
   if(k){
    const n=Math.ceil(W*.614);
    for(let j=0;j<n;j++){
     const x=W*(2*j/n-1);
     g.rod(x,H+.088,mid,x,E+.084,mid+z,.057,iron);
    }
   }
   h.quad(pt(W*s,E,-step*.5),pt(W*s,H,0),pt(W*s,E,step*.5),pt(W*s,E,0),plaster);
   if(q.name||q.type==='machine'){
    for(const side of S)g.rod(W*s,H,mid,W*s,E,mid+side*step*.5,.138,iron);
    g.rod(W*s,H-.095,mid,W*s,E,mid,.101,iron);
   }
  }
  if(q.type!=='shop')g.box(0,H+.044,mid,q.w+.723,.181,.359,grey);
 }
}
function gate(h,f,q,L,night){
 const w=Math.min(5.274,L-.91),b=f.box;
 b(0,2.035,.041,w+.13,4.07,.134,iron);
 for(const s of S){
  b(s*w*.242,1.96,.127,w*.463,3.87,.148,green,'wood');
  for(let k=0;k<6;k++)b(s*w*(k+.41)*.077,1.96,.224,.028,3.82,.036,black);
  f.rod(.141*s,.366,.236,s*(w/2-.188),3.452,.236,.048,grey);
  b(s*w*.511,2.181,.193,.219,4.313,.429,plaster);
  f.ball(s*w*.495,3.413,.422,.131,night?glow:cream,night?'glow':'paint');
  f.rod(s*w*.448,4.491,.34,s*w*.448,4.093,1.219,.078,iron);
 }
 b(0,4.138,.561,w+.628,.126,1.326,slate);
 const W=Math.min(L-.17,Math.max(w+.763,Math.min(12,L*.61)));
 f.face(0,4.966,.259,W,1.135,names[q.key],cream,['custom','paper','taikoo'].includes(q.key)?ox:green);
 if(latin[q.key]&&q.h>8)f.face(0,5.906,.251,W*.923,.636,latin[q.key],iron,cream);
}
function building(h,q,night){
 const g=frame(h,q),t=q.type,i=q.unit,T=q.h,E=T-Math.min(3.57,q.d*.16);
 const works=t==='paper'||t==='mill',large=works||t==='machine';
 const N=works?Math.max(2,Math.round(q.d/6.2)):1;
 const shop=t==='shop',office=t==='office'||t==='signal';
 const tint=shop?[plaster,0x968777,0xb09a7d,0xd2bd9a][i%4]:t==='custom'||office?cream:brick[(i+q.key.length)%6];
 g.box(0,E/2-.086,0,q.w,E+.172,q.d,tint,shop&&i%3?'paint':'brick');
 rooftops(h,q,g,E,N);
 const first=(i+q.key.length)%4;
 for(let j=0;j<4;j++){
  const L=j%2?q.d:q.w;
  const f=frame(h,q,[0,q.w/2,0,-q.w/2][j],[q.d/2,0,-q.d/2,0][j],j*pi/2),b=f.box;
  const entrance=q.gate===j;
  const n=Math.max(1,Math.round(L/(large?4.947:office?3.49:6.41))),w=L/n;
  b(0,.367,.025,L,.91,.174,0x686866);
  b(0,E-.192,.098,L+.19,.237,.372,shop?wood:stone);
  if(entrance)gate(h,f,q,L,night);
  if(shop){
   if(j!==0)continue;
   const W=L/3;
   for(let a=-1;a<=1;a++){
    f.pane(a*W,1.714,.136,W-.174,3.321,a===0?'door':'shop',night);
    if(E>5)f.pane(a*W,5.543,.036,W*.781,1.949,'wood',night&&i%3===1);
    b(a*W-W*.472,1.88,.192,.162,3.91,.395,wood);
   }
   const c=[0x20605b,ox,0xb37f34,0x293a46][i%4];
   if(i%3===0)f.face(0,3.848,.294,L-.819,.871,['行 米','樓 茶','布 棉','舖 紙','貨 南','館 麵','店 雜'][i%7],cream,c);
   else b(0,3.859,.186,L-.531,.71,.311,c);
   if(i%2){
    h.quad(f.p(-L*.474,3.472,.19),f.p(L*.474,3.472,.19),f.p(L*.474,2.81,1.69),f.p(-L*.474,2.81,1.69),c);
    b(0,2.747,1.66,L*.95,.148,.053,c);
   }
   continue;
  }
  const floors=office?3:works&&E>=8?2:1;
  for(let k=0;k<n;k++){
   const x=w*(k+.5)-L/2;
   if(entrance&&Math.abs(x)<3.042+w*.393)continue;
   if(!j||j===2)b(x-.457*w,E/2,.096,.308,E,.31,large?stone:rust);
   const wide=large||office;
   if(!wide&&t!=='hut'&&j%2===0&&k%3===first%3){
    const W=Math.min(w*.793,4.727),H=Math.min(4.197,E-.73);
    b(x,H*.5,.141,W,H,.143,first%2?iron:green);
    b(x,H+.029,.261,W+.4,.168,.48,stone);
    for(const s of S)b(x+s*.359*W,H*.5,.225,.079,H,.076,black);
   }else for(let r=0;r<floors;r++){
    const step=E/floors,y=step*(r+(wide?.56:.635));
    const W=Math.min(w*.737,4.249),H=Math.min(step*.634,wide?3.19:1.904);
    f.pane(x,y,.023,W,H,office?'arched':t==='hut'?'wood':'factory',night&&(i+5*k+r*3+j)%7<2);
    if(q.name||office)b(x,y-.54*H,.119,W+.228,.134,.36,stone);
   }
  }
 }
 if(t==='signal'){
  const [x,,z]=g.p(0,0,0);
  h.cyl(x,T+5.3,z,.078,11.74,iron,'paint',8);
  for(const s of S)g.rod(0,T+8.192,0,3*s,T+8.192,0,.073,iron);
  for(let i=-1;i<=1;i++)g.ball(i*1.79,T+7.581,0,.408,i===0?ox:iron,'paint');
 }
}

function tower(h,q){
 const {x,z,h:H,w:W}=q,g=frame(h,q);
 if(q.type==='tank'){
  const r=W*.382;
  for(const s of S)for(const j of S){
   const X=s*r*.748,Z=j*r*.748;
   g.rod(X,0,Z,X,H-6,Z,.212,stone);
   for(let k=0;k<4;k++){
    const y=k*4.5;
    g.rod(X,y,Z,-X,y+4.5,Z,.069,grey);g.rod(X,y,Z,X,y+4.5,-Z,.069,grey);
   }
  }
  h.cyl(x,H-3.304,z,r,5.231,0x6b756e,'metal',18);
  for(let i=0;i<4;i++)h.cyl(x,H-1.224-i*1.531,z,r+.086,.154,iron,'paint',18);
  h.cyl(x,H-.5,z,r+.317,1,slate,'paint',18,.221);
  return;
 }
 const r=W/2;
 h.cyl(x,H*.5,z,r,H,0x9c5037,'brick',16,r*.592);
 h.cyl(x,H-.986,z,r*.641,1.917,0x483834,'paint',16);
 h.cyl(x,H+.023,z,r*.522,.051,black,'paint',16);
 for(let j=0;j<6;j++)h.cyl(x,H*(j*.136+.214),z,r*(.938-.054*j),.159,iron,'paint',16);
 g.box(0,1.916,0,W,4.15,W,rust,'brick');
 if(q.key==='bat'||q.key==='paper')for(let i=0;i<3;i++)h.cyl(x,H-3.06-i*1.048,z,r*.661,.461,i%2?rust:cream,'paint',16);
}
function crate(f,x,z,w,d,y=.152){
 const b=f.box,H=.761*w;
 b(x,y+H/2,z,w,H,d,pine,'wood');
 for(const s of S){
  b(x+s*w*.371,y+H/2,z,.058,H+.046,d+.052,iron);
  b(x,y+H*(.5+s*.426),z,w+.039,.072,d+.034,wood);
 }
}
function pier(h,q,night){
 const f=frame(h,q),D=q.d/2,W=q.w/2,b=f.box;
 b(0,-.021,0,q.w,.329,q.d,wood,'wood');
 for(let j=-D+.42;j<D;j+=.49)b(0,.147,j,q.w-.018,.012,.028,0x412e27);
 for(const s of S)for(let j=-D+.56;j<D;j+=4.56){
  const x=s*(W-.247);
  f.rod(x,-1.061,j,x,.56,j,.257,wood);
  f.rod(x,.392,j,x,.49,j,.263,iron);
 }
 if(q.unit%3!==1)for(let j=-1;j<=1;j++)crate(f,-2.867,j*1.696,1.42,1.337);
 const x=2.607;
 if(q.unit%2===0||q.unit===11){
  // Riveted cargo derrick, twin cable stays, block, sheave and jib.
  b(x,.388,.5,2.04,.48,2.087,iron);
  f.rod(x,.494,.5,x,11.396,.5,.187,slate);
  for(const s of S){
   f.rod(x+s*.573,.543,.5,x,2.717,.5,.136,iron);
   f.rod(x+s*.531,.797,.4,x+2.19,9.641,D-1.44,.091,iron);
   f.rod(x,10.736,.49,x+s*.791,.535,-D+1.691,.032,iron);
   f.rod(x,10.97,.59,x+2.19+s*.053,9.641,D-1.44,.028,black);
  }
  for(let i=0;i<8;i++){
   const k=i/8,t=(i+1)/8;
   f.rod(x+2.19*k+.514*(1-k)*(i%2?1:-1),.81+k*8.84,.4+k*(D-1.84),
    x+2.19*t+.514*(1-t)*(i%2?-1:1),.81+t*8.84,.4+t*(D-1.84),.038,grey);
  }
  f.ball(x+2.19,9.57,D-1.44,.259,black);
  f.rod(x+2.19,9.57,D-1.44,x+2.19,4.136,D-1.44,.046,black);
  f.ball(x+2.19,4.136,D-1.44,.207,iron);
  f.rod(x,.921,-1.611,x,1.137,-1.611,.512,iron);
 }else{
  f.rod(x,.1,-.42,x,5.973,-.42,.075,black);
  f.rod(x,5.979,-.42,x,5.979,1.096,.053,iron);
  f.ball(x,5.782,.976,.204,night?glow:cream,night?'glow':'paint');
 }
}
export function factoryFronts(h,lots,night){
 for(const q of lots){
  if(q.type==='landing')pier(h,q,night);
  else if(q.type==='stack'||q.type==='tank')tower(h,q);
  else if(q.type==='ways')slipway(h,q);
  else if(q.type==='heap'||q.type==='tram')coalYard(h,q);
  else if(q.type==='load'){
   const f=frame(h,q);
   if(q.unit===2){
    for(let i=-1;i<=1;i++)h.ball(...f.p(i*q.w*.264,0,0),q.w*.221,q.h-.414*Math.abs(i),q.d*.486,0x353437,'paint',9);
   }else if(q.unit===1){
    for(let k=-1;k<=1;k++)for(const s of S){
     const x=k*q.w*.304,z=s*q.d*.193;
     f.box(x,.697,z,q.w*.28,1.541,q.d*.347,0xc8b288);
     for(const t of S)f.box(x+t*q.w*.071,.697,z,.048,1.562,q.d*.356,wood);
    }
   }else{
    for(let k=-1;k<=1;k++)for(const s of S)crate(f,k*2.184,s*1.074,2.051,1.991,-.122);
   }
  }else if(q.type==='barge')barge(h,q.x,q.z,q.yaw,q.r,q.kind,q.tie,q.mast);
  else building(h,q,night);
 }
}
// A short run of loaded rail tubs and loose coal. These are low heaps
// behind the loading quay, not the modern bulk handling terminal.
function coalYard(h,q){
 const g=frame(h,q);
 if(q.type==='heap'){
  for(let j=0;j<6;j++)for(let i=0;i<9;i++){
   const r=5.741+.39*((i+2*j)%4);
   h.ball(...g.p(8.47*(i-4),.406,8.112*(j-2.5)),r,coalHeight(i,j),6.3,
    [0x323336,0x23262a,0x3d3c3a][(i+j)%3],'paint',7);
  }
  return;
 }
 for(const s of S)g.box(-7.389,.057,s*.58,93,.141,.087,iron);
 for(let j=-14;j<=14;j++)g.box(j*3.11-8.619,-.022,0,.297,.154,1.94,wood);
 for(let i=0;i<7;i++){
  const a=(i-3)*2.873;
  g.box(a,.941,0,2.626,.933,1.671,slate,'metal');
  g.box(a,1.409,0,2.518,.15,1.483,black);
  for(const s of S)g.rod(a+s*.711,.389,-.73,a+s*.711,.389,.73,.297,iron);
 }
}

// Timber cradle on inclined ways. Leave the forward frames unplated
// so the visitor can recognise the form of the engine shop's model.
function slipway(h,q){
 const {p,box,rod}=frame(h,q);
 const keel=z=>1.266-.042*z;
 for(const s of S){
  rod(s*1.54,1.288,-16.961,s*1.54,.098,16.961,.183,wood);
  for(let j=-4;j<=4;j++){
   const z=3.63*j;
   box(s*3.95,2.956,z,.21,5.962,.214,pine,'wood');
   box(s*3.95,3.635,z,1.27,.197,3.653,wood,'wood');
   rod(s*3.95,.24,z,s*1.499,keel(z),z,.149,slate);
   if(j!==4){
    rod(s*3.95,1.125,z,s*3.95,3.53,z+3.63,.094,pine);
    rod(s*3.95,3.53,z,s*3.95,1.125,z+3.63,.094,pine);
   }
  }
  for(const y of [4.746,5.666])box(s*3.95,y,0,.16,.16,29.4,wood);
 }
 rod(0,keel(-15),-15,0,keel(15),15,.226,iron);
 let last;
 for(let j=-10;j<=10;j++){
  const t=j/10,z=t*15,w=.294+3.057*(1-Math.pow(Math.abs(t),2.7)),y=keel(z);
  const top=4.4+.71*t*t;
  box(0,y-.403,z,4.267,.251,.393,wood);
  const section=[[0,y],[w*.79,y+.569],[w,y+1.442],[w,top]];
  for(const s of S){
   const here=section.map(([x,v])=>p(x*s,v,z));
   for(let k=1;k<4;k++){
    h.rod(here[k-1],here[k],.09,slate);
    if(!last)continue;
    const prev=last[s];
    if(k===3||k===1)h.rod(prev[k],here[k],.098,iron);
    if(j<2||k<2)h.quad(prev[k-1],prev[k],here[k],here[k-1],k===1?ox:k===2?rust:slate);
   }
   if(j%2===0)rod(0,top,z,w*s,top,z,.094,iron);
  }
  last={};
  for(const s of S)last[s]=section.map(([x,v])=>p(x*s,v,z));
 }
 box(0,4.467,-4.926,5.97,.125,7.102,pine,'wood');
 box(0,5.061,-5.467,3.588,1.069,4.112,cream);
 for(const s of S)for(let i=-2;i<=2;i++)box(s*1.797,5.192,-5.467+.765*i,.126,.433,.547,green);
 box(0,5.676,-5.467,3.941,.175,4.571,slate);
}
