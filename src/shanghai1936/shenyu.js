import * as T from 'three';
import {illustration} from './hall.js';
import {shell,plaque,close} from './east-rooms.js';
import {sides,brass,ivory,walnut,clock,desk,counterLamp,teapot,bulb,moving,casement} from './fittings.js';

// Illustrative shop, not a claim about a particular tenant. Three separate
// impressions, as in the lithography account in Shen Bao, 16 Dec 1925.
// https://m.thepaper.cn/newsDetail_forward_27673873
// https://zh.wikisource.org/wiki/申報/1925/12/16
const blue=0x173738,red=0x9d3223,gold=0xb87729,iron=0x2e3432,green=0x254238,ochre=0xc89952;
const colours=['赭黄','朱红','墨青'];
const paper='#f5e5c0',yellow='#d4a144',cinnabar='#b03e29',ink='#163942';
const firstDay=new Date(Date.UTC(1936,8,1)).getUTCDay();
export function calendar(c,pass){
 c.fillStyle=paper;c.fillRect(0,0,768,1152);
 if(!pass)return;
 const rect=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h);};
 const circle=(x,y,r,f)=>{c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
 const line=(points,f,w=2)=>{
  c.strokeStyle=f;c.lineWidth=w;c.beginPath();for(const p of points)c.lineTo(...p);c.stroke();
 };
 const shape=(points,f)=>{
  c.beginPath();for(const p of points)c.lineTo(...p);c.closePath();c.fillStyle=f;c.fill();
 };
 const text=(v,x,y,size,f,font='Georgia, "Songti SC", STSong, serif')=>{
  c.font='bold '+size+'px '+font;c.fillStyle=f;c.textAlign='center';c.fillText(v,x,y);
 };
 const frame=(x,y,w,h,f,d)=>{c.lineWidth=d;c.strokeStyle=f;c.strokeRect(x,y,w,h);};
 frame(17,17,734,1118,yellow,7);frame(30,30,708,1092,yellow,2);
 for(const x of [55,609])for(let j=0;j<4;j++)rect(x+j*11,59+j*12,103-22*j,5,yellow);
 rect(55,164,658,521,yellow);
 circle(384,467,289,paper);
 for(let i=0;i<24;i++){
  const t=(i+.29)*Math.PI/12;
  const pt=(r,b)=>[384+r*Math.cos(t+b),467+r*Math.sin(t+b)];
  shape([pt(93,0),pt(281,.014),pt(281,.054)],yellow);
 }
 rect(50,621,668,151,paper);
 for(let j=0;j<11;j++)for(let i=0;i<5;i++)rect(64+129*i+(j%3)*16,628+9*j,84,3,yellow);
 for(let j=0;j<7;j++)rect(74+j*89,859,85,40,yellow);
 for(let j=0;j<6;j++)rect(73,906+j*39,621,2,yellow);
 if(pass<2)return;
 circle(382,437,95,cinnabar);
 rect(54,132,660,13,cinnabar);
 text('綢   緞   莊',384,111,76,cinnabar);
 for(const s of [-1,1]){
  for(const j of [0,1,2])rect(385+s*258-43+j*8,754+j*10,86-j*16,4,cinnabar);
  for(let j=0;j<5;j++)rect(82+(s+1)*268+j*12,226-j*12,6,51,cinnabar);
 }
 shape([[352,491],[437,495],[497,617],[349,617]],cinnabar);
 shape([[521,531],[568,537],[609,617],[522,618]],cinnabar);
 for(let i=0;i<7;i++)rect(359+i*8,647+10*i,141-i*14,5,cinnabar);
 text('九 月',384,832,44,cinnabar);
 for(let i=1;i<=30;i++){
  const k=i-1+firstDay;
  if(!(k%7))text(String(i),116,936+39*Math.floor(k/7),30,cinnabar);
 }
 if(pass<3)return;
 // Quay, Customs clock and a timber junk under the bridge lattice.
 frame(54,164,660,556,ink,6);frame(37,38,694,1076,ink,3);
 for(let i=0;i<21;i++){
  const x=58+i*31,w=31,H=36+(i*29)%53;
  rect(x,585-H,w,H,ink);
  for(let j=0;j<3;j++)rect(x+5+j*8,597-H,4,7,paper);
 }
 rect(136,422,154,135,ink);rect(183,343,63,101,ink);
 rect(178,339,73,9,ink);rect(181,326,67,7,ink);
 shape([[186,326],[213,287],[244,326]],ink);rect(212,259,3,46,ink);
 circle(214,378,24,paper);line([[212,360],[214,378],[229,367]],ink,4);
 for(let i=0;i<10;i++)rect(145+14*i,435,6,58,paper);
 for(let i=0;i<7;i++){
  const x=58+i*93;
  line([[x,578],[x+46,537],[x+93,578]],ink,5);
  rect(x,577,93,6,ink);rect(x,533,93,5,ink);
  if(i%2===0)rect(x+4,579,9,50,ink);
 }
 for(let i=0;i<8;i++)rect(58,588+i*5,653,i%2?3:1,paper);
 for(const [x,h,w]of [[350,133,147],[520,94,90]]){
  // Reserve the sails in the dark key plate.
  shape([[x,619-h],[x+w*.58,622-h],[x+w,616],[x,619]],cinnabar);
  rect(x-4,618-h-32,7,h+52,ink);
  shape([[x+4,589-h],[x+4,607-h],[x+40,595-h]],cinnabar);
  for(let i=0;i<=5;i++)line([[x,619-h+h*i/5],[x+w*(.58+i*.084),622-h+(h-6)*i/5]],ink,3);
 }
 shape([[262,609],[355,627],[595,627],[660,599],[606,655],[337,655]],ink);
 rect(419,636,126,4,paper);circle(601,633,5,paper);
 for(let i=0;i<3;i++)rect(72+i*33,652+i*13,165,4,ink);
 for(const [x,y]of [[417,324],[469,286],[539,344]])
  line([[x-20,y],[x,y+7],[x+18,y-5]],ink,4);
 text('S H A N G H A I     •     1 9 3 6',384,774,26,ink);
 text('民 國 廿 五 年',178,828,25,ink);text('S E P T E M B E R',580,825,20,ink);
 for(const [i,w]of [...'日一二三四五六'].entries())text(w,116+89*i,888,26,i?ink:cinnabar);
 for(let i=1;i<=30;i++){
  const k=i-1+firstDay;
  if(k%7)text(String(i),116+89*(k%7),936+39*Math.floor(k/7),30,ink);
 }
}

