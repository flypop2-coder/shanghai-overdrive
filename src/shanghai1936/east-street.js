import * as T from 'three';
import {kit,finish,sides,glass,arch,door,balusters,polygon} from './nanking-street.js';
import {hallWidth,soffit,rooftop,court,guides,pendants} from './east-plan.js';
import {signPainter,hangs} from './shop-rows.js';
import {world} from './nanking-plan.js';

const ivory=0xeee0bc,pale=0xd9c7a9,sand=0xb7a488,black=0x292729,slate=0x344342,teak=0x663b24,brick=0x98503b,
 brass=0xba8c47,bronze=0x865338,lime=0xd2baa1,marble=0x292b2d,red=0x80291e,bottle=0x124037;
const light=0xffde91,tints=[0xcba57c,0xaa6649,0xe0ceb5,0xc99774,0xd6af8a,0xcdb293,0xaa8666];
const pair=[-1,1],pi=Math.PI;
const lantern=(h,x,y,z,r,on)=>{
 h.cyl(x,y+.127,z,r*.52,.092,brass,'paint',8);
 h.ball(x,y,z,r,r*1.17,r,on?light:ivory,on?'glow':'paint',8);
};
function crown(w,x,y,r,col){
 w.line([x-r,y,.267],[x,y+.469*r,.273],.106,col);
 w.line([x+r,y,.267],[x,y+.469*r,.273],.106,col);
 w.box(x,y,.221,2.12*r,.14,.41,col);
 w.box(x,y+.238*r,.198,.283,.36,.197,brass);
}
function brassClock(w,x,y,z,r){
 w.line([x,y,z-.218],[x,y,z],r,bronze);
 w.line([x,y,z],[x,y,z+.031],r*.858,ivory);
 const pt=(a,R)=>[x+r*R*Math.sin(a),y+r*R*Math.cos(a),z+.046];
 for(let j=0;j<12;j++)w.line(pt(j*pi/6,.64),pt(j*pi/6,.78),.022,black);
 for(const [a,l]of [[1.147,.67],[-.978,.442]])w.line(pt(0,0),pt(a,l),.032,black);
}
function fascia(w,i,q,signs){
 const width=Math.min(w.length-.52,q.title.length*1.188+3.201);
 w.box(0,4.035,.121,w.length-.118,1.274,.35,q.key==='silver'?marble:teak);
 w.box(0,4.056,.337,width+.126,1.267,.108,q.key==='silver'?bronze:brass);
 for(const y of [3.422,4.677])w.box(0,y,.278,w.length-.068,.132,.39,brass);
 if(hangs(q,i)){
  w.line([0,9.862,.033],[0,9.862,2.171],.043,black);
  w.line([0,10.68,.036],[0,9.857,2.107],.021,black);
  for(const z of [.726,1.996])w.line([0,9.867,z],[.117*Math.sin(7+i),9.757,z],.025,teak);
 }
 signs.paint(i,w,width,q);
}
function window(w,x,width,i,night,q){
 const col=night?0xf6c580:0x3e4b45;
 w.pane(x,1.904,.15,width-.164,2.872,col,night);
 for(const s of pair){
  w.box(x+s*(width/2-.112),1.792,.209,.177,3.18,.199,teak);
  w.pane(x+s*width*.177,2.941,.182,.047,.743,black);
 }
 w.box(x,2.573,.224,width-.174,.081,.148,black);
 w.box(x,.421,.165,width-.102,.71,.257,q.key==='silver'?marble:teak);
 w.box(x,.807,.306,width-.159,.087,.272,brass);
 for(let j=-1;j<=1;j++){
  const u=x+j*.239*width;
  if(q.key==='photo'){
   w.box(u,1.682,.231,width*.222,1.208,.098,brass);
   w.pane(u,1.682,.288,width*.202,1.107,0xe7d4ae);
   const r=Math.min(.169,width*.078);
   w.line([u,1.829,.296],[u,1.829,.312],r,teak);
   w.pane(u,1.476,.299,r*2.31,.354,teak);
  }else if(q.key==='silver'){
   w.box(u,1.01,.361,.686,.31,.346,red);
   w.pane(u,1.425,.219,.612,.703,bottle);
   for(let l=0;l<10;l++){
    const pt=t=>[u+.233*Math.cos(t*pi/10),1.639-.363*Math.sin(t*pi/10),.296];
    w.line(pt(l),pt(l+1),.022,ivory);
   }
   w.pane(u,1.259,.343,.079,.125,brass);
  }else if(q.key==='watch'){
   brassClock(w,u,1.694,.304,width*.103);
  }else if(q.key==='silk'||q.key==='hardoon'){
   for(let l=0;l<3;l++)
    w.box(u,1+l*.266,.284,width*.206,.197,.231,[red,ivory,bottle,brass][(l+j+5)%4]);
  }else{
   const r=.231+((j+1+i*3)%6)*.135;
   w.box(u,.836+r*.5,.257,width*.189,r,.209,[bronze,black,bottle,red][(i+j+5)%4]);
   w.pane(u,.918+r*.485,.367,width*.096,.115,ivory);
  }
 }
}
function pilaster(w,x,y,h,d=.293){
 w.box(x,y+h*.5,.184,d,h,.402,pale);
 for(const t of [.121,.318,h-.329,h-.129])w.box(x,y+t,.214,d*1.36,.146,.523,ivory);
}
function ground(w,i,q,night,main,signs){
 const studio=main&&q.key==='photo';
 const n=main&&q.key==='silver'?3:studio?4:Math.max(1,Math.floor(w.length/3.192)|1);
 const span=w.length/n;
 w.box(0,2.43,-.161,w.length+.017,4.86,.33,q.key==='silver'?marble:slate);
 for(let j=0;j<n;j++){
  const x=(j+.5)*span-w.length/2;
  if(studio){
   // Four structural bays. The doors take the inner half of the central pair.
   const inside=j===1||j===2;
   const offset=inside?Math.sign(x)*.224*span:0;
   window(w,x+offset,inside?.551*span:span,i+j,night,q);
   if(j===1)door(w,0,3.371,.13,.894*span);
  }else if(j===(n-1)/2){
   door(w,x,3.371,.13,Math.min(span-.074,4.526));
   if(q.key==='silver')for(const s of pair){
    w.box(x+s*1.818,1.731,.402,.381,3.448,.464,pale);
    w.box(x+s*1.846,3.34,.399,.64,.215,.615,ivory);
   }
  }else window(w,x,span,i+j,night,q);
  if(q.key==='womens'||q.key==='bank'){
   pilaster(w,x-span*.467,0,3.444,.494);
   arch(w,x,2.668,span*.379,.341,true);
  }
 }
 if(main)fascia(w,i,q,signs);
 else w.box(0,4.067,.091,w.length,1.308,.269,q.key==='silver'?black:teak);
 if(main&&q.style%2===0&&q.key!=='silver'){
  const total=Math.round(w.length/.639);
  for(let j=0;j<total;j++){
   const x=((j+.5)/total-.5)*w.length;
   w.box(x,3.294,.89,w.length/total,.137,1.574,j%2?ivory:q.style%4===2?bottle:red);
   w.box(x,3.167,1.649,w.length/total,.23,.08,j%2?ivory:q.style%4===2?bottle:red);
  }
 }else w.box(0,3.411,.461,w.length,.124,1.179,q.key==='silver'?black:sand);
}
function upper(w,q,night,face,full){
 const {key,level,style}=q,H=q.h,W=w.length;
 const royal=key==='victoria',modern=key==='hardoon',hall=key==='whiteaway',classic=key==='bank'||key==='womens';
 const n=Math.max(1,Math.round(W/(full?3.332:5.484))),step=W/n,y0=4.834;
 const colour=royal?0x745950:modern||classic?0xd1bfa3:hall?0x9b5641:key==='silver'?0xb7a891:tints[style];
 w.box(0,(H+y0)/2,-.171,W+.036,H-y0,.386,colour);
 const line=(y,h,d,c)=>w.box(0,y,.282*d,W+.016,h,d,c);
 line(H-.342,.363,.576,ivory);line(H-.598,.146,.679,sand);
 if(full){
  line(4.913,.24,.754,pale);
  if(royal||key==='silver'||style===2)balusters(w,5.061,.921,W);
  if(royal||hall)for(let k=1;k<q.floors;k++){
   line(y0+k*level-.617,.113,.216,ivory);
   line(y0+k*level,.173,.409,pale);
  }
  if(classic)line(5.306,.19,.557,ivory);
 }
 for(let j=0;j<n;j++){
  const x=(j+.5)*step-W/2;
  if(full&&(royal||modern||hall||classic)){
   pilaster(w,x-step*.463,5.224,H-5.765,modern?.238:classic?.527:.328);
   if(modern)w.box(x-step*.351,(H+5.81)/2,.216,.118,H-4.752,.291,sand);
  }
  for(let k=1;k<q.floors;k++){
   const y=y0+(k-.473)*level,lit=night&&(j*11+k*3+q.block*7+face+style)%17<(k===1?6:3);
   const width=step*(modern?.805:hall?.697:full?.574:.463);
   glass(w,x,y,.121,width,level*.528,lit,modern?4:2);
   if(!full)continue;
   if(royal||hall&&k===1||classic&&k===q.floors-1||key==='silver'&&k===2)
    arch(w,x,y+level*.253,Math.min(width*.556,1.287),.254,royal||hall);
   else if(royal||style===1||style===5)w.box(x,y+level*.304,.233,width+.407,.141,.37,pale);
   if(!key&&style===3)for(const s of pair)w.box(x+s*width*.613,y,.21,.37,level*.543,.125,bottle);
   if(hall||classic)w.pane(x,y-level*.429,.133,width*.718,.405,sand);
  }
  if(full&&(royal||hall)&&j%3===1){
   w.box(x,H+.455,.06,1.579,1.529,.382,royal?brick:pale);
   w.pane(x,H+.467,.271,1.018,.943,slate);
   crown(w,x,H+1.126,1.294,ivory);
  }
 }
 if(!full)return;
 if(key==='silver'||key==='watch'||style===6&&!key){
  const width=Math.min(W-.061,key?W*.678:W*.684,11);
  w.box(0,H+.353,-.026,width,1.26,.369,colour);
  crown(w,0,H+.926,width*.494,pale);
  if(key==='watch')brassClock(w,0,H+.876,.652,.868);
 }else if(royal&&W<=5){
  w.box(0,H+.738,0,W,2.392,.508,brick);
  crown(w,0,H+1.948,W*.604,ivory);
 }
}

