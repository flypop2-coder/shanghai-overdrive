import * as T from 'three';
import {resident,gait} from './citizens.js';
import {illustration} from './hall.js';
import {beat} from './greatworld.js';

const {sin,cos,PI}=Math;
const sitting=new Set(['piano','drums','audience','erhu','yangqin']);
function chair(o){
 const {hip,skirt,shinLength}=o.userData;
 // Bend the lower part of a single-piece skirt across the lap, then
 // bend it downwards over the knees. The seated pose is static.
 if(skirt){
  const body=o.getObjectByName('body'),g=body.geometry,p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   const y=p.getY(i),z=p.getZ(i);
   if(y>=-.025)continue;
   const k=T.MathUtils.smoothstep(-y,.025,.24);
   p.setXYZ(i,p.getX(i),y*(1-k)+(z*.66-.026-Math.max(0,-y-.47))*k,
    z*(1-k)+(Math.min(-y,.428)+z*.61)*k);
  }
  g.computeVertexNormals();
 }
 for(const limb of o.children){
  limb.position.y+=.5-hip;
  if(limb.name==='leg'){
   limb.rotation.x=-1.52;limb.children[0].rotation.x=1.55;
   limb.children[0].children[0].rotation.x=-.03;
   limb.children[0].scale.y=.419/shinLength;
  }
 }
}

// Place the playing hands on the fixed instruments. The elbow is the
// intersection of the upper-arm and forearm spheres in the player's frame.
const reach=new T.Vector3(),joint=new T.Vector3(),pole=new T.Vector3(),down=new T.Vector3(0,-1,0);
const inverse=new T.Quaternion(),unit=new T.Vector3();
export function fingerboard(o,arm,x,y,z){
 const fore=arm.children[0],side=Math.sign(arm.position.x);
 reach.set(x,y,z).sub(o.position).applyQuaternion(inverse.copy(o.quaternion).invert())
  .divide(o.scale).sub(arm.position);
 const a=fore.position.length(),b=o.userData.armLength*.85+.085;
 const d=T.MathUtils.clamp(reach.length(),.08,a+b-.004);
 reach.normalize();
 const projection=(a*a-b*b+d*d)/(2*d);
 pole.set(.85*side,-1,-.2);
 pole.addScaledVector(reach,-reach.dot(pole)).normalize();
 joint.copy(reach).multiplyScalar(projection).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-projection*projection)));
 arm.quaternion.setFromUnitVectors(pole.copy(fore.position).normalize(),unit.copy(joint).normalize());
 reach.multiplyScalar(d).sub(joint).normalize().applyQuaternion(inverse.copy(arm.quaternion).invert());
 fore.quaternion.setFromUnitVectors(down,reach);
}
function playHands(o,role,t){
 const sway=sin(2*t+.15)*.026;
 o.getObjectByName('body').rotation.z=sway;
 for(const limb of o.children)if(limb.name==='arm'){
  const d=Math.sign(limb.position.x),elbow=limb.children[0];
  let a=-.1,b=-.45;
  switch(role){
   case 'juggler':{
    const cycle=((t/beat+(d>0?0:3))%6)%2;
    const carry=cycle>1.5?(cycle-1.5)*2:1-cycle/1.5;
    const y=1.096+(cycle>1.5?-.102:.099)*sin(Math.PI*carry);
    fingerboard(o,limb,d*(.42-.202*carry),o.position.y+y-.08,o.position.z+.384);continue;
   }
   case 'sax':
    fingerboard(o,limb,o.position.x+.036+d*.037,o.position.y+1.183+d*.096+.007*sin(t*11),o.position.z+.24-d*.036);continue;
   case 'drums':a=-.5;b=-.98+d*.48*sin(13*t);break;
   case 'erhu':{
    const x=o.position.x,y=o.position.y,z=o.position.z;
    if(d>0)fingerboard(o,limb,x+.183,y+1.063+.063*sin(7.2*t),z+.341);
    else fingerboard(o,limb,x-.226+.145*sin(4.8*t),y+.666,z+.363);
    continue;
   }
   case 'yangqin':
    fingerboard(o,limb,o.position.x+d*.246,o.position.y+.983+.079*Math.max(0,sin(14.4*t)*d),o.position.z+.367);continue;
   case 'piano':
    // Both hotel keyboards face west. Target keys relative to the
    // seat so a second stage does not reach towards the other hotel.
    fingerboard(o,limb,o.position.x-.448,o.position.y+.798+.012*sin(13*t+d),o.position.z+d*.23+.115*sin(t*3+d));continue;
   case 'music':
    fingerboard(o,limb,3.342+.018*sin(6*t),d>0?1.644+.019*sin(9*t):2.054+.097*cos(t*1.8),-9.692);continue;
   case 'clerk':a=-.37+.2*sin(t+d);b=-.82+.41*sin(t*1.52-d);break;
   case 'audience':a=-.19;b=-1.13;break;
   default:b+=.12*sin(t+d);
  }
  limb.rotation.x=a;elbow.rotation.x=b;
 }
}
function dancing(rig,t,x,z,index,lead){
 const angle=t*.79+index*1.86+(lead?0:PI),beat=sin(3.8*t);
 const o=rig.children[0]?.name==='body'?rig:rig.children.find(child=>child.userData.hip)||rig;
 rig.position.set(x-sin(angle)*.365,.017+.016*beat*beat,z-cos(angle)*.365);
 rig.rotation.y=angle;
 gait(o,t*3.8+(lead?0:PI),.58);
 for(const arm of o.children)if(arm.name==='arm'){
  const d=Math.sign(arm.position.x),extended=d===(lead?1:-1);
  arm.rotation.set(extended?-1.1:-1.28,0,d*(extended?.93:.37));
  arm.children[0].rotation.set(extended?-.91:-.64,0,extended?-d*.53:-d*.92);
 }
}

