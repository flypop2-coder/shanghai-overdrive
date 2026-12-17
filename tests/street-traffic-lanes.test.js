import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {passengerVehicles} from '../src/street-passenger-models.js';
import {Course} from '../src/course.js';
import {streetLane,streetPose,overlapsTraffic,redLightDistance,nextTrafficRoad} from '../src/street-traffic-lanes.js';
const road=new Course({...JSON.parse(readFileSync(new URL('../dist/assets/track.json',import.meta.url))),id:'bund-lujiazui'});
const bus={kind:'bus',width:2.5,length:12,wheelbase:6.1},bike={kind:'bicycle',width:.62,length:1.77,wheelbase:1.03};
test('Bund cycles follow their kerb and the bus fits inside its surveyed running lane',()=>{
  for(const s of [35,90,150,250,420])for(const sign of [1,-1]){
    const v=streetLane(road,s,sign,bus),b=streetLane(road,s,sign,bike);
    assert.ok(v && b);
    assert.ok((b.offset-v.offset)*sign>.9);
    for(const [car,lane] of [[bike,b],[bus,v]]){
      const pose=streetPose(road,s,sign,car,lane.offset);
      assert.ok(lane.left<lane.offset-car.width/2 && lane.offset+car.width/2<lane.right);
      assert.ok(Math.cos(pose.heading-road.at(s).heading)*sign>.9);
    }
  }
});
test('public traffic respects road class, body clearance and driving direction',()=>{
  const mock=(name,width=9)=>({id:'local',length:150,name:()=>name,carriageway:()=>({forward:2,opposing:0}),roadEdges:()=>[-width/2,width/2],trafficLane:()=>width/4});
  assert.equal(streetLane(mock('延安高架路'),60,1,bike),null);
  assert.equal(streetLane(mock('北苏州路'),60,1,bus),null);
  assert.equal(streetLane(mock('华山路',4),60,1,bus),null);
  assert.equal(streetLane(mock('华山路'),60,-1,bus),null);
  assert.ok(streetLane(mock('北苏州路'),60,1,bike));
  assert.equal(streetLane({...mock('赛道'),id:'shanghai-circuit'},60,1,bike),null);
});
test('stop signals use the rendered junction clock, lane mark and front bumper',()=>{
  const j=road.bundSurvey.junctions.find(j=>j.signals && road.bundSurvey.stops.some(m=>m.junction===j.id && m.direction===1));
  const mark=road.bundSurvey.stops.find(m=>m.junction===j.id && m.direction===1);
  const [[s0,u0],[s1,u1]]=mark.points,mid=(s0+s1)/2,off=(u0+u1)/2;
  const phase=Math.round(j.s/10)%49;
  assert.ok(Math.abs(redLightDistance(road,mid-16,1,off,42-phase,bus.length)-10)<1e-7);
  assert.ok(redLightDistance(road,mid-16,1,off,10-phase,bus.length)>10);
});
test('bus collision geometry includes the rear overhang, and excludes an elevated deck',()=>{
  const a={x:0,z:0,road:{y:0},car:bus,heading:0},b={...a,car:bike,z:6.1};
  assert.ok(overlapsTraffic(a,b));
  assert.equal(overlapsTraffic(a,{...b,x:3}),false);
  assert.equal(overlapsTraffic(a,{...b,road:{y:7}}),false);
});
test('only connected legal exits with matching deck height and running direction continue traffic',()=>{
  const segment=(id,start,height)=>({id,length:75,name:()=>'华山路',data:{navigationOneway:true},
    roadEdges:()=>[-4,4],trafficLane:()=>2,carriageway:()=>({forward:2,opposing:0}),
    at:(s,offset)=>({x:offset,y:height,z:-start-s,heading:0})});
  const from=segment('a',0,0),other=segment('b',75,0),bridge=segment('over',75,6);
  const network={road:id=>({b:other,over:bridge})[id],exitsAt:()=>[{exits:[{road:'over',s:0},{road:'b',s:0}]}],
    path:()=>({legs:[{},{}],length:5})};
  assert.deepEqual(nextTrafficRoad(network,from,1,bus),{road:other,sign:1,s:0});
  assert.equal(nextTrafficRoad({...network,path:()=>({legs:[],length:Infinity})},from,1,bus),null);
});
test('both ends of a twelve metre bus clear the Bund kerb through the lane-count transition',()=>{
  const coach={...bus,length:12.82,width:2.59,wheelbase:7.21};
  for(let s=670;s<=730;s+=.5)for(const direction of [1,-1]){
    const lane=streetLane(road,s,direction,coach);
    if(!lane)continue;
    const p=streetPose(road,s,direction,coach,lane.offset),c=Math.cos(p.heading),q=Math.sin(p.heading);
    for(const end of [-.5,.5])for(const side of [-.5,.5]){
      const hit=road.project(p.x+end*coach.length*q+side*coach.width*c,p.z-end*coach.length*c+side*coach.width*q,s);
      const [left,right]=road.roadEdges(hit.d);
      assert.ok(hit.lane>=left && hit.lane<=right,'kerb at '+s+' m');
    }
  }
});

test('the entire passenger car clears the Bund kerbs and the opposing branch at the fork',()=>{
  for(const car of passengerVehicles)for(const sign of [1,-1])for(const index of [0,1,2]){
    for(let i=30;i<=7590;i+=i>=6650?1:10){
      const s=i/10,lane=streetLane(road,s,sign,car,index);
      if(!lane){
        assert.ok(sign<0 && !road.carriageway(s).opposing);
        continue;
      }
      const p=streetPose(road,s,sign,car,lane.offset);
      const sin=Math.sin(p.heading),cos=Math.cos(p.heading);
      for(const longitudinal of [-car.length/2,car.length/2])for(const side of [-car.widthWithMirrors/2,car.widthWithMirrors/2]){
        const hit=road.project(p.x+longitudinal*sin+side*cos,p.z-longitudinal*cos+side*sin,s);
        const [left,right]=road.roadEdges(hit.d);
        const divider=sign>0?road.parallelSection(hit.d)?.right:null;
        assert.ok(hit.lane>=Math.max(left,divider??left) && hit.lane<=right,car.id+' kerb at '+s+' m');
      }
    }
  }
});