// Contemporaneous accounts put completion of the Kalgan building in
// December 1937. Show only an estimated hoarding, forms and foundation
// work on this site. No 14-storey tower in a 1936 skyline.
function workSite(h,ring){
 sides(h,ring,(w,i)=>{
  const n=Math.ceil(w.length/.422);
  for(let k=0;k<n;k++)w.box(((k+.5)/n-.5)*w.length,1.67,0,w.length/n-.021,3.34,.21,k%3?0x806749:0x715940);
  for(const y of [.46,2.83,3.319])w.box(0,y,.16,w.length,.127,.187,teak);
  if(i===2||i===1)w.label(0,1.874,.172,5.78,1.236,'地　工　造　營',black,ivory);
  for(let k=0;k<7;k++){
   const x=(k/7-.412)*w.length;
   w.line([x,2.84,-.161],[x,.073,-1.638],.088,teak);
  }
  if(i!==0)return;
  for(const z of [-4,-9,-15,-21]){
   for(let j=-2;j<=2;j++){
    const x=j*5.63;
    w.box(x,.47,z,2.563,.944,2.398,sand);
    w.box(x,1.031,z,1.11,.224,1.098,slate);
    w.box(x,.18,z,.75,.334,6.268,sand);
   }
   w.box(0,.344,z,25,.607,.851,sand);
  }
 });
}
function block(h,q,i,signs,origin,night){
 const ring=q.polygon.map(([x,z])=>{
  const p=world(q,x,z);return [p.x-origin.x,p.z-origin.z];
 });
 if(q.key==='yard'){workSite(h,ring);return;}
 polygon(h,ring,q.h,0x766759);
 sides(h,ring,(w,f)=>{
  const main=f===ring.length-2&&!(q.key==='whiteaway')||q.key==='whiteaway'&&f===2;
  const flank=q.key&&w.length>2.4&&(q.west||q.eastEnd)&&f!==0;
  const full=main||flank||(f===1&&q.eastEnd)||(f===ring.length-1&&q.west);
  if(full&&w.length>2.638)ground(w,i,q,night,main,signs);
  else{
   w.box(0,2.45,-.16,w.length,4.9,.336,slate);
   const n=Math.floor(w.length/4.85);
   for(let j=0;j<n;j++)glass(w,((j+.5)/n-.5)*w.length,2.398,.059,1.666,1.983,false);
  }
  upper(w,q,night,f,full);
  if(q.key==='music'&&main)w.label(0,8.47,.54,8.933,.794,'S. MOUTRIE & Co.',ivory,black);
  if(q.key==='whiteaway'&&main)w.label(0,8.533,.556,22.106,1.116,'WHITEAWAY, LAIDLAW & CO.',ivory,bottle);
  if(q.key==='victoria'&&main)w.label(0,8.724,.555,15.64,1.328,'HALL  &  HOLTZ',ivory,bottle);
  if(q.key==='hardoon'&&w.length<12)for(let k=0;k<3;k++){
   w.box(0,q.h+.875-k*1.083,.132,w.length+1.217*k,1.127,.458,ivory);
   w.box(0,q.h+1.421-k*1.083,.133,w.length+1.239*k,.082,.576,sand);
  }
 });
 const b=(x,y,z,w,height,d,col)=>{
  const p=world(q,x,z);
  h.box(p.x-origin.x,y,p.z-origin.z,w,height,d,col,'paint',q.angle);
 };
 if(q.key==='victoria'||q.key==='whiteaway'){
  const l=q.w*.826;
  b(0,q.h+.72,0,l,1.618,q.d*.695,slate);
  for(const k of pair)b(0,q.h+1.537,k*q.d*.343,l,.17,.21,ivory);
 }
 if(q.w>8.98){
  b(-q.w*.197,q.h+.43,-q.d*.191,2.68,.897,4.851,sand);
  b(-q.w*.197,q.h+.913,-q.d*.191,2.876,.122,4.98,slate);
 }else b(-q.w*.32,q.h+.449,-q.d*.322,.738,1.189,.649,brick);
}

