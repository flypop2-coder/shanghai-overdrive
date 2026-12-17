// Playable interpretations. Observation points and customer transactions
// are game scenes, not transcripts of shop records or production manuals.
import * as T from 'three';
import {illustration} from './hall.js';
import {shell,plaque,close} from './east-rooms.js';
import {desk,teapot,bulb,counterLamp,clock,pot,moving,casement,brass,black,ivory,walnut,sides} from './fittings.js';
const pi=Math.PI,paper=0xf5e1b6,red=0x9b3224,green=0x205245,flint=0x403e38,cream=0xe1ceb1,
 blue=0x23394a,wood=0x9c5d33,iron=0x454540,steel=0x969587,copper=0xb36a38,orange=0xec973e;

// Original short reading passage, set right to left like a vertical
// composing stick. The proof and the sheet leaving the press differ.
const passage=[
 '蘇州河上','清晨，薄霧漸開。','小沙渡的木船','載著過河的人。','一聲鐘響，路口','的車伕拉起車，','趕往書局送稿。','印機轉動，白紙','上便添了字。','民國廿五年冬'
];
function sheet(h,x,y,z,w,d,draw,res=896){
 if(typeof document==='undefined')return;
 const map=illustration(res,Math.round(res*d/w),draw);
 const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,toneMapped:false}));
 m.rotation.x=-pi/2;m.position.set(x,y,z);h.root.add(m);
 return m;
}
function printed(proof){
 return (c,w,d)=>{
  c.fillStyle='#efdfb9';c.fillRect(0,0,w,d);
  c.strokeStyle='#805942';c.lineWidth=3;c.strokeRect(w*.036,d*.064,w*.928,d*.872);
  c.strokeRect(w*.047,d*.078,w*.906,d*.844);
  c.textAlign='center';c.textBaseline='middle';
  const W=.09*w,H=d*.09;
  for(const [i,column]of passage.entries()){
   const x=w*.906-W*i;
   c.fillStyle='#262222';
   if(i>0){c.lineWidth=1;c.strokeRect(x-W*.5,d*.081,W,d*.838);}
   c.font='bold '+H*(i===0?1.25:.864)+'px "Songti SC",serif';
   for(let j=0;j<column.length;j++){
    const y=d*.162+H*(i===0?1.376:1)*j,err=proof&&i===6&&j===2;
    c.fillText(err?'暑':column[j],x,y);
    if(err){
     c.strokeStyle='#a02c1d';c.lineWidth=4;
     c.beginPath();c.ellipse(x,y,H*.57,H*.5,.314,0,2*pi);c.stroke();
     c.beginPath();c.moveTo(x+H*.35,y-H*.39);c.lineTo(x+W*.42,y-H*2.13);c.stroke();
     c.fillStyle='#b6231a';c.fillText('書',x+W*.42,y-H*2.76);
     c.fillStyle='#262222';c.strokeStyle='#805942';
    }
   }
  }
 };
}
function works(h,label){
 shell(h,10,10.5,6.77,0xcfc8b4);
 const b=h.box;
 for(let j=-2;j<=2;j++){
  const z=j*4.531;
  for(const s of sides){
   casement(h,s*9.627,3.276,z,3.91,3.67,h.night,-s);
   b(8.964*s,3.151,z,.377,6.356,.416,green);
   b(8.964*s,.271,z,.583,.541,.649,flint);
   h.rod([0,6.446,z],[s*8.95,5.46,z],.077,green);
   for(let k=0;k<5;k++){
    h.rod([s*k*1.78,5.46,z],[s*(k+.5)*1.78,6.469-k*.185,z],.043,iron);
    h.rod([s*(k+1)*1.78,5.46,z],[s*(k+.5)*1.78,6.469-k*.185,z],.043,iron);
   }
  }
  b(0,5.435,z,18.198,.177,.14,green);
 }
 for(const s of sides)b(1.436*s,.012,0,.071,.02,19.18,0xb79152);
 clock(h,0,4.481,-10.231,.573);
 plaque(h,0,3.176,-10.164,6.54,label);
 for(const x of [-7.61,-4.65,4.65,7.61])casement(h,x,3.104,-10.218,2.635,3.168,h.night);
}
function crate(h,x,z,w,y=.02){
 const b=h.box;
 b(x,y+.392,z,w,.772,.867,wood,'wood');
 for(const a of sides){
  b(x+w*.436*a,y+.396,z+.46,.112,.781,.083,walnut);
  b(x,y+.395+.318*a,z+.461,w,.094,.082,walnut);
 }
 b(x,y+.399,z+.445,w*.482,.311,.036,paper);
}
function cartons(h){
 for(const s of sides)for(let j=0;j<4;j++){
  const x=s*(3.48+1.396*j);
  h.solid(x,-8.908,1.3,1.085);
  for(let k=0;k<=j%3;k++)crate(h,x,-8.908,1.29,.023+k*.793);
 }
}
function wheel(h,x,y,z,R,axis='z',speed=1){
 const part=moving(h,x,y,z,k=>{
  k.rod([0,0,-.134],[0,0,.134],R*.291,black,'metal',16);
  for(let j=0;j<24;j++){
   const p=a=>[R*Math.cos(pi*a/12),R*Math.sin(pi*a/12),0];
   k.rod(p(j),p(j+1),R*.086,iron,'metal',7);
   if(j%4===0)k.rod([0,0,0],p(j),R*.061,green,'metal',6);
  }
  k.box(R*.758,0,.033,R*.434,R*.119,.117,brass);
 },(o,t)=>o.rotation.z=-t*speed);
 if(axis==='x')part.rotation.y=pi/2;
}
const editions=['地理','辭書','國文'];
// Carry the customer's selection between the two real premises.
export function pressWorks(h){
 works(h,'廠 總 刷 印 局 書 華 中');cartons(h);
 const b=h.box;
 desk(h,-5.5,5.632,5.162,1.632,.923);
 counterLamp(h,-7.163,.922,5.418);
 h.actor(13,-6.37,4.42,.49,'clerk');
 for(let i=0;i<3;i++){
  const x=-4.47-i*.716;
  for(let j=0;j<4;j++)b(x,.956+j*.061,5.658,.467,.053,.719,[red,green,blue][i],'velvet');
  sheet(h,x,1.168,5.66,.32,.478,(c,w,d)=>{
   c.fillStyle='#f4dfb1';c.fillRect(0,0,w,d);
   c.strokeStyle='#794538';c.lineWidth=4;c.strokeRect(11,11,w-22,d-22);
   c.textAlign='center';c.fillStyle='#292c2e';c.font='bold 80px "Songti SC",serif';
   c.fillText(editions[i][0],w/2,135);c.fillText(editions[i][1],w/2,228);
   c.font='bold 28px "Songti SC",serif';c.fillText('局 書 華 中',w/2,322);
  },256);
 }
 const type=-5.4;
 h.solid(type,-2.808,5.894,2.078);
 b(type,1.428,-3.397,5.851,2.823,.875,walnut,'wood');
 for(let i=0;i<16;i++)for(let j=0;j<9;j++){
  const x=type+(i-7.5)*.354,y=.197+.306*j;
  b(x,y,-2.935,.319,.27,.226,wood,'wood');
  b(x,y,-2.804,.174,.116,.047,paper);b(x,y-.041,-2.748,.104,.028,.064,iron);
 }
 desk(h,type,-2.238,5.879,1.073,.912);
 for(let i=0;i<16;i++)for(let j=0;j<5;j++){
  const x=type-.852+i*.119,z=-2.561+.163*j;
  b(x,1.015,z,.103,.185,.131,(i+j)%3?steel:iron,'metal');
 }
 // One transparent sheet over all the sorts, not a draw call per glyph.
 const sorts=sheet(h,type+.0405,1.111,-2.235,1.904,.815,(c,w,d)=>{
  const glyphs='蘇州河上小沙渡木船印機白紙書局晨鐘';
  c.font='bold 41px "Songti SC",serif';c.textBaseline='middle';c.textAlign='center';
  for(let i=0;i<16;i++)for(let j=0;j<5;j++){
   c.save();c.translate(w*(i+.5)/16,d*(j+.5)/5);c.scale(-1,1);
   c.fillStyle='#4c4c46';c.fillRect(-23,-29,46,58);c.fillStyle='#dcdccb';
   c.fillText(glyphs[(i*5+j)%glyphs.length],0,0);c.restore();
  }
 },1024);
 if(sorts)sorts.material.alphaTest=.5;
 plaque(h,type,3.131,-3.083,2.244,'房 字 揀',red);
 h.actor(5,-2.208,-2.51,-1.31);
 const X=4.936;
 desk(h,X,5.681,4.97,1.606,.965);
 counterLamp(h,3.421,.96,5.562);
 b(X,.999,5.697,1.421,.071,.925,paper);
 sheet(h,X,1.04,5.697,1.418,.921,printed(true));
 b(X+1.082,1.08,5.761,.064,.055,.781,red);
 h.actor(10,5.76,4.36,.21,'clerk');
 h.solid(5.268,-2.83,5.784,4.183);
 b(5.283,.271,-2.91,5.441,.559,3.958,iron,'metal');
 for(const s of sides){
  b(5.28+s*2.319,1.154,-3.154,.367,2.219,3.29,green);
  b(5.28+s*2.319,2.297,-3.154,.571,.26,3.328,green);
 }
 for(let i=0;i<4;i++)h.rod([3,1.597+.584*(i%2),-1.943-i*.638],[7.62,1.597+.584*(i%2),-1.943-i*.638],.391,i%2?steel:black,'metal',18);
 wheel(h,7.89,1.594,-2.694,1.164,'x',2.318);
 wheel(h,3.805,1.174,-1.307,.66,'z',3.238);
 b(5.279,.986,-1.479,3.589,.097,1.227,walnut);
 moving(h,5.366,1.056,-1.294,k=>{
  k.box(0,0,0,1.552,.022,.938,paper);
  sheet(k,0,.013,0,1.55,.935,printed(false));
 },(o,t,dt,s)=>{o.visible=!!s.book.macProof;o.position.z=-1.694+1.088*(.5-.5*Math.cos(t*2.318));});
 h.hint=()=> '从福州路门市带来的选书条，在这间厂房也可以使用。';
 close(h,'order','领稿',-5.415,7.18,'领取书稿','沿用福州路中华书局的选书结果，未选书时领取国文样稿。',
 [-5.681,2.345,6.981],[-5.171,1.117,5.653],49,{use({book,receipt,inspect}){
  book.macTitle=editions[book.edition??2];book.macType=book.macProof=false;inspect();
  receipt('中 華 書 局　·　澳 門 路',book.macTitle+'　樣稿','印刷所收稿　下一站揀字房');
 }});
 close(h,'sort','拣字',type,-.872,'拣选活字','按书稿排字。木柜前的字盘上能看到铅字。',
 [-5.02,1.833,-.524],[type,1.351,-2.624],52,{use({book,message,inspect}){
  inspect();book.macType=!!book.macTitle;message(book.macType?'字盘已排好，可以校样':'可以先在领稿桌取稿');
 }});
 close(h,'proof','校样',X,7.139,'圈出错字','在桌上检查样页和红笔标记。',
 [X,1.966,6.22],[X,1.014,5.732],51,{use({book,message,inspect}){
  inspect();book.macProof=!!book.macType;message(book.macProof?'校样已核对，可以开印':'先领稿并排好字盘');
 }});
 close(h,'printRun','印刷',5.309,.258,'查看滚筒印刷机','看纸从滚筒下送到接纸台。',
 [3.906,2.151,2.128],[5.453,1.321,-1.886],54,{use({book,inspect,receipt}){
  inspect();if(!book.macProof)return;
  book.macCopy=book.macTitle;receipt('中 華 書 局　·　試 印',book.macCopy+'　樣張','澳門路總廠　已印妥');
 }});
}

