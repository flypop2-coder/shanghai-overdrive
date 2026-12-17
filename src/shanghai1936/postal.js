// Public hall, scaled to a walkable portion of the second floor. Floral
// mosaic, meander, wheat grille and pendants follow the preservation record.
// https://www.shobserver.com/wx/detail.do?id=188204
import {sides,brass,black,ivory,walnut,milk,clock,casement,pot,desk,counterLamp,moving,stop} from './fittings.js';
const jade=0x214c43, limestone=0xdac8a7;
export function letter(stage=0,action){
 const next={write:1,stamp:2,send:3,receive:4}[action];
 return stage+1===next?next:stage;
}
export function pillarBox(h,x,z){
 for(const [y,r,l,c] of [[.095,.406,.19,black],[.251,.362,.15,jade],[.799,.329,1.07,jade],
  [1.33,.37,.075,brass],[1.505,.331,.285,jade],[1.651,.4,.085,jade],[1.71,.427,.045,black]]){
  h.cyl(x,y,z,r,l,c,'metal',24);
 }
 h.ball(x,1.715,z,.377,.162,.377,jade,'metal',20);
 h.cyl(x,1.89,z,.047,.066,brass,'metal');
 h.box(x,1.476,z+.306,.409,.126,.092,black);
 h.box(x,1.562,z+.337,.468,.036,.176,brass,'metal');
 h.sign(x,1.16,z+.338,.295,.124,'政 郵',ivory,jade);
 h.box(x,.71,z+.312,.35,.426,.046,brass,'metal');
 h.sign(x,.71,z+.34,.32,.39,'本埠',black,ivory);
}
function envelope(h,x,y,z){
 h.box(x,y,z,.292,.012,.157,ivory);
 for(let k=0;k<3;k++)h.box(x-.024,y+.008,z+k*.022,.106,.003,.006,black);
 h.box(x+.104,y+.009,z-.04,.048,.004,.059,0xa55035);
}
function writing(h,x,z){
 desk(h,x,z,2.87,1.09,1.01);
 h.box(x,1.015,z,2.53,.02,.924,jade,'velvet');
 counterLamp(h,x,1.029,z-.275);
 for(const k of sides){
  h.box(x+k*1.07,1.13,z-.35,.47,.221,.29,walnut,'wood');
  for(let j=0;j<6;j++){
   h.box(x+k*1.07,1.089+j*.021,z-.192,.339,.017,.126,ivory);
   h.box(x+k*1.07,1.096+j*.021,z-.189,.392,.006,.154,brass,'metal');
  }
  h.cyl(x+.477*k,1.094,z-.086,.061,.129,black,'mirror');
  h.rod([x+.477*k,1.12,z-.086],[x+.562*k,1.438,z-.127],.014,walnut,'wood',7,.006);
  h.box(x+.78*k,1.031,z+.16,.47,.012,.323,0xe8d5aa);
  for(let j=0;j<8;j++)h.box(x+.78*k,1.039,z+.055+j*.03,.323,.002,.003,0x724937);
 }
 envelope(h,x,1.04,z+.212);
}
function scale(h,x,z){
 h.box(x,1.082,z,.696,.112,.337,black);
 h.cyl(x,1.248,z,.075,.27,brass,'metal');
 h.rod([x-.39,1.422,z],[x+.39,1.422,z],.023,brass,'metal');
 for(const k of sides){
  const a=x+.316*k;
  for(let j=0;j<3;j++){
   const t=j*2.094;
   h.rod([a,1.432,z],[a+.15*Math.sin(t),1.157,z+.15*Math.cos(t)],.005,brass);
  }
  h.cyl(a,1.154,z,.074,.037,brass,'metal',20,.178);
 }
 h.cyl(x+.316,1.218,z,.047,.1,black);envelope(h,x-.316,1.188,z);
}
// Raised ribbons of mosaic in a Greek-key border.
function mosaic(h){
 const green=0x32584f,amber=0xb87c43;
 h.box(0,-.077,0,20.2,.162,26.2,0xeadabe,'marble');
 for(const k of sides){
  for(const [a,c]of [[.03,green],[.104,amber],[.561,green],[.625,green]]){
   h.box(k*(4.5+a),.009,0,.052,.008,20.48,c);
   h.box(0,.009,k*(9.62+a),10.16,.008,.052,c);
  }
  for(let j=-18;j<18;j++){
   const z=(j+.5)*.536;
   for(const [x,v,w,d] of [[0,-.145,.42,.056],[-.18,0,.062,.33],[.18,.047,.062,.221],[.083,.134,.213,.054],[.006,.076,.058,.121]]){
    h.box(k*(4.82+v),.011,z+x,d,.012,w,green);
    if(Math.abs(j+.5)<9)h.box(z+x,.011,k*(9.94+v),w,.012,d,green);
   }
  }
 }
 for(let j=-2;j<=2;j++)for(const x of [-3.2,0,3.2]){
  const z=j*3.7,s=x===0?1:.52;
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8;
   h.box(x+Math.sin(a)*s*.648,.01,z+Math.cos(a)*s*.648,.12*s,.009,.547*s,i%2?amber:green,'paint',a);
   h.box(x+Math.sin(a)*s*1.05,.01,z+Math.cos(a)*s*1.05,.412*s,.01,.052*s,green,'paint',a);
  }
  h.cyl(x,.017,z,.373*s,.007,green,'paint',24);
  h.cyl(x,.022,z,.243*s,.006,amber);
 }
}
export function postal(h){
 const {box,cyl,rod,ball,sign}=h;
 mosaic(h);
 box(0,8.37,0,20.4,.32,26.2,limestone);
 for(const k of sides){
  box(k*10,4,0,.26,8.41,26,limestone);
  box(0,4,k*13,20.2,8.44,.3,limestone);
  for(const y of [.36,2.95,6.98,7.47]){
   box(k*9.81,y,0,.34,.22,26,walnut,'wood');box(0,y,k*12.79,20,.22,.316,walnut,'wood');
  }
  for(let j=-2;j<=2;j++){
   casement(h,k*9.797,4.951,j*4.28,3.24,3.54,h.night,-k);
   const x=k*5.32,z=j*4.48;
   box(x,3.94,z,.688,7.92,.688,0xe4d4bb,'marble');
   box(x,1.11,z,.805,2.24,.805,jade,'marble');h.solid(x,z,.94,.94);
   for(const [y,w,H,c]of [[.12,1,.24,walnut],[2.22,.87,.068,brass],[2.37,.81,.09,jade],[6.9,.85,.24,brass],[7.2,1.01,.33,ivory],[7.54,1.29,.33,walnut]]){
    box(x,y,z,w,H,w,c,'marble');
   }
   for(const d of sides)box(x+d*.303,4.69,z+.361,.033,4.31,.05,brass,'metal');
  }
  box(k*5.32,7.92,0,1.18,.67,26,ivory);
  box(k*5.32,7.56,0,1.11,.07,26,brass);
  pot(h,k*4.22,0,-8.22,.386);h.solid(k*4.22,-8.22,.83,.83);
  for(const z of [-3.36,3.36,8.04])writing(h,k*7.58,z);
  writing(h,k*2.91,5.44);
  // Banks of numbered private boxes at both ends.
  for(const z of [-12.53,12.53]){
   box(k*5.76,1.71,z,7.68,3.42,.684,walnut,'wood');
   for(let j=0;j<9;j++)for(let a=0;a<13;a++){
    const u=k*(2.35+a*.565),y=.47+j*.318,v=z-Math.sign(z)*.374;
    box(u,y,v,.528,.291,.086,jade,'metal');
    box(u,y,v-Math.sign(z)*.05,.159,.075,.018,brass,'metal');
    ball(u+.175,y,v-Math.sign(z)*.055,.026,.026,.026,brass,'metal',6);
   }
  }
 }
 for(let j=-3;j<=3;j++){
  const z=j*4.48;
  box(0,7.938,z,20,.55,.71,ivory);
  if(j===3)break;
  box(0,8.12,z+2.24,8.63,.11,3.32,h.night?0x99704d:0xfdf2d6,'glow');
  for(let i=-5;i<=5;i++)box(.824*i,8,z+2.24,.054,.17,3.566,walnut);
 }
 for(const z of [-6.74,0,6.74]){
  cyl(0,6.7,z,.049,2.73,brass,'metal');
  cyl(0,5.35,z,.211,.43,brass,'metal');
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4,x=Math.cos(a)*1.22,v=z+Math.sin(a)*1.22;
   rod([0,5.38,z],[x,5.14,v],.044,brass,'metal');
   rod([0,6.21,z],[x,5.14,v],.014,brass,'metal');
   cyl(x,5.068,v,.192,.201,brass,'metal');
   ball(x,4.896,v,.207,.232,.207,milk,'glow',14);
  }
  ball(0,4.95,z,.423,.349,.423,milk,'glow',20);
  h.lamp(0,4.39,z,0xffd596,28,9);
 }
 // Sorting cases, parcel scales and the brass wheat motifs on the grille.
 box(0,.514,-5.84,16,1.027,.913,walnut,'wood');
 h.solid(0,-5.84,16,.96);
 box(0,1.009,-5.84,16.1,.079,1.019,0x473326,'marble');
 for(const y of [.105,.899,2.264,2.92])box(0,y,-5.452,16,.093,.112,brass,'metal');
 for(let i=-2;i<=2;i++){
  const x=i*3.18;
  box(x,2.61,-5.7,3.111,.61,.167,jade);
  sign(x,2.625,-5.599,2.42,.396,['裹 包','票 郵','函 信','號 掛','兌 匯'][i+2],ivory);
  for(const k of sides){
   box(x+k*1.52,1.892,-5.65,.132,2.014,.19,walnut,'wood');
   box(x+k*.75,.502,-5.365,1.31,.616,.068,0x793f29,'wood');
   for(let j=0;j<5;j++){
    const u=x+k*(.545+j*.202);
    cyl(u,1.64,-5.658,.016,1.256,brass,'metal',7);
    if(j%2===0)for(let m=0;m<5;m++)for(const s of sides){
     const y=1.67+.094*m;
     rod([u,y,-5.658],[u+.084*s,y+.13,-5.658],.025,brass,'metal',6,.004);
    }
   }
  }
  box(x,1.951,-5.651,1.01,.537,.034,0xe4eff1,'glass');
  if(i===0||i===-2)scale(h,x,-5.49);
  else counterLamp(h,x-.3,1.057,-5.612);
  h.actor([8,10,0,4,12][i+2],x+.16,-6.706,0,'clerk');
  if(i!==0&&i!==1)h.actor([2,6,1,3,7][i+2],x+.14,-4.737,Math.PI);
  for(let j=0;j<3;j++){
   const v=-9.2+j*.58,y=.219+j*.401;
   box(x,y,v,.66,.409,.57,0xba9063,'wood');
   box(x,y,v,.043,.416,.579,ivory);
  }
 }
 box(0,3.52,-12.468,10.44,1.059,.344,jade);
 sign(0,3.61,-12.269,9.49,.74,'SHANGHAI    •    POST  OFFICE',ivory);
 clock(h,0,5.358,-12.366,1.189);
 pillarBox(h,3.343,1.336);h.solid(3.343,1.336,.826,.826);
 h.actor(5,-2.31,6.316,Math.PI,'clerk');h.actor(1,6.99,4.187,Math.PI,'clerk');
 h.actor(9,-2.12,-1.494,2.96);
 h.hint=b=>['先到写信台写一封家书','下一站　信函柜台','把信投进绿色邮筒','信已寄出　可去步高里收信','家书已送达'][b.mail||0];
 function post(id,short,x,z,label,look,n,receipt){
  stop(h,id,short,x,z,label,['','桌上备有纸笔','信函柜台　·　称重贴票','本埠信函　·　寄往亚尔培路'][n],look,{
   caption:b=>b.mail>=n?['','重读家书','查看邮票','查看寄件簿'][n]:label,
   use({book:b,receipt:show,message,walkTo}){
    const stage=b.mail||0;
    if(stage<n-1){message(h.hint(b));walkTo(stage?'stamp':'write');return;}
    b.mail=letter(stage,id);
    show(...receipt);
   }
  });
 }
 post('write','写信台',2.99,6.978,'写家书',[2.89,1.08,5.62],1,['民國二十五年　冬','阿娘，展信安好','我在北苏州路写信，年末就回家。']);
 post('stamp','信函柜台',0,-3.89,'称重贴票',[0,1.41,-5.65],2,['上 海 郵 政 總 局','本埠信函　已贴票','去大厅右侧绿色邮筒投递']);
 post('send','邮筒',3.35,2.78,'投寄家书',[3.34,1.33,1.33],3,['上 海　·　民 國 二 十 五 年','家书已寄往步高里','打开地图，前往亚尔培路的石库门收信']);
 // A living postcard, viewed from upstream of the clock tower. Recreate
 // the composition of the 1937 photograph without making the roof public.
 box(-3.493,1.292,5.337,.816,.507,.068,walnut,'wood');
 sign(-3.493,1.308,5.378,.745,.267,'蘇 州 河',ivory,jade);
 for(let j=0;j<4;j++)box(-3.486,1.053+j*.009,5.661,.488,.009,.241,ivory,'paint',j*.065);
 stop(h,'postView','风景片',-3.489,6.977,'眺望苏州河口','看钟楼、四川路桥与百老汇大厦',[-3.49,1.283,5.34],{
  camera:[[0,0,0],[464,-49,-106],33],
  outlook:{x:-1624,z:-2171,y:34.6,angle:0,omit:[],panorama:true},
  note:'苏州河口东望　·　参考一九三七年远眺百老汇大厦的照片'
 });
 moving(h,3.343,1.477,1.868,k=>envelope(k,0,0,0),(o,t,dt,{book})=>{
  if(!o.visible&&book.mail===3&&!o.userData.sent)o.userData.drop=t;
  o.visible=book.mail===3&&t-o.userData.drop<.66;
  if(o.visible)o.position.z=1.868-.61*(t-o.userData.drop);
  o.userData.sent=book.mail>=3;
 });
}
