import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {BoxGeometry,Group,Mesh,MeshStandardMaterial,PerspectiveCamera,Scene,Texture} from 'three';
import {GameModelLoader} from '../src/game-model-loader.js';
import {ArmorFlightState} from '../src/armor-flight.js';
import {airlinerPassenger} from '../src/airliner-passenger.js';
import {airlinerCanExit,runwayStart,newAirlinerFlight} from '../src/airliner-flight.js';
import {createAirlinerPort} from '../src/airliner-port.js';
import {apronStops} from '../src/airliner-stops.js';
import {airlinerStands,airlinerDistance,airlinerTypes,createPvgAircraft} from '../src/pvg-aircraft.js';
import {runwayAt} from '../src/pvg-map.js';

const read=path=>JSON.parse(readFileSync(new URL('../dist/assets/'+path,import.meta.url)));
const layouts={PVG:read('routes/pudong-airport/airfield.json'),SHA:read('shanghai/hongqiao/airfield.json')};
const parking={SHA:read('shanghai/hongqiao/parking.json')};
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('all 152 parked aircraft are reachable at the nose, both wings, either side and tail, in their own heading',()=>{
  const stands=apronStops.flatMap(({airport})=>airlinerStands(layouts[airport],parking[airport],airport));
  assert.equal(stands.length,152);
  assert.equal(new Set(stands.map(s=>s.key)).size,stands.length);
  for(const stand of stands){
    const {span,length,nose,diameter}=airlinerTypes[stand.kind];
    const c=Math.cos(stand.yaw),s=Math.sin(stand.yaw);
    const distance=(u,v)=>airlinerDistance({x:stand.x+u*c+(v-nose)*s,z:stand.z-u*s+(v-nose)*c},stand);
    assert.equal(airlinerDistance(stand.door,stand),0);
    assert.ok(distance(0,-6)<7&&distance(0,length+6)<7);
    for(const side of [-1,1]){
      assert.ok(distance(side*(diameter*.5+6),length*.21)<7);
      assert.ok(distance(side*(span*.5+4),length*.64)<7);
      assert.ok(distance(side*span*.5,0)>7);
      assert.ok(distance(side*(span*.5+12),length*.64)>7);
    }
  }
});

test('game runway shortcut faces down each runway from either threshold and never moves an airborne or rolling plane',()=>{
  for(const layout of Object.values(layouts))for(const r of layout.runways){
    for(const [i,[x,z]] of [r.a,r.b].entries()){
      const f=newAirlinerFlight({x,z,y:.232,kind:'b77w',yaw:0});
      const start=runwayStart(f,layout.runways);
      assert.equal(start.ref,r.ref.split('/')[i]);
      const jet=newAirlinerFlight(start);
      assert.equal(runwayAt(layout.runways,start.x,start.z),r);
      assert.equal(runwayAt(layout.runways,start.x+2000*Math.sin(jet.heading),start.z-2000*Math.cos(jet.heading)),r);
      assert.equal(runwayStart(jet,layout.runways),null);
      assert.equal(runwayStart(f,layout.runways,()=>true),null);
      for(const state of [{speed:4},{landed:false},{thrust:.9}])
        assert.equal(runwayStart({...f,...state},layout.runways),null);
    }
  }
});

test('airport interaction preserves ordinary driver eligibility and excludes other vehicles',()=>{
  const race={player:{car:{}}};
  assert.equal(airlinerPassenger(race,null),null);
  const d={state:'driving',traversal:{},foot:{x:20}};
  const passenger=airlinerPassenger(race,d);
  assert.equal(passenger.location(),null);
  d.state='walking';
  assert.equal(passenger.location(),d.foot);
  for(const key of ['usingLatch','lift','inTender']){
    d[key]=true;assert.equal(passenger.location(),null);d[key]=false;
  }
  d.traversal.busy=true;
  assert.equal(passenger.location(),null);
});

