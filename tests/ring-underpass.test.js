import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DoubleSide,MeshBasicMaterial} from 'three';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {columnIndex} from './road-clearance-probe.js';
import {CityDriveCourse} from '../src/city-network.js';
import {connectedPlan,junctionApproaches} from '../src/connected-junctions.js';
import {drawRoad} from '../src/route-scene.js';
import {portalOpenings,openCutContains} from '../src/portal-terrain.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {signalStops,redLightDistance} from '../src/traffic-signal-stops.js';
import {signalAspect} from '../src/traffic-signal-phases.js';
import {decodeLampInventory,registeredDistrictLamps} from '../src/district-street-lamps.js';
import {onObservedJunction} from '../src/district-junction-survey.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {RaceState} from '../src/physics.js';
import {createTestAutopilot} from '../src/test-autopilot.js';
import {startingPose} from '../src/steering.js';
import {cars} from '../src/ui.js';
import trees from '../tools/surveys/ring-approach-crowns.json' with {type:'json'};
import survey from '../tools/surveys/ring-underpass.json' with {type:'json'};

const assets=new URL('../dist/assets/',import.meta.url);
const {main,graph}=loadNetwork(fileURLToPath(assets));
main.local=graph;
const B='bund-lujiazui',X='xinjian-hongkou',N='lujiazui-ring-north',S='lujiazui-ring-south',
  W='lujiazui-ring-dongtai',D='lujiazui-ring-xinjian';
const roads=[N,S,D,W,X,B].map(k=>main.road(k));
function edge(way,last=false){
  const match=e=>graph.data.ways[e[2]][0]===way;
  const i=last?graph.data.edges.findLastIndex(match):graph.data.edges.findIndex(match);
  assert.ok(i>=0,'missing street '+way);
  return 'local-'+i;
}
const surfaceWays=[1255166877,1192417715,289722805,40784677,1292578237,40784418,666886089,
  10211715,40784417,1192417731,1192417714,40784465,666886088,1298040499,166332793];
const local=[...new Set(surfaceWays.flatMap(id=>[edge(id),edge(id,true)]))].map(id=>main.road(id));
const lo=r=>r.id===B?11040:0,hi=r=>r.id===B?11610:r.id===X?378:r.length;

test('the Ring tubes retain their OSM mouths, legal directions and separated surface junctions',()=>{
  const walls=new StreetAcoustics();
  for(const [id,way,finish,ends]of [[N,71316437,83429674,[478379149,1777868877]],[S,71316455,71316429,[848698050,478379193]]]){
    const r=main.road(id),tube=r.data.underpasses[0],[a,b]=tube.covered;
    assert.deepEqual(graph.mainPorts.get(id).map(p=>graph.data.nodes[p.node][2]),ends);
    for(const [s,[x,z]]of [[0,survey.ways[way].xy[0]],[r.length,survey.ways[finish].xy.at(-1)]]){
      const p=r.point(s);
      assert.ok(Math.hypot(p.x-x,p.z-z)<.02);
    }
    const cuts=portalOpenings(r);
    walls.addTunnels(r,s=>r.roadEdges(s));
    // Only the northbound box accepts an underground merge. The ramp
    // ends here, so there is no reverse shortcut into the river crossing.
    const joins=main.exitsAt(id,(a+b)/2,(b-a)/2);
    assert.deepEqual(joins.map(n=>[n.s,...n.exits.map(e=>e.road)]),
      id===N?[[r.data.ringUnderpass.renminJoin,'renmin-ring']]:[]);
    if(id===N)assert.ok(!main.canNavigate('renmin-ring',joins[0].exits[0].s,0));
    for(const s of [tube.start,a,b,tube.end]){
      const p=r.at(s);assert.ok(openCutContains(cuts,p.x,p.z));
    }
    for(let s=.63;s<r.length;s+=.71){
      const p=r.at(s);
      assert.ok(Math.abs(p.grade)<.062);
      assert.equal(r.trafficLane(s,true),null);
      assert.equal(openCutContains(cuts,p.x,p.z),s>tube.start&&s<tube.end&&(s<a||s>b));
      if(s>a+1&&s<b-1){
        assert.equal(r.carriageway(s).forward,2);
        assert.ok(walls.insideTunnel(p.x,p.y+1.8,p.z));
        assert.ok(!walls.insideTunnel(p.x,.95,p.z));
      }
    }
  }
  const approaches=junctionApproaches(main,main.road(B));
  for(const id of [N,S,W,D]){
    const r=main.road(id);
    assert.ok(!main.canNavigate(id,r.length,0));
    assert.ok(approaches.some(o=>o.road===r&&o.from===0&&o.to===r.length));
    const p=main.path({road:id,s:r.length/2},main.places[0]);
    assert.ok(p.length>0&&p.legs[0].to>=p.legs[0].from);
  }
  for(const id of [W,D]){
    const r=main.road(id);
    for(const [s,target] of [[0,r.data.from],[r.length,r.data.to]]){
      const a=r.at(s),b=main.road(target.route).at(target.s);
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z,a.y-b.y)<.015);
    }
  }
});

