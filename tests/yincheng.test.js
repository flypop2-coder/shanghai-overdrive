import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {Scene} from 'three';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {riverCatalog,shoreBuildings,shoreWays,outsideSites,riverLocation} from '../src/pujiang-sites.js';
import {one as o,hang as h,jade as j,oneTip,hangTip,jadeTip,eastStops,yinchengSite,eastPaths,
  hangId,northWing,southWing,backDrive,parkingArc,driveLoop,roundCourt,overRing,bankWest} from '../src/yincheng-site.js';
import {toOne,greenFoot} from '../src/dongyuan-site.js';
import {circle,mix,len} from '../src/pujiang-detail.js';
import {streetBuildingRows} from '../src/drivable-clearance.js';
import {Batch} from '../src/city-geometry.js';
import {districtStreetDetails,districtPaintBatches} from '../src/district-junctions.js';
import {onObservedJunction} from '../src/district-junction-survey.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {refugeBeds,eastLamp,junctionFrame} from '../src/yincheng-junction.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {signalAspect} from '../src/traffic-signal-phases.js';
import {redLightDistance,signalStops} from '../src/traffic-signal-stops.js';
import {decodeLampInventory} from '../src/district-street-lamps.js';
import {CityDriveCourse} from '../src/city-network.js';
import {RaceState} from '../src/physics.js';
import {startingPose} from '../src/steering.js';
import {createTestAutopilot} from '../src/test-autopilot.js';
import {cars} from '../src/ui.js';
import trees from '../tools/surveys/yincheng-crowns.json' with {type:'json'};
import index from '../tools/surveys/district-junction-index.json' with {type:'json'};

const assets=new URL('../dist/assets/',import.meta.url);
const read=file=>readFileSync(new URL(file,assets));
const {main,graph}=loadNetwork(fileURLToPath(assets));
main.local=graph;
const tile=JSON.parse(read('city-world/tiles/0_-2.json'));
const wayRoad=(id,last=false)=>{
  const test=e=>graph.data.ways[e[2]][0]===id;
  const i=last?graph.data.edges.findLastIndex(test):graph.data.edges.findIndex(test);
  assert.ok(i>=0);
  return graph.road('local-'+i);
};
function sample(line,fn,step=.18){
  for(let i=1;i<line.length;i++){
    const n=Math.ceil(len(line[i-1],line[i])/step);
    for(let j=0;j<=n;j++)fn(...mix(line[i-1],line[i],j/n));
  }
}

test('Yincheng replaces all eight parent and part IDs once in free drive and on the Bund course',()=>{
  const {entries}=JSON.parse(read('city-world/landmarks/catalog.json'));
  const city=riverCatalog(entries),course=outsideSites(entries,[yinchengSite],'-race');
  for(const id of yinchengSite.replaceIds){
    assert.ok(entries.some(e=>e.surveyIds?.includes(id)));
    assert.ok(shoreBuildings.has(id));
    assert.deepEqual(city.filter(e=>e.replaceIds?.includes(id)).map(e=>e.id),[yinchengSite.id]);
    assert.ok(![...city,...course].some(e=>e.surveyIds?.includes(id)));
  }
  for(const id of [northWing,southWing,hangId]){
    const [y,ring,base,style,holes]=tile.b.find(row=>row[5]===id);
    const actual=id===hangId?203.35:11.36;
    assert.equal(streetBuildingRows([[y,ring,base,style,holes,id]],true)[0][0],actual);
    assert.equal(streetBuildingRows([[y,base,ring,style,holes,id]])[0][0],actual);
  }
  for(const way of [965030365,965030366,1108464060,166332793,964451991,1108464058])assert.ok(!shoreWays.has(way));
  for(const [i,s]of eastStops.entries())assert.match(riverLocation(...s.center),[/时代金融/,/恒生银行/,/碧玉蓝天/][i]);
});

test('the three tops follow the published heights, including the rounded roof above the Hang Seng sign',t=>{
  const model=shoreModel('yincheng',true);
  t.after(()=>model.release());
  const high=[0,0,0];
  for(const obj of model.group.children){
    for(const attr of Object.values(obj.geometry.attributes))assert.ok(attr.array.every(Number.isFinite),obj.name);
    if(obj.isInstancedMesh){
      assert.ok(obj.instanceMatrix.array.every(Number.isFinite));
      continue;
    }
    const p=obj.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      if(y<160)continue;
      const k=z> -1850?1:x>628?2:0;
      high[k]=Math.max(high[k],y);
    }
  }
  [oneTip,hangTip,jadeTip].forEach((v,i)=>assert.ok(Math.abs(v-high[i])<.002,high.join(',')));
  const win=model.group.children.find(m=>m.name.includes('碧玉色幕墙')).material;
  const intensity=win.envMapIntensity;
  model.setNight(false);assert.ok(win.envMapIntensity>intensity);
  model.setNight(true);assert.equal(win.envMapIntensity,intensity);
});

