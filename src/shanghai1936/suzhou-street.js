import {sides,glass,door,polygon,arch} from './nanking-street.js';
import {gasHolders} from './suzhou-quarter.js';
const pi=Math.PI,two=[-1,1],ivory=0xe4d7b5,white=0xf8e4ba,warm=0xd4bb93,
 iron=0x302e2a,black=0x242420,cream=0xc3b599,brick=0x89432e,red=0x832a1c,ink=0x233638,
 slate=0x424744,russet=0x915036,tea=0x725133,teak=0x51321e,metal=0x596461,green=0x124e42,
 pale=0xa89f8b,brass=0xbc8c4f;
const rect=(x,z,w,d)=>[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
function wall(h,r,top,col,roof=slate,base=-.11){
 sides(h,r,w=>w.box(0,(base+top)/2,-.138,w.length+.1,top-base,.279,col));
 polygon(h,r,top,roof);
}
function band(w,y,c,d=.278,t=.165){w.box(0,y,d*.41,w.length+.159,t,d,c);}
function window(w,x,y,width,H,lit,split=false){
 w.pane(x,y,.049,width+.164,H+.188,iron);
 w.pane(x,y,.066,width,H,lit?0xf4c998:0x334141,lit);
 w.pane(x,y+H*.363,.077,width,H*.232,lit?white:0x63716e,lit);
 w.pane(x,y,.087,.064,H,iron);
 if(split)for(const s of two)w.pane(x+width*.32*s,y,.088,.042,H,iron);
 w.box(x,y-H*.5-.127,.112,width+.39,.124,.309,cream);
}
function embank(h,q,night){
 // Horizontal ribbons continue around the two bends. Local shops occupy
 // the tall first level. Seven rows of upper windows, not seven in all.
 const ring=q.polygon;
 wall(h,ring,27.984,0xd6c9ae,slate);
 sides(h,ring,(w,i)=>{
  const L=w.length,shops=i>=3&&i<=19,entry=i===14;
  for(let j=0;j<8;j++){
   const base=j?4.41+(j-1)*3.368:0;
   band(w,base+.11,j?ivory:pale,j?.282:.371,j?.152:.373);
   if(j>0)band(w,base+.631,j===1?warm:cream,.093,.084);
   const n=Math.max(1,Math.round(L/4.014)),dx=L/n;
   for(let k=0;k<n;k++){
    const x=(k+.5)*dx-L/2;
    if(!j){
     if(entry){door(w,x,3.614,.179,dx*.931);continue;}
     if(shops){
      glass(w,x,1.832,.14,dx*.8,2.744,night&&k%4!==1,3);
      w.box(x,.41,.152,dx*.87,.81,.146,k%3===0?green:iron);
      if(dx>3.3&&k%3===1)w.box(x,3.427,.564,dx*.916,.176,1.187,k%2?0x593226:green);
     }else window(w,x,2.079,dx*.53,2.129,false);
     w.box(x-dx*.5+.14,2.134,.149,.323,4.296,.31,pale);
    }else{
     const corner=L<7,wide=corner||(k+i)%4===1;
     window(w,x,base+1.805,dx*(wide?.838:.634),1.887,night&&((i*19+7*j+13*k)%23<4),wide);
     if(!corner&&k%3===1)w.box(x-dx*.5,base+1.694,.14,.21,3.377,.312,ivory);
    }
   }
  }
  band(w,27.971,ivory,.618,.259);band(w,28.39,cream,.188,.483);
  if(entry){
   w.box(0,3.702,1,7.371,.271,2.251,iron);
   w.box(0,3.95,2.036,7.576,.676,.167,teak);
   w.label(0,3.969,2.139,7.432,.583,'EMBANKMENT   BUILDING',white,green);
  }
 });
 // Penthouse lantern above the river entrance.
 const X=2,Z=11.79;
 h.cyl(X,30.353,Z,5.642,4.521,ivory,'paint',28);
 h.cyl(X,33.214,Z,5.426,2.212,slate,'paint',28);
 for(let i=0;i<16;i++){
  const a=pi*i/8;
  h.cyl(X+5.419*Math.sin(a),33.237,Z+5.419*Math.cos(a),.188,2.477,ivory,'paint',8);
 }
 h.cyl(X,34.579,Z,5.924,.43,ivory,'paint',28);
 h.cyl(X,35.24,Z,5.316,1.034,cream,'paint',28,4.975);
 h.cyl(X,38.776,Z,.084,6.11,metal);
 for(const [x,z]of [[-25,-39],[31,-26],[67,-17],[-35,-8],[-45,18]]){
  h.box(x,28.645,z,6.581,1.529,3.394,pale);h.box(x,29.512,z,7.032,.224,3.786,ivory);
 }
}

function loading(h,w,x,n,c){
 const span=Math.max(1.919,n*.76);
 w.box(x,2.013,.162,span,3.996,.318,iron);
 for(let j=-3;j<=3;j++)w.box(x+span*.135*j,1.947,.357,span*.132,3.769,.108,j%3?teak:c);
 for(const y of [.56,2.684])w.box(x,y,.43,span*.953,.114,.044,black);
 w.box(x,4.227,.902,span+.76,.21,1.99,pale);
 for(const s of two)w.line([x+s*span*.408,3.518,.348],[x+s*span*.408,4.11,1.69],.047,black);
 w.box(x,.195,.96,span+.426,.489,1.917,pale);
 for(let j=0;j<3;j++){
  const u=x+(j-1)*.75,y=j===1?1.004:.847;
  w.box(u,y,1.258,.668,(y-.417)*2,.732,j===1?cream:0xb48754);
  for(const k of two)w.box(u+.176*k,y,1.627,.047,(y-.417)*2,.047,tea);
 }
}
function warehouse(h,q,night){
 const {key,polygon:ring,h:H}=q,silk=key==='packing',east=key==='continental',west=key==='sihang',twin=east||west;
 const F=silk?4:5,dy=(H-.94)/F;
 const tint=silk?0x806252:twin?(west?0xc2b6a0:0xb8ae9b):0x877e70;
 wall(h,ring,H-.681,tint,metal);
 sides(h,ring,(w,i)=>{
  // The warehouses were abutting but separate businesses. The blank
  // end walls and the warehouse lettering are shown before the 1937 war.
  if(twin&&(i===3||i===1&&!east)){
   for(let j=1;j<F;j++)band(w,dy*j,cream,.076,.108);
   if(west&&i===3)w.box(0,12,.23,.162,24,.223,metal);
   return;
  }
  const L=w.length,n=Math.max(3,Math.round(L/(silk?5.04:5.66))),d=L/n;
  for(let f=0;f<F;f++){
   band(w,f*dy+.167,silk?brick:pale,.188,.246);
   for(let k=0;k<n;k++){
    const u=(k+.5)*d-L/2,y=f*dy+dy*.541,lintel=i===2&&k===Math.floor(n/2);
    if(i===2&&f===0&&(lintel||silk&&k%5===1)){
     loading(h,w,u,d,silk?red:tea);continue;
    }
    if(lintel&&twin){
     if(f>=3)w.box(u,y,.142,d-.72,dy,.342,tint);
     else window(w,u,y,d*.48,1.429,false,true);
     continue;
    }
    const lit=night&&f<2&&(i+k*3+f)%7===0;
    if(!twin&&i===2){
     w.box(u,y,.075,d-.267,dy-.431,.128,silk?0x92513c:0x746959);
     glass(w,u,y,.166,d*.697,dy*.43,lit,4);
     if(silk)arch(w,u,y+dy*.202,d*.354,.284,false);
     else for(const s of two)w.box(u+d*.419*s,y,.24,.207,dy,.434,pale);
    }else{
     window(w,u,y+.181,d*.677,dy*(f?.318:.454),lit,true);
     w.pane(u,y+.188,.105,d*.693,.065,iron);
    }
   }
  }
  for(let i=0;i<=n;i++){
   const u=i*d-L/2;
   w.box(u,(H-.446)/2,.224,.518,H-.446,.482,silk?brick:cream);
   w.box(u,H-.879,.289,.826,1.702,.646,silk?brick:ivory);
   for(const y of [H-.321,H-.085])w.box(u,y,.325,.939,.141,.71,pale);
  }
  band(w,H-.868,twin?cream:brick,.391,.479);
  band(w,H-.428,ivory,.542,.124);
  if(i===2){
   const x=(Math.floor(n/2)+.5)*d-L/2;
   const text={sihang:'庫 倉 行 四',continental:'庫 倉 行 銀 陸 大',packing:'廠 包 打 和 怡',industrial:'庫 倉 行 銀 業 實 國 中'}[key];
   w.box(x,dy+.36,.483,11.428,1.379,.301,silk?brick:warm);
   w.label(x,dy+.36,.64,10.816,1.162,text,black,silk?cream:warm);
   if(twin){
    w.box(x,H-.19,.29,d+.127,.827,.702,tint);
    w.box(x,dy*3.599,.441,d-.863,.29,.448,cream);
   }
  }
 });
 if(silk)for(let i=-3;i<=3;i++){
  const x=i*15.16;
  h.quad([x-7.443,H-.647,-28],[x-7.443,H-.647,28],[x+3.282,H+1.41,28],[x+3.282,H+1.41,-28],slate);
  h.quad([x+7.443,H-.647,-28],[x+7.443,H-.647,28],[x+3.282,H+1.41,28],[x+3.282,H+1.41,-28],0x6f827b);
 }
}

// Upturned eaves on the covered gate, the twin pavilions, theatre and
// northern hall. The enclosed school quarters are shown in their old block.
// https://www.jingan.gov.cn/rmtzx/003008/003008006/20221025/e84d3e29-c744-46f5-a31c-41b169f6275b.html
function tiles(h,x,z,w,d,y,top,small=false){
 const pitch=(u,t,s)=>[x+w*u*(1-.267*t),y+(top-y)*(.34*t+.66*t*t)+Math.pow(2*u,6)*.948*(1-t),z+s*d*(1-t)*.5];
 const m=small?6:16;
 for(const s of two){
  for(let i=0;i<m;i++){
   const u=i/m-.5,v=(i+1)/m-.5;
   for(let j=0;j<3;j++){
    const a=j/3,b=(j+1)/3;
    h.quad(pitch(u,a,s),pitch(v,a,s),pitch(v,b,s),pitch(u,b,s),slate);
    if(!(i%2))h.rod(pitch(u,a,s),pitch(u,b,s),.061,metal);
   }
   h.rod(pitch(u,0,s),pitch(v,0,s),.153,teak);
  }
  for(let j=0;j<3;j++){
   const a=j/3,b=(j+1)/3;
   h.quad(pitch(.5*s,a,1),pitch(.5*s,a,-1),pitch(.5*s,b,-1),pitch(.5*s,b,1),slate);
   for(const t of two)h.rod(pitch(.5*s,a,t),pitch(.5*s,b,t),.147,pale);
  }
  h.rod(pitch(.5*s,1,1),[x+w*s*.414,top+.396,z],.142,pale);
 }
 h.rod(pitch(-.5,1,1),pitch(.5,1,1),.206,pale);
}
function temple(h,q,night){
 const b=h.box;
 const bay=(x,z,W,D,y,H,n,gate=false)=>{
  b(x,y/2-.1,z,W,y+.2,D,gate?0xaa664c:0xc7ad85);
  tiles(h,x,z,W+2.6,D+2.4,y,H);
  const Z=z+D/2;
  for(let j=0;j<n;j++){
   const u=x+W*((j+.5)/n-.5);
   b(u,2.117,Z+.062,W/n*.821,4.21,.235,teak);
   for(const s of two){
    const at=u+s*W/n*.193;
    b(at,2.074,Z+.218,W/n*.361,4,.087,gate?red:0x653929);
    if(gate){
     for(let i=0;i<7;i++)h.ball(at,1.321+.32*i,Z+.299,.084,.084,.044,brass,'paint',6);
    }else b(at,2.763,Z+.296,W/n*.288,1.638,.053,night&&j%2?0xe1b55a:ink);
   }
   if(y>7){
    b(u,6.094,Z+.072,W/n*.784,2.196,.221,teak);
    for(let i=-3;i<=3;i++)b(u+i*W/n*.099,6.059,Z+.204,W/n*.069,1.922,.074,night&&j%3===0?0xedbd7e:ink);
   }
  }
  for(let i=0;i<=n;i++){
   const u=x+(i/n-.5)*W;
   h.cyl(u,y*.5,Z+.816,.201,y+.152,red,'paint',10);
   h.cyl(u,.336,Z+.816,.328,.652,pale,'paint',10);
   for(let j=0;j<3;j++)b(u,y-.92+j*.301,Z+.85,.586+j*.441,.238,.644+j*.331,j%2?red:green);
  }
  b(x,y-.151,Z+.822,W+1.193,.35,.478,teak);
  b(x,4.213,Z+.48,W+.36,.386,1.01,teak);
  for(const s of two){
   const X=x+s*(W/2+.071);
   for(let j=0;j<3;j++){
    const v=z+(j-1)*D/3;
    b(X,5.362,v,.183,2.266,D*.22,teak);
    b(X+.11*s,5.369,v,.081,1.913,D*.186,night&&j===1?0xc19052:ink);
    for(let i=-2;i<=2;i++)b(X+.187*s,5.37,v+i*.374,.092,1.987,.066,red);
    b(X,3.614,v-D/6,.315,7.243,.255,red);
   }
   for(const Y of [.585,4.084,y-.407])b(X,Y,z,.411,.26,D+.413,Y<1?pale:teak);
  }
  if(gate){
   b(x,4.537,Z+.989,4.64,1.262,.239,brass);
   h.sign(x,4.571,Z+1.114,4.511,1.13,'宮 后 天',white,green);
   for(const s of two){
    h.ball(x+s*4.46,3.337,Z+1.05,.436,.633,.436,night?0xdf743a:red,night?'glow':'paint');
    h.cyl(x+s*4.46,2.587,Z+1.05,.079,.394,brass);
   }
  }
 };
 for(const s of two){
  const x=s*9.083;
  b(x,.268,39.838,1.071,.621,1.071,pale);
  b(x,.658,39.838,.872,.192,.872,cream);
  h.cyl(x,3.391,39.838,.109,5.738,teak);
  b(x,5.329,39.838,1.472,.147,.157,red);
  for(const v of [-.486,.486]){
   h.cyl(x+v,4.734,39.838,.31,.782,night?0xe1833b:red,night?'glow':'paint',10);
   h.cyl(x+v,4.14,39.838,.041,.415,brass);
  }
 }
 for(let j=0;j<3;j++)b(0,.062+(2-j)*.083,38.279+.352*j,16.29+.338*j,.167+(2-j)*.177,.376,pale);
 bay(0,30.9,24.265,12.58,7.51,10.633,5,true);
 bay(0,-13.736,25.982,16.113,9.485,14.22,5);
 bay(0,-31.762,26.087,12.163,7.783,11.126,7);
 for(const s of two){
  b(14.35*s,1.524,0,.448,3.164,78.521,cream);
  b(14.35*s,3.131,0,.683,.243,78.666,slate);
  b(12.006*s,3.366,15.345,4.119,6.86,18.287,teak);
  b(12.006*s,7.096,15.345,5.513,.671,19.41,slate);
  for(let j=0;j<9;j++)h.cyl(s*9.743,3.431,6.495+j*2.192,.124,7.173,red);
  for(let j=0;j<2;j++)b(9.854*s,3.622+j*.85,15.345,.193,.194,19.17,teak);
  for(const k of two)for(const t of two)h.cyl(10.964*s+1.767*k,3.391,.52+1.883*t,.171,6.918,red);
  for(const y of [3.446,6.663])b(10.964*s,y,.52,4.313,.317,4.313,green);
  tiles(h,10.964*s,.52,5.768,5.768,6.884,9.851,true);
  h.cyl(10.964*s,5.288,.52,.888,1.592,s>0?brass:russet,'paint',14,.701);
 }
}
function shenyu(h,q,night){
 const b=h.box,X=35.46,D=58.953;
 // Stone strips under the arch and along the lane. Leave all seven
 // side passages at grade and the entrance clear of props.
 b(0,-.111,0,4.938,.156,117.82,slate);
 for(let j=0;j<84;j++){
  for(let k=-1;k<=1;k++){
   const t=Math.abs(19*j+7*k)%4;
   b(1.281*k,-.086,-58.151+j*1.401,1.267,.147,1.382,[0x978c7d,0x9c907f,0x9a9081,0x948979][t]);
  }
 }
 for(const s of two){
  b(s*2.223,-.048,0,.394,.102,117.81,pale);
  for(let j=0;j<7;j++){
   const z=-52.46+j*15.04;
   b(17.938*s,-.092,z+(j===6?6.829:7.52),31.91,.133,j===6?2.089:3.473,0x8b8072);
   b(2.238*s,2.932,z-.458,.242,.134,9.805,teak);
   for(const k of [-1,1]){
    b(2.286*s,3.879,z+4.888*k,.131,7.794,.166,slate);
    for(const y of [1.323,3.997,6.661])b(2.285*s,y,z+4.888*k,.175,.092,.224,iron);
   }
   // Washing rails project over the lane, well above head height.
   if((s+j)%3!==0){
    const y=4.582+(j%2)*.671;
    h.rod([s*2.47,y,z+1.103],[s*.469,y+.069,z+1.103],.038,tea);
    for(let i=0;i<2;i++){
     const x=s*(1.03+i*.681);
     b(x,y-.497,z+1.103,.57,1.097,.051,[0xdccfb3,0x4d5c68,0x8f5d51][(i+j)%3]);
     b(x,y+.057,z+1.103,.588,.146,.092,pale);
    }
   }
   if(s===1&&j%2===0){
    h.rod([-2.37,5.24,z],[2.37,5.24,z],.021,iron);
    h.cyl(0,4.731,z,.023,1.027,iron);
    h.cyl(0,4.225,z,.33,.216,green,'paint',10,.089);
    h.ball(0,4.104,z,.119,.161,.119,night?0xf2c476:ivory,night?'glow':'paint');
   }
  }
 }
 for(const s of two){
  const x=s*(X+2.45)/2;
  for(let j=0;j<7;j++){
   const z=-52.46+j*15.04,front=j===6;
   const r=rect(x,z,X-2.45,11.481);
   wall(h,r,7.959,j%3?brick:0x785143);
   sides(h,r,(w,i)=>{
    const n=i%2?2:6,d=w.length/n;
    band(w,.52,pale,.213,.84);band(w,4.191,cream,.332,.131);
    for(let k=0;k<n;k++){
     const u=(k+.5)*d-w.length/2;
     if(k%2===0)door(w,u,2.787,.122,1.598);
     else window(w,u,2.151,1.451,1.9,false);
     window(w,u,6.019,1.839,2.151,night&&(i+j+k)%5===0);
     if(!i&&front)arch(w,u,7.13,1.147,.202,false);
    }
   });
   for(const l of two)h.quad([x-16.68,7.963,z+l*5.85],[x+16.68,7.963,z+l*5.85],
    [x+16.68,10.401,z],[x-16.68,10.401,z],russet);
  }
  const r=rect(x,52.292,X-2.45,13.192);
  wall(h,r,10.961,0x864739);
  sides(h,r,(w,i)=>{
   const n=i%2?3:7,d=w.length/n;
   for(let k=0;k<n;k++){
    const u=(k+.5)*d-w.length/2;
    if(i===2){
     if(!k&&s>0){
      w.box(u,2.754,.33,d*.824,.151,.698,brass);
      for(const t of two){
       w.box(u+t*1.579,1.532,.297,.195,2.972,.448,green);
       w.box(u+t*1.572,2.071,.542,.127,.871,.052,ivory);
      }
     }
     glass(w,u,1.645,.104,d*.857,2.457,night,3);
     w.box(u,3.372,.758,d,.162,1.568,k%2?green:0x724435);
     w.label(u,3.921,.204,d*.931,.643,(s>0?['務 印','相 照','筆 紙','莊 茶','貨 南','緞 綢','印 刻']:['號 米','行 布','店 書','貨 百','行 洋','店 鐘','房 藥'])[k],white,k%2?teak:ink);
    }else door(w,u,2.816,.116,1.416);
    for(const y of [5.552,8.941])window(w,u,y,d*.531,1.821,night&&(k+i)%4===1);
    w.box(u-d*.5,5.531,.172,.259,11.126,.332,cream);
   }
   for(const y of [4.454,7.433,10.776])band(w,y,cream,.313,.219);
  });
  b(s*2.673,5.511,D-.102,.654,11.046,.819,pale);
  b(s*2.648,9.607,D+.285,.315,4.815,.257,cream);
  for(let j=0;j<4;j++)b(s*2.362,3.462+j*.202,D-.623,.281+j*.217,.194,1.713,warm);
 }
 b(0,7.399,52.324,4.912,6.585,13.033,brick);
 b(0,10.338,D-.14,4.834,2.677,.418,cream);
 b(0,11.91,D-.139,3.41,.622,.517,pale);
 h.sign(0,10.66,D+.087,4.219,1.244,'里 餘 慎',ink,cream);
 for(const y of [5.749,8.041]){
  b(0,y,D-.031,3.945,1.833,.116,ink);
  for(let j=-3;j<=3;j++)b(j*.519,y,D+.066,.099,1.963,.097,cream);
 }
}
function gas(h,q,night){
 const b=h.box;
 sides(h,q.polygon,(w,i)=>{
  if(i===1)return;
  w.box(0,1.159,0,w.length,2.43,.324,brick);
  const m=Math.floor(w.length/4.912);
  for(let j=0;j<m;j++)w.box(w.length*(j/m-.5),1.271,0,.496,2.746,.638,cream);
  band(w,2.413,pale,.463);
 });
 for(const [x,z,r,H] of gasHolders){
  h.cyl(x,1.184,z,r+.584,2.54,brick,'paint',24);
  h.cyl(x,H*.46,z,r-.477,H*.904,0x505b57,'paint',24);
  h.cyl(x,H*.937,z,r-.46,H*.07,metal,'paint',24,r*.55);
  h.cyl(x,H*.982,z,r*.56,H*.029,slate,'paint',24,.51);
  const n=r>12?16:12;
  for(let i=0;i<n;i++){
   const pt=(j,y)=>[x+r*Math.cos(2*pi*j/n),y,z+r*Math.sin(2*pi*j/n)];
   h.rod(pt(i,1),pt(i,H-.686),.119,iron);
   for(let j=0;j<4;j++){
    const Y=k=>1+(H-1.71)*k/4;
    h.rod(pt(i,Y(j+1)),pt(i+1,Y(j+1)),.089,iron);
    h.rod(pt(i,Y(j)),pt(i+1,Y(j+1)),.067,metal);
    h.rod(pt(i,Y(j+1)),pt(i+1,Y(j)),.059,metal);
   }
  }
 }
 for(const [x,z,w,d]of [[-31,-17,53,22],[27,-19,46,23]]){
  const r=rect(x,z,w,d);
  wall(h,r,9.811,brick);
  sides(h,r,w=>{
   const n=Math.floor(w.length/4.103);
   for(let j=0;j<n;j++){
    const u=w.length*((j+.5)/n-.5);
    window(w,u,4.546,1.953,4.072,night&&j%4===0,true);
    arch(w,u,6.747,1.263,.201,true);
   }
   band(w,8.656,cream);
  });
 }
 for(const x of [-53,-47]){
  h.cyl(x,12.39,-33.173,1.769,24.922,brick,'paint',12,1.093);
  h.cyl(x,24.782,-33.173,1.433,.84,cream,'paint',12);
 }
}

// The stone gateway and both buildings of the Shanghai Chamber of Commerce
// are shared between the street scene and the walkable walled forecourt.
// https://www.shjinganlib.net/JaImpressionHistoryContent.aspx?ColumnNameEn=HISTORICBUILDINGS&id=158
// https://www.shjinganlib.net/JaImpressionHistoryContent.aspx?ColumnNameEn=HISTORICBUILDINGS&id=190
function gateway(h){
 const z=62.21,b=h.box;
 for(const s of two){
  b(4.099*s,3.871,z,4.007,7.819,2.227,cream);
  for(const k of [2.605,5.659]){
   h.cyl(k*s,3.857,z+1.31,.314,6.051,ivory,'paint',14);
   for(const [y,w,H]of [[.61,.939,1.201],[1.37,.844,.206],[6.582,.8,.315],[6.929,.884,.374]])
    b(k*s,y,z+1.234,w,H,w,pale);
  }
  const x=4.146*s;
  h.rod([x,5.084,z+1.08],[x,5.084,z+1.202],.71,white,'paint',20);
  h.rod([x,5.084,z+1.196],[x,5.084,z+1.231],.556,iron,'paint',20);
  b(x,2.147,z+1.209,1.418,2.661,.176,teak);
  b(x,3.119,z+1.315,1.112,.563,.066,black);
  h.ball(x,3.268,z+1.799,.241,.428,.241,h.night?0xffd389:white,h.night?'glow':'paint');
 }
 b(0,7.251,z,12.486,1.039,2.425,cream);
 b(0,8.418,z,12.117,1.691,2.316,ivory);
 for(const y of [7.132,7.543,8.932,9.267])b(0,y,z,13.044,.213,3.247,pale);
 const point=(j,d)=>[2.1*Math.cos(pi*j/24),4.638+2.1*Math.sin(pi*j/24),z+d];
 for(let j=0;j<24;j++){
  const a=point(j,1.149),c=point(j+1,1.149);
  h.quad(a,c,[c[0],6.776,c[2]],[a[0],6.776,a[2]],cream);
  h.quad(a,c,point(j+1,-1.109),point(j,-1.109),pale);
  h.rod(point(j,1.193),point(j+1,1.193),.163,ivory);
 }
 b(0,9.726,z,5.041,1.43,1.72,cream);
 h.rod([0,9.949,z+.861],[0,9.949,z+1.141],.784,brass,'paint',20);
 h.sign(0,8.26,z+1.172,8.276,1.012,'會 商 市 海 上',ink,ivory);
}
export function chamber(h,q,night){
 const b=h.box;
 gateway(h);
 const r=q.polygon;
 sides(h,r,(w,i)=>{
  if(i===5)return;
  w.box(0,1.461,0,w.length+.161,2.994,.352,0xb6a790);
  band(w,2.889,pale,.52);
  const n=Math.ceil(w.length/5);
  for(let j=0;j<n;j++)w.box((j/n-.5)*w.length,1.522,0,.57,3.189,.631,cream);
 });
 polygon(h,r,-.043,0xa39480);
 for(let i=0;i<36;i++)b(0,-.083,11.1+i*1.418,6.981,.157,1.409,i%3?0x998d7d:0xa99e8a);
 for(const s of two){
  for(let j=1;j<7;j++){
   const z=18.5+j*6.181;
   b(5.718*s,.319,z,2.018,.713,5.962,0x3e5128);
   if(j%2===0){
    h.cyl(5.718*s,1.711,z,.147,3.572,tea);
    for(let i=0;i<3;i++)h.ball(5.718*s,3.128+i*.977,z,1.688-i*.327,1.636,1.812-i*.291,0x394e26,'paint',7);
   }
  }
  for(const z of [17.569,51.218]){
   h.cyl(3.784*s,1.904,z,.086,3.94,iron);
   h.ball(3.784*s,4.088,z,.267,.373,.267,white,'glow',10);
  }
 }
 for(const [north,w,d,z,H] of [[false,43.8,32,-6,16.41],[true,52,22,-46.5,14.962]]){
  const outline=rect(0,z,w,d);
  wall(h,outline,H-.14,north?0xa59b8a:0xa88a74);
  sides(h,outline,(f,i)=>{
   const n=i%2?(north?5:7):(north?13:11),span=f.length/n;
   for(const Y of [.299,4.074,4.543,H-.98,H-.531,H-.042])band(f,Y,cream,.498,.242);
   for(let j=0;j<n;j++){
    const x=span*((j+.5)-n/2),mid=j===Math.floor(n/2);
    if(mid&&i===2&&north){
     door(f,x,3.322,.106,3.371);arch(f,x,3.097,1.883,.321,true);
    }else{
     window(f,x,2.119,span*.557,2.127,false);
     if(!north)for(const s of two)f.box(x+span*.373*s,2.127,.204,.371,3.871,.427,cream);
    }
    for(const level of [0,1]){
     const y=north?6.798+level*4.708:7.011+level*5.518;
     if(!north&&i===2&&mid&&!level)door(f,x,3.881,.184,span*.804);
     window(f,x,y,span*.591,north?2.563:3.156,night&&(j+i+level)%3!==1,true);
     if(!north&&level===0&&j%2)arch(f,x,y+1.81,span*.371,.256,true);
     else{
      f.box(x,y+1.63,.268,span*.778,.221,.616,ivory);
      if(!level)for(const s of two)f.line([x+span*.392*s,y+1.765,.211],[x,y+2.561,.211],.144,warm);
     }
    }
    f.box(x-span/2+.124,(H+3.927)*.5,.156,.425,H-4.43,.46,pale);
    for(let j=0;j<4;j++)f.box(x-span/2+.124,H-1.533+j*.122,.298,.481+j*.086,.103,.629,ivory);
   }
   if(i!==2)return;
   for(const s of two)f.line([s*6.422,H,.173],[0,H+1.634,.173],.219,ivory);
   h.quad([-6.411,H,z+d/2],[6.411,H,z+d/2],[0,H+1.613,z+d/2],[0,H+1.613,z+d/2],cream);
   if(north)f.label(0,4.917,.587,10.063,1.061,'所 列 陳 品 商 國 中',white,ink);
   else{
    f.box(0,6.172,.369,3.506,4.073,.267,iron);
    f.box(0,8.57,.541,6.871,.789,.385,iron);
    f.label(0,8.625,.748,6.601,.642,'廳 事 議',white,teak);
    for(let j=0;j<14;j++)b(0,2.145-j*.164,10.329+.357*j,8.56,4.283-j*.328,.37,cream);
    for(const s of two){
     h.rod([4.151*s,5.382,10.339],[4.151*s,1.073,15.241],.076,pale);
     for(let i=0;i<14;i++)h.cyl(s*4.174,4.814-i*.312,10.329+i*.357,.08,1.161,ivory);
    }
   }
  });
  if(!north)for(const s of two)for(let i=0;i<5;i++){
   const v=-17.246+i*5.311;
   b(s*5.924,16.572,v,3.174,.416,3.387,metal);
   b(s*5.924,16.835,v,2.994,.121,3.06,0x859590);
  }
 }
}
export const upperDesigns={
 embank,assembly:chamber,tianhou:temple,shenyu,gas,sihang:warehouse,continental:warehouse,
 industrial:warehouse,packing:warehouse
};
