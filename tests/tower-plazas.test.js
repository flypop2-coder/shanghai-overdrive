import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Scene,Raycaster,Vector3} from 'three';
import {readFileSync} from 'node:fs';
import {centralGround} from '../src/central-ground.js';
import tile from '../dist/assets/city-world/tiles/0_-2.json' with {type:'json'};
import catalog from '../dist/assets/city-world/landmarks/catalog.json' with {type:'json'};
import data from '../dist/assets/shanghai/districts.json' with {type:'json'};
import parkTrees from '../tools/surveys/passage-groves.json' with {type:'json'};
import towerTrees from '../tools/surveys/tower-groves.json' with {type:'json'};
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {columnIndex} from './road-clearance-probe.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {shoreWays,shoreBuildings,riverStops,riverCatalog,outsideSites} from '../src/pujiang-sites.js';
import {podiumSite,ramps,linkDeck,galleryY,galleryWalk,skyEntry,galleryWays,pathWays,podiumStops,
  walkingPaths,platforms} from '../src/tower-sites.js';
import {centuryGallery} from '../src/century-gallery.js';
import {len,mix} from '../src/pujiang-detail.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {Batch} from '../src/city-geometry.js';
import {districtPaintBatches,districtStreetDetails} from '../src/district-junctions.js';
import {onObservedJunction} from '../src/district-junction-survey.js';
import {huayuanArms,huayuanCrossings} from '../src/huayuan-junction.js';
import {signalAspect} from '../src/traffic-signal-phases.js';
import {signalStops,redLightDistance} from '../src/traffic-signal-stops.js';
import {CityDriveCourse} from '../src/city-network.js';
import {RaceState} from '../src/physics.js';
import {createTestAutopilot} from '../src/test-autopilot.js';
import {startingPose} from '../src/steering.js';
import {cars} from '../src/ui.js';

const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
main.local=graph;
main.addLandmarkPlaces(riverStops);
const crowns=[...towerTrees,...parkTrees];
const local=[];
for(const [i,[a,b]] of graph.data.edges.entries()){
  if(![a,b].some(id=>{
    const [x,z]=graph.data.nodes[id];return x>2200&&x<8900&&z< -8800&&z> -15250;
  }))continue;
  local.push(graph.road('local-'+i));
}

test('three existing landmark towers retain their GLBs, six underlying sites have one replacement',t=>{
  const city=riverCatalog(catalog.entries),race=outsideSites(catalog.entries,[podiumSite],'-race');
  for(const id of podiumSite.replaceIds){
    assert.ok(shoreBuildings.has(id));
    assert.deepEqual(city.filter(e=>e.replaceIds?.includes(id)).map(e=>e.id),[podiumSite.id]);
    assert.ok(![...city,...race].some(e=>e.surveyIds?.includes(id)));
  }
  for(const id of ['jin-mao','shanghai-tower','world-financial-center'])
    for(const list of [city,race])assert.equal(list.find(e=>e.id===id)?.url,'assets/shanghai/'+id+'.glb');
  for(const id of [...galleryWays,...pathWays])assert.ok(shoreWays.has(id));
  const site=shoreModel('plazas',false);
  t.after(()=>site.release());
  for(const h of [21.87,35,15.8])assert.ok(site.buildings.some(b=>b.height===h));
  for(const child of site.group.children){
    for(const a of Object.values(child.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
    if(child.isInstancedMesh)assert.ok(child.instanceMatrix.array.every(Number.isFinite));
  }
  const glass=site.group.children.find(c=>c.name.includes('裙房格栅')).material;
  const day=glass.envMapIntensity;
  site.setNight(true);assert.ok(glass.envMapIntensity<day);
  site.setNight(false);assert.equal(glass.envMapIntensity,day);
  assert.deepEqual(platforms.map(s=>s.name),['东泰路世纪大道','东泰路陆家嘴环路','花园石桥路东泰路']);
});

function models(t){
  const scene=new Scene(),walls=scene.userData.walls=new StreetAcoustics();
  scene.userData.walkBase=0;
  for(const m of [shoreModel('plazas',false),shoreModel('passage',false),centuryGallery(data.streets,false)]){
    scene.add(m.group);t.after(()=>m.release());walls.addModel(m.barriers);
    for(const b of m.buildings??[])addBuildingWalls(walls,b.ring,[],b.base??0,b.height);
  }
  for(const [h,a,z,,holes,id]of tile.b)if(!shoreBuildings.has(id))addBuildingWalls(walls,a,holes,z,h);
  scene.updateMatrixWorld(true);
  return scene;
}
test('both directions along the complete gallery, three stairways, four launch points and the forecourts',t=>{
  const scene=models(t);
  const walk=createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{extent:[0,-2048,1024,0],wet:()=>false}});
  const length=linkDeck.slice(1).reduce((v,q,i)=>v+len(q,linkDeck[i]),0);
  assert.ok(Math.abs(length-537)<.2);
  function traverse(line,y){
    for(let i=1;i<line.length;i++){
      const n=Math.ceil(len(line[i-1],line[i])/.079);
      for(let j=0;j<=n;j++){
        const p=mix(line[i-1],line[i],j/n),q=walk.sample(...p,y);
        assert.ok(q&&Math.abs(q.y-y)<.245,'walk '+p+' '+y+' to '+q?.y);y=q.y;
      }
    }
    return y;
  }
  const approaches=[
    [[530,-1203],[517,-1214],[513,-1218]],[[635.1,-1173]],[[392.62,-1087.9]],
    [galleryWalk[5],galleryWalk[6],...skyEntry.slice(1)]];
  const starts=approaches.map((path,i)=>[podiumStops[i].center,...path]);
  for(const line of [...walkingPaths,...starts]){
    const high=line===galleryWalk||line===skyEntry||line===starts[3];
    const start=high||ramps.includes(line)?galleryY:walk.sample(...line[0],.17).y;
    const end=traverse(line,start);
    if(high)assert.ok(Math.abs(end-galleryY)<.025);
    else assert.ok(end>=0&&end<=.54);
    assert.ok(Math.abs(traverse(line.toReversed(),end)-start)<.035);
  }
});

