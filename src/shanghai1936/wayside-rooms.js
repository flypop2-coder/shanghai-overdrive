// Playable reconstructions. Seat layout, equipment, programme card,
// market prices and the original short film are interpretive.
import {shell,close,plaque} from './east-rooms.js';
import {moving,bulb,desk,stop,pot,clock,brass,sides,counterLamp,walnut,ivory} from './fittings.js';
const pi=Math.PI,plaster=0xe5ccb0,red=0x8a281e,blue=0x23384a,jade=0x15564b,
 tea=0x74442b,iron=0x424949,sand=0xbf9766,ox=0x572019,black=0x201f22,
 paper=0xf3e1bb,warm=0xffdaa1,cloud=0xe8e2dc,sea=0x226775;
function lounge(h,broad){
 const b=h.box,tone=broad?red:jade;
 shell(h,11.86,16.64,10.86,broad?0xd6b289:0xe1d1b7);
 h.pitch=.097;
 for(const s of sides){
  for(const z of [-12.02,-5.29,1.44,8.17,14.9]){
   const x=s*11.291;
   b(x,4.687,z,.733,9.374,1.204,tone);
   for(const y of [1.416,7.769,8.348])b(x,y,z,.883,.184,1.653,brass,'metal');
   b(x-.49*s,4.59,z,.327,2.219,.753,warm,'glow');
   for(const i of [-1,0,1])b(x-.686*s,4.59,z+.312*i,.099,2.335,.056,brass);
   b(s*9.816,9.551,z,3.742,.247,1.7,tone);
  }
  b(s*10.132,9.907,0,2.049,1.056,32,ivory);
  b(s*9.081,9.485,0,.188,.133,32,warm,'glow');
  b(s*10.051,1.112,12.919,.801,2.222,5.993,walnut,'wood');
  b(s*5.641,.014,-.5,8,.026,19.98,broad?ox:blue,'velvet');
 }
 // Middle and side aisles stay wide enough for the third-person camera.
 // Use one collision block for a run of seats, not one per armrest.
 for(const s of sides)for(let i=0;i<12;i++){
  const z=8.584-i*1.318;
  h.solid(5.388*s,z,7.736,.814);
  for(let j=0;j<10;j++){
   const x=s*(1.968+j*.761),y=.502;
   b(x,y,z,.682,.166,.651,tone,'velvet');
   b(x,.83,z+.311,.682,.859,.173,tone,'velvet');
   b(x,1.244,z+.323,.699,.057,.184,walnut,'wood');
   b(x+s*.367,.648,z,.059,.126,.73,walnut);
   b(x,.224,z,.241,.447,.344,iron);
  }
 }
 b(0,.492,-13.08,20.228,.993,6.65,walnut,'wood');
 h.solid(0,-13.08,20.246,6.682);
 for(let i=0;i<4;i++)b(0,.163+i*.204,-9.74-.03*i,20.258,.038,.079,brass);
 for(const s of sides)for(let j=0;j<6;j++)b((s*8.694),.658+j*.122,-12.638+j*.122,2.373,.109,.544,brass);
 const edge=broad?8.982:7.328;
 for(const s of sides){
  b(s*(edge+.93),5.027,-10.752,1.846,9.402,.698,tone);
  for(let i=0;i<5;i++){
   const x=s*(edge+.417+i*.171);
   b(x,5.16,-10.316,.073,8.834,.091,i%2?ivory:brass);
  }
  b(s*(edge+.731),1.572,-10.531,2.035,1.182,1.141,sand,'marble');
  for(let j=0;j<3;j++)b(0,10.153-j*.237,-10.869-j*.078,edge*2+1.331-j*.363,.216,.417,j===1?brass:walnut);
 }
 b(0,4.117,12.623,22.955,.553,6.831,plaster);
 b(0,4.648,9.241,22.734,1.198,.377,tone);
 for(const y of [4.104,4.766,5.163])b(0,y,9.002,22.751,.085,.151,brass);
 for(let i=-5;i<=5;i++)b(i*1.95,4.646,8.965,.272,.687,.184,sand);
 for(const s of sides){
  b(s*7.77,2.181,12.651,5.184,3.694,.22,tone);
  b(s*7.77,1.849,12.434,3.254,2.377,.217,black);
  desk(h,s*7.77,13.193,4.631,1.334,1.057);
  h.actor(s<0?4:5,s*8.29,11.984,0,'clerk');
  pot(h,s*4.228,0,12.824,.393);
 }
 clock(h,0,3.067,16.372,.562);
 plaque(h,-7.771,3.324,12.392,4.192,'處 票 售',tone);
 plaque(h,7.771,3.324,12.392,4.192,broad?'單 戲':'室 映 放',tone);
 for(let i=0;i<4;i++)b(-7.716+i*.026,1.071+i*.024,13.464,.69,.019,.317,paper);
 counterLamp(h,-9.034,1.062,13.123);
 for(const x of [-5,5])h.lamp(x,5.866,-8.6,warm,26,14);
 h.lamp(0,2.82,14.392,warm,13,10);
}
function reel(k){
 k.rod([0,0,-.163],[0,0,.163],.334,black,'metal',24);
 for(const z of [-.161,.161]){
  k.rod([0,0,z-.009],[0,0,z+.009],.383,iron,'metal',24);
  for(let j=0;j<8;j++){
   const a=pi*j/4,x=.242*Math.cos(a),y=.242*Math.sin(a);
   k.rod([x,y,z-.012],[x,y,z+.012],.092,black);
  }
 }
 k.rod([0,0,-.215],[0,0,.215],.071,brass);
}
export function eastSea(h){
 lounge(h,false);
 const b=h.box;
 h.screen(0,5.271,-12.155,10.496,7.663,true);
 b(0,5.265,-12.295,13.917,8.411,.236,black);
 h.seat=[[0,2.273,1.446],[0,5.271,-12.155]];
 for(const s of sides)for(let i=0;i<6;i++)h.cyl((5.647+i*.264)*s,5.061,-11.704,.21,8.032,ox,'velvet',10);
 b(7.69,1.684,13.237,.984,.967,.628,iron,'metal');
 h.lamp(7.134,2.735,14.344,0xffe2a2,7,3.52);
 for(let i=0;i<5;i++)b(7.377+.148*i,1.756,13.576,.056,.364,.077,brass,'metal');
 b(7.662,1.411,13.612,.736,.118,.071,sand);
 for(const s of sides)h.rod([7.58,1.916,13.231],[7.732+s*.532,2.581,13.231],.05,iron);
 b(7.69,1.173,13.237,1.498,.23,.787,black);
 for(const s of sides)moving(h,7.732+s*.532,2.581,13.283,reel,(o,t,dt,state)=>{
  o.rotation.z+=dt*(state.activity==='projection'||state.activity==='film'?2.886:.16);
 });
 for(const s of sides)h.rod([7.8+s*.49,2.491,13.461],[7.727+s*.15,1.473,13.461],.025,black);
 h.rod([7.207,1.682,13.337],[6.691,1.682,13.337],.151,black,'metal');
 close(h,'eastTicket','售票窗',-7.736,14.663,'领取电影票','入场后沿中间过道到放映厅。',[-7.618,1.667,15.006],[-7.74,1.172,13.296],47,{
  use({inspect,receipt,book}){inspect();book.eastTicket=true;receipt('東 海 戲 院　·　遊 戲 擬 票','江上晨光　池座','沿中间过道进入放映厅');}});
 close(h,'projection','放映机',7.684,14.528,'查看放映机','装片、收片盘和放映镜头按同期设备推绘。',[6.796,2.198,15.967],[7.584,2.023,13.317],48);
 close(h,'circleView','楼座',.07,9.642,'看楼座和池座','沿中间的通道从前向后看。座位排数按游戏场地布置。',[1.475,2.974,-7.641],[0,4.162,10.162],55);
 stop(h,'film','放映厅',.03,1.42,'看《江上晨光》','为游戏绘制的江景短片，先到售票窗领票。',[0,5.271,-12.155]);
}

