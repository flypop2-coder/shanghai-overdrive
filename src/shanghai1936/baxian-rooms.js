import * as T from 'three';
import {shell,plaque,close,landing} from './east-rooms.js';
import {sides,brass,ivory,walnut,casement,desk,clock,teapot,counterLamp,pot,moving} from './fittings.js';
import {illustration} from './hall.js';

const red=0x9e3023,cyan=0x237774,blue=0x183959,teal=0x103d39,ink=0x231d1a,stone=0xb9ad99,pi=Math.PI;
const ramp=x=>Math.min(1,Math.max(0,x));

function reception(h){
 shell(h,10.83,12.53,7.164,0xe4d7be);
 h.title='八仙桥青年会 · 二楼会客厅';h.pitch=.134;
 const b=h.box;
 // Painted coffers, lattice lights and vermilion pillars of the second floor.
 for(let j=-3;j<=3;j++){
  for(let i=-2;i<=2;i++){
   const x=4*i,z=3.482*j;
   for(const [w,y,c]of [[4,7.006,teal],[3.738,6.928,brass],[3.549,6.861,blue],[2.995,6.774,cyan]])b(x,y,z,w,.117,w*.855,c);
   for(let k=0;k<3;k++)h.cyl(x,6.658-.046*k,z,1.287-.369*k,.068,[blue,red,brass][k],'paint',8);
   for(let k=0;k<8;k++){
    const a=k*pi/4;
    b(x+.908*Math.cos(a),6.542,z+.908*Math.sin(a),.437,.067,.178,ivory,'paint',-a);
   }
   if(j%2===0&&i===0){
    h.cyl(x,5.925,z,.024,1.14,brass,'metal');
    h.cyl(x,5.303,z,.41,.725,ivory,'glow',8);
    for(const s of sides)h.cyl(x,5.303+s*.359,z,.487,.113,brass,'metal',8);
   }
  }
 }
 for(const s of sides){
  for(let j=-2;j<=2;j++){
   const x=s*5.765,z=j*4.871;
   h.solid(x,z,.963,.963);
   h.cyl(x,3.19,z,.369,6.38,red,'paint',20,.325);
   for(const y of [.217,.449,5.726,5.904])h.cyl(x,y,z,.467,.172,y<1?stone:brass,'marble',16);
   for(let k=0;k<3;k++)for(let axis=0;axis<=1;axis++)
    b(x,6.088+k*.194,z,1.149+.462*k,.154,.476,k===1?red:teal,'paint',axis*pi/2);
   casement(h,s*10.472,3.491,z,3.598,4.861,h.night,-s);
   for(const t of [-1,0,1]){
    const pos=k=>[s*10.323,3.48+1.892*Math.cos(k*pi/2),z+t*1.182+.565*Math.sin(k*pi/2)];
    for(let k=0;k<4;k++)h.rod(pos(k),pos(k+1),.04,teal);
   }
  }
  for(const z of [-4.871,2.674,7.7]){
   const x=s*3.556;
   desk(h,x,z,2.614,1.268,.672);teapot(h,x,.678,z);
   for(const k of sides){
    b(x,.246,z+k*1.049,2.48,.501,.652,walnut,'wood');
    b(x,.602,z+k*1.317,2.412,.734,.166,teal,'velvet');
    h.solid(x,z+k*1.045,2.45,.71);
   }
   if(z!==2.674)h.actor((s>0?1:4)+(z<0?1:3),x+.627,z-1.043,.071,'audience');
  }
  pot(h,s*6.913,0,-10.134,.721);
 }
 for(let i=-1;i<=1;i++){
  const x=3.859*i;
  b(x,3.641,-11.996,3.863,5.027,.359,teal);
  for(let j=-3;j<=3;j++)b(x+j*.481,3.633,-11.769,.048,4.902,.128,brass);
  for(let j=-4;j<=4;j++)b(x,3.641+.547*j,-11.704,3.636,.047,.101,walnut);
 }
 plaque(h,0,5.171,-11.493,6.724,'上 海 基 督 教 青 年 會',red);
 desk(h,0,-9.246,5.562,1.303,1.022);
 clock(h,0,3.656,-11.335,.632);
 counterLamp(h,1.976,1.031,-9.013);h.actor(12,.134,-10.504,0,'clerk');
 for(let i=-1;i<=1;i++)b(i*.544,1.048,-9.072,.395,.044,.428,i?ivory:red);
 b(8.543,1.683,-11.915,2.77,3.366,.556,walnut,'wood');
 for(let i=-8;i<=8;i++)b(8.543+i*.145,1.595,-11.604,.042,3.04,.055,brass,'metal');
 plaque(h,8.543,3.839,-11.644,2.975,'升 降 機',teal);
 close(h,'lantern','藻井',0,5.311,'看彩绘藻井','朱柱上伸出层叠的斗拱，梁间嵌有八角藻井。',[.162,1.622,6.673],[1.928,6.396,.175],82);
 close(h,'sitting','会客',3.12,.667,'在窗边喝茶','花窗旁是候客的茶座。',[1.999,1.329,1.923],[3.679,.784,2.813],52);
 close(h,'register','展览纪事',0,-7.693,'读十月展览纪事','一九三六年十月八日，九楼曾举行全国木刻展。上楼可看展览回顾和试印演示。',[.368,1.724,-6.589],[0,1.072,-9.404],54,{
  use({book,inspect,receipt}){book.woodcut=true;inspect();receipt('八 仙 橋 青 年 會','九樓　·　木刻展回顧','民國二十五年十月八日　展覽紀事');}
 });
 landing(h,'prints','九楼木刻展',8.457,-10.157,'乘升降机上九楼',9,0,8.917,[8.543,2.127,-11.816]);
}

