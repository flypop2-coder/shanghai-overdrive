import {columnIndex} from './road-clearance-probe.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {DoubleSide,MeshBasicMaterial} from 'three';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {CityDriveCourse} from '../src/city-network.js';
import {connectedPlan} from '../src/connected-junctions.js';
import {drawRoad} from '../src/route-scene.js';
import {portalOpenings,openCutContains} from '../src/portal-terrain.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {RaceState} from '../src/physics.js';
import {createTestAutopilot} from '../src/test-autopilot.js';
import {startingPose} from '../src/steering.js';
import {cars} from '../src/ui.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import crowns from '../tools/surveys/xinjian-crowns.json' with {type:'json'};

const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
main.local=graph;
const north='xinjian-hongkou',south='xinjian-pudong',ramp='xinjian-dongyuhang';
const roads=[north,south,ramp].map(id=>main.road(id));
const street=way=>{
  const i=graph.data.edges.findIndex(e=>graph.data.ways[e[2]][0]===way);
  assert.ok(i>=0,'missing street '+way);
  return 'local-'+i;
};

test('Xinjian has separate directed tubes, a west-bank entry and no unfinished exit',()=>{
  const joins=[[north,11428138293,1881511482],[south,1584759584,624646145],[ramp,475864334,null]];
  const walls=new StreetAcoustics();
  for(const [id,first,last] of joins){
    const road=main.road(id),{data}=road,pass=data.underpasses[0];
    assert.deepEqual(graph.mainPorts.get(id).map(p=>graph.data.nodes[p.node][2]),[first,last].filter(Boolean));
    assert.ok(!main.canNavigate(id,80,20));
    assert.ok(!data.sourceWayIds.includes(1541333131));
    assert.equal(road.trafficLane(145,true),null);
    if(id!==ramp){
      assert.equal(road.carriageway(220).forward,2);
      assert.deepEqual(road.roadEdges(200),[-3.75,3.75]);
      assert.equal(data.xinjian.shield[1]-data.xinjian.shield[0],1038);
    }
    const cuts=portalOpenings(road);
    walls.addTunnels(road,s=>road.roadEdges(s));
    // A cut owns both of its edges. Test each exact boundary as well
    // as non-coincident samples on both sides of the headwall.
    for(const s of [pass.start,pass.covered[0],...(id===ramp?[]:[pass.covered[1],pass.end])]){
      const p=road.at(s);
      assert.ok(openCutContains(cuts,p.x,p.z));
    }
    for(let s=1.013;s<road.length-1;s+=1.1){
      const p=road.at(s),y=p.y;
      assert.ok(Math.abs(road.point(s+1).y-y)<.063,'grade '+[id,s]);
      const [a,b]=pass.covered;
      const inBox=s>a&&s<b;
      assert.equal(openCutContains(cuts,p.x,p.z),s>pass.start&&s<pass.end&&!inBox);
      if(inBox && s>a+1 && s<b-1) {
        assert.ok(walls.insideTunnel(p.x,y+1.6,p.z));
        assert.ok(!walls.insideTunnel(p.x,y+4.66,p.z));
      }
    }
  }
  const a=main.road(ramp),b=main.road(south);
  const end=a.point(a.length),join=b.point(a.data.to.s);
  assert.ok(Math.hypot(end.x-join.x,end.y-join.y,end.z-join.z)<.004);
  assert.equal(main.exitsAt(north,1847,180).length,0);
  for(const [x,z] of crowns){
    const hit=graph.nearest(x,z,{radius:20,y:0});
    if(!hit)continue;
    const p=hit.road.at(hit.s),e=hit.road.roadEdges(hit.s);
    assert.ok(Math.hypot(x-p.x,z-p.z)>Math.max(-e[0],e[1])+.3);
  }
});

test('both wheel tracks and the central roof envelope clear all five mouths and the streets beside them',t=>{
  const m=new MeshBasicMaterial({side:DoubleSide});
  const mats={road:m,solid:m,tunnelLens:m,tunnelSign:m,canopyPane:m};
  const groups=[];
  for(const road of roads){
    const plan=connectedPlan(main,road);
    for(let s=0;s<road.length;s+=240)
      groups.push(drawRoad(road,s,Math.min(road.length,s+240),mats,plan,false,false));
  }
  const block=shoreModel('dongyuan',false);
  t.after(()=>{
    for(const group of groups)group.traverse(o=>o.geometry?.dispose());
    m.dispose();block.release();
  });
  const probe=columnIndex([...groups,block.group]);
  const ways=[145007025,1255166890,1255166891,71316417,964451989,83429676,40784465,1298335697,1108464058,958766049];
  for(const r of [...roads,...ways.map(id=>main.road(street(id)))])
    for(let s=.15;s<r.length;s+=.31)
      for(let j=0;j<r.carriageway(s).forward;j++)
        for(const w of [-1,0,1])probe(r.at(s,r.trafficLane(s,false,j)+w),r,s);
});

test('normal driving physics completes both crossings, both Pudong forks and the Dongyuhang merge',()=>{
  const axles={wheelbase:2.75,rearZ:1.37,frontHalfTrack:.84,rearHalfTrack:.86},dt=1/60;
  for(const [id,s,way,finish] of [[north,138,1255166890,44],[south,17,71316417,77],
    [south,17,964451988,10],[ramp,15,71316417,72]]){
    const destination={road:street(way),s:finish};
    const drive=new CityDriveCourse(main,{road:id,s},destination);
    const race=new RaceState(drive,[cars.find(c=>c.id==='812')],[axles],drive);
    const spawn=drive.departure(),pilot=createTestAutopilot(race);
    Object.assign(race.player,startingPose(drive,spawn.s,spawn.lane,axles),{heading:spawn.heading});
    const seen=new Set();
    let bottom=0;
    for(let i=0;i<230/dt;i++){
      race.step(dt,pilot.inputs(dt),false);
      seen.add(drive.active.id);
      bottom=Math.min(bottom,race.player.road.y);
      if(i%4===0&&drive.navigation().left<3&&race.player.speed===0)break;
    }
    assert.ok(bottom< -25);
    assert.ok(seen.has(id));
    if(id===ramp)assert.ok(seen.has(south));
    assert.equal(drive.active.id,destination.road);
    assert.equal(race.hits,0);
    assert.ok(drive.navigation().left<2.6);
    assert.equal(race.player.speed,0);
  }
});
