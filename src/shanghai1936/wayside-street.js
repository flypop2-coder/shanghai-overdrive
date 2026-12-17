// Street scale and colour interpretation from period photographs.
// https://www.hqlib.cn/Web/detail.aspx?ID=d78ff98b&classID=395&className=
// https://www.hpcbristol.sjtu.edu.cn/visual/JM03-124
// https://www.shhk.gov.cn/zjhk/001003/001003002/20140902/19313492-7d1e-4dbe-b9f5-36b240b44621.html
import {frame} from './foochow-street.js';
import {courtRoofs} from './wayside-plan.js';
import {eraVehicle} from './era-vehicles.js';
const sides=[-1,1],pi=Math.PI,red=0xa03a23,ink=0x202731,blue=0x1c344b,flint=0x6c6863,
 jade=0x1e5046,clay=0xad5e3b,limestone=0xd2c0a3,cream=0xffedcc,stone=0xa29481,
 flour=0xeee0c0,slate=0x484748,iron=0x383735,oak=0x6d3a27,gold=0xd19d43,
 eaves=0x524c48,tile=0x974630,maroon=0x762722,warm=0xffcd78;
const trim=[0x205852,0x68332d,0x39323a,0x9b502e,0x4c5357,0x233747,0x77614b];
const board=['舖 油','行 米','店 麵','鋪 布','號 茶','貨 雜','店 染','貨 南','房 帳','舖 鞋','行 木','莊 茶','號 鹽'];
const titles={station:'房 捕 巡 山 匯',club:'部 樂 俱',post:'局 郵 橋 籃 提',school:'學 中 培 申',
 rice:'店 粥 興 協',herbs:'藥 草 興 和 任',pastry:'號 餅 昌 元',nyk:'頭 碼 山 匯',osaka:'會 社 船 商 阪 大',
 hongkewShed:'司 公 頭 碼 順 華',shenMarket:'場 菜 小',depot:'庫 車 車 電'};
