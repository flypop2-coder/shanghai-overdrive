import * as T from "three";
// Fly eaves, black tiled ridges and stucco walls from the early gate
// photograph. School names read right to left on both sides.
import {frame} from './foochow-street.js';
import {roof} from './joffre-street.js';
import {resident,gait} from './citizens.js';
import {lawn,site,lawns,paths,plank,gardenSpan} from './fudan-plan.js';
const pi=Math.PI,sides=[-1,1],pale=0xeadabc,ivory=0xffefd7,granite=0xa7a295,slate=0x484e50,ginger=0xb1623b,
 jade=0x305f50,grey=0x847a6c,red=0x92382c,mortar=0xc7bcaa,brass=0xd5a55b,ink=0x172d32,iron=0x252629,wood=0x693826;
const base={x:0,z:0,a:1,b:0,angle:0};
function plaque(g,x,y,z,w,h,s){
 g.box(x,y,z,w,h,.141,ink);
 for(const t of sides)g.box(x,y+t*h*.474,z+.083,w,.049,.081,brass);
 g.title(x,y,z+.088,w-.124,h*.789,[...s].reverse().join(' '),0xffdc84,ink);
}
// Hip-and-gable roof. Each hip rises towards the ridge as the eaves
// curl up at the corners. Narrow alternating courses catch the light.
export function gable(h,g,w,d,Y,R,colour=slate,over=.872){
 const W=w/2+over,D=d/2+over,T=W-Math.min(d*.35,w*.27)-over*.25;
 const arc=(s,t,l)=>g.p(s*(T+(W-T)*t),Y+R*(1-t)*(1-.227*t)+.158*R*t*(Math.abs(s)**7),l*t*D);
 for(const l of sides){
  const n=Math.ceil(w*1.71);
  for(let i=0;i<n;i++){
   const t=i/n*2-1,k=(i+1)/n*2-1;
   for(let j=0;j<3;j++){
    const a=j/3,b=(j+1)/3;
    h.quad(arc(t,a,l),arc(k,a,l),arc(k,b,l),arc(t,b,l),i%3?colour:0x505556);
   }
   h.rod(arc(t,1,l),arc(k,1,l),.105,grey,'paint',6);
   if(i%2===0)h.ball(...arc(t,1,l),.072,.103,.112,granite,'paint',5);
  }
  // Vertical gable and the lower hip that wraps around the ends.
  const P=(s,t)=>g.p(l*(T+(W-T)*t),Y+R*(1-t)*(1-.227*t)+.158*R*t*(s**8),s*t*D);
  const peak=g.p(l*(T+(W-T)*.414),Y+R*.922,0);
  for(let i=-4;i<4;i++){
   const a=i/4,b=(i+1)/4;
   h.quad(P(a,.414),P(b,.414),P(b,1),P(a,1),colour);
   h.quad(peak,P(a,.414),P(b,.414),peak,red);
   h.rod(P(a,1),P(b,1),.104,grey,'paint',6);
  }
  for(const k of sides){
   const L=P(k,.414);
   h.rod(peak,L,.105,grey);h.rod(L,P(k,1),.104,slate);
   h.rod(g.p(l*T,Y+R,0),L,.131,grey);
   h.quad(g.p(l*T,Y+R,0),L,peak,peak,colour);
  }
  g.rod(l*T,Y+R,0,l*(T+.321),Y+R+.494,0,.156,slate);
  g.rod(l*T,Y+R+.201,0,l*(T-.34),Y+R+.451,0,.109,mortar);
  g.box(0,Y-.064,l*(d/2+.099),w+.36,.287,.254,wood);
 }
 g.box(0,Y+R+.054,0,T*2+.18,.241,.249,grey);
}
export function collegeGate(h,night){
 const g=frame(h,base),c=0xf3e7ce;
 for(const s of sides){
  g.box(8.585*s,1.135,0,6.86,2.46,.375,c);
  for(let i=0;i<3;i++)g.box(8.588*s,2.321+.094*i,0,6.873,.108,.638-.121*i,slate);
  for(const u of [2.485,4.967]){
   g.box(u*s,2.172,0,.61,4.461,1.088,c);
   g.box(u*s,.316,0,.782,.737,1.271,granite);
   g.box(u*s,3.12,0,.811,.214,1.235,grey);
  }
  g.box(s*3.745,3.683,0,2.748,1.017,.841,c);
  gable(h,frame(h,base,s*3.748,0),2.748,1.77,4.194,.783,slate,.218);
  g.box(s*2.485,4.791,0,.61,2.153,1.088,c);
  g.box(s*2.47,5.352,0,.776,.252,1.318,red);
  // The centre iron gates stay closed, with the small side wickets open.
  for(let i=0;i<10;i++){
   const u=s*(i+.5)*.222;
   g.box(u,1.635,0,.041,3.297,.052,iron);
   h.cyl(...g.p(u,3.369,0),.076,.214,brass,'metal',6,.006);
  }
  g.box(1.106*s,1.659,0,2.191,2.936,.037,0x294039);
  for(const y of [.221,.482,2.79,3.087])g.box(1.095*s,y,0,2.21,.082,.151,iron);
  h.rod([0,1.769,.057*s],[0,1.769,.145*s],.749,brass,'metal',32);
  h.rod([0,1.769,.148*s],[0,1.769,.163*s],.621,ink,'metal',32);
  const f=frame(h,base,0,0,s>0?0:pi);
  f.title(0,1.769,.184,1.028,.739,'復旦',brass);
  f.box(0,4.369,.421,4.624,1.874,.42,c);
  f.title(0,4.349,.654,4.05,1.055,s>0?'學 大 旦 復':'群 樂 業 敬',ink,c);
  for(let j=-3;j<=3;j++){
   f.box(j*.75,5.423,.817,.246,.261,.902,jade);
   f.box(j*.75,5.692,.886,.49,.296,1.203,red);
  }
  h.ball(...g.p(s*5.49,2.971,.24),.186,.234,.186,night?0xffdb8c:pale,'glow');
  g.box(s*5.49,2.677,.21,.135,.382,.129,iron);
 }
 g.box(0,5.884,0,6.032,.231,2.292,jade);
 gable(h,g,5.788,2.113,5.96,1.368,0x33504a,.773);
}
function facade(h,q,night){
 const ionic=q.key==='tsebin',women=q.key==='eastHall',hall=q.style==='hall',first=q.key==='firstHall';
 const annexe=q.style==='annex',gym=q.style==='court',contrast=women?jade:hall?red:wood;
 const villa=q.style==='garden',clinic=q.style==='clinic';
 const tone=villa?0xe7d3ab:clinic?0xbaa290:women?0x9d513c:ionic?0xdedbcd:gym?0xbc9076:first?0x98846f:annexe?0xad9881:hall?0xb0a598:0x937063;
 for(const [X,Z,W,D,H,R]of q.parts){
  const g=frame(h,q,X,Z),central=X===0;
  const floors=first?2:q.f,hgt=first?H-1.178:H,step=(hgt-.363)/floors;
  const start=central&&ionic?3.58:hall?3.32:first?3.072:annexe?4.71:3.426;
  g.box(0,H/2-.08,0,W,H+.16,D,tone,ionic||villa?'paint':'brick');
  g.box(0,.259,0,W+.257,.615,D+.256,granite);
  for(let i=1;i<=floors;i++)g.box(0,.315+i*step,0,W+.216,.216,D+.216,ionic?ivory:mortar);
  for(const s of sides){
   for(const side of [false,true]){
    if(side&&q.parts.length===3&&(central||s*X<0))continue;
    const V=side?D:W,count=2*Math.floor(V/start*.5)+1,bay=V/count;
    const f=frame(h,q,X+(side?s*W*.5:0),Z+(side?0:s*D*.5),side?s*pi/2:s>0?0:pi);
    for(let i=0;i<count;i++){
     const x=-V/2+bay*(i+.5),door=!side&&central&&i===(count-1)/2;
     for(let j=0;j<floors;j++){
      const entry=door&&j===0;
      const y=.413+(j+.51)*step;
      const lit=night&&((i*13+Math.abs(Math.round(q.x))+j*7+(s===1?4:0))%17<5||entry);
      const width=bay*(entry?.826:hall?.701:ionic?.584:.592);
      const height=entry?3.207:Math.min(step*.626,2.754);
      const mid=entry?1.633:gym?y+1.279:y;
      f.pane(x,mid,.056,width,height,entry?'door':gym?'arched':hall?'sash':ionic?'steel':'wood',lit);
      f.box(x,mid-height*.5-.082,.152,width+.37,.146,.346,entry?grey:pale);
      f.box(x,mid+height*.5+.087,.132,width+.4,.155,.252,ionic?pale:contrast);
      if(hall||women||ionic){
       for(const dir of sides)f.box(x+dir*(width/2+.028),mid,.105,.122,height,.161,ionic?ivory:contrast);
       if(women)f.box(x,mid,.112,width,.063,.139,jade);
      }
     }
     if(first){
      f.box(x,H+.793,-.121,bay*.742,1.973,.788,grey);
      f.pane(x,H+.717,.295,bay*.674,1.642,'sash',night&&i%3===1);
      f.box(x,H+1.856,.083,bay*.919,.191,1.43,slate);
     }
     if(hall||first||gym||women){
      for(const sign of i===0?[-1,1]:[1]){
       const pos=x+sign*bay*.5;
       f.box(pos,H/2,.109,.221,H+.042,.266,mortar);
       f.box(pos,H-.381,.274,.379,.427,.542,contrast);
       f.box(pos,H-.205,.362,.637,.204,.728,hall?jade:contrast);
      }
     }
    }
   }
  }
  if(hall&&central){
   const f=frame(h,q,X,Z+D*.5);
   for(const x of [-W*.442,-W*.193,W*.193,W*.442])for(const offset of [-.198,.198]){
    f.box(x+offset,H*.474,.193,.237,H*.943,.35,pale);
    f.box(x+offset,.478,.18,.358,.736,.49,granite);
   }
  }
  if(villa||clinic){
   const f=frame(h,q,X,Z+D*.5);
   const width=villa?9.86:5.874;
   f.box(0,3.389,.92,width,.195,2.107,pale);
   f.box(0,3.246,1.896,width,.204,.176,mortar);
   for(const s of sides){
    const x=(width*.5-.316)*s;
    f.box(x,1.641,1.742,.254,3.329,.251,ivory);
    f.box(x,.284,1.742,.432,.625,.406,granite);
    f.box(x,3.087,1.742,.397,.271,.394,pale);
    for(let i=0;i<6;i++)f.box(x,3.828,1.742-.288*i,.057,.717,.058,iron);
   }
   for(let i=-12;i<=12;i++)f.box(i*(width-.508)/24,3.85,1.744,.049,.752,.043,iron);
   f.box(0,4.218,1.75,width-.316,.073,.11,wood);
   if(villa)roof(h,g,W,D,H,R,0x694234);
   else gable(h,g,W,D,H,R,slate);
  }else if(ionic){
   g.box(0,H+.064,0,W+.487,.487,D+.44,ivory);
   g.box(0,H+.333,0,W+.765,.186,D+.609,mortar);
   if(central){
    for(const x of [-6.108,-2.03,2.03,6.108]){
     h.cyl(...g.p(x,5.473,8.125),.414,10.232,ivory,'paint',16,.347);
     for(const [y,r,t]of [[.259,.624,.49],[.561,.507,.197],[.734,.443,.183],[10.28,.477,.23],[10.563,.537,.302]]){
      h.cyl(...g.p(x,y,8.125),r,t,pale,'paint',16);
     }
     for(const s of sides)for(const front of sides){
      const xx=x+.497*s,z=8.125+front*.423;
      g.rod(xx,10.535,z,xx,10.535,z+.148*front,.251,ivory);
      g.rod(xx,10.535,z+.156*front,xx,10.535,z+.177*front,.137,granite);
     }
     g.box(x,10.832,8.125,1.446,.244,1.402,ivory);
    }
    g.box(0,11.476,7.192,14.91,1.132,3.778,pale);
    g.box(0,12.178,7.292,15.05,.264,3.968,ivory);
    g.box(0,10.954,7.24,14.862,.225,3.884,mortar);
    g.title(0,11.47,9.105,4.21,.912,'院 彬 子',ink,pale);
    g.box(0,.035,7.433,15.445,.113,4.339,granite);
   }
  }else if(annexe||q.style==='refectory')roof(h,g,W,D,H,R,slate);
  else gable(h,g,W,D,H,R,women?0x52473b:slate,q.parts.length===1?.975:.597);
 }
 const advance=q.key==='sienchow'?6.02:q.d/2;
 if(!annexe&&!ionic){
  const f=frame(h,q,0,advance);
  const title={sienchow:'仙舟圖書館',chien:'簡公堂',eastHall:'女生宿舍',firstHall:'第一宿舍',practiceSchool:'實驗中學',fourthHall:'第四宿舍',fifthHall:'第五宿舍',collegeGym:'體育館',collegeMess:'學生飯廳',peilin:'佩琳院',yenHouse:'登輝園'}[q.key];
  if(title)plaque(f,0,villa||clinic?2.952:3.678,villa||clinic?1.968:.29,title.length*.675,.704,title);
  f.box(0,.034,.51,4.638,.147,1.055,granite);
  for(const s of sides){
   f.rod(1.835*s,2.95,.05,1.835*s,2.95,.565,.045,iron);
   h.ball(...f.p(s*1.835,2.773,.527),.166,.212,.166,night?0xffd691:pale,'glow',8);
  }
 }
}
function willow(h,g,u,v,seed){
 const R=t=>.5+.5*Math.sin(seed*39.19+t*131.631),H=4+R(3)*1.52;
 const bark=0x584834;
 const p=(s,t,r)=>g.p(u+s,t,v+r);
 h.rod(p(0,-.12,0),p(.17,H*.7,0),.285,bark,'paint',7,.19);
 for(let j=0;j<7;j++){
  const a=seed+j*2*pi/7,s=Math.sin(a),c=Math.cos(a),r=1.85+R(j)*1.33;
  const y=H+.86*(j%3);
  const x=s*r,z=c*r,color=[0x526631,0x637534,0x3f5826,0x506536][j%4];
  h.rod(p(.17,H*.587,0),p(x,y,z),.133,bark,'paint',6,.053);
  h.ball(...p(x,y,z),1.817,1.243+R(j),2.061,color,'paint',7);
  for(let i=-2;i<=2;i++){
   const rise=y-2.41-R(i+j+4)*1.693;
   const x1=x+s*1.24+c*i*.48,z1=z+c*1.24-s*i*.48;
   h.rod(p(x1,y+.16,z1),p(x1+.238*s,rise,z1+.238*c),.177,color,'paint',5,.027);
  }
 }
}
// The hump, paving and clearance in arrival.js all use the same span.
function garden(h,g){
 const {u,v,r,half}=gardenSpan,stone=0xb2aa97;
 const pos=(i,x,y)=>g.p(u+x,.755*(1-(i/16)**2)+y,v+half*i/16);
 for(let i=-16;i<16;i++){
  const P=(x,y)=>pos(i,x,y),Q=(x,y)=>pos(i+1,x,y);
  h.quad(P(-r,0),Q(-r,0),Q(r,0),P(r,0),i%2?stone:0xbdb5a3);
  h.quad(P(-r,-.245),P(r,-.245),Q(r,-.245),Q(-r,-.245),grey);
  for(const s of sides){
   const x=s*r;
   h.quad(P(x,0),Q(x,0),Q(x,-.245),P(x,-.245),grey);
   h.quad(P(x,.042),P(x,.617),Q(x,.617),Q(x,.042),stone);
   for(const y of [.11,.577,.739])h.rod(P(x,y),Q(x,y),y>.7?.062:.083,grey,'paint',6);
   if(i%4===0||i===15){
    const k=i===15?16:i;
    h.box(...pos(k,x,.398),.225,1.045,.225,stone,'paint',lawn.angle);
    h.ball(...pos(k,x,.974),.138,.132,.138,grey,'paint',7);
   }
  }
 }
 // Two meandering stone walks link the estate to the main drive.
 for(const [x,z,X,Z] of [[49,105,58.6,115],[58.6,115,80.4,115],[119,115,122,118.4]]){
  const n=Math.ceil(Math.hypot(X-x,Z-z)/.73);
  for(let i=0;i<n;i++){
   const t=(i+.5)/n;
   g.box(x+(X-x)*t,-.09,z+(Z-z)*t+.666*Math.sin(2*pi*t),2.11,.147,.691,i%3?stone:granite,'paint',Math.atan2(X-x,Z-z));
  }
 }
 for(const [x,z,f] of [[67,117,.72],[108,120,1.1],[132,123,1.65],[105,97,1.22],[64,93,.98]]){
  for(let j=0;j<9;j++){
   const a=j*2.4,b=f*Math.sqrt(j);
   const u=x+b*Math.cos(a),v=z+b*.734*Math.sin(a);
   const top=(2.42-.209*j)*f;
   h.ball(...g.p(u,top*.398,v),.778*f,top*.603,.894*f,[0x74716a,0x888781,0x777670][j%3],'paint',5);
   if(j%2===0)h.ball(...g.p(u,top*.579,v+.615*f),.794*f,.525*f,.795*f,0x4d672d,'paint',7);
  }
 }
 for(const [x,z]of [[77,126],[88,119],[107,126],[114,130],[131,132],[138,129],[149,130],[193,80],[210,58]]){
  for(let j=0;j<21;j++){
   const a=x+2.71*Math.sin(j*5.11),b=z+.69*Math.cos(j*2.47);
   g.rod(a,-.68,b,a+.163*Math.sin(j),.31+.117*(j%6),b-.197,.028,j%3?0x606b2b:0x83713e);
  }
 }
}
function grounds(h,night){
 const g=frame(h,lawn),earth=0xb6a480;
 function field(u,v,w,d,tint,y){
  const p=(a,b)=>g.p(u+w*a,y,v+d*b);
  h.quad(p(-.5,-.5),p(-.5,.5),p(.5,.5),p(.5,-.5),tint,'campusGround');
 }
 field(46,-18,242,220,0x888153,-.101);
 for(const [i,[u,v,w,d]]of lawns.entries()){
  field(u,v,w+.421,d+.421,0x695939,-.078);
  const n=Math.round(w/4.82);
  for(let k=0;k<n;k++)field(u-w*.5+(k+.5)*w/n,v,w/n+.009,d,[0x68763d,0x656f39,0x62703d,0x606d35][(i+3*k)%4],-.065);
 }
 for(const [u,v,w,d]of paths)field(u,v,w,d,earth,-.041);
 for(const s of sides){
  for(const x of [106.4,146.66]){
   g.box(x,.463,22.898,1.115,.929,25.58,0x425629);
   g.box(x,.919,22.898,1.005,.132,25.58,0x667e34);
  }
  g.box(126.47+s*11.826,.506,10.47,17.581,1.085,1.164,0x425629);
  g.box(126.47+s*11.826,1.041,10.47,17.581,.114,1.038,0x657236);
  for(const v of [-47,-19,22,48]){
   const x=s===1?26.02:-25.927;
   h.cyl(...g.p(x,1.897,v),.071,3.91,ink,'metal',8,.047);
   h.cyl(...g.p(x,.4,v),.164,.903,ink,'metal',8,.106);
   h.ball(...g.p(x,3.934,v),.206,.244,.206,night?0xffda94:ivory,'glow',9);
  }
  for(const v of [-38,34]){
   const x=s*24.19;
   g.box(x,.48,v,.552,.142,2.706,wood);
   for(const k of sides)g.box(x,.214,v+k*1.017,.44,.531,.168,granite);
   for(const y of [.819,1.012])g.box(x+s*.237,y,v,.119,.137,2.705,wood);
  }
  const x=s*2.983-3.84;
  for(const z of [-51.14,50.74]){
   h.cyl(...g.p(x,.222,z),.586,.516,grey,'paint',9,.69);
   h.ball(...g.p(x,.85,z),.936,.918,.89,0x455620);
  }
 }
 // Slender crowns and exposed earth along the canal bank.
 for(const [i,p]of [[61,118],[92,104],[76,122],[117,150],[138,147],[157,143],[173,142],[97,151],[116,118],[137,119],[156,108],[179,99],[187,84],
  [193,48],[197,18],[202,-7],[-77,28],[-70,51],[-51,81],[-23,97],[13,102]].entries())willow(h,g,...p,i);
 for(const [u,v]of [[42,72],[47,70],[51,73],[57,71],[64,73],[68,71],[-19,-94],[-8,-97],[53,1],[80,1]]){
  h.cyl(...g.p(u,.981,v),.131,2.141,wood,'paint',5,.058);
  h.ball(...g.p(u,2.792,v),1.91,1.432,1.87,0x4c672a,'paint',8);
 }
 garden(h,g);
 const {u,v,half:H,r}=plank;
 for(let j=0;j<52;j++)g.box(u+H*((j+.5)/26-1),-.071,v,H/26-.009,.168,2*r,j%2?0x886746:0x95704d,'wood');
 for(const s of sides){
  const z=v+s*r;
  g.box(u,-.173,z-s*.35,2*H,.286,.181,wood);
  for(let i=-4;i<=4;i++)g.box(u+i*H/4,.439,z,.126,1.233,.119,wood);
  for(const y of [.482,.964])g.box(u,y,z,H*2,.098,.093,wood);
 }
 // A grass pitch north of the first residence, without modern bleachers.
 const x=78,z=-136;
 field(x,z,106,54,0x617135,-.04);
 for(const s of sides){
  field(x,z+s*23,93,.114,pale,-.023);
  field(x+s*46.5,z,.115,46,pale,-.023);
  field(x+s*39.25,z,.124,23,pale,-.023);
  for(const t of sides){
   field(x+s*42.875,z+t*11.5,7.35,.116,pale,-.023);
   g.box(x+s*46.5,1.16,z+t*3.66,.116,2.623,.118,pale);
  }
  g.box(x+s*46.5,2.499,z,.126,.116,7.431,pale);
 }
 field(x,z,.121,46,pale,-.023);
 for(let j=0;j<44;j++){
  const p=(k,r)=>g.p(x+r*Math.sin(k*pi/22),-.022,z+r*Math.cos(k*pi/22));
  h.quad(p(j,8.89),p(j+1,8.89),p(j+1,9),p(j,9),pale);
 }
}
export function drawCollege(h,lots,night){
 for(const q of lots)facade(h,q,night);
 grounds(h,night);
}
// Rounded turns preserve stride speed. The west lawn loop stays inside
// its four perimeter walks, away from the doors and the lamp posts.
const track=[[-25,-56.98],[24.35,-56.98],[29.35,-51.98],[29.35,52],[24.35,57],[-25,57],[-30,52],[-30,-51.98]];
export function circuit(distance){
 const lap=2*(49.35+103.98)+10*pi;
 let d=(distance%lap+lap)%lap;
 for(let j=0;j<8;j++){
  const [x,z]=track[j],[X,Z]=track[(j+1)%8];
  const len=j%2?pi*2.5:Math.hypot(X-x,Z-z);
  if(d<=len){
   const a=Math.floor(j/2)*pi/2;
   if(!(j%2))return [x+d*Math.cos(a),z+d*Math.sin(a),pi/2-a];
   const t=a+d/5;
   return [x+5*(Math.sin(t)-Math.sin(a)),z+5*(Math.cos(a)-Math.cos(t)),pi/2-t];
  }
  d-=len;
 }
 return [...track[0],pi/2];
}
// A single small repeat texture across the different grass and path
// polygons. Do not let a ground sheet cast its own moving shadow bands.
function soil(surface){
 const n=256,data=new Uint8Array(n*n*4);
 let state=1036;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  state=(Math.imul(1664525,state)+1013904223)>>>0;
  const a=2*pi*x/n,b=2*pi*y/n;
  const f=191+(state>>>26)+10*Math.sin(3*a+b)*Math.cos(2*b-a)+9*Math.sin(11*a+4*b)*Math.cos(7*b);
  const j=4*(y*n+x);
  data[j]=data[j+1]=data[j+2]=Math.min(255,f);data[j+3]=255;
 }
 const map=new T.DataTexture(data,n,n);
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
 const m=surface.material;
 m.map=map;surface.castShadow=false;
 const {position,uv}=surface.geometry.attributes;
 for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/11.53,position.getZ(i)/11.53);
 uv.needsUpdate=true;m.needsUpdate=true;
}
export function futanStreet(build,materials,plan,night){
 let campus,readers,steps=[];
 return (x,z,t,traffic)=>{
  const d=(x-lawn.x)**2+(z-lawn.z)**2;
  const near=d<1520**2;
  if(near&&!campus){
   const other=plan.lots.filter(q=>!q.outsideShell);
   const shared=new Map(materials);
   const ground=new T.MeshLambertMaterial();
   ground.name='campusGround';shared.set('campusGround',ground);
   campus=build(shared,h=>drawCollege(h,other,night));
   for(const o of campus.children)if(o.material?.name==='campusGround')soil(o);
   ground.dispose();
   campus.name='复旦大学 · 江湾校址';
   for(const q of plan.lots)if(q.outsideShell){
    const wing=build(materials,h=>facade(h,q,night));
    wing.name=q.outsideShell;campus.add(wing);
   }
  }
  if(!campus)return;
  campus.visible=near;
  const on=traffic&&d<321**2;
  if(on&&!readers){
   readers=true;
   steps=[3,11,2,7,14,5,13,8,4,10,15,1].map((id,i)=>{
    const model=resident(id);campus.add(model);return {model,i,speed:1.112+.076*(i%4)};
   });
  }
  for(const {model,i,speed}of steps){
   model.visible=on;
   if(!on)continue;
   const dir=i%3?-1:1;
   const [u,v,yaw]=circuit(19.4+i*27.485+dir*t*speed);
   const p=site(u+Math.cos(yaw)*dir*.84,v-Math.sin(yaw)*dir*.84);
   model.position.set(p.x,.015,p.z);model.rotation.y=lawn.angle+yaw+(dir<0?pi:0);
   gait(model,t*speed*4.965+i,speed);
  }
 };
}
