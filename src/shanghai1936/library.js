import * as T from 'three';
import {illustration} from './hall.js';

// Shen Bao, 6 September 1936, visit on the previous day.
// https://zh.wikisource.org/zh-hans/申報/1936/09/06
// Keep the documented departments, shelf counts and borrowing sequence.
// The circulation is unfolded in section so the two storeys share a
// continuous walking mesh. Desk numbers and sample catalogue slips are props.
const pi=Math.PI,both=[-1,1],F=4.4,cream=0xe6d7b4,red=0x973e29,clay=0xb16242,teal=0x215250,
 green=0x30584a,blue=0x25415a,gold=0xba8a3e,brass=0xae7b34,oak=0x82502f,dark=0x46291e,
 bone=0xf7e6b8,ink=0x282529,light=0xffda91;
const bindings=[red,green,0x5d4231,0xb47739,0xd4ae73,blue,ink,0x863b27];
const reads=['閱覽證','目錄卡','取書證','取書','閱覽'];
const flow=['card','catalogue','slip','borrow','study'];
export function borrowStep(stage,id){
 return flow[stage]===id?stage+1:stage;
}
function guide(h){
 const locations=[
  ['card','领证',-3.15,13.43,[-3.35,1.49,11.2],'领取阅览证','门首取证处 · 一人一证'],
  ['papers','阅报',2.82,10.62,[3.44,1.32,8.77],'翻阅《申报》','甬道中央 · 中外日报六十八种'],
  ['catalogue','查目录',0,-7.55,[0,F+1.51,-10.18],'查阅目录卡','二楼中央 · 钢橱分存卡片'],
  ['slip','填单',-3.24,-10.76,[-3.19,F+1.06,-12.4],'填写取书证','填入书名与座号，交给库前管理员'],
  ['borrow','取书',2.6,-12.41,[2.65,F+1.62,-14.45],'交单取书','书库前柜台 · 馆内阅览'],
  ['study','读书',-7.32,-9.04,[-10,F+1.1,-9.67],'按号入座阅览','左翼阅览室 · 四部备要与万有文库'],
  ['journals','杂志',7.57,-9.09,[11,F+1.41,-9.89],'翻看杂志','右翼阅览室 · 中外杂志五百八十六种']
 ];
 const receipts=[
  ['上 海 市 圖 書 館','閱覽證　甲〇二六','可往大厅阅报，或上楼查阅目录。'],
  ['二 樓　·　目 錄 室','《史記》　司馬遷 撰','四部備要本　·　到左边写字台填单。'],
  ['取 書 證　·　史 部','史記　卷一','座号二十六　·　请交书库前柜台。'],
  ['書 庫　·　取 書 處','史記　卷一','请到左翼阅览室，按证上座号入座。'],
  ['圖 書 閱 覽 室　·　廿六','五帝本紀','黃帝者，少典之子，姓公孫，名曰軒轅。']
 ];
 h.hint=book=>['到门口领取阅览证','大厅看报，或上二楼查目录','在左侧写字台填写取书证','将取书证交给书库管理员','带书至左翼阅览室','书已阅毕，可到右翼看杂志'][book.library||0];
 for(const [id,short,x,z,look,label,detail] of locations){
  const index=flow.indexOf(id);
  h.actions.push({id,short,x,z,look,label,detail,radius:1.14,
   ...(id==='study'?{camera:[[-9.03,F+1.66,-9.036],[-9.03,F+.891,-9.49],34],note:'《史記》卷一 · 五帝本紀　排版推绘'}:
       id==='papers'?{camera:[[3.59,1.52,9.61],[3.59,1.52,8.94],43],note:'申报 · 1936 年 9 月 6 日　据报道改写'}:{}),
   caption:book=>id==='papers'&&book.sawPress?'细看《申报》':index>=0&&index<(book.library||0)?['出示阅览证','复查目录','查看取书证','查看取书记录','重读卷首'][index]:label,
   use:({book,receipt,message,walkTo,inspect})=>{
    const stage=book.library||0;
    if((!stage&&id!=='card')||index>stage){
     message('请先办理'+reads[stage]);walkTo(flow[stage]);return;
    }
    if(id==='study'&&stage===5&&inspect)return inspect();
    if(id==='papers'&&book.sawPress&&inspect)return inspect();
    if(id==='papers')book.sawPress=true;
    if(id==='papers')return receipt('申 報　·　民 國 廿 五 年 九 月 六 日','市圖書館開放','九月一日试行开放。日报分列八架，楼上可按目录索书。');
    if(id==='journals')return receipt('雜 誌 閱 覽 室','中外雜誌　五百八十六種','十七座木架分陈。近旁为伍连德博士存书室。');
    book.library=borrowStep(stage,id);
    receipt(...receipts[index]);
   }});
 }
}
function sign(h,x,y,z,w,t,rot=0){
 h.box(x,y,z,w+.12,.59,.096,gold,'wood',rot);
 h.sign(x+Math.sin(rot)*.06,y,z+Math.cos(rot)*.06,w,.49,[...t].reverse().join(' '),bone,teal,rot);
}
function frame(h){
 h.width=15.82;h.depth=17.85;h.entry=16.39;
 h.elevation=(_,z)=>Math.min(F,Math.max(0,(3-z)*F/7.2));
 const sky=h.night?0x3d5157:0xffedc7;
 for(const upper of [false,true]){
  const base=upper?F:0,edge=upper?-4.2:3,end=upper?-18:18,mid=(edge+end)/2,len=Math.abs(edge-end);
  h.box(0,base-.114,mid,32,.228,len,upper?0x926044:clay,upper?'wood':'marble');
  for(let i=-31;i<=31;i++)h.box(i/2,base+.002,mid,.018,.004,len,upper?0x6b432d:0x83503a);
  if(!upper)for(let i=6;i<36;i++)h.box(0,.002,i/2,32,.004,.017,0x82492e);
  for(const x of [-14.68,-2.1,2.1,14.68]){
   h.box(x,base+.004,mid,.19,.006,len,teal);
   h.box(x+.14,base+.006,mid,.041,.008,len,gold);
  }
  h.box(0,base+2.39,end,32,4.99,.29,cream);
  h.box(0,base+4.98,mid,32,.34,len,upper?0x315151:0x2c4543);
  for(const s of both){
   h.box(s*16,base+2.41,mid,.26,4.99,len,cream);
   h.box(s*8.99,base+2.42,edge,14.15,4.98,.16,cream);
   for(const x of [s*15.8,s*2.1]){
    h.box(x,base+4.31,mid,.3,.46,len,red);
    h.box(x,base+4.55,mid,.4,.088,len,gold);
   }
   for(let j=0;j<5;j++){
    const z=mid+(j-2)*2.67;
    h.box(s*15.85,base+2.57,z,.11,2.79,2.05,sky,'glow');
    for(let k=-2;k<=2;k++)h.box(s*15.72,base+2.57,z+k*.5,.15,2.94,.073,dark);
    for(let k=-2;k<=2;k++)h.box(s*15.72,base+2.57+k*.692,z,.14,.071,2.09,dark);
   }
  }
  for(let j=0;j<3;j++){
   const z=mid+(j-1)*4.42;
   h.box(0,base+4.35,z,31.84,.53,.46,blue);
   h.box(0,base+4.1,z,31.85,.094,.54,gold);
   for(const s of both){
    const x=s*5.26;
    h.solid(x,z,.57,.57);
    h.cyl(x,base+2.13,z,.24,4.29,red);
    h.cyl(x,base+.2,z,.39,.39,0xa89b7f,'marble');
    for(let i=0;i<4;i++)h.box(x,base+3.79+i*.12,z,.72+i*.23,.125,.69+i*.22,[gold,teal,red,gold][i]);
   }
  }
  for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++){
   const x=i*4.44,z=mid+j*4.42;
   h.box(x,base+4.78,z,3.82,.085,3.75,brass);
   h.box(x,base+4.73,z,3.74,.08,3.67,teal);
   for(let k=0;k<2;k++)h.box(x,base+4.67,z,2.25,.085,2.25,k?0x43736b:blue,'paint',k*pi/4);
   h.cyl(x,base+4.58,z,.82,.09,brass);
   if(i%2||j===0)continue;
   h.cyl(x,base+4.04,z,.031,1.22,dark);
   h.ball(x,base+3.46,z,.39,.32,.39,light,'glow');
   for(const y of [3.18,3.75])h.cyl(x,base+y,z,.215,.075,brass);
  }
 }
 // Stair hall with two banisters, brass nosings and a clerestory.
 h.box(0,8.63,-.6,4.41,.24,7.32,teal);
 h.box(0,6.7,3,4.25,3.81,.21,cream);
 for(const s of both){
  h.solid(s*9,-.6,14.12,7.24);
  h.box(s*2.04,4.23,-.6,.23,8.64,7.26,cream);
  h.rod([s*1.74,.94,3],[s*1.74,5.34,-4.2],.068,oak);
  for(let i=0;i<=11;i++)h.cyl(s*1.74,.49+.4*i,3-7.2*i/11,.038,.97,brass);
  for(let j=0;j<5;j++)h.box(s*1.9,6.74,-3.51+j*1.46,.08,2.22,1.15,sky,'glow');
 }
 for(let i=0;i<22;i++){
  const y=(i+1)*.2,z=3-(i+.5)*7.2/22;
  h.box(0,y-.11,z,3.96,.22,.331,0xbba884,'marble');
  h.box(0,y-.016,z+.16,3.85,.032,.036,brass);
 }
 sign(h,0,3.83,3.23,3.72,'二樓目錄室');
 for(const s of both){
  h.box(s*9.2,1.67,3.22,3.12,3.36,.28,oak,'wood');
  h.box(s*9.2,1.96,3.38,2.78,2,.086,0xcbbd98);
  for(let j=-3;j<=3;j++)h.box(s*9.2+j*.42,1.96,3.44,.054,2,.054,oak);
  sign(h,s*9.2,3.72,3.24,3.1,s<0?'各部辦公室':'兒童圖書室');
  sign(h,s*9.34,F+3.8,-17.78,4.36,s<0?'圖書閱覽室':'雜誌閱覽室');
 }
 sign(h,0,F+3.68,-17.78,4.65,'書庫取書處');
 sign(h,11.8,F+3.24,-4.42,4.78,'伍連德博士存書室',pi);
}