function facade(h,q,yaw=0){
 const a=pi/2*yaw;
 return frame(h,q,Math.sin(a)*q.w/2,Math.cos(a)*q.d/2,a);
}
function roof(h,f,w,d,y,r,tint,slope=false){
 const p=(x,y,z)=>slope?f.p(z,y,-x):f.p(x,y,z);
 const l=(slope?d:w)/2,b=(slope?w:d)/2;
 for(const s of sides){
  h.quad(p(-l-.15,y+r,0),p(l+.15,y+r,0),p(l+.15,y-.032,b*s),p(-l-.15,y-.032,b*s),tint);
  h.quad(p(s*l,y,-b),p(s*l,y+r,0),p(s*l,y,b),p(s*l,y,0),0xb18971);
 }
 h.rod(p(-l-.14,y+r,0),p(l+.14,y+r,0),.123,tint);
}
function arch(h,f,x,y,z,r,width,tint,n=14){
 const p=(i,R)=>f.p(x+Math.cos(i*pi/n)*R,y+Math.sin(i*pi/n)*R,z);
 for(let i=0;i<n;i++)h.quad(p(i,r),p(i+1,r),p(i+1,r+width),p(i,r+width),tint);
}
function coping(f,w,y,c=flint){
 f.box(0,y,.12,w+.18,.213,.326,c);
 f.box(0,y+.171,.144,w+.192,.097,.431,limestone);
}
function bay(f,x,y,w,d,style,lit,c=flint){
 f.pane(x,y,.066,w,d,style,lit);
 f.box(x,y-d*.5,.097,w+.27,.144,.321,c);
}
export function attached(h,q,night){
 const i=q.unit,w=q.w,d=q.d,shop=q.key==='store',lane=q.key==='lane',H=q.h-(shop?0:1.72);
 const g=frame(h,q),f=facade(h,q),t=trim[(i*3+Math.floor(i/4))%trim.length];
 const wall=shop?[0xc4a884,0xad8964,0xcfbda1,0x999482,0xb1a18b][i%5]:[0x7e7b76,0x827a70,0x837b77,0x766f69][(i>>2)%4];
 g.box(0,H/2-.09,0,w,H+.182,d,wall,shop&&i%3?'paint':'brick');
 const b=f.box,lit=night&&(i*13)%7<2;
 if(shop){
  const y=H>11?3:2;
  for(const j of [-1,0,1])f.pane(w*.306*j,1.633,.063,w*.291,3.193,j?'shop':'door',night&&i%8!==1);
  for(const k of sides)b(k*w*.468,1.842,.098,.266,3.777,.351,t);
  b(0,3.695,.234,w-.33,.91,.253,t);
  if(i%5===2)f.title(0,3.724,.37,3.91,.693,board[i%board.length],cream);
  for(let k=1;k<y;k++){
   const yy=5.568+(k-1)*3.23;
   for(let j=-1;j<=1;j++)bay(f,w*.312*j,yy,w*.221,1.976,'sash',lit&&j===0);
  }
  if(i%3){
   const Z=i%2?1.596:1.291;
   h.quad(f.p(-w*.48,3.26,.16),f.p(w*.48,3.26,.16),f.p(w*.48,2.704,Z),f.p(-w*.48,2.704,Z),t);
   b(0,2.614,Z,w*.96,.188,.052,t);
  }
  b(0,H-.326,.053,w+.15,.236,.335,flint);
 }else{
  roof(h,g,w,d,H,1.72,lane?eaves:tile,true);
  for(const s of sides){
   f.rod(0,q.h+.07,.17,s*w*.497,H,.17,.134,clay);
   b(s*w*.468,H*.5,.095,.341,H,.246,clay,'brick');
   for(let j=0;j<(lane?2:3);j++){
    const x=w*.213*s,y=j*2.994+1.671;
    const door=j===0&&s<0;
    bay(f,x,y,w*.236,door?3.201:2.119,door?'door':'arched',lit&&s>0&&j===1);
    if(!lane)arch(h,f,x,y+.451,.143,w*.126,.193,clay,7);
   }
  }
  for(const j of [3.222,6.207])b(0,j,.128,w,.197,.226,clay);
  b(0,H+.36,.163,.72,.753,.06,slate);
 }
 for(const s of q.ends){
  const face=facade(h,q,s);
  for(let k=0;k<(H>8.88?3:2);k++){
   for(const sign of sides)bay(face,sign*d*.23,1.829+3.075*k,1.784,1.973,'sash',lit&&sign>0);
   face.box(0,3.274+k*3.09,.075,d,.129,.221,stone);
  }
  face.rod(d*.404,.243,.183,d*.404,H,.183,.067,iron);
 }
 const back=facade(h,q,2);
 for(const s of sides)back.pane(w*.224*s,H-.166*H-.621,.05,w*.243,1.713,'wood',lit&&s<0);
}
// Shared side elevations, with a separate front for each institution.
function shell(h,q,H,paint,night,style='sash'){
 const g=frame(h,q);
 g.box(0,H*.5-.088,0,q.w,H+.177,q.d,paint,style==='sash'?'brick':'paint');
 const floors=Math.max(1,Math.round(H/3.948));
 for(let j=1;j<4;j++){
  const f=facade(h,q,j),w=j===2?q.w:q.d,n=Math.max(2,Math.round(w/4.643));
  for(let k=0;k<n;k++){
   const x=w*((k+.5)/n-.5),d=H/floors;
   f.box(w*(k/n-.5),H/2,.041,.293,H,.338,stone);
   for(let l=0;l<floors;l++)bay(f,x,d*(l+.544),w/n*.596,d*.561,style,night&&(k+3*l+j)%6<2);
  }
  coping(f,w,H-.188);
 }
 return facade(h,q);
}
function cinemas(h,q,night){
 const broad=q.key==='broadStage',H=q.h-1.54,W=q.w/2;
 const f=shell(h,q,H,broad?0x935941:0xd7c39f,night,'steel'),b=f.box;
 const light=night?'glow':'paint',t=broad?0x655750:0xe2d2b7;
 b(0,H*.5,.083,2*W,H,.148,t);
 for(let j=-2;j<=2;j++){
  const x=j*3.147;
  b(x,1.92,.176,3.095,3.862,.117,ink);
  f.pane(x,1.728,.28,2.385,3.372,'door',night);
  for(const s of sides)b(x+.24*s,1.746,.371,.067,.646,.115,gold,'metal');
 }
 for(const s of sides){
  const x=s*(W-3.235);
  b(x,2.227,.163,4.663,3.148,.244,oak,'wood');
  b(x,2.198,.326,4.302,2.832,.162,s<0?jade:blue);
  b(x,1.975,.451,3.783,1.944,.163,flour);
  for(let j=-2;j<=2;j++)b(x+j*.615,2.01,.569,.073,1.716,.053,oak);
  f.title(x,3.316,.447,3.728,.435,'售　票　處',cream);
 }
 if(broad){
  // Rectangular fluted piers around three dark, full-height window fields.
  for(const j of [-1,0,1]){
   const x=j*W*.662;
   b(x,8.783,.235,7.439,7.641,.198,maroon,'brick');
   for(const s of [-1,0,1]){
    const X=x+s*1.81;
    f.pane(X,9.183,.349,1.242,5.296,'steel',night&&j!==0);
    b(X,6.412,.396,1.324,.227,.246,limestone);
    b(X,11.874,.396,1.324,.247,.246,limestone);
   }
   for(const s of sides){
    const X=x+s*4.168;
    b(X,7.579,.282,.592,j?13.93:15.682,.446,limestone);
    b(X,9.726,.524,.222,9.171,.087,flour);
   }
  }
  for(const y of [12.806,13.482,14.271])coping(f,q.w,y);
  b(0,14.386,.397,6.782,2.372,.402,limestone);
  for(let k=-2;k<=2;k++)b(k*1.008,14.49,.675,.52,3.194-.34*Math.abs(k),.38,flour);
  b(0,4.243,1.134,12.961,.423,2.346,ink);
  b(0,4.518,1.133,13.094,.115,2.489,gold,light);
  f.face(0,5.019,.743,12.947,1.298,'院 戲 大 匯 老 百',cream,maroon);
  f.title(0,4.199,2.317,10.713,.379,'BROADWAY   THEATRE',cream);
  for(let j=-9;j<=9;j++)f.ball(j*.623,3.963,2.145,.081,warm,light);
 }else{
  b(0,7.567,.184,14.041,7.365,.173,blue);
  for(const j of [-2,-1,0,1,2])f.pane(j*2.58,7.348,.321,2.181,5.531,'steel',night&&Math.abs(j)===2);
  for(const s of sides){
   b(s*7.96,5.714,.438,1.604,11.473,.818,flour);
   b(s*10.812,8.487,.28,3.13,7.267,.328,limestone);
   for(const m of [-1,0,1])b(s*10.812+m*.823,8.842,.524,.47,5.906,.133,slate);
   b(s*7.962,13.172,.28,1.28,3.161,.421,limestone);
  }
  b(0,12.852,.414,15.741,3.326,.46,flour);
  // Wide, flattened upper arch over the inset entrance.
  for(let j=0;j<24;j++){
   const end=t=>{const a=(t/24-.5)*pi;return [7.89*Math.sin(a),10.864+.887*Math.cos(a)];};
   const [x,y]=end(j),[X,Y]=end(j+1);
   h.quad(f.p(x,y,.711),f.p(X,Y,.711),f.p(X,12.12,.711),f.p(x,12.12,.711),flour);
  }
  f.title(0,13.408,.761,10.31,1.263,'院 戲 海 東',ink);
  f.title(0,12.412,.692,10.947,.641,'THE  EASTERN  THEATRE',blue);
  b(0,14.319,.181,5.396,2.785,.418,flour);
  f.ball(0,15.284,.723,.31,gold,'metal');
  for(const s of sides)for(let j=0;j<3;j++)
   f.rod(s*.173,15.19-.21*j,.693,s*(2.313-.44*j),15.646-.277*j,.693,.105,ink);
 }
}

