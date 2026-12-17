// The university calendar and the building surveys locate the uses. The
// furniture, individual lessons, lending slips and short texts are evocations.
// https://www.sass.org.cn/_upload/article/files/c1/3d/b299b129446b95f157fc22ff05d7/1f0e09c2-92f8-4aa0-b3da-35a2dccfa099.pdf#page=3
import * as T from 'three';
import {shell,plaque,close} from './east-rooms.js';
import {illustration} from './hall.js';
import {desk,teapot,clock,counterLamp,casement,pot,moving,brass,black,ivory,walnut,sides} from './fittings.js';
const pi=Math.PI,red=0x932c24,green=0x154e42,wood=0x995b32,ink=0x15242c,paper=0xf4e6c5,blue=0x254565,slate=0x2b3c36;
const colors=[red,wood,green,ink,blue,walnut,0x983f27];
function study(h,w,d,H){
 shell(h,w,d,H,0xe4dac2);
 for(const s of sides){
  for(let j=-1;j<=1;j++)casement(h,s*(w-.356),H*.514,d*.626*j,3.026,2.617,h.night,-s);
  pot(h,s*(w-1.147),0,d-1.107,.312);
  for(const z of [-d*.54,0,d*.54])h.box(s*(w-.31),H-.335,z,.238,.677,.331,walnut,'wood');
 }
 h.box(0,.013,0,1.486,.019,d*2-.642,0x8b4930,'velvet');
 for(const s of sides)h.box(s*.698,.029,0,.033,.009,d*2-.651,brass);
}
function card(h,x,y,z,w,d,draw){
 if(typeof document==='undefined')return;
 const map=illustration(960,Math.round(960*d/w),draw);
 const o=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,toneMapped:false}));
 o.position.set(x,y,z);o.rotation.x=-pi*.5;h.root.add(o);return o;
}
function binding(h,x,y,z,tint,w=.356){
 h.box(x,y+.031,z,w,.062,w*1.3,tint);
 h.box(x+.003,y+.034,z+.004,w*.958,.039,w*1.315,ivory);
 h.box(x-w*.454,y+.035,z,w*.086,.06,w*1.341,tint);
 h.box(x,y+.068,z-.085,w*.6,.009,.049,brass);
}
function board(h,w,d,H,label,a,b){
 h.box(0,2.24,-d+.221,w+.32,2.615,.184,wood,'wood');
 h.box(0,2.24,-d+.342,w,2.412,.132,slate);
 h.box(0,1.05,-d+.429,w,.088,.274,walnut);
 for(let i=0;i<8;i++)h.box(1.281+.104*i,1.125,-d+.456,.069,.019,.021,ivory);
 for(const [i,s]of [a,b].entries())h.sign(0,2.72-i*.831,-d+.418,w*.817,.541,s,paper);
 plaque(h,0,H-.903,-d+.28,5.241,label);
}
function classRows(h,num,z0,step){
 for(let i=0;i<num;i++)for(const side of sides){
  const z=z0+i*step,x=2.853*side,y=h.elevation?.(x,z)||0;
  h.solid(x,z+.352,3.418,1.286);
  for(let j=-1;j<=1;j++){
   const X=x+j*1.123;
   if((i+j+side)%3!==1)binding(h,X+.122,y+.822,z,colors[(i+j+2+2*side+7)%7],.297);
   if(i%2===0&&j===side)h.actor(i+6+(side>0?1:0),X,z+.701,pi,'audience',y);
   h.cyl(X-.337,y+.873,z-.116,.075,.127,ink,'metal',9,.051);
   for(const k of sides){
    h.box(X+.406*k,y+.417,z,.076,.816,.341,walnut,'wood');
    h.box(X+.406*k,y+.441,z+.815,.078,.895,.065,walnut,'wood');
   }
  }
  h.box(x,y+.766,z,3.421,.099,.586,wood,'wood');
  h.box(x,y+.43,z+.68,3.419,.097,.473,wood,'wood');
  h.box(x,y+.814,z+.948,3.419,.337,.077,walnut,'wood');
 }
}
export function scholar(h){
 study(h,6.723,8.928,5.214);const b=h.box;
 board(h,7.443,8.928,5.214,'LIGHT    AND    TRUTH','單   擺      ·      SIMPLE  PENDULUM','T  ≈  2 π √ ( ℓ / g )');
 classRows(h,4,-2.494,1.975);
 desk(h,0,-6.243,3.471,1.118,1.076);
 b(0,.592,-5.713,3.225,.864,.075,wood,'wood');
 plaque(h,0,.673,-5.652,1.978,'理 真 與 光');
 h.actor(10,-1.64,-7.327,.23,'clerk');
 counterLamp(h,-1.23,1.08,-6.078);binding(h,.611,1.08,-6.158,ink);
 const X=4.586,Z=-6.616;
 desk(h,X,Z,2.38,1.247,.812);
 for(const s of sides){
  b(X+.972*s,2.042,Z,.079,2.46,.087,brass,'metal');
  b(X+s*.972,.852,Z,.159,.082,.73,walnut);
 }
 b(X,3.226,Z,2.071,.087,.096,black);
 for(let j=0;j<=32;j++){
  const a=(j-16)*pi/160;
  b(X+2.071*Math.sin(a),3.193-2.071*Math.cos(a),Z+.113,.013,j%4?.059:.106,.021,black);
 }
 for(const [i,L]of [1.814,.807].entries())moving(h,X,3.18,Z,k=>{
  k.rod([0,0,0],[0,-L,0],.012,black);k.ball(0,-L,0,.121,.121,.121,brass,'metal',18);
 },(o,t,dt,s)=>{o.visible=i===(s.book.lengthIndex??0);o.rotation.z=.232*Math.cos(Math.sqrt(9.8/L)*t);});
 clock(h,-5.049,3.293,-8.617,.606);
 desk(h,-4.707,-6.537,2.281,1.054);
 b(-4.7,.946,-6.53,.318,.183,.311,walnut);
 h.cyl(-4.7,1.114,-6.53,.183,.226,brass,'metal',24,.092);
 h.ball(-4.7,1.272,-6.53,.069,.069,.069,black);
 close(h,'lecture','讲台',0,-4.888,'听课','课堂演示根据单摆的小角度近似计算周期。',[2.364,1.779,-2.936],[0,2.673,-8.687],56);
 close(h,'bob','单摆',X,-5.044,'换一根摆线','摆线越短，摆动越快。再操作一次可换回原长。',[4.738,2.214,-3.646],[X,2.099,Z],49,{
  use({book,inspect,message}){book.lengthIndex=1-(book.lengthIndex||0);const L=book.lengthIndex?.807:1.814;
   inspect();message('摆长 '+L+' 米　周期约 '+(2*pi*Math.sqrt(L/9.8)).toFixed(2)+' 秒');}});
 close(h,'class','课桌',.012,2.536,'看课堂','沿中间的过道可走到讲台。',[.122,1.873,5.183],[-1.489,1.274,-3.661],62);
 close(h,'lessonBell','课铃',-4.692,-4.938,'打下课铃','听铃响，抬头可看到挂钟。',[-4.11,1.675,-4.775],[-4.78,1.789,-6.868],57,{
  use({audio,inspect}){inspect();audio.quarter(8,false);}});
}