function counter(h,x,z,w,base=0){
 h.solid(x,z,w,.97);
 h.box(x,base+.47,z,w,.96,.84,oak,'wood');
 h.box(x,base+.98,z,w+.15,.125,1,dark,'wood');
 h.box(x,base+.89,z+.43,w,.057,.055,brass);
 const n=Math.ceil(w/1.18);
 for(let k=0;k<n;k++){
  const X=x+(k+.5)*w/n-w/2;
  h.box(X,base+.45,z+.418,w/n-.15,.65,.061,dark);
  h.box(X,base+.45,z+.456,w/n-.24,.55,.032,oak,'wood');
 }
}
function lamp(h,x,y,z){
 h.cyl(x,y+.027,z,.146,.06,brass,'metal');
 h.cyl(x,y+.26,z,.022,.47,brass,'metal');
 h.ball(x,y+.48,z,.27,.13,.133,0x166044);
 h.ball(x,y+.435,z,.212,.092,.109,light,'glow');
}
function papers(h,x,y,z,n){
 h.box(x,y+.015,z,.54,.034,.36,bone);
 for(const side of both){
  h.box(x+side*.122,y+.035,z-.125,.182,.004,.041,ink);
  for(let j=0;j<7;j++)h.box(x+side*.126,y+.035,z-.069+.031*j,.202-(j+n)%3*.024,.005,.008,0x987758);
 }
}
function press(h){
 counter(h,-3.32,11.72,2.99);
 lamp(h,-4.42,1.05,11.67);papers(h,-3.21,1.05,11.84,4);
 h.actor(3,-3.44,10.66,0,'clerk');
 sign(h,-3.25,2.53,11.87,2.49,'取證處');
 for(const x of [-4.28,-2.22])h.cyl(x,3.46,11.87,.018,1.78,brass);
 const titles=['申 報','新 聞 報','時 報','大 公 報'];
 for(let i=0;i<8;i++){
  const s=i%2?1:-1,x=s*(i<4?3.59:7.99),z=i%4>=2?5.59:8.65;
  h.solid(x,z,2.11,.54);
  h.box(x,.98,z,2.06,1.75,.29,dark,'wood');
  for(const a of both)h.box(x+a,1,z,.084,2,.41,oak);
  for(let row=0;row<3;row++){
   h.box(x,.38+row*.47,z+.12,2.09,.087,.31,oak);
   for(let j=0;j<3;j++){
    if(i>=4&&row===0&&j===1)continue;
    const X=x+.627*(j-1),y=.62+.47*row;
    h.box(X,y,z+.167,.564,.392,.049,(row+j+i)%2?bone:0xe5dabb);
    if(i===1&&j===1&&row===2)continue;
    if(row===2)h.sign(X,y+.107,z+.2,.391,.149,titles[(i+j)%4],ink,null);
    for(let k=0;k<6;k++)h.box(X+(k-2.5)*.081,y-.056,z+.206,.054,.172,.01,0x92836b);
   }
  }
  h.box(x,1.89,z,2.19,.088,.53,oak);
 }
 h.actor(4,-7.71,9.63,pi);h.actor(1,7.86,6.46,pi);
 for(const s of both){
  h.box(s*3.33,2.56,8.67,.034,1.3,.034,brass);
  sign(h,s*3.33,2.86,8.71,2.16,'閱報處');
 }
}
function stacks(h){
 // Fifteen wooden cases in the reading room and seventeen on the right.
 for(const s of both){
  const n=s<0?15:17;
  for(let j=0;j<n;j++){
   const flank=j<9;
   const x=s*(flank?14.73:6+j%9*1.16),z=flank?-5.27-1.378*j:-17.31;
   const angle=flank?-s*pi/2:0;
   h.solid(x,z,flank?.51:1.11,flank?1.29:.51);
   function part(u,y,v,w,height,d,c){
    h.box(x+Math.cos(angle)*u+Math.sin(angle)*v,F+y,z-Math.sin(angle)*u+Math.cos(angle)*v,w,height,d,c,'paint',angle);
   }
   part(0,1.17,0,1.12,2.34,.37,dark);
   for(let row=0;row<5;row++){
    const y=.131+row*.431;
    part(0,y,.21,1.18,.065,.34,oak);
    for(let k=0;k<9;k++){
     const height=.276+.019*((row*7+k*3+j)%6);
     part((k-4)*.112,y+.031+height*.5,.247,.102,height,.2,bindings[(k*j+row*2+j+k)%8]);
    }
   }
   part(0,2.35,.08,1.19,.16,.57,oak);
  }
  for(let j=0;j<3;j++){
   const x=10.16*s,z=-6.67-j*3.06;
   h.solid(x,z,3.94,1.29);
   h.box(x,F+.787,z,3.94,.111,1.29,oak,'wood');
   lamp(h,x,F+.843,z);
   for(const a of both){
    for(const b of both)h.box(x+a*1.77,F+.399,z+b*.51,.118,.79,.119,dark);
    if(!(s===-1&&a===1&&j===1))papers(h,x+a*1.13,F+.85,z+.234,j);
    const X=x+a*1.08,Z=z+1.075;
    h.solid(X,Z,.56,.56);
    h.box(X,F+.44,Z,.54,.093,.5,oak);
    h.box(X,F+.72,Z+.24,.54,.49,.064,oak,'wood');
    for(const b of both)for(const k of both)h.box(X+.2*b,F+.22,Z+.19*k,.066,.44,.066,dark);
    if((a===s&&j===1)||(a===-s&&j===2))h.actor(5+j+s,X,Z,pi,'audience',F);
   }
  }
 }
 // Steel index cabinet, pull handles and enamel labels.
 h.solid(0,-10.62,3.38,1.22);
 h.box(0,F+1,-10.62,3.31,2,1.18,0x353e3d,'metal');
 for(let i=-4;i<=4;i++)for(let j=0;j<7;j++){
  const x=i*.357,y=F+.29+j*.239;
  h.box(x,y,-9.99,.33,.218,.135,0x60706a,'metal');
  h.box(x,y+.035,-9.917,.19,.068,.012,cream);
  h.box(x,y-.041,-9.881,.119,.027,.074,brass);
 }
 sign(h,0,F+2.29,-10.22,2.41,'目錄卡片');
 counter(h,-3.29,-12.4,2.41,F);
 h.box(-3.29,F+1.066,-12.2,.65,.032,.44,bone);
 lamp(h,-4.08,F+1.05,-12.41);
 h.cyl(-2.51,F+1.11,-12.41,.092,.11,ink);
 h.rod([-2.51,F+1.12,-12.41],[-2.45,F+1.46,-12.41],.017,ink);
 sign(h,-3.23,F+.546,-11.93,1.86,'取書證');
 counter(h,1.61,-14.4,5.31,F);
 h.actor(4,2.51,-15.28,0,'clerk',F);
 lamp(h,3.58,F+1.05,-14.26);
 for(let i=0;i<4;i++)h.box(.77,F+1.095+i*.087,-14.26,.49,.084,.35,bindings[i]);
 for(let i=-15;i<=15;i++){
  h.box(i*.26,F+1.65,-17.52,.043,3.33,.06,ink);
  for(let k=0;k<5;k++)h.box(i*.26,F+.46+k*.51,-17.69,.25,.391,.19,bindings[(i+16+k)%8]);
 }
 h.solid(0,-17.51,8,.44);
}
export function library(h){
 guide(h);frame(h);press(h);stacks(h);
 if(typeof document!=='undefined')documents(h);
 h.lamp(0,3.58,11.52,0xffd699,21,8);
 h.lamp(-1,F+3.62,-11,0xffdf9c,25,9);
}

