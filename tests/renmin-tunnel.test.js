import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {DoubleSide,MeshBasicMaterial} from 'three';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {CityDriveCourse} from '../src/city-network.js';
import {connectedPlan} from '../src/connected-junctions.js';
import {drawRoad} from '../src/route-scene.js';
import {portalOpenings,openCutContains} from '../src/portal-terrain.js';
import {signalStops} from '../src/traffic-signal-stops.js';
import {onObservedJunction} from '../src/district-junction-survey.js';
import {puchengJunction} from '../src/renmin-junction.js';
import {crossingZones,crossingRoom} from '../src/street-crosswalks.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {RaceState} from '../src/physics.js';
import {createTestAutopilot} from '../src/test-autopilot.js';
import {startingPose} from '../src/steering.js';
import {cars} from '../src/ui.js';
import {columnIndex} from './road-clearance-probe.js';
import survey from '../tools/surveys/renmin-ways.json' with {type:'json'};
import joins from '../tools/surveys/renmin-joins.json' with {type:'json'};

const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
main.local=graph;
const E='renmin-pudong',W='renmin-puxi',A='renmin-henan-in',B='renmin-henan-out',
  C='renmin-pucheng',R='renmin-ring',N='lujiazui-ring-north',X='xinjian-hongkou',
  F='huaihai-east',S='lujiazui-ring-south';
const routes=[E,W,A,B,C,R];
const road=id=>main.road(typeof id==='number'?'local-'+id:id);

test('Renmin Road has two distinct bores, two surface ramps and a two-stage Pudong fork',()=>{
  assert.match(survey.source,/OpenStreetMap/);
  assert.deepEqual([...main.roads.keys()].filter(k=>main.road(k).data.renmin),routes);
  for(const id of routes){
    const r=road(id),t=r.data.underpasses[0],cuts=portalOpenings(r);
    const [entry,exit]=t.covered;
    const sources=r.data.sourceWayIds.map(k=>survey.ways[k]);
    assert.ok(sources.every(Boolean));
    for(let i=1;i<sources.length;i++)assert.equal(sources[i-1].nodes.at(-1),sources[i].nodes[0]);
    assert.equal(r.data.navigationOneway,true);
    assert.equal(t.clearance,4.5);
    if(id===E||id===W){
      assert.ok(Math.abs(t.end-t.start-2358.5)<19);
      assert.ok(r.at((entry+exit)*.5).y< -30);
    }
    for(let s=1.25;s<r.length;s+=2.413){
      const p=r.at(s);
      assert.ok(Math.abs(p.grade)<.067,id+' '+s);
      assert.equal(openCutContains(cuts,p.x,p.z),s>t.start&&s<entry||s>exit&&s<t.end);
      assert.equal(r.carriageway(s).opposing,0);
    }
    assert.ok((id===R)===(cuts.length===0));
  }
  for(const [id,key,dest]of [[A,'to',E],[B,'from',W],[C,'from',E],[R,'from',C],[R,'to',N]]){
    const r=road(id),link=r.data[key],p=r.at(key==='from'?0:r.length),q=road(dest).at(link.s);
    assert.equal(link.route,dest);
    assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.07);
  }
});

test('all five underground openings join both end profiles at matching positions',()=>{
  let n=0;
  for(const [id,{open,ends}] of Object.entries(joins)){
    const r=road(id);
    for(const [a,b,side] of open){
      assert.ok(a>=0&&a<b&&b<=r.length+.002&&Math.abs(side)===1);
      assert.ok([a,b].every(s=>r.at(s).y< -6));
    }
    for(const [s,tip,a,b] of ends){
      const span=open.find(([lo,hi])=>lo===s||hi===s);
      const p=r.at(s,r.roadEdges(s)[1]*span[2]);
      assert.ok(Math.hypot(p.x-b[0],p.y-b[1],p.z-b[2])<.002);
      assert.ok(Math.abs(a[1]-b[1])<.09);
      assert.ok(Math.hypot(a[0]-b[0],a[2]-b[2])<.6);
      assert.equal(a[3]*b[3]+a[4]*b[4]<0,tip);
      n++;
    }
  }
  assert.equal(n,10);
});

