// The office entrance, on 府南左路, is independent of the galleries.
// Eight offices are recorded in the May 6 Shen Bao. The hall dimensions
// and capacity come from page 1 of the opening booklet's building report.
import {frame} from './foochow-street.js';
import {close,landing,plaque} from './east-rooms.js';
import {sides,clock,desk,counterLamp,teapot,bulb,pot} from './fittings.js';
import {books} from './weihai-house.js';
import {crest} from './aero-street.js';
import {exhibitPlate} from './aero-gallery.js';
const pi=Math.PI,cream=0xe3dac2,stone=0xac9c82,ivory=0xffedce,blue=0x1b4456,green=0x315d59,
 red=0x842426,ink=0x273636,gold=0xb68846,wood=0x794329,dark=0x422c21,brass=0xc69454;
const origin={x:0,z:0,a:1,b:0,angle:0};
function windowAt(h,x,z,angle,w,y=2.137){
 const f=frame(h,origin,x,z,angle);
 f.box(0,y,0,w+.242,1.844,.122,ink);
 f.box(0,y,.075,w,1.681,.061,h.night?0x354e6b:0xb7d4eb,'glow');
 for(let j=-1;j<=1;j++)f.box(w*j*.25,y,.127,.046,1.721,.065,ink);
 f.box(0,y+.358,.131,w,.058,.066,ink);
 f.box(0,y-.896,.11,w+.26,.118,.299,ivory);
}
function paintWall(h,x,z,w,a=0,H=3.785){
 const g=frame(h,origin,x,z,a);
 g.box(0,H/2,0,w,H,.136,cream);
 g.box(0,.472,.089,w,.944,.13,green);
 g.box(0,1.001,.153,w,.071,.082,dark);
 g.box(0,H-.276,.085,w,.268,.181,ivory);
}
function armchair(h,x,z){
 h.solid(x,z,.54,.526);
 h.box(x,.469,z,.509,.104,.506,wood,'wood');
 for(const s of sides)for(const t of sides)h.box(x+.218*s,.228,z+.219*t,.049,.46,.05,dark);
 h.box(x,.751,z+.206,.494,.528,.071,wood);
}
function paperwork(h,x,z,i){
 desk(h,x,z,1.794,.83,.833);
 armchair(h,x,z+.821);
 counterLamp(h,x-.561,.833,z-.157);books(h,x+.524,.833,z-.103,2+i%5);
 h.box(x,.852,z+.089,.461,.053,.463,blue);
 h.box(x,.885,z+.084,.354,.014,.42,ivory);
 for(let j=-3;j<=3;j++)h.box(x+j*.036,.896,z+.082,.005,.006,.246-.031*((i+j+3)%3),ink);
}
function offices(h){
 h.width=10.996;h.depth=13.867;h.entry=12.237;h.pitch=.021;
 h.title='航空协会东门 · 一楼会所';
 const b=h.box;
 h.access=(x,z,r)=>Math.abs(x)<(z<4.55+r?3.379+(4.55-z)*.064:10.914)-r;
 const split=(x,z,w,d,c=cream)=>{
  b(x,1.856,z,w,3.774,d,c);b(x,.465,z,w+.052,.938,d+.053,green);
  b(x,.959,z,w+.079,.046,d+.079,dark);
  h.solid(x,z,w+.056,d+.056);
 };
 b(0,-.106,9.214,22.158,.212,9.519,0xb2a593,'marble');
 b(0,3.808,9.214,22.149,.208,9.517,ivory);
 for(const t of [0,3.741])h.quad([-4.64,t,-13.942],[-3.446,t,4.59],[3.446,t,4.59],[4.64,t,-13.942],t?ivory:0xc2ad8d);
 paintWall(h,0,-13.912,9.238);
 paintWall(h,0,13.931,22.052,pi);
 for(const s of sides){
  paintWall(h,s*11.062,9.22,9.462,-s*pi/2);
  paintWall(h,s*7.261,4.538,7.653);
  paintWall(h,s*4.025,-4.654,18.536,-s*(pi/2-.064));
  for(let j=0;j<4;j++){
   const z=2.294-4.566*j,w=3.417+(4.55-z)*.064;
   split(s*.897,z-1.495,.144,1.49);
   split(s*.897,z+1.495,.144,1.49);
   for(const t of sides)b(s*.897,1.285,z+.741*t,.239,2.57,.108,wood);
   b(s*.897,3.125,z,.168,1.149,1.492,cream);
   b(s*.897,2.611,z,.196,.137,1.587,dark);
   if(j!==3)split(s*((w+.136)+.906)*.5,z-2.286,w-.751,.143);
   windowAt(h,s*(w-.106),z-.342,-s*(pi/2-.064),1.647);
   const x=s*(w+.78)/2;
   paperwork(h,x,z-.953,j+(s>0?2:4));
   const tag=['一','二','三','四','五','六','七','八'][2*j+(s>0?1:0)];
   plaque(h,.769*s,2.899,z,1.173,'室 '+tag,blue,-s*pi/2);
   h.officeCount=(h.officeCount||0)+1;
  }
  for(let j=0;j<2;j++)windowAt(h,s*10.913,7.316+j*3.594,-s*pi/2,1.855);
  for(let i=0;i<2;i++){
   windowAt(h,s*(6.032+2.784*i),13.769,pi,1.812);
   bulb(h,6.589*s,3.126,6.692+i*4.564,.562);
  }
  pot(h,9.613*s,0,12.414,.416);
  b(.641*s,1.636,13.768,1.255,3.272,.094,wood);
  b(.641*s,2.083,13.677,1.081,1.787,.091,blue);
  b(.127*s,1.386,13.556,.067,.371,.09,brass);
 }
 for(let j=-2;j<=3;j++)bulb(h,0,3.131,1.642+j*4.197,.529,.887);
 for(let j=0;j<13;j++)b(-5.161,.161*j+.07,8.927-.287*j,2.316,.161*j+.138,.298,wood);
 h.solid(-5.161,7.187,2.381,3.801);
 for(const s of sides){
  const x=-5.161+s*1.103;
  for(let j=0;j<13;j+=2)b(x,.559+.161*j,8.927-.287*j,.071,.885,.078,dark);
  h.rod([x,1.007,8.927],[x,2.939,5.483],.044,wood);
 }
 clock(h,0,2.871,-13.591,.418);
 desk(h,5.272,7.687,4.476,.895,1.086);
 b(5.272,.508,8.123,4.396,1.019,.087,green);
 plaque(h,5.273,.632,8.221,2.353,'處 事 辦',blue);
 books(h,4.414,1.091,7.576,4);teapot(h,5.613,1.089,7.698);counterLamp(h,6.697,1.087,7.68);
 exhibitPlate(h,5.96,2.371,4.714,2.774,'飛 行','wing');
 h.actor(4,5.591,6.833,.137,'idle');
 h.actor(12,-2.669,-.692,1.64,'idle');
 close(h,'counter','办事处',5.02,9.322,'看办事处','陈列馆和会所分门出入。这一侧是会所，办公家具按同期样式推绘。',[4.705,1.756,9.482],[5.787,1.324,7.506],56);
 close(h,'office','办公室',.031,-2.389,'看办公室和文册','报载底层有八间大小办公室。房号、各室分隔和桌上文册为推绘。',[.316,1.531,-2.362],[2.586,1.211,-3.124],59);
 close(h,'hallway','走廊',-.014,-10.257,'沿机身回望东门','建筑中间的过道贯穿办公区。',[.104,1.556,-12.314],[0,1.663,9.431],62);
 landing(h,'up','大礼堂',-5.075,10.326,'上楼看礼堂',2,.023,8.711,[-5.217,2.017,6.581]);
}

