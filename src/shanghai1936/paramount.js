import {shell,landing,close,plaque} from './east-rooms.js';
import {bulb,clock,counterLamp,desk,pot,teapot,sides,stop,moving,black,walnut,ivory,brass} from './fittings.js';

const pi=Math.PI,cream=0xe9d3aa,paper=0xffefd0,ink=0x171818,oak=0x633a28,wood=0x3c1c18,amber=0xdfac4a,
 red=0x7b161f,wine=0x491319,petrol=0x173c3c,green=0x234d39;
function chandelier(h,x,y,z,r,length){
 h.rod([x,y,z],[x,y+length,z],.026*r,brass,'metal');
 for(let i=0;i<3;i++){
  const R=r*(1-.278*i),Y=y-.393*i*r;
  h.cyl(x,Y,z,R,.056*r,brass,'metal',28);
  for(let j=0;j<16;j++){
   const t=pi*j/8;
   h.ball(x+R*.92*Math.sin(t),Y-.213*r,z+R*.92*Math.cos(t),r*.071,r*.192,r*.071,0xffd891,'glow',6);
  }
  h.cyl(x,Y-.191*r,z,R*.848,.344*r,0xffdfa0,'glow',16);
 }
 h.ball(x,y-1.288*r,z,.212*r,.218*r,.211*r,ivory,'glow');
}
function panel(h,x,y,z,W,H,paint){
 const b=h.box;
 b(x,y,z,W,H,.154,paint);
 for(const s of sides){
  b(x+s*(W-.161)/2,y,z+.081,.058,H-.17,.082,brass,'metal');
  b(x,y+s*(H-.162)/2,z+.081,W-.144,.057,.082,brass,'metal');
 }
}
function foyer(h){
 const b=h.box;
 shell(h,11.08,9.967,4.603,0xbe9c7c);
 h.title='百乐门 · 门厅';
 for(let j=-6;j<=6;j++)for(let k=-5;k<=5;k++){
  if((j+k)%2)continue;
  b(j*1.65,.005,k*1.659,1.634,.014,1.644,0x695345,'marble');
 }
 b(0,.015,1.073,3.696,.018,16.929,wine,'velvet');
 for(const s of sides){
  b(s*1.702,.026,1.073,.061,.012,16.927,brass);
  b(s*4.181,2.262,-3.481,4.129,4.611,.739,cream,'marble');
  b(s*2.073,2.166,-5.821,.418,4.32,4.938,oak,'wood');
  b(s*3.961,1.772,-3.076,2.103,3.542,.135,ink);
  panel(h,s*3.961,1.393,-2.976,1.919,2.127,s<0?red:petrol);
  h.sign(s*3.961,1.668,-2.877,1.693,.437,'PARAMOUNT',paper,null);
  h.sign(s*3.961,1.007,-2.877,1.469,.475,s<0?'場 舞':'店 飯',amber,null);
  pot(h,s*2.727,.01,-2.264,.361);
  h.solid(s*4.184,-6.001,4.227,6.333);
  for(let j=-3;j<4;j++){
   const x=s*7.978,z=j*1.044+.751;
   b(x,2.139,z,.195,4.233,.134,brass,'metal');
  }
 }
 b(0,4.139,-3.276,12.38,.897,.964,walnut,'wood');
 plaque(h,0,4.04,-2.741,4.437,'PARAMOUNT',ink);
 // Ascending marbled return, modelled after the photographed staircase.
 for(let j=0;j<12;j++){
  const z=-3.87-.356*j,Y=.167*(j+1);
  b(0,Y/2,z,3.975,Y,.367,cream,'marble');
  b(0,Y+.007,z,3.026,.04,.362,red,'velvet');
  b(0,Y+.021,z+.17,3.148,.038,.041,brass,'metal');
 }
 b(0,1.007,-8.549,4.351,2.029,1.776,oak);
 for(const s of sides)h.rod([s*1.867,1.053,-3.681],[s*1.867,3.028,-7.915],.057,brass,'metal');
 for(let j=0;j<6;j++)b(-1.875-j*.212,2.138+j*.197,-8.51,.261,.212,1.63,wood);
 h.solid(0,-6.501,4.206,5.61);
 desk(h,-6.991,2.774,4.422,1.057,1.109);
 counterLamp(h,-8.328,1.109,2.792);
 for(let j=0;j<6;j++)b(-6.914+.076*j,1.145+.005*j,2.854,.481,.013,.277,paper);
 h.actor(4,-6.074,1.593,.142);
 b(8.308,1.019,3.33,4.5,2.051,1.261,walnut,'wood');
 h.solid(8.308,3.33,4.628,1.412);
 for(let i=0;i<11;i++){
  const x=6.366+i*.373;
  b(x,2.782,3.015,.066,1.601,.072,brass);
  h.ball(x,3.31,3.137,.103,.075,.135,brass);
  if(i%3)b(x,2.638,3.211,.346,1.125,.313,[wine,teal,ink][i%3],'velvet');
 }
 h.sign(8.375,1.688,3.988,3.571,.593,'處 帽 衣',paper,wood);
 chandelier(h,0,3.959,2.091,.715,.67);
 h.lamp(0,3.478,1.696,0xffd799,39,13);
 stop(h,'admit','舞券',-6.336,4.301,'留一张入场券','柜台上备有当晚的纪念舞券。',[-6.592,1.155,2.782],{
  use:({book,receipt})=>{book.paramount=true;receipt('PARAMOUNT BALLROOM　·　遊 戲 擬 券','百樂門　舞場入場券','民國廿五年　·　夜場　·　上樓入席');}
 });
 close(h,'cloak','衣帽间',7.812,4.943,'看衣帽寄存架','衣帽可在门厅寄存，旁边是通往舞场的楼梯。',[5.443,1.574,6.359],[8.438,2.256,3.274],58);
 landing(h,'up','上舞场',0,-2.573,'沿红毯上二楼',2,0,15.863,[0,2.178,-7.64]);
}
const teal=0x2a5857;
function podium(h){
 const b=h.box;
 b(0,.369,-17.284,16.012,.74,5.187,wood,'wood');
 b(0,.752,-17.284,16.134,.131,5.297,walnut,'wood');
 for(const y of [.33,.713])b(0,y,-14.661,16.138,.055,.071,amber,'metal');
 for(let j=0;j<38;j++)b(-7.522+j*.407,4.295,-19.511,.44,8.593,.735,j%2?wine:red,'velvet');
 for(const s of sides)for(let j=0;j<7;j++)
  h.cyl(s*(5.994+j*.437),4.271,-15.16-.291*j,.362,8.573,j%2?red:wine,'velvet',10);
 b(0,4.672,-18.967,7.108,4.18,.397,teal);
 for(let j=0;j<18;j++){
  const t=pi*j/17;
  h.rod([0,2.688,-18.735],[3.42*Math.cos(t),2.674+3.793*Math.sin(t),-18.742],.034,brass,'metal');
 }
 h.sign(0,4.31,-18.559,6.541,.957,'P A R A M O U N T',ivory,ink);
 for(let j=-2;j<=2;j++){
  const x=j*2.587;
  h.ball(x,7.846,-15.441,1.652,1.098,.287,red,'velvet');
  for(let i=-8;i<8;i++){
   const p=i=>[x+i*.178,7.457-.792*Math.cos(i*.181),-15.097];
   h.rod(p(i),p(i+1),.034,brass);
  }
 }
 // Upright, brass section and trap set.
 b(-3.284,1.461,-16.941,2.438,1.347,.636,ink,'wood');
 b(-3.281,1.503,-16.463,2.413,.088,.459,wood);
 for(let i=0;i<37;i++){
  const x=-4.302+i*.057;
  b(x,1.556,-16.464,.053,.066,.358,ivory);
  if(![0,3].includes(i%7))b(x,1.609,-16.504,.028,.063,.233,black);
 }
 b(-3.43,1.235,-15.896,1.257,.101,.399,wood);
 h.actor(3,-3.361,-15.922,pi,'piano',.821);
 for(const x of [2.64,3.876]){
  h.cyl(x,1.312,-16.295,.308,.873,wine,'metal',20);
  h.cyl(x,1.784,-16.295,.317,.047,cream,'paint',20);
  h.cyl(x,1.567,-16.896,.037,1.535,brass);
  h.cyl(x,2.337,-16.896,.467,.046,brass,'metal',24,.14);
 }
 h.rod([3.247,1.267,-16.644],[3.247,1.267,-15.877],.461,wood,'paint',24);
 h.rod([3.247,1.267,-15.877],[3.247,1.267,-15.851],.409,cream,'paint',24);
 h.actor(10,3.219,-17.171,0,'drums',.819);
 h.actor(1,-1.414,-16.43,.177,'music',.821);h.actor(15,.41,-15.578,-.302,'sax',.821);
 h.actor(7,1.619,-16.179,-.36,'music',.821);
 for(const x of [-1.532,1.616]){
  h.cyl(x,1.324,-15.551,.024,1.049,brass);
  panel(h,x,1.878,-15.552,.792,.479,ink);
 }
}

