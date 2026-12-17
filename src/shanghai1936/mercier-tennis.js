import * as T from 'three';
import {resident,gait} from './citizens.js';
import {hall} from './hall.js';
import {courts} from './mercier-plan.js';

// A wooden oval, strung through the rim. Keep its centre in wrist space:
// each time the ball crosses a baseline it has to meet that player's strings.
const cx=.491,rx=.164,ry=.124;
function racket(){
 const h=hall(),wood=0x87512f,cord=0xf6ead0;
 const p=a=>[cx+rx*Math.cos(a),ry*Math.sin(a),0];
 for(let j=0;j<20;j++)h.rod(p(j*Math.PI/10),p((j+1)*Math.PI/10),.013,wood,'paint',5);
 for(let i=-6;i<=6;i++){
  const a=i/7,b=Math.sqrt(1-a*a);
  h.rod([cx+a*rx,-b*ry,0],[cx+a*rx,b*ry,0],.0023,cord,'paint',5);
  h.rod([cx-b*rx,a*ry,0],[cx+b*rx,a*ry,0],.0023,cord,'paint',5);
 }
 for(const side of [-1,1])h.rod([.128,0,0],p(Math.PI+.67*side),.013,wood,'paint',5);
 h.rod([-.073,0,0],[.146,0,0],.018,0x512f24,'paint',5);
 h.finish();
 return h.root;
}
function player(id,side){
 const person=resident(id,null,true,true);
 const arm=person.children.find(o=>o.name==='arm'&&o.position.x>0),fore=arm.children[0];
 const bat=racket();
 fore.add(bat);bat.position.set(-.013,-person.userData.armLength*.833-.075,.024);
 bat.rotation.x=1.26;
 person.rotation.y=side*Math.PI;
 person.position.set(0,-.023,side?11.35:-11.35);
 function pose(delta,v,time){
  gait(person,time*6.3,v);
  const drive=delta*Math.exp(-delta*delta*13)*5.45;
  arm.rotation.set(-.43-.21*drive,-1.057*drive,.22+.36*drive);
  fore.rotation.x=-.83-.154*drive;
 }
 pose(0,0,0);
 const impact=bat.localToWorld(new T.Vector3(cx,0,0));
 return {person,pose,impact};
}
function rally(parent,ids){
 const root=new T.Group(),pair=ids.map(player);
 const ball=new T.Mesh(new T.SphereGeometry(.034,8,6),new T.MeshLambertMaterial({color:0xfff7df}));
 root.add(...pair.map(p=>p.person),ball);parent.add(root);
 const duration=1.442,bounce=1.123,base=.01;
 const xAt=i=>2.34*Math.sin(1.97*i+.6)+.57*Math.cos(.72*i);
 return (x,z,time)=>{
  root.visible=x*x+z*z<115**2;
  if(!root.visible)return;
  const n=time/duration,k=Math.floor(n),f=n-k,s=f*duration;
  const side=k&1,A=pair[side],B=pair[1-side];
  const a=xAt(k),b=xAt(k+1);
  for(const [p,start,end,u] of [[A,a,xAt(k+2),f/2],[B,xAt(k-1),b,(1+f)/2]]){
   const w=u*u*(3-2*u),delta=2*(u-Math.round(u))*duration;
   p.person.position.x=start+(end-start)*w-p.impact.x;
   p.pose(delta,Math.abs(end-start)*3*u*(1-u)/duration,time);
  }
  // Two ballistic arcs with an energy-losing bounce in the receiving court.
  const y=s<bounce?base+(A.impact.y-base)*(1-s/bounce)+4.905*s*(bounce-s):
   base+(B.impact.y-base)*(s-bounce)/(duration-bounce)+4.905*(s-bounce)*(duration-s);
  ball.position.set(a+(b-a)*f,y,A.impact.z+(B.impact.z-A.impact.z)*f);
 };
}
export function match(group){
 const games=[[0,[13,4]],[2,[9,5]]].map(([i,ids])=>{
  const [u,v]=courts[i],court=new T.Group();
  court.position.set(u,0,v);court.name='网球场对练';group.add(court);
  const update=rally(court,ids);
  return (x,z,t)=>update(x-u,z-v,t+i*.437);
 });
 return (x,z,t)=>{for(const play of games)play(x,z,t);};
}
