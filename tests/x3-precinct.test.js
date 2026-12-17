import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Scene} from 'three';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {riverCatalog,riverLocation,riverStops,shoreWays,shoreBuildings} from '../src/pujiang-sites.js';
import {x3Site,x3Ways,x3Paths,internalApproaches,x3Stops,southPlatforms,ninthExits,ninthWalk,throughWalk,
        taiping,brics,annex,bankEast,bankPodium,x3Perimeter} from '../src/x3-site.js';
import {x3Ground} from '../src/x3-paving.js';
import {pocketPaths,southDrive,southFootpaths} from '../src/x3-walks.js';
import {gardenBeds,roadsideBeds} from '../src/x3-lawns.js';
import {x3Trees} from '../src/x3-trees.js';
import {insideRing} from '../src/acoustic-reflections.js';
import {len,mix} from '../src/pujiang-detail.js';
import {streetBuildingRows} from '../src/drivable-clearance.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {columnIndex} from './road-clearance-probe.js';
import central from '../dist/assets/city-world/tiles/0_-2.json' with {type:'json'};
import south from '../dist/assets/city-world/tiles/0_-1.json' with {type:'json'};
import catalog from '../dist/assets/city-world/landmarks/catalog.json' with {type:'json'};

const blocks=[...central.b,...south.b];
function model(t,site='x3'){
  const m=shoreModel(site,true);
  t.after(()=>m.release());
  return m;
}
function visit(t){
  const site=model(t),scene=new Scene(),walls=scene.userData.walls=new StreetAcoustics();
  scene.userData.walkBase=0;
  scene.add(site.group);
  walls.addModel(site.barriers);
  for(const {ring,base,height} of site.buildings)addBuildingWalls(walls,ring,[],base??0,height);
  scene.updateMatrixWorld(true);
  return createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{extent:[0,-2048,1024,0],wet:()=>false}});
}
function edges(line,fn){
  for(let i=1;i<line.length;i++)fn(line[i-1],line[i]);
}
function distance([x,z],[a,b],[c,d]){
  const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)));
  return Math.hypot(x-a-u*t,z-b-v*t);
}

test('X3 buildings keep a single owner and the selected heights on both sides of the tile boundary',t=>{
  const city=riverCatalog(catalog.entries),site=model(t);
  const heights=new Map([[135635393,208],[375966620,199],[446935274,198],[525374011,198],
    [525374010,150.6],[964446750,24.61],[964446742,14.87]]);
  for(const [id,height] of heights){
    assert.deepEqual(city.filter(e=>e.replaceIds?.includes(id)).map(e=>e.id),[x3Site.id]);
    assert.ok(!city.some(e=>e.surveyIds?.includes(id)));
    assert.ok(shoreBuildings.has(id));
    const ring=x3Ways[id].slice(0,-1);
    assert.equal(streetBuildingRows([[10,0,ring,0,[],id]])[0][0],height);
    const actual=streetBuildingRows(blocks.filter(row=>row[5]===id),true);
    if(id!==446935274)assert.equal(actual.length,1);
    assert.ok(actual.every(row=>Math.abs(row[0]-height)<.002));
  }
  for(const [ring,height] of [[taiping,208],[brics,199],[annex,14.87],[bankEast,150.6],[bankPodium,24.61]])
    assert.ok(site.buildings.some(b=>b.ring===ring&&Math.abs(b.height-height)<.002));
  for(const id of x3Paths)assert.ok(shoreWays.has(id));
  const facade=site.group.getObjectByName('陆家嘴南侧 · 三座塔楼的分层玻璃');
  const night=facade.material.envMapIntensity;
  site.setNight(false);assert.ok(facade.material.envMapIntensity>night);
  site.setNight(true);assert.equal(facade.material.envMapIntensity,night);
  for(const object of site.group.children){
    for(const a of Object.values(object.geometry.attributes))assert.ok(a.array.every(Number.isFinite),object.name);
    if(object.isInstancedMesh)assert.ok(object.instanceMatrix.array.every(Number.isFinite));
  }
  const trim=site.group.getObjectByName('门窗、挑檐、灯柱与沿街小品'),count=trim.count;
  site.update({x:-810,z:-1258});
  assert.ok(trim.count>0&&trim.count<count);
  assert.equal(site.group.getObjectByName('花簇').visible,false);
  assert.ok(site.group.getObjectByName('花岗岩广场与步道').visible);
  site.update({x:246,z:-1159});
  assert.equal(trim.count,count);
  assert.ok(site.group.getObjectByName('花簇').visible);
});

