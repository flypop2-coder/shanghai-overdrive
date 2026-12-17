// Reconstructed rooms. The library capacity and shape are from
// https://alumni.fudan.edu.cn/52/90/c29410a414352/page.htm
// The internal placement of the reading rooms and stacks is inferred.
import * as T from 'three';
import {illustration} from './hall.js';
import {shell,plaque,close,landing} from './east-rooms.js';
import {sides,brass,black,ivory,walnut,desk,clock,counterLamp,teapot,casement,pot,bulb,moving} from './fittings.js';
import {books} from './weihai-house.js';
const pi=Math.PI,wood=0x7c4a2d,green=0x214739,pale=0xe4d6b5,grey=0xa5a299,red=0x7b2625,navy=0x203e5e,iron=0x3a4041,paper=0xfdf1db;
const bindings=[0x8d5639,red,0x352718,navy,green,0xb08b59,0x796e64];
function openBook(h,x,y,z){
 for(const s of sides){
  h.box(x+s*.139,y+.018,z,.28,.028,.357,red);
  h.box(x+s*.137,y+.046,z,.266,.037,.341,ivory);
  for(let j=0;j<8;j++){
   const d=.221+.059*Math.sin(j*4.8);
   h.box(x+s*(.045+.024*j),y+.066,z-.136+d*.5,.009,.004,d,black);
  }
 }
 h.box(x,y+.078,z+.024,.011,.009,.379,red);
}
// Original reading notes, not a facsimile of a particular annual.
// Lazily create the pages in a browser so the paper and its reverse can
// be read without a floating prompt over the book.
function journal(h,x,y,z,id){
 h.box(x,y+.027,z,.561,.054,.367,red);
 h.box(x,y+.055,z,.544,.03,.35,ivory);
 if(typeof document==='undefined')return;
 const pages=[
  ['西草坪','晨起沿柳徑入校','渡小橋過書館','同窗正捧書來','風自窗前過','樹影落紙上'],
  ['讀書札記','借得一冊年刊','圖中草地如茵','西有簡公堂','北有第一宿舍','南為仙舟館'],
  ['求學記','讀書先辨篇目','遇有未明之處','旁參他本','分記異同','留待課堂請益'],
  ['江灣小記','日暮鐘聲起','歸還手中書','過草坪向北行','見宿舍窗下','已有燈火']
 ];
 const mats=pages.map((text,n)=>{
  const map=illustration(520,688,c=>{
   c.fillStyle='#efe2c2';c.fillRect(0,0,520,688);
   c.lineWidth=3;c.strokeStyle='#894330';c.strokeRect(43,58,431,548);
   c.strokeRect(50,65,417,534);c.lineWidth=1;
   c.textAlign='center';c.textBaseline='middle';
   for(let i=0;i<6;i++){
    const u=431-i*69;
    if(i>0)c.strokeRect(u+34,65,1,534);
    c.fillStyle=i?'#38291d':'#702317';
    c.font=(i?'39px':'bold 45px')+' "Songti SC","Noto Serif CJK SC",serif';
    [...text[i]].forEach((v,j)=>c.fillText(v,u,(i?142:99)+j*54));
   }
   c.fillStyle='#9b352b';c.fillRect(67,507,68,68);
   c.font='28px serif';c.fillStyle='#fff4d2';c.fillText('復旦',101,541);
   c.font='23px serif';c.fillStyle='#664531';c.fillText('江 灣　　習 作　　'+('一二三四'[n]),260,640);
  });
  return new T.MeshBasicMaterial({map});
 });
 const leaf=new T.Group();leaf.position.set(x,y+.074,z);h.root.add(leaf);
 for(const [i,m]of mats.entries()){
  const flip=i===1||i===2;
  const o=new T.Mesh(new T.PlaneGeometry(.27,.345),m);
  o.rotation.x=i===2?pi/2:-pi/2;
  if(i===2)o.geometry.scale(-1,-1,1);
  if(flip){
   o.position.set(-.135,i===1?.0004:-.0004,0);leaf.add(o);
  }else{
   o.position.set(x+(i===0?.135:-.135),y+.072,z);h.root.add(o);
  }
 }
 h.animate((t,dt,s)=>{
  const p=s.activity===id?Math.max(0,Math.min(1,(s.elapsed-2.024)/1.255)):0;
  leaf.rotation.z=-pi*(.5-.5*Math.cos(p*pi));
 });
}
function seat(h,x,z,sign=1){
 const b=h.box;
 b(x,.451,z,.448,.097,.443,wood,'wood');
 for(const d of sides)for(const s of sides){
  const H=d===sign?.884:.469;
  b(x+s*.187,H*.5,z+d*.179,.047,H,.041,walnut);
 }
 for(const y of [.664,.833])b(x,y,z+.188*sign,.428,.116,.041,wood,'wood');
}
function tables(h,x,z,serial,meal=false){
 const b=h.box;
 // A whole bank is a single obstacle, including both chair backs.
 h.solid(x,z,3.113,1.84);
 b(x,.758,z,3.122,.102,.949,wood,'wood');
 for(const s of sides){
  b(x,.644,z+s*.429,3.04,.183,.071,walnut);
  for(const j of sides)b(x+j*1.441,.369,z+s*.369,.099,.799,.098,walnut);
  for(let k=-2;k<=2;k++)seat(h,x+k*.598,z+s*.678,s);
 }
 if(meal){
  for(let i=-2;i<=2;i++)for(const s of sides){
   const u=x+i*.587;
   h.cyl(u,.868,z+s*.271,.062,.118,ivory,'paint',9,.103);
   h.cyl(u,.927,z+s*.271,.089,.009,0xb1915a);
   for(const j of [0,.031])b(u+.16+j,.821,z+.247*s,.013,.019,.316,black);
  }
  return;
 }
 if(serial%3===0)counterLamp(h,x+.821,.809,z);
 if(serial%4===0)books(h,x-.915,.806,z,3);
 if(serial%2===1)openBook(h,x,.808,z+.137);
}
function shelf(h,x,z,n){
 const b=h.box;
 h.solid(x,z,1.72,.611);
 for(const s of sides)b(x+s*.84,1.362,z,.041,2.724,.553,iron,'metal');
 for(let j=0;j<7;j++){
  const y=.125+j*.388;
  b(x,y,z,1.702,.044,.564,iron,'metal');
  if(j===6)break;
  for(let i=0;i<11;i++){
   const u=x-.747+i*.149,idx=(n+i*7+j*3)%31,H=.239+.0031*idx;
   b(u,y+.024+.5*H,z,.139,H,.46,bindings[Math.floor(idx*.44)%7]);
   b(u,y+.176,z,.096,.067,.472,ivory);
  }
 }
 b(x,2.593,z,.51,.205,.612,black);
 h.sign(x,2.594,z+.312,.418,.132,String(n+1).padStart(2,'0'),ivory);
}
function outlook(h,y){
 const q=h.venue?.siteCenter;
 if(!q?.outsideShell)return;
 h.outside=true;h.outlook={x:q.x,z:q.z,angle:q.angle+pi,y:y+.085,omit:[q.outsideShell]};
}
// The window openings look into the same live campus used outside.
function windows(h,z,W,H,n,tint){
 const b=h.box,pitch=W/n;
 b(0,.491,z,W+.095,.982,.173,tint);
 b(0,H-.433,z,W+.095,.88,.174,tint);
 b(0,.935,z+.084,W+.1,.116,.351,walnut,'wood');
 for(let i=0;i<n;i++){
  const x=(i+.5)*pitch-W*.5;
  for(const d of sides)b(x+d*pitch*.433,H/2,z,.141*pitch,H,.28,tint);
  for(let j=-1;j<=1;j++)b(x+j*pitch*.183,H*.503,z,.047,H-1.749,.131,wood);
  for(const level of [1.571,2.395,H-1.294])b(x,level,z,pitch*.75,.048,.108,wood);
  if(i%2===0)b(x,H-1.322,z+.067,.22,.035,.082,brass);
 }
}
function indexCase(h,x,z){
 const b=h.box;
 h.solid(x,z,2.046,.714);
 b(x,.649,z,2.033,1.297,.703,walnut,'wood');
 for(let i=-3;i<=3;i++)for(let j=0;j<5;j++){
  const X=x+i*.273,Y=.297+j*.211;
  if(i===0&&j===3)continue;
  b(X,Y,z+.366,.25,.181,.062,wood);
  b(X,Y+.04,z+.402,.129,.039,.008,ivory);
  b(X,Y-.026,z+.423,.079,.023,.043,brass);
 }
 moving(h,x,.93,z+.365,k=>{
  k.box(0,0,0,.247,.179,.062,wood);
  k.box(0,-.042,-.206,.212,.049,.391,walnut);
  k.box(0,-.027,.061,.08,.029,.044,brass);
  for(let i=0;i<43;i++)k.box(0,.033,-.05-i*.0077,.188,.113+(i%6?0:.018),.005,ivory);
 },(o,t,dt,state)=>{
  const a=state.activity==='catalog'?Math.min(1,state.elapsed*1.18):0;
  o.position.z=z+.365+.151*(1-Math.cos(pi*a));
 });
}
export function sienchow(h){
 const b=h.box,up=h.level===2,H=3.964;
 h.width=17.804;h.depth=8.586;h.entry=4.947;
 h.title='仙舟图书馆 · '+(up?'二楼书库':'一楼阅览室');
 h.access=(x,z,r)=>Math.abs(x)>8.9+r||Math.abs(z)<5.875-r;
 outlook(h,up?4.125:0);
 for(const s of sides){
  const x=s*13.41;
  b(x,-.088,0,9.36,.175,17.66,0xb59769,'wood');
  b(x,H+.093,0,9.36,.194,17.66,pale);
  for(const k of sides){
   b(x,H/2,k*8.743,9.385,H,.183,pale);
   b(8.742*s,H/2,7.397*k,.178,H,2.818,pale);
   for(let j=-1;j<2;j++)casement(h,x+2.862*j,2.063,k*8.541,2.053,2.224,h.night);
  }
  b(18.01*s,H/2,0,.156,H,17.66,pale);
  for(let j=-2;j<=2;j++)casement(h,17.832*s,2.03,j*3.36,2.439,2.197,h.night,-s);
 }
 b(0,-.088,0,17.46,.175,12.039,0xb59769,'wood');b(0,H+.093,0,17.46,.194,12.039,pale);
 b(0,H/2,5.963,17.471,H,.159,pale);
 for(const s of sides)b(.681*s,1.535,5.824,1.349,3.083,.145,wood,'wood');
 windows(h,-5.949,17.458,H,7,pale);
 let row=0,caseNo=0;
 for(const s of sides){
  for(let j=0;j<4;j++)for(const u of [2.67,6.48]){
   if(j===3&&u<3)continue;
   tables(h,s*u,j*2.665-4.269,row++);
  }
  if(up){
   for(let j=0;j<5;j++)for(let k=0;k<4;k++)shelf(h,s*(10.132+2.144*k),-6.181+3.099*j,caseNo++);
  }else{
   for(let j=0;j<3;j++)for(const u of [10.972,15.138])tables(h,u*s,j*3.624-4.424,row++);
  }
  for(const u of [4.764,12.775])for(const z of [-3.683,0,3.756])bulb(h,s*u,3.352,z,.541);
 }
 h.readingSeats=row*10;h.stackCount=caseNo;
 clock(h,0,3.456,5.713,.317);
 if(up){
  close(h,'stacks','钢书架',8.752,1.625,'看藏书架','校史记载书库有四十列钢书架。编排和架号为示意。',[7.352,1.562,2.343],[10.38,1.38,.331],62);
  close(h,'lawn','北窗',0,-4.45,'从楼上看西草坪','由仙舟馆北窗望向草坪尽头的第一学生宿舍。',[-.375,1.593,-4.074],[-1.345,1.372,-25.542],61);
  landing(h,'down','一楼阅览室',0,4.164,'走回一楼',1,0,4.541,[0,1.642,5.829]);
  return;
 }
 journal(h,2.67,.81,-1.477,'read');
 for(const [i,s,j]of [[8,-1,1],[12,1,0],[13,-1,2],[5,1,2],[6,1,3],[14,-1,0]])h.actor(i,s*6.48,j*2.665-3.591,pi,'audience');
 indexCase(h,-2.896,2.908);
 desk(h,2.856,3.411,2.32,.821,1.039);
 counterLamp(h,3.617,1.038,3.411);books(h,2.971,1.039,3.413,5);
 h.actor(7,2.554,2.427,0,'clerk');
 close(h,'catalog','目录柜',-1.271,4.063,'拉开目录抽屉','查到一张《四部丛刊》的书目卡。可到借阅处取书。',[-2.71,1.426,4.441],[-2.897,.861,3.367],46,{
  use({book,inspect,receipt}){book.lookup=true;inspect();receipt('仙 舟 圖 書 館','四部叢刊　·　書目卡','凭卡到借阅处取阅　·　馆藏示意');}
 });
 close(h,'borrow','借阅处',1.933,4.587,'在柜台领取读物','这里从奕住堂扩建而来。1929年增建两翼，改称仙舟图书馆。',[1.004,1.532,5.14],[2.905,1.23,3.136],58,{
  use({book,inspect,receipt}){book.loan=book.lookup?'四部叢刊':'復旦年刊';inspect();receipt('館 內 閱 讀',book.loan,'请到阅览席就座　·　借阅情景推绘');}
 });
 close(h,'read','阅览席',.626,-1.53,'坐下翻阅','馆内共设四百席。此处的竖排札记为游戏创作。',[2.67,1.514,-1.213],[2.67,.881,-1.477],40);
 landing(h,'up','二楼书库',0,2.039,'上楼到钢书架旁',2,0,4.392,[0,2,5.8]);
}
function board(h,z,text){
 const b=h.box;
 b(0,2.184,z,6.14,2.335,.179,wood,'wood');
 b(0,2.184,z+.111,5.939,2.128,.104,0x1b3530);
 b(0,1.101,z+.17,6.23,.088,.214,walnut);
 h.sign(0,2.74,z+.182,4.037,.517,text,ivory);
 for(let j=0;j<6;j++)b(-.648+j*.179,1.161,z+.211,.121,.032,.028,ivory);
 for(let j=0;j<3;j++)for(const s of sides)b(s*(1.478+j*.11),2.09-j*.216,z+.171,1.61-j*.316,.017,.025,ivory);
}
function classRows(h,end,n,width=5.081){
 for(const s of sides)for(let j=0;j<n;j++){
  const z=end-1.469*j,x=(.981+width*.5)*s;
  h.solid(x,z,width,1.058);
  h.box(x,.73,z-.242,width,.119,.566,wood,'wood');
  h.box(x,.413,z+.321,width,.093,.33,walnut,'wood');
  for(const t of [-.453,0,.453]){
   h.box(x+width*t,.354,z-.204,.092,.709,.396,walnut);
   h.box(x+width*t,.212,z+.323,.091,.422,.268,walnut);
  }
  if((s===1&&j%2===0)||(s===-1&&j%3===1))openBook(h,x+.473,.791,z-.24);
 }
}
function theatre(h){
 const b=h.box;
 shell(h,8.173,11.736,4.53,pale);
 h.title='简公堂 · 二楼排演厅';
 classRows(h,6.151,7,5.854);
 b(0,.287,-8.776,15.94,.574,5.624,wood,'wood');
 h.solid(0,-8.752,16.1,5.681);
 for(let i=0;i<3;i++)b(0,.094*(i+1),-5.192-.278*i,2.4,.18*(i+1),.347,wood);
 h.solid(0,-5.436,2.416,.81);
 b(0,2.383,-11.278,12.86,3.746,.206,0x99b6b4);
 // Stage flats, bridge and waterside houses for an original rehearsal.
 for(let i=-3;i<4;i++){
  const y=1.696+.419*Math.cos(1.693*i);
  b(i*1.5,y,-11.124,1.53,1.793,.137,ivory);
  for(const s of sides){
   b(i*1.5+.283*s,y+.239,-11,.273,.537,.154,navy);
   h.rod([1.5*i+.81*s,y+.867,-10.944],[1.5*i,y+1.179,-10.944],.061,black);
  }
 }
 b(0,.971,-10.779,13.32,.791,.16,0x435d64);
 for(let j=0;j<11;j++){
  const x=(j-5)*.426,y=1.221+.627*Math.sin(j*pi/10);
  b(x,y,-10.553,.458,.365,.183,grey);b(x,y+.428,-10.524,.072,.526,.072,walnut);
  if(j)h.rod([x-.426,1.908+.627*Math.sin((j-1)*pi/10),-10.524],[x,y+.687,-10.524],.051,wood);
 }
 for(const s of sides){
  b(6.53*s,2.447,-7.167,2.791,3.967,.224,red,'velvet');
  for(let j=0;j<5;j++)casement(h,7.968*s,2.287,-3.591+j*3.011,2.016,2.372,h.night,-s);
  moving(h,s*2.849,2.337,-7.529,k=>{
   for(let j=-10;j<=10;j++)k.cyl(j*.269,0,j%2*.052,.196,3.66,j%2?0x74262a:0x95262a,'velvet',8);
  },(o,t,d,state)=>{
   const a=state.activity==='play'?Math.min(1,state.elapsed/2.538):0;
   const k=.5-.5*Math.cos(a*pi);
   o.scale.x=1-.73*k;o.position.x=s*(2.849+2.324*k);
  });
  for(const j of [-2,-1,0,1,2])h.ball(3.353*s+j*.584,.659,-6.19,.083,.096,.089,0xffdf8b,'glow');
 }
 b(0,4.14,-7.056,16.171,.651,.292,red,'velvet');
 plaque(h,0,4.148,-6.877,3.525,'社 劇 旦 復',green);
 h.actor(4,-2.319,-8.486,.543,'idle',.584);h.actor(10,2.469,-8.127,-.611,'idle',.584);
 close(h,'play','开幕',0,-4.166,'拉开舞台帷幕','复旦剧社曾在简公堂演出。这里呈现虚构的江南桥景排练，布景和人物均为推绘。',[.14,1.573,-1.171],[0,2.26,-8.821],66);
 close(h,'footlights','脚灯',3.825,-4.669,'看布景和脚灯','排练用的木台、脚灯和布景板。',[5.117,1.418,-4.331],[3.142,.698,-6.276],52);
 landing(h,'down','一楼教室',0,9.015,'下楼',1,0,5.671,[0,1,11]);
}
export function chien(h){
 if(h.level===2){theatre(h);return;}
 const b=h.box;
 h.title='简公堂 · 一楼教室';
 shell(h,11.382,8.316,4.481,pale,true);
 outlook(h,0);
 windows(h,-8.27,22.75,4.49,11,pale);
 classRows(h,3.714,5,6.119);
 for(const s of sides){
  b(8.474*s,2.193,0,.187,4.486,10.685,ivory);
  for(let i=0;i<4;i++)casement(h,s*8.376,2.502,2.495*i-3.55,1.941,2.513,h.night,-s);
  for(let i=-2;i<=2;i++)b(s*10.029,4.13,i*3.331,2.63,.257,.264,walnut);
  b(s*6.407,2.215,-5.187,.326,4.518,.327,red);
 }
 board(h,-5.806,'志 篤 而 學 博');
 desk(h,0,-4.447,2.313,.827,1.06);
 books(h,-.76,1.052,-4.446,4);openBook(h,.291,1.061,-4.192);
 h.actor(4,-1.745,-4.891,.37,'idle');
 h.actor(12,9.853,-2.126,pi,'idle');
 close(h,'lecture','讲台',0,-3.437,'看讲义和黑板','两层的简公堂是早期主要教学楼，教室的长条课桌和讲台参考同期教室推绘。',[.91,1.623,-2.406],[-.229,1.849,-5.631],63);
 close(h,'notes','课桌',.267,.721,'看课桌上的笔记','靠窗的自然光照到合用的长桌上。',[1.984,1.445,1.852],[4.52,.81,.536],46);
 close(h,'court','东廊',4.434,-6.827,'从门廊看草坪','隔着西草坪可见子彬院，朝南是仙舟图书馆。',[4.142,1.761,-6.741],[2.927,2.779,-26.946],62);
 landing(h,'up','二楼排演厅',-3.014,6.005,'上楼看排演',2,0,8.663,[-5.477,1.635,8.212]);
}
function cot(h,x,z,n){
 h.solid(x,z,1.059,2.146);
 const b=h.box;
 for(const s of sides){
  for(const k of sides){
   h.cyl(x+s*.536,.498,z+k*1.047,.029,1.029,iron,'metal',7);
   h.ball(x+s*.536,1.038,z+k*1.047,.047,.042,.047,brass,'metal');
  }
  for(const y of [.467,.86])b(x,y,z+s*1.043,1.089,.044,.047,iron);
  b(x+.525*s,.447,z,.073,.085,2.099,iron);
  for(let j=-3;j<=3;j++)b(x+j*.135,.666,z+s*1.044,.021,.382,.022,iron);
 }
 b(x,.529,z,1.024,.151,2.052,ivory);
 b(x,.641,z-.796,.698,.111,.382,paper);
 for(let i=0;i<3;i++)b(x,.642+i*.079,z+.687,.909,.081,.511,n%2?0x777f70:0x66788a,'velvet');
}
function desks(h,x,z){
 desk(h,x,z,2.391,.839,.811);
 counterLamp(h,x-.741,.811,z-.033);books(h,x+.701,.811,z-.098,4);
 openBook(h,x,.811,z+.169);
 seat(h,x+.364,z+.816);h.solid(x+.364,z+.816,.52,.524);
}
function dorm(h,women){
 const b=h.box,level=h.level||1,top=level===3,W=women?7.22:8.26,D=women?6.238:8.986;
 const study=women||level===2;
 shell(h,W,D,top?3.6:3.849,women?0xe3dbb8:0xd1c29e);
 h.title=(women?'东宫':'第一学生宿舍')+' · '+(top?'三楼气窗下':level===2?'二楼寝室':'一楼门厅');
 for(const s of sides){
  for(let j=-1;j<=1;j++)casement(h,s*(W-.302),1.993,j*D*.591,2.137,1.963,h.night,-s);
  if(top){
   h.rod([s*W,.99,-D+.4],[s*5.162,3.591,-D+.4],.16,wood);
   for(let j=-1;j<=1;j++){
    const z=j*4.98;
    b(s*6.87,2.405,z,3.594,.154,.147,wood,'wood',0);
    h.rod([s*W,1.31,z],[s*5.27,3.412,z],.142,walnut);
   }
  }
  for(let j=0;j<2;j++){
   const x=s*(1.53+3.16*j);
   casement(h,x,top?2.208:2.032,-D+.196,2.836,top?1.512:2.179,h.night);
   if(women)for(const side of sides)b(x+side*1.488,2.021,-D+.337,.101,2.31,.142,green);
  }
 }
 if(level===1){
  desk(h,-3.198,-1.316,3.129,1.073,1.068);
  books(h,-2.086,1.068,-1.253,3);counterLamp(h,-4.309,1.068,-1.194);
  openBook(h,-3.237,1.068,-1.131);
  h.actor(7,-3.046,-2.373,0,'clerk');
  b(-3.195,.484,-.812,3.124,.923,.173,wood);
  desk(h,3.843,1.625,3.737,.915,.844);
  teapot(h,4.962,.862,1.586);
  for(let j=0;j<4;j++)books(h,2.416+.542*j,.844,1.654,j+1);
  b(3.86,1.821,-3.842,3.239,3.637,.617,walnut);
  for(let i=-2;i<=2;i++)for(let j=0;j<5;j++){
   const x=3.86+i*.609,y=.368+j*.623;
   b(x,y,-3.518,.577,.567,.054,wood);
   b(x+.164,y,-3.442,.094,.063,.099,brass);
   h.sign(x,y+.154,-3.475,.288,.145,String(3+i+j*5),black,ivory);
  }
  h.solid(3.86,-3.841,3.285,.728);
  pot(h,-W+1,0,-D+1,.414);
  clock(h,0,2.943,-D+.248,.333);
  close(h,'register','值房',-2.496,.226,'看值房登记册',women?'1928年建成的东宫有独立门房，出入要向值房登记。':'第一学生宿舍在校园北侧，共57间。门厅和值房的布置为推绘。',[-3.346,1.66,.396],[-3.209,1.067,-1.116],47);
  close(h,'letters','信柜',2.808,-2.186,'查看信柜','格柜收放学生往来的信札。编号和木工细节为情景设计。',[2.597,1.361,-1.43],[3.753,1.813,-3.621],54);
  close(h,'tea','长桌',3.826,2.969,'看桌上的书刊','各地学生来江湾求学，宿舍也有共同阅报的地方。',[3.552,1.391,3.211],[4.372,.89,1.671],53);
  landing(h,'up','二楼寝室',-.654,D-3.729,'上楼',2,0,D-1.84,[-3.65,1.233,D-.5]);
 }else{
  desks(h,-2.94,-D+1.062);desks(h,2.94,-D+1.062);
  for(const s of sides)for(let j=0;j<(women?2:3);j++)cot(h,s*(W-1.624),-D+3.754+j*3.44,j);
  for(const s of sides){
   const x=s*3.552;
   b(x,.285,1.446,1.316,.58,.649,wood,'wood');h.solid(x,1.446,1.338,.685);
   for(const i of sides)b(x+i*.421,.295,1.446,.062,.599,.679,brass);
  }
  close(h,'bed','铁床',W-3.396,-D+3.621,'看铁床与行李箱','床架、叠放的被褥与箱柜参考同期寄宿生活推绘。',[W-4.641,1.526,-D+5.86],[W-1.619,.669,-D+3.762],54);
  close(h,'study',top?'玻璃气窗':'书桌',-.993,-D+2.821,top?'看顶层气窗':'看窗下书桌',top?'最上层借屋顶气窗采光与通风。':'书桌放在窗下，白天可借窗光读书。',[-.546,1.519,-D+3.696],[-3,top?2.455:1.046,-D+1.012],59);
  if(!women&&!top)landing(h,'up','三楼气窗下',-1.621,D-3.672,'上三楼',3,0,D-1.883,[-3.43,2.486,D]);
  landing(h,'down',top?'二楼寝室':'一楼门厅',1.254,D-2.273,'下楼',level-1,0,D-1.668,[.54,1.143,D]);
 }
}
export function firstHall(h){dorm(h,false);}
export function eastHall(h){dorm(h,true);}
function cabinets(h){
 const b=h.box;
 shell(h,10.716,6.654,4.042,0xdfdfc7);
 h.title='子彬院 · 楼上陈列室';
 for(const s of sides){
  for(let i=-2;i<3;i++)casement(h,s*10.463,2.136,i*2.433,1.772,2.154,h.night,-s);
  b(s*4.828,.452,-2.818,6.211,.875,1.261,wood,'wood');
  h.solid(s*4.828,-2.818,6.261,1.291);
  for(const t of sides)for(let j=-1;j<=1;j++)b(s*4.828+j*3.067,1.535,-2.818+t*.614,.067,1.452,.064,brass,'metal');
  b(s*4.828,1.531,-2.217,6.115,1.307,.017,0xb6d4cb,'glass');
  for(let j=0;j<6;j++){
   const x=s*(2.335+1.019*j);
   const hue=[0x726175,0x684326,0x56766d,0xc09868,0x704941,0x364458][j];
   b(x,.934,-2.771,.736,.094,.736,black);
   if(s===-1){
    for(let k=-2;k<3;k++){
     h.cyl(x+k*.116,1.16,-2.747,.094,.387+.142*Math.sin(k+j),hue,'paint',6,.065);
     h.cyl(x+k*.116,1.405+.068*Math.sin(k+j),-2.747,.065,.112,hue,'paint',6,.006);
    }
   }else{
    h.ball(x,1.176,-2.755,.342,.209,.292,hue,'paint',6);
    h.rod([x-.262,1.258,-2.641],[x+.211,1.366,-2.541],.017,ivory);
   }
   b(x,.792,-2.154,.422,.171,.038,ivory);
   h.sign(x,.795,-2.126,.31,.119,String(j+1+(s>0?6:0)).padStart(2,'0'),black);
  }
  b(s*4.828,2.233,-2.818,6.251,.134,1.364,walnut);
 }
 plaque(h,0,3.218,-6.448,4.339,'室 列 陳',green);
 desk(h,4.661,2.428,3.159,1.382,.91);
 openBook(h,5.733,.918,2.732);
 for(const s of sides)b(4.425+s*.742,1.853,2.417,.071,1.94,.086,wood);
 b(4.425,2.797,2.417,1.647,.103,.126,walnut);
 moving(h,4.425,2.776,2.417,k=>{
  k.box(0,-.696,0,.018,1.392,.018,black);
  k.ball(0,-1.392,0,.115,.115,.115,brass,'metal',18);
 },(o,t,dt,state)=>{const q=state.activity==='swing'?state.elapsed:0;
  o.rotation.z=.42*Math.cos(q*Math.sqrt(9.81/1.392))*Math.exp(-.051*q);});
 close(h,'minerals','矿物陈列',-3.653,-1.212,'看矿物展柜','子彬院早年有标本陈列室。这组展柜中的晶体和岩石是示意模型。',[-3.017,1.53,-1.283],[-4.573,1.134,-2.857],54);
 close(h,'swing','单摆',3.814,3.965,'观察单摆','一件推绘的课堂教具，摆动会随时间逐渐减弱。',[4.563,1.779,4.949],[4.441,1.867,2.417],51);
 landing(h,'down','一楼办公处',1.265,3.012,'下楼',1,0,4.413,[1.747,.489,6.3]);
}
export function tsebin(h){
 if(h.level===2){cabinets(h);return;}
 const b=h.box;
 shell(h,13.431,6.813,3.68,0xe8e1ca);h.title='子彬院 · 一楼办公处';
 for(const s of sides){
  for(let j=-2;j<=2;j++)casement(h,13.136*s,1.875,j*2.42,1.522,2.196,h.night,-s);
  for(let j=0;j<4;j++)casement(h,s*(1.446+3.146*j),1.921,-6.541,2.347,2.206,h.night);
 }
 for(const z of [-3.633,4.725]){
  b(3.613,1.859,z,.194,3.745,z>0?4.33:6.33,pale);
  b(3.346,1.97,z>0?2.968:-.944,.254,3.653,.428,wood);
 }
 desk(h,-6.735,-1.578,7.469,1.221,1.092);
 for(let j=0;j<7;j++)books(h,-9.718+j*.924,1.092,-1.631,j%4+1);
 for(const x of [-9,-5]){
  counterLamp(h,x,1.087,-1.207);h.actor(x===-9?4:7,x,-2.684,0,'clerk');
 }
 b(-6.739,.52,-1.023,7.444,.984,.116,wood);
 plaque(h,-6.742,2.843,-3.139,4.243,'處 冊 註',green);
 b(-.599,1.927,-4.148,4.129,2.245,.127,wood);
 for(let i=-2;i<=2;i++){
  const x=-.6+i*.733;
  b(x,1.946,-4.07,.629,1.339,.056,ivory);
  h.sign(x,2.282,-4.031,.528,.199,['程 課','告 公','講 演','動 運','刊 校'][i+2],i===0?red:black);
  for(let j=-2;j<=2;j++)b(x+j*.084,1.738,-4.019,.023,.478+.177*Math.cos(i+j),.015,black);
 }
 for(const s of sides)b(-.6+s*1.857,1.344,-4.148,.114,2.734,.213,walnut);
 h.solid(-.599,-4.148,4.169,.227);
 for(const x of [5.954,11.214]){
  for(let i=0;i<4;i++){
   const z=4.412-i*1.704;
   b(x,.771,z,3.864,.146,.479,wood);
   b(x,.41,z+.556,3.815,.172,.41,walnut);
   h.solid(x,z+.26,3.899,1.163);
   for(const s of sides){
    b(x+s*1.711,.383,z,.132,.731,.367,wood);
    b(x+s*1.711,.206,z+.556,.124,.429,.417,walnut);
   }
  }
 }
 b(8.518,1.926,-5.495,6.111,2.482,.195,green);
 h.sign(8.518,2.039,-5.372,4.786,.581,'室 教 一 〇 一',ivory,green);
 desk(h,8.603,-3.942,2.467,.914,1.041);openBook(h,8.903,1.048,-3.973);
 h.actor(7,10.456,-4.027,-.391);
 close(h,'notice','布告栏',-.367,-2.893,'看布告栏','子彬院楼下曾集中了校务、注册等办公处和校内布告。',[-.785,1.783,-1.627],[-.736,1.824,-4.103],54);
 close(h,'office','注册处',-5.71,.234,'看注册处','教务登记场景为推绘。',[-4.524,1.544,.803],[-6.79,1.623,-1.913],64);
 close(h,'classroom','一〇一教室',8.565,2.518,'看一〇一教室','这里曾兼有学校集会的用途。桌椅与前方黑板的位置参考同类大教室推绘。',[8.313,1.648,5.639],[8.56,1.4,-4.513],64);
 landing(h,'up','楼上陈列室',1.265,3.012,'去楼上陈列室',2,0,4.384,[2.77,1.968,5.882]);
}
const aim=1.09,hoop=-10.812,g=9.81,reach=3.05,r=.119;
// Ballistic free throw, soft net catch, then inelastic bounces. The
// analytical contact times also work after a long gap between frames.
export function freeThrow(t){
 t=Math.max(0,t);
 const y0=1.813,z0=-6.566,vy=(reach-y0)/aim+.5*g*aim,vz=(hoop-z0)/aim;
 if(t<aim)return [0,y0+t*(vy-.5*g*t),z0+vz*t];
 const past=t-aim,fall=vy-g*aim;
 const z=hoop+vz/38*(1-Math.exp(-38*past));
 const impact=Math.sqrt(fall*fall+2*g*(reach-r)),t0=(fall+impact)/g;
 if(past<t0)return [0,reach+past*(fall-.5*g*past),z];
 let speed=impact*.593,time=past-t0;
 while(speed>.12){
  const span=2*speed/g;
  if(time<span)return [0,r+time*(speed-.5*g*time),z];
  time-=span;speed*=.593;
 }
 return [0,r,z];
}
function circle(h,z,R,y,c){
 for(let j=0;j<36;j++){
  const p=(a,d)=>[Math.sin(pi*a/18)*d,y,z+Math.cos(pi*a/18)*d];
  h.quad(p(j,R),p(j+1,R),p(j+1,R+.056),p(j,R+.056),c);
 }
}
function hoops(h,s){
 const z=-s*hoop,b=h.box;
 b(0,3.38,z+.412*s,1.826,1.154,.088,pale,'wood');
 for(const side of sides){
  b(.307*side,3.269,z+.352*s,.048,.458,.025,black);
  b(0,3.269+side*.217,z+.352*s,.663,.049,.025,black);
  h.rod([.71*side,4.301,s*13.9],[side*.71,3.779,z+.466*s],.048,iron);
  h.rod([.71*side,6.937,s*13.9],[side*.71,3.264,z+.466*s],.052,iron);
 }
 const P=(i,y,R)=>[Math.sin(pi*i/10)*R,y,z+Math.cos(pi*i/10)*R];
 b(0,reach,z+s*.292,.176,.058,.145,iron);
 for(let j=0;j<20;j++){
  h.rod(P(j,reach,.223),P(j+1,reach,.223),.014,ginger,'paint',6);
  for(const k of sides)h.rod(P(j,reach,.22),P(j+k*3,2.61,.16),.005,ivory,'paint',4);
 }
}
const ginger=0xb5592b;
export function collegeGym(h){
 const b=h.box;
 shell(h,10.414,14.611,9.782,0xcaa77e);h.title='复旦体育馆 · 篮球场';
 for(let i=-54;i<=54;i++)b(i*.183,.009,0,.182,.014,26.715,[0xba8658,0xb98251,0xba895c,0xbf8856][(i+56)%4],'wood');
 circle(h,0,1.765,.027,ivory);
 b(0,.024,0,13.85,.012,.072,ivory);
 for(const s of sides){
  b(s*6.937,.024,0,.067,.012,23.78,ivory);
  b(0,.024,s*11.88,13.915,.012,.064,ivory);
  b(0,.024,s*6.57,3.647,.012,.076,ivory);
  for(const q of sides)b(q*1.817,.024,s*9.224,.071,.012,5.325,ivory);
  circle(h,6.56*s,1.749,.029,ivory);
  hoops(h,s);
  for(let j=-3;j<=3;j++){
   const z=j*3.965;
   casement(h,s*10.031,4.988,z,2.887,3.048,h.night,-s);
   b(s*9.979,3.367,z-1.753,.283,6.756,.213,walnut);
   h.rod([s*10,6.78,z],[0,9.59,z],.145,wood);
   for(let i=0;i<4;i++)h.rod([i*2.5*s,6.829,z],[(i+1)*2.5*s,9.524-(i+1)*.675,z],.071,wood);
   if(s===1)b(0,6.817,z,20.292,.221,.183,wood);
  }
  for(let i=-1;i<=1;i++){
   const x=s*8.375,z=i*6.234;
   b(x,.47,z,.714,.113,5.887,wood);h.solid(x,z,.743,5.887);
   for(const a of sides)b(x,.22,z+2.473*a,.521,.438,.21,walnut);
  }
 }
 for(const [i,j]of [[11,-6.4],[3,-3.947],[8,-.34],[14,2.526]])h.actor(i,-8.223,j,pi/2,'audience');
 for(const k of sides)plaque(h,k*5.689,5.541,-14.402,5.021,k===1?'學 大 旦 復':'育 體 習 勤',green);
 moving(h,0,0,0,k=>{
  k.ball(0,0,0,r,r,r,0x92442b,'paint',18);
  for(let j=0;j<24;j++)for(const a of [0,pi*.5]){
   const p=i=>[r*Math.cos(i*pi/12),r*Math.sin(i*pi/12)*Math.cos(a),r*Math.sin(i*pi/12)*Math.sin(a)];
   k.rod(p(j),p(j+1),.004,black,'paint',4);
  }
 },(o,t,dt,s)=>{
  o.visible=s.activity==='throw';
  if(!o.visible)return;
  const time=Math.max(0,s.elapsed-.42);
  o.position.fromArray(freeThrow(time));o.position.y+=.016;o.rotation.x=Math.min(1.37,time)*9.447;
 });
 close(h,'throw','罚球线',0,-6.571,'试投一球','复旦校史记载，战前已有篮球、排球、足球等体育课程。投篮按抛物线、触网和落地反弹演算。',[1.137,2.067,-3.812],[0,2.5,-9.836],67);
 close(h,'seat','长凳',7.106,2.03,'从场边看球场','木屋架、两侧高窗、篮板与场线按同期体育馆推绘。',[8.315,1.39,-1.017],[-3,2.71,-6.725],76);
 close(h,'frame','屋架',0,5.484,'抬头看木屋架','屋架上的斜撑越过球场，中央没有挡住视线的柱子。',[1.76,1.965,4.489],[-.617,7.309,-3.579],72);
}
export function collegeMess(h){
 const b=h.box;
 shell(h,11.92,9.123,4.481,0xe1ccaa);h.title='复旦学生饭厅';
 for(const s of sides){
  for(let i=-2;i<=2;i++)casement(h,s*11.741,2.452,i*3.45,2.558,2.356,h.night,-s);
  for(const u of [3.281,8.136])for(let j=0;j<3;j++)tables(h,u*s,j*3.27-1.176,j,true);
  for(const z of [-7.786,-5.377])b(8.866*s,2.046,z,.321,4.233,.312,wood);
 }
 desk(h,0,-5.973,15.864,1.528,1.087,wood);
 b(0,.499,-5.329,15.737,.964,.202,green);
 for(let j=-2;j<=2;j++){
  const x=j*2.876;
  plaque(h,x,2.724,-5.654,1.462,['票 飯','飯 白','菜 青','腐 豆','湯'][j+2],red);
  if(j===-2){
   for(let k=0;k<8;k++)b(x,1.097+k*.014,-5.481,.367,.013,.264,k%2?pale:ivory);
  }else{
   h.cyl(x,1.279,-5.691,.364,.385,grey,'metal',20,.614);
   h.cyl(x,1.488,-5.691,.544,.017,[ivory,0x468838,0xffdc96,0xaf7334][j+1],'paint',20);
   for(let i=0;i<4;i++)h.cyl(x+.826,1.157+.071*i,-5.537,.078,.097,paper,'paint',12,.132);
  }
  if(j%2===0)h.actor(j+6,x,-7.134,0,'clerk');
 }
 for(const [i,x,z]of [[0,3.28,2.768],[2,-3.28,-.5],[6,-7.55,5.994],[13,8.147,-.498]])h.actor(i,x,z,pi,'audience');
 close(h,'slip','饭票',-5.383,-4.251,'取饭票','此处演示合桌用饭。票样和当日菜目为推绘。',[-4.671,1.581,-4.268],[-5.673,1.249,-5.881],54,{
  use({book,inspect,receipt}){book.coupon=true;inspect();receipt('學 生 飯 廳','午飯壹客','到打饭窗口使用　·　情景票样');}
 });
 close(h,'rice','打饭窗口',.446,-4.133,'凭票取餐','这是午饭窗口，可先到左侧取饭票。',[.344,1.838,-4.215],[.157,1.287,-5.938],64,{
  use({book,inspect,receipt,message,walkTo}){
   if(!book.coupon){message('请先取饭票');walkTo('slip');return;}
   book.coupon=false;book.lunch=true;inspect();receipt('學 生 飯 廳','米饭、青菜、豆腐和汤','饭票已收　·　请到长桌入座');
  }
 });
 close(h,'dine','长桌',1.064,2.367,'到长桌边','餐具与长桌按当时集体用餐的场景推绘。',[2.32,1.333,2.984],[3.595,.783,1.937],62,{
  use({book,inspect,receipt}){inspect();if(book.lunch){book.lunch=false;receipt('午 飯','合桌用餐','用毕送回碗筷');}}
 });
}

