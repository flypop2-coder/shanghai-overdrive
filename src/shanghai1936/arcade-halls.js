import * as T from 'three';
import {row,chekiang,galleries,departments} from './arcade-survey.js';
import {landmark} from './arcade-architecture.js';
import {polygon} from './nanking-street.js';
import {world,signedMargin} from './nanking-plan.js';
import {clock,teapot,desk,pot,bulb,moving,stop} from './fittings.js';

const wood=0x583126,mahogany=0x3f2421,ivory=0xf2e6c8,plaster=0xd9c7a7,gold=0xd4b071,brass=0x99672d,
 green=0x16443e,onyx=0x1a2123,oxblood=0x7b2620,light=0xffe8ad,slate=0x284659,bronze=0x6a5033;
const pi=Math.PI,both=[-1,1];
function locate(h,q,x,z,y,omit){
 h.outlook={...world(q,x,z),angle:q.angle,y,omit};
 h.outside=true;
}
function detail(h,id,short,x,z,label,note,eye,target,fov=48){
 stop(h,id,short,x,z,label,note,target,{note,camera:[eye,target,fov]});
}
function tablet(h,x,y,z,w,text,a=0,col=green){
 const t=Math.min(.674,.223*w);
 h.box(x,y,z,w+.161,t+.148,.089,brass,'metal',a);
 h.sign(x+.051*Math.sin(a),y,z+.051*Math.cos(a),w,t,text,ivory,col,a);
}
function partition(h,x,z,w,d,H=4.24){
 const b=h.box;
 b(x,H*.5,z,w,H,d,plaster);
 b(x,.618,z,w+.035,1.232,d+.033,wood,'wood');
 for(const y of [.193,1.206,H-.394])b(x,y,z,w+.084,.071,d+.085,brass,'metal');
}
function counter(h,x,z,w,d,tint=green){
 h.solid(x,z,w,d);
 h.box(x,.415,z,w,.83,d,wood,'wood');
 h.box(x,.859,z,w+.058,.06,d+.046,tint,'velvet');
 for(const s of both){
  h.box(x+s*w*.495,1.138,z,.029,.569,d,slate,'glass');
  h.box(x,1.138,z+s*d*.499,w,.574,.034,slate,'glass');
  h.box(x,1.42,z+s*d*.493,w,.055,.036,gold,'metal');
  for(const r of both)h.box(x+s*w*.496,1.141,z+r*d*.493,.041,.588,.041,brass,'metal');
 }
 h.box(x,1.429,z,w,.019,d,ivory,'glass');
 h.box(x,.149,z,w+.03,.106,d+.029,brass,'metal');
}
function balconyRail(h,A,B){
 const len=Math.hypot(B[0]-A[0],B[1]-A[1]),n=Math.ceil(len/.161);
 const p=(t,y)=>[A[0]*(1-t)+B[0]*t,y,A[1]*(1-t)+B[1]*t];
 for(const y of [.092,.275,1.047])h.rod(p(0,y),p(1,y),y<1?.021:.044,bronze,'metal',6);
 for(let j=0;j<=n;j++)h.rod(p(j/n,.041),p(j/n,1.042),j%8?.014:.033,onyx,'paint',5);
}
function gallery(h,side){
 const b=h.box,mid=(galleries[0].start+galleries[1].start)*.5,S=galleries[1].start-mid;
 locate(h,chekiang,0,mid,galleries[0].deck+.085,['浙江路 · 永安四楼连桥']);
 h.title='永安公司 · 四楼连桥';
 h.width=18.799;h.depth=S+4.752;
 h.spawn={x:side*13.92,z:-S,heading:-side*pi/2};h.pitch=-.024;
 h.exitStore=p=>p.x>0?'newwing':'wingon';
 h.hint=()=> '两侧都能过街　·　按 F 从所在一侧回到街上';
 const throat=9.15,D=h.depth;
 h.access=(x,z,r)=>Math.abs(x)>throat+r||Math.abs(Math.abs(z)-S)<1.727-r;
 for(const s of both){
  b(14*s,-.083,0,9.8,.166,2*D,plaster,'marble');
  b(14*s,4.179,0,9.838,.184,2*D,ivory);
  b(13.891*s,.009,0,2.218,.018,2*D-.369,s===1?oxblood:green,'velvet');
  for(const k of both){
   b(13.891*s+k,.023,0,.058,.016,2*D-.369,gold);
   partition(h,14*s,k*D,9.821,.186);
   partition(h,9.16*s,k*(S+3.241),.213,3.071);
   tablet(h,14*s,2.74,k*(D-.169),5.31,s===1?'廈 新 安 永':'司 公 安 永',k>0?pi:0);
   b(s*9.166,3.738,k*S,.269,.807,3.738,wood,'wood');
   for(const a of [pi/2,-pi/2])tablet(h,s*9.166+.193*Math.sin(a),3.613,k*S,3.19,k>0?'橋 天 南':'橋 天 北',a,oxblood);
   for(const a of both){
    const X=s*9.355,Z=k*S+2.155*a;
    b(X,2.031,Z,.296,4.02,.381,mahogany,'wood');
    for(const y of [.244,1.223,3.241,3.832])b(X,y,Z,.39,.085,.436,gold,'metal');
    b(X+s*.198,2.395,Z,.178,.891,.248,brass,'metal');
    b(X+s*.327,2.413,Z,.148,.634,.228,light,'glow');
   }
   for(const a of both){
    b(13.871*s,4.018,k*S+1.722*a,9.12,.211,.167,wood,'wood');
    b(13.871*s,3.891,k*S+1.722*a,9.12,.049,.119,brass,'metal');
   }
   b(0,-.386,k*S,18.379,.772,3.871,0xb38f67,'marble');
   b(0,3.939,k*S,18.378,.263,3.915,plaster);
   b(0,.008,k*S,18.38,.016,1.979,k>0?oxblood:green,'velvet');
   const z=k*S+s*1.848;
   b(0,.441,z,18.459,.882,.202,wood,'wood');
   b(0,3.292,z,18.454,1.156,.198,plaster);
   b(0,1.804,z,18.438,1.885,.031,0x8caaa8,'glass');
   for(const y of [.118,.806,.913,2.191,2.711,3.47])b(0,y,z,18.423,.081,.309,y===.913?gold:bronze,'metal');
   for(let j=-12;j<=12;j++){
    const x=j*.763;
    b(x,1.898,z,j%4?.049:.216,3.888,j%4?.064:.249,wood,'wood');
    if(s===1)continue;
    if(j%4===0)b(x,3.752,k*S,.186,.163,3.761,wood,'wood');
    if(j%4===2||j%4===-2)bulb(h,x,3.386,k*S,.444,.81);
   }
  }
  partition(h,9.16*s,0,.213,2*S-3.599);
  partition(h,18.894*s,0,.236,2*D);
  for(let j=-3;j<=3;j++){
   bulb(h,s*13.9,3.484,j*5.726,.589,1.17);
   if(Math.abs(j)===3)continue;
   for(const k of both){
    const x=s*(13.948+k*2.94),z=j*5.618;
    counter(h,x,z,1.31,3.818,s<0?green:oxblood);
    for(let m=-2;m<=2;m++){
     const v=z+m*.631,col=[ivory,slate,0x804641,gold,0x397464][m+2];
     if(s<0){
      b(x,.963,v,.871,.13,.477,col,'velvet',.053*j);
      b(x,1.067,v,.787,.092,.439,plaster,'velvet');
      b(x,1.121,v,.187,.019,.451,green);
     }else{
      h.cyl(x,.932,v,.224,.077,brass,'metal');
      h.cyl(x,1.058,v,.167,.197,ivory,'paint',12,.108);
      h.cyl(x,1.182,v,.088,.09,col,'paint',12);
     }
    }
   }
  }
  for(const z of [-18.883,19.09])pot(h,s*10.411,0,z,.396);
  h.actor(s<0?4:11,s*12.18,4.655,s*pi/2,'clerk');
 }
 for(const k of both){
  const z=k*S;
  detail(h,k<0?'northSpan':'southSpan',k<0?'北桥':'南桥',0,z,k<0?'北望南京路':'南望九江路',
   '浙江路　·　隔窗看楼下街景',[.42,1.847,z+k*1.343],[.12,-8.21,z+25*k],55);
 }
 stop(h,'oldSilk','老楼',-13.414,0,'看绸样','永安公司四楼　·　绸缎柜',[-11,1,0],{
  camera:[[-12.744,1.557,.415],[-11.015,.952,-.126],47],note:'四楼柜台与商品为推绘'
 });
 stop(h,'seventh','新厦客梯',14.908,S,'去七重天','新厦七楼　·　酒楼与游乐场',[18.731,1.713,S],{
  transfer:{level:7,p:{x:0,z:8.84,heading:pi}}
 });
 b(18.68,1.372,S,.19,2.744,2.66,brass,'metal');
 for(let j=-6;j<=6;j++)b(18.55,1.38,S+j*.181,.089,2.62,.043,mahogany);
 tablet(h,18.53,3.185,S,3.8,'天 重 七　↑　七',-pi/2);
}
export const oldWing=h=>h.level===7?restaurant(h):gallery(h,-1);
export const newWing=h=>h.level===7?restaurant(h):gallery(h,1);

