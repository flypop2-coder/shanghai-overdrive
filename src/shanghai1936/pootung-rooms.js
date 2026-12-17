// Interpretive spaces. Machinery, period typography, shop papers and
// freight receipts are made for the game. No reproduction of an actual bill.
import {shell,plaque,close} from './east-rooms.js';
import {moving,desk,bulb,clock,pot,counterLamp,walnut,ivory,brass,sides} from './fittings.js';
import {casework,pile} from './foochow-rooms.js';
const pi=Math.PI,oak=0x986446,red=0x972924,green=0x224b3d,slate=0x293337,
 teal=0x3c6c62,steel=0xa7a69f,iron=0x535c59,off=0xeee8cd,black=0x181c1e,blue=0x233855,
 khaki=0xc6a370,pine=0xb88a52,brick=0x965038,milk=0xffedcc;
function shopfloor(h,sign,base){
 const b=h.box;
 h.width=10.19;h.depth=13.46;h.entry=11.802;h.pitch=.042;
 b(0,-.129,0,20.946,.256,27.482,0x958a78,'marble');
 for(let j=-6;j<=6;j++)b(0,.001,j*2.096,20.588,.005,.016,iron);
 for(let i=-5;i<=5;i++)b(i*1.864,.003,0,.016,.005,27.342,iron);
 for(const s of sides){
  b(0,3.515,13.672*s,20.839,7.047,.213,base);
  b(0,.931,13.518*s,20.735,1.861,.168,teal);
  b(0,5.418,13.438*s,20.711,.219,.299,iron);
  h.quad([-10.409,7.002,13.611*s],[0,10.162,13.611*s],[10.409,7.002,13.611*s],[0,7.002,13.611*s],base);
  h.quad([0,10.193,-13.7],[10.45*s,7,-13.7],[10.45*s,7,13.7],[0,10.193,13.7],0x716758);
  b(10.379*s,3.519,0,.203,7.054,27.407,base);
  b(10.224*s,.866,0,.104,1.731,27.436,teal);
  for(let j=-3;j<=3;j++){
   const x=s*10.131,z=j*3.737;
   b(x,3.915,z,.199,3.894,3.242,slate);
   b(x-.132*s,3.915,z,.041,3.79,3.124,h.night?0x384448:0xe5ece2,h.night?'paint':'glow');
   for(let k=-2;k<=2;k++)b(x-.162*s,3.915,z+k*.516,.098,3.783,.039,iron);
   for(let k=-3;k<=3;k++)b(x-.177*s,3.915+.498*k,z,.094,.058,3.211,iron);
   b(x-.21*s,1.934,z,.516,.143,3.42,khaki);
   const v=z-1.791;
   b(x-.249*s,3.53,v,.294,7.267,.298,iron);
   if(j%2===0)continue;
   h.rod([0,9.992,v],[x,6.96,v],.137,slate);
   b(5*s,6.802,v,10.1,.166,.174,slate);
   for(let t=0;t<5;t++)h.rod([2*s*t,6.817,v],[2*s*(t+1),9.367-t*.6,v],.074,iron);
   bulb(h,s*4.07,5.623,v,1.178,1.377);
  }
  b(1.921*s,2.358,13.314,3.783,4.693,.157,green,'wood');
  h.rod([s*.225,.253,13.192],[s*3.591,4.457,13.192],.083,iron);
 }
 plaque(h,0,4.371,-13.257,9.922,sign,green);
 clock(h,0,6.841,-13.218,.848);
 for(const z of [-7.7,3.7])h.lamp(0,4.149,z,0xffdea7,h.night?24:11,13.4);
}
function box(h,x,z,y=0){
 const b=h.box;
 b(x,y+.555,z,1.64,1.109,1.203,pine,'wood');
 for(const s of sides){
  b(x+.654*s,y+.56,z,.117,1.124,1.268,oak,'wood');
  b(x,y+.56+.449*s,z,1.686,.131,1.279,oak,'wood');
 }
 b(x,y+.56,z+.622,.733,.397,.058,off);
 for(let j=-1;j<=1;j++)b(x,y+.541+.091*j,z+.662,.521-.103*Math.abs(j),.025,.023,ink);
}
const ink=0x222626;
function ledger(h,x,y,z){
 const b=h.box;
 b(x,y+.035,z,1.12,.067,.783,blue,'wood');
 for(const s of sides){
  const l=x+s*.256;
  b(l,y+.08,z,.506,.06,.712,ivory);
  for(let i=-3;i<=3;i++)b(l+i*.064,y+.115,z,.006,.007,.576,red);
  for(const j of [-1,0,3])b(l,y+.118,z+j*.097,.463,.008,.008,red);
  for(let j=0;j<18;j++)b(l+((j%6)-2.5)*.064,y+.122,z+(Math.floor(j/6)-1)*.129,.012,.008,.055+.019*(j%3),ink);
 }
 h.rod([x+.655,y+.048,z-.228],[x+.77,y+.048,z+.264],.014,black);
}
export function bonded(h){
 shopfloor(h,'房 庫 東 浦　關 海 江',0xd6bd9d);
 const b=h.box;
 for(const s of sides)for(const z of [-7.021,0,6.95]){
  const x=s*7.867;
  b(x,.119,z,2.152,.227,5.246,walnut,'wood');
  h.solid(x,z,2.242,5.246);
  for(let j=0;j<4;j++)for(let i=0;i<(j%3===1?3:2);i++)box(h,x,z+(j-1.5)*1.298,.232+i*1.156);
  h.sign(x,.912,z+2.609,1.103,.396,(s>0?'B':'A')+'  '+(2+Math.round(z/7)),ivory,red);
 }
 const x=-3.65,z=5.49;
 desk(h,x,z,3.531,1.286,.918);ledger(h,x,.918,z);
 counterLamp(h,x-1.204,.918,z);h.actor(5,x+.637,z-1.096,0,'clerk');
 close(h,'manifest','货单',x,7.156,'核对到货单','先看货号，再到对面的台秤核重。货单与重量是为游戏拟制的。',[-3.756,2.177,6.557],[x,.979,z],45,{
  use({book,inspect}){book.checkedBill=true;inspect();}
 });
 const X=3.711,Z=5.272;
 h.solid(X,Z,3.341,2.167);b(X,.121,Z,3.342,.241,2.166,iron,'metal');
 b(X-.341,.346,Z,2.11,.247,1.696,steel,'metal');box(h,X-.341,Z,.478);
 h.cyl(X+1.214,1.329,Z-.206,.084,2.348,green,'metal');
 const axis=[X+1.212,2.092,Z-.203];
 for(const [d,r,c]of [[0,.622,green],[.067,.55,brass],[.122,.503,ivory]])
  h.rod([axis[0],axis[1],axis[2]+d],[axis[0],axis[1],axis[2]+d+.067],r,c,'paint',32);
 for(let i=-12;i<=12;i++){
  const a=i*.208;
  const pt=R=>[axis[0]+R*Math.sin(a),axis[1]+R*Math.cos(a),axis[2]+.205];
  h.rod(pt(.466),pt(i%3?.423:.371),.009,ink);
 }
 moving(h,...axis,k=>k.rod([0,0,.237],[0,.422,.237],.015,red), (o,t,dt,s)=>{
  const u=s.activity==='weigh'?s.elapsed:0;
  o.rotation.z=1.896-3.123*(1-Math.cos(7*u)*Math.exp(-3.3*u));
 });
 close(h,'weigh','台秤',X,7.12,'给木箱过秤','指针摆动后停稳。记下重量，再看封条。',[4.835,1.79,8.6],[4.162,1.426,5.274],45,{
  use({book,inspect}){book.weighed=true;inspect();}
 });
 desk(h,-3.702,-4.4,3.426,1.724,.926);box(h,-4.025,-4.4,.93);
 h.rod([-4.61,2.078,-4.354],[-3.432,2.078,-4.354],.031,brass);
 h.cyl(-4,2.099,-4.354,.126,.051,red);h.actor(7,-5.219,-5.782,.715);
 close(h,'seals','封条',-3.682,-2.688,'查看箱号与封记','比对箱面货号和封记，依货位归栈。',[-3.069,2.856,-2.798],[-4.012,1.882,-4.384],48);
 desk(h,3.697,-4.218,3.525,1.548,.915);
 for(let j=-3;j<=3;j++){
  const a=3.697+j*.42;
  b(a,.969,-4.34,.377,.109,.531,off);
  h.cyl(a,1.05,-4.212,.074,.059,j%3?red:green);
 }
 h.actor(9,4.711,-5.716,0,'clerk');
 close(h,'stackNote','栈单',3.69,-2.639,'登记入栈','核单和过秤后可以领到入栈凭条。',[3.974,2.423,-2.723],[3.675,.993,-4.281],41,{
  use({book,receipt,inspect}){
   inspect();
   if(book.checkedBill&&book.weighed)receipt('江 海 關　·　遊 戲 擬 單','甲棧第二排　收貨壹箱','已核单　已过秤');
   else receipt('江 海 關　·　待 驗',book.checkedBill?'尚待过秤':'先到货单桌核对','办妥后回栈单桌');
  }
 });
}

