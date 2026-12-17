import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3,Raycaster} from 'three';
import {fileURLToPath} from 'node:url';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {riverCatalog,riverLocation,riverStops,shoreWays,shoreBuildings} from '../src/pujiang-sites.js';
import {arcade,arcadeY,arcadeDistance,arcadeHalf,limitArcadeCamera,ifcPlot,mallSite,mallStops,
  ifcMetro,ifcDrives,ifcFootways,turningCentre,turningLoop,gardenWalk,southPaths,
  podium,residence,cornerBlocks,gardenStop,southBeds,oldLawn} from '../src/ifc-precinct.js';
import {insideRing} from '../src/acoustic-reflections.js';
import {centuryY} from '../src/century-site.js';
import {createCenturySkywalk} from '../src/century-skywalk.js';
import {centuryGallery} from '../src/century-gallery.js';
import {linkDeck,galleryY} from '../src/tower-sites.js';
import {len,mix} from '../src/pujiang-detail.js';
import {streetBuildingRows} from '../src/drivable-clearance.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {columnIndex} from './road-clearance-probe.js';
import tile from '../dist/assets/city-world/tiles/0_-2.json' with {type:'json'};
import catalog from '../dist/assets/city-world/landmarks/catalog.json' with {type:'json'};
import district from '../dist/assets/shanghai/districts.json' with {type:'json'};

function model(t,night=false){
  const m=shoreModel('mall',night);
  t.after(()=>m.release());
  return m;
}
function visit(t){
  const scene=new Scene(),walls=scene.userData.walls=new StreetAcoustics();
  const m=model(t);
  scene.userData.walkBase=0;
  for(const site of [m,createCenturySkywalk(district.streets,[],false),centuryGallery(district.streets,false)]){
    if(site!==m)t.after(()=>site.release());
    scene.add(site.group);
    walls.addModel(site.barriers);
    for(const b of site.buildings??[])addBuildingWalls(walls,b.ring,[],b.base??0,b.height);
  }
  for(const [h,a,z,,holes,id]of streetBuildingRows(tile.b,true))
    if(!shoreBuildings.has(id))addBuildingWalls(walls,a,holes,z,h);
  scene.updateMatrixWorld(true);
  const walk=createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{extent:[0,-2048,1024,0],wet:()=>false}});
  return {scene,walk};
}
function trace(walk,line,y,level){
  for(let j=1;j<line.length;j++){
    const a=line[j-1],b=line[j],n=Math.ceil(len(a,b)/.085);
    for(let i=0;i<=n;i++){
      const p=mix(a,b,i/n),hit=walk.sample(...p,y);
      assert.ok(hit&&Math.abs(y-hit.y)<.25,'discontinuous at '+[p,y,hit?.y]);
      if(level!=null)assert.ok(Math.abs(level-hit.y)<.022,'wrong storey at '+[p,hit.y]);
      y=hit.y;
    }
  }
  return y;
}

test('IFC replacement heights, footprints and material ownership are consistent at every distance',t=>{
  const city=riverCatalog(catalog.entries),b=streetBuildingRows(tile.b,true);
  for(const id of mallSite.replaceIds){
    assert.deepEqual(city.filter(e=>e.replaceIds?.includes(id)).map(e=>e.id),[mallSite.id]);
    assert.ok(!city.some(e=>e.surveyIds?.includes(id)));
  }
  for(const [id,h]of [[165166878,85],[964446779,4.64]])assert.equal(b.find(v=>v[5]===id)[0],h);
  for(const id of [...ifcDrives,...ifcFootways,166547298,964446776])assert.ok(shoreWays.has(id));
  const site=model(t,true);
  assert.ok(site.buildings.find(v=>v.ring===residence&&v.height===85));
  assert.equal(site.buildings.filter(b=>b.ring===podium).length,2);
  for(const block of cornerBlocks)assert.ok(site.buildings.some(b=>block.ring===b.ring));
  const facets=site.group.getObjectByName('国金中心商场 · 三角拼花玻璃幕墙');
  const entry=site.group.getObjectByName('商场东门 · 斜面玻璃倒影');
  assert.ok(facets.geometry.attributes.position.count>1000);
  assert.equal(entry.userData.flightStructure,true);
  const night=facets.material.envMapIntensity;
  site.setNight(false);assert.ok(facets.material.envMapIntensity>night);
  site.setNight(true);assert.equal(facets.material.envMapIntensity,night);
  for(const obj of site.group.children){
    for(const a of Object.values(obj.geometry.attributes))assert.ok(a.array.every(Number.isFinite),obj.name);
    if(obj.isInstancedMesh)assert.ok(obj.instanceMatrix.array.every(Number.isFinite));
  }
});

