// Public interiors are period interpretations. Paper stock, titles,
// miniature layouts, tickets and printed samples are drawn for the game.
import {shell,close,plaque} from './east-rooms.js';
import {bulb,counterLamp,pot,teapot,clock,desk,moving,brass,black,ivory,walnut,sides} from './fittings.js';
const pi=Math.PI,green=0x193b34,red=0x982b20,ox=0x791f19,blue=0x2b3a54,
 teal=0x345d59,cream=0xf3dfbf,ink=0x211d19,oak=0x885434,sand=0xc19666,
 iron=0x424845,steel=0xb4b0a7,milk=0xffdda5,porcelain=0xf6eee3;
const stock=[blue,red,sand,cream,green,walnut,teal,oak,ivory];
export function casework(h,x,z,w,rows,shelf,seed,files=false){
 const b=h.box,H=rows*.425+.246;
 h.solid(x,z,w,.552);
 b(x,H*.5,z-.221,w,H,.108,walnut,'wood');
 for(const s of sides)b(x+s*(w-.076)*.5,H*.5,z,.088,H,.557,oak,'wood');
 for(let k=0;k<=rows;k++){
  const y=.139+k*.425;
  b(x,y,z,w,.061,.523,oak,'wood');
  if(k===rows)continue;
  const n=Math.floor((w-.22)/(files?.346:.098)),W=(w-.19)/n;
  for(let j=0;j<n;j++){
   const i=(j*17+seed*5+13*k+(k+1)*Math.floor(j/4))%46,a=x+(j+.5-n/2)*W;
   const H=files?.312:.221+.025*(i%6),v=z+(i%3)*.009;
   b(a,y+.03+H/2,v,W-.009,H,.351,files?walnut:stock[(i+Math.floor(j/6)+k)%9],files?'wood':'paint');
   b(a,y+.18,v+.183,W*.773,files?.104:.043,.017,files?brass:cream);
   if(files)b(a,y+.19,v+.214,.081,.031,.065,ink);
  }
 }
 if(shelf)plaque(h,x,H+.238,z+.18,w*.693,shelf);
}
function cover(h,x,y,z,W,H,text,c,paint=ivory){
 const b=h.box;
 b(x,y,z,W,H,.096,c);b(x-W*.456,y,z+.052,.033,H,.023,ink);
 b(x,y+.091,z+.052,W*.806,H*.666,.015,paint);
 b(x,y+.091,z+.066,W*.76,H*.626,.016,c);
 for(const [j,s] of [...text].entries())h.sign(x,y+.091+H*.118*(text.length-1-j*2),z+.082,H*.217,H*.25,s,paint);
}
export function pile(h,x,y,z,n,c=green){
 for(let i=0;i<n;i++){
  const Y=y+i*.069,a=x+Math.sin(4*i)*.016;
  h.box(a,Y+.032,z,.446,.057,.571,cream);
  h.box(a,Y+.061,z,.461,.013,.583,c);
  h.box(a-.227,Y+.032,z,.023,.065,.58,c);
 }
}
function checkout(h,x,z,world){
 const b=h.box;
 desk(h,x,z,4.06,.92,1.033);
 b(x,.467,z+.381,3.96,.89,.128,walnut,'wood');
 for(let i=-2;i<=2;i++){
  b(x+i*.761,.503,z+.45,.675,.678,.052,oak,'wood');
  b(x+i*.761,.503,z+.481,.581,.567,.035,walnut,'wood');
 }
 counterLamp(h,x-1.61,1.033,z);pile(h,x+1.562,1.033,z,4,world?red:teal);
 const a=x-.04;
 b(a,1.042,z,1.331,.017,.673,sand);
 const parcel=moving(h,a,1.049,z,k=>{
  k.box(0,.115,0,.664,.229,.503,0xb8864c);
  k.box(.058,.115,0,.022,.239,.514,ivory);
  k.box(0,.115,0,.674,.24,.021,ivory);
  for(const s of sides)k.rod([.058,.241,0],[.058+s*.108,.287,s*.095],.009,ivory);
 },(o,t,dt,s)=>{o.visible=!!s.book.parcel;});
 parcel.visible=false;
 h.actor(3,x+.74,z-1.116,0,'clerk');
}
function stampPaper(h,x,z){
 desk(h,x,z,3.338,1.54,.798);
 for(let j=0;j<2;j++){
  const a=x+j*1.53-.744;
  h.box(a,.825,z,1.268,.052,1.197,walnut);
  for(let i=0;i<2;i++){
   const u=a-.297+i*.596;
   h.box(u,.862,z,.585,.031,1.121,ivory);
   for(let k=0;k<8;k++)h.box(u+.066*(k-3.52),.88,z,.02,.005,.69+.056*((i+j+k)%4),k===7?red:ink);
  }
 }
}
function readingRoom(h,world){
 const b=h.box,W=world?9:8.3,D=world?10.9:8.56;
 shell(h,W,D,5.46,world?0xe2be90:0xefe0c5);
 for(const s of sides){
  for(let i=0;i<4;i++){
   const z=(i-1.5)*D*.46;
   b(s*(W-.314),2.801,z,.08,3.09,D*.416,green);
   b(s*(W-.369),2.801,z,.045,2.85,D*.394,0xffebb9,'glow');
   for(let j=-2;j<=2;j++)b(s*(W-.456),2.801,z+j*D*.076,.162,2.911,.062,walnut,'wood');
   for(const y of [2.16,3.42])b(s*(W-.449),y,z,.171,.08,D*.416,walnut);
  }
  b(1.329*s,.018,1.16,.052,.011,D*2-2.5,oak);
  pot(h,s*(W-1.16),.019,D-1.62,.288);
 }
 const titles=world?['兒 童 讀 物','教 科 書','說 部','辭 典','叢 書']:['經 史','地 理','辭 書','教 科 書','新 刊'];
 for(let i=-2;i<=2;i++)casework(h,i*W*.369,-D+.577,W*.366,7,titles[i+2],i+5);
 plaque(h,0,4.526,-D+.171,7.269,world?'局 書 界 世':'局 書 華 中',world?ox:green);
 for(let j=-1;j<=1;j++){
  const x=(world?-4.33:4.282)+1.52*j;
  casework(h,x,.179,1.5,5,null,5+j);
 }
 h.actor(8,world?-4.33:4.282,1.514,pi);
}
export function chunghwa(h){
 readingRoom(h,false);
 const b=h.box;
 checkout(h,3.71,-5.016,false);clock(h,5.485,4.333,-8.178,.551);
 stampPaper(h,-3.68,4.182);
 desk(h,3.722,4.62,3.713,1.22);
 for(let j=-1;j<=1;j++){
  const s=['地理','辭書','國文'][j+1],x=3.722+j*1.077;
  cover(h,x,1.385,4.351,.694,1.071,s,[teal,red,blue][j+1]);
  pile(h,x,.84,4.865,j+2,[green,red,blue][j+1]);
 }
 // The river, parks and road fans are drawn directly on the map board.
 const X=-4.246,Z=-4.846;
 desk(h,X,Z,4.37,.939);
 b(X,2.039,Z-.18,4.208,2.512,.17,walnut,'wood');
 b(X,2.039,Z-.08,3.998,2.341,.066,cream);
 for(let i=0;i<15;i++)for(let j=0;j<8;j++){
  const x=i*.246-1.787,y=1.088+.266*j;
  if(x>.95-.18*(y-2)**2||Math.abs(y-2.522+.154*Math.sin(4*x))<.101)continue;
  b(X+x,y,Z-.031,.191,.21,.036,i===4&&j===3?green:j<3?0xba8260:0xc3ad86,'paint',.065);
 }
 const p=i=>[X+1.069-.271*(i/9-1)**2,.911+i*.123,Z+.022];
 const r=i=>[X-1.94+i*.167,2.523-.153*Math.sin(.669*i-7.76),Z+.024];
 for(let i=0;i<18;i++){
  h.rod(p(i),p(i+1),.131,teal);h.rod(r(i),r(i+1),.047,teal);
 }
 h.sign(X-1.189,2.906,Z+.083,1.377,.34,'圖 街 海 上',cream,green);
 for(const [x,y,name] of [[.424,1.931,'福州路'],[-.977,2.217,'南京路'],[1.502,1.49,'浦東']])
  h.sign(X+x,y,Z+.086,.692,.178,name,ink,ivory);
 h.actor(6,-6.116,2.267,.22);
 close(h,'catalog','书目',-3.68,5.748,'查阅发行书目','店员按门类排书，先查书目，再去右手的新书台选一本。',[-3.79,2.543,5.137],[-3.69,.85,4.21],54);
 close(h,'cityprint','沪图',-4.24,-3.453,'看上海街图','沿黄浦江往北找到苏州河。福州路就在南京路南边。图版为游戏简绘。',[-4.25,2.127,-1.583],[X,2.052,Z],46);
 const names=['地理','辭書','國文'];
 close(h,'pickbook','新书台',3.721,6.093,'挑一本书','每次挑选更换一种，去里侧柜台包书。',[3.561,1.757,7.272],[3.721,1.34,4.451],40,{
  use({inspect,book,receipt}){
   book.edition=((book.edition??-1)+1)%3;book.parcel=false;inspect();
   receipt('中 華 書 局　·　選 書 條',names[book.edition],'到包书台取书');
  }
 });
 close(h,'wrap','包书台',3.71,-3.615,'请店员包书','牛皮纸裹好，十字棉绳扎紧。',[3.67,1.999,-3.361],[3.705,1.15,-5.017],45,{
  use({inspect,book,receipt}){book.parcel=true;inspect();receipt('中 華 書 局　·　遊 戲 擬 單',names[book.edition??0]+'　一冊','包妥交訖　·　棋盤街');}
 });
}

