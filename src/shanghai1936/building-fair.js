// 申報, 13 April 1936, visitor's description and the photographs in
// 中國建築展覽會會務雜誌. Reconstructed exhibition models, not scans.
import {sides,moving} from './fittings.js';
import {close,landing} from './east-rooms.js';
import {exhibitPlate} from './aero-gallery.js';
import {miniature} from './civic-works.js';
import {stairHall,place,floor} from './fair-hall.js';
const pi=Math.PI,ochre=0xd49b51,wood=0x9b522d,timber=0x7b3822,walnut=0x542e20,verm=0xa4301c,
 green=0x135448,cream=0xe7d8b8,gold=0xe3b350,paper=0xf6e8cb,ink=0x242e30,grey=0x4e555b;
function display(h,x,z,w,d,caption,H=.842){
 const b=h.box;
 b(x,H*.488,z,w-.125,H*.964,d-.131,walnut,'wood');
 b(x,H*.508,z,w-.111,H*.63,d-.1,0x764635,'wood');
 for(const [y,k,c]of [[.067,.122,timber],[H-.077,.08,wood],[H-.018,.036,cream]])b(x,y,z,w,k,d,c);
 for(const s of sides)for(const t of sides)b(x+s*(w*.5-.119),H*.48,z+t*(d*.5-.11),.158,H*.83,.154,walnut,'wood');
 const W=Math.min(w-.445,.155*[...caption].length+.23);
 b(x,H*.585,z+d*.5-.026,W+.059,.283,.091,gold,'metal');
 h.sign(x,H*.585,z+d*.5+.026,W,.239,caption,ink,paper);
}
function eaves(h,y,w,d,ridge,height){
 const point=(s,t,v)=>[s*(w+(ridge-w)*t),y+height*(t*(.49+.51*t)+.21*Math.abs(s)**6*(1-t*.75)),v*d*(1-t)];
 for(const v of sides){
  for(let i=0;i<24;i++){
   const s=i/12-1,r=s+1/12;
   for(let k=0;k<4;k++){
    const t=k/4,a=point(s,t,v),b=point(r,t,v);
    h.quad(a,b,point(r,t+.25,v),point(s,t+.25,v),i%2?grey:0x606067);
    if(!k)h.quad(a,b,[b[0],y-.052,b[2]],[a[0],y-.052,a[2]],walnut);
    h.rod(a,point(s,t+.25,v),.008,0x7c7670,'paint',5);
   }
  }
  for(let i=0;i<4;i++){
   const a=i*.25,b=a+.25;
   const A=point(v,a,-1),B=point(v,a,1),C=point(v,b,1),D=point(v,b,-1);
   h.quad(A,B,C,D,grey);
   for(const [p,q]of [[A,D],[B,C]])h.rod(p,q,.027,ink);
  }
  const a=point(v,1,1);
  h.rod(a,[a[0]+v*.044,a[1]+.094,0],.048,ink,'paint',8,.021);
 }
 h.box(0,y+height*1.048,0,ridge*2+.047,.074,.058,ink);
}
// Five bays across, four deep, upper platform and visible timber joints.
function kuanyin(h){
 h.box(0,.041,0,3.092,.078,2.32,0xb5a28b,'marble');
 for(let i=0;i<3;i++)h.box(0,.055+i*.037,1.23-i*.076,.727,.062,.134,cream);
 for(let j=0;j<2;j++){
  const y=j?1.147:.08,x=j?.966:1.208,z=j?.686:.882,H=j?.672:.632;
  h.box(0,y+H*.5,0,x*1.76,H,z*1.71,0x452c20);
  for(const s of sides)for(let i=0;i<9;i++){
   const point=i<6?[x*(i*.4-1),s*z]:[s*x,z*(i*.5-3.5)];
   const [a,b]=point;
   h.cyl(a,y+H*.5,b,.034,H,verm,'wood',8);
   h.cyl(a,y+.027,b,.052,.059,0xbaa891,'paint',8);
   for(let k=0;k<4;k++){
    const w=.098+.065*k;
    h.box(a,y+H-.096+k*.054,b,k%2?w:.091,.059,k%2?.083:w,k%2?ochre:wood);
    if(k<3)for(const t of sides)h.box(a+t*(k%2?.075:0),y+H-.055+k*.054,b+t*(k%2?0:.046),.059,.041,.061,walnut);
   }
   if(i<5)for(let n=1;n<=6;n++){
    const u=a+x*.4*n/7;
    h.box(u,y+H*.508,s*z*.911,.018,H*.823,.018,i===2?ochre:wood);
    if(j)h.box(u,y+.121,s*z*1.307,.014,.232,.017,timber);
   }
  }
  for(const s of sides){
   h.box(0,y+H-.132,s*z,2*x+.086,.056,.066,wood);
   h.box(s*x,y+H-.132,0,.066,.056,2*z+.073,wood);
   if(j){
    h.box(0,y+.236,s*z*1.307,2.434,.033,.036,timber);
    h.box(s*1.205,y+.236,0,.035,.033,1.814,timber);
    for(let i=-10;i<=10;i++)h.box(s*1.205,y+.113,i*.089,.019,.225,.018,wood);
   }
  }
  h.box(0,y+H+.083,0,2*x+.503,.065,2*z+.437,wood);
 }
 eaves(h,.849,1.575,1.177,.863,.384);
 h.box(0,1.112,0,2.554,.07,1.927,timber);
 eaves(h,1.976,1.345,1.069,.733,.596);
}
function joints(h,down){
 const z=-4.632;
 display(h,0,z,3.204,1.355,'觀音閣下簷角科');
 if(down)h.solid(0,z,3.204,1.355);
 for(let j=0;j<5;j++){
  const x=-.483,y=.856+j*.126;
  const piece=g=>{
   const span=.379+.195*j;
   g.box(0,.067,0,j%2?.141:span,.114,j%2?span:.133,j%2?ochre:wood,'wood');
   g.box(0,.05,0,.16,.084,span*.93,timber,'wood',pi*.25);
   for(const a of sides){
    g.box(a*(j%2?0:span*.396),.126,a*(j%2?span*.394:0),.168,.1,.154,wood,'wood');
    g.box(a*(j%2?0:span*.396),.082,a*(j%2?span*.394:0),.117,.061,.115,timber,'wood');
   }
  };
  if(!down){piece(place(h,x,y,z));continue;}
  moving(h,x,y,z,piece,(o,t,dt,state)=>{
   const v=state.activity==='joints'?Math.min(1,state.elapsed/1.214):0;
   o.position.y=y+.147*j*v*v*(3-2*v);
  });
 }
 for(let i=0;i<3;i++){
  const x=.811,v=z-.38+i*.358;
  h.box(x,.924,v,.817,.153,.154,i%2?timber:ochre,'wood');
  h.box(x+.137,.928,v+.083,.287,.113,.012,paper);
  h.sign(x+.137,.929,v+.096,.25,.103,['拱角','頭耍','額闌'][i],ink,null);
 }
}
function tiered(h,tall){
 // Three blue roof rings on the Hall of Prayer. The smaller display
 // beside it is an octagonal eaved garden pavilion.
 const n=tall?32:8;
 for(let i=0;i<3;i++)h.cyl(0,.04+.075*i,0,.928-i*.06,.084,cream,'marble',n);
 let y=.205;
 for(let j=0;j<(tall?3:1);j++){
  const r=.637-j*.134,H=j?.204:.536;
  for(let i=0;i<(tall?16:8);i++){
   const a=i*pi/(tall?8:4);
   h.cyl(r*Math.sin(a),y+H*.5,r*Math.cos(a),.028,H,verm,'paint',7);
  }
  if(tall)h.cyl(0,y+H*.5,0,r-.032,H,0x602e21,'wood',n);
  y+=H;
  h.cyl(0,y-.025,0,r+.054,.077,green,'paint',n);
  h.cyl(0,y+.04,0,r+.098,.061,gold,'paint',n);
  const tip=tall&&j<2?r-.121:.013,ht=tall&&j<2?.206:.403;
  for(let i=0;i<4;i++){
   const b=i/4,t=(i+1)/4;
   const width=a=>(r+.19)*(1-a)+a*tip,up=a=>y+.065+ht*a*(.35+.65*a);
   h.cyl(0,(up(t)+up(b))/2,0,width(b),up(t)-up(b),tall?0x234572:green,'paint',n,width(t));
  }
  y+=ht+.065;
 }
 h.ball(0,y+.048,0,.067,.117,.067,gold,'metal');
}
function ridge(h,x){
 const k=place(h,x,.763,10.397,.822),glaze=0x1d2222;
 k.box(0,.066,0,.967,.15,.949,grey);
 k.ball(0,.409,0,.293,.391,.359,glaze,'metal');
 k.ball(0,.846,.184,.256,.267,.241,glaze,'metal');
 k.ball(0,.841,.415,.229,.124,.162,0x343334,'metal');
 for(const s of sides){
  k.rod([s*.158,.929,.156],[s*.241,1.185,.026],.101,glaze,'metal',7,.018);
  k.rod([s*.217,.468,.081],[s*.202,.149,.271],.079,glaze);
  k.ball(s*.14,.977,.375,.05,.048,.05,0x534835,'metal');
 }
 for(let i=0;i<10;i++){
  const t=i/10*pi;
  k.ball(0,.524+.293*Math.sin(t),-.364-.16*Math.cos(t),.092,.082,.082,glaze,'metal');
 }
}