// The contemporary descriptions mention train-style booths, upholstered
// seats and a lamp on each table. Tableware and the menu are interpretive.
function setting(h,x,z,s){
 const b=h.box;
 h.cyl(x,.864,z,.208,.034,ivory);
 h.cyl(x,.891,z,.168,.026,slate);
 h.cyl(x,.908,z,.155,.011,ivory);
 for(const k of both)b(x-.316,.882,z+.037*k,.439,.018,.013,mahogany,'wood');
 b(x+.312,.891,z,.136,.034,.314,ivory,'velvet',s*.219);
 h.cyl(x+.114,.961,z-.249*s,.056,.157,ivory,'paint',12,.065);
 h.cyl(x+.114,1.041,z-.249*s,.059,.008,wood);
}
function booth(h,x,z){
 const b=h.box;
 desk(h,x,z,2.663,1.135,.831,wood);
 b(x,.847,z,2.624,.016,1.128,ivory,'velvet');
 b(x,.859,z,.548,.017,1.122,oxblood,'velvet');
 h.cyl(x,.898,z,.156,.057,brass,'metal');
 h.cyl(x,1.164,z,.028,.494,gold,'metal');
 h.cyl(x,1.458,z,.228,.291,light,'glow',14,.129);
 h.ball(x,1.627,z,.046,.05,.046,brass);
 h.solid(x,z,2.84,2.846);
 for(const s of both){
  const Z=z+s*1.094;
  b(x,.266,Z,2.677,.534,.747,mahogany,'wood');
  b(x,.578,Z,2.712,.194,.829,oxblood,'velvet');
  b(x,.914,Z+s*.344,2.712,.863,.183,oxblood,'velvet');
  b(x,1.349,Z+s*.344,2.783,.091,.221,brass,'metal');
  for(let j=-4;j<=4;j++)b(x+.289*j,.962,Z+s*.241,.24,.64,.067,oxblood,'velvet');
  for(const t of both)setting(h,x+.802*t,z+s*.226,s);
 }
}
function windows(h,x,z,length,H,angle=0){
 const X=Math.cos(angle),Z=-Math.sin(angle);
 const strip=(u,y,w,t,d,col,mat='paint')=>h.box(x+X*u,y,z+Z*u,w,t,d,col,mat,angle);
 strip(0,.383,length,.766,.237,wood,'wood');
 strip(0,2.914,length,H-2.899,.187,plaster);
 strip(0,1.61,length,1.73,.034,0xb5c7c0,'glass');
 for(const y of [.77,2.193,2.467])strip(0,y,length,.062,.218,brass,'metal');
 const N=Math.ceil(length/1.393);
 for(let j=0;j<=N;j++)strip((j/N-.5)*length,1.624,j%3?.058:.164,1.74,.17,wood);
}
function restaurant(h){
 locate(h,chekiang,21.8,68.4,24.606,['永安新厦']);
 h.title='永安新厦 · 七重天';h.exitStore=()=>'newwing';
 const X=11.235,Z=11.391,H=4.021,b=h.box;
 h.width=X-.15;h.depth=Z-.15;h.entry=8.84;h.pitch=-.033;
 b(0,-.112,0,2*X,.218,2*Z,0xb68653,'wood');
 b(0,4.072,0,2*X,.211,2*Z,plaster);
 b(0,.002,0,3.117,.012,2*Z,oxblood,'velvet');
 windows(h,0,-Z,X*2,H);partition(h,0,Z,2*X,.17,H);
 for(const s of both){
  windows(h,X*s,0,Z*2,H,pi/2);
  b(1.371*s,.012,0,.059,.014,2*Z,gold);
  for(let j=-2;j<=2;j++){
   const z=j*4.086;
   booth(h,s*4.28,z);booth(h,s*8.91,z);
   b(6.53*s,2,z+1.92,.327,4,.374,wood,'wood');
   for(const y of [.437,3.67])b(6.53*s,y,z+1.92,.457,.327,.453,brass,'metal');
   bulb(h,s*3.11,3.388,z,.599);
  }
  for(const z of [-10.33,10.33])pot(h,s*1.927,0,z,.401);
 }
 for(let j=-2;j<=2;j++){
  const z=j*4.084;
  b(0,3.804,z,22.35,.358,.204,wood,'wood');
  h.cyl(0,3.568,z,.463,.232,brass,'metal',12);
  h.cyl(0,3.306,z,.362,.427,light,'glow',16,.461);
  b(0,.011,z,.337,.013,.337,brass,'paint',pi/4);
 }
 b(0,3.004,-7.772,6.3,1.238,.193,wood,'wood');
 tablet(h,0,3.018,-7.606,5.617,'天　重　七');
 for(const s of both)b(2.761*s,3.62,-7.79,.045,1.23,.078,brass,'metal');
 for(const [i,[x,z]]of [[-4.89,-4.09],[8.19,4.09],[-8.33,8.18],[4.91,-8.18]].entries()){
  for(const s of both)h.actor((i*5+2+s)%16,x,z+s*1.039,s===1?pi:0,'audience',.115);
 }
 b(0,1.404,11.224,2.707,2.823,.183,wood,'wood');
 for(let j=-7;j<=7;j++)b(j*.174,1.404,11.109,.095,2.711,.062,brass,'metal');
 tablet(h,0,3.206,11.021,4.26,'樓 四　↓　橋 天',pi);
 stop(h,'fourth','四楼连桥',0,9.289,'下楼到连桥','回到新厦的四楼',[0,1.497,11.12],{
  transfer:{level:1,p:{x:14.908,z:galleries[1].start-67.075,heading:-pi/2}}
 });
 detail(h,'table','灯下卡座',2.134,0,'看餐桌','七重天　·　卡座、小桌灯和碗盏',[2.554,1.427,.216],[4.333,1.082,0],46);
 detail(h,'northWindow','北窗',0,-10.171,'远望南京路','七重天　·　从三角地向北看',[.372,1.815,-10.882],[-18,-8.714,-75.55],54);
 h.score='bourgogne';h.concert=book=>!!book.supper;
 stop(h,'menu','餐牌',-2.173,3.987,'翻看餐牌','点选茶点，留下一张菜单',[-4.26,1.24,4.079],{
  use:({book,receipt})=>{book.supper=!book.supper;receipt('七 重 天　·　酒 樓',book.supper?'熱茶　蝦餃　酥點':'茶畢　謝謝惠顧','遊戲擬單　·　永安新廈七樓');}
 });
}

