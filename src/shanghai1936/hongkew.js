import {kit,finish,sides,polygon,glass,door,arch,balusters} from './nanking-street.js';
import {rowPlan,tank} from './hongkew-plan.js';
const pi=Math.PI,two=[-1,1],brick=0x904936,tile=0x823723,bluestone=0x655e56,
 gold=0xc19a52,pale=0xcaba9c,ivory=0xf3dfb8,ash=0xada492,red=0x9a3122,
 wood=0x613520,iron=0x242726,blue=0x254756,jade=0x305047,slate=0x454b48;
function rectangle(h,x,z,W,D,H,col,fn){
 h.box(x,H/2-.04,z,W,H+.08,D,col);
 if(fn)sides(h,[[x-W/2,z-D/2],[x+W/2,z-D/2],[x+W/2,z+D/2],[x-W/2,z+D/2]],fn);
}
function roof(h,x,z,w,d,y,Y,c){
 for(const s of two)h.quad([x-w/2,y,z+s*d/2],[x+w/2,y,z+s*d/2],[x+w/2,Y,z],[x-w/2,Y,z],c);
 h.box(x,Y,z,w+.11,.211,.22,c);
 for(const s of two){
  const u=x+s*w/2;
  h.quad([u,y,z-d/2],[u,y,z+d/2],[u,Y,z],[u,Y,z],bluestone);
 }
}
function sash(w,x,y,width,H,lit,depth=.059){
 w.pane(x,y,depth,width+.16,H+.19,wood);
 w.pane(x,y,depth+.024,width,H,lit?0xe5b578:0x344143,lit);
 w.pane(x,y+.304*H,depth+.039,width,H*.27,lit?ivory:0x63726d,lit);
 for(const t of [-.25,0,.25])w.pane(x+t*width,y,depth+.058,.061,H,wood);
 w.pane(x,y+.16*H,depth+.059,width,.063,wood);
 w.box(x,y-H*.5-.122,depth+.068,width+.37,.142,.297,pale);
}
function tinyGarden(h,x,z,doorNo){
 const b=h.box;
 b(x-1.052,.791,z,2.731,1.651,.171,0xbfb196);
 b(x+2.14,.798,z,.571,1.69,.191,brick);
 b(x+1.055,.865,z,1.56,1.821,.126,iron);
 for(const u of [.252,1.864]){
  b(x+u,.97,z,.311,2.03,.312,brick);
  b(x+u,2.02,z,.383,.131,.388,pale);
  b(x+u,2.129,z,.306,.089,.317,ash);
 }
 b(x-1.155,1.641,z,2.729,.142,.315,ash);
 b(x+1.006,1.536,z+.077,.035,.128,.039,gold);
 b(x+.227,1.628,z+.165,.256,.146,.017,jade);
 if(doorNo===9||doorNo===6){
  h.sign(x+.227,1.628,z+.178,.216,.126,String(doorNo),ivory,jade);
  for(let j=0;j<6;j++)h.ball(x-1.213+.497*Math.sin(j),1.692+j*.117,z-.514,.481,.439,.479,0x3d5429,'paint',6);
  b(x-1.299,1.887,z-.578,.096,2.724,.081,wood);
 }
}
function rows(h,q,night){
 const [,count,n,step,pitch,D]=rowPlan(q.key);
 const dalu=q.key==='dalu',grey=q.key==='chingyun',y=dalu?9.84:9.325;
 for(let j=0;j<count;j++){
  const z=q.d/2-step*(j+.5)-(dalu?1.77:1.06),N=n-(grey&&j===0?1:0),W=N*pitch;
  const v=z+D/2;
  h.box(0,-.084,v+(dalu?3.469:2.716),W+.374,.12,dalu?4.558:3.922,0x968877);
  rectangle(h,0,z,W,D,y,dalu?brick:j%2?bluestone:0x73675d,(w,i)=>{
   const front=i===2,side=i%2===1;
   const c=side?3:N,dx=w.length/c;
   for(let l=0;l<3;l++){
    w.box(0,.408+l*y/3,.063,w.length,.154,.166,dalu?pale:brick);
    for(let k=0;k<c;k++){
     const x=(k+.5-c/2)*dx,Y=1.756+l*y/3,lit=night&&(j*5+i+k*3+l*7)%13<3;
     if(!front){glass(w,x,Y,.086,side?1.127:1.649,1.488,lit,2);continue;}
     if(!l){
      w.box(x+1.077,1.361,.131,1.41,2.765,.264,iron);
      w.box(x+1.077,1.187,.289,1.188,2.311,.061,wood);
      for(const u of two)w.box(x+1.078+u*.716,1.442,.223,.187,2.944,.314,dalu?ash:pale);
      if(!dalu&&k%2===0)arch(w,x+1.077,2.699,.786,.376,false);
      else{
       w.box(x+1.08,2.956,.285,1.94,.206,.578,pale);
       for(const s of two)w.line([x+1.081,3.393,.324],[x+1.08+s*.928,3.02,.315],.09,ash);
      }
      if(dalu)tinyGarden(h,x,v+1.171,10*j+N-k);
     }
     sash(w,x-(l?.08:.954),Y,l?3.292:2.11,l?1.98:1.747,lit);
     if(l===2&&dalu){
      w.box(x,Y-.981,.495,3.471,.182,1.117,ash);
      for(let k=-4;k<=4;k++)w.box(x+k*.376,Y-.529,.972,.049,.789,.044,iron);
      for(const h of [.135,.816])w.box(x,Y-1.014+h,.98,3.373,.075,.075,iron);
     }
    }
   }
   if(side)return;
   for(let m=0;m<=N;m++){
    const u=(m-N/2)*dx;
    w.box(u,y/2,.091,.266,y,.249,dalu?0x713528:brick);
    if(m%2===0)w.box(u+.114,y/2,.246,.082,y,.103,slate);
   }
  });
  if(dalu){
   const u=W/2+.142;
   h.box(u,3.089,v-1.991,.192,.766,3.743,ash);
   h.sign(u+.102,3.099,v-1.991,3.579,.581,'弄'+('一二三四五六'[j])+'　村 新 陸 大',ivory,jade,pi/2);
   if(!j){
    h.box(0,.702,64.471,W,1.566,.227,0xb29a7c);
    h.box(0,1.514,64.471,W+.267,.146,.342,ash);
    for(let k=0;k<=N;k++){
     const X=(k-N/2)*pitch;
     h.box(X,.738,64.477,.328,1.724,.339,brick);
     h.box(X,1.615,64.477,.42,.113,.431,ash);
     if(k<N&&k%3!==1)for(let i=0;i<6;i++)h.ball(X+1.077+.523*i,1.555+.226*Math.sin(i+k),65.51,.801,.849,.7,i%3?0x405b37:0x596332,'paint',6);
    }
   }
  }
  roof(h,0,z,W+.317,D+.71,y,q.h,dalu?tile:slate);
  for(let i=0;i<N-1;i+=3)h.box((i+1-N/2)*pitch,q.h-.163,z+.467,.451,1.459,.559,brick);
 }
}
// Low, slatted sun blind and lettering above the lattice windows after
// the archival view. No replica of the modern exhibition's shop sign.
function books(h,q,night){
 const Y=7.536;
 rectangle(h,0,0,q.w,q.d,Y,0xb3a191,(w,i)=>{
  const n=i%2?3:4,L=w.length;
  for(let j=0;j<n;j++){
   const x=((j+.5)/n-.5)*L;
   sash(w,x,5.527,2.641,2.591,night&&j%3===0);
   if(i!==2)sash(w,x,1.97,2.211,1.961,false);
  }
  if(i!==2)return;
  balusters(w,4.096,1.046,L+.18);
  for(const x of [-7.362,-4.251,0,4.241,7.351]){
   w.box(x,1.673,.074,Math.abs(x)>7?2.091:2.924,3.302,.184,wood);
   if(x===0)door(w,0,2.944,.156,2.692);
   else{
    glass(w,x,1.945,.207,Math.abs(x)>7?1.762:2.665,2.311,night,5);
    for(let j=0;j<3;j++)w.box(x,1.007+.509*j,.298,Math.abs(x)>7?1.841:2.65,.061,.122,wood);
   }
  }
  w.box(0,3.65,.706,L+.338,1.154,.641,wood);
  w.label(0,3.668,1.051,9.457,.967,'店　書　山　内',ivory,iron);
  for(const u of two){
   w.box(u*2.077,1.641,.284,.891,3.357,.311,pale);
   const word=u===1?'新 刊 書 籍':'圖 畫 雜 誌';
   [...word.replaceAll(' ','')].forEach((l,j)=>w.label(u*2.077,2.733-.604*j,.458,.528,.541,l,iron,ivory));
   w.label(u*4.729,4.912,1.106,5.512,.595,'店 書 山 内',iron,ivory);
  }
  for(let j=0;j<39;j++)w.box((j-19)*.43,3.012,.643,.432,.221,1.484,j%2?0xd9c599:pale);
  w.box(0,7.425,.29,L+.51,.354,.782,wood);
 });
 roof(h,0,0,17.826,13.581,Y,q.h,tile);
 for(let j=-1;j<=1;j++){
  const x=j*5.43;
  rectangle(h,x,3.913,2.028,2.94,8.644,0x947864);
  h.box(x,8.112,5.418,1.536,.917,.079,blue);
  roof(h,x,3.932,2.39,3.216,8.644,9.434,tile);
 }
}

