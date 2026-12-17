import * as T from 'three';
import {illustration} from './hall.js';
import {cascade} from './greatworld.js';
import {moving,pot} from './fittings.js';
import {silkAndBamboo} from './wanzai.js';

const cream=0xf6e6c6,jade=0x1a4741,red=0x80251f,gold=0xe1b675,brass=0x9b703a,wood=0x613528,
 ink=0x1b2322,white=0xfff3d7,blue=0x273d63,ochre=0xb77245,glow=0xffeec1,ivory=0xdcc7a5;
const pi=Math.PI,both=[-1,1],colors=[red,blue,gold,0x397975,0xcc8e77,0x693548,cream,0x7f8964];
function stop(h,id,x,z,short,label,detail,extra={}){
 h.action(id,x,z,1.44,label,detail);
 Object.assign(h.actions.at(-1),{short,...extra});
}
function sample(h,id,x,z,short,label,note,eye,focus,angle=45){
 stop(h,id,x,z,short,label,note,{look:focus,note,camera:[eye,focus,angle]});
}
function chest(h,x,z,w,d,y=.82,col=wood){
 h.box(x,y/2,z,w,y,d,col,'wood');h.solid(x,z,w,d);
 for(const v of [.12,y-.059])h.box(x,v,z,w+.028,.053,d+.029,brass,'metal');
 h.box(x,y,z,w+.062,.046,d+.056,ivory,'marble');
}
function plate(h,x,y,z,w,title,col=jade,angle=0){
 const t=Math.min(w*.32,.64);
 h.box(x,y,z,w+.16,t+.114,.065,brass,'metal',angle);
 h.box(x,y,z,w+.06,t+.04,.113,col,'wood',angle);
 for(const a of [angle,angle+pi])h.sign(x+.067*Math.sin(a),y,z+.067*Math.cos(a),w,t,title,cream,null,a);
}
function porcelain(h,x,z,y,s,bowl=false){
 const cyl=(r,t,e,o,col=cream)=>h.cyl(x,y+o*s,z,r*s,t*s,col,'paint',16,e*s);
 cyl(.105,.084,.09,.042,blue);
 if(bowl){
  cyl(.08,.069,.184,.114);cyl(.184,.076,.226,.186);cyl(.226,.009,.229,.228,blue);
  cyl(.211,.004,.214,.234,white);
  for(let i=0;i<10;i++){
   const a=i*pi/5;
   h.ball(x+.207*s*Math.sin(a),y+.192*s,z+.207*s*Math.cos(a),.026*s,.014*s,.023*s,blue,'paint',6);
  }
 }else{
  cyl(.091,.054,.137,.107);cyl(.138,.009,.142,.138,blue);
  cyl(.142,.143,.18,.213);cyl(.18,.082,.165,.324);
  cyl(.166,.019,.161,.373,blue);cyl(.161,.091,.071,.427);
  cyl(.072,.151,.068,.545);cyl(.068,.027,.108,.633);
  cyl(.109,.013,.11,.653,blue);cyl(.084,.004,.084,.661,ink);
  for(let i=0;i<8;i++){
   const a=i*pi/4;
   for(let j=0;j<5;j++){
    const t=a+.128*Math.cos(j*1.257),u=.26+.045*Math.sin(j*1.257),r=.173+(u-.26)*.19;
    h.ball(x+r*s*Math.cos(t),y+u*s,z+r*s*Math.sin(t),.017*s,.027*s,.017*s,blue,'paint',7);
   }
  }
 }
}
function clock(h,x,z,y,i){
 h.box(x,y+.237,z,.55,.47,.212,wood,'wood');
 for(const [r,d,c]of [[.22,.105,brass],[.189,.143,white]])h.rod([x,y+.248,z],[x,y+.248,z+d],r,c,'paint',20);
 for(const a of [2.31+i,5.67+i*.36])
  h.rod([x,y+.248,z+.151],[x+.146*Math.cos(a),y+.248+.146*Math.sin(a),z+.151],.009,ink);
 h.box(x,y+.048,z,.68,.083,.29,brass,'metal');
}
export function gramophone(h,x,z,y){
 h.box(x,y+.14,z,.86,.28,.78,wood,'wood');h.cyl(x,y+.298,z,.34,.018,ink,'paint',28);
 h.cyl(x,y+.313,z,.11,.014,red);
 h.rod([x-.36,y+.276,z-.35],[x-.36,y+.889,z-.35],.04,brass,'metal');
 h.rod([x-.36,y+.889,z-.35],[x+.052,y+1.05,z-.24],.049,brass,'metal',12,.128);
 const a=[x+.052,y+1.05,z-.24],b=[x+.484,y+1.31,z+.067];
 h.rod(a,b,.128,gold,'metal',12,.435);
 h.rod(b,[b[0]+.007,b[1]+.005,b[2]+.006],.378,0x69401d,'wood',12);
 h.rod([x-.32,y+.375,z-.29],[x-.11,y+.351,z+.16],.018,brass,'metal');
}
function fashion(h,x,z,y,qipao,col){
 h.cyl(x,y+.022,z,.279,.044,brass);h.cyl(x,y+.41,z,.029,.82,ink);
 h.cyl(x,y+1.33,z,.164,.439,col,'velvet',10,.247);
 h.cyl(x,y+.851,z,qipao?.254:.231,qipao?.643:.538,col,'velvet',10,.174);
 h.cyl(x,y+1.569,z,.114,.127,qipao?brass:cream,'velvet');
 h.ball(x,y+1.662,z,.076,.073,.073,wood);
 for(const s of both){
  h.rod([x+s*.186,y+1.49,z],[x+s*.334,y+(qipao?1.25:.91),z],.088,col,'velvet',8,.071);
  if(!qipao)h.rod([x+s*.137,y+1.57,z+.16],[x,y+1.22,z+.223],.027,cream);
 }
 for(let i=0;i<4;i++)h.ball(x+(qipao?.11:0),y+1.42-i*.078,z+.214-i*.014,.021,.012,.016,gold,'metal',6);
}
function stock(h,f,k,x,z,i,l,col){
 const u=x+l*.372;
 if(f===1&&k===1){
  if(Math.abs(l)%2===1)return;
  h.cyl(u,1.114,z,.079,.336,jade,'paint',10,.123);
  for(let j=-1;j<=1;j++){
   const a=u+.144*j,b=1.717-.129*Math.abs(j);
   h.rod([u,1.205,z],[a,b,z+.06*j],.012,0x405f40);
   h.ball(a,b,z+.06*j,.096,.085,.099,j===0?red:colors[(l+2+i+j+8)%8],'velvet',7);
  }
 }else if(f===1&&k===2){
  for(let j=0;j<3;j++)h.box(u,.979+.045*j,z,.322,.046,.202,cream,'paint',j*.012);
  h.box(u,1.102,z,.053,.027,.228,red);
 }else if(f===1&&k===3){
  h.box(u,1.112,z,.305,.301,.262,ink,'wood');
  for(const y of [1.064,1.184])h.rod([u,y,z+.127],[u,y,z+.214],.055,brass,'metal',10);
  h.rod([u,1.064,z+.203],[u,1.064,z+.227],.046,ink,'glass',10);
  h.box(u,1.292,z,.169,.07,.145,wood);
 }else if(f===1){
  h.cyl(u,1.224,z,.124,.527,col,'metal');
  h.cyl(u,1.532,z,.103,.09,brass,'metal');
  for(const y of [1.036,1.402])h.cyl(u,y,z,.128,.034,cream);
  h.rod([u,1.43,z-.09],[u,1.37,z-.256],.021,wood);
  h.rod([u,1.37,z-.256],[u,1.084,z-.113],.021,wood);
 }else if(k===2){
  h.box(u,1.016,z,.34,.108,.542,brass,'metal');
  h.rod([u,1.067,z-.142],[u,1.067,z+.112],.061,ink,'metal',10);
 }else if(k===3){
  h.box(u,1.087,z,.355,.274,.496,col,'wood');
  h.box(u,1.101,z,.069,.293,.506,cream);
 }else{
  h.cyl(u,1.14,z,.151,.39,k?0x944932:col,'paint',12);
  h.cyl(u,1.359,z,.146,.056,gold,'metal',12);
  h.box(u,1.167,z+.149,.162,.139,.014,cream);
 }
}
function shipment(h,x,z){
 chest(h,x,z,3.83,1.13,.83);
 for(let i=-2;i<=2;i++){
  h.box(x+i*.721,1.067,z,.62,.438,.66,0xb58956);
  h.box(x+i*.721,1.067,z,.047,.443,.672,cream);
  h.box(x+i*.721,1.067,z,.641,.446,.041,cream);
 }
}
export function merchandise(h,f,H){
 const names=[
  ['南 貨','參 燕','五 金','廉 價 品'],
  ['冷 熱 水 瓶','鮮 花','禮 券','照 相 材 料'],
  ['各 國 鐘 表','江 西 磁 器','樂 器','玻 璃 洋 瓷'],
  ['綢 緞','中 西 服 裝','呢 絨','婦 女 衣 著']
 ][f];
 // A longitudinal island in each occupied bay, with a transverse aisle
 // between rows for the three public lifts and each of the street gates.
 for(const [row,z] of [-16,-3,8,21].entries())for(const [j,x]of [-21,-16,-7,-3.74,3.74,7,16,21].entries()){
  if((f===1||f===0)&&Math.abs(x)<10&&(row===1||row===2)||f===1&&x===-21&&row===2||x===-21&&z===21)continue;
  const k=(j+row)%4;
  chest(h,x,z,2.24,6.54,.822,k%2?wood:jade);
  h.box(x,.896,z,2.16,.1,6.391,colors[(j+row+2)%7],'velvet');
  const y=f?2.46:1.956;
  if(j%2===0||row===0){
   for(const s of both)h.cyl(x+s*.893,(y+.84)*.5,z-2.4,.02,y-.83,brass);
   plate(h,x,y,z-2.4,2.23,names[k],k%2?red:jade);
  }
  for(let i=0;i<3;i++){
   const v=z+2.685-i*2.16;
   if(f===2){
    if(k===2)gramophone(h,x,v,.957);
    else for(let l=-1;l<=1;l++){
     if(!k)clock(h,x+l*.658,v,.95,i+l);
     else porcelain(h,x+l*.595,v,.956,1.26,k===3||l!==0);
    }
   }else if(f===3&&k%2){
    fashion(h,x,v,.947,k===3,colors[(i+k+row)%8]);
   }else for(let l=-2;l<=2;l++){
    const col=colors[(i*3+j+l+2)%8];
    if(f===3){
     h.rod([x+l*.378,.986,v-.773],[x+l*.378,1.33,v+.326],.174,col,'velvet',10);
     h.rod([x+l*.378,1.33,v+.326],[x+l*.378,1.341,v+.335],.091,cream);
    }else stock(h,f,k,x,v,i,l,col);
   }
  }
 }
 for(const x of [-21,-13,13,21])for(const z of [-23,26]){
  if(z===26&&x===-21)continue;
  shipment(h,x,z);
 }
 for(const [k,x]of [-5.26,8.68,-14.23,10.19,18.4,-8.94,14.1,22].entries())h.actor((k*5+f)%16,x,k%2?-11.6:15.7,k*1.97);
 if(!f){
  for(const x of [-6,6]){
   shipment(h,x,1.38);shipment(h,x,5.5);
   plate(h,x,1.87,1.16,3.34,x<0?'寄 發 包 裹':'提 貨 處');
   h.actor(4,x-.45,.26,0,'clerk');
  }
  for(let j=0;j<3;j++)h.rod([-27,2.37-j*.313,-29],[-27,2.37-j*.313,18],.132,j%2?brass:wood,'metal');
  stop(h,'parcel',-6,3.05,'寄件','交寄包裹','地室寄发处　·　交验货单',{look:[-6,1.22,1.3],use:({receipt,book})=>{
   book.sent=true;receipt('大 新 公 司　·　地 室','包裹收據','南貨一包　　交寄存根');
  }});
  sample(h,'food',-7,-11.23,'南货柜','看南货陈列','各式南货与参燕',[-7,1.53,-11.47],[-7,1.252,-13.61]);
 }
 if(f===2){
  sample(h,'clock',3.74,-11.17,'钟表','端详座钟','各国钟表　·　座钟与铜座',[3.74,1.51,-11.66],[3.74,1.27,-13.3],39);
  sample(h,'china',7,-11.17,'瓷器','细看青花','江西磁器　·　青花瓶与碗',[7.126,1.47,-11.756],[7,1.26,-13.33],41);
  sample(h,'record',-7,-11.17,'留声机','试听留声机','乐器部　·　铜喇叭唱机',[-6.366,1.91,-10.878],[-7,1.637,-13.33],43);
 }
 if(f===3){
  sample(h,'silk',3.74,-11.17,'绸缎','细看绸缎','各色绸缎　·　按匹陈列',[4.204,1.981,-11.51],[3.74,1.17,-13.583]);
  sample(h,'dress',-3.74,-11.17,'女装','看立领样衣','妇女衣着　·　盘扣长衫',[-3.21,1.745,-11.01],[-3.74,1.757,-13.26],51);
 }
}


