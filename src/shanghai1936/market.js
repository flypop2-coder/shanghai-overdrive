import * as T from 'three';
import {hall,illustration} from './hall.js';
import {structures,bridge,grove,mounds,westGarden,innerGarden,precinct,halfDeck} from './market-plan.js';

const pi=Math.PI,both=[-1,1],grey=0x75726b,lime=0xd0c7b1,stone=0x998b76,iron=0x2b312f,
 bark=0x583427,walnut=0x4f281c,ink=0x222624,red=0x802d20,carmine=0xa93220,
 gold=0xd8a053,light=0xffe4a6,tile=0x414443,lead=0x505352,white=0xe4d5ba,jade=0x28493e;
const plaster=[0xd7ceb7,0xb4a992,0xd7bf9b,0xb8afa1,0xcfc4ae];
// Local +Z faces the street. Work in the same frame as plan picking and collision.
// Instances and labels share a small number of batches per precinct.
function frame(h,q){
 const {x,z,a,b,angle}=q;
 const pt=(u,y,v)=>[x+a*u-b*v,y,z+b*u+a*v];
 return {
  box(u,y,v,w,k,d,c,type='paint',turn=0){h.box(...pt(u,y,v),w,k,d,c,type,turn+angle);},
  ball(u,y,v,r,k,d,c,type='paint',n=8){h.ball(...pt(u,y,v),r,k,d,c,type,n);},
  cyl(u,y,v,...args){h.cyl(...pt(u,y,v),...args);},
  quad(l,m,n,o,...args){h.quad(pt(...l),pt(...m),pt(...n),pt(...o),...args);},
  rod(l,m,...args){h.rod(pt(...l),pt(...m),...args);},
  sign(u,y,v,w,k,text,fg,bg,turn=0){h.sign(...pt(u,y,v),w,k,text,fg,bg,turn+angle);}
 };
}
function lathe(h,pt,r,c,n=6){
 for(let i=0;i<pt.length-1;i++)h.rod(pt[i],pt[i+1],r,c,'paint',n);
}
// Sweep each family of rafters. The hip cuts in before the upper gable.
// A flat gable, a hip-and-gable and a rolled gable have different end walls.
function eaves(h,X,Y,Z,W,D,H,style='hip',quality=1){
 const gable=style==='gable',rolled=style==='roll',wing=style==='imperial';
 const r=W*.5,t=D*.5,lift=gable?.11:Math.min(wing?1.94:1.26,H*.39),
  n=quality===0?4:quality===1?10:16,m=quality===0?2:5;
 const p=(s,k,j)=>{
  const q=j/m,shrunk=gable?0:Math.min(t*.74,r*.36)*Math.min(1,q*1.8);
  const y=Y+H*(rolled?Math.pow(Math.sin(q*pi/2),1.83):q*(.44+q*.56))+lift*k**6*(1-q*.71);
  return [X+k*(r-shrunk),y,Z+s*t*(1-q)];
 };
 for(const s of both){
  for(let i=0;i<n;i++){
   const a=2*i/n-1,b=a+2/n;
   for(let j=0;j<m;j++)h.quad(p(s,a,j),p(s,b,j),p(s,b,j+1),p(s,a,j+1),i%2?tile:0x3e403e,'tiles');
   h.rod(p(s,a,0),p(s,b,0),quality?.099:.125,lead,'paint',6);
   if(quality===2){
    const lower=k=>{const [u,y,v]=p(s,k,0);return [u,y-.217,v];};
    h.quad(p(s,a,0),p(s,b,0),lower(b),lower(a),walnut);
    h.rod(lower(a),lower(b),.049,wing?gold:bark);
   }
  }
  for(let j=0;j<m;j++){
   const a=p(1,s,j),b=p(-1,s,j),l=p(1,s,j+1),k=p(-1,s,j+1);
   h.quad(a,b,k,l,gable||j>=m*.6?lime:tile);
   for(const side of both)h.rod(p(side,s,j),p(side,s,j+1),wing?.177:.105,lead,'paint',6);
  }
  if(quality===2){
   for(const k of both){
    const [a,y,b]=p(s,k,0);
    lathe(h,[[a,y,b],[a+k*.386,y+.268,b+s*.279],[a+k*.561,y+.637,b+s*.36]],.089,lead);
    for(let j=0;j<4;j++){
     const [u,v,w]=p(s,k,.55+j*.37);
     h.ball(u,v+.17,w,.11,.165,.096,j?stone:gold);
    }
   }
  }
 }
 if(!rolled){
  const [a,y]=p(1,1,m),span=a-X;
  h.box(X,y-.034,Z,span*2,.28,.282,lead);
  for(const s of both){
   const at=(k,v)=>[X+s*span*k,y+v,Z];
   lathe(h,[at(0,.088),at(.72,.088),at(.94,.165),at(1.04,.44),at(1.061,quality===2?1.1:.67)],wing?.221:.123,lead);
   if(quality===2){
    h.ball(...at(.97,.46),.281,.241,.258,stone);
    for(let j=1;j<8;j++)h.box(...at(j/9,.303),.202,.214,.183,grey);
   }
  }
 }
}
function lamp(h,x,y,z,night,r=.22){
 h.rod([x,y+.31,z],[x,y+.91,z],.016,ink);
 h.ball(x,y,z,r,r*1.43,r,night?0xda5128:carmine,night?'glow':'paint',10);
 for(const k of both)h.cyl(x,y+k*r*1.19,z,r*.71,.086,gold,'paint',10);
 h.cyl(x,y-r*1.81,z,.036,.242,carmine,'paint',6);
}
function plaque(h,x,y,z,name,w,k=.684){
 h.box(x,y,z,w+.14,k+.142,.128,walnut);
 h.box(x,y,z+.076,w+.046,k+.045,.041,gold);
 h.sign(x,y,z+.108,w,k,[...name].reverse().join('　'),0xffdc91,0x243c34);
}
function gridWindow(h,x,y,z,w,k,warm,details=1){
 const m=warm?'glow':'paint';
 h.box(x,y,z,w+.12,k+.109,.143,walnut);
 h.box(x,y,z+.083,w,k,.048,warm?0xd79551:0x33413e,m);
 const n=details===2?Math.max(2,Math.round(w/.34)):3;
 for(let i=1;i<n;i++)h.box(x+w*(i/n-.5),y,z+.116,.043,k,.044,bark);
 for(const f of details===2?[-.31,.023,.27,.37]:[.16])h.box(x,y+k*f,z+.12,w,.045,.048,walnut);
 if(details===2)for(let i=0;i<n;i++){
  h.box(x+w*((i+.5)/n-.5),y+k*.318,z+.142,w/n*.61,.107,.04,bark);
 }
}
function bay(h,x,y,z,w,k,n,night,detailed=false){
 const gap=w/n;
 h.box(x,y+k*.5,z,w,k,.28,bark);
 for(let i=0;i<n;i++){
  const X=x+gap*(i+.5-n*.5);
  gridWindow(h,X,y+k*.525,z+.152,gap-.188,k-.535,night&&(detailed||i%3!==1),detailed?2:1);
  if(detailed)h.box(X,y+.37,z+.305,gap-.126,.399,.062,0x683929);
 }
}
function balustrade(h,x,y,z,w,c=red){
 for(const l of [.143,.882])h.box(x,y+l,z,w,.088,.113,c);
 const n=Math.round(w/.31);
 for(let i=0;i<=n;i++){
  const r=i%5?.057:.112;
  h.box(x+w*(i/n-.5),y+.518,z,r,.841,r,c);
 }
}
function rowHouse(h,q,i,night){
 const {w,d}=q,r=w/2,t=d/2,k=q.h-1.71,second=k>7;
 const stoneColor=plaster[i%plaster.length],timber=i%3===0?0x514239:bark;
 for(const s of both){
  // Threshold, drainage pipe and recessed side lights on exposed end walls.
  h.box(s*(r-.061),.307,0,.133,.62,d-.229,grey);
  h.cyl(s*(r-.055),k*.5,t-.493,.048,k,0x544f48,'paint',6);
  h.box(s*(r-.058),k-.21,0,.19,.126,d-.15,bark);
  if(q.type==='house'||i%3===1)for(const v of [-.231,.231]){
   const X=s*(r-.063),Y=k*.64,Z=v*d;
   h.box(X,Y,Z,.124,1.34,1.15,bark);
   h.box(X+s*.064,Y,Z,.034,1.18,.968,ink);
   for(const l of [-.22,.22])h.box(X+s*.102,Y,Z+l,.041,1.26,.045,bark);
   h.box(X+s*.054,Y-.711,Z,.331,.105,1.331,stone);
  }
 }
 h.box(0,k*.5-.034,0,w-.22,k,d-.34,stoneColor);
 h.box(0,.366,0,w-.15,.794,d-.202,grey);
 const bottom=second?3.064:2.963;
 h.box(0,1.562,t-.059,w-.62,2.8,.31,timber);
 for(let j=-1;j<=1;j++){
  const x=j*(w-.978)/3;
  if(j)gridWindow(h,x,1.695,t+.085,(w-1.41)/3,1.667,night&&(i+j)%3===1);
  else h.box(x,1.34,t+.134,2.14,2.56,.08,night&&i%3?0x9d633c:ink,night&&i%3?'glow':'paint');
 }
 h.box(0,bottom+.085,t+.09,w-.3,.287,.7,walnut);
 const curtain=[0x204638,0x84432c,0x4b504c,0x8a774b,0x743830][i%5];
 if(i%4!==0){
  const f=r-.46;
  h.quad([-f,3.1,t],[f,3.1,t],[f,2.711,t+.884],[-f,2.711,t+.884],curtain);
  h.box(0,2.61,t+.873,f*2,.221,.068,curtain);
 }
 for(const side of both)h.box(side*(r-.25),k/2,t-.019,.353,k,.35,grey);
 for(let j=0;j<(second?2:1);j++){
  const y=bottom+(k-bottom)*(j+.5)/(second?2:1);
  for(const s of both){
   gridWindow(h,s*w*.231,y,t-.074,w*.295,1.51,night&&(i+j*3+(s>0?2:0))%7===0);
   h.box(s*w*.243,y,-t+.128,w*.273,1.341,.132,0x39413c);
  }
 }
 eaves(h,0,k,0,w+.144,d+.826,1.635,'gable',0);
}
function merchant(h,q,i,night){
 const {w,d,name}=q,t=d/2,r=w/2,stage=q.type==='stage',big=q.type==='playhouse',tall=q.h>9.1;
 const y=tall?q.h-2.194:q.h-1.985;
 const wood=i%3?walnut:0x593124;
 h.box(0,y/2-.05,-.525,w-.39,y,d-1.41,stage?0xd1bea0:plaster[i%5]);
 h.box(0,.447,0,w-.22,.941,d-.226,stone);
 const n=Math.max(3,Math.round(w/3.1));
 for(const s of both){
  h.box(s*(r-.381),y*.5,t-.388,.431,y,.496,wood);
  for(let j=0;j<n;j++){
   const l=(j+.5-n*.5)*(d-2)/n;
   h.box(s*(r-.155),y*.661,l,.14,1.731,(d-2)/n*.66,ink);
  }
 }
 bay(h,0,0,t-1.042,w-1.11,3.27,n,night,true);
 h.box(0,3.26,t-.244,w+.22,.28,2.45,wood);
 for(let j=0;j<=n;j++){
  const X=(j-n/2)*(w-1.48)/n;
  h.cyl(X,1.598,t-.083,.149,3.244,red,'paint',8);
  h.cyl(X,.219,t-.083,.228,.49,stone,'paint',8);
  h.box(X,2.85,t-.128,.143,.562,.301,gold);
  h.cyl(X,(y+3.26)/2,t-.083,.102,y-3.26,wood,'paint',8);
  if(j>0&&j<n)lamp(h,X,2.595,t+.35,night);
 }
 bay(h,0,3.38,t-1.092,w-.963,y-3.39,Math.max(4,n*2),night,true);
 balustrade(h,0,3.41,t+.36,w-.61,wood);
 h.box(0,y-.061,t-.23,w+.33,.251,1.976,wood);
 if(name)plaque(h,0,3.14,t+1.117,name,Math.min(.71*w,name.length*1.26),.799);
 if(big){
  h.box(0,y+.19,0,w+.738,.537,d+.361,stone);
  h.box(0,y+1.11,0,w*.61,1.441,d*.61,lime);
  for(let k=-4;k<=4;k++)h.box(k*w*.099,y+.55,t,.86,1.325,.362,grey);
 }else{
  eaves(h,0,y,0,w+1,d+1.71,1.937,stage?'hip':'gable',1);
  if(q.key==='story'){
   h.box(0,y+1.945,0,6,.893,5.41,walnut);
   eaves(h,0,y+2.322,0,6.33,5.79,1.2,'gable',0);
  }
 }
}

