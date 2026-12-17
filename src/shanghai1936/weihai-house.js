import {shell,plaque,close,landing} from './east-rooms.js';
import {sides,brass,black,ivory,walnut,desk,clock,counterLamp,teapot,casement,pot,bulb,moving} from './fittings.js';

const red=0x862a2a,indigo=0x254167,oak=0x865033,green=0x244335,pale=0xf2e5cf,clay=0x874739,stone=0xbcb2a4,pi=Math.PI;
export function books(h,x,y,z,n=10){
 for(let i=0;i<n;i++){
  const w=.363-(i%3)*.018,H=.033+.052*i;
  h.box(x,y+H,z,w,.033,.261,ivory);
  h.box(x,y+H+.022,z,w+.014,.011,.277,[red,green,indigo][i%3]);
  h.box(x,y+H,z+.13,w,.048,.022,[red,green,indigo][i%3]);
  h.box(x,y+H,z+.144,.121,.024,.01,brass);
 }
}
function lattice(h,x,z,W,H){
 for(let i=0;i<9;i++)h.box(x+W*(i/8-.5),H/2,z,.061,H,.091,walnut,'wood');
 for(let j=0;j<9;j++)h.box(x,H*j/8,z,W,.047,.094,walnut,'wood');
 for(const s of sides)h.box(x+s*.397*W,H*.5,z,.092,H,.126,oak,'wood');
}
function chair(h,x,z,turn=1){
 const b=h.box;
 h.solid(x,z,.572,.582);
 b(x,.446,z,.568,.097,.584,walnut,'wood');
 b(x,.907,z+.244*turn,.563,.394,.082,oak,'wood');
 for(const k of sides)for(const v of sides){
  const H=v===turn?.971:.433;
  b(x+k*.23,H/2,z+v*.238,.049,H,.062,walnut);
 }
}
export function abacus(h,x,y,z,activity){
 const b=h.box;
 b(x,y+.029,z,.973,.041,.471,walnut,'wood');
 b(x,y+.11,z-.083,.935,.062,.03,oak);
 for(const k of sides){
  b(x+.475*k,y+.081,z,.027,.121,.498,oak,'wood');
  b(x,y+.081,z+.237*k,.963,.118,.037,oak,'wood');
 }
 for(let j=0;j<13;j++){
  const X=x+(j-6)*.0716;
  b(X,y+.094,z,.012,.018,.453,brass);
  for(let i=0;i<2;i++)h.ball(X,y+.095,z-.19+.047*i,.035,.033,.021,black);
  for(let i=0;i<5;i++)if(j!==10||i<3)h.ball(X,y+.095,z+.193-i*.045,.035,.032,.021,j%3?black:red);
 }
 moving(h,x+.2864,y+.095,z+.058,k=>{
  for(let i=0;i<2;i++)k.ball(0,0,-.045*i,.035,.033,.021,black);
 },(o,t,dt,state)=>{
  const d=state.activity===activity?Math.min(1,(state.elapsed||0)*1.4):0;
  o.position.z=z+.058-.074*(1-Math.cos(pi*d))*.5;
 });
}
function frontCourt(h){
 const b=h.box;
 h.width=7.32;h.depth=15.73;h.entry=14.282;h.sky=h.night?0x1e2c41:0xaad4f5;h.pitch=.101;
 b(0,-.137,0,15,.275,32,stone,'marble');
 for(const s of sides){
  b(s*7.479,3.822,0,.39,7.664,32,clay,'brick');
  b(0,3.811,s*15.869,15,7.651,.354,pale);
  b(s*5.831,3.984,0,3.023,.277,31.969,walnut,'wood');
  for(const z of [-11,-6,-1,4,9,14]){
   h.cyl(s*4.375,1.927,z,.139,3.926,0x662921,'wood');
   h.cyl(s*4.375,.267,z,.202,.519,stone,'marble');
   b(s*5.722,3.571,z,3.067,.196,.293,walnut,'wood');
   if(z<12)casement(h,7.183*s,2.006,z+2.432,3.845,2.281,h.night,-s);
  }
  for(const z of [9.015,1.913,-3.163]){
   b(s*3.279,1.906,z,3.517,3.813,.19,pale);h.solid(s*3.279,z,3.517,.19);
   lattice(h,s*3.259,z+.161,3.504,3.422);lattice(h,s*3.259,z-.161,3.504,3.422);
   b(s*3.271,5.714,z,6.971,3.821,.315,clay,'brick');
   casement(h,3.294*s,5.724,z+.217,3.33,2.128,h.night);
  }
  for(const z of [-9.433,5.451])bulb(h,s*2.447,2.927,z,1.127,1.284);
  pot(h,s*2.972,0,12.363,.593);
  h.cyl(s*2.842,.75,11.014,.441,1.5,green,'paint',14,.511);
  h.cyl(s*2.842,1.512,11.014,.477,.033,black);
 }
 for(const [z,D]of [[5.454,7.445],[-9.427,12.917]]){
  b(0,3.978,z,14.968,.208,D,walnut,'wood');
  b(0,.012,z,14.832,.023,D,oak,'wood');
  for(const s of sides)b(0,3.729,z+s*D/2,14.81,.23,.342,walnut,'wood');
  b(0,7.682,z,15.162,.309,D+.282,0x4b4643);
 }
 b(0,1.785,15.514,3.061,3.579,.219,black,'wood');
 for(const s of sides)b(1.634*s,1.883,15.367,.227,3.766,.319,stone);
}
export function zhangHall(h){
 h.title='张园 · 七十二支弄一号';
 frontCourt(h);
 for(const s of sides){
  desk(h,2.91*s,5.538,1.328,1.203);
  teapot(h,2.91*s,.844,5.538);
  for(const k of sides)chair(h,2.91*s,5.538+k*1.113,k);
  pot(h,s*2.779,0,-.557,.592);
  for(let row=0;row<4;row++)for(let j=0;j<2;j++){
   const x=s*(1.524+1.681*j),z=-5.023-row*1.612;
   desk(h,x,z,1.31,.586,.732);
   chair(h,x,z+.649);books(h,x-.213,.738,z,2);
   h.box(x+.318,.774,z,.36,.03,.263,ivory);
  }
 }
 const b=h.box;
 b(0,2.238,-15.551,7.212,2.442,.133,walnut);
 b(0,2.229,-15.467,7.037,2.29,.073,0x1b3530);
 h.sign(0,2.63,-15.408,5.471,.537,'算  術      一 九 三 六 年',ivory,0x1b3530);
 h.sign(0,1.918,-15.399,3.338,.527,'一  十  百  千  萬',ivory,0x1b3530);
 plaque(h,0,3.663,9.286,2.956,'堂   客',green);
 desk(h,0,-12.855,3.237,1.149,.891);
 abacus(h,.288,.898,-12.681,'count');books(h,-.918,.897,-12.732,6);
 h.actor(2,-2.413,-13.312,0,'clerk');
 close(h,'skywell','天井',0,11.758,'回看石库门','由门头进入天井，沿两侧廊道可到客堂和后进。',[2.661,1.686,9.994],[-.653,2.113,14.077],68);
 close(h,'guests','客堂',.693,5.418,'看客堂茶几','一九二八年建成的三开间公馆，西宅和东宅之间有一条辅弄。',[.288,1.432,6.784],[3.243,1.092,5.262],57);
 close(h,'school','课室',0,-4.126,'看后进课室','三十年代中后期这里曾租作私立学校。具体入驻月份未定，课堂为当时教学的推绘。',[.387,1.868,-3.792],[0,1.411,-12.641],71);
 close(h,'count','算盘',.319,-11.502,'试拨算盘','上珠一颗当五，下珠一颗当一。看两颗下珠靠梁。',[.312,1.715,-12.162],[.273,.945,-12.752],50);
}

