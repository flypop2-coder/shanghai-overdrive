import {print} from './studio.js';
import {world} from './nanking-plan.js';
import {close,landing,plaque} from './east-rooms.js';
import {sides,brass,walnut,ivory,black,clock,desk,teapot,pot,counterLamp,bulb,stop,moving} from './fittings.js';

const pi=Math.PI,rose=0x681b16,teak=0x773c20,trim=0xbc8c59,plaster=0xe0cfaf,
 green=0x163936,ink=0x351d18,linen=0xffedcc,carpet=0x8d2022;
// East wall on the quay. Render the same moving street and river through
// the windows. The layout is a playable interpretation of the recorded uses.
function walls(h,X,Z,H,up){
 const b=h.box,q=h.venue?.siteCenter;
 h.width=X-.17;h.depth=Z-.17;
 if(q){
  h.outside=true;
  h.outlook={...world(q,0,43-Z),angle:q.angle,y:up?5.99:.085,omit:[q.name]};
 }
 b(0,-.101,0,2*X,.202,2*Z,0xcca777,up?'wood':'marble');
 // Leave a real opening over the stairs and enclose the landing.
 if(up)b(0,H+.135,0,2*X,.27,2*Z,ivory);
 else{
  b(0,H+.135,Z/2,2*X,.27,Z,ivory);
  b((4.472-X)/2,H+.135,-Z/2,X+4.472,.27,Z,ivory);
  b((8.204+X)/2,H+.135,-Z/2,X-8.204,.27,Z,ivory);
  b(6.338,10.201,-Z/2,4.225,.254,Z,ivory);
  for(const x of [4.432,8.244])b(x,7.91,-Z/2,.192,4.589,Z,plaster);
  for(const z of [0,-Z])b(6.338,7.91,z,3.947,4.589,.223,plaster);
  b(6.338,7.434,-Z+.221,2.178,3.326,.183,walnut,'wood');
  plaque(h,6.338,8.171,-Z+.368,1.438,'二 樓');
  bulb(h,6.338,9.264,-8.661,.86);
 }
 b(0,H/2,-Z,2*X,H,.31,plaster);
 for(const s of sides){
  b(s*X,H/2,0,.26,H,2*Z,plaster);
  b(s*(X-.19),.592,0,.156,1.174,2*Z,teak,'wood');
  b(0,.592,-Z+.19,X*2,1.174,.156,teak,'wood');
  for(const [y,c]of [[.12,ink],[1.19,brass],[H-.39,trim],[H-.212,ivory]]){
   b(s*(X-.227),y,0,.214,.109,Z*2,c);
   b(0,y,-Z+.227,X*2,.109,.214,c);
  }
  for(let i=-1;i<=1;i++){
   const v=i*Z*.639,u=s*(X-.178),height=up?1.88:2.516;
   b(u,1.437+height*.5,v,.101,height+.141,2.917,trim);
   b(u-.047*s,1.437+height*.5,v,.131,height,2.818,ivory);
   b(u-.095*s,1.437+height*.5,v,.105,height-.131,2.687,plaster);
   h.rod([u,2.219,v],[u-s*.356,2.219,v],.037,brass,'metal');
   h.ball(u-s*.359,2.364,v,.137,.228,.137,ivory,'glow',12);
  }
  for(let k=-Z+1;k<Z;k+=1.297){
   b(s*(X-.269),.62,k,.067,.89,.953,ink);
   b(s*(X-.31),.62,k,.047,.808,.861,walnut,'wood');
  }
  // Moulded reveals and three lights on each side of each casement.
  const gap=up?2.29:1.956,count=up?1:2,w=(X-gap)/count;
  for(let i=0;i<count;i++){
   const x=s*(gap+(i+.5)*w);
   b(x,1.89,Z,w,2.412,.046,h.night?0x756c5d:0xc8d1ca,'glass');
   for(const d of sides)b(x+d*(w*.5-.25),H/2,Z,.54,H,.53,plaster);
   for(const f of [-1,0,1])b(x+f*w*.223,1.88,Z,.079,2.46,.091,teak);
   b(x,2.53,Z,w,.086,.129,teak);
   b(x,.375,Z,w,.75,.325,plaster);
   b(x,.766,Z,w,.117,.583,ivory);
   b(x,(H+3.037)/2,Z,w,H-3.037,.326,plaster);
  }
 }
 for(let i=-3;i<=3;i++){
  const half=!up&&i>1,end=!up&&i<=0?4.47:X;
  b(X*.267*i,H-.099,half?Z*.5:0,.183,.199,half?Z:Z*2,plaster);
  b((end-X)*.5,H-.107,Z*.283*i,X+end,.186,.146,plaster);
 }
}
function light(h,x,H,z,r){
 for(const [a,r,c]of [[.073,1.12,trim],[.115,1.049,ivory],[.183,.614,trim],[.242,.452,plaster]]){
  h.cyl(x,H-a,z,r,.081,c,'paint',32);
 }
 for(let i=0;i<18;i++){
  const a=i*pi/9;
  h.rod([x+.431*Math.sin(a),H-.179,z+.431*Math.cos(a)],[x+.884*Math.sin(a),H-.181,z+.884*Math.cos(a)],.101,linen,'paint',8,.024);
 }
 h.cyl(x,H-.551,z,.051,1.142,brass,'metal');
 h.cyl(x,H-1.113,z,r*.464,.152,brass,'metal',24);
 for(let i=0;i<10;i++){
  const a=i*pi/5,u=x+r*Math.sin(a),v=z+r*Math.cos(a);
  h.rod([x,H-1.171,z],[u,H-1.248,v],.032,brass,'metal');
  h.cyl(u,H-1.171,v,.065,.216,brass,'metal');
  h.ball(u,H-.968,v,.113,.126,.113,ivory,'glow');
  h.ball(u,H-1.38,v,.046,.163,.046,0xfaead8,'glass');
 }
 h.ball(x,H-1.237,z,.221,.263,.221,ivory,'glow');
 h.lamp(x,H-1.581,z,0xffd889,20,11);
}
function turnstile(h,Z){
 const z=Z-1.726,r=1.569;
 for(const s of sides){
  h.box(s*1.829,2.784,Z,.31,5.655,.437,walnut,'wood');
  h.box(s*1.831,1.601,z,.226,3.204,3.416,teak,'wood');
  h.cyl(s*1.831,1.581,z-1.776,.162,3.172,brass,'metal');
  pot(h,2.744*s,0,z-1.643,.426);
 }
 h.box(0,4.429,Z,3.746,2.476,.472,plaster);
 h.cyl(0,3.231,z,1.956,.367,walnut,'wood',40);
 h.cyl(0,3.073,z,1.963,.075,brass,'metal',40);
 h.cyl(0,3.021,z,1.459,.067,ivory,'glow',40);
 h.cyl(0,.026,z,1.754,.035,black,'metal',40);
 h.solid(0,z,3.87,3.596);
 moving(h,0,0,z,k=>{
  k.cyl(0,1.515,0,.113,3.03,brass);
  for(let i=0;i<4;i++){
   const a=i*pi/2,x=Math.sin(a),v=Math.cos(a);
   const panel=(d,y,w,H,c,t='paint')=>k.box(d*x,y,d*v,.069,H,w,c,t,a);
   panel(r*.5,1.558,r-.164,2.673,0xc4ccc3,'glass');
   panel(r-.054,1.534,.108,2.943,teak);
   for(const y of [.248,1.097,2.891])panel(.5*r,y,r,y<.5?.381:.141,teak);
   k.box(.5*r*x+.098*v,1.106,.5*r*v-.098*x,.076,.067,r*.74,brass,'paint',a);
  }
 },(o,t,dt,{book})=>{
  const s=Math.min(1,Math.max(0,(t-(book.turnTime??-4))/2.5));
  o.rotation.y=.48+pi*.5*(s*s*(3-2*s));
 });
 close(h,'turn','转门',0,Z-5.31,'推动柚木转门','转门外是黄浦滩路，按 F 回街上',
  [1.516,1.61,Z-6.962],[0,1.776,z],48,{use:({t,book,inspect})=>{book.turnTime=t;inspect();}});
}
function stairs(h){
 const b=h.box,x=6.34,start=-1.103,end=-11.301,H=5.905,steps=34;
 const u=(start-end)/steps;
 // Side barriers continue past the last tread to prevent a shortcut from
 // the corridor to the landing, while the whole lower edge stays open.
 h.elevation=(a,z)=>Math.abs(a-x)<1.663?H*Math.max(0,Math.min(1,(start-z)/(start-end))):0;
 for(let j=0;j<steps;j++){
  const y=H*(j+1)/steps,z=start-(j+.5)*u;
  b(x,y/2,z,3.323,y,u+.002,rose,'wood');
  b(x,y+.007,z,1.916,.016,u,carpet,'velvet');
  b(x,y-.028,z+u/2,3.402,.061,.058,brass,'metal');
  for(const s of sides)if(!(j%2)){
   h.cyl(x+s*1.524,y+.423,z,.047,.943,rose,'wood',10,.083);
   h.ball(x+s*1.524,y+.457,z,.086,.119,.086,trim);
  }
 }
 b(x,H/2,-12.185,3.342,H,1.77,teak,'wood');
 for(const s of sides){
  const a=x+s*1.559;
  h.solid(a,-7.095,.328,11.896);
  h.rod([a,1.103,start],[a,H+1.084,end],.109,rose,'wood',12);
  h.cyl(a,.707,start,.155,1.414,rose,'wood');
  h.ball(a,1.414,start,.191,.191,.191,brass,'metal');
 }
 landing(h,'steps','大楼梯',x,-11.429,'上二楼',2,1.329,-5.863,[x,7.123,-16],-.171);
}