// The former Huachang mill was operating as Tianzhang's east works
// by 1936. The Commercial Press used its paper. The errand is fictional.
// https://yptimes.shyp.gov.cn/html/2015-11/24/content_3_6.htm
// https://www.ccphistory.org.cn/shds/shhm/content/7c323ded-00fd-49e8-9524-0791a23beed4.html
function roller(h,x,y,z,r,L,c,activity){
 moving(h,x,y,z,k=>{
  k.rod([0,0,-L/2-.432],[0,0,L/2+.432],.093,brass,'metal',12);
  k.rod([0,0,-L/2],[0,0,L/2],r,c,'paint',32);
  for(const s of sides){
   k.rod([0,0,s*L/2],[0,0,s*(L/2+.042)],r*.833,iron,'metal',22);
   k.rod([0,0,s*(L/2+.064)],[0,r*.681,s*(L/2+.064)],.046,brass);
  }
 },(o,t,dt,s)=>o.rotation.z-=dt*(s.activity===activity?1.958:.222)/r);
}
function wire(h,x,y,z,d){
 const b=h.box;
 b(x,y,z,3.275,.169,d,oak,'wood');
 for(const i of sides){
  b(x+i*1.566,y+.272,z,.186,.631,d,green);
  b(x,y+.272,z+i*(d-.134)/2,3.275,.631,.181,green);
 }
 b(x,y+.419,z,2.862,.083,d-.326,0xdad2b6);
 for(let i=0;i<42;i++)b(x+Math.sin(i*4.912)*1.2,y+.46,z+Math.cos(i*2.88)*d*.389,.157,.016,.024,0xac9572,'paint',i*.331);
}
function sheets(h,x,z,light=false){
 const b=h.box;
 for(let j=0;j<3;j++){
  const X=x+(j-1)*.893;
  b(X,1.134,z,.829,.231,1.029,[off,ivory,0xf7f0df][j]);
  for(let i=0;i<6;i++)b(X,1.043+i*.034,z,.832,.009,1.033,0xcdc1a8);
  b(X,1.254,z,.175,.013,1.041,khaki);
 }
 if(light){
  b(x,1.969,z-.353,1.639,1.304,.097,green);
  b(x,1.969,z-.293,1.473,1.159,.071,0xffebc2,'glow');
  b(x,1.967,z-.249,.707,.976,.023,off);
  for(let j=-3;j<=3;j++)b(x,1.967+.114*j,z-.232,.563,.008,.012,0xe6debc);
  h.sign(x,1.973,z-.215,.401,.188,'天 章',0xd4c99e);
 }
}
export function paperMill(h){
 shopfloor(h,'廠 東　廠 紙 造 章 天',0xe7d8bd);
 const b=h.box;
 for(const x of [-8.13,8.13])for(let j=0;j<3;j++){
  const z=-10.369+j*3.741;
  roller(h,x,.924,z,.914,3.01,creamPaper,'drums');
  h.solid(x,z,1.9,3.674);
 }
 h.solid(-4.187,4.16,3.35,4.47);
 wire(h,-4.187,.458,4.16,4.47);
 for(let k=0;k<3;k++){
  const z=4.166+(k-1)*1.171;
  b(-4.172,1.084,z,2.918,.133,.058,walnut);
  for(let j=-8;j<=8;j++)b(-4.177+.159*j,.976,z,.008,.014,1.084,iron);
 }
 h.actor(6,-6.583,4.513,pi/2,'clerk');
 close(h,'pulp','纸浆槽',-4.182,7.438,'看纤维入网','纸浆在细网上铺开，湿纸幅排水成形，再经过压榨和烘干。',[-2.613,3.491,7.039],[-4.281,.955,4.298],52);
 // Drying train and turning reel. The web is wrapped over the rolls.
 b(0,.327,-6.994,11.78,.632,3.836,green,'metal');h.solid(0,-6.994,11.891,4.032);
 for(let j=-3;j<=3;j++){
  const x=j*1.623;
  for(const s of sides){
   b(x,1.281,-6.994+s*1.697,.336,1.833,.194,teal,'metal');
   b(x,2.188,-6.994+s*1.697,1.615,.211,.216,green);
  }
  roller(h,x,1.616,-6.994,.749,3.021,steel,'drums');
  if(j!==3){
   roller(h,x+.808,2.624,-6.994,.503,2.972,iron,'drums');
   for(const s of sides){
    const X=x+.813+.807*s;
    h.quad([X,2.354,-8.393],[X,2.354,-5.582],[x+.816,3.12,-5.582],[x+.816,3.12,-8.393],off);
   }
  }
 }
 close(h,'drums','烘缸',-.344,-3.962,'开动烘缸','纸幅绕过烘缸，在连续转动中干燥。',[4.728,3.688,-1.264],[.503,1.944,-7.24],52,{
  use({book,inspect}){book.dried=true;inspect();}
 });
 desk(h,4.641,.466,3.62,1.786,1.012);sheets(h,4.641,.466,true);
 h.actor(8,5.713,-.943,.22,'clerk');
 close(h,'fibre','检纸台',4.641,2.546,'对光检纸','举起纸样对光，查看纸页是否匀净。图章为游戏绘制。',[4.813,1.741,2.554],[4.642,1.807,.341],43,{
  use({book,inspect}){book.inspected=true;inspect();}
 });
 desk(h,4.603,7.249,3.823,1.663,1.012);sheets(h,4.603,7.249);counterLamp(h,3.062,1.012,7.236);
 h.actor(4,5.716,5.967,0,'clerk');
 close(h,'sample','送样处',4.609,9.218,'取道林纸样','过江后搜索“商务印书馆发行所”，在河南路门市的验样桌交样。',[4.049,2.497,9.736],[4.593,1.147,7.251],38,{
  use({book,inspect,receipt}){
   inspect();
   if(!book.dried||!book.inspected){receipt('天 章 東 廠','待复核',book.dried?'请到检纸台对光验样':'先开动烘缸，再到检纸台检视纸样');return;}
   book.sheetCourier='out';
   receipt('天 章 東 廠　·　遊 戲 擬 單','道林紙樣　一份','请送到河南路商务印书馆发行所');
  }
 });
}
const creamPaper=0xebe2c7;
export function shangwu(h){
 const b=h.box;
 shell(h,8.94,10.402,5.918,0xe4d6be);
 for(let j=-2;j<=2;j++)casework(h,j*3.314,-9.817,3.271,7,['教 科','新 書','目 錄','字 典','雜 誌'][j+2],j+8);
 plaque(h,0,4.728,-10.241,8.998,'所 行 發　館 書 印 務 商',blue);
 for(const s of sides){
  for(let j=-2;j<=2;j++){
   const x=8.586*s,z=j*3.613;
   b(x,3.021,z,.131,3.651,3.328,green);
   b(x-.092*s,3.041,z,.051,3.283,3.068,h.night?0x364449:0xefe9d7,h.night?'paint':'glow');
   for(const k of [-1,0,1])b(x-.146*s,3.047,z+k*.769,.095,3.294,.063,walnut);
   for(const y of [2.091,3.943])b(x-.147*s,y,z,.134,.083,3.121,walnut);
  }
  pot(h,7.442*s,.01,8.739,.367);
 }
 desk(h,-4.187,5.668,4.87,1.77,1.012);sheets(h,-4.187,5.668,true);
 counterLamp(h,-6.088,1.012,5.71);
 h.actor(5,-3.104,4.337,0,'clerk');
 close(h,'compare','验样桌',-4.187,7.431,'核对纸样','送样情节据天章纸厂与商务印书馆的业务往来设计。',[ -3.882,2.122,8.141],[-4.205,1.657,5.661],46,{
  use({inspect,book,receipt}){
   inspect();if(book.sheetCourier){
    book.sheetCourier='received';receipt('商 務 印 書 館　·　遊 戲 擬 單','天章東廠　紙樣收訖','到发售柜台拿回执');
   }else receipt('商 務 印 書 館','等候纸样','在浦东天章造纸厂东厂操作烘缸并验样');
  }
 });
 for(let k=0;k<3;k++)casework(h,4.49+(k-1)*1.741,3.71,1.708,5,['本 埠','目 錄','外 埠'][k],0,true);
 close(h,'drawer','书目柜',4.489,5.317,'查找书目','柜内按题名和门类收存卡片。',[4.611,1.891,6.569],[4.521,1.38,3.813],51);
 desk(h,-3.962,-5.766,5.752,1.411,.94);ledger(h,-4.237,.941,-5.62);
 for(let i=0;i<3;i++)pile(h,-2.082+i*.563-.621,.941,-5.587,3+i,[red,green,blue][i]);
 counterLamp(h,-6.212,.941,-5.738);h.actor(7,-3.061,-7.277,.236,'clerk');
 close(h,'receipt','发售柜台',-3.91,-4.151,'领取回执','把验过的纸样记入收簿。',[ -4.21,2.029,-3.341],[-4.416,1.084,-5.622],39,{
  use({inspect,book,receipt}){
   inspect();const yes=['received','complete'].includes(book.sheetCourier);
   if(yes)book.sheetCourier='complete';
   receipt('河 南 路　·　遊 戲 擬 單',yes?'紙樣回執　壹張':'未收到紙樣',yes?'已完成从浦东工厂到河南路的送样':'先去验样桌核对');
  }
 });
 desk(h,4.31,-4.38,4.358,1.691,.91);
 for(const s of sides)box(h,4.31+s*1.018,-4.38,.912);
 h.actor(8,5.491,-5.976,.14);
 close(h,'dispatch','外埠部',4.31,-2.624,'看装运书箱','分拣好的图书装入木箱，送往码头和车站。',[3.485,1.978,-.941],[4.301,1.431,-4.422],43);
}