test('Huayuan junction stop lines, vehicle lights and the two flares agree with the road section',()=>{
  const {paint,lenses}=paintJunction();
  assert.ok(onObservedJunction(583,-1144));
  assert.ok(!onObservedJunction(559,-1167));

  for(const [key,{end,turns,phase,before}]of Object.entries(huayuanArms)){
    const road=local.find(r=>{
      if(r.data.osmWays[0]!==+key)return false;
      const {x,z}=r.horizontalPoint(r.length);
      return len(end,[x,z])<.2;
    });
    const stop=signalStops(road).at(-1),s=stop.s;
    assert.ok(Math.abs(road.length-s-before)<.01);
    assert.equal(stop.phase,phase);
    assert.equal(road.carriageway(s).forward,turns.length);
    const [l,r]=road.roadEdges(s);
    const pitch=(r-l-.6)/turns.length;
    for(let i=0;i<turns.length;i++)
      assert.ok(Math.abs(road.trafficLane(s,false,i)-(r-.3-(i+.5)*pitch))<.001);
    assert.equal(redLightDistance(road,s-9,1,0,46-phase,4),7);
    assert.equal(redLightDistance(road,s-9,1,0,69-phase,4),Infinity);
    const p=road.at(s);
    // A cantilever head is centered over this same approach and
    // all three lenses must carry the traffic controller's phase.
    let count=0;
    for(let i=0;i<lenses.p.length;i+=3)
      if(Math.hypot(lenses.p[i]-p.x,lenses.p[i+2]-p.z)<1){
        assert.equal(lenses.c[i+1],phase);count++;
      }
    assert.equal(count,3*8*3);
  }
  for(let i=0;i<68;i++){
    const green=phase=>signalAspect(i,phase)==='green';
    assert.ok(!(green(huayuanArms[803292728].phase)&&green(huayuanArms[47279978].phase)));
  }
  for(const [a,b,width] of huayuanCrossings){
    let bars=0;
    for(let i=0;i<paint.p.length;i+=18){
      const bar=[paint.p[i],paint.p[i+2]],tip=[paint.p[i+6],paint.p[i+8]];
      if(Math.abs(len(bar,tip)-width)<.06 && len(mix(bar,tip,.5),mix(a,b,.5))<len(a,b)/2+.1)bars++;
    }
    assert.ok(bars>=Math.floor(len(a,b)/1.1));
  }
});
function paintJunction(){
  const solid=new Batch(),asphalt=new Batch(),batches=districtPaintBatches();
  for(const [,width,line,layer,kind,way] of tile.r)
    if(!layer&&!kind&&huayuanArms[way])districtStreetDetails(solid,asphalt,batches,way,line,width,.08);
  return {...batches,solid};
}

