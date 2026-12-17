import {PlaneGeometry,UnsignedByteType} from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {arcade,bay,normanYaw} from './ferguson-plan.js';
import {shell,landing,close} from './east-rooms.js';
import {moving,clock,bulb,pot,teapot,counterLamp,desk,sides,brass,stop,walnut,ivory} from './fittings.js';
import {gramophone} from './sun-halls.js';

const pi=Math.PI,ink=0x171b1a,oak=0x59331f,amber=0xe6b767,limestone=0xc7af8a,ash=0x857663,
 paper=0xffeed1,white=0xe6dbbe,clay=0x7e3526,ruby=0x72222a,glaze=0x20473f,jade=0x39645b;
function pendant(h,x,y,z){
 const point=(i,r,v)=>[x+r*Math.cos(i*pi/3),y+v,z+r*Math.sin(i*pi/3)];
 h.cyl(x,y+.491,z,.021,.906,brass,'metal');
 h.ball(x,y+.04,z,.138,.246,.138,brass,'metal');
 for(let k=0;k<6;k++){
  const a=point(k,.246,-.157),b=point(k,.591,-.029);
  h.rod([x,y,z],a,.024,brass,'metal');
  h.rod(a,b,.026,brass,'metal');
  h.cyl(...b,.116,.061,brass,'metal');
  h.ball(...point(k,.591,.112),.107,.122,.107,ivory,'glow');
 }
}
function phone(h,x,y,z){
 const b=h.box;
 b(x,y+.064,z,.351,.12,.294,ink);
 b(x,y+.135,z-.057,.28,.102,.147,ink);
 h.cyl(x,y+.139,z+.056,.101,.041,brass,'metal',22);
 h.cyl(x,y+.166,z+.056,.042,.016,paper);
 for(let i=0;i<10;i++){
  const a=i*pi/5.729;
  h.cyl(x+.075*Math.sin(a),y+.163,z+.056+.075*Math.cos(a),.013,.015,ink,'paint',7);
 }
 h.rod([x-.167,y+.242,z-.078],[x+.167,y+.242,z-.078],.036,ink);
 for(const s of sides)h.rod([x+.121*s,y+.244,z-.078],[x+.164*s,y+.143,z-.074],.037,ink,'paint',12,.065);
 for(let i=0;i<16;i++){
  const p=k=>[x-.161-.099*Math.sin(pi*k/16),y+.178-.01*k,z-.104+.006*k];
  h.rod(p(i),p(i+1),.009,ink);
 }
}
// Octagonal terrazzo medallion in the vestibule. Black bands in the
// centre are a separate interlaced pattern, not concentric circles.
function mosaic(h,z){
 for(let j=0;j<3;j++){
  const a=j===2?1.395:1.977-j*.142;
  for(let k=0;k<8;k++){
   const p=i=>[a*Math.cos(pi*(i+.5)/4),.011,z+a*Math.sin(pi*(i+.5)/4)];
   h.rod(p(k),p(k+1),.026,ink,'paint',6);
  }
 }
 for(let k=0;k<4;k++){
  const p=(u,v)=>[u*Math.cos(k*pi/2)-v*Math.sin(k*pi/2),.011,z+u*Math.sin(k*pi/2)+v*Math.cos(k*pi/2)];
  h.rod(p(-1.22,.201),p(.017,1.295),.024,ink);
  h.rod(p(-1.263,.018),p(-.096,1.078),.025,ink);
 }
}
function elevator(h,x){
 const b=h.box,z=-7.124;
 b(x,1.553,z,2.255,3.136,.326,ink);
 for(const s of sides){
  b(x+s*1.31,1.634,z,.27,3.283,.542,limestone,'marble');
  b(x+.514*s,1.528,z+.189,.991,3.011,.086,oak,'wood');
  b(x+1.306*s,1.317,z+.284,.114,.224,.078,brass);
  for(let k=0;k<=6;k++)b(x+(.041+k*.156)*s,1.553,z+.274,.028,2.996,.047,amber,'metal');
 }
 for(const y of [.08,.824,2.418,3.034])b(x,y,z+.27,2.184,.079,.049,brass,'metal');
 for(let j=-3;j<=3;j++)for(const s of sides){
  for(let k=0;k<3;k++){
   const y=.841+.516*k;
   h.rod([x+.282*j-.138*s,y,z+.311],[x+.282*j+.138*s,y+.498,z+.311],.013,amber,'metal');
  }
 }
 b(x,3.231,z+.049,2.974,.258,.693,limestone,'marble');
 h.rod([x,3.501,z],[x,3.501,z+.148],.417,brass,'metal',28);
 h.rod([x,3.501,z+.155],[x,3.501,z+.173],.352,ink,'paint',28);
 for(let i=0;i<8;i++){
  const t=(i-3.5)*.394;
  h.ball(x+.286*Math.sin(t),3.53+.285*Math.cos(t),z+.192,.031,.03,.023,i===2?lit:ivory,i===2?'glow':'paint');
 }
 h.rod([x,3.442,z+.194],[x-.167,3.728,z+.203],.021,amber);
}
const lit=0xffb744;
function concierge(h){
 const b=h.box;
 h.title='诺曼底公寓 · 底层门厅';
 shell(h,8.493,7.662,4.467,0xe1cfa9);
 h.pitch=.032;h.entry=5.711;
 mosaic(h,.651);
 for(const s of sides){
  for(let j=0;j<8;j++)b(-7.101+j*2.035,1.041,7.396*s,1.997,2.03,.168,limestone,'marble');
  elevator(h,s*2.039);
  for(const j of [-5.91,1.921]){
   const x=s*6.236;
   b(x,2.181,j,.727,4.512,.716,limestone,'marble');
   for(const y of [.154,.383,2.13,3.847,4.114])b(x,y,j,.924,.143,.943,y<.3?ink:ash,'marble');
   b(x,4.296,0,.591,.371,15.12,white);
   b(0,4.296,j,16.649,.371,.591,white);
  }
  pot(h,s*4.082,.022,-6.114,.427);
  h.solid(s*4.082,-6.114,1.112,1.112);
  for(const z of [-5.91,1.921])h.solid(s*6.236,z,.949,.943);
 }
 for(const z of [.408,-4.133])pendant(h,0,3.542,z);
 for(const z of [-2.231,3.813])h.lamp(0,3.016,z,0xffdea6,26,10);
 b(0,1.702,-6.688,1.029,3.553,1.223,limestone,'marble');
 clock(h,0,2.754,-5.998,.426);
 h.solid(0,-6.646,1.047,1.374);
 // Trim and iron banister of the returning stairs to the left.
 for(let i=0;i<14;i++){
  const z=-1.701-i*.348,y=.186*(i+1);
  b(-6.219,y/2,z,3.047,y,.357,white,'marble');
  b(-6.219,y,z+.154,3.094,.052,.077,ink);
  b(-4.828,y+.524,z,.046,1.071,.042,ink);
 }
 h.rod([-4.829,1.201,-1.573],[-4.829,3.683,-6.294],.063,oak,'wood');
 h.solid(-6.209,-3.917,3.071,4.898);
 desk(h,5.418,-2.151,4.872,1.479,1.106);
 b(5.418,.514,-1.457,4.801,1,.16,oak,'wood');
 for(const s of sides)b(5.418+1.193*s,.54,-1.362,2.161,.641,.053,walnut,'wood');
 counterLamp(h,3.598,1.109,-1.875);
 phone(h,6.549,1.11,-1.838);
 b(4.823,1.132,-1.866,.683,.062,.458,clay,'velvet');
 b(4.823,1.175,-1.856,.662,.028,.433,white);
 for(let j=0;j<7;j++)b(4.813,1.194,-2.031+j*.058,.614,.005,.008,ash);
 h.actor(5,5.279,-3.135,-.17);
 // Individually framed mailboxes with brass handles and name cards.
 b(-4.763,1.732,2.698,3.362,2.75,.627,oak,'wood');
 for(let j=0;j<7;j++)for(let k=0;k<9;k++){
  const x=-6.142+j*.461,y=.571+k*.293;
  b(x,y,3.025,.431,.263,.087,walnut,'wood');
  b(x,y+.037,3.081,.199,.079,.038,paper);
  h.ball(x+.157,y-.032,3.094,.027,.027,.038,brass,'metal');
  if((j*3+k*5)%17===1)b(x,y+.138,3.109,.293,.024,.159,ivory);
 }
 h.solid(-4.763,2.691,3.412,.787);
 b(-4.763,3.199,2.709,3.534,.14,.821,walnut,'wood');
 h.sign(0,4.051,-7.312,3.328,.473,'N O R M A N D I E',ink,white);
 close(h,'tile','拼花',0,3.568,'看水磨石拼花','八边形深色嵌线围出门厅中央的几何图案。',[.75,4.134,2.168],[0,0,.651],57);
 stop(h,'call','门房',4.776,-.295,'登记访客','在门房登记后可到信箱取当天的信。',[5.288,1.377,-2.173],{
  use:({book,receipt})=>{book.normandie=true;receipt('NORMANDIE　·　遊 戲 擬 單','訪客登記　·　三樓','請往左側信箱取信　·　搭客梯上樓');}
 });
 stop(h,'letter','信箱',-4.424,4.197,'取一封来信','信箱里的拜帖可以带上楼展开。',[-4.619,1.445,3.071],{
  use:({book,receipt,message})=>{
   if(!book.normandie){message('请先到门房登记');return;}
   book.callingCard=true;receipt('霞 飛 路　·　拜 帖','茶後請聽新到唱片','三樓起居間　·　請攜此帖');
  }
 });
 close(h,'grille','电梯格栅',2.126,-4.886,'看铜门与楼层指针','门厅两道铜格栅上方是扇形楼层指示盘。',[-.636,1.933,-2.134],[.14,1.866,-6.743],62);
 landing(h,'ascend','乘客梯',-2.046,-5.542,'乘客梯到三楼',2,0,-3.26,[ -2.046,2.276,-7.113],0);
}

