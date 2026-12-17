import {frame} from './foochow-street.js';
import {drawBays,streetSectors} from './baxian-street.js';
import {angle,world,terrace,skew,cupolas,onion} from './joffre-plan.js';

const pi=Math.PI,signs=[-1,1],cream=0xf4e2bc,plaster=0xe4d8be,pale=0xf4eddd,stone=0xb6aa95,grey=0x8c8271,
 brick=0x884f3e,tile=0xa7482c,red=0x882522,oak=0x66402c,green=0x193e36,blue=0x214768,
 iron=0x202628,copper=0x98704b,ink=0x1b2427,brass=0xe1b84d,slate=0x545454;
const light=(night,i,j)=>night&&Math.abs(i*31+j*13+73)%27<8;
const front=(h,q)=>frame(h,q,0,q.d/2);
export function arch(h,f,x,y,z,r,rise,thick,color,n=16){
 const p=(i,d,t)=>f.p(x+(r+d)*Math.cos(i*pi/n),y+(rise+d)*Math.sin(i*pi/n),z+t);
 for(let i=0;i<n;i++){
  h.quad(p(i,0,0),p(i+1,0,0),p(i+1,thick,0),p(i,thick,0),color);
  h.quad(p(i,0,0),p(i+1,0,0),p(i+1,0,-.211),p(i,0,-.211),grey);
 }
}
export function roof(h,g,w,d,H,rise,color=tile){
 for(const s of signs){
  const p=(x,y,z)=>g.p(x,y,z*s);
  h.quad(p(-w/2-.164,H,d/2+.148),p(w/2+.164,H,d/2+.148),p(w/2+.164,H+rise,0),p(-w/2-.164,H+rise,0),color);
  g.box(0,H-.017,d/2*s,w+.384,.148,.386,slate);
  h.quad(g.p(s*w/2,H,-d/2),g.p(s*w/2,H,d/2),g.p(s*w/2,H+rise,0),g.p(s*w/2,H+rise,0),brick);
 }
 g.box(0,H+rise,0,w+.37,.218,.219,0x632b23);
}
export function fence(f,x,y,z,w,H,panels){
 for(const side of [-.433,.396])f.box(x,y+H*side,z,w,.052,.078,iron);
 for(let k=0;k<=panels;k++)f.box(x+w*(k/panels-.5),y,z,.035,H,.042,iron);
}
function houses(h,q,night){
 const w=q.w,D=q.d-3.31,g=frame(h,q,0,-1.655),f=frame(h,q,0,q.d/2-3.31),rear=frame(h,q,0,-q.d/2,pi);
 const step=(q.h-.237)/q.f,P=q.pitch;
 g.box(0,q.h/2-.042,0,w,q.h+.084,D,brick,'brick');
 roof(h,g,w,D,q.h,q.rise);
 for(const face of [f,rear])for(const y of [.28,step,step*2,q.h-.258])
  face.box(0,y,.046,w+.065,y<1?.56:.129,.146,y<1?grey:0xb27b5b);
 f.box(0,.018,1.666,w,.032,3.312,stone);
 for(let i=0;i<q.n;i++){
  const x=(i+.5)*P-w*.5,seed=i+q.first;
  const entry=i===q.entry?.index;
  const side=seed%2?1:-1;
  for(let j=0;j<q.f;j++){
   const y=(j+.514)*step+.135;
   const lit=light(night,seed,j);
   f.pane(x+side*.166*P,y,.071,.462*P,1.794,'steel',lit);
   f.box(x+side*.166*P,y-.922,.184,.481*P,.104,.298,stone);
   f.box(x+side*.166*P,y+.994,.096,.491*P,.14,.179,0xce9175);
   f.pane(x-side*.231*P,y-.123,.069,.249*P,2.174,j===2?'french':j?'steel':'door',lit);
   rear.pane(-x+.172*P,y,.064,.342*P,1.474,'steel',light(night,seed+1,j));
   rear.pane(-x-.228*P,y-(j?.03:.223),.058,.25*P,j?1.221:2.427,j?'wood':'door',lit);
   if(j===2){
    f.box(x,y-1.134,.464,P*.897,.175,.962,stone);
    fence(f,x,y-.641,.873,P*.859,.893,7);
    for(const k of signs)f.box(x+k*P*.425,y-.311,.448,.065,.066,.88,iron);
   }
  }
  if(seed%2===1||q.f>3){
   const X=x+.307*P;
   g.box(X,q.h+q.rise-.224,-.848,.487,2.383,.825,0x823727,'brick');
   g.box(X,q.h+q.rise+.963,-.848,.618,.194,.947,slate);
   for(const k of signs)g.box(X,q.h+q.rise+1.174,-.848+k*.188,.231,.364,.24,oak);
  }
  f.box(x-.5*P,q.h/2,.112,.082,q.h,.093,0x483e34);
  if(i===q.n-1)f.box(w/2,.721,1.673,.119,1.442,3.324,brick,'brick');
  f.box(x-.5*P,.721,1.673,.119,1.442,3.324,brick,'brick');
  f.box(x-.5*P,1.464,1.673,.169,.071,3.332,slate);
  const gap=entry?1.962:1.189;
  for(const k of signs){
   const width=(P-gap)*.5,xx=x+k*(P-width)*.5;
   f.box(xx,.321,3.193,width,.648,.206,brick,'brick');
   f.box(x+k*gap*.5,1.01,3.187,.23,2.02,.27,brick,'brick');
   f.box(x+k*gap*.5,2.003,3.187,.283,.118,.341,stone);
   fence(f,xx,1.147,3.19,width,1.099,4);
  }
  if(!entry)fence(f,x,.862,3.194,gap,1.601,6);
  else{
   for(const k of signs)for(const y of [.405,1.599])f.box(x+k*.977,y,2.68,.075,.089,.986,iron);
   f.face(x-1.22,1.54,3.353,.579,.394,'64',pale,green);
   f.box(x-.276,.046,1.614,1.254,.025,3.294,0xb9ad9b);
   f.ball(x-.871,2.618,.226,.122,cream,night?'glow':'paint');
  }
  if(!entry&&seed%4===1){
   const u=x+.322*P*side;
   h.cyl(...f.p(u,.254,2.273),.174,.439,tile,'paint',8,.268);
   for(const j of signs){
    f.rod(u,.361,2.273,u+j*.081,1.021,2.273,.018,oak);
    f.ball(u+j*.14,.896+j*.131,2.273,.222,j===1?0x395e37:0x5e712d);
   }
  }
  if(seed%8===4){
   f.rod(x-.354*P,7.949,.812,x+.354*P,7.879,.812,.016,iron);
   for(const j of signs)f.box(x+j*.134*P,7.529,.825,.782,.754,.051,j===1?0xe7dfcc:0x678294);
  }
  if(seed%6===1)f.box(x+side*.166*P,2.821,.32,.484*P,.115,.731,green);
 }
 for(const k of signs){
  const side=frame(h,q,k*w/2,-1.655,k*pi/2);
  for(let j=1;j<q.f;j++)for(const a of signs)side.pane(a*D*.221,(j+.546)*step,.039,1.351,1.652,'steel',light(night,j,a));
  side.box(0,.364,.066,D,.73,.141,grey);
  if(q.key.startsWith('joffreEast')&&k<0){
   side.face(-D*.211,2.774,.17,2.368,.664,['弄 前','弄 中','弄 後'][Number(q.key.at(-1))],pale,green);
  }
 }
}

