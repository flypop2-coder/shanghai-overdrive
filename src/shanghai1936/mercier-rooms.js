// Rooms are interpretive stage sets. Only the view through the steel
// casements is shared directly with the outdoor simulation, at full scale.
import {angle,point,cathayYaw} from './mercier-plan.js';
import {shell,landing,close,plaque} from './east-rooms.js';
import {gridWindow} from './market.js';
import {bulb,clock,counterLamp,desk,pot,teapot,stop,moving,sides,brass,walnut,ivory} from './fittings.js';

const pi=Math.PI,tau=2*pi,ink=0x1f2629,green=0x15483d,plum=0x66232f,wood=0x713f25,
 paper=0xf6e7c8,silver=0xc3c8c7,gilt=0xd5a454,blue=0x304564,red=0xa03732,amber=0xffdf95;
function chairs(h,x,z,w,c){
 h.solid(x,z,w,1.098);
 h.box(x,.436,z,w,.349,1.064,c,'velvet');
 h.box(x,.767,z-.478,w,.782,.283,c,'velvet');
 for(const s of sides){
  h.box(x+s*(w*.5-.129),.673,z,.252,.358,1.043,c,'velvet');
  for(const k of sides)h.cyl(x+s*(w*.5-.167),.131,z+k*.383,.061,.309,walnut,'wood');
 }
}
function tea(h,x,z,y){
 teapot(h,x,y,z);
 for(const s of sides){
  h.cyl(x+s*.489,y+.024,z,.153,.024,ivory);
  h.cyl(x+s*.489,y+.083,z,.081,.103,ivory,'paint',16,.104);
  h.cyl(x+s*.489,y+.136,z,.084,.008,0x753313);
 }
}
function stair(h){
 const b=h.box;
 h.solid(0,-5.61,5.69,4.55);
 for(let j=0;j<13;j++){
  const z=-3.609-j*.319,y=.168*(j+1);
  b(0,y/2,z,5.376,y,.324,0xb8aa97,'marble');
  b(0,y+.012,z,3.546,.037,.316,plum,'velvet');
  b(0,y-.065,z+.17,3.546,.167,.031,plum,'velvet');
  b(0,y-.02,z+.191,3.57,.021,.044,gilt);
  for(const s of sides)h.cyl(s*2.581,y+.557,z,.057,1.134,brass,'metal',8);
 }
 for(const s of sides){
  const X=s*2.581;
  h.rod([X,1.249,-3.543],[X,3.357,-7.485],.091,walnut,'wood');
  h.ball(X,1.441,-3.543,.162,.162,.162,gilt,'metal');
 }
 b(0,3.829,-7.746,5.235,3.41,.148,wood,'wood');
 for(let i=-5;i<=5;i++)gridWindow(h,i*.432,3.933,-7.607,.323,2.74,true);
}
function dome(h){
 // A leaded ellipse of petal-shaped cells. Geometry sits below the
 // plaster reveal, so the colours stay clear even without a texture map.
 const shades=[0x2b586a,0xe9b464,0x9e4231,0x588076,0xf9e6ab,0x2d5f86];
 const pt=(a,r,d=0)=>[4.877*r*Math.cos(a),7.4+.674*(1-r*r)+d,7.866*r*Math.sin(a)];
 const n=64;
 for(let i=0;i<n;i++){
  const a=tau*i/n,b=tau*(i+1)/n;
  for(let j=0;j<6;j++){
   const end=(k,t)=>[0,.165,.368+.11*(k%2),.646+.061*(k%2),.808,.888,1][t];
   const p=pt(a,end(i,j)),q=pt(a,end(i,j+1)),r=pt(b,end(i+1,j+1)),s=pt(b,end(i+1,j));
   h.quad(p,q,r,s,shades[[1,4,3+(i>>1)%3,2,0,1][j]],'glow');
   h.rod(q,r,j===5?.13:.029,j===5?gilt:ink,'paint',6);
   if(i%2===0||j>2)h.rod(p,q,.028,ink,'paint',6);
  }
 }
 for(const s of sides)for(const u of [6.944,9.333])for(const z of [-8,-4,0,4,8]){
  const x=s*u;
  bulb(h,x,6.817,z,1.24,1.31);
  h.cyl(x,6.852,z,.437,.21,gilt,'metal',12,.318);
 }
}
function ballroom(h){
 h.title='法国总会 · 二楼舞厅';h.score='cathay';
 h.width=10.73;h.depth=13.532;h.entry=11.4;h.pitch=.158;
 const b=h.box;
 b(0,8.365,0,22,.353,27.76,paper);
 b(0,-.099,0,22,.192,27.72,wood,'wood');
 for(let i=-19;i<=19;i++)for(let j=-8;j<=8;j++)
  b(j*1.181,-.022,i*.619,1.169,.052,.606,[0x996039,0x975934,0x945737,0x9a613a][(i*3+j*7+120)%4],'wood');
 for(const s of sides){
  b(s*10.99,4,0,.34,8.28,27.68,ivory);
  b(0,4,13.735*s,22,8.28,.247,ivory);
  for(const z of [-10,-6,-2,2,6,10]){
   const x=s*10.76;
   for(let k=-1;k<=1;k++){
    b(x,3.161,z+k*.846,.103,5.505,.799,h.night?0x384153:0x93b3c3);
    for(let i=-2;i<=2;i++)b(x-s*.086,3.168+i*.872,z+k*.846,.093,.056,.815,ink);
   }
   for(const k of sides){
    b(x-s*.12,3.14,z+k*1.286,.31,5.87,.344,gilt);
    b(x-s*.3,4.045,z+k*1.649,.593,7.51,.531,paper,'marble');
    b(x-s*.381,2.068,z+k*1.645,.614,.159,.74,gilt);
   }
  }
  for(const y of [.227,6.284,7.424,7.795])b(s*10.436,y,0,.844,.192,27.382,gilt);
  for(const x of [5.64,7.173])b(x*s,.019,0,.083,.023,25.012,gilt);
  for(const z of [-6,1.4,8.9]){
   const x=s*8.573;h.solid(x,z,2.18,2.191);
   h.cyl(x,.452,z,1.083,.897,ivory,'paint',28,.904);h.cyl(x,.911,z,1.064,.068,paper,'paint',24);
   for(let i=0;i<5;i++){
    const a=tau*i/5;
    h.cyl(x+.743*Math.cos(a),.968,z+.743*Math.sin(a),.177,.035,ivory);
   }
   pot(h,x,.977,z,.177);
   h.actor(s<0?3:4,x-s*1.066,z+1.407,pi);
  }
 }
 for(let i=-12;i<=12;i++)h.cyl(i*.722,3.505,-13.266,.49,7.203,i%2?plum:red,'velvet',12,.337);
 b(0,.249,-11.521,14,.508,3.957,walnut,'wood');
 b(0,.516,-11.521,14,.088,3.974,brass,'metal');h.solid(0,-11.71,14.1,4.32);
 plaque(h,0,4.557,-12.561,7.873,'C E R C L E   S P O R T I F',green);
 b(-3.964,1.464,-11.851,3.621,1.85,1.042,ink);
 b(-3.964,1.491,-11.176,3.421,.082,.424,ivory);
 for(let k=0;k<34;k++)b(-5.575+k*.096,1.537,-11.223,.033,.047,.199,ink);
 for(const x of [3.661,4.378])h.cyl(x,1.214,-10.514,.316,.584,red,'paint',16);
 h.actor(7,-4.01,-10.534,pi,'piano',.561);
 h.actor(3,4.027,-11.201,0,'drums',.561);h.actor(0,.241,-10.767,0,'sax',.561);
 for(const s of sides)gridWindow(h,s*1.11,2.35,13.522,2.074,4.578,false);
 dome(h);
 landing(h,'foyer','下楼',0,12.17,'回到门厅',1,0,-2.334,[0,1.78,13.5],0);
 stop(h,'dance','舞池',0,1.6,'与舞伴共舞','跟随乐队起舞。',[0,1.8,-11.121]);
 stop(h,'tune','点曲',0,-7.986,'请乐队换一首','由乐队演奏两首原创舞曲。',[0,1.8,-11.2]);
 close(h,'glass','玻璃顶',3.979,5.278,'仰看彩色玻璃天花','椭圆天花以彩色分格和金色边饰推绘，花纹为示意。',[0,1.682,8.981],[0,7.441,1.71],74);
 close(h,'trio','乐台',3.493,-7.68,'看小乐队演奏','舞台与编制按当时舞厅的用途布置。',[2.528,2.463,-6.535],[-.085,1.773,-11.39],68);
}
export function cercle(h){
 if(h.level===2)return ballroom(h);
 h.title='法国总会 · 门厅';
 shell(h,8.21,8.16,6.442,0xe7dbc1);
 const b=h.box;
 b(0,.017,1.274,3.61,.029,9.134,plum,'velvet');
 stair(h);
 for(const s of sides){
  for(const x of [3.459,6.673])for(const z of [-3.586,4.247]){
   h.cyl(s*x,3.172,z,.298,6.37,ivory,'marble',16,.251);
   for(const y of [.187,5.935,6.205])h.cyl(s*x,y,z,.407,.246,brass,'metal');
  }
  chairs(h,s*5.194,5.651,2.401,green);
  pot(h,s*4.195,0,-6.338,.614);
 }
 plaque(h,0,5.786,-7.336,5.41,'SALLE DES FÊTES');
 clock(h,0,4.262,-7.232,.678);
 desk(h,-5.204,1.429,3.337,1.08,1.079);
 h.actor(4,-5.593,.394,0,'clerk');
 for(let k=0;k<8;k++){
  b(-6.558+k*.365,1.781,-.859,.342,1.397,.332,[ink,green,wood,blue][k%4],'velvet');
  h.cyl(-6.558+k*.365,2.653,-.859,.191,.092,wood);
 }
 counterLamp(h,-4.217,1.092,1.531);
 plaque(h,-5.251,2.994,-.799,3.068,'VESTIAIRE');
 desk(h,5.534,1.168,2.792,1.17,.889);tea(h,5.534,1.168,.891);
 h.actor(3,5.13,.084,.16);
 landing(h,'salon','上楼',0,-2.417,'登楼赴舞会',2,0,11.29,[0,2,-6.5]);
 stop(h,'cloak','寄衣',-5.06,2.868,'寄存外衣','领取寄衣牌。',[-5.3,1.363,1.44],{
  use:({receipt,book})=>{book.coat=!book.coat;receipt('CERCLE SPORTIF FRANÇAIS','衣 帽 間　·　〇 三 七',book.coat?'已寄存　·　遊戲擬件':'已取回　·　遊戲擬件');}
 });
 close(h,'tea','茶桌',5.588,2.514,'看茶具','旁边的楼梯通往二楼舞厅。',[5.69,1.669,2.79],[5.466,.986,1.271],52);
 close(h,'clock','座钟',2.097,-2.296,'看楼梯上的钟面','门厅与折返楼梯按会所用途推绘。',[.662,3.287,-4.793],[0,4.264,-7.23],53);
}