export function worldBook(h){
 readingRoom(h,true);
 const b=h.box;
 checkout(h,-4.381,-6.659,true);
 stampPaper(h,4.773,1.032);
 desk(h,-3.846,6.068,4.649,1.2);
 // A hand-drawn alphabet of everyday things and a paper windmill.
 for(let j=-1;j<=1;j++){
  const x=-3.846+j*1.25;
  cover(h,x,1.376,5.848,.791,1.049,['童話','識字','圖畫'][j+1],[ox,teal,oak][j+1]);
  pile(h,x,.84,6.444,j+3,[ox,teal,oak][j+1]);
 }
 const spindle=-5.817;
 h.rod([spindle,.835,6],[spindle,2.027,6],.019,oak);
 moving(h,spindle,2.027,6.082,k=>{
  for(let i=0;i<6;i++){
   const a=i*pi/3,p=(r,b=0)=>[r*Math.cos(a+b),r*Math.sin(a+b),.021];
   k.quad([0,0,0],p(.53),p(.51,.786),p(.257,.472),stock[i]);
  }
  k.ball(0,0,.042,.079,.079,.061,brass);
 },(o,t,dt,s)=>o.rotation.z+=dt*(s.activity==='picture'?3.4:.33));
 // Screw press, travelling platen, handle and compressed signatures.
 const X=4.76,Z=-6.178;
 desk(h,X,Z,4.43,1.82,.91);
 for(const s of sides){
  h.cyl(X+s*.682,1.6,Z,.062,1.35,iron,'metal');
  h.cyl(X+s*.682,.99,Z,.125,.16,iron,'metal');
  pile(h,X+s*1.576,.91,Z,5,s>0?ox:blue);
 }
 b(X,2.281,Z,1.732,.17,.39,green);
 h.cyl(X,2.286,Z,.152,.246,brass,'metal');
 b(X,.971,Z,1.562,.115,1.099,green);
 const travel=s=>s.activity==='bind'?.5-.5*Math.cos(Math.min(2*pi,s.elapsed*1.826)):0;
 moving(h,X,1.722,Z,k=>{
  k.cyl(0,.589,0,.068,1.357,iron,'metal');
  for(let j=0;j<22;j++)k.cyl(0,.106+.049*j,0,.082,.021,steel,'metal');
  k.rod([-.543,1.219,0],[.543,1.219,0],.032,oak);
  for(const s of sides)k.ball(.546*s,1.221,0,.074,.074,.074,walnut);
 },(o,t,dt,s)=>{const m=travel(s);o.rotation.y=5.3*m;o.position.y=1.722-.371*m;});
 moving(h,X,1.701,Z,k=>{
  k.box(0,0,0,1.279,.136,1.066,teal);
  k.box(0,-.083,0,1.12,.04,1.027,oak);
 },(o,t,dt,s)=>o.position.y=1.701-.371*travel(s));
 for(let i=0;i<4;i++)b(X,1.048+i*.047,Z,.877,.044,.712,i%2?ivory:cream);
 h.actor(7,6.321,-7.822,.1,'clerk');
 close(h,'picture','童书',-3.846,7.613,'看图画书','童书台摆着彩色印本，纸风车转了起来。',[-4.031,1.75,9.234],[-4.176,1.598,6.046],43);
 close(h,'textbook','课本',4.773,2.836,'翻阅课本','校对时逐页核对版心、页码和图版的位置。',[4.475,2.839,2.538],[4.763,.85,1.022],47);
 close(h,'bind','装订台',4.76,-4.294,'转动压书机','折好的书帖码齐后落下压板，把纸压平。',[5.986,2.197,-2.792],[4.769,1.873,-6.178],41,{
  use({book,inspect}){book.bound=true;inspect();}
 });
 close(h,'collect','发售台',-4.38,-5.216,'领一本样书','发售台将样书包好。',[-4.47,1.935,-4.218],[-4.382,1.082,-6.659],40,{
  use({book,inspect,receipt}){book.parcel=true;inspect();receipt('世 界 書 局　·　遊 戲 擬 單',book.bound?'裝訂樣本　一冊':'圖畫讀本　一冊','福州路　紅屋');}
 });
}
function press(h,X,Z){
 const b=h.box;
 h.solid(X,Z,6.14,3.716);
 b(X,.221,Z,6.147,.43,3.72,iron,'metal');
 for(const s of sides){
  const x=X+s*2.321;
  for(const k of sides){
   b(x,2.151,Z+k*1.362,.289,3.616,.39,green,'metal');
   for(let i=0;i<4;i++)b(x,.59+i*.965,Z,.301,.199,2.895,teal,'metal');
  }
  for(let i=0;i<7;i++)b(X+2.79*s,.325+.367*i,Z+.128,.354,.071,.658,steel,'metal');
 }
 // The web travels up from a horizontal reel across the printing cylinders.
 const rolls=[[1.164,1.015,.642],[1.433,-.697,.418],[2.562,-.676,.558],[2.582,.451,.549],[3.44,1.14,.298]];
 for(const [i,[y,z,r]]of rolls.entries()){
  moving(h,X,y,Z+z,k=>{
   k.rod([-2.56,0,0],[2.56,0,0],.118,brass,'metal',12);
   k.rod([-2.066,0,0],[2.066,0,0],r,i===0?ivory:i===2?ink:steel,i===0?'paint':'metal',28);
   for(const s of sides){
    const x=2.518*s;
    k.rod([x,0,0],[x+s*.073,0,0],r*.873,green,'metal',18);
    for(let j=0;j<6;j++){
     const a=pi*j/3;
     k.rod([x+s*.08,0,0],[x+s*.08,r*.712*Math.sin(a),r*.712*Math.cos(a)],.031,brass);
    }
   }
   k.box(0,r,.01,3.942,.009,.068,i===0?sand:ink);
  },(o,t,dt,s)=>o.rotation.x+=(s.activity==='rotary'?2.92:.395)*dt*(i%2?1:-1)/r);
 }
 for(const [y,z,Y,v]of [[.527,1.01,1.11,-.972],[1.11,-.972,3.095,-.694],[3.095,-.694,3.742,1.183]]){
  const at=(s,a,d)=>[X+s*1.991,a,Z+d];
  h.quad(at(1,y,z),at(-1,y,z),at(-1,Y,v),at(1,Y,v),ivory);
 }
 b(X,3.97,Z,4.98,.268,3.165,green);
 h.sign(X,3.962,Z+1.594,2.43,.215,'S H E N　P A O',brass);
 for(let i=0;i<8;i++){
  moving(h,X,3.411,Z+1.48,k=>{
   k.box(0,0,0,3.909,.443,.029,ivory);
   for(let j=-9;j<=9;j++){
    k.box(.194*j,.015,.021,.05,.336-.046*(j%2),.009,j%7===0?red:ink);
   }
  },(o,t,dt,s)=>o.position.y=3.584-((i*.458+t*.246+(s.book.pressAdvance||0))%3.564));
 }
 h.animate((t,dt,s)=>{if(s.activity==='rotary')s.book.pressAdvance=((s.book.pressAdvance||0)+dt*1.467)%3.564;});
}

