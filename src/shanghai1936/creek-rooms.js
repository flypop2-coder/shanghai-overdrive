import {sides,brass,black,ivory,walnut,milk,clock,pot,desk,counterLamp,bulb,teapot,stop} from './fittings.js';
import {close,plaque,landing} from './east-rooms.js';
import {towers} from './broadway-plan.js';
import {eraLandmark} from './era-landmarks.js';

const pi=Math.PI,teak=0x542f1b,dark=0x291813,wood=0x915633,plaster=0xe2cca9,
 gold=0xe4b960,peacock=0x124e4f,jade=0x247566,blood=0x751c1c,pale=0xd5bb94,red=0x93432a;

// The skylit brick gallery and the dance hall are separate rooms on one
// walkable floor. Their exact dimensions and the programme are inferred.
function gallery(h){
 const b=h.box;
 b(0,-.105,20.789,20,.21,15.593,wood,'wood');
 b(0,2.386,28.548,19.99,4.825,.245,red);
 b(0,7.41,28.548,19.99,5.271,.245,red);
 for(const s of sides){
  b(s*5.064,5.027,20.776,.292,10.068,15.894,red);
  b(s*3.707,4.286,20.799,2.736,.319,15.62,dark,'wood');
  b(s*4.031,9.253,20.744,3.796,.222,15.72,walnut,'wood');
  b(s*6.299,4.926,12.993,7.993,9.862,.478,red);
  h.solid(s*6.033,13.027,7.664,.511);
  for(const y of [.171,1.159,4.38,5.621,8.91])b(s*4.875,y,20.775,.176,.12,15.781,dark,'wood');
  b(s*2.366,5.521,20.687,.128,.105,15.828,walnut,'wood');
  b(s*2.366,4.586,20.687,.103,.084,15.828,teak,'wood');
  for(let k=0;k<61;k++){
   const z=13.111+k*.251;
   h.cyl(s*2.367,5.021,z,.029,.981,walnut,'wood',7,.061);
   h.ball(s*2.367,5.127,z,.062,.068,.062,brass,'metal',8);
  }
  for(let k=0;k<5;k++){
   const z=14.61+3.011*k;
   b(4.831*s,2.107,z,.137,3.816,1.813,teak,'wood');
   b(4.732*s,2.275,z,.13,2.947,1.54,dark,'wood');
   b(4.612*s,2.337,z,.097,2.512,1.308,peacock);
   for(const y of [2.28,2.997])b(4.511*s,y,z,.112,.078,1.338,brass);
   for(let j=0;j<9;j++){
    const v=a=>[s*4.712,3.515+.65*Math.sin(pi*a/9),z+.946*Math.cos(pi*a/9)];
    h.rod(v(j),v(j+1),.096,walnut,'wood');
   }
   b(s*4.792,6.009,z,.205,3.158,1.822,teak,'wood');
   b(s*4.644,6.218,z,.095,2.134,1.479,k%2?peacock:black);
   for(let j=-1;j<=1;j++)b(s*4.557,6.177,z+.396*j,.083,2.201,.065,walnut);
   b(s*2.361,4.91,z,.132,1.33,.132,dark);
   h.rod([s*4.887,2.426,z-1.164],[s*2.492,4.245,z-1.164],.106,dark,'wood');
   if(!(k%2))bulb(h,3.395*s,3.776,z,.443,.744);
  }
  b(s*1.026,1.862,28.317,1.967,3.725,.219,walnut,'wood');
  b(s*1.026,2.142,28.155,1.664,2.31,.126,peacock);
  b(s*.254,1.192,28.024,.057,.518,.137,brass,'metal');
 }
 // Paired pitched lights, timber trusses and the central strip of glass.
 for(let j=0;j<12;j++){
  const z=13.159+j*1.282;
  for(const s of sides){
   const A=[0,10.018,z],B=[s*2.358,9.114,z];
   h.quad(A,B,[B[0],B[1],z+1.281],[0,10.018,z+1.281],h.night?0x253541:0xb0d0d4,'glow');
   h.rod(A,B,.074,dark);
   for(const t of [.333,.666])h.rod([s*2.358*t,10.018-.904*t,z],[s*2.358*t,10.018-.904*t,z+1.29],.038,teak);
   if(!(j%3))h.rod([0,8.462,z],B,.077,black);
  }
  if(!(j%3))b(0,8.419,z,9.998,.221,.186,walnut,'wood');
 }
 for(const z of [15.73,21.623,26.697]){
  chandelier(h,0,4.839,z,3.614,.753);
  h.lamp(0,3.89,z,0xffcc83,19,9);
 }
 for(const s of sides){
  desk(h,s*3.336,20.677,1.307,5.126,1.058);
  b(2.853*s,.563,20.677,.263,.926,5.013,teak,'wood');
  for(let j=0;j<5;j++){
   const z=18.69+j*.981;
   b(s*2.726,.523,z,.076,.783,.87,brass);
   b(s*2.682,.523,z,.085,.704,.793,walnut,'wood');
  }
  counterLamp(h,3.247*s,1.071,22.457);
  if(s<0){
   h.actor(3,-4.285,20.693,pi/2,'clerk');
   for(let j=0;j<8;j++)b(-3.19,1.077+j*.052,20.434,.688,.046,.897,j%2?greenCloth:ivory,'paint',.043*j);
   h.cyl(-2.996,1.134,21.351,.158,.124,brass,'metal');
   h.ball(-2.996,1.211,21.351,.152,.092,.152,brass,'metal');
  }else{
   teapot(h,3.287,1.092,20.451);
   h.actor(8,4.131,20.318,-pi/2,'clerk');
   for(let j=0;j<8;j++)h.cyl(3.199+j%2*.273,1.165,18.526+Math.floor(j/2)*.293,.066,.193,ivory,'paint',12,.112);
  }
  for(const z of [15.771,26.523])pot(h,s*3.968,0,z,.524);
 }
 plaque(h,0,5.739,13.295,6.564,'A S T O R    H O U S E',peacock);
 clock(h,0,7.429,13.258,.819);
 // Walkable aperture under the lintel, no wall across the player's path.
 b(0,7.295,13,5.144,5.584,.428,red);
 for(const s of sides)b(2.164*s,2.291,13,.201,4.654,.589,walnut,'wood');
 close(h,'glassway','玻璃廊',0,23.475,'抬头看天窗','桁架、天窗和环廊',[0,1.642,26.238],[0,6.127,15.282],61);
 stop(h,'card','舞会帖',-1.724,21.063,'取一张舞会帖','今日舞会提要为虚构',[-3.063,1.153,20.432],{
  use:({book,receipt})=>{book.astorCard=true;receipt('禮 查 飯 店　·　孔 雀 廳','歡 迎 光 臨 舞 會','晚八時入席　·　遊戲擬帖');}
 });
}
const greenCloth=0x27443e;
function chandelier(h,x,y,z,length,r){
 h.cyl(x,y+length/2,z,.039,length,brass,'metal',10);
 h.ball(x,y-.125,z,r*.251,.262,r*.251,milk,'glow');
 for(let j=0;j<10;j++){
  const a=j*pi*.2,u=x+Math.sin(a)*r,v=z+Math.cos(a)*r;
  h.rod([x,y,z],[u,y+.096,v],.036,brass,'metal');
  h.cyl(u,y+.169,v,.121,.137,gold,'metal',10,.171);
  h.ball(u,y+.366,v,.142,.189,.142,ivory,'glow',10);
  h.ball(u,y-.147,v,.045,.221,.045,ivory,'glass',8);
 }
}
function feather(h,x,y,z,theta,r,wide){
 const d=Math.sin(theta),v=Math.cos(theta);
 const at=(l,w,o)=>[x+r*(d*l+v*w),y+r*(v*l-d*w),z+o];
 for(const s of sides)h.quad(at(.08,0,0),at(.712,s*wide,.004),at(1,0,.013),at(.59,0,.017),s>0?jade:peacock);
 h.rod(at(0,0,.024),at(.97,0,.024),.018,gold,'metal');
 for(const [D,R,C]of [[.051,.067,gold],[.062,.057,peacock],[.079,.029,0x23407c]])
  h.rod(at(.746,0,D),at(.746,0,D+.013),R*r,C,'paint',14);
}
export function astorRoom(h){
 const b=h.box;
 h.width=9.843;h.depth=28.32;h.entry=26.294;h.pitch=.161;
 h.title='礼查饭店 · 玻璃廊与孔雀厅';h.score='cathay';
 h.access=(x,z,r)=>z>=13-r?Math.abs(x)<4.572-r:z> -12.723+r;
 gallery(h);
 b(0,-.122,0,20,.244,26,teak,'wood');
 b(0,9.031,0,20,.247,26,plaster);
 b(0,4.573,-13,20,9.164,.324,wood,'wood');
 // Small parquet tiles run at right angles in successive blocks.
 for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)for(let k=0;k<4;k++){
  const a=(i+j)%2;
  b(i+(a?0:k*.25-.375),.009,j+(a?k*.25-.375:0),a?.997:.245,.017,a?.245:.997,
   [0xaa6737,0x9c5325,0xc78d55,0xb16c37][(i*4+j*7+k+122)%4],'wood');
 }
 for(const s of sides){
  b(9.929*s,4.539,0,.202,9.1,26,plaster);
  b(9.802*s,1.035,0,.186,2.039,26,walnut,'wood');
  for(const z of [-10,-5.4,-.8,3.8,8.4]){
   b(9.732*s,4.231,z,.127,4.157,3.641,greenCloth,'velvet');
   for(const t of sides)b(9.613*s,4.232,z+t*1.416,.116,4.157,.149,brass,'metal');
   h.cyl(8.412*s,3.911,z+2.22,.312,7.923,0xd6ad7a,'marble',16);
   for(const y of [.483,7.418])h.cyl(8.412*s,y,z+2.22,.426,.829,brass,'metal',16);
   h.solid(8.412*s,z+2.22,.826,.826);
   bulb(h,8.054*s,5.004,z,3.788);
  }
  for(const z of [-4.882,.082,4.559,9.175]){
   const x=7.608*s;
   h.cyl(x,.407,z,.132,.815,brass,'metal');
   h.cyl(x,.851,z,.871,.12,ivory,'paint',26);
   counterLamp(h,x,.929,z);
   h.solid(x,z,1.776,1.751);
   for(const k of sides){
    const v=z+1.222*k;
    b(x,.461,v,.538,.095,.492,blood,'velvet');
    b(x,.806,v+.219*k,.531,.618,.063,walnut,'wood');
    b(x,.817,v+.178*k,.402,.429,.057,blood,'velvet');
    for(const i of sides)for(const j of sides)b(x+.208*i,.226,v+.172*j,.048,.448,.048,dark,'wood');
    h.solid(x,v,.538,.523);
    h.actor((s>0?2:6)+(k===1?1:4),x,v,k<0?0:pi,'audience');
    h.cyl(x+.319*s,.931,z+.528*k,.096,.031,ivory);
    h.cyl(x+.319*s,.993,z+.528*k,.056,.101,ivory,'paint',10,.074);
    h.cyl(x+.319*s,1.045,z+.528*k,.062,.006,teak);
   }
  }
  b(6.662*s,.022,0,.163,.028,13.569,brass,'metal');
  b(0,.022,6.642*s,13.439,.028,.156,brass,'metal');
  b(6.302*s,8.49,0,.23,.519,25.823,pale);
  for(const z of [-8.232,0,8.232])chandelier(h,4.872*s,6.543,z,2.513,1.024);
  for(const z of [-7,3.452])h.lamp(s*3.576,5.233,z,0xffd083,27,12);
 }
 for(let i=-3;i<=3;i++)b(0,8.487,3.806*i,19.9,.619,.303,cream);
 for(const s of sides)for(let k=0;k<11;k++)
  h.cyl(s*(4.819+k*.319),3.774,-11.763+(k%2)*.127,.236,7.516,peacock,'velvet',12,.254);
 b(0,.334,-10.413,14.546,.668,5.129,teak,'wood');
 b(0,.708,-10.411,14.432,.08,5.012,blood,'velvet');
 h.solid(0,-10.414,14.55,5.131);
 for(let i=-7;i<=7;i++)feather(h,0,2.847,-12.249,i*.172,4.89,.087);
 h.ball(0,2.905,-11.959,.711,1.089,.339,peacock,'velvet');
 b(-3.768,1.464,-9.813,.761,1.591,2.396,black,'wood');
 b(-3.279,1.52,-9.813,.337,.061,2.365,black);
 for(let j=0;j<51;j++){
  const z=-10.923+j*.045;
  b(-3.282,1.558,z,.264,.034,.043,ivory);
  if(![1,5].includes(j%7))b(-3.335,1.582,z+.022,.145,.022,.026,black);
 }
 h.cyl(-2.702,1.218,-9.812,.26,.093,blood,'velvet');
 h.cyl(-2.702,.962,-9.812,.069,.457,black,'metal');
 h.cyl(-2.702,.767,-9.812,.241,.042,black);
 h.actor(0,-2.702,-9.812,-pi/2,'piano',.764);
 h.actor(15,1.179,-9.783,0,'sax',.76);
 h.cyl(1.906,1.581,-9.231,.022,1.674,black);
 h.ball(1.906,2.398,-9.234,.121,.22,.158,brass,'metal');
 stop(h,'dance','舞池',0,0,'加入舞会','随乐队共舞',[0,1.8,-9.133]);
 stop(h,'tune','乐队',0,-6.448,'换一曲','在两首原创舞曲间切换',[0,2.674,-11.154]);
 close(h,'peacock','舞台',4.396,-6.277,'看羽屏和乐台','舞台装饰与乐队为推绘',[.111,2.064,-5.245],[0,3.837,-11.579],61);
}
const cream=0xdfc498;

