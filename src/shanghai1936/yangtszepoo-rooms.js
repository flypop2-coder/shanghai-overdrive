// Interpretive machinery rooms, based on photographs of the pumping hall,
// the 1924 control room and the cotton mill. Dials and ledgers are props.
import {desk,clock,bulb,moving,sides,brass,black,ivory,walnut,stop} from './fittings.js';
import {close,plaque} from './east-rooms.js';
const green=0x214943,jade=0x38635b,iron=0x363839,nickel=0xa19782,copper=0x9b5539,
 dark=0x1d2324,blue=0x324b6c,red=0x932e23,paper=0xe7dbb7,pi=Math.PI,tau=pi*2;
function shop(h,title,W,D,H){
 h.title=title;h.width=W-.277;h.depth=D-.39;h.entry=D-1.62;h.pitch=-.019;
 const b=h.box;
 b(0,-.126,0,2*W,.252,2*D,0xa1947d,'marble');
 for(let i=-4;i<=4;i++)b(i*W/5,.003,0,.021,.004,D*2,0x74695c);
 for(const s of sides){
  b(0,H*.5,D*s,2*W,H,.323,0xeadfc6);
  b(W*s,H*.5,0,.295,H,2*D,0xc4bba7);
  b(0,.751,(D-.161)*s,2*W,1.503,.131,green);
  b((W-.16)*s,.751,0,.121,1.502,2*D,green);
  b(s*1.282,.012,0,.057,.016,D*2,0xe5c078);
  b(.712*s,1.7,D-.241,1.346,3.395,.196,walnut,'wood');
  b(.712*s,2.127,D-.363,1.159,1.914,.048,dark);
  b(.14*s,1.197,D-.482,.069,.38,.061,brass,'metal');
  h.quad([W*s,H-.1,-D],[W*s,H-.1,D],[0,H+1.7,D],[0,H+1.7,-D],0x877663);
  for(const z of [-D,D])h.quad([0,H+1.743,z],[0,H-.188,z],[W*s,H-.188,z],[0,H+1.743,z],ivory);
 }
 const bays=5,d=D*2/bays;
 for(let i=0;i<bays;i++){
  const z=(i+.5)*d-D;
  for(const s of sides){
   const x=(W-.205)*s;
   b(x,H*.59,z,.068,H*.511,d-.481,h.night?0x3d4c58:0xc3d8dc,h.night?'paint':'glow');
   for(let k=-3;k<=3;k++)b(x-.055*s,H*.59,z+(d-.498)*k/6,.062,H*.518,.039,iron);
   for(let k=-4;k<=4;k++)b(x-.083*s,H*(.59+k*.064),z,.064,.043,d-.432,iron);
   const p=z-d/2;
   b(x,H*.462,p,.354,H*.938,.376,green);
   h.rod([x,H-.731,p],[0,H+1.434,p],.106,iron);
   for(let j=0;j<5;j++){
    const u=x*j/5,X=x*(j+1)/5,Y=H+1.431-j*.431;
    h.rod([u,H-.753,p],[u,Y,p],.037,iron);
    h.rod([u,Y,p],[X,H-.753,p],.034,iron);
   }
   if(i%2===0)bulb(h,s*W*.54,H-1.446,z,1.34,1.4);
  }
  b(0,H-.727,z-d/2,W*2,.151,.131,iron);
  bulb(h,0,H-1.84,z-d/2,1.144,1.37);
 }
 clock(h,0,H-.97,-D+.318,.621);
}
// Face the crank wheel towards +Z. Piston, link and rim use one phase.
const spin=t=>t*1.431;
const crank=.923,reach=3.111;
export function piston(t){
 const a=spin(t),x=crank*Math.cos(a),y=crank*Math.sin(a);
 return {x,y,end:x+Math.sqrt(reach*reach-y*y)};
}
function wheel(g,r,s,spokes){
 for(let j=0;j<40;j++){
  const pt=i=>[r*Math.cos(i*pi/20),r*Math.sin(i*pi/20),0];
  g.rod(pt(j),pt(j+1),s,iron,'metal',8);
 }
 for(let j=0;j<spokes;j++){
  const a=j*tau/spokes;
  g.rod([0,0,0],[r*Math.cos(a),r*Math.sin(a),0],s*.467,j===0?copper:green,'paint',6,s*.29);
 }
 g.rod([0,0,-s*1.3],[0,0,s*1.3],s*1.86,brass,'metal',20);
}
function motor(h,x,z,main){
 const y=1.988,b=h.box;
 b(x+1.238,.24,z-.241,9.722,.48,2.212,green);
 b(x+1.238,.21,z-.241,9.852,.12,2.315,nickel);
 h.solid(x+1.238,z-.241,9.878,2.399);
 b(x,1.046,z-.742,.76,1.916,.812,jade);
 b(x+4.488,1.151,z,2.393,1.622,1.044,jade);
 b(x+3.013,y-.26,z+.337,2.232,.086,.367,iron);
 for(const [d,r,len,col]of [[4.2,.613,1.824,green],[3.456,.686,.134,brass],[4.926,.686,.136,copper],[5.279,.517,.697,iron]]){
  h.rod([x+d-len/2,y,z+.296],[x+d+len/2,y,z+.296],r,col,'metal',24);
 }
 for(const s of sides){
  b(x+2.786,1.091,z+s*.443,.102,1.262,.112,green);
  h.cyl(x+4.71,y+1.232,z+.122*s,.114,1.49,copper,'metal');
 }
 h.rod([x-1.53,3.874,z-.786],[x+4.827,3.874,z-.786],.134,copper,'metal',12);
 for(let j=-1;j<=4;j++)h.rod([x+j-.049,3.874,z-.786],[x+j+.049,3.874,z-.786],.192,brass,'metal',16);
 h.rod([x+4.71,3.874,z-.786],[x+4.71,3.874,z+.122],.126,copper,'metal');
 moving(h,x,y,z,g=>{
  wheel(g,1.718,.154,14);
  g.rod([crank,0,.057],[crank,0,.437],.16,nickel,'metal');
 },(o,t)=>o.rotation.z=spin(t));
 moving(h,x,y,z+.366,g=>{
  g.box(reach/2,0,0,reach,.172,.124,nickel,'metal');
  for(const u of [0,reach])g.rod([u,0,-.073],[u,0,.095],.196,brass,'metal',16);
 },(o,t)=>{
  const p=piston(t);o.position.set(x+p.x,y+p.y,z+.366);o.rotation.z=-Math.asin(p.y/reach);
 });
 moving(h,x,y,z+.317,g=>g.rod([0,0,0],[1.662,0,0],.073,nickel,'metal',12),
  (o,t)=>o.position.x=x+piston(t).end);
 if(main)plaque(h,x+4.21,1.103,z+.573,1.34,'P U M P',green);
}
export function pumping(h){
 shop(h,'上海自来水公司 · 引擎间',9,10,7.32);
 motor(h,-1.39,-3.751,true);motor(h,-2.31,-7.366,false);
 for(const side of sides){
  for(let j=0;j<5;j++){
   const z=-5+j*2.43,x=side*7.312;
   h.cyl(x,1.163,z,.803,2.326,jade,'metal',18);
   for(const y of [.213,1.914,2.325])h.cyl(x,y,z,.874,.109,brass,'metal',18);
   h.cyl(x,2.76,z,.112,.88,iron,'metal');h.solid(x,z,1.676,1.688);
  }
  h.rod([side*7.312,3.205,-7],[side*7.312,3.205,6.1],.158,copper,'metal');
 }
 desk(h,3.909,4.087,3.133,1.42,.992);
 h.actor(5,4.11,3.071,0,'clerk');
 h.box(3.73,1.019,4.1,1.289,.058,.887,paper);
 for(let i=0;i<13;i++)h.box(3.72,1.052,3.757+i*.057,1.199,.008,.008,blue);
 close(h,'flywheel','飞轮',-1.23,-1.934,'看大飞轮','飞轮、曲柄和活塞杆同步转动。',[-2.97,2.164,.59],[-.088,1.884,-3.6],58);
 close(h,'crank','连杆',1.839,-1.873,'看活塞往复','曲柄旋转时，连杆另一端沿机座水平往复。',[1.24,2.568,-1.22],[.837,1.914,-3.39],57);
 close(h,'line','管廊',-5.442,4.89,'沿着管廊看','院内的多组机座、尺度和配色按原有厂房照片推绘。',[-5.577,2.322,6.473],[-6.98,2.167,-3.34],61);
 stop(h,'register','台账',3.414,5.585,'出具参观卡','按上海自来水厂旧名制作。',[3.73,1.1,4.1],{
  use:({receipt})=>receipt('SHANGHAI WATERWORKS','引 擎 間　·　參 觀 卡','楊樹浦路　遊戲擬件')
 });
}

