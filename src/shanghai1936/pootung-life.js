import * as T from 'three';
import {resident,gait} from './citizens.js';
import {handcart} from './yangtszepoo-street.js';
import {local} from './pootung-plan.js';

// Two lanes around the derrick base, joined by half circles. The two
// ends sit back from the bollards and the first row of storehouses.
const radius=.776,arc=Math.PI*radius;
export function circuit(q){
 const low=-q.d*.5-6.46,high=q.d*.5-5.47,length=high-low,half=length+arc;
 return {length:2*half,at(metres){
  const s=T.MathUtils.euclideanModulo(metres,half*2);
  const outward=s<half,d=outward?s:s-half,sign=outward?1:-1;
  const turn=Math.max(0,d-length)/radius;
  const x=sign*radius*Math.cos(turn);
  const z=d<length?(outward?low+d:high-d):(outward?high:low)+sign*radius*Math.sin(turn);
  const y=q.h*T.MathUtils.smoothstep(z+q.d*.5,-.53,.33);
  return {...local(q,x,z),y,heading:q.angle-(outward?0:Math.PI)-turn};
 }};
}

// Allocate only the workers at the nearest wharves. Pool their meshes
// when the player takes the ferry or flies between industrial districts.
export function cargoTraffic(scene,port,night){
 const stops=port.lots.filter(q=>q.type==='landing'&&(!night||q.unit%3===0))
  .map(q=>({q,path:circuit(q)}));
 const root=new T.Group(),pool=[];
 root.name='浦东栈桥 · 搬运班';scene.add(root);
 function create(i){
  const group=new T.Group(),cart=i===2?handcart():null;
  const man=resident([1,5,13][i]);group.add(man);
  if(cart)group.add(cart.h);
  root.add(group);
  return {group,man,cart};
 }
 return (x,z,time,traffic)=>{
  root.visible=traffic&&x> -725&&x<1410&&z> -2620&&z< -540;
  if(!root.visible)return;
  let n=0;
  for(const {q,path} of stops){
   if((q.x-x)**2+(q.z-z)**2>127**2)continue;
   const workers=pool[n]??(pool[n]=[]);n++;
   const size=night?1:q.unit%3===0?3:2;
   for(let i=0;i<Math.max(size,workers.length);i++){
    const {group,man,cart}=workers[i]??(workers[i]=create(i));
    if(i>=size){group.visible=false;continue;}
    const speed=.952+.042*(q.unit%5),dist=time*speed+(q.unit*.183+i/size)*path.length;
    const a=path.at(dist);
    const range=(a.x-x)**2+(a.z-z)**2;
    group.visible=range<107**2&&range>(cart?4:1.01);
    if(!group.visible)continue;
    group.position.set(a.x,a.y,a.z);group.rotation.y=a.heading;
    gait(man,dist*4.43/man.scale.y,speed);
    if(!cart)continue;
    for(const arm of man.children)if(arm.name==='arm'){
     arm.rotation.x=-.296;arm.children[0].rotation.x=-.22;
    }
    for(const wheel of cart.wheels)wheel.rotation.x=dist/.45;
   }
  }
  for(;n<pool.length;n++)for(const {group} of pool[n])group.visible=false;
 };
}