// Winter 1936, before the villa was renamed Nanxuan. Its proportions and
// the furniture are a period interpretation. The pre-war house is gone.
// https://www.fudan.edu.cn/2019/0424/c426a95996/page.htm
function weiqi(h,x,z){
 const b=h.box;
 desk(h,x,z,1.581,.987,.726);
 b(x,.781,z,.677,.111,.704,0xd39c56,'wood');
 for(let i=-9;i<=9;i++){
  b(x+i*.034,.838,z,.0027,.002,.631,black);
  b(x,.838,z+i*.035,.612,.002,.0027,black);
 }
 for(const i of [-6,0,6])for(const j of [-6,0,6])h.cyl(x+i*.034,.839,z+j*.035,.005,.003,black);
 for(const [i,j,c]of [[6,-6,0],[-6,6,1],[5,6,0],[-6,-6,1],[-4,4,0],[-6,3,1],[3,6,0],[-3,6,1],[-2,6,0],[-3,5,1],[3,-5,0],[-5,-4,1],[6,0,0]]){
  h.ball(x+i*.034,.849,z+j*.035,.016,.011,.017,c?ivory:black,'paint',10);
 }
 for(const d of sides){
  const v=x+d*.546,t=z+d*.17;
  h.cyl(v,.756,t,.079,.061,walnut,'wood',16,.108);
  for(let j=0;j<17;j++)h.ball(v+.019*Math.sqrt(j)*Math.cos(j*2.4),.795,t+.019*Math.sqrt(j)*Math.sin(j*2.4),.016,.011,.017,d>0?ivory:black);
  seat(h,x,z+d*.836,d);h.solid(x,z+d*.836,.461,.454);
 }
}
export function yenHouse(h){
 const b=h.box,up=h.level===2;
 h.title='登辉园 · '+(up?'二楼临水书房':'燕园小客厅');
 shell(h,7.93,5.482,3.603,0xe3d5b7,true);
 outlook(h,up?3.737:0);
 windows(h,-5.42,15.86,3.603,5,ivory);
 for(const d of sides){
  for(const z of [-2.54,.16,2.86])casement(h,d*7.637,2.122,z,2.081,1.802,h.night,-d);
  for(const z of [-4.45,4.46])pot(h,d*6.795,0,z,.427);
  for(const x of [-6.391,-3.214,0,3.214,6.391])for(let j=0;j<5;j++)
   b(x+d*(1.417-.088*j),2.222,-5.012+.055*(j%2),.159,2.528,.123,j%2?0x58766a:0x3f6259,'velvet');
 }
 if(up){
  for(const x of [-4.428,3.823]){
   desks(h,x,-2.795);
   desk(h,x,1.66,3.23,.744,.827);
   for(let i=-1;i<=1;i++)books(h,x+i*.744,.83,1.642,7);
  }
  h.actor(13,-3.085,-1.301,-2.2,'idle');
  close(h,'bend','临水窗',0,-4.108,'看小桥和柳岸','从楼上看园里的水湾，远岸是翔殷西路方向。岸线和树木按景观记载推绘。',[-3.516,1.809,-5.497],[-32.27,-2.794,-29.65],66);
  close(h,'study','书桌',2.385,-1.715,'看窗前的书桌','书房是根据同时期住宅推想的场景。战后的新闻馆设在这栋小楼里。',[3.037,1.442,-2.164],[3.765,.858,-2.716],48);
  landing(h,'down','小客厅',-2.686,3.618,'回到小客厅',1,-2.03,2.934,[0,1.44,4]);
  return;
 }
 plaque(h,0,2.834,-4.943,2.383,'園 輝 登');
 weiqi(h,3.478,-1.174);
 desk(h,-3.136,-1.076,2.273,.879,.642);
 teapot(h,-3.141,.642,-1.041);pot(h,-3.924,.642,-1.192,.106);
 for(const d of sides){
  const z=-1.045+1.265*d;
  h.solid(-3.138,z,2.454,.841);
  b(-3.138,.305,z,2.45,.499,.829,walnut);
  for(let j=-1;j<=1;j++)b(-3.138+j*.761,.537,z,.743,.144,.752,green,'velvet');
  b(-3.138,.768,z+d*.382,2.426,.636,.187,green,'velvet');
  for(const k of sides)b(-3.138+k*1.182,.576,z,.169,.407,.803,wood,'wood');
 }
 h.actor(6,4.767,-1.726,-1.08,'idle');
 close(h,'tea','茶几',-1.346,-1.077,'看茶盏与窗外的河岸','校方在1935年购入园林。到1936年冬，小别墅才有了登辉园这个名字。',[-2.104,1.186,-.422],[-3.343,.839,-1.164],53);
 close(h,'stones','棋盘',2.185,-1.168,'看案上棋局','棋局为游戏布置，桌上有两只分别放黑白子的木罐。',[3.178,1.828,-.476],[3.52,.808,-1.237],49);
 close(h,'plaque','匾额',0,-2.545,'读园名','燕园的名字取自刘禹锡诗中的王、谢两姓，原园主恰好也姓王和谢。匾额形制为推绘。',[.548,1.798,-2.03],[0,2.463,-5.124],47);
 landing(h,'up','二楼书房',-2.686,3.618,'上楼看河湾',2,-2.03,2.934,[0,1.44,4]);
}