function dial(h,x,y,z,r,live){
 for(const [d,f,c]of [[0,1,black],[.046,.927,brass],[.067,.84,ivory]])
  h.rod([x,y,z-.08],[x,y,z+d],r*f,c,'paint',24);
 const pt=(a,l)=>[x+Math.sin(a)*l*r,y+Math.cos(a)*l*r,z+.077];
 for(let j=-6;j<=6;j++)h.rod(pt(j*.212,.77),pt(j*.212,j%2?.677:.582),.007,black,'paint',5);
 for(let k=-2;k<=2;k++){
  const [u,v]=pt(k*.554,.506);
  h.sign(u,v,z+.092,.103,.061,String((k+2)*25),black,null);
 }
 h.sign(x,y-.177,z+.091,.13,.113,'A',black,null);
 if(live)moving(h,x,y,z+.107,g=>g.rod([0,0,0],[0,r*.694,0],.016,red,'paint',6),
  (o,t)=>o.rotation.z=.17*Math.sin(t*1.255+x)+.21*Math.sin(t*.684+x)-.277);
 else h.rod(pt(0,0),pt(Math.sin(x*4+y*2)*.76,.692),.013,red);
 h.rod([x,y,z+.074],[x,y,z+.125],.032,black);
}
export function meters(h){
 shop(h,'上海电力公司 · 电厂值班室',6.71,10.541,6.52);
 const b=h.box;
 // The pre-war photograph shows a continuous high black instrument
 // gallery, tiled corridor and skylight above the central walkway.
 for(let i=-5;i<=5;i++){
  b(0,.004,i*1.622,12,.007,.022,dark);
  b(i*.823,.0045,0,.024,.008,19.833,dark);
 }
 for(const side of sides){
  b(side*5.512,1.874,-1.621,1.753,3.745,14.647,dark);
  h.solid(side*5.512,-1.621,1.774,14.651);
  for(let j=0;j<10;j++){
   const z=-8.272+1.455*j,x=side*4.593;
   b(x,1.942,z,.116,3.566,1.378,iron);
   for(let k=0;k<2;k++){
    b(x-.075*side,3.038,z-.328+k*.658,.077,.422,.486,ivory);
    b(x-.116*side,3.038,z-.328+k*.658,.024,.043,.267,dark);
    for(let i=0;i<3;i++)h.rod([x,1.3+.56*i,z-.347+k*.658],[x-.213*side,1.3+.56*i,z-.347+k*.658],.081,brass,'metal');
   }
   b(x-.114*side,.728,z,.244,.099,1.259,black);
  }
  b(side*1.422,6.517,0,2.797,.069,20.108,h.night?0x5b686d:ivory,'glow');
 }
 b(0,2.173,-8.895,9.313,4.351,1.206,dark);
 h.solid(0,-8.895,9.313,1.21);
 for(let j=-3;j<=3;j++){
  const x=j*1.31;
  b(x,2.206,-8.233,1.27,4.028,.198,0x292e31);
  b(x,1.302,-8.014,1.186,.235,.512,black);
  dial(h,x,2.571,-8.059,.474,Math.abs(j)<=1);
  b(x,3.575,-8.092,.881,.401,.188,brass,'metal');
  h.sign(x,3.575,-7.983,.844,.334,'№ '+(j+4),black,paper);
  for(let i=-1;i<=1;i++){
   h.ball(x+i*.271,1.889,-8.021,.059,.058,.064,i===-1?0xd6863e:0x746a45,i===-1?'glow':'paint');
   b(x+i*.271,1.414,-7.886,.066,.247,.087,nickel,'metal');
  }
 }
 b(0,4.42,-8.816,9.522,.219,1.527,green);
 plaque(h,0,4.395,-7.987,5.637,'SHANGHAI POWER COMPANY');
 desk(h,-2.429,2.711,2.63,1.166,.965);h.actor(5,-3.316,1.521,.186,'clerk');
 b(-2.21,1.037,2.759,1.387,.144,.836,green,'velvet');
 for(const s of sides)b(-2.211+s*.339,1.114,2.764,.639,.035,.748,paper);
 for(let i=0;i<9;i++)b(-2.212,1.136,2.453+i*.079,1.28,.009,.011,blue);
 b(-2.903,1.063,3.183,.303,.113,.142,black);
 close(h,'dials','表盘',0,-6.74,'看电表','微动的指针演示值班员的读表工作。',[-.481,2.235,-6.672],[0,2.551,-8.11],56,{
  use:({book,inspect})=>{book.powerRead=true;inspect();}
 });
 close(h,'panels','仪表廊',-2.369,-2.521,'沿仪表廊看','两排柜架之间留出值班过道。面板和编号依据老照片推绘。',
  [-3.341,1.877,.88],[-4.376,2.095,-6.84],64);
 close(h,'shift','值班钟',2.288,-4.021,'查看值班钟','核对表盘和时钟，再到桌边填写交班簿。',[.522,5.091,-7.584],[0,5.536,-10.22],48,{
  use:({book,inspect})=>{book.powerTime=true;inspect();}
 });
 stop(h,'log','交班簿',-2.263,4.046,'登记交班','先读表，再看值班钟。',[-2.182,1.136,2.755],{
  use:({book,message,receipt})=>{
   if(!book.powerRead||!book.powerTime)return message(book.powerRead?'请再核对值班钟':'请先查看表盘');
   book.powerShift=true;receipt('SHANGHAI POWER COMPANY','值 班 記 錄　·　已 交 班','楊樹浦　遊戲擬件');
  }
 });
}