test('both decks, all ramps, the Ring and parallel streets clear the visible structures',()=>{
  const m=new MeshBasicMaterial({side:DoubleSide});
  const mats={road:m,solid:m,tunnelLens:m,tunnelSign:m,canopyPane:m,districtSignals:m};
  const groups=[];
  for(const id of [...routes,N,S]){
    const r=road(id),plan=connectedPlan(main,r);
    for(let s=0;s<r.length;s+=240)groups.push(drawRoad(r,s,Math.min(s+240,r.length),mats,plan));
  }
  const models=['dongchang-portal','huangpu-portal'].map(id=>shoreModel(id,false));
  for(const {group,setNight}of models){
    setNight(true);setNight(false);groups.push(group);
  }
  const probe=columnIndex(groups,{instances:true});
  for(const k of [...routes,N,S,31,2753,2756,3095,53643,53644,540,1302,772,2361,2633,2634,2635,674,675,673,2757]){
    const r=road(k);
    for(let s=.12;s<r.length;s+=.617){
      const [l,h]=r.roadEdges(s);
      for(const f of [0,.18,.39,.5,.61,.82,1])
        probe(r.at(s,l+.17+f*(h-l-.34)),r,s);
    }
  }
  for(const model of models)model.release();
  m.dispose();
});

test('the four-way Pucheng junction uses six pedestrian spans and one stop per incoming arm',()=>{
  const seen=new Set();
  for(const id of [2756,1302,2177,1088,2753,53643]){
    const r=road(id);
    for(const {stripe,from,to} of crossingZones(r)){
      const {x,z}=stripe;
      const i=puchengJunction.crossings.findIndex(([a,b])=>x===(a[0]+b[0])/2&&z===(a[1]+b[1])/2);
      if(i<0)continue;
      seen.add(i);
      for(const sign of [-1,1]){
        const s=sign>0?from-14:to+14;
        if(s<0||s>r.length)continue;
        const limit=crossingRoom(r,s,sign,8,40,{x,z,y:.12});
        assert.ok(limit>=0&&limit<10);
        assert.ok(crossingRoom(r,s,sign,8,40,{x,z,y:6})>limit);
      }
    }
  }
  assert.equal(seen.size,6);
  assert.equal(road(2756).carriageway(8).forward,4);
  assert.equal(road(772).carriageway(50).forward,2);
  assert.ok(onObservedJunction(918,-884));
  for(const [i,s,sign,phase] of [[2756,8.6,1,2],[1302,83.1,1,36],[2177,13.91,-1,2],[1088,8.14,-1,36]]){
    assert.ok(signalStops(road(i)).some(m=>Math.abs(m.s-s)<.1&&m.sign===sign&&m.phase===phase));
  }
  assert.equal(signalStops(road(1089)).length,0);
});

test('a driven 812 reaches both banks, the Ring and Xinjian in normal and fast mode',()=>{
  const axle={wheelbase:2.75,rearZ:1.37,frontHalfTrack:.84,rearHalfTrack:.86};
  const moves=[[E,58,2756,26],[A,19,2756,20,E],[W,17,F,1155],[W,15,B,292],
    [W,15,2359,54,B],[W,38,3178,12,B],[A,14,N,407,E,C,R],[A,6,X,504,E,C,R,N],
    [E,12,53644,8,C],[E,22,53645,28,C],[E,161,X,720,C,R,N],
    [A,101,C,493,E],[3284,28,E,400],[2757,6,A,198],[2753,1,W,283],
    [C,172,R,238],[R,71,N,422],[R,300,X,366,N],[C,48,53644,8],
    [2753,12,F,1138,W],[3284,1,2756,24],[2757,5,X,533,A,E,C,R,N],
    [W,16,2359,96,B],[W,123,3178,10,B],[E,21,C,486],[A,12,C,456,E]];
  for(const [f,s,t,end,...via]of moves)for(const fast of [false,true]){
    const id=road(t).id;
    const drive=new CityDriveCourse(main,{road:road(f).id,s},{road:id,s:end});
    const race=new RaceState(drive,[cars.find(c=>c.id==='812')],[axle],drive);
    const spawn=drive.departure(),pilot=createTestAutopilot(race),seen=new Set();
    Object.assign(race.player,startingPose(drive,spawn.s,spawn.lane??0,axle),{heading:spawn.heading});
    for(let i=0;i<320*60;i++){
      race.step(1/60,pilot.inputs(1/60,fast),false);
      seen.add(drive.active.id);
      if(i%4===0&&drive.navigation().left<3&&race.player.speed===0)break;
    }
    const what=[f,t,fast,...seen].join(' ');
    for(const leg of via)assert.ok(seen.has(leg),what);
    assert.equal(drive.active.id,id,what);
    assert.equal(race.hits,0,what);
    assert.equal(race.player.speed,0,what);
    assert.ok(drive.navigation().left<2.6,what);
  }
});
