import {brass,walnut,ivory,black,stop,sides,clock,moving,bulb} from './fittings.js';
import {gangway,pontoonName,deckHeight} from './south-port.js';
import {close,plaque,landing} from './east-rooms.js';

const pi=Math.PI,cream=0xf1e5cb,pale=0xe5d5b5,vein=0xc2ae91,
 gold=0xd8ad5a,bronze=0x946032,rose=0x752623,oak=0x623621,ink=0x202421,
 mahogany=0x452119,green=0x155246,rope=0xc4925e;
function arch(h,at,r,c,n=18){
 for(let i=0;i<n;i++)h.rod(at(i*pi/n),at((i+1)*pi/n),r,c,'paint',7);
}
// An intersecting pair of barrel vaults. Four curved webs per bay meet
// along diagonal ribs, with the longitudinal arcade springing at the capitals.
function bay(h,x,z,r,d,y,H,ornate){
 const b=h.box;
 for(const s of sides){
  for(const k of sides){
   const corner=t=>[x+s*r*Math.cos(t),y+H*Math.sin(t),z+k*d*Math.cos(t)];
   for(let i=0;i<10;i++){
    const a=corner(i*pi/20),m=corner((i+1)*pi/20);
    h.quad(a,m,[x,m[1],m[2]],[x,a[1],a[2]],ornate?pale:cream);
    h.quad(a,m,[m[0],m[1],z],[a[0],a[1],z],ornate?pale:cream);
    h.rod(a,m,.081,ornate?gold:ivory);
   }
  }
  arch(h,t=>[x+s*r,y+H*Math.sin(t),z+d*Math.cos(t)],.149,vein);
 }
 arch(h,t=>[x+r*Math.cos(t),y+H*Math.sin(t),z+d],.146,ivory);
 if(ornate){
  for(let j=0;j<16;j++){
   const t=j*pi/8,at=(R,a=0)=>[x+r*R*Math.cos(t+a),y-.111+H*Math.sqrt(1-R*R),z+d*R*Math.sin(t+a)];
   for(const k of sides){
    h.rod(at(.067),at(.335,.111*k),.054,gold);
    h.rod(at(.335,.111*k),at(.51),.054,gold);
   }
   h.ball(...at(.61),.091,.112,.101,bronze);
  }
  b(x,y+H-.27,z,1.405,.117,.21,gold);b(x,y+H-.27,z,.21,.117,1.407,gold);
 }
}
function column(h,x,z){
 const b=h.box;
 b(x,.424,z,1.132,.848,1.132,vein,'marble');
 h.cyl(x,3.992,z,.479,6.306,cream,'marble',20,.409);
 for(const [y,r,H,c]of [[.877,.601,.12,pale],[1.029,.548,.19,ivory],[6.572,.469,.084,gold],[6.984,.631,.263,pale],[7.16,.735,.128,ivory]])
  h.cyl(x,y,z,r,H,c);
 for(let j=0;j<12;j++){
  const t=j*pi/6,u=Math.cos(t),v=Math.sin(t);
  h.rod([x+.422*u,6.6,z+.422*v],[x+.615*u,6.987,z+.615*v],.052,bronze,'metal',6,.112);
  h.ball(x+.66*u,6.942,z+.66*v,.099,.152,.096,gold);
 }
 b(x,7.313,z,1.379,.254,1.379,pale);
 h.solid(x,z,1.177,1.177);
}
function fanlight(h,s,z,night){
 const b=h.box,x=13.321*s,r=1.474;
 const panel=(a,b,c,d)=>h.quad(a,b,c,d,night?0x644c3a:0xffedc1,'glow');
 b(x,4.102,z,.154,4.124,3.281,vein);
 panel([x-s*.08,2.192,z-r],[x-s*.08,6,z-r],[x-s*.08,6,z+r],[x-s*.08,2.192,z+r]);
 const p=(t,R)=>[x-s*.109,6+R*Math.sin(t),z+R*Math.cos(t)];
 for(let j=0;j<12;j++){
  const a=j*pi/12,u=(j+1)*pi/12;
  const m=p(a,r),n=p(u,r);
  panel(m,n,p(u,0),p(a,0));h.rod(m,p(a,.19),.026,oak);
  h.quad(p(a,1.161),p(u,1.161),p(u,1.376),p(a,1.376),[0x406b77,0xaa592c,0xb8954d,0x4c7564][j%4]);
 }
 for(const R of [r,.477,1.132,1.402])arch(h,t=>p(t,R),R===r?.092:.038,oak);
 for(let j=-4;j<=4;j++)b(x-s*.125,4.105,z+j*r/4,.078,3.85,.038,oak);
 for(let j=0;j<6;j++)b(x-s*.145,2.19+.76*j,z,.08,.059,r*2,mahogany);
 b(x-.174*s,2.058,z,.54,.154,3.64,cream);
}
function sanctuary(h){
 const b=h.box;
 for(let j=0;j<18;j++){
  const p=(i,y)=>[6.433*Math.cos(i*pi/18),y,-17.523-6.433*Math.sin(i*pi/18)];
  h.quad(p(j,0),p(j,8.682),p(j+1,8.682),p(j+1,0),j%2?pale:cream);
  h.quad(p(j,8.682),[0,10.953,-17.523],[0,10.953,-17.523],p(j+1,8.682),vein);
  h.rod(p(j,8.649),p(j+1,8.649),.181,gold);
 }
 for(let j=0;j<4;j++)b(0,.086+.168*j,-19-j*.413,12.241-j*.19,.166,13.78-.826*j,vein,'marble');
 h.solid(0,-19,12.923,14.035);
 b(0,4.621,-20.693,9.421,8.01,.567,mahogany,'wood');
 b(0,4.72,-20.286,4.033,7.873,.255,rose,'velvet');
 for(const s of sides)for(let j=0;j<3;j++){
  const x=s*(2.168+j*.981),H=6.637-j*.516;
  b(x,1.669,-19.927,.83,2.151,.931,oak,'wood');
  h.cyl(x,H*.5+2.484,-19.969,.262,H-.096,ivory,'marble',16);
  for(const y of [2.577,H+2.283,H+2.543])b(x,y,-19.944,.857,.175,.854,gold);
 }
 arch(h,a=>[2.294*Math.cos(a),8.117+2.183*Math.sin(a),-20.043],.207,gold);
 for(let j=0;j<32;j++){
  const p=R=>[R*Math.sin(j*pi/16),6.242+R*Math.cos(j*pi/16),-19.913];
  h.rod(p(.336),p(j%2?1.503:1.857),.061,brass,'metal',5,.007);
 }
 b(0,5.916,-19.761,.213,4.347,.143,gold);b(0,6.747,-19.733,2.212,.216,.131,gold);
 b(0,1.352,-16.721,5.651,1.451,2.143,walnut,'wood');
 b(0,1.561,-15.612,5.589,1.233,.146,ivory,'velvet');
 b(0,2.114,-16.741,5.923,.154,2.36,cream,'marble');
 for(let i=-8;i<=8;i++){
  const x=i*.315,y=2.238+.102*Math.abs(i),z=-16.082-.061*Math.abs(i);
  h.cyl(x,(y+2.15)/2,z,.063,y-2.15,bronze,'metal',8);
  h.cyl(x,y+.237,z,.047,.469,ivory);
  h.ball(x,y+.553,z,.048,.114,.048,0xffd15c,'glow',6);
 }
 h.lamp(0,4.913,-16.733,0xffbf65,68,14);
 for(const s of sides)for(let j=0;j<8;j++){
  const x=s*(1.684+j*1.177),z=-11.64;
  for(const y of [.173,.899])b(x,y,z,1.196,.107,.184,walnut,'wood');
  b(x-s*.553,.524,z,.124,1.04,.147,mahogany);
  for(const k of sides)h.rod([x-.503,.523+k*.344,z],[x+.503,.523-k*.344,z],.034,oak);
 }
 for(const s of sides)h.solid(s*5.789,-11.64,9.563,.24);
}