function drum(h,q,night){
 const g=frame(h,q),wall=0xece6d9,dark=0x23558d;
 g.box(0,4.948,0,26.42,9.934,26.42,wall);
 for(let j=0;j<4;j++){
  const turn=j*pi/2;
  const f=frame(h,q,Math.sin(turn)*13.214,Math.cos(turn)*13.214,turn);
  for(const y of [.327,9.637])f.box(0,y,.035,26.531,.512,.314,y<1?grey:plaster);
  for(const [z,R,H,rise,length]of [[0,5.932,10.48,4.093,9.61],[4.268,5.18,6.47,3.258,4.269]]){
   f.box(0,H*.5,z-length/2,R*2,H,length,wall);
   for(let i=0;i<18;i++){
    const p=(k,d)=>f.p(R*Math.cos(k*pi/18),H+rise*Math.sin(k*pi/18),d);
    h.quad(p(i,z),p(i+1,z),p(i+1,z-length),p(i,z-length),0x6d777a);
    h.quad(p(i,z),p(i+1,z),f.p(0,H,z),f.p(0,H,z),wall);
   }
   arch(h,f,0,H,z+.118,R,rise,.286,plaster);
   arch(h,f,0,H,z+.205,R-.654,rise-.568,.136,stone);
  }
  for(const s of signs){
   const x=s*9.332;
   f.pane(x,5.28,.059,2.355,6.355,'arched',night);
   for(const k of signs)f.box(x+k*1.48,4.179,.149,.312,5.134,.348,plaster);
   arch(h,f,x,7.272,.366,1.373,1.763,.33,plaster);
   for(const i of [5.643,12.88])f.box(s*i,5.453,.176,.616,10.929,.478,wall);
   for(const y of [.464,1.091,6.781])f.box(s*4.739,y,4.282,.907,.222,.376,stone);
  }
  f.pane(0,11.61,.095,2.186,3.697,'arched',night);
  arch(h,f,0,12.229,.318,1.147,1.21,.263,plaster);
  for(let i=-1;i<=1;i++){
   f.pane(2.372*i,2.986,4.352,1.962,4.426,j===0?'door':'arched',night);
   arch(h,f,2.372*i,4.248,4.589,1.061,1.392,.236,plaster);
   f.box(2.372*i,1.951,4.427,2.017,.123,.396,copper);
  }
  for(let i=0;i<3;i++)f.box(0,.083+i*.164,4.808-i*.281,7.719,.166,1.167-.122*i,stone);
 }
 for(const [x,z,r,base,loft,pole]of cupolas){
  const central=r>5,foot=central?10.61:9.928,R=r*.824,n=central?40:24;
  const col=(y,rad,H,c,top=rad)=>h.cyl(...g.p(x,y,z),rad,H,c,'paint',n,top);
  if(central){
   col(12.705,7.961,4.195,wall);
   for(let k=0;k<14;k++){
    const f=frame(h,q,7.462*Math.sin(k*pi/7),7.462*Math.cos(k*pi/7),k*pi/7);
    f.pane(0,12.392,.39,1.332,3.215,'arched',night);
    arch(h,f,0,13.575,.432,1.098,1.231,.176,plaster);
   }
   col(14.978,8.011,.382,stone);
   col(15.794,7.922,1.318,plaster,4.851);
  }
  const low=central?16.245:foot;
  col((base+low)/2,R,base-low,wall);
  for(const y of [low+.274,base-.353,base-.127])col(y,R+.216,.163,plaster);
  const count=central?12:8;
  for(let k=0;k<count;k++){
   const a=2*pi*k/count,f=frame(h,q,x+R*Math.sin(a),z+R*Math.cos(a),a);
   const y=(low+base)*.5;
   f.pane(0,y,.054,.783,(base-low)*.565,'arched',night);
   f.box(.568,y,-.028,.16,(base-low)*.693,.134,plaster);
   f.box(-.568,y,-.028,.16,(base-low)*.693,.134,plaster);
  }
  for(let j=0;j<n;j++){
   const p=(k,i,t=0)=>g.p(x+Math.sin(2*pi*k/n)*(r*onion[i][1]+t),base+loft*onion[i][0],z+Math.cos(2*pi*k/n)*(r*onion[i][1]+t));
   for(let i=1;i<onion.length;i++){
    h.quad(p(j,i-1),p(j+1,i-1),p(j+1,i),p(j,i),i<2?dark:0x3379ab,'metal');
    if(!(j%2))h.rod(p(j,i-1,.017),p(j,i,.017),.023,0x325983,'paint',5);
   }
  }
  const y=base+loft;
  g.ball(x,y+.161,z,.275,brass,'metal');
  g.rod(x,y,z,x,y+pole,z,.052,brass,'metal');
  for(const [offset,len]of [[.818,.228],[.634,.369],[.374,.212]])
   g.rod(x-len*pole,y+pole*offset,z,x+len*pole,y+pole*offset,z,.047,brass,'metal');
 }
}