const g=hallWidth;
// A shop's stock repeats across its bays. Keep the cases shallow and
// the overhead route open. Shapes, shelves and fittings share the batch.
function stock(w,x,d,theme,j){
 const palette=[bottle,0x913835,0x3d5281,0x71412a,0x9a6f41,0x2d2925];
 const W=d-.697;
 w.pane(x,1.044,.212,W,.271,teak);
 if(theme===1||theme===4){
  // Cropped bolts of silk or books with paper title slips.
  for(let k=0;k<2;k++){
   const y=.962+k*.739;
   w.box(x,y,.302,W,.067,.326,teak);
   const n=theme===1?5:14;
   for(let t=0;t<n;t++){
    const u=x+((t+.5)/n-.5)*W,c=palette[(j+2*k+7*t)%6];
    const h=theme===1?.38:.391+((13*t+3*j+2*k)%7)*.034;
    w.box(u,y+h/2+.041,.329,W/n-.023,h,.258,c);
    if(theme===1){
     w.box(u,y+.54,.329,W/n-.009,.166,.29,t%2?bronze:bottle);
     w.pane(u,y+.235,.464,.063,.361,ivory);
    }else w.pane(u,y+.665*h,.464,W/n*.473,.191,ivory);
   }
  }
 }else if(theme===2){
  const r=Math.min(W*.111,.315);
  for(const k of [-1,0,1]){
   const u=x+k*W*.321,y=1.591+.318*(k===0);
   w.box(u,y-.385,.288,W*.276,.701,.372,teak);
   w.box(u,y-.634,.32,W*.301,.118,.397,brass);
   brassClock(w,u,y,.511,r);
  }
 }else if(theme===3){
  for(const k of [-1,0,1]){
   const u=x+k*W*.322;
   w.box(u,1.464,.292,W*.259,1.104,.229,red);
   w.pane(u,1.45,.413,W*.137,.716,bottle);
   for(const y of [1.036,1.849])w.box(u,y,.313,W*.281,.049,.302,brass);
   w.pane(u,1.513,.424,.166,.233,ivory);
  }
 }else{
  // Porcelain on stepped plinths.
  for(let k=-2;k<=2;k++){
   const u=x+k*W*.189,y=1.383-.141*Math.abs(k);
   w.box(u,(y+.882)*.5,.308,W*.188,y-.882,.284,teak);
   const r=Math.min(W*.078,.181);
   w.line([u,y,.318],[u,y+.379,.318],r,ivory);
   w.line([u,y+.379,.318],[u,y+.603,.318],r*.482,ivory);
   for(const h of [.054,.313,.593])w.line([u,y+h,.318],[u,y+h+.037,.318],r*(h>.42?.626:1.05),0x173b60);
  }
 }
}
function arcadeDisplay(w,i,name,night){
 const L=w.length,n=Math.max(1,Math.round(L/3.741)),d=L/n;
 const labels=['行 器 瓷','莊 緞 綢','店 錶 鐘','莊 茶','局 書'];
 w.box(0,soffit/2,-.12,L,soffit,.254,0x533529);
 for(let j=0;j<n;j++){
  const x=(j+.5)*d-L/2,t=(Math.floor((i+j)/3)+i*2)%5;
  if((j+i)%3===1){
   door(w,x,3.57,.142,Math.min(d-.322,2.339));
   if(L>12&&Math.abs(x)>3.189)w.label(x,3.171,.47,2.066,.501,labels[t],ivory,t%2?red:bottle);
  }else{
   glass(w,x,2.154,.116,d-.532,2.713,night||j%4!==0,3);
   stock(w,x,d,t,i+j);
   w.box(x,.791,.193,d-.353,.209,.394,brass);
   w.pane(x,2.981,.195,d-.572,.29,t%2?bottle:teak);
   for(let q=-2;q<=2;q++)w.pane(x+q*d*.138,2.974,.206,.072,.27,brass);
  }
  pilaster(w,x+d*.5-.135,0,soffit,.244);
 }
 for(const y of [.208,3.726,4.781])w.box(0,y,.117,L,.122,.295,brass);
 if(name)w.label(0,4.269,.29,Math.min(L-.47,4.411),.792,name,ivory,i%2?bottle:red);
}
function continental(h,night){
 // Three solids leave a real T-shaped lane under the block. Compute the
 // four cut ends on the surveyed walls rather than clipping mannequins.
 const poly=court.polygon;
 const edge=(a,b,u)=>a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0]);
 const north=u=>[u,edge(poly[0],poly[1],u)],south=u=>[u,edge(poly[5],poly[4],u)];
 const east=v=>[edge([poly[2][1],poly[2][0]],[poly[3][1],poly[3][0]],v),v];
 const parts=[
  [poly[0],north(-g),south(-g),poly[5]],
  [north(g),poly[1],poly[2],east(-g),[g,-g]],
  [[g,g],east(g),poly[3],poly[4],south(g)]
 ];
 const signs=[['局 書','店 品 食','行 布'],['房 茶',null,'館 照 相','店 貨 洋','店 具 文'],
  ['行 料 衣','行 品 食',null,'館 茶','行 帽 鞋']];
 parts.forEach((part,k)=>sides(h,part,(w,i)=>arcadeDisplay(w,i,signs[k][i],night)));
 polygon(h,poly,soffit,0xd3bc93);
 polygon(h,poly,court.h,0x766f64);
 sides(h,poly,(w,i)=>{
  const L=w.length,dx=L/Math.max(1,Math.round(L/3.653));
  w.box(0,(court.h+soffit)/2,-.149,L,court.h-soffit,.333,0xb5a38b);
  for(let j=0;j<Math.round(L/dx);j++){
   const u=(j+.5)*dx-L/2;
   w.box(u,17.102,.11,dx*.779,23.313,.139,0x725d4f);
   for(const k of pair){
    w.box(u+k*dx*.409,17.294,.264,.257,23.443,.421,ivory);
    w.box(u+k*dx*.307,17.237,.171,.069,23.091,.23,sand);
   }
   for(let f=0;f<6;f++){
    const y=7.237+3.885*f;
    glass(w,u,y,.161,.601*dx,2.367,night&&((i*5+f*3+j*7)%13<4),3);
    for(const k of [-2,-1,0,1,2])w.line([u,y+1.348,.264],[u+k*.281,y+2.09,.264],.053,brass);
   }
  }
  for(const y of [5.144,5.638,28.721,29.226])w.box(0,y,.293,L,.223,.77,pale);
  if(i===0||i===2||i===4){
   const p=i===0?north(0):i===2?east(0):south(0);
   const x=L/2-Math.hypot(p[0]-poly[i][0],p[1]-poly[i][1]);
   w.label(x,4.238,.73,5.937,1.14,i===0?'場 商 陸 大':'街 陀 佛',light,bottle);
   for(const s of pair)pilaster(w,x+3.172*s,0,5.26,.438);
   w.box(x,4.978,.91,7.561,.187,1.93,sand);
   w.box(x,4.216,.412,6.273,1.337,.521,brass);
  }
 });
 for(const [x,z,w,d,top]of rooftop){
  h.box(x,(top+court.h)/2,z,w,top-court.h,d,lime);
  h.box(x,top-.168,z,w+.649,.336,d+.629,ivory);
  sides(h,[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]],face=>{
   const n=Math.floor(face.length/2.778);
   for(let k=0;k<n;k++){
    const x=face.length*((k+.5)/n-.5);
    for(let y=court.h+1.828;y<top-.81;y+=4.211)glass(face,x,y,.071,1.682,1.998,night&&k%4===1,2);
   }
  });
 }
 // Checkerboard terrazzo floor, brass guides, pendants.
 h.box(0,.002,4.973,6.099,.041,69.399,0xb1a393);
 h.box(14.531,.002,0,22.96,.041,6.096,0xb1a393);
 for(let i=2;i<=16;i++)for(let j=-1;j<=1;j++)if((i+j)%2===0){
  h.box(i*1.49,.027,j*1.494,1.49,.012,1.49,0x6e6358);
 }
 for(let j=-19;j<=25;j++)for(let k=-1;k<=1;k++){
  if((j+k)%2===0)h.box(k*1.494,.027,j*1.49,1.49,.012,1.49,0x6e6358);
 }
 for(const s of pair){
  for(const z of [-16.107,20.76])h.box(s*2.472,.028,z,.071,.014,z<0?26.68:36,brass);
  h.box(14.281,.029,s*2.472,23.639,.012,.076,brass);
 }
 for(const [x,z,y,r]of pendants){
  h.box(x,soffit-.077,z,x?.25:g*2,.224,x?g*2:.281,pale);
  h.cyl(x,4.879,z,.037,.44,brass);
  lantern(h,x,y,z,r,true);
 }
 for(const [name,x,z,a]of guides){
  h.sign(x,3.576,z,3.14,.647,name,light,red,a);
  h.box(x-.047*Math.sin(a),3.576,z-.047*Math.cos(a),3.251,.761,.084,brass,'paint',a);
  for(const s of pair)h.cyl(x+s*.961*Math.cos(a),4.482,z-s*.961*Math.sin(a),.026,1.109,brass);
 }
}
export function easternStreets(scene,plots,night){
 const batches=[-1,0,1,2,3].map(zone=>{
  const lots=plots.east.filter(q=>q===court?zone===-1:q.block<3||q.block===9?zone===0:
   [3,4,10,11,12].includes(q.block)?zone===1:[5,6,13,14].includes(q.block)?zone===2:zone===3);
  const origin=zone===-1?court:lots[Math.floor(lots.length*.5)];
  return {zone,lots,origin};
 });
 return (x,z)=>{
  for(const b of batches){
   const {origin,zone,lots}=b;
   const near=(x-origin.x)**2+(z-origin.z)**2<825**2;
   if(near&&!b.root){
    const h=kit();
    if(zone===-1)continental(h,night);
    else{
     const signs=signPainter(h,night,lots);
     lots.forEach((q,i)=>block(h,q,i,signs,origin,night));signs.finish();
    }
    b.root=finish(h,zone===-1?'大陆商场 · 佛陀街':'南京路东段 '+zone);
    if(zone===-1)b.root.rotation.y=origin.angle;
    b.root.position.set(origin.x,zone===-1?0:-.085,origin.z);
    scene.add(b.root);
   }
   if(b.root)b.root.visible=near;
  }
 };
}