const length=18.29,stage=-7.529;
const half=z=>3.275+1.22*(z+length*.5)/length;
const roof=z=>4.669-1.087*(.5+z/length);
// West podium and east exit. The report records 350 seats. Row divisions
// and aisle pitch are reconstructed, not a surviving seat chart.
export function seatPlan(){
 const rows=[];
 for(let i=0;i<22;i++){
  const z=-6.134+.666*i,count=i<6?7:i<17?8:9;
  const pitch=(half(z)-.648)/count;
  rows.push({z,count,pitch});
 }
 return rows;
}
function auditorium(h){
 h.title='航空协会大礼堂 · 二楼';
 const b=h.box;
 h.entry=8.692;h.width=4.58;h.depth=length*.5+.64;h.pitch=.066;
 h.access=(x,z,r)=>Math.abs(x)+r<half(z)-.071&&z>stage+r&&z<length*.5+.302-r;
 h.elevation=(x,z)=>Math.max(0,(z-stage)*.031);
 h.seats=0;
 const edge=(s,z,y)=>[s*half(z),y,z],Y=z=>h.elevation(0,z);
 for(const s of sides){
  const a=-length*.5,Z=length*.5;
  for(const [lo,hi,c]of [[-.09,1.493,green],[1.493,1.588,gold],[1.588,3.455,cream]]){
   h.quad(edge(s,a,lo),edge(s,a,hi),edge(s,Z,hi),edge(s,Z,lo),c);
  }
  h.quad(edge(s,a,3.455),edge(s,a,roof(a)),edge(s,Z,roof(Z)),edge(s,Z,3.455),ivory);
  for(let j=0;j<6;j++){
   const z=-6.881+j*2.834,x=s*(half(z)-.089);
   windowAt(h,x,z,-s*(pi/2+.0666),1.812,2.416);
  }
 }
 for(let i=-7;i<7;i++){
  const p=(k,z)=>[half(z)*k/7,roof(z)+.844*(1-(k/7)**2),z];
  const A=-length/2,Z=length/2;
  h.quad(p(i,A),p(i+1,A),p(i+1,Z),p(i,Z),ivory);
  for(let j=0;j<6;j++){
   const z=-7.906+3.099*j;
   h.rod(p(i,z),p(i+1,z),.061,stone,'paint',6);
  }
 }
 for(let i=0;i<4;i++){
  const z=-6.461+4.359*i;
  bulb(h,0,roof(z)-.207,z,.984,1.46);
 }
 paintWall(h,0,length*.5+.32,9.29,pi,4.965);
 for(const s of sides)b(s*.508,1.894,9.317,1.006,2.948,.134,wood);
 for(const j of [-1,0,1]){
  const A=stage,Z=9.592;
  const x=(a,z)=>j===0?a*.535:a===j?j*half(z):j*.535;
  const p=(a,z)=>[x(a,z),Y(z),z];
  h.quad(p(-1,A),p(-1,Z),p(1,Z),p(1,A),j?0xb89567:0x87382a,'wood');
 }
 for(const [i,{z,count,pitch}]of seatPlan().entries()){
  const y=Y(z);
  for(const s of sides){
   const w=count*pitch;
   h.solid(s*(.544+w*.5),z,w,.534);
   for(let j=0;j<count;j++){
    h.seats++;
    const x=s*(.544+(j+.5)*pitch);
    b(x,y+.438,z,pitch*.947,.066,.394,wood,'wood');
    b(x,y+.718,z+.196,pitch*.969,.553,.062,(i+j)%4?dark:wood,'wood');
    b(x,y+.986,z+.194,pitch*.963,.042,.069,wood,'wood');
    if(!(j%2))b(x,y+.781,z+.228,.091,.036,.013,brass,'metal');
    for(const t of sides)b(x+t*pitch*.426,y+.207,z,.031,.462,.363,ink);
   }
  }
 }
 b(0,.231,-8.424,6.57,.488,1.874,wood);
 b(0,2.713,-9.144,6.798,5.469,.185,blue);
 b(0,4.446,-8.944,6.587,.552,.223,red);
 for(const s of sides){
  for(let i=0;i<9;i++)h.cyl(s*(1.655+.188*i),2.443,-8.835+.045*(i%2),.136,4.102,i%2?0x732021:red,'velvet',10);
  pot(h,s*2.232,.491,-8.069,.28);
 }
 crest(h,frame(h,origin,0,-8.975),3.201,.124,.51,brass);
 plaque(h,0,2.162,-8.819,3.054,'會 協 空 航 國 中',blue);
 b(0,1.017,-8.148,.927,1.051,.476,dark,'wood');
 b(0,1.596,-8.146,1.077,.129,.568,wood,'wood');
 b(0,1.213,-7.886,.715,.428,.049,green);
 b(0,1.674,-8.139,.548,.031,.396,ivory);
 h.rod([-.363,1.662,-8.192],[-.363,2.004,-8.192],.024,brass,'metal');
 h.ball(-.363,2.052,-8.192,.074,.121,.078,ink);
 h.lamp(0,3.713,-6.466,0xffedcd,10.812,7);
 close(h,'platform','讲台',0,-7.041,'看西端讲台','开幕来宾先参观展室，后到大礼堂听讲。布幕、讲桌和话筒式样均为推绘。',[.77,1.657,-4.264],[0,2.204,-8.755],52);
 close(h,'audience','入座',0,.614,'在中排入座','《落成纪念册》记有三百五十座。游戏按此总数排成二十二排，具体排法为估算。',[-.749,1.439,.501],[0,2.236,-8.161],65);
 close(h,'vault','仰望屋架',0,4.819,'看礼堂拱顶','东门上楼入场，沿中间过道向西走。礼堂长18.29米，两端宽度不同。',[-.231,1.726,7.92],[-1.526,4.064,-1.212],69);
 landing(h,'down','一楼会所',0,7.974,'返回东门',1,-4.032,10.377,[0,1.914,9.557],pi*.5);
}
export function airOffice(h){if(h.level===2)auditorium(h);else offices(h);}
