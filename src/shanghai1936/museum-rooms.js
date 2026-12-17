// 1933 floor schedule and period elevations
// https://www.shobserver.cn/wx/detail.do?id=890529
// https://www.historic-shanghai.com/the-royal-asiatic-society-building-the-museum-on-museum-road/
// Furniture, exhibition groupings, descriptions and spoken programmes are
// reconstructions. No material from the modern art museum is loaded.
import * as T from 'three';
import {illustration} from './hall.js';
import {shell,plaque,close,landing} from './east-rooms.js';
import {desk,clock,pot,teapot,casement,counterLamp,sides as S,black,ivory,walnut,brass} from './fittings.js';
import {capitol} from './capitol-house.js';
export {capitol};
const pi=Math.PI,paper=0xeee4ca,oak=0x915f3f,ink=0x222d32,stone=0xc5ad8a,green=0x20504a,
 red=0x903727,crimson=0x672526,bronze=0x5a4933,sea=0x325c67,linen=0xd3be91;
const floors=['','一楼门厅','二楼伍连德讲堂','三楼图书馆','四楼博物院','五楼博物院','六楼办公室'];
const names=['','門 廳','伍 連 德 講 堂','圖 書 館','博 物 院','博 物 院','事 務 所'];
function room(h,W=7.646,D=11.23,H=4.841){
 shell(h,W,D,H,0xe1d4ba);
 const b=h.box;
 for(const s of S){
  for(let j=-1;j<=1;j++){
   casement(h,(W-.37)*s,2.54,j*D*.513,2.834,2.435,h.night,-s);
   b((W-.36)*s,2.763,j*D*.513+1.682,.221,3.417,.264,stone);
  }
  b(s*1.201,.009,0,.085,.014,2*D-.294,bronze);
  b(s*1.301,.012,0,.057,.014,2*D-.294,brass);
 }
 for(let j=-5;j<=5;j++)for(const k of S)b(k*.839,.009,j*1.77,.213,.016,.213,bronze,'paint',pi/4);
 b(0,H-.261,0,1.841,.174,D*2-.378,green);
 for(const s of S)b(s*.87,H-.371,0,.041,.092,D*2-.395,brass);
 for(let j=-2;j<=2;j++){b(0,H-.376,j*3.781,1.339,.051,.784,brass);b(0,H-.413,j*3.781,1.193,.041,.691,ivory,'glow');}
}
function shelf(h,x,z,n=6){
 const b=h.box;
 h.solid(x,z,3.594,.521);b(x,n*.228,z-.153,3.594,n*.456,.172,walnut,'wood');
 for(const s of S)b(x+s*1.76,n*.228,z,.083,n*.456+.292,.51,oak,'wood');
 for(let j=0;j<n;j++){
  b(x,j*.451+.13,z,3.605,.066,.539,oak,'wood');
  for(let k=-13;k<=13;k++){
   const X=x+k*.125,y=j*.451+.159,H=.281+.087*Math.sin(6.932*k+4*j);
   const c=[green,bronze,red,walnut,ink,oak][(k+Math.floor(3.31*j+1.5*Math.sin(k))+17)%6];
   b(X,y+H/2,z+.06,.117,H,.337,c);b(X,y+H*.691,z+.234,.092,.031,.02,brass);
  }
 }
 b(x,n*.451+.146,z,3.7,.137,.574,walnut,'wood');
}
function volume(h,x,y,z,c){
 h.box(x,y+.038,z,.433,.064,.581,c);h.box(x,y+.038,z+.009,.42,.042,.587,paper);
 h.box(x-.209,y+.038,z,.044,.077,.602,c);h.box(x,y+.078,z-.069,.281,.013,.071,brass);
}
function stand(h,x,z,w,d,name,glass=true){
 const b=h.box;
 h.solid(x,z,w,d);
 b(x,.264,z,w,.543,d,walnut,'wood');
 b(x,.578,z,w+.069,.096,d+.079,oak,'wood');
 b(x,.641,z,w-.153,.047,d-.153,0x888053);
 for(const s of S)for(const k of S)b(x+s*(w*.5-.071),1.837,z+k*(d*.5-.065),.081,2.66,.081,bronze,'metal');
 for(const y of [.126,.488,3.016])b(x,y,z,w+.037,.049,d+.039,brass);
 b(x,3.113,z,w+.099,.16,d+.12,walnut,'wood');
 b(x,3.018,z,w-.155,.041,d-.15,ivory,'glow');
 if(glass)b(x,1.825,z+d/2-.059,w-.125,2.297,.02,0xe1e6d5,'glass');
 h.sign(x,.342,z+d*.5+.016,Math.min(2.98,w-.27),.273,name,ivory,green);
}
function steps(h,level,club=false){
 const b=h.box;
 const front=7.504;
 const lift=(s,to,label)=>{
  const x=5.129*s;
  h.solid(x,8.947,2.914,3.29);
  b(x,1.813,8.93,3.033,3.749,3.133,stone);
  b(x,1.659,front-.234,2.494,3.188,.231,walnut,'wood');
  for(let i=-6;i<=6;i++){
   const u=x+i*.162;
   b(u,1.496,front-.378,.028,2.824,.065,brass,'metal');
   if(i===6)continue;
   for(const k of S)h.rod([u,1.333+.676*k,front-.427],[u+.154,1.333-.676*k,front-.427],.017,brass,'metal',5);
  }
  plaque(h,x,3.389,front-.243,2.434,label,green,pi);
  const up=to>level;
  landing(h,up?'upstairs':'downstairs',label,x,5.759,'前往'+label,to,0,8.28,[x,1.829,front],pi);
 };
 if(!club&&level<6)lift(1,level+1,['','','二楼讲堂','三楼藏书','四楼观展','五楼观展','六楼办公'][level+1]);
 if(!club&&level>1)lift(-1,level-1,'回'+floors[level-1].slice(0,2));
 if(club)lift(level===1?1:-1,level===1?4:1,level===1?'四楼画展':'回到门厅');
}
function foyer(h){
 const b=h.box;
 for(const s of S){
  for(let j=-1;j<=1;j++){
   const x=s*2.67,z=3.68*j;
   h.solid(x,z,.631,.631);
   h.cyl(x,2.415,z,.331,4.848,stone,'marble',8);
   for(const y of [.138,4.573])h.cyl(x,y,z,.47,.346,bronze,'metal',8);
  }
  pot(h,6.217*s,0,-8.691,.484);
  for(let j=-1;j<=1;j++)h.cyl(s*4.251+j*.134,2.18,-10.52,.064,3.87,brass,'metal',8);
 }
 b(0,2.3,-10.715,6.768,4.202,.404,green);
 plaque(h,0,3.55,-10.452,4.742,'R · A · S',bronze);
 for(let i=2;i<7;i++)h.sign(0,2.96-(i-2)*.481,-10.479,4.302,.318,'0'+i+'　'+names[i],paper);
 desk(h,-4.958,-2.462,3.316,1.224);h.actor(4,-5.214,-3.686,0,'clerk');
 counterLamp(h,-5.971,.853,-2.3);volume(h,-4.639,.849,-2.153,green);
 plaque(h,-4.948,.64,-1.806,2.011,'處 記 登');
 desk(h,4.811,-2.797,3.326,1.321,1.08);plaque(h,4.761,.728,-2.104,2.064,'處 衣 寄');
 b(4.911,2.154,-4.703,3.133,.079,.078,brass,'metal');
 for(let i=-3;i<=3;i++){
  const x=4.917+.455*i;b(x,1.457,-4.699,.381,1.214,.232,i%3?green:ink,'velvet');
  b(x,1.718,-4.622,.052,.631,.104,bronze);
  h.rod([x,2.031,-4.692],[x,2.202,-4.703],.035,brass);
 }
 h.solid(4.911,-4.671,3.2,.551);
 close(h,'register','登记',-4.82,-.939,'填写参观簿','登记者可带参观笺到楼上盖章。',[-4.931,1.613,-1.197],[-5.227,1.082,-2.412],58,{
  use({book,receipt,inspect}){book.visitCard=true;inspect();receipt('亞 洲 文 會　·　參 觀 箋','博物院及圖書館','入場免費　請往樓上');}});
 close(h,'cloak','寄衣处',4.654,-1.038,'在柜台寄衣','收好寄衣牌，离馆时可凭牌取回。',[3.738,1.71,-.326],[4.917,1.476,-3.913],52,{
  use({book,inspect,receipt}){book.coat=!book.coat;inspect();receipt('寄 衣 處　·　廿 七 號',book.coat?'已寄存':'已領取','憑牌取衣');}});
 close(h,'directory','导览',0,-7.685,'查看楼层','讲堂占二层，图书馆在三层，陈列分两层。',[.125,2.247,-6.069],[0,2.41,-10.526],48);
}
function lecture(h){
 const b=h.box;
 for(const k of S)for(let i=0;i<6;i++){
  const z=3.299-i*1.38,x=k*3.635;
  h.solid(x,z,4.412,.681);
  b(x,.421,z,4.412,.123,.627,oak,'wood');
  b(x,.816,z+.284,4.395,.512,.092,walnut,'wood');
  for(const s of [-1,0,1])b(x+s*1.903,.221,z,.091,.402,.571,walnut);
  if(i%2)h.actor((k+1)*3+i,x-.828,z-.096,pi,'audience');
 }
 desk(h,0,-7.929,3.042,1.12,1.154);
 b(0,.519,-7.428,3.112,1.053,.125,walnut,'wood');
 h.actor(6,-.59,-8.915,.23,'clerk');
 plaque(h,0,4.027,-10.871,5.34,'堂 講 德 連 伍',green);
 b(0,2.385,-10.817,6.283,2.391,.082,ink);
 h.sign(0,3.092,-10.762,4.001,.354,'江 南 水 鳥',paper);
 for(let i=0;i<10;i++)for(const s of S){
  const x=Math.sin(i*1.7)*2.191,y=1.964+.543*Math.sin(i*2.4);
  h.rod([x,y,-10.736],[x+.286*s,y+.148,-10.736],.019,ivory);
 }
 for(const s of S)pot(h,s*4.084,0,-9.461,.48);
 close(h,'podium','讲台',0,-6.292,'看讲题','伍连德讲堂。黑板上的水鸟讲题为游戏拟写。',[2.761,1.584,-5.167],[0,2.394,-10.612],52);
 close(h,'lectureSeats','后排',0,4.428,'回看讲堂','两列木椅面向讲台，中央留出走道。',[-1.352,1.757,5.676],[0,1.572,-6.545],55);
}
function reading(h){
 for(const x of [-5.51,-1.876,1.876,5.51])shelf(h,x,-10.669,8);
 desk(h,0,-7.734,5.229,1.414,1.051);h.actor(11,.496,-8.823,0,'clerk');
 plaque(h,0,.681,-7.028,2.201,'處 書 索');counterLamp(h,-1.653,1.052,-7.616);
 for(const s of S)for(const z of [-3.387,.06,3.499]){
  const x=4.015*s;desk(h,x,z,4.955,1.545);
  for(const k of S){
   counterLamp(h,x+k*1.731,.847,z);
   volume(h,x+k*.65,.844,z+.239,k===s?red:green);
   desk(h,x+k*1.281,z+1.131,.523,.491,.451);
  }
  if(z<3)h.actor((s+1)*2+(z<0?5:2),x+1.282,z+1.132,pi,'audience');
 }
 close(h,'catalogue','索书台',0,-5.683,'翻检目录','索取北中国支会的英文会刊。',[-1.979,1.699,-5.61],[.124,1.366,-8.616],56,{
  use({book,inspect,receipt}){inspect();book.journal=true;receipt('亞 洲 文 會　·　圖 書 館','JOURNAL  ·  N.C.B.R.A.S.','館內閱覽　請勿攜出');}});
 close(h,'reading','阅览室',.244,2.734,'看阅览桌','图书馆与阅读桌沿两侧布置。',[-2.83,1.582,.846],[-4.124,1.013,-.131],54);
}

