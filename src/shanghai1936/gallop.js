import * as T from 'three';
import {Part} from './era-vehicles.js';
import {coursePoint,lap,toStreet} from './race-plan.js';
const {sin,cos,sqrt,PI}=Math,tau=2*PI;
const pair=[-1,1],dark=0x281f19,black=0x1a1716,saddle=0x45261a,canvas=0xebdeba;
const coats=[0x6e3822,0x382722,0x915236,0xb3a79a,0x6b392a,0x40261c,0x693019,0x44302a];
const silks=[0xb93727,0x1e574c,0x235590,0xbf872e,0x643777,0xb14c70,0x3d6f76,0xb8ab8b];
export const entries=coats.length;
export const strikes=[0,.152,.362,.506];
export const raceSpeed=13.54;
export const fieldPeriod=lap/raceSpeed;
const fract=t=>t-Math.floor(t);
// Keep a fixed lane through each bend. Continuous spread and changes
// of order are periodic so that there is no extra jump at the finish.
export function racePose(i,t){
 const shift=.92*i,angle=t*.207+i*1.71;
 const meters=215+t*raceSpeed-2.58*i+3.42*sin(angle)+1.46*sin(t*.079+shift);
 const lane=5.81-i*1.664+.081*sin(t*.6+i);
 const p=coursePoint(meters,lane);
 const speed=raceSpeed+.70794*cos(angle)+.11534*cos(t*.079+shift);
 const stride=5.934+.067*(i%4);
 return {...p,meters,speed,lane,phase:fract(meters/stride+i*.217),stride};
}
// Four-beat gallop, hind pair followed by fore pair. During stance
// the hoof retreats relative to the body by the ground distance covered.
// The swing curve has the same horizontal velocity at lift and contact.
export function hoofAt(phase,stride){
 const stance=.207,t=fract(phase),p=(t-stance)/(1-stance);
 if(t<=stance)return {z:stride*(stance*.5-t),h:.064,plant:true};
 const z=stride*(p*p*(3-2*p)-t+stance*.5);
 return {z,h:.064+.469*sin(PI*p)**2,plant:false};
}
function portrait(i,parked){
 const k=coats[i],silk=silks[i],root=new T.Group();
 const body=new Part(),neck=new Part(),tail=new Part();
 // Withers are 1.41 m high. The croup, shoulder, ribs, breast and
 // saddle blanket overlap, so the joints never show daylight.
 body.ball(0,1.076,0,.303,.339,.794,k,13);
 body.ball(0,1.124,.477,.293,.35,.366,k,12);
 body.ball(0,1.092,-.525,.314,.373,.379,k,12);
 for(const s of pair){
  body.ball(.155*s,1.017,-.54,.178,.345,.299,k);
  body.ball(.158*s,1.096,.47,.155,.312,.243,k);
 }
 if(parked){
  for(const s of pair)for(const k of pair){
   const x=s*.153,z=k*.489,p=z+k*.09-.059*s;
   body.rod([x,1.13,z],[x,.606,p],.092,dark,.063);
   body.rod([x,.61,p],[x,.113,z+.039*s],.058,dark,.047);
   body.ball(x,.102,z+.07+.039*s,.072,.074,.119,black);
  }
 }
 if(!parked){
  body.ball(0,1.382,-.085,.354,.103,.391,canvas);
  body.ball(0,1.434,-.083,.297,.095,.326,saddle);
  for(const s of pair){
   body.box(.298*s,1.239,-.159,.031,.316,.393,silk);
   body.box(.318*s,1.239,-.159,.012,.101,.349,canvas);
   body.rod([s*.284,.901,.107],[s*.296,1.368,.113],.034,saddle);
  }
 }
 body.attach(root);
 neck.rod([0,0,0],[0,.481,.479],.268,k,.154,13);
 neck.ball(0,.18,.18,.195,.264,.345,k,10);
 for(let j=0;j<12;j++){
  const y=.242+.032*j,z=-.18+j*.049;
  neck.rod([0,y,z],[.13,y-.054,z-.147],.065,black,.028);
 }
 neck.ball(0,.497,.563,.16,.238,.218,k,12);
 neck.rod([0,.48,.568],[0,.244,.844],.148,k,.101,12);
 neck.ball(0,.247,.851,.124,.111,.119,dark);
 if(i%3===0)neck.rod([0,.637,.72],[0,.313,.93],.028,canvas,.05);
 for(const s of pair){
  neck.rod([s*.092,.626,.529],[s*.12,.822,.603],.054,k,.009);
  neck.ball(s*.141,.531,.648,.037,.036,.033,black);
  neck.ball(s*.114,.284,.902,.021,.021,.032,black);
  neck.rod([s*.15,.608,.496],[s*.117,.287,.815],.013,saddle);
  neck.ball(s*.129,.305,.824,.029,.03,.026,0xc39742);
 }
 neck.rod([-.135,.32,.823],[.135,.32,.823],.019,saddle);
 const head=neck.attach(root);head.position.set(0,1.247,.446);
 for(let j=-3;j<=3;j++){
  const r=j*.016;
  tail.rod([0,0,0],[r,-.18,-.297],.041,black,.06);
  tail.rod([r,-.18,-.297],[1.31*r,-.51+j*.021,-.83],.063,black,.009);
 }
 const brush=tail.attach(root);brush.position.set(0,1.318,-.774);
 if(parked){brush.rotation.x=-.73;head.rotation.x=-.099;return {root,head,brush};}
 const rider=new Part();
 rider.rod([0,.011,-.121],[0,.353,.329],.167,silk,.17,12);
 rider.ball(0,.35,.315,.186,.147,.166,silk);
 rider.ball(0,.545,.423,.123,.157,.13,0xb87f5b,10);
 rider.ball(0,.653,.406,.142,.108,.149,silk);
 rider.ball(0,.616,.482,.15,.02,.186,black);
 rider.rod([-.127,.568,.512],[.127,.568,.512],.031,black);
 for(const s of pair){
  rider.rod([s*.136,.324,.292],[s*.205,.124,.228],.065,silk);
  rider.rod([s*.205,.124,.228],[s*.132,.156,.556],.051,canvas);
  rider.rod([s*.205,.124,.228],[s*.193,.14,.301],.056,silk);
  rider.ball(s*.132,.156,.547,.051,.045,.047,dark);
  rider.rod([s*.132,.156,.54],[s*.136,.038,1.23],.007,saddle);
  rider.rod([s*.094,.011,-.111],[s*.29,-.201,.2],.101,0xe5decb,.078);
  rider.rod([s*.29,-.201,.2],[s*.343,-.389,-.049],.064,black,.041);
  rider.ball(s*.34,-.419,.011,.07,.042,.122,black);
 }
 const silkBody=rider.attach(root);silkBody.position.set(0,1.53,0);
 const limb=new T.InstancedMesh(new T.SphereGeometry(1,7,6),new T.MeshLambertMaterial(),28);
 limb.castShadow=true;limb.frustumCulled=false;limb.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(limb);
 const t=new T.Object3D(),axis=new T.Vector3(0,1,0),direction=new T.Vector3(),tint=new T.Color();
 let piece=0,fresh=true;
 function segment(x,y,z,Y,Z,r,c){
  t.position.set(x,(y+Y)*.5,(z+Z)*.5);direction.set(0,Y-y,Z-z);
  t.scale.set(r,direction.length()*.5+r*.46,r);
  t.quaternion.setFromUnitVectors(axis,direction.normalize());t.updateMatrix();
  limb.setMatrixAt(piece,t.matrix);if(fresh)limb.setColorAt(piece,tint.setHex(c));piece++;
 }
 function move(phase,stride){
  const beat=phase*tau;
  const rise=.055*cos(beat+.42);
  head.rotation.x=.042+.103*sin(beat-.42);
  brush.rotation.x=.074+.17*sin(beat);brush.rotation.y=.09*sin(beat*.94+i);
  silkBody.position.y=1.565-.038*cos(beat);silkBody.rotation.x=.114*cos(beat+.71);
  root.position.y=.04+rise;
  piece=0;
  for(let j=0;j<4;j++){
   const front=j>1,sign=front?1:-1,x=j%2?.16:-.16;
   const {h,z}=hoofAt(phase-strikes[j],stride);
   const foot=h-rise,distal=sign*.526+z;
   const hipZ=sign*.482+z*.159,hipY=1.084+.058*sign*sin(beat);
   const fz=distal-.042,fy=foot+.125;
   const dx=fz-hipZ,dy=fy-hipY;
   const span=Math.hypot(dx,dy),bend=sqrt(Math.max(.009,.61**2-span**2*.25))*sign;
   const jointZ=(fz+hipZ)*.5-dy/span*bend,jointY=(fy+hipY)*.5+dx/span*bend;
   segment(x,hipY,hipZ,jointY,jointZ,front?.089:.111,k);
   segment(x,jointY+.05,jointZ,jointY-.052,jointZ,.071,dark);
   segment(x,jointY,jointZ,fy,fz,.048,dark);
   segment(x,fy+.05,fz,fy-.021,fz,.067,dark);
   segment(x,fy,fz,foot,distal,.05,(i+j)%4===0?canvas:dark);
   segment(x,foot-.012,distal-.05,foot-.012,distal+.063,.057,0x24201d);
   segment(x,hipY+.144,sign*.51,hipY-.182,hipZ,.115,k);
  }
  fresh=false;limb.instanceMatrix.needsUpdate=true;
 }
 return {root,move};
}
export function herd(parent){
 const runners=coats.map((_,i)=>{
  const model=portrait(i,false);parent.add(model.root);
  return model;
 });
 const parked=[-298.27,-287.95,-282.79,-272.47,-251.84,-226.05,-131.16,-94.84,-284].map((u,i)=>{
  const m=portrait(i%coats.length,true);
  m.root.position.set(u,.045,i===8?-19.82:u<-200?-25.267:-29.306);
  if(i===8)m.root.rotation.y=1.118;
  parent.add(m.root);return m;
 });
 return (time,u,v,watching)=>{
  if(u< -147&&v<57)for(const [j,m]of parked.entries()){
   m.head.rotation.x=-.12+.189*Math.sin(time*1.29+j*9);
   m.head.rotation.y=.22*Math.cos(time*.72+j);
   m.brush.rotation.y=.58*Math.cos(time*1.94+j);
  }
  for(const [i,runner] of runners.entries()){
   const {root}=runner,p=racePose(i,time);
   root.visible=watching||(u-p.u)**2+(v-p.v)**2<405**2;
   if(!root.visible)continue;
   root.position.x=p.u;root.position.z=p.v;root.rotation.y=Math.atan2(p.du,p.dv);
   runner.move(p.phase,p.stride);
  }
 };
}