function bottle(h,x,y,z){
 h.cyl(x,y+.131,z,.078,.262,0x4c351e,'paint',10);
 h.cyl(x,y+.289,z,.078,.066,0x4c351e,'paint',10,.036);
 h.cyl(x,y+.36,z,.032,.099,0x4c351e,'paint',10);
 h.cyl(x,y+.165,z,.081,.133,ivory,'paint',10);
 h.cyl(x,y+.406,z,.037,.021,brass,'metal',10);
 h.box(x,y+.166,z+.078,.066,.069,.013,red);
}
export function union(h){
 works(h,'司 公 限 有 酒 啤 海 上');cartons(h);
 const b=h.box;
 for(const z of [-4.816,-.183,4.413]){
  const x=-5.621;
  h.solid(x,z,4.461,4.147);
  h.cyl(x,.322,z,2.037,.669,0x644533,'paint',36);
  h.cyl(x,1.366,z,1.937,1.487,copper,'metal',40);
  h.cyl(x,2.573,z,1.935,.939,copper,'metal',40,.478);
  h.cyl(x,4.686,z,.41,3.341,copper,'metal',24);
  for(const [y,r]of [[.766,1.975],[1.97,1.985],[3.168,.466],[4.675,.459],[5.996,.457]])
   h.cyl(x,y,z,r,.115,brass,'metal',36);
  const Z=z+1.89;
  h.rod([x,1.415,Z],[x,1.415,Z+.129],.43,flint,'paint',26);
  h.rod([x,1.415,Z+.13],[x,1.415,Z+.14],.324,0x34494b,'metal',24);
  for(let i=0;i<10;i++)h.ball(x+.388*Math.cos(i*pi/5),1.415+.388*Math.sin(i*pi/5),Z+.154,.038,.038,.032,brass);
  for(const s of sides)h.cyl(x+s*1.902,1.841,z,.069,3.62,brass,'metal',8);
 }
 h.rod([-3.456,3.482,-6],[-3.456,3.482,5.831],.098,brass,'metal');
 for(const s of sides){
  const x=5.42+s*.632;
  b(x,.878,.174,.175,.249,12.481,green);
  b(x,.989,.174,.181,.053,12.491,steel);
  for(let i=-5;i<=5;i+=2)b(x,.446,i*1.129,.116,.91,.14,iron);
 }
 b(5.42,.987,.174,1.219,.129,12.433,black);
 h.solid(5.421,.174,2.556,12.74);
 for(let j=0;j<20;j++){
  moving(h,5.42,1.056,0,k=>{
   bottle(k,0,0,0);bottle(k,-.339,0,0);bottle(k,.339,0,0);
  },(o,t)=>o.position.z=(j*.606+t*.742)%12.12-5.87);
 }
 for(const z of [-4.981,-.082,4.142]){
  for(const s of sides)b(5.42+s*.909,.985,z,.24,2.001,.51,green);
  b(5.42,2.056,z,2.317,.327,.797,green);
  for(const s of [-1,0,1])h.cyl(5.42+s*.339,1.734,z,.086,.49,steel,'metal');
  wheel(h,4.218,1.591,z,.631,'x',1.78);
 }
 h.actor(5,7.37,-1.52,-1.412);h.actor(13,-2.43,-4.4,-1.823);
 desk(h,5.632,7.887,3.821,1.075,1.021);
 for(let k=0;k<4;k++)bottle(h,4.622+k*.478,1.028,7.923);
 const X=5.82;
 b(X,2.261,7.824,1.529,1.497,.078,paper);
 h.sign(X,2.473,7.872,1.043,.638,'U B',red);
 h.sign(X,1.967,7.874,1.289,.28,'UNION BREWERY',black);
 for(const s of sides)b(X+s*.704,1.738,7.755,.097,1.641,.126,wood);
 close(h,'copper','铜锅',-5.701,7.232,'看铜锅与管道','弧面的铜锅、立管与检查窗。',[-3.147,2.142,8.763],[-5.653,1.86,4.488],55);
 close(h,'vessels','酿造间',-2.638,-2.097,'沿罐列查看','参观时可从中央通道看整列铜锅。',[-2.121,2.827,7.116],[-4.845,2.722,-1.663],61);
 close(h,'conveyor','灌装线',3.218,-.158,'看玻璃瓶行进','玻璃瓶排成三列通过机架和传送带。',[2.905,1.859,2.723],[5.428,1.346,-.362],42);
 close(h,'unionCard','商标',5.41,8.985,'查看友啤商标','以战前英文缩写和广告为参考绘制的展样。',[5.59,1.781,9.816],[5.74,1.86,7.861],55);
}