function shop(h,q,night){
 const b=h.box;
 rectangle(h,0,0,q.w,q.d,11.603,0x9c7258,(w,i)=>{
  const span=w.length/4;
  for(let j=0;j<4;j++){
   const x=span*(j-1.5);
   for(const y of [5.756,9.611]){
    sash(w,x,y,2.716,2.495,night&&(y<8||j===0));
    w.box(x,y+1.365,.116,2.913,.231,.364,ivory);
   }
   if(i>0&&j===1)door(w,x,3.088,.166,2.457);
   else glass(w,x,1.86,.124,span*.79,2.461,night&&i!==0,5);
   w.box(x-span*.499,5.806,.133,.343,11.624,.305,pale);
  }
  if(i===2){
   w.label(0,7.357,.455,10.818,.972,'館 啡 咖 啡 公',ivory,red);
   w.label(0,3.532,.237,8.93,.62,'頭 罐　 果 糖　 貨 洋',ivory,jade);
   for(let j=0;j<40;j++)w.box((j-19.5)*.453,3.106,.85,.458,.192,1.717,j%2?pale:tile);
   w.label(7.669,7.996,.641,2.812,.746,'CAFÉ',gold,jade);
  }
  for(const y of [3.87,7.411,11.459])w.box(0,y,.182,w.length+.63,.291,.435,pale);
 });
 roof(h,0,0,q.w+.61,q.d+.781,11.609,12.892,slate);
 b(-3.601,12.218,.572,.723,2.176,.687,brick);
}
// Four curved ridges and bracketing around each of the two eaves.
function eaves(h,x,z,r,d,y,H){
 const around=(i,t)=>{
  const k=.975-t*.976;
  return [x+r*(i===0||i===3?-k:k),y+H*(.2*t+.8*t*t),z+d*(i<2?-k:k)];
 };
 for(let i=0;i<4;i++){
  const p=(a,t)=>{
   const A=around(i,t),B=around((i+1)%4,t);
   return [A[0]+a*(B[0]-A[0]),A[1]+.636*(1-t)*Math.abs(2*a-1)**5,A[2]+a*(B[2]-A[2])];
  };
  for(let m=0;m<16;m++){
   const u=m/16,v=u+1/16;
   for(let j=0;j<5;j++){
    const t=j/5;
    h.quad(p(u,t),p(v,t),p(v,t+.2),p(u,t+.2),m%2?0x425458:0x48575b);
    if(!m)h.rod(p(0,t),p(0,t+.2),.111,slate);
   }
   h.rod(p(u,0),p(v,0),.106,jade);
  }
 }
}
function hongde(h,q,night){
 const b=h.box;
 rectangle(h,0,-2.193,25.49,26.81,10.71,0x6c6961,(w,i)=>{
  const n=i%2?7:6,span=w.length/n;
  for(let j=0;j<n;j++){
   const x=(j+.5-n/2)*span;
   for(const y of [1.988,6.79])glass(w,x,y,.089,span*.607,y<4?1.755:4.298,night&&i%2,4);
   w.box(x-span*.5,5.356,.098,.56,10.72,.291,ash);
  }
  for(const y of [.463,3.608,9.202])w.box(0,y,.164,w.length+.41,.271,.314,jade);
 });
 roof(h,0,-2.19,26.71,28.36,10.663,14.429,slate);
 for(let s of two){
  const x=8.398*s;
  rectangle(h,x,11.49,7.67,5.668,8.759,red,(w,i)=>{
   if(i!==2)return;
   for(const j of [-1,0,1]){
    glass(w,j*2.311,4.75,.111,1.802,3.512,night,4);
    h.cyl(x+j*2.311,4.23,14.913,.19,8.616,red);
   }
   for(const y of [7.619,8.054,8.469])w.box(0,y,.407,8.166,.368,1.166,y<8?blue:jade);
  });
  eaves(h,x,11.697,4.654,4.256,8.586,3.436);
 }
 rectangle(h,0,11.387,8.533,8.6,16.812,0x696b64,(w,i)=>{
  const front=i===2;
  for(let j=-1;j<=1;j++){
   for(const y of [6.19,11.731])sash(w,j*2.105,y,1.328,3.798,night);
   if(front)arch(w,j*2.119,2.307,.998,.231,true);
  }
  for(let s of two)w.box(s*3.836,7.143,.149,.239,14.28,.34,red);
  if(front){
   door(w,0,2.837,.347,2.014);
   w.label(0,8.761,.412,4.348,.917,'堂 德 鴻',gold,jade);
  }
 });
 rectangle(h,0,11.327,5.407,5.407,19.767,iron);
 for(const [r,y,Y]of [[5.719,14.407,5.047],[4.781,19.194,4.622]]){
  for(const i of two)for(const j of two)h.cyl(i*(r-1.136),y-2.103,11.342+j*(r-1.163),.253,4.61,red);
  for(const s of two){
   for(let k=-3;k<=3;k++){
    const x=k*r*.239,z=11.331+s*(r-1.024);
    b(x,y-.981,z,.473,.577,.552,blue);
    b(x,y-.658,z,.817,.197,1.082,jade);
    b(x,y-.442,z,.252,.297,1.193,gold);
   }
   b(0,y-.188,11.331+s*(r-.838),2*r-.79,.34,.792,red);
   b(s*(r-.856),y-.188,11.331,.792,.34,2*r-.76,red);
  }
  eaves(h,0,11.331,r,r,y,Y);
 }
 b(0,24.636,11.331,.116,2.848,.113,iron);
 b(0,25.237,11.331,1.375,.128,.12,iron);
}
// The 1924 building remained after the college left. The stepped
// parapet, recessed porch, pair of canted bays and masonry bands
// follow the restored exterior in the district archive, figures 3–4.
// https://www.shhk.gov.cn/xwzx/002008/002008040/20221031/bd8cb3ee-198a-431a-adf7-781e9fc5185d.html
function academy(h,q,night){
 const b=h.box,limestone=0xcac1ae,grey=0x837e76,orange=0xa85830,base=6.5;
 rectangle(h,0,-1.5,q.w,16,8.172,grey,(w,i)=>{
  if(i===2)return;
  const n=i%2?5:8;
  w.box(0,2,.03,w.length,4,.134,orange);
  for(let j=0;j<n;j++)for(const y of [2.346,6.062]){
   const x=((j+.5)/n-.5)*w.length;
   sash(w,x,y,1.621,1.908,night&&i===1&&j===1&&y>5,.155);
   w.box(x,y+1.121,.25,2.085,.217,.384,limestone);
  }
  w.box(0,4.112,.126,w.length,.223,.284,ash);
 });
 // The upper floor is set back behind the high cornice.
 rectangle(h,0,-3.5,22,11.5,11.703,grey,w=>{
  const n=Math.round(w.length/3.67);
  for(let j=0;j<n;j++)glass(w,((j+.5)/n-.5)*w.length,9.966,.082,1.535,1.587,false);
 });
 b(0,11.714,-3.5,22.653,.319,12.027,ash);
 for(const y of [7.996,8.201,8.965])b(0,y,-1.38,q.w+.49,.137,16.65,limestone);
 b(0,8.047,-1.363,q.w,.173,16.03,grey);
 b(0,8.529,6.351,q.w,.851,.57,ash);
 // Two-storey centre. Entrance stairs curve toward the courtyard.
 for(let i=0;i<5;i++)h.cyl(0,.074*i,6.901,3.354-.198*i,.176,limestone,'paint',40);
 b(0,.494,6.972,4.632,.293,1.835,limestone);
 b(0,2.161,6.544,4.614,3.771,.21,iron);
 for(const s of two){
  b(s*.676,1.882,6.687,1.306,2.496,.187,wood);
  b(s*.676,2.288,6.791,1.105,1.348,.05,blue);
  for(let i=-1;i<=1;i++)b(s*.676+.331*i,2.288,6.833,.056,1.404,.043,wood);
  b(s*.126,1.676,6.871,.069,.257,.046,gold);
  h.cyl(s*1.93,2.033,7.723,.192,3.556,limestone);
  for(const y of [.508,3.547])h.cyl(s*1.93,y,7.723,.284,.326,ash);
  for(let i=0;i<17;i++)b(s*2.607,.306+.506*i,7.189,.774,.477,1.759,limestone);
  b(s*2.607,8.664,7.152,.771,1.365,1.72,limestone);
  for(const y of [4.371,8.034,9.416])b(s*2.607,y,7.199,.989,.264,1.952,ash);
 }
 b(0,4.116,7.271,4.504,.811,1.886,ash);
 b(0,4.498,7.387,4.917,.154,1.991,limestone);
 b(0,5.961,7.16,4.605,3.087,1.31,grey);
 b(0,8.607,7.158,4.45,1.299,1.536,limestone);
 b(0,9.275,7.158,4.71,.197,1.728,ash);
 for(let j=-1;j<=1;j++)for(let k=0;k<3;k++){
  const x=j*1.112+k*.313-.313;
  b(x,6.307,7.856,.296,1.738,.13,wood);
  b(x,6.307,7.935,.234,1.552,.051,night?0xdaba7e:blue);
  b(x,6.752,7.978,.283,.073,.036,wood);
 }
 for(let j=-5;j<=5;j++){
  b(j*.276,4.932,7.907,.106,.731,.221,iron);
  b(j*.308,8.64-.266*Math.cos(j*.451),7.994,.231,.238,.179,ash);
 }
 for(const s of two){
  const X=s*5.04;
  b(X,2,6.52,3.85,4.16,.232,orange);
  b(X,6.116,6.677,1.69,2.523,.211,wood);
  b(X,6.201,6.809,1.363,2.024,.109,blue);
  b(X,7.39,6.897,2.08,.251,.536,limestone);
  const P=[[X-1.83,base],[X+1.83,base],[X+1.83,7.824],[X+1.058,8.631],[X-1.058,8.631],[X-1.83,7.824]];
  polygon(h,P,4.13,ash);
  sides(h,P,(w,i)=>{
   if(!i)return;
   w.box(0,1.958,-.065,w.length+.044,4.215,.153,orange);
   for(const y of [.304,4.171,4.991])w.box(0,y,.051,w.length+.196,y===.304?.705:.212,.281,ash);
   if(i%2){
    sash(w,0,2.327,w.length*.79,1.848,night&&s<0);
    w.box(0,3.419,.152,w.length*.94,.253,.358,limestone);
   }
   const n=Math.ceil(w.length/.336);
   for(let j=0;j<n;j++){
    const x=w.length*((j+.5)/n-.5);
    for(const [y,d] of [[4.54,.109],[4.62,.173]])w.box(x,y,.038,d,d===.109?.753:.268,d,limestone);
   }
   w.box(-w.length/2,4.616,0,.233,1.183,.257,limestone);
  });
  b(10.217*s,1.909,6.558,6.909,3.997,.191,orange);
  for(let j=0;j<2;j++){
   const x=s*(8.47+j*3.369);
   sides(h,[[x+1.52,6.704],[x-1.52,6.704]],(w,i)=>{
    if(i)return;
    if(j===1&&s>0){door(w,0,2.649,.198,1.931);arch(w,0,2.604,1.049,.369,false);}
    else sash(w,0,1.954,1.709,1.84,false);
    sash(w,0,6.222,1.828,1.833,false);
    w.box(0,7.306,.144,2.114,.187,.31,limestone);
   });
  }
  for(let i=0;i<9;i++)h.ball(s*(5.68+.791*i),.341,9.195,.629,.597,.586,i%2?0x556436:0x3e4c29,'paint',7);
 }
}
function school(h,q,night){
 const W=51,D=15,Z=-35;
 rectangle(h,0,Z,W,D,10.872,brick,(w,i)=>{
  const n=i%2?5:13,d=w.length/n;
  for(let j=0;j<n;j++)for(let l=0;l<3;l++){
   const x=d*((j+.5)-n*.5),y=1.916+3.541*l;
   if(i===2&&!l&&Math.abs(x)<.2)door(w,x,2.81,.16,2.882);
   else sash(w,x,y,d*.613,2.089,night&&l===1&&j%4===2);
  }
  for(const y of [.474,3.504,7.004,10.708])w.box(0,y,.139,w.length+.56,.243,.372,ash);
 });
 roof(h,0,Z,W+1.02,D+1.107,10.915,q.h,tile);
 rectangle(h,-20,4,11.354,52,7.23,brick,(w,i)=>{
  const N=i%2?14:3;
  for(let j=0;j<N;j++)for(let y of [2.079,5.792])glass(w,(j+.5-N*.5)*w.length/N,y,.145,2.184,1.926,false,3);
 });
 roof(h,-20,4,12.189,53,7.213,8.008,tile);
 h.box(6,-.117,5,37,.089,59,0xad956f);
 for(const s of two){
  h.box(29*s,1.164,0,.311,2.353,105,brick);
  h.box(15.924*s,1.178,52.22,26.217,2.362,.297,brick);
  h.box(2.86*s,1.496,52.254,.62,3.013,.626,ash);
 }
}
function cherry(h,q,night){
 for(let i=0;i<11;i++)for(let s of two){
  const x=s*10.592,z=(i-5)*15.246;
  rectangle(h,x,z,12.37,12.163,6.773,i%3?pale:0xba9b7c,(w,j)=>{
   for(const u of [-3,0,3]){
    sash(w,u,4.924,1.639,1.897,night&&i%4===0&&u===0);
    if(!u)door(w,u,2.833,.188,1.713);
    else sash(w,u,1.799,1.699,1.942,false);
   }
   if(j===2)balusters(w,3.275,1.186,5.439);
  });
  roof(h,x,z,13.055,13.371,6.768,9.679,tile);
 }
}
// Lawn and a clear walk around the tank, with a break in the bamboo
// screening at the entrance. Keep the east and west decks accessible.
function baths(h,q,night){
 const b=h.box,{u:x,w:W,d:D}=tank,rail=0x37524c,coping=0xe2d9b9;
 b(0,-.185,0,q.w,.138,q.d,0x657941);
 for(const s of two){
  b(x+s*(W/2+2.25),-.143,0,4.5,.149,D+9,0xbca98a);
  b(x,-.143,s*(D/2+2.25),W,.149,4.5,0xbca98a);
  b(x+s*(W/2+.24),-.039,0,.48,.063,D+.96,coping);
  b(x,-.039,s*(D/2+.24),W,.063,.48,coping);
  for(let i=-12;i<=12;i++)b(x+s*(W/2+2.46),-.067,i*2.24,3.92,.011,.026,ash);
  // Two separate entrances on the west; sheltered gallery facing water.
  const v=17.43*s;
  rectangle(h,-23.16,v,8.16,26.73,3.418,0xe4d7af,(w,i)=>{
   if(!(i%2))return;
   for(let j=-3;j<=3;j++){
    if(j)glass(w,j*3.537,2.02,.093,2.372,1.16,night&&j%2===0,4);
    else w.box(0,1.314,.081,1.93,2.667,.221,jade);
   }
  });
  roof(h,-21.6,v,12.53,28.01,3.428,5.769,tile);
  for(let j=-4;j<=4;j++){
   const z=v+j*3.26;
   b(-16.434,1.652,z,.251,3.58,.251,coping);
   b(-16.434,.393,z,.436,.974,.436,ash);
   for(const a of two)h.rod([-16.434,2.797,z],[-16.434,3.401,z+.726*a],.082,rail);
  }
  b(-16.434,3.378,v,.32,.283,27.463,coping);
  h.sign(-18.895,2.923,v,3.58,.493,s===1?'室 衣 更 女':'室 衣 更 男',ivory,jade,pi/2);
  for(const y of [.47,1.353]){
   b(0,y,s*42.1,62.44,.088,.082,wood);
   for(const k of two)b(s*31.17,y,k*22.38,.082,.088,39.41,wood);
  }
  for(let j=0;j<159;j++){
   const z=-42+j*.531;
   if(s>0||Math.abs(z)>2.68)b(s*31.2,.825,z,.141,1.87+.115*Math.sin(j),.271,j%3?0x937242:0xa4884c);
   if(j<118)b(-31+j*.53,.825,s*42.14,.26,1.856+.124*Math.cos(j),.143,j%5?0x967549:0x7c6135);
  }
  b(-31,1.859,s*2.865,.63,3.851,.586,ash);
  b(-31,3.816,s*2.865,.835,.194,.873,coping);
  h.ball(-31,4.151,s*2.865,.273,.284,.273,ivory,night?'glow':'paint',8);
  // Stainless handrails at four recessed ladders.
  for(const v of [-19.32,20.46])for(const k of two){
   const z=v+k*.402,u=x+s*W/2;
   for(const a of [-.33,.549])h.rod([u+s*a,-.08,z],[u+s*a,.656,z],.034,rail);
   h.rod([u-s*.33,.656,z],[u+s*.549,.656,z],.038,rail);
  }
 }
 b(-31,3.319,0,.235,.796,5.351,jade);
 h.sign(-31.128,3.305,0,4.87,.627,'池 泳 游 局 部 工',ivory,jade,-pi/2);
 for(let k=-2;k<=2;k++){
  const X=x+3.81*k;
  for(let j=0;j<28;j++){
   const z=(j-13.5)*1.901;
   b(X,-.041,z,.065,.061,1.891,j<3||j>24?red:ivory);
   h.ball(X,-.018,z,.094,.094,.146,j%2?ivory:red,'paint',6);
  }
  for(const s of two)b(X,-.005,s*26.932,.068,.031,.449,rail);
 }
 for(const s of two){
  for(const z of [-29.4,-27.4])b(x+s*1.368,1.717,z,.286,3.546,.323,ash);
  for(const z of [-28.9,-27.31,-25.2])b(x+s*1.593,4.016,z,.076,1.159,.076,rail);
  for(const y of [3.87,4.59])b(x+s*1.595,y,-27.008,.075,.065,4.073,rail);
  b(x+s*1.06,1.716,-30.228,.073,3.556,.072,rail);
 }
 for(let j=0;j<13;j++)b(x,.241+j*.266,-30.218,2.164,.064,.071,rail);
 b(x,3.411,-27.517,3.354,.252,5.716,coping);
 b(x-5.519,.678,-27.751,.699,1.479,1.581,rail);
 b(x-5.519,1.421,-26.292,.681,.127,4.981,coping);
 for(let j=0;j<=18;j++){
  const slide=(k,s,y=0)=>[20.16-k*.346,.166+2.178*(1-k/19)**1.72+y,15.72+s*.678];
  h.quad(slide(j,-1),slide(j,1),slide(j+1,1),slide(j+1,-1),0x9ab3ab);
  for(const s of two)h.quad(slide(j,s),slide(j,s,.271),slide(j+1,s,.271),slide(j+1,s),rail);
 }
 for(let i=0;i<=8;i++)b(21.76-.184*i,.238+i*.253,15.72,.207,.106,1.34,wood);
 for(const z of [15.16,16.29])b(20.175,1.157,z,.101,2.437,.123,rail);
 for(let j=0;j<32;j++){
  const z=j*2.491-39;
  h.ball(28.55,.53,z,1.23,.813,1.443,j%2?0x425831:0x516735,'paint',7);
 }
}
const models={baths,uchiyama:books,school,univ:academy,hongde,gongfei:shop,cherry};
export function streetsOfHongkew(scene,plots,night){
 const blocks=plots.hk.blocks.map(q=>({q}));
 return (x,z)=>{
  for(const k of blocks){
   const {q}=k,near=(q.x-x)**2+(q.z-z)**2<485**2;
   if(near&&!k.root){
    const h=kit();
    (rowPlan(q.key)?rows:models[q.key])(h,q,night);
    k.root=finish(h,q.name);
    k.root.rotation.y=q.angle;k.root.position.set(q.x,0,q.z);scene.add(k.root);
   }
   if(k.root)k.root.visible=near;
  }
 };
}
