import dongyuanTrees from '../tools/surveys/dongyuan-crowns.json' with {type:'json'};
import {ringTrees} from "../src/ring-north-site.js";
import {fuchengTrees} from '../src/fucheng-streetscape.js';
import wangTrees from '../tools/surveys/wangjiang-crowns.json' with {type:'json'};
import {riverTrees,gongpingTrees} from '../src/river-culture-sites.js';
import ferryTrees from '../tools/surveys/taigong-crowns.json' with {type:'json'};
import {green,quay} from '../src/park-sites.js';
import {plazaTrees} from '../src/ifc-court.js';
import groves from '../tools/surveys/dishui-crowns.json' with {type:'json'};
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Scene} from 'three';
import {parkTrees} from '../src/zhiyang-site.js';
import {pearlLocation,withPearlTrees} from '../src/pearl-site.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {waterTest} from '../src/flight.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {riverCatalog,riverStops,riverLocation,portBridge,terraceStairs,gallery,halls,tower} from '../src/pujiang-sites.js';
const root=new URL('../dist/assets/',import.meta.url);
const data=name=>JSON.parse(readFileSync(new URL('city-world/'+name+'.json',root)));
const river=data('flight-water').tiles;
const sites=['art','north'];

test('all riverside stops are navigable from either district and park on their registered street',()=>{
  assert.equal(riverLocation(...riverStops[1].center,true),'北外滩 · 海事塔');
  assert.equal(riverLocation(...riverStops[1].center),'北外滩 · 国客中心海事塔');
  const {main,graph}=loadNetwork(fileURLToPath(root));
  main.local=graph;
  main.addLandmarkPlaces(riverStops);
  const stops=riverStops.map(({id,street,arrival,center,level})=>{
    const point=main.places.find(p=>p.id===id);
    assert.ok(point,id);
    const road=main.road(point.road),q=road.at(point.s);
    assert.equal(road.name(point.s),street);
    assert.ok(Math.hypot(q.x-arrival.point[0],q.z-arrival.point[1])<.035);
    assert.ok(pearlLocation(...center,level)||riverLocation(...center),id);
    return point;
  });
  for(const a of stops)for(const b of stops){
    if(a!==b)assert.ok(main.path(a,b)?.length>100,a.id+' to '+b.id);
  }
});

test('New plantings in both districts stay outside the actual drivable carriageways',()=>{
  const {main,graph}=loadNetwork(fileURLToPath(root));
  const west=withPearlTrees([],-1,-2),east=withPearlTrees([],0,-2);
  assert.ok(west.length&&east.length&&west.every(([x])=>x<0)&&east.every(([x])=>x>=0));
  assert.deepEqual(withPearlTrees([],0,-3),[]);
  for(const [x,z] of [...west,...east,...parkTrees,...groves,...plazaTrees,...green.trees,...quay.trees,...ferryTrees,...wangTrees,...riverTrees,...gongpingTrees,...ringTrees,...dongyuanTrees,...fuchengTrees]){
    function check(road,s){
      const p=road.at(s);
      if(p.y< -2||p.y>3)return;
      const d=(x-p.x)*p.tx+(z-p.z)*p.tz;
      const b=(z-p.z)*p.tx-(x-p.x)*p.tz;
      const [l,r]=road.roadEdges(s);
      assert.ok(Math.hypot(d,Math.max(0,l-b,b-r))>=1.15,road.name(s)+' at '+[x,z]);
    }
    for(const {road,start,end} of main.nearby(x,z,24)){
      for(let s=start;s<=end;s+=.65)check(road,s);
    }
    const hit=graph.nearest(x,z,{radius:24,y:0});
    if(hit)check(hit.road,hit.s);
  }
});

