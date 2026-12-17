import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Vector3} from 'three';
import site from '../src/bund-parking-layout.json' with { type: 'json' };
import {Course} from '../src/course.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {addSurveyedWalls} from '../src/surveyed-buildings.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {CityDriveCourse} from '../src/city-network.js';
import {RaceState} from '../src/physics.js';
import {startingPose, steerToward} from '../src/steering.js';
import {cars} from '../src/ui.js';
import {atBundParking, bundParkingApron, bundParkingFloor, bundParkingToWorld, bundParkingPlace, bundParkingRoomName, limitBundParkingCamera, resolveBundParking} from '../src/bund-parking.js';

test('all four public lanes remain on the street up to the surveyed parking kerb', ()=>{
  const {main}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
  const road=main.road('bund-lujiazui'),drive={active:road},car=cars.find(c=>c.id==='gt3');
  for (const [s,x,z] of site.apron.kerb) {
    const bank=road.parallelSection(s),p=road.at(s,bank.left);
    assert.ok(Math.hypot(p.x-x,p.z-z)<.002);
  }
  for (let s=760.75;s<785;s+=.25) {
    const bank=road.parallelSection(s);
    assert.equal(bank.centers.length,4);
    for (const offset of [...bank.centers,bank.left+.04]) {
      const p=road.at(s,offset);
      assert.equal(atBundParking(p.x,p.z,road),false);
      assert.equal(bundParkingFloor(p.x,p.z,p.y),p.y);
    }
    for (const u of bank.centers) {
      const next=road.at(s,u),prior=road.at(s+.1,u);
      assert.equal(resolveBundParking(drive,{...next,heading:next.heading+Math.PI,car},prior),null);
    }
  }
});

test('the distributed parking mesh and walking slope share the driveable floor and asset revision', ()=>{
  const asset=(path)=>readFileSync(new URL('../dist/assets/'+path,import.meta.url));
  const file=asset('shanghai/bund-parking.glb');
  const len=file.readUInt32LE(12),g=JSON.parse(file.subarray(20,20+len)),bin=file.subarray(28+len);
  const sha=createHash('sha256').update(file).digest('hex');
  const catalog=JSON.parse(asset('city-world/landmarks/catalog.json')).entries;
  assert.equal(catalog.find(e=>e.id==='bund-parking').revision,sha.slice(0,12));
  assert.equal(JSON.parse(asset('shanghai/bund-parking.json')).sha256,sha);
  const node=g.nodes.find(n=>n.extras?.walkSurface==='paving');
  const primitive=g.meshes[node.mesh].primitives.find(p=>g.materials[p.material].name==='入口灰褐细粒沥青');
  const points=g.accessors[primitive.attributes.POSITION],ids=g.accessors[primitive.indices];
  const start=a=>(g.bufferViews[a.bufferView].byteOffset??0)+(a.byteOffset??0);
  const coord=start(points),idx=start(ids);
  assert.equal(ids.count,bundParkingApron.length*3);
  const getIndex=ids.componentType===5123 ? n=>bin.readUInt16LE(idx+2*n) : n=>bin.readUInt32LE(idx+4*n);
  for (const [i,tri] of bundParkingApron.entries()) {
    const p=tri.map((vertex,j)=>{
      const v=getIndex(3*i+j),actual=[0,1,2].map(c=>bin.readFloatLE(coord+12*v+4*c));
      assert.ok(Math.hypot(...vertex.map((n,k)=>n-actual[k]))<.001);
      return actual;
    });
    const [x,y,z]=[0,1,2].map(c=>(p[0][c]+p[1][c]+p[2][c])/3);
    assert.ok(Math.abs(bundParkingFloor(x,z,site.apron.streetY)-y)<.001);
  }
});