function sheet(h){
 if(typeof document==='undefined')return ()=>{};
 const map=illustration(768,1152,c=>calendar(c,0));
 const print=new T.Mesh(new T.PlaneGeometry(1.246,1.869),new T.MeshBasicMaterial({map,toneMapped:false}));
 print.position.set(0,1.978,-5.912);h.root.add(print);
 const proof=print.clone();
 proof.rotation.x=-Math.PI/2;proof.scale.setScalar(.86);
 proof.position.set(0,1.035,.257);h.root.add(proof);
 let frame=-1;
 return pass=>{
  if(frame===pass)return;
  frame=pass;calendar(map.image.getContext('2d'),pass);map.needsUpdate=true;
 };
}

function colorPress(h){
 const b=h.box;
 // Cast-iron bed with paired guides, sliding carriage and hand wheel.
 desk(h,0,.244,2.419,2.22,.862,green);
 for(const s of sides){
  const x=1.03*s;
  b(x,1.036,.244,.132,.382,2.179,green,'metal');
  b(x,1.251,.244,.095,.067,2.248,brass,'metal');
  b(x,1.423,.244,.089,.111,2.248,green,'metal');
  for(const z of [-.63,1.102])h.cyl(x,1.329,z,.091,.118,iron);
  for(const z of [-.713,1.127]){
   b(.897*s,.414,z,.274,.83,.314,iron,'metal');
   b(.897*s,.075,z,.411,.153,.496,green);
  }
 }
 b(0,.936,.257,1.896,.147,1.931,0x85827a);
 b(0,1.019,.257,1.168,.027,1.668,ivory);
 b(0,.653,1.335,1.68,.371,.098,brass,'metal');
 h.sign(0,.656,1.391,1.593,.294,'機 印 石',ivory,blue);
 let last=-100;
 moving(h,0,1.326,-.534,k=>{
  k.rod([-.979,0,0],[.979,0,0],.288,iron,'metal',24);
  k.rod([-1.245,0,0],[1.586,0,0],.061,brass,'metal');
  for(const s of sides){
   k.rod([s*1.125,0,0],[s*1.264,0,0],.128,brass);
  }
  const rim=a=>[1.396,.395*Math.sin(a),.395*Math.cos(a)];
  for(let j=0;j<24;j++){
   const a=j*Math.PI/12;
   k.rod(rim(a),rim(a+Math.PI/12),.033,iron,'metal',8);
   if(!(j%4))k.rod([1.396,0,0],rim(a),.023,brass);
  }
  k.rod(rim(0),[1.62,0,.395],.047,walnut);
 },(o,t)=>{
  const roll=Math.sin(Math.PI*Math.max(0,Math.min(1,(t-last)/1.24)))**2;
  o.position.z=-.534+1.584*roll;o.rotation.x=roll*5.5;
 });
 h.solid(1.411,.251,.512,2.133);
 const draw=sheet(h);
 h.animate((t,dt,{book})=>draw(book.proof||0));
 close(h,'press','石印机',0,2.308,'套印月份牌','三色套印完成。此为游戏原创画稿。',
  [0,1.978,-3.41],[0,1.978,-5.91],56,{
   caption:b=>b.proof===3?'再印一张':'套印'+colours[b.proof||0],
   use:({book,audio,t,message,inspect})=>{
    if(t-last<1.24){message('等压辊回到起点');return;}
    last=t;audio?.stamp();
    book.proof=(book.proof||0)%3+1;
    draw(book.proof);
    if(book.proof===3)inspect();
    else message(colours[book.proof-1]+'已印好　·　下一版用'+colours[book.proof],2.6);
   }
  });
 close(h,'proof','晾画架',0,-4.275,'细看晾画架','看纸上的套色效果。回到石印机可以接着印。',
  [0,1.978,-3.41],[0,1.978,-5.91],56);
}

