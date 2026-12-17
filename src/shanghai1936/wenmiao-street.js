import * as T from 'three';
import {hall} from './hall.js';
import {finish} from './nanking-street.js';
import {eaves,plaque,gridWindow,column,balustrade,lamp,frame,tileMat,pavilionRoof} from './market.js';
import {globe,bench} from './garden-works.js';
import {archivolt} from './koukaza-tracery.js';
import {axis,planLots,grounds,gridPoint,walls,paths,pondShapes} from './wenmiao-plan.js';
import {stock} from './wenmiao-life.js';
import {resident,gait} from './citizens.js';

const pi=Math.PI,both=[-1,1],iron=0x272928,tile=0x404341,red=0x923d2c,carmine=0xb33a24,walnut=0x51352a,ink=0x262b2a,
 bronze=0x7b613e,gold=0xdbb26a,jade=0x274b42,ash=0x877f70,stone=0xb7ab90,ivory=0xe9ddbd,
 lime=0xd5cfc0,cream=0xe1dbca,grass=0x425f33;
const at=(h,x,z,angle=0)=>frame(h,{x,z,angle,a:Math.cos(angle),b:-Math.sin(angle)});

function archway(h,night){
 // The 1930s entrance lost its roofed lintel. Two notice boards
 // flank the opening in the public-education photograph.
 const b=h.box;
 for(const s of both){
  for(const [u,y] of [[3.443,6.684],[8.4,5.24]]){
   const x=-48+s*u;
   b(x,y/2,-8,.484,y,.521,stone);
   b(x,.517,-8,.94,1.089,.881,ash);
   b(x,1.136,-8,.826,.171,.861,stone);
   for(const y0 of [y-1.571,y-.316,y-.07])b(x,y0,-8,.73,.134,.692,ivory);
   for(const t of both)h.rod([x,.081,-8+t*1.097],[x,1.748,-8+t*.289],.211,stone,'paint',7);
  }
  const x=-48+s*5.919;
  b(x,4.311,-8,5.472,.251,.36,stone);
  b(x,2.709,-8,4.198,2.332,.14,walnut);
  for(let i=-1;i<=1;i++){
   const a=x+i*1.304;
   b(a,2.709,-8.108,1.237,2.097,.083,ivory);
   b(a,3.521,-8.161,.957,.083,.01,red);
   for(let k=0;k<5;k++)b(a+.188*(k-2),2.763-.055*(k%3),-8.161,.042,1.13+.104*(k%3),.013,ash);
  }
  for(let i=-1;i<=1;i++){
   b(x+1.357*i,2.726,-7.891,1.27,2.184,.084,ivory);
   for(let j=0;j<11;j++)b(x+1.357*i,3.571-j*.151,-7.823,.907+.158*Math.sin(i+3*j),.027,.011,ash);
  }
  b(x,1.146,-8,4.52,.283,.381,stone);
  h.ball(-48+s*3.923,5.893,-8,.339,.397,.278,stone);
  globe(h,-48+10.375*s,-6.339,night);
 }
 for(const y of [4.766,5.984])b(-48,y,-8,8.024,.311,.514,stone);
 b(-48,5.37,-8,6.31,1.019,.349,lime);
 h.sign(-48,5.362,-7.798,5.91,.634,'館 育 教 眾 民 立 市 海 上',ink,lime);
 h.sign(-48,5.362,-8.212,5.91,.634,'館 育 教 眾 民 立 市 海 上',ink,lime,pi);
 // Keep the pendant clock clear of the pedestrian volume.
 for(const s of both)b(-48+s*.245,4.308,-7.996,.057,.736,.058,ink);
 h.rod([-48,3.459,-8.22],[-48,3.459,-7.71],.858,tile,'paint',32);
 h.rod([-48,3.459,-7.707],[-48,3.459,-7.678],.743,ivory,night?'glow':'paint',32);
 for(let i=0;i<12;i++){
  const pt=r=>[-48+r*Math.sin(pi*i/6),3.459+r*Math.cos(pi*i/6),-7.642];
  h.rod(pt(.573),pt(.706),.036,ink,'paint',4);
 }
 for(const [x,y]of [[-.391,.221],[.487,.343]])h.rod([-48,3.459,-7.632],[-48+x,3.459+y,-7.635],.037,ink);
 h.rod([-48,3.459,-8.221],[-48,3.459,-8.274],.739,ivory,night?'glow':'paint',32);
 for(let i=0;i<12;i++){
  const point=r=>[-48+r*Math.sin(pi*i/6),3.459+r*Math.cos(pi*i/6),-8.31];
  h.rod(point(.572),point(.702),.039,ink);
 }
 for(const [x,y]of [[.391,.221],[-.487,.343]])h.rod([-48,3.459,-8.321],[-48+x,3.459+y,-8.321],.04,ink);
 for(const s of both){
  column(h,11+s*2.431,0,-8,4.238);
  for(const y of [3.723,4.179])b(11,y,-8,5.281,.203,.732,red);
 }
 eaves(h,11,4.204,-8,7.036,3.613,1.948,'gable');
 plaque(h,11,4.117,-7.47,'學門',1.664);
}
function temple(h,q,night){
 const b=h.box,{key,w,d,h:H}=q,t=d/2,r=w/2;
 const central=key==='hall',reading=['reading','children'].includes(key),gallery=key==='gallery';
 const k=central?9.26:H*.672,rise=H-k-.288,base=central?.988:.376;
 const count=central?7:w>20?5:3;
 b(0,base/2-.092,0,w,base+.211,d,ash);
 b(0,base-.057,0,w+.174,.164,d+.173,stone);
 b(0,(base+k)*.5,-.844,w-.548,k-base,d-1.798,lime);
 const xgap=(w-1.313)/count;
 for(let j=0;j<=count;j++){
  const x=xgap*(j-count/2);
  column(h,x,base,t-.486,k-base);
  if(j===count)break;
  const u=x+xgap/2;
  gridWindow(h,u,(k+base)*.5,t-1.703,xgap-.221,k-base-.364,night&&(reading||j%3===1),central?2:1);
  for(let i=-1;i<=1;i++)b(u+i*xgap*.254,base+1.142,t-1.52,xgap*.225,2.177,.137,red);
  for(const s of both)b(u+s*xgap*.116,(k+base)*.5,t-1.49,.086,k-base-.25,.137,walnut);
  if(central||reading||key==='ming')lamp(h,u,k-.969,t-.255,night,central?.311:.212);
 }
 for(const s of both){
  const wall=at(h,r*s,0,s*pi/2);
  for(let j=0;j<3;j++)gridWindow(wall,(j-1)*d*.243,k*.52,-.242,d*.17,k*.373,false);
  for(let j=0;j<=2;j++)column(h,(r-.613)*s,base,(j-1)*(t-.578),k-base);
 }
 for(let i=0;i<3;i++)b(0,k-.714+.252*i,t-.462,w+.237,.243,.352+i*.196,i===1?jade:red);
 for(let i=0;i<count*4;i++)b(xgap*((i+.5)*.25-count*.5),k-.432,t+.014,.156,.161,.125,gold);
 eaves(h,0,k,0,w+2.369,d+2.22,rise,central?'imperial':key==='ming'?'gable':'hip',central?2:1);
 const title={reading:'時事閱覽室',children:'兒童閱書室',hall:'大成殿',ancestral:'崇聖祠',ming:'明倫堂',health:'健康教育展覽室'}[key];
 if(title)plaque(h,0,k-.944,t+.087,title,central?4.992:3.875,central?1.712:.803);
 if(gallery)return;
 if(central){
  for(const s of both){
   const wall=at(h,s*11.281,t+.022,0);
   balustrade(wall,0,base,0,7.578,stone);
   for(const x of [-3.826,3.826])wall.cyl(x,base+.519,0,.163,1.469,stone,'paint',8);
  }
  for(let j=0;j<5;j++)b(0,.064+j*.169,t+1.497-j*.309,13.251,.193,.349,stone);
 }
}
function library(h,night){
 // Arched upper-storey windows and a plain, limewashed lower level.
 // Architectural Monthly, vol. 1 no. 9, 1933, p.6.
 h.box(0,4.267,0,23.68,8.773,13.08,cream);
 for(const y of [.221,4.374,8.372])h.box(0,y,0,24.174,.251,13.573,y<1?ash:ivory);
 for(const s of both)for(const turn of [0,pi/2]){
  const g=at(h,0,0,turn+(s>0?0:pi)),wide=!turn,d=wide?6.632:11.917;
  for(let j=wide?-3:-1;j<=(wide?3:1);j++){
   const x=j*(wide?3.126:3.342);
   archivolt(g,x,d,1.068,6.731,stone,night,4.923);
   for(const side of both)g.box(x+.46*side,5.78,d+.024,.059,1.943,.128,walnut);
  }
  archivolt(g,0,d,1.195,2.287,stone,night);
  for(const t of both)g.box(.541*t,1.139,d+.076,.915,2.243,.151,walnut);
  for(let j=-4;j<=4;j++)g.box(j*1.193,8.123,d+.029,.203,.44,.437,walnut);
 }
 eaves(h,0,8.594,0,26.74,15.693,3.867,'hip',2);
 plaque(h,0,4.091,6.878,'圖書館',3.027,.823);
}
function tower(h,night){
 for(let i=0;i<3;i++){
  const y=4.873*i,r=4.182-.496*i;
  h.cyl(0,y+2.072,0,r,4.251,cream,'paint',8);
  for(let j=0;j<8;j++){
   const a=(j+.5)*pi/4,g=at(h,0,0,a);
   gridWindow(g,0,y+2.212,r*.927,1.78,2.533,night&&(j+i)%4===1,2);
   column(g,r*.389,y,r*.925,3.985);
   if(i)balustrade(g,0,y+.16,r+.144,2.657,red);
  }
  if(i<2)eaves(h,0,y+4.137,0,r*2+2.883,r*2+2.883,1.49,'hip',1);
 }
 pavilionRoof(h,0,13.811,4.962,4.424);
}
function bridge(h,night){
 const b=h.box;
 for(const s of both){
  const x=-48+2.716*s;
  for(let j=0;j<=7;j++){
   const z=-19.241-j*1.893;
   h.cyl(x,.523,z,.147,1.343,stone,'paint',8);
   h.ball(x,1.259,z,.19,.209,.19,ivory);
   if(j<7)for(const y of [.228,.869])b(x,y,z-.946,.233,.132,1.893,stone);
  }
  globe(h,-48+3.914*s,-17.678,night);
 }
 for(let j=0;j<15;j++)b(-48,.004,-19.24-j*.931,5.348,.033,.92,stone);
 b(-48,3.997,-42.189,8.129,.636,6.68,red);
 eaves(h,-48,5.733,-42.223,8.68,8.671,2.87,'gable');
 plaque(h,-48,4.451,-38.591,'大成門',3.29,.948);
 for(const s of both){
  column(h,-48+2.95*s,0,-39.321,4.203);column(h,-48+2.95*s,0,-45.162,4.203);
  b(-48+s*2.922,2.772,-42.2,.26,5.531,6.612,walnut);
 }
 b(-48,5.127,-42.195,6.324,1.872,6.679,lime);
}