export function tung(h){
 // Exterior dimensions 52.755 x 27.25 m. Furnishings and heights interpreted
 // from the nave photograph, not from the present refitted sanctuary.
 const b=h.box;
 h.title='董家渡天主堂 · 三廊内堂';
 h.width=13.14;h.depth=25.69;h.spawn={x:0,z:16.142,heading:pi};h.pitch=.12;
 b(0,-.114,0,27.24,.228,52.61,0xc3ad93,'marble');
 b(0,12.139,0,27.25,.347,52.73,pale);
 b(0,.012,5.093,2.06,.023,33.983,rose,'velvet');
 for(const s of sides){
  b(s*.946,.025,5.093,.049,.012,33.965,brass);
  b(s*13.488,6.009,0,.214,12.11,52.67,pale);
  b(0,6.01,s*26.24,27.254,12.12,.229,cream);
  for(const y of [.227,1.367,7.182])b(s*13.308,y,0,.235,.176,52.2,vein);
  for(let j=0;j<8;j++)fanlight(h,s,-18.1+j*5.68,h.night);
  for(let j=0;j<3;j++){
   const x=s*(1.411+j*2.82);
   b(x,2.186,26.046,2.811,4.371,.169,mahogany,'wood');
   for(const k of sides)for(let i=0;i<3;i++)b(x+k*.69,.738+i*1.391,25.953,1.089,1.123,.071,oak,'wood');
  }
  b(s*10.066,5.916,-16.118,6.684,11.869,.45,cream);
  h.solid(s*10,-21.057,7,10.411);
 }
 for(let j=-3;j<=4;j++){
  const z=1.313+5.531*j;
  for(const s of sides){
   column(h,4.927*s,z);
   b(13.153*s,3.716,z,.58,7.432,.814,cream);
  }
  if(j===4)break;
  bay(h,0,z+2.7655,4.927,2.7655,7.408,3.816,j<0);
  for(const s of sides){
   bay(h,s*9.053,z+2.7655,4.126,2.7655,7.408,2.151,false);
   // Rise of the clerestory above the two side aisles.
   b(4.932*s,10.662,z+2.7655,.132,2.133,5.531,pale);
  }
 }
 for(let j=-1;j<=3;j++){
  const z=1.313+5.531*j;
  for(const s of sides){
   const x=4.927*s;
   b(x,4.055,z+.485,.579,3.998,.095,mahogany,'wood');
   for(const k of sides)b(x+k*.258,4.055,z+.54,.024,3.966,.023,gold);
   const line=s<0?'天主受萬有之光榮':'善人享世間之平安';
   for(let i=0;i<line.length;i++)h.sign(x,5.733-.473*i,z+.551,.431,.463,line[i],ivory,null);
   if(j%2===0)bulb(h,x*.717,5.32,z,4.411,1.09);
  }
 }
 for(let j=0;j<15;j++){
  const z=-3.388+j*1.212+(j>6?1.177:0);
  for(const s of sides)for(const [offset,W]of [[2.714,2.994],[8.516,4.64]]){
   const x=offset*s;
   b(x,.443,z,W,.098,.437,walnut,'wood');
   b(x,.792,z+.186,W,.427,.092,oak,'wood');
   b(x,1.013,z+.186,W+.029,.066,.138,mahogany,'wood');
   b(x,.161,z-.371,W,.077,.182,mahogany,'wood');
   for(const k of sides)b(x+k*(W/2-.067),.489,z,.142,.957,.534,mahogany,'wood');
   h.solid(x,z-.042,W,.691);
  }
 }
 h.actor(4,2.191,3.884,pi,'audience');h.actor(6,-8.813,-.964,pi,'audience');
 h.actor(3,-3.15,8.697,pi,'audience');
 sanctuary(h);
 h.lamp(0,6.142,-3.126,0xffdfaa,53,18);
 h.lamp(0,6.713,12.036,0xffe0ad,45,16);
 close(h,'vault','拱顶',0,-5.963,'抬头看交叉拱顶','沿着肋线看中廊和侧廊的高差。彩绘纹样据留存照片推绘。',[.1,1.614,-2.44],[0,10.912,-8.291],80);
 close(h,'altar','祭台',0,-10.456,'看后殿与祭台','烛台、木栏和祭台层次参照老照片布置。',[0,1.933,-10.965],[0,4.19,-18.73],68);
 close(h,'pillar','柱头',3.925,-5.968,'看柱头与竖额','西式卷叶柱头，配中文竖额。额文据礼仪用语拟写。',[2.93,2.672,-.415],[4.884,5.266,-4.117],58);
 close(h,'window','扇窗',11.981,4.588,'看侧廊扇窗','木窗分格，半圆形窗楣排列扇状窗棂。',[8.61,2.377,4.62],[13.31,4.745,4.62],69);
 close(h,'pew','长椅',-.216,6.121,'从座席望向后殿','两排圆柱把堂内分成三廊，中间留出通道。',[.149,1.193,7.841],[0,3.154,-13.632],56);
}