function bamboo(h,x,y,z,seed){
 const b=h.rod,l=.09*Math.sin(seed*4.17),L=1.771+.331*Math.cos(seed*1.526);
 b([x,y,z],[x+l,y+L,z],.024,0x466132);
 for(let k=1;k<=6;k++){
  const Y=y+k*L/7,X=x+l*k/7;
  h.cyl(X,Y,z,.03,.025,0x938752);
  for(const s of S){
   const u=X+.123*s;
   b([X,Y,z],[u,Y+.169,z],.011,green);
   for(let j=0;j<3;j++)b([u,Y+.16,z],[u+s*(.181+j*.045),Y+.241-j*.132,z+.107*j],.049,0x497043,'paint',5,.003);
  }
 }
}
function panda(h){
 const q=h.ball,B=0x191a1b,W=0xe7e2cf;
 // The display across from the fourth-floor doorway, as described in the
 // opening record. The pose, bamboo, rocks and casework are interpretations.
 stand(h,0,-4.033,5.85,3.73,'大 熊 貓　·　AILUROPODA');
 for(let i=-5;i<=5;i++){
  const x=i*.493;
  bamboo(h,x,.667,-5.537+.067*Math.cos(i),i);
  q(x,.719,-4.973,.291,.288+.131*Math.sin(i),.272,0x888078);
 }
 const z=-3.695;
 q(.116,1.394,z,1.019,.604,.559,W,'paint',22);
 q(-.458,1.447,z,.464,.641,.607,B,'paint',20);
 for(const s of S)for(const k of S){
  const x=k===1?.799:-.441,u=z+.353*s;
  q(x,1.205,u,.297,.492,.262,B);
  q(x-.052,.959,u,.191,.327,.194,B);
  q(x-.126,.77,u,.252,.113,.182,B);
 }
 q(-.901,1.772,z+.232,.52,.48,.445,W,'paint',22);
 q(-1.075,1.674,z+.564,.257,.185,.184,W);
 q(-1.113,1.707,z+.727,.087,.058,.059,B);
 for(const s of S){
  q(-.959+.34*s,2.102,z+.31+.109*s,.151,.146,.111,B,'paint',15);
  q(-1.037+.192*s,1.849,z+.58+.073*s,.124,.136,.053,B);
  q(-1.041+.192*s,1.855,z+.622+.073*s,.049,.047,.036,0x4e3622);
  q(-1.049+.192*s,1.873,z+.659+.073*s,.013,.014,.008,W);
 }
 h.rod([.098,.791,-2.637],[1.919,1.156,-3.413],.119,oak,'wood',9);
 bamboo(h,2.192,.653,-3.214,2);bamboo(h,1.978,.648,-3.729,3);
}
function bird(h,x,y,z,s,k){
 const q=(u,Y,Z,w,H,d,c)=>h.ball(x+u*s,y+Y*s,z+Z*s,w*s,H*s,d*s,c);
 const r=(i,j,R,C)=>h.rod(i.map((v,k)=>[x,y,z][k]+s*v),j.map((v,k)=>[x,y,z][k]+s*v),R*s,C);
 for(const a of S)r([.069*a,.03,0],[.106*a,.49,-.046],.021,bronze);
 q(0,.618,0,.21,.211,.358,k);q(0,.652,-.228,.153,.124,.39,ink);
 r([0,.677,.224],[-.071,1.139,.342],.094,k);
 q(-.092,1.108,.392,.128,.113,.157,k);
 q(-.118,1.217,.439,.081,.027,.071,red);
 for(const s of S)q(-.095+.102*s,1.129,.464,.024,.024,.023,black);
 h.rod([x-.131*s,y+1.104*s,z+.513*s],[x-.401*s,y+1.047*s,z+.727*s],.056*s,brass,'paint',7,.012);
}
function displays(h,N){
 if(N===4)panda(h);
 else{
  stand(h,0,-4.336,5.183,2.78,'巖 石 與 礦 物');
  for(let i=0;i<48;i++){
   const a=i*2.399,r=1.012*Math.sqrt(i/48),x=1.928*Math.sin(a)*r,z=-4.341+Math.cos(a)*r;
   h.rod([x,.663,z],[x+.16*Math.sin(i),1.216+(1-r)*1.388,z+.303*Math.cos(i)],.206,
    [0xbbe1d8,0x5c897a,0x889692,0x9e7764,0xbac3c9][i%5],'paint',6,.039);
  }
 }
 for(const s of S){
  const X=s*4.458;
  stand(h,X,.312,3.488,2.165,N===4?'江 南 水 鳥':'長 江 流 域');
  for(let k=-1;k<=1;k++){
   const x=X+k*1.064;
   if(N===4)bird(h,x,.665,.236,k===1?1.184:1.581,k<0?0xc5c1a4:paper);
   else{
    const y=1.647+.241*k;
    h.rod([x,.662,.136],[x,y,.136],.024,brass);
    h.ball(x,y,.136,.408,.233,.146,k===1?green:0x9e5d32);
    h.rod([x-.51,y,.144],[x-.277,y,.144],.203,oak,'paint',3,.041);
    h.ball(x+.282,y+.067,.241,.035,.037,.036,ink);
   }
   bamboo(h,x+.54,.669,-.489,k);
  }
 }
 close(h,N===4?'panda':'mineral',N===4?'熊猫展柜':'矿石陈列',0,-.701,N===4?'看大熊猫展柜':'观察晶体',
  N===4?'四层入口正对展柜。姿态与布景参照同类博物陈列推绘。':'晶簇按外形与色泽分组，单件展品为推绘。',
  N===4?[-1.625,1.79,-.491]:[1.793,1.991,-1.361],[0,1.511,N===4?-3.533:-4.261],46);
 close(h,N===4?'heron':'riverCase',N===4?'水鸟':'江鱼',-4.346,2.363,'看自然陈列','按当年动植物和自然物产陈列题材推绘。',
  [-3.583,1.992,3.835],[-4.418,1.668,.116],52);
}
function office(h){
 for(const x of [-4.13,4.13]){
  desk(h,x,-2.15,3.812,1.441,.842);counterLamp(h,x-.913,.855,-2.32);
  h.actor(x>0?5:2,x,-3.39,0,'clerk');shelf(h,x,-10.668);
  for(let i=0;i<5;i++)volume(h,x+.926,.856+i*.081,-2.239,i%2?green:ink);
 }
 clock(h,0,3.077,-10.877,.476);plaque(h,0,1.952,-10.876,4.081,'R · A · S');
 for(let i=0;i<4;i++){
  const x=4.04+(i%2)*.404,z=-1.836-.438*Math.floor(i*.5);
  h.cyl(x,.913,z,.109,.118,red);h.cyl(x,1.062,z,.055,.212,walnut,'wood');
 }
 close(h,'seal','参观笺',4.226,-.587,'盖纪念章','游戏纪念笺，印章按装饰图样设计。',[4.97,1.516,-1.081],[4.133,.902,-2.16],46,{
  use({book,receipt,inspect}){book.rasMark=true;inspect();receipt('亞 洲 文 會　·　紀 念','滬 上 博 物 遊',book.visitCard?'參觀箋已鈐印':'補領紀念箋');}});
 close(h,'reports','年报室',-4.232,-.351,'查看案头','查看年报装订本、台灯与职员的办公桌。',[-5.477,1.536,-.632],[-4.162,1.197,-2.363],56);
 close(h,'archives','书柜',-4.018,-8.812,'翻看档案柜','深色木柜存放连续装订的报告。',[-2.713,1.835,-8.246],[-4.113,1.356,-10.632],58);
}
export function ras(h){
 const n=h.level||1;room(h);steps(h,n);
 h.title='亚洲文会 · '+floors[n];h.entry=8.28;
 if(n===1)foyer(h);
 else if(n===2)lecture(h);
 else if(n===3)reading(h);
 else if(n===4||n===5)displays(h,n);
 else office(h);
}