// Original ink vignettes for the game, not facsimiles of individual entries.
// Grey backing cards, numbered sheets and the price of admission follow the
// surviving entrance photograph and ticket of the November 1936 exhibition.
function cartoons(h){
 if(typeof document==='undefined')return;
 const W=384,H=448,ink='#282521',paper='#f6efd9';
 const map=illustration(W*5,H*4,c=>{
  for(let n=0;n<20;n++){
   c.save();c.translate(n%5*W,Math.floor(n/5)*H);c.beginPath();c.rect(0,0,W,H);c.clip();
   const y=n%4,style=n%5;
   function path(points,w=4,color=ink){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();
    for(const [x,z]of points)c.lineTo(x,z);
    c.stroke();
   }
   function rect(x,y,w,d,col=ink){c.fillStyle=col;c.fillRect(x,y,w,d);}
   function disc(x,y,r,col=ink){c.beginPath();c.arc(x,y,r,0,pi*2);c.fillStyle=col;c.fill();}
   rect(0,0,W,H,paper);rect(20,24,344,338,ink);rect(24,28,336,330,paper);
   c.save();c.beginPath();c.rect(24,28,336,330);c.clip();
   const spot=['#aa3a28','#86795c','#667570','#be7844'][y];
   const R=54+y*6;
   disc(271-y*44,125,R,spot);
   for(let i=0;i<8;i++){
    const x=i*51-8,t=119+Math.sin(i*2+n*3)*45;
    rect(x,t,48,250,'#c4bba8');
    for(let j=0;j<4;j++)for(const d of [11,24,37])rect(x+d,t+17+22*j,6,12,paper);
   }
   rect(12,277,366,114,paper);path([[14,300],[370,275]],3);
   function man(x,y,s,hat){
    c.save();c.translate(x,y);c.scale(s,s);
    path([[-8,-58],[-8,-23],[-23,-5],[-37,-5]],12);
    path([[9,-52],[22,-10],[41,-9]],13);
    path([[-11,-98],[-29,-44],[18,-44],[10,-101]],19);
    rect(-17,-101,37,54);
    disc(-4,-119,22);disc(-7,-117,18,paper);
    disc(-15,-120,3);path([[-18,-112],[-11,-108],[-4,-112]],2);
    path([[-38,-131],[26,-140]],7);rect(-24,-151,42,18,hat?spot:ink);
    path([[-13,-91],[-38,-76],[-49,-98]],9);
    path([[3,-94],[20,-68],[38,-74]],9);
    c.restore();
   }
   if(style===0){
    path([[0,40],[390,65]],3);path([[75,149],[218,54]],6);
    for(const x of [86,240])disc(x,291,19);
    rect(37,134,260,152);rect(44,144,246,120,paper);rect(44,238,246,46,spot);
    for(let i=0;i<5;i++){
     rect(54+i*47,164,39,63);
     disc(74+i*47,202+(i+y)%3*6,10,paper);
    }
    rect(129,135,77,22);c.fillStyle=paper;c.font='bold 18px Georgia';c.fillText('No. '+(y+1),144,152);
    man(337,342,.86,true);
   }else if(style===1){
    man(153,326,1.25);man(247,345,.714+y*.087,true);
    path([[94,251],[115,54]],6);c.fillStyle=ink;c.beginPath();c.arc(115,166,113,pi,2*pi);c.fill();
    for(let j=0;j<32;j++)path([[j*13,36],[j*13-14,63]],2);
   }else if(style===2){
    for(const t of [58,278]){rect(t,112,17,221);rect(t-11,117,39,10);}
    rect(50,107,257,17);rect(138,183,88,91,ink);rect(147,194,70,68,paper);
    for(const dy of [204,217,230,243])path([[155,dy],[210,dy]],3);
    man(294,344,1.26,true);man(98,334,.9);
   }else if(style===3){
    rect(40,87,166,119);rect(48,95,150,103,paper);rect(114,95,5,103);
    rect(71,231,262,8);rect(101,237,11,98);rect(301,237,11,98);
    man(245,337,1.31,true);
    disc(99,205,22,spot);path([[70,223],[144,223]],7);
    for(const x of [83,93,103])path([[x,173],[x-6,156],[x+4,141]],3);
   }else{
    path([[24,337],[360,304]],6);
    for(const x of [94,263]){
     disc(x,267,56);disc(x,267,49,paper);disc(x,267,9);
     for(let l=0;l<7;l++)path([[x,267],[x+49*Math.sin(l*6.28/7),267+49*Math.cos(l*6.28/7)]],2);
    }
    path([[94,267],[157,171],[254,181],[263,267],[191,264],[153,169],[138,139]],9);
    path([[137,136],[176,136]],8);man(299,317,1.24,true);
   }
   c.restore();
   c.font='bold 25px "Songti SC",serif';c.fillStyle=ink;c.textAlign='center';
   const names=['趕 電 車','同 傘','街 頭 看 報','茶 餘','兩 輪'];
   c.fillText(names[style]+'　·　'+['晨','午','暮','夜'][y],192,403);
   c.restore();
  }
 });
 const material=new T.MeshBasicMaterial({map,toneMapped:false});
 return (x,y,z,n,side)=>{
  const g=new T.PlaneGeometry(1.022,1.192);
  const uv=g.attributes.uv;
  for(let j=0;j<uv.count;j++)uv.setXY(j,(n%5+.01+.98*uv.getX(j))/5,1-(Math.floor(n/5)+.99-.98*uv.getY(j))/4);
  const art=new T.Mesh(g,material);art.rotation.y=side>0?0:pi;
  art.position.set(x,y,z);h.root.add(art);
 };
}
function teaTable(h,x,z,banquet=false){
 const c=h.cyl,r=banquet?1.32:.766;
 h.solid(x,z,2*r+.45,2*r+1.067);
 c(x,.409,z,.16,.818,wood,'wood');c(x,.044,z,.51,.083,brass);
 c(x,.803,z,r,.119,banquet?white:wood,banquet?'velvet':'wood',20);
 c(x,.861,z,.434,.036,red);
 porcelain(h,x,z,.922,.63);
 for(let i=0;i<(banquet?6:2);i++){
  const a=i*pi/(banquet?3:1),u=Math.sin(a),v=Math.cos(a);
  const X=x+u*r*.68,Z=z+v*r*.68;
  c(X,.89,Z,banquet?.198:.132,.038,white);c(X,.966,Z,.084,.124,cream,'paint',10,.057);
  c(X,1.031,Z,.071,.007,wood);
  const m=x+u*(r+.335),n=z+v*(r+.335);
  c(m,.484,n,.304,.108,red,'velvet');
  for(const s of both){
   h.rod([m+s*.19,.022,n],[m+s*.17,.451,n],.035,wood);
   h.rod([m+s*v*.17+u*.249,.46,n-s*u*.17+v*.249],[m+s*v*.17+u*.327,1.04,n-s*u*.17+v*.327],.026,wood);
  }
  h.box(m+u*.326,.994,n+v*.326,.427,.164,.077,wood,'wood',a);
 }
}
function wall(h,x,z,w,d,height=3.91){
 h.box(x,height*.5,z,w,height,d,ivory);
 h.solid(x,z,w,d);
 for(const y of [.31,2.927])h.box(x,y,z,w+.055,y<1?.62:.08,d+.055,wood,'wood');
}
function desk(h,x,z){
 chest(h,x,z,2.18,1.28,.776);
 h.box(x,1.008,z-.23,.74,.407,.372,ink);
 h.box(x,.923,z+.139,.74,.227,.435,ink);
 h.box(x,1.341,z-.31,.593,.438,.027,cream);
 h.rod([x-.417,1.212,z-.178],[x+.417,1.212,z-.178],.073,ink);
 for(let j=0;j<3;j++)for(let i=-4;i<=4;i++)h.cyl(x+i*.067,1.061,z+.032+j*.103,.025,.04,cream,'paint',8);
 for(let j=0;j<4;j++)h.box(x+.687,.832+j*.021,z,.437,.021,.671,ivory,'paint',j*.084);
 h.box(x-.77,.831,z,.308,.033,.296,brass);
 h.cyl(x-.77,1.14,z,.026,.629,brass);h.cyl(x-.77,1.45,z,.24,.192,jade,'metal',12,.118);
}
export function exposition(h){
 const draw=cartoons(h);
 // Newspaper identifies four functions, by side of the building.
 for(const s of both)for(const z of [-11.5,9.8])wall(h,s*15,z,.236,16.6);
 h.box(0,.009,-1.531,3.915,.017,37.074,red,'velvet');
 for(const s of both)for(const x of [1.72,1.835])h.box(s*x,.023,-1.531,.023,.009,37,gold);
 for(let j=0;j<6;j++)h.box(0,3.887,j*5.918-13.578,29.84,.121,.249,wood,'wood');
 for(const x of [-14,14])wall(h,x,19,22,.25);
 for(const x of [-20,-10,0,10,20])for(const z of [23,28.4])desk(h,x,z);
 for(const x of [-24,-18.5])for(let i=0;i<7;i++)shipment(h,x,-17+i*5);
 for(const x of [18.7,24.3])for(const z of [-16,-10,-4,2,8,14])teaTable(h,x,z);
 plate(h,0,2.98,19,5.47,'間 字 寫 總',jade,pi);
 plate(h,15,2.8,-.66,3.971,'室 茶',red,-pi/2);
 plate(h,-15,2.8,-.66,3.96,'倉 貨',jade,pi/2);
 for(const s of both)h.box(s*4.482,1.92,-15.40,.28,3.84,.38,wood,'wood');
 for(const s of both)for(const y of [.461,2.919,3.783])h.box(s*4.482,y,-15.4,.489,.136,.498,brass,'metal');
 plate(h,0,3.416,-15.4,10.3,'會 覽 展 畫 漫 國 全 屆 一 第',red);
 desk(h,-3.03,-15.7);h.cyl(-3.711,1.113,-16.017,.024,.551,brass);h.actor(4,-3.05,-14.711,pi,'clerk');
 for(let i=0;i<6;i++)h.box(-2.349,.864+i*.016,-16.12,.384,.015,.195,cream,'paint',i*.136);
 h.sign(-3.712,1.396,-16.023,1.026,.306,'角 壹 券 門',red,cream,pi);
 stop(h,'cartoonTicket',-3,-17.616,'门券','领取一角门券','民国二十五年十一月四日　·　大新公司四楼',{
  look:[-3,1.17,-15.71],use:({book,receipt})=>{
   book.showTicket=true;receipt('第 一 屆　全 國 漫 畫 展 覽 會','門 券　·　每張壹角','憑券入場　　十一月四日至八日');
  }
 });
 for(let row=0;row<5;row++)for(const s of both){
  const z=row*5.93-10.564,x=s*7.48;
  h.solid(x,z,9.415,.78);
  for(let j=-3;j<=3;j++){
   const u=x+j*1.327;
   h.box(u,1.674,z,1.3,1.781,.161,0x847e76);
   for(const side of both){
    const n=(row*7+j+3+(s<0?0:6)+(side<0?5:0))%20;
    draw?.(u,1.757,z+side*.088,n,side);
    h.box(u,1.009,z+side*.091,.322,.103,.018,cream);
    if(!j)h.sign(u,1.013,z+side*.102,.298,.086,'No. '+(row*14+(s<0?4:11)+(side<0?70:0)),ink,null,side>0?0:pi);
   }
   if(j%2)for(const k of both)h.rod([u,.026,z+.321*k],[u,.814,z],.046,wood);
  }
  for(const y of [.801,2.56])h.box(x,y,z,9.41,.075,.212,wood,'wood');
 }
 for(let j=0;j<10;j++){
  h.actor(j+3,j%2?-5.735:9.84,-8.89+Math.floor(j/2)*5.93,pi+.33*j);
  if(j%2===0)h.actor(3+j,-2.542,12.68-j*3.33,-pi*.43);
 }
 h.actor(1,3.794,-13.97,2.38);h.actor(5,2.949,-13.941,.88);
 sample(h,'cartoons',-7.48,-12.61,'漫画展','近看展板','初展陈列方式　·　画稿为游戏原创',[-7.42,1.624,-13.49],[-7.48,1.62,-10.56],41);
 sample(h,'office',0,24.731,'写字间','看打字机','总写字间　·　打字机、文稿与台灯',[.456,1.636,24.45],[0,1.035,22.85]);
 sample(h,'tea',18.71,-1.927,'茶室','看茶席','东茶室　·　青花茶具',[19.08,1.56,-2.572],[18.7,1,-4.037]);
}