export function ensemble(h,driver,hotel,guests){
 const people=new T.Group();h.root.add(people);
 const shade=illustration(64,64,c=>{
  const gradient=c.createRadialGradient(32,32,1,32,32,32);
  gradient.addColorStop(0,'#170d04ae');gradient.addColorStop(1,'#1d0d0400');
  c.fillStyle=gradient;c.fillRect(0,0,64,64);
 });
 const mat=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false});
 const plane=new T.PlaneGeometry(1.17,.8);
 function add(id){
  const o=resident(id,null,true),shadow=new T.Mesh(plane,mat);
  shadow.rotation.x=-PI*.5;shadow.position.y=.022;
  people.add(o);o.add(shadow);return o;
 }
 const cast=h.actors.map(({id,x,z,heading,role,floor})=>{
  const o=add(id);
  gait(o,0,0);o.position.set(x,floor+.014,z);o.rotation.y=heading;
  if(sitting.has(role))chair(o);
  if(role==='sax'){
   const gold=0xd7a54d;
   const bottom=[x+.04,floor+.911,z+.31];
   h.rod([x,floor+o.userData.hip+o.userData.headAnchor[1]-.065,z+.116],bottom,.011,gold,'metal',9,.05);
   h.rod(bottom,[x+.11,floor+1.17,z+.48],.043,gold,'metal',12,.104);
   h.ball(...bottom,.062,.047,.056,gold,'metal');
   for(let k=0;k<8;k++)h.ball(x+.07,floor+1.01+k*.04,z+.33-k*.012,.016,.016,.016,0xf7d17e);
  }
  return {o,role};
 });
 const pairs=hotel?[[0,2],[10,6],[7,12],[15,9]].map(pair=>pair.map(add)):[];
 const partner=hotel?add(driver.root.userData.appearance.gender==='female'?10:6):null;
 // Even when passers-by are hidden, keep the player visible during the dance.
 function update(t,dance,enabled,show=false,playing=false){
  people.visible=enabled||show;
  if(people.visible)for(const [i,{o,role}] of cast.entries()){
   o.visible=enabled||role==='juggler';
   if(o.visible)playHands(o,role,role==='erhu'||role==='yangqin'?(playing?t:0):role==='juggler'?t:t+i*.63);
  }
  if(!hotel)return;
  if(enabled)for(const [i,[a,b]]of pairs.entries()){
   const x=(i%2?3.32:-3.32)+.76*sin(.61*t+i),z=(i<2?2.83:-3.26)+cos(.69*t+i);
   dancing(a,t,x,z,i,true);dancing(b,t,x,z,i,false);
  }
  partner.visible=dance;
  if(dance){
   const x=.68*sin(.69*t),z=.74*cos(.69*t);
   dancing(driver.root,t,x,z,0,true);dancing(partner,t,x,z,0,false);
  }
 }
 update(0,false,guests);
 return update;
}