test('lane clearance for the plazas, traffic lights, street furniture, bridge piers and tree positions',t=>{
  const scene=models(t);
  const poles=paintJunction().solid.mesh();scene.add(poles);
  t.after(()=>{poles.geometry.dispose();poles.material.dispose()});
  const probe=columnIndex([scene],{requireAsphalt:false,instances:true,minHeight:.122});
  let count=0;
  for(const road of [...main.roads.values(),...local]){
    if(!road.local){
      const [x,z,r,b]=road.bounds;
      if(x>=825||r<=255||z>=-950||b<=-1410)continue;
    }
    for(let s=0;s<road.length;s+=.24){
      const p=road.at(s);
      if(p.x<259||p.x>820||p.z< -1410||p.z>-950||p.y< -3||p.y>5)continue;
      const c=road.carriageway(s);
      if(!c)continue;
      for(let j=-c.opposing;j<c.forward;j++){
        const lane=road.trafficLane(s,j<0,j<0?-1-j:j);
        for(const u of [-1.05,-.58,0,.58,1.05]){
          probe(road.at(s,lane+u),road,s);count++;
        }
      }
      for(const [x,z] of crowns){
        if(Math.abs(x-p.x)+Math.abs(z-p.z)>25)continue;
        const across=(z-p.z)*p.tx-(x-p.x)*p.tz;
        if(Math.abs((x-p.x)*p.tx+(z-p.z)*p.tz)<.13)
          assert.ok(across<c.left-.23||across>c.right+.23,road.id+' tree '+x+','+z);
      }
    }
  }
  assert.ok(count>265000);
});

test('drive between the three entrances, the gallery and the North Bund without stalling in the turning box',()=>{
  const J='jin-mao-plaza',W='swfc-plaza',S='shanghai-tower-plaza',G='century-gallery',N='north-bund-beacon';
  const car=cars.find(c=>c.id==='812');
  const axle={wheelbase:2.75,rearZ:1.37,frontHalfTrack:.84,rearHalfTrack:.86},dt=1/60;
  const place=id=>main.places.find(p=>p.id===id);
  for(const [from,to] of [[S,J],[J,W],[S,W],[G,S],[W,N],[N,G]]){
    const drive=new CityDriveCourse(main,place(from),place(to));
    const race=new RaceState(drive,[car],[axle],drive),start=drive.departure();
    Object.assign(race.player,startingPose(drive,start.s,start.lane??0,axle));
    race.player.heading=start.heading??race.player.heading;
    const pilot=createTestAutopilot(race);
    for(let i=0;i<60*540;i++){
      race.step(dt,pilot.inputs(dt),false);
      if(i%4===0)drive.navigation();
      if(i>60&&race.player.speed===0&&drive.navigation().left<3)break;
    }
    assert.ok(drive.navigation().left<3,from+' to '+to);
    assert.equal(race.hits,0,from+' to '+to);
  }
});

test('the street tile fills gaps below the gallery and its median without covering the IFC court',async t=>{
  const dist=new URL('../dist/',import.meta.url);
  t.mock.method(globalThis,'fetch',async path=>new Response(readFileSync(new URL(path,dist))));
  const scene=new Scene(),texture={map:null,repeat:[1,1]};
  const tiles=centralGround(scene,{'granite-paving':texture,'park-ground':texture});
  t.after(()=>tiles.close());
  assert.ok(await tiles.ready({x:475,z:-1351}));
  scene.updateMatrixWorld(true);
  const height=(x,z)=>{
    const ray=new Raycaster(new Vector3(x,1,z),new Vector3(0,-1,0));
    return ray.intersectObjects(scene.children,true)[0]?.point.y;
  };
  for(const point of [[473.87,-1350.83],[476.4,-1343.01],[471.81,-1352.48],[465.19,-1345.26],
    [478.44,-1352.96],[488.65,-1342.81],[463.11,-1401.91],[477.81,-1398.06],[498.91,-1395.35],
    [511.29,-1391.9],[403.13,-1377.97],[457.89,-1359.77]]){
    const y=height(...point);
    assert.ok(y>=-.15&&y<.08,point+' height '+y);
  }
  for(const p of [[93.15,-1482.85],[361,-1267.1],[398,-1195]])assert.equal(height(...p),undefined);
  assert.ok(height(381,-1248)<.08);
});
