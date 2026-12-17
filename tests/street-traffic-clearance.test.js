import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Course} from '../src/course.js';
import {CityNetwork} from '../src/city-network.js';
import {LocalStreetNetwork} from '../src/local-street-network.js';
import {streetLane,streetThroughLane,streetPose,terminalSetback,canMaterializeTraffic,mergeTrafficDistance} from '../src/street-traffic-lanes.js';

const asset=path=>JSON.parse(readFileSync(new URL('../dist/assets/'+path,import.meta.url)));
const bund=new Course({...asset('track.json'),id:'bund-lujiazui'});
const bicycle={kind:'bicycle',width:.62,length:1.77,wheelbase:1.03};
const coach={kind:'bus',width:2.59,length:12.82,wheelbase:7.21};

test('the full-sized bus can merge into the measured Nanpu approach and clear its curved kerbs',()=>{
  for(let s=3310;s<=3560;s+=.25){
    const lane=streetLane(bund,s,1,coach);
    assert.ok(lane,'missing forward lane at '+s);
    const offtracking=coach.length**2*Math.abs(bund.curve(s))/8;
    assert.ok(Math.min(lane.offset-lane.left,lane.right-lane.offset)>coach.width/2+offtracking);
    assert.equal(streetLane(bund,s,-1,coach),null);
  }
});

test('tapers and outside-kerb offtracking still leave a continuous passing lane for the city bus on the full route',()=>{
  for(let s=0;s<bund.length;s+=.5){
    const lane=streetLane(bund,s,1,coach);
    assert.ok(lane,'no route for the bus at '+s);
    const sweep=coach.length**2*Math.abs(bund.curve(s))/8;
    assert.ok(Math.min(lane.right-lane.offset,lane.offset-lane.left)>=coach.width/2+sweep);
  }
});

test('the full bicycle at the end of Hankou Road waits outside the Bund carriageway',()=>{
  const network=new CityNetwork([bund],[],{links:[]});
  network.local=new LocalStreetNetwork(asset('local-streets/network.json'),network);
  const side=network.road('local-2186');
  const setback=terminalSetback(network,side,1,bicycle);
  const station=side.length-setback,lane=streetLane(side,station,1,bicycle);
  const p=streetPose(side,station,1,bicycle,lane.offset);
  for(const end of [-.5,.5])for(const width of [-.5,.5]){
    const dx=end*bicycle.length*Math.sin(p.heading)+width*bicycle.width*Math.cos(p.heading);
    const dz=-end*bicycle.length*Math.cos(p.heading)+width*bicycle.width*Math.sin(p.heading);
    const q=bund.project(p.x+dx,p.z+dz,269);
    assert.ok(q.lane>bund.roadEdges(q.d)[1]+.6);
  }
  assert.ok(setback<12);
});

test('late models keep an approaching fast player’s braking space without reserving an adjacent lane or deck',()=>{
  const b={x:0,z:0,d:100,lane:0,heading:0,car:{width:2,length:5},road:{y:2},speed:32};
  const a={...b,z:-70,d:170,speed:0};
  const route={at:()=>({heading:0})};
  assert.equal(canMaterializeTraffic(a,b,route),false);
  assert.equal(canMaterializeTraffic({...a,x:4,lane:4},b,route),true);
  assert.equal(canMaterializeTraffic({...a,z:35,d:65},b,route),true);
  assert.equal(canMaterializeTraffic({...a,road:{y:12}},b,route),true);
  assert.equal(canMaterializeTraffic({...a,x:30},b,route),false);
  assert.equal(canMaterializeTraffic({...a,z:-160,d:260},b,route),true);
});

test('the 834 m Bund turn pocket opens outside the moving BMW without diverting it across the SU7',()=>{
  const sedan={kind:'passenger',width:1.87,length:5.1};
  const before=streetLane(bund,831,1,sedan,1);
  const after=streetThroughLane(bund,835,1,sedan,1,before.offset);
  assert.ok(Math.abs(after.offset-before.offset)<.2);
  assert.equal(after.laneIndex,2);
});

test('a trailing street car reserves the player’s converging bridge lane and keeps moving when it has priority',()=>{
  const car={kind:'passenger',width:1.87,length:5.1};
  const lane=streetLane(bund,3345,1,car,1);
  const rear={d:3345,speed:14,sign:1,streetRoad:bund,slot:2,car,lane:lane.offset,laneIndex:1,
    heading:bund.at(3345).heading,road:bund.at(3345)};
  const front={...rear,streetRoad:undefined,slot:undefined,d:3354,lane:streetLane(bund,3354,1,car,0).offset};
  assert.ok(mergeTrafficDistance(rear,front,bund)<3);
  assert.equal(mergeTrafficDistance({...rear,d:3357},front,bund),Infinity);
});