// Original black-line studies of everyday subjects, not reproductions of
// any specific work shown in October. Only the prints use monochrome inks.
function block(h,x,y,z,w,subject,flat=false){
 if(typeof document==='undefined')return;
 const map=illustration(768,512,c=>{
  const black='#231f1c',white='#f6ead1';
  const rect=(x,y,w,H,fill=black)=>{c.fillStyle=fill;c.fillRect(x,y,w,H);};
  const poly=(pts,fill=black)=>{
   c.fillStyle=fill;c.beginPath();for(const [x,y]of pts)c.lineTo(x,y);c.fill();
  };
  rect(0,0,768,512,white);rect(18,17,732,478);rect(25,23,718,467,white);
  c.beginPath();c.rect(29,28,711,456);c.clip();
  c.beginPath();c.arc(550,129,65,0,pi*2);c.fillStyle=black;c.fill();
  for(let i=0;i<48;i++)poly([[5,i*5],[336+117*Math.sin(i*.576),i*5-26],[4,i*5+3]]);
  for(let j=0;j<14;j++){
   const x=50*j+17,y=242-44*Math.sin(22*j+subject);
   rect(x,y,47,93);rect(x+10,y-7,33,10);
   for(let k=0;k<3;k++)rect(x+5+k*13,y+8,6,19,white);
  }
  rect(20,275,725,267);
  if(subject===1){
   for(let i=0;i<4;i++){
    const x=91+128*i,y=54+i*28;
    poly([[x,334],[x+17,y],[x+36,y],[x+51,334]]);
    rect(x+12,y,29,9);rect(x+17,y+21,17,6,white);rect(x+8,299,8,29,white);
    for(let k=0;k<13;k++)poly([[x+17,y],[x-43-9*k,y-21-k*3],[x-12,y-13]]);
   }
   for(let i=0;i<4;i++){
    const x=i*178;
    poly([[x,313],[x+172,243],[x+172,364],[x,364]]);
    for(let k=1;k<6;k++)rect(x+26*k,332,14,38,white);
   }
  }else if(subject===2){
   rect(160,143,302,259);rect(245,88,109,141);rect(268,64,59,37);rect(293,32,8,55);
   c.fillStyle=white;c.beginPath();c.arc(299,130,31,0,pi*2);c.fill();
   rect(296,103,6,28);rect(297,128,24,4);
   for(let i=0;i<9;i++)rect(178+i*31,201,11,111,white);
   for(let i=0;i<=2;i++)rect(171,171+i*7,277,3,white);
  }else{
   for(let i=0;i<27;i++)poly([[0,313+i*7],[780,306+i*7],[0,316+i*7]],white);
   poly([[38,316],[721,339],[616,435],[110,418]]);
   rect(223,224,332,117);rect(247,208,322,14);rect(299,146,36,83);
   for(let i=0;i<9;i++)rect(235+i*36,243,23,33,white);
   poly([[74,342],[689,358],[163,356]],white);
   rect(482,68,5,164);poly([[486,69],[690,192],[487,134]]);
  }
  for(let i=0;i<49;i++){
   const x=i*131%717,y=400+i*17%91;
   poly([[x,y],[x+40+(i*3%65),y+7],[x+21,y+6]],white);
  }
 });
 const panel=new T.Mesh(new T.PlaneGeometry(w,w/1.5),new T.MeshBasicMaterial({map}));
 panel.position.set(x,y,z);if(flat)panel.rotation.x=-pi/2;h.root.add(panel);return panel;
}
function exhibition(h){
 shell(h,9.375,10.368,4.987,0xe4decf);
 h.title='八仙桥青年会 · 九楼木刻展回顾';
 for(let i=-1;i<=1;i++){
  const x=5.764*i;
  h.box(x,2.448,-9.894,5.127,3.51,.196,walnut,'wood');
  h.box(x,2.448,-9.775,4.985,3.368,.08,ivory);
  block(h,x,2.544,-9.709,4.155,i+1);
  plaque(h,x,.989,-9.69,2.358,['渡船','工場','江海關'][i+1],teal);
 }
 for(const s of sides)for(let j=-2;j<=2;j++)casement(h,s*9.021,2.814,j*3.718,2.478,2.293,h.night,-s);
 h.actor(5,-3.66,-6.474,pi-.72);h.actor(14,2.583,-6.758,pi+.542);
 desk(h,3.377,1.998,4.294,1.831,.962);h.actor(12,3.295,.594,0,'clerk');
 h.box(3.38,1.004,2.113,1.659,.084,1.152,ink);
 h.box(3.38,1.049,2.113,1.576,.008,1.07,ivory);
 h.cyl(4.89,1.066,1.944,.304,.209,ink,'paint',16);
 const pull=block(h,3.38,1.062,2.113,1.568,0,true);
 if(pull)pull.visible=!!h.book?.proof;
 moving(h,2.42,1.142,2.113,k=>{
  k.rod([0,0,-.561],[0,0,.561],.079,ink,'wood',16);
  k.rod([0,0,-.733],[0,0,.733],.027,brass,'metal');
  for(const s of sides)k.rod([0,0,.606*s],[.566,.308,.606*s],.022,brass,'metal');
  k.rod([.566,.308,-.651],[.566,.308,.651],.054,walnut,'wood');
 },(o,t,dt,state)=>{
  const active=state.activity==='pull',progress=active?ramp(state.elapsed*.446):0;
  o.position.x=2.486+1.751*progress;
  if(pull){
   const a=active?progress:state.book.proof?1:0;
   pull.visible=a>.003;pull.scale.x=a;pull.position.x=2.596+.784*a;
   // Reveal the unscaled impression from left to right under the roller.
   pull.material.map.repeat.x=a;
  }
 });
 close(h,'woodcuts','看展',0,-6.95,'看三幅木刻','《渡船》《工场》《江海关》均为游戏原创习作，展览为十月活动回顾。',[0,2.065,-1.053],[0,2.212,-9.743],65);
 close(h,'boatPrint','渡船',-5.838,-7.345,'细看《渡船》','用黑白刀痕表现轮渡、烟囱和江水。',[-5.764,2.238,-6.365],[-5.764,2.541,-9.717],54);
 close(h,'pull','试印',3.366,3.895,'试印一张《渡船》','沿着木板匀速滚压，纸上显出渡船的轮廓。',[3.438,2.797,3.245],[3.389,1.018,2.127],48,{
  use({book,inspect}){book.proof=true;inspect();}
 });
 landing(h,'reception','回二楼',0,8.429,'回会客厅',2,8.457,-10.157,[0,1.5,10.207],0);
}
export function baxYM(h){
 if(h.level===9)exhibition(h);
 else reception(h);
}

