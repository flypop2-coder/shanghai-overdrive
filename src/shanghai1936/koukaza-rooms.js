import {moving,clock,desk,stop,counterLamp,brass,sides,walnut,ivory,pot} from './fittings.js';
import {shell,close,landing} from './east-rooms.js';
import {rose,archivolt} from './koukaza-tracery.js';
const pi=Math.PI,tau=2*pi,paper=0xffebc8,green=0x254837,ink=0x221f1b,onyx=0x221a15,wood=0x794628,
 brown=0x4e3021,burgundy=0x783429,blue=0x314965,cream=0xead0a2,stone=0xc4a783;
function globeLamp(h,x,y,z,s=1){
 h.cyl(x,y+.624*s,z,.029*s,1.281*s,brass,'metal');
 h.ball(x,y,z,.197*s,.237*s,.197*s,brass,'metal');
 for(let j=0;j<6;j++){
  const a=j*pi/3,u=x+.552*s*Math.sin(a),v=z+.552*s*Math.cos(a);
  h.rod([x,y,z],[u,y-.045*s,v],.027*s,brass,'metal');
  h.cyl(u,y-.063*s,v,.171*s,.124*s,brass,'metal');
  h.ball(u,y-.306*s,v,.173*s,.222*s,.173*s,ivory,'glow');
 }
}
// Branches and ochre/green glass above the two stair flights. No
// modern institution name or hall of portraits on the school walls.
function leaded(h,x,y,z){
 const b=h.box;
 b(x,y,z,3.384,3.779,.184,brown,'wood');
 for(let j=-3;j<=3;j++)for(let k=-4;k<=4;k++){
  b(x+.438*j,y+.383*k,z+.114,.404,.347,.039,k<=-3?(j%2?0x578667:0x437655):k===-2?0x9db985:j%2?0xeeb147:0xf8ce64,'glow');
 }
 for(let i=0;i<3;i++){
  const a=x-.81+i*.764;
  b(a,y,z+.178,.079,3.586,.142,ink);
 }
 for(let j=0;j<5;j++){
  const p=[x+.669-.15*j,y-1.332+.487*j,z+.177],q=[x+.52-.151*j,y-.846+.484*j,z+.184];
  h.rod(p,q,.121-.014*j,wood,'paint',7);
  const side=j%2?1:-1;
  const target=[x+side*(1.255-.067*j),q[1]+.413,z+.196];
  h.rod(q,target,.047,walnut,'paint',7);
  for(let k=0;k<7;k++){
   const a=2.39*k;
   h.ball(target[0]+Math.sin(a)*.194,target[1]-.154+Math.cos(a)*.206,z+.189,.091,.083,.043,k%2?burgundy:0xab4b29,'paint',6);
  }
 }
}
function folio(h,x,y,z){
 const b=h.box;
 b(x,y+.018,z,.852,.046,.578,burgundy,'velvet');
 for(const s of sides){
  b(x+s*.204,y+.048,z,.386,.033,.521,paper);
  for(let k=0;k<8;k++)b(x+s*.205,y+.066,z-.184+.052*k,.228+.099*Math.cos(k*1.91),.003,.006,brown);
 }
 b(x,y+.065,z,.023,.018,.527,walnut);
 h.cyl(x+.534,y+.092,z-.29,.089,.183,ink);
 h.cyl(x+.534,y+.192,z-.29,.072,.057,brass,'metal');
 h.rod([x+.457,y+.074,z+.271],[x+.243,y+.074,z-.157],.013,wood);
}
function classroom(h){
 shell(h,7.312,8.421,4.982,0xe3d0ac);
 const b=h.box;
 h.title='法童学校 · 楼上自然课';h.entry=6.827;
 for(let k=-15;k<=15;k++)b(0,.009,k*.541,14.397,.021,.529,k%3?0x936037:0x8a5536,'wood');
 for(let j=-2;j<=2;j++){
  const z=j*3.122;
  for(const s of sides){
   b(7.084*s,2.922,z,.113,2.854,2.771,walnut,'wood');
   for(let i=-1;i<=1;i++)for(let k=0;k<3;k++)b(6.993*s,1.975+k*.941,z+.851*i,.092,.865,.783,h.night?blue:k===2?0xd0d8c7:0x8faca0,h.night?'paint':'glow');
   b(6.937*s,1.432,z,.348,.127,2.897,stone);
  }
 }
 for(let i=0;i<4;i++)for(const s of sides){
  const z=-2.928+2.235*i,x=s*2.469;
  desk(h,x,z,3.091,.736,.772,wood);
  b(x,.464,z-.329,3.011,.513,.079,walnut,'wood');
  for(const t of sides){
   const a=x+t*.717;
   for(const k of sides)b(a+k*.408,.218,z+.721,.09,.463,.111,brown,'wood');
   b(a,.457,z+.721,1.086,.116,.465,wood,'wood');
   b(a,.768,z+.931,1.043,.241,.068,wood,'wood');
   for(const k of sides)b(a+k*.408,.634,z+.939,.056,.429,.066,ink,'metal');
   if(t===s||i===3)folio(h,a,.773,z);
   else b(a,.794,z,.551,.044,.351,blue,'velvet',.141);
  }
  h.solid(x,z+.782,2.901,.532);
 }
 b(0,2.677,-8.025,6.927,2.723,.139,brown,'wood');
 b(0,2.684,-7.944,6.619,2.463,.081,green);
 b(0,1.402,-7.859,6.946,.134,.298,wood);
 h.sign(-1.243,3.364,-7.891,3.433,.355,'LEÇON DE CHOSES',paper,green);
 h.sign(-1.182,2.479,-7.887,3.31,.346,'feuille   ·   tige   ·   fleur',ivory,green);
 h.sign(-1.276,1.858,-7.882,2.743,.292,'CHANGHAÏ   1936',paper,green);
 for(const s of sides)for(let i=0;i<15;i++){
  const pt=k=>[1.873+.532*s*Math.sin(pi*k/15)+.028*k,1.89+k*.113,-7.875];
  h.rod(pt(i),pt(i+1),.014,ivory);
 }
 h.rod([1.712,1.619,-7.886],[2.31,3.569,-7.886],.019,ivory);
 clock(h,0,4.446,-7.887,.316);
 desk(h,0,-6.277,3.292,1.037,.919,walnut);folio(h,-.282,.919,-6.179);
 counterLamp(h,-1.224,.921,-6.301);
 const stand=5.521;
 desk(h,stand,-6.119,2.666,1.26,.857);
 pot(h,6.074,.861,-6.143,.208);pot(h,4.893,.861,-6.21,.168);
 h.cyl(stand,.931,-6.168,.367,.122,brass,'metal');
 h.cyl(stand,1.332,-6.168,.319,.762,0xcde0da,'glass');
 h.ball(stand,1.754,-6.168,.319,.228,.319,0xcde0da,'glass');
 h.rod([stand,1.011,-6.138],[stand,1.712,-6.109],.014,green);
 for(let j=0;j<5;j++)h.ball(stand,1.116+.116*j,-6.154,.168,.044,.067,0x63814a);
 for(const z of [-4.19,2.27])globeLamp(h,0,3.734,z);
 h.actor(5,-4.516,-6.225,.682);h.lamp(0,3.311,-4.809,0xffe4b3,23,12);
 close(h,'board','黑板',.071,-4.537,'读法文板书','自然课展示叶、茎和花的词汇。板书内容为游戏创作。',[.013,1.927,-3.37],[0,2.724,-7.967],56);
 close(h,'openBook','课本',1.641,5.348,'看课桌与墨水瓶','双人木课桌上摊着课本、笔杆与小墨水瓶。',[1.457,1.583,4.949],[1.874,.81,3.764],56);
 close(h,'glassJar','标本',5.21,-4.663,'观察玻璃罩中的枝叶','自然课上用来观察叶形的枝条。把它记进观察册。',[5.441,1.688,-4.913],[5.554,1.349,-6.167],55,{
  use:({book,inspect})=>{book.leafLesson=true;inspect();}
 });
 stop(h,'exercise','交观察册',-2.559,-5.524,'交自然课观察册','在标本桌看过枝叶，再到讲台旁交作业。',[-.4,1.087,-6.189],{
  use:({book,receipt,message})=>{
   if(!book.leafLesson){message('先在标本桌看看枝叶');return;}
   book.nature=true;receipt('COLLÈGE　·　遊 戲 擬 件','自然課　·　觀察冊','枝葉已記下　·　可去園中看花');
  }
 });
 landing(h,'returnHall','回门厅',-3.376,6.629,'经楼梯回门厅',1,-2.814,-2.432,[-3.371,1.362,8.231],0);
}
export function college(h){
 if(h.level===2){classroom(h);return;}
 shell(h,8.354,9.813,7.227,0xefdebe);
 h.title='法童学校 · 楼梯厅';h.entry=7.883;h.pitch=.124;
 const b=h.box;
 for(let k=-6;k<=6;k++)for(let j=-5;j<=5;j++)
  b(j*1.482,.006,k*1.481,1.476,.018,1.477,(j+k)%2?0xd2b183:0xb89369,'marble');
 for(const s of sides){
  const x=4.911*s;
  leaded(h,x,4.327,-9.416);
  for(let i=0;i<16;i++){
   const y=(i+1)*.193,z=-3.952-i*.327;
   b(x,y/2,z,3.864,y,.349,wood,'wood');
   b(x,y+.015,z,2.815,.033,.352,burgundy,'velvet');
   for(const t of sides){
    b(x+1.253*t,y+.033,z,.08,.027,.344,brass);
    h.cyl(x+1.733*t,y+.496,z,.053,1.064,brown,'wood',7);
   }
  }
  for(const t of sides)h.rod([x+1.733*t,1.237,-3.876],[x+1.733*t,4.146,-8.914],.086,walnut,'wood');
  h.solid(x,-6.428,3.93,5.414);
  for(const z of [-2.565,3.077]){
   const u=2.118*s;
   h.cyl(u,3.478,z,.232,7.114,ivory,'marble',14);
   for(const y of [.219,.517,5.835,6.091,6.706])h.cyl(u,y,z,.368,.226,y<.7?walnut:stone,'paint',10);
   for(let i=0;i<4;i++){
    const a=i*pi/2,X=u+.523*Math.cos(a),Z=z+.523*Math.sin(a);
    h.rod([u,3.871,z],[X,4.266,Z],.047,brass,'metal');
    h.ball(X,4.437,Z,.152,.217,.152,ivory,'glow');
   }
   h.solid(u,z,.701,.701);
  }
  desk(h,6.47*s,3.578,2.391,1.25,.913);
  counterLamp(h,7.176*s,.915,3.578);folio(h,s*6.406,.916,3.741);
  pot(h,7.046*s,0,.416,.472);h.solid(7.046*s,.416,1.019,1.019);
  for(let i=0;i<4;i++){
   b(s*4.079,6.885,i*4.73-6.014,8.29,.421,.444,ivory);
   b(s*(1+i*2.113),6.93,0,.344,.381,19.57,cream);
  }
 }
 archivolt(h,0,-9.514,1.503,3.507,walnut,false);
 clock(h,0,5.523,-9.347,.646);
 for(const z of [-4.818,.265,5.31]){
  globeLamp(h,0,5.133,z,1.566);
  h.lamp(0,4.493,z,0xffdda9,35,12);
 }
 h.actor(4,6.121,2.391,.105);
 stop(h,'schedule','课表',6.297,4.919,'取自然课课表','今天的自然课在楼上，沿红色楼梯上楼。',[6.417,1.134,3.765],{
  use:({receipt})=>receipt('RUE VALLON　·　遊 戲 擬 件','自然課　·　一九三六','上樓　·　觀察植物標本')
 });
 close(h,'landing','彩窗',4.602,-2.934,'看楼梯间彩色玻璃','双色木扶手和花枝图案彩窗参考保留的细部。',[4.613,4.264,-6.579],[4.983,4.813,-9.361],58);
 close(h,'atrium','门厅',0,2.448,'仰望吊灯与横梁','立柱、壁灯和梁间的方格组成门厅上方的图案。',[.199,2.861,5.737],[0,5.009,-2.818],65);
 landing(h,'lesson','去上课',-4.91,-2.976,'上楼到自然课教室',2,0,6.742,[-4.911,4.356,-9.081]);
}

