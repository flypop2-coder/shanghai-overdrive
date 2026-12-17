import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Scene} from 'three';
import catalog from '../dist/assets/city-world/landmarks/catalog.json' with {type:'json'};
import tile from '../dist/assets/city-world/tiles/0_-2.json' with {type:'json'};
import data from '../dist/assets/shanghai/districts.json' with {type:'json'};
import {shoreModel} from '../src/pujiang-waterfront.js';
import {shoreWays,shoreBuildings,riverCatalog,riverLocation,outsideSites} from '../src/pujiang-sites.js';
import {centuryGallery} from '../src/century-gallery.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {PedestrianTraversal} from '../src/pedestrian-traversal.js';
import {passageLevel,passageView,drawPassageMap} from '../src/passage-map.js';
import {passageWalks,passageStarts,gardenStart,passageSite,passageWays,passageLocation,limitPassageCamera,
  plazaLevel,mezzanine,concourse as low,inPassageCourt,hallCenter,streetAt,streetLength,
  ifcGate,jinGate,towerTurn,shopFront,streetZ} from '../src/financial-passage.js';

test('park openings replace both obsolete building shells, model unloads its custom materials',()=>{
  const city=riverCatalog(catalog.entries),race=outsideSites(catalog.entries,[passageSite],'-race');
  for(const id of passageSite.replaceIds){
    assert.ok(shoreBuildings.has(id));
    assert.deepEqual(city.filter(e=>e.replaceIds?.includes(id)).map(e=>e.id),[passageSite.id]);
    assert.ok(![...city,...race].some(e=>e.surveyIds?.includes(id)));
  }
  for(const id of passageWays)assert.ok(shoreWays.has(id));
  const m=shoreModel('passage',false);
  let releases=0;
  for(const child of m.group.children){
    for(const a of Object.values(child.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
    if(child.isInstancedMesh)assert.ok(child.instanceMatrix.array.every(Number.isFinite));
    if(/玻璃栏板|波纹地面/.test(child.name))child.material.addEventListener('dispose',()=>releases++);
  }
  const sign=m.group.children.find(o=>o.name.includes('场馆字标')).material;
  const brightness=sign.color.r;
  m.setNight(true);assert.ok(sign.color.r>brightness);
  m.setNight(false);assert.equal(sign.color.r,brightness);
  m.release();assert.equal(releases,2);
});

function streetScene(t){
  const scene=new Scene(),walls=scene.userData.walls=new StreetAcoustics();
  scene.userData.walkBase=0;
  scene.userData.groundOpening=inPassageCourt;
  for(const m of [shoreModel('plazas',false),centuryGallery(data.streets,false),shoreModel('passage',false)]){
    scene.add(m.group);t.after(()=>m.release());walls.addModel(m.barriers);
    for(const b of m.buildings??[])addBuildingWalls(walls,b.ring,[],b.base??0,b.height);
  }
  for(const [h,a,z,,holes,id]of tile.b)if(!shoreBuildings.has(id))addBuildingWalls(walls,a,holes,z,h);
  scene.updateMatrixWorld(true);
  return createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{extent:[0,-2048,1024,0],wet:()=>false}});
}
function follow(surfaces,path,y){
  const walker=new PedestrianTraversal();
  let pos={x:path[0][0],z:path[0][1],y};
  for(const [x,z] of path.slice(1)){
    const dx=x-pos.x,dz=z-pos.z,n=Math.ceil(Math.hypot(dx,dz)/.065);
    for(let j=0;j<n;j++){
      const next=walker.move(surfaces,pos,dx/n,dz/n,1/30,{allowActions:false});
      assert.ok(next?.distance>0&&Math.abs(next.hit.y-y)<.238,'blocked at '+[pos.x,y,pos.z]);
      pos=next;y=next.hit.y;
    }
    assert.ok(Math.hypot(x-pos.x,z-pos.z)<.001);
  }
  return y;
}
test('both courtyards, two floors, four destinations and the park can be walked both ways without jumping',t=>{
  const surfaces=streetScene(t);
  for(const [i,line]of passageWalks.entries()){
    const start=i<2?plazaLevel:low;
    const y=follow(surfaces,line,start);
    assert.ok(Math.abs(y-(i===4?mezzanine+1.105:low))<.01);
    assert.ok(Math.abs(follow(surfaces,line.toReversed(),y)-start)<.01);
  }
  const park=[
    [gardenStart.center,[388.3,-1185.1],[407.82,-1185.1],passageWalks[1][0]],
    [[374.22,-1279.3],[374.22,-1284.4],[386.477,-1284.747],[387.799,-1231.095],
      [388.32,-1209.79],[387.24,-1190.12],[388.3,-1185.1],[407.82,-1185.1],[407.82,-1187.6]],
    [[374.22,-1284.4],[381,-1284.5],[381.35,-1307],[380,-1352],[383.64,-1364.54]],
    [[388.3,-1185.1],[372.33,-1189.19],[366.49,-1184.06]],
    [[366.49,-1184.06],[365.58,-1167.3],[367.31,-1155.05]],
    [[382,-1284.5],[366.97,-1284.35],[349,-1284.4]]];
  for(const line of park){
    const start=surfaces.sample(...line[0],plazaLevel).y,end=follow(surfaces,line,start);
    assert.ok(end>=0&&end<=.54);
    assert.ok(Math.abs(follow(surfaces,line.toReversed(),end)-start)<.025);
  }
  for(const [i,{center,level}] of passageStarts.entries()){
    assert.ok(Math.abs(surfaces.sample(...center,level).y-low)<.01);
    const line=[center,i?[454,streetZ]:hallCenter];
    for(const dir of [line,line.toReversed()])assert.ok(Math.abs(follow(surfaces,dir,low)-low)<.01);
  }
  for(const [x,z,y]of [[...ifcGate,low],[...jinGate,mezzanine+1.105],[towerTurn,shopFront,low],[633,streetZ,low]])
    assert.ok(!surfaces.sample(x,z,y),'door at '+[x,z]);
  assert.ok(!surfaces.sample(...hallCenter,mezzanine));
});