// March 1936 was the date of the exhibition, not our in-game December.
// Original study pictures, not a reconstruction of individual works.
function exhibit(h,x,z,i,label){
 const b=h.box;
 h.solid(x,z,4.046,.496);
 b(x,1.747,z,4.046,3.494,.271,0xbba979);
 b(x,1.871,z+.155,3.817,2.837,.139,walnut,'wood');
 b(x,1.871,z+.231,3.702,2.719,.034,ivory);
 for(const s of S)b(x+s*1.987,1.769,z,.112,3.547,.38,walnut,'wood');
 h.sign(x,.253,z+.226,2.149,.266,label,ivory,green);
 if(typeof document==='undefined')return;
 const map=illustration(768,540,(c,w,H)=>{
  c.fillStyle='#f2e8ce';c.fillRect(0,0,w,H);
  const stroke=(x,y,u,v,colour,r=1)=>{c.lineWidth=r;c.strokeStyle=colour;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();};
  const circle=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,pi*2);c.fill();};
  if(i===1){
   // A flowering plum branch in ink and vermilion.
   const branch=(a,b,t,d,n)=>{
    const u=a+d*Math.cos(t),v=b+d*Math.sin(t);
    stroke(a,b,u,v,'rgba(53,44,36,.83)',Math.pow(n+1,1.65)*.97);
    if(n>0){
     branch(u,v,t+.36+.14*Math.sin(u),.771*d,n-1);
     branch(u,v,t-.58+.35*Math.cos(v),.831*d,n-1);
    }
    if(n<3){
     for(let k=0;k<5;k++)circle(u+6*Math.cos(k*1.257),v+6*Math.sin(k*1.257),7,'rgba(171,44,42,.68)');
     circle(u,v,4,'#d7a44c');
    }
   };
   c.lineCap='round';branch(32,548,-.83,163,6);branch(778,127,-3.247,127,5);
  }else{
   circle(536,131,48,'#d4714c');
   for(let j=0;j<4;j++){
    const tint=['#b5c1ae','#80998a','#526f67','#34504a'][j];
    const wave=t=>30*Math.sin(t/72+3*j)+21*Math.cos(t/37+4*j)+7*Math.sin(t/7+j);
    for(let a=0;a<w;a++){
     const y=184+53*j+wave(a)+(i?123:0);
     stroke(a,y,a,361+j*26,tint);
    }
   }
   if(i){
    // South to north: the bank's dome, Customs House clock and the
    // pointed roof of Sassoon House above a low band of waterfront offices.
    const ink='#354343',light='#dbcead';
    const block=(x,y,W,h)=>{c.fillStyle=ink;c.fillRect(x,y,W,h);};
    for(let a=-8;a<w;a+=42){
     const y=284+14*Math.sin(a+2)+6*Math.cos(a/83);
     block(a,y,44,371-y);stroke(a,y+7,a+41,y+7,light,2);
     for(let j=0;j<4;j++)for(let k=0;k<3;k++)blockWindow(a+j*9+4,308+17*k);
    }
    function blockWindow(X,Y){stroke(X,Y,X,Y+9,light,3);}
    circle(238,232,34,ink);block(199,229,78,67);block(160,259,154,109);
    for(let a=172;a<310;a+=13)stroke(a,271,a,339,light,5);
    stroke(157,265,318,265,light,4);
    block(326,234,93,135);block(351,158,47,111);block(347,201,55,5);
    circle(374,179,16,light);stroke(374,166,374,179,ink,2);stroke(374,179,385,185,ink,2);
    stroke(374,159,374,125,ink,2);block(357,145,35,15);
    block(595,218,97,119);block(617,202,51,28);
    for(let a=0;a<67;a++)stroke(615+a*.416,203-a,669-a*.39,203-a,'#426358',2);
    for(let a=339;a<414;a+=13)for(let j=0;j<6;j++)blockWindow(a,252+j*16);
    for(let a=602;a<690;a+=13)for(let j=0;j<7;j++)blockWindow(a,227+j*16);
    stroke(0,369,w,369,light,4);
   }
   for(let k=0;k<188;k++){
    const a=362+361*Math.sin(17.62*k),y=389+Math.cos(k)*114*(i?.151:.398)+k*.625;
    stroke(a,y,a+57+51*Math.sin(y),y+1,'rgba(66,94,90,.39)',1.1);
   }
   for(const a of [162,323,640]){
    const y=412+21*Math.sin(a);
    stroke(a,y,a+87,y,'#2b3937',9);stroke(a+23,y,a+23,y-78,'#2b3937',2);
    for(let m=0;m<61;m++)stroke(a+27,y-8-m,a+67-.537*m,y-9-m,i?'#793628':'#a58058');
   }
  }
  c.fillStyle='#ae3322';c.fillRect(692,456,37,37);
  for(let m=0;m<6;m++)stroke(697+5*m,463,697+5*m,489-m%2*11,'#e4caa1',1.4);
 });
 const frame=new T.Mesh(new T.PlaneGeometry(3.44,2.419),new T.MeshBasicMaterial({map}));
 frame.position.set(x,1.871,z+.258);h.root.add(frame);
}
export function youth(h){
 const n=h.level||1,b=h.box;
 room(h);steps(h,n,true);h.entry=8.28;
 h.title=n===1?'女青年会 · 一楼门厅':'女青年会 · 四楼春季画展回顾';
 if(n===4){
  plaque(h,0,3.828,-10.843,6.017,'中 國 現 代 名 畫 展 覽 會',crimson);
  for(const [i,k,key,short,title] of [[0,-1,'mountains','山水','江 南 帆 影'],[1,0,'plum','花枝','梅 枝'],[2,1,'port','滨江','浦 江 歸 舟']]){
   const x=k*4.816,z=k?-3.79:-7.91;
   exhibit(h,x,z,i,title);
   close(h,key,short,x,z+2.693,'看'+short+'画','回顾三月在这层举办的画展。画面为本游戏创作。',[x,1.859,z+3.631],[x,1.85,z],49);
   if(k){desk(h,x,1.786,3.2,.617,.466);h.actor(k+7,x+k*.819,1.86,pi,'audience');}
  }
  return;
 }
 for(const s of S){
  for(let i=-1;i<=1;i++){
   const x=3.669*s,z=i*4.03;
   h.solid(x,z,.695,.695);
   h.cyl(x,2.407,z,.332,4.82,red,'wood',8);
   for(let k=0;k<5;k++)h.cyl(x,3.96+.129*k,z,.402+.119*k,.123,k%2?brass:green,'paint',8);
   for(let j=0;j<8;j++){
    const a=pi*j/4;
    h.rod([x,3.672,z],[x+.534*Math.sin(a),4.056,z+.534*Math.cos(a)],.055,brass,'metal',6,.164);
   }
  }
  pot(h,5.472*s,0,-8.276,.706);
  for(const z of [-6.106,-2.035,2.035,6.106]){
   b(3.634*s,4.487,z,6.53,.343,.279,green);
   b(3.634*s,4.322,z,6.59,.05,.314,brass);
  }
 }
 for(let k=0;k<6;k++)h.cyl(0,4.424-.088*k,0,1.997-.274*k,.095,k===5?ivory:k%2?red:brass,k===5?'glow':'paint',8);
 plaque(h,0,3.175,-10.857,7.91,'會 協 國 全 會 年 青 女 教 督 基 華 中',crimson);
 desk(h,0,-7.373,5.144,1.478,1.025);h.actor(3,.352,-8.717,0,'clerk');
 for(const s of S){counterLamp(h,s*1.939,1.031,-7.436);volume(h,s*.823,1.026,-7.128,red);}
 desk(h,-5.561,.651,2.383,1.43);teapot(h,-5.579,.846,.718);
 close(h,'artCard','展览目录',0,-5.591,'领取画展回顾册','三月画展已落幕。可到四楼参观游戏推绘的回顾展。',[1.69,1.531,-5.115],[.527,1.264,-7.334],48,{
  use({book,inspect,receipt}){book.exhibit=true;inspect();receipt('女 青 年 會　·　四 樓','春季畫展回顧','民國廿五年三月　圓明園路');}});
 close(h,'coffer','藻井',0,1.278,'仰望藻井','逐层收小的八角藻井，柱头用莲瓣纹。',[.363,1.193,2.261],[0,4.377,-.236],81);
 close(h,'teaRoom','茶座',-5.434,2.186,'看茶座','红柱旁的茶桌和青花杯。',[-4.98,1.434,1.97],[-5.63,1.021,.781],42);
}