const menu=['清蒸鯿魚','紅燒魚','時蔬'];
function plate(h,x,y,z,type){
 h.cyl(x,y,z,.314,.079,ivory,'paint',36,.47);
 h.cyl(x,y+.039,z,.421,.014,blue,'paint',36);
 h.cyl(x,y+.055,z,.406,.018,type===1?0x7e3523:0xf6e6bc,'paint',36);
 if(type!==2){
  const color=type?0x9c4722:0xcab89b;
  h.ball(x,y+.132,z,.284,.106,.137,color,'paint',18);
  h.ball(x-.227,y+.143,z,.101,.087,.105,color);
  h.ball(x-.244,y+.214,z+.019,.029,.02,.022,black);
  for(const s of sides)h.ball(x+.279,y+.127,z+.045*s,.097,.042,.065,color);
 }
 for(let i=0;i<14;i++){
  const a=i*2.4,d=.097+i*.016;
  const X=x+Math.sin(a)*d*.741,Z=z+Math.cos(a)*d;
  h.box(X,y+.159+.077*Math.cos(a)*Math.cos(a),Z,.034,.038,.121,i%4?0x477037:orange,'paint',a);
 }
}
export function juxing(h){
 shell(h,8.825,8.79,4.514);
 const b=h.box;
 for(const s of sides)for(const z of [-5.48,-1.725,2.101,5.866]){
  casement(h,s*8.581,2.444,z,3.184,2.186,h.night,-s);
  b(s*8.278,2.26,z-1.746,.235,4.531,.225,red,'wood');
 }
 for(const [x,z]of [[-5.423,1.341],[-5.423,5.787],[4.69,.113],[4.69,-4.414]]){
  h.solid(x,z,3.724,3.734);
  h.cyl(x,.331,z,.248,.686,walnut,'wood',12,.548);
  h.cyl(x,.787,z,1.211,.121,walnut,'wood',32);
  h.cyl(x,.859,z,1.138,.034,0xe8cb93,'velvet',32);
  for(let i=0;i<6;i++){
   const a=i*pi/3,dx=Math.sin(a),dz=Math.cos(a);
   const X=x+dx*1.49,Z=z+dz*1.49;
   b(X,.438,Z,.601,.082,.534,wood,'wood',a);
   b(x+dx*1.731,.842,z+dz*1.731,.567,.54,.069,walnut,'wood',a);
   for(const s of sides)b(X+.226*s*dz,.22,Z-.226*s*dx,.066,.436,.072,walnut);
   h.cyl(x+dx*.929,.932,z+dz*.929,.076,.11,ivory,'paint',12,.125);
   for(const s of sides)b(x+dx*.888+(.184+s*.013)*dz,.886,z+dz*.888-(.184+s*.013)*dx,.012,.012,.297,walnut,'wood',a);
  }
  if(x<0)plate(h,x,.91,z,z>3?0:2);
  teapot(h,x+.547,.882,z+.153);
 }
 desk(h,5.093,5.312,4.624,1.446,1.128);
 const X=5.229,Z=5.223;
 h.actor(5,4.561,4.154,.11,'clerk');
 b(X,1.798,Z,2.416,1.28,.133,wood,'wood');
 for(const [i,food]of menu.entries())h.sign(X,2.171-i*.365,Z+.077,2.082,.354,food,ivory);
 counterLamp(h,3.411,1.127,5.225);
 desk(h,-5.126,-3.007,5.476,1.09,1.15);h.actor(13,-5.119,-4.123,0,'clerk');
 for(const x of [-6.762,-5.162,-3.562]){
  h.cyl(x,1.229,-3,.636,.139,wood,'wood',24);
  h.cyl(x,1.396,-3,.619,.063,iron,'metal',24);
  h.ball(x,1.421,-3,.518,.156,.521,iron,'metal',18);
  h.cyl(x,1.613,-3,.097,.105,walnut);
  for(let j=0;j<4;j++)moving(h,x,1.679,-3,k=>k.ball(0,0,0,.1,.183,.126,ivory,'glass',7),
   (o,t)=>{const a=(t*.76+j*.25)%1;o.position.y=1.607+a*.716;o.position.x=x+Math.sin(t*2+j)*.12;o.scale.setScalar(Math.sin(a*pi));});
 }
 for(let i=0;i<3;i++)moving(h,4.69,.931,.113,k=>plate(k,0,0,0,i),(o,t,dt,s)=>{
  o.visible=s.book.served===i;
 });
 desk(h,.184,-6.556,3.735,1.221,1.124);
 counterLamp(h,1.53,1.123,-6.66);
 const x=-.124;
 b(x,1.16,-6.498,1.083,.071,.644,walnut);
 for(let k=0;k<11;k++){
  const X=x-.423+k*.084;
  h.rod([X,1.212,-6.787],[X,1.212,-6.224],.009,brass);
  for(let i=0;i<7;i++)h.ball(X,1.213,-6.729+i*.058+(i<2?0:.102)+.036*Math.sin(k),.039,.036,.026,i===2?red:black);
 }
 h.actor(7,.415,-7.525,0,'clerk');plaque(h,0,3.11,-8.51,4.386,'園 興 聚',red);
 for(const s of sides)pot(h,7.823*s,0,-7.617,.361);
 close(h,'orderFood','点菜',X,6.729,'点一道本帮菜','每点一次切换菜品，去灶间传菜。',[X,1.861,7.577],[X,1.78,Z],43,{
  use({book,inspect,receipt}){
   book.meal=((book.meal??-1)+1)%menu.length;book.served=null;book.paid=false;inspect();
   receipt('聚 興 園　·　堂 食',menu[book.meal],'點菜單　請交灶間');
  }});
 close(h,'stove','灶间',-5.13,-1.834,'将单子交到灶间','看灶台上蒸腾的水汽。',[-4.598,1.851,-.998],[-5.157,1.446,-3.138],55,{
  use({book,inspect,message}){
   inspect();
   if(book.meal==null||book.paid){message('先到门口的柜台点菜');return;}
   book.served=book.meal;message('菜已端到临窗桌上');
  }});
 close(h,'meal','临窗桌',4.69,2.569,'看临窗圆桌','按点菜、传菜的顺序操作，桌上就会摆好你点的菜。',[4.514,2.098,1.354],[4.693,.912,.123],49);
 close(h,'settle','柜账',.081,-5.083,'请堂倌会账','看木框算盘，领一张堂食回单。',[-.149,1.914,-5.986],[-.147,1.146,-6.493],47,{
  use({book,receipt,inspect}){
   inspect();if(book.served==null)return;
   book.paid=true;receipt('聚 興 園　·　遊 戲 擬 單',menu[book.served]+'　壹客','堂食　已結清');
  }});
}