export function shenbao(h){
 shell(h,10,11,6.77,0xd9d7c3);
 const b=h.box;
 for(const s of sides){
  for(let j=-2;j<=2;j++){
   const z=j*4.009;
   b(s*9.779,3.511,z,.125,4.969,3.65,iron);
   b(s*9.689,3.511,z,.059,4.667,3.31,0xd8e9e1,'glow');
   for(let k=-3;k<=3;k++)b(s*9.608,3.511+k*.57,z,.104,.056,3.338,iron);
   for(let k=-2;k<=2;k++)b(s*9.639,3.511,z+k*.59,.121,4.712,.061,iron);
   b(s*8.532,3.16,z-1.668,.278,6.312,.28,iron);
   h.solid(s*8.532,z-1.668,.28,.28);
   b(0,6.137,z-1.668,19.74,.369,.296,teal);
  }
  for(let k=0;k<4;k++){
   const x=6.862*s,y=.579+.569*(k%2),z=-8.418+1.331*Math.floor(k/2);
   h.rod([x-.954,y,z],[x+.954,y,z],.54,cream,'paint',20);
   h.rod([x-.96,y,z],[x+.96,y,z],.159,walnut,'wood',14);
  }
  h.solid(6.862*s,-7.741,2.04,2.621);
 }
 clock(h,0,5.448,-10.557,.864);
 press(h,0,-6.72);
 for(let j=-1;j<=1;j++)casework(h,-5.136+j*2.048,1.35,2.04,6,['標 題','正 文','數 字'][j+1],5,true);
 desk(h,-5.136,4.537,4.894,1.176,.937);
 for(let i=-2;i<=2;i++){
  const x=-5.136+i*.9;
  b(x,.98,4.541,.882,.087,1.019,walnut);
  for(let j=0;j<7;j++)for(let k=0;k<9;k++){
   const Y=1.031+.018*((j+k+i)%3);
   if((j+k+i)%10===0)continue;
   b(x+.112*(j-3),Y,4.54+(k-4)*.1,.095,.086,.086,iron,'metal');
   b(x+.112*(j-3),Y+.047,4.54+(k-4)*.1,.056,.012,.064,steel,'metal');
  }
 }
 h.actor(5,-7.087,3.302,.69,'clerk');
 stampPaper(h,4.632,1.864);
 h.rod([4.316,.912,2.288],[4.872,.912,1.858],.022,red);h.actor(6,5.687,.421,0,'clerk');
 desk(h,4.73,6.78,4.83,1.23);
 for(let j=-2;j<=2;j++){
  const x=4.731+j*.901,n=3+(15+j*7)%6;
  b(x,.84+n*.041,6.736,.866,n*.082,.971,cream);
  for(let k=1;k<=n;k++)b(x,.84+k*.082,6.736,.862,.014,.977,0xbdaf94);
  b(x,.859+n*.082,6.736,.023,.039,.989,walnut);
 }
 plaque(h,4.721,.621,7.393,2.831,'處 報 發',green);
 close(h,'typeset','字架',-5.136,5.948,'拣字排版','拣出的铅字是反字。先排成行，再锁入版框。',[-4.851,1.864,5.805],[-5.127,1.024,4.549],49,{
  use({book,inspect}){book.typeReady=true;inspect();}
 });
 close(h,'proof','校样桌',4.632,3.43,'批校清样','用朱笔注明错漏，将校样交回排字房改正。',[4.671,2.185,2.917],[4.632,.854,1.877],53,{
  use({book,inspect}){book.proofRead=true;inspect();}
 });
 close(h,'rotary','轮转机',0,-3.174,'开动轮转机','卷筒纸绕过滚筒，印好的报纸从前侧送出。',[4.334,2.348,-1.106],[.353,2.052,-6.676],46,{
  use({book,inspect}){book.printed=true;inspect();}
 });
 close(h,'issue','发报处',4.73,8.259,'领取报纸','整捆报纸在这里分送。',[4.628,2.121,9.023],[4.712,1.119,6.792],45,{
  use({book,receipt,inspect}){
   inspect();receipt('申 報 館　·　遊 戲 擬 單',book.printed?'輪轉試印　一份':'本埠日報　一份',book.proofRead&&book.typeReady?'排校訖　·　望平街':'望平街　發報處');
  }
 });
}