const legends={
 tchaka:['TCHAKALIAN  BROTHERS','昌 大 老'],branch:['TCHAKALIAN  ·  781'],
 renaiss:['LA   RENAISSANCE'],zaria:['行 銀 濟 信'],studio:['館 相 照','P H O T O   ·   S T U D I O'],
 terraceStores:['房 藥 大','M O D E S','店 貨 百','茶 莊','P A P E T E R I E','行 錶 鐘','B O T T I E R'],
 eastStores:['店 裝 西','P A T I S S E R I E','店 綢 服'],westCorner:['S A L O N','所 髮 理'],
 cathayCourt:['行 洋   L. BARANOVSKY   靈 百','GRIGORIEFF  &  CO','PETROFF','NOUVEAUTÉS','行 紗 呢','LINGERIE'],
 ida:['店 貨 南','M A G A S I N S'],hospital:['院 醫 和 怡'],jeanne:['ÉCOLE   STE   JEANNE'],parish:['ЕПАРХИЯ'],
 henry:['HENRY'],astrid:['ASTRID   APARTMENTS']
};
function showWindow(f,x,w,goods,index){
 for(let j=-2;j<=2;j++){
  const xx=x+j*w*.139,z=.167;
  if(goods==='tchaka'||goods==='branch'){
   const size=.532+(j%2)*.11;
   f.box(xx,.81,z,w*.12,.128,.35,cream);
   f.box(xx,1.021,z,w*.106,size*.628,.31,j%2?0xc67530:0xeec578);
   f.box(xx,1.05+size*.32,z,w*.109,.062,.325,pale);
  }else if(goods==='astrid'||goods==='studio'){
   f.box(xx,.996+(j%2)*.089,z,w*.123,.568,.107,cream);
   f.box(xx,1.031+(j%2)*.089,z+.066,w*.093,.439,.04,j%2?oak:slate);
  }else if(goods==='cathayCourt'){
   const tint=[red,0x304455,oak,cream,green,slate][(index+j+2)%6];
   f.box(xx,1.286,z,w*.119,1.421,.175,tint,'paint',.137*j);
   f.box(xx,1.812,z+.086,w*.105,.135,.073,brass);
  }
 }
}
function facade(h,q,night){
 const {key,w:W,d:D,h:H,f:floors}=q,w=W/2,d=D/2,g=frame(h,q),labels=legends[key];
 const flats=key.startsWith('cathay'),school=key==='jeanne',astrid=key==='astrid',cafe=key==='renaiss',bread=key==='tchaka'||key==='branch';
 const privateDoor=['hospital','jeanne','parish','henry'].includes(key);
 const tint=flats?0x8e4836:school?0xa96149:astrid||key==='ida'?0xe6cd98:bread?0xe2d5c6:cafe?0xf7eccf:plaster;
 const ring=q.polygon||[[-w,d],[w,d],[w,-d],[-w,-d]],base=cafe?5.071:4.522,step=(H-base)/(floors-1);
 if(!q.polygon)g.box(0,H/2-.08,0,W,H+.16,D,tint,flats||school?'brick':'paint');
 const pt=([x,z],y)=>g.p(x,y,z);
 for(let i=0;i<ring.length;i++){
  const A=ring[i],B=ring[(i+1)%ring.length],[x,z]=A,[X,Z]=B,L=Math.hypot(X-x,Z-z);
  const f=frame(h,q,(x+X)*.5,(z+Z)*.5,Math.atan2(z-Z,X-x));
  if(q.polygon){
   h.quad(pt(A,-.166),pt(B,-.166),pt(B,H),pt(A,H),tint);
   h.quad(g.p(0,H,0),pt(A,H),pt(B,H),g.p(0,H,0),slate);
  }
  const main=i===(q.cut?1:0),notch=!!q.cut&&i===0,retail=labels&&!privateDoor&&(main||notch||q.cut&&i===4||astrid&&i!==2);
  const count=Math.max(1,Math.round(L/(flats?4.48:cafe?5.67:4.012))),pitch=L/count;
  f.box(0,.271,.031,L,.57,.163,grey);
  f.box(0,base-.047,.071,L+.179,.197,.385,stone);
  f.box(0,H-.186,.102,L+.32,.291,.488,pale);
  f.box(0,H-.381,.054,L+.19,.089,.303,grey);
  for(let j=0;j<count;j++){
   const u=(j+.5)*pitch-L/2;
   if(retail){
    const isDoor=notch||j===Math.floor(count*.5)||count>6&&j%4===2;
    f.pane(u,1.787,.077,pitch*.916,3.294,isDoor?'door':'shop',night);
    if(!isDoor)showWindow(f,u,pitch,key,j);
    f.box(u-pitch/2+.08,2.083,.121,.203,4.163,.251,flats?stone:green);
   }else{
    const door=main&&j===Math.floor(count/2);
    f.pane(u,door?1.502:2.12,.09,pitch*(door?.586:.62),door?3.005:2.03,door?'door':school?'arched':'steel',light(night,j,1));
    if(door){
     f.box(u,3.264,.512,pitch*.839,.164,1.13,oak);
     if(labels)f.face(u,3.872,.216,Math.min(W-.28,7.43),.794,labels[0],pale,green);
    }
   }
   const pier=flats||school,balcony=key==='ida'&&notch||astrid&&i!==2&&(j===0||j===count-1);
   if(pier){
    const a=u-.482*pitch;
    f.box(a,(base+H)/2-.09,.152,.476,H-base-.069,.317,tint,'brick');
    for(const y of [base+.311,H-.52])f.box(a,y,.196,.664,.263,.439,stone);
   }
   for(let r=1;r<floors;r++){
    const y=base+(r-.489)*step,front=balcony?.578:.087;
    if(balcony)f.box(u,y-.023,.231,pitch*.864,step,.614,tint);
    const style=school||flats&&r===3?'arched':cafe?'shop':astrid?'steel':'french';
    f.pane(u,y,front,pitch*(cafe?.913:astrid?.779:.568),step*.639,style,light(night,j+key.length,r));
    f.box(u,y-.339*step,front+.048,pitch*(cafe?.919:.805),.131,.286,pale);
    if(astrid&&r<7)f.box(u,y+.476*step,front-.011,pitch*.571,.413,.119,0x527570);
   }
  }
  if(retail){
   const signset=notch&&bread?['TCHAKALIAN   BROTHERS']:main?labels:[labels.at(-1)],n=signset.length;
   for(let j=0;j<n;j++){
    const length=L/n,xx=-L/2+(j+.5)*length;
    f.face(xx,base-.639,.218,length-.103,.913,signset[j],bread?cream:pale,bread?red:astrid?green:flats?[ink,red,green][j%3]:blue);
    if(bread||cafe){
     const stripes=Math.ceil(length/.534);
     for(let t=0;t<stripes;t++){
      const X=xx+length*((t+.5)/stripes-.5),C=t%2?cream:bread?red:green;
      h.quad(f.p(X-length/stripes*.5,base-1.103,.24),f.p(X+length/stripes*.5,base-1.103,.24),
       f.p(X+length/stripes*.5,base-1.495,1.526),f.p(X-length/stripes*.5,base-1.495,1.526),C);
      f.box(X,base-1.601,1.501,length/stripes+.003,.229,.072,C);
     }
    }
   }
   if(astrid&&main)f.title(0,2.812,.146,6.232,.494,"GEORGE'S   PHOTO   STUDIO",cream,ink);
  }
  if(flats&&Math.abs(Z-z)<.01){
   for(let k=1;k<count;k+=4){
    const X=pitch*(k+.25)-L/2,Y=H-.503;
    h.quad(f.p(X-3.494,Y,.394),f.p(X+3.494,Y,.394),f.p(X,H+2.247,.394),f.p(X,H+2.247,.394),tint,'brick');
    for(const side of signs){
     f.rod(X+3.49*side,Y,.452,X,H+2.247,.452,.129,pale);
     f.pane(X+side*.49,H+.385,.421,.717,1.137,'arched',false);
    }
   }
  }
 }
 if(q.rise){
  roof(h,g,W,D,H,q.rise,school?slate:tile);
  for(let i=3.135;i<W;i+=13.814){
   g.box(i-w,H+q.rise-.236,-.683,1.163,2.06,.812,brick,'brick');
   g.box(i-w,H+q.rise+.763,-.683,1.34,.184,.977,stone);
  }
 }
 const f=front(h,q);
 if(astrid){
  for(const side of [0,1,-1]){
   const t=3.384-Math.abs(side)*1.186;
   f.box(side*1.53,H+t/2,-2.28,1.558,t,4.568,0xd1b77e);
   for(const x of [-.35,0,.35])f.box(x+side*1.53,H+t/2,.083,.107,t,.165,0x5a735e);
  }
 }else if(cafe){
  fence(f,0,H+.464,-.117,W-.283,.974,39);
  for(const s of signs)for(const side of signs){
   const x=side*6.541+s*3.34;
   f.rod(x,H,-.29,x,H+2.511,-.29,.049,copper);
   f.box(x,H+2.5,-2,.119,.15,3.757,oak);
  }
  for(const side of signs)for(let i=-7;i<=7;i++)f.box(side*6.54+i*.462,H+2.557,-2.077,.462,.065,3.703,i%2?cream:green);
 }else if(key==='zaria')f.face(0,H-.921,.201,10.026,.891,'« З А Р Я »   ·   Ш А Н Х А Й',pale,red);
}

