import * as T from 'three';
import {west,east,edge,shoreline,station} from './yangtszepoo-plan.js';
import {frame} from './market.js';
import {gait,resident} from './citizens.js';
const pi=Math.PI,sides=[-1,1],steel=0x414747,iron=0x272d30,fawn=0x998973,tar=0x464b4a,
 brick=0x985441,mason=0x655c54,cream=0xe5d5ad,ash=0xb9aea0,red=0xba623e,green=0x224e46;
function local(h,x,z,angle=0){
 const a=Math.cos(angle),b=-Math.sin(angle);
 const g=frame(h,{x,z,a,b,angle});
 g.glass=(u,y,v,w,t,kind,lit)=>h.window(x+a*u-b*v,y,z+b*u+a*v,w,t,kind,angle,lit);
 return g;
}
function body(h,q,H,col,paint,build){
 const {u,v,w,d}=q;
 h.box(u,H/2-.056,v,w,H+.112,d,col,paint);
 for(let j=0;j<4;j++){
  const yaw=j*pi/2,l=j%2?d:w,t=j%2?w:d;
  build(local(h,u+Math.sin(yaw)*t*.5,v+Math.cos(yaw)*t*.5,yaw),l,j);
 }
}
function lamp(g,x,y,z,night){
 g.box(x,y,z,.37,.517,.32,night?0xffdd9c:cream,night?'glow':'paint');
 for(const f of [-.312,.312])g.box(x,y+f,z,.461,.103,.42,iron);
}
function windows(g,x,y,w,t,style,lit,trim){
 g.box(x,y,.064,w+.35,t+.25,.186,trim);
 g.glass(x,y,.174,w,t,style,lit);
 g.box(x,y-t*.5-.16,.12,w+.58,.138,.503,ash);
}
function crest(g,w,H){
 g.box(0,H-1.647,.061,w,.27,.44,red,'brick');
 g.box(0,H-1.397,.092,w,.117,.49,cream);
 g.box(0,H-.76,.099,w,.166,.492,red);
 const n=Math.round(w/2.022);
 for(let i=0;i<n;i++){
  const x=w*((i+.5)/n-.5);
  g.box(x,H-.321,-.151,1.196,.673,.583,mason,'brick');
  g.box(x,H-.056,-.151,1.291,.092,.738,0x8c6248);
 }
}
function pumpHall(h,q,night){
 const room=q.key==='engine',H=q.h-1.211;
 body(h,q,H-1.1,mason,'brick',(g,w,k)=>{
  const n=Math.round(w/5.321),s=w/n;
  crest(g,w,H);
  g.box(0,1.127,.082,w,.391,.394,red,'brick');
  for(let i=0;i<n;i++){
   const x=(i-(n-1)*.5)*s;
   const front=room&&k===2;
   if(front&&Math.abs(x)<4)continue;
   const lit=night&&Math.cos(2*i+q.u+k)>.018;
   windows(g,x,H*.418,2.724,H*.601,'arched',lit,red);
   g.box(x,H*.79,.31,1.244,.156,.882,ash);
   for(const [z,r,c]of [[.117,.941,red],[.24,.663,iron],[.372,.541,lit?0xe1b76c:steel]])
    g.rod([x,H*.802,z-.126],[x,H*.802,z],r,c,'paint',16);
   for(const j of sides){
    g.box(x+1.536*j,H*.366,.221,.193,H*.545,.347,0xa55235,'brick');
    for(let p=0;p<7;p++)g.box(x+1.69*j,1.992+p*(H*.515/7),.146,.356,.168,.241,red);
   }
   if(i%2===1)g.box(x-s*.5,H*.401,.13,.607,H*.79,.611,mason,'brick');
  }
  if(room&&k===2){
   g.box(0,3.254,.294,7.763,6.618,.614,red,'brick');
   g.glass(0,3.035,.628,6.226,6.044,'door',night);
   g.sign(0,7.024,.784,8.132,1.259,'E N G I N E   H O U S E',cream,green);
   for(const s of sides)lamp(g,4.07*s,4.48,.687,night);
  }
 });
 for(const s of sides)for(const t of sides){
  const x=q.u+s*(q.w/2-.86),z=q.v+t*(q.d/2-.86);
  h.cyl(x,H*.5,z,1.923,H,mason,'paint',8);
  for(const k of [.66,H*.44,H*.82,H-.57])h.cyl(x,k,z,2.036,.328,red,'paint',8);
  for(let i=0;i<8;i++){
   const a=i*pi/4;
   h.box(x+1.587*Math.sin(a),H+.369,z+1.587*Math.cos(a),.874,.742,.636,mason,'brick',a);
  }
 }
 const g=local(h,q.u,q.v),x=q.w*.46,z=q.d*.165;
 g.box(0,H-.628,0,q.w-.826,.68,q.d-.916,tar);
 g.box(0,H-.147,0,1.99*x,1.837,z*2,steel);
 for(const s of sides)g.quad([-x,H+.712,s*z],[x,H+.712,s*z],[x,H+1.25,0],[-x,H+1.25,0],red);
}
function basin(h,q){
 const {u,v,w,d,h:Y}=q;
 const g=local(h,u,v);
 if(q.key==='covered'){
  g.box(0,.52,0,w,1.1,d,ash);
  g.box(0,1.118,0,w-.57,.148,d-.516,0x556336);
  for(const s of sides)g.cyl(s*7,1.326,0,.681,.496,steel);
  return;
 }
 const rapid=q.key==='rapid';
 g.box(0,.057,0,w,.286,d,0x334d46);
 for(const s of sides){
  g.box(0,Y*.48,(d/2-.248)*s,w,Y,.531,fawn);
  g.box((w/2-.248)*s,Y*.48,0,.52,Y,d,fawn);
  g.box(0,Y-.067,(d/2-.247)*s,w,.157,.643,ash);
  g.box((w/2-.244)*s,Y-.067,0,.636,.155,d,ash);
 }
 if(rapid){
  g.box(0,.741,0,w,1.438,1.425,ash);
  for(let i=-1;i<2;i++)g.box(w*i/4,.751,0,.716,1.51,d,fawn);
  for(let k=0;k<4;k++)for(const s of sides){
   const x=(k-1.5)*w/4;
   g.box(x,1.129,s*1.562,2.51,2.316,1.557,green);
   g.cyl(x,2.517,s*1.599,.341,.05,iron);
   g.cyl(x,2.326,s*1.599,.067,.334,iron);
  }
 }
 if(rapid||q.key==='settler'){
  const n=Math.ceil(w/3.6);
  for(let i=0;i<=n;i++)g.box((i/n-.5)*(w-.35),Y+.462,-d/2+.3,.097,1.013,.089,steel);
  for(const y of [.387,.936])g.box(0,Y+y,-d/2+.3,w,.069,.073,steel);
 }
}
function northLight(g,w,d,H,n){
 const z=-d*.5,t=d/n,x=w*.5;
 for(let i=0;i<n;i++){
  const l=z+i*t,r=l+t;
  g.quad([-x,H,l],[x,H,l],[x,H-2.5,r],[-x,H-2.5,r],i%2?0x525759:tar);
  g.quad([-x,H-2.5,l],[-x,H,l],[x,H,l],[x,H-2.5,l],0x74919b);
  g.box(0,H,l,w,.113,.21,steel);
  g.box(0,H-2.416,l,w,.154,.231,ash);
  for(let j=-x+.7;j<x;j+=2.91)g.box(j,H-1.224,l,.119,2.43,.198,steel);
  for(const s of sides)g.quad([x*s,H-2.57,l],[x*s,H,l],[x*s,H-2.5,r],[x*s,H-2.57,r],brick);
 }
}

