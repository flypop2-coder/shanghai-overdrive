import {ferryWash} from './ferry-wash.js';
import {fingerboard} from './ensemble.js';
import {barge} from './creek-life.js';
import {bearing,creekPoint,millBank,wharfBoats} from './huxi-launch.js';
import * as T from 'three';
import {buildTown} from './river-town-works.js';
import {buildPekingPier} from './peking-pier.js';
import {hall} from './hall.js';
import {ramp} from './ferry-plan.js';
import {resident,gait} from './citizens.js';

// Silhouettes: Shanghai Library photographs of ferries 2 & 4 and the
// Tangqiao gangway, https://m.thepaper.cn/newsDetail_forward_21206938.
// Colours, station fit-out and the unobserved sides are interpretations.
const both=[-1,1],pi=Math.PI,tau=2*pi;
const black=0x1c2224,steel=0x3e4949,timber=0x865339,honey=0xba8950,pearl=0xe1d9bd,
 green=0x1c443d,red=0x983720,lime=0xcfc6b2,brass=0xca9951,tin=0x737f7c,cream=0xffedc6;
const traditional={'赛':'賽','显':'顯','车':'車','东':'東','滩':'灘','栈':'棧','桥':'橋','码':'碼','头':'頭','庆':'慶','宁':'寧','长':'長','门':'門','线':'線','记':'記','兴':'興','范':'範','淞':'淞'};
const rightLeft=s=>Array.from(s,c=>traditional[c]??c).reverse().join('');
function kit(){
 return hall(new Map([['paint',new T.MeshLambertMaterial()],['glow',new T.MeshBasicMaterial({toneMapped:false})]]));
}
function finish(h,name){
 h.finish();h.root.name=name;
 for(const c of h.root.children)if(c.isMesh&&!c.material.isMeshBasicMaterial)c.castShadow=c.receiveShadow=true;
 return h.root;
}
function ring(h,x,y,z,r,side,life){
 const point=t=>[x+Math.sin(t)*r*(side?0:1),y+Math.cos(t)*r,z+Math.sin(t)*r*(side?1:0)];
 for(let i=0;i<16;i++)h.rod(point(i*tau/16),point((i+1)*tau/16),r*.216,life?(i%4===0?red:cream):black,'paint',6);
}
function station(h,q,night){
 const r=q.lane,sign=0xf7dfac,lit=night?0xffc075:pearl;
 // Fitted plank surface, approach arch with an inset clock and enamel sign.
 h.box(0,-.225,-(r+6)/2,12.4,.358,r-6,0x978571);
 for(let j=7;j<r-1;j+=1.45)h.box(0,-.043,-j,12.36,.008,.024,0x51483e);
 if(q.link){
  const {x,z,to,len}=q.link;
  const a=(to.x-x)*q.b-(to.z-z)*q.a,b=(to.x-x)*q.a+(to.z-z)*q.b;
  h.box(a*.5,-.189,-r+b*.5,4.47,.29,len,0x988775,'paint',Math.atan2(a,b));
 }
 const gate=-17;
 // Departure board and a shaded waiting bench opposite the ticket office.
 const board=-4.384,ink=[green,0x5f392b,0x6d3421,0x244355,0x374936,0x243143][q.index];
 for(const s of both){
  const x=board+s*1.115;
  h.box(x,1.302,-12.66,.123,2.711,.128,timber);
  h.box(x,.25,-12.66,.212,.589,.216,steel);
  h.box(x,.221,-12.893,.082,.454,.421,steel);
 }
 h.box(board,1.788,-12.66,2.639,1.55,.134,timber);
 h.box(board,2.612,-12.66,2.836,.129,.574,ink);
 h.box(board,.46,-12.925,2.53,.094,.39,honey);
 h.sign(board,2.204,-12.748,2.434,.474,rightLeft(q.route),cream,ink,pi);
 h.sign(board,1.694,-12.748,2.434,.418,rightLeft(q.label),black,pearl,pi);
 h.sign(board,1.266,-12.748,2.434,.415,rightLeft(q.sign),black,pearl,pi);
 h.sign(board,1.805,-12.566,2.326,.486,'口 出',pearl,ink);
 // Baggage and handcarts stay outside the 12.4 m pedestrian apron.
 for(const s of both){
  for(let j=0;j<(q.side?3:2);j++){
   const x=s*(6.994+.838*(j%2)),z=-10.18+j*1.129;
   if((j+q.index)%2===0){
    h.cyl(x,.525,z,.373,1.205,timber,'paint',12);
    for(const y of [.126,.951])h.cyl(x,y,z,.388,.078,black,'paint',12);
   }else{
    h.box(x,.458,z,.899,1.014,.961,honey);
    for(const d of both){
     h.box(x+.321*d,.487,z,.056,1.032,.987,steel);
     h.box(x,.492,z+.447*d,.929,.993,.068,timber);
    }
    h.rod([x-s*.464,.06,z-.401],[x-s*.464,.916,z+.397],.045,honey);
   }
  }
  // Hooded lights line the approaches on both banks.
  for(let z=-19;z> -r+11;z-=18.5){
   const x=s*6.449;
   h.cyl(x,1.838,z,.063,3.79,green,'paint',8);
   h.cyl(x,.37,z,.144,.821,green,'paint',8);
   h.cyl(x,3.831,z,.213,.491,lit,'glow',8,.276);
   h.cyl(x,4.17,z,.34,.201,black,'paint',8,.084);
   h.cyl(x,3.581,z,.249,.071,black,'paint',8);
  }
 }

 for(const s of both){
  const x=s*2.194;
  h.box(x,2.178,gate,.204,4.55,.252,green);
  h.box(x,.355,gate,.398,.789,.469,steel);
  h.rod([x,2.88,gate],[s*1.46,3.69,gate],.086,timber);
  for(let i=0;i<6;i++)h.box(s*(2.38+i*.16),1.095,gate,.057,2.28,.06,green);
  for(const y of [.25,2.214])h.box(2.767*s,y,gate,1.11,.08,.113,green);
  h.box(s*2.19,4.39,gate,.354,.125,.58,brass);
  h.ball(s*2.18,4.66,gate,.195,.237,.195,lit,'glow');
 }
 h.box(0,3.937,gate,4.49,.967,.325,ink);
 for(const y of [3.501,4.371])h.box(0,y,gate-.173,4.37,.031,.026,brass);
 h.sign(0,4.133,gate-.186,3.83,.421,'渡 輪 市 海 上',sign,green,pi);
 h.sign(0,3.727,gate-.186,3.71,.238,'SHANGHAI MUNICIPAL FERRY',pearl,green,pi);
 h.sign(0,3.93,gate+.176,4.124,.678,rightLeft(q.label),cream,green);
 h.box(0,4.491,gate,5.136,.13,.79,steel);
 h.sign(0,3.141,gate-.112,2.844,.477,rightLeft(q.sign),green,cream,pi);
 for(const s of both)h.rod([s*1.16,3.44,gate],[s*1.16,3.15,gate],.022,black);
 // Wicket, shutters, iron bars, projecting canopy and brass fare tray.
 h.box(4.11,1.523,-11,3.49,3.121,4.834,0xc59b69);
 h.box(4.11,.341,-11,3.611,.809,4.932,steel);
 for(let i=0;i<14;i++)h.box(4.11,.749+i*.171,-11,3.55,.017,4.886,0x92704d);
 for(const k of [-1,1]){
  const z=-11+k*1.103;
  h.box(2.271,1.694,z,.153,1.702,1.75,green);
  h.box(2.182,1.691,z,.061,1.394,1.56,night?0xb9824f:0x282927,night?'glow':'paint');
  for(let j=-4;j<=4;j++)h.box(2.139,1.916,z+j*.163,.03,.93,.023,black);
  h.box(1.991,1.057,z,.624,.097,1.87,timber);
  h.box(1.88,1.129,z,.224,.058,.359,brass);
  h.box(2.294,1.57,-11+k*2.29,.188,3.27,.155,green);
 }
 h.box(4.093,3.214,-11,4.41,.23,5.459,green);
 h.box(4.093,3.351,-11,4.68,.09,5.739,tin);
 h.sign(4.123,1.871,-13.496,2.49,.698,'處 票 售',green,pearl,pi);
 h.sign(2.13,2.787,-11,3.65,.484,'S H A N G H A I   ·   T I C K E T S',cream,green,-pi/2);
 h.rod([0,4.59,gate],[0,4.59,gate-.194],.426,black,'paint',20);
 h.rod([0,4.59,gate-.198],[0,4.59,gate-.24],.359,cream,'paint',20);
 for(let j=0;j<12;j++)h.box(.299*Math.cos(j*pi/6),4.59+.299*Math.sin(j*pi/6),gate-.269,.032,.044,.021,black);
 for(const [x,y] of [[-.226,.152],[.157,.159]])h.rod([0,4.59,gate-.261],[x,4.59+y,gate-.261],.021,black);
 // A trussed gangplank leads to the floating pontoon.
 for(let j=0;j<63;j++){
  const z=-6+23*(j+.5)/63;
  h.box(0,ramp(z)-.095,z,3.985,.19,.36,j%4?0x9c774f:0x866143);
 }
 for(const s of both){
  const x=s*1.986;
  for(const k of [-.11,.31,1.034])h.rod([x,ramp(-6)+k,-6],[x,.84+k,17],k<0?.172:.052,k<0?black:steel);
  for(let j=0;j<=16;j++){
   const z=-6+j*23/16,y=ramp(z);
   h.box(x,y+.474,z,.091,1.252,.091,steel);
   if(j<16)h.rod([x,y+(j%2?.31:.99),z],[x,ramp(z+23/16)+(j%2?.99:.31),z+23/16],.034,tin);
  }
  for(const k of [-7,8,16]){
   h.cyl(s*2.34,.996,k,.167,2.46,0x3c3430,'paint',8);
   h.cyl(s*2.34,2.173,k,.179,.111,cream,'paint',8);
  }
  for(let i=0;i<5;i++){
   const u=s*(2.21+i*.969);
   h.box(u,.481,-5.971,.094,1.106,.105,steel);
  }
  for(const y of [.23,.966])h.box(s*4.141,y,-5.97,4.31,.069,.079,green);
 }
 if(q.hall)return;
 h.box(0,.295,21,33.04,1.022,8.02,black);
 h.box(0,.788,21,33.16,.104,8.095,0xa58561);
 for(const s of both){
  for(let i=0;i<=9;i++)h.box((2.23+i*1.55)*s,1.337,17.033,.08,1.02,.079,black);
  for(const y of [1.041,1.849])h.box(s*9.382,y,17,14.19,.079,.084,steel);
  for(let j=0;j<5;j++)h.box(s*16.41,1.33,17.022+j*1.971,.111,1.053,.103,black);
  for(const y of [1.116,1.831])h.box(s*16.41,y,21,.096,.081,8,black);
  for(const k of [3.65,10.124,14.421])ring(h,s*k,1.391,16.921,.281,false,true);
  for(let j=0;j<8;j++)h.box(s*(2.165+j*1.99),1.31,24.959,.091,1.01,.093,steel);
  for(const y of [1.081,1.799])h.box(s*9.234,y,24.995,14.45,.081,.082,steel);
  for(const z of [17.37,23.73])for(const u of [1.99,5.18,8.363,11.55,14.735]){
   h.cyl(s*u,2.397,z,.088,3.184,steel,'paint',8);
   h.cyl(s*u,.98,z,.148,.317,black,'paint',8);
   h.rod([s*u,3.011,z],[s*(u-.714),3.837,z],.053,steel);
  }
  // Curved corrugated roof documented in the Tangqiao disembarkation photograph.
  for(let j=0;j<7;j++){
   const profile=f=>[4.07+1.43*Math.sin(f*pi/14),20.55+s*3.58*Math.cos(f*pi/14)];
   h.quad([-15.13,...profile(j)],[15.13,...profile(j)],[15.13,...profile(j+1)],[-15.13,...profile(j+1)],j%2?tin:0x606f71);
   for(const u of [-15.14,-9,-3,3,9,15.14])h.rod([u,...profile(j)],[u,...profile(j+1)],.073,steel);
  }
  h.box(0,3.987,20.55+s*3.586,30.32,.213,.17,green);
  h.sign(0,3.569,20.55+s*3.68,5.116,.783,rightLeft(q.label),pearl,green,s>0?0:pi);
  for(const j of [-12,-6,6,12])h.ball(j,3.834,20.55+s*3.654,.142,.113,.142,lit,'glow');
 }
}