// https://www.biwuke.com/41/chanpininfo/104.html
// The bank's bronze sliding doors, thirteen risers, marble-faced
// counters, heating covers and benches survive. The paperwork is imagined.
export function industrial(h){
 const b=h.box,W=8.932,D=12.72,dz=.325,dy=.143,F=13*dy,edge=9.149;
 shell(h,W,D,7.979,0xe6dbc0);
 h.entry=10.864;h.pitch=.104;h.title='中国实业银行 · 营业厅';
 h.elevation=(_,z)=>Math.min(13,Math.max(0,(edge-z)/dz+.5))*dy;
 const marble=(x,y,z,w,H,d)=>b(x,y,z,w,H,d,0xcbbca9,'marble');
 marble(0,F/2,(edge-13*dz-D)/2,2*W,F,edge-13*dz+D);
 for(let i=0;i<13;i++){
  const y=(i+1)*dy,z=edge-dz*(i+.5);
  marble(0,y*.5,z,4.812,y,dz);
  b(0,y-.023,z+dz*.5,4.816,.023,.025,brass,'metal');
 }
 for(const s of S){
  h.solid(s*5.649,8.721,6.627,7.581);
  marble(5.651*s,F/2,8.727,6.624,F,7.592);
  const x=s*2.292;
  h.rod([x,1.044,edge],[x,1.044+F,edge-dz*13],.053,brass,'metal');
  for(let i=0;i<13;i+=2)h.cyl(x,(i+1)*dy+.422,edge-dz*(i+.5),.044,.932,bronze,'metal');
  const a=s*1.333;
  b(a,1.959,D-.513,2.658,4.041,.091,bronze,'metal');
  for(let i=-4;i<=4;i++)b(a+i*.255,2.513,D-.67,.055,2.667,.089,brass,'metal');
  for(const y of [.264,1.17,3.831])b(a,y,D-.686,2.562,.085,.141,brass,'metal');
  b(.211*s,1.287,D-.73,.069,.51,.16,brass,'metal');
  for(const z of [-9.738,-4.168,1.42]){
   const u=5.51*s;
   casement(h,8.491*s,F+3.09,z,3.762,3.21,h.night,-s);
   h.solid(u,z,1.427,1.427);h.cyl(u,F+3,z,.512,6,0xd8ccb3,'marble',16);
   for(const y of [.277,5.588])marble(u,F+y,z,1.463,.591,1.463);
   h.solid(s*8.077,z,.536,3.069);
   marble(8.077*s,F+.541,z,.536,1.082,3.069);
   for(let k=-9;k<=9;k++)b(7.798*s,F+.527,z+.14*k,.018,.747,.098,bronze);
  }
  h.solid(s*3.418,.481,1.008,3.594);marble(s*3.418,F+.412,.481,1.008,.162,3.594);
  for(const z of [-.868,1.821])marble(s*3.418,F+.189,z,.891,.381,.441);
 }
 clock(h,0,F+4.242,-12.436,.727);
 plaque(h,0,F+2.816,-12.439,6.721,'行 銀 業 實 國 中');
 h.solid(0,-6.835,9.166,1.302);
 marble(0,F+.536,-6.835,9.166,1.073,1.227);marble(0,F+1.116,-6.835,9.246,.116,1.366);
 for(const i of [-1,0,1]){
  const x=2.995*i;
  for(let j=-11;j<=11;j++){
   const H=Math.abs(j)<4?1.211:1.91;
   b(x+j*.126,F+3.086-H*.5,-6.772,.028,H,.062,brass,'metal');
  }
  for(const y of [1.875,3.081])b(x,F+y,-6.771,2.991,.08,.085,bronze,'metal');
  plaque(h,x,F+2.734,-6.666,1.498,['款 匯','帳 會','款 存'][i+1]);
  counterLamp(h,x-1.093,F+1.181,-6.451);volume(h,x+.867,F+1.173,-6.453,green);
  h.actor(i+8,x,-7.946,0,'clerk',F);
 }
 // Two beads above and five below the reckoning bar.
 const X=2.736,Y=F+1.207,Z=-6.424;
 for(const s of S){
  b(X+s*.399,Y,Z,.04,.071,.451,walnut,'wood');
  b(X,Y,Z+.209*s,.815,.071,.033,walnut,'wood');
 }
 b(X,Y,Z-.068,.811,.07,.019,walnut,'wood');
 for(let j=-6;j<=6;j++){
  const x=X+.059*j;
  b(x,Y,Z,.008,.012,.422,brass);
  for(let k=0;k<7;k++){
   const z=k<2?-.173+k*.049:.169-(k-2)*.042;
   h.ball(x,Y,Z+z,.026,.024,.019,k<2?oak:ink);
  }
 }
 close(h,'bronze','青铜门',0,10.128,'回看青铜门','由门内循十三级台阶上至中央营业厅。',[.167,2.077,7.621],[0,1.941,12.246],52);
 close(h,'bankHall','营业厅',0,3.542,'看营业厅','大理石台面、休息凳与暖气罩。',[-1.43,F+1.575,4.328],[0,F+2.18,-5.37],61);
 close(h,'draft','汇款',-2.97,-4.686,'递交汇款单','可用仁记洋行的茶叶货单核对箱号。',[-2.557,F+1.446,-5.373],[-3.031,F+1.622,-7.589],58,{
  use({book,receipt,inspect}){
   inspect();
   if(!book.teaBill){receipt('中 國 實 業 銀 行','領取空白匯單','可至仁記洋行取貨單');return;}
   book.bankCopy=book.teaBill;
   receipt('匯 款 回 聯','仁記洋行　'+book.bankCopy,'已核對箱號　請收存');
  }});
 close(h,'ledger','存款',2.911,-4.778,'领取存折样本','柜台上是上二下五的算盘。',[3.389,F+1.93,-5.656],[2.849,F+1.196,-6.511],53,{
  use({inspect,receipt}){inspect();receipt('中 國 實 業 銀 行','活期儲蓄　存摺樣本','上海分行');}});
}
// https://web.chinamshare.com/shhpdst/tzypc/dacl/26944871.shtml
// Carrying a tea order between the two addresses is a playable vignette.
export function gibb(h){
 const b=h.box;
 room(h);h.title='仁记洋行 · 样茶间';
 plaque(h,0,3.944,-10.883,7.464,'GIBB, LIVINGSTON & CO.',green);
 for(const s of S){
  for(let i=0;i<4;i++)for(let j=0;j<2+(i%2);j++){
   const x=(1.276+i*1.517)*s,y=.464+.957*j;
   b(x,y,-9.216,1.48,.931,1.439,oak,'wood');
   for(const k of S){
    b(x+.508*k,y,-9.216,.066,.939,1.47,bronze,'metal');
    b(x,y+.39*k,-8.474,1.43,.073,.066,stone,'wood');
   }
   h.sign(x,y,-8.456,.823,.389,(s<0?'T':'S')+' — '+(30+i*3+j),ink,paper);
  }
  h.solid(3.543*s,-9.216,6.172,1.464);
  desk(h,4.163*s,.463,4.113,1.71,.966);
  for(let j=-2;j<=2;j++){
   const x=4.163*s+j*.677;
   if(s<0){
    h.cyl(x,1.292,.071,.241,.634,j%2?green:crimson,'metal',8);
    h.cyl(x,1.625,.071,.252,.048,brass,'metal',8);
    h.cyl(x,1.021,.892,.235,.086,ivory,'paint',16,.264);
    for(let i=0;i<58;i++)b(x+.175*Math.sin(13*i),1.074+Math.sin(8*i)*.014,.89+.127*Math.cos(4.6*i),.071,.025,.031,i%3?green:bronze,'paint',i);
   }else{
    h.rod([x,.994,-.199],[x,.994,.887],.049,walnut);
    h.rod([x,1.212,-.193],[x,1.212,.937],.243,[sea,red,linen,green,crimson][j+2],'velvet',18);
    b(x,.975,.827,.561,.065,.694,[sea,red,linen,green,crimson][j+2],'velvet');
   }
  }
 }
 desk(h,0,-5.283,4.926,1.686,.956);counterLamp(h,-1.727,.971,-5.27);
 volume(h,.126,.959,-4.912,ink);teapot(h,1.399,.967,-5.064);h.actor(4,-.342,-6.791,0,'clerk');
 desk(h,-4.076,5.906,3.616,1.586);
 teapot(h,-3.868,.845,5.917);h.actor(1,-5.151,4.747,.521);
 close(h,'teaTin','选样',-4.36,2.421,'选择茶样','再选一次可更换茶样。选定后到货单桌开单。',[-3.068,1.696,2.479],[-4.119,1.312,.32],47,{
  use({book,receipt,inspect}){
   inspect();book.teaSample=book.teaSample==='紅茶　T — 30'?'綠茶　T — 33':'紅茶　T — 30';
   receipt('仁 記 洋 行　·　樣 茶',book.teaSample,'至貨單桌開單');
  }});
 close(h,'teaBill','货单桌',0,-3.237,'开货单','可带着单据到北京路中国实业银行查看汇单。',[1.342,1.537,-3.045],[.164,1.228,-5.325],56,{
  use({book,inspect,receipt}){
   inspect();book.teaBill=book.teaSample||'紅茶　T — 30';
   receipt('仁 記 洋 行　·　貨 單',book.teaBill,'上海　裝箱壹件');
  }});
 close(h,'silks','绸样',4.177,2.478,'看丝绸样品','绸样、茶叶、杂货都是公司的经营品类。',[3.529,1.625,2.493],[4.228,1.181,.48],45);
 close(h,'chests','装箱',-4.997,-6.682,'查看装箱唛头','货箱两侧有箍带和箱号。样茶装箱与汇款情节为推绘。',[-4.768,1.54,-5.592],[-2.706,1.295,-9.103],49);
}
