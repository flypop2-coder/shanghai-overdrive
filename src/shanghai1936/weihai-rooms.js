import {point} from './foochow-plan.js';
import {shell,plaque,close,landing} from './east-rooms.js';
import {sides,brass,black,ivory,walnut,desk,clock,counterLamp,teapot,casement,pot,moving,stop} from './fittings.js';
import {books,abacus} from './weihai-house.js';
export {gardenWu,zhangHall,qiuHouse,chingVilla} from './weihai-house.js';

const pi=Math.PI,red=0x812628,green=0x244b3b,blue=0x15355b,white=0xf4ebd9,amber=0xc69658,stone=0xc1b299;
export function yatesBank(h){
 const b=h.box;
 const bank=h.venue?.siteCenter;
 const outlook=h.level===2&&bank?.outsideShell;
 shell(h,8.883,10.027,5.183,stone,!!outlook);
 if(outlook){
  // The bay faces west over Yates Road. Keep the actual street in
  // view through the openings, including vehicles and the opposite buildings.
  h.outside=true;
  h.outlook={...point(bank,-6.84,0),y:4.242,angle:bank.angle+pi/2,omit:[outlook]};
  for(const s of sides)b(s*8.43,2.59,-4.941,1.039,5.188,1.193,ivory);
 }
 h.title='同孚大楼 · '+(h.level===2?'二楼公寓':'中国银行营业厅');
 // A bowed row of windows follows the half-moon plan.
 for(let j=-7;j<=7;j++){
  const a=j*.162,x=Math.sin(a)*8.651,z=-1.561-Math.cos(a)*8.067;
  if(outlook){
   b(x,.49,z,1.518,.986,.178,white,'paint',-a);
   b(x,4.738,z,1.518,.918,.178,white,'paint',-a);
   b(x,2.506,z,.111,.028,.259,brass,'metal',-a);
   b(x,1.002,z,1.477,.089,.396,walnut,'wood',-a);
   for(const s of sides)b(x+s*.641*Math.cos(a),2.639,z+s*.641*Math.sin(a),.217,3.381,.257,ivory,'paint',-a);
   b(x,2.638,z,.034,3.388,.121,walnut,'wood',-a);
  }else{
   b(x,2.526,z,1.431,5.098,.169,white,'paint',-a);
   b(x-.126*Math.sin(a),2.669,z+.126*Math.cos(a),1.189,3.371,.082,h.night?blue:0xb3d1db,'glow',-a);
  }
  const inset=outlook?.046:.18;
  for(const y of [1.352,2.548,3.736])b(x-inset*Math.sin(a),y,z+inset*Math.cos(a),1.223,.056,.068,walnut,'wood',-a);
 }
 h.access=(x,z,r)=>z>=-1.514||Math.hypot(x/8.53,(z+1.514)/8.01)<1-r/7.992;
 if(h.level===2){
  desk(h,-3.344,-1.687,3.312,1.44,.793);
  books(h,-4.273,.801,-1.786,9);counterLamp(h,-2.563,.796,-1.863);
  b(2.687,.312,1.534,2.621,.624,1.083,green,'velvet');
  b(2.687,.768,2.062,2.742,.972,.293,walnut,'wood');h.solid(2.671,1.562,2.792,1.35);
  desk(h,2.61,-.458,2.54,1.141,.691);teapot(h,2.68,.704,-.475);
  for(const s of sides)pot(h,s*4.656,0,-4.969,.462);
  for(const x of [-4,4]){b(x,2.264,4.88,6.513,4.529,.167,ivory);h.solid(x,4.874,6.537,.187);}
  close(h,'bow','弧窗',0,-4.887,'看公寓弧窗','从楼上望向同孚路，横向窗带沿半月形的街角转弯。',[.188,1.496,-1.629],[0,2.139,-8.727],77);
  landing(h,'lobby','营业厅',0,7.19,'乘电梯下楼',1,5.131,4.718,[0,1,9.418]);
  return;
 }
 plaque(h,0,4.124,-3.771,5.026,'行 銀 國 中',blue);
 clock(h,0,3.213,-3.772,.337);
 desk(h,0,-2.898,14.763,1.771,1.18,walnut);
 b(0,.579,-2.027,14.594,1.141,.094,amber);
 for(let j=-2;j<=2;j++){
  const x=j*2.805;
  b(x,.567,-1.962,2.484,.908,.063,walnut,'wood');
  plaque(h,x,.569,-1.898,1.593,['款 匯','款 存','務 業','兌 找','出 納'][j+2],green);
  for(let i=-8;i<=8;i++)if(Math.abs(i)>2)b(x+.156*i,1.983,-2.726,.031,1.664,.051,brass,'metal');
  b(x,2.767,-2.732,2.898,.186,.255,walnut,'wood');
  b(x,1.963,-2.733,.886,.086,.206,brass);
  if(j===1)abacus(h,x,1.189,-2.364,'sum');
  else books(h,x+.386,1.212,-2.283,2);
  if(j!==0)counterLamp(h,x-.911,1.187,-2.632);
  if(j%2===0)h.actor(j+4,x,-4.43,0,'clerk');
 }
 for(const s of sides){
  for(const z of [.535,6.483]){
   h.cyl(s*6.814,2.573,z,.334,5.149,white,'marble',20);
   h.solid(s*6.814,z,.71,.71);
  }
  desk(h,s*3.149,3.013,2.741,1.331,.899);
  counterLamp(h,s*3.162,.905,3.388);
  for(let j=0;j<3;j++)b(s*3.137+j*.409,.916,2.771,.296,.028,.46,ivory);
 }
 close(h,'deposit','存款',-2.808,-1.021,'领取存款回单','互动回单为游戏重绘。',[-2.446,1.543,-.631],[-2.811,1.339,-2.756],59,{
  use({inspect,receipt,book}){book.yates=true;inspect();receipt('中 國 銀 行　·　西 區','存款回单　壹份','同孚大楼　民国二十五年　·　游戏纪念');}
 });
 close(h,'sum','算盘',2.807,-1.135,'看柜员拨珠','柜台木栅、铜灯和算盘按三十年代银行陈设推绘。',[2.792,1.849,-1.646],[2.81,1.209,-2.378],55);
 close(h,'form','填单台',-3.22,4.521,'看填单台','营业厅与楼上的公寓分别使用，参观动线为游戏设计。',[-2.129,1.426,4.372],[-3.191,1.053,2.913],60);
 landing(h,'flat','楼上公寓',5.478,5.121,'乘电梯上楼',2,0,6.672,[7.718,1.689,6.672]);
}
function gramophone(h,x,y,z){
 const b=h.box;
 b(x,y+.147,z,.847,.296,.798,walnut,'wood');
 h.cyl(x,y+.318,z,.314,.055,black,'paint',28);
 moving(h,x,y+.362,z,k=>{
  k.cyl(0,0,0,.091,.012,red);k.box(.172,.008,0,.213,.007,.026,stone);
 },(o,t,dt,s)=>{if(s.activity==='record')o.rotation.y-=dt*2*pi*78/60;});
 h.rod([x+.286,y+.331,z-.312],[x+.286,y+.75,z-.331],.044,brass,'metal');
 for(let j=0;j<8;j++){
  const a=[x+.286,y+.75,z-.33];
  const p=i=>[a[0]-i*.057,a[1]+i*.05,a[2]+i*.043];
  const r=i=>.056+.293*(i/8)**2;
  h.rod(p(j),p(j+1),r(j),brass,'metal',14,r(j+1));
 }
 h.rod([x+.284,y+.451,z-.281],[x+.087,y+.362,z+.113],.013,brass,'metal');
}
export function pingAn(h){
 shell(h,10.244,12.466,5.512,0xe6d7bb);
 const b=h.box;h.title='平安大楼 · 安凯第商场';
 plaque(h,0,3.293,-12.129,6.592,'A R C A D I A',green);
 clock(h,0,2.336,-12.127,.422);
 for(const s of sides){
  for(let i=-1;i<=1;i++){
   const z=i*7.53,X=s*6.067;
   desk(h,X,z,3.163,4.347,.88);
   b(X,.448,z,3.111,.836,4.233,walnut,'wood');
   for(const k of sides){
    b(X,1.269,z+k*2.166,3.18,.805,.083,amber);
    h.cyl(s*3.61,2.609,z+k*3.388,.199,5.217,stone,'marble',12);
    h.solid(s*3.61,z+k*3.388,.428,.428);
   }
   casement(h,s*9.884,2.624,z,5.926,3.147,h.night,-s);
   plaque(h,s*4.386,2.527,z,3.356,(s<0?['唱 片','呢 絨','文 具']:['童 玩','時 計','帽 飾'])[i+1],s<0?green:red,-s*pi/2);
   for(let j=-2;j<=2;j++)for(let k=0;k<2;k++){
    const x=s*(5.096+k*.784),v=z+j*.656;
    if(s<0&&i<0){if(j===0&&!k)gramophone(h,x,.884,v);else if(j%2===0)h.cyl(x,.93,v,.252,.081,black);}
    else if(s<0&&i>0)books(h,x,.89,v,2+k*3);
    else if(s>0&&i>0){
     h.cyl(x,.929,v,.296,.058,j%2?black:amber);h.cyl(x,1.045,v,.165,.231,j%2?walnut:stone,'paint',14,.154);
     h.cyl(x,.996,v,.168,.047,red);
    }else if(!i&&s>0){
     b(x,1.196,v,.446,.616,.239,walnut,'wood');clock(h,x,1.236,v+.142,.171);
    }else for(let a=0;a<4;a++)b(x,.942+.077*a,v,.584,.075,.457,[green,blue,ivory,red][(a+j+4+k)%4]);
   }
   h.actor(i+3+(s>0?5:0),s*8.233,z,-s*pi/2,'clerk');
  }
 }
 for(const [key,title,x,z,focus,text] of [
  ['record','唱片',-3.392,-7.53,1.41,'唱机以每分钟七十八转播放游戏配乐。'],
  ['cloth','呢绒',-3.376,0,1.042,'商场的柜台分类、布匹和陈设按当年同类商店推绘。'],
  ['clock','时计',3.445,0,1.17,'在柜台边看木壳座钟。'],
  ['hats','帽饰',3.478,7.533,1.061,'这层铺面的一部分到一九三九年才改为电影院。']
 ])close(h,key,title,x,z,key==='record'?'听唱机':'看'+title+'柜',text,[x,1.628,z+.91],[Math.sign(x)*5.313,focus,z],51);
}