function zooGate(h,night){
 // Single segmental arch, shallow tile roof and paired ticket windows.
 const f=at(h,-22,10.781,pi),b=f.box;
 eaves(f,0,4.171,0,8.5,6.747,1.214,'hip');
 for(const s of both){
  b(s*2.649,1.977,0,1.371,4.131,5.389,cream);
  b(s*2.694,.317,0,1.432,.782,5.476,ash);
  for(let j=0;j<8;j++){
   const pt=i=>[s*1.975*i/8,3.897-.599*(i/8)**2,2.731],a=pt(j),c=pt(j+1);
   f.quad(a,c,[c[0],4.114,c[2]],[a[0],4.114,a[2]],cream);
   f.rod(a,c,.096,tile,'paint',6);
  }
  for(const k of both){
   b(s*1.964,1.712,k*2.73,.153,3.45,.194,tile);
   b(s*1.999,1.365,k*1.433,.064,2.71,2.46,ink);
   for(let j=0;j<13;j++)b(s*1.94,1.413,k*(.224+.187*j),.057,2.84,.038,ash);
  }
  lamp(f,s*2.636,3.568,3.078,night,.27);
 }
 for(const [j,t] of [...'上海市市立動物園'].entries())f.sign(2.572,3.121-.317*j,2.753,.367,.343,t,ink,ivory);
 f.sign(-2.541,2.851,2.747,.718,.375,'２００',ink,lime);
}
function house(h,q,night){
 const {key,w,d,h:H}=q,t=d/2,b=h.box,top=H-1.462;
 b(0,top/2-.077,0,w,top+.116,d,cream);
 b(0,.195,0,w+.178,.636,d+.19,ash);
 eaves(h,0,top,0,w+1.172,d+1.252,1.358,'hip',0);
 const n=w>16?7:w<9?1:3;
 for(let j=0;j<n;j++){
  const x=(j-(n-1)/2)*w/n;
  if(j===(n-1)/2&&key!=='ticket'){
   b(x,1.341,t+.04,2.366,2.81,.152,walnut);
   for(const s of both)gridWindow(h,x+.538*s,1.829,t+.137,.969,1.396,night);
  }else gridWindow(h,x,2.163,t+.059,Math.min(2.664,w/n*.73),1.962,night,2);
 }
 if(key==='ticket'){
  plaque(h,0,3.589,t+.174,'售券處',2.34);
  b(0,1.074,t+.297,9.47,.164,.647,stone);
  h.sign(-3.27,2.088,t+.277,1.693,1.093,'普通券 六枚',ink,ivory);
 }else if(key==='commerce'){
  for(const s of both)sideWindows(at(h,s*w/2,0,s*pi/2),night,d,4.517);
  plaque(h,0,3.714,t+.401,'國貨商場',5.363,.852);
  for(const s of both)lamp(h,3.229*s,2.826,t+.634,night);
 }else if(key==='species')plaque(h,0,3.563,t+.113,'標本室',3.137,.794);
}
function cage(h,q){
 const {w,d,h:H,key}=q,b=h.box,t=d/2,high=H-.872;
 const count=key==='small'?6:key==='bamboo'?6:4;
 const step=w/count;
 b(0,-.081,0,w,.119,d,0x89754f);
 b(0,high/2-.055,-t+1.151,w,high,2.29,0xb1a283);
 for(let i=0;i<=count;i++){
  const x=i*step-w/2;
  b(x,high/2,0,.125,high,d,iron);
  b(x,high/2,t,.246,high,.291,stone);
  if(i===count)break;
  b(x+step/2,high*.267,-t+2.317,step*.441,high*.572,.177,walnut);
  b(x+step*.5,.126,t-.236,step,.365,.366,ash);
  b(x+step*.5,.653,t+.007,.714,.361,.065,lime);
  b(x+step*.5,.665,t+.047,.502,.067,.036,iron);
  b(x+step*.696,.148,1.062,.798,.292,.484,stone);
 }
 const bars=Math.ceil(w/(key==='pens'?.512:.267)),fence=key==='pens'?1.324:high;
 for(let i=1;i<bars;i++)b(-w/2+w*i/bars,fence/2,t-.134,.039,fence,.041,iron);
 for(const y of [.335,fence*.753,fence])b(0,y,t-.119,w,.087,.122,iron);
 if(key==='pens'){
  eaves(h,0,high,-d*.256,w+.849,d*.548,.816,'gable',0);
 }else eaves(h,0,high,0,w+.884,d+.837,.834,'hip',0);
}
function aviary(h){
 for(let i=0;i<8;i++){
  const p=j=>[2.672*Math.sin(pi*j/4),2.672*Math.cos(pi*j/4)],a=p(i),c=p(i+1);
  for(const y of [.09,3.281])h.rod([a[0],y,a[1]],[c[0],y,c[1]],.074,ink);
  for(let k=0;k<12;k++)h.cyl(a[0]+(c[0]-a[0])*k/12,1.669,a[1]+(c[1]-a[1])*k/12,k?.012:.06,3.42,ink,'paint',5);
 }
 h.cyl(0,3.986,0,3.189,1.451,jade,'paint',8,.356);
 h.ball(0,4.821,0,.227,.293,.228,bronze);
 h.rod([-1.786,1.155,.362],[1.878,1.602,-.471],.065,walnut);
}
function island(h,q){
 for(const s of both){
  for(let j=-2;j<=2;j++)column(h,j*2.655,0,s*3.866,3.749,walnut);
  balustrade(h,3.297*s,0,4.251,4.514,stone);
 }
 h.box(0,.082,0,q.w,.318,q.d,stone);
 eaves(h,0,3.684,0,q.w+1.541,q.d+1.541,1.973,'hip',2);
}
const signs=['中法藥房','老大房','冠生園','小花園鞋帽','中華琺瑯廠','華豐鋼精廠','三友實業社'];
function shops(h,q,index,night){
 const b=h.box,w=q.w,t=q.d/2,gap=w/12;
 b(0,1.391,-.698,w,2.925,q.d-1.463,0x503a2d);
 eaves(h,0,2.963,0,w+.283,q.d+.538,1.268,'gable',0);
 for(let j=0;j<12;j++){
  const x=gap*(j-5.5),n=(index*19+j*7)%13;
  const tint=[0x9a4436,0x39655e,0xb59355,0x71613d,0x324656][n%5];
  const lit=night&&n<10;
  b(x,1.631,t-1.432,gap-.176,2.103,.136,lit?0xca945b:0x364242,lit?'glow':'paint');
  for(const s of both)b(x+gap*.217*s,1.565,t-1.298,.061,2.359,.109,walnut);
  b(x-gap*.488,1.452,t-.165,.155,2.965,.186,red);
  b(x,.556,t-.562,gap-.294,1.107,.844,tint);
  b(x,1.124,t-.539,gap-.18,.111,.981,stone);
  for(let k=-2;k<=2;k++){
   const c=[ivory,bronze,tint,0x793925,jade][(k+n+2)%5],X=x+k*.548;
   if(n%3===0)h.cyl(X,1.369,t-.466,.214,.389,c,'paint',7,.116);
   else b(X,1.263+(k+3)%3*.071,t-.397,.479,.176+(k+3)%3*.141,.471,c);
  }
  b(x,2.672,t-.017,gap-.09,.466,.196,tint);
  if(n%3===1)lamp(h,x+.961,2.061,t+.099,night,.174);
  if(index<signs.length&&j===5)plaque(h,x,2.649,t+.187,signs[index],gap-.4,.556);
 }
}
function sideWindows(h,night,depth,rise){
 for(let i=-2;i<=2;i++){
  const x=i*depth/5.36;
  for(const y of [2.32,rise]){
   gridWindow(h,x,y,.085,2.278,1.873,night&&(i+1)%3===0,2);
   h.box(x,y+1.038,.258,2.669,.183,.457,stone);
   h.box(x,y-1.012,.189,2.55,.131,.375,stone);
  }
  h.box(x-depth/10.72,rise*.553,.02,.294,rise+1.887,.346,ivory);
 }
 for(const y of [.262,rise-1.84,rise+1.456])h.box(0,y,0,depth,.206,.498,stone);
}
function theatre(h,night){
 for(const s of both){
  const g=at(h,s*9.67,0,s*pi/2);
  sideWindows(g,night,28.37,7.677);
  for(let i=0;i<3;i++)g.box(0,10.267+i*.309,0,28.477,.147,.346,ivory);
 }
 const b=h.box;
 b(0,5.67,0,19.34,11.526,28.37,0x977665);
 b(0,6.432,13.391,10.223,12.974,1.821,cream);
 b(0,7.167,13.775,4.872,14.592,1.382,stone);
 for(let i=-3;i<=3;i++){
  const x=i*2.573;
  b(x,2.044,14.384,1.992,4.321,.249,walnut);
  gridWindow(h,x,2.575,14.511,1.547,2.127,night);
  gridWindow(h,x,8.371,14.552,1.479,4.295,night&&i%2,2);
  b(x+1.154,8.318,14.541,.357,5.259,.381,ivory);
 }
 for(const y of [4.35,4.85])b(0,y,15.134,19.69,.212,3.069,jade);
 b(0,4.609,16.561,19.447,.356,.172,night?0xffcc72:stone,night?'glow':'paint');
 plaque(h,0,5.526,16.413,'蓬萊大戲院',8.937,1.181);
 for(let i=-2;i<=2;i++)b(i*.578,11.859,14.579,.19,5.662-.365*Math.abs(i),.38,ivory);
}
function floor(h,index,night){
 const [x,z,w,d]=grounds[index],b=h.box;
 b(x,-.124,z,w,.043,d,index===2?0x90867a:grass,index===2?'paint':'lawn');
 for(const [width,u,v,...r]of paths){
  if(((v||r[1])<0?0:v>=75?2:1)!==index)continue;
  let a=u,c=v;
  for(let i=0;i<r.length;i+=2){
   const X=v===120&&r[i]===2?-2.8:r[i],Z=r[i+1];
   const A=!i&&v===0?(Z<0?-5.213:5.214):!i&&v===75?80.1:c;
   b((a+X)/2,-.081,(A+Z)/2,Math.hypot(X-a,Z-A)+.345,.031,width,0xa29078,'paint',Math.atan2(A-Z,X-a));
   a=X;c=Z;
  }
 }
 if(index===2){
  const gate=at(h,-10.747,122.055,pi/2);
  for(const s of both){
   gate.box(s*5.305,2.619,0,.671,5.398,.587,jade);
   gate.box(s*5.305,.452,0,.816,.994,.819,stone);
   lamp(gate,s*4.368,3.533,0,night,.322);
  }
  gate.box(0,4.715,0,11.535,1.163,.64,cream);
  for(const y of [4.201,5.305])gate.box(0,y,0,11.935,.152,.79,red);
  plaque(gate,0,4.759,.351,'蓬萊市場',5.745,.853);
  for(let j=0;j<6;j++)b(-89.912,-.076,88.73+11.456*j,125.824,.032,9.361,0xa89776);
  for(let j=0;j<9;j++)for(const s of both)globe(h,-144+j*15.888,120+s*3.114,night);
  return;
 }
 for(const o of walls)if((o.v<0?0:1)===index){
  const {u,v,w,d,h:H}=o;
  b(u,H/2-.083,v,w,H+.1,d,H>3?stone:lime);
  b(u,H-.059,v,w+.219,.231,d+.227,H>3?stone:tile);
  b(u,.235,v,w+.063,.581,d+.064,ash);
 }
 for(const p of pondShapes)if((p[1]<0?0:1)===index){
  for(let i=0;i<p.length;i+=2){
   const a=p[i],c=p[i+1],x=p[(i+2)%p.length],z=p[(i+3)%p.length];
   b((x+a)/2,.012,(z+c)/2,Math.hypot(x-a,z-c)+.187,.183,.252,ash,'paint',Math.atan2(c-z,x-a));
  }
 }
}
function visitors(block,index){
 const circuit=[
  [-48.53,-12,-48.53,-53,-27,-53,-27,-37,-47.47,-37,-47.47,-12,-48.53,-12],
  [-122,25,-97.61,25,-97.61,46,-118,46,-124,44,-124,25,-122,25],
  [-14,119.2,-88,119.2,-88,106,-34,106,-34,121.26,-14,121.26,-14,119.2]
 ][index];
 const route=new T.CurvePath();
 for(let i=2;i<circuit.length;i+=2){
  const p=j=>new T.Vector3(circuit[j],-.053,circuit[j+1]);
  route.add(new T.LineCurve3(p(i-2),p(i)));
 }
 const length=route.getLength(),people=new T.Group();
 people.name='游人';block.add(people);
 const total=[4,4,8][index];
 for(let i=0;i<total;i++)people.add(resident((i*5+2+index*3)%16));
 return (u,v,t,enabled)=>{
  people.visible=enabled;
  if(!enabled)return;
  for(let i=0;i<total;i++){
   const walker=people.children[i],speed=[1.01,-1.087,1.169][index],turn=i/total+t*speed/length;
   const at=m=>route.getPoint(T.MathUtils.euclideanModulo(turn+m/length,1));
   const pos=at(0),delta=at(.73).sub(at(-.73));
   const dist=(pos.x-u)**2+(pos.z-v)**2;
   walker.visible=dist<85**2&&dist>1.25;
   if(!walker.visible)continue;
   walker.position.copy(pos);walker.rotation.y=Math.atan2(delta.x*speed,delta.z*speed);
   gait(walker,Math.abs(speed)*t*4.45/walker.scale.y,Math.abs(speed));
  }
 };
}
function make(index,night,texture){
 const h=hall(new Map([['paint',new T.MeshLambertMaterial({side:T.DoubleSide})],['lawn',new T.MeshLambertMaterial({map:texture||null})],['tiles',typeof document==='undefined'?new T.MeshLambertMaterial():tileMat()]]));
 if(typeof document==='undefined')h.sign=()=>{};
 floor(h,index,night);
 if(index===0){
  archway(h,night);bridge(h,night);
  for(const x of [-70,-32])for(const z of [-48,-93])globe(h,x,z,night);
  for(const z of [-18,-32,-61,-82])bench(h,-68,z,pi/2);
 }else if(index===1){
  zooGate(h,night);
  for(const [x,z] of [[-36,44],[-110,49],[-19,56],[-95,23],[-123,56]])globe(h,x,z,night);
 }
 let row=0;
 for(const q of planLots){
  if((q.v<0?0:q.v>75?2:1)!==index)continue;
  const g=at(h,q.u,q.v,q.turn);
  if(q.key==='kuixing')tower(g,night);
  else if(q.key==='books')library(g,night);
  else if(index===0)temple(g,q.turn?{...q,w:q.d,d:q.w}:q,night);
  else if(q.key==='shops')shops(g,q,row++,night);
  else if(q.key==='theatre')theatre(g,night);
  else if(['beasts','bamboo','small','pens'].includes(q.key))cage(g,q.key==='bamboo'?{...q,w:q.d,d:q.w}:q);
  else if(q.key==='crane')aviary(g);
  else if(q.key==='island')island(g,q);
  else if(q.key==='rock'){
   for(let i=0;i<21;i++)g.ball(2.772*Math.sin(i*2.39),.537+1.052*Math.cos(2.77*i),2.788*Math.cos(i*2.39),1.287,1.624,1.353,i%2?ash:stone,'paint',7);
  }else house(g,q,night);
 }
 const obj=finish(h,['文庙 · 民众教育馆','文庙路 · 市立动物园','蓬莱市场与戏院'][index]);
 obj.position.set(-1210,0,706);obj.rotation.y=axis;
 return obj;
}
export function town(scene,night,stoneMap){
 const blocks=[],walk=[];
 let texture;
 let animate;
 return (x,z,time=0,traffic=true)=>{
  const [u,v]=gridPoint(x,z);
  for(let j=0;j<3;j++){
   const [a,b]=grounds[j],r=(u-a)**2+(v-b)**2;
   if(r<503**2&&!blocks[j]){
    if(j<2&&stoneMap&&!texture){
     texture=stoneMap.clone();texture.repeat.set(14,10);
    }
    const block=blocks[j]=make(j,night,texture);scene.add(block);
    if(j===1)animate=stock(block);
   }
   if(blocks[j])blocks[j].visible=r<503**2;
   if(j===1&&animate&&blocks[j].visible)animate(u,v,time,traffic);
   if(r<165**2&&traffic&&!walk[j])walk[j]=visitors(blocks[j],j);
   if(walk[j])walk[j](u,v,time,r<165**2&&traffic);
  }
 };
}
