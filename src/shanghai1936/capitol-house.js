// https://www.thepaper.cn/newsDetail_forward_26029325
// Historic chair totals, colours, box distribution, wall figures and
// overhead grille. Row spacing, relief silhouettes and ticket desk inferred.
import {shell,plaque,close} from './east-rooms.js';
import {stop,sides,brass,ivory,walnut,counterLamp} from './fittings.js';
const trim=0xbf8949,crimson=0x701d29,navy=0x112339,blue=0x245886,ink=0x191e29;
const pi=Math.PI;
function auditorium(h){
 const b=h.box;
 const counts=h.seats={stalls:0,gallery:0,boxes:0};
 function chair(section,x,y,z){
  counts[section]++;
  b(x,y+.247,z,.447,.452,.393,navy);
  b(x,y+.471,z,.513,.119,.492,blue,'velvet');
  b(x,y+.658,z+.212,.514,.753,.145,blue,'velvet');
  b(x,y+.929,z+.294,.362,.019,.017,trim);
  for(const s of sides)b(x+s*.258,y+.642,z,.054,.074,.456,walnut,'wood');
 }
 for(const s of sides){
  const count=s<0?14:15;
  h.solid(s*(.991+count*.294),-1.141,count*.588,16.69);
  for(let j=0;j<20;j++)for(let k=0;k<count;k++){
   const x=s*(1.273+k*.588),z=-9.026+j*.83;
   chair('stalls',x,0,z);
   if(k===j%9+2&&j%4===1)h.actor(j%12+(s+1),x, z-.017,pi,'audience');
  }
 }
 // Cantilevered second floor, no support columns through the stalls.
 b(0,4.696,10.337,24.372,.632,12.854,0xd5b485);
 for(let i=-5;i<=5;i++){
  const x=i*2.139;
  b(x,4.311,10.413,.192,.151,12.374,walnut,'wood');
  b(x,4.226,10.413,.061,.031,12.371,trim,'metal');
 }
 for(const z of [5.13,8.437,11.757,15.214]){
  b(0,4.164,z,24.315,.164,.291,trim);
  for(const x of [-8.552,0,8.552]){
   h.cyl(x,4.043,z,.578,.162,brass,'metal',20);
   h.cyl(x,3.938,z,.413,.084,ivory,'glow',20);
  }
 }
 b(0,5.268,3.914,24.369,1.324,.192,crimson,'velvet');
 for(const y of [4.559,5.756,5.93])b(0,y,3.786,24.372,.091,.091,trim,'metal');
 for(let j=0;j<12;j++){
  const z=4.693+.877*j,y=5.041+j*.227;
  b(0,(y+4.997)/2,z,24.227,y-4.997,.881,0x5b3140);
  for(const s of sides)for(let i=0;i<(j===0?16:15);i++)chair('gallery',s*(1.267+i*.587),y,z);
 }
 for(const s of sides)for(let j=0;j<4;j++){
  const z=-9.931+j*3.391,x=s*10.911,y=3.12+j*.192;
  b(x,y-.112,z,2.952,.338,3.184,0xbd8850);
  b(s*9.453,y+.419,z,.174,1.029,3.157,crimson,'velvet');
  for(const k of sides)b(x,y+.392,z+k*1.527,2.925,.981,.117,crimson,'velvet');
  for(const a of [.181,.879,.962])b(s*9.329,y+a,z,.114,.051,3.178,brass,'metal');
  for(const t of sides)for(const k of sides)chair('boxes',x+t*.386,y+.055,z+k*.492);
 }
}
function crown(h){
 const b=h.box;
 for(const s of sides)for(let j=0;j<10;j++){
  const z=-13.37+2.838*j,x=12.169*s,y=9.51;
  b(x,y,z,.178,3.662,1.961,crimson,'velvet');
  b(x,y-1.771,z,.754,.179,1.904,trim);
  h.ball(x-.207*s,y+.741,z,.294,.357,.317,ivory);
  h.cyl(x-.194*s,y-.044,z,.446,1.173,ivory,'paint',10,.261);
  h.cyl(x-.203*s,y-1.073,z,.564,.901,ivory,'paint',10,.422);
  for(const k of sides)h.rod([x-.192*s,y+.313,z+k*.227],[x-.211*s,y+.903,z+k*.766],.106,ivory);
  b(x,5.151,z-1.271,.314,9.094,.313,trim);
  b(x-.225*s,2.016,z-1.271,.175,1.159,.197,ivory,'glow');
 }
 for(const s of sides){
  b(s*11.902,11.621,0,.984,.636,33.669,trim);
  b(s*11.41,11.907,0,.129,.131,33.669,ivory,'glow');
 }
 const arc=(r,j)=>[r*Math.sin(pi*j/32),13.852-.024*r*r,r*Math.cos(pi*j/32)-1.89];
 for(let j=0;j<64;j++){
  for(let k=1;k<=10;k++){
   h.rod(arc(k,j),arc(k,j+1),k%5?.041:.138,trim,'metal',6);
   h.rod(arc(k-1,j),arc(k,j),.041,trim,'metal',5);
  }
 }
 for(let k=0;k<5;k++)h.cyl(0,13.682-.259*k,-1.89,2.987-k*.44,.26,k%2?brass:ivory,k%2?'metal':'glow',40);
}
export function capitol(h){
 const b=h.box;
 shell(h,12.585,17.477,14.53,0xc09979);
 h.title='光陆大戏院 · 观众厅';h.pitch=.107;h.entry=14.398;
 auditorium(h);crown(h);
 b(0,1.136,-15.089,18.807,2.243,4.278,walnut,'wood');
 b(0,1.447,-15.157,18.78,1.546,4.712,ink);
 b(0,6.052,-16.533,17.243,10.853,.768,navy);
 h.solid(0,-15.194,18.79,4.994);
 for(const s of sides){
  for(let i=0;i<16;i++)h.cyl(s*(6.019+.256*i),5.811,-15.937+.261*Math.sin(i),.276,11.564,i%2?0x962234:crimson,'velvet');
  for(let k=0;k<3;k++)b(s*(5.697+.195*k),5.911,-15.12,.123,9.816,.215,k===1?ivory:brass,k===1?'glow':'metal');
  for(let j=0;j<=21;j++){
   const p=i=>[6.113*s*Math.sin(i*pi/44),10.747+1.039*Math.cos(i*pi/44),-15.114];
   h.rod(p(j),p(j+1),.177,brass,'metal');
  }
 }
 h.screen(0,5.7,-15.944,11,8.03);
 h.seat=[[0,2.69,-1.727],[0,5.7,-15.944]];
 b(0,8.117,15.676,23.472,6.277,2.837,navy);
 for(const s of [-1,0,1]){
  b(s*2.101,9.447,14.252,1.271,1.021,.198,trim);
  b(s*2.101,9.447,14.125,1.097,.872,.147,ink);
  h.rod([s*2.101,9.446,14.268],[s*2.101,9.446,13.981],.184,s?navy:ivory,s?'paint':'glow');
 }
 const x=-5.731,z=10.726;
 h.solid(x,z,4.26,2.248);
 b(x,.546,z+.465,4.26,1.11,1.315,walnut,'wood');
 b(x,1.108,z+.539,4.526,.128,1.399,trim);
 for(const s of sides)b(x+s*1.979,2.128,z,.182,2.213,2.143,crimson);
 b(x,3.374,z,4.513,.631,2.31,navy);
 plaque(h,x,3.391,z+1.19,2.143,'房 票',crimson);
 counterLamp(h,x-1.012,1.181,z+.788);h.actor(6,x,z-.663,0,'clerk');
 for(let j=0;j<12;j++)b(x+.839,1.185+j*.011,z+.791,.291,.01,.132,j%2?ivory:trim);
 close(h,'capTicket','票房',x,13.517,'领取电影票','游戏放映原创短片《申城一日》。',[-4.817,1.749,14.453],[x,1.847,z],58,{
  use({book,inspect,receipt}){book.capitolTicket=true;inspect();receipt('光 陸 大 戲 院','申城一日　·　池座','循中央過道入場');}});
 stop(h,'film','观影',0,2.177,'放映短片','入座观看《申城一日》。',h.seat[1]);
 close(h,'boxRow','包厢',-10.781,-1.629,'看夹层包厢','东西各四间，每间四席。',[-5.052,6.322,2.191],[-10.847,4.31,-5.339],57);
 close(h,'gallery','楼座',0,-10.849,'回望楼座','池座五百八十席，楼座三百六十二席。',[.469,3.383,-11.494],[0,5.627,6.273],62);
 close(h,'lantern','放映室',10.912,8.746,'从楼上看银幕','北端为放映室。圆顶下布置铜格栅，侧墙有二十尊装饰像。',[.187,9.348,13.761],[0,6.627,-5.841],71);
}
