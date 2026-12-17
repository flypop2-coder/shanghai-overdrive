import {shell,plaque,close,landing} from './east-rooms.js';
import {sides,brass,ivory,walnut,black,clock,desk,pot,teapot,casement,counterLamp} from './fittings.js';

const pi=Math.PI,blue=0x284d79,sky=0x4886a6,brick=0x8a4d38,wood=0x835232,
 green=0x203d30,cream=0xe9dbb9,gold=0xf4c466,red=0x812825;

// A household in November 1936. Decoration and personal items are
// illustrative. No retrospective display of the later collected works.
function stairs(h){
 const b=h.box;
 for(let i=0;i<14;i++){
  const z=-1.791-.224*i,y=.194*i+.098;
  b(1.159,y,z,1.161,y*2,.231,wood,'wood');
  b(1.159,2*y,z+.098,1.177,.042,.047,walnut,'wood');
  if(!(i%2))b(.591,2*y+.377,z,.045,.78,.044,walnut);
 }
 h.rod([.594,.975,-1.707],[.594,3.201,-4.304],.046,walnut);
 h.solid(1.164,-3.23,1.162,3.18);
}
function documents(h,x,y,z){
 for(let i=0;i<7;i++){
  const X=x+.012*Math.sin(i*2.5),Z=z+i*.018;
  h.box(X,y+i*.012,Z,.334,.012,.271,i%2?ivory:cream,'paint',i*.021);
 }
 for(let i=-4;i<=4;i++)h.box(x+i*.031,y+.081,z+.11,.008,.003,.166-(i%2)*.039,black);
 h.box(x+.315,y+.053,z,.103,.107,.115,blue);
 h.rod([x+.315,y+.061,z],[x+.366,y+.319,z-.077],.008,black);
}
function balcony(h,y){
 const b=h.box;
 b(0,.021,5.216,3.927,.049,y,0x938c7e);
 for(let j=-9;j<=9;j++)b(j*.192,.822,5.17+y*.5,.043,1.644,.041,black);
 for(const H of [.211,1.211,1.534])b(0,H,5.17+y*.5,3.59,.041,.067,black);
}
function above(h,top){
 const b=h.box;
 if(top){
  h.sky=h.night?0x23314c:0xbad9ee;h.width=1.791;h.depth=5.801;
  b(0,3.073,-1.312,3.887,.164,9.725,cream);
  b(0,1.529,-6.017,3.883,3.131,.201,cream);
  for(const s of sides){
   b(s*1.846,1.516,-1.313,.17,3.043,9.722,cream);
   b(s*1.423,1.516,3.437,.974,3.043,.252,brick,'brick');
   h.solid(s*1.423,3.437,.974,.252);
   b(s*1.874,.569,4.621,.068,1.113,2.462,black);

  }
  b(0,-1.613,12.841,41.308,10.214,.6,brick,'brick');
  for(let j=-7;j<=7;j++)for(let k=-2;k<=0;k++){
   b(j*2.74,k*3.251+1.481,12.433,1.485,1.822,.184,h.night&&j%3?0x37322c:0x849393);
   b(j*2.74,k*3.251+.567,12.376,1.607,.087,.249,cream);
  }
 }else shell(h,1.946,6.142,3.041,cream);
 h.title=top?'六十四号 · 三楼阳台':'六十四号 · 二楼起居室';
 h.spawn={x:-.439,z:-2.004,heading:0};h.entry=-2.004;
 b(0,.009,top?-.159:0,3.813,.025,top?11.993:12.298,wood,'wood');
 for(const s of sides)casement(h,1.693*s,1.876,-3.939,1.607,1.388,h.night,-s);
 casement(h,0,1.875,-5.852,2.562,1.583,h.night);
 if(!top){
  stairs(h);
  for(const x of [-.84,.84])casement(h,x,1.771,5.686,1.463,1.729,h.night);
  const x=-1.247,z=.388;
  b(x,.284,z,1.02,.571,2.147,walnut,'wood');
  b(x,.604,z,1.058,.221,2.198,ivory);
  b(x,.736,z+.277,1.06,.114,1.426,blue,'velvet');
  b(x,.752,z-.791,.842,.142,.447,cream);
  h.solid(x,z,1.05,2.226);
  desk(h,.289,4.909,2.537,.839);
  counterLamp(h,-.474,.841,4.811);documents(h,.467,.846,4.806);
  for(let i=0;i<4;i++)b(1.073,.876+i*.043,4.869,.341,.041,.254,i%2?red:green,'wood');
  b(1.414,1.146,.716,.754,2.29,1.842,walnut,'wood');
  for(let i=0;i<4;i++){
   const y=.359+i*.531;
   b(.997,y,.707,.111,.446,1.718,wood);
   b(.911,y,.705,.079,.057,.351,brass,'metal');
  }
  h.solid(1.414,.72,.863,1.866);
  close(h,'pages','书桌',0,3.648,'看桌上的文稿','一九三六年十一月迁居。散页和书桌为示意，后来编校全集的地点包括楼下客堂与亭子间。',[-.007,1.492,4.051],[.448,.878,4.917],48);
  close(h,'bed','起居室',.147,.281,'看起居室','二、三楼开间相近，家具位置为推绘。',[.831,1.537,2.772],[-.829,1.214,.065],60);
  landing(h,'upstairs','三楼',.876,-1.106,'上三楼',3,-.439,-2.004,[1.161,1.231,-2.81],0);
 }else{
  balcony(h,1.308);
  h.rod([-1.688,2.386,4.988],[1.688,2.469,4.988],.014,black);
  for(const s of sides){
   const x=s*.974;
   for(let j=-4;j<=4;j++)b(x+j*.118,1.852,4.974+.026*Math.cos(j*2.682),.128,1.174,.067,s>0?0xe1e7dd:0x9eb5c2);
   for(const k of sides)b(x+.378*k,2.457,4.987,.03,.148,.091,wood);
   casement(h,s*1.423,1.828,3.613,.71,1.724,h.night);
  }
  desk(h,-1.218,.903,1.011,2.442);
  teapot(h,-1.181,.852,.631);
  pot(h,1.279,0,4.382,.366);
  close(h,'linen','晾台',.017,3.673,'走到晾台','三楼临弄的一侧，晾衣绳和铁栏外是成排天井。',[.106,1.471,2.189],[.288,1.556,4.938],65);
 }
 landing(h,'down','下楼',-.47,-3.638,top?'下到二楼':'下到客堂',top?2:1,.582,-.859,[-.388,.78,-4.664],0);
}
export function joffre64(h){
 if(h.level>1)return above(h,h.level===3);
 const b=h.box;
 h.title='霞飞坊六十四号 · 小天井与客堂';h.width=1.79;h.depth=7.772;h.entry=6.772;h.pitch=-.109;
 h.sky=h.night?0x23314c:0xbad9ee;
 b(0,-.093,0,3.919,.188,15.81,0xb2a391,'marble');
 b(0,.011,-1.637,3.811,.025,12.448,wood,'wood');
 b(0,3.191,-1.637,3.87,.199,12.495,cream);
 for(const s of sides){
  b(1.843*s,1.529,-1.637,.133,3.178,12.495,cream);
  b(1.748*s,.469,-1.637,.086,.918,12.419,walnut,'wood');
  b(1.846*s,.723,6.232,.138,1.446,3.334,brick,'brick');
  b(1.858*s,1.48,6.232,.172,.093,3.337,0x968675);
  b(1.553*s,1.656,4.48,.553,3.312,.207,brick,'brick');
  h.solid(1.541*s,4.48,.565,.21);
  b(1.55*s,1.071,7.648,.269,2.142,.263,brick,'brick');
  for(let i=0;i<8;i++)b((.103+i*.159)*s,.877,7.648,.027,1.754,.043,black);
  pot(h,s*1.265,.013,5.817,.251);
 }
 for(const y of [.213,1.498])b(0,y,7.632,3.164,.049,.065,black);
 for(const x of [-1.244,1.244])b(x,1.482,4.54,.095,2.973,.167,green);
 b(0,2.889,4.506,3.21,.594,.205,brick,'brick');
 plaque(h,0,2.873,4.692,.746,'64',blue);
 b(0,1.534,-7.83,3.788,3.068,.173,cream);
 casement(h,1.067,1.777,-7.638,1.191,1.619,h.night);
 b(-.46,1.072,-7.611,1.062,2.144,.112,green,'wood');
 for(let i=0;i<4;i++)b(-.468,.331+i*.477,-7.546,.794,.359,.046,walnut);
 b(-.109,1.119,-7.456,.113,.183,.141,black);
 h.ball(-.098,1.154,-7.316,.058,.058,.061,brass,'metal');
 stairs(h);
 desk(h,-1.164,1.482,.895,2.982);
 teapot(h,-1.115,.84,1.171);documents(h,-1.184,.851,2.219);
 clock(h,0,2.246,-7.664,.273);
 for(const z of [2.631,-4.415]){
  h.cyl(0,2.847,z,.023,.59,walnut);
  h.ball(0,2.506,z,.174,.178,.176,ivory,'glow');
 }
 for(let i=0;i<3;i++){
  const y=.224+i*.391;
  b(1.326,y,1.387,.724,.379,1.053,wood,'wood');
  b(.952,y,1.387,.081,.05,.318,black);
  b(1.326,y+.151,1.387,.784,.044,1.056,walnut);
 }
 h.solid(1.342,1.386,.817,1.093);
 desk(h,1.181,-6.313,.946,2.24,.811);
 for(const z of [-5.926,-6.798]){
  h.cyl(1.112,.826,z,.321,.043,black);
  h.cyl(1.112,1.004,z,.246,.329,0x49423c,'metal',24,.321);
  h.cyl(1.112,1.181,z,.327,.062,black);
  h.ball(1.112,1.22,z,.062,.057,.062,walnut);
 }
 close(h,'gate','天井',.055,5.788,'回望铁栅门','三层红砖排屋，前门的铁栅栏可以望穿小天井。',[.003,1.523,4.547],[.081,1.216,7.56],62);
 close(h,'table','客堂',-.032,2.051,'看客堂书桌','一九三六年十一月，许广平与周海婴迁入这幢房屋。',[-.107,1.408,2.833],[-1.144,.912,1.947],56);
 close(h,'spring','厨房后门',-.224,-6.244,'看厨房和后门','住户回忆，木质后门装的是弹簧锁，转角是厨房。',[.468,1.473,-5.588],[.22,1.135,-7.176],62);
 landing(h,'stairs','二楼',.749,-1.002,'沿木楼梯上楼',2,-.439,-2.004,[1,1.001,-2.923],0);
}