// The four spandrels between the drum and the nave are real surfaces.
// Keep the space below the cupola unobstructed all the way to the altar.
function nave(h,W,D,H,R,east){
 h.width=W-.203;h.depth=D-.21;h.entry=D-2.013;h.pitch=.154;
 const b=h.box,wall=east?0xd2b889:0xeadbc4,tint=east?blue:0x944e35;
 b(0,-.072,0,W*2,.144,D*2,stone,'marble');
 for(let i=-D+1;i<D;i++)for(let j=-W+1;j<W;j++)
  b(j,.005,i,.989,.019,.986,(Math.abs(j)===W-2||Math.abs(i)===D-2)?tint:(i+j)%2?0xd8c4a5:0xc0ae92,'marble');
 b(0,.017,0,2.286,.009,2*D-.624,burgundy,'velvet');
 for(const s of sides){
  b(s*1.057,.022,0,.066,.006,2*D-.602,brass);
  b(s*W,H*.497,0,.196,H*1.02,D*2,wall);
  b(0,H*.497,s*D,2*W,H*1.02,.199,wall);
  b(0,H,s*(R+D)/2,2*W,.201,D-R,ivory);
  b(s*(R+W)/2,H,0,W-R,.201,2*R,ivory);
  for(const y of [.577,1.22,H-.953,H-.777,H-.411]){
   b(s*(W-.14),y,0,.246,y<1?1.154:.123,D*2,y<2?walnut:tint);
   b(0,y,s*(D-.14),2*W,y<1?1.154:.123,.257,y<2?walnut:tint);
  }
  for(const k of sides){
   b((W-.226)*s,H/2,k*R,.366,H,.632,tint);
   b(k*R,H/2,s*(D-.209),.639,H,.426,tint);
   for(let j=0;j<5;j++){
    const y=2.34+j*(H-4.8)/4;
    b((W-.421)*s,y,k*R,.083,.177,.531,brass);
    b(k*R,y,s*(D-.445),.537,.175,.08,brass);
   }
  }
  b(.828*s,1.667,D-.268,1.649,3.334,.208,wood,'wood');
  for(let i=0;i<3;i++)b(.832*s,.642+1.012*i,D-.399,1.33,.819,.135,brown,'wood');
  b(.15*s,1.38,D-.492,.062,.535,.177,brass,'metal');
 }
 const foot=H-.098,rise=east?R*.995:R*.642;
 const sphere=(i,k)=>[R*Math.cos(pi*k/24)*Math.cos(tau*i/48),foot+rise*Math.sin(pi*k/24),R*Math.cos(pi*k/24)*Math.sin(tau*i/48)];
 const corner=i=>{const [x,y,z]=sphere(i,0),m=R/Math.max(Math.abs(x),Math.abs(z));return [x*m,y,z*m];};
 for(let i=0;i<48;i++){
  h.quad(corner(i),corner(i+1),sphere(i+1,0),sphere(i,0),wall);
  for(let k=0;k<12;k++){
   const p=sphere(i,k),q=sphere(i+1,k),a=sphere(i,k+1);
   h.quad(p,q,sphere(i+1,k+1),a,k===1||k===9?brass:k===0||k===10?tint:east?k%2?0x283f61:0x314a6b:Math.floor(i/3)%2?paper:cream);
   if(!(i%3))h.rod(p,a,.047,brass,'metal',6);
   if(k===0||k===2||k===9)h.rod(p,q,k===0?.171:.069,k===0?tint:brass,'paint',7);
   if((k===4||k===7)&&i%2===0){
    const [x,y,z]=p;
    h.ball(x*.988,y-.044,z*.988,.058,.067,.058,ivory,'glow',6);
   }
  }
 }
 h.cyl(0,foot+rise-.072,0,R*.198,.236,brass,'metal',24);
 const chain=foot+rise-3.678;
 h.cyl(0,chain/2+3.638,0,.034,chain,brass,'metal');
 for(let i=0;i<16;i++){
  const pt=k=>[1.541*Math.sin(k*pi/8),4.826,1.541*Math.cos(k*pi/8)];
  const p=pt(i);
  h.rod(p,pt(i+1),.099,brass,'metal',7);
  if(i%4===0)h.rod([0,6.875,0],p,.023,brass,'metal');
  h.cyl(p[0],4.982,p[2],.087,.368,ivory,'glow');
  h.ball(p[0],5.225,p[2],.057,.129,.056,0xffcc72,'glow',7);
 }
 h.lamp(0,5.676,0,0xffdfb5,74,13);
 h.lamp(0,foot+.79,0,0xffddaa,64,18);
}
function cross(h,x,y,z,size,tint=brass,three=false){
 h.box(x,y,z,.125*size,1.6*size,.108*size,tint);
 h.box(x,y+.243*size,z,1.004*size,.122*size,.103*size,tint);
 if(three){
  h.box(x,y+.565*size,z,.538*size,.082*size,.101*size,tint);
  h.rod([x-.305*size,y-.308*size,z],[x+.305*size,y-.525*size,z],.06*size,tint);
 }
}
function candles(h,x,y,z,n){
 for(let j=0;j<n;j++){
  const u=x+(j-(n-1)/2)*.184,v=z+.065*Math.sin(j*2.338),m=.276+.098*Math.cos(j*3.03);
  h.cyl(u,y+.045,v,.067,.093,brass,'metal',8);
  h.cyl(u,y+.057+m/2,v,.026,m,paper);
  h.ball(u,y+.112+m,v,.032,.074,.034,0xffc445,'glow',6);
 }
}