function industrial(h,q,night){
 const {key,u,v,w,d,h:top}=q,g=local(h,u,v),ewo=key==='ewo',meters=key==='switch';
 const saw=key==='weave'||key==='shed',north=key==='north';
 const office=['cottage','quarters','office','milloffice','yarn'].includes(key);
 const H=top-(saw?2.5:ewo?3.12:meters?1.712:.42);
 const color=office?0xbca687:key==='enginehall'?0xb7ada0:north?0xaa907a:brick;
 body(h,q,H,color,office||meters?'paint':'brick',(a,l,k)=>{
  const b=a.box;
  const levels=saw||meters||key==='enginehall'?1:ewo||office||H>=13?3:2;
  const n=Math.round(l/(ewo?4.521:6.14)),s=l/n;
  b(0,.467,.1,l,.934,.395,0x746b5d);
  b(0,H-.418,.053,l,.233,.43,ash);
  for(let i=0;i<n;i++){
   const X=(i-(n-1)/2)*s;
   if(north){
    b(X-s*.5,H*.5,.225,.48,H,.566,fawn);
    if(i%5===2)a.glass(X,2.583,.072,3.454,5.148,'wood',false);
    continue;
   }
   const entry=k===2&&(meters?Math.abs(X)<4.12:u===482?Math.abs(X-34)<5.6:!saw&&Math.abs(X)<3.74);
   const h=(H-1.46)/levels;
   for(let j=0;j<levels;j++){
    if(!j&&entry)continue;
    const nightOn=night&&Math.sin(.55*i+1.8*j+u+k)>(office?.54:saw?-.526:.18);
    if(key==='enginehall'){
     for(const r of [0,1,2])a.glass(X,5.21+r*7.349,.086,s*.658,6.617,'factory',nightOn);
    }else windows(a,X,1.06+(j+.5)*h,s*(ewo?.64:office?.53:.772),h*.743,ewo?'arched':office?'sash':'factory',nightOn,ewo?0x874334:steel);
   }
   if(!entry&&(!saw||i%2===0))b(X-s*.5,H*.5,.18,ewo?.574:.363,H,.525,ewo?red:ash,ewo?'brick':'paint');
   if(entry&&!meters&&u!==482){
    a.glass(X,2.05,.19,s*.756,4.086,office?'door':'wood',night);
    b(X,4.17,.737,s,.134,1.729,steel);
   }
  }
  if(k===2&&(meters||u===482)){
   const x=meters?0:34;
   b(x,2.494,.137,7.411,5.15,.414,0x8a5034,'brick');
   a.glass(x,2.369,.364,6.222,4.721,meters?'door':'wood',night);
   b(x,5.679,.735,8.54,.17,1.656,steel);
   a.sign(x,5.063,.565,7.126,.868,meters?'室 班 值':'場 工 布 織',cream,green);
   for(const side of sides)lamp(a,x+3.876*side,3.386,.384,night);
  }
  if(ewo&&k===2){
   for(const y of [.78,5.151,9.542,H-.741,H-.292])b(0,y,.289,w,.263,.646,0xb9926c);
   a.sign(0,5.579,.707,19.481,1.27,'E W O    C O T T O N    M I L L',cream,green);
  }
  if(k===2&&(key==='office'||key==='yarn')){
   a.sign(0,H-.31,.373,key==='office'?27:17,1.723,key==='office'?'SHANGHAI  POWER  COMPANY':'廠 紗 豐 裕',cream,green);
  }
 });
 if(saw)northLight(g,w,d,top,Math.round(d/6));
 else{
  g.box(0,H+.123,0,w+.21,.269,d+.212,tar);
  if(meters)for(const s of sides)g.quad([-w/2,H+.35,s*d/3],[w/2,H+.35,s*d/3],[w/2,top,0],[-w/2,top,0],steel);
  else for(let i=-1;i<=1;i++)g.box(i*w*.326,H+.301,.1,w*.17,.179,d*.79,0x6e7b79);
 }
 if(!ewo)return;
 // Corner lanterns and hipped caps along the frontage visible on
 // the early north-elevation photograph of Jardine's Ewo mill.
 for(const x of [-w/2+5.2,-w/4,w/4,w/2-5.2]){
  const a=local(h,u+x,v-d/2,pi);
  a.box(0,H*.5,0,8.578,H+.202,4.673,0x854835,'brick');
  for(const side of sides)for(const y of [3.016,7.35,11.622])a.glass(side*1.656,y,2.411,2.413,3.041,'arched',night&&y<8);
  a.box(0,H+.6,0,6.791,1.237,3.819,iron);
  a.box(0,H+1.29,0,9.472,.382,6.842,ash);
  for(let j=0;j<4;j++){
   const x=[-5,5,5,-5],z=[-3.66,-3.66,3.66,3.66],i=(j+1)%4;
   a.quad([x[i],H+1.43,z[i]],[x[j],H+1.43,z[j]],[x[j]*.289,top,z[j]*.35],[x[i]*.289,top,z[i]*.35],tar);
  }
  a.box(0,top,0,3.113,.142,2.622,steel);
 }
}
function towers(h,q){
 const {key,u,v,h:H}=q;
 if(key==='flue'){
  h.cyl(u,H*.5,v,3.81,H,mason,'paint',12,2.34);
  for(let j=0;j<7;j++)h.cyl(u,H-1.19-j*4.678,v,2.516+j*.213,.39,red,'paint',12);
  h.cyl(u,H,v,2.613,.25,red,'paint',12);h.cyl(u,H+.145,v,2.187,.098,iron,'paint',12);return;
 }
 h.cyl(u,H-3.2,v,4.974,6.17,ash,'paint',20,4.753);
 for(const y of [H-6.51,H-5.864,H-.623])h.cyl(u,y,v,5.027,.21,steel,'paint',20);
 for(let j=0;j<8;j++){
  const a=j*pi/4,x=u+Math.cos(a)*3.618,z=v+Math.sin(a)*3.618;
  h.box(x,11.57,z,.543,23.3,.543,fawn);
  for(let k=0;k<4;k++)h.rod([x,k*5.671,z],[u+Math.cos(a+pi/4)*3.618,k*5.671+5.671,v+Math.sin(a+pi/4)*3.618],.11,steel,'paint',6);
 }
}