function hall(h,q,night){
 const f=front(h,q),g=frame(h,q),H=q.h,w=q.w,d=q.d;
 g.box(0,H/2-.07,0,w,H+.14,d,0xeee9de);
 const x=4.301;
 roof(h,g,w,d,H,1.735,slate);
 for(const s of signs){
  const side=frame(h,q,s*w*.5,0,s*pi/2);
  for(let j=0;j<5;j++){
   const u=(j-2)*4.526;
   for(let i=0;i<3;i++)side.pane(u,2.739+4.45*i,.063,2.331,2.913,'steel',light(night,j,i));
  }
 }
 for(let i=-8;i<=8;i++){
  const u=x+(i-1)*4.187;
  f.box(u-1.95,7.261,.097,.347,14.352,.386,pale);
  for(let j=0;j<3;j++){
   const door=Math.abs(i)<=1&&!j;
   f.pane(u,j?j===1?7.596:12.028:door?1.698:2.223,.063,door?3.17:2.641,door?3.281:j===1?5.202:2.307,door?'door':'steel',night&&Math.abs(i)<6);
  }
 }
 for(const y of [4.312,10.613,H-.129])f.box(0,y,.144,w+.34,.247,.731,plaster);
 f.box(x,3.701,1.313,14.266,.318,2.927,green);
 f.face(x,3.651,2.809,13.923,.851,'場 動 運 央 中    ·    HAI   ALAI',cream,green);
 const post=x-7.37;
 f.box(post,10.483,.93,.269,13.881,2.031,green);
 for(const s of signs){
  const blade=frame(h,q,post+s*.152,d/2+.94,s*pi/2);
  [...'AUDITORIUM'].forEach((c,j)=>blade.title(0,16.325-j*1.270,.012,1.041,1.075,c,cream));
 }
 for(const s of signs){
  const t=x+s*11.826;
  f.box(t,1.212,.398,4.754,2.413,.847,oak);
  for(const xx of [-1,1]){
   f.pane(t+xx,1.676,.837,1.651,1.142,'steel',night);
   f.box(t+xx,1.1,.981,1.897,.109,.421,cream);
  }
  f.face(t,2.886,.454,5.273,.684,'處 票 售    ·    TICKETS',pale,blue);
 }
}
function yard(h,q){
 const f=front(h,q),g=frame(h,q),w=q.w,d=q.d;
 g.box(0,.018,0,w,.032,d,grey);
 g.box(0,1.31,-d*.5+.119,w,2.62,.241,brick,'brick');
 for(const side of signs){
  g.box(side*(w*.5-.116),1.306,0,.23,2.612,d,brick,'brick');
  f.box(side*(w*.25+2.205),1.306,-.116,w*.5-4.41,2.612,.24,brick,'brick');
  f.box(side*4.533,1.607,0,.511,3.214,.459,oak);
 }
 f.face(0,3.436,.071,9.791,.861,'棧 煤    ·    CHARBONS',cream,ink);
 g.box(9-w/2,2.496,-.5,18.046,4.994,d-9,oak,'wood');
 g.box(9-w/2,5.029,-.5,19.252,.18,d-8,slate);
 for(const x of [0,22.54]){
  g.box(x,.527,-3.981,17.237,1.067,35.51,oak);
  for(let i=0;i<16;i++)for(let j=0;j<8;j++){
   const p=Math.sin(i*83+j*53+x),v=.756+.138*p;
   h.ball(...g.p(x+2.048*(j-3.5),1.202,-3.981+(i-7.5)*2.161),1.389,1.044+v*(1-Math.abs(j-3.5)*.222),1.451,p>.5?0x383939:0x272829,'paint',6);
  }
 }
 for(let i=0;i<4;i++){
  const x=11.483+3.45*i,z=d/2-5.913;
  g.box(x,.667,z,1.068,.311,1.678,oak,'wood');
  for(const k of signs){
   const X=x+.614*k;
   g.rod(X-.068,.421,z,X+.068,.421,z,.416,iron);
   g.rod(x+.41*k,.662,z,x+.422*k,.581,z-2.236,.052,oak);
  }
 }
}
function lanes(h,night){
 const origin={...terrace(0,0),angle:angle-skew,a:Math.cos(angle-skew),b:-Math.sin(angle-skew)},g=frame(h,origin);
 const path=0x9e9589;
 g.box(0,.014,59.466,5.983,.025,118.016,path);
 for(let i=0;i<3;i++){
  const z=74.725+i*20.741;
  g.box(48.412,.017,z,141.852,.028,4.388,path);
  for(const s of signs)g.box(48.412,.031,z+2.015*s,141.852,.018,.18,slate);
  for(let t=-1;t<8;t++)g.box(t*14.154,.033,z+2.023,.582,.026,.263,iron);
 }
 g.box(51,.014,148.161,4.266,.029,61.862,path);
 for(const x of [-2.819,2.819])g.box(x,.029,59.468,.176,.021,118.026,slate);
 g.box(61.942,.015,29.993,6.078,.022,52.096,path);
 const gate=(u,v,W,num,text)=>{
  const f=frame(h,origin,u,v,pi);
  for(const s of signs){
   const x=W*s/2;
   f.box(x,1.967,0,.416,3.94,.58,brick,'brick');
   for(const y of [.35,3.612,4.1])f.box(x,y,0,.534,y===.35?.71:.193,.672,stone);
   f.ball(x,4.396,0,.245,cream,night?'glow':'paint');
   for(let i=0;i<7;i++)f.box(x-s*.102,1.379,-.317-i*.21,.049,2.521,.036,iron);
   for(const y of [.326,1.974,2.548])f.box(x-s*.102,y,-.917,.064,.052,1.481,iron);
  }
  f.box(0,3.619,0,W,.197,.262,green);
  f.face(0,3.82,.135,W*.714,.877,text,pale,green);
  f.face(W*.5,2.379,.343,.435,.322,num,cream,blue);
 };
 gate(0,3.55,5.126,'927','坊 飛 霞');
 gate(61.942,4.932,5.384,'899','坊 德 來');
 const side=frame(h,origin,3.059,18.554,-pi/2);
 side.face(0,2.994,.172,2.733,.704,'坊 晉 汾   925',cream,green);
}
// The private plot at the southwest end of the block and the two long
// buildings of the Cathay Flats have open courts on the trade plan.
// The planting, garden paths and railings are inferred.
function gardens(h,q,night){
 const g=frame(h,{...world(0,0),angle,a:Math.cos(angle),b:-Math.sin(angle)});
 const tree=(x,z,H,i)=>{
  g.rod(x,0,z,x-.117,H*.612,z+.07,.126,0x554130);
  for(let j=0;j<5;j++){
   const a=i+j*2.4,X=x+Math.cos(a)*1.063,Z=z+Math.sin(a)*.973,Y=H*(j%2?.765:.583);
   g.rod(x,H*.442,z,X,Y,Z,.048,oak);
   h.ball(...g.p(X,Y+.652,Z),1.427,1.159,1.196,[0x465c36,0x446239,0x797c3c,0x655f29][(i+j)%4],'paint',7);
  }
 };
 if(q.key==='cathayRear'){
  for(let i=0;i<6;i++){
   const x=298.411+14.422*i,z=-38.534-(i-2)*.271;
   g.box(x,.063,z,10.443,.113,3.691,0x405d36);
   for(const s of signs)g.box(x,.141,z+s*1.806,10.732,.172,.152,stone);
   tree(x-2.447,z,6.073+i%2,i);
   tree(x+2.498,z,5.84,i+2);
  }
  return;
 }
 g.box(39.382,.013,160.514,61.197,.024,47.865,0x405b35);
 g.box(23.398,.028,175.929,2.759,.02,17.884,stone);
 g.box(36.628,.029,172.713,27.143,.019,2.341,stone);
 for(let i=0;i<40;i++){
  const a=2*pi*i/40,p=(k,r)=>g.p(52.442+(10.612+r)*Math.cos(k*pi/20),.041,158.177+(13.613+r)*Math.sin(k*pi/20));
  h.quad(p(i,0),p(i+1,0),p(i+1,1.671),p(i,1.671),0xc5b590);
  if(i%2===0)h.ball(...g.p(52.442+9.7*Math.cos(a),.323,158.177+12.327*Math.sin(a)),1.171,.535,1.094,0x365139,'paint',7);
 }
 for(const [i,[x,z]] of [[12,141],[23,143],[31,140],[36,149],[12,160],[12,174],[34,178],[47,152],[63,141],[63,178],[56,159]].entries()){
  tree(x,z,6.511+i%4,i);
 }
 for(const x of [19,28]){
  g.box(x,1.141,184.06,.412,2.267,.412,brick,'brick');
  g.ball(x,2.399,184.06,.198,cream,night?'glow':'paint');
 }
}
export function drawJoffre(h,lots,night){
 const plain=[];
 for(const q of lots){
  if(q.fill)plain.push(q);
  else if(q.house){
   houses(h,q,night);
   if(q.key==='joffreGate')lanes(h,night);
  }else if(q.key==='mother')drum(h,q,night);
  else if(q.key==='coal')yard(h,q);
  else if(q.key==='auditorium')hall(h,q,night);
  else{
   facade(h,q,night);
   if(q.key==='villa318'||q.key==='cathayRear')gardens(h,q,night);
  }
 }
 drawBays(h,plain,night);
}
export function joffreStreet(build,material,plan,night){
 return streetSectors(build,material,plan,night,drawJoffre,q=>!q.house&&!q.fill,'霞飞路');
}