// A mixed shikumen block. The main alley opens onto a tailor's workroom
// and a small courtyard. Individual occupants and the order are invented.
export function hongshou(h){
 const b=h.box;
 h.width=10.14;h.depth=13.1;h.entry=11.81;h.pitch=.105;h.sky=h.night?0x111d31:0x8cc6f6;
 b(0,-.092,0,21,.178,27,0x858179);
 for(let i=-10;i<=10;i++)b(0,.002,i*1.214,20.27,.012,.018,0x545451);
 for(const s of sides){
  b(10.176*s,3.817,0,.26,7.757,26.4,0xb69b88);
  b(0,3.91,13.281*s,20.73,7.966,.318,0x987665);
  for(const j of [-1,0,1]){
   casement(h,4.512*j,5.491,s*13.018,1.692,2.138,h.night);
  }
  for(const z of [-10.6,-5.27,0,5.27,10.6]){
   const open=z===0||s<0&&z<0;
   if(open){
    b(s*6.413,3.69,z,7.572,.216,5.45,walnut,'wood');
    for(const a of sides)b(s*2.741,1.861,z+2.56*a,.296,3.701,.273,red,'wood');
    h.solid(s*2.741,z+2.56,.324,.311);h.solid(s*2.741,z-2.56,.324,.311);
    casement(h,s*9.958,1.943,z,3.611,1.959,h.night,-s);
    bulb(h,s*5.114,2.922,z,.783);
   }else{
    b(s*6.358,1.861,z,7.592,3.76,5.321,0x937766);
    h.solid(s*6.358,z,7.616,5.321);
    b(s*2.495,1.267,z,.143,2.636,1.961,walnut,'wood');
    for(const u of sides){
     b(s*2.434,1.332,z+u*.952,.232,2.731,.222,cream);
     h.ball(s*2.39,1.213,z+u*.151,.062,.079,.067,brass,'metal');
    }
    b(s*2.39,2.693,z,.401,.307,2.65,ivory);
    b(s*2.31,2.935,z,.54,.133,2.947,flint);
    h.sign(s*2.394,2.284,z+1.398,.391,.26,String(21+Math.round(z/2.66)+s),ivory,blue,-s*pi/2);
   }
   b(s*6.38,5.254,z,7.712,3.249,5.28,0x956c53);
   b(s*2.375,3.946,z,.219,.216,5.261,cream);
   casement(h,s*2.391,5.353,z,2.326,1.726,h.night,-s);
   b(s*2.278,6.47,z,.731,.16,3.126,walnut);
   b(s*6.294,6.981,z,8.541,.325,5.246,flint);
  }
 }
 for(let j=-1;j<=1;j++){
  const z=j*5.321+1.57;
  h.rod([-2.447,4.945,z],[2.447,5.107,z],.016,black);
  for(let i=-1;i<=1;i++){
   const X=i*1.24;
   moving(h,X,5.012+i*.043,z,k=>{
    k.box(0,-.573,0,.927,1.156,.022,[ivory,blue,green][i+1],'velvet');
    for(const s of sides)k.box(.326*s,.009,0,.038,.131,.061,wood);
   },(o,t)=>o.rotation.x=.125*Math.sin(1.662*t+i+2.5*j));
  }
 }
 for(let j=-2;j<=2;j++){
  const x=-5.243+j*1.371;
  b(x,1.73,-12.704,1.266,3.543,.962,walnut,'wood');h.solid(x,-12.689,1.266,1);
  for(let i=0;i<6;i++)b(x,.43+i*.486,-12.188,1.11,.371,.152,[green,cream,red,wood,blue][(i+2+j)%5],'velvet');
 }
 plaque(h,-5.116,3.861,-12.656,3.782,'莊 布',red);
 desk(h,-6.3,-6.551,4.146,1.425,.869);h.actor(9,-6.144,-7.646,.333,'clerk');
 for(let j=0;j<7;j++)h.rod([-7.643+j*.434,1.064,-7.09],[-7.643+j*.434,1.064,-6.018],.164,[green,red,blue,ivory][j%4],'velvet');
 desk(h,-5.696,.28,3.713,1.331,.911);h.actor(4,-5.168,-.921,.015,'clerk');
 const X=-5.916;
 b(X,.971,.28,1.223,.105,.718,black);
 b(X+.367,1.248,.28,.247,.571,.222,black);
 b(X,1.483,.28,.956,.187,.209,black);
 b(X-.367,1.392,.28,.154,.257,.162,black);
 wheel(h,X+.569,1.376,.279,.263,'x',5.973);
 counterLamp(h,-7.041,.91,.284);
 moving(h,X-.369,1.186,.279,k=>k.box(0,0,0,.023,.248,.023,steel),
  (o,t)=>o.position.y=1.186+Math.sin(t*10.2)*.058);
 for(const [i,c] of [blue,green,red].entries())moving(h,X-.369,1.048,.556,k=>k.box(0,0,0,.527,.041,.686,c,'velvet'),
  (o,t,dt,s)=>{o.visible=i===(s.book.swatch??0);});
 desk(h,6.467,-1.116,2.828,1.281,.844);teapot(h,6.531,.859,-1.019);
 h.actor(3,7.618,-2.077,-.32);pot(h,9.142,0,.9,.407);
 for(const i of [-1,1])pot(h,1.817*i,0,-11.218,.291);
 b(0,1.373,-12.989,2.667,2.748,.174,walnut,'wood');
 plaque(h,0,3.454,-12.936,2.646,'坊 壽 鴻',green);
 const colors=['靛青','青綠','棗紅'];
 close(h,'alley','总弄',0,7.138,'看弄堂门楣','沿街楼下是铺面，往里进入天井和住家。',[.318,1.742,9.787],[-.443,3.153,-.161],65);
 close(h,'swatch','挑布',-6.222,-4.847,'挑选布料','再次操作更换颜色，缝纫台的布料会一同改变。',[-6.216,2.277,-4.86],[-6.282,1.172,-6.52],56,{
  use({book,inspect,receipt}){book.swatch=((book.swatch??-1)+1)%3;inspect();receipt('鴻 壽 坊　·　布 樣',colors[book.swatch],'揀色　請送裁縫間');}});
 close(h,'stitch','裁缝间',X,1.922,'看缝纫机','手轮带动机针，台面上是刚选好的布料。',[-4.888,1.706,1.673],[X,1.253,.356],43);
 close(h,'tea','天井',6.186,.587,'到天井歇脚','一桌茶水，隔着总弄看裁缝铺。',[8.746,1.737,-.274],[1.543,1.263,-.387],58);
}