function divider(h,x){
 for(const z of [-6.346,6.346]){
  h.box(x,2.327,z,.412,4.677,8.686,ivory);
  h.solid(x,z,.414,8.686);
  for(let i=0;i<8;i++)h.box(x,2.092,z+i-3.5,.468,4.197,.126,walnut);
 }
 h.box(x,4.218,0,.52,.674,4.491,walnut);
}
function couch(h,x,z){
 h.solid(x,z,3.441,1.031);
 h.box(x,.293,z,3.377,.574,1.021,green,'velvet');
 h.box(x,.728,z-.443,3.418,.854,.244,green,'velvet');
 for(let j=-1;j<=1;j++)h.box(x+1.014*j,.558,z+.09,.982,.189,.81,0x3f5e4b,'velvet');
 for(const s of sides)h.box(x+1.519*s,.657,z,.334,.362,1.087,walnut,'wood');
}
export function gardenWu(h){
 const b=h.box;
 shell(h,17.063,10.577,5.726,0xe6cfae);
 h.title='斜桥弄巨厦 · 东西两宅';
 for(const s of sides){
  divider(h,s*3.24);
  for(let i=0;i<3;i++)casement(h,s*(5.721+i*4.39),2.629,-10.215,3.051,3.239,h.night);
  for(const z of [-8,8])pot(h,s*2.134,0,z,.556);
  for(const z of [-6.756,6.756]){
   h.cyl(s*2.267,2.639,z,.251,5.293,ivory,'marble',16);
   for(const y of [.243,5.144])h.cyl(s*2.267,y,z,.357,.363,brass,'metal');
  }
 }
 for(let j=0;j<8;j++)b(0,.011,0,2.728+j*2,.019,.165,walnut,'wood',j*pi/8);
 for(const s of sides)b(s*2.611,4.891,0,.209,1.266,3.839,stone,'marble');
 // East and west openings remain passable, with contrasting furnishings.
 for(let i=0;i<5;i++)lattice(h,-14.429+i*2.056,-7.712,2.026,3.577);
 h.solid(-10.317,-7.712,10.191,.166);
 for(const t of [-1,0,1]){
  const x=-10.137+t*3.039;
  b(x,2.077,-7.561,1.314,2.497,.081,red);
  for(const s of sides)b(x,2.077,-7.503+s*.004,1.411,.043,.04,brass);
  h.sign(x,2.416,-7.488,.814,.806,['竹','梅','松'][t+1],ivory,red);
  for(let i=0;i<4;i++)b(x,1.311+i*.134,-7.481,.745,.021,.031,brass);
 }
 desk(h,-10.124,-4.217,6.392,1.652,.877);
 teapot(h,-11.28,.882,-4.239);books(h,-9.264,.882,-4.27);
 for(const i of [-2,-1,0,1,2])chair(h,-10.138+i*1.314,-5.421,-1);
 desk(h,-9.63,4.741,2.921,1.511,.865);counterLamp(h,-8.743,.869,4.494);
 for(let i=0;i<4;i++)b(-10.337+i*.328,.875,4.873,.297,.014,.532,ivory);
 b(10.282,.021,0,9.317,.023,8.77,red,'velvet');
 couch(h,10.351,-2.931);desk(h,10.321,-.466,2.644,1.288,.619);teapot(h,10.647,.624,-.553);
 for(const s of sides){
  const X=10.308+s*2.69;
  h.cyl(X,1.156,-2.48,.053,2.32,brass,'metal');
  h.cyl(X,2.231,-2.48,.422,.611,ivory,'glow',16,.286);
  h.cyl(X,.073,-2.48,.307,.14,black);
  h.solid(X,-2.48,.518,.518);
 }
 b(10.28,1.281,6.531,3.78,2.571,1.262,walnut,'wood');
 h.solid(10.28,6.531,3.78,1.262);
 for(let j=-3;j<=3;j++)b(10.28+j*.49,1.513,5.872,.361,1.551,.065,green);
 clock(h,10.28,2.982,6.505,.48);
 close(h,'axis','中厅',0,3.594,'望向中轴','邬达克设计的双宅并列。由中间门厅转向两侧，东、西宅陈设各异。',[.291,1.592,7.012],[0,2.411,-4.702],77);
 close(h,'westHall','西宅',-10.191,-2.522,'看中式客厅','花格落地隔扇、方椅和茶具，用来表现西宅偏好的中式陈设。',[-7.464,1.821,-.963],[-10.426,1.601,-5.867],67);
 close(h,'desk','书案',-9.622,3.147,'看书案','横案和铜台灯。纸张、摆件根据同期住宅推绘。',[-10.691,1.513,3.271],[-9.423,1.027,4.766],57);
 close(h,'eastHall','东宅',10.461,1.316,'看西式客厅','东宅的西式会客区，以沙发和两盏立灯围合。',[7.836,1.462,2.986],[10.421,1.14,-2.182],64);
}

