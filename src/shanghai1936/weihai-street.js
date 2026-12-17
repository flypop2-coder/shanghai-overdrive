import {frame} from './foochow-street.js';
import {arch,fence,roof} from './joffre-street.js';
import {drawBays,streetSectors} from './baxian-street.js';
import {villas,zhang,clubGrid,yatesGrid} from './weihai-plan.js';

const pi=Math.PI,both=[-1,1],stone=0xd1c2a5,white=0xf2e8d4,clay=0x8c4933,ox=0x782827,
 brick=0x88513f,tan=0xae865a,granite=0x86817a,iron=0x292726,sage=0x315244,indigo=0x263f58,slate=0x534f4a,
 gold=0xe1bb70,wood=0x603b2a,grey=0x82766c;
const shine=(n,i,j)=>n&&Math.abs(i*11+j*7)%19<6;
function rowHouse(h,q,night){
 const {pitch:P,w,d,f,h:H,yard:Y,kind,villa}=q;
 const a=frame(h,q,0,-Y*.5),front=frame(h,q,0,d/2-Y),back=frame(h,q,0,-d/2,pi),step=(H-.17)/f;
 const D=d-Y,c=villa?brick:kind==='new'?0xb9a48b:kind==='red'?0x9a5941:0x787471;
 const moulding=villa?stone:kind==='grey'?clay:0xcdba9b;
 a.box(0,H*.5-.043,0,w,H+.086,D,c,'brick');
 roof(h,a,w,D,H,q.rise,villa?0x8d4531:slate);
 for(const face of [front,back]){
  face.box(0,.276,.038,w,.566,.12,granite);
  for(let j=1;j<=f;j++)face.box(0,j*step-.114,.08,w+.092,.124,.205,moulding);
 }
 front.box(0,.013,Y/2,w,.026,Y,0xa2937f);
 for(let i=0;i<q.n;i++){
  const x=P*(i+.5)-w*.5,seed=(i+Math.abs(Math.round(q.x)))%37,visit=q.visit===i;
  const open=visit?1.018:.737;
  for(let j=0;j<f;j++){
   const y=step*(j+.536),lit=shine(night,seed,j);
   const style=j===1&&!villa?'wood':villa?'steel':'french';
   front.pane(x+.153*P,y,.077,.461*P,1.868,style,lit);
   front.pane(x-.229*P,y-(j?.062:.505),.061,.241*P,j?1.876:2.628,j?style:'door',lit);
   front.box(x+.15*P,y-1.011,.111,P*.535,.124,.241,stone);
   front.box(x+.15*P,y+1.059,.089,P*.537,.192,.143,moulding);
   back.pane(-x+.197*P,y,.052,.371*P,1.734,j?'steel':'wood',shine(night,seed+7,j));
   back.pane(-x-.214*P,y-(j?.22:.576),.073,.28*P,j?1.285:2.526,j?'wood':'door',shine(night,seed+1,j));
   if(villa&&j===2){
    front.box(x,y-1.29,.539,.81*P,.145,1.148,stone);
    fence(front,x,y-.688,1.076,P*.791,1.052,8);
    for(const s of both)front.box(x+s*P*.393,y-.241,.524,.052,.062,1.103,iron);
   }
  }
  if(seed%2===0||villa){
   const X=x+.332*P;
   a.box(X,H+q.rise-.401,-.937,.642,2.327,.693,clay,'brick');
   a.box(X,H+q.rise+.772,-.937,.78,.169,.831,slate);
   for(const s of both)a.box(X+s*.133,H+q.rise+1.071,-.937,.229,.468,.241,wood);
  }
  front.box(x-P/2+.071,.738,Y/2,.134,1.453,Y,c,'brick');
  if(i===q.n-1)front.box(w/2-.062,.738,Y/2,.124,1.452,Y,c,'brick');
  const L=P/2-open;
  for(const k of both){
   const u=x+k*(open+L/2);
   const T=villa?.648:2.263;
   front.box(u,T/2,Y-.121,L,T,.225,c,'brick');
   front.box(u,T,Y-.117,L,.114,.297,moulding);
   if(villa)fence(front,u,1.01,Y-.088,L,.947,6);
   const X=x+k*open;
   front.box(X,1.287,Y-.127,.194,villa?2.574:2.813,.274,villa?clay:stone);
   front.box(X,.138,Y-.126,.286,.291,.396,granite);
   front.box(X,2.543,Y-.132,.328,.189,.364,moulding);
  }
  if(villa){
   if(visit){
    for(const k of both){
     for(let j=0;j<6;j++)front.box(x+k*open,.887,Y-.193*j,.036,1.788,.036,iron);
     for(const y of [.224,1.465])front.box(x+k*open,y,Y-.461,.071,.069,1.083,iron);
    }
    front.face(x+1.282,1.97,Y+.108,.635,.312,'靜安別墅',white,sage);
   }else fence(front,x,.874,Y-.105,2*open,1.755,7);
   if(seed%3===1){
    const u=x+.297*P;
    h.cyl(...front.p(u,.281,Y*.514),.196,.483,clay,'paint',7,.274);
    front.ball(u,.768,Y*.514,.363,0x426039);
   }
  }else{
   // Recessed paired wooden leaves with a dressed stone frame and
   // separate relief and weather cap. Two rings are set into each gate.
   front.box(x,1.219,Y-.203,open*2,2.482,.102,seed%5===1?sage:iron,'wood');
   front.box(x,1.218,Y-.144,.047,2.456,.038,wood);
   for(const s of both)front.ball(x+s*.184,1.298,Y-.106,.058,tan,'metal');
   front.box(x,2.525,Y-.071,2.214,.257,.274,stone);
   front.box(x,2.817,Y-.056,2.381,.158,.391,granite);
   if(seed%2){
    for(const s of both)front.rod(x,3.135,Y+.032,x+s*1.169,2.829,Y+.032,.092,moulding);
   }else front.box(x,2.978,Y-.057,1.092,.218,.331,moulding);
  }
  if(i%2===0)back.box(-x-P*.441,H*.5,.1,.093,H,.109,slate);
 }
 for(const s of both){
  const side=frame(h,q,s*w/2,-Y/2,s*pi/2);
  for(let j=0;j<f;j++){
   for(const t of both)side.pane(t*D*.226,(j+.538)*step,.061,1.441,1.527,'steel',shine(night,j+1,s*3));
   side.box(0,(j+1)*step-.107,.048,D+.16,.107,.14,moulding);
  }
  if(q.name&&s<0)side.face(0,3.861,.134,2.467,.659,q.key==='deqing0'?'里 慶 德':q.key==='rong0'?'里 康 榮':q.key==='zen0'?'里 興 震':'靜 安 別 墅',white,sage);
 }
}