function crane(h,q){
 const g=local(h,q.u,q.v);
 for(const s of sides){
  g.box(0,17.6,s*9,50,1.251,1.492,steel);
  g.box(0,24.6,s*9,50,.721,.841,steel);
  for(let i=-4;i<=4;i++){
   g.rod([i*5.38,18,9*s],[i*5.38,24.58,9*s],.136,steel,'paint',5);
   if(i<4)g.rod([i*5.38,i%2?18:24.58,9*s],[(i+1)*5.38,i%2?24.58:18,9*s],.18,iron,'paint',5);
  }
  for(const a of sides){
   g.rod([a*12,0,11*s],[a*7,18,9*s],.723,steel,'paint',6);
   g.rod([a*12,0,11*s],[a*4,18,9*s],.223,steel,'paint',5);
   g.box(a*12,.78,11*s,4.283,1.63,2.831,iron);
   g.rod([a*12,0,11*s],[a*7,18,-9*s],.179,iron,'paint',6);
   g.rod([a*3,17,s*4],[a*3,8,s*1.2],.054,iron,'paint',6);
  }
 }
 g.box(0,25.356,0,51.33,.216,20.35,tar);
 g.box(0,21.576,0,14,6.76,12.17,fawn);
 g.box(0,19.36,8.28,5.11,3.32,4.343,steel);
 g.glass(0,19.811,10.515,4.528,1.636,'factory',false);
 g.cyl(0,7.2,0,4.16,2.935,iron,'paint',8,2.51);
 g.box(0,.073,0,45,.268,31,0x706155);
}
function cargo(h,s,night){
 const b=h.box;
 if(s===east){
  for(const x of [35,57,97,119]){
   b(x,.075,341,.17,.206,88,iron);
   for(let i=0;i<72;i++)b(x,.012,301+i*1.154,2.13,.112,.173,0x554536);
  }
  // Steel lattice bridge ascending from the coal yard towards the boilers.
  const y=x=>6+(x-84)*.32;
  for(const z of [302,307]){
   for(const dh of [0,3.27])h.rod([84,y(84)+dh,z],[173,y(173)+dh,z],.19,steel);
   for(let i=0;i<22;i++){
    const x=84+i*4;
    h.rod([x,y(x)+i%2*3.27,z],[x+4,y(x+4)+(i+1)%2*3.27,z],.147,steel,'paint',5);
    if(i%4===0)b(x,y(x)/2,z,.622,y(x),.636,iron);
   }
  }
  h.quad([84,6,302],[84,6,307],[173,y(173),307],[173,y(173),302],tar);
  b(164,17.4,304.5,6.751,35.09,7.48,fawn);
  for(const u of [381,455])b(u,.5,355+(u<405?3:0),3.5,1.24,1.12,0x725241);
 }
 const points=s===west?[[-136,380],[-106,380],[-77,380],[126,382],[268,363]]:[[401,358],[421,362],[454,363],[313,365]];
 for(const [x,z] of points){
  for(let i=-3;i<4;i++)for(let k=0;k<2;k++)for(let j=0;j<(i<1?3:2);j++){
   const X=x+i*1.525,Z=z+k*1.01,Y=.402+j*.823;
   b(X,Y,Z,1.497,.795,.994,j%2===0?0xb3966c:0xc5ad86);
   for(const t of sides)b(X+.419*t,Y,Z,.043,.812,1.012,0x554938);
  }
 }
}
function wall(h,q,night){
 const {u,v,w}=q,n=Math.ceil(w/4.295);
 h.box(u,.432,v,w,.982,.494,mason,'brick');
 h.box(u,.991,v,w,.168,.633,fawn);
 h.box(u,2.102,v,w,.144,.176,steel);
 for(let j=0;j<=n;j++){
  const x=u+w*(j/n-.5);
  h.box(x,1.149,v,.706,2.427,.694,brick,'brick');
  h.box(x,2.334,v,.898,.146,.896,ash);
  if(j===0||j===n){
   h.cyl(x,2.557,v,.181,.34,iron);
   h.ball(x,2.987,v,.292,.312,.292,night?0xffdc9e:cream,night?'glow':'paint');
  }
  if(j<n)for(let k=1;k<13;k++)h.box(x+k*w/(13*n),1.671,v,.043,1.187,.042,steel);
 }
}
function yard(h,s){
 const b=h.box,shore=shoreline(s);
 // Only fill dry land on the appropriate side of each kerb.
 for(let i=1;i<shore.length;i++){
  const [u,v]=shore[i-1],[x,z]=shore[i];
  // Clip the apron against both the kerb and the long diagonal of
  // Ward / Tongting Road, including the road ends near the landing.
  const front=s===west?(u<0?21-.019*u:11.5):9;
  const offset=s===west?-16:355,div=s===west?-.09:-.032;
  const a=Math.min(u-offset-front*div,u-offset-v*div),end=Math.max(x-offset-front*div,x-offset-z*div);
  if(a>11||end< -7)h.quad([u,-.089,front],[u,-.089,v],[x,-.089,z],[x,-.089,front],0x786f63,'paving');
  b((u+x)/2,-.698,(v+z)/2,Math.hypot(x-u,z-v)+.05,1.449,1.211,0x74695c,'paint',Math.atan2(v-z,x-u));
  if(i%4===0){
   h.cyl(u,.37,v,.312,.731,iron,'paint',8);
   h.cyl(u,.71,v,.417,.095,iron,'paint',8);
  }
 }
 for(const [width,...p] of s.walks)for(let j=2;j<p.length;j+=2){
  const [x,z,X,Z]=p.slice(j-2,j+2);
  b((x+X)/2,-.061-j*.00041,(z+Z)/2,Math.hypot(x-X,z-Z)+.187,.032,width,0x988f7f,'paving',Math.atan2(z-Z,X-x));
 }
}
export function estate(h,s,night){
 yard(h,s);
 for(const q of s.rows){
  switch(q.key){
   case 'sand':case 'rapid':case 'settler':case 'covered':basin(h,q);break;
   case 'wall':wall(h,q,night);break;
   case 'flue':case 'tower':towers(h,q);break;
   case 'redhall':case 'engine':pumpHall(h,q,night);break;
   case 'crane':crane(h,q);break;
   case 'coal':
    h.box(q.u,.049,q.v,q.w,.231,q.d,0x322c2a,'paving');
    for(let i=0;i<4;i++)for(let j=0;j<8;j++)
     h.ball(q.u-38+i*25,.201,q.v-79+j*22,14.5,3.78+2.084*Math.sin(i*5+j),14.72,(i+j)%3===1?0x353231:0x302f31,'paving',10);
    break;
   default:industrial(h,q,night);
  }
 }
 cargo(h,s,night);
}