// Rue de Luban, the 1934 church. The large choir gallery faces the
// sanctuary. Keep all five subsidiary altars outside the central aisles.
export function peter(h){
 nave(h,12,18,12,8.14,false);
 const b=h.box;
 h.title='圣伯多禄堂 · 中殿';
 for(const s of sides){
  rose(h,s*11.73,6.389,0,3.316,!h.night,-s*pi/2);
  for(const t of sides)for(let i=0;i<3;i++){
   const z=(9.331+i*2.869)*t;
   b(s*11.735,5.533,z,.118,6.374,2.091,brown);
   for(let j=-1;j<=1;j++)for(let m=0;m<5;m++)
    b(s*11.633,3.122+1.216*m,z+.604*j,.072,1.112,.538,h.night?blue:[0xaabcd4,0xb7bebc,0xdbc293,0xacbea2][(j+1+m)%4],h.night?'paint':'glow');
  }
  for(let i=0;i<16;i++){
   const z=-9.631+1.389*i;
   for(const [u,d] of [[4.272,5.524],[9.154,2.255]]){
    const x=u*s;
    for(const k of [-.444,0,.444])b(x+k*d,.414,z,.112,.801,.63,brown,'wood');
    b(x,.477,z,d,.098,.569,wood,'wood');
    b(x,.795,z+.266,d,.297,.085,walnut,'wood');
    b(x,.951,z+.27,d+.067,.076,.109,wood,'wood');
    h.solid(x,z,d+.042,.673);
   }
  }
  for(const z of [-12.324,-5.952,6.121,12.268])
   globeLamp(h,6.816*s,9.581,z,1.837);
  for(const z of [-10.911,10.87])h.lamp(5.533*s,6.823,z,0xffe9c2,48,16);
 }
 // Faceted sanctuary with a dark timber reredos and veined steps.
 for(let i=0;i<4;i++)b(0,.102+i*.194,-15.124-i*.188,13.901-.671*i,.204,5.626-.363*i,0xc3ac86,'marble');
 h.solid(0,-15.124,13.911,5.637);
 b(0,2.263,-17.561,11.016,3.076,.287,brown,'wood');
 for(let j=-2;j<=2;j++){
  b(j*2.154,2.336,-17.353,2.07,2.531,.185,walnut,'wood');
  for(const s of sides)b(j*2.154+.921*s,2.36,-17.246,.029,2.342,.052,brass);
 }
 b(0,1.509,-15.44,5.535,1.441,1.585,ivory,'marble');
 b(0,2.167,-15.44,5.964,.175,1.824,paper,'marble');
 for(let j=-2;j<=2;j++){
  b(j*1.061,1.521,-14.611,.921,.849,.082,stone,'marble');
  cross(h,j*1.061,1.499,-14.548,.424,ivory);
 }
 for(const s of sides){
  candles(h,2.168*s,2.266,-15.506,5);
  b(s*5.315,6.297,-17.422,.448,10.995,.49,walnut);
  for(let i=0;i<5;i++)h.ball(s*5.315,4.327+i*1.325,-17.109,.151,.288,.074,brass);
  for(let k=0;k<3;k++)b(s*(5.907+1.957*k),10.42,-17.398,1.694,.174,.454,brass);
 }
 cross(h,0,6.927,-17.342,2.954,brown);
 h.lamp(0,5.302,-13.912,0xffe1ae,96,15);
 for(const [x,z] of [[-9.115,-16.29],[9.115,-16.29],[-8.973,15.99],[8.973,15.99],[-4.51,16.28]]){
  b(x,.542,z,3.196,1.061,1.222,stone,'marble');
  b(x,1.088,z,3.336,.145,1.372,ivory,'marble');
  b(x,2.192,z,2.432,2.051,.308,burgundy,'velvet');
  for(const s of sides){cross(h,x,2.202,z+.237*s,.985);candles(h,x+1.172*s,1.162,z,3);}
  h.solid(x,z,3.378,1.411);
 }
 rose(h,0,8.686,17.673,2.888,!h.night,pi);
 b(0,4.191,15.442,23.83,.52,5.042,stone,'marble');
 for(const y of [4.503,5.202])b(0,y,12.961,23.791,.131,.227,walnut,'wood');
 for(let i=-56;i<=56;i++)b(.207*i,4.83,12.961,.073,.716,.078,i%4?walnut:brass);
 // A console, two manuals, register tabs and a bench, no pipe facade.
 b(0,5.189,13.926,2.884,1.454,.537,brown,'wood');
 for(let i=0;i<2;i++){
  b(0,5.268+.176*i,13.474+.186*i,2.668,.122,.448,walnut,'wood');
  for(let j=0;j<36;j++){
   const x=(j-17.5)*.068;
   b(x,5.343+.176*i,13.464+.186*i,.065,.053,.336,paper);
   if(![2,6].includes(j%7)&&j<35)b(x+.033,5.397+i*.176,13.53+.186*i,.042,.061,.186,onyx);
   if(i===1&&j%2)b(x,5.761,13.624,.086,.093,.107,brass);
  }
 }
 for(const s of sides)b(s*.838,4.784,14.729,.139,.661,.423,wood,'wood');
 b(0,5.077,14.737,2.033,.122,.533,brown,'wood');
 close(h,'altar','祭台',0,-11.19,'看大理石祭台','无柱中殿直通祭台，两侧及后部另设五处小祭台。',[1.213,1.883,-7.816],[0,3.878,-16.324],60);
 close(h,'glass','玫瑰窗',7.526,.352,'看中殿山墙的玫瑰窗','侧面与唱经楼上方都开有圆窗，玻璃配色为推演。',[3.035,3.671,.31],[11.717,6.268,0],55);
 close(h,'dome','穹顶',0,-.883,'仰望穹顶','宽阔的中殿没有排柱，抬头可以看到大穹顶。',[.679,2.613,2.301],[0,11.772,0],83);
 close(h,'organ','听琴',.173,13.806,'在唱经楼听琴','旧堂有电子管风琴。此处播放游戏原创的短曲。',[1.76,6.221,11.39],[.141,6.459,14.073],74);
}