// A hoof touches down once per limb per stride. Ignore missed beats on
// resuming a tab or changing streets, rather than firing a backlog.
export function hoofTrack(){
 let last;
 const from=new T.Vector3(),right=new T.Vector3();
 return (camera,t,audio)=>{
  if(!audio.enabled){last=undefined;return;}
  const duration=t-last;last=t;
  if(!(duration>0&&duration<=.11))return;
  right.set(1,0,0).applyQuaternion(camera.quaternion);
  for(let i=0;i<entries;i++){
   const p=racePose(i,t),before=racePose(i,t-duration);
   const {x,z}=toStreet(p.u,p.v);
   from.set(x,.28,z).sub(camera.position);
   const r=from.length();
   if(r>85)continue;
   for(let j=0;j<4;j++){
    const phase=strikes[j],a=before.meters/p.stride+i*.217,b=p.meters/p.stride+i*.217;
    if(Math.floor(a-phase)===Math.floor(b-phase))continue;
    const delay=Math.max(0,r/343-(b-phase-Math.floor(b-phase))*duration/(b-a));
    const level=.038*(1-r/85)**2/(1+.043*r);
    audio.hoof((j+i)%4,level,from.dot(right)/Math.max(1,r),delay);
   }
  }
 };
}
export function hoofBuffer(data,rate,k){
 let seed=48693+k,filtered=0;
 for(let i=0;i<data.length;i++){
  const t=i/rate,attack=Math.min(1,t/.006),fade=Math.min(1,(data.length-1-i)/(.021*rate));
  const next=((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1);
  filtered+=(next-filtered)*(1-Math.exp(-tau*1030/rate));
  const strike=Math.sin(tau*t*(106+7*k+39*Math.exp(-66*t)))+
   .39*Math.sin(tau*t*(262+k*23))+.46*filtered;
  data[i]=strike*.491*attack*attack*fade*fade*Math.exp(-32*t);
 }
}
