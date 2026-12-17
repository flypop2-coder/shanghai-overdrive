import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Group,Box3,Vector3,Raycaster} from 'three';
import {periodSpace,createTravel,advanceTravel,saloon,saloonRig} from '../src/shanghai1936/arrival.js';
import {atlas,pose,project} from '../src/shanghai1936/network.js';
import {setPlots,overlaps} from '../src/shanghai1936/parcels.js';
import {historicLots,eraLandmark} from '../src/shanghai1936/era-landmarks.js';
import {eraVehicle,poseVehicle} from '../src/shanghai1936/era-vehicles.js';
import {publicWorks} from '../src/shanghai1936/public-works.js';
import {resident,gait} from '../src/shanghai1936/residents.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';
const map=JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url))));
const net=atlas(map),plots=setPlots(net);

test('1936 has its own georeferenced road graph with historic names and tracks',()=>{
 assert.equal(map.year,1936);
 assert.match(map.attribution,/ENP-China.*CC BY 4.0/);
 assert.ok(map.poi.length>=400&&map.poi.every(row=>row[3]>0&&row[3]<=1936));
 const streets=new Set(net.edges.map(e=>e.name));
 for(const n of ['黄浦滩路','南京路','霞飞路','福开森路','静安寺路','爱多亚路','外白渡桥','百老汇路','烂泥渡路'])assert.ok(streets.has(n),n);
 for(const n of ['南京东路','中山东一路','武康路','淮海中路','陆家嘴环路','延安高架路'])assert.ok(!streets.has(n),n);
 assert.ok(net.edges.filter(e=>e.track&&e.name==='南京路').length>=15);
 assert.ok(net.edges.reduce((s,e)=>s+e.len,0)>540000);
 assert.ok(net.wet(-733,-1540));
 assert.ok(!net.wet(-1041,-1540));
});

test('visitor stops are clear and connected across Suzhou Creek without a modern Huangpu crossing',()=>{
 const seen=new Set(),q=[net.visits[0].e];
 for(const e of q){
  if(seen.has(e))continue;
  seen.add(e);
  for(const n of [e.a,e.b])for(const a of n.arms)q.push(a.e);
 }
 for(const a of net.visits){
  assert.equal(seen.has(a.e),a.label!=='浦东渡口',a.name);
  assert.ok(net.support(a.x,a.z)>1.17&&!net.wet(a.x,a.z));
  const p=project(a.e,a.x,a.z);
  assert.ok((a.x-p.x)*Math.cos(a.heading)-(a.z-p.z)*Math.sin(a.heading)>0,'left driving');
 }
 const span=net.edges.find(e=>e.name==='外白渡桥');
 assert.ok(span.bridge);
 const p=pose(span,span.len/2,1,2);
 assert.ok(net.wet(p.x,p.z)&&net.support(p.x,p.z)>2);
});

test('generated parcels, historic facades and civic structures stay out of driving lanes',()=>{
 assert.equal(plots.scenic.length,Object.keys(historicLots).length);
 assert.ok(plots.blocks.length>35000);
 for(const a of [...plots.blocks,...plots.scenic]){
  assert.ok(!net.wet(a.x,a.z));
  for(const b of plots.slots.at(a.x,a.z)){
   if(a!==b&&!b.reserved)assert.ok(!overlaps(a,b),String(a.id||a.type));
  }
 }
 const root=new Group();publicWorks(root,false);root.updateMatrixWorld();
 const v=new Vector3();
 root.traverse(obj=>{
  const p=obj.geometry?.attributes.position;
  if(!p)return;
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(obj.matrixWorld);
   if(v.y<4)assert.ok(net.support(v.x,v.z)<0,obj.name);
  }
 });
 disposeObjects(root);
});