test('Century Skywalk to Century Gallery via both IFC doors is continuous in both directions',t=>{
  const {walk,scene}=visit(t);
  assert.equal(arcadeY,centuryY);
  assert.equal(arcadeY,galleryY);
  assert.deepEqual(arcade[0],podium[15]);
  assert.deepEqual(arcade[0],ifcPlot[520629581].at(-1));
  assert.deepEqual(arcade.at(-1),podium[20]);
  assert.ok(len(arcade.at(-1),linkDeck[0])<.02);
  const d=arcade.slice(1).reduce((v,q,i)=>v+len(arcade[i],q),0);
  assert.ok(d>56&&d<56.5);
  const line=[...ifcPlot[520629581].slice(0,-1),...arcade,...linkDeck.slice(1)];
  for(const path of [line,line.toReversed()])trace(walk,path,arcadeY,arcadeY);
  // A collision opening must also be a real visual opening: cast through
  // the inside and outside skins, glass triangles and bottom of both signs.
  const ray=new Raycaster();
  const meshes=[];
  scene.traverseVisible(o=>{if(o.isMesh&&o.layers.mask)meshes.push(o)});
  for(const index of [0,arcade.length-1]){
    const [x,z]=arcade[index],dir=index===0?1:-1,[u,v]=arcade[index+dir];
    const axis=new Vector3(u-x,0,v-z).normalize();
    for(const y of [.76,1.58,2.24])for(const s of [-.6,0,.6]){
      ray.ray.origin.set(x+s*axis.z,arcadeY+y,z-s*axis.x).addScaledVector(axis,-1.6);
      ray.ray.direction.copy(axis);ray.far=3.5;
      const first=ray.intersectObjects(meshes,false)[0];
      assert.ok(!first,'door blocked by '+first?.object.name+' at '+[index,s,y]);
    }
  }
  for(const p of arcade.slice(1,-1))assert.equal(riverLocation(...p,false,arcadeY),'国金中心商场 · 二层连廊');
  assert.notEqual(riverLocation(...arcade[4],false,.1),'国金中心商场 · 二层连廊');
});

test('walking camera stays inside the turns and is unconstrained on the open deck',()=>{
  const [x,z]=arcade[5],foot=new Vector3(x,arcadeY,z),focus=foot.clone().add(new Vector3(0,1.5,0));
  for(const delta of [[-7,0,0],[8,0,-.2],[0,6,0],[0,-6,0]]){
    const eye=focus.clone().add(new Vector3(...delta));
    limitArcadeCamera(foot,focus,eye);
    assert.ok(eye.y>=arcadeY+.17&&eye.y<=arcadeY+3.94);
    assert.ok(arcadeDistance(eye.x,eye.z)<=arcadeHalf-.17);
    assert.ok(eye.distanceTo(focus)>.6);
  }
  const start=new Vector3(287,arcadeY,-1472),eye=start.clone();
  limitArcadeCamera(start,focus,eye);
  assert.ok(eye.equals(start));
});

test('street landings, forecourts, service paths, tactile walk and round drive return to their starts',t=>{
  const {walk}=visit(t);
  for(const {center,id} of mallStops)for(const area of [oldLawn,...southBeds]){
    for(const dx of [-.65,0,.65])for(const dz of [-.65,0,.65]){
      assert.ok(!insideRing(area,center[0]+dx,center[1]+dz),id+' overlaps planted area');
    }
  }
  const paths=[turningLoop,gardenWalk,...southPaths,...ifcFootways.map(id=>ifcPlot[id]),
    ...ifcDrives.map(id=>id===803292727?ifcPlot[id].slice(0,-2):ifcPlot[id]),
    [mallStops[1].center,[276,-1323],[268.45,-1330]],
    [mallStops[2].center,[220,-1268.45],[215.6,-1271.19]],
    [mallStops[3].center,[68,-1359],[81,-1367],[83,-1371.5]],
    [[279,-1374],[275,-1375],[273.45,-1375.8]],[[209,-1204],[206,-1209],[202.5,-1212.63]]];
  for(const path of paths){
    const initial=walk.sample(...path[0],path===gardenWalk?.42:.14)?.y;
    assert.ok(Number.isFinite(initial),String(path[0]));
    const y=trace(walk,path,initial);
    assert.ok(Math.abs(trace(walk,path.toReversed(),y)-initial)<.035);
  }
  assert.ok(!walk.sample(...turningCentre,.13));
  for(const {id,center} of ifcMetro)assert.equal(riverLocation(...center,false,.14),'陆家嘴站 · '+id+'号口');
  assert.match(riverLocation(...gardenStop,false,.15),/公交站/);
});

test('IFC street furniture and entrance canopies leave driving lanes clear',t=>{
  const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
  main.local=graph;main.addLandmarkPlaces(riverStops);
  const site=model(t);
  const probe=columnIndex([site.group],{instances:true,requireAsphalt:false,minHeight:.143});
  for(const {id,arrival} of mallStops){
    const p=main.places.find(p=>p.id===id),r=main.road(p.road);
    assert.ok(r.data.osmWays.includes(arrival.way));
    for(let s=.06;s<r.length;s+=.25){
      const {forward}=r.carriageway(s);
      for(let i=0;i<forward;i++)for(let dx of [-.96,0,.96])probe(r.at(s,r.trafficLane(s,false,i)+dx),r,s);
    }
  }
});
