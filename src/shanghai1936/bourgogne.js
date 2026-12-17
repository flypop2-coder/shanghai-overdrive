// One interpreted end dwelling, not a particular tenant's floor plan.
// https://www.meet-in-shanghai.net/cn/shanghai-cultural-relics-protection-unit/bugaori-039569/
import {sides,brass,black,ivory,walnut,clock,casement,pot,desk,bulb,turned,teapot,moving,stop,counterLamp} from './fittings.js';
import {letter} from './postal.js';
import {clamp} from './network.js';
import {print,manuscript,courtyard,calendar,landscape,river} from './stationery.js';
const grey=0x837e72,plaster=0xd8c39d,brick=0x914b37,ink=0x1f302d;
function phonograph(h,x,z){
 desk(h,x,z,1.24,.721,.791);
 for(const [y,w,H,d,c] of [[.91,.79,.228,.592,walnut],[.837,.84,.045,.634,brass],[1.04,.84,.061,.623,walnut]])h.box(x,y,z,w,H,d,c,'wood');
 const u=x-.105;
 moving(h,u,1.093,z,k=>{
  k.cyl(0,0,0,.226,.024,black,'mirror',48);
  k.cyl(0,.014,0,.081,.01,0xb93528);
  k.cyl(0,.028,0,.01,.029,brass);
  k.box(.053,.021,0,.034,.006,.01,ivory);
 },(o,t,dt,{playing})=>{if(playing)o.rotation.y-=dt*8.17;});
 h.rod([x+.286,.92,z-.173],[x+.286,1.481,z-.173],.043,brass,'metal');
 h.rod([x+.286,1.19,z-.173],[x+.024,1.128,z+.081],.018,brass,'metal');
 h.ball(x+.024,1.13,z+.082,.041,.048,.041,brass,'metal');
 const p=(v,a)=>[x+.286+.32*v*Math.sin(a),1.478+.31*v*Math.cos(a),z-.174+.585*Math.sqrt(v)];
 for(let i=0;i<20;i++){
  const a=i*Math.PI/10,b=a+Math.PI/10;
  for(let j=0;j<8;j++){
   const r=.09+.91*j/8,s=.09+.91*(j+1)/8;
   h.quad(p(r,a),p(r,b),p(s,b),p(s,a),i%2?brass:0xad6a2d,'metal');
  }
  h.rod(p(1,a),p(1,b),.016,brass,'metal');
 }
 h.rod([x+.286,1.478,z-.172],[x+.286,1.478,z+.031],.038,black);
}
function kitchen(h){
 const {box,cyl,rod,ball}=h;
 // White glazed masonry stove with a tiled rim, fuel hatch, flue and wok.
 box(1.42,.42,-9.85,3.3,.84,1.42,grey);h.solid(1.42,-9.85,3.3,1.42);
 for(let j=0;j<4;j++)for(let i=0;i<15;i++)box(-.11+i*.219,.11+j*.218,-9.13,.212,.21,.041,ivory);
 box(1.42,.869,-9.85,3.38,.078,1.51,ink);
 box(.349,2.06,-10.32,.428,4.13,.437,0x8f5944);
 for(const x of [.76,2.084]){
  box(x,.344,-9.08,.545,.434,.108,black);
  for(let i=-2;i<=2;i++)box(x+i*.083,.324,-9.017,.024,.207,.026,0xc4531f,'glow');
  cyl(x,.948,-9.72,.41,.129,black,'metal',32);
 }
 turned(h,.76,1.008,-9.72,.439,.18,[[0,0],[.53,.11],[.88,.68],[1,1]],black,'metal');
 for(const s of sides)rod([.76+s*.41,1.157,-9.72],[.76+s*.55,1.232,-9.72],.031,walnut,'wood');
 turned(h,2.087,1.015,-9.72,.244,.351,[[.65,0],[1,.18],[1,.62],[.62,.91],[.6,1]],0xad7940,'metal');
 cyl(2.087,1.371,-9.72,.169,.033,brass,'metal');
 ball(2.087,1.42,-9.72,.052,.047,.052,black);
 rod([1.927,1.101,-9.72],[1.655,1.413,-9.72],.082,brass,'metal',16,.03);
 for(let j=0;j<14;j++){
  const p=i=>[2.087+.211*Math.cos(i*Math.PI/14),1.253+.392*Math.sin(i*Math.PI/14),-9.72];
  rod(p(j),p(j+1),.016,black);
 }
 for(let i=0;i<5;i++)moving(h,1.65,1.44,-9.72,k=>k.ball(0,0,0,.044,.095,.042,ivory,'glass'),(o,t)=>{
  const a=(.63*t+i/5)%1;
  o.position.y=1.43+.61*a;o.position.x=1.65+.11*Math.sin(3*t+a*5)*a;
  o.scale.setScalar(1.44*Math.sin(a*Math.PI));
 });
 casement(h,1.45,2.321,-12.787,2.782,2.041,h.night);
 desk(h,2.874,-4.67,.915,2.8,.862);
 for(let i=0;i<7;i++)cyl(2.86,.914+i*.048,-5.34,.161,.064,ivory,'paint',18,.211);
 for(let i=0;i<5;i++)ball(2.68+.28*(i%2),.98,-4.8+i*.268,.121,.117,.124,i%2?0xe19622:0x748b43);
 turned(h,2.86,.863,-3.69,.188,.35,[[.71,0],[1,.62],[.69,.85],[.76,1]],0x997952);
 for(let i=0;i<12;i++)rod([2.84,1.119,-3.69],[2.851+.122*Math.cos(i),1.53+.05*Math.sin(i),-3.69+.105*Math.sin(i)],.011,walnut);
 h.lamp(1.42,1.67,-8.97,0xffad64,3,3.6);
}
export function bourgogne(h){
 const {box,cyl,ball,rod,sign,solid}=h;
 h.width=3.42;h.sky=h.night?0x14223a:0xb9d6e0;
 const wall=(x,z,w,d,H=6.682,c=plaster)=>{
  box(x,H/2,z,w,H,d,c);solid(x,z,w,d);
 };
 box(0,-.104,0,7.22,.199,26.25,0x48382e);
 for(let i=0;i<30;i++)box(-3.364+.232*i,.002,-1.661,.227,.024,17.48,[0x986543,0x91603e,0x986748][i%3],'wood');
 for(const z of [10,-11.5])for(let i=-4;i<=4;i++)for(let j=-3;j<=3;j++)box(i*.77,.004,z+j*.798,.762,.024,.789,i%2?grey:0x938e83);
 for(const k of sides){
  box(3.526*k,3.85,0,.221,7.78,26.1,plaster);
  box(3.371*k,.402,0,.092,.81,26.08,0x71634d);
  box(3.382*k,.858,0,.136,.088,26,walnut,'wood');
  box(3.359*k,1.79,9.967,.166,3.58,6.16,brick);
  for(let j=0;j<28;j++)box(3.252*k,.122*j,10,.066,.012,6.07,0xb9825a);
  box(k*2.283,3.691,6.961,2.421,7.381,.182,plaster);
  solid(k*2.283,6.961,2.421,.26);
  casement(h,k*2.182,1.55,7.086,1.867,2.456,h.night);
  casement(h,k*2.182,5.29,7.086,1.67,1.958,h.night);
  box(1.054*k,1.661,6.498,.11,3.322,1.036,walnut,'wood');
  solid(1.054*k,6.498,.126,1.036);
  box(1.051*k,1.73,7.191,.15,3.46,.196,walnut,'wood');
  for(let j=0;j<7;j++)box(2.247*k,.422+j*.377,7.179,2.233,.051,.073,walnut,'wood');
  pot(h,k*2.691,0,8.084,.328);solid(k*2.691,8.084,.773,.756);
  box(k*1.534,1.534,12.766,1.557,3.05,.116,black,'wood');
  rod([k*.233,1.304,12.7],[k*.233,1.304,12.58],.051,brass,'metal');
  for(let j=0;j<12;j++){
   const p=i=>[k*.233+.083*Math.sin(i*Math.PI/6),1.236+.12*Math.cos(i*Math.PI/6),12.584];
   rod(p(j),p(j+1),.014,brass,'metal');
  }
 }
 box(0,5.39,6.98,2.24,4.272,.215,brick);
 casement(h,0,5.29,7.103,1.776,1.958,h.night);
 box(0,3.398,7.468,7.08,.211,1.537,walnut,'wood');
 for(let i=-16;i<=16;i++)rod([i*.216,3.769,7.011],[i*.216,3.457,8.298],.115,grey);
 // Front court clothesline, paper lanterns and a brass slot in the post box.
 rod([-3.32,3.42,9.8],[3.32,3.091,9.8],.018,walnut);
 for(const x of [-2.45,1.87,2.553]){
  const y=3.252-x*.05;
  box(x,y-.397,9.8,.581,.811,.034,x<0?ivory:0x5b8191,'velvet');
  for(const k of sides)box(x+.199*k,y,9.79,.033,.122,.069,walnut);
 }
 box(-1.49,1.42,7.324,.57,.673,.19,0x612a1b,'wood');
 box(-1.49,1.589,7.429,.441,.056,.031,black);
 sign(-1.49,1.38,7.43,.347,.144,'箱 信',ivory);
 moving(h,-1.49,1.612,7.475,k=>k.box(0,0,0,.366,.171,.022,ivory),(o,t,dt,s)=>{o.visible=s.book.mail===3;});
 box(0,3.927,4.536,7,.149,4.828,plaster);
 box(1.38,3.927,-.693,4.22,.149,5.63,plaster);
 for(let i=0;i<7;i++)box(i<3?0:1.38,3.73,6.31-i*1.5,i<3?7:4.22,.223,.163,walnut,'wood');
 box(0,3.342,7.204,2.404,.318,.161,walnut,'wood');
 sign(0,3.036,7.31,1.421,.25,'安 平 出 入',ivory,walnut);
 // A tear-off calendar and two framed panels above the phonograph.
 box(-2.589,1.967,2.094,.906,1.371,.124,walnut,'wood');
 print(h,-2.589,1.936,2.162,.852,1.21,calendar);
 for(const k of sides){
  box(-3.371,1.939,4.189+.741*k,.063,1.493,1.128,walnut,'wood');
  box(-3.33,1.94,4.189+.741*k,.053,1.437,1.052,ivory);
  print(h,-3.298,1.94,4.189+.741*k,1.052,1.437,k<0?landscape:river,Math.PI/2);
 }
 for(const z of [4.44,.44,-5.54]){
  const x=z>0?0:1.366;
  bulb(h,x,2.968,z,.814,.78);h.lamp(x,2.55,z,0xffc790,10,5.8);
 }
 // Open stairs up to the small room above the rear service space.
 h.elevation=(x,z)=>x<-.73?clamp((2.044-z)/5.44,0,1)*2.88:0;
 wall(-.732,-5.475,.153,14.97);wall(-2.856,-.736,1.211,5.564);
 for(let i=0;i<16;i++){
  const z=1.874-.34*i;
  box(-1.556,.09*(i+1),z,1.459,.18*(i+1),.34,walnut,'wood');
  box(-1.55,.18*(i+1),z,1.459,.022,.346,0x9a6747,'wood');
  if(i%3===0)box(-.905,.18*(i+1)+.476,z,.053,.952,.053,walnut,'wood');
 }
 rod([-.905,.982,2.044],[-.905,3.862,-3.396],.042,walnut,'wood');
 box(-2.08,2.796,-8.192,2.747,.168,9.6,walnut,'wood');
 box(-2.08,6.41,-3.9,2.715,.178,18.33,plaster);
 wall(-2.11,-8.522,2.662,.156);box(0,3.31,-13,7,6.62,.175,plaster);
 casement(h,-2.075,4.754,-8.386,1.985,1.877,h.night);
 print(h,-2.075,4.754,-8.342,1.97,1.853,courtyard);
 box(-2.04,3.656,-7.426,2.227,.116,.889,walnut,'wood');solid(-2.04,-7.426,2.227,.889);
 for(const x of [-2.986,-1.124])for(const z of [-7.181,-7.72])box(x,3.27,z,.095,.786,.095,walnut);
 counterLamp(h,-2.691,3.726,-7.559);
 for(let i=0;i<7;i++)box(-1.475,3.75+.051*i,-7.426,.321,.049,.385,[ink,walnut,0x93522d][i%3]);
 box(-2.018,3.726,-7.276,.427,.013,.361,ivory);
 print(h,-2.018,3.734,-7.276,.424,.356,manuscript,0,true);
 for(let j=0;j<7;j++){
  for(const k of sides)box(-1.475+k*.12,3.75+.051*j,-7.225,.021,.045,.026,brass,'metal');
  box(-1.475,3.75+.051*j,-7.226,.115,.019,.03,ivory);
 }
 cyl(-2.37,3.803,-7.376,.072,.163,ink,'mirror');
 for(let j=-1;j<=1;j++)rod([-2.37,3.81,-7.376],[-2.37+j*.086,4.029-.043*j,-7.398],.011,walnut);
 rod([-2.258,3.755,-7.184],[-2.365,3.755,-7.061],.014,black);
 rod([-2.258,3.755,-7.184],[-2.228,3.755,-7.216],.014,brass,'metal',8,.001);
 h.lamp(-2.316,4.49,-6.585,0xffd798,6,4);
 // Lacquer screen, wall clock, scrolls, tea service, stools and sideboard.
 wall(.435,-1.26,2.267,.22);wall(3.179,-1.26,.51,.22);
 box(2.245,3.147,-1.26,1.499,.863,.236,walnut);
 clock(h,.432,2.736,-1.027,.461);
 for(const x of [-.321,1.212]){
  box(x,1.78,-1.082,.323,1.777,.036,0x953322);
  for(let i=0;i<5;i++)sign(x,2.37-i*.297,-1.055,.282,.271,(x<0?'春來福滿堂':'日暖花開早')[i],ivory);
 }
 desk(h,.786,.087,1.94,.617,.894);
 turned(h,.407,.894,.09,.169,.471,[[.6,0],[1,.42],[.43,.73],[.57,1]],0x345f63);
 desk(h,1.674,3.297,1.396,1.251,.825);
 teapot(h,1.548,.829,3.289);
 for(const z of [2.184,4.417])desk(h,1.706,z,.462,.461,.431);
 h.actor(2,1.706,2.184,0,'audience');
 phonograph(h,-2.31,3.192);
 kitchen(h);
 box(1.394,3.94,-8.26,4.16,.184,9.7,plaster);
 stop(h,'receive','天井',-1.17,8.911,'打开信箱','亚尔培路　·　步高里',[-1.498,1.51,7.32],{
  use({book:b,receipt}){
   b.mail=letter(b.mail,'receive');
   if(b.mail===4)receipt('步 高 里　·　冬 日 家 書','阿娘，展信安好','我在北苏州路写信，年末就回家。');
   else receipt('步 高 里　·　門 前 信 箱','今日尚无来信','可以去北苏州路的邮政总局寄一封家书');
  }});
 stop(h,'record','客堂',-1.177,4.699,'转动留声机','唱针落下，听一段原创舞曲。',[-2.254,1.451,3.143],{
  caption:b=>b.record?'停下唱片':'播放唱片',
  use({book:b,message}){b.record=!b.record;message(b.record?'唱片正在转动　·　浦江摇摆':'唱针已抬起');}});
 stop(h,'stove','灶披间',1.397,-7.656,'看炉火','水壶里的水已经烧开了。',[1.37,1.018,-9.55],{
  camera:[[1.26,1.768,-8.014],[1.44,.924,-9.65],55],note:'双眼灶一边架锅，一边坐着铜水壶。'});
 stop(h,'study','亭子间',-1.811,-5.624,'翻开手稿','沿木梯上楼，桌上有一页手稿。',[-2,3.811,-7.35],{
  use({receipt}){receipt('亭 子 間　·　未 刊 手 稿','弄堂的早晨','天井里晾着蓝布衫，楼下的茶壶先醒了。');}});
 h.hint=b=>b.mail===3?'门前信箱里有一封家书':'点击左上角地点可自动步行';
}
