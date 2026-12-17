import * as T from 'three';
import {Part,eraVehicle,poseVehicle} from './era-vehicles.js';
import {pose,project,lane,random,wrap,clamp,headingOf} from './network.js';
import {followContactPath} from '../vehicle-contact.js';
import {disposeObjects} from './scenery.js';

import {circuit,marketLevel,structures} from './market-plan.js';
import {riverDistrict} from './river-towns.js';
import {riverPace} from './ferry-plan.js';
import {localVisitors} from './jessfield-walk.js';
import {strolls,stand} from './garden-plan.js';
import {arcadeWalker,circuitLength} from './ferguson-plan.js';
import {resident,gait} from './citizens.js';
export {resident,gait};
const cream=0xe0d9bc;
// Representative operating masses in kg. The tram is constrained to its rails.
const masses={tram:14600,bus:7450,sedan:1720,rickshaw:176,cycle:88};
function market(id){
 const b=new Part(),root=new T.Group(),wood=0x71432a;
 b.box(0,.787,0,1.84,.079,.876,wood);
 for(const x of [-.8,.8])for(const z of [-.35,.35])b.box(x,1.02,z,.061,2.06,.06,wood);
 for(let i=0;i<12;i++){
  const shade=i%2?cream:id%2?0x8b402c:0x315854;
  const x=-1.08+i*.18;
  b.quad([x,2.34,-.683],[x+.18,2.34,-.683],[x+.18,2.07,.77],[x,2.07,.77],shade);
  b.box(x+.09,1.988,.76,.179,.17,.039,shade);
 }
 for(const x of [-.58,0,.58]){
  b.box(x,.906,0,.534,.169,.786,0x99623a);
  for(let j=0;j<12;j++)b.ball(x-.15+(j%3)*.15,1,.26-Math.floor(j/3)*.174,.071,.071,.074,x===0?0xe29a36:x<0?0x8e3e21:0x849345,5);
 }
 b.attach(root);return root;
}
// The 1933 outer circle revisits Shangwen Gate and Old West Gate on the
// same rails. Remember which branch led onto the common section so both
// colours of route 2 take the opposite branch on the way out.
// https://zh.wikisource.org/wiki/申報/1933/09/20
export function extension(e,sign,kind,service,car){
 const node=sign>0?e.b:e.a;
 if(e.circle){
  // Keep pedestrians on the outer pavement. Motor traffic turns
  // clockwise at the clock, taking the far exit on through trips.
  const out=node.arms.find(a=>!a.e.circle);
  if(out&&(!car||!car.clockStreet||car.clockStreet===out.e.name)){
   if(car)car.clockStreet=null;
   return out;
  }
  return node.arms.find(a=>a.e.circle&&a.sign===(kind==='person'?sign:1));
 }
 if(node.arms.some(a=>a.e.circle)){
  if(car)car.clockStreet=e.name;
  return node.arms.find(a=>a.e.circle&&a.sign===1);
 }
 if(kind==='tram'&&(service==='华商2'||service==='华商4')){
  if(node.x===-1540&&node.z===542){
   if(e.name==='中华路'){
    const next=car?.backwardLoop?'和平路':'方浜桥路';
    return node.arms.find(o=>o.e.name===next);
   }
   if(car)car.backwardLoop=e.name==='方浜桥路';
   return node.arms.find(o=>o.e.name==='中华路'&&o.e.lines.includes(service));
  }
  if(service==='华商2'&&node.x===-1012&&node.z===1054){
   const west=node.arms.find(o=>o.e.name==='中华路'&&o.e.X<node.x);
   if(e!==west.e){
    if(car)car.backwardLoop=e.name==='大兴街';
    return west;
   }
   const next=car?.backwardLoop?'中华路':'大兴街';
   return node.arms.find(o=>o.e!==e&&o.e.name===next);
  }
 }
 let best=null,rank=-2;
 for(const o of node.arms){
  if(o.e===e||o.e.canal?.lightOnly&&(kind==='sedan'||kind==='bus')||kind==='tram'&&!o.e.lines.includes(service)||kind==='bus'&&o.e.w<10)continue;
  const straight=sign*o.sign*(e.u*o.e.u+e.v*o.e.v);
  const priority=straight+(e.name===o.e.name?.25:0);
  if(priority>rank){rank=priority;best=o;}
 }
 return best;
}
function offset(e,kind,id){
 if(e.circle)return kind==='person'?6.741:kind==='cycle'||kind==='rickshaw'?3.326:.635;
 if(kind==='tram')return 1.63;
 if(kind==='person'&&e.canal){
  if(e.canal.truss)return 5.901+(id%3)*.202;
  return e.w*.5+e.canal.walk*(.388+(id%3)*.11);
 }
 if(kind==='person')return e.w*.5+(e.name==='外白渡桥'?1.68+id%3*.44:e.bridge?.84:1.42+id%4*.35);
 return lane(e,kind==='rickshaw'||kind==='cycle');
}
const waypoints=[[-863,-2289],[-708,-1670],[-610,-1342],[-347,-925],[158,-392],[541,55],[807,592],[877,1030],[653,1759],[213,2572]];
export function neighbourhood(scene,net,stalls=[]){
 const root=new T.Group(),pool=new T.Group(),cache=new Map(),boats=[];
 const vehicles=[];
 scene.add(root);
 // A single instanced contact layer keeps shoes grounded even outside
 // the sun's shadow volume and on streets lit only by shop windows.
 const shadowMat=new T.MeshBasicMaterial({color:0x201919,transparent:true,opacity:.50,depthWrite:false});
 shadowMat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 contactUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\ncontactUV=uv*2.-1.;');
  shader.fragmentShader='varying vec2 contactUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
   'diffuseColor.a*=1.-smoothstep(.04,.97,dot(contactUV,contactUV));\n#include <opaque_fragment>');
 };
 const contacts=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),shadowMat,178);
 contacts.count=0;contacts.frustumCulled=false;contacts.instanceMatrix.setUsage(T.DynamicDrawUsage);
 scene.add(contacts);
 const stamp=new T.Object3D();
 function feet(x,y,z,heading,stride,stance=.106){
  const u=Math.sin(heading),v=Math.cos(heading);
  stamp.rotation.y=heading;
  for(let d=-1;d<2;d+=2){
   const along=.055+d*stride;
   stamp.position.set(x+u*along+v*stance*d,y+.008,z+v*along-u*stance*d);
   stamp.scale.set(.35,1,.51);stamp.updateMatrix();
   if(contacts.count<contacts.instanceMatrix.count)contacts.setMatrixAt(contacts.count++,stamp.matrix);
  }
 }
 const rnd=random(831),actors=[];
 function clone(kind,id,service){
  const key=kind+'/'+(service||id);
  if(!cache.has(key)){
   const model=kind==='person'?resident(id):kind==='stall'?market(id):eraVehicle(kind,id,false,service);
   cache.set(key,model);pool.add(model);
  }
  return cache.get(key).clone(true);
 }
 // Borrow the period hand-stalls and costumes from the old-town market.
 // Set them back against the timber frontages, beyond the walking line.
 const vendors=[];
 function streetMarket(p,t){
  let used=0;
  if(p.x> -480&&p.x<1800&&p.z< -82&&p.z> -2420||riverDistrict(p.x,p.z))for(const a of stalls){
   if((p.x-a.x)**2+(p.z-a.z)**2>96**2)continue;
   if(!vendors[used]){
    const booth=clone('stall',used%2),keeper=clone('person',(used*7+2)%16);
    booth.scale.set(1,.89,.72);root.add(booth,keeper);
    vendors.push({booth,keeper});
   }
   const {booth,keeper}=vendors[used++];
   const along=a.model%2?1:-1,d=a.d*.5+.59;
   const x=a.x-a.b*d,z=a.z+a.a*d;
   booth.position.set(x,-.06,z);
   keeper.position.set(x+along*a.a*1.47,-.052,z+along*a.b*1.47);
   keeper.rotation.y=a.angle-along*.78+.135*Math.cos(t*.744+a.model);
   booth.rotation.y=a.angle;
   booth.visible=keeper.visible=true;
  }
  for(let i=used;i<vendors.length;i++)vendors[i].booth.visible=vendors[i].keeper.visible=false;
 }
 const path=new T.CatmullRomCurve3(waypoints.map(([x,z])=>new T.Vector3(x,-.08,z)));
 const curveLen=path.getLength();
 for(let i=0;i<10;i++){
  const o=clone('junk',i%2);root.add(o);
  boats.push({o,s:(i+.2)/10,pace:2.72,next:0,target:2.72});
 }
 // Keep the park independent of road traffic. Use arc length for an even
 // walking pace, including on bends. Reuse the existing costume pool.
 const visitors=[],marketPeople=[];
 function marketWalk(p,t){
  const near=(p.x+795)**2+(p.z+345)**2<191**2;
  if(near&&!marketPeople.length){
   const knots=[];
   for(const [i,[x,z]] of circuit.entries()){
    for(const k of [-1,0,1]){
     const [X,Z]=circuit[(i+k+circuit.length)%circuit.length];
     const m=.84/Math.max(1,Math.hypot(X-x,Z-z));
     knots.push(new T.Vector3(x+(X-x)*m,0,z+(Z-z)*m));
    }
   }
   const loop=new T.CatmullRomCurve3(knots,true,'catmullrom',.052);
   loop.arcLengthDivisions=1472;
   const length=loop.getLength();
   const stalls=structures.filter(q=>q.type==='kiosk');
   for(let j=0;j<20+stalls.length;j++){
    const model=clone('person',j*7%16);
    root.add(model);
    const q=stalls[j-20],speed=j%3===0?-.932:1.057;
    if(q){model.position.set(q.x+q.b*1.176,-.04,q.z-q.a*1.176);model.rotation.y=q.angle;}
    marketPeople.push({model,loop,length,speed,q,start:(j+.5)/20});
   }
  }
  for(const {model,loop,length,speed,q,start} of marketPeople){
   if(!near){model.visible=false;continue;}
   const d=(1+(start+t*speed/length)%1)%1;
   const pt=q?model.position:loop.getPointAt(d),dist=Math.hypot(pt.x-p.x,pt.z-p.z);
   model.visible=dist<89&&dist>.87;
   if(!model.visible)continue;
   const phase=t*Math.abs(speed)*4.45/model.scale.y;
   if(!q){
    const tangent=loop.getTangentAt(d);
    const x=pt.x+.26*Math.sign(speed)*tangent.z,z=pt.z-.26*Math.sign(speed)*tangent.x;
    model.position.set(x,marketLevel(x,z),z);
    model.rotation.y=Math.atan2(tangent.x*speed,tangent.z*speed);
   }
   gait(model,phase,q?0:Math.abs(speed));
   const {x,y,z}=model.position;
   if(dist<39)feet(x,y,z,model.rotation.y,q?0:.31*Math.cos(phase)*model.scale.y,model.userData.legOffset*model.scale.y);
  }
 }
 const jess=localVisitors(root,net.jess,clone,feet);
 const shoppers=[];
 function shopWalk(p,t){
  const near=net.arcadeSupport&&(p.x+5938)**2+(p.z-2180)**2<133**2;
  if(!near){for(const model of shoppers)model.visible=false;return;}
  if(!shoppers.length)for(const id of [4,13,2,8,7,12]){
   const model=clone('person',id);
   shoppers.push(model);root.add(model);
  }
  for(let i=0;i<shoppers.length;i++){
   const model=shoppers[i],distance=t*1.127+(i+.759)*circuitLength/shoppers.length;
   const {x,z,heading}=arcadeWalker(distance);
   const d=(x-p.x)**2+(z-p.z)**2;
   model.visible=d<90**2&&d>.87**2;if(!model.visible)continue;
   model.position.set(x,0,z);model.rotation.y=heading;
   const phase=4.45*distance/model.scale.y;
   gait(model,phase,1.127);
   if(d<38**2)feet(x,0,z,heading,.31*Math.cos(phase)*model.scale.y,model.userData.legOffset*model.scale.y);
  }
 }
 function promenade(p,t){
  const near=(p.x-stand[0])**2+(p.z-stand[1])**2<284**2;
  if(near&&!visitors.length)for(const [index,points] of strolls.entries()){
   const path=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true);
   const length=path.getLength(),count=index?6:8;
   for(let j=0;j<count;j++){
    const model=clone('person',(j*5+3*index)%16);
    root.add(model);
    visitors.push({model,path,length,speed:1.11+.09*(j%4),start:(j+.3)/count});
   }
  }
  for(const a of visitors){
   const {model,path,length,speed}=a;
   if(!near){model.visible=false;continue;}
   const d=(a.start+t*speed/length)%1,at=path.getPointAt(d);
   const dist=Math.hypot(at.x-p.x,at.z-p.z);
   model.visible=dist<82;
   if(!model.visible)continue;
   const dir=path.getTangentAt(d),phase=t*speed*4.45/model.scale.y;
   model.position.set(at.x,-.075,at.z);model.rotation.y=Math.atan2(dir.x,dir.z);
   gait(model,phase,speed);
   if(dist<39)feet(at.x,-.081,at.z,model.rotation.y,.31*Math.cos(phase)*model.scale.y,model.userData.legOffset*model.scale.y);
  }
 }
 function add(kind,e,sign,d,speed,id=actors.length){
  const service=kind==='tram'?e.lines[id%e.lines.length]:null;
  const model=clone(kind,kind==='person'?id%16:id%2,service);
  const a={kind,e,sign,d,speed,model,id,service,phase:rnd()*6.28,v:speed,departed:-Infinity};
  const p=pose(e,d,sign,offset(e,kind,id));
  if(masses[kind]){
   const {length,width}=model.userData;
   a.body={x:p.x,z:p.z,heading:headingOf(p.heading),speed,car:{length,width,massKg:masses[kind]}};
  }
  Object.assign(a,p);actors.push(a);root.add(model);
  return a;
 }
 let lastX=1e6,lastZ=1e6;
 function seed(p,hard=false){
  lastX=p.x;lastZ=p.z;
  for(let i=actors.length-1;i>=0;i--){
   const a=actors[i];
   if(hard||Math.hypot(a.x-p.x,a.z-p.z)>188){
    root.remove(a.model);actors.splice(i,1);
   }
  }
  const nearby=[...net.streets.near(p.x,p.z,186)].filter(e=>e.len>11)
   .map(e=>project(e,p.x,p.z)).sort((a,b)=>a.dist-b.dist);
  const moving=actors.filter(a=>a.kind!=='person'&&a.speed>0);
  let walkers=actors.length-moving.length;
  for(const hit of nearby){
   const e=hit.e;
   if(hit.dist>158||actors.length>=64)break;
   if(e.circle)continue;
   const s=hit.d;
   const sign=(Math.sin(p.heading)*e.u+Math.cos(p.heading)*e.v>=0)?1:-1;
   for(const along of [22,-36,59,-79,115,-147,9]){
    const d=s+along*sign;
    if(d<2||d>e.len-2)continue;
    const abs=Math.hypot(hit.dist,along);
    if(!hard&&abs<60)continue;
    for(const dir of [sign,-sign]){
     const q=pose(e,d,dir,e.w/2+2);
     const dist=Math.hypot(q.x-p.x,q.z-p.z);
     if(dist>187)continue;
     if(walkers<37&&dist<126&&(e.name==='外白渡桥'||e.canal)){
      add('person',e,dir,d,1.15+rnd()*.37);walkers++;
     }else if(walkers<37&&dist<126&&!e.bridge&&!net.wet(q.x,q.z)){
      if((walkers%12===2||walkers%12===8)&&e.w>=9&&net.support(q.x,q.z)<-1.55&&!net.atEntrance(q.x,q.z)){
       const stall=add('stall',e,dir,d,0);
       Object.assign(stall,pose(e,d,dir,e.w/2+2.62));
       stall.heading-=Math.PI/2;
       const owner=add('person',e,dir,d+1.4,0);
       owner.heading-=Math.PI/2;walkers+=2;
      }else{
       add('person',e,dir,d,1.07+rnd()*.5);walkers++;
       if(rnd()>.56){
        add('person',e,-dir,d+1.68,1.24);walkers++;
       }
      }
     }
     if(moving.length>=25||dist<12)continue;
     const kind=e.canal?.lightOnly?(rnd()<.46?'rickshaw':'cycle'):e.track&&!moving.some(a=>a.kind==='tram'&&Math.hypot(a.x-q.x,a.z-q.z)<95)?'tram':
      e.w>=13&&dir===-sign&&(!moving.some(a=>a.kind==='bus')||rnd()<.17)?'bus':
      rnd()<.32?'rickshaw':rnd()<.4?'cycle':'sedan';
     const at=dir===sign?d:clamp(d+sign*rnd()*23,1,e.len-1);
     const pos=pose(e,at,dir,offset(e,kind,0));
     if(Math.hypot(pos.x-p.x,pos.z-p.z)<12)continue;
     if(moving.some(a=>Math.hypot(a.x-pos.x,a.z-pos.z)<
       ((a.e.u*e.u+a.e.v*e.v)*a.sign*dir<-.84?2.76:14)))continue;
     const speed={tram:6.2,sedan:8.1,cycle:3.97,bus:6.9,rickshaw:2.46}[kind];
     moving.push(add(kind,e,dir,at,speed*(.86+.21*rnd())));
    }
   }
  }
  vehicles.length=0;
  for(const a of actors)if(a.body)vehicles.push(a.body);
 }
 function advance(a,dt){
  let {e,d,sign,kind,id}=a;
  d+=sign*a.v*dt;
  for(let i=0;(d>e.len||d<0)&&i<8;i++){
   const jump=d>e.len?d-e.len:-d;
   const next=extension(e,sign,kind,a.service,a);
   if(next){e=next.e;sign=next.sign;}else sign*=-1;
   d=sign>0?jump:e.len-jump;
  }
  a.d=clamp(d,0,e.len);a.sign=sign;a.e=e;
  const at=pose(e,a.d,sign,offset(e,kind,id));
  const t=1-Math.exp(-dt*(kind==='person'?7:10));
  a.x+=(at.x-a.x)*t;a.z+=(at.z-a.z)*t;
  a.heading+=wrap(at.heading-a.heading)*t;
 }
 function update(p,car,t,dt,enabled,sounds,reset=false,step=0,ships=[]){
  root.visible=enabled;
  contacts.count=0;contacts.instanceMatrix.needsUpdate=true;
  if(p.foot)feet(p.x,p.y??0,p.z,p.heading,.31*Math.cos(step)*Math.min(1,Math.abs(p.speed)));
  if(!enabled)return;
  jess(p,t);promenade(p,t);marketWalk(p,t);streetMarket(p,t);shopWalk(p,t);
  if(reset||Math.hypot(lastX-p.x,lastZ-p.z)>47)seed(p,reset||Math.hypot(lastX-p.x,lastZ-p.z)>165);
  for(const a of actors){
   const {model,kind}=a;
   const dx=car.x-a.x,dz=car.z-a.z,dist=Math.hypot(dx,dz);
   if(a.speed){
    const walk=kind==='person',u=Math.sin(a.heading),v=Math.cos(a.heading);
    let pace=a.speed;
    if(!walk){
     for(const other of actors){
      if(other===a||!other.model.userData.width)continue;
      const x=other.x-a.x,z=other.z-a.z,h=x*u+z*v;
      if(h>.001&&h<15&&Math.abs(x*v-z*u)<1.77){
       const bumper=(other.model.userData.length+model.userData.length)*.5;
       pace=Math.min(pace,Math.max(0,(h-bumper-.86)*1.52));
      }
     }
     const ahead=dx*u+dz*v;
     if(!(car.alt>3.4)&&ahead>0&&ahead<19&&Math.abs(dx*v-dz*u)<1.95)pace=Math.min(pace,Math.max(0,(ahead-3.3-model.userData.length*.5)*1.42));
     if(a.service){
      // Keep the leading end short of the junction while boarding.
      for(const halt of net.tram.byEdge.get(a.e)||[]){
       if(!halt.lines.includes(a.service))continue;
       const left=(halt.d-a.d)*a.sign-6;
       if(left<-.45||left>17||t<a.departed+4)continue;
       if(left<.42&&a.v<.9){
        a.waitUntil??=t+2.8;
        if(t>=a.waitUntil){a.waitUntil=null;a.departed=t;break;}
        pace=0;
       }else pace=Math.min(pace,Math.sqrt(Math.max(0,left*3.4)));
      }
     }
     if(kind==='tram'&&dist<42&&(!a.ring||t>a.ring+12)){sounds?.bell(dist);a.ring=t;}
    }
    if(a.body)a.v=clamp(a.body.speed,0,Math.max(a.speed*1.5,10));
    a.v+=clamp(pace-a.v,-dt*6,dt*2.7);
    advance(a,dt);a.phase+=a.v*dt*4.45/(walk?model.scale.y:1);
    if(a.body){
     const b=a.body;
     b.speed=a.v;
     if(kind==='tram'){b.contactPath=null;b.yawRate=b.sideSpeed=b.spin=0;}
     followContactPath(b,{x:a.x,z:a.z,heading:headingOf(a.heading)},dt);
    }
    if(walk)gait(model,a.phase,a.v);else poseVehicle(model,t,a.v);
   }
   const person=kind==='person';
   const body=a.body||a;
   const deck=net.deckAt(body.x,body.z);
   const floor=deck?.y??(person&&net.support(body.x,body.z)<0?-.036:0);
   model.position.set(body.x,floor+(person?.005:.027),body.z);
   if(person&&dist<39)feet(a.x,floor,a.z,a.heading,a.speed?.31*Math.cos(a.phase)*model.scale.y:0,model.userData.legOffset*model.scale.y);
   model.rotation.y=a.body?headingOf(body.heading):a.heading;
   if(!person){
    model.rotation.order='YXZ';
    model.rotation.x=deck?-Math.atan(deck.sx*Math.sin(model.rotation.y)+deck.sz*Math.cos(model.rotation.y)):0;
   }
   model.visible=Math.hypot(a.x-p.x,a.z-p.z)<(kind==='person'?98:180);
  }
  boats.forEach((boat,i)=>{
   const {o,s}=boat;
   const at=path.getPointAt(s),dir=path.getTangentAt(s);
   if(t>=boat.next){
    boat.target=riverPace(at,dir,ships);boat.next=t+.37;
   }
   boat.pace+=clamp(boat.target-boat.pace,-.73*dt,.48*dt);
   boat.s=(s+dt*boat.pace/curveLen)%1;
   o.position.copy(at);o.position.y+=Math.cos(t*.93+i)*.076;
   o.rotation.y=Math.atan2(dir.x,dir.z);o.rotation.z=Math.sin(t*.67+i)*.024;
   o.visible=net.wet(at.x,at.z);
  });
 }
 function clearCamera(eye){
  if(!root.visible||eye.y>4.9)return;
  for(const a of actors){
   if(!a.model.visible)continue;
   const {length,width}=a.model.userData;
   if(!length||eye.y>({bus:4.75,tram:4.4,rickshaw:2.27}[a.kind]||2.05))continue;
   const dx=eye.x-a.model.position.x,dz=eye.z-a.model.position.z;
   const u=Math.sin(a.model.rotation.y),v=Math.cos(a.model.rotation.y);
   if(Math.abs(dx*v-dz*u)<width*.5+.23&&Math.abs(dx*u+dz*v)<length*.5+.21)a.model.visible=false;
  }
 }
 return {update,vehicles,clearCamera,dispose(){contacts.removeFromParent();contacts.geometry.dispose();contacts.dispose();
  shadowMat.dispose();root.clear();root.removeFromParent();disposeObjects(pool);}};
}