function wheel(k,R,C){
 for(let j=0;j<32;j++){
  const p=a=>[Math.sin(a*pi/16)*R,Math.cos(a*pi/16)*R,0];
  k.rod(p(j),p(j+1),.041*R+.037,C,'metal',8);
  if(j%4===0)k.rod([0,0,0],p(j),.035*R+.019,iron,'metal');
 }
 k.rod([0,0,-.112],[0,0,.212],R*.156,brass,'metal',16);
}
function modelHull(h,x,z){
 const b=h.box;
 desk(h,x,z,5.838,2.06,.839);
 for(const s of sides)b(x+s*1.461,1.052,z,.206,.432,1.284,slate,'metal');
 for(let i=-11;i<=11;i++){
  const X=x+i*.213,w=.664*Math.pow(1-(i/12)**2,.63);
  for(const s of sides){
   h.rod([X,1.161,z],[X,1.341,z+w*.833*s],.024,oak);
   h.rod([X,1.341,z+w*.833*s],[X,1.856,z+w*s],.025,pine);
  }
  b(X,1.839,z,.199,.054,w*2.01,i%3?walnut:brass);
 }
 b(x,1.105,z,5.046,.097,.111,oak);
 b(x+.15,2.02,z,1.94,.331,.863,ivory);
 b(x+.15,2.211,z,2.075,.067,1.059,green);
 for(let j=0;j<5;j++)b(x-.517+j*.33,2.041,z+.437,.173,.178,.027,blue);
 h.cyl(x-.357,2.486,z,.17,.571,red);h.cyl(x-.357,2.717,z,.175,.151,slate);
 for(const s of sides)h.cyl(x+s*1.61,2.37,z,.025,1.041,oak);
}
export function engineShop(h){
 shopfloor(h,'間 器 機　場 工 生 祥',0xcdaf89);
 const b=h.box;
 for(const s of sides){
  b(s*6.092,6.474,0,.477,.407,26.754,iron);
  for(const z of [-11.832,-3.915,3.915,11.832]){
   b(s*6.092,3.302,z,.352,6.604,.393,green,'metal');h.solid(s*6.092,z,.398,.433);
   b(s*6.092,.452,z,.711,.921,.699,iron);
  }
 }
 b(0,6.878,-3.641,14.25,.593,1.614,0x9e6829);
 for(const s of sides)h.rod([.17*s,6.626,-3.681],[.17*s,4.838,-3.681],.027,iron);
 b(0,4.728,-3.681,.572,.32,.239,brass);
 b(-4.36,.307,-6.83,6.074,.633,2.75,iron);
 h.solid(-4.36,-6.83,6.162,2.923);
 for(const s of sides){
  b(-4.36+s*2.619,1.42,-6.766,.542,1.708,1.912,green);
  h.rod([-4.36+s*2.618,1.459,-6.777],[-4.36+s*1.43,1.459,-6.777],.377,steel,'metal',16);
 }
 b(-4.36,1.108,-6.739,4.924,.433,1.244,teal);
 moving(h,-4.36,1.994,-5.806,k=>wheel(k,1.698,red),
  (o,t,dt,s)=>o.rotation.z+=dt*(s.activity==='flywheel'?3.776:.259));
 moving(h,-4.36,5.714,-5.806,k=>wheel(k,.592,slate),
  (o,t,dt,s)=>o.rotation.z+=dt*(s.activity==='flywheel'?3.776:.259)*(1.698/.592));
 for(const s of sides)h.rod([-4.36+s*1.62,2.482,-5.806],[-4.36+s*.565,5.883,-5.806],.078,walnut);
 h.rod([-4.36,5.714,-6.052],[-4.36,5.714,-10.866],.116,steel,'metal');
 close(h,'flywheel','传动轮',-3.985,-4.649,'运转皮带轮','大轮通过皮带带动小轮。同一条皮带上，小轮转得更快。',[-2.881,2.56,-.925],[-4.357,3.093,-5.857],63);
 desk(h,4.362,-6.809,6.258,2.198,.929);
 for(let j=0;j<5;j++){
  const X=4.471+(j-2)*1.151;
  h.cyl(X,1.235,-6.85,.489,.612,oak,'wood',24);
  h.cyl(X,1.533,-6.85,.356,.052,walnut,'wood',20);
  h.cyl(X,1.568,-6.85,.163,.025,ink,'paint',16);
 }
 h.actor(5,3.212,-8.525,.182,'clerk');
 close(h,'patterns','木模间',4.36,-4.873,'看木模','木模工按照样板放样。桌上陈列不同直径的轮毂模型。',[6.452,2.416,-4.097],[4.424,1.175,-6.86],47);
 modelHull(h,4.516,6.376);
 close(h,'frames','船模台',4.587,8.419,'看客轮肋骨模型','从细长的龙骨往上，可以看到成对的肋骨和甲板梁。',[6.567,2.347,10.136],[4.471,1.824,6.314],42);
 desk(h,-4.441,6.38,5.536,2.021,.816);
 b(-4.441,.837,6.38,4.981,.042,1.689,blue);
 for(let j=-15;j<=15;j++){
  const X=-4.441+j*.15,D=.588*Math.sqrt(1-(j/16)**2);
  b(X,.866,6.38,.013,.012,2*D,ivory);
  for(const s of sides)b(X,.868,6.38+s*D,.153,.013,.027,ivory);
 }
 b(-4.441,.863,6.38,4.806,.016,.019,ivory);
 counterLamp(h,-6.946,.854,6.396);h.actor(7,-3.497,4.832,.13,'clerk');
 close(h,'linesPlan','型线图',-4.501,8.28,'展开船体图','依次看型线图、木模和客轮肋骨样架。',[-4.621,3.857,7.139],[-4.449,.874,6.424],54);
}