test('replace the four right footprints exactly once and preserve the event survey',()=>{
  const {entries}=data('landmarks/catalog');
  const city=riverCatalog(entries);
  for(const [id,h,ring] of [[803292747,30,gallery],...halls]){
    const row=data('tiles/'+(id===803292747?'-1_-2':'-1_-3')).b.find(row=>row[5]===id);
    assert.equal(h,row[0]);assert.deepEqual(ring.toSorted(),row[1].toSorted());
    assert.equal(city.filter(e=>e.replaceIds?.includes(id)).length,1);
    assert.ok(!city.some(e=>e.surveyIds?.includes(id)));
    assert.ok(entries.some(e=>e.surveyIds?.includes(id)));
  }
});
function build(name){
  const key=name==='art'?'-1_-2':'-1_-3';
  const site=shoreModel(name,false);
  const scene=new Scene();
  scene.add(site.group);
  scene.updateMatrixWorld();
  const walls=scene.userData.walls=new StreetAcoustics();
  for(const [h,ring,base,,holes] of data('tiles/'+key).b)addBuildingWalls(walls,ring,holes,base,h);
  walls.addModel(site.barriers);
  for(const b of site.buildings??[])addBuildingWalls(walls,b.ring,[],b.base,b.height);
  const survey={extent:[-1024,-3072,0,-1024],wet:waterTest(river[key])};
  const walk=createWalkSurfaces({network:{nearby:()=>[]},scene,survey});
  return {site,walk};
}
for(const name of sites)test(name+' bank renders finite geometry in both lighting modes',()=>{
  const {site}=build(name);
  site.setNight(true);
  for(const child of site.group.children){
    const {position,uv}=child.geometry.attributes;
    assert.ok(position.array.every(Number.isFinite));
    assert.ok(uv.array.every(Number.isFinite));
    if(child.isInstancedMesh)assert.ok(child.instanceMatrix.array.every(Number.isFinite));
  }
  if(name==='art'){
    const mirror=site.group.getObjectByName('镜厅 · 外滩倒影');
    const p=mirror.geometry.attributes.position;
    assert.deepEqual(Array.from(new Set(Array.from(p.array).filter((_,i)=>i%3===1).map(y=>+y.toFixed(2)))).sort((a,b)=>a-b),[7.05,13.05,14.34,26.34]);
    assert.ok(Math.abs(p.getZ(1)-p.getZ(0)-55)<.01);
    assert.equal(mirror.material.uniforms.night.value,1);
    site.setNight(false);
    assert.equal(mirror.material.uniforms.night.value,0);
  }
  site.release();
});

function check(walk,path,start=.2,end=.2){
  for(const [points,initial,target] of [[path,start,end],[path.toReversed(),end,start]]){
    let y=initial;
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[x,z]=points[i],l=Math.ceil(Math.hypot(x-a,z-b)/.18);
      for(let j=0;j<=l;j++){
        const u=a+(x-a)*j/l,v=b+(z-b)*j/l,h=walk.sample(u,v,y);
        assert.ok(h&&Math.abs(h.y-y)<.26,'blocked at '+[u,v,y,h?.y].join(' '));
        y=h.y;
      }
    }
    assert.ok(Math.abs(y-target)<.23);
  }
}

test('MAP river plaza reaches the waterfront and leaves Binjiang Avenue uncovered',()=>{
  const {site,walk}=build('art');
  check(walk,[[-483.2,-1575.8],[-436,-1576]]);
  check(walk,[[-487,-1642],[-495,-1618],[-491,-1559],[-484,-1502]]);
  for(const p of [[-462.1,-1584],[-459,-1559.4]]){
    assert.ok(walk.sample(...p,.08).y<.08);
  }
  assert.equal(walk.sample(-510,-1580,.12),null);
  site.release();
});

test('port bridge has accessible banks, stair opening and separate upper and lower routes',()=>{
  const {site,walk}=build('north');
  check(walk,[[-386.5,-2459.5],[-392,-2446],[-407,-2429],[-425,-2412],riverStops[1].center]);
  check(walk,[riverStops[1].center,[-443,-2405],[-444,-2424],[-455,-2429],...portBridge.toReversed(),[-528,-2411]]);
  check(walk,[[-528,-2411],[-505,-2393],[-495,-2371],[-495,-2359],[-501,-2344],[-510,-2321.5],[-522,-2313.2],[-558,-2287.5],[-656,-2245]]);
  check(walk,[...terraceStairs.toReversed(),[-533,-2340.55],riverStops[2].center,[-580,-2309],[-611,-2286],[-665,-2253]],.15,4.42);
  assert.equal(walk.sample(...tower,.2),null);
  assert.equal(walk.sample(-488,-2408,.18),null);
  site.release();
});
