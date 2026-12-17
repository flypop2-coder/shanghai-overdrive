// The former school and temple in 1936 were public education venues.
// 1932 conversions documented by the Shanghai Municipal Archives:
// https://www.ccphistory.org.cn/shds/ssjc/content/9b7b0787-0fa6-47d6-9dfe-06119496096c.html
// The exhibition pieces and individual titles are interpretive displays.
import * as T from 'three';
import {illustration} from './hall.js';
import {clock,desk,stop,counterLamp,brass,sides,walnut,ivory,pot,turned,teapot} from './fittings.js';
import {shell,close} from './east-rooms.js';
import {gridWindow,plaque,column} from './market.js';
const pi=Math.PI,tau=2*pi,paper=0xf1dda9,red=0x842d21,brown=0x5b3922,green=0x19483f,slate=0x324753,
 ink=0x261f19,teal=0x47706a,ash=0xb59670,patina=0x657557,pearl=0xf6ecd4;
function showcase(h,x,z,w,d,H,caption){
 const b=h.box,Y=.872;
 desk(h,x,z,w,d,Y);
 b(x,.435,z,w-.128,.714,d-.121,brown,'wood');
 b(x,Y+.032,z,w-.131,.061,d-.129,green,'velvet');
 b(x,Y+H,z,w-.08,.025,d-.084,0xdce6df,'glass');
 for(const s of sides){
  b(x,Y+H,z+s*(d/2-.028),w+.032,.071,.089,walnut,'wood');
  b(x+s*(w/2-.021),Y+H,z,.082,.071,d-.052,walnut,'wood');
 }
 for(const s of sides){
  for(const t of sides)b(x+s*(w/2-.058),Y+H/2,z+t*(d/2-.063),.058,H,.061,brass,'metal');
  b(x,Y+H/2,z+s*(d/2-.024),w-.132,H-.089,.029,0xd1e0d4,'glass');
  b(x+s*(w/2-.026),Y+H/2,z,.024,H-.089,d-.125,0xd1dfd7,'glass');
 }
 b(x,.653,z+d/2,.994,.323,.094,brass,'metal');
 h.sign(x,.66,z+d/2+.053,.959,.28,caption,ink,paper);
}
function textBlock(h,x,y,z,w,d,color=ink){
 const b=h.box;
 b(x,y+.021,z,w,.036,d,paper);
 for(let j=-5;j<=5;j++){
  for(let i=0;i<6;i++){
   const len=.051+.071*Math.abs(Math.sin(i+j*4));
   b(x+w*.078*j,y+.041,z+d*(i-2.49)*.141,w*(i===0?.028:.012),.003,d*len,color);
  }
 }
 b(x+w*.299,y+.042,z+d*.37,w*.109,.003,.062,red);
}
function chair(h,x,z,w=1){
 for(const s of sides)for(const t of sides)h.box(x+.374*s*w,.243,z+.193*t,.074,.502,.089,brown,'wood');
 h.box(x,.471,z,w,.083,.538,walnut,'wood');
 h.solid(x,z,w,.53);
}
function libraryWindow(h,D,W,night){
 for(const side of sides){
  const x=side*(W-.376);
  for(let j=-1;j<=1;j++){
   const z=D*.604*j;
   h.box(x,2.838,z,.152,2.823,1.926,walnut);
   for(let k=-1;k<=1;k++)for(let i=0;i<4;i++)h.box(x-side*.089,1.883+.632*i,z+.598*k,.061,.558,.555,night?slate:i<2?0xaebaa6:0xcbd5cc,night?'paint':'glow');
   for(let k=0;k<12;k++){
    const pt=i=>[x-side*.134,4.191+.91*Math.sin(pi*i/12),z+.913*Math.cos(pi*i/12)];
    h.quad(pt(k),pt(k+1),[x-side*.134,4.191,z],[x-side*.134,4.191,z],night?slate:0xd1e0dd,night?'paint':'glow');
    h.rod(pt(k),pt(k+1),.062,walnut);
    if(k%2===0)h.rod([x-side*.134,4.191,z],pt(k),.022,brown);
   }
   h.box(x,1.448,z,.348,.118,2.156,ash);
  }
 }
}
function catalogue(h,x,z){
 const b=h.box;
 b(x,1.162,z,3.489,2.334,1.135,walnut,'wood');
 for(let j=0;j<7;j++)for(let k=-2;k<=2;k++){
  const X=x+k*.655,y=.317+j*.284;
  b(X,y,z+.61,.62,.256,.148,brown,'wood');
  b(X,y+.033,z+.694,.289,.126,.039,brass,'metal');
  b(X,y+.038,z+.717,.224,.082,.011,paper);
  b(X,y-.077,z+.734,.132,.029,.063,brass,'metal');
 }
 h.solid(x,z,3.493,1.48);
}
function stacks(h,x,z,w){
 const b=h.box;
 b(x,1.794,z,w,3.564,.356,walnut,'wood');
 for(let i=0;i<6;i++){
  const y=.242+i*.528;
  b(x,y,z+.224,w,.071,.592,brown,'wood');
  const n=Math.floor(w/.106);
  for(let j=0;j<n;j++){
   const r=.345+.066*Math.sin(i*13+j*1.75),X=x-w/2+.112+j*(w-.127)/n;
   const c=[slate,ink,brown,green,red,teal,ash][(3*i+Math.floor(j*.57))%7];
   b(X,y+r/2+.059,z+.328,.088,r,.308,c,'velvet');
   b(X,y+.172,z+.49,.061,.098,.022,paper);
  }
 }
 h.solid(x,z+.142,w,.813);
}
// Typeset original text vertically, right to left, directly on the reading
// surface. These are game exhibits, not facsimiles of a particular edition.
const editions=[
 ['本埠小訊','文廟公園','入門北行過橋即時事閱覽室','院中松影疎密有致供人休息','圖書館藏書分門別類備閱','市立動物園','本園在文廟路南花木扶疎','水榭映池曲徑通各處棚舍','遊客入內毋以食物投飼'],
 ['兒童讀物','小池一日','清晨池邊水鳥展翅而鳴','柳絲低垂拂過水面','小魚來往草間忽隱忽現','放學以後','走過石橋同到書室看圖','記下所見再與同學細說'],
 ['博物札記','鳥羽','羽軸兩面有羽枝相互鉤連','排列整齊可張可合','水鳥浮於池上時常理羽','鱗翅','鱗片小而輕在光下色澤各異','觀察宜辨形狀顏色與紋理','依次繪圖記在冊中']
];
function leaf(h,x,y,z,w,d,kind,row=0){
 if(typeof document==='undefined')return;
 const m=illustration(524,688,c=>{
  c.fillStyle='#ead5ab';c.fillRect(0,0,524,688);
  c.strokeStyle='#71523a';c.lineWidth=2;
  c.strokeRect(42,35,440,607);c.strokeRect(35,28,454,621);
  c.fillStyle='#382820';c.textAlign='center';
  const words=editions[kind],lines=row?words.slice(5):words.slice(0,5);
  for(const [i,line]of lines.entries()){
   c.font=(i===0?'bold 46':'34')+'px "Songti SC",serif';
   const u=426-i*83.5;
   c.fillStyle=i===0?'#8b2b21':'#382820';
   for(let j=0;j<line.length;j++)c.fillText(line[j],u,101+j*(i===0?53:39));
   if(i<lines.length-1){c.beginPath();c.moveTo(u-41,35);c.lineTo(u-41,642);c.stroke();}
  }
  c.strokeStyle='#9a3123';c.lineWidth=5;c.strokeRect(59,548,63,63);
  c.font='24px "Songti SC",serif';c.fillStyle='#9a3123';
  c.fillText('擬製',91,586);
 });
 const o=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:m,toneMapped:false}));
 o.rotation.x=-pi/2;o.position.set(x,y,z);h.root.add(o);
}
function pressSheet(h,x,y,z,second){
 h.box(x,y,z,1.525,.037,1.115,walnut);
 for(const k of sides)leaf(h,x+.377*k,y+.021,z,.735,1.091,second?0:1,k>0?0:1);
 h.box(x,y+.031,z,.014,.019,1.09,second?slate:brown);
}
export function newsroom(h){
 shell(h,6.283,4.137,5.522,0xead6b1);
 h.entry=2.671;h.title='大成门 · 时事阅览室';
 const b=h.box;
 for(const s of sides){
  desk(h,s*3.571,.671,3.753,1.556,.846);
  pressSheet(h,s*3.254,.878,.591,s>0);
  counterLamp(h,s*4.907,.841,.439);
  chair(h,s*3.805,1.853,2.629);
  chair(h,s*3.805,-.551,2.629);
  for(const x of [1.287,5.683])column(h,x*s,.034,-2.57,5.253,brown);
 }
 for(let i=-2;i<=2;i++){
  const X=i*2.129;
  b(X,2.457,-3.723,2.027,3.177,.118,brown,'wood');
  b(X,2.497,-3.621,1.807,2.773,.055,paper);
  const name=['教育','文藝','上海消息','商情','科學'][i+2];
  h.sign(X,3.593,-3.571,1.573,.385,name,ink,paper);
  const pages=['文廟公園開放閱覽','館舍開放歡迎參觀','南市新訊圖書陳列','蓬萊市場提倡國貨','博物讀物歡迎借閱'];
  for(const [k,ch] of [...pages[i+2]].entries())h.sign(X+(k<4?.321:-.321),3.013-k%4*.407,-3.581,.463,.368,ch,ink,paper);
  for(const z of [1.218,3.826])b(X,z,-3.554,1.688,.023,.032,red);
 }
 plaque(h,0,4.427,-3.479,'時事閱覽室',4.512);
 clock(h,0,4.451,3.659,.516);
 h.actor(4,-4.319,-2.561,.95);
 close(h,'papers','报架',0,-1.894,'看分类报架','大成门的时事阅览室向市民开放。分类和版面为游戏拟绘。',[.241,1.879,-.592],[0,2.56,-3.67],62);
 close(h,'printing','读报',1.024,.687,'查看阅览桌上的报纸','木夹压住报纸的装订边，方便一页页翻阅。',[2.846,2.051,1.617],[3.261,.846,.619],55);
 close(h,'child','读物',-1.047,.634,'翻看儿童读物','同在大成门的还有儿童阅书室与民众娱乐室。',[-2.671,1.82,1.571],[-3.352,.944,.611],53);
 stop(h,'catalogSlip','索书条',2.712,-2.146,'取一张索书条','到尊经阁图书馆查目录。',[3.9,1.13,-3.722],{
  use:({book,receipt})=>{book.studyNote=true;receipt('文 廟 公 園　·　遊 戲 擬 件','市 立 民 眾 教 育 館','往尊經閣館舍查閱圖書目錄');}
 });
}
export function classics(h){
 shell(h,10.393,6.309,6.267,0xdfd3bb);
 h.entry=4.817;h.title='文庙图书馆 · 阅览厅';
 const b=h.box;
 libraryWindow(h,6.3,10.393,h.night);
 for(const s of sides){
  stacks(h,s*4.135,-5.583,4.027);
  for(const x of [2.869,6.85]){
   desk(h,x*s,1.862,2.849,1.38,.876,brown);
   for(const d of sides)chair(h,x*s,1.862+1.082*d,1.736);
   for(const k of sides)leaf(h,s*x+.299*k,.887,1.818,.583,.939,2,k>0?0:1);counterLamp(h,s*x+.91,.879,1.768);
  }
  for(const z of [-3.308,3.822]){
   b(8.823*s,2.846,z,.292,5.871,.341,walnut);
   b(8.823*s,5.37,z,.844,.387,1.143,ash);
   h.solid(8.823*s,z,.344,.392);
  }
 }
 catalogue(h,-7.995,-4.918);
 desk(h,7.441,-3.058,4.116,1.389,.979,brown);
 counterLamp(h,6.02,.982,-2.733);textBlock(h,7.513,.981,-3.144,.621,.679);
 teapot(h,8.911,.992,-2.983);
 b(0,2.437,-5.844,3.498,4.631,.224,walnut);
 b(0,2.334,-5.692,3.263,4.226,.133,green);
 for(let i=0;i<4;i++)h.sign(0,3.584-i*.862,-5.589,1.053,.847,'靜心閱覽'[i],paper,green);
 clock(h,0,5.372,-5.681,.538);
 h.actor(6,7.347,-4.403,.03);
 h.lamp(1.75,4.826,0,0xffedbd,29,11);
 close(h,'cards','查目录',-7.969,-3.189,'查阅目录柜','查到一册博物读物，去右边柜台递交书号。',[-7.952,1.559,-2.418],[-8,1.217,-4.293],59,{
  use:({book,inspect})=>{book.folioNumber=true;inspect();}
 });
 stop(h,'orderBook','取书',7.716,-1.393,'递交索书单','先到目录柜查找书号。',[7.492,1.144,-3.41],{
  use:({book,message,receipt})=>{
   if(!book.folioNumber){message('请先到目录柜找书号');return;}
   book.naturalHistory=true;
   receipt('圖 書 館　·　遊 戲 擬 件',book.studyNote?'閱 覽 室 轉 介':'館 內 閱 覽','博物類　·　可到中間閱覽桌就座');
  }
 });
 close(h,'read','看书',1.019,1.658,'到灯下读书','馆舍在尊经阁旧址上，1936 年并入民众教育馆。',[2.483,1.986,2.721],[3.055,.915,1.797],53,{
  use:({book,message,inspect})=>{
   if(book.naturalHistory)inspect();else message('到目录柜查书号，在柜台取书后再读');
  }
 });
 close(h,'arc','拱窗',-9.287,-.927,'仰看拱窗','上层拱窗参照 1933 年《建筑月刊》的馆舍照片。',[-6.161,2.395,-.431],[-10.1,3.113,.071],59);
}

