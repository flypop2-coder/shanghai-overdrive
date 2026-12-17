// Museum Road and Yuenmingyuen Road. Street-facing bays, projections and
// exposed corners are modelled separately from the quieter courtyard sides.
import {frame} from './foochow-street.js';
import {split,mansard,roofShoulder} from './museum-plan.js';
const pi=Math.PI,S=[-1,1],stone=0xd2c3ac,cream=0xefe0c1,light=0xf4ebda,grey=0xb5aaa0,
 sill=0x998d7c,buff=0xb49474,brick=0x9c4e38,red=0x753932,blue=0x2f4048,
 ochre=0x8d4931,dark=0x303337,iron=0x263038,bronze=0x5b4b35,green=0x2c4e46,gold=0xe2b665;
const front=(h,q)=>frame(h,q,0,q.d/2);
const lit=(i,k,night)=>night&&((71+Math.abs(i+3)*7+k*11+i*k)%23<5);
function course(f,y,w,t=.18,d=.3,c=stone){f.box(0,y,d*.312,w,t,d,c);}
function arc(h,f,x,y,z,r,rise,t,c,N=14){
 const p=(i,D,s)=>f.p(x+(r+D)*Math.cos(pi*i/N),y+(rise+D)*Math.sin(pi*i/N),z+s);
 for(let j=0;j<N;j++){
  h.quad(p(j,0,0),p(j,t,0),p(j+1,t,0),p(j+1,0,0),j===N/2?cream:c);
  h.quad(p(j,0,0),p(j,0,-.18),p(j+1,0,-.18),p(j+1,0,0),sill);
 }
}
function stonePost(h,f,x,z,y,H,r,paint){
 const at=(Y,R,B,c,end=R,n=12)=>h.cyl(...f.p(x,y+Y,z),R,B,c,'paint',n,end);
 at(.19,r*1.37,.38,stone,r*1.37,8);at(.48,r*1.22,.2,cream);
 at(H/2,r,H-.874,paint,r*.868,16);at(H-.495,r*1.093,.183,sill);
 at(H-.31,r*1.167,.268,cream,r*1.41,8);f.box(x,y+H-.087,z,r*3.13,.211,r*3.13,stone);
 for(const k of S)f.ball(x+k*r*.911,y+H-.326,z+.736*r,.348*r,cream);
}
function pediment(h,f,x,y,w,H,c=stone){
 const a=f.p(x-w/2,y,.337),b=f.p(x,y+H,.337),d=f.p(x+w/2,y,.337);
 h.quad(a,b,d,d,c);
 for(const k of S){
  f.rod(x+k*w*.5,y,.48,x,y+H,.48,.174,cream);
  f.rod(x+k*w*.381,y+.158,.493,x,y+H-.19,.493,.064,sill);
  f.ball(x+k*w*.469,y+.314,.36,.178,cream);
 }
 f.box(x,y,.375,w+.22,.236,.614,cream);
 h.rod(f.p(x,y+H*.383,.341),f.p(x,y+H*.383,.454),Math.min(.337,H*.224),sill,'paint',12);
}
function archWindow(h,f,x,y,w,H,c,live,z=.062){
 const spring=y+.5*H-.427*w;
 f.pane(x,y,z,w,H,'arched',live);
 arc(h,f,x,spring,z+.176,w*.481,w*.42,.146,c);
 for(const s of S)f.box(x+s*(w*.48+.068),.5*(spring+y-.5*H),z+.086,.147,spring-y+H/2,.191,c);
 f.box(x,y+.5*H+.036,z+.213,.243,.32,.174,cream);
 f.box(x,y-.5*H-.068,z+.097,w+.442,.145,.31,c);
}
function balcony(f,x,y,w,z=.564,paint=stone){
 f.box(x,y,z*.48,w,.215,z+.23,paint);
 for(let i=0;i<=10;i++){
  const u=x+(i/10-.5)*(w-.19);
  f.box(u,y+.542,z,.089,.951,.109,paint);f.ball(u,y+.487,z,.105,paint);
 }
 f.box(x,y+1.028,z,w,.122,.164,cream);
 for(const s of S){
  f.box(x+s*w*.472,y+.557,z,.219,1.142,.238,paint);
  f.box(x+s*w*.472,y+1.05,z*.52,.12,.138,z,cream);
 }
}
function back(h,q,night,k,depth,center,paint,levels=q.f,height=q.h){
 const f=frame(h,q,k===2?0:(k===1?1:-1)*q.w/2,k===2?center-depth/2:center,k*pi/2),w=k===2?q.w:depth;
 const n=Math.max(2,Math.round(w/(q.shop!=null?4.72:4.132))),step=height/levels;
 for(let i=0;i<levels;i++){
  const y=step*(i+.54);
  for(let j=0;j<n;j++){
   const x=w*((j+.5)/n-.5);
   f.pane(x,y,.036,w/n*.525,step*.573,k===2?'sash':'steel',lit(j+k,i,night));
   if(q.shop==null)f.box(x,y-step*.309,.082,w/n*.601,.121,.271,paint);
  }
  if(i%3===2||i===0||i===levels-1)course(f,(i+1)*step-.206,w,.138,.251,paint);
 }
}
function shell(h,q,night,wall,m='brick',levels=q.f,H=q.h){
 const b=frame(h,q).box;
 if(q.key==='ymca'){
  for(const s of S){
   b(s*q.w*.363,H/2-.061,0,q.w*.274,H+.122,q.d,wall,m);
   b(0,H/2-.061,s*q.d*.3525,q.w*.452,H+.122,q.d*.295,wall,m);
   for(let j=0;j<4;j++)for(let k=0;k<q.f;k++){
    frame(h,q,0,s*q.d*.204,s>0?pi:0).pane((j-1.5)*2.521,(k+.531)*H/q.f,.026,1.55,2.12,'steel',lit(j,k,night));
   }
  }
  for(let k=1;k<=3;k++)back(h,q,night,k,q.d,0,grey);
  return;
 }
 b(0,H/2-.06,0,q.w,H+.12,q.d,wall,m);
 b(0,H-.14,0,q.w+.355,.293,q.d+.341,grey);
 b(0,H+.003,0,q.w-.418,.067,q.d-.37,0x5c5d5a);
 for(const j of [1,2,3])back(h,q,night,j,q.d,0,wall===brick?buff:grey,levels,H);
}
// Front elevation and the 1933 opening photographs, including both upper
// arched windows and the R.A.S. tablet above the central parapet.
// https://www.shobserver.cn/wx/detail.do?id=890529
// https://www.thepaper.cn/newsDetail_forward_18167453
function asiatic(h,q,night){
 const f=front(h,q),b=f.box;
 shell(h,q,night,0xa18b71);
 b(0,2.196,.054,q.w,4.613,.307,0xc4b396);
 course(f,.39,q.w,.757,.551,sill);
 for(const x of [-3.174,0,3.174]){
  f.pane(x,1.936,.226,2.364,3.857,'door',night);
  arc(h,f,x,2.703,.458,1.164,1.139,.24,stone);
  for(const s of S){
   b(x+1.274*s,1.341,.348,.232,2.766,.24,stone);
   for(let j=0;j<3;j++)b(x+(.17+j*.356)*s,1.378,.412,.038,2.517,.073,bronze);
  }
  for(let j=0;j<6;j++)b(x,1.103+.216*j,.475,1.215-.123*(j%2),.05,.06,brassTone);
  b(x+.168,1.644,.489,.063,1.737,.061,brassTone);
 }
 for(const s of S){
  const x=6.768*s;
  h.rod(f.p(x,2.461,.223),f.p(x,2.461,.281),.658,bronze,'paint',8);
  for(let i=0;i<8;i++)for(const r of [.324,.599,.747]){
   const at=j=>f.p(x+r*Math.cos((j+.5)*pi/4),2.461+r*Math.sin((j+.5)*pi/4),.313);
   h.rod(at(i),at(i+1),r>.66?.081:.035,r>.66?cream:gold,'paint',5);
   if(r===.324)h.rod(at(i),f.p(x+.598*Math.cos((i+.5)*pi/4),2.461+.598*Math.sin((i+.5)*pi/4),.33),.021,cream);
  }
  b(7.133*s,14.587,.063,1.254,17.418,.158,0x756353,'brick');
  for(let j=0;j<5;j++)f.pane(7.133*s,6.781+3.923*j,.166,.888,2.392,'steel',lit(j,2,night));
 }
 b(0,15.345,.207,6.036,21.89,.56,0xad9579,'brick');
 for(const x of [-2.27,2.27]){
  b(x,14.123,.532,1.11,18.486,.085,0x5c5246);
  for(let i=0;i<5;i++)f.pane(x,6.688+3.852*i,.597,.863,2.332,'steel',lit(i,1,night));
 }
 for(let j=0;j<5;j++){
  const y=6.719+3.879*j;
  f.pane(0,y,.571,2.539,2.812,j===4?'arched':'steel',night&&(j===1||j===3));
  for(const s of S)b(s*1.458,y,.588,.233,3.896,.214,buff);
 }
 arc(h,f,0,21.918,.741,1.332,1.661,.241,stone);
 course(f,4.426,q.w,.253,.61,stone);
 balcony(f,0,4.449,8.91,1.065,stone);
 for(const i of [-1,0,1]){
  const x=2.804*i;
  b(x,5.063,1.134,2.259,.692,.136,sill);
  for(let j=0;j<4;j++)f.rod(x+.846*Math.cos(j*pi/2),5.058+.298*Math.sin(j*pi/2),1.212,
   x+.846*Math.cos((j+1)*pi/2),5.058+.298*Math.sin((j+1)*pi/2),1.212,.041,cream);
 }
 for(const i of [-3,-1,1,3]){
  b(i*1.407,5.18,1.119,.31,1.452,.299,stone);f.ball(i*1.407,5.947,1.124,.195,cream);
 }
 f.face(0,9.014,.735,6.341,1.208,'會 文 洲 亞',bronze,stone);
 b(0,25.742,-1.654,6.025,3.146,4.719,buff,'brick');
 f.face(0,26.261,.911,5.968,1.431,'R · A · S',bronze,stone);
 b(0,27.25,-1.743,6.417,.296,5.542,stone);
 for(const s of S)for(let i=0;i<3;i++)b(s*(3.433+i*.423),25.375-i*.314,.121,.441,1.928-i*.429,.416,buff);
}
const brassTone=0xb49763;
function stepped(h,q,night){
 const f=frame(h,q),b=f.box;
 for(let j=0;j<9;j++){
  const setback=2.02*Math.max(0,j-5),D=q.d-setback,y=j*3.7+.15;
  b(0,y+1.811,-setback/2,q.w,3.742,D,0x664439,'brick');
  const g=frame(h,q,0,q.d/2-setback);
  for(let i=-3;i<=3;i++){
   const x=i*2.759;
   if(i||j)g.pane(x,y+2.051,.052,1.806,2.475,'steel',lit(i,j,night));
   g.box(x-1.384,y+1.861,.172,.448,3.755,.36,0x53352d,'brick');
   g.box(x,y+.386,.143,2.22,.685,.231,j===1?stone:buff);
   if(j===1||j===8||j===5)for(let l=-2;l<=2;l++){
    const a=x+l*.402;
    g.box(a,y+.397,.277,.305,.376,.075,bronze);
    g.box(a,y+.397,.324,.199,.247,.051,stone);
    g.box(a+.054,y+.37,.355,.142,.078,.034,bronze);
   }
  }
  if(j>=5){
   course(g,y+3.766,q.w+.196,.25,.512,stone);
   for(const s of S)b(s*q.w/2,y+3.759,-setback/2,.255,.213,D,grey);
  }
  for(const s of S){
   const side=frame(h,q,s*q.w/2,-setback/2,s*pi/2);
   for(let k=0;k<7;k++)side.pane(((k+.5)/7-.5)*D,y+2.044,.039,1.818,2.192,'steel',lit(j,k,night));
   g.box(s*(q.w/2-.432),y+1.876,.107,.814,3.71,.246,ochre,'brick');
  }
 }
 back(h,q,night,2,q.d,0,buff);
 const g=front(h,q);
 g.box(0,1.926,.263,5.102,3.913,.576,sill);
 g.pane(0,1.792,.581,3.652,3.347,'door',night);
 for(const s of S){
  stonePost(h,g,s*2.241,.656,0,3.63,.22,buff);
  for(let i=0;i<23;i++)g.ball(s*(2.737+i*.34),.385,.335,.183,stone);
 }
 g.box(0,3.611,.616,5.67,.243,1.37,stone);
 for(let i=-14;i<=14;i++){
  const x=i*.214;
  g.rod(x,3.998,.312,x,3.683+.269*(i/14)**6,1.493,.093,green);
  g.ball(x,3.685+.269*(i/14)**6,1.496,.108,brassTone);
 }
 g.face(0,4.358,.46,8.554,.806,'會 協 國 全 會 年 青 女 教 督 基 華 中',gold,bronze);
 g.face(-2.981,1.872,.293,.691,.417,'55',ivory,green);
}
function trade(h,q,night){
 const {key,w,d,n,h:H}=q,newBank=key==='industrial',guild=key==='bankers',mission=key==='missions',
 store=key.endsWith('Store'),tower=key==='lyceum',brickwork=['andrews','gibb','arnhold','apartments','lyceum','abraham'].includes(key);
 const wall=brickwork?brick:store?0x9e795c:mission?0x898782:newBank?0xc4b8a7:guild?0xd2c5b2:0xb6a793;
 const f=front(h,q),b=f.box,D=w/n,E=H/q.f;
 shell(h,q,night,wall,brickwork||mission||store?'brick':'paint');
 course(f,H-.653,w+.31,.34,.765,light);course(f,H-.339,w+.684,.228,1.141,grey);
 course(f,.508,w,1.036,.39,sill);
 for(let i=0;i<q.f;i++){
  const Y=i*E,y=Y+E*.536;
  if(newBank&&i<2){
   b(0,y-.204,.11,w,E+.107,.24,stone);
   for(let j=0;j<7;j++)b(0,Y+j*E/7,.244,w,.047,.047,sill);
  }
  if(i>0)course(f,Y,w+.071,i===1?.273:.155,i===1?.629:.313,i===1?light:stone);
  for(let j=0;j<n;j++){
   const x=(j+.5)*D-w/2;
   if(i===0&&(Math.abs(x)<D*.52&&(n%2||guild||mission)||key==='gibb'&&(j===0||j===n-1))){
    f.pane(x,1.761,.302,D*.697,3.594,'door',night);
    if(brickwork||mission)arc(h,f,x,2.455,.568,D*.373,.986,.183,stone);
   }else if((brickwork&&i===0)||(brickwork&&!tower&&i===q.f-1)||(guild&&i===1)||key==='arnhold'&&i===1){
    archWindow(h,f,x,y,D*(i===0?.795:.636),E*.674,stone,lit(i,j,night),.086);
   }else{
    const W=D*(store?.453:.611),A=E*(store?.417:.652);
    f.pane(x,y,newBank?.269:.073,W,A,store?'factory':guild?'french':brickwork?'wood':'steel',lit(j,i,night));
    b(x,y-A*.5-.113,.248,W+.39,.184,.496,stone);
    b(x,y+A*.5+.107,.242,W+.246,.155,.406,grey);
    if(!store&&!mission&&i===1)pediment(h,f,x,y+A/2+.185,W+.554,.609);
   }
   if(i&&j%3===0&&brickwork&&i===2&&q.f>=4)balcony(f,x,Y+.556,D*.796,.731);
   const edge=x-D*.5;
   if(j!==0&&(i>0||brickwork||newBank))b(edge,Y+E*.5,.207,.289,E-.178,.316,brickwork?buff:grey);
   if(!j||j===n-1)for(let m=0;m<6;m++){
    b(Math.sign(x)*(w/2-.269),Y+(m+.5)*E/6,.198,m%2?.553:.731,E/6-.063,.381,brickwork?stone:grey);
   }
  }
 }
 if(key==='andrews'||key==='abraham'){
  const count=key==='andrews'?3:7;
  for(let i=0;i<count;i++)pediment(h,f,w*((i+.5)/count-.5),H-.14,w/count*.853,2.296,brick);
  if(key==='abraham'){
   const a=frame(h,q);
   for(const s of S)for(const [outer,inner]of [[d/2,roofShoulder],[roofShoulder,0]]){
    const r=s*outer,R=s*inner,y=H+mansard(d,outer),U=H+mansard(d,inner);
    h.quad(a.p(w/2,y,r),a.p(-w/2,y,r),a.p(-w/2,U,R),a.p(w/2,U,R),inner?0x414749:blue);
    for(const x of [-w/2,w/2])h.quad(a.p(x,H,r),a.p(x,H,R),a.p(x,U,R),a.p(x,y,r),brick);
    for(let i=-15;i<=15;i++)a.rod(i*3.897,y,r,i*3.897,U,R,.045,iron);
   }
   for(let i=-14;i<=14;i+=2){
    b(i*4.039,H+.81,-1.185,1.895,1.55,1.359,brick);
    f.pane(i*4.039,H+.813,-.447,1.214,1.186,'steel',false);
   }
  }
 }
 if(key==='gibb'){
  const x=w/2-3.32,z=d/2-3.313;
  for(const [y,r,bh,C,end=r]of [[8.391,3.7,16.96,brick],[16.96,3.919,.42,cream],[18.25,3.284,2.26,brick],
    [19.596,3.875,.341,cream],[22.658,3.894,5.966,0x324744,.109]]){
   h.cyl(...frame(h,q).p(x,y,z),r,bh,C,'paint',24,end);
  }
  for(let i=-1;i<6;i++){
   const a=i*pi/9,g=frame(h,q,x+3.726*Math.sin(a),z+3.726*Math.cos(a),a);
   stonePost(h,g,-.647,.144,4.975,9.493,.173,stone);
   for(let j=0;j<4;j++)archWindow(h,g,0,2.471+j*4.105,.873,2.33,cream,lit(i,j,night));
  }
  for(const i of [-1,1])pediment(h,f,i*8.74,H-.141,7.23,2.878,brick);
  {
   const a=frame(h,q,w/2,0,pi/2);
   for(let i=0;i<5;i++)for(let j=0;j<3;j++)archWindow(h,a,i*4.308-7.12,2.336+j*4.772,2.411,3.364,stone,lit(i,j,night),.319);
  }
 }
 if(key==='arnhold'){
  for(let i=-3;i<=3;i++){
   const a=i*.29,g=frame(h,q,3.41*Math.sin(a),d/2+3.41*Math.cos(a)-2.048,a);
   g.box(0,10.976,0,1.071,4.37,.257,brick,'brick');g.pane(0,11.024,.166,.868,2.638,'sash',night);
   for(const y of [8.816,13.113])g.box(0,y,0,1.104,.234,.666,stone);
  }
 }
 if(key==='ymca'){
  for(const s of S)stonePost(h,f,1.821*s,.901,0,3.775,.273,stone);
  b(0,3.921,1.024,5.844,.373,2.214,grey);
  b(0,1.77,.285,2.986,3.508,.41,oak);
  f.pane(0,1.748,.528,2.735,3.36,'door',night);
 }
 if(guild||mission||newBank){
  for(const s of S)for(const k of [1,3]){
   const x=s*(mission?2.101+.435*k:guild?2.149*k:2.281*k);
   stonePost(h,f,x,.964,guild?E+.031:0,guild?10:mission?4.069:8.618,guild?.494:mission?.293:.439,light);
  }
  const y=guild?14.71:mission?4.113:8.784;
  b(0,y,1.007,guild?16.44:mission?8.822:16.26,.594,2.339,stone);
  if(guild)pediment(h,f,0,H-.133,15.837,3.467,grey);
  if(newBank){
   b(0,1.907,.517,4.448,3.832,.467,bronze);
   for(let j=-10;j<=10;j++)b(.207*j,1.792,.785,.038,3.429,.076,brassTone);
   for(const y of [.24,.515,2.536,3.46])b(0,y,.819,4.371,.071,.066,brassTone);
   b(0,H+1.013,-2.992,10.23,2.422,6.311,grey);f.face(0,H+1.163,.313,3.665,1.117,'1 9 2 9',iron,stone);
  }
 }
 if(tower){
  const x=w/2-2.92;
  b(x,H+1.443,-2.838,5.103,3.423,5.618,brick,'brick');
  b(x,H+3.45,-2.842,5.433,.398,5.886,cream);
  for(const s of S)archWindow(h,f,x+s*.865,H+1.479,1.14,2.127,cream,night);
 }
 if(store){
  b(0,2.008,.325,4.01,4.056,.311,oak,'wood');
  for(let j=-9;j<=9;j++)b(.213*j,2.011,.497,.037,4.014,.024,bronze);
  for(const s of S)f.rod(s*1.983,.31,.544,0,2.209,.544,.071,iron);
  b(0,H-.65,.817,.299,.322,2.964,iron);f.rod(0,H-.642,2.213,0,H-2.38,2.213,.037,iron);
 }
 const sign={gibb:'GIBB, LIVINGSTON & CO.',abraham:'ABRAHAM  &  CO.',bankers:'會 公 行 銀 海 上',industrial:'行 銀 業 實 國 中',ymca:'Y · M · C · A',
  lyceum:'LYCEUM BUILDING',missions:'MISSIONS BUILDING',somekh:'SOMEKH BUILDING',apartments:'YUEN  MING  YUEN',andrews:'行 洋 豐 美',arnhold:'行 洋 培 安'}[key];
 if(sign)f.face(0,guild?15.119:newBank?4.367:mission?4.55:E-.032,guild||mission?2.192:.667,
  guild||key==='abraham'?11.938:Math.min(w*.53,8.84),.855,sign,guild||newBank?iron:gold,guild||newBank?stone:green);
}
const oak=0x775537,ivory=0xffefcb;
function publishing(h,q,night){
 const m=frame(h,q);
 m.box(0,10.894,4.07,split*2+.06,22.056,4.715,ochre,'brick');
 for(const s of S){
  const H=s===1?25.6:29.93,n=s===1?8:9,W=q.w/2-split,mid=(split+W/2)*s,F=H/n;
  m.box(mid,H/2-F*.5-.071,0,W,H-F+.142,q.d,red,'brick');
  const inset=s===1?3.0:0;
  m.box(mid,H-F/2,inset/2,W,F,q.d-inset,ochre,'brick');
  m.box(mid,H-.149,inset/2,W+.265,.295,q.d-inset+.237,grey);
  const f=frame(h,q,s*q.w/2,0,s*pi/2);
  for(let j=0;j<n;j++){
   const y=F*(j+.527);
   for(let i=-2;i<=2;i++){
    if(s===1&&j===n-1&&i===2)continue;
    const X=i*2.402;
    f.pane(X,y,.077,1.815,j?1.991:2.296,j?'steel':i?'shop':'door',lit(i,j,night));
    f.box(X,y-1.201,.124,1.934,.241,.28,j?brick:stone);
    f.box(X-1.092,y,.173,.243,F,.314,ochre,'brick');
   }
   const flank=frame(h,q,mid,q.d*.5);
   for(const k of [-1,0,1])flank.pane(k*2.517,y,.083,1.707,2.011,'steel',lit(j,k,night));
   if(j<7)m.pane(s*2.862,y,q.d*.5+.051,2.146,2.118,'steel',lit(j,2,night));
  }
  f.box(0,3.274,.522,6.538,.34,1.686,stone);
  f.face(0,3.745,.54,5.362,.799,s===1?'樓 大 光 真':'樓 大 學 廣',gold,dark);
  for(let i=-2;i<=2;i++){
   f.box(i*2.368,H-.573,.07,1.687,.769,.238,buff);
   for(const k of S)f.rod(i*2.368+k*.713,H-.562,.241,i*2.368,H-.221,.241,.058,bronze);
  }
 }
}
function terrace(h,q,night){
 const f=front(h,q),{w,n,f:N,h:H,shop}=q,dx=w/n,D=H/N;
 const row=shop>=29,b=f.box;
 const c=[0x994b3c,0xae967c,0x9d765e,0xa69687,0xba9f83,0x856257][shop%6];
 shell(h,q,night,c);
 for(let k=0;k<N;k++){
  course(f,(k+1)*D-.11,w+.158,.237,.312,stone);
  for(let j=0;j<n;j++){
   const x=dx*(j+.5)-w/2,y=D*(k+.506);
   if(!k&&!row){
    f.pane(x,1.568,.079,dx*.838,2.872,j===1?'door':'shop',night);
    b(x-dx*.476,1.682,.211,.231,3.519,.475,stone);
    if(j===1||n>5&&j===4){
     b(x,3.116,.417,dx*1.637,.127,1.221,green);
     b(x,2.948,.976,dx*1.637,.303,.134,j===1?green:red);
    }
   }else{
    f.pane(x,y,.076,dx*.541,D*.569,k?'sash':'door',lit(shop+j,k,night));
    b(x,y+.308*D,.084,.674*dx,.193,.316,k%2?buff:stone);
    b(x,y-.311*D,.11,.656*dx,.138,.264,cream);
    if(k===1&&j%3===1&&!row)balcony(f,x,y-.305*D,dx*.727,.531,bronze);
   }
  }
 }
 if(!row){
  const words=['茶 莊','西 服','書 局','鐘 錶','皮 鞋','棉 布','洋 貨','打 字','五 金','文 具','照 相','旅 館'];
  f.face(0,D-.506,.572,Math.min(w*.673,7.051),.747,words[shop%words.length],ivory,shop%3?green:red);
 }else{
  const r=q.d/2;
  h.quad(f.p(-w/2,H,0),f.p(w/2,H,0),f.p(w/2,H+1.128,-r),f.p(-w/2,H+1.128,-r),dark);
  h.quad(f.p(-w/2,H,-q.d),f.p(w/2,H,-q.d),f.p(w/2,H+1.128,-r),f.p(-w/2,H+1.128,-r),blue);
 }
}
export function fronts(h,lots,night){
 for(const q of lots){
  if(q.key==='ras')asiatic(h,q,night);
  else if(q.key==='youth')stepped(h,q,night);
  else if(q.key==='pressPair')publishing(h,q,night);
  else if(q.shop!=null)terrace(h,q,night);
  else trade(h,q,night);
 }
}
export function museumStreet(build,material,map,night){
 const pair=map.byKey.get('pressPair'),main=map.lots.filter(a=>a.name);
 const zones=[{name:'圆明园路与博物院路',lots:[...main,pair],range:1068},
  {name:'四川路与北京路街坊',lots:map.lots.filter(a=>!a.name),range:496}];
 return (x,z)=>{
  const d=(x+1256)**2+(z+1920)**2;
  for(const q of zones){
   const near=d<q.range**2;
   if(near&&!q.group){
    q.group=build(material,h=>fronts(h,q.lots,night));
    q.group.name=q.name;
   }
   if(q.group)q.group.visible=near;
  }
 };
}
