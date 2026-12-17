// The two branches reopened as 上海新世界 in April 1936. Contemporary
// descriptions establish a pedestrian subway. The aquarium arrangement
// interprets earlier accounts, not a measured survey of its 1936 interior.
import {moving} from './fittings.js';

const tile=0xe0cba6,red=0x85271f,teal=0x135751,wood=0x573329,brass=0xc79850,ivory=0xfff1d1;
const sides=[-1,1],pi=Math.PI,rise=3.42,run=6.48,start=10.6,count=20;
export function passageLevel(x,z){return Math.max(0,Math.min(1,(Math.abs(z)-start)/run))*rise;}

function fish(h,x,y,z,n){
 const hue=[0xe8621a,0xffb732,0xfde9ba,0xb33312][n%4];
 const s=.81+.29*Math.sin(n*3.665);
 moving(h,x,y,z,g=>{
  g.ball(0,0,0,.07*s,.083*s,.168*s,hue,'paint',10);
  g.ball(0,-.028*s,.048*s,.066*s,.056*s,.091*s,0xffc764);
  for(const k of sides){
   g.ball(.044*s*k,.022*s,.106*s,.021*s,.021*s,.021*s,0x192120,'paint',6);
   g.rod([0,0,-.112*s],[k*.041*s,k*.081*s,-.223*s],s*.016,k>0?hue:0xff9751,'paint',6,.045*s);
   g.rod([k*.046*s,0,0],[k*.088*s,-.047*s,-.074*s],.022*s,hue);
  }
 },(o,t)=>{
  const a=t*(.623+.081*(n%3))+n*5.563;
  o.position.set(x+.137*Math.cos(a),y+.089*Math.sin(t*.96+n),z+.621*Math.sin(a));
  o.rotation.y=Math.atan2(-.137*Math.sin(a),.621*Math.cos(a))+.083*Math.sin(t*8+n);
  o.rotation.x=.136*Math.cos(t*.96+n);
 });
}
function basin(h,s,z,j){
 const x=s*2.741;
 h.box(x,.403,z,.847,.806,3.279,teal,'marble');h.solid(x,z,.87,3.312);
 h.box(x+s*.424,1.425,z,.066,1.21,3.223,0x1e5254);
 h.box(x,1.381,z,.802,1.086,3.2,0x8ccfbe,'glass');
 for(const y of [.802,1.96]){
  h.box(x,y,z,.929,.092,3.317,brass,'metal');
  h.box(x,y+.059,z,.864,.04,3.211,y>1?ivory:0xb09a71,y>1?'glow':'paint');
 }
 for(const k of sides){
  h.box(x-s*.411,1.381,z+k*1.618,.046,1.096,.076,brass);
  for(let i=0;i<6;i++){
   const u=x+s*.186,v=z+k*(1.321-i*.111);
   h.rod([u,.826,v],[u-.176*s,1.07+.177*Math.sin(i+k),v+k*.113],.035,0x488042,'paint',6,.011);
  }
 }
 for(let i=0;i<24;i++)h.ball(x+.212*Math.cos(i*4),.861,z-1.492+i*.132,.091,.055,.081,i%2?0x846d58:tile,'paint',6);
 for(let i=0;i<5;i++)fish(h,x,1.113+i*.149,z+(i%3-1)*.561,i+5*j+(s>0?1:0));
}
function gallery(h){
 const b=h.box;
 b(0,-.07,0,7,.14,start*2,tile,'marble');
 b(0,3.149,0,7,.194,2*start,ivory);
 for(const side of sides){
  b(side*3.245,1.55,0,.182,3.1,start*2,0x9e8b66);
  for(const x of [1.471,1.616])b(side*x,.005,0,.06,.01,start*2,teal);
  for(let j=-2;j<=2;j++)basin(h,side,j*3.814,j+2);
  for(let j=0;j<=5;j++){
   const z=(j-2.5)*3.817;
   b(side*2.565,1.54,z,.51,3.08,.328,teal,'marble');
   for(const y of [.229,2.548])b(side*2.567,y,z,.613,.139,.44,brass,'metal');
   h.rod([side*2.317,2.561,z],[side*1.731,3.047,z],.069,teal,'paint');
  }
 }
 for(let j=-3;j<=3;j++){
  h.cyl(0,2.912,j*3.168,.296,.21,brass);
  h.ball(0,2.777,j*3.168,.241,.134,.241,ivory,'glow');
  b(0,3.03,j*3.168,6.36,.127,.211,wood);
  b(0,.012,j*3.168,.239,.022,.239,teal,'marble',pi/4);
 }
 for(const z of [-6,3])h.lamp(0,2.431,z,0xffe9cb,7,6);
}
function lobby(h,s){
 const b=h.box,a=s<0?0:pi,y=rise,z=s*20.738;
 b(0,y-.156,z,12.963,.31,7.36,tile,'marble');
 b(0,7.36,z,13,.21,7.36,ivory);
 b(0,5.326,s*24.325,13,4.21,.21,tile);
 for(let i=-3;i<=3;i++){
  b(i*1.621,4.924,s*24.174,1.587,3.004,.161,wood,'wood');
  b(i*1.621,5.146,s*24.062,1.391,2.276,.144,teal);
  b(i*1.621,5.616,s*23.966,1.395,.063,.082,brass);
  b(i*1.621,4.586,s*23.944,.053,.499,.063,brass);
 }
 const title=s<0?'界 世 新 海 上':'店 飯 界 世 新';
 for(const k of sides){
  b(k*6.47,5.302,z,.19,4.052,7.361,ivory);
  b(k*4.394,5.302,s*17.11,4.169,4.055,.282,tile);
  for(const side of sides){
   b(k*4.32,5.04,z+1.581*side,1.173,3.227,.132,wood,'wood');
   b(k*4.32,5.1,z+1.44*side,1.061,2.514,.128,teal,'marble');
  }
  b(k*4.322,3.919,z,1.253,.989,3.167,wood,'wood');
  b(k*4.322,4.446,z,1.431,.097,3.227,brass);
  b(k*4.322,6.342,z,1.453,.482,3.441,teal);
  h.sign(k*3.58,6.342,z,2.855,.431,k===s?'處 票 售':'處 事 問',ivory,null,-k*pi/2);
  h.solid(k*4.322,z,1.507,3.797);h.actor(k===1?6:4,5.29*k,z,-k*pi/2,'clerk',rise);
  for(const t of [-1,1])h.ball(k*3.58,5.642,z+t*1.262,.139,.221,.149,0xffe9ad,'glow');
 }
 b(0,6.781,s*23.901,6.19,.788,.187,red);
 h.sign(0,6.787,s*23.791,5.822,.696,title,ivory,null,a);
 b(0,6.637,s*17.138,4.69,.712,.181,teal);
 h.sign(0,6.624,s*17.241,4.28,.593,s<0?'樓 南 往　道 隧':'樓 北 往　道 隧',ivory,null,pi-a);
 for(const k of sides){
  const startZ=s*start,endZ=s*(start+run);
  const p=(z,y)=>[k*2.247,y,z];
  b(k*2.47,3.71,s*(start+run*.5),.24,7.42,run,tile);
  for(const Y of [.183,1.01])h.rod(p(startZ,Y),p(endZ,rise+Y),Y<1?.072:.056,Y<1?teal:brass,'metal');
  for(let i=0;i<=count;i+=2)h.cyl(k*2.247,rise*i/count+.53,s*(start+run*i/count),.021,.981,brass);
 }
 for(let i=0;i<count;i++){
  const t=(i+.5)/count,Y=t*rise;
  b(0,Y-.15,s*(start+t*run),4.79,.3,run/count+.001,i%2?ivory:tile,'marble');
  b(0,Y+.005,s*(start+i*run/count+.041),4.71,.012,.066,brass);
 }
 // Split the sloping soffit into broad transverse beams.
 for(let i=0;i<10;i++)b(0,3.462+rise*i/10,s*(start+(i+.5)*run/10),4.99,.511,run/10+.024,ivory);
 const id=s<0?'northHall':'southHall';
 h.action(id,2.59*s,z,1.442,s<0?'领入场券':'查看戏单',s<0?'上海新世界　·　入场一角':'新世界南楼　·　皇后剧院');
 Object.assign(h.actions.at(-1),{short:s<0?'北楼售票':'南楼戏单',look:[4.41*s,4.839,z],
  use:({receipt})=>s<0?receipt('上 海 新 世 界','入 場 券　壹 角','民國二十五年四月　　重開紀念'):receipt('新 世 界 南 樓','皇 后 劇 院','話劇演出　　戲單推繪')});
}
export function newWorldHall(h,s){
 h.width=6.34;h.depth=24.024;h.entry=s*19.85;h.heading=s<0?0:pi;h.pitch=-.25;
 h.elevation=passageLevel;h.access=(x,z,r)=>Math.abs(z)>17.42+r||Math.abs(x)<2.196-r;
 h.hint=()=> '走地下通道到另一栋楼，按 F 从所在一侧回街上';
 gallery(h);lobby(h,1);lobby(h,-1);
 h.action('aquarium',0,.08,1.947,'看金鱼','两侧水族箱根据早年记载推绘');
 Object.assign(h.actions.at(-1),{short:'金鱼廊',look:[2.41,1.348,0],camera:[[1.416,1.451,.082],[2.743,1.39,0],56],note:'新世界地下通道　·　金鱼缸陈设为推绘'});
}
