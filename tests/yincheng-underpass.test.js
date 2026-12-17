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
import {shoreModel} from '../src/pujiang-waterfront.js';
import {RaceState} from '../src/physics.js';
import {createTestAutopilot} from '../src/test-autopilot.js';
import {startingPose} from '../src/steering.js';
import {cars} from '../src/ui.js';
import {streetLane} from '../src/street-traffic-lanes.js';
import {dogWalkStrip} from '../src/street-dog-walkers.js';
import {yinchengTrees} from '../src/approach-trees.js';
import {concourse,ifcGate} from '../src/financial-passage.js';
import {centuryGallery} from '../src/century-gallery.js';
import {riverStops} from '../src/pujiang-sites.js';
import district from '../dist/assets/shanghai/districts.json' with {type:'json'};
import survey from '../tools/surveys/yincheng-underpass.json' with {type:'json'};

const assets=new URL('../dist/assets/',import.meta.url);
const {main,graph}=loadNetwork(fileURLToPath(assets));
main.local=graph;
main.addLandmarkPlaces(riverStops);
const B='bund-lujiazui',N='yincheng-north',S='yincheng-south',
  P='xinjian-pudong',E='xinjian-dongyuhang';
const roads=[N,S].map(k=>main.road(k));
function edge(way,last=false){
  const match=e=>graph.data.ways[e[2]][0]===way;
  const i=last?graph.data.edges.findLastIndex(match):graph.data.edges.findIndex(match);
  assert.ok(i>=0,'missing street '+way);
  return 'local-'+i;
}
const surfaceWays=[964451987,964451984,964451988,8793482,164957797,83429676,964451989,1211152323,164957808];
const local=[...new Set(surfaceWays.flatMap(id=>[edge(id),edge(id,true)]))].map(id=>main.road(id));