function stand(h,x,z,name){
 const b=h.box;
 b(x,.468,z,5.411,.93,1.876,0xb1b6ac,'marble');h.solid(x,z,5.411,1.876);
 b(x,.93,z,5.546,.107,2.026,0xe1ddd1,'marble');
 for(const s of sides){
  b(x,.497,z+s*.944,5.422,.038,.028,teal);
  b(x,.103,z+s*.944,5.431,.166,.033,teal);
  for(let i=-9;i<=9;i++)b(x+i*.284,.507,z+s*.943,.011,.72,.025,stone);
  h.cyl(x+s*2.609,1.885,z-.661,.047,2.037,teal,'metal',8);
 }
 b(x,2.933,z-.661,5.35,.092,.108,teal);
 for(const s of sides)h.cyl(x+s*1.698,2.793,z-.639,.174,.163,ivory,'glow',12,.067);
 plaque(h,x,2.811,z-.573,2.143,name,teal);
}
function basket(h,x,z,type,seed){
 h.cyl(x,1.091,z,.42,.214,0x90603c,'wood',12,.528);
 for(let i=0;i<3;i++)h.cyl(x,1.036+i*.075,z,.465+.033*i,.022,0xd69957,'wood',16);
 const tones=[0xde7622,0xd0a962,0xad3320,0xb69865];
 for(let j=0;j<13;j++){
  const r=.101*Math.sqrt(j),a=j*2.399+seed,X=x+r*Math.sin(a),Z=z+r*Math.cos(a),y=1.405-.572*r;
  if(type<0){
   h.cyl(X,y,Z,.057,.339,0xe3e6b6,'paint',6,.029);
   for(let k=0;k<3;k++)h.ball(X+.087*Math.sin(k*2.094+a),y+.146,Z+.086*Math.cos(k*2.094+a),.086,.152,.087,[0x608834,0x497530,0x94ae52][k],'paint',6);
  }else{
   h.ball(X,y,Z,.109,type===1?.12:.099,.103,tones[type],'paint',8);
   if(type!==3)h.cyl(X,y+.109,Z,.01,.061,0x433423,'paint',5);
  }
 }
}
function ice(h,x,z){
 h.box(x,1.054,z,4.972,.136,1.577,0xc5d6cf,'marble');
 for(let i=0;i<74;i++){
  const u=2.32*Math.sin(i*7.537),v=.721*Math.sin(i*3.751);
  h.box(x+u,1.125,z+v,.122,.073,.13,i%2?0xe6eeeb:0xdde2da,'paint',i*2.077);
 }
 for(let i=-3;i<=3;i++){
  const d=x+i*.62;
  h.ball(d,1.25,z,.195,.133,.513,i%2?0x738789:0x597476);
  h.ball(d,1.323,z-.086,.154,.089,.419,0x394f58);
  h.ball(d,1.239,z+.06,.212,.086,.363,0xabc1b5);
  for(const s of sides){
   h.ball(d+s*.134,1.296,z+.349,.044,.036,.048,ivory);
   h.ball(d+s*.144,1.307,z+.373,.028,.032,.028,ink);
   h.rod([d,1.23,z-.394],[d+.168*s,1.198,z-.647],.039,0x4c6364,'paint',5,.111);
  }
 }
}
function scales(h,x,z){
 h.cyl(x,1.047,z,.287,.124,teal,'metal');
 h.cyl(x,1.632,z,.035,1.174,brass,'metal');
 h.ball(x,2.222,z,.074,.084,.074,brass,'metal');
 moving(h,x,2.017,z,k=>{
  k.rod([-.929,0,0],[.929,0,0],.031,walnut,'wood');
  for(let j=-20;j<=20;j++)k.box(j*.041,.02,0,.012,j%5?.029:.068,.064,brass);
  for(const s of sides){
   const u=s*.776;
   for(let j=0;j<3;j++){
    const a=j*2*pi/3;
    k.rod([u,0,0],[u+.263*Math.sin(a),-.472,.263*Math.cos(a)],.008,brass,'metal');
   }
   k.cyl(u,-.504,0,.196,.078,brass,'metal',12,.309);
   if(s<0)k.cyl(u,-.369,0,.09,.183,ink,'metal',10,.065);
   else for(let i=-1;i<=1;i++)k.ball(u+i*.126,-.336,0,.096,.142,.115,0x639141);
  }
 },(o,t,dt,state)=>{
  const a=state.elapsed||0;
  o.rotation.z=state.activity==='weigh'?.186*Math.cos(a*7.14)*Math.exp(-1.16*a):0;
 });
}
export function baxMarket(h){
 const up=h.level===2,b=h.box;
 h.title='八仙桥菜场 · '+(up?'二楼果品与南货':'一楼菜摊与鱼市');
 shell(h,12.156,23.69,up?6.043:5.015,0xd1d3c9);h.entry=19.491;h.pitch=.027;
 for(let i=-3;i<=3;i++){
  const z=i*6.671;
  b(0,4.608,z,24.096,.451,.372,stone,'marble');
  for(const s of sides){
   const x=s*8.432;
   b(x,2.21,z,.481,4.416,.474,0xc5c3b8,'marble');h.solid(x,z,.478,.478);
   b(x,4.198,z,.999,.49,.882,stone);
   b(x,.608,z,.528,1.216,.516,teal);
   casement(h,s*11.795,2.875,z,4.84,2.579,h.night,-s);
   if(up){
    h.rod([8.43*s,4.719,z],[2.881*s,5.951,z],.081,teal,'metal');
    b(s*2.928,5.396,z,.116,1.083,6.556,h.night?0x465563:0xdcecef,'glow');
   }
  }
 }
 for(let k=-4;k<=4;k++)b(k*2.613,.006,0,.026,.019,46.636,0x776655);
 for(let k=-9;k<=9;k++)b(0,.006,k*2.435,24.116,.019,.029,0x776655);
 const fruits=['柑 橘','梨 子','蘋 果','雜 糧'];
 for(const s of sides)for(let i=-2;i<=2;i++){
  const x=5.172*s,z=i*6.671,key=(i+2+(s>0?2:0))%4,fish=s===1&&i%2===0;
  stand(h,x,z,up?fruits[key]:fish?'鮮 魚':i%2?'時 蔬':i===0?'過 秤':'青 菜');
  if(!up&&fish)ice(h,x,z);
  else for(let j=-1;j<=1;j++){
   if(!up&&s<0&&i===0&&j===0)scales(h,x,z);
   else basket(h,x+j*1.768,z,up?key:-1,j+3*i);
  }
  if(i!==2||s<0)h.actor(3*(i+2)+(s>0?1:2),x-.119,z-1.721,.114,'clerk');
 }
 clock(h,0,3.117,-22.965,.79);
 // A half flight turns behind the landing. Upstairs the descending
 // flight is screened by a parapet, not another flight climbing to the roof.
 if(!up){
  for(let j=0;j<15;j++)b(5.23,.084*(j+1),-18.816-j*.267,3.158,.168*(j+1),.268,stone,'marble');
  b(5.23,1.26,-23.051,3.158,2.52,.758,stone,'marble');
  for(const s of sides)h.rod([5.23+s*1.521,1.016,-18.696],[5.23+s*1.521,3.453,-22.664],.057,teal);
 }else{
  b(5.23,.027,-20.96,3.167,.057,4.492,ink);
  for(let j=0;j<9;j++)b(5.23,.061,-18.822-j*.323,3.115,.02,.071,stone);
  for(const s of sides){
   b(5.23+s*1.517,.535,-20.965,.146,1.071,4.582,stone);
   b(5.23+s*1.517,1.118,-20.965,.193,.102,4.635,teal);
  }
 }
 h.solid(5.23,-20.916,3.204,4.484);
 plaque(h,5.23,3.872,-22.325,3.133,up?'下　樓':'樓 上 果 品',teal);
 // Stock and stall assignment are estimates. No later commercial arcade.
 if(!up){
  close(h,'greens','选青菜',-5.12,8.421,'挑一篮青菜','摊主把当日的青菜分装在竹筐里。',[-4.357,2.041,8.586],[-5.212,1.362,6.723],49,{
   use({book,inspect,receipt}){book.greens=true;inspect();receipt('八 仙 橋 菜 場','時蔬　·　壹籃','中间的秤台可以复秤');}
  });
  close(h,'weigh','过秤',-5.2,1.791,'看秤杆落稳','两侧秤盘轻摆，静止后便可提走青菜。',[-5.198,1.984,2.203],[-5.18,1.604,0],52,{
   use({book,inspect}){book.greens=book.weighed=true;inspect();}
  });
  close(h,'fish','鱼摊',5.232,1.913,'看鲜鱼','冰床上铺着整尾鲜鱼。',[6.457,2.316,2.341],[5.267,1.25,-.062],49);
  landing(h,'fruitHall','上二楼',5.219,-17.336,'上二楼',2,5.219,-17.336,[5.23,2.242,-21.882],0);
 }else{
  close(h,'citrus','选柑橘',5.136,1.856,'拣一包柑橘','冬日的果品摊，竹筐里垒着柑橘。',[4.369,2.197,1.763],[5.224,1.313,-.044],50,{
   use({book,inspect,receipt}){book.orange=true;inspect();receipt('二 樓 果 攤','柑橘　·　壹包',book.weighed?'青菜已经称好，一同收进提篮':'已用纸包好，可带下楼');}
  });
  close(h,'grain','杂粮',-5.225,8.633,'看杂粮摊','走道两侧还有南货和杂粮。',[-4.975,1.684,10.847],[-5.194,1.555,6.696],54);
  close(h,'clerestory','高窗',0,-5.205,'看采光高窗','钢筋水泥柱承托横梁，长排高窗为中间过道采光。',[.09,1.693,-2.473],[0,4.591,-9.004],73);
  landing(h,'fishHall','下一楼',5.219,-17.336,'回到一楼',1,5.219,-17.336,[5.23,2.242,-21.882],0);
 }
}