function antiquities(h,t,up){
 joints(up?t:h,!up);
 for(const s of sides){
  const x=s*2.618;
  display(t,x,10.397,1.287,1.192,'黑釉脊獸',.763);ridge(t,x);
  if(!up)h.solid(x,10.397,1.287,1.192);
  if(!up)h.solid(3.464*s,-12.365,2.931,2.454);
  display(t,3.464*s,-12.365,2.931,2.454,s<0?'祈年殿':'亭榭');
  tiered(place(t,3.464*s,.842,-12.365),s<0);
  for(let i=0;i<4;i++){
   const which=s>0?i%2:1-i%2;
   exhibitPlate(h,s*11.479,2.07-(up?floor:0),6.492-i*4.623,3.923,
    which?'趙州安濟橋　立面':'應縣木塔　剖面與立面',which?'bridge':'tower',-s*pi/2);
  }
  if(!up)h.solid(s*11.613,-.452,.512,18.186);
 }
 if(up)return;
 h.actor(1,-5.047,3.527,2.135);
 h.actor(4,2.923,-2.197,-1.309);
 h.actor(5,8.537,-4.361,1.773);
 h.actor(2,-6.174,-10.15,2.179);
 close(h,'ridge','入口脊兽',-1.733,11.698,'看黑釉脊兽','《申报》记载进门便见黑色琉璃六样脊兽。这里的兽形与陈设数量按同类展品推绘。',[-1.767,1.498,11.68],[-2.629,1.254,10.395],43);
 close(h,'model','观音阁木模',.026,3.162,'看独乐寺观音阁木模','四月展的大厅中央摆着蓟县独乐寺观音阁。绕到木模背后，可以再看下檐转角的构件。',[2.627,1.955,4.665],[0,2.047,0],43);
 close(h,'joints','拆看斗拱',-.379,-3.211,'分层看下檐角科','当年的展台把构件拆开放置，逐件贴签。这里用分层动画示意木件的穿插，原展件尺寸未知。',[1.316,1.984,-2.998],[-.164,1.43,-4.624],47);
 close(h,'bridge','古建图稿',9.879,1.928,'看安济桥立面图','建筑展有测绘图和摄影陈列。这张图按赵州桥的敞肩石拱重新绘制。',[8.065,1.958,1.875],[11.477,2.064,1.878],47);
 close(h,'altar','后厅亭殿',-3.384,-10.228,'看北平坛庙与亭榭','参观记把北平名胜模型记在楼下后部。这里可近看三重蓝瓦圆顶，旁边是八角亭。',[-1.464,1.926,-9.453],[-3.464,1.841,-12.365],44);
 landing(h,'up','走旱桥上楼',3.945,.192,'从侧梯登旱桥',2,0,-7.332,[4.53,1.36,-3.111],0);
}
// Width, depth and scale of each tabletop are separate from the landmarks.
// The stadium uses the same track and arches, at a smaller scale than city hall.
const exhibits=[
 ['hall','上海市政府',-3.86,-12.424,4.474,2.353,.041],
 ['hospital','上海市醫院',3.86,-12.424,4.473,2.481,.035],
 ['museum','市博物館',-9.264,-5.68,2.884,3.137,.043],
 ['library','市圖書館',-9.264,.711,2.88,2.659,.045],
 ['aviation','中國航空協會',-9.264,6.596,2.96,2.95,.058],
 ['gym','市體育館',9.254,-5.638,2.878,3.898,.041],
 ['pool','市游泳池',9.254,.679,3.228,2.527,.022],
 ['arena','市運動場',3.579,11.134,5.31,3.462,.0153]
];
function contemporary(h){
 for(const [key,name,x,z,w,d,s] of exhibits){
  h.solid(x,z,w,d);
  display(h,x,z,w,d,name);
  miniature(place(h,x,.862,z,s),key);
 }
 for(const s of sides){
  exhibitPlate(h,s*3.86,2.393,-14.396,3.351,'建築設計　學生習作','truss');
  h.solid(s*3.86,-14.375,3.478,.228);
 }
 h.actor(1,6.519,9.324,-.982);
 h.actor(4,-10.792,10.491,-2.934);
 h.actor(3,5.744,-9.804,-2.399);
 close(h,'court','俯看中庭',0,-7.252,'从楼上回看观音阁','中央旱桥连通两侧楼梯，彩绘梁枋下是一楼的古建陈列。',[.124,1.468,-6.287],[0,-2.419,.019],62);
 close(h,'city','市政府模型',-3.993,-10.292,'看市政府的台阶与屋脊','二楼陈列了市中心各大建筑的模型。游戏把街上的市政府按比例缩到展台上，展台尺寸为推绘。',[-1.721,2.433,-8.789],[-3.916,1.379,-12.285],42);
 close(h,'association','飞机楼模型',-9.232,9.011,'看展览会另一处会场','两翼是陈列室，沿机身往后是大礼堂和会所。市博物馆出门左转，沿府前左路可走到这座楼。',[-7.294,2.761,8.875],[-9.274,1.142,6.753],47);
 close(h,'stadium','运动场模型',.254,11.333,'俯看江湾运动场','弯道环绕场心，南北看台围合，东西各有门楼。出馆可在地图上搜上海市体育场，走到跑道边。',[4.268,3.337,13.989],[3.574,.901,11.12],47);
 close(h,'books','图书馆与博物馆',-9.252,-3.167,'辨认两馆的立面','博物馆中间是五道高窗，低翼伸向门前的喷水池。沿回廊转身可看府前右路的图书馆。',[-10.674,2.354,-3.284],[-9.251,1.184,-5.514],48);
 landing(h,'down','下楼回展厅',0,-9.592,'沿旱桥下楼',1,3.945,.192,[0,.437,-7.198],0);
}
export function buildingFair(h){
 const up=h.level===2;
 h.title=up?'四月建筑展 · 二楼市政模型':'四月建筑展 · 一楼古建陈列';
 const hall=stairHall(h,up);
 display(hall,0,0,3.746,3.001,'薊縣獨樂寺觀音閣',.743);
 kuanyin(place(h,0,.743-(up?floor:0),0));
 antiquities(h,hall,up);
 if(up)contemporary(h);
 else h.solid(0,0,3.746,3.001);
}