function ding(h,x,y,z){
 const profile=[[.29,0],[.589,.072],[.911,.229],[.982,.54],[1,.835],[.981,.902],[1.042,.945],[1.04,1]];
 for(let j=0;j<3;j++){
  const v=j*tau/3;
  h.rod([x+.331*Math.sin(v),y,z+.331*Math.cos(v)],[x+.263*Math.sin(v),y+.403,z+.263*Math.cos(v)],.062,patina,'metal',12,.101);
 }
 turned(h,x,y+.269,z,.442,.566,profile,patina,'metal');
 for(const s of sides){
  const a=x+s*.372;
  for(const k of sides)h.cyl(a,y+.944,z+k*.107,.029,.238,brass,'metal',9);
  h.rod([a,y+1.061,z-.125],[a,y+1.061,z+.125],.036,patina,'metal',10);
 }
 for(const level of [.654,.739])h.cyl(x,y+level,z,.449,.022,brass,'metal',32);
 for(let j=0;j<28;j++){
  const a=tau*j/28;
  h.ball(x+.44*Math.sin(a),y+.693,z+.44*Math.cos(a),.026,.03,.026,patina,'metal',7);
 }
}
function vessel(h,x,y,z,wide){
 const c=wide?0x789782:0x435c4b;
 const profile=wide?[[.662,0],[.481,.236],[.601,.321],[.966,.556],[1,.817],[.856,.916],[.95,1]]:
  [[.622,0],[.551,.14],[.881,.252],[1,.436],[.844,.57],[.439,.71],[.348,.888],[.417,.974],[.526,1]];
 turned(h,x,y,z,.432,wide?.544:.941,profile,c,'metal');
 for(const s of sides)for(let i=0;i<13;i++){
  const pt=k=>[x+s*(.301+.224*Math.sin(pi*k/13)),y+(wide?.305:.522)+.136*Math.cos(pi*k/13),z];
  h.rod(pt(i),pt(i+1),.026,brass,'metal');
 }
 for(let j=0;j<19;j++){
  const a=tau*j/19;
  h.ball(x+.427*Math.sin(a),y+.395,z+.427*Math.cos(a),.017,.037,.017,brass,'metal',6);
 }
}
export function ritual(h){
 shell(h,13.222,8.449,9.877,0xc6ad85);
 h.entry=6.627;h.title='大成殿 · 祀孔彝器陈列所';h.pitch=.17;
 const b=h.box;
 for(const s of sides){
  for(let j=-2;j<=2;j++){
   const x=s*12.909,z=j*3.088;
   b(x,3.346,z,.207,4.173,2.849,brown,'wood');
   for(let i=-2;i<=2;i++)for(let k=-1;k<=1;k++)b(x-s*.136,3.487+.798*i,z+.902*k,.066,.65,.772,h.night?slate:i<0?0x849c8c:0xc5d4bf,h.night?'paint':'glow');
  }
  for(const x of [3.792,10.497]){
   for(const z of [-5.61,.146,5.429]){
    column(h,s*x,.027,z,7.771,red);
    h.solid(s*x,z,.795,.795);
    for(let j=0;j<4;j++){
     b(s*x,6.917+j*.22,z,2.142+j*.367,.131,.622,j%2?brass:green);
     b(s*x,6.956+j*.23,z,.721,.148,1.401+j*.491,red);
    }
   }
   for(const k of [-1,1])h.rod([s*x,7.666,k*6.101],[s*x,9.581,0],.196,brown,'wood');
   b(s*x,7.912,0,.504,.599,16.68,red,'wood');
  }
  gridWindow(h,s*8.322,3.986,-8.092,6.628,6.36,h.night,2);
  pot(h,s*10.325,0,-6.841,.591);h.solid(s*10.325,-6.841,1.253,1.253);
 }
 for(const z of [-5.67,.156,5.371]){
  b(0,7.519,z,26.227,.611,.538,green);
  for(const t of sides)b(0,7.53+t*.304,z+.051,26.228,.066,.598,brass);
  for(let j=-18;j<=18;j++)b(.673*j,7.491,z+.277,.204,.197,.044,brass);
 }
 for(let i=-2;i<=2;i++)b(0,8.781,i*2.977,26.452,.314,.429,brown,'wood');
 plaque(h,0,5.664,-7.941,'大成殿',6.142,1.771);
 for(let j=-2;j<=2;j++){
  b(j*1.325,2.634,-7.937,1.263,3.641,.113,red,'wood');
  for(const k of sides)b(j*1.325+k*.491,2.652,-7.837,.057,3.442,.063,brass);
 }
 for(const [x,z,text]of [[0,-4.659,'鼎'],[-6.966,-2.436,'壺'],[6.966,-2.436,'簋']]){
  showcase(h,x,z,3.235,1.989,1.551,text);
  if(!x)ding(h,x,.944,z);else vessel(h,x,.946,z,x>0);
  h.lamp(x,3.213,z+1.162,0xffe6b6,16,6.789);
  if(x){
   for(const k of sides)vessel(h,x+k*1.091,.946,z,x<0);
  }
 }
 h.actor(2,-9.224,2.424,.769);
 for(const s of sides){
  desk(h,s*7.811,4.441,3.839,1.396,.926);
  for(const k of sides)leaf(h,s*7.812+k*.373,.934,4.441,.727,1.067,0,k>0?0:1);
  counterLamp(h,s*6.632,.934,4.419);
 }
 const detail=(id,label,x,z,target,info)=>close(h,id,label,x,z+2.037,'观察'+label,info,[x+.642,1.973,z+1.561],[x,target,z],56,{
  use:({book,inspect})=>{book[id]=true;inspect();}
 });
 detail('bronzeDing','三足鼎',0,-4.659,1.488,'观察双耳与三足。器形参照礼器类型，实物目录仍待考证。');
 detail('bronzeHu','双耳壶',-6.966,-2.436,1.381,'中间的壶腹部较大，颈部收窄。此处按教学陈列布置。');
 detail('bronzeGui','簋',6.966,-2.436,1.223,'两边带耳，中部为盛放食物的器身。');
 stop(h,'ritualList','登记',7.835,5.876,'登记观察结果','看完三种礼器再来登记。',[7.854,1.039,4.417],{
  use:({book,receipt,message})=>{
   const remains=['bronzeDing','bronzeHu','bronzeGui'].filter(k=>!book[k]);
   if(remains.length){message('还有 '+remains.length+' 种礼器未观察');return;}
   book.bronzeDone=true;receipt('文 廟　·　遊 戲 擬 件','祀 孔 彝 器 陳 列 所','已觀察　鼎　壺　簋');
  }
 });
}
function pin(h,x,y,z,a,c,id){
 const b=h.box,U=(u,v)=>[x+u*Math.cos(a)+v*Math.sin(a),y,z-u*Math.sin(a)+v*Math.cos(a)];
 for(const s of sides){
  for(const t of sides){
   const p=[...U(s*.102,t*.066)];
   h.ball(...p,t<0?.105:.077,.015,t<0?.075:.073,c);
   h.ball(...U(s*.142,t*.075),.031,.018,.029,ink);
   h.ball(...U(s*.144,t*.077),.012,.021,.014,id%2?0xffedc3:0x6688a0);
  }
  h.rod(U(0,-.084),U(s*.042,-.14),.004,ink);
 }
 b(x,y+.022,z,.034,.029,.212,ink,'paint',a);
}
export function specimens(h){
 shell(h,10.118,5.592,5.672,0xe4d2b6);
 h.title='市立动物园 · 标本室';h.entry=3.944;
 const b=h.box;
 for(const x of [-6.117,0,6.117]){
  showcase(h,x,-2.414,4.34,2.148,1.271,x<0?'鱗翅類':x>0?'鳥卵':'羽毛');
  h.lamp(x,3.167,-1.364,0xffedbd,13,6);
  gridWindow(h,x,3.618,-5.244,4.264,2.143,h.night,2);
 }
 for(let j=-2;j<=2;j++){
  for(let k=-1;k<=1;k++){
   const x=-6.117+.678*j,z=-2.414+.599*k;
   b(x,.969,z,.597,.048,.543,paper);
   pin(h,x,1.013,z,j*.22,[0x544d6b,0x407281,0xd59846,0x924f3a,0xdbbb5e][j+2],k);
  }
 }
 for(let j=-1;j<2;j++)for(const t of sides){
  const x=6.117+j*1.138,z=-2.414+t*.463,r=.153+.034*j;
  h.cyl(x,.985,z,.38,.106,brown,'wood',18);
  h.cyl(x,1.048,z,.324,.067,ash,'paint',18);
  h.ball(x,1.131+r,z,r,r*1.25,r,t===1?0xe1d7ab:0xb3c8b4,'paint',16);
  for(let k=0;k<13;k++){
   const a=k*2.419;
   h.ball(x+.84*r*Math.sin(a),1.131+r+.635*r*Math.cos(k*.74),z+.856*r*Math.cos(a),.016,.022,.017,brown,'paint',6);
  }
 }
 for(let k=-3;k<=3;k++){
  const x=k*.517,y=1.029,z=-2.414,f=j=>[x+.094*Math.sin(j*.184),y+.029*Math.cos(.198*j),z+.654-j*.064];
  for(let j=0;j<20;j++){
   const p=f(j),r=.145*Math.sin(pi*j/20);
   h.rod(p,f(j+1),.011,ivory);
   for(const s of sides)h.rod(p,[p[0]+r*s*(s>0?1:.737),p[1],p[2]-.117],.026,k%2?slate:0x83643a,'paint',5,.012);
  }
 }
 desk(h,6.176,3.264,3.28,1.372,.89);
 textBlock(h,6.411,.902,3.283,1.13,.874);counterLamp(h,5.057,.891,3.273);
 h.actor(4,6.738,4.602,pi);
 plaque(h,0,5.041,-5.118,'標本室',3.87,.717);
 for(const [id,title,x,caption] of [['wingCase','蝶翅',-6.117,'比较不同翅形和斑纹。'],['quillCase','羽毛',0,'观察羽轴两边的羽枝。'],['eggCase','鸟卵',6.117,'同组陈列的鸟卵大小和花纹各异。']]){
  close(h,id,title,x,-.312,'观察'+title,caption+'展柜为教学示意，品种与原陈列次序尚未证实。',[x+.181,2.987,-2.037],[x,1.073,-2.448],57,{
   use:({book,inspect})=>{book[id]=true;inspect();}
  });
 }
 stop(h,'collect','观察卡',6.282,1.794,'领取观察卡','先在展柜观察三类标本。',[6.259,1.22,3.27],{
  use:({book,receipt,message})=>{
   if(!book.wingCase||!book.quillCase||!book.eggCase){message('请依次观察蝶翅、羽毛和鸟卵');return;}
   book.zooVisit=true;receipt('市 立 動 物 園　·　遊 戲 擬 件','標 本 室　·　觀 察 卡','鱗翅　羽毛　鳥卵　已記錄');
  }
 });
}