function arch(h,u,y,z,r,rise,color,rotate=false){
 const at=(i,d)=>{const x=u+(r+d)*Math.cos(i*pi/24);return rotate?[z,y+(rise+d)*Math.sin(i*pi/24),x]:[x,y+(rise+d)*Math.sin(i*pi/24),z];};
 for(let i=0;i<24;i++){
  h.quad(at(i,0),at(i+1,0),at(i+1,.337),at(i,.337),color);
  h.rod(at(i,.347),at(i+1,.347),.039,gold,'metal');
 }
}
export function mother(h){
 const b=h.box;
 h.width=h.depth=15.416;h.title='圣母大堂 · 中庭';h.entry=13.277;h.pitch=.362;
 h.access=(x,z,r)=>Math.min(Math.abs(x),Math.abs(z))+r<5.159;
 for(const rot of [0,1]){
  const band=(x,y,z,w,H,d,c,k)=>rot?b(z,y,x,d,H,w,c,k):b(x,y,z,w,H,d,c,k);
  band(0,-.111-rot*.005,0,10.666,.221,31.544,cream,'marble');
  for(const s of sides){
   band(0,5.284,s*15.617,10.927,10.678,.419,ivory);
   band(0,10.614,s*10.37,10.776,.396,10.548,ivory);
   for(const k of sides){
    band(s*5.34,5.284,k*10.473,.324,10.577,10.623,cream);
    for(const y of [.639,6.541,7.162,10.135])band(s*5.18,y,k*10.384,.24,y<1?1.31:.212,10.452,y<1?wood:y>7?gold:blue);
    for(const z of [7.352,11.681])casement(h,rot?k*z:5.093*s,4.278,rot?5.093*s:k*z,2.532,3.916,h.night,rot?0:-s);
   }
   arch(h,0,6.61,5.032*s,4.574,4.534,blue,rot);
   for(const t of sides)band(t*4.74,3.322,5.032*s,.347,6.64,.173,blue);
   for(let j=0;j<20;j++){
    const q=(a,d)=>{const v=a*pi/20,x=4.751*Math.cos(v),y=6.61+4.586*Math.sin(v);return rot?[d*s,y,x]:[x,y,d*s];};
    h.quad(q(j,5.101),q(j+1,5.101),q(j+1,15.432),q(j,15.432),j%2?0xc7b586:0xcbba91);
   }
   for(const y of [6.464,10.152])band(0,y,s*15.321,10.371,.214,.268,blue);
   for(let j=-1;j<=1;j++)arch(h,j*2.914,4.734,s*15.337,1.211,1.201,blue,rot);
  }
 }
 for(const u of sides)for(const v of sides){
  const x=u*4.904,z=v*4.904;
  h.cyl(x,3.39,z,.635,6.737,ivory,'marble',18);
  for(const y of [.245,.688,5.978,6.475])h.cyl(x,y,z,.808,.327,y<1?wood:gold,'metal',18);
  b(x,6.914,z,1.82,.62,1.82,blue);
  h.solid(x,z,1.443,1.443);
  b(x,9.996,z,1.029,5.824,1.027,cream);
 }
 // Drum, arched lights, pendentives and an inner hemisphere. Ornament is
 // deliberately abstract where no reliable colour record survives.
 const ring=(i,r,y)=>[Math.sin(i*pi/24)*r,y,Math.cos(i*pi/24)*r];
 for(let i=0;i<48;i++){
  const strip=(r,y,R,Y,c,k)=>h.quad(ring(i,r,y),ring(i+1,r,y),ring(i+1,R,Y),ring(i,R,Y),c,k);
  strip(7.561,10.138,5.097,12.795,blue);
  strip(5.097,12.795,5.097,14.221,ivory);
  strip(5.097,14.221,5.097,18.815,i%4===0?0xb9dae7:cream,i%4===0?'glow':'paint');
  for(const y of [12.811,13.854,18.664])strip(5.031,y,5.031,y+.208,gold,'metal');
  for(let j=0;j<15;j++){
   const a=j*pi/30,b=(j+1)*pi/30;
   strip(5.101*Math.cos(a),18.815+5.109*Math.sin(a),5.101*Math.cos(b),18.815+5.109*Math.sin(b),j===1||j===10?gold:i%4===1?sky:blue);
  }
  if(i%2===0)h.ball(...ring(i,4.544,20.778),.102,.098,.103,gold,'glow');
 }
 h.rod([0,8.481,0],[0,23.486,0],.047,brass,'metal');
 for(let j=0;j<2;j++){
  const r=2.117-j*.918,y=7.634+j*1.117;
  for(let i=0;i<24;i++){
   const p=ring(i*2,r,y);
   h.rod(p,ring(i*2+2,r,y),.073,brass,'metal');
   h.cyl(p[0],y+.176,p[2],.049,.331,ivory);
   h.ball(p[0],y+.426,p[2],.06,.117,.06,gold,'glow');
   if(!(i%4))h.rod(p,[0,y+1.74,0],.027,brass,'metal');
  }
 }
 h.solid(0,-13.14,10.429,4.93);
 b(0,.16,-13.34,10.642,.327,5.06,wood,'wood');
 for(let j=-2;j<=2;j++){
  const x=j*1.994;
  b(x,2.241,-12.392,1.989,4.174,.429,wood,'wood');
  b(x,2.166,-12.138,1.691,3.112,.143,j?blue:red,'velvet');
  arch(h,x,4.223,-12.09,.784,1.016,gold);
  for(const s of sides)h.cyl(x+s*.88,2.337,-12.013,.084,4.207,brass,'metal');
  for(const y of [.696,3.768,4.094])b(x,y,-12.017,1.848,.094,.087,brass);
  for(let k=0;k<12;k++)h.rod([x,2.645,-12.043],[x+.436*Math.sin(k*pi/6),2.645+.436*Math.cos(k*pi/6),-12.053],.018,gold,'metal');
  b(x,2.461,-11.972,.067,1.433,.051,ivory);b(x,2.706,-11.971,.683,.077,.069,ivory);
 }
 for(const s of sides){
  h.cyl(s*2.979,.863,-9.291,.135,1.617,brass,'metal');
  h.cyl(s*2.979,1.687,-9.291,.597,.141,gold,'metal',24);
  h.solid(s*2.979,-9.291,1.179,1.179);
  for(let i=0;i<13;i++){
   const x=s*2.979+Math.sin(i*2*pi/13)*.39,z=-9.291+Math.cos(i*2*pi/13)*.39,y=1.933+.077*Math.sin(i*3.165);
   h.cyl(x,y,z,.018,.399,ivory);
   h.ball(x,y+.241,z,.031,.061,.031,gold,'glow');
  }
 }
 close(h,'drum','穹顶',.983,1.193,'仰望穹顶','主穹顶下的鼓座与帆拱按修缮记载推绘。壁画以几何纹饰示意。',[.683,1.845,1.139],[0,18.336,0],71);
 close(h,'arches','拱券',7.161,0,'回看中庭四拱','由侧堂望向中庭，两侧拱券在鼓座之下相接。',[10.667,2.056,-.16],[-1.343,6.213,0],74);
 close(h,'tapers','烛台',-2.31,-8.165,'走近烛台','黄铜烛盘、细蜡烛与木隔扇。装饰细部依同类建筑推绘。',[-2.208,1.916,-8.429],[-3.109,1.91,-9.436],58);
 close(h,'screen','木隔扇',0,-7.389,'看木隔扇','内殿隔扇的构图为示意，原有画面的题材与配色仍待考证。',[0,1.713,-5.664],[0,2.792,-12.22],69);
}
