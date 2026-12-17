import {shell,plaque,close,landing} from './east-rooms.js';
import {sides,brass,black,ivory,walnut,clock,desk,pot,teapot,casement,counterLamp,stop,bulb} from './fittings.js';
import {tiers} from './baxian-theatres.js';
export {auditorium} from './joffre-court.js';
export {mother,joffre64} from './joffre-life.js';

const pi=Math.PI,red=0x822735,green=0x204537,white=0xf9efdd,ink=0x192632,oak=0x814828;
export function guotai(h){
 const b=h.box;
 // The surviving cinema has been subdivided. Reconstruct the original
 // single auditorium, with a playable aisle and 1,100 individual seats.
 shell(h,13.244,18.037,14.34,0xc7a27c);
 h.title='国泰大戏院 · 霞飞路八七〇号';h.entry=15.392;h.pitch=.191;
 tiers(h,false,true);
 b(0,.678,-15.421,23.608,1.361,4.562,walnut,'wood');
 h.solid(0,-15.423,24,5.066);
 h.screen(0,5.7,-15.944,11,8.03);
 h.seat=[[0,2.311,-1.727],[0,5.7,-15.944]];
 b(0,5.831,-16.219,12.714,9.145,.372,black);
 for(const s of sides){
  for(let j=0;j<19;j++){
   const x=s*(6.067+j*.342);
   h.cyl(x,6.412,-14.981+Math.sin(j)*.132,.303,11.53,j%2?red:0x671b24,'velvet');
  }
  for(let j=0;j<4;j++){
   const x=s*(6.342+j*.396),H=10.965+j*.439;
   b(x,H/2,-13.742,.416,H,.731,ivory,'marble');
   b(x,H/2,-13.358,.131,H,.095,brass,'metal');
   b(0,H,-13.742,2*x*s,.323,.732,j%2?brass:ivory);
  }
  for(let j=0;j<7;j++){
   const x=(j*.413+1.138)*s;
   b(x,13.571-j*.059,1,.364,.496,29.73,j%2?brass:ivory,j===1?'glow':'paint');
  }
  for(const z of [-7.4,0,7.4])for(let k=0;k<3;k++)
   b(8.476*s,13.23+k*.104,z,3.876,.198,.404,k%2?brass:ivory,k%2?'paint':'glow');
 }
 plaque(h,0,11.673,-13.256,5.432,'C A T H A Y',red);
 for(const s of sides){
  const X=6.173*s;
  desk(h,X,15.471,4.521,1.012,1.056);
  b(X,.512,15.06,4.323,1.004,.106,walnut,'wood');
  for(let j=-3;j<=3;j++)b(X+j*.663,1.759,15.471,.031,1.521,.045,brass,'metal');
  b(X,2.635,15.471,4.374,.506,.134,green);
  plaque(h,X,2.634,15.373,3.924,s<0?'處 票 售   ·   BOX OFFICE':'節 目   ·   PROGRAMME',red,pi);
  counterLamp(h,X+.916,1.061,15.173);
  h.actor(s<0?5:3,X,16.412,pi,'clerk');
  for(let j=0;j<6;j++)b(X-.527+j*.13,1.091,15.239,.116,.052,.273,s<0?0xecc17f:ivory);
 }
 // A second view from the stage makes the original undivided hall legible.
 close(h,'cathayTicket','戏票',-6.246,14.077,'取一张池座票','国泰大戏院的放映场次与戏票为游戏演绎。',
  [-5.613,1.536,12.667],[-6.17,1.761,15.51],59,{use({inspect,receipt,book}){
   book.cathayAdmission=true;inspect();receipt('國 泰 大 戲 院','池座　·　壹位','从中央过道入座，放映游戏原创短片');
  }});
 close(h,'programme','节目单',6.26,14.044,'看本场节目单','银幕上放映的是游戏原创短片《申城一日》。',
  [7.131,1.575,14.263],[6.252,1.192,15.471],53);
 stop(h,'film','放映',0,-1.04,'看电影','原创短片《申城一日》',h.seat[1]);
 close(h,'stalls','回看池座',0,-11.14,'从台口看池座','以开业时期的一千一百席推排。座椅排距、墙面装饰为复原设计。',
  [1.376,3.39,-12.896],[0,3.229,5.4],77);
}