// https://www.thepaper.cn/newsDetail_forward_11353590
// https://export.shobserver.com/baijiahao/html/331392.html
// The historic seating total and four tiers are documented. Row lengths
// are interpolated from the fan and aisles on the surviving ground plan.
const centre=-18.57,radius=j=>10.65+j*.948+(j>=10?1.46:0);
const counts=[13,15,17,19,20,22,24,26,27,29,34,35,35,34,34,33,33,32,32,32,32,32,31,31,31,31];
export function seats(h){
 const b=h.box,obstacles=[];
 let count=0;
 function chair(x,y,z,a,color){
  const sn=Math.sin(a),cs=Math.cos(a);
  b(x,y+.448,z,.479,.132,.467,color,'velvet',a);
  b(x+.208*sn,y+.682,z+.208*cs,.496,.717,.085,walnut,'wood',a);
  if(y<.01){
   b(x+.153*sn,y+.792,z+.153*cs,.409,.421,.039,color,'velvet',a);
   b(x,y+.221,z,.078,.43,.31,ink,'metal',a);
   obstacles.push({x,z,w:.514,d:.552});
  }
  count++;
 }
 for(let level=0;level<4;level++){
  const lower=level===0;
  const rows=lower?counts:Array(13).fill(level===1?32:31);
  for(const [i,N] of rows.entries()){
   const r=lower?radius(i):23.163+i*1.003+.216*level;
   const y=lower?0:level*4.125+.146*i;
   const angle=lower?Math.min(.982,Math.asin(Math.min(1,18.84/r))):Math.asin(18.46/r);
   const w=(r*angle-2.97)/N;
   for(const s of sides)for(let j=0;j<N;j++){
    const a=s*(.938+w*(j+.5)+Math.floor(j*3/N)*1.016)/r;
    const x=r*Math.sin(a),z=centre+r*Math.cos(a);
    chair(x,y,z,a,level%2?ox:red);
    if(!level&&[0,3,6,11,14,17,21].includes(i)&&j===(i*3+s+8)%N)h.actor((i+s+2)%14,x,z-.066,a+pi,'audience');
   }
   if(lower)continue;
   for(let k=-17;k<17;k++){
    const a=angle*(k+.5)/17,L=2*r*Math.tan(angle/34);
    const block=(R,Y,W,H,D,c,m)=>b(R*Math.sin(a),Y,centre+R*Math.cos(a),W,H,D,c,m,a);
    block(r,y-.193,L+.161,.451,1.152,oak,'wood');
    if(!i){
     block(r-.523,y+.163,L+.116,1.252,.305,green);
     block(r-.767,y+.732,L+.174,.168,.284,brass,'metal');
     block(r-.77,y-.364,L+.15,.129,.284,brass,'metal');
     block(r-.711,y+.205,L*.873,.707,.134,sand);
     block(r-.793,y+.205,L*.756,.53,.095,ox);
     if(k%2===0)h.ball((r-.934)*Math.sin(a),y+.201,centre+(r-.934)*Math.cos(a),.088,.088,.088,milk,'glow');
    }
   }
  }
 }
 // One small side box. The balcony edges are visible from the stalls.
 b(-18.787,4.17,-8.219,3.841,.461,4.692,walnut);
 b(-16.901,4.589,-8.219,.181,.946,4.71,green);
 b(-16.901,5.083,-8.219,.204,.079,4.741,brass);
 for(let i=0;i<5;i++)chair(-17.931,4.428,-9.782+i*.736,-1.366,ox);
 // Bucket seat collisions, so routing is local to the person's aisle.
 const cells=new Map();
 for(const item of obstacles){
  for(let x=Math.floor(item.x-.91);x<=Math.floor(item.x+.91);x++)
   for(let z=Math.floor(item.z-.91);z<=Math.floor(item.z+.91);z++){
    const key=x*128+z;
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(item);
   }
 }
 h.access=(x,z,r)=>!cells.get(Math.floor(x)*128+Math.floor(z))?.some(a=>Math.abs(x-a.x)<.251+r&&Math.abs(z-a.z)<.271+r);
 return count;
}
export function player(h,side){
 // Original opera exercise, two anonymous players and jointed sleeves.
 const y=1.264,z=-14.606,c=side>0?teal:ox;
 const movement=s=>s.activity==='opera'?Math.max(0,s.elapsed-1):0;
 function pose(o,s){
  const t=movement(s),a=t*.86+side;
  o.position.x=side*(2.261-.784*Math.sin(t*.664));
  o.position.z=z+.58*Math.sin(a);
  o.position.y=y+Math.abs(Math.sin(2.168*t))*.038;
  o.rotation.set(0,-side*.461+.3*Math.sin(a),0);
 }
 moving(h,0,y,z,k=>{
  for(const d of sides)k.box(.153*d,.067,.049,.188,.127,.365,ink);
  k.cyl(0,.587,0,.422,.961,c,'velvet',18,.171);
  k.cyl(0,.183,0,.419,.065,brass,'paint',18);
  k.cyl(0,1.119,0,.185,.617,c,'velvet',15,.287);
  k.cyl(0,.967,0,.219,.118,sand,'metal',16);
  k.rod([-.192,1.391,.149],[.157,1.05,.151],.031,brass);
  k.ball(0,1.621,0,.142,.196,.158,0xffdebd,'paint',18);
  k.ball(0,1.764,-.038,.174,.171,.177,ink,'paint',18);
  k.cyl(0,1.901,0,.202,.117,c,'velvet',16);
  for(let i=-3;i<=3;i++)k.ball(.062*i,1.993-.014*Math.abs(i),.116,.043,.06,.055,i%2?brass:porcelain);
  for(const d of sides){
   k.rod([.019*d,1.633,.161],[.099*d,1.655,.12],.01,ink);
   k.rod([.168*d,1.892,0],[.239*d,1.58,0],.018,sand);
   k.ball(.241*d,1.553,0,.026,.057,.026,red);
  }
  k.ball(0,1.534,.14,.036,.017,.013,ox);
 },(o,t,dt,s)=>pose(o,s));
 for(const d of sides)moving(h,0,y,z,k=>{
  k.rod([0,0,0],[.353*d,-.187,.149],.121,c,'velvet',12,.148);
  k.rod([.353*d,-.187,.149],[.629*d,-.103,.356],.148,c,'velvet',12,.213);
  k.rod([.602*d,-.105,.334],[.701*d,-.081,.411],.219,porcelain,'velvet',12,.204);
  k.ball(.753*d,-.067,.456,.088,.063,.063,0xffdfbe);
  k.rod([.673*d,-.175,.375],[.598*d,-.628,.392],.126,ivory,'velvet',10,.08);
 },(o,t,dt,s)=>{
  pose(o,s);o.translateX(.214*d);o.translateY(1.318);
  o.rotateZ(d*(.311+.833*Math.sin(movement(s)*1.58+d*side)));
 });
}