function synagogue(h,q,night){
 const f=facade(h,q),g=frame(h,q),b=f.box,W=q.w/2,D=q.d/2;
 // The gallery is 2.1 m deep, with side arches and an actual space
 // between the piers and the doors on all three storeys.
 g.box(0,5.706,-1.071,q.w,11.543,q.d-2.144,0x746861,'brick');
 roof(h,g,q.w,q.d,11.524,.96,slate);
 for(const s of sides){
  const side=facade(h,q,s);
  for(let j=-1;j<=1;j++)for(let i=0;i<3;i++){
   const x=(j*4.76+.933)*s;
   bay(side,x,2.1+3.75*i,2.106,2.346,i===0?'arched':'wood',night&&i===1,clay);
   for(const sign of sides)side.box(x+sign*1.14,2.114+3.75*i,.06,.22,2.62,.19,red,'brick');
  }
  for(const y of [.41,3.89,7.68,11.307])side.box(1.083*s,y,.042,q.d-2.164,.317,.278,clay,'brick');
 }
 for(let i=0;i<3;i++){
  const z=-2.113,y=i*3.757;
  b(0,y,-1.028,q.w,.232,2.496,stone);
  for(let j=-2;j<=2;j++){
   const x=j*q.w/5;
   f.pane(x,y+1.632,z,2.322,3.037,j===0?'door':'arched',night&&j%2===0);
   arch(h,f,x,y+2.164,.111,1.578,.27,red);
   for(let k=0;k<14;k++){
    const A=k*pi/14,B=(k+1)*pi/14;
    const edge=a=>f.p(x+1.83*Math.cos(a),y+2.164+1.83*Math.sin(a),.095);
    const top=a=>f.p(x+1.83*Math.cos(a),y+3.781,.095);
    h.quad(edge(A),edge(B),top(B),top(A),0x805c51);
   }
   if(i){
    b(x,y+.976,.148,3.66,.126,.138,ink);
    b(x,y+.24,.14,3.657,.089,.092,iron);
    for(let k=-6;k<=6;k++)b(x+.24*k,y+.596,.141,.049,.771,.061,iron);
   }
  }
  for(let j=0;j<=5;j++){
   const x=(j/5-.5)*(q.w-.271);
   b(x,y+1.184,0,.632,2.409,.614,clay,'brick');
   for(const k of [.27,2.077,2.193])b(x,y+k,.021,.764,.112,.721,stone);
   b(x,y+2.886,.011,.492,1.358,.174,0x7d6860);
  }
  for(const s of sides){
   const X=s*(W-.18);
   f.rod(X,y+.29,-1.816,X,y+2.377,-1.816,.267,red);
   b(X,y+2.863,-1.05,.158,1.739,2.23,clay);
  }
  b(0,y+3.688,.063,q.w+.33,.244,.637,clay,'brick');
 }
 b(0,11.576,.076,q.w+.534,.223,.855,stone);
 // Return walls framing the narrow entrance court on Ward Road.
 for(const s of sides){
  b(s*(W-.33),.89,4.848,.514,1.83,9.883,0x826d5e,'brick');
  b(s*6.345,.936,9.635,6.862,1.94,.613,0x7b6b5f,'brick');
  b(s*6.345,1.946,9.635,6.94,.174,.724,clay,'brick');
  b(s*2.971,1.712,9.596,.78,3.462,.82,clay,'brick');
  b(s*2.971,3.494,9.596,1.064,.209,1.039,stone);
  f.ball(s*2.971,3.862,9.596,.28,night?warm:flour,night?'glow':'paint');
 }
 b(0,-.102,4.978,q.w-.9,.168,10.1,0xa29885,'marble');
 f.face(0,3.237,-1.819,4.152,.607,'OHEL   MOSHE',cream,oak);
}
function temple(h,q,night){
 const f=facade(h,q),b=f.box,wall=0xafa797,W=q.w/2;
 // Three gates, paired side chambers and a raised ridgeline. Smooth
 // changes in slope are sampled across both the rafters and the tiles.
 function sweep(x,y,z,w,d,r){
  for(const s of sides){
   const at=(u,v)=>f.p(x+u*w,y+1.02*Math.pow(u,6)+r*(1-v)**1.62,z+s*d*v);
   for(let i=-9;i<9;i++){
    const u=i/9,U=(i+1)/9;
    for(let j=0;j<4;j++)h.quad(at(u,j/4),at(U,j/4),at(U,(j+1)/4),at(u,(j+1)/4),s>0?0x595953:eaves);
    for(const v of [0,.84,1])h.rod(at(u,v),at(U,v),v===0?.152:.071,v===0?stone:slate);
    h.rod(at(u,0),at(u,.5),.066,flint);h.rod(at(u,.5),at(u,1),.066,flint);
   }
  }
  for(const s of sides){
   const a=x+s*w;
   f.rod(a,y+1+r,z,a+.337*s,y+1.873+r,z,.129,flint);
   f.ball(a+.337*s,y+1.879+r,z,.157,stone);
  }
 }
 b(0,-.176,-q.d/2,q.w,.316,q.d,wall);
 b(0,2.891,-q.d+.357,q.w,5.919,.654,wall);
 for(const s of sides){
  b(s*(W-3.68),3.014,-21.12,7.28,5.989,28.3,oak,'wood');
  for(let j=-1;j<=1;j++)sweep(s*(W-3.68),5.782,-21.12+j*9.29,3.799,4.638,1.758);
 }
 b(0,4.034,-34.34,18.582,8.055,13.016,red,'wood');
 sweep(0,7.821,-34.34,10.713,7.442,2.672);
 for(const j of [-1,0,1]){
  const x=j*10.84,y=j?5.425:7.14,w=j?4.976:6.279;
  b(x,y/2,-2.76,w*1.83,y,6.188,0xb3a492,'brick');
  sweep(x,y,-2.878,w,4.016,1.583);
  b(x,2.062,.407,5.57,4.1,.128,ink);b(x,2.04,.506,4.99,4.082,.113,maroon,'wood');
  arch(h,f,x,2.492,.617,2.76,.297,limestone);
  for(const side of sides){
   const X=x+3.772*side;
   b(X,y*.494,.59,.413,y,.464,red,'wood');
   b(X,.397,.576,.64,.824,.641,stone);
   b(X,y-.384,.715,.899,.281,.957,oak);
   b(x+side*2.714,1.218,.644,.354,2.581,.311,stone);
   h.ball(...f.p(x+side*3.144,y-1.319,1.042),.432,.586,.415,night?0xff8c49:red,night?'glow':'paint');
   f.rod(x+side*3.144,y,1.042,x+side*3.144,y-2.331,1.042,.031,gold);
   for(let a=0;a<4;a++)for(let k=0;k<4;k++)f.ball(x+side*(.38+.55*a),.694+k*.846,.6,.06,gold,'metal');
  }
 }
 f.face(0,5.963,.913,5.08,1.472,'廟 海 下',gold,ink);
}
// External view only. Storey bands and courtyard roof heights vary by wing.
function block(h,q,night){
 const g=frame(h,q),b=g.box,W=q.w/2,D=q.d/2;
 for(const s of sides){
  b(s*(W-.331),2.757,0,.656,5.73,q.d,0x786962,'brick');
  b(0,2.757,s*(D-.316),q.w,5.73,.631,0x786962,'brick');
  b(0,5.666,s*(D-.316),q.w,.233,.961,stone);
  b(s*(W-.331),5.666,0,.967,.233,q.d,stone);
  for(let j=-9;j<=9;j++){
   b(j*7.973,2.769,s*(D-.22),.65,5.723,1.036,flint,'brick');
   b(s*(W-.245),2.769,j*8.918,1.042,5.723,.659,flint,'brick');
  }
 }
 for(const [x,z,w,d,H]of courtRoofs){
  const floors=Math.round(H/3.39);
  b(x,H/2,z,w,H,d,0x7e5846,'brick');b(x,H,z,w+.638,.18,d+.678,slate);
  for(const s of sides)for(let j=0;j<floors;j++){
   const y=(j+.552)*H/floors;
   b(x,y-1.42,z+s*d*.5,w+.21,.19,.267,stone);
   for(let k=1;k<w/2.49;k++)g.pane(x-w/2+k*2.49,y,z+s*(d*.5+.094),1.267,1.825,'steel',night&&k%11===j);
   b(x+s*w*.5,y-1.42,z,.264,.19,d,stone);
   if(d>30)b(x+s*w*.5,y,z,.232,1.431,d-1.67,slate);
  }
 }
 const f=facade(h,q);
 f.box(0,3.465,.042,14.611,6.937,1.716,0x82604e,'brick');
 for(const i of [-1,0,1])f.pane(4.14*i,2.569,.963,3.636,5.09,'arched');
}