// https://www.fudan.edu.cn/2019/0424/c426a95991/page.htm
// Floor uses follow the university's record. No room plan survives here.
export function peilin(h){
 const b=h.box,k=h.level||1;
 h.title='佩琳院 · '+['一楼候诊处','二楼病房','三楼医护宿舍'][k-1];
 shell(h,10.742,6.232,3.694,k===1?0xd5e3d5:k===2?0xdce3df:0xe6d9be);
 for(const s of sides){
  for(let i=-1;i<=1;i++)casement(h,10.451*s,2.071,i*3.369,2.265,1.853,h.night,-s);
  for(const z of [-5.112,5.121])pot(h,9.428*s,0,z,.352);
 }
 clock(h,0,2.897,-5.842,.443);
 if(k===1){
  for(const s of sides){
   const u=s*6.75;
   b(u,1.831,-2.635,6.743,3.712,.186,pale);
   h.solid(u,-2.635,6.743,.188);
   for(const t of sides){
    b(u+2.113*t,1.246,-2.512,1.547,2.492,.126,green,'wood');
    b(u+2.113*t,1.736,-2.437,1.263,1.13,.048,0xa9bbb9);
    b(u+2.113*t+.534,1.014,-2.327,.167,.042,.126,brass,'metal');
   }
   plaque(h,u,2.317,-2.443,1.819,'室 診');
   desk(h,u,-4.614,2.25,1,.874);seat(h,u,-5.391,-1);
   for(const z of [1.112,3.694]){
    desk(h,u,z,4.923,.483,.464);
    b(u,.777,z+.249,4.96,.376,.065,wood,'wood');
   }
  }
  desk(h,0,-2.331,4.198,1.026,1.046);
  b(0,.514,-1.833,4.178,1.01,.081,green);
  plaque(h,0,.577,-1.764,1.767,'處 號 掛',navy);
  for(let i=-6;i<=6;i++)for(let j=0;j<5;j++){
   b(i*.331,.777+.31*j,-5.702,.317,.282,.682,wood);
   b(i*.331,.777+.31*j,-5.34,.163,.072,.048,ivory);
  }
  counterLamp(h,-1.616,1.046,-2.187);
  openBook(h,-.196,1.046,-2.123);
  for(let i=0;i<7;i++)b(1.273,.019*i+1.057,-2.12,.227,.017,.167,i%2?paper:pale);
  h.actor(8,.44,-3.326,.004,'idle');
  h.actor(11,-6.752,-.514,.231,'idle');
  close(h,'cards','挂号台',0,-.794,'看号签和登记簿','佩琳院落成于1931年。底层分设诊室，桌上的号签和登记簿为情景布置。',[.828,1.643,-1.209],[.24,1.06,-2.271],55);
  close(h,'chairs','候诊长椅',4.383,-.562,'看候诊处','校医院位于仙舟馆西侧，院名纪念汤佩琳女士。室内分隔按同时期校舍推绘。',[3.441,1.728,3.746],[7.776,1.686,-2.64],61);
  close(h,'drawers','号柜',-2.813,-3.958,'看值房木柜','校医院与西侧教学楼沿用相近的大屋顶。柜格与钟表样式为推绘。',[-2.231,1.73,-3.464],[.318,1.804,-5.562],57);
 }else{
  for(const s of sides){
   for(let j=0;j<3;j++){
    const x=s*(3.113+j*2.668);
    cot(h,x,-3.753,j);
    desk(h,x-.937*s,-4.368,.672,.558,.745,k===2?0xafb7ad:wood);
    h.cyl(x-.937*s,.828,-4.368,.072,.161,paper);
    b(x,1.786,-5.941,.476,.29,.146,green);
    h.sign(x,1.79,-5.861,.354,.222,'〇'+['一','二','三','四','五','六'][j+(s>0?3:0)],paper,green);
    if(k===2){
     const u=x+.866*s;
     h.rod([u,2.692,-5.671],[u,2.692,-2.525],.024,iron);
     for(let i=0;i<8;i++)b(u+.039*(i%2),1.547,-5.481+.112*i,.076,2.198,.152,i%2?0xc5d3c4:0xcadfda,'velvet');
    }
   }
   if(k===3)desks(h,s*6.056,1.84);
   else{
    desk(h,s*6.215,2.62,3.733,1.137,.807);
    pot(h,s*6.081,.807,2.632,.161);
    for(const j of sides)seat(h,s*6.215+j*1.125,3.561);
   }
  }
  h.actor(k===2?3:9,-4.815,-1.161,-1.773,'idle');
  close(h,'beds','床铺',3.21,-1.491,'看窗边床铺',k===2?'校史记载二楼为病房，床位总数尚无确证。':'顶层安排医护人员住宿。铁床、木桌和床上用品参照当时宿舍布置。',[2.145,1.52,-1.304],[4.352,1.18,-4.071],56);
  close(h,'day','窗边',4.03,1.886,k===2?'看临窗长桌':'看值班书桌','窗户向两侧打开。房间进深、家具样式及数量均为推绘。',[3.653,1.614,3.586],[6.171,1.052,1.712],53);
  landing(h,'down',k===3?'二楼病房':'候诊处',2.214,4.419,'下楼',k-1,2.41,3.619,[1.83,1.492,4.901]);
 }
 if(k<3)landing(h,'up',k===1?'二楼病房':'医护宿舍',-2.214,4.419,'上楼',k+1,-2.41,3.619,[-1.83,1.492,4.901]);
}
