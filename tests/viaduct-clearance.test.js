import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {DoubleSide,Group,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {CityDriveCourse} from '../src/city-network.js';
import {addNanpuApproaches} from '../src/nanpu-approaches.js';
import {connectedPlan} from '../src/connected-junctions.js';
import {drawRoad,sideStreet} from '../src/route-scene.js';
import {Batch} from '../src/city-geometry.js';
import {deckHeight} from '../src/elevated-road-grades.js';
import {elevatedDeck,elevatedLanePaint} from '../src/elevated-road-paint.js';
import sections from '../tools/surveys/elevated-road-sections.json' with {type:'json'};

const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
main.local=graph;

test('Huangpu ramp and street projections keep the car on the selected level at driving speed',()=>{
  for(const [id,from,until] of [
    ['yanan-stonegate',264,489],['yanan-central',1960,2148],['yanan-east',2,88],
    ['lupu-eastbound',15,729],['lupu-westbound',9020,9602],['yanggao-south',4,375],
    ['local-4847',.8,9],['local-4608',.8,19],['local-4896',25,280],['local-4417',16,233],
    ['local-4610',12,121],['local-1852',42,162],['local-2466',15,137],['local-6718',26,133],
  ]){
    const road=main.road(id);
    for(const step of [.48,3.9]){
      const drive=new CityDriveCourse(main,{road:id,s:from});
      for(let s=from;s<Math.min(until,road.length-.1);s+=step){
        const [left,right]=road.roadEdges(s);
        const p=road.at(s,(left+right)/2);
        const q=drive.project(p.x,p.z,drive.location.s);
        assert.equal(drive.active.id,id,id+' at '+s);
        assert.ok(Math.abs(q.y-p.y)<.13,id+' height at '+s);
      }
    }
  }
});

test('the low end of the Luban viaduct and Nanpu piers clear the actual surface streets',()=>{
  const root=new Group();
  addNanpuApproaches(root,false);
  const road=main.road('lupu-eastbound');
  const materials=new Proxy({},{get:(o,k)=>o[k]??=new MeshBasicMaterial({side:DoubleSide})});
  root.add(drawRoad(road,40,245,materials,connectedPlan(main,road),false,false));
  root.updateMatrixWorld(true);
  const up=new Raycaster(new Vector3(),new Vector3(0,1,0),0,3.1);
  for(const id of [4847,4608,9236]){
    const r=graph.road('local-'+id);
    for(let s=.4;s<r.length;s+=.5){
      const n=r.carriageway(s).forward;
      for(let i=0;i<n;i++)for(const side of [-.9,0,.9]){
        const p=r.at(s,r.trafficLane(s,false,i)+side);
        up.ray.origin.set(p.x,p.y+.16,p.z);
        assert.equal(up.intersectObject(root,true).length,0,id+' at '+s);
      }
    }
  }
});

test('lane paint and opposing tile orders meet on realigned elevated decks',()=>{
  for(const way of [1231065645,1231065651,513082641,538432096,48687168,178489251]){
    const deltas=sections.ways[way][1],line=[];
    let x=0,z=0;
    for(let i=0;i<deltas.length;i+=2)line.push([x+=deltas[i]/5,z+=deltas[i+1]/5]);
    const a=elevatedDeck(way,line),b=elevatedDeck(way,line.toReversed()).reverse();
    assert.equal(a.length,b.length);
    const paint=new Batch();
    elevatedLanePaint(paint,way,a,.08);
    assert.ok(paint.p.length && paint.p.every(Number.isFinite));
    const mid=a[Math.floor(a.length/2)];
    assert.ok(paint.p.some((v,i)=>i%3===1 && Math.abs(v-mid.y-.024)<.002));
    for(let i=0;i<a.length;i++){
      const p=a[i],q=b[i];
      assert.ok(Math.hypot(p.left[0]-q.right[0],p.left[1]-q.right[1],p.y-q.y)<.001,String(way));
    }
    if(way===178489251)assert.equal(a[0].y,main.road('yanan-east').height(0));
  }
  const ramp=main.road('lupu-eastbound');
  for(const [a,b,way,u,v] of ramp.data.elevatedWayRuns.slice(0,3))
    for(let t=0;t<=1;t+=.05)assert.ok(Math.abs(ramp.height(a+(b-a)*t)-deckHeight(way,u+(v-u)*t))<.035);
});

test('Xizang frontage retains support under both tyres around the abutment',()=>{
  const road=graph.road('local-6718'),asphalt=new Batch();
  const axis=Array.from(road.distances,(_,i)=>[road.xy[i*2],road.xy[i*2+1]]);
  sideStreet(new Batch(),asphalt,[1,axis,road.width,0,0,73897668]);
  const up=new Raycaster(new Vector3(),new Vector3(0,1,0),0,.05);
  const mesh=asphalt.mesh(new MeshBasicMaterial({side:DoubleSide}));
  for(let s=2;s<road.length-2;s+=.5)for(const off of [-.94,.94]){
    const p=road.at(s,road.trafficLane(s,false)+off);
    up.ray.origin.set(p.x,p.y-.025,p.z);
    assert.ok(up.intersectObject(mesh).length>0,'missing asphalt at '+s);
  }
});