function transfer(h,q,night){
 const g=frame(h,q),f=facade(h,q),d=q.d,w=q.w,H=q.h-2.12,market=q.key==='shenMarket';
 g.box(0,H/2-.073,0,w,H+.15,d,market?0x87705a:0x965740,'brick');
 roof(h,g,w,d,H,2.12,market?slate:tile);
 for(let j=0;j<4;j++){
  const t=facade(h,q,j),L=j%2?d:w,N=Math.max(2,Math.round(L/6.65));
  for(let k=0;k<N;k++){
   const x=L*((k+.5)/N-.5);
   t.box(x-L*.5/N,H*.5,.051,.391,H,.397,stone);
   if(!j&&(market||k%2===0)){
    t.box(x,1.985,.043,L/N-.578,3.98,.154,ink);
    t.pane(x,1.689,.156,L/N-.817,3.194,market?'shop':'wood',night&&market);
   }else bay(t,x,H*.544,L/N*.716,H*.404,'factory',night&&k%4===1,clay);
  }
  coping(t,L,H-.269);
 }
 if(market){
  f.face(0,4.481,.319,6.67,.98,titles[q.key],gold,jade);
  for(const s of sides){
   f.box(s*11.917,3.811,.706,12.716,.173,1.681,red);
   for(let k=0;k<3;k++){
    f.box(s*(7.5+k*4.436),.325,.724,3.466,.734,1.093,oak,'wood');
    for(let a=-2;a<=2;a++)f.ball(s*(7.5+k*4.436)+.59*a,.814,.756,.218,[0x628345,0xdc892e,0xbd4736][k]);
   }
  }
 }
}
function depot(h,q,night){
 const f=facade(h,q),g=frame(h,q),W=q.w*.5,D=q.d*.5;
 roof(h,g,q.w,q.d,9.45,3.55,eaves,true);
 g.box(0,4.754,-D+.4,q.w,9.56,.8,0x87492f,'brick');
 g.box(0,-.092,0,q.w,.173,q.d,flint);
 for(const s of sides){
  g.box(s*(W-.495),4.718,0,.99,9.59,q.d,clay,'brick');
  const t=facade(h,q,s);
  for(let j=-7;j<=7;j++){
   bay(t,j*6.801,5.086,4.362,5.327,'factory',night&&j%3===0,stone);
   t.box(j*6.801-3.31,4.723,.06,.591,9.4,.559,stone);
  }
 }
 for(let k=0;k<=3;k++){
  const x=q.w*(k/3-.5);
  f.box(x,4.682,.051,.991,9.48,.977,stone);
  if(k===3)break;
  for(const s of sides)g.box(x+q.w/6+.716*s,.052,0,.093,.108,q.d-.235,iron,'metal');
 }
 f.box(0,8.158,0,q.w,2.512,.815,clay,'brick');
 f.face(0,8.456,.475,12.334,1.32,titles.depot,cream,jade);
 for(let k=-4;k<=4;k++){
  g.box(0,7.021,k*11.14,q.w-.323,.347,.294,iron);
  for(const s of sides){
   g.rod(s*13.52,7.185,k*11.14,0,12.667,k*11.14,.177,iron);
   g.ball(s*4.419,6.611,k*11.14,.229,night?warm:cream,night?'glow':'paint');
  }
 }
 if(!h.root||typeof document==='undefined')return;
 for(const i of [-1,0,1]){
  const car=eraVehicle('tram',i+2,false,['英电7','英电8','联运4'][i+1]);
  car.position.set(...g.p(i*q.w/3,.116,D-7.411-(i+1)*3.718));
  car.rotation.y=q.angle;h.root.add(car);
 }
}
function mansion(h,q,night){
 const H=q.h,F=Math.round(H/3.956),w=q.w;
 const shop=['rice','herbs','pastry'].includes(q.key);
 const f=shell(h,q,H,shop?0x967a65:q.key==='station'?0x8d4d3b:0xac684d,night);
 const n=2*Math.floor(w/7.43)+1,L=w/n;
 for(let k=0;k<n;k++){
  const x=(k-(n-1)/2)*L;
  for(let j=0;j<F;j++){
   const entrance=!j&&(Math.abs(x)<1||shop),y=H*(j+.548)/F;
   const width=L*.659;
   bay(f,x,entrance?1.649:y,width,entrance?3.284:2.139,entrance?(x===0?'door':'shop'):'arched',night&&(j===0||k%5===1),stone);
   if(!entrance)arch(h,f,x,y+.381,.121,width*.508,.187,limestone,10);
  }
  f.box(x-L*.494,H/2,.124,.382,H,.309,limestone);
 }
 for(let j=1;j<=F;j++)coping(f,w,j*H/F-.344);
 if(titles[q.key])f.face(0,3.953,.481,Math.min(w-.438,10.47),1.068,titles[q.key],shop?gold:cream,shop?maroon:jade);
 if(!shop){
  for(const s of sides)f.box(3.137*s,2.33,.394,.497,4.55,.75,limestone);
  f.box(0,4.617,.586,7.58,.169,1.816,stone);
 }
}
function ground(h,q){
 const f=frame(h,q),b=f.box;
 b(0,-.106,0,q.w,.121,q.d,0xad956d);
 for(const j of [-1,0,1]){
  const d=j*30.67;
  for(const s of sides){
   b(s*8.61,-.017,d,.045,.025,24.1,flour);
   b(0,-.016,d+11.98*s,17.29,.027,.053,flour);
   b(0,3.142,d+11.57*s,3.768,.148,.169,slate);
   f.rod(0,0,d+12.754*s,0,3.632,d+12.754*s,.129,iron);
   b(0,3.515,d+11.924*s,1.657,1.139,.151,cream);
   b(0,3.138,d+11.523*s,.676,.049,.659,red);
  }
  b(0,-.017,d,17.245,.021,.047,flour);
 }
}
export function waysideFronts(h,lots,night){
 for(const q of lots){
  switch(q.key){
   case 'lane':case 'store':case 'gable':attached(h,q,night);break;
   case 'eastSea':case 'broadStage':cinemas(h,q,night);break;
   case 'ohel':synagogue(h,q,night);break;
   case 'shrine':temple(h,q,night);break;
   case 'chusan':case 'terrace':terraces(h,q,night);break;
   case 'compound':block(h,q,night);break;
   case 'playing':ground(h,q);break;
   case 'depot':depot(h,q,night);break;
   case 'shenMarket':case 'shed':transfer(h,q,night);break;
   default:mansion(h,q,night);
  }
 }
}