const yarn=[[0x9c4531,'赭红'],[0x345576,'靛青'],[0x2b5748,'松绿']];
export function shuttle(t){
 // The two sheds exchange height only while the shuttle is at a side.
 const a=t*4.173,f=Math.cos(a);
 return {x:1.292*Math.sin(pi*.5*Math.sin(a)),shed:Math.max(-1,Math.min(1,f*3)),reed:.076*Math.cos(2*a)};
}
function loom(h,x,z,active){
 const b=h.box;
 h.solid(x,z,3.736,2.421);
 for(const s of sides){
  for(const k of sides){
   b(x+1.548*s,1.023,z+.819*k,.151,2.061,.142,green);
   b(x+1.548*s,.127,z+.819*k,.413,.253,.339,iron);
  }
  b(x+1.55*s,.661,z,.166,.184,2.033,jade);
  b(x+1.55*s,2.004,z,.154,.109,1.965,green);
  b(x,1.25,z+.584*s,3.278,.088,.118,green);
  h.rod([x-1.487,.803,z+.857*s],[x+1.487,.803,z+.857*s],.162,paper,'paint',16);
  for(const k of sides)h.rod([x+1.372*k,.803,z+.857*s],[x+1.707*k,.803,z+.857*s],.08,iron,'metal');
 }
 b(x,2.043,z-.304,3.377,.149,.158,jade);
 b(x,1.114,z+.479,2.71,.036,.579,paper,'velvet');
 for(let j=-9;j<=9;j++)b(x+j*.14,1.137,z+.484,.039,.012,.584,active?blue:copper);
 for(const s of sides){
  const draw=g=>{
   g.box(0,.172,0,2.776,.059,.066,iron);
   for(let i=-13;i<14;i++){
    const u=i*.095+s*.023;
    g.rod([u,-.14,0],[u,.14,0],.005,brass,'paint',5);
    g.rod([u,0,-.481],[u,0,.348],.007,ivory,'paint',5);
   }
  };
  if(active)moving(h,x,1.234,z-.136+s*.063,draw,(o,t)=>o.position.y=1.234+s*shuttle(t).shed*.087);
 }
 if(!active){
  b(x,1.17,z-.186,2.568,.06,.702,ivory);
  b(x,1.444,z-.142,2.716,.066,.074,iron);
  return;
 }
 moving(h,x,1.217,z+.096,g=>{
  g.box(0,0,0,.423,.111,.123,walnut,'wood');
  g.rod([-.147,.059,0],[.147,.059,0],.033,ivory);
 },(o,t)=>o.position.x=x+shuttle(t).x);
 moving(h,x,1.376,z,g=>{
  for(let j=-19;j<=19;j++)g.box(j*.07,0,0,.013,.388,.018,nickel);
  g.box(0,.196,0,2.79,.062,.062,green);
 },(o,t)=>o.position.z=z-.226+shuttle(t).reed);
 moving(h,x-1.193,.731,z+1.065,g=>wheel(g,.518,.059,8),(o,t)=>o.rotation.z=4.173*t);
}
export function weaving(h){
 shop(h,'裕丰纱厂 · 织布工场',7.812,11.24,5.726);
 for(const s of sides)for(let i=0;i<3;i++){
  const z=-8.42+i*4.29;
  loom(h,3.64*s,z,i===2&&s<0);
  if(i<2)h.actor(i?9:4,s*3.285,z+1.663,pi,'clerk');
 }
 for(const s of sides){
  h.rod([s*3.55,3.944,-10.715],[s*3.55,3.944,2.017],.071,iron,'metal');
  for(let i=0;i<3;i++){
   const z=-8.42+i*4.29;
   h.rod([s*3.55,3.944,z-.159],[s*3.55,3.944,z+.159],.26,green,'metal',16);
   for(const k of sides)h.rod([s*3.55+k*.242,3.944,z],[s*4.813+k*.12,1.941,z],.039,walnut);
  }
 }
 desk(h,3.941,4.899,4.751,1.599,.918);
 desk(h,-3.972,5.262,3.863,1.523,.941);
 for(let j=0;j<3;j++){
  const x=2.366+j*1.521;
  for(let i=0;i<3;i++){
   h.cyl(x+i*.369,1.338,4.558,.164,.767,yarn[j][0],'velvet',16,.117);
   h.cyl(x+i*.369,1.762,4.558,.044,.094,nickel);
  }
  h.box(x+.364,.967,5.219,1.354,.106,.676,yarn[j][0],'velvet');
  moving(h,-3.667,1.012,5.232,g=>{
   g.box(0,0,0,1.621,.086,1.093,yarn[j][0],'velvet');
   for(let k=-7;k<=7;k++)g.box(k*.1,.048,0,.017,.01,1.088,ivory);
  },(o,t,dt,{book})=>o.visible=(book.sampleReady?book.yarnIndex:0)===j);
 }
 plaque(h,0,3.531,-10.874,5.862,'場　工　布　織');
 stop(h,'yarn','色纱',3.411,6.46,'挑选下一种色纱','台面有三色纱筒可选。',[3.812,1.043,4.644],{
  use:({book,message})=>{
   book.yarnIndex=((book.yarnIndex??-1)+1)%3;book.sampleReady=false;message('已选'+yarn[book.yarnIndex][1]+'色纱　·　到织机旁看引纬');
  }
 });
 close(h,'loom','织机',-3.489,2.096,'看梭子穿行','两片综框交替起落，梭子从经线之间穿过。',[-2.471,1.921,2.231],[-3.719,1.263,.227],59,{
  use:({book,inspect})=>{book.sampleReady=book.yarnIndex!=null;inspect();}
 });
 close(h,'belts','传动轴',.004,-1.247,'看天窗下的传动轴','沿屋架布置的传动轴通过皮带与各排织机相连。',[.382,1.48,2.125],[3.704,3.773,-3.968],67);
 stop(h,'sample','布样',-3.72,6.723,'取走布样','选好色纱，到织机看引纬，再回来取布样。',[-3.674,1.013,5.246],{
  use:({book,message,receipt})=>{
   if(!book.sampleReady)return message(book.yarnIndex==null?'请先选色纱':'到织机旁看引纬，再取布样');
   receipt('裕 豐 紗 廠','棉 布 樣　·　'+yarn[book.yarnIndex][1],'楊樹浦　遊戲擬件');
  }
 });
}