function softFurnishings(h){
 const b=h.box;
 for(const s of sides){
  // Recessed plinth and turned feet, piping, end rolls and embroidered cushions.
  const x=2.062*s;
  for(const k of sides){
   for(const m of sides){
    h.cyl(x+m*.381,.149,2.178+k*1.177,.054,.214,oak,'wood',9,.079);
    h.cyl(x+m*.381,.071,2.178+k*1.177,.058,.063,brass,'metal');
   }
   h.rod([x-.526,.973,2.181+k*1.215],[x+.526,.973,2.181+k*1.215],.134,jade,'velvet',14);
   h.rod([x-.536,.973,2.181+k*1.215],[x+.536,.973,2.181+k*1.215],.056,0x5a826a,'velvet',14);
   const z=2.181+k*.753;
   h.ball(x+s*.112,.959,z,.192,.304,.335,k===s?0xc09153:0x8b4436,'velvet',16);
   h.ball(x-s*.082,.955,z,.019,.039,.039,amber,'metal');
  }
  for(let j=-1;j<=1;j++){
   h.ball(x+s*.19,.98,2.181+j*.789,.195,.287,.451,0x32604d,'velvet',14);
   h.ball(x-s*.094,.723,2.171+.731*j,.386,.057,.361,0x527360,'velvet',14);
  }
  for(const y of [.259,.562])b(x-s*.518,y,2.177,.027,.021,2.693,0x9b8952,'velvet');
  for(let j=-15;j<=15;j++){
   // Low-relief stepped border on the carpet, clear of the walking plane.
   const u=j*.165,z=1.824+2.239*s;
   b(u,.044,z,.085,.009,.085,amber,'paint',.785);
   b(u,.044,z-s*.271,.091,.009,.041,0xb56b52);
  }
  for(let j=-12;j<=12;j++)b(2.802*s,.044,1.824+j*.168,.081,.009,.081,amber,'paint',.785);
  for(const y of [3.491,3.619]){
   b(7.3*s,y,0,.196,.074,12.02,white);
   b(0,y,5.914*s,14.61,.074,.177,white);
  }
  // A small framed river landscape in each of the two wall bays.
  b(7.355*s,2.087,2.648,.101,1.764,2.785,walnut,'wood');
  b(7.292*s,2.087,2.648,.046,1.656,2.687,amber,'metal');
  b(7.255*s,2.087,2.648,.033,1.573,2.597,paper);
  b(7.212*s,2.087,2.648,.044,1.386,2.412,0xc2b393);
  b(7.18*s,1.668,2.648,.034,.531,2.411,0x758376);
  h.ball(7.166*s,2.495,1.987,.02,.147,.147,0xb7673c);
  for(let j=0;j<14;j++){
   const z=j*.168-1.091,y=.08+.114*(1+Math.sin(6.85*j+.91*s));
   b(7.155*s,1.934+y*.5,2.648+z,.038,y,.171,0x51625c);
  }
  for(let i=0;i<8;i++)b(7.144*s,1.477+.05*i,2.066+i*.132,.023,.028,.572,0xaca476);
  for(const k of sides){
   const x=7.11*s,z=2.582+k*.634;
   h.rod([x,1.697,z],[x,2.249,z],.012,ink);
   h.quad([x,2.226,z+.024],[x,1.835,z+.022],[x,1.856,z+.22],[x,2.226,z+.024],ivory);
   b(x,1.723,z,.038,.071,.558,ink);
  }
 }
 // An envelope with flaps, postage and a wax seal, readable from the tea table.
 const center=[.648,.626,2.154];
 for(const [x,z,X,Z] of [[.417,2.01,.862,1.954],[.463,2.371,.901,2.327]]){
  for(const a of [[x,.623,z],[X,.623,Z]])h.rod(a,center,.0046,0xb89773,'paint',5);
 }
 h.cyl(...center,.039,.017,ruby,'velvet',14);
 b(.505,.625,2.266,.061,.007,.081,0x687b5b,'paint',.134);
 for(let j=0;j<3;j++)b(.692,.626,2.026+j*.029,.174-.017*j,.007,.007,oak,'paint',.134);
}
function domestic(h){
 const b=h.box;
 // Tile splashback, pot rail and enamel ladles in the service room.
 b(-4.813,1.683,-5.939,4.93,1.482,.076,0xb0a989);
 for(let j=0;j<20;j++)for(let i=0;i<6;i++)
  b(-7.148+j*.245,1.084+i*.243,-5.877,.239,.236,.071,i===4?glaze:0xf7f0d4);
 h.rod([-6.694,2.284,-5.716],[-3.253,2.284,-5.716],.025,brass,'metal');
 for(const x of [-6.523,-6.114,-5.732,-4.315,-3.917,-3.496]){
  h.rod([x,2.336,-5.786],[x,2.238,-5.675],.014,ink);
  h.rod([x,2.241,-5.684],[x,1.789,-5.662],.023,ash,'metal');
  h.ball(x,1.724,-5.638,.118,.143,.067,x<-5?white:0xb26640,'metal',12);
 }
 b(-4.811,2.528,-5.684,4.876,.102,.494,walnut,'wood');
 for(let j=0;j<10;j++){
  const x=-6.819+j*.443,y=2.733+.035*(j%3);
  h.cyl(x,y,-5.694,.148,2*(y-2.579),j%2?paper:glaze);
  h.cyl(x,2*y-2.568,-5.694,.159,.057,walnut);
  b(x,y,-5.544,.142,.101,.017,j%2?clay:white);
 }
 // Bedside table, alarm clock, reading lamp and folded cover.
 desk(h,3.594,-5.141,1.012,1.071,.749);
 counterLamp(h,3.432,.75,-5.411);
 clock(h,3.789,.941,-4.815,.17);
 for(let j=0;j<3;j++)b(3.41,.774+j*.042,-4.87,.411,.036,.323,j%2?amber:ruby,'wood',.09*j);
 for(const d of [-.11,0,.11])b(5.679,.916,-4.136+d,2.708,.023,.028,amber,'velvet');
 b(5.676,.962,-2.469,2.773,.119,.485,0x954a32,'velvet');
}
// Real window openings looking into the street scene from the third floor.
function flat(h){
 const b=h.box,W=7.473,D=6.061,H=3.713;
 h.title='诺曼底公寓 · 三楼住宅';
 h.width=W-.124;h.depth=D-.163;
 h.outside=true;h.outlook={...arcade(7.5*bay,-D+.168),y:7.726,angle:normanYaw,omit:['诺曼底公寓']};
 h.spawn={x:0,z:-3.26,heading:0};h.pitch=-.058;
 b(0,-.121,0,W*2,.239,2*D,oak,'wood');
 for(let j=0;j<37;j++){
  const z=-5.913+j*.327;
  for(let i=-2;i<=2;i++)b(i*2.96,.002,z,2.946,.021,.321,[0x995731,0xac7044,0x935932,0x8f572e][(i+j+2)%4],'wood');
 }
 b(0,H+.088,0,W*2,.19,D*2,white);
 b(0,H*.5,-D,W*2,H,.183,white);
 b(0,1.231,-D+.095,1.336,2.467,.149,oak,'wood');
 for(const s of sides){
  b(W*s,H*.5,0,.178,H,D*2,0xd8bf93);
  b((W-.121)*s,.218,0,.126,.411,D*2,oak,'wood');
  // Three sections at the rear, two linked by a broad archway.
  b(4.824*s,1.774,-1.453,5.211,3.591,.192,0xdecea9);
  b(2.269*s,1.689,-1.461,.216,3.36,.247,walnut,'wood');
  b(1.893*s,1.806,-4.688,.171,3.596,2.628,white);
  b(1.893*s,1.809,-1.715,.171,3.618,.671,white);
  b(1.895*s,3.121,-2.732,.172,1.094,1.374,oak,'wood');
  h.solid(4.828*s,-1.453,5.235,.214);h.solid(2.269*s,-1.461,.223,.271);
  h.solid(1.892*s,-4.688,.199,2.64);
  h.solid(1.892*s,-1.728,.208,.691);
 }
 b(0,3.392,-1.455,4.531,.672,.243,walnut,'wood');
 for(let j=-1;j<=1;j++){
  const x=4.953*j;
  b(x,.409,D,5.015,.819,.261,white);
  b(x,.834,D,4.986,.074,.489,oak,'wood');
  b(x,3.494,D,5.015,.542,.258,white);
  for(const s of sides){
   b(x+2.115*s,2.09,D,.742,2.414,.273,white);
   for(let i=0;i<7;i++)b(x+(1.574+i*.094)*s,1.816,D-.245+.085*Math.cos(i*3),.138,3.314,.115,i%2?0x77412b:clay,'velvet');
  }
  for(let i=-4;i<=4;i++)b(x+.431*i,2.053,D,.042,2.541,.069,ink);
  for(let i=0;i<6;i++)b(x,.867+i*.474,D,3.623,.042,.066,ink);
  b(x,3.495,D-.328,4.827,.078,.085,brass);
 }
 // Reading side, gramophone and tea table.
 b(0,.024,1.823,5.876,.029,4.737,ruby,'velvet');
 for(const s of sides){
  b(0,.044,1.824+2.131*s,5.52,.01,.063,amber);
  b(2.685*s,.044,1.823,.065,.01,4.29,amber);
 }
 desk(h,0,2.205,2.093,1.048,.583);teapot(h,0,.587,2.077);
 b(.661,.601,2.167,.463,.034,.37,white,'paint',.134);
 for(const s of sides){
  const x=s*2.062;
  b(x,.449,2.178,1.02,.413,2.723,glaze,'velvet');
  b(x+s*.384,.785,2.174,.317,.931,2.694,jade,'velvet');
  for(const k of sides)b(x,.741,2.181+k*1.216,1.076,.475,.272,jade,'velvet');
  for(let j=-1;j<2;j++)b(x-s*.094,.663,2.171+.731*j,.761,.142,.698,0x517460,'velvet');
  h.solid(x,2.171,1.098,2.806);
  pot(h,6.668*s,0,5.179,.339);h.solid(6.668*s,5.179,.762,.762);
 }
 desk(h,-5.21,-.772,2.981,1.037,.856);gramophone(h,-5.476,-.721,.864);
 for(let j=0;j<6;j++)h.cyl(-4.388,.874+.022*j,-.687,.329,.018,j%2?ink:umber,'paint',18);
 desk(h,5.02,-.746,3.354,1.082,.847);counterLamp(h,5.959,.849,-.599);phone(h,4.245,.854,-.688);
 for(let j=0;j<4;j++)b(5.168, .878+.027*j,-.651,.441,.027,.364,j%2?paper:white,'paint',.124*j);
 // Enamel gas range, kettle, tall glazed pantry and service counter.
 const range=-4.995;
 b(range,.469,-5.344,3.513,.933,1.108,paper);
 b(range,.974,-5.345,3.71,.105,1.2,ink);
 h.solid(range,-5.344,3.79,1.235);
 for(let j=-1;j<=1;j++){
  const x=range+j*1.079;
  b(x,.444,-4.767,.892,.519,.057,0x343b39);
  b(x,.755,-4.658,.777,.039,.063,brass);
  h.cyl(x,1.058,-5.375,.339,.081,ash,'metal',18);
  h.cyl(x,1.107,-5.375,.241,.048,ink,'metal',16);
  h.rod([x,.861,-4.704],[x,.861,-4.618],.063,ink);
 }
 h.ball(-5.129,1.352,-5.426,.256,.235,.247,0x9e5431,'metal');
 h.rod([-5.084,1.33,-5.333],[-4.826,1.588,-5.279],.081,brass,'metal',9,.04);
 h.cyl(-5.129,1.536,-5.426,.148,.048,ink);
 for(let i=0;i<=10;i++){
  const p=k=>[-5.129+.244*Math.cos(k*pi/11),1.43+.371*Math.sin(k*pi/11),-5.428];
  h.rod(p(i),p(i+1),.018,ink);
 }
 b(-7.018,1.184,-2.949,.744,2.367,2.46,oak,'wood');
 h.solid(-7.018,-2.949,.814,2.524);
 for(let i=0;i<3;i++)for(let j=0;j<5;j++){
  h.cyl(-6.585,1.253+i*.37,-3.792+j*.411,.142,.192,ivory);
  h.cyl(-6.585,1.36+i*.37,-3.792+j*.411,.151,.032,glaze);
 }
 // Sleeping alcove at the quiet end.
 b(5.68,.302,-3.862,2.734,.59,3.635,oak,'wood');
 b(5.68,.691,-3.861,2.673,.274,3.565,paper,'velvet');
 b(5.68,.94,-5.624,2.819,1.584,.125,oak,'wood');
 b(5.679,.823,-3.297,2.711,.177,2.429,glaze,'velvet');
 for(const k of sides)h.ball(5.681+.655*k,.892,-5.029,.605,.174,.411,ivory,'velvet');
 h.solid(5.678,-3.876,2.895,3.732);
 softFurnishings(h);domestic(h);
 // Only the label and highlight move. Keep the horn and tonearm fixed.
 moving(h,-5.476,1.188,-.721,k=>{
  k.cyl(0,0,0,.012,.022,brass,'metal');
  k.box(.056,0,0,.041,.005,.058,paper);
  for(let i=0;i<4;i++)k.box(.208+i*.03,-.008,0,.014,.005,.097,0x494339);
 },(o,t,dt,state)=>{if(state.activity==='record')o.rotation.y-=dt*78*pi/30;});
 pendant(h,0,2.821,2.089);
 for(const x of [-4.925,0,4.925]){
  bulb(h,x,3.024,-3.72,.679,.917);
  h.lamp(x,2.825,-3.405,0xffe0af,h.night?19:8,8);
 }
 h.lamp(0,2.286,1.707,0xffd08d,h.night?45:13,12);
 landing(h,'descend','回门厅',0,-5.116,'下楼回门厅',1,-2.02,-4.266,[0,1.554,-6.014],0);
 close(h,'card','读帖',4.824,.495,'看写字台','来客把拜帖放在电话和台灯之间。',[4.187,1.593,.291],[5.007,1.016,-.728],62,{
  use:({book,inspect,receipt})=>{if(book.callingCard)receipt('霞 飛 路　·　拜 帖','窗下備茶　留聲機已上弦','可到客廳西側試聽');else inspect();}
 });
 close(h,'record','留声机',-4.769,.506,'听唱片','铜喇叭唱机播放游戏原创乐曲。',[-4.373,1.575,.914],[-5.435,1.665,-.714],55);
 close(h,'service','后厨',-4.183,-3.443,'看搪瓷灶和水壶','厨房靠公寓后侧，避免炉火和油烟穿过起居室。',[-3.399,1.643,-3.11],[-5.358,1.138,-5.135],65);
 close(h,'sofa','茶桌',0,1.073,'近看客厅茶具','窗前两把软座间摆着茶具和一封来信。',[.337,1.306,.913],[0,.762,2.157],52);
 close(h,'window','临窗',.037,5.073,'从三楼看霞飞路','窗下是正在通行的霞飞路。',[.142,1.618,5.449],[-5.192,.057,15.361],67);
}
const umber=0x78402b;
export function normandie(h){
 if(h.level===2)flat(h);else concierge(h);
}