test('a GT3 turns from the northbound Bund carriageway into the parking aisle and reverses out', () => {
  const {main,graph} = loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
  main.local = graph;
  main.addLandmarkPlaces([bundParkingPlace]);
  const arrival = main.places.find(p => p.id === bundParkingPlace.id);
  assert.equal(arrival.road,'bund-lujiazui');
  const road = main.road(arrival.road);
  const drive = new CityDriveCourse(main,{road:road.id,s:786});
  const axles = {wheelbase:2.46,rearZ:1.18,rearHalfTrack:.78};
  const race = new RaceState(drive,[cars.find(c=>c.id==='gt3')],[axles],drive,drive);
  const p = race.player;
  Object.assign(p,startingPose(road,786,-14.8,axles));
  p.heading+=Math.PI;
  p.oppositeRoad=road;
  const path=[[-784,-984],[-779,-991.6],[-772,-999],[-767.73,-1004.81],[-762,-1011],[-757.27,-1016.1],
    bundParkingToWorld(4.7,-19.8),bundParkingToWorld(5.7,-15.2),bundParkingToWorld(5.6,-9),bundParkingToWorld(5.6,4)];
  function follow(points, reverse) {
    const tolerance=reverse?2.1:1.2;
    for (const [x,z] of points) {
      for (let i=0; Math.hypot(x-p.x,z-p.z)>tolerance && i<900; i++) {
        const steer=steerToward(p,{x,z});
        race.drivePlayer(1/90,reverse?{reverse:p.speed> -2.1}:{gas:p.speed<2.8},false,steer);
      }
      assert.ok(Math.hypot(p.x-x,p.z-z)<=tolerance,'could not reach '+[x,z]);
    }
  }
  follow(path,false);
  assert.equal(drive.name(p.d),'外滩停车库');
  p.speed=0;
  follow(path.slice(0,-1).reverse(),true);
  assert.equal(bundParkingRoomName(p.x,p.z),'');
  assert.ok(drive.name(p.d).includes('中山东'));
});

test('a camera under the viewing deck cannot see through its ceiling', ()=>{
  const [x,z]=bundParkingToWorld(5.5,4);
  const camera=new Vector3(x,9,z),focus=new Vector3(x,1.8,z);
  assert.equal(limitBundParkingCamera(camera,focus),true);
  assert.ok(camera.y>2 && camera.y<3.69);
  const above=new Vector3(x,8,z);
  limitBundParkingCamera(above,new Vector3(x,5.8,z));
  assert.equal(above.y,8);
});

test('a body that fits the flared throat clears the threshold, while a tall or wide body stops before it clips', ()=>{
  const drive={active:{id:'bund-lujiazui'},project:()=>({d:0,lane:0})};
  const mid=(site.opening[0]+site.opening[1])/2;
  function pass(doorOffset,height,width) {
    const a=bundParkingToWorld(-3,mid+doorOffset),b=bundParkingToWorld(2,mid+doorOffset);
    const heading=Math.atan2(b[0]-a[0],a[1]-b[1]);
    const previous={x:a[0],z:a[1],heading};
    const r={x:b[0],z:b[1],heading,car:{width,length:2.2,height}};
    return resolveBundParking(drive,r,previous);
  }
  assert.equal(pass(0,1.89,1.95),0);
  assert.equal(pass(0,1.91,1.95),1);
  assert.equal(pass(-2.68,1.34,2.06),1);
});

test('the X2 can hover through the mouth below the bar, and is blocked above its posted clearance', ()=>{
  const craft=cars.find(c=>c.id==='xpeng-x2'),mid=(site.opening[0]+site.opening[1])/2;
  const points=[bundParkingToWorld(-20,mid),bundParkingToWorld(16,mid)];
  const course=new Course({points,stages:[[0,'外滩停车库进口']]});
  const walls=new StreetAcoustics();
  addSurveyedWalls(walls,[{id:'bund-parking'}]);
  const forward=new Vector3(points[1][0]-points[0][0],0,points[1][1]-points[0][1]).normalize();
  function run(clearance) {
    const race=new RaceState(course,[craft],[null]),p=race.player;
    [p.x,p.z]=bundParkingToWorld(-6,mid);
    p.heading=Math.atan2(forward.x,-forward.z);
    p.flight.landed=false;
    p.flight.y=site.floor+clearance-craft.height;
    for(let i=0;i<142;i++) p.flight.step(p,course,{walls},{gas:true},0,1/60);
    const start=bundParkingToWorld(0,mid);
    return (p.x-start[0])*forward.x+(p.z-start[1])*forward.z;
  }
  assert.ok(run(site.portal.clearance-.06)>2);
  assert.ok(run(site.portal.clearance+.04)<0);
});