function boat(h,line,night){
 const {beam,long}=line,R=beam*.5,L=long?19:12.6;
 const cabin=long?8.564:5.49,deck=3.62;
 const window=night?0xd0914f:0x293b3f,m=night?'glow':'paint';
 // Rub rail, bilge, light freeboard, brass-rimmed portholes at the bow.
 const edge=(i,y,f=1)=>{
  const t=i*pi/24;
  const signed=(v,k)=>Math.sign(v)*Math.abs(v)**k;
  return [R*f*signed(Math.cos(t),.51),y,L*f*signed(Math.sin(t),.71)];
 };
 const courses=[[-.74,.907,red],[.035,.958,black],[.34,.984,pearl],[.91,.996,black],[1.035,1,pearl]];
 for(let i=0;i<48;i++){
  for(let j=1;j<courses.length;j++){
   const [y,s]=courses[j-1],[Y,S,k]=courses[j];
   h.quad(edge(i,y,s),edge(i+1,y,s),edge(i+1,Y,S),edge(i,Y,S),k);
  }
  h.quad(edge(i,1.04),edge(i+1,1.04),[0,1.04,0],[0,1.04,0],timber);
  if(i%2===0){
   const p=edge(i,1.05);
   h.rod(p,edge(i,2.016),.027,steel);
  }
  if(Math.abs(edge(i+.5,0)[2])<1.8)continue;
  for(const y of [1.353,2.016])h.rod(edge(i,y),edge(i+1,y),.027,steel);
 }
 h.box(0,3.524,0,beam-.103,.187,L*1.699,pearl);
 h.box(0,3.61,0,beam-.164,.022,L*1.694,honey);
 for(let i=-8;i<=8;i++)h.box(i*(beam-.3)/17,3.627,0,.013,.012,L*1.69,0x785236);
 for(const s of both){
  // Passenger saloons below, boarding gap amidships.
  const c=L*.426;
  h.box(0,2.199,s*c,beam-.96,2.344,L*.628,pearl);
  for(const b of both){
   const x=(R-.44)*b;
   for(let j=0;j<9;j++){
    const z=s*(L*.134+L*.0689*(j+.5));
    h.box(x,2.501,z,.052,1.184,L*.057,window,m);
    h.box(x+b*.042,2.846,z,.047,.041,L*.059,steel);
    h.box(x+b*.034,1.869,z,.076,.071,L*.065,brass);
   }
   h.box(x,1.426,s*c,.07,.393,L*.599,green);
   for(let i=0;i<3;i++)ring(h,b*(R+.056),.882,s*(2.32+i*2.24),.202,true,false);
  }
  for(let k=0;k<15;k++){
   const x=s*(R-.177),z=L*(k/14-.5)*1.641;
   h.box(x,4.126,z,.052,1.053,.052,steel);
   h.box(x,2.243,z,.059,2.365,.055,pearl);
   if(k%2===0)h.box(x,1.366,z,.093,.64,.09,steel);
  }
  for(const y of [3.798,4.162,4.631]){
   h.box(s*(R-.174),y,0,.061,.054,L*1.644,y>4.5?timber:steel);
   h.box(0,y,s*L*.816,beam-.284,.054,.059,steel);
  }
  for(let j=0;j<5;j++)ring(h,s*(R-.106),4.163,L*(j-2)*.182,.268,true,true);
  h.box(s*(R-.04),3.354,0,.117,.165,L*1.691,green);
  h.sign(s*(R+.03),1.731,0,2.67,.499,'渡 輪 市',black,pearl,s*pi*.5);
  for(let k=0;k<6;k++){
   const [x,,z]=edge(2+k,.7);
   h.rod([s*x*.932,.601,z*.965],[s*x,.601,z],.099,black,'paint',8);
  }
  // Rail benches and the after shade deck. The open waist is walkable.
  const x=s*(R-.601);
  for(const z of [-.645,1.205,3.061]){
   h.box(x,4.049,z,.491,.081,1.761,timber);
   for(const d of both)h.box(x,3.838,z+d*.63,.415,.429,.082,steel);
   h.box(x+.222*s,4.334,z,.055,.34,1.771,timber);
  }
  for(let j=0;j<=6;j++)h.cyl(s*(R-.31),4.802,-L*(.401+j*.067),.043,2.38,steel,'paint',6);
  h.quad([0,6.264,-L*.404],[s*(R-.025),5.943,-L*.404],[s*(R-.025),5.943,-L*.839],[0,6.264,-L*.839],0xcebea3);
  for(const z of [-.412,-.835])h.rod([0,6.267,L*z],[s*(R-.014),5.95,L*z],.053,black);
 }
 // Forward wheelhouse with a wraparound wheel-room window band.
 const end=L*.786;
 h.box(0,4.877,(cabin+end)/2,beam-.962,2.516,end-cabin,pearl);
 for(const s of both){
  h.box(s*(R-.449),5.357,(cabin+end)*.5,.065,1.047,end-cabin-.137,window,m);
  for(let j=0;j<6;j++)h.box(s*(R-.381),5.361,cabin+.144+(end-cabin-.292)*j/5,.095,1.15,.103,pearl);
  h.sign(s*(R-.37),4.267,cabin+(end-cabin)*.62,1.35,.791,long?'6':'市渡',green,pearl,s*pi/2);
  for(let j=-2;j<=2;j++){
   const z=s>0?end+.031:cabin-.032;
   h.box(j*.791,5.317,z,.677,1.006,.085,window,m);
   h.box(j*.791,5.613,z+s*.059,.711,.048,.046,timber);
  }
  h.ball(s*(R-.126),6.198,cabin+.611,.098,.119,.098,s>0?0x5da482:0xc54d35,'glow');
 }
 h.box(0,6.149,(cabin+end)/2,beam-.184,.186,end-cabin+.631,green);
 h.box(0,4.559,cabin-.077,.907,1.868,.078,timber);
 h.box(0,4.965,cabin-.121,.691,.797,.036,window,m);
 h.sign(0,5.881,cabin-.15,3.013,.427,rightLeft(line.name),green,cream,pi);
 h.box(0,4.441,-3.509,2.24,1.61,2.18,pearl);
 h.cyl(0,6.41,-3.599,.641,2.624,0xc69757,'paint',18);
 for(const [y,r,c] of [[5.31,.763,black],[7.211,.662,green],[7.611,.708,black]])h.cyl(0,y,-3.599,r,.273,c,'paint',18);
 h.cyl(0,7.755,-3.599,.566,.035,black);
 h.cyl(0,7.37,-2.661,.08,7.48,timber,'paint',9,.037);
 h.box(0,9.19,-2.663,2.79,.068,.068,steel);
 h.ball(0,11.141,-2.662,.091,.105,.091,cream,'glow');
 for(const s of both){
  h.rod([0,10.719,-2.668],[s*(R-.276),4.612,-6.718],.013,black);
  h.rod([0,10.629,-2.668],[s*1.669,6.284,cabin+.383],.012,black);
  h.cyl(s*1.442,5.337,-3.608,.163,1.982,pearl);
  h.rod([s*1.442,6.329,-3.608],[s*1.442,6.348,-3.133],.175,cream,'paint',10,.303);
  h.rod([s*1.442,6.348,-3.122],[s*1.442,6.348,-3.106],.248,red);
 }
}
function group(h,scene,name,x,z,a){
 const root=finish(h,name);
 root.position.set(x,0,z);root.rotation.y=a;scene.add(root);
 return root;
}
function addVisitors(count,host,offset){
 const people=new T.Group(),bodies=[];
 for(let i=0;i<count;i++){
  const o=resident((i*5+offset)%16);
  people.add(o);bodies.push(o);gait(o,0,0);
 }
 host.add(people);return {people,bodies};
}
function passengers(f,t){
 const bodies=f.bodies;
 for(const [i,o] of bodies.entries()){
  const s=i%2===0?1:-1;
  o.position.set(s*(1.41+.173*(i%3)),3.64,-6.164-Math.floor(i/2)*1.055);
  o.rotation.y=s*(1.04+.117*i)+.053*Math.sin(t*.86+i);
 }
}
function queue(f,t,q){
 for(const [i,o] of f.bodies.entries()){
  const s=i%2?1:-1;
  if(i<6){
   if(q.hall){
    // A clerk or customer at each counter and several readers by the
    // broad windows, clear of the gangways and the longitudinal aisle.
    const u=q.hall.offset>0?26.91+i*1.979:-26.9-i*1.91;
    o.position.set(u-q.hall.offset,.85,i%2?21.985:19.62);
    o.rotation.y=i%2?.1:pi-.13;
   }else{
    o.position.set(s*(2.961+i*1.539),.85,19.78+.48*Math.cos(i));o.rotation.y=-s*.18;
   }
  }else{
   const k=i-6;
   const a=(t*1.01+k*14)%(34+q.lane),v= a<17+q.lane*.5?a-q.lane*.5:34+q.lane*.5-a;
   o.position.set(s*1.292,ramp(v)+.015,v);
   o.rotation.y=a<17+q.lane*.5?0:pi;gait(o,t*4.71,1.01);
  }
 }
}
export function waterfront(scene,net,night,bank){
 const wakes=ferryWash(scene,net,night);
 let small,westBanks;
 const towns=new Map(),piers=new Map(),craft=new Map(),plates=new Map();
 // A single pooled light follows the closest lit fixture after dusk.
 const light=night?new T.PointLight(0xffc285,0,12,1.86):null;
 if(light)scene.add(light);
 return (p,t,ships,traffic)=>{
  const onReach=(p.x+5820)**2+(p.z+2720)**2<1570**2;
  if(onReach&&!westBanks&&net.huxi)westBanks=towpath(scene,net);
  if(westBanks)westBanks.visible=onReach;
  const showCreek=(p.x+6385)**2+(p.z+2377)**2<610**2;
  if(showCreek&&!small&&net.huxi)small=creekLaunch(scene,night,net);
  small?.(showCreek,net.huxi?.boat,t,traffic);
  let nearest=15;
  function illuminate(x,y,z){
   if(!light)return;
   const d=Math.hypot(p.x-x,p.z-z);
   if(d>=nearest)return;
   nearest=d;light.position.set(x,y,z);
  }
  for(const {harbour:q} of bank.ports){
   const dist=(p.x-q.x)**2+(p.z-q.z)**2;
   let data=towns.get(q);
   if(!data&&dist<830**2){
    const h=kit();buildTown(h,q,night);
    const root=group(h,scene,q.name,q.x,q.z,q.angle);
    towns.set(q,data={root});
   }
   if(!data)continue;
   data.root.visible=dist<760**2;
   const near=traffic&&dist<127**2;
   if(near&&!data.guests)data.guests=addVisitors(q.kind==='fish'?8:q.w>100?2:4,data.root,q.w%7);
   if(data.guests){
    data.guests.people.visible=near;
    if(near)for(const [i,o] of data.guests.bodies.entries()){
     const sign=i%2?1:-1,k=1.4+Math.floor(i/2)*3.1;
     o.position.set(sign*(k+.417*i),.014,q.d*.5-1.03+.34*Math.cos(i));
     o.rotation.y=Math.PI+sign*.254+.136*Math.sin(t*.714+i);
    }
   }
   if(light&&dist<65**2)illuminate(q.x-q.b*(q.d*.5-2),3.2,q.z+q.a*(q.d*.5-2));
  }
  for(const {riverLot:q,label} of bank.stops){
   const dist=(p.x-q.x)**2+(p.z-q.z)**2;
   if(!plates.has(q)&&dist<300**2){
    const h=kit();
    if(q.wharf){
     // Vertical boards face the public passage separating the two sheds.
     const s=q.x<1367?1:-1,x=-s*(q.w*.456);
     h.box(x,4.29,0,.242,6.63,1.73,timber);
     for(let j=0;j<4;j++){
      const c=label[j];
      h.sign(x-s*.127,6.413-j*1.42,0,1.43,1.449,traditional[c]??c,cream,0x412719,-s*pi/2);
     }
    }else{
     // The actual central doorway on the scaled shikumen frontage.
     const bays=Math.round((13+(q.model*7)%10)/5.8);
     const x=bays%2?0:q.w/bays*.5,z=q.d/2;
     h.box(x,2.728,z+.13,1.904,.567,.157,0x927c65);
     h.sign(x,2.728,z+.214,1.731,.453,rightLeft(label),black,0xe3d3ac);
     for(const sign of both){
      h.rod([x+.796*sign,2.513,z+.235],[x+.796*sign,2.864,z+.235],.022,brass);
      h.box(x+1.152*sign,1.765,z+.093,.213,.258,.086,green);
     }
    }
    plates.set(q,group(h,scene,label,q.x,q.z,q.angle));
   }
   const root=plates.get(q);
   if(root)root.visible=dist<(q.wharf?275:195)**2;
  }
  for(const q of net.ferries.docks){
   const dist=(p.x-q.x)**2+(p.z-q.z)**2;
   let data=piers.get(q);
   if(!data&&dist<730**2){
    const h=kit();station(h,q,night);
    const root=group(h,scene,q.label,q.x,q.z,q.angle);
    if(q.hall?.offset>0){
     const terminal=kit();
     buildPekingPier(terminal,night);
     const building=finish(terminal,'北京路双层浮码头');
     building.position.x=-q.hall.offset;root.add(building);
    }
    piers.set(q,data={root});
   }
   if(!data)continue;
   if(light&&q.hall&&p.upstairs&&dist<95**2)illuminate(p.x,7.59,p.z);
   if(light&&dist<48**2){
    for(const [u,v,y] of [[0,-16.4,3.46],[1.35,-11,2.81],[0,20.55,3.85]]){
     illuminate(q.x+q.b*u+q.a*v,y,q.z-q.a*u+q.b*v);
    }
   }
   data.root.visible=dist<634**2;
   const near=traffic&&dist<132**2;
   if(near&&!data.guests)data.guests=addVisitors(9,data.root,q.index*3+q.side);
   if(data.guests){
    data.guests.people.visible=near;
    if(near)queue(data.guests,t,q);
   }
   if(near&&q.hall?.offset>0&&!data.diners)data.diners=addVisitors(6,data.root,2);
   if(data.diners){
    data.diners.people.visible=near;
    if(near)for(const [i,o] of data.diners.bodies.entries()){
     const u=[-26,-22,-18,-14,6.86,12.53][i];
     const z=i<4?i%2?22.95:18.56:19.98;
     o.position.set(u-q.hall.offset,4.55,z);
     o.rotation.y=(i<4?i%2?1.45:-1.45:pi)+.17*Math.cos(t*.55+i);
    }
   }
  }
  wakes(p,t,ships);
  for(const ship of ships){
   const {line,x,z,heading}=ship,dist=(x-p.x)**2+(z-p.z)**2;
   let data=craft.get(line);
   if(!data&&dist<790**2){
    const h=kit();boat(h,line,night);
    const root=group(h,scene,line.name,x,z,heading);
    craft.set(line,data={root});
   }
   if(!data)continue;
   data.root.visible=dist<711**2;if(!data.root.visible)continue;
   const amount=ship.swell;
   data.root.position.set(x,.044*amount*Math.sin(t*1.67+line.index),z);
   data.root.rotation.y=heading;
   if(light&&dist<25**2)illuminate(x+Math.sin(heading)*2.9,6.57,z+Math.cos(heading)*2.9);
   const near=traffic&&dist<95**2;
   if(near&&!data.guests)data.guests=addVisitors(line.long?10:6,data.root,8+line.index);
   if(data.guests){
    data.guests.people.visible=near;
    if(near)passengers(data.guests,t);
   }
  }
  if(light)light.intensity=16*(1-T.MathUtils.smoothstep(nearest,6,15));
 };
}