test('floor plans follow the curved public passage, avoid unrelated tunnels and fit a landscape phone',()=>{
  const parked={x:342,z:-1268};
  const player=([x,z],y=low)=>({x,z,y,parked});
  assert.equal(passageLevel(player(hallCenter,plazaLevel)),0);
  assert.equal(passageLevel({...player(hallCenter),parked:null}),0);
  assert.equal(passageLevel(player([412,-1247],mezzanine)),1);
  assert.equal(passageLevel(player([519,-1171])),0);
  for(let d=0;d<streetLength;d+=.65)assert.equal(passageLevel(player(streetAt(d))),2);
  for(const {center}of passageStarts){
    assert.ok(riverLocation(...center,true,low).length<9);
    assert.ok(passageLocation(...center,low).length>8);
  }
  const w=800,h=278;
  for(const [level,ends]of [[1,[jinGate]],[2,[ifcGate,[towerTurn,shopFront],[633,streetZ]]]]){
    const v=passageView(level,w,h);
    for(const [x,z]of ends){
      assert.ok(Math.abs(x-v.x)*v.scale<w/2);
      assert.ok(Math.abs(z-v.z)*v.scale<h/2);
    }
  }
  const text=[],ctx=new Proxy({fillText:label=>text.push(label)},{get:(o,p)=>o[p]??(()=>{})});
  const who=player(hallCenter);
  assert.ok(drawPassageMap(ctx,{...who,scale:.45},91,42,true,2,who));
  assert.deepEqual(text,['B2']);
  assert.equal(drawPassageMap(ctx,{...who,scale:.45},w,h,false,2,who),false);
});

test('a raised orbit stays below closed ceilings but can look up through open wells',()=>{
  function height(x,z){
    const foot={x,z,y:low},focus={x,z,y:low+1.3},eye={x:x+.25,z,y:3};
    limitPassageCamera(foot,focus,eye);return eye.y;
  }
  assert.ok(height(492,streetZ)<=low+3.87);
  assert.ok(height(323,ifcGate[1])<=low+3.29);
  assert.ok(height(...hallCenter)<-1);
  for(const p of [[363,-1270],[396,-1195]])assert.equal(height(...p),3);
});
