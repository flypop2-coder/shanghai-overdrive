import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Scene,Vector3} from 'three';
import {createHuangpuTraffic} from '../src/huangpu-traffic.js';
import {carryWithVessel} from '../src/vessel-decks.js';
import {vesselLayouts} from '../src/vessel-layout.js';
import {createFlightSurfaces,createWalkSurfaces} from '../src/walk-surfaces.js';
import {FlightState} from '../src/flight.js';

function setup(){
  const scene=new Scene(), group=new Group();scene.add(group);
  const traffic=createHuangpuTraffic(group,null);
  scene.userData.vesselDecks=traffic.decks;
  const focus=new Vector3(-250,10,-1300);
  traffic.update(0,-1,.3,focus);
  return {scene,traffic,focus};
}
function world(boat,p){
  return boat.launch.localToWorld(new Vector3(p.x,p.y,p.z));
}

test('a passenger keeps their place on a travelling, turning, rising ship, can walk and cannot step over water',()=>{
  const {scene,traffic,focus}=setup();
  try{
    const boat=traffic.decks.boats.find(b=>b.kind==='cruise'),berth=vesselLayouts.cruise.boarding;
    const foot={...world(boat,berth),heading:0,boat};
    const walk=createWalkSurfaces({scene,survey:{extent:[-30000,-30000,30000,30000],wet:()=>true},
      network:{nearby:()=>[]},drive:{}});
    assert.equal(walk.sample(foot.x,foot.z,foot.y)?.boat,boat);
    for(const t of [4,8,12,28,90,245]){
      traffic.update(t,.42,.3,focus);
      carryWithVessel(boat,foot);
      assert.ok(world(boat,berth).distanceTo(new Vector3(foot.x,foot.y,foot.z))<1e-8);
      assert.equal(walk.sample(foot.x,foot.z,foot.y)?.boat,boat);
    }
    const shifted=world(boat,{...berth,z:berth.z+.12});
    assert.equal(walk.sample(shifted.x,shifted.z,foot.y)?.boat,boat);
    const water=world(boat,{x:15,y:berth.y,z:0});
    assert.equal(walk.sample(water.x,water.z,water.y),null);
  }finally{traffic.dispose();}
});

test('X2 descends under its own controls onto both skids, travels with the ship and retains deck velocity at liftoff',()=>{
  const {scene,traffic}=setup();
  try{
    const boat=traffic.decks.boats.find(b=>b.kind==='cargo-bulk'), pad=vesselLayouts[boat.kind].pad;
    const at=world(boat,pad),flight=new FlightState(at.y+1.3);flight.landed=false;
    const project=(x,z)=>({x,z,y:0,tx:0,tz:-1,d:0,lane:0});
    const player={...at,heading:-boat.frame.yaw,flight,car:{width:5.124,height:1.362,top:150},
      engine:{rpm:1000,spec:{redline:1000},updateRotors(){}},speed:0,yawRate:0,d:0,road:project(at.x,at.z)};
    const space={surfaces:createFlightSurfaces(scene,()=>true),waterAt:()=>true,waterLevelAt:()=>-1};
    const course={roadEdges:()=>[100,110],project};
    for(let i=0;i<150&&!flight.landed;i++) flight.step(player,course,space,{descend:true},0,1/60);
    assert.equal(flight.boat,boat);assert.equal(flight.y,at.y);
    for(let i=1;i<=180;i++){
      traffic.update(i/60,-1+i*.001,0,player);
      carryWithVessel(boat,player);flight.step(player,course,space,{},0,1/60);
    }
    const end=world(boat,pad);
    assert.ok(Math.hypot(end.x-player.x,end.z-player.z,end.y-flight.y)<1e-7);
    flight.step(player,course,space,{ascend:true},0,1/60);
    assert.ok(!flight.landed && !flight.boat && flight.y>end.y);
    assert.ok(Math.hypot(flight.vx,flight.vz)>2.5);
    const edge=world(boat,{...pad,x:pad.x+pad.halfWidth-.35});
    const edgeContact=space.surfaces.at(edge.x,edge.z,player.heading,end.y+.5,2.56,1.362,false);
    assert.ok(!edgeContact.boat && edgeContact.edge>=end.y-.02);
  }finally{traffic.dispose();}
});