function column(h,x,y,z,k,c=red){
 h.cyl(x,y+k/2,z,.22,k,c,'paint',10,.181);
 h.cyl(x,y+.26,z,.379,.567,grey,'paint',12,.322);
 for(const f of [.491,.681,k-.663])h.cyl(x,y+f,z,.263,.1,stone,'paint',10);
 for(let j=0;j<3;j++){
  h.box(x,y+k-.521+j*.19,z,.426+j*.559,.171,.633,j===1?gold:c);
  h.box(x,y+k-.493+j*.187,z,.352,.146,.695+j*.41,c);
 }
}
function shrine(h,q,night){
 const {w,d,name}=q,main=q.type==='sanctuary',r=w/2,t=d/2;
 const k=main?8.36:q.h-3.21,n=main?7:5;
 const high=main?1.02:.49,outer=main?t-1.183:t-.393;
 h.box(0,high/2-.1,0,w,high+.152,d,grey);
 h.box(0,high-.116,0,w+.205,.197,d+.25,stone);
 h.box(0,(high+k)/2,-.873,w-1.91,k-high,d-3.022,main?0x884332:lime);
 for(let j=0;j<(main?6:3);j++)h.box(0,high-.153-j*.17,t+.097+j*.32,main?6.6:4.45,.303,.412,stone);
 const pitch=(w-2.4)/n;
 for(let j=0;j<=n;j++){
  const x=(j-n*.5)*pitch;
  column(h,x,high,outer,k-high);
  if(j===n)continue;
  const X=x+pitch/2;
  bay(h,X,high,t-2.283,pitch-.143,k-high-1.23,3,night,j===2||main);
  if(j!==Math.floor(n/2))balustrade(h,X,high,outer,pitch-.197,main?stone:walnut);
  if(main||j===1||j===3)lamp(h,X,k-1.612,outer+.16,night,main?.472:.283);
 }
 h.box(0,k-.332,outer,w,.685,.432,red);
 for(const j of [-.61,.017])h.box(0,k+j,outer+.213,w,.079,.178,gold);
 for(const s of both){
  h.box(s*(r-.58),k*.512,-.761,.41,k-1.01,d-3.46,main?red:stone);
  for(let j=0;j<4;j++)h.box(s*(r-.327),k*.56,(j-2)*(d-3.7)*.239,.124,k*.53,(d-4)*.177,walnut);
 }
 plaque(h,0,k-.827,outer+.526,name,Math.min(w*.56,name.length*1.48),main?1.638:.995);
 if(main){
  // Completed in 1927. Front hip-and-gable and taller hard-gabled back
  // roof, joined at the valley; red-painted concrete columns.
  // https://www.thepaper.cn/newsDetail_forward_31034094
  eaves(h,0,k,5.74,w+1.49,12.41,4.15,'imperial',2);
  eaves(h,0,k+.236,-5.46,w+.42,11.41,5.51,'gable',2);
  for(const s of both){
   for(let j=0;j<5;j++)h.box(s*(r-1),6,-9.49+j*4.28,.461,10.71,.61,red);
   h.box(s*(r-.394),k+1.62,-5.324,.535,3.37,5.772,stone);
   h.ball(s*(r-.593),k+4.39,-5.321,.389,.459,.373,grey);
  }
 }else eaves(h,0,k,0,w+2,d+1.832,2.913,'hip',1);
}
function gateway(h,q,night){
 const theatre=q.key==='theatre',k=theatre?4.8:5.317;
 for(const s of both)for(const f of [.2,.426])column(h,q.w*f*s,0,0,k);
 h.box(0,k-.201,0,q.w,.688,.718,red);
 for(const y of [k-.46,k+.135])h.box(0,y,0,q.w,.121,.853,gold);
 for(let i=-1;i<2;i++){
  const x=i*q.w*.316;
  const w=i?q.w*.19:q.w*.41;
  if(!theatre)eaves(h,x,k+(i?0:.182),0,w+1.64,i?2.67:3.51,i?1.26:2.111,'hip',1);
  for(const s of both)lamp(h,x+w*.324*s,k-1.426,.65,night,.286);
 }
 if(theatre){
  h.box(0,4.949,0,q.w,.719,q.d,walnut);
  h.box(0,6.489,-1.135,q.w-.671,2.89,q.d-2.381,red);
  bay(h,0,5.341,.981,18.973,2.574,9,night,true);
  balustrade(h,0,5.201,3.121,q.w-.572);
  eaves(h,0,7.927,0,q.w+1.53,q.d+1.75,2.527,'hip',2);
  plaque(h,0,5.102,3.536,'戲臺',3.142);
 }else plaque(h,0,k-.032,.622,'上海城隍廟',5.61,1.022);
}
// The two adjoining tea rooms are separate masses, not stacked roofs.
// The tall northern pavilion has a polygonal bell roof with a finial.
// South of it the 1920s timber extension has a rolled hip roof and wings.
function pavilionRoof(h,cy,y,r,k){
 const point=(i,t)=>{
  const a=(i+.5)*pi/4,R=r*(1-t*.976);
  return [R*Math.sin(a),y+k*t*(.424+.576*t)+.89*(1-t)**3*Math.cos(i*pi)**4,cy+R*Math.cos(a)];
 };
 for(let i=0;i<8;i++){
  for(let j=0;j<7;j++){
   const a=j/7,b=(j+1)/7;
   for(let m=0;m<4;m++)h.quad(point(i+m/4,a),point(i+(m+1)/4,a),point(i+(m+1)/4,b),point(i+m/4,b),tile,'tiles');
   h.rod(point(i,a),point(i,b),.104,grey,'paint',7);
   if(j<4){const pt=point(i,a);h.ball(pt[0],pt[1]+.133,pt[2],.099,.156,.086,stone);}
  }
  for(let j=0;j<8;j++)h.rod(point(i+j/8,0),point(i+(j+1)/8,0),.078,lead);
  const a=(i+.5)*pi/4;
  const [X,Y,Z]=point(i,0);
  h.rod([X,Y,Z],[X+Math.sin(a)*.298,Y+.477,Z+Math.cos(a)*.298],.084,grey);
 }
 h.cyl(0,y+k+.48,cy,.051,1.48,iron);
 for(let j=0;j<3;j++)h.ball(0,y+k+j*.423,cy,.29-j*.066,.247-j*.037,.29-j*.066,j===1?gold:grey);
}
function tea(h,night){
 const t=8.872;
 h.box(0,.049,0,14.6,.771,17.41,grey);
 for(const y of [.451,3.89]){
  h.box(0,y+1.494,-.644,12.628,3.046,14.26,bark);
  for(const s of both){
   for(const wing of [-1,1]){
    const x=s*5.344,z=wing*3.69;
    h.box(x,y+1.424,z,3.223,2.847,6.398,walnut);
    for(let j=0;j<6;j++){
     h.box(s*6.98,y+1.684,z+(j-2.5)*.969,.106,1.949,.812,night?0xce9254:0x2b3b36,night?'glow':'paint');
     for(const l of [.968,2.129,2.469])h.box(s*7.053,y+l,z,.096,.091,6.152,bark);
    }
   }
   // The wide western elevation is the first one seen from the approach.
   for(let j=-6;j<=6;j++){
    const z=j*1.045;
    h.box(s*7.079,y+1.676,z,.082,2.21,.049,0x815036);
    h.box(s*7.108,y+2.711,z,.155,.179,.213,gold);
    h.box(s*7.11,y+.683,z,.201,.154,.178,stone);
   }
   for(const k of [.32,.652,2.787,2.983])h.box(s*7.156,y+k,0,.209,.068,14,0x885435);
   for(const z of [-6.887,-3.237,0,3.237,6.887]){
    h.cyl(s*7.124,y+1.574,z,.122,3.22,red,'paint',10);
    if(z)lamp(h,s*7.312,y+2.125,z,night,.187);
   }
   h.box(s*3.613,y+1.544,6.917,.233,2.994,2.722,red);
   h.cyl(s*6.599,y+1.547,7.119,.128,3.278,red,'paint',10);
  }
  bay(h,0,y,t-.912,7.753,3.048,7,night,true);
  if(y<1){
   h.box(0,1.752,t-.557,2.055,2.666,.167,night?0xe2a760:ink,night?'glow':'paint');
   for(const s of both){
    h.box(.935*s,1.77,t-.432,.093,2.71,.128,walnut);
    h.box(.715*s,1.78,t-.401,.383,2.543,.117,bark);
   }
  }else balustrade(h,0,y,t-.09,8.65,walnut);
  bay(h,0,y+.12,-7.872,12.187,3.086,8,night,true);
  for(const s of both)bay(h,s*5.578,y+.126,t-1.981,3.271,2.834,3,night,true);
  for(const x of [-3.753,-1.902,1.902,3.753])column(h,x,y,t-.136,3.173,walnut);
  for(const x of [-5.61,-2.455,2.455,5.61])lamp(h,x,y+2.191,Math.abs(x)>4?t-1.1:t+.033,night,.247);
  h.box(0,y+3.19,-.45,14.75,.33,15.796,walnut);
 }
 eaves(h,0,3.51,0,15.04,17.917,1.293,'hip',2);
 eaves(h,0,7.118,-4.34,15.61,10.977,3.52,'roll',2);
 for(const s of both)pavilionWing(s);
 function pavilionWing(s){
  eaves(h,s*5.292,7.027,4.896,5.411,6.404,2.411,'hip',2);
  h.ball(s*5.292,9.664,4.896,.234,.275,.228,stone);
 }
 pavilionRoof(h,4.163,7.093,6.349,5.29);
 plaque(h,0,3.356,t+.073,'宛在軒',2.969,.794);
}