// The wooden pier is rendered in the same coordinate frame at street level
// and on foot. Only the short cut across the service yard is a transfer.
function boarding(h){
 h.title='大达码头 · 江岸栈桥';
 h.width=16.64;h.depth=121.813;
 h.access=(x,z,r)=>z< -93.08-r&&(Math.abs(x)<1.541-r||z< -112.484-r);
 h.spawn={x:0,z:-94.887,heading:pi};h.pitch=.045;
 h.elevation=(x,z)=>deckHeight(z);
 gangway(h,h.night);
 for(const s of sides)for(const z of [-116.55,-120.733])h.solid(s*15.329,z,.851,.851);
 h.actor(2,7.84,-115.883,pi,'idle',1.32);
 h.actor(4,-11.137,-117.485,-2.192,'idle',1.32);
 landing(h,'hall','候船栈',0,-96.644,'沿栈道回候船栈',1,0,-9.643,[0,2.2,-93.07],0);
 close(h,'ship','沪通江轮',-5.384,-118.157,'看客轮靠泊','据同期江轮形制推绘。客票供留念，南通不在本地图范围内。',[-31.47,3.885,-99.37],[.689,5.129,-129.308],56);
 close(h,'bollard','缆桩',13.499,-119.747,'看缆绳与舷窗','缆绳连着缆桩与靠岸的船身。',[12.044,2.565,-118.85],[17.141,2.45,-123.05],58);
 close(h,'upriver','江岸',11.558,-115.27,'远望南市码头','栈桥向南，沿岸停着篷船、木排和驳船。',[7.214,5.714,-115.691],[63.46,2.022,-111.341],54);
}
function wickets(h){
 const b=h.box;
 b(-9.812,1.959,-5.831,14.195,3.918,.314,green,'wood');
 b(-9.812,.568,-5.146,14.425,1.127,1.299,oak,'wood');
 b(-9.812,1.134,-5.146,14.66,.126,1.42,mahogany,'wood');
 h.solid(-9.812,-5.381,14.673,1.93);
 for(const [i,txt]of ['行 李','統 艙','二 等','頭 等'].entries()){
  const x=-15.101+i*3.584;
  b(x,1.973,-5.561,2.761,1.795,.32,walnut,'wood');
  b(x,1.966,-5.381,2.522,1.54,.043,ink);
  for(let j=-7;j<=7;j++){
   const H=Math.abs(j)<3?1.092:1.477;
   h.cyl(x+.161*j,2.723-H/2,-5.304,.022,H,brass,'metal',6);
  }
  for(const y of [1.624,2.455])b(x,y,-5.293,2.443,.042,.067,brass,'metal');
  for(const s of sides)b(x+s*1.623,1.998,-5.412,.231,3.937,.482,oak,'wood');
  h.sign(x,3.251,-5.486,2.474,.601,txt,cream,green);
  b(x,.563,-4.479,3.328,.806,.089,mahogany,'wood');
  for(const s of sides)b(x+s*1.456,.584,-4.402,.053,.662,.065,brass);
  b(x-.406,1.221,-4.915,.553,.048,.282,ivory);
  h.cyl(x+.271,1.241,-4.959,.07,.128,black);
  h.rod([x+.236,1.136,-4.949],[x+.369,1.499,-4.941],.012,black);
  bulb(h,x,2.656,-4.181,.54,.69);
 }
 clock(h,-9.771,3.126,-5.135,.4);
}
function freight(h){
 const b=h.box;
 for(let j=0;j<7;j++){
  const x=7.25+1.891*j,z=-8.18+j%2;
  h.solid(x,z,1.92,2.388);
  for(let i=0;i<1+(j+1)%3;i++){
   const y=.499+i*.99;
   b(x,y,z,1.784,.955,2.29,j%2?0x895b37:0xb48c5f,'wood');
   for(const s of sides){
    b(x+s*.678,y,z,.064,.971,2.341,ironColor);
    b(x,y+s*.349,z+1.139,1.76,.122,.067,rope);
   }
   h.sign(x,y,z+1.175,.755,.39,'滬 · 通',ink,ivory);
  }
 }
 const x=11.47,z=-2.536;
 b(x,.283,z,3.348,.542,2.384,walnut,'wood');
 h.solid(x,z,3.402,2.471);
 for(let i=0;i<3;i++)for(let j=0;j<3-i;j++){
  const X=x+(j-1+i/2)*.538,y=.846+i*.47;
  const c=[0x394467,0xa49b88,0x674335][(j+i)%3];
  h.rod([X,y,z-.832],[X,y,z+.912],.281,c,'velvet',16);
  for(const v of [-.581,.483])h.rod([X,y,z+v],[X,y,z+v+.054],.291,rope,'paint',16);
  h.rod([X,y,z+.908],[X,y,z+.938],.098,ivory,'paint',14);
 }
 h.sign(x,.276,z+1.203,1.993,.322,'通 州 布',ivory,green);
 // A low dial platform scale with a pivoted indicator.
 b(6.57,.12,-2.202,2.1,.231,1.988,ironColor);
 b(6.57,.906,-3.169,.249,1.767,.28,green);
 h.solid(6.57,-2.274,2.241,2.194);
 const pt=(a,r)=>[6.57+r*Math.sin(a),1.777+r*Math.cos(a),-2.839];
 for(const [r,d,c]of [[.683,-2.913,green],[.607,-2.875,brass],[.565,-2.858,ivory]])
  h.rod([6.57,1.777,-3.15],[6.57,1.777,d],r,c,'paint',32);
 for(let i=-25;i<=25;i++)h.rod(pt(i*.101,.517),pt(i*.101,i%5?.461:.38),.012,ink);
 moving(h,6.57,1.777,-2.826,k=>k.rod([0,-.117,0],[0,.436,0],.024,rose),
  (o,t,st)=>{o.rotation.z=-.849+(st.activity==='weigh'?.033:.004)*Math.sin(t*4);});
 b(6.57,.533,-2.17,1.4,.599,1.161,0xc49a63,'wood');
 for(const s of sides)b(6.57+s*.431,.533,-2.17,.051,.636,1.192,ink);
 h.sign(6.57,.548,-1.578,.563,.311,'南 通',ink,ivory);
}
const ironColor=0x49534b;