test('suit can approach, pause during boarding, pilot, land, disembark and reboard at the moved position at both airports',async t=>{
  const previous=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({
    createRadialGradient:()=>({addColorStop(){}}),fillRect(){},
  })})};
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous});
  t.mock.method(globalThis,'fetch',async url=>Response.json(layouts[url.includes('hongqiao')?'SHA':'PVG']));
  t.mock.method(GameModelLoader.prototype,'loadAsync',async()=>{
    const scene=new Group();
    scene.add(new Mesh(new BoxGeometry(1,1,1),new MeshStandardMaterial({map:new Texture()})));
    return {scene};
  });
  for(const stop of apronStops){
    const {airport}=stop,layout=layouts[airport];
    const scene=new Scene(),group=await createPvgAircraft({airfield:layout,airport,placement:parking[airport]});
    scene.add(group);
    const player={car:{armor:true},flight:new ArmorFlightState(0),d:0};
    const surfaces={sample:(x,z,y)=>({x,y,z,surface:'paving'})};
    const race={player,flightSpace:{walkSurfaces:surfaces},playerCourse:{projectAir:(x,z)=>({x,z,d:8,lane:-2})}};
    const pilot=airlinerPassenger(race);
    let boards=0,leaves=0;
    const port=createAirlinerPort({parent:scene,passenger:pilot,scene:()=>scene,
      camera:new PerspectiveCamera(),available:()=>true,mode:()=>'chase',night:()=>false,
      notice(){},sound:{},onBoard(){boards++},onLeave(){leaves++}});
    const point=await port.apronPoint(stop);
    assert.ok(port.startAtApron(point));
    const stand=port.nearby().stand;
    assert.equal(stand.ref,stop.ref);assert.equal(stand.airport,airport);
    assert.equal(port.nearby().ready,true);
    player.flight.landed=false;player.flight.y=15;
    assert.equal(port.nearby().ready,false);assert.equal(port.interact(),false);
    player.flight.y=1.7;player.flight.vx=22;
    assert.equal(port.nearby().ready,false);assert.equal(port.interact(),false);
    player.flight.vx=.8;
    assert.equal(port.nearby().ready,true);
    assert.ok(port.interact());assert.ok(port.loading);
    port.pause();await tick();
    assert.equal(port.holding,false);assert.equal(boards,0);
    assert.ok(port.interact());player.x+=200;await tick();
    assert.equal(port.holding,false);player.x=point.x;
    assert.ok(port.interact());assert.ok(port.interact());await tick();
    assert.ok(port.active);assert.equal(boards,1);
    assert.equal(port.chart(layout,airport).some(s=>s.key===stand.key),false);
    assert.equal(port.update(.05).airlinerName,stand.name);
    for(let i=0;i<90;i++)port.step(1/60,{reverse:true});
    assert.ok(port.active.f.speed< -1);
    assert.equal(port.lineUp(),false);
    port.interact();assert.equal(leaves,0);
    for(let i=0;i<90;i++)port.step(1/60,{brake:true});
    assert.ok(port.lineUp());
    const f=port.active.f;
    for(let i=0;i<2000&&f.y<16;i++)port.step(1/60,{gas:true,ascend:true});
    assert.ok(!f.landed && f.y>=16);port.interact();assert.equal(leaves,0);
    for(let i=0;i<1500&&!f.landed;i++)port.step(1/60,{descend:true});
    for(let i=0;i<1200;i++)port.step(1/60,{brake:true});
    assert.ok(airlinerCanExit(f));
    const sample=surfaces.sample;surfaces.sample=()=>null;
    port.interact();assert.equal(leaves,0);surfaces.sample=sample;
    port.interact();assert.equal(leaves,1);assert.equal(port.holding,false);
    assert.ok(player.flight instanceof ArmorFlightState && player.flight.landed);
    assert.deepEqual([player.speed,player.flight.vx,player.flight.vy,player.yawRate,player.d,player.lane],[0,0,0,0,8,-2]);
    const moved=port.chart(layout,airport).find(s=>s.key===stand.key);
    assert.deepEqual([player.x,player.z],[moved.door.x,moved.door.z]);
    assert.ok(Math.hypot(player.x-point.x,player.z-point.z)>100);
    assert.equal(port.nearby().stand.key,stand.key);
    port.interact();assert.equal(port.active.f,f);assert.equal(boards,2);
    port.reset();assert.equal(leaves,2);assert.equal(port.holding,false);
    assert.equal(port.chart(layout,airport).find(s=>s.key===stand.key).x,stand.x);
    port.dispose();group.userData.dispose();
  }
});