test('all four mouths, both ramps and the Dongcheng gantry clear the connected motor lanes',t=>{
  const m=new MeshBasicMaterial({side:DoubleSide});
  const mats={road:m,solid:m,tunnelLens:m,tunnelSign:m,canopyPane:m,districtSignals:m};
  const groups=[],model=shoreModel('dongcheng',false);
  t.after(()=>{
    for(const group of groups)group.traverse(o=>o.geometry?.dispose());
    model.release();m.dispose();
  });
  for(const r of roads){
    const plan=connectedPlan(main,r);
    for(let s=lo(r);s<hi(r);s+=240){
      const part=drawRoad(r,s,Math.min(hi(r),s+240),mats,plan,false,false);
      part.traverse(o=>{
        if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
      });
      groups.push(part);
    }
  }
  const probe=columnIndex([...groups,model.group],{instances:true,minHeight:.125});
  for(const r of [...roads,...local])for(let s=lo(r)+.05;s<hi(r);s+=.19){
    const {opposing,forward}=r.carriageway(s);
    for(let j=-opposing;j<forward;j++)for(let x of [-1,-.6,0,.6,1])
      probe(r.at(s,r.trafficLane(s,j<0,j<0?-1-j:j)+x),r,s);
  }
});

test('Dongtai stop bars share their signal programme and the central turn remains paved',()=>{
  assert.ok(onObservedJunction(620,-980));
  assert.ok(!onObservedJunction(654,-1011));
  const directions=[main.road(B),main.road(edge(1255166881)),main.road(edge(1192417731))];
  const arms=directions.flatMap(r=>signalStops(r).filter(m=>r.id!==B||m.s>=11460&&m.s<=11540));
  assert.equal(arms.length,4);
  for(let t=0;t<68;t+=.25){
    const green=arms.map(m=>signalAspect(t,m.phase,m.plan)==='green');
    assert.equal(green[0],green[1]);assert.equal(green[2],green[3]);
    assert.ok(!(green[0]&&green[2]));
  }
  for(const r of directions.slice(1)){
    const m=signalStops(r)[0];
    assert.ok(redLightDistance(r,m.s-18,1,0,0,4.6)<19);
    assert.equal(redLightDistance(r,m.s-18,1,0,34,4.6),Infinity);
  }
});

test('repositioned street lights and additional crowns stay outside the running lanes',()=>{
  const bytes=readFileSync(new URL('shanghai/central-street-lamps.bin',assets));
  const lamps=registeredDistrictLamps(decodeLampInventory(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),main);
  const posts=[...lamps.cells.values()].flat().filter(p=>!p.underDeck&&p.y<=1.2&&
    p.x>=570&&p.x<=890&&p.z>=-1720&&p.z<=-915);
  assert.ok(posts.length>20&&trees.length>150);
  for(const [x,z]of [...trees,...posts.map(p=>[p.x,p.z])])for(const r of [...roads,...local]){
    const q=graph.closest(r.id,x,z,lo(r),hi(r));
    if(!q)continue;
    const p=r.at(q.s);
    if(p.y< -4.7)continue;
    assert.ok(Math.hypot(x-p.x,z-p.z)>r.roadEdges(q.s)[1]+.1,[r.id,q.s,x,z].join());
  }
});

test('the driving model completes both exit forks, the Ring turnaround and the surface routes',()=>{
  const axle={wheelbase:2.75,rearZ:1.37,frontHalfTrack:.84,rearHalfTrack:.86},dt=1/60;
  const east=edge(1298335697),south=edge(1192417731),port=edge(40784417),ring=edge(166332793);
  const moves=[[east,67,port,27,S],[east,125,B,11438,S,W],[south,85,ring,55,N],
    [south,92,X,460,N,D],[N,23,edge(1255166890),44,D,X],[S,13,B,11518,W],
    [B,11415,X,380,edge(1298040498),edge(1255166877),N,D],[N,416,ring,66],
    [S,215,port,32],[east,150,edge(40784465),155],[edge(666886088),50,ring,82],
    [B,11015,port,26,edge(10211715)],[B,11040,B,11542],
    [south,64,edge(289722804),67,edge(1192417715),edge(289722805)],
    [edge(1192417715),42,edge(289722804),64,edge(289722805)],
    [edge(40784677),15,edge(1217052980),9,edge(40784418)],
    [edge(40784677),79,edge(1196008695),27,edge(666886089),edge(1217052980)]];
  for(const [road,s,id,end,...via]of moves){
    const drive=new CityDriveCourse(main,{road,s},{road:id,s:end});
    const race=new RaceState(drive,[cars.find(c=>c.id==='812')],[axle],drive);
    const spawn=drive.departure(),pilot=createTestAutopilot(race),seen=new Set();
    Object.assign(race.player,startingPose(drive,spawn.s,spawn.lane,axle),{heading:spawn.heading});
    for(let i=0;i<230/dt;i++){
      race.step(dt,pilot.inputs(dt),false);
      seen.add(drive.active.id);
      if(i%4===0&&drive.navigation().left<3&&race.player.speed===0)break;
    }
    for(const leg of via)assert.ok(seen.has(leg),[road,id,leg].join());
    assert.equal(drive.active.id,id);
    assert.equal(race.hits,0);
    assert.ok(drive.navigation().left<2.6);
  }
});