export function dada(h){
 const q=h.venue?.siteCenter;
 if(q){
  h.outside=true;
  h.outlook={x:q.x,z:q.z,y:.085,angle:q.angle,omit:h.level===2?[pontoonName]:[q.name]};
 }
 if(h.level===2){boarding(h);return;}
 const b=h.box;
 h.title='大达码头 · 写票处与候船栈';
 h.width=21.557;h.depth=11.54;h.entry=9.781;h.pitch=-.059;
 b(0,-.123,0,44,.246,24,0xb9aa93,'marble');
 b(0,4.094,0,44,.216,24,pale);
 b(0,1.946,11.844,44,4.097,.319,pale);
 b(0,.457,-11.829,44,.922,.338,green);
 b(0,3.741,-11.829,44,.547,.347,cream);
 for(const s of sides){
  b(s*21.839,2.051,0,.32,4.102,24,cream);
  b(s*21.694,.606,0,.172,1.212,24,green,'wood');
  b(s*1.044,1.614,11.608,2.073,3.211,.149,green,'wood');
  b(s*1.028,2.032,11.512,1.776,1.789,.066,ink);
  for(let i=0;i<3;i++){
   const x=s*(5.101+i*5.137);
   b(x,3.848,0,.25,.319,24,walnut,'wood');
   for(const z of [-7.5,1.344,7.265])bulb(h,x,3.021,z,.852,.838);
  }
 }
 for(let j=-11;j<=11;j++){
  b(j*1.973,2.158,-11.821,.133,2.743,.32,oak,'wood');
  b(j*1.973,3.003,-11.819,1.992,.067,.176,walnut);
 }
 for(const z of [-8.474,1.16,8.244])b(0,3.793,z,43.743,.159,.244,oak);
 b(0,2.015,-11.622,3.656,3.932,.157,green);
 for(const s of sides)b(s*.879,2.242,-11.498,1.449,1.568,.176,ink);
 plaque(h,0,3.315,-11.474,3.241,'往 江 邊');
 wickets(h);freight(h);
 for(const s of sides)for(let j=0;j<3;j++){
  const x=-9.857+3.307*s,z=1.524+2.152*j;
  b(x,.468,z,4.49,.127,.524,walnut,'wood');
  b(x,.81,z+.273,4.49,.406,.119,oak,'wood');
  for(const k of sides)b(x+k*1.746,.233,z,.156,.46,.427,oak);
  h.solid(x,z,4.561,.788);
 }
 for(const s of sides){
  for(let j=0;j<4;j++){
   const z=2.447+j*1.86,x=s*(2.724+.495*j);
   h.cyl(x,.451,z,.061,.923,ironColor);
   h.cyl(x,.067,z,.203,.129,green);
   h.ball(x,.965,z,.099,.099,.099,brass);
   h.solid(x,z,.283,.283);
   if(j>0)for(const k of [0,1])h.rod([x-s*.495*k,.889,z-1.86*k],[x-s*.247,.702,z-.93],.027,rope);
  }
 }
 plaque(h,-.06,3.121,1.378,5.142,'滬 通 航 線');
 plaque(h,9.056,3.091,1.378,4.316,'處 貨 認',rose);
 for(const x of [0,9.056])for(const s of sides)h.rod([x+s*1.821,3.492,1.315],[x+s*1.821,3.871,1.315],.026,black);
 h.lamp(-10,2.807,-3.443,0xffddb3,h.night?41:23,13);h.lamp(8.477,3.09,.731,0xffdfaa,42,14);
 h.actor(6,-12.953,3.669,pi,'audience');h.actor(4,-5.84,1.524,pi,'audience');
 h.actor(8,-14.332,-3.266,pi);h.actor(7,8.446,-2.57,1.394);
 stop(h,'fare','写票处',-7.914,-3.433,'领沪通线客票','领取一张游戏纪念票，可去江边看船。',[-7.91,1.967,-5.255],{
  use:({book,receipt})=>{book.dadaPass=true;receipt('大 達 輪 步 公 司　·　遊 戲 擬 票','上海十六鋪　至　南通天生港','民國廿五年　·　二等艙　·　纪念票');}
 });
 stop(h,'cargo','认货',11.469,-.233,'核对货签','持商船会馆茶案的货签，在此认货。',[11.469,1.057,-1.89],{
  use:({book,receipt,message})=>{
   if(!book.shipping){message('请先到商船会馆的茶案领货签');return;}
   const done=book.shipping==='claimed';book.shipping='claimed';
   receipt('大 達 碼 頭　·　遊 戲 擬 據','通州布　壹件',done?'此签已核销，存根留看':'商船会馆货签相符，已认领');
  }
 });
 close(h,'weigh','磅秤',6.282,-.283,'看行李过磅','木箱扎上铁箍，送到行李处过磅。',[4.996,1.24,.161],[6.57,1.349,-2.45],48);
 close(h,'wait','候船席',-9.871,5.916,'在长椅上等候','从候船席看写票窗、行李处和摆钟。',[-9.868,1.227,4.23],[-10.382,1.801,-5.27],56);
 landing(h,'pier','栈桥',0,-10.004,'穿过货场去栈桥',2,0,-94.887,[0,2.43,-11.62]);
}