export function printRoom(h){
 shell(h,4.727,6.413,4.267,0xdbcbab);
 const b=h.box;
 h.title='慎余里 · 印务铺';h.pitch=-.079;
 h.hint=b=>b.proof===3?'晾画架上可以重看月份牌':'到石印机套印三色月份牌';
 clock(h,3.052,2.883,-6.034,.465);
 for(const s of sides){
  b(.732*s,1.682,-6.056,.086,3.352,.129,walnut,'wood');
  b(0,1.978+s*.958,-5.956,1.531,.056,.096,brass,'metal');
  b(.377*s,2.917,-5.896,.098,.087,.056,walnut);
  casement(h,s*4.501,2.372,-3.562,2.942,2.123,h.night,-s);
  for(let j=0;j<3;j++){
   const z=3.471+j*.44;
   h.rod([2.85*s,3.629,z],[4.325*s,3.629,z],.041,walnut);
   for(let l=0;l<2;l++){
    b((3.246+l*.638)*s,3.206,z,.551,.822,.023,j===2?0xdbc898:ivory);
    b((3.246+l*.638)*s,3.202,z+.014,.421,.671,.009,[ochre,blue,red][j]);
    b((3.246+l*.638)*s,3.588,z,.079,.125,.049,brass);
   }
  }
 }
 b(0,1.976,-6.081,1.44,2.066,.186,blue);
 plaque(h,0,3.615,-6.071,2.61,'部 印 彩');
 desk(h,-3.312,-.967,1.457,3.573,.923);
 counterLamp(h,-3.858,.93,-.163);
 for(let i=0;i<3;i++){
  const c=[gold,red,blue][i],z=-2.147+i*.688;
  h.cyl(-3.191,1.031,z,.227,.21,iron,'metal',16);
  h.cyl(-3.191,1.141,z,.202,.024,c);
  h.rod([-3.743,1.031,z-.193],[-3.743,1.031,z+.193],.091,c);
  h.rod([-3.743,1.025,z+.211],[-3.512,1.045,z+.211],.017,brass);
 }
 for(let j=0;j<4;j++)b(-3.23,.977+j*.094,.372,.75,.081,.748,j%2?ivory:ochre);
 close(h,'ink','配色桌',-1.916,-1.519,'查看三支色辊','赭黄、朱红、墨青三色，按由浅入深的顺序叠印。',
  [-2.018,2.182,.117],[-3.377,1.052,-1.488],55);
 plaque(h,-2.847,2.886,-6.058,2.147,'色 套');
 desk(h,3.621,-.811,1.381,3.843,.909);
 teapot(h,3.701,.911,.587);
 for(let j=0;j<7;j++){
  b(3.491,.941+j*.058,-.312,.911,.052,.731,j%2?ochre:ivory);
  h.cyl(3.755+.17*(j%3),1.257,-2.421+.163*j,.075,.694,ivory);
 }
 h.actor(6,2.294,-1.399,1.57);
 h.actor(3,-2.949,1.849,2.88);
 bulb(h,0,3.51,.588,.844,1.03);
 h.lamp(0,3.281,.651,0xffdda4,12,8);
 colorPress(h);
}
