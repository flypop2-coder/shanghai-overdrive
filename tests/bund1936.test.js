import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {CatmullRomCurve3,Vector3} from 'three';
import {atlas,pose,walkStreet,contains} from '../src/shanghai1936/network.js';
import {setPlots} from '../src/shanghai1936/parcels.js';
import {ledger,newLots} from '../src/shanghai1936/bund-addresses.js';
import {derricks} from '../src/shanghai1936/bund-buildings.js';
import {profile,drawBridge,start,end,mid,footway} from '../src/shanghai1936/garden-bridge.js';
import {stand,gardenEdge,basin,bandFloor,strolls,trees} from '../src/shanghai1936/garden-plan.js';
import {commercialDistrict} from '../src/shanghai1936/arcades.js';
import {directory} from '../src/shanghai1936/directory.js';
import {openDoors,directions} from '../src/shanghai1936/venues.js';
import {periodSpace,createTravel,advanceTravel,saloon,saloonRig} from '../src/shanghai1936/arrival.js';
import {cars} from '../src/ui.js';
import {cable,signals} from '../src/shanghai1936/cable.js';
import {hall} from '../src/shanghai1936/hall.js';

const plan=JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/shanghai/shanghai-1936.json.gz',import.meta.url))));
const net=atlas(plan),plots=setPlots(net),venues=openDoors(net,plots);
plots.district=commercialDistrict(net,plots);
plots.district.stops.unshift(...plots.places);
const guide=directory(net,plots,venues),space=periodSpace(net,plots),span=net.edges.find(e=>e.name==='外白渡桥');

test('Bund street numbers resolve once, south to north, retaining entrances and all cross streets',()=>{
 assert.equal(ledger.length,23);assert.equal(newLots.length,16);
 let z=0;
 for(const [number,id,,size,name,latin] of ledger){
  const matching=plots.places.filter(a=>a.number===number);
  assert.equal(matching.length,1,name);
  const a=matching[0];
  assert.equal(a.site.id,id);assert.ok(a.site.z<z);z=a.site.z;
  assert.equal(plots.monuments.includes(a.site),!!size);
  for(const key of ['外滩 '+number+' 号','黄浦滩路'+number+'号',latin]){
   const b=guide.search(key)[0];
   assert.equal(b.label,name,key);
   assert.ok(net.support(b.x,b.z)>1.4&&!net.wet(b.x,b.z),name);
   assert.equal(net.nearest(b.x,b.z).e.name,'黄浦滩路');
  }
 }
 assert.equal(guide.search('外滩20号')[0].id,'cathay');
 assert.equal(guide.search('大北电报局')[0].road,'爱多亚路');
 assert.match(guide.search('外滩7号')[0].label,/旧址/);
});

test('the construction yard remains open between the two piling rigs',()=>{
 const q=guide.search('外滩23号')[0].site;
 const height=(u,v)=>space.surfaces.at(q.x+q.a*u-q.b*v,q.z+q.b*u+q.a*v,0,34,.28,1.8,false).floor;
 assert.equal(q.id,'piling');assert.ok(height(0,0)<3);
 assert.ok(height(0,q.d*.45)>7&&height(0,q.d*.45)<8);
 for(const [x,z] of derricks)assert.ok(height(x*q.w/38,z*q.d/68)>26);
});

test('the steel bridge spans the water with an 11.2 m carriageway and two unobstructed walks',()=>{
 assert.equal(span.w,11.2);assert.equal(footway,3.6);
 assert.ok(Math.abs(mid-start-53.35)<1e-6&&Math.abs(end-mid-53.35)<1e-6);
 let count=0,portals=0;
 const check=(...points)=>{for(const pt of points)assert.ok(pt.every(Number.isFinite));count++;};
 drawBridge(span,{road:(a,b,c,d)=>check(a,b,c,d),mark:(a,b,c,d)=>check(a,b,c,d),wire:check,light:(a,b)=>check(a,b),
  steel(a,b,r){
   check(a,b);
   if(r===.202)portals++;
   if(a[1]>6||b[1]>6)for(const [x,,z] of [a,b]){
    const d=(x-span.x)*span.u+(z-span.z)*span.v;
    assert.ok(d>start-.3&&d<end+.3);
   }
  }});
 assert.equal(portals,17);assert.ok(count>800);
 for(let d=0;d<=span.len;d+=.5){
  const a=pose(span,d);
  for(const sign of [-1,1]){
   const b=pose(span,d,sign,8.07);
   assert.ok(net.support(b.x,b.z,true)>.2);
   // Approaches join two wider intersections. The span itself is segregated.
   if(d>=start&&d<=end)assert.ok(net.support(b.x,b.z)<0);
  }
  assert.ok(Math.abs(space.course.project(a.x,a.z).y-profile(span,d).y)<.0001);
  assert.ok(Math.abs(profile(span,d+.5).y-profile(span,d).y)<.078);
  if(net.wet(a.x,a.z))assert.ok(d>start-1&&d<end+1);
 }
 const a=pose(span,mid),truss=pose(span,mid,1,5.88),side=net.deckAt(a.x,a.z);
 assert.ok(Number.isFinite(side.roof)&&side.y>1.6);
 assert.ok(!net.deckAt(span.x,span.z).y);
 assert.ok(net.support(truss.x,truss.z,true)<.2);
 const checkFlight=(p,y)=>space.surfaces.at(p.x,p.z,0,y,.3,1.81,true);
 assert.equal(checkFlight(a,side.y).floor,side.y);
 assert.equal(checkFlight(a,side.y).blocked,false);
 assert.ok(checkFlight(truss,side.y).blocked);
 assert.ok(checkFlight(a,8).blocked);
 assert.ok(checkFlight(a,18).edge>side.roof);
});