// One of the south-east setbacks looks down the creek. The view is from
// the same model, in the same reference frame, as a flight past the tower.
function terrace(h){
 const q=h.venue.siteCenter,y=towers[5][1];
 h.outside=true;
 h.outlook={x:q.x,z:q.z,angle:q.angle,y,omit:[q.name]};
 const tower=eraLandmark('broadway',h.night);
 tower.position.y=-y;h.root.add(tower);
 h.width=17.95;h.depth=15.313;
 h.spawn={x:11.21,z:14.54,heading:0};
 h.access=(x,z,r)=>x>6.05+r&&(x>15.69+r||z>14.018+r);
 h.title='百老汇大厦 · 十八层东南露台';
 const b=h.box;
 const guard=(x,z,dx,dz)=>{
  for(const s of [.11,.48,.961])b(x+dx/2,s,z+dz/2,Math.abs(dx)+.055,s===.11?.185:.055,Math.abs(dz)+.055,s===.11?wood:black);
  const n=Math.ceil(Math.hypot(dx,dz)/.32);
  for(let i=0;i<=n;i++){
   const w=i%4?.026:.077;
   b(x+dx*i/n,.517,z+dz*i/n,w,.903,w,black,'metal');
  }
 };
 guard(5.62,15.239,12.208,0);guard(17.828,15.239,0,-30.478);guard(5.62,-15.239,12.208,0);
 for(const s of sides){
  b(7+s*.397,1.18,14.005,.785,2.368,.19,walnut,'wood');
  b(7+s*.397,1.598,14.114,.581,1.126,.048,greenCloth);
  b(7+s*.123,1.031,14.151,.04,.385,.047,brass,'metal');
 }
 plaque(h,7,2.687,14.042,1.721,'L I F T',black);
 landing(h,'downTower','下楼',7.035,14.517,'乘客梯回大堂',1,0,-7.193,[7,1.453,13.891],0);
 close(h,'bund','外白渡桥',11.21,14.54,'从高处眺望外滩','桥上车辆和江上船只仍在通行',
  [11.21,1.727,15.426],[62,-41,151],55);
 close(h,'east','礼查饭店',16.874,1.756,'俯看黄浦路','左侧是礼查饭店，右侧是苏联领事馆',
  [18.09,1.731,1.707],[112,-49,30],61);
 close(h,'upstream','溯河西望',16.61,14.478,'看两岸船埠','顺着河道向上游看乍浦路桥和四川路桥',
  [16.834,1.777,18.782],[-174,-44,73],45);
}
const onyx=0x25231e,smoke=0x625a50,marble=0xd5c6a8;
function passengerLift(h,x){
 const b=h.box;
 b(x,2.433,-9.999,3.137,4.824,.365,smoke);
 for(const s of sides){
  b(x+1.166*s,1.813,-9.739,.16,3.626,.329,onyx);
  b(x+.539*s,1.603,-9.699,1.067,3.202,.191,walnut,'wood');
  for(let j=0;j<3;j++)b(x+s*(.134+j*.122),1.591,-9.587,.028,3.188,.038,brass,'metal');
  b(x+s*.618,1.608,-9.587,.064,.478,.084,brass,'metal');
 }
 for(let j=0;j<4;j++)b(x,3.266+j*.11,-9.662,2.794-.203*j,.1,.263,j%2?onyx:brass,'metal');
 b(x,4.003,-9.716,1.726,.604,.235,onyx);
 const pt=(i,r)=>[x+r*Math.sin(i*.248),3.791+r*Math.cos(i*.248),-9.569];
 for(let i=-5;i<=5;i++)h.rod(pt(i,.31),pt(i,.427),.021,ivory);
 h.rod(pt(0,0),pt(-4,.333),.029,brass,'metal');
 for(let j=0;j<2;j++)h.ball(x+1.429,1.311+j*.128,-9.779,.044,.044,.027,j?milk:gold,j?'glow':'metal');
}
export function broadwayRoom(h){
 if(h.level===18)return terrace(h);
 h.title='百老汇大厦 · 公寓大堂';
 h.width=8.233;h.depth=9.55;h.entry=8.77;h.pitch=.071;
 const b=h.box;
 b(0,-.079,0,16.92,.156,20.7,onyx);
 b(0,5.227,0,16.92,.352,20.7,marble);
 for(let i=-8;i<=8;i++)for(let j=-10;j<=10;j++){
  const a=Math.abs(i),c=Math.abs(j),p=a===4||c===9;
  const tile=p?marble:a>4?0xb8aa90:(i+j)%2?0x4b3a2c:0x392c23;
  b(.99*i,.002,.99*j,.981,.009,.981,tile);
 }
 for(const s of sides){
  b(8.386*s,2.589,0,.328,5.188,20.731,marble);
  b(0,2.579,10.319*s,16.9,5.212,.318,marble);
  for(const y of [.16,4.586]){
   b(8.111*s,y,0,.245,.3,20.36,onyx);
   b(0,y,10.064*s,16.5,.3,.245,onyx);
  }
  for(let k=-2;k<=2;k++){
   const z=k*4.067;
   b(s*7.928,2.385,z,.756,4.77,.929,ivory);
   for(let j=0;j<3;j++)b(s*7.91,4.242+j*.181,z,.815+j*.217,.176,1.032+j*.268,j===1?brass:marble);
   h.solid(7.92*s,z,.78,.977);
  }
  for(const z of [-6.07,-2.033,2.033,6.07]){
   b(s*8.076,2.246,z,.316,3.912,2.633,teak,'wood');
   b(s*7.876,2.302,z,.125,3.421,2.375,greenCloth);
   for(let j=-1;j<=1;j++)b(s*7.77,2.331,z+j*.583,.087,3.448,.056,brass,'metal');
   b(s*7.762,3.21,z,.088,.094,2.374,brass,'metal');
  }
  for(let k=0;k<3;k++)b(s*(3.398+k*.264),4.953-.129*k,0,.297,.232,20.426,k===1?brass:ivory);
  pot(h,6.728*s,0,-8.654,.473);h.solid(6.73*s,-8.65,.876,.876);
  passengerLift(h,s*3.927);
 }
 for(const z of [-6.65,0,6.65]){
  for(const s of sides)b(0,4.799,z+s*3.322,7.956,.447,.321,plaster);
  for(let j=0;j<4;j++){
   const r=.344+.141*j,y=3.43+j*.298;
   h.cyl(0,y,z,r,.286,milk,'glow',8,r+.131);
   h.cyl(0,y+.146,z,r+.154,.055,brass,'metal',8);
  }
  h.cyl(0,4.751,z,.103,.725,brass,'metal');
  h.lamp(0,3.149,z,0xffdc9b,24,8.65);
 }
 passengerLift(h,0);
 b(0,4.584,-9.613,6.18,.764,.194,onyx);
 h.sign(0,4.582,-9.509,5.96,.64,'BROADWAY   MANSIONS',ivory,onyx);
 desk(h,-4.891,1.37,4.343,1.061,1.103,teak);
 b(-4.89,.508,1.88,4.283,1.018,.166,walnut,'wood');
 for(let j=-2;j<=2;j++)b(-4.891+j*.846,.506,1.981,.716,.792,.056,teak,'wood');
 counterLamp(h,-6.373,1.104,1.31);clock(h,-5.16,3.449,-.589,.476);
 b(-5.156,1.998,-.932,3.278,3.978,.556,teak,'wood');h.solid(-5.156,-.932,3.278,.556);
 for(let j=0;j<5;j++)for(let k=0;k<7;k++){
  const x=-6.46+.435*k,y=1.299+j*.334;
  b(x,y,-.643,.394,.289,.153,dark);
  if((j+k)%3)b(x,y-.102,-.557,.337,.055,.084,ivory);
  b(x,y-.128,-.473,.127,.071,.021,brass,'metal');
 }
 for(const s of sides){
  b(-4.376+.215*s,1.122,1.478,.418,.042,.579,ivory);
  for(let j=0;j<10;j++)b(-4.376+.215*s,1.146,1.241+j*.052,.36,.004,.006,smoke);
 }
 h.cyl(-3.373,1.163,1.463,.147,.092,onyx);
 h.ball(-3.373,1.234,1.463,.12,.098,.12,brass,'metal');
 h.actor(3,-5.47,.347,0,'clerk');
 desk(h,5.362,2.37,2.739,1.01,.743);
 teapot(h,5.629,.745,2.38);
 h.actor(6,5.21,1.344,0,'guest');
 h.actor(1,3.666,-5.846,pi,'guest');
 pot(h,6.751,0,4.781,.468);h.solid(6.751,4.781,.872,.872);
 landing(h,'upTower','登露台',0,-7.302,'乘客梯去十八楼',18,11.21,14.54,[0,2,-9.84],0);
 close(h,'register','登记处',-4.363,3.19,'查看住客登记簿','钥匙柜和登记簿按同期公寓陈设推绘',
  [-3.213,1.639,2.659],[-4.897,1.363,.867],49);
 close(h,'dial','层显盘',-3.96,-7.276,'看客梯指针','铜饰格门与扇形指针盘',
  [-4.947,1.546,-6.474],[-3.821,2.939,-9.68],55);
}