export function qiuHouse(h){
 const b=h.box;
 shell(h,9.731,11.673,5.611,0xe6cdab);h.title='邱氏住宅 · 东楼';
 for(const s of sides){
  for(let j=0;j<3;j++)casement(h,s*9.334,2.576,-7.555+j*7.312,4.44,3.171,h.night,-s);
  for(const x of [2.551,7.016]){
   h.cyl(s*x,2.639,-1.393,.257,5.241,0xc59672,'marble',16);
   h.solid(s*x,-1.393,.565,.565);
   for(const y of [.137,.513,5.216])h.cyl(s*x,y,-1.393,.399,.275,brass,'metal',16);
  }
  pot(h,s*7.953,0,8.296,.672);
 }
 clock(h,0,3.684,-11.298,.532);
 for(let i=0;i<14;i++){
  const y=.162*(i+1);
  b(0,y/2,-3.939-.32*i,3.522,y,.326,oak,'wood');
  b(0,y,-3.803-.32*i,3.568,.035,.072,brass);
  for(const s of sides)b(s*1.697,y+.397,-3.941-.32*i,.073,.857,.082,walnut);
 }
 for(const s of sides)h.rod([s*1.697,.99,-3.94],[s*1.697,3.116,-8.138],.066,walnut);
 b(0,1.129,-9.784,4.221,2.261,3.628,walnut,'wood');h.solid(0,-7.598,4.21,7.81);
 couch(h,-5.372,1.527);desk(h,-5.382,4.324,2.753,1.439,.716);teapot(h,-5.348,.72,4.231);
 const palette=[0x29396c,0x6284a1,0x327166,0xcea345,0xbe4b24,0x7a2737];
 desk(h,5.242,2.148,4.348,1.863,.916);
 for(let j=0;j<6;j++){
  const x=3.716+j*.61;
  b(x,.928,2.568,.539,.022,.698,ivory);
  for(let k=0;k<3;k++)b(x,.954,2.331+.217*k,.467,.023,.157,palette[(j+k)%6]);
  h.cyl(x,1.152,1.711,.174,.459,palette[j]);
  h.cyl(x,1.392,1.711,.178,.059,brass,'metal');
 }
 desk(h,5.125,-7.161,3.172,1.648);
 books(h,4.13,.852,-7.426);abacus(h,5.462,.846,-6.941,'account');
 close(h,'colour','色样',5.617,4.23,'看颜料色样','邱氏兄弟经营颜料生意。彩色样本和调色罐为行业陈设示意。',[5.983,1.687,3.348],[5.244,1.013,2.212],61);
 close(h,'account','账簿',5.423,-5.521,'查看账本和算盘','拨动下珠试算。商号资料和账目没有在此重现。',[5.023,1.457,-6.143],[5.214,.942,-7.041],61);
 close(h,'drawing','会客室',-5.178,5.927,'看会客区','沿南侧拱廊布置的起居区，装饰为同类洋房推绘。',[-7.311,1.486,6.741],[-5.292,1.156,1.847],62);
 close(h,'walk','楼梯',0,-2.393,'看楼梯间','东西两楼共用花园。这里展示的是东楼一层和通往楼上的栏杆、平台。',[1,1.651,1.766],[-.567,2.281,-7.75],62);
}
export function chingVilla(h){
 const b=h.box,F=h.level||1;
 shell(h,2.699,6.471,3.391,pale);
 h.title='静安别墅 · '+['','一楼客厅','二楼卧室','三楼晾台'][F];
 b(0,.012,0,5.186,.024,12.864,oak,'wood');
 casement(h,-.681,1.978,-6.163,2.667,1.961,h.night);
 if(F>1){h.spawn={x:.233,z:-3.683,heading:0};h.entry=-3.683;}
 for(const s of sides){
  casement(h,s*2.377,1.92,1.717,2.236,1.851,h.night,-s);
  if(F<3&&s<0){
   desk(h,-1.764,2.997,1.133,1.724);
   books(h,-1.754,.849,2.591,5);counterLamp(h,-1.703,.861,3.44);
  }
  if(s>0&&F<3)for(let j=0;j<13;j++){
   b(1.737,(j+1)*.114,-1.933-j*.247,1.237,(j+1)*.228,.256,walnut,'wood');
   b(1.123,(j+1)*.228+.399,-1.933-j*.247,.074,.781,.083,oak);
  }
 }
 if(F<3){
  h.solid(1.697,-3.452,1.33,3.282);
  h.rod([1.12,1.029,-1.944],[1.12,3.637,-4.846],.049,walnut);
  landing(h,'up',F===1?'二楼':'三楼',1.385,-.926,'沿楼梯上楼',F+1,.233,-3.683,[1.675,1.266,-3.012],0);
 }
 if(F>1)landing(h,'down','下楼',-.316,-4.792,'沿木梯下楼',F-1,.58,-1.113,[0,.833,-5.856],0);
 if(F===1){
  couch(h,-.624,-1.944);
  desk(h,-.851,.175,1.777,1.122,.617);teapot(h,-.986,.62,.198);
  close(h,'tea','茶几',-.403,1.475,'看起居室','前门通到客堂，房间连着靠墙的楼梯和较小的后间。',[1.079,1.416,2.217],[-.823,1.007,-.791],64);
  close(h,'window','窗前',.239,3.208,'看窗前的书','静安别墅采用新式里弄的布置。沿南北总弄展开东西向支弄。',[-.413,1.446,3.738],[-1.87,1.053,2.941],54);
 }else if(F===2){
  b(-1.65,.324,.166,1.532,.611,2.284,walnut,'wood');
  b(-1.65,.676,.166,1.443,.172,2.253,ivory);
  b(-1.65,.829,.494,1.451,.137,1.592,indigo,'velvet');
  b(-1.65,.861,-.611,1.291,.187,.488,pale);
  h.solid(-1.65,.166,1.532,2.284);
  close(h,'bed','卧室',.298,.214,'看卧室','卧室和小书桌按同期住户的生活推绘。',[1.212,1.446,-.679],[-1.487,1.089,1.42],62);
 }else{
  b(0,.647,4.572,5.194,1.298,.16,stone,'marble');h.solid(0,4.57,5.363,.139);
  casement(h,0,2.176,4.584,4.878,1.813,h.night);
  for(const s of sides){
   h.rod([s*2.258,2.293,3.542],[s*.1,2.216,3.542],.013,black);
   b(s*1.067,1.619,3.541,1.066,1.222,.057,s>0?pale:0x7893b3);
   pot(h,s*1.806,0,2.641,.333);
  }
  close(h,'air','晾台',0,1.513,'看三楼晾台','阳台、晾衣和盆栽按日常使用方式推绘。',[.72,1.564,.7],[0,1.56,4.329],68);
 }
}