// Use the actual exterior camera transform. A window is an opening in
// the room geometry, so moving to either side changes the outside view.
function windows(h,W,D,H,front,yaw,y,omit,street=false){
 h.width=W-.14;h.depth=D-.14;h.pitch=.011;
 h.spawn={x:0,z:-D+1.7,heading:0};
 const a=angle+yaw;
 h.outside=true;
 h.outlook={x:front.x-D*Math.sin(a),z:front.z-D*Math.cos(a),angle:a,y:y+.085,omit:[omit]};
 const b=h.box;
 b(0,-.091,0,2*W,.182,2*D,street?0xb18c65:0x75523c,street?'marble':'wood');
 b(0,H+.091,0,2*W,.183,2*D,ivory);
 b(0,H/2,-D,2*W,H,.182,paper);
 b(0,1.347,-D+.14,1.792,2.741,.192,walnut,'wood');
 for(const s of sides){
  b(W*s,H/2,0,.192,H,D*2,paper);
  b(W*s-s*.148,.458,0,.139,.954,D*2,walnut,'wood');
  for(const y of [.126,.941,H-.172])b((W-.199)*s,y,0,.168,.103,D*2,brass);
  for(const z of [-D+.572,-D*.414,D*.414,D-.593])b((W-.186)*s,H*.5,z,.217,H,.163,walnut,'wood');
  bulb(h,W*s*.56,H-.61,.74,.581,1.11);
  b(.161*s,1.114,.092-D+.183,.063,.291,.086,brass);
 }
 const sill=street?.316:.724;
 b(0,sill/2,D,2*W,sill,.281,walnut,'wood');
 b(0,H-.299,D,2*W,.622,.298,ivory);
 b(0,sill,D,2*W,.105,.588,ivory,'marble');
 for(let k=-6;k<=6;k++){
  const x=k*W/6;
  b(x,H/2,D-.081,k%3===0?.138:.051,H,.189,ink);
  if(k%3===0)b(x,H/2,D-.193,.037,H,.032,brass);
 }
 for(const y of [sill,H-1.12,H-.581])b(0,y,D-.091,2*W,.077,.193,ink);
 for(const s of sides)for(let k=0;k<6;k++)h.cyl(s*(W-.138-k*.131),H*.491,D-.299+.088*Math.cos(pi*k),.119,H*.936,street?plum:green,'velvet',8,.147);
}
function sideboard(h,x,z){
 const b=h.box;
 h.solid(x,z,1.112,3.367);
 b(x,1.226,z,1.069,2.463,3.3,walnut,'wood');
 const d=x<0?1:-1;
 for(let i=0;i<4;i++){
  b(x+d*.573,.736+i*.454,z,.287,.057,3.324,wood,'wood');
  for(let k=0;k<17;k++){
   const H=.282+.092*Math.abs(Math.sin(i+k));
   b(x+d*.587,.783+H/2+i*.454,z+(k-8)*.177,.228,H,.161,[plum,blue,green,wood,ink][(i*7+k)%5]);
   b(x+d*.705,.883+i*.454,z+(k-8)*.177,.029,.022,.149,brass);
  }
 }
}
export function mansions(h){
 const a=cathayYaw;
 windows(h,6.237,5.07,3.638,point(49+10*Math.sin(a),31+10*Math.cos(a)),a,28.374,'华懋公寓');
 h.title='华懋公寓 · 临园起居室';
 const b=h.box;
 sideboard(h,-5.533,.14);
 chairs(h,-3.034,-2.08,2.671,green);
 desk(h,-3.033,-.43,1.983,.902,.586);tea(h,-3.033,-.43,.59);
 b(-3.067,.019,-.696,3.686,.026,4.427,plum,'velvet');
 for(const s of sides)b(-3.036+s*1.721,.039,-.693,.067,.012,4.252,gilt);
 desk(h,3.67,1.81,2.759,1.38,.88);
 const x=3.646,z=1.812;
 counterLamp(h,x+.772,.884,z+.231);
 for(let i=0;i<4;i++){
  const X=x-.33-.04*i,Z=z-.032*i;
  b(X,.888+.005*i,Z,.81,.007,.55,paper);
  b(X,.911,Z+i*.044,.52-.033*i,.008,.014,ink);
 }
 b(x-.296,.917,z+.191,.584,.013,.025,ink);
 b(x+.094,.908,z-.319,.333,.016,.448,red,'velvet');
 b(x+.094,.923,z-.319,.224,.014,.065,brass);
 pot(h,-4.681,0,4.216,.513);
 desk(h,3.426,-3.853,2.983,1.001,.986);
 b(3.696,1.422,-3.813,1.467,.894,.689,wood,'wood');
 b(3.695,1.574,-3.449,1.291,.426,.062,ink);
 for(let i=-6;i<=6;i++)b(3.695+i*.094,1.578,-3.409,.027,.395,.038,brass);
 for(const s of sides)h.ball(3.69+.498*s,1.196,-3.37,.076,.076,.057,ink);
 h.actor(2,-3.676,3.018,.52);
 close(h,'steel','临窗',.14,4.116,'从高处看街坊','窗外沿用正在运行的街景。楼层选取和家具摆设为推绘。',[.424,1.702,4.716],[.376,-2.947,15.41],68);
 close(h,'journal','读信',3.512,.422,'看桌上来信','临窗摆放书桌，桌上是住户的来信和日记。',[3.416,1.698,.877],[3.663,.893,1.824],56);
 close(h,'porcelain','茶具',-2.879,.679,'看青花茶壶','长沙发前的小茶几上摆着一套青花茶具。',[-2.669,1.252,.618],[-3.037,.619,-.443],52);
 close(h,'record','收音机',3.531,-2.316,'打开收音机','播放一段为游戏编写的乐曲。',[3.417,1.571,-2.371],[3.697,1.431,-3.62],57);
}
export function grosvenor(h){
 windows(h,8.384,7.175,5.42,point(91.77,188.23),-pi/4,.013,'峻岭公寓',true);
 h.title='峻岭公寓 · 门厅';
 const b=h.box;
 for(const s of sides){
  for(const z of [-4.513,3.52]){
   b(s*4.072,2.731,z,.751,5.486,.746,green,'marble');
   for(const y of [.248,4.938,5.211])b(s*4.072,y,z,.977,.186,1.029,brass,'metal');
  }
  for(let i=0;i<3;i++)b(s*(2.74+.108*i),.017,0,.048,.013,14.334,ink);
  pot(h,s*6.768,0,5.446,.672);
  const x=4.681*s;
  b(x,1.999,-6.834,3.421,4.016,.49,green,'marble');
  for(const d of sides)b(x+d*.667,1.688,-6.566,1.295,3.372,.116,brass,'metal');
  for(let j=-9;j<=9;j++)b(x+j*.141,1.677,-6.462,.043,3.143,.028,wood);
  plaque(h,x,3.663,-6.484,1.88,'L I F T');
 }
 desk(h,-6.074,.186,2.88,1.348,1.082);
 h.actor(3,-6.414,-1.104,0,'clerk');
 counterLamp(h,-6.977,1.083,.088);
 b(-6.222,2.143,-2.183,3.461,2.662,.354,walnut,'wood');h.solid(-6.222,-2.183,3.461,.355);
 for(let i=-3;i<=3;i++)for(let j=0;j<5;j++){
  const x=-6.222+i*.471,y=1.188+j*.484;
  b(x,y,-1.987,.391,.381,.113,ink);
  b(x,y-.113,-1.91,.37,.062,.07,brass);
  if((j*19+i)%3===0)b(x,y,-1.837,.268,.147,.031,paper);
 }
 chairs(h,6.158,.071,2.988,plum);
 plaque(h,0,3.793,-6.651,4.36,'GROSVENOR HOUSE');
 clock(h,0,3,-6.633,.433);
 close(h,'arrival','南园',.4,5.711,'望向花园','越过花园便是霞飞路。',[-.675,1.622,7.15],[-1.35,.966,20],63);
 close(h,'letters','信格',-5.643,1.688,'看信件格','门房代收住户的信件。格口数量为示意。',[-5.517,2.211,.219],[-6.19,2.152,-1.887],69);
 close(h,'cage','客梯',4.695,-5.12,'看客梯门','金属门扇与厅内石材按装饰艺术风格绘制。',[4.432,1.421,-2.762],[4.681,1.881,-6.374],64);
}