const labels={medhurst:'MEDHURST  APARTMENTS',denis:'德 義 大 樓',pingAn:'A R C A D I A    ·    場 商 第 凱 安',
 zhangHall:'堂 客 大',dazhong:'里 中 大',country:'C O U N T R Y   C L U B',zhangGate:'園 花 家 張',qiuHouse:'邱',qiuWest:'邱'};
function frontage(h,q,night){
 const {w:W,d:D,h:H,f:N,key}=q,g=frame(h,q),w=W/2,d=D/2;
 const curved=key==='yatesBank',club=key==='country',wu=key==='gardenWu',qiu=key.startsWith('qiu'),wang=key==='wang77';
 const tower=key.startsWith('med')||key.startsWith('denis')||key.startsWith('ping')||curved;
 const commercial=q.shop||tower,arcade=qiu||wang||wu||club||key==='pingAn';
 const wing=key.startsWith('med'),sienna=key==='pingAn'||qiu;
 const color=curved?0x6f4939:wing?0xcabea1:sienna?0x8b3e33:tower?0x78513a:club?0xe9e5cf:wu?0x935945:wang?0xb6977a:q.shop?stone:0x867569;
 const ring=q.polygon||[[-w,d],[w,d],[w,-d],[-w,-d]];
 if(!q.polygon)g.box(0,H/2-.057,0,W,H+.114,D,color,wing||club||q.shop?'paint':'brick');
 const step=(H-4.157)/Math.max(1,N-1);
 const at=(pt,y)=>g.p(pt[0],y,pt[1]);
 for(let i=0;i<ring.length;i++){
  const A=ring[i],B=ring[(i+1)%ring.length],[x,z]=A,[X,Z]=B,L=Math.hypot(X-x,Z-z);
  if(L<.35)continue;
  const f=frame(h,q,(x+X)/2,(z+Z)/2,Math.atan2(z-Z,X-x));
  if(q.polygon){
   h.quad(at(A,-.147),at(B,-.147),at(B,H),at(A,H),color,'brick');
   h.quad(g.p(0,H,0),at(A,H),at(B,H),g.p(0,H,0),slate);
  }
  const principal=i===0||club&&i===2,shop=curved||commercial&&(principal||key==='pingAn'&&[1,4].includes(i)||key==='denis'&&i===1);
  const n=Math.max(1,Math.round(L/(wu?4.714:qiu?4.155:club?4.484:tower?3.329:3.941))),P=L/n;
  const mantel=curved?.297:sienna?.164:.218;
  f.box(0,.34,.028,L,.71,.19,granite);
  if(shop)f.box(0,2.091,.057,L,4.248,.199,stone);
  for(const y of [4.161,H-.28,H-.614])f.box(0,y,.206,L+.113,y>5?.206:.295,.453,tower?white:stone);
  for(let k=0;k<n;k++){
   const u=P*(k+.5)-L/2,isEntry=(principal&&k===Math.floor(n*.5))||(curved&&i===7);
   const a=arcade&&principal||shop&&key==='pingAn';
   const glass=shop?'shop':a?'arched':'wood';
   f.pane(u,isEntry?1.703:shop?1.949:2.126,shop?.194:.077,P*(a?.741:shop?.844:.567),isEntry?3.373:shop?3.318:2.731,isEntry?'door':glass,shop&&night||shine(night,k,i));
   if(a){
    const r=P*.423;
    arch(h,f,u,2.637,1.857,r,1.127,.234,white,9);
    const X=u-P*.5;
    h.cyl(...f.p(X,1.367,1.689),.226,2.74,club?white:stone,'paint',9);
    for(const y of [.157,2.511])f.box(X,y,1.694,.727,.29,.769,white);
    if(k===n-1)h.cyl(...f.p(u+.5*P,1.367,1.689),.226,2.74,stone,'paint',9);
    f.box(u,4.076,1.002,P+.065,.244,2.108,stone);
    if(wu){
     for(const side of both)f.rod(u,4.054,1.861,u+side*r,2.673,1.861,.113,0xe1c093);
    }
   }else{
    f.box(u-.473*P,2.013,.183,.206,4.059,.247,shop?white:stone);
    if(shop){
     f.box(u,3.772,.294,P*.963,.44,.131,curved?indigo:k%3?iron:sage);
     if(!isEntry&&k%2===1)for(let t=0;t<3;t++)f.box(u+.217*P*(t-1),.697,.251,.48,1.174-.22*t,.181,[ox,tan,wood][t],'wood');
    }
   }
   for(let j=1;j<N;j++){
    const y=4.157+step*(j-.497);
    const style=curved?'steel':qiu?'arched':wu?'french':wing?'steel':club?'wood':'sash';
    const lit=shine(night,k+i+key.length,j);
    const sp=curved?.088:wing?.144:.102;
    f.pane(u,y,sp,P*(curved?.927:wing?.749:club?.458:qiu?.717:.532),step*(curved?.542:.604),style,lit);
    f.box(u,y-step*.337,.149,P*(curved||wing?1.015:.691),mantel,.321,curved?white:stone);
    if(curved)f.box(u,y+step*.311,.133,P*1.018,.139,.346,white);
    if(qiu&&principal)arch(h,f,u,y+.546,.331,P*.333,.782,.139,stone,10);
    if(club)for(const s of both)f.box(u+s*P*.307,y,.174,P*.096,step*.623,.104,sage,'wood');
    if(tower&&!wing&&!curved&&j<4)f.box(u,y+step*.34,.103,P*.654,.133,.234,white);
    if((wu||wang||qiu)&&principal&&j===1)fence(f,u,y-.863,1.848,P,.892,6);
   }
  }
  if(principal&&labels[key]){
   const signW=key==='pingAn'?Math.min(L-.361,11.872):club?11.964:tower?11.758:qiu?.829:3.969;
   f.face(0,arcade?4.232:3.731,arcade?2.156:.423,signW,tower?.842:.699,labels[key],white,club?sage:wing?iron:ox);
  }
  if(q.shop&&!labels[key]&&principal)for(let j=0;j<n;j++)h.shingle?.(...f.p((j+.5)*P-L/2,3.684,.39),P*.917,.684,q.angle,(j*11+Math.abs(Math.round(q.x)))%24);
 }
 if(q.rise)roof(h,g,W,D,H,q.rise,qiu||wang?slate:wu?clay:0x574d47);
 const f=frame(h,q,0,d);
 if(curved){
  const cap=frame(h,q,-18.46,0,-pi/2);
  cap.face(0,3.753,.418,8.709,.842,'行 銀 國 中',white,indigo);
  cap.box(0,3.191,.84,6.819,.173,2.348,stone);
  for(const s of both)cap.box(2.986*s,1.701,.741,.249,3.31,.372,granite);
  return;
 }
 if(key==='medhurst'){
  f.box(0,H+4.827,-d,12.86,9.753,D,0xccb99a);
  for(const s of both){
   const face=frame(h,q,0,d*s,s>0?0:pi);
   for(let i=-2;i<=2;i++){
    const x=i*2.42;
    face.box(x,22.752,.433,1.926,39.018,.849,stone);
    face.box(x-1.001,23.214,.676,.211,39.213,.675,white);
    for(let j=0;j<11;j++)face.pane(x,6.161+j*3.27,.891,1.591,1.973,'steel',shine(night,j,i));
   }
   for(const y of [41.816,42.459])face.box(0,y,.772,12.778,.235,.701,white);
  }
 }else if(key==='denis'){
  for(let j=-4;j<=4;j++)f.box(j*3.577-3,19.155,.271,.164,27.933,.432,stone);
  for(let j=0;j<5;j++)f.box(j*2.277-4,32.067,.298,.422,3.206,.672,white);
 }else if(key==='gardenWu'||wang||qiu){
  const mid=wu?2.764:0;
  const width=wu?8.971:wang?7.331:6.119;
  f.box(mid,H*.588,.341,width,H*1.161,.659,color,'brick');
  for(const s of [-1,0,1]){
   const x=mid+s*width*.259;
   f.pane(x,8.273,.744,width*.181,6.435,'arched',shine(night,s,2));
   f.box(x+width*.125,8.695,.788,.125,8.303,.25,stone);
   if(wu)for(let i=0;i<4;i++){
    const X=x-.736+.499*i;
    f.pane(X,13.551,.744,.361,1.074,'arched',night);
   }
  }
  if(wang){
   h.cyl(...g.p(0,H+.472,0),3.516,1.461,stone,'paint',24);
   h.ball(...g.p(0,H+1.137,0),3.576,3.576,3.576,0x476a61,'metal',24);
  }
  if(qiu)for(const s of both){
   const x=s*6.031;
   for(const k of both)f.rod(x,H+2.823,.748,x+k*3.017,H-.125,.748,.153,clay);
   h.quad(f.p(x-3,H,.792),f.p(x+3,H,.792),f.p(x,H+2.822,.792),f.p(x,H+2.822,.792),clay,'brick');
  }
  if(wu)f.box(mid,H*1.166,.224,width+.742,.339,2.224,stone);
 }else if(key==='zhangHall'||key==='eastHouse'||key==='wang41'){
  f.box(0,1.667,.271,2.521,3.281,.203,iron,'wood');
  arch(h,f,0,3.046,.442,1.354,.677,.268,stone,14);
  for(const s of both){
   f.box(1.53*s,1.564,.348,.357,3.128,.597,stone);
   f.ball(s*.299,1.438,.433,.093,gold,'metal');
  }
 }
}