function stage(h,f){
 const b=h.box,movie=f===7,seat=f===8;
 const z=-9.75,high=seat?.33:.54;
 b(0,high/2,z,17,high,6.5,wood,'wood');h.solid(0,z,17,6.5);
 b(0,high,z,16.8,.039,6.4,red,'velvet');
 b(0,2.158,z-2.95,17,4.32,.16,movie?ink:jade);
 for(let i=-11;i<=11;i++)h.ball(i*.661,high+.064,-6.54,.073,.073,.079,glow,'glow',8);
 for(const k of both){
  for(let i=0;i<9;i++)h.cyl(k*(4.326+i*.431),2.21,-8.66,.288,3.56,i%2?red:0x682421,'velvet',9);
  for(let j=0;j<9;j++)h.ball(k*8.11,.77+j*.37,-7.181,.091,.097,.09,gold,'glow');
  b(k*8.09,2.17,-7.41,.61,4.24,.37,wood,'wood');
 }
 if(!movie){
  plate(h,0,3.605,-7.529,5.37,f===5?'廳 舞 新 大':seat?'座 茶 藝 曲':'臺 戲 樂 遊',red);
  for(let i=-6;i<=6;i++)b(i*.49,1.873,-12.517,.061,2.61,.048,brass);
 }
 if(f===5){
  h.actor(15,.16,-7.6,0,'sax',.56);h.actor(10,3,-9.15,0,'drums',.56);
  h.actor(0,-3,-8.92,-pi/2,'piano',.56);
  b(-3.74,1.11,-8.86,.8,1.12,1.96,ink,'wood');
  for(let i=-11;i<=11;i++)b(-3.32,1.31,-8.89+i*.073,.24,.034,.067,i%3?cream:ink);
  h.rod([3,.993,-8.701],[3,.993,-8.132],.44,brass,'metal',20);
  h.rod([3,.993,-8.139],[3,.993,-8.11],.423,ivory);
  for(const k of both){
   h.cyl(3+k*.535,1.11,-8.64,.031,1.15,brass);
   h.cyl(3+k*.535,1.693,-8.64,.235,.026,gold,'metal',14,.101);
  }
  b(0,.01,0,14,.019,12,0xd69455,'wood');
  for(const r of [2.61,2.71,5.44])for(let i=0;i<36;i++){
   const a=i*pi/18;
   b(r*Math.sin(a),.025,r*Math.cos(a),.177*r,.012,.047,brass,'metal',a);
  }
  for(let i=0;i<8;i++)b(0,.025,0,.1,.012,3.9,wood,'wood',i*pi/8);
  stop(h,'dance',0,4.7,'共舞','步入舞池','大新舞厅　·　乐队伴奏',{look:[0,1.43,-8.41]});
  stop(h,'tune',-.1,-5.4,'乐队','换一支舞曲','萨克斯、钢琴与鼓',{look:[0,1.53,-8.21]});
 }else if(movie){
  h.screen(0,2.172,-8.602,4.085,2.981);
  b(0,2.167,-8.703,4.423,3.222,.163,ink);
  h.seat=[[0,1.68,-4.71],[0,2.172,-8.602]];
  stop(h,'film',0,-4.53,'看电影','入座观影','游戏原创短片《申城一日》',{look:[0,2.17,-8.51]});
  chest(h,0,9.31,2.283,1.466,1.03);
  b(0,1.36,9.31,.522,.611,.842,ink);
  h.rod([0,1.364,9.03],[0,1.364,8.61],.143,brass,'metal',16,.193);
  for(const s of both){
   const z=9.31+s*.361;
   h.rod([-.136,1.927,z],[.136,1.927,z],.339,ink,'paint',20);
   for(let j=0;j<6;j++)h.rod([.139,1.927,z],[.139,1.927+.262*Math.sin(j*pi/3),z+.262*Math.cos(j*pi/3)],.021,brass);
  }
  sample(h,'reels',1.907,8.696,'放映机','看放映机','放映室　·　上下片盘与镜头',[1.81,1.684,8.143],[0,1.635,9.3]);
 }else if(seat){
  silkAndBamboo(h,.343,-8.349);
  sample(h,'strings',0,-4.357,'丝竹','坐下听曲','二胡与扬琴　·　游戏原创小曲',[.51,1.661,-4.964],[0,1.289,-8.164],39);
 }else{
  h.actor(10,0,-7.624,0,'juggler',.56);
  for(let j=0;j<3;j++)moving(h,0,0,0,g=>g.ball(0,0,0,.083,.083,.083,[glow,0xa8e0d9,0xf29c55][j],'glow'),
   (o,t,dt,state)=>{const [x,y,z]=cascade(t,j);o.visible=state.enabled;o.position.set(x,y+.56,z-7.624);});
  sample(h,'juggle',0,-3.216,'杂技','看抛球','游艺台　·　三球连抛',[.88,1.707,-3.947],[0,1.983,-7.43],42);
 }
 h.score=({5:'cathay',6:'greatworld',7:'grand',8:'wanzai'})[f];
}
export function entertainment(h,f){
 stage(h,f);
 for(const s of both){
  for(const z of [-18,-2,16.5])wall(h,s*12,z,.26,10);
  for(const z of [-17,-9,-1,8,16,24]){
   if(s===1||z!==8)teaTable(h,s*18,z,true);
   if(z!==8&&z<24)teaTable(h,s*24,z);
  }
  for(const z of [-19,13.7,22,28])teaTable(h,s*6,z,f===5);
  for(let i=0;i<4;i++)pot(h,s*11,0,12-i*7,.521);
 }
 if(f===6||f===7){
  for(let j=0;j<8;j++)for(const s of both){
   const z=-3.76+j*1.432;
   h.solid(s*4.39,z,5.466,.733);
   for(let i=0;i<6;i++){
    const x=s*(2.246+i*.865);
    h.box(x,.59,z+.297,.735,.914,.157,red,'velvet');
    h.box(x,.432,z,.735,.163,.684,red,'velvet');
    h.box(x,.186,z,.462,.371,.328,wood,'wood');
    if((j*3+i*5+s)%6===1)h.actor((i+j*3)%16,x,z,pi,'audience');
   }
  }
 }else{
  for(const s of both)for(const z of [-3.21,1.28,6.28])teaTable(h,s*8.66,z);
 }
 if(f===5||f===8)sample(h,'dine',18,1.486,f===5?'宴席':'茶桌','看桌上陈设','桌面陈设按当年风格推绘',[19.347,1.93,.664],[18,.861,-1],52);
 if(f===6){
  desk(h,-16.33,5.314);h.actor(3,-16.19,4.06,0,'clerk');
  stop(h,'amuseTicket',-16.33,6.996,'游艺券','领取游艺券','游乐场　·　开幕时票价二角',{look:[-16.33,1.23,5.314],
   use:({receipt})=>receipt('大 新 遊 樂 場','入 場 券　貳 角','民國二十五年　　游藝部')});
 }
}
function pavilion(h,x,z,r,n){
 const c=h.cyl;
 for(let j=0;j<n;j++){
  const a=2*pi*j/n,X=x+Math.sin(a)*r,Z=z+Math.cos(a)*r;
  c(X,1.54,Z,.118,3.08,red,'wood');
  c(X,.213,Z,.211,.426,ivory);
  h.solid(X,Z,.34,.34);
  h.ball(X,2.488,Z,.226,.302,.226,0xf7bb6e,h.night?'glow':'paint');
  c(X,2.86,Z,.037,.39,brass);
  c(X,2.168,Z,.104,.093,brass);
 }
 c(x,3.07,z,r*1.236,.24,red,'wood',n);
 c(x,3.31,z,r*1.25,.47,jade,'paint',n,r*.838);
 c(x,3.754,z,r*.875,.492,0x22493f,'paint',n,.116);
 h.ball(x,4.128,z,.128,.203,.128,gold,'metal');
 teaTable(h,x,z);
}
export function roofGarden(h){
 h.box(0,1.746,-26.8,27.6,3.509,10.817,ivory);h.solid(0,-26.8,27.6,10.817);
 for(let j=-3;j<=3;j++){
  h.box(j*3.62,1.832,-21.306,2.881,1.94,.23,jade);
  for(let k=-3;k<=3;k++)h.box(j*3.62+k*.37,1.832,-21.174,.06,1.94,.091,brass);
 }
 h.hint=()=> '向西南望跑马厅，向东望南京路';
 pavilion(h,-13,17,3.66,6);pavilion(h,18,20,4.589,8);
 if(h.night){
  for(const x of [-7,7])h.lamp(x,2.599,10.8,0xffbe70,21,9);
  h.lamp(-13,2.96,17,0xffbc69,16,7);
 }
 for(const s of both){
  h.cyl(s*7.61,1.78,-12.34,4.2,3.56,0xc9b894,'marble',32);
  h.cyl(s*7.61,3.56,-12.34,4.37,.184,ivory,'marble',32);
  h.solid(s*7.61,-12.34,8.4,8.4);
  for(let j=0;j<7;j++){
   const z=j*5.474-18;
   if(s<0&&Math.abs(z-6)<4)continue;
   pot(h,s*20,0,z,.746);
  }
 }
 for(let i=-4;i<=4;i++){
  const x=i*2.61;
  for(const z of [8.61,13.17]){
   h.box(x,1.652,z,.14,3.31,.14,wood,'wood');h.solid(x,z,.231,.231);
   pot(h,x,0,z,.47);h.solid(x,z,.933,.921);
   for(let j=0;j<7;j++){
    h.ball(x+j*.147-.558,3.337,z,.461,.254,.383,j%2?0x3d6938:0x618047);
    h.ball(x+j*.161-.558,3.161,z-.251,.119,.144,.118,colors[j%5]);
   }
  }
  h.box(x,3.253,10.867,.177,.24,6.41,red,'wood');
 }
 for(let i=-6;i<=6;i++)h.box(0,3.32,10.873+i*.46,22.314,.076,.093,wood,'wood');
 plate(h,0,2.967,8.509,3.837,'棚 花 萬',jade,pi);
 for(let i=0;i<5;i++)h.actor(3*i,-15+i*6,26.665+i*.13,i*.14);
 for(let j=-4;j<=4;j++){
  const u=2.61*j;
  for(const z of [8.61,13.17])for(const s of both)
   h.rod([u,2.538,z],[u+.62*s,3.227,z],.041,red,'wood');
  if(j<4){
   const x=u+1.305;
   h.rod([x,3.291,10.87],[x,2.869,10.87],.014,brass);
   h.ball(x,2.73,10.87,.138,.188,.138,h.night?glow:ivory,h.night?'glow':'paint');
  }
 }
 for(let j=-4;j<=4;j++){
  h.box(0,.011,10.861+j*.474,32,.019,.461,0xa67e5b,'wood');
 }
 for(let j=-9;j<=9;j++){
  const x=j*2.95;
  h.box(x,.004,-2.41,.034,.008,59,0xa4937b);
  h.box(0,.004,x,54,.008,.031,0xa4937b);
 }
 const towards=[-56,-17,63];
 sample(h,'raceView',-23.02,28.66,'跑马厅','俯看跑马厅','西南转角　·　静安寺路、跑马厅和大新楼下的电车',[-23.714,1.829,29.125],towards,56);
 sample(h,'streetView',12.011,32.09,'南京路','俯看南京路','向东远望　·　南京路',[12,2.31,33.664],[53,-19,51],53);
 sample(h,'flowers',-14.7,10.735,'万花棚','看花棚','屋顶花园　·　万花棚',[-14.7,1.673,10.735],[1.14,1.842,11.094],52);
}