// Low, geometric parterres rather than the modern memorial wall.
export function chusanGarden(h,gate){
 const {walk,u,v,entrance}=gate;
 for(const [k,bed] of walk.beds.entries()){
  for(let i=0;i<8;i+=2){
   const a=bed[i],b=bed[i+1],dx=bed[(i+2)%8]-a,dz=bed[(i+3)%8]-b;
   const yaw=Math.atan2(-dz,dx),w=Math.hypot(dx,dz);
   h.box(a+dx/2,.091,b+dz/2,w,.286,.165,stone,'paint',yaw);
   for(let j=0;j<13;j++){
    const t=(j+.5)/13;
    h.ball(a+dx*t,.321,b+dz*t,.578,.289,.496,(j+k)%3?0x395030:0x4a6231,'paint',6);
   }
  }
  const x=.5*(bed[4]+bed[0]),z=.5*(bed[5]+bed[1]);
  for(let i=0;i<43;i++){
   const r=Math.sqrt(i)*.452,t=i*2.399;
   h.ball(x+r*Math.cos(t),.135,z+r*Math.sin(t),.578,.243,.55,0x3e5b2e,'paint',7);
   h.ball(x+r*Math.cos(t),.362,z+r*Math.sin(t),.237,.101,.224,i%3===0?gold:k%2?maroon:cream,'paint',6);
  }
 }
 // The entry walk is near the western edge, opposite Chusan Road.
 // Fit a narrow border there and a return walk round the larger beds.
 const at=(d,l)=>[entrance.x+d*u+v*l,entrance.z+d*v-u*l];
 const yaw=Math.atan2(u,v);
 function strip(d,l,w,len,y=.012){
  const [x,z]=at(d,l);h.box(x,y-.056,z,w,.112,len,0xac987d,'paint',yaw);
 }
 strip(24.2,0,4.796,48.6);
 for(const d of [1.24,47.202])strip(d,25.273,46,2.517,.017);
 strip(24.21,48.167,2.79,47.889,.015);
 for(const [d,l,count,dx,dz]of [[.5,-3.982,45,1.152,0],[1,51.826,43,1.17,0],
   [51.766,-4,48,0,1.137],[2.743,4.1,39,0,1.078]]){
  for(let i=0;i<count;i++){
   const [x,z]=at(d+dx*i,l+dz*i);
   const k=Math.sin(18.41*i+dx);
   h.ball(x,.33,z,.917,.459+k*.083,.953,i%3?0x536e3b:0x426334,'paint',8);
   h.ball(x+.41*k,.569,z+.357*Math.cos(i*9.64),.552,.289+.08*k,.54,
    i%5===2?0x677f38:i%2?0x557039:0x455e2c,'paint',7);
   if(i%3===1)h.ball(x+.41*k,.841,z+.357*Math.cos(i*9.64),.142,.118,.143,i%2?0xf1c67f:cream);
  }
 }
 for(const d of [4,24,42])for(const s of sides){
  const x=entrance.x+u*d+v*2.88*s,z=entrance.z+v*d-u*2.88*s;
  h.rod([x,0,z],[x,3.31,z],.069,jade);
  h.ball(x,3.534,z,.217,.335,.217,cream,'glow',9);
 }
 const f=frame(h,{x:entrance.x,z:entrance.z,angle:Math.atan2(-u,-v),a:-v,b:u});
 f.face(-3.749,1.506,1.641,2.841,.593,'園 公 山 舟',cream,jade);
 for(const x of [-4.794,-2.686])f.rod(x,-.077,1.638,x,1.507,1.638,.079,jade);
}