export function broadStage(h){
 lounge(h,true);
 const b=h.box;
 for(const s of sides){
  // Two fabric halves stack in folds to either side of the proscenium.
  moving(h,0,0,-10.547,k=>{
   for(let i=0;i<26;i++){
    const x=(i+.47)*.352*s;
    k.cyl(x,5.028,i%2?.118:-.014,.268,8.052,i%2?red:ox,'velvet',9);
    k.cyl(x,1.228,i%2?.12:-.011,.275,.107,brass,'metal',9);
   }
  },(o,t,dt,state)=>{
   const n=state.activity==='raise'?Math.max(0,Math.min(1,(state.elapsed-.42)/3.277)):0;
   const blend=n*n*(3-2*n);
   o.scale.x=1-.816*blend;o.position.x=s*7.444*blend;
  }).name='幕布';
  for(let j=0;j<3;j++)b((7.009+.866*j)*s,5.083,-13.548,.771,8.313,5.477,ox,'velvet');
  b(s*4.467,3.824,-16.077,3.793,5.767,.354,jade);
  for(let i=-1;i<=1;i++)for(let j=0;j<3;j++)
   b(s*4.467+i*1.031,5.327-j*1.079,-15.882,.972,1.029,.059,0x93a896);
  b(s*3.873,1.176,-13.51,1.081,.391,1.091,tea,'wood');
  b(s*3.873,1.513,-13.51,1.081,.254,1.131,jade,'velvet');
  b(s*3.873,1.96,-13.947,1.072,1.097,.155,jade);
  h.actor(s<0?7:9,s*1.993,-13.73,s*.14,'idle',1.013);
  for(let i=0;i<9;i++)h.ball(s*(i+.5)*.98,1.141,-9.936,.108,.095,.136,warm,'glow');
 }
 for(let j=-9;j<=9;j++)h.ball(j*.931,9.382,-10.131,1.125,.573,.517,maroonShade,'velvet');
 b(0,1.006,-13.439,9.897,.018,4.67,red,'velvet');
 for(const s of sides){
  b(0,1.021,-13.439+s*2.176,9.726,.016,.116,sand);
  b(s*4.694,1.021,-13.439,.113,.015,4.36,sand);
  pot(h,s*5.772,1.018,-14.225,.556);
  h.rod([s*5.103,1.019,-13.716],[s*5.103,3.673,-13.716],.056,walnut);
  h.cyl(s*5.103,3.556,-13.716,.547,.614,ivory,'glow',12,.264);
  h.cyl(s*5.103,1.053,-13.716,.402,.069,brass);
 }
 b(0,1.456,-13.644,2.344,.981,1.532,tea,'wood');
 b(0,2.042,-13.644,2.587,.173,1.694,sand,'wood');
 for(const s of sides)h.cyl(s*.792,2.252,-13.295,.144,.269,cloud);
 b(0,6.487,-16.354,4.047,8.731,.241,plaster);
 b(0,4.23,-16.117,1.934,2.14,.119,tea);b(0,4.23,-16.032,1.822,2.035,.069,paper);
 for(let j=0;j<6;j++)b(-.435+.1*j,3.846+.167*j,-15.979,.802,.13,.03,j%2?jade:sea);
 plaque(h,0,9.589,-9.978,8.426,'院 戲 大 匯 老 百',ox);
 b(7.768,1.941,13.284,1.676,1.817,.068,paper);
 for(const [i,t]of ['北 平 中 國 話 劇 社','現 代 青 年','五 幕 話 劇','一 月 卅 一 日'].entries())
  h.sign(7.768,2.537-i*.383,13.331,1.439,i===1?.286:.141,t,i===1?red:ink);
 close(h,'playbill','戏单',7.767,14.651,'翻阅戏单','演出日期与剧名参考虹口图书馆资料，戏单版式为推绘。',[7.663,1.986,15.279],[7.768,1.955,13.284],56);
 close(h,'balcony','楼厅',.06,9.374,'从楼厅看舞台','从楼厅前沿俯瞰池座和台口。',[.78,6.707,9.416],[0,4.51,-10.238],53);
 close(h,'raise','开幕排练',0,-7.821,'开幕看布景','演示开幕和换景。台上用的是原创客厅布景。',[0,2.316,5.594],[0,5.019,-11.047],44);
 close(h,'stageLight','脚灯',6.238,-8.347,'查看台口脚灯','暖色脚灯沿舞台排布。',[7.158,1.92,-8.318],[4.022,1.237,-10.043],43);
}
const maroonShade=0x6f181e,ink=0x201e1b;
function railing(h,x,z,width,y){
 for(const j of [0,.943])h.box(x,y+j,z,width,.084,.082,walnut,'wood');
 for(let i=-10;i<=10;i++)h.box(x+i*(width-.124)/20,y+.481,z,.042,.967,.059,tea);
}
export function ohel(h){
 // Preserve the full double-height space between pillars. The gallery
 // is seen from the hall, not an additional modern exhibition floor.
 shell(h,7.928,8.394,8.016,0xeedbc1);
 const b=h.box;h.pitch=.169;
 for(const s of sides){
  b(s*6.346,4.026,0,2.687,.248,16.272,walnut,'wood');
  for(const Z of [-5.321,0,5.321]){
   const x=s*4.98;
   h.cyl(x,1.997,Z,.15,4.02,stone,'marble',18);
   for(const y of [.218,.449,3.649,3.811]){
    h.cyl(x,y,Z,.28,.144,ivory,'marble',16);
    h.cyl(x,y+.091,Z,.238,.056,brass,'metal',16);
   }
   h.solid(x,Z,.556,.556);
   const glass=h.night?0x324453:0xf1e4bf;
   for(const y of [2.281,6.016]){
    b(s*7.693,y,Z,.122,2.631,2.498,walnut);
    b(s*7.61,y,Z,.051,2.482,2.356,glass,h.night?'paint':'glow');
    for(const a of [-1,0,1])b(s*7.56,y,Z+a*.587,.071,2.501,.067,tea);
    for(const a of [-.627,.627])b(s*7.56,y+a,Z,.068,.067,2.363,tea);
   }
  }
  for(let i=-22;i<=22;i++)b(5.007*s,4.601,i*.364,.062,1.01,.057,walnut);
  b(5.007*s,5.12,0,.123,.1,16.199,tea);
  for(let j=0;j<8;j++){
   const z=5.338-j*1.299,x=2.764*s;
   b(x,.493,z,3.284,.077,.548,tea,'wood');
   b(x,.816,z+.257,3.284,.61,.092,walnut,'wood');
   b(x,1.148,z+.251,3.326,.071,.139,sand,'wood');
   for(const k of sides)b(x+1.426*k,.256,z,.111,.462,.448,walnut);
   h.solid(x,z,3.329,.632);
  }
  for(let j=0;j<3;j++)b(2.876*s,6.977-j*.138,-7.918,.482+j*.217,.188,.677,brass);
  b(s*2.833,3.56,-7.867,.596,6.415,.619,tea,'wood');
 }
 b(0,4.03,6.994,10.167,.246,2.192,walnut);
 railing(h,0,5.944,10.028,4.155);
 b(0,3.118,-7.992,5.311,5.894,.383,walnut,'wood');
 for(let i=-9;i<=9;i++)h.cyl(i*.236,3.144,-7.675,.162,5.271,i%2?blue:sea,'velvet',8);
 for(const y of [.743,5.59])b(0,y,-7.491,4.562,.08,.098,brass);
 b(0,6.026,-7.374,6.023,.256,.8,sand);
 for(let i=0;i<6;i++){
  const a=i*pi/3;
  h.rod([.64*Math.cos(a),6.912+.64*Math.sin(a),-7.572],
   [.64*Math.cos(a+2*pi/3),6.912+.64*Math.sin(a+2*pi/3),-7.572],.03,brass);
 }
 desk(h,0,-6.135,1.921,.993,1.134);
 b(0,1.19,-6.14,1.25,.115,.697,walnut,'wood');
 b(0,1.264,-6.14,1.19,.049,.636,paper);
 b(0,1.305,-6.14,.026,.032,.639,sand);
 for(const s of sides)for(let j=0;j<6;j++)b(s*.286,1.301,-6.359+j*.079,.394,.013,.018,ink);
 for(const Z of [-3.541,1.6,5.175]){
  h.rod([0,7.848,Z],[0,6.577,Z],.037,brass);
  for(let j=0;j<8;j++){
   const a=pi*j/4,x=Math.cos(a)*.967,z=Z+Math.sin(a)*.967;
   h.rod([0,6.58,Z],[x,6.116,z],.032,brass);bulb(h,x,5.993,z,.126,.67);
  }
 }
 close(h,'hallEntry','中厅',0,6.391,'看礼堂全景','1927年，俄侨犹太社群将原有住宅改作会堂。',[.36,1.765,7.263],[0,3.472,-4.716],58);
 close(h,'pillars','廊柱',5.87,2.63,'看楼廊支柱','柱列支撑楼廊，中央留出通高的空间。',[6.342,1.496,3.712],[4.748,2.685,-1.465],54);
 close(h,'reading','读经台',0,-5.07,'看木制读经台','木作、帷幔和书页均为示意。',[.585,1.893,-4.524],[0,1.162,-6.216],43);
 close(h,'gallery','楼廊',-6.172,-1.934,'抬头看楼廊','从中厅回看楼廊、窗格与吊灯。',[-1.153,2.138,-6.174],[1.022,4.729,5.742],61);
}
const stone=0xe6d6b6;