function smoke(parent,night){
 // One draw for the four working chimneys. Soot thins and is carried
 // downwind rather than drawing an opaque column to the camera.
 const g=new T.SphereGeometry(1,7,5);
 const mat=new T.MeshBasicMaterial({transparent:true,opacity:night?.065:.091,depthWrite:false,color:night?0x69717c:0x494541});
 const puffs=new T.InstancedMesh(g,mat,64),o=new T.Object3D();
 puffs.frustumCulled=false;puffs.name='江边电站烟气';parent.add(puffs);
 const stacks=[[42-1.5*15.5,21,70],[42+1.5*15.5,8,70],[-34-.5*18.5,4,57],[-34+1.5*18.5,4,57]];
 return t=>{
  let i=0;
  for(const [x,z,y]of stacks)for(let j=0;j<16;j++){
   const f=(t*.069+j/16+.031*x+3)%1;
   const r=(2.67+f*6.24)*Math.min(1,f*24,(1-f)*5);
   o.position.set(station.u-x+f*f*33+Math.sin(t*.36+j*2)*f*3,y-1.2+f*43,
    station.v-z+f*f*16+f*2.33*Math.cos(t*.26+j));
   o.scale.set(r*1.27,r,r);o.updateMatrix();puffs.setMatrixAt(i++,o.matrix);
  }
  puffs.instanceMatrix.needsUpdate=true;
 };
}
export function handcart(){
 const h=new T.Group(),box=new T.BoxGeometry(),wood=new T.MeshLambertMaterial({color:0x604b37});
 const part=(x,y,z,w,l,d,m=wood)=>{
  const o=new T.Mesh(box,m);o.position.set(x,y,z);o.scale.set(w,l,d);h.add(o);
 };
 part(0,.51,1.38,1.02,.119,1.47);
 for(const s of sides){
  part(s*.277,.67,1.12,.051,.069,1.852);
  part(s*.488,.752,1.38,.069,.354,1.461);
 }
 part(0,.91,1.391,.889,.69,1.219,new T.MeshLambertMaterial({color:0xb8a079}));
 const wheels=[];
 for(const s of sides){
  const wheel=new T.Group();
  const tire=new T.Mesh(new T.TorusGeometry(.449,.036,5,20),new T.MeshLambertMaterial({color:iron}));
  tire.rotation.y=pi/2;wheel.add(tire);
  for(let k=0;k<5;k++){
   const o=new T.Mesh(box,wood);o.scale.set(.036,.889,.043);o.rotation.x=k*pi/5;wheel.add(o);
  }
  wheel.position.set(s*.577,.451,1.4);h.add(wheel);wheels.push(wheel);
 }
 return {h,wheels};
}
export function workday(parent,s,night){
 const cloud=s===east?smoke(parent,night):null;
 const root=new T.Group();parent.add(root);
 const flows=s===west?[
  [126,9,126,82],[190,82,368,82],[368,91,368,276],[43,174,307,174],
  [-179,74,-35,74],[-161,328,-67,328],[-2,103,-2,347],[160,316,160,378]
 ]:[
  [222,8,222,76],[248,81,248,267],[148,109,148,280],[151,277,151,383],
  [334,73,334,290],[450,11,450,65],[358,166,577,166],[458,174,458,278],[378,281,536,281]
 ];
 const actors=[];
 for(const [i,[x,z,X,Z]]of flows.entries()){
  const count=night?1:3,len=Math.hypot(X-x,Z-z);
  for(let j=0;j<count;j++){
   const cart=!night&&i%3===0&&!j?handcart():null;
   const man=resident(cart?13:[1,4,5,9,13,14][(i*3+j+2)%6]),yaw=Math.atan2(X-x,Z-z);
   root.add(man);if(cart)root.add(cart.h);
   actors.push({x,z,u:(X-x)/len,v:(Z-z)/len,speed:cart?.994:1.1+.069*(i%4),lane:j===1?-.72:.67,
    start:(i*.377+(j+.5)/count)*2,man,cart,len,yaw});
  }
 }
 return (x,z,t,traffic)=>{
  cloud?.(t);
  root.visible=traffic&&(x-167)**2+(z-160)**2<500**2;
  if(!root.visible)return;
  for(const a of actors){
   const {man,cart,u,v,speed,len}=a,d=(a.start*len+t*speed)%(len*2);
   const k=d<len?d:2*len-d,turn=1-T.MathUtils.smoothstep(Math.min(k,len-k),0,2);
   const X=a.x+u*k+a.lane*v,Z=a.z+v*k-a.lane*u;
   const r=(x-X)**2+(z-Z)**2;
   man.visible=r<95**2&&r>1.29;
   if(cart)cart.h.visible=man.visible;
   if(!man.visible)continue;
   man.position.set(X,-.02,Z);
   man.rotation.y=a.yaw+(d<len?turn*.5:1-turn*.5)*pi;
   gait(man,t*speed*4.43,speed*(1-turn));
   if(cart){
    for(const arm of man.children)if(arm.name==='arm'){
     arm.rotation.x=-.296;arm.children[0].rotation.x=-.22;
    }
    cart.h.position.copy(man.position);cart.h.rotation.y=man.rotation.y;
    for(const o of cart.wheels)o.rotation.x=t*speed/.45;
   }
  }
 };
}