export function tienchan(h){
 const b=h.box;
 shell(h,20.98,21.275,20.831,0xe3c99d);
 h.pitch=.101;
 h.entry=18.933;
 seats(h);
 // Plaster ribs under a shallow barrel roof.
 const arc=(j,z)=>[20.686*Math.cos(j*pi/28),16.176+4.547*Math.sin(j*pi/28),z];
 for(let j=0;j<28;j++){
  h.quad(arc(j,-20.89),arc(j,21.043),arc(j+1,21.043),arc(j+1,-20.89),cream);
  for(let i=0;i<6;i++){
   const z=-16.68+i*6.857;
   h.rod(arc(j,z),arc(j+1,z),.132,brass,'paint',8);
  }
 }
 for(const s of sides){
  for(const Z of [-10.45,-4.05,2.35,8.75,15.15]){
   b(s*20.436,8,Z,.546,16,1.25,ox);
   for(let j=0;j<4;j++){
    const y=2.996+4.103*j;
    b(s*20.026,y,Z,.278,1.455,.61,brass);
    h.ball(s*19.736,y,Z,.309,.54,.309,milk,'glow');
   }
  }
  for(const z of [-7,2])bulb(h,s*6.471,15.104,z,5.081,3.7);
 }
 h.solid(0,-17.295,41.96,8.13);
 b(0,.632,-17.295,41.96,1.264,8.13,walnut,'wood');
 b(0,1.147,-13.217,41.75,.167,.261,brass);
 b(0,6.172,-20.899,28,10.61,.174,0xecd7ae);
 // Flat scenic drops painted in receding green and blue ridges.
 h.ball(.281,4.716,-20.731,.613,.613,.072,0xb93c22,'paint',28);
 for(let k=0;k<3;k++){
  const z=-20.626+k*.09;
  const edge=i=>[i*.313,2.284+.27*(2-k)+Math.abs(Math.sin(i*.101+.628*k))*1.407-.425*k+.195*Math.cos(.481*i+k)+.063*Math.sin(4.331*i),z];
  for(let j=-41;j<41;j++)h.quad([j*.313,1.258,z],edge(j),edge(j+1),[(j+1)*.313,1.258,z],[0x9dafa1,0x67897e,0x395952][k]);
 }
 for(const s of sides){
  for(let j=0;j<4;j++)b(s*(6.661+j*.18),5.2,-18.446,.197,8.11,.271,j%2?ox:brass);
  for(let j=-2;j<=2;j++)b(s*(5.811+.167*j),4.492,-18.63,.072,5,.097,green);
 }
 for(const s of sides){
  b(s*15.467,7.49,-14.094,10.485,14.92,1.518,green);
  for(let i=0;i<5;i++){
   const x=s*(10.049+i*.597);
   h.cyl(x,6.672,-13.387,.36,11.243,i%2?brass:red,'paint',12);
   for(const y of [1.69,11.954])h.cyl(x,y,-13.387,.463,.427,sand,'metal',14);
  }
  for(let k=0;k<4;k++)b(s*(15.276+k*.405),7.61,-13.118,.188,12.35-k,1.204,brass);
  moving(h,s*5,6.297,-14.054,k=>{
   k.box(0,0,0,10.267,10.044,.256,ox,'velvet');
   for(let j=-14;j<=14;j++)k.cyl(j*.358,0,0,.244,10.014,j%2?0x891820:red,'velvet',9);
   k.box(0,-4.835,.193,10.24,.218,.168,brass);
  },(o,t,dt,v)=>{
   const a=v.activity==='opera'?Math.min(1,v.elapsed*.503):0;
   const m=.5-.5*Math.cos(pi*a);
   o.position.x=s*(5+4.842*m);o.scale.x=1-.861*m;
  });
  player(h,s);
 }
 for(let i=-12;i<=12;i++){
  const x=i*.797;
  h.ball(x,1.398,-13.33,.117,.105,.103,milk,'glow');
  h.ball(x,11.432,-13.917,.947,.74+.144*(i%2),.532,ox,'velvet',14);
 }
 b(0,14.131,-14.131,40.968,5.336,1.733,green);
 for(const y of [11.591,15.752])b(0,y,-13.098,40.831,.379,.492,brass);
 plaque(h,0,13.537,-13.111,8.957,'臺 舞 蟾 天',ox);
 for(let i=-9;i<=9;i++)if(Math.abs(i)>2){
  b(i*1.977,13.497,-13.18,1.752,2.652,.303,walnut);
  b(i*1.977,13.497,-12.981,1.481,2.393,.159,red);
  h.ball(i*1.977,13.497,-12.866,.484,.484,.117,brass,'paint',12);
 }
 h.lamp(0,4.553,-13.964,0xffdfaa,74,19);
 const x=-4.745,z=19.976;
 desk(h,x,z,4.548,.921,1.04);
 for(let k=-8;k<=8;k++) b(x+.234*k,1.921,z-.211,.031,1.732,.032,brass);
 plaque(h,x,2.912,z-.171,4.096,'處 票 售',ox);
 for(let j=0;j<4;j++){
  const X=x+(j-1.5)*.871;
  b(X,1.09,z+.136,.706,.098,.367,j%2?cream:sand);
  b(X+.197,1.144,z+.136,.013,.013,.371,red);
 }
 // Far end of the entrance passage, facing toward the auditorium.
 b(4.468,1.993,20.81,3.316,3.845,.168,walnut);
 b(4.468,1.993,20.647,3.071,3.659,.171,cream);
 for(const [j,w] of [...'生死恨'].entries())h.sign(4.468,2.863-j*.88,20.527,.997,.941,w,ink,undefined,pi);
 for(const s of sides)h.sign(4.468+s*1.12,2.086,20.528,.368,2.424,'◆',red,undefined,pi);
 close(h,'bill','戏单',4.46,18.19,'看今日戏单','1936 年天蟾舞台曾上演《生死恨》。这里的戏单为重绘，开场为原创身段演示。',[4.44,2.012,16.986],[4.468,1.992,20.65],59);
 close(h,'stub','票房',-4.744,18.32,'领一张戏票','从中间通道到台口看开场。',[-4.862,1.982,17.459],[x,1.83,19.99],54,{
  use({book,receipt,inspect}){book.admission=true;inspect();receipt('天 蟾 舞 臺　·　遊 戲 擬 票','池 座　壹 位','福州路　雲南路口');}
 });
 close(h,'circle','看楼座',0,2.458,'回望全场','池座上方有三层楼座。全场按史载的 3,917 席配置，各排位置按首层图推排。',[0,7.24,-11.836],[0,6.512,8.582],58);
 close(h,'opera','台前',0,-10.29,'听锣鼓看开场','大幕初开，两位演员随锣鼓亮相。',[.188,2.341,-8.081],[0,2.463,-14.381],39);
}

