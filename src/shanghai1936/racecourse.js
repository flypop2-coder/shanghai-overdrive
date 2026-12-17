import * as T from 'three';
import {hall} from './hall.js';
import {resident,gait} from './citizens.js';
import {raceBase,toStreet,toClub,boundary,nearClub} from './race-plan.js';
import {clubShell,clubRooms,seatedCrowd} from './race-club.js';
import {grounds} from './recreation.js';
import {recreationPlayers} from './field-sports.js';
import {herd,racePose,entries} from './gallop.js';

function staff(parent,stable=false){
 const group=new T.Group();parent.add(group);
 const place=(i,x,z,a,y=.057)=>{
  const person=resident(i);
  person.position.set(x,y,z);
  person.rotation.y=a;gait(person,0,0);group.add(person);
 };
 if(stable){
  place(10,-286.6,-18,2.17);place(7,-279.1,-22.8,-2.136);return group;
 }
 for(let i=0;i<9;i++){
  place([7,6,9,10][i%4],12-i*6.7,-14.85,0);
  place([7,2,12,1,4][i%5],12.74-i*6.7,2.87,Math.PI);
  place([0,3,12,1,7,6,9][i%7],11.85-i*7.41,i%2?-11.82:-.35,i%2?3.16:-.17);
 }
 for(const [j,x,z,a] of [[4,49,-2,-1.7],[7,38,-9,.52],[3,38.63,-8.12,-2.36],[8,12,-9,2.71],[9,11.74,-10.07,-.52],[10,-5.3,6.21,.14],[1,-4,6.16,-.24],[2,-23,-9,.74]])
  place(j,x,z,a,x<30&&x> -100?6.46:.06);
 return group;
}
function pad(h){
 for(let i=0;i<boundary.length;i++){
  const [x,z]=boundary[i],[X,Z]=boundary[(i+1)%boundary.length];
  h.quad([-100,.015,180],[x,.015,z],[X,.015,Z],[-100,.015,180],0x7a8548);
 }
 h.box(-127,-.046,-5,378,.158,83,0xa79773);
 h.quad([60,.028,-24],[60,.028,23],[76,.028,23],[71,.028,4],0xb4a589);
}
// Keep the unobstructed view over the inner rail. The camera moves
// continuously with a point between the leaders and the following pair.
export function followRace(camera,t){
 const portrait=camera.aspect<.88;
 const runners=Array.from({length:entries},(_,i)=>racePose(i,t));
 const q=t*.197;
 let u=0,v=0;
 for(const p of runners){u+=p.u/entries;v+=p.v/entries;}
 const {du,dv}=runners[3];
 const off=portrait?7.2:22.1+1.89*Math.sin(q*.73);
 const ahead=portrait?-32:-4.9+5*Math.sin(q);
 const eye=toStreet(u+ahead*du-dv*off,v+ahead*dv+du*off);
 const target=toStreet(u,v);
 camera.position.set(eye.x,(portrait?8.77:3.79)+1.1*Math.sin(q*.67),eye.z);
 camera.lookAt(target.x,1.22,target.z);
 camera.updateMatrixWorld();
 // Fit the entire field even when the leaders are on the near rail.
 let tangent=.279;
 for(const p of runners){
  const pos=toStreet(p.u,p.v);
  const view=new T.Vector3(pos.x,1.18,pos.z).applyMatrix4(camera.matrixWorldInverse);
  tangent=Math.max(tangent,(Math.abs(view.x)+1.98)/(-view.z*camera.aspect*.936),
   (Math.abs(view.y)+1.42)/(-view.z*.748));
 }
 camera.fov=2*Math.atan(tangent)*180/Math.PI;
 camera.updateProjectionMatrix();
}
export function canWatch(p,groundedSuit=false){
 if(!(p.foot||groundedSuit)||!nearClub(p.x,p.z))return false;
 const {u,v}=toClub(p.x,p.z);
 return v>=9&&v<39.88&&u>=-185&&u<=47;
}
export function raceGround(scene,night){
 const root=new T.Group();
 root.name='跑马厅 · 公共体育场';root.position.set(raceBase.x,0,raceBase.z);
 root.rotation.y=raceBase.angle;scene.add(root);
 const materials=new Map([['paint',new T.MeshLambertMaterial({side:T.DoubleSide})],['glow',new T.MeshBasicMaterial({toneMapped:false})]]);
 function build(name,fn,shadows){
  const h=hall(materials);fn(h,night);h.finish();h.root.name=name;
  h.root.traverse(o=>{
   if(!o.isMesh)return;
   if(o.material.isMeshStandardMaterial)o.material.envMapIntensity=.16;
   o.castShadow=shadows&&!o.material.isMeshBasicMaterial;o.receiveShadow=true;
  });
  root.add(h.root);return h.root;
 }
 let shell,rooms,audience,visitors,field,stable,run,players,grooms,hearth;
 return (x,z,y,t,traffic,watching)=>{
  const {u,v}=toClub(x,z);
  const groundRange=Math.hypot(u+129,v-228),clubRange=Math.hypot(u+45,v);
  root.visible=watching||groundRange<Math.min(1450,946+y);
  if(!root.visible)return;
  if(!shell){
   shell=build('北钟楼与双看台',clubShell,true);
   field=build('草地、煤渣道、跳浜与运动场',(h,n)=>{pad(h);grounds(h,n);},false);
  }
  shell.visible=clubRange<740+y||watching;
  field.visible=true;
  const indoor=!watching&&Math.abs(u)<154&&v<102&&v> -115&&y<51;
  if(indoor&&!rooms){
   rooms=build('总会 · 领票处与二层咖啡室',clubRooms,true);
   hearth=firelight(rooms,night);
  }
  if(indoor)hearth(t);
  if(rooms)rooms.visible=indoor;
  if(traffic&&indoor&&!visitors)visitors=staff(root);
  if(visitors)visitors.visible=traffic&&indoor;
  const paddock=traffic&&!watching&&Math.abs(u+275)<80&&Math.abs(v+23)<80&&y<44;
  if(paddock&&!grooms)grooms=staff(root,true);
  if(grooms)grooms.visible=paddock;
  const busy=traffic&&(watching||clubRange<375&&y<101);
  if(busy&&!audience)audience=build('观众席',seatedCrowd,false);
  if(audience)audience.visible=busy;
  if(traffic&&!run){stable=new T.Group();root.add(stable);run=herd(stable);}
  if(stable)stable.visible=traffic;
  if(traffic)run(t,u,v,watching);
  const sport=traffic&&!watching&&u<62&&v>82&&v<454&&y<74;
  if(sport&&!players)players=recreationPlayers(root);
  if(players)players(u,v,t,sport);
 };
}