function pastry(h,x,y,z,i){
 const c=[0xebbf71,0xbc6f31,0xe3a251][i%3];
 if(i%3===0){
  h.ball(x,y+.089,z,.134,.087,.339,c,'paint',14);
  for(let k=-1;k<=1;k++)h.rod([x-.083,y+.154,z+k*.125-.043],[x+.088,y+.151,z+k*.125+.029],.015,ivory);
 }else if(i%3===1){
  for(let k=0;k<5;k++)h.cyl(x,y+.027+.042*k,z,.175,.045,k%2?white:oak,'paint',18);
  for(let k=0;k<7;k++)h.ball(x+Math.cos(k*.899)*.121,y+.224,z+Math.sin(k*.899)*.121,.035,.035,.035,k%2?red:ivory);
 }else{
  for(const s of sides)for(let j=0;j<3;j++)h.cyl(x+s*.093,y+.024+.042*j,z,.091,.043,j%2?c:oak,'paint',12);
 }
}
export function tchaka(h){
 const b=h.box;h.title='老大昌 · 霞飞路八七七号';
 shell(h,7.462,8.995,5.267,0xf1dfb9);
 plaque(h,0,3.881,-8.651,8.923,'TCHAKALIAN  BROTHERS    ·    昌 大 老',red);
 for(let i=-3;i<=3;i++){
  const x=i*1.984;
  b(x,1.469,-8.29,1.946,2.946,.628,walnut,'wood');
  for(let j=0;j<4;j++){
   const y=.725+j*.611;
   b(x,y,-8.063,1.746,.544,.624,0x422722);
   b(x,y-.254,-7.944,1.829,.076,.863,oak,'wood');
   for(let k=-1;k<=1;k++){
    const a=x+k*.472;
    b(a,y-.045,-7.876,.421,.327,.378,j%2===0?red:green);
    b(a,y+.134,-7.879,.434,.04,.381,brass);
    b(a,y-.03,-7.683,.267,.186,.039,ivory);
   }
  }
 }
 h.solid(0,-8.177,14.417,1.382);
 for(const s of sides){
  for(let j=-1;j<=1;j++)casement(h,s*7.122,2.664,j*4.74,3.322,2.886,h.night,-s);
  const x=s*4.583,z=.902;
  desk(h,x,z,2.533,9.567,.794);
  for(let i=-5;i<=5;i++){
   const X=x-1.141*s,Z=z+i*.846;
   b(X,1.131,Z,.047,.804,.042,brass,'metal');
   for(const y of [.898,1.29]){
    b(x,y,Z,2.33,.045,.815,ivory,'marble');
    for(let k=-2;k<=2;k++)pastry(h,x+k*.431,y+.025,Z,(s<0?6:7)+i+k+2);
   }
  }
  b(x,1.614,z,2.404,.073,9.302,walnut,'wood');
  b(x,1.569,z,2.381,.031,9.295,ivory,'glow');
  plaque(h,x,2.118,z+4.537,2.541,s<0?'P A I N S':'G Â T E A U X',red);
 }
 desk(h,0,-4.848,9.931,1.345,.974);
 b(0,.487,-4.204,9.887,.962,.117,green);
 for(let j=-6;j<=6;j++)b(j*.765,.482,-4.128,.062,.903,.049,brass,'metal');
 clock(h,0,2.602,-7.669,.462);counterLamp(h,3.846,.974,-4.828);
 for(const x of [-3.991,-3.373,-2.755]){
  b(x,1.141,-4.751,.576,.329,.541,ivory);
  for(const yaw of [0,pi/2])b(x,1.312,-4.751,.046,.018,.535,red,'velvet',yaw);
  b(x,1.133,-4.471,.051,.354,.031,red);
 }
 b(-.07,1.222,-4.8,.814,.444,.643,brass,'metal');
 for(let k=-3;k<=3;k++)b(k*.092,1.463,-4.612,.058,.046,.083,ivory);
 plaque(h,0,1.643,-4.721,1.562,'C A I S S E',green);
 h.actor(2,-2.06,-5.973,0,'clerk');h.actor(4,1.861,-5.985,0,'clerk');
 h.actor(0,-2.527,4.721,-pi/2);h.actor(9,2.394,1.314,pi/2);
 for(const [side,key,title,detail,z]of [[-1,'bread','面包','法式长面包',1.834],[1,'cake','西点','奶油夹心糕点',-1.639]]){
  close(h,key,title,side*2.481,z,'挑选'+title,'选好后，可以到店内尽头的收银台取包裹。',[side*2.644,1.422,z+.32],[side*3.956,1.26,z-.043],48,{
   use({book,inspect,receipt}){book.basket=detail;inspect();receipt('昌 大 老',detail,'请到收银台取包裹');}
  });
 }
 close(h,'parcel','收银台',0,-3.261,'取纸包','牛皮纸与细绳裹好点心。',[-1.569,1.568,-3.373],[-2.804,1.287,-4.947],51,{
  use({book,inspect,receipt}){inspect();receipt('TCHAKALIAN   BROTHERS',book.basket||'黄油饼干','霞飞路八七七号　·　壹包');}
 });
 close(h,'tins','饼干罐',5.843,-5.912,'看铁罐货架','同类旧式食品铺的彩印铁罐与木货架。',[5.523,1.556,-5.928],[4.377,1.644,-8.223],54);
}