export function nicholas(h){
 nave(h,7,10,8.765,4.774,true);
 h.title='圣尼古拉堂 · 穹顶下';
 const b=h.box;
 // A three-bay timber screen. The geometric fields deliberately avoid
 // assigning names or faces to lost icons whose location is unknown.
 for(let i=-2;i<=2;i++){
  const x=i*2.083,y=i===0?4.387:3.332;
  b(x,y/2,-8.421,2.102,y,.373,walnut,'wood');
  archivolt(h,x,-8.125,.843,y-.654,brass,true,.19);
  b(x,y/2-.086,-8.079,1.548,y-1.219,.096,i%2?burgundy:blue,'velvet');
  for(const s of sides){
   b(x+.69*s,y/2-.077,-8.011,.044,y-1.338,.043,brass);
   for(const k of [-1,1])b(x+s*.427,y/2+k*.767,-8.02,.236,.074,.04,brass);
  }
  cross(h,x,y/2,-7.989,i===0?1.104:.734,brass,true);
  h.cyl(x,y+.173,-8.357,.253,.243,brass,'metal',10);
  h.ball(x,y+.403,-8.357,.24,.271,.24,brass,'metal');
  cross(h,x,y+.918,-8.357,.393,wood,true);
 }
 for(let k=-1;k<2;k++)b(0,.188+.112*k,-8.256-k*.145,11.531,.138,2.856-.294*k,ivory,'marble');
 h.solid(0,-8.241,11.546,3.357);
 for(const s of sides){
  for(const z of [-7.133,0,7.133]){
   const x=s*6.723;
   b(x,4.292,z,.145,4.727,1.851,brown);
   for(let j=-1;j<2;j++)for(let i=0;i<6;i++){
    b(x-s*.124,2.465+i*.736,z+.536*j,.088,.702,.502,h.night?blue:j===0?0xabbec7:0xdfbc7e,h.night?'paint':'glow');
   }
   for(let i=0;i<16;i++){
    const pt=k=>[x-.11*s,6.572+.854*Math.sin(pi*k/16),z+.891*Math.cos(pi*k/16)];
    h.quad(pt(i),pt(i+1),[x-.11*s,6.567,z],[x-.11*s,6.567,z],blue);
    h.rod(pt(i),pt(i+1),.092,brass);
   }
   b(x-.135*s,1.899,z,.418,.107,2.041,brass);
  }
  for(const z of [-4.74,4.74]){
   const x=s*4.765;
   h.cyl(x,4.313,z,.313,8.62,cream,'marble',12);
   for(const y of [.326,.576,6.953,7.195,8.53])h.cyl(x,y,z,.462,.24,brass,'metal',12);
   h.solid(x,z,.938,.938);
   globeLamp(h,x*.797,7.172,z*.745,1.19);
  }
  const u=s*2.884,v=-4.727;
  h.cyl(u,.089,v,.536,.172,brass,'metal');
  h.cyl(u,.566,v,.139,1.016,brass,'metal');
  h.cyl(u,1.054,v,.334,.328,brass,'metal',18,.736);
  h.cyl(u,1.247,v,.752,.118,brass,'metal',24);
  for(let i=-2;i<3;i++)candles(h,u,1.295,v+i*.197,5-Math.abs(i));
  h.solid(u,v,1.474,1.474);
  h.lamp(u,2.608,v-.654,0xffc77c,23,9);
  for(let j=0;j<3;j++){
   const z=1.721+j*1.586;
   b(s*5.814,.424,z,.823,.127,1.422,wood,'wood');
   b(s*6.146,.802,z,.107,.523,1.453,walnut,'wood');
   for(const t of sides)b(s*5.82,.19,z+t*.529,.753,.376,.107,brown,'wood');
   h.solid(s*5.814,z,.826,1.443);
  }
 }
 const x=-2.882,z=-4.212;
 h.cyl(x,1.529,z,.037,.457,paper);
 moving(h,x,1.751,z,k=>{
  k.ball(0,.085,0,.058,.128,.051,0xffac3b,'glow',8);
  k.ball(0,.069,.039,.032,.08,.033,ivory,'glow',6);
 },(o,t,dt,{book})=>{
  o.visible=!!book.wax;o.rotation.z=.084*Math.sin(8*t);o.scale.y=.967+.082*Math.sin(t*11);
 }).visible=false;
 desk(h,2.317,5.894,1.923,1.045,.949,wood);folio(h,2.241,.953,5.823);
 counterLamp(h,1.582,.955,5.932);
 close(h,'screenDoors','屏门',.266,-5.595,'看木屏与拱门','木屏用几何图案表现画框，原有圣像的画面及排列未能确认。',[.207,1.899,-2.804],[0,2.379,-8.313],63);
 close(h,'vault','穹顶',-.293,-.943,'看蓝金穹顶','四角立柱围出中央空间，穹顶花纹与灯架为示意。',[.237,3.146,1.234],[0,10.035,0],75);
 close(h,'candle','烛台',-2.841,-3.199,'点一支蜡烛','黄铜烛台上，最前面的一支蜡烛随微风摇曳。',[-2.374,1.989,-3.051],[-2.886,1.643,-4.491],49,{
  caption:book=>book.wax?'看已点亮的烛火':'点一支蜡烛',use:({book,inspect})=>{book.wax=true;inspect();}
 });
 close(h,'register','簿册',2.333,7.226,'查看门边的簿册','门边放有纸本、笔和墨水，桌上陈设为游戏布置。',[2.629,1.736,6.682],[2.21,1.037,5.851],58);
}