// Build each leg once so a late frame can skip several cushion and
// ball contacts without either ball tunnelling through the other.
const drag=9.81*.022;
function practiceShot(){
 const legs=[],x=[-1.233,-.209];
 let t=0,i=0,speed=2.28,dir=1;
 while(speed>0){
  const ball=i===0?dir>0:dir<0;
  const target=ball?x[1-i]-.064*dir:dir*1.334;
  const d=Math.abs(target-x[i]),out=Math.sqrt(Math.max(0,speed*speed-2*drag*d));
  const duration=out?2*d/(speed+out):speed/drag;
  legs.push({x:x.slice(),i,dir,speed,t,end:t+duration});
  if(!out)break;
  x[i]=target;
  t+=duration;
  if(ball)i=1-i;
  else dir=-dir;
  speed=out*(ball?.962:.71);
 }
 return legs;
}
const shot=practiceShot();
export function billiards(t){
 const leg=shot.find(a=>t<=a.end)||shot[shot.length-1];
 const x=leg.x.slice(),dt=Math.max(0,Math.min(leg.end,t)-leg.t);
 x[leg.i]+=leg.dir*dt*(leg.speed-.5*drag*dt);
 return x;
}
function billiardRoom(h){
 const b=h.box;
 shell(h,8.762,8.662,4.712,0xd8cca5);h.title='斜桥总会 · 弹子房';
 for(const s of sides){
  for(let j=-1;j<=1;j++)casement(h,8.404*s,2.312,j*5.621,3.661,2.363,h.night,-s);
  for(let k=0;k<7;k++)h.rod([s*(3.52+.143*k),.206,-7.752],[s*(3.459+.143*k),1.683,-8.213],.023,amber,'wood',8,.009);
  b(s*3.913,.17,-7.846,1.217,.241,.418,walnut);
 }
 for(const z of [-4.191,2.012]){
  desk(h,0,z,3.151,1.829,.837);
  b(0,.839,z,2.936,.074,1.628,0x215b37,'velvet');
  for(const s of sides){
   b(1.452*s,.861,z,.172,.123,1.724,walnut,'wood');
   b(0,.861,z+.823*s,3.081,.125,.139,walnut,'wood');
   for(let j=-1;j<=1;j++)h.cyl(j*1.366,.928,z+.755*s,.059,.016,black);
   h.rod([s*.884,4.692,z],[s*.884,2.444,z],.017,black);
   h.cyl(.884*s,2.327,z,.449,.331,green,'metal',22,.124);
   h.cyl(.884*s,2.156,z,.406,.034,ivory,'glow');
   h.ball(.47*s,.91,z+.376*s,.033,.033,.033,s>0?blue:amber);
  }
  if(z>0)for(let i=0;i<2;i++){
   moving(h,0,.908,z,a=>a.ball(0,0,0,.032,.032,.032,i?red:white,'paint',16),(o,t,dt,state)=>{
    o.position.x=billiards(state.activity==='shot'?Math.max(0,state.elapsed-.482):0)[i];
   });
  }
 }
 moving(h,-1.387,.904,2.015,a=>a.rod([-1.35,.144,0],[0,0,0],.026,amber,'wood',10,.009),(o,t,dt,s)=>{
  const r=s.activity==='shot'?s.elapsed:0;
  o.position.x=-1.387+.122*Math.exp(-((r-.482)**2)*178);
  o.position.y=.904+.167*Math.min(1,Math.max(0,(r-.568)*3.5));
 });
 plaque(h,0,2.915,-8.364,3.572,'B I L L I A R D S',green);
 clock(h,0,1.936,-8.307,.392);
 close(h,'shot','试打一杆',0,4.028,'看直线练习球','白球把红球送向台边，红球反弹回来，白球再次沿台面滚动，两球逐渐停稳。',[-.33,2.597,4.092],[0,.876,2.036],59);
 close(h,'rack','球杆架',-3.914,-6.637,'看球杆架','弹子房和会客厅参考总会早年的室内照片推绘。',[-4.929,1.389,-6.087],[-3.917,1.166,-7.954],51);
 landing(h,'return','会客厅',0,6.122,'回到会客厅',1,-6.063,7.522,[0,1.649,8.213]);
}
export function country(h){
 if(h.level===2)return billiardRoom(h);
 const b=h.box;
 shell(h,13.832,13.74,6.96,0xe4d3ab);h.title='斜桥总会 · 会客厅与舞厅';h.score='bourgogne';
 for(const s of sides){
  for(let j=-2;j<=2;j++){
   const z=j*5.141;
   casement(h,13.473*s,3.171,z,3.857,3.844,h.night,-s);
   h.cyl(11.723*s,3.436,z+2.172,.236,6.864,white,'marble');
   h.solid(11.723*s,z+2.172,.576,.579);
  }
  for(let j=-1;j<=1;j++){
   const x=s*8.54,z=j*6.145;
   desk(h,x,z,2.071,1.561,.677);
   teapot(h,x,.686,z);
   for(const k of sides){
    b(x,.293,z+k*1.656,2.814,.598,.975,green,'velvet');
    b(x,.719,z+k*2.072,2.859,.88,.197,walnut,'wood');
    h.solid(x,z+k*1.721,2.832,1.101);
   }
  }
  for(let j=0;j<3;j++)casement(h,s*(3.073+3.633*j),3.312,-13.417,2.339,3.107,h.night);
  pot(h,s*9.555,0,10.83,.629);
 }
 for(let i=0;i<4;i++)h.cyl(0,.014+i*.014,0,5.609-i*.169,.022,i%2?walnut:brass,'wood',48);
 for(const y of [4.832,5.388]){
  h.cyl(0,y,0,1.741,.081,brass,'metal',28);
  for(let j=0;j<14;j++)h.ball(1.674*Math.sin(j*pi/7),y+.163,1.674*Math.cos(j*pi/7),.119,.156,.119,ivory,'glow');
 }
 h.cyl(0,5.896,0,.043,2.21,brass,'metal');
 b(0,.288,-10.823,10.548,.566,4.151,walnut,'wood');h.solid(0,-10.823,10.548,4.151);
 h.actor(1,1.401,-10.611,0,'sax',.566);
 h.actor(2,-1.536,-10.497,-pi/2,'piano',.566);
 b(-2.625,1.285,-10.523,.955,1.503,2.331,black,'wood');
 for(let j=-23;j<=23;j++){
  b(-1.997,1.392,-10.528+j*.044,.332,.057,.041,white);
  if(j%3)b(-2.044,1.449,-10.509+j*.044,.201,.056,.024,black);
 }
 plaque(h,0,3.883,-12.993,5.829,'C O U N T R Y   C L U B',green);
 close(h,'lounge','会客厅',-6.383,.237,'看会客区','斜桥总会成立于一八七九年。茶几和沙发区参考一九〇六年影像，沿用至一九三六年的细节仍待考证。',[-5.939,1.526,.653],[-8.419,1.113,.218],67);
 stop(h,'dance','舞池',0,0,'随舞曲起舞','总会舞池与小乐队。',[0,1,0]);
 close(h,'record','舞台',0,-6.686,'听一曲舞厅音乐','游戏乐队演奏的钢琴与萨克斯曲。',[2.818,1.891,-6.006],[0,1.82,-10.766],61);
 landing(h,'billiard','弹子房',-6.063,7.522,'到弹子房',2,0,7.021,[-11.312,1.712,8.148]);
}
