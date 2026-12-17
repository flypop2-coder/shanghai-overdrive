// Great Northern Cable Office, Edward VII Rd. A playable reconstruction,
// not a surviving floor plan. Chinese commercial codes for 平 and 安.
// https://museum.chinatelecom.com.cn/yj/txkp/202412/t20241217_85719.html
// https://www.gcs.gov.mo/news/detail/zh-hans/M20LbIfviE
import {sides,brass,black,ivory,walnut,milk,clock,desk,bulb,casement,counterLamp,pot,moving,stop} from './fittings.js';
const jade=0x1b4840,stone=0xc9ad7c,ink=0x302723,red=0x873a2c;
export const groups=['1627','1344'];
// Demonstrate the standard numeric dot/dash spelling. Mark lengths, letter
// spacing and the gap between the groups share a single clock with the key.
const digits=['-----','.----','..---','...--','....-','.....','-....','--...','---..','----.'];
export function signals(){
 const list=[];
 let at=0;
 for(const g of groups){
  for(const digit of g){
   for(const mark of digits[digit]){
    const len=mark==='.'?1:3;
    list.push([at*.066,(at+len)*.066]);at+=len+1;
   }
   at+=2;
  }
  at+=4;
 }
 return list;
}
const messageCode=signals();
function sender(h,x,z,send){
 const {box,cyl,rod}=h;
 box(x,1.093,z,.78,.066,.48,walnut,'wood');
 box(x,1.134,z,.701,.026,.401,brass,'metal');
 for(const s of sides){
  const a=x+.204*s;
  cyl(a,1.232,z-.129,.05,.164,black,'metal',12);
  cyl(a,1.321,z-.129,.051,.022,brass,'metal');
  cyl(a,1.32,z-.129,.039,.093,ink,'metal',16);
  rod([a,1.19,z-.09],[x+.054*s,1.265,z+.025],.019,brass,'metal');
 }
 cyl(x,1.224,z+.124,.026,.117,brass,'metal');
 box(x,1.228,z-.036,.162,.142,.063,ink,'metal');
 rod([x-.096,1.292,z-.029],[x+.096,1.292,z-.029],.028,brass,'metal');
 moving(h,x,1.299,z-.03,k=>{
  k.box(0,0,.054,.056,.029,.326,brass,'mirror');
  k.cyl(0,.038,.202,.055,.048,black,'mirror',16);
 },(o,t)=>{
  const elapsed=t-send.start;
  if(elapsed<0)return;
  const hit=messageCode.find(([a,b])=>elapsed>=a&&elapsed<b);
  o.rotation.x=hit?.146:0;
  if(hit&&hit!==send.last){
   send.last=hit;send.audio?.key?.(hit[1]-elapsed);
  }
 });
 // Paper register, brass drive wheels and take-up spool.
 box(x+.761,1.117,z-.033,.534,.104,.471,black);
 for(const side of sides){
  const X=x+.769+side*.151;
  rod([X,1.164,z-.056],[X,1.485,z-.056],.037,brass,'metal');
  rod([X,1.469,z-.145],[X,1.469,z+.012],.117,ivory);
  rod([X,1.469,z+.007],[X,1.469,z+.029],.129,brass,'metal',20);
  rod([X,1.469,z+.025],[X,1.469,z+.069],.037,black);
 }
 box(x+.774,1.578,z-.031,.319,.011,.084,ivory);
}
function script(h,x,z){
 desk(h,x,z,3.2,1.144,1.015);
 h.box(x,1.025,z,2.943,.017,.958,jade,'velvet');
 counterLamp(h,x,1.04,z-.281);
 for(const side of sides){
  const a=x+side*.666;
  h.box(a,1.067,z+.166,.622,.048,.435,ivory);
  h.box(a,1.092,z+.015,.551,.003,.023,red);
  for(let i=1;i<7;i++)h.box(a,1.092,z+.023+i*.046,.559,.004,.004,ink);
  for(let j=-5;j<=5;j++)h.box(a+j*.055,1.092,z+.207,.004,.004,.276,red);
  h.box(a,1.068,z-.297,.541,.043,.287,0xcdac73);
  h.cyl(a+side*.501,1.094,z,.071,.101,black,'mirror');
  h.rod([a+side*.501,1.102,z],[a+side*.629,1.433,z-.041],.009,walnut);
 }
}
export function cable(h){
 const {box,cyl,sign,solid}=h;
 const send={start:Infinity};
 const height=7.68;
 box(0,-.119,0,20,.229,26,0xbfa883,'marble');
 box(0,height,0,20,.34,26,stone);
 // Pale terrazzo with a double Greek key border, mahogany dados, raised bays.
 for(let x=-9;x<=9;x++)for(let z=-12;z<=12;z++)box(x,.003,z,.984,.022,.984,(x+z)%2?0xd7c7a9:0xe1d1b8,'marble');
 for(const s of sides){
  box(s*10,3.82,0,.25,7.76,26,0xe2d2af);
  box(0,3.82,s*13,20,7.76,.25,0xe2d2af);
  box(0,.738,s*12.82,20,1.46,.178,walnut,'wood');
  box(s*9.829,.738,0,.178,1.46,26,walnut,'wood');
  for(const k of [0,.14,.493]){
   box(s*(8.42+k),.02,0,k===0?.135:.047,.011,23.86,ink);
   box(0,.02,s*(11.42+k),17.89,.011,k===0?.135:.047,ink);
  }
  for(const y of [.155,1.49,5.99,6.37,7.207]){
   box(s*9.748,y,0,.16,.176,26,y<2?brass:stone);
   box(0,y,s*12.754,20,.176,.163,y<2?brass:stone);
  }
  for(const z of [-10,-5,0,5,10]){
   casement(h,s*9.792,3.584,z,3.667,3.886,h.night,-s);
   for(let j=0;j<4;j++)box(s*9.617,5.34-j*.103,z,.164,.093,3.66,j%2?walnut:stone);
  }
  for(const z of [-8.8,-2.3,4.22,9.87]){
   const x=s*6.62;
   solid(x,z,1.04,1.04);
   box(x,.46,z,1.07,.907,1.07,jade,'marble');
   cyl(x,3.725,z,.41,5.91,0xdfcaac,'marble',16,.323);
   for(const y of [.19,.861,1.12,6.13,6.39])cyl(x,y,z,.507,.13,brass,'metal',16);
   box(x,6.666,z,1.1,.442,1.1,stone);
   box(x,7.181,z,1.45,.62,1.45,ivory);
   box(x,7.34,0,1.52,.499,26,stone);
  }
  for(const z of [-8.6,-1.02,7.47]){
   bulb(h,s*3.426,5.3,z,2.31,1.72);
   box(0,7.347,z,19.79,.46,.52,ivory);
  }
  for(const x of [3.56,5.64,7.72]){
   box(s*x,2.846,-12.452,1.93,5.58,.636,walnut,'wood');
   for(let j=0;j<11;j++)for(const k of sides){
    const a=s*x+.42*k,y=.49+j*.437;
    box(a,y,-12.082,.774,.39,.13,0x804b33,'wood');
    box(a,y,-12.002,.297,.126,.029,brass,'metal');
    box(a,y,-11.975,.154,.034,.069,ink);
   }
  }
  solid(s*5.64,-12.43,6.28,1.03);
  for(const z of [-9,-6]){
   desk(h,s*4.319,z,3.27,1.35);
   counterLamp(h,s*4.58,.84,z);
   for(let j=-6;j<=6;j++)cyl(s*3.78+j*.065,.901,z+.286,.019,.126,black);
  }
  pot(h,s*8.48,.014,10.921,.595);
  pot(h,s*8.48,.014,-1.303,.517);
  solid(s*8.48,10.921,1.32,1.32);solid(s*8.48,-1.303,1.1,1.1);
 }
 for(const z of [-5.8,4.6])h.lamp(0,4.97,z,milk,26,11);
 clock(h,0,4.431,-12.316,1.417);
 sign(0,2.018,-12.34,4.256,.582,'SHANGHAI',ivory,jade);
 for(const s of sides){
  box(1.28*s,2.04,12.675,2.52,4.11,.223,walnut,'wood');
  box(1.28*s,2.637,12.54,2.09,2.318,.026,0x365351,'mirror');
  cyl(.303*s,1.36,12.473,.045,.577,brass,'metal');
 }
 script(h,-3.37,5.9);
 box(-3.37,1.293,5.558,1.608,.312,.023,brass,'metal');
 for(const s of sides)box(-3.37+s*.656,1.096,5.559,.031,.149,.023,brass,'metal');
 sign(-3.37,1.293,5.579,1.57,.27,'臺 報 填',ivory,jade);
 desk(h,3.322,2.91,3.25,1.29,.959);
 for(let i=0;i<6;i++){
  const x=4.23+i*.093;
  box(x,1.203,2.83,.084,.471,.39,i%2?jade:walnut,'wood');
  for(const y of [1.089,1.329])box(x,y,3.031,.086,.016,.011,brass,'metal');
 }
 counterLamp(h,2.269,.964,2.72);
 for(const s of sides){
  const x=3.352+s*.278;
  box(x,1.011,3.069,.544,.119,.691,red);
  box(x,1.077,3.069,.518,.061,.68,ivory);
  sign(x,1.327,2.774,.455,.223,s<0?'平 1627':'安 1344',ink,ivory);
  box(x,1.183,2.745,.036,.246,.024,brass,'metal');
  for(let line=0;line<9;line++)for(let k=0;k<4;k++)box(x+(k-1.5)*.121,1.11,2.825+line*.061,.089,.004,.006,line%3?ink:red);
  box(x,1.327,2.754,.477,.231,.031,walnut);
 }
 // Public counter, labelled screens, cable instrument and a slatted mail rack.
 const z=-2.914;
 box(0,.543,z,12.49,1.001,.786,walnut,'wood');
 box(0,1.012,z,12.71,.094,1.23,jade,'marble');
 solid(0,z,12.71,1.23);
 for(let i=-3;i<=3;i++){
  const x=i*1.726;
  box(x,.547,z+.401,1.533,.803,.029,brass,'metal');
  box(x,.546,z+.418,1.471,.73,.037,0x59311e,'wood');
  if(i)box(x,2.02,z-.399,1.673,1.377,.052,0x9a9b81,'glass');
  if(i)for(let j=-2;j<=2;j++)box(x+j*.319,2.03,z-.345,.029,1.35,.037,brass,'metal');
 }
 for(let j=0;j<=7;j++)box((j-3.5)*1.726,2.051,z-.365,.113,1.99,.164,walnut,'wood');
 for(const side of sides){
  box(side*8.16,1.444,z,3.164,2.891,.21,jade,'wood');
  solid(side*8.16,z,3.164,.27);
  counterLamp(h,2.371*side,1.064,z);
  sign(3.44*side,2.868,z-.08,2.89,.389,side<0?'收 報':'詢 問',ivory,jade);
 }
 for(const j of [3.98,4.67,5.36])box(0,j,z,11.276,.058,.39,brass,'metal');
 box(0,2.907,z-.241,12.221,.469,.31,walnut,'wood');
 sign(0,2.907,z-.076,3.097,.392,'交 發　TELEGRAMS',ivory,jade);
 box(0,4.655,z,11.03,1.62,.186,walnut,'wood');
 sign(0,4.906,z+.118,10.77,.761,'司 公 報 電 北 大 國 麥 丹',ivory,jade);
 sign(0,4.216,z+.118,10.77,.535,'THE  GREAT  NORTHERN  TELEGRAPH  COMPANY',ivory,jade);
 sender(h,-.365,z+.168,send);
 h.actor(4,0,-4.06,0,'clerk');h.actor(7,3.41,-4.14,0,'clerk');
 h.actor(11,-3.41,-4.13,0,'clerk');h.actor(9,-3.548,-1.697,Math.PI);
 h.actor(5,4.514,4.208,Math.PI);
 const actions=[
  ['form','填报台',-3.37,7.16,'填写报单','拟电文，向香港家人报平安',[-3.37,1.06,6.04],['上 海　至　香 港','平 安','电文两字　·　到检码台查中文电码']],
  ['code','检码台',3.332,4.161,'检中文电码','一字四码，两字分为两组',[3.311,1.248,2.945],['中 文 電 碼','平 1627　安 1344','两组电码　·　请到中央柜台交发']],
  ['dispatch','交发口',0,-1.32,'交发家电','看电键起落，听两组长短讯号',[0,1.356,-2.79],['大 北 電 報 公 司','平安　已交发','上海　至　香港　·　听电键示范中文电码']]
 ];
 h.hint=b=>['先到左侧填报台写一份家电','下一站　检码台','把检好的电码交给报务员','家电已交发，可回柜台重听示范'][b.telegram||0];
 actions.forEach(([id,title,x,z,label,detail,look,slip],i)=>{
  stop(h,id,title,x,z,label,detail,look,{
   caption:b=>b.telegram>i?['重读报单','重看电码','重听电码'][i]:label,
   use({book,walkTo,receipt,message,t,audio}){
    const stage=book.telegram||0;
    if(stage<i){message(h.hint(book));walkTo(actions[stage][0]);return;}
    book.telegram=Math.max(stage,i+1);
    receipt(...slip);
    if(i===2)Object.assign(send,{start:t+.58,last:null,audio});
   }
  });
 });
}
