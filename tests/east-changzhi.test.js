import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {CityDriveCourse} from '../src/city-network.js';
import {RaceState} from '../src/physics.js';
import {startingPose} from '../src/steering.js';
import {createTestAutopilot} from '../src/test-autopilot.js';
import {cars} from '../src/ui.js';
import {signalAspect} from '../src/traffic-signal-phases.js';
import {crossingZones,crossingRoom} from '../src/street-crosswalks.js';
import {laneIndications,laneSigns,walkIndication,walkTimings} from '../src/changzhi-indicators.js';
import {changzhiAxes,changzhiWay,officeDrive,officeLoop} from '../src/changzhi-road.js';
import {magnoliaStops} from '../src/magnolia-site.js';
import {lionStop} from '../src/changzhi-site.js';
import {lesterStop} from '../src/lester-site.js';
import {hotelWay,hotelIn,hotelOut,withHotelApproach} from '../src/w-drive.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {columnIndex} from './road-clearance-probe.js';

const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
main.local=graph;
const stops=[...magnoliaStops,lionStop,lesterStop];
main.addLandmarkPlaces(stops);
const {nodes,edges,ways,interiorJunctions}=graph.data;
const neighborhood=edges.flatMap(([a,b,w],i)=>changzhiAxes.has(ways[w][0]) ||
  [hotelWay,168993860,1533388568,145007007,145007009,145007012,145007015,53672341,176150317].includes(ways[w][0])?[i]:[]);
function point(way,node,s){
  const i=neighborhood.find(i=>ways[edges[i][2]][0]===way&&nodes[edges[i][0]][2]===node);
  assert.notEqual(i,undefined,'missing street segment '+[way,node]);
  const road='local-'+i;
  assert.ok(s>=0&&main.road(road).length>=s,[way,node,s].join());
  return {road,s};
}
const north=point(71521593,1584371232,72),south=point(71521593,1881511536,13);
const hotel=point(hotelWay,hotelIn,60),office=point(officeLoop,12246203040,34);

test('two independent drop-offs leave the public network intact and through drivers stay on Lüshun Road',()=>{
  assert.equal(withHotelApproach(graph.data),graph.data);
  const drive=main.road(hotel.road);
  assert.ok(Math.abs(drive.length-132.71)<.03);
  assert.equal(drive.carriageway(60).opposing,0);
  for(const [leg,node]of [[north,hotelIn],[south,hotelOut]]){
    const row=interiorJunctions[Number(leg.road.slice(6))].find(([i])=>nodes[i][2]===node);
    assert.ok(row);
    const [x,z]=nodes[row[0]],p=main.road(leg.road).at(row[1]);
    assert.ok(Math.hypot(p.x-x/10,p.z-z/10)<.09);
  }
  for(const [a,b]of [[north,south],[south,north]]){
    const legs=main.path(a,b).legs.map(l=>l.road);
    assert.deepEqual(legs,[a.road,b.road]);
  }
  const entrance=point(officeDrive,12246203038,10);
  for(const [a,b]of [[hotel,office],[office,hotel]])
    assert.ok(main.path(a,b).legs.some(l=>l.road===entrance.road));
});

test('Lüshun gantries follow the carriageway, the boarding island never steals a motor lane',()=>{
  for(const s of laneSigns){
    const up=laneIndications(s,1),down=laneIndications(s,-1);
    assert.deepEqual(up.map(l=>l.open),[false,false,true,true]);
    for(const [i,lane]of up.entries()){
      assert.equal(lane.centre,down[i].centre);
      assert.notEqual(lane.open,down[i].open);
      if(i)assert.ok(lane.centre-up[i-1].centre>3);
    }
  }
  for(let s=266;s<367;s+=.35){
    const section=changzhiWay(53672154).section(s);
    const {cycle,right}=section;
    assert.ok(cycle.left>right+1 && cycle.right-cycle.left>2.8);
    assert.ok(section.forward>=2);
  }
});

