import {pair,pi,wall,light,stone,wood,green,red,slate,cream,iron,black,brass,plate,panes,northHouse,northYard,luggage} from './rail-buildings.js';
import {clock,desk,stop} from './fittings.js';

// 鐵路雜誌 1936 vol. 2 no. 3, pp.141-142 of the scan. Three down trains,
// timetable effective 15 August. A dash denotes a through train.
// The station display and tickets are reconstructions, not facsimiles.
export const departures=[
 {no:31,leave:'07:10',west:'07:26',sicca:'—',lung:'07:43'},
 {no:11,leave:'08:35',west:'08:51',sicca:'—',lung:'09:06'},
 {no:61,leave:'09:05',west:'09:22',sicca:'09:31',lung:'09:46'}
];
const service=b=>departures[b.service??0];
function schedule(h){
 const x=-3.38,z=-10.74;
 h.box(x,2.27,z,6.36,3.55,.19,wood,'wood');
 h.box(x,2.26,z+.099,6.21,3.38,.027,green);
 plate(h,x,3.55,z+.153,5.83,.56,'滬杭甬鐵路行車時刻表',0,cream,null);
 for(let i=0;i<5;i++)h.box(x,1.03+i*.51,z+.125,5.93,.018,.015,brass);
 for(const k of [-2,-1,0,1,2]){
  const a=x+k*1.182;
  h.sign(a,2.813,z+.152,1.056,.337,['車次','上海北站','上海西站','徐家匯','新龍華站'][k+2],cream,null);
  for(const [j,d]of departures.entries()){
   h.sign(a,2.29-.51*j,z+.151,1.028,.302,String([d.no,d.leave,d.west,d.sicca,d.lung][k+2]),light,null);
  }
 }
 plate(h,x,.792,z+.156,5.71,.278,'民國二十五年八月十五日起實行',0,cream,null);
 h.solid(x,z,6.38,.47);
}
function desks(h){
 // The central island was both a reception and an information office.
 // Its electric standard clock was visible from either side of the hall.
 for(const s of pair){
  desk(h,0,-2.43+2*s,3.62,.55,1.14);
  desk(h,s*1.85,-2.43,.53,3.82,1.14);
  h.box(0,.55,-2.43+2.24*s,3.65,1.09,.062,wood,'wood');
  h.box(s*2.09,.55,-2.43,.069,1.11,3.86,wood,'wood');
  for(const j of [-1,0,1]){
   h.box(1.17*j,.52,-2.43+2.28*s,1.04,.767,.041,0x553222);
   h.box(1.17*j,.52,-2.43+2.3*s,.982,.701,.029,wood);
  }
  for(const t of pair){
   h.cyl(1.73*s,1.79,-2.43+t*2,.071,3.57,brass);
   h.ball(1.73*s,3.72,-2.43+t*2,.178,.178,.178,cream,'glow');
  }
 }
 h.box(0,3.36,-2.43,4.02,.376,4.44,wood);
 h.box(0,3.62,-2.43,4.25,.168,4.59,brass);
 h.box(0,2.95,-.253,3.11,.68,.114,brass);
 plate(h,0,2.95,-.178,2.97,.59,'問事處',0,cream,green);
 h.sign(0,3.391,-.2,3.33,.22,'INFORMATION',light,wood);
 h.box(0,4.24,-.665,1.69,1.29,.53,wood);
 clock(h,0,4.5,-.221,.922);
 for(let i=0;i<4;i++){
  h.box(-1.16,1.16+i*.043,-.43,.6,.047,.39,i%2?slate:light,'wood');
 }
 h.box(1.15,1.17,-.43,.611,.041,.396,light);
 h.rod([1.31,1.21,-.35],[1.447,1.662,-.456],.018,black);
 h.actor(7,.436,-1.35,0,'clerk');h.actor(4,-.6,-3.412,pi,'clerk');
 h.actor(10,-3.21,-1.09,pi*.616);h.actor(6,3.36,-3.17,-pi*.34);
}
function walls(h,night){
 // Ground floor traced from the entrance side of the 1933 plan.
 // Public access uses the central hall, the service windows, room 29
 // and the first platform. The traffic-division offices remain closed.
 h.box(0,-.124,0,60.5,.248,24.7,stone,'marble');
 h.box(0,6.62,0,60.5,.31,24.7,wall);
 h.box(0,3.14,-12.31,60.5,6.32,.26,wall);
 for(const s of pair){
  for(const [x,z,w,d] of [[8.95,-3.47,.41,17.44],[7.57,5.12,3.05,.333],[6.21,8.74,.36,7.29],[18,5.17,24.13,.34],[30.07,0,.326,24.7]]){
   h.box(s*x,3.16,z,w,6.39,d,wall);
   h.box(s*x,.68,z,w+.071,1.42,d+.071,wood,'wood');
   h.box(s*x,1.438,z,w+.166,.098,d+.173,brass);
  }
  h.box(s*4.65,.007,-.27,.161,.013,23.94,green);
  h.box(s*4.38,.009,-.27,.073,.015,23.94,whiteTile);
  for(let j=0;j<=3;j++){
   const z=-10.8+j*4.85;
   h.box(s*8.58,3.142,z,.512,6.37,.663,wall);
   for(const y of [.491,5.75])h.box(s*8.6,y,z,.722,.31,.811,stone);
   h.box(s*8.62,6.064,z,.927,.31,1.014,wood);
   h.box(0,6.308,z,17.94,.39,.452,stone);
   for(const k of [-1,1]){
    const x=s*4.13+k*1.65;
    h.cyl(x,5.61,z,.03,1.34,iron);
    h.cyl(x,5.078,z,.38,.133,brass);
    h.ball(x,4.853,z,.336,.295,.336,cream,'glow');
   }
  }
 }
 for(let j=-6;j<6;j++){
  for(let k=-8;k<=8;k++){
   if(j>=2&&Math.abs(k)>5)continue;
   h.box(k,0,j*2+1,.968,.012,1.955,(j+k)%2?0xbba88a:0xc6b597,'marble');
  }
 }
 for(let j=-1;j<=1;j++){
  panes(h,2.03+j*4.23,3.25,-12.16,2.58,4.11,night);
  h.box(7.95,2.33,-8.3+j*2.16,.33,4.63,1.95,wood);
  h.box(7.77,2.86,-8.3+j*2.16,.11,2.61,1.47,slate);
  h.solid(7.95,-8.3+j*2.16,.43,2.1);
 }
 for(const z of [-5.77,-1.1,3.16]){
  h.box(-8.71,1.95,z,.33,3.97,2.28,wood);
  h.box(-8.51,2.55,z,.09,1.97,1.88,slate);
  for(const k of [-1,0,1])h.box(-8.45,2.53,z+k*.52,.07,1.98,.071,wood);
 }
 h.lamp(0,5.68,.61,0xffdfaa,21,12);
 h.lamp(-3.3,4,-8.45,0xffe3b0,14,8);
}
const whiteTile=0xf8e9cc;
function phoneAndBooks(h){
 // Six public instruments including long-distance service, south wall.
 for(let i=0;i<6;i++){
  const z=-4.81+1.55*i,x=8.09;
  h.box(x,1.57,z-.706,1.235,3.09,.081,wood,'wood');
  h.box(x,3.06,z,1.25,.13,1.55,wood);
  h.box(x,.986,z,1.16,.106,1.49,wood);
  h.box(8.28,1.71,z,.246,.967,.572,0x563321,'wood');
  h.rod([8.14,1.66,z],[8.011,1.66,z],.136,black);
  h.rod([8.143,1.934,z-.154],[7.97,1.934,z-.154],.084,brass);
  h.rod([8.143,1.934,z+.154],[7.97,1.934,z+.154],.084,brass);
  h.cyl(8,1.481,z+.214,.059,.413,black);
  h.cyl(8,1.29,z+.214,.108,.061,black);
  h.rod([8,1.28,z+.214],[7.88,1.097,z+.176],.013,black);
  h.rod([7.88,1.097,z+.176],[8.254,1.27,z-.075],.013,black);
 }
 h.solid(8,-.97,1.29,9.46);
 plate(h,7.45,3.39,-.932,4.08,.56,'公用電話',-pi/2);
 h.actor(11,6.89,-3.23,pi/2);
 // South-west bookstall, angled towards the main entrance.
 h.solid(5.16,8.78,1.71,4.31);
 h.box(5.51,1.229,8.78,.773,2.45,4.26,wood,'wood');
 h.box(4.665,.46,8.78,.86,.91,4.25,wood,'wood');
 for(let i=0;i<3;i++){
  h.box(5.048,.847+i*.492,8.78,.446,.087,4.19,brass);
  for(let j=0;j<13;j++){
   const z=6.908+j*.31;
   h.box(5.054,1.073+i*.49,z,.22,.371,.287,[green,red,light,slate,brass][(i+j)%5]);
   h.box(4.925,1.151+i*.49,z,.034,.092,.215,cream);
  }
 }
 for(let j=0;j<4;j++){
  const t=['良友','申報','旅行雜誌','鐵路雜誌'][j];
  h.box(4.704,1.212,7.34+j*.94,.103,.57,.768,light);
  plate(h,4.642,1.34,7.34+j*.94,.694,.201,t,-pi/2,red,null);
 }
 plate(h,5,2.77,8.83,3.14,.54,'模範書攤',-pi/2);
}