// Hsiao Sha: a short wooden cross-creek ferry; no municipal steamer
// waiting room or Huangpu landing pontoons on this narrow reach.
function creekLaunch(scene,night,net){
 const lighters=kit();
 for(const v of wharfBoats(net))barge(lighters,v.x,v.z,v.yaw,v.r,v.kind,v.tie,v.mast);
 const craft=group(lighters,scene,'小沙渡 · 厂栈货驳',0,0,0);
 const a=kit(),b=a.box;
 for(const [d,sign] of [[36.57,1],[80.63,-1]]){
  for(let j=0;j<15;j++){
   const v=d-sign*j*.334;
   b(0,.289-j*.024,v,3.502,.161,.327,j%2?timber:honey);
  }
  for(const s of both)for(let j=0;j<=3;j++){
   const v=d-sign*j*1.63,x=s*1.687;
   a.cyl(x,.043,v,.107,2.76,timber);
   b(x,1.192-j*.096,v-.78*sign,.088,.11,1.688,green);
   if(j===0){
    a.cyl(x,2.343,v,.048,2.18,black);
    a.ball(x,3.063,v,.203,.273,.203,night?0xffbf6a:cream,'glow',10);
    b(x,3.331,v,.487,.051,.482,green);
   }
  }
  const Z=d-5.274*sign;
  for(const x of [-1.6,1.6])a.cyl(x,1.658,Z,.089,3.7,timber);
  b(0,3.167,Z,3.923,.86,.189,green);
  a.sign(0,3.153,Z-.111*sign,3.233,.657,'渡 沙 小',cream,null,sign>0?pi:0);
  b(0,-.061,Z-sign*11.147,4.454,.071,24.392,0x968471);
  for(let j=0;j<13;j++)b(0,-.019,Z-j*1.86*sign,4.402,.011,.049,0x72634f);
  for(const s of both){
   b(s*6.01,.029,Z-5.831*sign,8.933,.127,12.829,0xb19977);
   for(let j=0;j<5;j++)b(s*(3.5+.73*j),.379,Z-3*sign,.686,.689,.684,0x966b46,'wood');
  }
 }
 const fixed=group(a,scene,'小沙渡 · 两岸候船处',-6338,-2342,bearing);
 const h=kit();
 for(let j=0;j<20;j++){
  const z=(j-9.5)*.404,w=1.632-.515*(z/3.905)**4;
  h.box(0,.315,z,w*2,.148,.398,j%3?timber:honey,'wood');
  h.box(0,.022,z,w*1.96,.529,.413,0x533b32,'wood');
  for(const s of both){
   h.box(s*w,.229,z,.131,1.034,.437,green);
   h.box(s*w,.774,z,.162,.118,.421,honey);
  }
 }
 for(const x of [-1.117,1.117]){
  h.box(x,.704,.477,.554,.1,3.613,honey,'wood');
  for(const z of [-.86,1.848])h.box(x,.546,z,.417,.327,.237,green);
 }
 for(const i of both)for(const z of [-2.7,2.7]){
  h.cyl(1.493*i,1.046,z,.043,1.284,green);
  h.rod([i*1.493,1.647,z],[i*1.622,1.647,0],.025,cream);
 }
 h.cyl(-.849,1.152,-2.57,.062,1.573,steel);
 h.box(-.934,.612,-2.553,.881,.431,.843,timber,'wood');
 const hull=group(h,scene,'小沙渡 · 摆渡船',0,0,bearing);
 // Unvarnished decking has a diffuse highlight in the bright outdoor scene.
 const planks=hull.getObjectByName('box:wood').material;
 planks.roughness=.957;planks.metalness=0;
 const oar=new T.Group();
 oar.rotation.order='YXZ';
 const bar=kit();
 bar.box(0,0,1.488,.102,.115,5.498,timber,'wood');bar.box(0,0,4.089,.32,.082,1.34,honey);
 oar.add(finish(bar,'木橹'));oar.position.set(-1.459,1.065,-2.673);hull.add(oar);
 const grip=new T.Vector3();
 let visitors;
 return (show,boat,t,traffic)=>{
  fixed.visible=hull.visible=craft.visible=show;
  if(!show)return;
  craft.position.y=.024*Math.sin(t*.713);
  const pos=creekPoint(boat.d);
  hull.position.set(pos.x,boat.bob,pos.z);
  oar.rotation.y=-2.017+.238*Math.sin(t*2.61);
  oar.rotation.x=.315+.043*Math.cos(t*2.61);
  if(traffic&&!visitors){
   visitors=addVisitors(3,hull,5);
   for(const [i,m]of visitors.bodies.entries()){
    m.position.set(i===0?-.639:i===1?.681:-.721,.389,i===0?-2.118:i===1?2.293:1.231);
    m.rotation.y=i?Math.PI:-2.968;
   }
  }
  if(visitors){
   visitors.people.visible=traffic;
   const boatman=visitors.bodies[0];
   boatman.rotation.x=.067*Math.cos(t*2.61);
   for(const arm of boatman.children)if(arm.name==='arm'){
    grip.set(0,0,arm.position.x>0?-.736:-1.099).applyQuaternion(oar.quaternion).add(oar.position);
    fingerboard(boatman,arm,grip.x,grip.y,grip.z);
   }
  }
 };
}