const cloth=[['石榴红',0x963124],['孔雀绿',0x154c45],['黛蓝',0x273b64]];
function dress(h,x,z,c){
 h.cyl(x,.066,z,.493,.129,walnut,'wood',22);
 h.cyl(x,1.118,z,.049,2.23,brass,'metal');
 h.cyl(x,1.19,z,.613,1.27,c,'velvet',24,.213);
 h.cyl(x,2.023,z,.216,.457,c,'velvet',24,.329);
 h.ball(x,2.249,z,.433,.177,.239,c,'velvet',20);
 h.cyl(x,2.414,z,.135,.274,paper,'paint',16,.102);
 h.cyl(x,1.794,z,.238,.091,brass,'metal');
 for(const s of sides){
  h.rod([x+s*.304,2.273,z],[x+s*.42,1.679,z],.146,c,'velvet',13,.082);
  h.rod([x+s*.128,2.359,z-.187],[x,2.008,z-.28],.027,paper);
 }
}
export function modes(h){
 windows(h,5.321,4.747,4.286,point(11,116.34),-pi/2,0,'茂名公寓',true);
 h.title='时装沙龙 · 裁衣间';
 h.spawn={x:-1.71,z:-3.468,heading:.341};
 const b=h.box;
 sideboard(h,-4.601,-1.418);
 for(const s of sides){
  dress(h,3.598*s,3.431,s<0?blue:green);
  h.solid(3.598*s,3.431,1.192,1.187);
 }
 for(let j=0;j<6;j++)for(let i=0;i<4;i++){
  const y=.651+j*.47,x=2.512+i*.608;
  h.rod([x,y,-4.497],[x,y,-3.614],.214,[plum,blue,green,wood,paper,ink][(i+j*7)%6],'velvet',16);
  h.rod([x,y,-3.756],[x,y,-3.566],.062,ivory);
  if(!i)b(3.42,y-.226,-4.138,2.633,.048,1.124,walnut,'wood');
 }
 h.solid(3.42,-4.138,2.763,1.128);
 plaque(h,0,3.414,-4.373,4.42,'SALON DES MODES',plum);
 desk(h,2.571,-1.296,3.324,1.558,.941);
 h.actor(4,3.146,-2.545,.417,'clerk');
 for(let i=0;i<3;i++){
  const x=1.757+i*.782;
  b(x,.982,-1.153,.691,.069,.948,cloth[i][1],'velvet');
  for(let k=0;k<5;k++)b(x-.281+k*.141,1.028,-1.153,.015,.012,.934,brass);
  moving(h,.014,0,-2.313,g=>dress(g,0,0,cloth[i][1]),(root,t,dt,{book})=>{
   root.visible=(book.fabric??0)===i;
  });
  if(!i)h.solid(.014,-2.313,1.238,1.217);
 }
 desk(h,-2.399,1.408,3.723,1.362,.929);
 b(-1.605,.951,1.429,1.162,.038,.747,paper);
 for(let j=0;j<14;j++)b(-2.058+j*.067,.979,1.378+.202*Math.cos(j*.34),.062,.012,.025,ink);
 b(-2.967,.966,1.436,1.053,.088,.527,ink);
 b(-3.241,1.231,1.461,.194,.488,.218,ink);
 b(-2.957,1.442,1.446,.813,.172,.214,ink);
 b(-2.595,1.342,1.446,.117,.33,.162,ink);
 b(-2.888,1.445,1.333,.361,.035,.019,brass);
 h.cyl(-2.983,1.623,1.439,.066,.193,red);
 let stitch=-100;
 moving(h,-2.606,1.156,1.443,g=>g.cyl(0,0,0,.013,.191,silver,'metal'),(root,t)=>{
  root.position.y=1.155+(t-stitch<4.8?.083*Math.cos((t-stitch)*28):0);
 });
 moving(h,-3.412,1.456,1.436,g=>{
  for(let j=0;j<14;j++){
   const at=i=>[0,.239*Math.sin(i*pi/7),.239*Math.cos(i*pi/7)];
   g.rod(at(j),at(j+1),.031,ink);
   if(!(j%2))g.rod([0,0,0],at(j),.018,brass);
  }
 },(root,t)=>{if(t-stitch<4.8)root.rotation.x=(t-stitch)*28;});
 close(h,'patterns','纸样',-1.321,.151,'描下衣裙纸样','纸样与店内装饰为推绘。先在布样桌上选料，再缝制。',[-1.275,1.783,.774],[-1.673,.961,1.466],55,{
  use:({book,inspect})=>{book.pattern=true;inspect();}
 });
 stop(h,'swatch','换布料',2.042,.048,'选择下一块布料','选好的颜色会显示在店内的试衣架上。',[2.622,.939,-1.021],{
  use:({book,message})=>{book.fabric=((book.fabric??-1)+1)%3;book.sewn=false;message('已选'+cloth[book.fabric][0]+'　·　试衣架已换色');}
 });
 close(h,'sew','缝纫机',-3.185,.211,'转动缝纫机手轮','针杆随手轮转动。完成后可在柜台取订衣单。',[-3.982,1.689,.736],[-2.93,1.211,1.423],55,{
  use:({book,message,inspect,t})=>{
   if(!book.pattern||book.fabric==null){message('先看纸样并选好布料');return;}
   stitch=t;book.sewn=true;inspect();
  }
 });
 stop(h,'bill','订衣单',4.15,-.063,'取订衣单','先看纸样、选布料并缝制。',[3.449,1.169,-1.873],{
  use:({book,message,receipt})=>{
   if(!book.sewn){message('请先完成裁制');return;}
   receipt('SALON DES MODES','訂 衣 單　·　遊 戲 擬 件',cloth[book.fabric][0]+'　洋裝壹襲');
  }
 });
}