function reception(h){
 const b=h.box,x=-5.237,z=4.816;
 desk(h,x,z,5.511,1.153,1.056);
 b(x,.512,z+.447,5.47,.923,.247,teak,'wood');
 for(let i=-2;i<=2;i++){
  b(x+1.035*i,.534,z+.587,.953,.754,.04,brass);
  b(x+1.035*i,.534,z+.611,.898,.704,.038,walnut,'wood');
 }
 b(x,1.478,z-2.416,4.834,2.943,.366,walnut,'wood');
 h.solid(x,z-2.416,4.834,.366);
 plaque(h,x,3.213,z-2.416,4.647,'P A L A C E    H O T E L');
 for(let i=-4;i<=4;i++)for(let j=0;j<4;j++){
  const a=x+i*.513,y=1.14+j*.473;
  b(a,y,z-2.219,.478,.437,.046,ink);
  b(a,y-.177,z-2.157,.209,.056,.048,ivory);
  if((i+j)%3){
   h.cyl(a,y,z-2.073,.018,.235,brass,'metal');
   h.ball(a,y+.084,z-2.071,.061,.057,.016,brass,'metal');
   b(a+.028,y-.061,z-2.069,.067,.042,.033,brass);
  }
 }
 for(const s of sides)counterLamp(h,x+s*2.151,1.068,z);
 h.actor(4,x-.639,z-1.249,0,'clerk');
 for(let j=0;j<2;j++){
  b(x+j*.45-.225,1.086,z,.447,.047,.675,linen);
  for(let k=-3;k<=3;k++)b(x+j*.45-.225,1.111,z+.077*k,.351,.004,.008,rose);
 }
 h.cyl(x+.971,1.093,z,.162,.072,ink);
 h.ball(x+.971,1.177,z,.143,.111,.143,brass,'metal');
 h.cyl(x+.971,1.297,z,.041,.064,brass);
 stop(h,'register','总台',x,6.499,'登记住宿','按铃领取临江客房的房单',[x,1.403,z],{
  use:({receipt})=>{receipt('匯 中 飯 店　·　房 單','臨江客房　貳〇六','黃浦灘路十九號　·　遊戲擬單');}
 });
}
function band(h){
 const b=h.box;
 b(-5.702,.211,-10.238,7.214,.422,4.407,walnut,'wood');
 h.solid(-5.702,-10.238,7.25,4.409);
 for(let i=-14;i<=14;i++)h.cyl(-5.702+i*.255,2.585,-11.849+(i%2)*.117,.221,4.52,i%2?rose:carpet,'velvet',12);
 plaque(h,-5.702,3.805,-11.458,4.027,'P A L A C E',green);
 h.actor(15,-4.817,-9.497,0,'sax',.427);
 h.actor(0,-6.683,-9.704,-pi/2,'piano',.427);
 b(-7.751,1.185,-9.704,.721,1.527,2.194,black,'wood');
 b(-7.296,1.119,-9.704,.321,.151,2.183,ink);
 for(let i=0;i<50;i++){
  const z=-10.738+i*.042;
  b(-7.271,1.219,z,.267,.054,.04,ivory);
  if(i%7!==2&&i%7!==6)b(-7.309,1.264,z+.02,.173,.042,.024,black);
 }
 for(const x of [-8.41,-3.458]){
  desk(h,x,-4.011,2.165,1.629,.795);
  b(x,.793,-4.011,2.198,.066,1.667,linen);
  teapot(h,x,.827,-4.011);
  for(const s of sides){
   h.cyl(x+s*.665,.847,-4.011,.227,.033,ivory);
   h.cyl(x+s*.665,.917,-4.321,.07,.185,brass,'metal',12,.114);
   h.rod([x+.853*s,.861,-4.18],[x+.853*s,.862,-3.862],.016,brass,'metal');
  }
  h.actor(x<-5?7:11,x,-2.863,pi,'audience',.076);
 }
 h.score='bourgogne';h.concert=book=>!!book.palaceMusic;
 close(h,'recital','餐厅乐台',-5.75,-6.19,'听一曲','萨克斯与钢琴 · 游戏原创舞曲',
  [-5.405,1.483,-5.99],[-5.952,1.68,-9.792],47,{
   caption:book=>book.palaceMusic?'结束演奏':'听一曲',
   use:({book,inspect})=>{book.palaceMusic=!book.palaceMusic;if(book.palaceMusic)inspect();}
  });
}
function cage(h){
 const b=h.box;
 b(0,1.836,-11.443,3.279,3.672,2.831,walnut,'wood');
 h.solid(0,-11.429,3.344,2.87);
 b(0,1.621,-9.984,2.44,3.242,.11,ink);
 for(let j=-7;j<=7;j++){
  const x=j*.153;
  b(x,1.588,-9.899,.035,3.033,.052,brass,'metal');
  for(const s of sides)for(let i=0;i<7;i++){
   h.rod([x,3.018-i*.396,-9.844],[x+s*.141,2.612-i*.396,-9.844],.015,trim,'metal',5);
  }
 }
 plaque(h,0,3.583,-9.833,2.341,'客  用  電  梯',rose);
 clock(h,0,4.712,-12.444,.726);
 landing(h,'cage','客梯',0,-8.39,'搭客梯去二楼',2,0,-5.933,[0,2.247,-10],0);
}
function lobby(h){
 walls(h,10.19,13,5.664,false);
 const b=h.box;
 h.title='汇中饭店 · 门厅与餐厅';h.entry=8.554;h.pitch=.074;
 b(0,.016,.309,3.524,.029,19.77,carpet,'velvet');
 for(const s of sides){
  for(const k of [1.442,1.523,1.689])b(k*s,.034,.307,.044,.012,19.77,trim);
  for(const z of [-6.791,.192,7.803]){
   const x=s*2.693;
   h.cyl(x,2.739,z,.236,5.5,0xd7b994,'marble',20);
   for(const [y,r,H,c]of [[.417,.384,.834,walnut],[.88,.41,.131,brass],[5.19,.382,.185,trim],[5.41,.478,.278,ivory]]){
    h.cyl(x,y,z,r,H,c,'paint',16);
   }
   h.solid(x,z,.757,.757);
  }
 }
 for(const x of [-5.993,0,6.066])light(h,x,5.635,x>1?4.342:x<0?-4.175:.411,.852);
 h.lamp(-4.529,3.8,-7.153,0xffcd97,25,10);
 // Trunks and a brass porter trolley by the landing.
 for(let j=0;j<3;j++){
  b(6.42,.351+j*.398,5.68,1.937-j*.302,.39,.934,walnut,'wood');
  for(const s of sides)b(6.42+s*(.617-.074*j),.351+j*.398,5.68,.073,.398,.945,brass);
 }
 for(const i of sides)for(const j of sides){
  h.cyl(6.42+i*1.129,1.013,5.68+j*.497,.033,1.858,brass,'metal');
  h.ball(6.42+i*1.129,.116,5.68+j*.497,.113,.114,.113,black);
 }
 for(const j of sides)b(6.42,1.934,5.68+j*.497,2.339,.072,.071,brass,'metal');
 b(6.42,.184,5.68,2.338,.08,1.046,teak,'wood');
 h.solid(6.42,5.68,2.334,1.109);
 turnstile(h,13);reception(h);band(h);cage(h);stairs(h);
}


