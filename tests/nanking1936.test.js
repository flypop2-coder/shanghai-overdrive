import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {atlas} from '../src/shanghai1936/network.js';
import {setPlots} from '../src/shanghai1936/parcels.js';
import {directory} from '../src/shanghai1936/directory.js';
import {openDoors} from '../src/shanghai1936/venues.js';
import {periodSpace} from '../src/shanghai1936/arrival.js';
import {cross,world,localCorner,signedMargin,sunRing,sunSite,heights,newWorld,worldHeight} from '../src/shanghai1936/nanking-plan.js';
import {cornerBuildings,sunExterior} from '../src/shanghai1936/nanking-street.js';
import {passageLevel} from '../src/shanghai1936/new-world.js';
import {banks,landings,ridePlan} from '../src/shanghai1936/sun-lifts.js';
import {hall} from '../src/shanghai1936/hall.js';
import {interiors,walkable,aisle} from '../src/shanghai1936/room.js';
import {disposeObjects} from '../src/shanghai1936/scenery.js';

const net=atlas(JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url)))));
const plots=setPlots(net),venues=openDoors(net,plots),space=periodSpace(net,plots);
const {search}=directory(net,plots,venues);
const store=f=>{
 const h=hall();h.level=f;
 for(const k of ['box','ball','rod','cyl','quad','sign','screen'])h[k]=()=>{};
 interiors.daxin(h);return h;
};
test('one footprint per building and one map entry per stop at Yu Ya Ching Road',()=>{
 assert.equal(plots.scenic.filter(q=>q.id==='daxin').length,1);
 assert.equal(plots.corners.length,4);
 for(const site of plots.corners){
  assert.equal(search(site.label).filter(o=>o.label===site.label).length,1);
  assert.ok(net.support(site.x,site.z)>1.8,site.label);
  assert.equal(worldHeight(site.x,site.z,1),0);
 }
 assert.equal(search('金鱼廊')[0].id,'world');
 assert.equal(search('四楼漫画展')[0].id,'daxin');
 for(const q of newWorld){
  for(const [x,z]of q.ring){
   const a=world(cross,x,z),p=localCorner(a.x,a.z);
   assert.ok(Math.hypot(x-p[0],z-p[1])<1e-8);
   assert.ok(net.support(a.x,a.z)<0,q.kind);
  }
 }
 assert.ok(Math.abs(sunSite.w-190*.3048)<1e-6);
 assert.ok(Math.abs(sunSite.d-220*.3048)<1e-6);
 const tower=world(cross,-20,22);
 assert.equal(worldHeight(tower.x,tower.z),22.1);
});
test('rounded corner and the roof garden use different landing heights from parapets and towers',()=>{
 const floor=(u,v)=>{
  const {x,z}=world(sunSite,u,v);
  return space.surfaces.at(x,z,0,55,.25,1.81,false).floor;
 };
 assert.ok(signedMargin(sunRing,-28,32)>3);
 assert.ok(floor(-28,32)<1);
 assert.ok(Math.abs(floor(0,0)-(heights[9]-.085))<.001);
 for(const [u,v]of [[7.61,-12.34],[0,10.8],[18,20]])assert.ok(floor(u,v)>41);
});
test('lazy street meshes have finite bounds, retain one copy and switch off outside the neighbourhood',()=>{
 for(const night of [false,true]){
  const scene=new T.Scene(),update=cornerBuildings(scene,night);
  update(0,0);assert.equal(scene.children.length,0);
  update(cross.x,cross.z);update(cross.x,cross.z);assert.equal(scene.children.length,1);
  const sun=sunExterior(night);
  const b=new T.Box3().setFromObject(sun);
  assert.ok(Math.abs(b.max.y-42.672)<.01);
  scene.add(sun);
  scene.traverse(o=>{
   if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
   if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite));
  });
  update(0,0);assert.equal(scene.children[0].visible,false);
  disposeObjects(scene);
 }
});
test('shopping and entertainment lifts meet at street level only and return from every floor',()=>{
 for(let f=0;f<=9;f++){
  const h=store(f),bank=f<5?'passenger':'pleasure';
  assert.ok(walkable(h,landings[bank].x,landings[bank].z));
  for(const [id,stops] of Object.entries(banks)){
   assert.equal(h.actions.some(a=>a.bank&&a.id===id),stops.includes(f));
   for(let to=0;to<=9;to++)assert.equal(!!ridePlan(f,id,to),f!==to&&stops.includes(f)&&stops.includes(to));
  }
  if(f!==1)assert.equal(ridePlan(f,bank,1).to,1);
  disposeObjects(h.root);
 }
});
test('both escalators arrive on a clear landing and all counters and performance areas are reachable',()=>{
 let count=0;
 for(let f=0;f<=9;f++){
  const h=store(f),p=landings[f<5?'passenger':'pleasure'];
  if(f===2||f===3){
   const ride=ridePlan(f-1,'lift');
   assert.equal(ride.to,f);
   assert.ok(Math.abs(ride.span*.4572-Math.hypot(9.15,heights[f]-heights[f-1]))<1e-7);
   assert.ok(walkable(h,ride.landing.x,ride.landing.z));
   assert.ok(aisle(h,ride.landing,p));
   assert.ok(!walkable(h,0,-4));
  }
  assert.equal(!!ridePlan(f,'lift'),f===1||f===2);
  for(const a of h.actions){
   assert.ok(walkable(h,a.x,a.z),f+' '+a.id);
   const path=aisle(h,p,a);
   assert.ok(path,f+' '+a.id);
   for(const k of path)assert.ok(walkable(h,k.x,k.z));
   if(!a.bank)count++;
  }
  disposeObjects(h.root);
 }
 assert.ok(count>=25);
});
test('passage steps join both kerbs, with a lobby and street exit on the correct side',()=>{
 for(const v of venues.filter(v=>v.passage)){
  assert.equal(Math.sign(localCorner(v.exit.x,v.exit.z)[1]),v.passage);
  assert.ok(net.support(v.exit.x,v.exit.z,true)>.32);
  assert.ok(net.support(v.exit.x,v.exit.z)<0);
 }
 let previous=passageLevel(0,-20);
 for(let i=-199;i<=200;i++){
  const y=passageLevel(0,i*.1);
  assert.ok(Math.abs(y-previous)<.054);previous=y;
 }
 assert.equal(passageLevel(0,0),0);
 assert.equal(passageLevel(0,20),passageLevel(0,-20));
});