test('landmark, transport and citizen assets have finite geometry and animated limbs',()=>{
 const root=new Group();
 for(const id of Object.keys(historicLots))root.add(eraLandmark(id,false));
 for(const kind of ['cycle','sedan','bus','tram','rickshaw','junk']){
  const body=eraVehicle(kind,0,true);
  if(kind==='tram')assert.ok(Math.abs(new Box3().setFromObject(body).max.y-5.65)<.01);
  if(kind==='sedan')assert.equal(body.children.filter(o=>o.name==='wheel').length,4);
  root.add(body);poseVehicle(body,0,0);poseVehicle(body,2,4);
 }
 const visitor=resident(2);gait(visitor,.32,1.5);
 assert.ok(Math.abs(visitor.getObjectByName('leg').rotation.x)>.1);
 root.add(visitor);root.updateMatrixWorld();
 root.traverse(o=>{
  if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
  assert.ok(o.matrixWorld.elements.every(Number.isFinite));
 });
 disposeObjects(root);
});

test('period clothing, hats and arms stay attached while the gait of each clone is independent',()=>{
 const actors=new Group(),styles=new Set(),palettes=new Set();
 for(let i=0;i<16;i++){
  const walker=resident(i),copy=walker.clone();
  actors.add(walker,copy);
  const {style,coat,hip}=walker.userData;
  styles.add(style);palettes.add(coat);
  const head=walker.getObjectByName('head'),body=walker.getObjectByName('body');
  assert.equal(head.parent,body);
  assert.ok(hip>.7&&hip<1.05);
  assert.ok(body.geometry.attributes._dyed.array.includes(1));
  assert.equal(body.geometry,copy.getObjectByName('body').geometry);
  const rest=copy.getObjectByName('leg').rotation.x;
  for(let tick=0;tick<18;tick++){
   gait(walker,tick*.35,tick<10?1.3:4.7);
   walker.updateMatrixWorld();
   assert.ok(head.matrixWorld.elements.every(Number.isFinite));
   assert.equal(copy.getObjectByName('leg').rotation.x,rest);
   assert.ok(walker.getObjectByName('foot').getWorldPosition(new Vector3()).y>-.02);
  }
 }
 assert.equal(styles.size,6);
 assert.equal(palettes.size,16);
 disposeObjects(actors);
});

test('long garments follow the moving shin through walk and run cycles',()=>{
 const ray=new Raycaster(),point=new Vector3(),local=new Vector3();
 for(const id of [2,3,4]){
  const walker=resident(id),body=walker.getObjectByName('body');
  for(const speed of [1.3,5])for(let tick=0;tick<32;tick++){
   gait(walker,tick*Math.PI/16,speed);walker.updateMatrixWorld(true);
   for(const leg of walker.children.filter(n=>n.name==='leg')){
    const calf=leg.children[0],positions=calf.geometry.attributes.position;
    for(let i=0;i<positions.count;i+=3){
     point.fromBufferAttribute(positions,i).applyMatrix4(calf.matrixWorld);
     body.worldToLocal(local.copy(point));
     if(local.y<-(id===4?.49:.61))continue;
     // Compare against the near side only. A lifted hem can leave just
     // the opposite panel behind the shin, which is a valid open silhouette.
     const sign=Math.sign(point.z)||1;
     ray.ray.origin.set(point.x,point.y,2*sign);ray.ray.direction.set(0,0,-sign);
     const hit=ray.intersectObject(body,false)[0];
     if(hit&&hit.distance<2)assert.ok(hit.distance<=2-Math.abs(point.z)+.001,
       walker.userData.style+' speed '+speed+' frame '+tick);
    }
   }
  }
  disposeObjects(walker);
 }
});

test('historical saloon drives forward, steers progressively and backs away from a kerb',()=>{
 const p={...net.visits[0],steer:0,speed:0,foot:false},z=p.z;
 const space=periodSpace(net,plots),race=createTravel(space,saloon,saloonRig,p);
 for(let i=0;i<150;i++)advanceTravel(race,p,.01,{gas:true});
 assert.ok(p.z<z-2&&p.speed>4);
 const state={...p},backwards=createTravel(space,saloon,saloonRig,state);
 backwards.player.speed=p.speed;
 advanceTravel(race,p,.01,{gas:true,left:true});
 assert.ok(p.steer>0&&p.steer<.16);
 for(let i=0;i<500;i++)advanceTravel(race,p,.01,{gas:true,left:true});
 assert.ok(net.support(p.x,p.z)>=1);
 for(let i=0;i<200;i++)advanceTravel(backwards,state,.01,{brakeReverse:true});
 assert.ok(state.speed<0);
});
