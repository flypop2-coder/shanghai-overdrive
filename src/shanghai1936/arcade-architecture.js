import * as T from 'three';
import {cornice,terraces} from './arcade-survey.js';
import {kit,finish,glass,door,polygon,sides,balusters,arch} from './nanking-street.js';

// Compare the elevation drawing with the completed Sun Sun in the photos
// collected by 黄浦区融媒体中心, 建筑可阅读 (18701201, 19153943). The
// three pavilions and aerial belong to the pre-war silhouette.
const ivory=0xe0d3b6,stone=0xbfac90,trim=0xf1e4c9,green=0x21463e,metal=0x292925,
 brown=0x50372b,brass=0xb78d4c,red=0x782820,amber=0xffdeb0,ochre=0xb78d65;
const pi=Math.PI,both=[-1,1];
function column(w,x,z,top){
 w.box(x,top*.49,z,.54,top,.589,ivory);
 for(const [y,r]of [[.388,.397],[.843,.345],[top-.225,.336],[top,.391]]){
  w.box(x,y,z,r*2,.147,r*2,stone);
 }
 for(const s of both){
  w.line([x+s*.181,.921,z+.291],[x+s*.181,top-.349,z+.291],.032,trim);
  w.line([x+s*.327,top-.102,z+.224],[x+s*.327,top-.102,z+.448],.154,ivory);
 }
}
function shop(w,x,d,night,j,badge){
 glass(w,x,2.177,.115,d-.44,3.381,night,3);
 w.pane(x,.53,.18,d-.46,.615,brown);
 for(let k=-2;k<=2;k++){
  const u=x+d*k*.144,y=.19+((j+k+10)%5)*.105;
  w.box(u,.922+y*.5,.248,.133*d,y,.147,k%2?green:0x8c6e4b);
  w.box(u,1.17+y,.265,.37,.42,.143,[ivory,red,ochre,metal][(j+k+4)%4]);
  w.box(u,1.18+y,.341,.24,.047,.021,brass);
 }
 if(badge)w.label(x,3.218,.223,d-.429,.428,badge,amber,green);
}
function pennant(w,x,txt,cloth){
 w.line([x,7.612,.039],[x,7.612,2.174],.042,metal);
 w.line([x,8.41,.194],[x,7.612,2.024],.032,metal);
 w.box(x,5.952,1.921,1.208,3.32,.057,cloth?ivory:green);
 for(const [i,t]of [...txt].entries())w.label(x,7.194-i*.823,1.976,1.041,.796,t,cloth?red:amber);
}
function frontage(h,q,night){
 const a=q.id==='sincere',b=q.id==='wingon',s=q.id==='sunsun';
 const high=!a&&!b&&!s,top=cornice[q.id];
 const tint=high?0xceb78a:b?0xc7b29b:a?0xbf9873:0xd5cab5;
 const title=a?'先施公司':b?'永安公司':s?'新新公司':'永安新廈';
 const en=a?'THE  SINCERE  CO. LTD.':b?'WING  ON  CO. LTD.':s?'THE  SUN  SUN  CO.':'WING  ON';
 const street=a?4:b?0:s?4:1;
 const nr=a||high?7:6,ground=high?4.99:5.139;
 polygon(h,q.ring,top,0x877869);
 sides(h,q.ring,(w,i)=>{
  const L=w.length,main=i===street;
  const side=a?i===1||i===6:b?i===6||i===10:s?i===2||i===6:!main&&L>40;
  const round=b&&i>0&&i<6;
  const visible=main||side||round||a&&i===3||high;
  const n=s&&main?15:b&&main?13:Math.max(1,Math.round(L/(visible?4.389:5.4)));
  const d=L/n,levels=(top-ground-.46)/(nr-1);
  const ledge=(y,t,v,col)=>w.box(0,y,v*.288,L+v*.318,t,v,col);
  w.box(0,2.56,-.166,L+.062,5.28,.35,high?green:metal);
  w.box(0,(top+ground)/2,-.158,L+.066,top-ground,.336,tint);
  ledge(ground,.496,.722,stone);
  ledge(ground+.251,.132,.79,trim);
  ledge(top-.76,.25,.741,stone);
  ledge(top-.496,.22,1.17,trim);
  ledge(top,.139,.526,ivory);
  if(visible&&!high&&!s){
   for(const f of [0,2])balusters(w,ground+f*levels+.235,1.18,L);
   if(b)balusters(w,ground+4*levels,.87,L);
  }
  if(visible&&s)balusters(w,top-1.8,.943,L);
  if(L<1.907)return;
  for(let k=0;k<n;k++){
   const x=(k+.5)*d-L/2,centre=Math.abs(x)<d*.419;
   const entry=main&&(b?k===1||k===6||k===11:s?centre:a?k===2||k===n-4:centre)
    ||side&&n>7&&k===Math.floor(n*.46)||b&&i===3||a&&i===3;
   const base=high?green:ivory;
   if(entry){
    door(w,x,3.947,.145,Math.min(d-.16,4.32));
    if(b||a){
     for(const sign of both){
      column(w,x+sign*(d*.5+.282),.45,3.91);
      w.line([x+sign*d*.731,4.17,1.35],[x+sign*.37,4.854,1.35],.137,ivory);
     }
    }
   }else if((s&&main&&k%3!==1)&&!centre){
    w.pane(x,2.16,.074,d,3.524,night?0xcd965c:0x384444,night);
    w.pane(x,1.112,.096,d*.652,1.112,k%2?ochre:green);
   }else shop(w,x,d,night,k,(k%4||!main)?null:en);
   if(visible&&(a||b)&&!round){
    column(w,x-d*.5,.621,4.056);
    if(d>2.641)arch(w,x,3.598,Math.min(d*.442,1.655),.737,false);
   }else if(!s||!main||k%3===0)w.box(x-d*.5,2.51,.247,.468,5,.506,base);
   if(s||high){
    w.box(x-d*.484,(top+ground-.427)/2,.117,s?.214:.34,top-ground-.452,.342,ivory);
   }
   for(let f=1;f<nr;f++){
    const y=ground+(f-.491)*levels,lit=night&&((i*13+f*7+k*3)%19<(f<3?10:5));
    if(high){
     const cols=d>3.12?2:1;
     for(let j=0;j<cols;j++){
      const u=x+((j+.5)/cols-.5)*d;
      glass(w,u,y,.071,d/cols*.542,2.007,lit,2);
      w.pane(u,y-1.566,.086,d/cols*.593,.52,0xa88a66);
     }
    }else if(s){
     glass(w,x,y,.137,d*.702,levels*.518,lit,d>2.94?3:2);
     if(f<nr-1){
      w.pane(x,y+levels*.516,.065,d*.697,levels*.258,stone);
      w.pane(x,y+levels*.516,.094,d*.631,levels*.223,ivory);
      if(main)w.box(x,y+levels*.516,.181,.332,.338,.17,ochre);
     }
    }else{
     glass(w,x,y,.132,d*.624,levels*.57,lit,3);
     if(visible&&!round){
      w.box(x-d*.471,y,.123,.311,levels,.352,stone);
      for(const dy of [-.438,.427])w.box(x-d*.471,y+dy*levels,.271,.534,.173,.447,ivory);
      if(f===2||f===nr-2){
       w.box(x,y-levels*.411,.493,d*.781,.181,.937,ivory);
       w.box(x,y-levels*.251,.914,d*.747,.046,.054,metal);
       for(let l=-3;l<=3;l++)w.pane(x+d*l*.102,y-levels*.328,.927,.037,.717,metal);
       for(const k of both)w.line([x+k*d*.282,y-levels*.596,.212],[x+k*d*.282,y-levels*.439,.842],.088,stone);
      }
     }
    }
   }
   if(n>=8&&visible&&!high){
    if(k%3===0)w.box(x,top+.233,.032,.394,.529,.487,ivory);
    if((k===1||k===n-2)&&!s)pennant(w,x,k===1?title:b?'國貨商場':'東亞旅館',k===1);
   }
  }
  if(main||side){
   ledge(4.21,.249,2.273,high?green:metal);
   if(main&&L>10){
    w.label(0,4.558,1.851,Math.min(L*.753,14.821),.713,en,night?amber:ivory,high?green:metal);
    if(s)for(const k of both)pennant(w,k*L*.343,k===1?'新新公司':'倡用國貨',k<0);
   }
   for(let k=-L*.5+1.744;k<L*.5-1;k+=3.61)w.line([k,4.128,1.449],[k,3.974,1.449],.183,night?amber:ivory);
   for(let f=1;f<nr-1;f++)if(!high||f===nr-2)ledge(ground+levels*f,.187,.358,stone);
  }
  if(a&&i===3||b&&i===3||high&&i===1){
   w.label(0,4.26,1.299,5.772,1.101,[...title].reverse().join(' '),amber,green);
  }
 });
}
function square(h,x,z,w,d,y,H,color){
 h.box(x,y+H/2,z,w,H,d,color);
 h.box(x,y+H-.12,z,w+.52,.246,d+.52,ivory);
}
function finial(h,x,z,y,r,H,n=12){
 h.cyl(x,y+H*.261,z,r,H*.522,0x41585b,'paint',n,r*.692);
 h.cyl(x,y+H*.761,z,r*.697,H*.478,0x416167,'paint',n,.169);
 h.cyl(x,y+H+.41,z,.051,.87,brass);h.ball(x,y+H+.889,z,.131,.16,.131,brass);
}
function openTower(h,x,z,y,r,H,n,box=false){
 for(let i=0;i<n;i++){
  const a=2*pi*i/n+(box?pi/4:0),R=r*(box?1.16:.844);
  const X=x+R*Math.sin(a),Z=z+R*Math.cos(a);
  h.cyl(X,y+H/2,Z,.181,H,ivory,'paint',8,.143);
  for(const dy of [.28,H-.43])h.cyl(X,y+dy,Z,.28,.316,stone,'paint',8);
 }
 for(const k of [0,H]){
  if(box)h.box(x,y+k,z,2*r,.366,2*r,ivory);
  else h.cyl(x,y+k,z,r,.35,ivory,'paint',16);
 }
}
function clock(h,x,y,z){
 for(const a of [0,pi/2,-pi/2,pi]){
  const pt=(u,v,d)=>[x+Math.sin(a)*d+Math.cos(a)*u,y+v,z+Math.cos(a)*d-Math.sin(a)*u];
  for(let j=0;j<8;j++){
   const t=j*pi/4;
   for(const s of both)h.rod(pt(2.182*Math.sin(t),2.182*Math.cos(t),5.8),pt(1.934*Math.sin(t+.079*s),1.934*Math.cos(t+.079*s),5.902),.079,ivory);
  }
  h.rod(pt(0,0,5.66),pt(0,0,6.132),1.831,bronze,'paint',32);
  h.rod(pt(0,0,6.13),pt(0,0,6.169),1.597,ivory,'glow',32);
  for(let l=0;l<12;l++){
   const t=pi*l/6;
   h.rod(pt(Math.sin(t)*1.243,Math.cos(t)*1.243,6.208),pt(Math.sin(t)*1.49,Math.cos(t)*1.49,6.208),.051,metal);
  }
  for(const [t,r]of [[-.922,.925],[.921,1.165]])h.rod(pt(0,0,6.238),pt(Math.sin(t)*r,Math.cos(t)*r,6.238),.078,metal);
 }
}
const bronze=0x765431;
export function landmark(h,q){
 const first=q.id==='sincere',x=first?367.51:-16.57,z=first?-19.43:18.89,y=first?30.36:28.38;
 const base=first?36.56:32.356;
 square(h,x,z,11.512,11.512,y,base-y,stone);
 if(first){
  for(const s of both){
   for(const k of both){
    const a=x+5.562*s,b=z+5.562*k;
    h.box(a,33.581,b,.768,6.242,.768,ivory);
    for(const y of [30.979,31.236,35.841,36.163])h.box(a,y,b,.946,.166,.946,trim);
   }
  }
  for(const y of [31.2,35.882,36.48])h.box(x,y,z,11.923,.141,11.923,trim);
  clock(h,x,33.536,z);
  openTower(h,x,z,36.74,4.96,4.33,4,true);
  openTower(h,x,z,41.07,3.931,3.68,8);
  openTower(h,x,z,44.75,2.752,3.728,8);
  finial(h,x,z,48.59,2.849,4.68);
 }else{
  openTower(h,x,z,32.45,4.398,3.76,10);
  openTower(h,x,z,36.24,3.576,2.087,8);
  finial(h,x,z,38.39,3.44,3.74);
 }
}
function airTower(h){
 const x=234.8,z=-15.84;
 for(const [X,Z]of [[218.66,-16.52],[250.53,-16.8]]){
  openTower(h,X,Z,27.993,2.31,3.26,8);
  finial(h,X,Z,31.394,2.443,3.119,8);
 }
 openTower(h,x,z,28.193,4.47,5.86,4,true);
 openTower(h,x,z,34.22,3.581,4.761,4,true);
 openTower(h,x,z,39.103,2.971,4.516,8);
 for(const floor of [28.57,34.59,39.51]){
  const r=floor<30?4.42:floor<38?3.53:2.84;
  for(let i=0;i<4;i++){
   const t=i*pi/2;
   h.box(x+Math.sin(t)*r,floor,z+Math.cos(t)*r,r*1.96,.559,.106,stone,'paint',t);
   for(let j=-3;j<=3;j++){
    const a=x+Math.sin(t)*r+Math.cos(t)*j*r*.266,b=z+Math.cos(t)*r-Math.sin(t)*j*r*.266;
    h.box(a,floor+.014,b,.306,.401,.21,ivory,'paint',t);
   }
  }
 }
 h.cyl(x,44.76,z,2.68,2.29,stone,'paint',12,1.84);
 openTower(h,x,z,46.011,1.855,5.56,6);
 h.cyl(x,52.41,z,1.634,1.679,ivory,'paint',12,1.061);
 h.cyl(x,57.662,z,1.061,8.794,metal,'paint',8,.112);
 for(const k of both){
  for(let j=0;j<5;j++)h.rod([x+k*1.992,45.12+j*2.421,z],[x-k*1.992,47.539+j*2.421,z],.043,metal);
  h.cyl(x+k*1.993,51.17,z,.107,12.15,metal);
  h.rod([x,60.46,z],[x+k*13.787,28.21,z-2],.034,metal);
 }
 for(const [i,t] of [...'新新公司'].entries())h.sign(x,55.51-2.93*i,z+2.176,3.17,3.146,t,trim,green);
 for(const [i,t] of [...'司公新新'].entries())h.sign(x+(i-1.5)*1.836,29.851,-11.271,1.755,1.886,t,amber,red);
}
function setback(h,night){
 // Wing On: seven low storeys, then successively smaller groups of
 // seven, six and two floors. Height follows the 279-foot account.
 for(const [n,w,d,y,H]of [[7,18.46,19.46,28.82,54.42],[6,12.42,13.11,54.34,75.92],[2,6.8,7.3,75.82,85.0392]]){
  const x=21.83,z=67.79;
  const ring=[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
  square(h,x,z,w,d,y,H-y,0xc5a270);
  sides(h,ring,(wall,i)=>{
   const N=Math.round(wall.length/2.808),D=wall.length/N;
   for(let j=0;j<N;j++){
    const X=-wall.length*.5+(j+.5)*D;
    wall.box(X-D*.483,(y+H)*.5,.095,.392,H-y,.366,stone);
    for(let l=0;l<n;l++){
     const Y=y+(l+.5)*(H-y)/n;
     glass(wall,X,Y,.049,D*.541,1.88,night&&((i*3+l*11+j*7)%13<2),2);
     wall.pane(X,Y-1.351,.101,D*.525,.388,ochre);
    }
   }
   wall.box(0,H-.68,.146,wall.length+.327,.185,.412,ivory);
  });
 }
}
function roofscape(h,q,night){
 const y=cornice[q.id];
 for(const [x,z,w,d,H,kind] of terraces[q.id]){
  if(kind==='shade'){
   for(let j=-3;j<=3;j++)h.box(x,y+H-.047,z+j*.43,w,.094,.433,j%2?ivory:red);
   for(let j=-5;j<=5;j++){
    const a=x+j*w/10;
    h.cyl(a,y+H*.49,z,.114,H,green);
    if(j===5||z-q.v<8)continue;
    h.cyl(a+w/20,y+.928,z,.867,.109,trim);
    h.cyl(a+w/20,y+.482,z,.138,.892,bronze);
    for(const s of both)h.cyl(a+w/20+1.27*s,y+.329,z,.341,.621,green);
   }
   continue;
  }
  const ring=[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
  if(kind==='room'){
   square(h,x,z,w,d,y-.241,H+.241,stone);
   sides(h,ring,(a,i)=>{
    const n=Math.floor(a.length/3.073),dx=a.length/n;
    for(let j=0;j<n;j++){
     const u=(j+.5)*dx-a.length/2;
     if(i===2&&j===Math.floor(n/2))doorAtRoof(a,u,y);
     else glass(a,u,y+H*.519,.083,dx*.73,H*.446,night&&j===1,2);
    }
   });
  }else{
   const low=y+.578;
   h.box(x,y+.129,z,w,.855,d,ivory);
   for(const s of both){
    const n=Math.ceil(d/1.667),v=(i,r)=>[x+s*r*w*.5,y+H-(y+H-low)*r,z+d*(i/n-.5)];
    for(let i=0;i<n;i++){
     h.quad(v(i,0),v(i,1),v(i+1,1),v(i+1,0),night&&i%4===0?amber:0x597073);
     h.rod(v(i,0),v(i,1),.067,metal,'paint',6);
    }
    for(const k of [0,.51,1])h.rod(v(0,k),v(n,k),.081,metal,'paint',6);
    for(const i of [0,n])h.quad(v(i,0),v(i,1),[x,low,v(i,1)[2]],v(i,0),stone);
   }
  }
 }
}
function doorAtRoof(w,x,y){
 w.box(x,y+1.131,.046,1.493,2.27,.146,green);
 w.box(x,y+2.37,.209,1.895,.153,.563,trim);
 w.pane(x,y+1.501,.153,1.206,.921,metal);
}
export function companyFacade(q,night){
 const h=kit();frontage(h,q,night);roofscape(h,q,night);
 if(q.id==='newwing')setback(h,night);
 else if(q.id==='sunsun')airTower(h);
 else landmark(h,q);
 const root=new T.Group(),mesh=finish(h,q.name);
 mesh.position.set(-q.u,0,-q.v);root.add(mesh);
 return root;
}