const titles=['蘇州河上','大草坪','橋影'],texts=[
 ['兩岸的樹影','隔著一河水','船槳輕輕一搖','影子就碎了'],
 ['鐘樓朝南','冬陽照著石階','草地上的同學','將球傳給了我'],
 ['木橋架過河灣','一排黑色的欄杆','一排水裏的倒影','風起時各自搖晃']
];
function page(i){
 return (c,w,d)=>{
  c.fillStyle='#f0dfba';c.fillRect(0,0,w,d);
  c.lineWidth=3;c.strokeStyle='#995841';c.strokeRect(.036*w,.049*d,.928*w,.91*d);
  c.strokeRect(.048*w,.066*d,.904*w,.877*d);
  c.fillStyle='#302321';c.textAlign='center';c.textBaseline='middle';
  for(const [j,col]of [titles[i],...texts[i]].entries()){
   const x=w*(.848-j*.177),H=d*.092;
   c.font='bold '+H*(j?.83:1.012)+'px "Songti SC",serif';
   for(let k=0;k<col.length;k++)c.fillText(col[k],x,(j?.161:.209)*d+k*H);
  }
  c.fillStyle='#a63220';c.fillRect(w*.091,d*.757,w*.087,d*.116);
  c.fillStyle='#f8d593';c.font='bold '+d*.045+'px serif';c.fillText('閱',w*.134,d*.817);
 };
}
function stack(h,x,z,y=0){
 const b=h.box;
 b(x,y+1.536,z,4.188,3.072,.378,walnut,'wood');
 for(let j=0;j<6;j++){
  const Y=y+.15+j*.467;
  b(x,Y,z+.151,4.184,.052,.455,wood,'wood');
  for(let k=-15;k<=15;k++){
   const H=.288+.133*Math.abs(Math.sin(j*61+k*43));
   const X=x+k*.127,c=colors[(k+Math.floor(4*Math.sin(j+k*7))+23)%7];
   b(X,Y+H/2+.023,z+.244,.119,H,.173,c);
   b(X,Y+H*.73,z+.336,.087,.037,.012,ivory);
  }
 }
}
export function low(h){
 study(h,9.141,9.127,6.332);const b=h.box;
 for(const x of [-6.37,-2.132,2.132,6.37]){
  stack(h,x,-8.713);stack(h,x,-8.713,3.071);
  for(const s of sides)b(x+s*2.021,3.662,-7.329,.068,1.182,.076,brass,'metal');
  b(x,3.65,-7.329,4.25,.071,.07,brass,'metal');
  for(let j=-10;j<=10;j++)b(x+j*.199,3.531,-7.329,.029,.932,.029,walnut);
 }
 b(0,3.01,-7.898,17.627,.226,1.339,walnut,'wood');
 h.solid(0,-8.645,17.34,1.012);
 for(const s of sides){
  for(const z of [1.178,-1.633]){
   desk(h,4.763*s,z,5.433,1.312,.825);
   for(const k of sides)counterLamp(h,4.763*s+k*1.946,.835,z);
   for(let j=-1;j<=1;j++){
    const x=4.763*s+j*1.287;
    if(j&&s===-1)h.actor(j+8,x,z+1.014,pi,'audience');
    desk(h,x,z+1.038,.53,.486,.459);
   }
  }
 }
 const X=-5.361,Z=5.338;
 h.solid(X,Z,4.114,1.125);
 b(X,.888,Z,4.112,1.774,1.072,walnut,'wood');
 for(let i=-3;i<=3;i++)for(let j=0;j<6;j++){
  const x=X+.553*i,y=.293+.24*j;
  b(x,y,Z+.581,.518,.211,.187,wood,'wood');
  b(x,y+.022,Z+.696,.168,.096,.048,brass,'metal');
  b(x,y+.022,Z+.722,.141,.072,.013,paper);h.ball(x,y-.063,Z+.713,.039,.032,.045,black);
 }
 plaque(h,X,1.972,Z+.541,2.654,'引 索 目 書');
 titles.forEach((_,i)=>{
  moving(h,X+(i-1)*.553,1.347,Z+.676,k=>{
   k.box(0,0,.354,.506,.153,.742,walnut,'wood');
   for(let j=0;j<17;j++)k.box(0,.104,.049+j*.037,.427,.155,.021,paper);
  },(o,t,dt,s)=>{o.visible=s.book.shelf===i;});
 });
 desk(h,0,-5.856,5.369,1.165,1.043);h.actor(6,.704,-6.891,0,'clerk');
 b(0,.512,-5.284,5.105,1.015,.14,wood,'wood');
 plaque(h,0,.631,-5.18,2.761,'處 書 借',green);counterLamp(h,1.807,1.054,-5.83);
 for(let i=0;i<4;i++)binding(h,-1.765,1.05+i*.074,-5.73,colors[i]);
 for(let i=0;i<titles.length;i++){
  const sheet=card(h,4.781,.854,1.19,.986,.779,page(i));
  if(sheet)h.animate((t,d,s)=>{sheet.visible=s.book.loan===i;});
  binding(h,4.948+i*.382,.835,-1.68,colors[i]);
 }
 desk(h,5.271,5.48,3.962,1.167,.917);
 for(let i=0;i<6;i++)binding(h,3.914+i*.466,.937,5.44,colors[i]);
 plaque(h,5.253,.621,6.028,2.475,'書 還');
 close(h,'indexBox','目录柜',X,6.911,'检索书目','每次抽出一格，记下书名后到借书处。',[-5.083,2.053,7.902],[X,1.213,5.937],54,{
  use({book,inspect,receipt}){book.shelf=((book.shelf??-1)+1)%titles.length;inspect();receipt('羅 氏 圖 書 館　·　書 目',titles[book.shelf],'隨筆　乙架　〇'+(book.shelf+1));}});
 close(h,'loanDesk','借书处',0,-4.378,'递交索书单','按目录调书，凭单到阅览桌。',[1.579,1.68,-3.317],[.423,1.477,-6.117],52,{
  use({book,inspect,receipt}){book.loan=book.shelf??0;inspect();receipt('聖 約 翰 大 學　·　閱 覽 證',titles[book.loan],'借閱　請至東窗閱覽');}});
 close(h,'poem','阅览桌',4.837,2.741,'翻阅短文','目录所选的随笔会送到桌上。',[4.781,2.046,1.58],[4.781,.838,1.19],41,{
  use({book,inspect}){book.loan??=book.shelf??0;inspect();}});
 close(h,'giveBack','还书处',5.268,6.846,'办还书手续','还书后，可以重新检索。',[5.456,1.904,7.236],[5.11,.935,5.543],52,{
  use({book,inspect,receipt}){const title=titles[book.loan];delete book.loan;inspect();receipt('羅 氏 圖 書 館',title||'尚未借書',title?'已歸還　·　註銷借單':'可往目錄櫃檢索');}});
}
function horn(h,X,z){
 desk(h,X,z,3.318,1.762,.912);
 const b=h.box;
 b(X,1.072,z,1.776,.328,1.327,walnut,'wood');b(X,1.211,z,1.812,.056,1.356,brass,'metal');
 moving(h,X-.137,1.268,z,k=>{
  k.cyl(0,0,0,.581,.06,black,'paint',44);
  k.cyl(0,.038,0,.184,.031,red,'paint',24);
  k.box(.046,.057,0,.054,.017,.166,paper);
  for(const i of [-1,0,1])k.box(.073,.041,.391+i*.029,.132,.011,.009,0x605c54);
 },(o,t,dt,s)=>{if(s.playing)o.rotation.y-=dt*2*pi*78/60;});
 h.cyl(X+.737,1.517,z-.488,.045,.512,brass,'metal');
 h.rod([X+.736,1.731,z-.487],[X+.287,1.47,z+.22],.037,brass,'metal');
 h.rod([X+.287,1.47,z+.22],[X+.256,1.312,z+.213],.019,black);
 const point=t=>[X+.736-.3*t,1.709+t*.981,z-.49+.711*t*t];
 for(let i=0;i<14;i++){
  const r=j=>.051+.481*(j/14)**3;
  h.rod(point(i/14),point((i+1)/14),r(i),brass,'metal',24,r(i+1));
 }
 const [x,y,Z]=point(1);
 h.rod([x,y,Z],[x,y+.018,Z+.019],.452,0x77451e,'paint',24);
}
export function unionHall(h){
 study(h,8.32,8.39,5.018);const b=h.box;
 plaque(h,0,3.45,-8.025,5.753,'STUDENT   UNION',ink);clock(h,0,2.17,-7.989,.619);
 for(const s of sides){
  for(let j=0;j<3;j++){
   const z=j*3.066-2.072;
   b(s*6.856,.396,z,1.177,.736,2.737,green,'velvet');
   b(s*7.333,.846,z,.319,.969,2.849,green,'velvet');h.solid(s*6.879,z,1.197,2.86);
   for(const k of sides)b(s*6.864,.723,z+k*1.288,1.154,.344,.196,walnut,'wood');
  }
 }
 horn(h,-4.232,-5.59);
 desk(h,-4.331,3.956,2.442,1.315,.73);
 teapot(h,-4.776,.746,4.124);binding(h,-3.674,.749,4.047,blue);
 h.actor(2,-4.871,3.08,.337,'audience');desk(h,-4.871,3.08,.564,.57,.45);
 desk(h,4.244,3.614,2.465,1.711,.853);
 b(4.244,.883,3.614,1.319,.055,1.444,0xd39042);
 for(let k=-4;k<=4;k++){
  b(4.244+k*.136,.919,3.614,.009,.008,1.239,black);
  b(4.244,.92,3.614+k*.137,1.097,.008,.009,black);
 }
 for(const s of sides)for(const [i,j]of [[1,3],[2,3],[-2,2],[4,2],[-3,0],[0,1],[2,-1],[-1,0]]){
  h.cyl(4.244+i*.136*s,.943,3.614+j*.137*s,.059,.052,s===1?ivory:black,'paint',16);
 }
 for(const s of sides)desk(h,4.244,3.614+1.333*s,.615,.608,.474);
 const X=4.643,Z=-5.461;
 desk(h,X,Z,3.423,1.688,.861);
 card(h,X,.877,Z,1.661,1.287,(c,w,d)=>{
  c.fillStyle='#ede1c8';c.fillRect(0,0,w,d);c.fillStyle='#342823';c.textAlign='center';
  c.font='bold 97px "Songti SC",serif';c.fillText('訊  校   ·   翰  約  聖',w/2,113);
  c.fillRect(42,139,w-84,5);c.fillRect(42,151,w-84,2);
  ['校園近事','本週球賽','午後開場','請至東岸','沿橋慢行','閱覽室增座','借書請憑單','音樂會排演','歡迎旁聽'].forEach((s,i)=>{
   const x=w-95-i*96;c.font='bold 46px "Songti SC",serif';
   for(let k=0;k<s.length;k++)c.fillText(s[k],x,241+65*k);
   c.fillRect(x-50,184,1,d-222);
  });
 });
 counterLamp(h,5.916,.875,Z);
 close(h,'pressRack','阅报',4.56,-4.058,'读校讯','游戏拟写的校讯，预告球赛和排演。',[4.673,2.891,-4.874],[X,.869,Z],41);
 close(h,'record','唱片',-4.182,-3.911,'转动唱盘','唱针落下，唱盘每分钟约转七十八圈。退出近看即停播。',[-5.53,2.4,-2.952],[-4.149,1.821,-5.589],48,{use({book,inspect}){book.tune=book.tune?0:1;inspect();}});
 close(h,'teaSet','茶座',-4.156,5.404,'坐到茶桌前','沿窗摆着茶桌和长沙发。',[-3.369,1.328,4.981],[-5.211,1.074,3.735],58);
 close(h,'goBoard','棋桌',2.138,3.716,'看棋局','窗边小桌留着一局九路围棋。',[4.264,2.746,4.084],[4.256,.918,3.634],49);
}
export function newScience(h){
 study(h,7.426,10.352,6.661);
 // Each half-row is a separate 12 cm rise. The player's and the seated
 // students' floor coordinates follow the very same riser sequence.
 const b=h.box;
 h.elevation=(x,z)=>.12*Math.max(0,Math.min(12,Math.floor((z+3.818)/1.018)+1));
 for(let j=0;j<12;j++){
  const z=-3.818+j*1.018,Y=.12*(j+1),d=j===11?10.284-z:1.018;
  b(0,Y*.5,z+d*.5,14.119,Y,d,0x946644,'wood');
  b(0,Y+.004,z+.021,14.02,.012,.058,brass);
 }
 b(0,3.29,10.068,3.316,3.818,.242,walnut,'wood');
 for(const s of sides)b(.692*s,3.716,9.93,1.17,1.679,.108,green);
 h.pitch=-.151;
 board(h,9.332,10.35,5.569,'室 驗 實 學 光','散   色     ·     DISPERSION','n₁  sin i   =   n₂  sin r');
 classRows(h,6,-3.247,2.036);
 desk(h,0,-7.361,7.069,1.663,.938);
 b(0,.496,-6.603,6.92,.899,.162,wood,'wood');
 h.actor(5,-1.633,-8.666,.269,'clerk');
 const Z=-7.341,y=1.65;
 for(const x of [-2.236,0,2.644]){h.cyl(x,1.183,Z,.039,.427,black,'metal');h.cyl(x,.963,Z,.213,.062,brass,'metal');}
 h.rod([-2.933,y,Z],[-1.989,y,Z],.291,black,'paint',22);
 h.rod([-2.013,y,Z],[-1.949,y,Z],.202,ivory,'glow');
 const abc=[[-.386,y,Z-.309],[.386,y,Z-.309],[0,y,Z+.365]];
 const p=(j,s)=>[abc[j][0],y+s*.309,abc[j][2]];
 for(let i=0;i<3;i++){
  const j=(i+1)%3;
  h.quad(p(i,-1),p(j,-1),p(j,1),p(i,1),0xade7ee,'glass');
  h.rod(p(i,1),p(j,1),.012,ivory);h.rod(p(i,-1),p(i,1),.011,ivory);
 }
 b(2.818,1.724,Z-.236,.058,1.277,2.411,paper);
 const spectrum=[0xf53e26,0xff8d18,0xfad332,0x51cf50,0x25ace7,0x3451cd,0x914ed3];
 // Diagrammatic paths, separating progressively towards the violet end.
 moving(h,0,0,0,k=>{
  k.rod([-1.949,y,Z],[-.21,y,Z],.029,ivory,'glow');
  k.rod([-.21,y,Z],[.221,y,Z-.049],.026,ivory,'glow');
  spectrum.forEach((color,j)=>{
   const z=Z-.131-j*.154;
   k.rod([.221,y,Z-.049],[2.768,y,z],.023,color,'glow');
   k.box(2.772,y,z,.024,.369,.155,color,'glow');
  });
 },(o,t,dt,s)=>{o.visible=!!s.book.prismOn;});
 desk(h,5.466,-6.752,1.731,1.177,.933);
 for(let i=-1;i<=1;i++){
  const x=5.464+i*.436;
  h.cyl(x,1.037,-6.752,.137,.263,brass,'metal');
  h.rod([x,1.251,-6.776-.161*i],[x,1.304,-6.349],.122,black,'metal',16,.104);
  h.rod([x,1.305,-6.348],[x,1.309,-6.32],.093,0x4682a5,'glass');
 }
 close(h,'upperRow','后排',0,8.339,'俯看阶梯教室','座位逐排升高，前方是演示桌。',[.542,3.405,8.126],[-.376,1.249,-5.642],61);
 close(h,'refraction','光学台',0,-5.536,'开关光源','三棱镜色散示意。观察红光到紫光在屏上的位置。',[-.372,3.977,-4.322],[.076,1.512,Z-.196],55,{
  use({book,inspect}){book.prismOn=!book.prismOn;inspect();}});
 close(h,'screen','光屏',2.903,-5.286,'查看光谱','观察白光分开后的颜色次序。',[.966,1.985,-6.398],[2.775,y,Z-.511],42,{
  use({book,inspect}){book.prismOn=true;inspect();}});
 close(h,'scope','观察台',5.424,-5.347,'看镜筒','观察台上有三支不同长度的镜筒。',[5.139,1.598,-5.264],[5.48,1.135,-6.734],49);
}