test('door openings, both crossings and the service loop have continuous bidirectional walking support',t=>{
  const scene=new Scene(),walls=scene.userData.walls=new StreetAcoustics();
  scene.userData.walkBase=-.44;
  for(const name of ['yincheng','dongyuan']){
    const model=shoreModel(name,false);
    t.after(()=>model.release());
    scene.add(model.group);
    walls.addModel(model.barriers);
    for(const b of model.buildings)addBuildingWalls(walls,b.ring,[],b.base,b.height);
  }
  scene.updateMatrixWorld(true);
  const walk=createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{extent:[0,-2048,1024,-1024],wet:()=>false}});
  const fan=circle(roundCourt,6.64,48);
  const lines=[...eastPaths,backDrive,driveLoop,parkingArc,[...fan,fan[0]],
    [eastStops[0].center,o(0,5),o(0,-11.05)],
    [eastStops[1].center,h(10.32,7.17),h(10.32,-3.2)],
    [eastStops[2].center,j(20.48,9),j(20.48,7.9)],
    [...toOne,o(0,9),o(0,-11)],
    [...greenFoot.slice(0,-2),...overRing.toReversed().slice(1),bankWest[1],h(10.32,15.56),h(10.32,-3.21)]];
  for(const line of lines){
    let y=.17;
    for(const path of [line,line.toReversed()])sample(path,(x,z)=>{
      const next=walk.sample(x,z,y);
      assert.ok(next&&Math.abs(next.y-y)<.22,'unsupported '+[x,z,y,next?.y]);
      y=next.y;
    },.145);
  }
  for(const p of [o(0,-12.1),h(10.32,-4.23),j(20.48,6.6)])assert.equal(walk.sample(...p,.18),null);
});

test('the corner lamps move with their light pools and the planted islands are clear of driving lanes',()=>{
  const check=(x,z,margin=.37)=>{
    const hit=graph.nearest(x,z,{radius:30,y:0});
    if(!hit)return;
    const p=hit.road.at(hit.s);
    assert.ok(Math.hypot(x-p.x,z-p.z)-hit.road.roadEdges(hit.s)[1]>margin,[x,z,hit.road.id].join(' '));
  };
  for(const ring of refugeBeds)sample([...ring,ring[0]],check,.12);
  for(const [x,z]of trees)check(x,z,1.15);
  const buffer=Uint8Array.from(read('shanghai/central-street-lamps.bin')).buffer;
  let moved=0;
  for(const group of decodeLampInventory(buffer).cells.values())for(const original of group){
    const p=eastLamp(original);
    if(original===p)continue;
    moved++;
    assert.equal(eastLamp(p),p);
    check(p.x,p.z);
    assert.ok(!onObservedJunction(p.x,p.z),[p.x,p.z].join(' '));
  }
  assert.equal(moved,11);
  assert.ok(onObservedJunction(...junctionFrame(0,0)));
  assert.ok(!onObservedJunction(...junctionFrame(-3.5,30)));
});

const inbound=[1108464060,166332793,964451991,1108464058];
test('the four signal phases agree with actual stop bars and the driving rules, including the split eastern arm',()=>{
  const key=Math.floor(573/index.size)+'_'+Math.floor(-1822/index.size);
  const records=JSON.parse(gunzipSync(read('city-world/junctions/'+key+'.json.gz')));
  const phases=inbound.map(way=>{
    const r=wayRoad(way,true),[mark]=signalStops(r);
    assert.ok(mark.s>50);
    assert.ok(r.length-mark.s>27);
    const fixtures=new Batch(),asphalt=new Batch(),b= districtPaintBatches(records);
    const [,w,points]=tile.r.find(row=>row[5]===way);
    districtStreetDetails(fixtures,asphalt,b,way,points,w,.08);
    assert.ok(b.lenses.p.length);
    const p=r.at(mark.s);
    let count=0;
    for(let k=0;k<b.lenses.p.length;k+=3){
      const [x,,z]=b.lenses.p.slice(k,k+3);
      if(Math.hypot(x-p.x,z-p.z)>3)continue;
      assert.equal(b.lenses.c[k+1],mark.phase);count++;
    }
    assert.ok(count>6);
    const green=68-mark.phase;
    assert.equal(redLightDistance(r,mark.s-14,1,0,green,4),Infinity);
    assert.ok(Math.abs(redLightDistance(r,mark.s-14,1,0,green+34,4)-12)<.02);
    return mark.phase;
  });
  assert.equal(phases[0],phases[1]);assert.equal(phases[2],phases[3]);
  for(let s=0;s<68;s+=.25)assert.ok(![phases[0],phases[2]].every(p=>signalAspect(s,p)==='green'));
  assert.deepEqual(signalStops(wayRoad(964451991)).map(m=>m.s),[8.1]);
});