function baskets(h,x,z,y,fruit){
 const b=h.box;
 for(let k=-2;k<=2;k++){
  const X=x+1.014*k,c=fruit?[0xd69933,0xa2381c,0xb48127,0x849039,0xda972a][k+2]:k%2?0x577538:0x729145;
  h.cyl(X,y+.132,z,.452,.293,tea,'wood',14,.536);
  for(const d of [.13,.198,.29])h.cyl(X,y+d,z,.442+d*.36,.022,sand,'paint',14);
  for(let j=0;j<18;j++){
   const t=j*2.393,r=Math.sqrt(j)*.103;
   if(fruit)h.ball(X+r*Math.cos(t),y+.435-r*.33,z+r*Math.sin(t),.118,.116,.11,c,'paint',8);
   else{
    const p=[X+r*Math.cos(t),y+.236,z+r*Math.sin(t)];
    h.rod(p,[p[0]+.073,p[1]+.212,p[2]],.047,ivory);
    h.ball(p[0]+.084,p[1]+.284,p[2],.085,.165,.096,j%3?c:0x346240,'paint',6);
   }
  }
  b(X,y+.153,z+.51,.533,.227,.032,paper);
 }
}
function fish(h,x,z,y){
 for(let i=-3;i<=3;i++){
  const X=x+i*.59,Z=z+Math.sin(i*4)*.108;
  h.ball(X,y,Z,.161,.088,.427,i%2?0x879f94:0xa5b7bb,'metal',11);
  for(const s of sides){
   h.ball(X+.091*s,y+.034,Z+.284,.032,.034,.032,black);
   h.rod([X,y,Z-.36],[X+s*.122,y,Z-.524],.064,0x637982,'paint',6,.026);
  }
  h.rod([X,y+.081,Z+.164],[X,y+.059,Z-.222],.032,0x486361);
 }
}
export function shenMarket(h){
 shell(h,10.994,11.82,6.416,0xd0b48e);
 const b=h.box;
 for(let j=-3;j<=3;j++){
  const z=j*3.32;
  b(0,5.483,z,21.562,.178,.19,iron);
  for(const s of sides){
   h.rod([10.612*s,5.393,z],[6.73*s,6.326,z],.131,iron);
   b(9.648*s,3.088,z,.213,6.369,.272,jade);
   h.solid(9.648*s,z,.347,.37);
   b(10.671*s,3.491,z,.193,2.842,2.959,tea);
   b(10.537*s,3.491,z,.086,2.668,2.832,h.night?blue:paper,h.night?'paint':'glow');
   for(let a=-1;a<=1;a++)b(10.482*s,3.491,z+.654*a,.093,2.682,.065,tea);
  }
 }
 for(const s of sides)for(const j of [-1,0,1]){
  const x=s*5.232,z=j*6.475;
  desk(h,x,z,5.9,1.654,.884,tea);
  b(x,.92,z,5.924,.107,1.68,0xb4a78f);
  for(const a of sides){
   b(x+a*2.777,2.117,z,.179,4.416,.181,walnut);
   b(x+a*1.44,.475,z+.41,2.357,.84,.693,sand,'wood');
   for(let i=-3;i<=3;i++)b(x+a*1.44+.309*i,.485,z+.773,.07,.743,.063,tea);
  }
  const veg=s<0&&j>=0||s>0&&j<0;
  const name=veg?j?'菜 蔬':'果 鮮':j<0?'行 米':j?'賬 會':'魚 鮮';
  plaque(h,x,3.181,z+.103,3.047,name,veg?jade:blue);
  b(x,3.883,z,5.979,.14,.183,walnut);
  for(const a of sides)bulb(h,x+a*1.573,3.163,z+.4,.742,.84);
  h.actor((s===1?10:3)+j*2,x+.357,z-1.559,0,'clerk');
  if(veg)baskets(h,x,z,.995,j===0);
  else if(!j){
   b(x,1.051,z,4.136,.127,1.162,0x526e77,'metal');fish(h,x,z,1.184);
  }else if(j<0){
   for(let k=-3;k<=3;k++){
    h.cyl(x+k*.73,1.163,z,.34,.369,tea);
    h.ball(x+k*.73,1.366,z,.293,.096,.304,paper,'paint',9);
   }
  }
 }
 const X=4.691,Z=6.477;
 b(X,1.076,Z,1.39,.171,.742,jade,'metal');
 h.rod([X,1.084,Z],[X,1.791,Z],.058,brass);
 moving(h,X,1.79,Z,k=>{
  k.box(0,0,0,1.721,.071,.085,iron);
  for(const s of sides){
   for(const t of sides)k.rod([s*.793,0,0],[s*.793,-.354,t*.217],.014,brass);
   k.cyl(s*.794,-.368,0,.317,.062,brass,'metal',20);
   if(s<0)k.cyl(-.793,-.294,0,.082,.114,iron,'metal');
   else k.ball(.79,-.258,0,.139,.123,.137,0xd39229);
  }
 },(o,t,dt,state)=>{o.rotation.z=state.activity==='payment'?.18*Math.exp(-1.177*state.elapsed)*Math.cos(7*state.elapsed):0;});
 for(let j=0;j<4;j++)h.cyl(6.068+j*.235,1.047,Z,.101,.142-j*.023,brass,'metal');
 plaque(h,0,4.251,-11.436,7.6,'場 菜 小 路 山 舟',jade);
 clock(h,0,2.783,-11.47,.833);
 for(const [id,name,goods,x,z]of [['greens','菜摊','青菜',-5.232,6.475],['fruit','果摊','鲜果',-5.232,0],['fish','鱼摊','鲜鱼',5.232,0]]){
  close(h,id,name,x,z+1.834,'选购'+goods,'把'+goods+'放入提篮，再到会账处。',[x+.718,2.188,z+2.718],[x,1.267,z],46,{
   use({inspect,book,receipt}){
    inspect();
    const list=book.basket??(book.basket=new Set());
    list.add(goods);receipt('舟 山 路　·　提 籃',goods+'　一份',list.size+' 种货品已选，可到会账处过秤');
   }
  });
 }
 close(h,'payment','会账处',X,8.528,'过秤会账','选好货品，在柜上过秤。',[X+.411,1.852,8.972],[X,1.542,Z],43,{
  use({inspect,book,receipt}){
   inspect();
   const list=book.basket;
   if(!list?.size){receipt('小 菜 場','提篮还是空的','先去菜摊、果摊或鱼摊选购');return;}
   book.marketSlip=[...list];list.clear();
   receipt('舟 山 路　·　遊 戲 擬 單',book.marketSlip.join('　'),'已过秤会账');
  }
 });
}