// A broken parapet at the central landing gives access to the tea room.
function nineTurns(h,night){
 const color=0x843f34,cap=0xa7624f,dark=0x69372d;
 function path(a,b){
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.338);
  for(const y of [.582,1.376])h.rod([a[0],y,a[2]],[b[0],y,b[2]],.068,cap,'paint',6);
  for(let j=1;j<n;j++){
   const x=a[0]+(b[0]-a[0])*j/n,z=a[2]+(b[2]-a[2])*j/n;
   h.box(x,.977,z,.079,.772,.079,color);
  }
 }
 function post(p,globe){
  const [x,,z]=p;
  h.box(x,.987,z,.223,1.244,.223,color);
  h.box(x,1.558,z,.293,.108,.293,cap);
  h.ball(x,1.713,z,.092,.157,.092,cap);
  if(globe){
   h.cyl(x,1.642,z,.053,2.693,iron,'paint',8);
   h.cyl(x,2.942,z,.131,.153,dark,'paint',8);
   h.ball(x,3.189,z,.169,.204,.169,night?0xffdf9f:white,night?'glow':'paint');
  }
 }
 function corner(j,s){
  const prev=bridge[j-1],next=bridge[j],q=next||prev;
  let dx=q.v,dz=-q.u;
  if(prev&&next){dx+=prev.v;dz-=prev.u;}
  return [(next?next.x:prev.X)+dx*s*halfDeck,.415,(next?next.z:prev.Z)+dz*s*halfDeck];
 }
 for(let i=0;i<bridge.length;i++){
  const e=bridge[i];
  // Both adjoining polygons use identical end vertices, even on inside turns.
  h.quad(corner(i,-1),corner(i,1),corner(i+1,1),corner(i+1,-1),0xb89e86,'paving');
  for(const s of both){
   const a=corner(i,s),b=corner(i+1,s);
   h.quad(a,b,[b[0],-.19,b[2]],[a[0],-.19,a[2]],dark);
   if(i!==8||s===1){
    path(a,b);post(a,i%4===0&&s===1);
    if(i===bridge.length-1)post(b,true);
   }else post(a,false);
   const x=e.x+e.v*s*.816,z=e.z-e.u*s*.816;
   h.box(x,-.172,z,.343,1.034,.343,grey);
  }
 }
 h.box(-803.5,.221,-371.332,15,.388,1.596,0xb79c80);
 for(const s of both){
  const x=-803.5+s*7.5;
  path([x,.415,-371.76],[x,.415,-370.6]);post([x,.415,-370.6],false);
 }
 h.quad([-845,-.041,-359.24],[-841,.415,-359.24],[-841,.415,-356.76],[-845,-.041,-356.76],stone,'paving');
 h.quad([-774.24,-.041,-398],[-774.24,.415,-394],[-771.76,.415,-394],[-771.76,-.041,-398],stone,'paving');
 for(const [x,z,X,Z] of [[-841,-394,-841,-360],[-841,-356,-841,-345],[-841,-345,-763,-345],
  [-763,-345,-763,-394],[-763,-394,-771,-394],[-775,-394,-841,-394]]){
  const n=Math.ceil(Math.hypot(X-x,Z-z)/4);
  for(let j=0;j<n;j++){
   const pt=t=>[x+(X-x)*(j+t)/n,0,z+(Z-z)*(j+t)/n];
   const a=pt(0),b=pt(1);
   h.rod(a,b,.176,grey,'paint',6);
   h.rod([a[0],.93,a[2]],[b[0],.93,b[2]],.076,bark,'paint',6);
   for(let k=0;k<10;k++){
    const [u,,v]=pt(k/10);
    h.box(u,.476,v,k?.061:.14,k?.893:1.167,k?.061:.14,bark);
   }
  }
 }
}
function booth(h,i,night){
 const cloth=[0x883428,0x315045,0xb0986b][i%3];
 h.box(0,.402,0,2.892,.831,1.35,walnut);
 h.box(0,.856,0,3.1,.114,1.51,0x90613c);
 for(const side of both)for(const k of both)h.box(side*1.464,1.178,k*.631,.074,2.447,.074,walnut);
 for(const s of both)h.quad([-1.669,2.66,0],[1.669,2.66,0],[1.669,2.257,s*.981],[-1.669,2.257,s*.981],cloth);
 h.box(0,2.099,.97,3.344,.322,.066,cloth);
 h.sign(0,2.104,1.011,1.71,.295,['豆 香 五','糖 膏 梨','黃 殼 蟹','頭 饅 煎 生'][i%4],light);
 lamp(h,1.198,1.852,.822,night,.158);
 for(let j=-1;j<=1;j++){
  h.cyl(j*.763,.966,.231,.329,.131,0xb48749,'paint',12);
  for(let k=0;k<7;k++){
   const a=k*pi/3;
   h.ball(j*.763+(k?Math.sin(a)*.197:0),1.053,.231+(k?Math.cos(a)*.197:0),.089,.087,.091,
    i%2===0?0xbb762f:0xe8c994,'paint',6);
  }
 }
}
// Roof and wood tones are reconstructions from monochrome photographs.
function tileMat(){
 const map=illustration(128,128,c=>{
  for(let j=0;j<5;j++){
   const a=j*25.6;
   const g=c.createLinearGradient(a,0,a+25.6,0);
   for(const [t,k]of [[0,'#aaa8a4'],[.18,'#fcfaf7'],[.43,'#eee'],[.93,'#bfbcb9'],[1,'#92918c']])g.addColorStop(t,k);
   c.fillStyle=g;c.fillRect(a,0,26,128);
  }
  for(let i=0;i<4;i++){
   c.fillStyle='#26242078';c.fillRect(0,i*32,128,2);
   c.fillStyle='#ede9de60';c.fillRect(0,i*32+2,128,1);
  }
 });
 return new T.MeshLambertMaterial({map});
}
// Reuse a single stone sheet for the aggregate and the raised bridge.
function paving(){
 const map=illustration(256,256,c=>{
  let seed=3612;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  c.fillStyle='#a89e8e';c.fillRect(0,0,256,256);
  for(let i=0;i<8;i++)for(let j=0;j<4;j++){
   const channel=225+Math.floor(rnd()*24);
   c.fillStyle='rgb('+channel+','+channel+','+channel+')';
   c.fillRect(i*32+1,j*64+1,31,63);
  }
  c.fillStyle='#52412a29';
  for(let i=0;i<8100;i++)c.fillRect(rnd()*256,rnd()*256,1,1);
 });
 map.wrapS=map.wrapT=T.RepeatWrapping;
 return new T.MeshLambertMaterial({map});
}
function build(h,night){
 for(const [i,q] of structures.entries()){
  const local=frame(h,q);
  if(q.type==='row'||q.type==='house')rowHouse(local,q,i,night);
  else if(q.type==='sanctuary'||q.type==='hall'||q.type==='court')shrine(local,q,night);
  else if(q.type==='arch')gateway(local,q,night);
  else if(q.type==='tea')tea(local,night);
  else if(q.type==='kiosk')booth(local,i,night);
  else if(q.type==='pagoda'){
   for(let j=0;j<3;j++){
    const r=9.61-j*1.48;
    local.box(0,1.81+j*3.47,0,r,3.631,r,lime);
    for(let i=-1;i<2;i++)gridWindow(local,i*1.758,1.676+j*3.47,r/2,1.382,2.227,night&&i===0);
    eaves(local,0,3.377+j*3.47,0,r+2.14,r+2.14,2.77,'hip',1);
   }
  }else merchant(local,q,i,night);
 }
 for(const [x,z,w,d,k] of mounds){
  for(let j=0;j<14;j++){
   const i=j*2.4,f=j*.063;
   const X=x+w*.479*Math.cos(i)*(1-f),Z=z+d*.523*Math.sin(i)*(1-f);
   h.ball(X,k*f,Z,w*(.372-.202*f),k*(.455-.33*f),d*(.344-.209*f),[0x68695d,0x797a71,0x545753,0x958f7f][j%4],'paint',6);
  }
 }
 nineTurns(h,night);
}
export function buildMarket(scene,night){
 const materials=new Map([['paint',new T.MeshLambertMaterial({color:0xe8ded4})],
  ['tiles',tileMat()],['paving',paving()]]);
 const h=hall(materials);
 build(h,night);h.finish();
 h.root.name='沪南 · 邑庙与莲花池';
 h.root.traverse(o=>{
  if(o.isMesh&&!o.material.isMeshBasicMaterial)o.castShadow=o.receiveShadow=true;
  if(o.isMesh&&!o.isInstancedMesh&&o.material.map===materials.get('paving').map){
   const {position,uv}=o.geometry.attributes;
   for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/3.3,position.getZ(i)/3.3);
  }
 });
 scene.add(h.root);
 return {update(x,z){
  const m=(x+795)**2+(z+345)**2;
  h.root.visible=m<585**2;
 }};
}
export {grove,westGarden,innerGarden,precinct};

// Shared Jiangnan roof carpentry and finish materials.
export {eaves,plaque,gridWindow,column,balustrade,lamp,frame,tileMat,paving,pavilionRoof};