function supper(h,x,z){
 const b=h.box;
 h.solid(x,z,1.641,3.083);
 h.cyl(x,.409,z,.139,.818,brass,'metal');
 h.cyl(x,.062,z,.379,.123,black);
 h.cyl(x,.777,z,.728,.187,white,'paint',32);
 for(const k of sides){
  const Z=z+k*.431;
  h.cyl(x,.877,Z,.2,.029,brass,'metal');
  h.cyl(x,.894,Z,.179,.028,ivory);
  h.cyl(x+k*.332,.891,Z,.123,.033,ivory);
  h.cyl(x+k*.332,.959,Z,.062,.124,white,'paint',16,.089);
  h.cyl(x+k*.332,1.023,Z,.074,.008,0x491f14);
  for(const off of [-.239,.239])b(x+off,.895,Z,.032,.025,.286,brass,'metal');
  b(x,.428,z+k*1.122,.635,.111,.573,red,'velvet');
  b(x,.761,z+k*1.397,.61,.728,.101,oak,'wood');
  for(const s of sides)for(const p of sides)b(x+s*.249,.21,z+k*1.122+p*.189,.057,.429,.059,walnut);
 }
 teapot(h,x,.879,z);
}
export function renaiss(h){
 if(h.level===2){
  h.title='文艺复兴 · 二楼露台';h.width=10.511;h.depth=6.562;h.entry=4.552;h.pitch=.042;
  const b=h.box;
  b(0,-.108,0,21.461,.216,13.686,0xccbc9f,'marble');
  b(0,2.346,6.63,21.461,4.691,.311,ivory);
  for(const s of sides){
   casement(h,s*4.729,2.226,6.325,6.689,2.726,h.night);
   b(s*10.463,.586,0,.156,1.17,13.41,green);
   supper(h,s*6.856,-1.158);supper(h,s*3.79,-1.158);
   for(let j=-1;j<=1;j++)pot(h,s*9.646,0,j*4.566,.449);
   for(const x of [2.386,8.493]){
    h.cyl(x*s,1.766,-4.543,.057,3.524,brass,'metal');
    h.rod([x*s,3.482,-4.683],[x*s,4.475,6.406],.069,oak);
   }
   for(let j=0;j<16;j++){
    const X=s*(2.036+j*.436);
    h.quad([X,3.491,-4.624],[X+.441*s,3.491,-4.624],[X+.441*s,4.483,6.447],[X,4.483,6.447],j%2?green:ivory);
   }
  }
  for(let i=-48;i<=48;i++)b(i*.22,.517,-6.476,.033,1.136,.037,green);
  for(const y of [.133,.937,1.081])b(0,y,-6.476,21.448,.064,.074,brass);
  // The newspaper office is 18.47 m east of the cafe on the avenue.
  // Draw the upper rooms from the same side of the street as the player.
  h.sky=h.night?0x172536:0x98c8ef;
  b(0,-8.871,-30.5,168,.232,60,0x716e69);
  for(let i=-3;i<=3;i++){
   const u=18.47+(i-1)*20.63,N=[3,4,2,3,3,2,4][i+3],height=1.11+(N-2)*3.559,z=-29.865+Math.cos(i)*.961;
   const wall=[0xb37e63,0xdbceb2,ivory,0xc09676,ivory,0xdbc5aa,0x994e39][i+3];
   b(u,height-9,z-6,20.273,18,12,wall);
   for(let j=-2;j<=2;j++){
    const x=u+j*3.948;
    for(let k=0;k<N;k++){
     const y=height-2.239-k*3.559;
     casement(h,x,y,z+.131,2.285,2.241,h.night&&(k+j+i)%3!==1);
     b(x,y-1.226,z+.185,2.634,.138,.422,0x998370);
    }
    b(x-1.749,height-5.272,z+.094,.316,10.003,.245,0xcfbea1);
   }
   for(let j=0;j<3;j++)b(u,height-.274*j,z+.064,20.46,.197,.403-j*.091,j===1?walnut:white);
   if(i===1)plaque(h,u,height-.863,z+.416,10.241,'« З А Р Я »   ·   Ш А Н Х А Й',red);
   else for(const s of sides)b(u+s*6.236,height+.634,z-5.813,.941,1.364,.956,oak);
  }
  for(const x of [-31,-20,-11,3,11,26,37]){
   h.cyl(x,-4.94,-25.419,.191,7.728,walnut);
   for(let j=0;j<7;j++){
    const X=x+1.922*Math.cos(j*2.4),Z=-25.386+1.79*Math.sin(j*2.4),Y=-.624+(j%2)*1.56+Math.sin(x);
    h.rod([x,-3.679,-25.419],[X,Y,Z],.088,walnut);
    h.ball(X,Y,Z,1.827,1.874,1.641,j%2?0x4d6936:0x75742f,'paint',8);
   }
  }
  close(h,'awning','看街景',0,-4.29,'隔街眺望','露台与对面街屋按回忆推绘。报馆当时仍在七七四号。',[.742,1.68,-3.851],[16.012,.006,-28],59);
  landing(h,'cafe','回舞厅',0,5.52,'下楼回餐厅',1,6.081,6.584,[0,1.5,6.56]);
  return;
 }
 shell(h,10.56,13.512,5.916,0xe6d7b2);
 h.title='文艺复兴咖啡馆 · 霞飞路七九五号';h.score='bourgogne';
 const b=h.box;
 for(const s of sides){
  for(let j=-1;j<=1;j++){
   supper(h,s*7.625,j*4.827);
   casement(h,s*10.185,2.962,j*5.227,3.63,3.473,h.night,-s);
  }
  for(let j=-1;j<=1;j++)bulb(h,s*5.375,3.87,j*6.286,1.977,1.532);
  for(let j=-11;j<=11;j++)b(j*.463,.012,s*5.576,.423,.02,.241,walnut,'wood');
  for(let j=0;j<8;j++){
   const y=.087+j*.18,z=7.766+j*.514;
   b(s*8.344,y,z,2.73,y*2,.534,oak,'wood');
   b(s*8.344,y*2,z-.225,2.774,.04,.098,brass);
  }
  h.solid(s*8.344,9.533,2.729,4.226);
 }
 for(let i=0;i<5;i++)h.cyl(0,.004+i*.005,0,5.341-i*.104,.012,i%2?brass:oak,'wood',60);
 b(0,.211,-10.271,12.431,.422,5.411,walnut,'wood');h.solid(0,-10.271,12.431,5.411);
 for(let i=-26;i<=26;i++)h.cyl(i*.248,2.795,-12.731+Math.sin(i)*.119,.214,5.303,i%2?red:0x521d20,'velvet',10);
 plaque(h,0,3.957,-12.385,8.247,'L A    R E N A I S S A N C E',green);
 h.actor(15,.775,-9.186,0,'sax',.427);
 h.actor(0,-2.771,-9.702,-pi/2,'piano',.427);
 b(-3.825,1.174,-9.702,.851,1.436,2.093,black,'wood');
 for(let j=0;j<48;j++){
  const z=-10.701+j*.042;
  b(-3.311,1.161,z,.283,.058,.041,white);
  if(j%7!==2&&j%7!==6)b(-3.349,1.21,z+.022,.184,.053,.022,black);
 }
 for(const s of sides){
  h.cyl(3.534+s*.416,1.123,-9.849,.34,.316,red,'velvet',18);
  h.cyl(3.534+s*.416,1.289,-9.849,.35,.034,ivory);
  h.cyl(3.534+s*.416,.721,-9.849,.041,.602,brass,'metal');
 }
 h.actor(4,3.551,-10.43,0,'audience',.427);
 close(h,'coffee','咖啡',-6.059,0,'看咖啡和茶具','鲜煮咖啡、茶壶和成对的白瓷餐具。',[-6.734,1.467,.697],[-7.732,.986,-.047],55);
 stop(h,'dance','舞池',0,0,'随乐起舞','沿中央舞池共舞。',[0,1.2,0]);
 close(h,'record','乐队',0,-6.286,'在台下听乐队','店内乐队、钢琴和舞池依当年记述布置，曲目为游戏配乐。',[2.512,1.491,-5.731],[-.491,1.821,-9.845],65);
 landing(h,'terrace','露台',6.801,6.873,'登上楼外露台',2,0,4.552,[8.37,1.133,9.981]);
}