export function sincere(h){
 const q=departments.sincere;
 // Reuse the clock mesh in the foreground pass so it occludes the
 // plants and balustrade behind it, even after the skyline depth clear.
 locate(h,row,q.u,q.v,30.84,[q.name]);
 const toLocal=([x,y,z])=>[x-q.u,y-30.84,z-q.v];
 landmark({
  box:(x,y,z,...rest)=>h.box(...toLocal([x,y,z]),...rest),
  cyl:(x,y,z,...rest)=>h.cyl(...toLocal([x,y,z]),...rest),
  ball:(x,y,z,...rest)=>h.ball(...toLocal([x,y,z]),...rest),
  rod:(a,b,...rest)=>h.rod(toLocal(a),toLocal(b),...rest)
 },q);
 const b=h.box,X=367.51-q.u,Z=-19.43-q.v;
 h.title='先施乐园 · 屋顶花园';
 h.width=q.w/2;h.depth=q.d/2;
 h.spawn={x:10,z:5,heading:1.081};h.pitch=.128;
 h.access=(x,z,r)=>signedMargin(q.polygon,x,z)<-.45-r;
 polygon(h,q.polygon,0,0xb29a78,'marble');
 for(let i=0;i<q.polygon.length;i++){
  const a=q.polygon[i],d=q.polygon[(i+1)%q.polygon.length];
  balconyRail(h,a,d);
  const N=Math.ceil(Math.hypot(a[0]-d[0],a[1]-d[1])/3.3);
  for(let j=0;j<N;j++){
   const x=a[0]+(d[0]-a[0])*j/N,z=a[1]+(d[1]-a[1])*j/N;
   b(x,.547,z,.26,1.099,.26,ivory);b(x,1.117,z,.387,.127,.387,plaster);
  }
 }
 h.solid(X,Z,12.322,12.27);
 b(X,.261,Z,12.153,.52,12.129,plaster,'marble');
 b(-22,2.232,-10,26.5,4.464,15,ivory);h.solid(-22,-10,26.5,15);
 b(-22,4.54,-10,27.82,.196,16.167,green);
 for(let j=-3;j<=3;j++){
  b(-22+j*3.38,1.828,-2.42,3.084,2.682,.23,wood);
  b(-22+j*3.38,1.916,-2.234,2.836,2.26,.15,0x384a46);
  b(-22+j*3.38,2.321,-2.134,2.865,.048,.093,gold);
 }
 tablet(h,-22,3.73,-2.136,8.23,'園 樂 施 先');
 for(let j=-5;j<=5;j++){
  const x=j*6.374;
  for(const z of [3.235,12.461]){
   b(x,1.742,z,.195,3.484,.195,green,'wood');
   h.solid(x,z,.327,.327);b(x,.291,z,.302,.58,.301,plaster);
   b(x,3.323,z,.326,.311,.34,ivory);
   if(j===5)continue;
   const sx=x+3.187;
   b(sx,.007,z-1.314,5.661,.013,2.75,0x987450,'wood');
   for(let k=-3;k<=3;k++)b(sx,3.535,z+k*.43,6.42,.074,.432,k%2?0xe7ceb1:0xa74534,'velvet');
   for(const s of both)b(sx,3.417,z+s*1.463,6.43,.216,.113,green,'wood');
   if(z<5)continue;
   bulb(h,sx,3.022,z,.51,.896);
   h.cyl(sx,.404,z,.14,.809,bronze);
   h.cyl(sx,.828,z,.864,.097,ivory,'marble',24);
   h.solid(sx,z,3.591,1.873);teapot(h,sx,.884,z);
   for(const s of both){
    const u=sx+s*1.225;
    h.cyl(u,.267,z,.261,.535,wood,'wood',12);
    h.cyl(u,.533,z,.362,.083,green,'velvet',12);
    if((j+2*s)%3===0)h.actor(6+j,u,z,-s*pi/2,'audience',.1);
   }
  }
 }
 for(let j=-5;j<=4;j++)for(const z of [-25.6,23.984]){
  const x=j*7.686;
  pot(h,x,0,z,.656);h.solid(x,z,1.281,1.281);
  b(x+2.993,.418,z,3.351,.172,.736,wood,'wood');
  h.solid(x+2.993,z,3.4,.805);
  for(const s of both)b(x+2.993+s*1.26,.197,z,.092,.416,.618,metalTint);
 }
 for(let i=0;i<7;i++)h.actor(i*2,-24.22+i*8.601,29.579,i*.28);
 b(16.3,2.247,-11.978,17,4.494,9.46,stoneTint);
 b(16.3,4.527,-11.978,17.556,.199,10.022,green);
 h.solid(16.3,-11.978,17,9.46);
 for(const i of [-2,-1,0,1,2])b(16.3+i*3.17,2.08,-7.134,2.601,2.831,.273,wood);
 tablet(h,16.3,3.92,-7.07,6.61,'臺 天　·　口 梯');
 h.hint=()=> '沿花园向东南角走，钟面上方就是摩星塔';
 detail(h,'spire','摩星塔',27.4,18.47,'仰望自鸣钟','先施公司东南角　·　摩星塔',[22.786,1.68,27.27],[X,9.84,Z],68);
 detail(h,'sincereWest','西望新新',-48.23,27.174,'眺望新新公司','南京路西段　·　新新公司与大新公司',[-50.387,1.917,29.761],[-98,9.46,35.488],65);
 detail(h,'sincereFront','南望永安',24.441,32.668,'看对街的永安公司','隔南京路南望　·　老永安与永安新厦',[9.404,1.813,35.083],[57.795,6.177,75.92],68);
 stop(h,'roofTea','露天茶座',-3.2,14.673,'点茶','花园茶座　·　桌椅布置为推绘',[-3.23,1.025,12.461],{
  use:({receipt})=>receipt('先 施 樂 園','香茶一壺','天台茶座　　遊戲擬單')
 });
}
const metalTint=0x40352a,stoneTint=0xbfa786;