function courts(h,q){
 if(q.key==='qiuHouse'){
  const f=frame(h,q);
  const walk=0x9f9483;
  f.box(-19.663,.013,32.879,66.347,.021,36.004,0x485935);
  f.box(-19.663,.027,42.684,71,.018,3.492,walk);
  for(const X of [0,-39.259]){
   f.box(X,.027,32.091,3.173,.021,37.926,walk);
   for(const s of both){
    const x=X+s*8.819;
    h.cyl(...f.p(x,.091,29.154),4.568,.182,stone,'paint',21);
    h.cyl(...f.p(x,.208,29.154),4.278,.127,0x3a552e,'paint',21);
    for(let i=0;i<13;i++){
     const u=x+3.203*Math.cos(i*.483),v=29.154+3.203*Math.sin(i*.483);
     h.ball(...f.p(u,.448,v),.837,.466,.685,0x536634,'paint',7);
     if(i%2===1)f.ball(u,.82,v,.104,ox);
    }
    f.rod(x,.129,29.154,x,4.043,29.154,.144,wood);
    for(let j=0;j<6;j++){
     const u=x+Math.cos(j*2.44)*1.18,z=29.154+Math.sin(j*2.44)*1.168;
     h.ball(...f.p(u,4.252+(j%2)*1.124,z),1.959,1.421,1.824,j%2?0x476633:0x466239,'paint',8);
     f.rod(x,2.542,29.154,u,3.786,z,.082,wood);
    }
   }
  }
  for(const s of both){
   f.box(-19.621+s*31.814,.287,27.406,1.268,.566,24.102,0x364f28);
   f.box(-19.621+s*31.814,.091,27.406,1.539,.177,24.136,stone);
  }
 }else{
  const f=frame(h,q);
  for(const s of both){
   for(const y of [.314,1.375])f.box(s*18.426,y,24.571,9.638,.094,.139,white);
   for(let i=0;i<4;i++){
    const x=s*(13.609+i*3.221);
    f.box(x,.798,24.571,.308,1.635,.355,white);
    f.ball(x,1.682,24.571,.211,stone);
   }
  }
  f.box(0,.043,26.74,16.319,.039,21.949,0xbcb39b);
  f.box(0,.067,16.431,25.298,.143,1.793,granite);
  f.box(0,.131,15.973,24.871,.246,.871,stone);
  for(const x of [-23,23]){
   f.rod(x,0,32.494,x,5.042,32.494,.203,wood);
   for(let i=0;i<7;i++)h.ball(...f.p(x+Math.cos(i*2.402)*1.824,5.314+Math.sin(i*1.792),32.48+Math.sin(i*2.402)*1.922),2.32,2.114,2.069,i%2?0x476637:0x596b37,'paint',8);
  }
 }
}
function walkways(h,q,night){
 if(q.key==='country'){
  const f=frame(h,clubGrid);
  f.box(6,.014,190,124,.03,178,0x415832);
  for(const x of [-19,11])for(const z of [147,187]){
   const u=x+5.5,v=z+12;
   f.box(u,.033,v,16.116,.025,32.26,0x6d834c);
   for(const side of both){
    for(const t of [4.115,5.486])f.box(u+side*t,.048,v,.055,.016,23.774,white);
    for(const t of [6.407,11.871])f.box(u,.049,v+side*t,t>7?10.971:8.23,.016,.063,white);
    f.rod(u+6.351*side,.024,v,u+6.351*side,1.125,v,.042,iron);
   }
   f.box(u,.054,v,.063,.014,12.817,white);
   for(let i=-52;i<=52;i++)f.box(u+i*.121,.481,v,.013,.921,.022,iron);
   for(let i=1;i<8;i++)f.box(u,.121*i,v,12.628,.011,.029,iron);
   f.box(u,.998,v,12.768,.057,.069,white);
  }
  // The 1928 pool and its changing rooms sit west of the lawn.
  f.box(-32.39,.056,111.94,17.28,.084,32.06,stone);
  f.box(-32.39,.116,111.94,14.3,.061,29.6,0x528783,'metal');
  for(let i=0;i<5;i++)f.box(-38.27+2.939*i,.152,111.94,.072,.029,29.605,0xb3d6ce);
  for(let j=0;j<13;j++)for(const s of both){
   const x=6+54*s,z=95.274+14.21*j;
   f.rod(x,0,z,x,4.89,z,.159,wood);
   for(const i of [-1,0,1])h.ball(...f.p(x+i,4.784+Math.cos(3*i),z-.817*i),2.511,2.428,2.34,i?0x3e612e:0x546838,'paint',7);
  }
  for(const x of [-22,48]){
   f.box(x,1.302,16,.821,2.623,.913,stone);
   f.ball(x,2.783,16,.299,white,night?'glow':'paint');
  }
  return;
 }
 const villa=q.key==='jingE0',daz=q.key==='dazhong';
 const g=frame(h,villa?villas:daz?yatesGrid:zhang);
 if(villa){
  for(let i=0;i<11;i++){
   const z=46.418+i*20.186;
   for(const s of both)g.box(s*30.801,.02,z,52.293,.027,3.979,0xa59b8a);
  }
 }else if(daz){
  g.box(92,.017,271.965,177,.026,4.523,0xa59b8a);
  g.box(99.482,.014,239,7.364,.024,111.162,0xa59b8a);
 }else{
  for(const [x,z,w,d] of [[148,25.616,94,5.048],[136,130.772,74,6.782],[137,176.686,75,4.261],
   [207,206.811,217,4.033],[154.046,68.712,103.439,4.136],[119.35,62.626,5.096,76.492],[172.751,176.484,5.851,140.043],
   [40.52,176.298,74,3.988],[44.385,92.661,74.619,3.88]]){
   g.box(x,.018,z,w,.034,d,0xad9e89);
  }
 }
 // Posts sit outside the carriageway. The overhead name plates keep
 // the full length of both through alleys visible.
 const portals=villa?[[villas,0,14.26,pi,8.673,'墅 別 安 靜','1025'],[villas,0,253,.024,8.568,'墅 別 安 靜','']]:
  daz?[[yatesGrid,11.283,271.78,-pi/2,5.53,'里 中 大','214']]:
  [[zhang,94.434,259.086,-.024,11.118,'園 花 家 張','590'],[zhang,88.527,-9.441,pi,10.897,'園 花 家 張','']];
 for(const [base,u,v,turn,L,label,num]of portals){
  const a=frame(h,base,u,v,turn);
  for(const s of both){
   const x=s*L*.5;
   a.box(x,2.28,0,.718,4.554,.719,brick,'brick');
   for(const y of [.267,3.863,4.475])a.box(x,y,0,.817,y<1?.618:.119,.815,stone);
   a.ball(x,4.826,0,.239,white,night?'glow':'paint');
   if(num&&s>0)a.face(x,2.437,.426,.681,.397,num,white,indigo);
   for(let i=0;i<7;i++)a.box(x,1.186,-i*.233,.049,2.25,.049,iron);
   for(const y of [.234,2.041])a.box(x,y,-.729,.049,.061,1.51,iron);
  }
  a.box(0,4.394,0,L,.19,.262,iron);
  a.face(0,4.513,.118,Math.min(5.14,L*.677),.967,label,white,villa?ox:sage);
 }
}

export function drawQuarter(h,lots,night){
 const fills=[];
 for(const q of lots){
  if(q.fill)fills.push(q);
  else if(q.row)rowHouse(h,q,night);
  else frontage(h,q,night);
  if(q.key==='qiuHouse'||q.key==='country')courts(h,q);
  if(['jingE0','dazhong','zhangHall','country'].includes(q.key))walkways(h,q,night);
 }
 drawBays(h,fills,night);
}
export function weihaiStreet(build,material,plan,night){
 return streetSectors(build,material,plan,night,drawQuarter,q=>!q.row&&!q.fill,'静安寺路东段');
}