test('planting is clear of launches, tactile route, metro queues and pedestrian loops',()=>{
  for(const {center,id}of x3Stops){
    assert.ok(insideRing(x3Perimeter,...center));
    for(const bed of [...gardenBeds,...roadsideBeds]){
      for(const dx of [-.65,0,.65])for(const dz of [-.65,0,.65])
        assert.ok(!insideRing(bed,center[0]+dx,center[1]+dz),id+' in planting');
    }
    for(const p of x3Trees)assert.ok(len(center,p)>2.8);
  }
  for(const [x,z,h,w] of x3Trees){
    if(x<350)assert.ok(insideRing(x3Perimeter,x,z),[x,z].join());
    assert.ok(h>4&&w>2);
    for(const e of ninthExits)assert.ok(!insideRing(e.outline,x,z));
    for(const line of [ninthWalk,throughWalk,...pocketPaths,x3Ways[965004710],...southFootpaths])
      edges(line,(a,b)=>assert.ok(distance([x,z],a,b)>.86,'trunk blocks '+[x,z,a,b]));
  }
});

test('all three lobbies, paths, platforms and Line 14 thresholds are accessible in both directions',t=>{
  const walk=visit(t);
  for(const {center,id,level}of x3Stops){
    const hit=walk.sample(...center,level);
    assert.ok(hit&&Math.abs(hit.y-level)<.2,id);
    assert.match(riverLocation(...center,false,level),/东亚银行|太平金融|金砖/);
  }
  const lines=[ninthWalk,throughWalk,...pocketPaths,...southFootpaths,southDrive,
    ...internalApproaches.map(road=>road.path),
    [x3Stops[0].center,[154.24,-1139.54],[158.35,-1135.33],[160.32,-1129.57]],
    [x3Stops[1].center,[310.81,-1120.43],[305.41,-1125.81]],
    [x3Stops[2].center,[276.81,-963.47],[262.24,-965.26],[261.25,-978.27],[266.72,-983.16],[289.19,-985.86]]];
  for(const {at,name}of southPlatforms){
    assert.equal(riverLocation(...at(0,0),false,.52),name+' · 公交站');
    assert.ok(!walk.sample(...at(0,0),.52));
    lines.push([at(-4,-1.85),at(6,-1.85)]);
  }
  for(const {id,center,f}of ninthExits){
    assert.equal(riverLocation(...center,false,.52),'陆家嘴站 · '+id+'号口');
    assert.ok(!walk.sample(...f(0,-1.7),.52));
    lines.push([f(0,3.67),f(0,1.02),f(0,-.81)]);
  }
  for(const [index,line]of lines.entries()){
    let y=x3Ground(...line[0])+.06;
    const start=walk.sample(...line[0],y)?.y;
    assert.ok(Number.isFinite(start),String(line[0]));
    for(const path of [line,line.toReversed()])edges(path,(a,b)=>{
      const n=Math.ceil(len(a,b)/.109);
      for(let j=0;j<=n;j++){
        const p=mix(a,b,j/n),hit=walk.sample(...p,y);
        assert.ok(hit&&Math.abs(hit.y-y)<.316,'discontinuity '+[index,p,y,hit?.y]);
        y=hit.y;
      }
    });
    assert.ok(Math.abs(y-start)<.026);
  }
  for(const p of [[420,-980],[433,-982],[408,-974],[444,-978],[476,-988],[428,-946],
    [453,-974],[513,-953],[340.48,-968.83],[386.97,-935.56],[347.05,-927.63],[77.26,-1137.08]]){
    const hit=walk.sample(...p,.42);
    assert.ok(hit&&hit.y>.09,String(p));
  }
});

test('main roads retain all lanes beside the IFC and X3 drop-offs, signs and planted medians',t=>{
  const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
  main.local=graph;main.addLandmarkPlaces(riverStops);
  for(const {id,arrival}of x3Stops){
    const p=main.places.find(p=>p.id===id),r=main.road(p.road),a=r.at(p.s);
    assert.ok(r.data.osmWays.includes(arrival.way));
    assert.ok(len([a.x,a.z],arrival.point)<.025);
    assert.ok(main.path(p,main.places.find(q=>q.id==='ifc-mall'))?.length>0);
  }
  const probe=columnIndex([model(t).group,model(t,'mall').group],
    {instances:true,requireAsphalt:false,minHeight:.029});
  for(const i of [...Array.from({length:18},(_,j)=>53647+j),2124,2907,2229,2837,2228,1095,52,1078,'bund-lujiazui']){
    const r=main.road(typeof i==='string'?i:'local-'+i);
    const start=typeof i==='string'?11508:0;
    for(let s=start;s<r.length;s+=.29){
      const [low,high]=r.roadEdges(s);
      for(const u of [low+.73,low*.36,0,high*.36,high-.73])probe(r.at(s,u),r,s);
    }
  }
});