// Glass broadcasting room, not the later television aerial. Programme
// selection is an interactive reconstruction with original instrumentals.
export function sunStudio(h){
 locate(h,row,234.88,-25.971,23.78,['新新公司']);
 const b=h.box,c=h.cyl,X=17.258,D=13.956,H=4.114;
 h.title='新新公司 · 玻璃电台';h.width=X-.211;h.depth=D-.194;h.entry=7.908;
 h.pitch=.017;h.concert=book=>!!book.broadcast;
 b(0,-.09,0,X*2,.18,D*2,0xb37b50,'wood');
 b(0,H+.049,0,X*2,.154,D*2,ivory);
 windows(h,0,D,X*2,H);partition(h,0,-D,X*2,.18,H);
 for(const s of both){
  windows(h,s*X,0,D*2,H,pi/2);
  for(const z of [-10.24,-.33,9.84]){
   b(s*7.69,2.064,z,.737,4.129,.737,ivory,'marble');
   for(const y of [.293,3.721])b(s*7.69,y,z,.908,.351,.915,green,'marble');
   for(const x of [2,10,14])bulb(h,x*s,3.488,z,.588);
  }
  for(const z of [-9.354,3.561,10.431])booth(h,s*12.632,z);
  for(let j=-1;j<=1;j++){
   const z=-3.91+j*3.093;
   b(s*4.844,1.61,z,.042,3.17,3.095,0x90bbc0,'glass');
   b(s*4.841,2.316,z,.096,.056,3.092,brass);
   for(const k of both)b(s*4.841,1.733,z+1.539*k,.126,3.422,.082,mahogany);
  }
  for(let j=-2;j<=2;j++){
   const x=j*1.937,z=-3.91+4.639*s;
   b(x,1.851,z,1.914,2.625,.036,0xa1bdc0,'glass');
   b(x,2.537,z,1.942,.042,.088,brass);
   for(const k of both)b(x+.973*k,1.836,z,.076,2.701,.126,wood,'wood');
  }
  for(const y of [.251,3.427]){
   b(0,y,-3.91+s*4.64,9.786,.611,.198,wood,'wood');
   b(s*4.84,y,-3.91,.182,.606,9.34,wood,'wood');
   b(0,y+.235,-3.91+s*4.64,9.81,.051,.238,gold,'metal');
   b(s*4.86,y+.235,-3.91,.24,.053,9.36,gold,'metal');
  }
  b(s*4.84,1.849,-3.91,.111,2.66,.107,brass);
 }
 b(.661,.248,-2.53,.44,.498,.482,mahogany,'wood');
 b(.661,.53,-2.651,.451,.108,.52,green,'velvet');
 b(.661,.823,-2.751,.468,.676,.083,wood,'wood');
 b(0,3.767,-3.91,9.812,.194,9.48,ivory);
 b(0,.014,-3.91,9.54,.022,9.181,green,'velvet');
 tablet(h,0,3.432,.886,5.541,'臺 電 播 廣 新 新',0,oxblood);
 clock(h,0,2.36,-8.378,.542);
 desk(h,0,-1.354,5.236,1.442,.861,wood);
 h.actor(4,.661,-2.435,0,'audience',.105);
 h.actor(10,-2.109,-2.559,.252,'clerk');
 h.actor(8,3.718,-5.843,-1.748,'clerk');
 for(const s of both){
  b(s*2.77,1.508,-6.793,2.017,2.989,1.05,mahogany,'wood');
  for(let j=0;j<6;j++){
   b(s*2.77,.48+.417*j,-6.204,1.879,.331,.085,onyx);
   for(let k=-4;k<=4;k++)b(s*2.77+.191*k,.48+.417*j,-6.131,.153,.242,.054,[wood,brass,green][(k+j+6)%3]);
  }
 }
 // Counterbalanced arm, round microphone, headphones, record deck.
 c(.447,.913,-1.162,.139,.081,brass);
 c(.447,1.162,-1.162,.017,.508,metalTint);
 h.rod([.447,1.429,-1.255],[.447,1.429,-1.061],.158,brass,'metal',20);
 for(let j=-3;j<=3;j++)b(.447,1.427+j*.032,-1.049,.226-Math.abs(j)*.026,.015,.016,onyx);
 for(let j=0;j<3;j++)b(1.152,.881+j*.007,-1.196,.437,.01,.576,ivory,'paint',-.163*j);
 for(let j=0;j<6;j++)b(1.159,.906,-1.406+.061*j,.301,.006,.014,wood);
 b(-1.788,.954,-1.354,1.05,.181,.931,mahogany,'wood');
 c(-1.812,1.066,-1.354,.393,.053,onyx,'paint',32);
 c(-1.812,1.101,-1.354,.132,.017,redLabel);
 c(-1.812,1.119,-1.354,.016,.035,gold);
 h.rod([-1.369,1.066,-1.68],[-1.369,1.274,-1.68],.028,gold,'metal');
 h.rod([-1.369,1.274,-1.68],[-1.676,1.106,-1.178],.022,gold,'metal');
 moving(h,-1.812,1.115,-1.354,g=>g.box(.067,0,0,.067,.012,.052,ivory),
  (o,t,dt,state)=>{if(state.playing)o.rotation.y-=dt*2*pi*78/60;});
 for(const s of both){
  b(s*3.832,1.014,-2.188,1.396,2.023,.864,onyx,'metal');
  for(let j=0;j<3;j++){
   const y=.443+j*.673;
   b(s*3.832,y,-1.752,1.213,.557,.054,bronze,'metal');
   for(const k of both)h.rod([s*3.832+.324*k,y,-1.732],[s*3.832+.324*k,y,-1.615],.12,ivory);
   for(let n=-3;n<=3;n++)b(s*3.832+n*.165,y-.191,-1.691,.131,.018,.046,gold);
  }
 }
 for(const k of both){
  const x=2.993*k;
  b(x,3.443,.923,.69,.394,.089,onyx);
  moving(h,x,3.443,.985,g=>g.ball(0,0,0,.131,.136,.046,0xfa3512,'glow'),(o,t,dt,state)=>{o.visible=state.playing;});
 }
 for(const s of both)h.actor(s>0?8:3,s*3.23,2.817,pi+s*.197);
 h.lamp(0,3.052,-1.9,0xffe2ad,11,7.367);
 stop(h,'broadcast','开播',0,2.614,'播放唱片','新新广播电台　·　游戏原创器乐曲',[0,1.47,-1.392],{
  use:({book,message})=>{book.broadcast=!book.broadcast;message(book.broadcast?'红灯亮起　·　唱片开始转动':'本段播音已结束');},
  caption:book=>book.broadcast?'停止播音':'播放唱片'
 });
 detail(h,'console','播音台',-2.23,1.807,'看唱盘','玻璃播音室　·　唱盘、话筒与播音稿',[-1.43,1.918,.428],[-.729,1.214,-1.42],49);
 stop(h,'radioSet','选曲',3.877,1.978,'换一张唱片','两首游戏原创小曲',[3.8,1.146,-1.603],{
  use:({book,message})=>{book.band=book.band?0:1;book.broadcast=true;message(book.band?'乙面　·　小调':'甲面　·　轻舞曲');}
 });
 detail(h,'radioView','临街窗',11.497,12.802,'向东看南京路','新新公司　·　南窗',[11.385,1.873,14.11],[59.62,1.771,39.8],61);
}
const redLabel=0x922b22;