// This is the hall span, not a forty metre-wide clear floor. Inset a
// rounded parquet field and four rows of backlit frosted glass panels.
function floor(h){
 const b=h.box;
 b(0,-.081,0,20.7,.161,40,wood,'wood');
 const shades=[0xa46235,0x944e29,0xb97540,0xb06a39];
 for(let i=-27;i<=27;i++){
  const x=i*.212,d=7.027+Math.sqrt(5.882**2-x*x);
  b(x,.009,0,.208,.023,d*2,shades[(i+28)%4],'wood');
 }
 const tones=[0xd29e5a,0x9c562c,0xe0b776,0x805134],lights=[0xb27a40,0x683b35,0xae744b,0x804326];
 for(let j=0;j<10;j++){
  const R=5.853+j*.154,c=j<6?tones[j%4]:lights[j%4],mat=j<6?'paint':'glow';
  for(const s of sides){
   for(let k=0;k<24;k++)b(s*(R+.074),.011,-6.723+k*.585,.148,.026,.565,c,mat);
   for(let k=0;k<38;k++){
    const pt=(i,r)=>[r*Math.cos(i*pi/38),.025,s*(7.017+r*Math.sin(i*pi/38))];
    h.quad(pt(k,R),pt(k+.979,R),pt(k+.979,R+.148),pt(k,R+.148),c,mat);
   }
  }
 }
}
function balcony(h){
 const b=h.box;
 b(0,4.401,15.968,20.614,.413,8.05,wood,'wood');
 for(const s of sides){
  b(9.05*s,4.402,-1.473,2.516,.412,26.908,wood,'wood');
  for(const y of [4.237,4.592,5.662]){
   b(7.784*s,y,-1.474,.134,.085,26.94,brass,'metal');
   if(s>0)b(0,y,11.977,15.585,.1,.134,brass,'metal');
  }
  for(let j=0;j<83;j++)b(7.772*s,5.117,-14.725+j*.322,.052,1.091,.057,brass,'metal');
  for(let j=0;j<9;j++){
   const z=-13.175+3.298*j;
   b(10.051*s,4.348,z,.481,8.776,.497,walnut,'wood');
   for(const y of [1.861,6.38]){
    b(10.204*s,y,z+1.539,.213,3.661,2.859,wine,'velvet');
    b(10.007*s,y,z+1.539,.212,2.979,2.112,0x453338,'mirror');
    for(const u of [.431,2.621])b(9.858*s,y,z+u,.149,2.976,.089,brass,'metal');
   }
   for(const y of [3.053,7.13]){
    h.cyl(s*9.517,y,z,.16,1.23,0xffbb69,'glow',8);
    for(const k of sides)h.cyl(s*9.517,y+k*.578,z,.19,.128,brass);
   }
  }
  for(let j=0;j<7;j++){
   const z=j*3.78-11.442,x=8.674*s;
   b(9.598*s,.694,z,.817,1.4,3.736,wine,'velvet');
   b(9.171*s,.427,z,.787,.296,3.687,red,'velvet');
   h.cyl(x,.417,z,.067,.819,brass);
   h.cyl(x,.839,z,.605,.084,paper,'paint',24);
   h.cyl(x,1.063,z,.038,.383,amber);
   h.cyl(x,1.286,z,.128,.267,0xffac62,'glow',10,.067);
   for(const k of sides){
    h.cyl(x,.483,z+k,.34,.12,red,'velvet');
    h.cyl(x,.239,z+k,.054,.451,brass);
   }
   if(j%2)h.actor((j+(s>0?2:3))%16,x,z+1,pi,'audience');
  }
 }
 for(let j=-23;j<=23;j++)b(j*.333,5.095,11.961,.052,1.11,.055,brass,'metal');
 b(0,4.635,16.031,11.029,.061,6.704,0xb77538,'wood');
 for(let j=-12;j<=12;j++)b(j*.413,4.672,16.043,.017,.018,6.618,amber);
 for(const s of sides)for(const j of [0,1]){
  b(6.871*s,5.223,15.573+j*2.199,.754,1.26,1.83,wine,'velvet');
  b(6.471*s,4.988,15.573+j*2.199,.502,.388,1.681,red,'velvet');
 }
}
function hall(h){
 const b=h.box;
 h.width=10.112;h.depth=19.786;h.pitch=.131;h.score='paramount';
 floor(h);balcony(h);podium(h);
 for(const s of sides){
  b(10.348*s,4.481,0,.259,9.128,40,wood);
  b(0,4.487,s*19.956,20.678,9.141,.171,wood);
 }
 for(let j=0;j<7;j++){
  const x=2.696*j-8.088;
  b(x,6.783,19.791,2.412,3.76,red);
  for(const s of sides)b(x+1.154*s,6.783,19.684,.051,3.738,.063,brass);
 }
 b(0,9.157,0,20.711,.263,40.41,oak);
 for(let j=-2;j<=2;j++){
  const z=j*7.544;
  b(0,8.889,z,20.418,.352,7.026,wood,'wood');
  b(0,8.828,z,17.915,.538,6.031,0x84512d);
  for(const s of sides){
   b(8.903*s,8.553,z,.137,.182,5.84,amber);
   b(0,8.583,z+2.967*s,17.797,.147,.133,amber);
   b(s*9.297,8.585,z,.103,.136,6.663,0xffbe64,'glow');
  }
  for(let k=-4;k<=4;k++)b(k*1.771,8.525,z,.036,.145,5.831,brass);
  if(Math.abs(j)<2)chandelier(h,0,7.227,z,1.098,1.843);
 }
 for(const z of [-13,1.494,14])h.lamp(0,5.592,z,z<0?0xffbd96:0xffd69a,81,18);
 if(h.level===2){
  h.title='百乐门 · 二楼大舞场';h.entry=15.862;
  h.solid(0,-17.329,20.618,5.421);
  for(const s of sides)h.solid(9.133*s,0,2.686,39.842);
  landing(h,'lobby','回门厅',0,18.193,'回门厅',1,0,-1.632,[0,1.821,19.8],0);
  stop(h,'dance','舞池',0,1.258,'与舞伴共舞','在拼花木地板上跟随乐队跳舞。',[0,1.5,-14.77]);
  stop(h,'tune','点曲',.164,-12.444,'请乐队换一首','两支原创舞曲，轻快与舒缓交替。',[0,2.731,-16.726]);
  close(h,'band','乐台',3.667,-11.944,'近看乐队','钢琴、萨克斯和鼓手在帷幕前演奏。',[2.87,1.947,-10.136],[0,1.992,-16.242],53);
  close(h,'parquet','拼花地板',-6.493,5.291,'看木拼花和玻璃灯带','弹性木地板拼出直线与弧形，磨砂玻璃下藏着彩色灯泡。',[-6.56,1.419,8.625],[-5.899,.002,10.463],68);
  landing(h,'loft','上回马廊',6.593,15.948,'上三楼回马廊',3,7.739,14.18,[8.866,4.975,16.103]);
 }else{
  h.title='百乐门 · 三楼回马廊';h.elevation=()=>4.61;
  h.spawn={x:7.739,z:14.18,heading:pi};
  h.access=(x,z,r)=>z> -14.121+r&&(z>12.142+r||Math.abs(x)>7.943+r);
  for(const s of sides)h.solid(s*6.688,16.676,1.293,4.348);
  landing(h,'down','回舞场',7.931,16.629,'回二楼大舞场',2,5.971,14.93,[8.339,5.964,18.976]);
  close(h,'rail','回马廊',.082,13.326,'从栏边看大舞场','沿两侧回廊可以一直望到尽头的乐台。',[3.944,6.357,12.217],[-.751,1.713,-4.327],62);
  close(h,'small','金光小舞池',-4.236,16.338,'看金光小舞池','三楼另有小舞池，地板和座席依同期资料推绘。',[-6.256,6.541,13.11],[0,5.321,16.774],69);
  close(h,'lamps','吊灯',8.845,.332,'近看枝形吊灯','从上层看分层吊灯和天花格栅。',[8.573,6.084,.564],[0,6.785,0],53);
 }
}
export function paramount(h){
 if((h.level??1)===1)foyer(h);
 else hall(h);
}