export function metropole(h){
 const b=h.box;
 shell(h,10.18,10.86,6.43,0xe7d9c4);
 for(let j=-7;j<=7;j++)for(let k=-7;k<=7;k++){
  b(j*1.326,.008,k*1.408,1.315,.011,1.394,(j+k)%2?0xd4c4ab:0xc5a889,'marble');
  b(j*1.326+.642,.017,k*1.408+.691,.192,.012,.192,green,'marble',pi*.25);
 }
 for(const s of sides){
  for(const z of [-6.352,.016,6.386]){
   const x=s*6.867;
   h.solid(x,z,.927,.927);
   b(x,3.181,z,.764,6.395,.774,green,'marble');
   for(const m of sides)for(const n of sides)b(x+m*.357,3.119,z+n*.353,.067,5.497,.067,brass,'metal');
   for(const y of [.304,5.959]){
    b(x,y,z,1.007,.598,1.011,ink,'marble');
    b(x,y+.307,z,1.055,.067,1.055,brass,'metal');
   }
  }
  for(let j=0;j<3;j++){
   const z=j*5.57-5.566;
   b(9.889*s,2.989,z,.099,4.619,4.065,green,'wood');
   for(let k=-2;k<=2;k++)b(9.761*s,3.26,z+.701*k,.089,3.007,.644,0xd4ded4,'glow');
   for(const y of [2.334,4.193])b(s*9.682,y,z,.151,.055,3.779,walnut);
  }
  pot(h,s*6.817,.019,8.853,.35);
 }
 for(let i=0;i<3;i++){
  const z=5.991*(i-1);
  for(let j=0;j<4;j++){
   h.cyl(0,4.738+j*.217,z,.632+j*.299,.206,milk,'glow',12);
   h.cyl(0,4.602+j*.217,z,.678+j*.303,.056,brass,'metal',12);
  }
  h.cyl(0,5.946,z,.066,.972,ink,'metal');
 }
 for(let j=-1;j<=1;j++)casework(h,j*2.408,-10.29,2.395,6,null,1,true);
 plaque(h,0,4.846,-10.624,9.572,'M E T R O P O L E　 H O T E L',green);
 clock(h,0,3.57,-9.913,.579);
 desk(h,0,-7.118,9.808,1.491,1.091,ink);
 b(0,.557,-6.443,9.78,1.09,.205,green,'marble');
 for(let i=-10;i<=10;i++)b(i*.462,.521,-6.306,.033,.927,.071,brass,'metal');
 for(const s of sides){
  counterLamp(h,s*4.408,1.091,-7.03);
  h.actor(s>0?5:7,s*2.752,-8.493,0,'clerk');
  const x=s*6.846;
  b(x,2.108,-10.514,3.738,4.233,.344,green,'marble');
  for(const k of sides){
   b(x+.654*k,1.791,-10.266,1.282,3.574,.203,brass,'metal');
   for(let j=-3;j<=3;j++)b(x+k*.654+j*.168,1.838,-10.14,.119,3.506-.179*Math.abs(j),.035,walnut,'wood');
  }
 }
 b(-2.105,1.119,-6.8,1.278,.056,.779,walnut,'wood');
 for(const s of sides){
  const x=-2.105+s*.309;
  b(x,1.167,-6.8,.601,.051,.729,ivory);
  for(let j=-3;j<=3;j++)b(x,1.196,-6.8+j*.083,.488,.006,.009,j===3?red:blue);
 }
 h.rod([-1.381,1.214,-6.912],[-1.122,1.214,-6.439],.021,ink);
 for(let i=0;i<5;i++){
  const x=1.569+i*.514;
  b(x,1.389,-7.042,.428,.535,.081,green);
  h.sign(x,1.46,-6.992,.361,.159,String(301+i),ivory);
  h.rod([x,1.345,-6.976],[x,1.345,-6.837],.014,ink);
  h.rod([x,1.389,-6.897],[x,1.146,-6.897],.029,brass,'metal');
  b(x+.046,1.174,-6.896,.109,.031,.046,brass);
 }
 desk(h,4.449,2.721,2.475,1.515,.734);
 teapot(h,4.44,.734,2.668);
 for(const s of sides){
  const x=4.45+.71*s;
  h.cyl(x,.746,2.959,.169,.022,porcelain);h.cyl(x,.829,2.959,.071,.151,porcelain,'paint',16,.115);
  h.cyl(x,.898,2.959,.107,.011,0x9f471b);
 }
 for(const s of sides){
  const a=2.722+s*2.212;
  h.solid(4.446,a,3.367,.997);
  b(4.446,.353,a,3.37,.556,.981,green,'velvet');
  b(4.446,.882,a+s*.374,3.367,.761,.244,teal,'velvet');
  for(let k=-4;k<=4;k++)h.ball(4.446+k*.357,.966,a+s*.24,.036,.036,.024,brass);
 }
 desk(h,-4.212,3.066,3.361,1.476,.79);
 for(let k=-1;k<=1;k++){
  const x=-4.21+k*.931,y=1.351-.107*k;
  b(x,y,3.06,.889,(y-.8)*2,.644,k===1?walnut:oak,'wood');
  for(const s of sides)b(x+s*.284,y,3.06,.055,(y-.782)*2,.668,ink);
  b(x,2*y-.76,3.06,.219,.092,.051,ink);
  b(x,2*y-.931,3.401,.099,.105,.042,brass);
 }
 h.actor(6,-5.638,1.645,0,'idle');
 close(h,'luggage','行李处',-4.201,4.674,'查看寄存行李','箱角包皮，箱锁旁系着行李签。',[-3.268,1.681,5.993],[-4.211,1.378,3.07],39);
 close(h,'ledger','接待处',-2.105,-5.283,'在客簿登记','先在客簿留下姓名，再向右侧柜台领取钥匙。',[-2.063,2.259,-6.007],[-2.091,1.169,-6.808],46,{
  use({book,inspect,receipt}){book.registered=true;inspect();receipt('都 城 飯 店　·　遊 戲 擬 單','旅 客 登 記','請往右側領取房牌');}
 });
 close(h,'keys','房牌',2.561,-5.37,'查房牌取钥匙','房牌和钥匙配对挂放。',[2.658,1.585,-5.106],[2.619,1.387,-7.017],43,{
  use({book,inspect,receipt}){inspect();if(book.registered)receipt('M E T R O P O L E','三樓　三〇三室','遊戲擬製房牌');}
 });
 close(h,'teaTable','会客间',2.061,2.718,'看下午茶具','在会客间落座，侍者端上茶壶与杯碟。',[2.762,1.417,3.979],[4.427,.86,2.749],41);
}