// Use the actual 1936 water polygon; omit the middle of the crossing and
// the five timber openings. No walls drawn straight across a bend.
function towpath(scene,net){
 const h=kit(),b=h.box;
 for(const path of net.plan.water)for(let i=2;i<path.length;i+=2){
  const x=path[i-2],z=path[i-1],X=path[i],Z=path[i+1];
  if(!millBank(x,z,X,Z))continue;
  const L=Math.hypot(X-x,Z-z),a=Math.atan2(z-Z,X-x),n=Math.ceil(L/5.1);
  if(L<1)continue;
  const u=(X-x)/L,v=(Z-z)/L;
  for(let j=0;j<n;j++){
   const A=x+(X-x)*(j+.5)/n,B=z+(Z-z)*(j+.5)/n;
   if(net.deckAt(A,B)||net.support(A,B)>-.84)continue;
   const d=A+6338,e=B+2342;
   if(Math.abs(-.6*d+.8*e)<4.43&&Math.abs(.8*d+.6*e+58)<35)continue;
   b(A,-.343,B,L/n+.024,1.08,.563,i%3?0x806d55:0x786658,'paint',a);
   b(A,.211,B,L/n-.032,.176,.741,0xb6a590,'paint',a);
   if(j%2)continue;
   const s=net.wet(A+v*.64,B-u*.64)?1:-1;
   const px=A+v*s*.562,pz=B-u*s*.562;
   h.cyl(px,-.132,pz,.141,1.448,0x584331,'wood',9);
   h.cyl(px,.526,pz,.154,.074,black,'paint',9);
   if(j%6===1){
    const x=A-v*s*.482,z=B+u*s*.482;
    h.cyl(x,.293,z,.17,.582,black,'paint',10);
    h.cyl(x,.574,z,.242,.102,steel,'paint',10);
   }
  }
 }
 return group(h,scene,'苏州河 · 沪西段驳岸',0,0,0);
}