test('both vehicle generations traverse the real street graph without being thrown off either abutment',()=>{
 for(const car of [saloon,cars.find(c=>c.id==='su7')]){
  const p={...pose(span,24,1,1.65),speed:0,alt:0,steer:0,foot:false};
  const r=createTravel(space,car,saloonRig,p);
  let peak=0,last=0;
  for(let i=0;i<1800;i++){
   advanceTravel(r,p,.01,{gas:true});
   const y=r.player.road.y;
   assert.ok(Math.abs(last-y)<.09);peak=Math.max(peak,y);last=y;
   if((p.x-span.x)*span.u+(p.z-span.z)*span.v>span.len-.5)break;
  }
  assert.ok(peak>1.6&&last<.006);
  assert.ok((p.x-span.x)*span.u+(p.z-span.z)*span.v>span.len-.51);
 }
});

test('walk from the curb to the music pavilion and around the river without driving across the park',()=>{
 const p=guide.search('黄浦公园')[0];
 assert.equal(p.label,'外滩公园');assert.ok(directions(p)(net.visits[0]).distance>0);
 for(let i=0;i<gardenEdge.length;i+=2){
  const x=gardenEdge[i],z=gardenEdge[i+1];
  assert.ok(net.support(x,z)<-4&&!net.wet(x,z));
 }
 const [X,Z]=stand;
 const actor={...p},heading=Math.atan2(X-p.x,p.z-Z);
 for(let j=0;j<870&&Math.hypot(actor.x-X,actor.z-Z)>.16;j++)
  walkStreet(net,actor,1/60,{walkForward:1,run:true},heading);
 assert.ok(Math.hypot(actor.x-X,actor.z-Z)<.18);
 assert.ok(net.support(X,Z)<-20&&net.support(X,Z,true)>.2);
 assert.ok(net.support(...basin,true)<.2);
 assert.equal(space.surfaces.at(X,Z,0,.6,.25,1.8,true).floor,bandFloor(X,Z));
 for(const points of strolls){
  const rail=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)),true);
  for(const {x,z} of rail.getSpacedPoints(480)){
   assert.ok(net.support(x,z,true)>.2&&net.support(x,z)<-2&&!net.wet(x,z));
   assert.ok(contains(gardenEdge,x,z));
   assert.ok(trees.every(([u,v])=>Math.hypot(x-u,z-v)>.48));
  }
 }
});

test('a telegram must be written and coded before dispatch. The key follows the numeric message once',()=>{
 const h=hall();
 for(const k of ['box','ball','rod','cyl','quad','sign'])h[k]=()=>{};
 cable(h);
 let destination,slip,count=0;
 const book={},use=i=>h.actions[i].use({book,receipt:(...a)=>slip=a,message(){},walkTo:id=>destination=id,
  t:0,audio:{key(){count++;}}});
 use(2);assert.equal(destination,'form');assert.equal(book.telegram,undefined);
 use(0);use(2);assert.equal(destination,'code');use(1);assert.match(slip[1],/1627.*1344/);
 use(2);assert.equal(book.telegram,3);
 const marks=signals();assert.equal(marks.length,40);
 assert.equal(marks.map(([a,b])=>b-a>.1?'-':'.').join(''),'.---- -.... ..--- --... .---- ...-- ....- ....-'.replaceAll(' ',''));
 for(let i=0;i<600;i++)for(const move of h.animations)move(i/60,1/60,{book});
 assert.equal(count,40);
});

test('the perimeter stop at each other historic garden has a dry walkable path over the parcel setback',()=>{
 assert.equal(net.gates.length,plan.parks.length-1);
 for(const {label,x,z,u,v,len,entrance,posts,walk} of net.gates){
  assert.equal(posts.length,2,label);assert.ok(walk.stations.length>=4,label);
  const ring=plan.parks.find(([name])=>name===label)[1];
  for(let j=0;j<walk.stations.length;j+=2){
   const X=walk.stations[j],Z=walk.stations[j+1];
   assert.ok(net.garden(X,Z)===ring&&!net.wet(X,Z)&&net.support(X,Z)<-3,label);
  }
  if(label==='顾家宅公园')assert.equal(walk.beds.length,6);
  const q=guide.search(label)[0],a={...q};
  assert.equal(q.facade,entrance);assert.equal(net.nearest(q.x,q.z).e.name,q.name);
  for(let i=0;i<=48;i++){
   const X=x+u*len*i/48,Z=z+v*len*i/48;
   assert.ok(!net.wet(X,Z)&&net.support(X,Z,true)>.2,label);
  }
  const heading=Math.atan2(entrance.x-a.x,a.z-entrance.z);
  for(let i=0;i<320&&Math.hypot(entrance.x-a.x,entrance.z-a.z)>.15;i++)
   walkStreet(net,a,1/60,{walkForward:1,run:true},heading);
  assert.ok(net.garden(a.x,a.z)&&net.support(a.x,a.z)<0,label);
 }
});