// Original typesetting of short historical excerpts, not facsimile scans.
function documents(h){
 const ink='#33251c',red='#9b3520',font='"Songti SC",STSong,"Noto Serif CJK SC",serif';
 function sheet(x,y,z,w,d,flat,draw){
  const map=illustration(1024,700,c=>{
   c.fillStyle='#f1deb1';c.fillRect(0,0,1024,700);
   c.lineWidth=4;c.strokeStyle=ink;c.strokeRect(26,28,972,644);
   c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;
   draw(c,(caption,X,Y,size=48,color=ink)=>{
    c.font='bold '+size+'px '+font;c.fillStyle=color;c.fillText(caption,X,Y);
   });
  });
  const paper=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,toneMapped:false}));
  paper.position.set(x,y,z);
  if(flat)paper.rotation.x=-pi*.5;
  h.root.add(paper);return paper;
 }
 function columns(text,strings,size,l,r,y){
  strings.forEach((line,j)=>[...line].forEach((c,k)=>text(c,r-j*(r-l)/(strings.length-1),y+k*size*1.14,size)));
 }
 sheet(3.59,1.52,8.94,.558,.382,false,(c,text)=>{
  text('報 申',512,123,119);
  text('中華民國廿五年九月六日',203,123,22);
  text('上 海　·　報 道 摘 編',825,123,23);
  c.strokeRect(39,208,946,449);c.strokeRect(812,208,169,449);
  columns(text,['市圖書館','試行開放'],65,857,938,292);
  columns(text,['本月一日起','市圖書館試開放','昨有記者往訪','入門先領閱覽證','大廳內置報架八座','備中外日報','共六十八種','循階而上','中央設目錄室','鋼櫥中藏目錄卡'],39,91,766,262);
  for(let i=1;i<10;i++)c.fillRect(50+75*i,223,1.9,415);
 });
 sheet(-9.03,F+.887,-9.49,.641,.438,true,(c,text)=>{
  c.fillStyle='#b49670';c.fillRect(498,0,28,700);
  for(const x of [37,539]){
   c.strokeRect(x,43,448,609);
   for(let j=1;j<7;j++)c.fillRect(x+64*j,43,1.4,609);
  }
  columns(text,['史記卷一','五帝本紀第一','太史公　司馬遷','黃帝者少典之子','姓公孫名曰軒轅','生而神靈弱而能言','幼而徇齊長而敦敏'],45,570,953,101);
  columns(text,['成而聰明軒轅之時','神農氏世衰諸侯相','侵伐暴虐百姓而神','農氏弗能征於是軒','轅乃習用干戈以征','不享諸侯咸來賓從','而蚩尤最為暴莫能伐'],45,69,452,101);
 });
 function slip(c,text){
  text('證 書 取　　館 書 圖 市 海 上',512,116,51,red);
  for(let i=0;i<3;i++){
   c.strokeRect(81,203+i*136,855,136);c.strokeRect(731,203+i*136,205,136);
   text(['名 書','別 類','號 座'][i],836,269+i*136,46);
  }
 }
 sheet(-3.29,F+1.084,-12.2,.641,.432,true,slip);
 const filled=sheet(-3.29,F+1.087,-12.2,.641,.432,true,(c,text)=>{
  slip(c,text);text('史　記　　卷 一',391,272);text('史　部',391,409);text('廿　六',391,546);
  c.strokeStyle=red;c.strokeRect(135,476,115,138);text('取',193,518,46,red);text('閱',193,572,46,red);
 });
 h.animate((t,dt,{book})=>{filled.visible=book.library>=3;});
}