// The hotel photograph gives a vocabulary of fluted pilasters, pendants,
// dark panelling and gilded mirrors. The banquet layout is interpretive.
function bouquet(h,x,y,z,k){
 h.cyl(x,y+.127,z,.132,.252,ivory,'paint',10,.078);
 for(let j=0;j<9;j++){
  const t=2.4*j+k,u=x+.164*Math.sin(t),v=z+.164*Math.cos(t),Y=y+.44+.077*Math.sin(j*4);
  h.rod([x,y+.162,z],[u,Y,v],.015,green);
  h.ball(u,Y,v,.089,.074,.095,[red,0xe09980,paper][j%3]);
 }
}
function dinner(h,x,z,k){
 const b=h.box;
 h.solid(x,z,3.638,3.638);
 h.cyl(x,.375,z,1.163,.742,ivory,'paint',32,1.081);
 h.cyl(x,.762,z,1.139,.047,paper,'paint',32);
 h.cyl(x,.796,z,.591,.019,red,'velvet',24);
 bouquet(h,x,.805,z,k);
 for(let i=0;i<8;i++){
  const t=i*pi/4,c=Math.cos(t),s=Math.sin(t);
  const X=x+1.43*s,Z=z+1.43*c;
  b(X,.481,Z,.573,.099,.552,red,'velvet',t);
  b(x+1.725*s,.957,z+1.725*c,.583,.514,.084,oak,'wood',t);
  for(const j of sides)for(const l of sides)b(X+j*.242*c+l*.219*s,l>0?.57:.23,Z-j*.242*s+l*.219*c,.054,l>0?1.139:.469,.059,wood,'wood',t);
  const u=x+.887*s,v=z+.887*c;
  h.cyl(u,.802,v,.164,.034,ivory,'paint',14);
  b(u,.832,v,.128,.035,.226,red,'velvet',t);
  for(const j of sides)b(u+.208*c+j*.013*c,.805,v-.208*s-j*.013*s,.011,.016,.271,ink,'wood',t);
  const m=x+.687*s-.156*c,n=z+.687*c+.156*s;
  h.cyl(m,.852,n,.024,.121,brass,'metal');
  h.cyl(m,.939,n,.043,.095,0xe8c393,'paint',8,.068);
 }
}
export function burlington(h){
 shell(h,11.606,16.278,6.362,0xaf7654);
 h.title='沧洲饭店 · 喜筵';
 const b=h.box;
 b(0,.009,-.345,3.355,.022,30.998,red,'velvet');
 for(const s of sides){
  for(const x of [1.464,1.582])b(s*x,.024,-.345,.034,.012,30.998,amber);
  // Guests arrive through a short vestibule separated from the tables.
  b(s*7.625,3.081,8.041,7.499,6.162,.33,0x90654b);
  h.solid(s*7.625,8.041,7.499,.48);
  panel(h,7.257*s,3.111,8.234,5.402,4.487,walnut);
  panel(h,7.257*s,3.188,8.412,4.237,3.112,0x617175);
  for(const z of [-14.761,-10.242,-5.795,-1.342,3.165,7.677,12.265]){
   const x=10.955*s;
   b(x,3.012,z,.641,6.024,.781,cream);
   for(let i=-2;i<=2;i++)b(x-.341*s,3.179,z+.142*i,.038,4.577,.056,ivory);
   for(const y of [.191,.732,5.482,5.856,6.091])b(x,y,z,.983,.204,1.169,y===5.482?brass:cream);
   if(z<7){
    b(11.161*s,3.126,z+2.287,.126,3.418,2.672,0x384753);
    for(let i=-2;i<=2;i++)b(11.069*s,3.126,z+2.287+.648*i,.14,3.436,.053,cream);
    for(const y of [1.398,3.606,4.826])b(11.054*s,y,z+2.287,.158,.089,2.672,cream);
    for(const j of sides)b(10.893*s,3.112,z+2.287+1.387*j,.423,3.811,.546,wine,'velvet');
   }
  }
  for(const z of [-7.771,-1.897,4.056])dinner(h,5.461*s,z,s+z);
  pot(h,s*3.511,0,9.348,.425);
  pot(h,s*4.477,.36,-13.791,.542);
  h.solid(3.511*s,9.348,.935,.935);
  for(let i=-2;i<=2;i++)b(s*3.808+.111*i,2.712,8.084,.141,5.524,.766,cream);
  h.solid(3.808*s,8.084,.757,.766);
  for(let i=0;i<5;i++)b(s*(2.369+i*.313),2.847,-15.447,.411,5.677,.374+i*.063,i%2?red:wine,'velvet');
 }
 b(0,5.74,8.069,7.791,1.195,.621,cream);
 plaque(h,0,5.612,8.491,5.314,'BURLINGTON   HOTEL',wine);
 for(const z of [-9.121,-1.664,5.649,11.847])chandelier(h,0,5.281,z,.889,1.113);
 h.lamp(0,4.488,-8.375,0xffc375,58,15);
 h.lamp(0,4.321,10.862,0xffd298,47,13);
 b(0,.186,-14.145,15.162,.372,3.776,walnut,'wood');
 h.solid(0,-14.145,15.162,3.776);
 b(0,.088,-12.071,5.551,.176,.401,oak,'wood');
 h.solid(0,-12.071,5.55,.4);
 panel(h,0,2.992,-15.693,4.705,5.102,red);
 h.sign(0,3.596,-15.537,2.753,2.594,'囍',amber,red);
 desk(h,-6.833,10.802,5.28,1.018,1.012);
 counterLamp(h,-8.737,1.015,10.839);clock(h,-6.963,3.316,8.602,.782);
 for(let j=-2;j<=2;j++){
  b(-6.591+.501*j,1.032,10.826,.449,.04,.588,j===0?paper:red,'paint',j*.057);
  if(j)b(-6.591+.501*j,1.059,10.826,.082,.016,.295,amber);
 }
 bouquet(h,-4.771,1.012,10.806,1);
 desk(h,6.82,10.802,5.28,1.018,1.012);
 teapot(h,6.375,1.014,10.851);
 for(let j=0;j<4;j++){
  b(8.157,1.118+j*.213,10.796,1.228,.201,.675,red,'paint',j*.065);
  b(8.157,1.118+j*.213,10.796,.162,.213,.694,amber,'paint',j*.065);
 }
 bouquet(h,4.884,1.014,10.862,3);
 h.actor(5,-7.391,9.94,.346);h.actor(12,6.476,9.956,-.327);
 for(const [x,z] of [[-.52,-14.217],[.471,-14.115]]){
  b(x,.819,z,.574,.119,.573,red,'velvet');
  b(x,1.147,z-.257,.563,.728,.093,oak,'wood');
  for(const s of sides)for(const j of sides)b(x+.241*j,.573,z+.216*s,.056,.401,.057,oak,'wood');
 }
 h.actor(3,-.52,-14.217,.163,'audience',.375);h.actor(2,.471,-14.115,-.195,'audience',.375);
 h.actor(13,-7.964,-5.609,1.941);h.actor(4,7.446,2.546,-1.067);h.actor(10,-4.463,5.986,-2.842);
 desk(h,7.524,-11.414,2.497,1.181,.813);
 for(let j=0;j<4;j++){
  const r=.484-j*.095;
  h.cyl(7.515,.978+.321*j,-11.416,r,.322,paper,'paint',24);
  h.cyl(7.515,.889+.321*j,-11.416,r+.014,.043,red,'paint',24);
  for(let i=0;i<12;i++)h.ball(7.515+r*Math.sin(i*pi/6),1.093+.321*j,-11.416+r*Math.cos(i*pi/6),.038,.041,.039,ivory);
 }
 bouquet(h,7.515,2.097,-11.416,7);
 const a=[-2.137,1.218,-9.625];
 for(let j=0;j<3;j++)h.rod(a,[a[0]+.557*Math.cos(j*2.094),.016,a[2]+.557*Math.sin(j*2.094)],.035,oak,'wood');
 b(a[0],1.422,a[2],.484,.422,.333,walnut,'wood',-.48);
 for(let i=0;i<7;i++)b(a[0]+i*.019,1.415,a[2]-i*.035,.381-.018*i,.356-i*.014,.075,i%2?wood:ink,'paint',-.48);
 h.rod([-2.003,1.41,-9.871],[-1.94,1.41,-9.988],.089,brass,'metal');
 h.solid(a[0],a[2],1.143,1.112);
 stop(h,'register','签名簿',-6.287,12.368,'在来宾簿上留名','领取纪念喜帖。',[-6.384,1.129,10.835],{
  use:({book,receipt})=>{book.banquet=true;receipt('滄 洲 飯 店　·　遊 戲 擬 帖','敬備喜筵　恭候光臨',book.paramount?'席散後可攜舞券往百樂門':'民國廿五年　·　禮成入席');}
 });
 close(h,'tea','奉茶',6.061,12.317,'看青花茶盏与礼盒','来宾在前厅奉茶，礼盒叠放在一旁。',[5.526,1.416,11.751],[6.673,1.163,10.765],62);
 close(h,'table','喜筵',-3.192,-1.843,'入席看喜筵','八人一席，碟上的红餐巾和桌花与地毯相呼应。',[-3.212,1.485,-1.367],[-5.454,.992,-1.894],64);
 close(h,'group','合影',-.766,-9.65,'从照相机取景','从木制座机后看礼台上的合影。此处是婚宴情景推演。',[-1.892,1.499,-10.081],[0,1.763,-14.153],51);
 close(h,'cake','喜糕',7.405,-10.263,'近看四层喜糕','四层喜糕以绸带、糖花和鲜花装饰。',[6.554,1.748,-9.729],[7.488,1.731,-11.456],59);
}