function barberChair(h,x,z){
 h.cyl(x,.077,z,.57,.139,ink,'metal',26,.535);
 h.cyl(x,.343,z,.239,.477,ash,'metal',18,.148);
 if(x<0){
  moving(h,x,0,z,k=>upholstery(k,0,0),(o,t,dt,state)=>{
   const raised=state.activity==='chair';
   const ease=1-Math.exp(-dt*3.25);
   o.position.y+=((raised?.126:0)-o.position.y)*ease;
   o.rotation.y+=((raised?-.441:0)-o.rotation.y)*ease;
  });
 }else upholstery(h,x,z);
 h.solid(x,z,.981,1.174);h.solid(x,z-.873,.791,.726);
}
function upholstery(h,x,z){
 const b=h.box;
 h.cyl(x,.506,z,.217,.113,brass,'metal',18);
 b(x,.641,z,.911,.216,.981,glaze,'velvet');
 b(x,.608,z,.949,.096,1.013,brass,'metal');
 b(x,1.031,z+.439,.858,.784,.163,jade,'velvet');
 b(x,1.068,z+.561,.778,.569,.102,oak,'wood');
 b(x,1.469,z+.509,.094,.499,.089,brass,'metal');
 b(x,1.604,z+.471,.551,.155,.19,glaze,'velvet');
 for(const s of sides){
  for(const v of [-.333,.227])b(x+s*.488,.829,z+v,.068,.598,.069,brass,'metal');
  b(x+s*.482,1.087,z-.029,.178,.107,.921,walnut,'wood');
  h.rod([x+s*.363,.609,z-.319],[x+s*.339,.203,z-1.111],.046,ash,'metal');
 }
 b(x,.217,z-1.034,.749,.05,.362,ink);
 for(let j=0;j<6;j++)b(x,.246,z-1.168+j*.049,.749,.024,.011,ash,'metal');
 for(let i=-2;i<=2;i++){
  h.ball(x+i*.147,1.031,z+.348,.022,.022,.017,brass,'metal');
  h.ball(x+i*.147,.669,z-.492,.018,.018,.011,brass,'metal');
 }
}
function mirrors(h){
 // One clipped planar reflection shared by all three frames. Show the
 // visitor to the reflected camera even when first-person hides the body.
 if(typeof document==='undefined')return;
 const glass=new Reflector(new PlaneGeometry(8.923,1.74),{textureWidth:640,textureHeight:384,multisample:0,clipBias:.0028,color:0xb3aba0});
 // Reflections need no HDR surface or float render-target extension.
 glass.getRenderTarget().texture.type=UnsignedByteType;
 glass.position.set(0,1.93,-5.394);h.root.add(glass);
 const render=glass.onBeforeRender;
 h.beforeDraw=(renderer,scene,state,body)=>{
  glass.onBeforeRender=(r,s,c)=>{
   const visible=body.visible;
   try{body.visible=true;body.updateMatrixWorld(true);render.call(glass,r,s,c);}
   finally{body.visible=visible;}
  };
 };
 h.release=()=>{glass.removeFromParent();glass.geometry.dispose();glass.dispose();};
}
export function coiffeur(h){
 shell(h,5.319,6.147,3.771,0xd3c5a7);
 h.title='霞飞路骑楼 · 理发店';h.entry=4.721;
 const b=h.box;
 for(let j=-8;j<=8;j++)for(let k=-9;k<=9;k++)if((j+k)%2===0)b(j*.607,.005,k*.607,.597,.011,.594,0x37504c,'marble');
 b(0,1.887,-5.578,9.237,3.667,.326,walnut,'wood');
 mirrors(h);
 for(let j=-1;j<=1;j++){
  const x=3.052*j;
  for(const s of sides){
   b(x+1.454*s,1.974,-5.313,.232,2.163,.157,oak,'wood');
   b(x+1.321*s,1.925,-5.242,.044,1.826,.069,brass);
   b(x,1.928+.914*s,-5.313,3.054,.129,.176,oak,'wood');
   h.ball(x+s*.993,3.136,-5.185,.107,.137,.087,ivory,'glow');
  }
  b(x,.501,-4.961,3.041,.931,.921,glaze,'wood');
  b(x,.997,-4.941,3.038,.106,1.044,white,'marble');
  for(const s of sides)for(let k=0;k<3;k++){
   b(x+s*.741,.213+.284*k,-4.497,1.422,.242,.049,walnut,'wood');
   b(x+s*.741,.213+.284*k,-4.455,.246,.036,.072,brass);
  }
  for(let i=0;i<5;i++){
   const u=x-.607-.155*i,z=-4.89+.053*Math.cos(i);
   const H=.223+i%3*.074;
   h.cyl(u,1.065+H/2,z,.064,H,[clay,glaze,blue][i%3]);
   h.cyl(u,1.047+H,z,.076,.107,paper);
   h.cyl(u,1.138+H,z,.04,.088,brass);
  }
  h.ball(x,1.056,-4.941,.419,.131,.32,ivory);
  h.ball(x,1.171,-4.941,.365,.052,.251,0x999585);
  h.rod([x,1.032,-5.195],[x,1.421,-5.195],.028,brass,'metal');
  h.rod([x,1.421,-5.195],[x,1.409,-4.952],.03,brass,'metal');
  for(let k=0;k<4;k++)b(x+.91,1.108+k*.104,-4.936,.664,.095,.43,k%2?white:paper,'velvet',.042*k);
  barberChair(h,x,-2.287);
  h.sign(x,2.838,-5.171,.328,.132,'№ '+(2-j),ivory,glaze);
  for(const s of sides){
   h.rod([x+s*.19,1.035,-5.161],[x+s*.19,1.223,-5.161],.031,brass,'metal');
   h.rod([x+s*.118,1.217,-5.161],[x+s*.261,1.217,-5.161],.023,paper);
  }
  if(j===0)moving(h,0,0,0,k=>{
   k.cyl(0,1.305,-4.959,.014,.232,0xb5d3cb,'glass');
   k.ball(0,1.225,-4.959,.106,.012,.127,0xccdfd9,'glass');
  },(o,t,dt,state)=>{o.visible=state.activity==='basin';o.scale.x=1+.151*Math.sin(17*t);});
  bulb(h,x,2.989,-2.271,.713,.945);
 }
 h.solid(0,-4.973,9.237,1.179);
 clock(h,0,3.256,-5.393,.314);
 h.actor(5,1.558,-3.894,.35);h.actor(3,-4.499,-1.772,1.085);
 for(let j=0;j<3;j++){
  const z=1.217+j*1.106;
  b(4.502,.473,z,.916,.174,.973,walnut,'wood');
  b(4.911,.919,z,.109,.973,.937,oak,'wood');
  for(const s of sides)for(const d of sides)b(4.51+s*.342,.2,z+d*.391,.077,.411,.073,wood);
 }
 h.solid(4.5,2.334,1.063,3.356);
 desk(h,-3.224,2.167,3.031,1.433,1);
 b(-3.24,.451,2.876,3.038,.956,.082,glaze);
 counterLamp(h,-2.216,1.003,2.395);
 b(-3.237,1.017,2.426,.371,.021,.484,paper);
 for(let i=0;i<6;i++)h.cyl(-3.821,1.02+.021*i,2.471,.06,.018,amber,'metal');
 h.actor(2,-3.326,1.114,.05);pot(h,4.369,0,4.882,.344);
 h.lamp(0,2.819,-3.964,0xffd499,27,9);
 h.lamp(0,2.81,1.326,0xffdfa2,21,10);
 stop(h,'slip','柜台',-3.028,3.809,'取理发号牌','柜台按取号顺序安排座位。',[-3.122,1.312,2.352],{
  use:({receipt,book})=>{book.trim=true;book.fitted=false;receipt('理 髮 店　·　遊 戲 擬 票','三號椅　·　理髮','請至三號椅　·　調整椅座');}
 });
 close(h,'chair','理发椅',-3.103,-.681,'调节三号椅','转座升起，检查脚踏和头枕。持号牌的来客可回柜台结账。',[-1.635,1.324,-3.899],[-3.028,.927,-2.219],59,{
  use:({book,inspect})=>{if(book.trim)book.fitted=true;inspect();}
 });
 close(h,'basin','盥洗台',-1.492,-3.878,'看瓷盆和毛巾','铜龙头旁备有雪花膏、发油和折叠的热毛巾。',[-.723,1.58,-3.923],[.074,1.184,-4.943],61);
 close(h,'glass','镜台',-.211,-.774,'从店里看镜中倒影','镜中能看到店内的理发椅和来客。',[-.613,1.749,-2.989],[0,1.937,-5.271],55);
 stop(h,'paid','结账',-1.464,2.231,'结清理发凭单','取号、调节三号椅后可在此结账。',[-2.262,1.017,2.381],{
  use:({receipt,book,message})=>{
   if(!book.trim){message('先到柜台取号');return;}
   if(!book.fitted){message('请先到理发椅调节座位');return;}
   book.trim=book.fitted=false;receipt('霞 飛 路　·　遊 戲 擬 單','三號椅　·　收訖','歡迎再來');
  }
 });
}
const blue=0x244257,wood=0x443025;