// One small emissive plane in the hearth and a pool of reflected light.
// No extra per-fragment lights or shadow passes on the surrounding city.
function firelight(parent,night){
 const time={value:0};
 const geom=new T.PlaneGeometry(1,1);
 const make=(w,h,x,y,angle,code)=>{
  const surface=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{t:time},vertexShader:`varying vec2 q;
    void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform float t;varying vec2 q;
    void main(){float a=.86+.092*sin(t*4.61)+.052*sin(t*7.14+1.4);${code}}`});
  const fire=new T.Mesh(geom,surface);
  fire.scale.set(w,h,1);fire.rotation.set(0,Math.PI/2,0);fire.rotateX(angle);
  fire.position.set(x,y,-6);parent.add(fire);
 };
 make(2.72,1.864,-13.236,7.49,0,`
  float y=q.y,x=2.*q.x-1.;
  float u=x+.18*y*sin(8.*y-4.*t+11.*x)+.15*y*cos(12.*y-7.*t-5.*x);
  float wick=.59+.18*sin(19.*u-1.4*t+sin(4.2*t))+.09*sin(41.*u+4.*t)+.064*cos(80.*u-9.*t);
  float heat=a*wick*(1.-u*u)-1.12*y;
  float ember=smoothstep(-.17,.09,heat);
  gl_FragColor=vec4(1.,.18+.75*ember,.05+.42*ember*ember,
   smoothstep(0.,.031,y)*smoothstep(.01,.21,1.-abs(x))*(.38*exp(-4.*y)+.86*smoothstep(-.19,.0,heat)));
 `);
 make(5.92,8.2,-10.445,6.514,-Math.PI/2,`
  vec2 d=(q-vec2(.5,1.))*vec2(2.,1.);
  float falloff=max(0.,1.-dot(d,d));
  gl_FragColor=vec4(1.,.46,.13,a*falloff*falloff*${night?'.46':'.23'});
 `);
 return t=>{time.value=t;};
}