test('all 15 crossings have traffic yielding zones and synchronize with the parallel phase',()=>{
  assert.equal(walkTimings.length,15);
  const controlled=new Set();
  for(const i of neighborhood){
    const road=main.road('local-'+i);
    for(const {stripe:{x,z},from,to} of crossingZones(road)){
      const mark=walkTimings.find(({a,b})=>x===(a[0]+b[0])/2&&z===(a[1]+b[1])/2);
      if(!mark)continue;
      controlled.add(mark);
      for(const sign of [-1,1]){
        const station=sign>0?from-13:to+13;
        if(station<0||station>road.length)continue;
        const wait=crossingRoom(road,station,sign,10,85,{x,z,y:.14});
        assert.ok(wait>=0&&wait<8);
        assert.ok(crossingRoom(road,station,sign,10,85,{x,z,y:6})>wait);
      }
    }
  }
  assert.equal(controlled.size,walkTimings.length);
  for(const mark of walkTimings){
    const states=new Set();
    for(let t=0;t<136;t+=.25){
      const state=walkIndication(mark,t);
      states.add(state);
      if(state)assert.equal(signalAspect(t,mark.phase,mark.plan),'green');
    }
    assert.equal(states.size,3);
    if(mark.index===0){
      assert.equal(walkIndication(mark,9.99-mark.phase),0);
      assert.equal(walkIndication(mark,10-mark.phase),1);
    }
  }
});

test('street furniture, platform, gate structures and both canopies stay outside the driving clearance',t=>{
  const models=['changzhi','magnolia'].map(key=>shoreModel(key,true));
  t.after(()=>models.forEach(model=>model.release()));
  const probe=columnIndex(models.map(m=>m.group),{instances:true,requireAsphalt:false,minHeight:.033});
  let samples=0;
  for(const i of neighborhood){
    const r=main.road('local-'+i);
    for(let s=.07;s<r.length;s+=.42){
      const mid=r.at(s);
      if(mid.x< -570||mid.x>62||mid.z< -3168||mid.z> -2540)continue;
      const [l,h]=r.roadEdges(s);
      for(const fraction of [0,.11,.29,.43,.57,.71,.89,1]){
        const u=l+.28+(h-l-.56)*fraction;
        probe(r.at(s,u),r,s);
        samples++;
      }
    }
  }
  assert.ok(samples>70000);
});

function trips(){
  const routes=[];
  const connect=(inputs,outputs)=>{
    for(const a of inputs)for(const b of outputs)if(a.road!==b.road)routes.push([a,b]);
  };
  const west=point(168993867,677806641,148),east=point(1068447146,8797267169,43);
  const lüshun=point(39688861,8797267170,38),toWest=point(53672154,8797267173,122);
  const mall=point(35422924,1883249757,15),shangqiu=point(39688890,8797267173,60);
  const westbound=point(53672154,8797267176,155),turn=point(35422924,475858456,144);
  const xinjian=point(145007013,1584759450,101),inbound=point(177714722,1584759466,13);
  const outside=point(1533388566,8797267180,176),eastBund=point(168993860,475862343,67);
  const westBund=point(1068447144,1881391098,31);
  const at=(p,s)=>({...p,s});
  connect([west,lüshun,north,toWest],[at(east,68),point(53672154,8797267170,55),lüshun,at(north,67)]);
  connect([mall,shangqiu,westbound],[at(turn,60),at(toWest,57),at(shangqiu,52)]);
  connect([turn,xinjian,inbound,outside],[point(35422924,1584759457,70),at(westbound,52),
    point(1533388567,475863077,51),point(145007013,8797267177,53)]);
  connect([south,eastBund,westBund],[at(eastBund,68),at(south,12),at(westBund,34)]);
  const places=stops.map(s=>main.places.find(p=>p.id===s.id));
  connect([east,at(westbound,91),at(mall,14),at(toWest,131),at(shangqiu,47),at(south,51),at(inbound,23),
    at(outside,170),at(xinjian,100),at(turn,197),at(eastBund,81),point(168993860,12246203038,44),at(west,153)],places);
  connect(places,places);
  return routes;
}

test('drive the four junctions and named arrivals in the North Bund in both pilot modes',()=>{
  const axle={wheelbase:2.75,rearZ:1.37,frontHalfTrack:.84,rearHalfTrack:.86},dt=1/60;
  const car=cars.find(c=>c.id==='812');
  const routes=trips();
  assert.ok(routes.length>=200);
  for(const [from,to]of routes)for(const fast of [false,true]){
    const drive=new CityDriveCourse(main,from,to);
    const race=new RaceState(drive,[car],[axle],drive);
    const spawn=drive.departure(),pilot=createTestAutopilot(race);
    Object.assign(race.player,startingPose(drive,spawn.s,spawn.lane??0,axle),{heading:spawn.heading});
    for(let j=0;j<150/dt;j++){
      race.step(dt,pilot.inputs(dt,fast),false);
      if(j%4===0&&drive.navigation().left<3&&race.player.speed===0)break;
    }
    const message=[from.road,from.s,to.road,to.s,fast,drive.navigation().left].join();
    assert.equal(drive.active.id,to.road,message);
    assert.equal(race.hits,0,message);
    assert.equal(race.player.speed,0,message);
    assert.ok(drive.navigation().left<2.6,message);
  }
});