test('Middle Yincheng retains all four street nodes, separate portals and directed approaches',()=>{
  const walls=new StreetAcoustics();
  for(const [id,way,finish,ends]of [[N,71316424,71316426,[848698010,495771069]],[S,71316421,71316407,[84466494,848697997]]]){
    const r=main.road(id),tube=r.data.underpasses[0],[a,b]=tube.covered;
    assert.deepEqual(graph.mainPorts.get(id).map(p=>graph.data.nodes[p.node][2]),ends);
    for(const [s,[x,z]]of [[0,survey.ways[way].xy[0]],[r.length,survey.ways[finish].xy.at(-1)]]){
      const p=r.point(s);
      assert.ok(Math.hypot(p.x-x,p.z-z)<.02);
    }
    const cuts=portalOpenings(r);
    walls.addTunnels(r,s=>r.roadEdges(s));
    assert.equal(main.exitsAt(id,(a+b)/2,(b-a)/2).length,0);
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
  for(const r of roads){
    assert.ok(!main.canNavigate(r.id,r.length,0));
    assert.ok(approaches.some(o=>o.road===r&&o.from===0&&o.to===r.length));
    // The IFC foot passage runs underneath both open approaches.
    const q=graph.closest(r.id,320,ifcGate[1],0,r.length);
    const p=r.at(q.s);
    assert.ok(Math.abs(p.z-ifcGate[1])<3.2);
    assert.ok(p.y-(concourse+3.87)>3.45);
  }
});

test('the deck, portal furniture, Century Gallery and adjacent lanes clear the vehicle envelope',t=>{
  const m=new MeshBasicMaterial({side:DoubleSide});
  const mats={road:m,solid:m,tunnelLens:m,tunnelSign:m,canopyPane:m,districtSignals:m};
  const groups=[],models=['ring','lake','passage','plazas','ifc'].map(id=>shoreModel(id,false));
  models.push(centuryGallery(district.streets,false));
  t.after(()=>{
    for(const group of groups)group.traverse(o=>o.geometry?.dispose());
    for(const model of models)model.release();
    m.dispose();
  });
  for(const r of roads){
    const plan=connectedPlan(main,r);
    for(let s=0;s<r.length;s+=240){
      const part=drawRoad(r,s,Math.min(r.length,s+240),mats,plan,false,false);
      part.traverse(o=>{
        if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
      });
      groups.push(part);
    }
  }
  const probe=columnIndex([...groups,...models.map(m=>m.group)],{instances:true,minHeight:.125});
  for(const r of [...roads,...local])for(let s=0+.05;s<r.length;s+=.19){
    const {opposing,forward}=r.carriageway(s);
    for(let j=-opposing;j<forward;j++)for(let x of [-1,-.6,0,.6,1])
      probe(r.at(s,r.trafficLane(s,j<0,j<0?-1-j:j)+x),r,s);
  }
});

test('the three lanes towards Huayuanshiqiao wait with the parallel service road',()=>{
  const r=main.road(S),[stop]=signalStops(r);
  assert.equal(signalStops(r).length,1);
  assert.ok(Math.abs(stop.s+11.27-r.length)<.01);
  assert.equal(r.carriageway(stop.s).forward,3);
  const front=local.filter(r=>r.data.osmWays.includes(964451984)).flatMap(signalStops)
    .find(m=>m.phase===38);
  const cross=signalStops(main.road(edge(1192341091,true))).find(m=>m.phase===4);
  assert.ok(front&&cross);
  for(let t=0;t<68;t+=.25){
    const green=m=>signalAspect(t,m.phase,m.plan)==='green';
    assert.equal(green(stop),green(front));
    assert.ok(!(green(stop)&&green(cross)));
  }
  for(let i=0;i<3;i++){
    const lane=r.trafficLane(stop.s,false,i);
    assert.ok(redLightDistance(r,stop.s-18,1,lane,0,4.6)<19);
    assert.equal(redLightDistance(r,stop.s-18,1,lane,34,4.6),Infinity);
  }
});

test('the ramps have no pedestrian strips or bicycle lanes even before the start of the cut',()=>{
  for(const r of roads){
    for(let cell=0;cell*104<r.length;cell++)for(const sign of [-1,1])
      assert.equal(dogWalkStrip(main,r,cell,sign),null);
    for(const s of [12,r.length/2,r.length-8]){
      assert.equal(streetLane(r,s,1,{kind:'bicycle',width:.62}),null);
      assert.ok(streetLane(r,s,1,{kind:'passenger',length:4.8,width:1.9}));
    }
  }
});

test('both lamp inventories and median trees stay outside all open carriageways',()=>{
  const positions=yinchengTrees.map(([x,z])=>[x,z]);
  assert.ok(positions.length>=40);
  const cells=new Map();
  for(const file of ['central','route']){
    const bytes=readFileSync(new URL('shanghai/'+file+'-street-lamps.bin',assets));
    const raw=decodeLampInventory(Uint8Array.from(bytes).buffer);
    for(const [key,rows] of raw.cells)cells.set(key,[...(cells.get(key)??[]),...rows]);
  }
  const lamps=registeredDistrictLamps({cells},main);
  const posts=[...lamps.cells.values()].flat().filter(p=>!p.underDeck&&p.y<=1&&
    p.x>=275&&p.x<=477&&p.z>=-1712&&p.z<=-1204);
  assert.ok(posts.length>20);
  for(const p of posts)positions.push([p.x,p.z]);
  for(const [x,z] of positions)for(const r of [...roads,...local]){
    const q=graph.closest(r.id,x,z,0,r.length);
    if(!q)continue;
    const p=r.at(q.s);
    if(p.y< -4.7)continue;
    assert.ok(Math.hypot(x-p.x,z-p.z)>r.roadEdges(q.s)[1]+.1,[r.id,q.s,x,z].join());
  }
});

test('the southbound Dongyuhang and Yincheng drive stays connected after opening the shorter Renmin crossing',()=>{
  const start={road:'waibaidu',s:430},finish={road:'local-121',s:14},via={road:E,s:30};
  const direct=main.path(start,finish);
  const first=main.path(start,via),last=main.path(via,finish);
  assert.equal(first.legs[0].from,430);
  assert.equal(first.legs[0].to,0);
  const legs=first.legs.concat(last.legs.slice(1)).filter(p=>!p.road.startsWith('local-'));
  assert.deepEqual(legs.map(l=>l.road),['waibaidu',E,P,S]);
  assert.ok(legs.slice(1).every(l=>l.to>l.from));
  const length=first.length+last.length;
  assert.ok(length>8650&&length<8800);
  assert.ok(direct.length<length);
  assert.deepEqual(direct.legs.filter(l=>l.road.startsWith('renmin-')).map(l=>l.road),
    ['renmin-henan-in','renmin-pudong']);
});

test('a car drives both approaches, the river crossing and both exits at the southern signal',()=>{
  const axle={wheelbase:2.75,rearZ:1.37,frontHalfTrack:.84,rearHalfTrack:.86},dt=1/60;
  const south=edge(1192341082,true),east=edge(803292728),ring=edge(1108464058);
  const moves=[[P,1930,south,130,S],[S,30,south,90],[edge(964451983),122,ring,75,N],
    [edge(1192341091,true),154,ring,65,N],[N,29,ring,75],[E,85,south,95,P,S],
    [P,1930,east,96,S],[S,20,east,125],[E,15.2,east,124.6,P,S],
    [N,16.5,'xinjian-hongkou',141.2,ring]];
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