function waiting(h,n){
 for(const [x,w,text] of [[-20.17,3.59,'中國旅行社'],[-15.67,3.49,'電報室'],[-11.94,3.59,'行李寄存室'],[-8.54,2.51,'站長室']]){
  h.solid(x,13.43,w,.964);
  h.box(x,1.48,13.11,w,2.96,.347,wood,'wood');
  h.box(x,1.94,13.34,w-.2,1.76,.148,slate);
  h.box(x,1.536,13.427,1.215,.78,.053,black);
  h.box(x,1.169,13.527,.75,.024,.356,light);
  if(x===-20.17||x===-11.94){
   h.actor(x===-20.17?3:4,x,13.676,0,'clerk');
   h.box(x,.53,13.971,2.34,1.075,.11,wood);
   h.box(x,1.072,13.876,2.41,.132,.48,wood);
   h.box(x-.61,1.166,13.846,.527,.044,.222,light);
  }
  for(let j=-4;j<=4;j++)h.box(x+w*.104*j,2.22,13.447,.033,1.13,.051,brass);
  h.box(x,1.121,13.59,w,.095,.69,wood,'wood');
  h.box(x,3.31,13.223,w,.691,.22,brass);
  plate(h,x,3.314,13.35,w-.14,.56,text);
  h.ball(x,3.814,13.229,.126,.136,.125,cream,'glow');
 }
 luggage(h,-13.76,0,14.321);h.solid(-13.76,14.32,.82,.56);
 h.actor(7,-15.76,14.72,pi);
 h.actor(3,-11.09,14.8,pi);
 h.box(-22.12,3.03,8.66,.22,6.14,7.19,wall);
 plate(h,-26.34,5.56,12.59,6.68,.71,'頭二等候車室');
 plate(h,-26,3.19,5.43,5.8,.738,'頭二等候車室');
 for(const x of [-28.39,-26.84,-24.91,-23.33]){
  h.solid(x,6.46,1.23,.872);
  for(const j of pair)for(const k of pair)h.box(x+j*.547,.234,6.46+k*.31,.094,.48,.088,wood);
  h.box(x,.461,6.46,1.28,.097,.847,wood,'wood');
  for(let j=0;j<7;j++)h.box(x+j*.18-.54,.812,6.089,.122,.672,.076,wood);
 }
 h.actor(4,-26.84,6.46,0,'audience');h.actor(9,-24.91,6.46,0,'audience');
 for(const z of [7,10.67])panes(h,-29.78,2.43,z,2.55,3.13,n,pi/2);
 h.lamp(-26,4.23,8,0xffd68a,13,8);
}
function apron(h){
 // Parallax background beyond the ticket gate, omitting the modern skyline.
 h.box(0,-.261,0,420,.27,335,0x938364);
 for(const s of pair)for(let j=0;j<13;j++){
  const y=9+((j*17)%11)*.83;
  h.box(s*92,y*.5-1,j*17-49,16,y,15.96,j%3?0x83543e:wall);
  for(let k=0;k<3;k++)h.box(s*83.97,k*3+1.7,j*17-49,.17,1.63,10,slate);
 }
 // Sloped access to the platform, then three treads to the vestibule.
 for(const x of [-11,-32]){
  for(let i=0;i<5;i++)h.box(x,.064*(i+1),43.9+.34*i,7.4,.128*(i+1),.346,stone);
  for(let j=0;j<2;j++)h.solid(x,50.5+10*j,.26,.26);
 }
 for(let i=0;i<3;i++)h.box(-6.86+i*.552,.416+.084*i,49.78,.565,.832+.168*i,1.35,iron);
 h.box(-6.29,1.058,49.089,1.74,.044,.093,brass);
 for(const [x,z,w,d]of [[-19,18,.23,.23],[-19,41,.23,.23],[3,52,1.81,2.9],[-18,24,1.69,3.38],[11,37,1.5,2.94]]){
  if(w)h.solid(x,z,w,d);
 }
 for(const s of pair)h.solid(5.68*s,17.36,.24,.24);
 h.actor(5,-12.991,47.45,0,'idle',.66);
 h.actor(11,-8.581,54.15,pi*.64,'idle',.66);
 h.actor(10,1.34,24.48,-1.1);
 h.actor(9,-4.29,18.61,.073);
 h.actor(13,-17.66,22.29,pi*.77);
 h.actor(0,-3.04,55.85,pi,'audience',1.204);
 h.actor(2,-4.98,59.45,pi,'audience',1.204);
 h.lamp(-4,3.418,56.61,0xffd394,4,6);
 for(const i of [1,3,5]){
  const z=50.5+i*4.42;
  h.box(-11,.951,z,.54,.621,2.49,wood,'wood');
  h.solid(-11,z,.54,2.49);
 }
 plate(h,-10.99,3.38,52.36,5.89,.67,'滬杭甬線',pi);
 h.sign(-11,2.9,52.36,4.92,.372,'SHANGHAI NORTH',light,green,pi);
}
function circulation(h){
 h.width=36;h.depth=67;h.entry=10.35;h.sky=h.night?0x202638:0xb8d9ee;
 h.elevation=(x,z)=>{
  if(z<43.74)return 0;
  if(z<45.46)return Math.min(.66,(z-43.74)*.39);
  return Math.min(1.202,.66+Math.max(0,x+7.23)*.327);
 };
 h.access=(x,z,r)=>{
  const rect=(x1,x2,z1,z2)=>x>x1+r&&x<x2-r&&z>z1+r&&z<z2-r;
  if(z<13.81){
   if(rect(-29.84,-22.23,5.4,11.95)||rect(-28.859,-26.512,10,15.6))return true;
   if(rect(-8.23,8.23,-12.05,4.91)||rect(-6,6,-6,11.97))return true;
   for(let i=-1;i<=1;i++)if(rect(6.41*i-1.776,6.41*i+1.776,10.1,15.4))return true;
  }
  if(rect(-28.65,12.45,13.39,43.4)||rect(-14.5,-7.52,42,66))return true;
  if(rect(-35.6,-15,33.48,43.42)||rect(-35.5,-28.56,42,66))return true;
  if(rect(-9.81,-3.1,49.201,50.32))return true;
  if(rect(-5.31,-2.71,49.23,50.68))return true;
  return rect(-4.515,-3.485,49.26,66.17);
 };
}
function serviceStops(h){
 const next=b=>!b.consulted?'到问事处查询车次':!b.pass?'到中国旅行社领取车票':'可经月台登车参观';
 h.hint=next;
 h.route=(key,b,message)=>{
  if(key!=='coach'||b.pass)return key;
  message(next(b));return b.consulted?'booking':'enquiry';
 };
 h.admit=(x,z,b)=>z<48.9||x<-7.26||!!b.pass;
 stop(h,'enquiry','问事',0,1.72,'询问发车时间','中央问事处 · 初次查询为三十一次',[0,2.45,-.19],{
  caption:b=>b.consulted?'改查下一班':'询问发车时间',
  use:({book:b,receipt})=>{
   if(b.consulted)b.service=((b.service??0)+1)%departures.length;
   b.consulted=true;
   const d=service(b);
   receipt('滬 杭 甬 鐵 路　·　問 事 處',d.no+' 次　上海北 '+d.leave,'上海西 '+d.west+'　'+(d.sicca==='—'?'':'徐家汇 '+d.sicca+'　')+'新龙华 '+d.lung);
  }
 });
 stop(h,'board','时刻表',-3.2,-7.55,'细看时刻表','民国二十五年八月十五日起 · 下行摘录',[-3.38,2.15,-10.51],{
  camera:[[-3.38,2.24,-5.61],[-3.38,2.24,-10.68],47],note:'横向读各站时间　·　横线表示通过'
 });
 stop(h,'phone','电话',5.97,-.225,'致电报时','公用电话 · 可通长途',[8.21,1.6,-.187],{
  use:({book:b,receipt})=>{
   const d=b.pass||service(b);
   receipt('上 海 電 話 局　·　北 站','接通长途电话','“我从北站上车，'+d.lung+' 到新龙华，劳驾来接。”');
  }
 });
 stop(h,'news','书摊',2.85,8.21,'翻阅《铁路杂志》','大厅西南角 · 模范书摊',[4.88,1.57,8.79],{
  use:({receipt})=>receipt('模 範 書 攤','鐵路雜誌　第二卷第三期','查阅京沪与沪杭甬两线时刻表。')
 });
 stop(h,'booking','领票',-19.9,17.27,'领取车票','中国旅行社 · 依所查车次出示游戏票样',[-20.13,2.018,13.49],{
  caption:b=>b.pass===service(b)?'查看车票':b.pass?'改领车票':'领取车票',
  use:({book:b,receipt,message,walkTo})=>{
   if(!b.consulted){message('请先去中央问事处选班次');walkTo('enquiry');return;}
   b.pass=service(b);
   receipt('中 國 旅 行 社　·　票 樣',b.pass.no+' 次　上海北至新龍華',b.pass.leave+' 开　·　'+b.pass.lung+' 到　·　凭票上车参观');
  }
 });
 stop(h,'bags','寄存',-11.82,17.16,'寄存行李','行李寄存室 · 可凭牌取回',[-11.77,1.74,13.62],{
  caption:b=>b.stored?'取回行李':'寄存行李',
  use:({book:b,receipt})=>{
   b.stored=!b.stored;
   receipt('行 李 寄 存 室',b.stored?'寄存牌　乙卅二':'行李已取回',b.stored?'藤箱一件　·　凭牌领取':'已交回寄存牌');
  }
 });
 stop(h,'waiting','候车',-27.28,9.28,'听候车消息','头二等候车室',[-25.26,1.865,5.66],{
  use:({book:b,receipt})=>receipt('候 車 室',b.pass?b.pass.no+' 次　即将检票':'请留意发车时刻','由外廊前往第一座月台。')
 });
 stop(h,'steam','机车',-30.18,46.65,'近看蒸汽机车','月台前端 · 听汽笛',[-22.5,2.33,52.18],{
  camera:[[-29.7,2.49,43.32],[-22.6,2.22,53.06],42],note:'上海北站　·　蒸汽机车与信号机',
  use:({audio,inspect})=>{audio.whistle();inspect();}
 });
 stop(h,'platform','月台',-9.12,47.55,'出示车票','从月台走至车门 · 车厢开放参观',[-5.48,2.34,49.78],{
  use:({book:b,message,walkTo})=>{
   if(!b.pass){message('请先在中国旅行社领票');walkTo(b.consulted?'booking':'enquiry');return;}
   message('验票完毕　·　由踏板登车参观');walkTo('coach');
  }
 });
 stop(h,'coach','车厢',-4,52.23,'查看沿途车站','车厢可步行，列车停靠展示',[-4,2.792,60.14],{
  use:({book:b,receipt})=>{
   const d=b.pass||service(b);
   receipt('滬 杭 甬 鐵 路　·　客 車',d.no+' 次　新龍華方向',d.sicca==='—'?'上海北　上海西　新龙华':'上海北　上海西　徐家汇　新龙华');
  }
 });
}
export function terminus(h){
 circulation(h);northYard(h,h.night,true);northHouse(h,h.night,true);
 walls(h,h.night);schedule(h);desks(h);phoneAndBooks(h);waiting(h,h.night);apron(h);serviceStops(h);
}
