import {frame} from './foochow-street.js';
import {Group} from 'three';
import {hall} from './hall.js';
import {ensemble} from './ensemble.js';
import {stock} from './wenmiao-life.js';
import {bench,globe} from './garden-works.js';
export {bench as benches};

const pi=Math.PI,S=[-1,1],ivory=0xfbf3dd,pale=0xdad1b9,dust=0xb4b09c,oak=0x724630,iron=0x2a3334,
 dark=0x222c24,green=0x2c5240,red=0x923c26,leaf=0x496939,ochre=0xc9a15f;
function pergola(h,q){
 const f=frame(h,q),b=f.box,c=(x,y,z,r,H,C,end=r)=>h.cyl(...f.p(x,y,z),r,H,C,'marble',16,end);
 for(let i=0;i<6;i++)b(0,.15*i,0-.1795*i,18,.162,7-.359*i,i===5?ivory:pale,'marble');
 b(0,2.398,-3.284,17.89,3.288,.41,pale,'marble');
 // Seven columns frame the stair. The entablature supports an open
 // trellis. Behind it a return row with a low parapet, facing the trees.
 for(let j=-3;j<=3;j++){
  const x=j*2.64;
  for(const z of [1.24,-2.859]){
   b(x,.924,z,.845,.226,.841,pale,'marble');
   for(const [y,r,H,R,C]of [[1.064,.376,.13,.344,ivory],[1.187,.35,.12,.283,dust],
    [3.449,.279,4.436,.234,ivory],[5.677,.299,.178,.331,pale],[5.83,.369,.206,.372,ivory]])
    c(x,y,z,r,H,C,R);
   for(let k=0;k<12;k++){
    const a=k*pi/6,u=Math.cos(a),v=Math.sin(a);
    f.rod(x+u*.278,1.229,z+v*.278,x+u*.232,5.558,z+v*.232,.012,pale);
   }
   for(const s of S){
    h.rod(f.p(x+s*.305,5.819,z-.361),f.p(x+s*.305,5.819,z+.361),.123,pale,'marble',12);
    f.ball(x+s*.305,5.81,z+.359,.072,ivory);
   }
   b(x,5.99,z,.831,.166,.778,ivory,'marble');
  }
  if(j<3){
   b(x+1.32,2.386,-3.027,2.019,2.397,.127,dust);
   b(x+1.32,2.402,-2.966,1.838,2.238,.086,pale);
  }
 }
 for(const z of [1.24,-2.86]){
  b(0,6.217,z,17.756,.357,.566,ivory,'marble');
  b(0,6.452,z,17.956,.119,.762,pale,'marble');
  for(let i=-44;i<=44;i++)b(i*.198,6.34,z+.296,.126,.141,.147,pale);
 }
 for(let i=-19;i<=19;i++){
  b(.463*i,6.639,-.657,.147,.238,5.581,dark);
  b(.463*i,6.737,-.657,.199,.087,5.961,green);
 }
 for(let i=-6;i<=6;i++)b(0,6.875,i*.42-.673,18,.152,.122,green);
 for(const s of S){
  const x=s*8.63;
  for(const y of [.972,1.949])b(x,y,-.528,.512,.186,5.56,ivory,'marble');
  for(let i=0;i<15;i++){
   const z=-2.852+i*.324;
   c(x,1.296,z,.111,.466,ivory,.068);c(x,1.68,z,.082,.32,pale,.124);
  }
  for(const z of [-2.937,1.511,2.772]){
   b(x,1.192,z,.761,1.583,.815,pale,'marble');
   b(x,2,z,.93,.188,1.002,ivory,'marble');
   for(const [y,r,H,R]of [[2.238,.312,.347,.16],[2.623,.186,.493,.487],[2.913,.508,.134,.482]])c(x,y,z,r,H,ivory,R);
   for(let j=0;j<17;j++){
    const a=j*2.399,v=Math.sqrt(j)*.141;
    f.ball(x+v*Math.cos(a),3.036+.095*Math.sin(j),z+v*Math.sin(a),.164,j%7?leaf:0xbb5046);
   }
  }
 }
}
// Period outdoor platform. The score is an original study, not an
// attribution of a winter programme to the municipal orchestra.
function rostrum(h,q,night){
 const f=frame(h,q),b=f.box;
 b(0,.524,0,20.48,1.298,12.08,dust,'brick');
 for(const y of [.366,1.187])b(0,y,0,20.656,.175,12.305,pale);
 b(0,2.629,-5.68,19.772,3.551,.246,pale);
 for(let i=0;i<=8;i++){
  const x=2.402*i-9.608;
  b(x,4.296,-5.324,.289,6.128,.313,green);
  if(i===0||i===8||i===1||i===7)b(x,4.296,5.256,.293,6.128,.317,green);
  b(x,7.174,0,.277,.373,11.91,oak);
  for(const s of S){
   h.quad(f.p(x-1.237,7.266,s*6.226),f.p(x+1.237,7.266,s*6.226),
    f.p(x+1.237,9.58,0),f.p(x-1.237,9.58,0),0x456054);
   f.rod(x,7.259,s*6.236,x,9.626,0,.087,dark);
  }
 }
 for(const s of S){
  b(0,7.216,s*5.946,21.836,.537,.414,dark);
  b(0,7.091,s*6.192,21.733,.078,.07,ochre);
  for(const x of [-9.614,-7.206,7.206,9.614])f.rod(x,5.819,5.252,x+s*1.041,7.21,5.25,.076,green);
 }
 f.face(0,6.34,5.901,10.111,.956,'MUNICIPAL  BAND',ivory,green);
 if(night)return ()=>{};
 let pit,update;
 return (t,enabled,x,z)=>{
  const visible=enabled&&(x-q.x)**2+(z-q.z)**2<103**2;
  if(visible&&!pit){
   pit=hall();pit.root.position.set(q.x,1.275,q.z);pit.root.rotation.y=q.angle;h.root.add(pit.root);
   pit.actor(2,-.31,1.49,0,'sax');pit.actor(7,1.32,1.176,0,'sax');
   pit.actor(5,-2.206,1.36,-pi/2,'piano');
   const B=pit.box;
   B(-3.136,.59,1.343,.931,1.175,1.868,oak,'wood');B(-2.687,.748,1.36,.366,.082,1.546,ivory);
   for(let i=-15;i<=15;i++)if(i%7!==0&&i%7!==3)B(-2.64,.809,1.36+i*.048,.156,.067,.023,dark);
   B(-2.209,.228,1.36,.427,.461,.615,oak,'wood');
   for(const [X,Z]of [[-.31,2.164],[1.32,1.92]]){
    pit.cyl(X,.54,Z,.029,1.102,iron);B(X,1.092,Z,.63,.353,.062,iron);B(X,1.115,Z-.043,.507,.322,.024,ivory);
   }
   update=ensemble(pit,null,false,true);pit.finish();
  }
  if(pit)pit.root.visible=visible;
  if(visible)update(t,false,true);
 };
}
function pen(h,q){
 const f=frame(h,q),b=f.box,bear=q.key==='bear',deer=q.key==='deer',a=q.w/2-.151,d=q.d/2-.14,H=deer?1.32:bear?4.894:5.27;
 b(0,-.115,0,a*2,.192,d*2,deer?0x708340:0x998976);
 for(const s of S){
  const fence=(L,D,A)=>{
   const m=frame(h,q,0,0,A),n=Math.ceil(L*2/2.532),bars=Math.ceil(L*2/(bear?.251:deer?.25:.208));
   for(let k=0;k<=n;k++)m.box(-L+k*2*L/n,H/2,D,.141,H+.268,.146,deer?oak:green);
   if(!deer)m.box(0,.149,D,L*2,.438,.292,dust);
   for(const y of [H,.424,H*.774])m.box(0,y,D,L*2,.079,.077,deer?oak:dark);
   if(!deer)for(let j=0;j<bars;j++)m.box(-L+j*2*L/bars,H*.514,D,bear?.045:.021,H,.034,iron);
  };
  fence(a,s*d,0);fence(d,s*a,pi/2);
 }
 if(deer){
  for(let j=0;j<7;j++){
   const x=-9+j*3;
   b(x,.362,-1,.145,.763,.194,oak);
   if(j<6)b(x+1.5,.526,-1,3,.347,.485,0x845430);
  }
 }else{
  b(0,H+.129,0,2*a+.491,.327,2*d+.51,green);
  b(0,H*.481,-d+.124,2*a,H,.52,0x997256,'brick');
  for(let j=0;j<=8;j++){
   const x=a*(j/4-1);
   for(const s of S)f.rod(x,H+.23,s*d,x,q.h,0,.077,iron);
   if(j<8&&bear)h.quad(f.p(x,H+.23,d),f.p(x+a/4,H+.23,d),f.p(x+a/4,q.h,0),f.p(x,q.h,0),dark);
  }
  if(bear){
   b(0,1.13,-d+.63,3.028,2.494,.281,0x29231d);
   for(const s of S){
    b(4.277*s,2.34,-1.189,.341,4.733,.346,oak);
    f.rod(4.277*s,4.345,-1.189,0,4.201,-1.16,.154,oak);
    f.rod(1.324*s,4.153,-1.164,1.324*s,.798,-1.164,.037,iron);
   }
   b(0,.774,-1.167,3.158,.217,1.155,oak);
  }else{
   for(const x of [-5,0,5])b(x,.699,2.62,.159,1.566,.165,oak);
   b(0,1.26,2.62,12.977,.141,.171,oak);
   for(const s of S)f.rod(5*s,.381,-1.038,2*s,3.64,-2.7,.147,oak);
  }
 }
 f.face(deer?-10.323:0,H+.248,d+.124,4.046,.609,deer?'鹿  苑':bear?'熊  舍':'鳥  舍',ivory,green);
 if(deer){
  for(const s of S){
   for(let j=0;j<9;j++){
    const x=s*(a-1.746)+.54*Math.cos(j);
    h.ball(...f.p(x,.514,j*2.266-10.73),1.375,.964+.295*Math.sin(j*11),1.36,j%3?leaf:green,'paint',8);
   }
   for(const k of S)b(s*6.01,1.763,-7.526+k*1.882,.231,3.674,.252,oak);
   h.quad(f.p(-6.88,3.293,s*2.431-7.526),f.p(6.88,3.293,s*2.431-7.526),
    f.p(6.88,4.382,-7.526),f.p(-6.88,4.382,-7.526),0x6a4a35);
  }
 }
}
function pavilion(h,q,night){
 const f=frame(h,q),b=f.box,a=q.w*.5,d=q.d*.5,Y=q.h*.581,hut=q.key==='gardenHut',
  room=q.key==='summer'||q.key==='kennel',w=a+.48,z=d+.477,L=Math.max(.22,a-d);
 for(const s of S){
  for(const k of S){
   const x=s*(a-.591),v=k*(d-.581);
   b(x,Y*.5,v,.278,Y+.226,.253,hut?oak:red);
   h.cyl(...f.p(x,.203,v),.249,.622,dust);
   f.rod(x,Y-.772,v,x-s*.916,Y,v,.093,oak);
  }
  h.quad(f.p(w,Y,z*s),f.p(-w,Y,z*s),f.p(-L,q.h,0),f.p(L,q.h,0),hut?0x987044:0x4f5849);
  h.quad(f.p(w*s,Y,z),f.p(w*s,Y,-z),f.p(L*s,q.h,0),f.p(L*s,q.h,0),hut?ochre:green);
  b(0,Y,s*d,2*w,.232,.262,oak);b(s*a,Y,0,.24,.227,2*z,oak);
  for(let i=-24;i<=24;i++)f.rod(i*w/24,Y-.088,s*z,L*i/24,q.h,0,hut?.056:.031,hut?ochre:dark);
 }
 if(room){
  b(0,Y/2-.093,0,2*a-2.06,Y+.245,2*d-2.013,pale);
  const n=Math.ceil(a*.41);
  for(let j=-n;j<=n;j++)f.pane(j*(a-1.991)/n,1.59,d-.96,1.276,1.986,j?'wood':'door',night);
  f.face(0,3.075,d,3.678,.587,q.key==='summer'?'茶   室':'園  舍',ivory,green);
 }
}
export function parkFurniture(h,map,night){
 let music;
 for(const q of map.lots){
  if(!q.park)continue;
  switch(q.key){
   case 'marble':pergola(h,q);break;
   case 'stage':music=rostrum(h,q,night);break;
   case 'deer':case 'bear':case 'aviary':pen(h,q);break;
   case 'rockery':
    for(let i=0;i<47;i++){
     const r=Math.sqrt(i/47),a=i*2.399;
     h.ball(q.x+r*7.3*Math.sin(a),.41,q.z+r*4.3*Math.cos(a),1.526,1.22+(1-r)*4.169,1.427,i%4?0x8a857b:0x637061,'paint',7);
    }
    break;
   default:pavilion(h,q,night);
  }
 }
 // Plant in drifts of varying height behind the pavilions, preserving
 // the broad open grass in front of the colonnade.
 for(const [x,z,span,step]of [[-7622,185,38,1.06],[-7754,18,44,1.45],[-8108,112,27,1.35],[-8043,105,31,.926]]){
  for(let j=0;j<span;j++){
   const d=j-span*.5,u=x+d*step,v=z+Math.sin(d*.371)*1.438;
   h.ball(u,.537,v,1.223,1.179+.37*Math.cos(j*.927),1.341,j%4?0x3a5a34:0x5e7839,'paint',8);
   if(j%2)h.ball(u+.74,.262,v+1.54,.963,.746,.948,j%5?0x566e32:0x7d833e,'paint',8);
  }
 }
 const center=map.byKey.get('bear'),zoo=new Group();
 h.root.add(zoo);zoo.position.set(center.x,0,center.z);
 const at=(key,u,v,k)=>{
  const q=map.byKey.get(key),[x,,z]=frame(h,q).p(u,0,v);
  return [x-center.x,z-center.z,k];
 };
 const beasts=[at('bear',0,4.49,'bear')];
 for(let j=-2;j<=2;j++)beasts.push(at('deer',j*4.376,j%2?3.132:8.26,j%2?'doe':'stag'));
 const watch=stock(zoo,{beasts,birds:[-5,-2.21,0,2.61,5].map(x=>at('aviary',x,2.626))});
 for(const [x,z,a]of [[-7652,313,0],[-7595,326,1.231],[-7617,371,.626],[-7727,292,1.65],[-7773,65,-pi/2],[-8087,153,pi]]){
  bench(h,x,z,a);globe(h,x+1.68*Math.cos(a),z-1.68*Math.sin(a),night);
 }
 h.root.userData.ensemble=(t,enabled,x,z)=>{
  music(t,enabled,x,z);
  zoo.visible=enabled;
  if(enabled)watch(x-center.x,z-center.z,t);
 };
}