// The repeated bays are flats, not twenty identical detached villas.
// Two arches per unit, a recessed stair door and a continuous gallery.
// https://fgj.sh.gov.cn/yxlsjzcs/20200414/b9946bf8508e4b9689671fcd4146bb86.html
function terraces(h,q,night){
 const g=frame(h,q),f=facade(h,q),back=facade(h,q,2),width=q.w/q.units;
 const span=width/2,r=span/2-.222,n=12;
 g.box(0,5.308,-.853,q.w,10.807,q.d-1.706,0x776c64,'brick');
 roof(h,g,q.w,q.d,10.74,1.74,eaves);
 for(const s of sides){
  const side=facade(h,q,s);
  side.box(.85*s,5.338,.033,q.d-1.7,10.73,.069,0x776b60,'brick');
  for(const j of [1,2,3]){
   side.box(.85*s,j*3.481,.166,q.d-1.64,.231,.239,clay);
   for(const sign of sides)bay(side,sign*2.772,j*3.454-1.474,1.565,2.13,'sash',false,clay);
  }
 }
 for(let j=0;j<3;j++){
  const y=3.534*j,peak=j===2;
  f.box(0,y-.041,-.768,q.w,.192,2.06,stone);
  f.box(0,y+3.366,.062,q.w,.369,.468,clay,'brick');
  back.box(0,y+3.36,.061,q.w,.247,.228,clay,'brick');
  for(let i=0;i<q.units*2;i++){
   const x=(i+.5)*span-q.w/2,post=x-span/2;
   const H=peak?1.91:2.47,R=peak?1.291:.731;
   const pt=(a,k=.0)=>f.p(x+(r+k)*Math.cos(a*pi/n),y+H+(R+k)*Math.sin(a*pi/n),.125+k*.076);
   for(let m=0;m<n;m++){
    h.quad(pt(m),pt(m+1),pt(m+1,.186),pt(m,.186),red);
    h.quad(pt(m,.186),pt(m+1,.186),f.p(x+(r+.186)*Math.cos((m+1)*pi/n),y+3.446,.074),
     f.p(x+(r+.186)*Math.cos(m*pi/n),y+3.446,.074),clay);
   }
   f.box(post,y+.5*H,-.038,.431,H,.329,clay,'brick');
   for(const Y of [.114,H-.113])f.box(post,y+Y,.032,.571,.193,.482,0x8c4d37);
   f.pane(x,y+1.447,-1.691,r*1.413,2.764,j===0&&i%2===0?'door':'wood',night&&(i*7+j*3)%11<4);
   bay(back,x,y+1.711,r*1.29,2.162,'sash',night&&(i+j)%5===2,clay);
   if(j){
    for(const Y of [.242,1.039])f.box(x,y+Y,.083,span-.398,.079,.097,iron);
    for(let k=-4;k<=4;k++)f.box(x+r*k*.21,y+.641,.062,.047,.819,.066,iron);
   }
  }
  f.box(q.w/2-.097,y+1.399,0,.324,2.891,.387,red);
 }
 coping(f,q.w,10.648);
 for(let j=1;j<q.units;j+=3){
  const x=j*width-q.w/2;
  f.rod(x,.12,.413,x,10.603,.413,.067,slate);
 }
}