function suite(h){
 walls(h,5.48,7.742,4.248,true);
 const b=h.box,Z=7.742;
 h.title='汇中饭店 · 二楼临江客房';
 h.spawn={x:0,z:-5.933,heading:0};h.pitch=.066;
 b(0,.01,0,4.072,.02,7.371,rose,'velvet');
 for(const s of sides){
  b(1.926*s,.029,0,.084,.019,7.187,trim);
  b(0,.029,s*3.497,3.837,.019,.097,trim);
  b(.566*s,1.483,-7.478,1.131,2.966,.284,walnut,'wood');
  b(.193*s,1.151,-7.263,.043,.367,.131,brass,'metal');
  b(1.148*s,2.22,Z,2.311,3.061,.056,0xd8d7c9,'glass');
  b(1.148*s,2.893,Z-.05,2.311,.107,.117,walnut);
  for(let k=-1;k<=1;k++)b((1.148+k*.562)*s,2.183,Z-.04,.057,3.063,.12,walnut);
  for(let k=0;k<8;k++)h.cyl(s*(1.571+k*.136),2.157,Z-.463+.135*(k%2),.165,3.92,rose,'velvet',12,.214);
 }
 b(0,3.931,Z,4.677,.656,.317,plaster);
 b(0,.393,Z,4.75,.811,.309,plaster);
 b(0,.779,Z,4.71,.092,.717,ivory);
 b(0,2.202,Z,.104,3.1,.131,teak);
 plaque(h,0,3.23,-7.31,1.178,'2 0 6');
 // Headboard, pillows, bedside reading lamps, folded coverlet.
 const x=-3.48,z=-.814;
 b(x,.332,z,2.882,.662,2.537,walnut,'wood');
 b(x,.781,z,2.916,.266,2.488,linen);
 b(x-1.424,1.03,z,.162,2.033,2.677,teak,'wood');
 b(x+.347,.969,z,1.992,.141,2.552,ivory,'velvet');
 b(x+.986,1.058,z,.711,.06,2.567,green,'velvet');
 h.solid(x,z,3.005,2.718);
 for(const s of sides){
  h.ball(x-1,1.047,z+.638*s,.382,.161,.578,ivory,'paint',18);
  desk(h,x-.803,z+1.857*s,.914,.936,.813);
  counterLamp(h,x-.804,.827,z+1.857*s);
 }
 light(h,.227,4.197,.671,.612);
 desk(h,3.843,-1.841,2.123,1.521,.865);
 teapot(h,3.936,.867,-1.934);
 counterLamp(h,4.435,.877,-2.171);
 for(const s of sides){
  h.cyl(3.648+.439*s,.884,-1.52,.144,.021,ivory);
  h.cyl(3.648+.439*s,.962,-1.52,.065,.166,linen,'paint',16,.098);
  h.cyl(3.648+.439*s,1.043,-1.52,.084,.01,teak);
 }
 // The collected print is separate from the latest exposure. Replacing
 // the plate in the studio should not erase a souvenir on the writing desk.
 if(h.book?.keepsake){
  const X=3.302,Y=1.239,Z=-2.267;
  b(X,Y,Z,.597,.744,.098,walnut,'wood');
  b(X,Y,Z+.054,.564,.709,.023,brass,'metal');
  b(X,Y,Z+.069,.538,.675,.013,linen);
  print(h,X,Y,Z+.081,.497,'framed');
  close(h,'album','桌上相片',3.442,-.181,'看王开的照片','王开照相馆 · 本次旅行领取的照片',
   [3.462,1.397,-.81],[X,Y,Z],35);
 }
 // Washstand and ewer.
 desk(h,3.942,3.7,1.603,1.023,.788);
 h.cyl(4.066,.947,3.7,.241,.307,linen,'paint',24,.405);
 h.cyl(4.066,1.103,3.7,.34,.016,0xa1b4b1,'metal',24);
 h.ball(3.414,.993,3.686,.157,.24,.182,ivory);
 h.cyl(3.414,1.228,3.683,.095,.169,ivory,'paint',16,.146);
 pot(h,-4.316,0,5.664,.483);
 close(h,'quay','窗外黄浦江',0,6.27,'临窗眺望','从二楼东窗看黄浦滩路和黄浦江',[0,1.634,Z+.221],[12,-4.083,38],67);
 close(h,'tea','茶具',2.081,-.434,'看客房茶具','客房陈设为推绘',[2.783,1.634,-.833],[3.974,.988,-1.862],44);
 stop(h,'down','回门厅',0,-6.752,'乘客梯下楼','回到一楼大厅',[0,1.689,-7.4],{transfer:{level:1,p:{x:0,z:-8.38,heading:0}}});
}
export function palaceRoom(h){
 if(h.level===2)suite(h);else lobby(h);
}