test('all twelve straight and turning movements can be driven through the east junction without kerb impacts',()=>{
  const axle={wheelbase:2.75,rearZ:1.37,frontHalfTrack:.84,rearHalfTrack:.86},dt=1/60;
  const opposite=[1108472461,1298335697,1192341088,958766049];
  for(const [i,way] of inbound.entries())for(const target of opposite){
    if(target===opposite[i])continue;
    const r=wayRoad(way,true),destination=wayRoad(target);
    const drive=new CityDriveCourse(main,{road:r.id,s:r.length-81},{road:destination.id,s:61});
    const race=new RaceState(drive,[cars.find(c=>c.id==='812')],[axle],drive);
    const spawn=drive.departure(),pilot=createTestAutopilot(race);
    Object.assign(race.player,startingPose(drive,spawn.s,spawn.lane,axle),{heading:spawn.heading});
    for(let t=0;t<70/dt;t++){
      race.step(dt,pilot.inputs(dt),false);
      if(t%4===0&&drive.navigation().left<3&&race.player.speed===0)break;
    }
    assert.equal(drive.active.id,destination.id);
    assert.equal(race.hits,0);
    assert.ok(drive.navigation().left<2.6);
  }
});


test('all four approaches keep arrows in the lanes and the waiting areas clear of the crossings',()=>{
  const key=Math.floor(573/index.size)+'_'+Math.floor(-1822/index.size);
  const records=JSON.parse(gunzipSync(read('city-world/junctions/'+key+'.json.gz')));
  function markings(way){
    const [,w,points]=tile.r.find(row=>row[5]===way);
    const batches=districtPaintBatches(records);
    districtStreetDetails(new Batch(),new Batch(),batches,way,points,w,.08);
    const rows=[],p=batches.paint.p;
    for(let i=0;i<p.length;i+=3)rows.push(p.slice(i,i+3));
    return rows;
  }
  for(const way of inbound){
    const r=wayRoad(way,true),[mark]=signalStops(r),f=r.at(mark.s);
    const d=([x,,z])=>(x-f.x)*f.tx+(z-f.z)*f.tz;
    const rows=markings(way);
    const lines=rows.filter(([,y])=>Math.abs(y-.098)<1e-5);
    const zebra=rows.filter(([,y])=>Math.abs(y-.106)<1e-5);
    const arrows=rows.filter(([,y])=>Math.abs(y-.108)<1e-5);
    assert.ok(lines.length&&Math.max(...lines.map(d))<.1);
    const farSide=Math.max(...zebra.map(d));
    assert.ok(farSide>5&&farSide<7.4);
    for(const distance of [8.3,36.4]){
      const a=r.at(mark.s-distance);
      for(const u of [-3.1,0,3.1]){
        const cx=a.x-a.tz*u,cz=a.z+a.tx*u;
        assert.ok(arrows.some(([x,,z])=>Math.hypot(x-cx,z-cz)<1.25),[way,distance,u].join(' '));
      }
    }
    const waiting=arrows.filter(p=>d(p)>0);
    assert.ok(waiting.length&&Math.min(...waiting.map(d))>farSide+.3);
    for(const [x,,z]of waiting){
      if(onObservedJunction(x,z))continue;
      const {road,s}=graph.nearest(x,z,{radius:30,y:0}),q=road.at(s);
      assert.ok(Math.hypot(x-q.x,z-q.z)<road.roadEdges(s)[1],[way,x,z].join(' '));
    }
  }
  for(const way of [1108472461,1298335697,1192341088,958766049]){
    const {x,z}=wayRoad(way).at(0);
    const lines=markings(way).filter(([,y])=>Math.abs(y-.098)<1e-5);
    assert.ok(lines.length&&lines.every(([a,,b])=>Math.hypot(x-a,z-b)>25));
  }
});
