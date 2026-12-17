import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Scene} from 'three';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {riverCatalog,riverLocation,riverStops,shoreBuildings,shoreWays} from '../src/pujiang-sites.js';
import {bankAxis,huayuanStation as h} from '../src/fucheng-axis.js';
import {bankJunctions} from '../src/fucheng-junctions.js';
import {waterfrontPlatforms,fuchengPaths,fuchengStops,fuchengSite,dockHeights} from '../src/fucheng-site.js';
import {bankWays,bankRing,bankApproach,quay,track,trackSection,trackY,southernRun,
  walkLoop,riverLoop,ferryFlight,fuduAccess,southLanding,gardenY,aboveFerry,landingY} from '../src/dongchang-layout.js';
import {samples} from '../src/dongchang-deck.js';
import {avenueWalks} from '../src/dongchang-walks.js';
import {northApron,southApron,portalGarden} from '../src/dongchang-junctions.js';
import {starFrame as F,starWidth as W,starLength as L,starLevel,starAccess} from '../src/star-of-pu.js';
import {marinaFleet} from '../src/dongchang-marina.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {len,mix} from '../src/pujiang-detail.js';
import {insideRing} from '../src/acoustic-reflections.js';
import {waterTest} from '../src/flight.js';
import {huangpuTideWeight} from '../src/huangpu-channel.js';
import {districtStreetSection} from '../src/district-road-sections.js';
import {crossingZones,crossingRoom} from '../src/street-crosswalks.js';
import {onObservedJunction} from '../src/district-junction-survey.js';
import {columnIndex} from './road-clearance-probe.js';
import catalog from '../dist/assets/city-world/landmarks/catalog.json' with {type:'json'};
import water from '../dist/assets/city-world/flight-water.json' with {type:'json'};

const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
main.local=graph;
main.addLandmarkPlaces(riverStops);
const audited=new Set([10639405,10211620,10639415,164957801,12655537,47283775,47283776,
  961322852,1126658994,1126658995,1126658996,1126659001,1255166880,961323188,1255166895,
  1298040496,1211164731,1211164737,1126658976,1298335698,1192341096,1192341097,
  961322851,961322853,1126658977,40784697,168949178,1255166896,1192417731,10211697]);
const localRoads=graph.data.edges.flatMap(([a,b,w],i)=>
  audited.has(graph.data.ways[w][0])?[main.road('local-'+i)]:[]);
function model(t){
  const m=shoreModel('fucheng',true);
  t.after(()=>m.release());
  return m;
}

test('Fucheng launch points register the fitted street, pedestrian level and nearest place label',t=>{
  const site=model(t),city=riverCatalog(catalog.entries);
  for(const id of fuchengSite.replaceIds){
    assert.deepEqual(city.filter(e=>e.replaceIds?.includes(id)).map(e=>e.id),[fuchengSite.id]);
    assert.ok(shoreBuildings.has(id));
    assert.ok(!city.some(e=>e.surveyIds?.includes(id)));
    assert.ok(dockHeights[id]>0&&bankRing(id).length>=4);
  }
  for(const id of fuchengPaths)assert.ok(shoreWays.has(id));
  for(const {id,arrival,center,level} of fuchengStops){
    const point=main.places.find(p=>p.id===id),road=main.road(point.road),p=road.at(point.s);
    assert.ok(road.data.osmWays.includes(arrival.way));
    assert.ok(len([p.x,p.z],arrival.point)<.025);
    assert.ok(main.path(point,main.places.find(place=>place.id==='ifc-mall'))?.length>0);
    assert.match(riverLocation(...center,false,level),/富城路|拾步街|东昌栈桥|东昌路渡口/);
  }
  for(const m of site.group.children){
    for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite),m.name);
    if(m.isInstancedMesh)assert.ok(m.instanceMatrix.array.every(Number.isFinite));
  }
  const lamps=site.group.getObjectByName('沿江照明'),night=lamps.material.color.r;
  site.setNight(false);
  assert.ok(lamps.material.color.r<night);
  site.setNight(true);
  assert.equal(lamps.material.color.r,night);
  const trim=site.group.getObjectByName('门窗、挑檐、灯柱与沿街小品'),n=trim.count;
  site.update({x:1600,z:-710});
  assert.ok(trim.count>0&&trim.count<n);
  assert.ok(!site.group.getObjectByName('花簇').visible);
  site.update({x:193,z:-710});
  assert.equal(trim.count,n);
  assert.ok(site.group.getObjectByName('花簇').visible);
});

test('marina launches remain in open water between the surveyed piers and follow the tide',t=>{
  const site=model(t),cache=new Map();
  for(const {axis,length,beam} of marinaFleet){
    for(let i=-4;i<=100;i++)for(let j=-10;j<=10;j++){
      const [x,z]=axis(i*.01*length,j*.05*beam);
      const key=Math.floor(x/water.size)+'_'+Math.floor(z/water.size);
      if(!cache.has(key))cache.set(key,waterTest(water.tiles[key]));
      assert.ok(cache.get(key)(x,z));
      assert.equal(huangpuTideWeight(x,z),1);
      for(const id of [165245202,165245207,165246084])assert.ok(!insideRing(bankRing(id),x,z));
    }
  }
  for(const level of [-2.56,-.36,-1.42]){
    for(const part of ['船体','船灯']){
      const m=site.group.getObjectByName('东昌路游艇码头 · '+part);
      m.onBeforeRender(null,{userData:{huangpuTide:{level}}});
      assert.equal(m.matrixWorld.elements[13],level);
    }
  }
});

test('the full accessible shoreline, bridge, both ferry routes and crossings are continuous both ways',t=>{
  const m=model(t),scene=new Scene(),walls=scene.userData.walls=new StreetAcoustics();
  scene.userData.walkBase=0;
  scene.add(m.group);walls.addModel(m.barriers);
  for(const {ring,base,height} of m.buildings)addBuildingWalls(walls,ring,[],base??0,height);
  scene.updateMatrixWorld(true);
  const walk=createWalkSurfaces({scene,network:{nearby:()=>[]},
    survey:{extent:[-1024,-2048,1024,0],wet:()=>false}});
  let distance=0;
  function check(pts,from=landingY,to=landingY){
    for(const [line,y0,y1]of [[pts,from,to],[pts.toReversed(),to,from]]){
      let y=y0;
      for(let i=1;i<line.length;i++){
        const a=line[i-1],b=line[i],n=Math.ceil(len(a,b)/.095);
        distance+=len(a,b);
        for(let j=0;j<=n;j++){
          const p=mix(a,b,j/n),e=walk.sample(...p,y);
          if(!e||Math.abs(e.y-y)>.275)assert.fail('discontinuity at '+[p,y,e?.y]);
          y=e.y;
        }
      }
      assert.ok(Math.abs(y-y1)<.27);
    }
  }
  const path=(a,b,fn)=>samples(a,b,.82).map(s=>fn(s));
  const cycle=s=>track(s,trackSection(s).centre),run=s=>track(s,trackSection(s).runner+1.41);
  assert.ok(Math.abs(track.end-track.start-515)<.5);
  check(path(track.start+.2,track.end-.2,cycle));
  check([...path(track.start+.2,268,run),...path(3.4,southernRun.end-.08,southernRun)]);
  check([...path(.1,riverLoop.end-.04,walkLoop),run(42.23),...path(43,67,run)],landingY,trackY(67));
  check([cycle(144),...path(.08,ferryFlight.end-.11,ferryFlight)],aboveFerry);
  check([...path(2,42,run).reverse(),quay(22.46,16.39),quay(23.38,20.79),quay(23.5,26.88),
    ...path(.22,48.4,walkLoop).reverse()],gardenY);
  check(bankApproach.slice(0,-1));
  check(fuduAccess);
  check(southLanding);
  const jin=bankWays[964420101],fu=bankWays[914661625];
  check(jin,.21,.27);check(fu,.27,.21);
  check([...jin.slice(2,4).reverse(),quay(199,53.92),quay(227,53.86),fu[3],fu[2]],.26,.25);
  check([jin.at(-1),quay(211,79.61),fu[0]],.27,.27);
  check([...bankWays[964420083],...bankWays[964420092].slice(1)]);
  for(const id of [964420102,914661626,964420087,964420094,964420095,964420096,964420079,165245205])check(bankWays[id]);
  for(const id of starAccess)check(bankWays[id],landingY,starLevel);
  check([F(14.71,1.28),F(1.01,1.28),F(1.01,W-1.24),F(L-1.05,W-1.24),F(L-1.05,19.1)],starLevel,starLevel);
  for(const [i,x,z]of [[0,14.66,56.94],[1,56.94,87.92]])
    check([...bankWays[starAccess[i]],F(x,1.27),F(z,1.27),...bankWays[starAccess[i+1]].toReversed()]);
  for(const {crossings} of bankJunctions)for(const [a,b] of crossings)check([a,b],.08,.08);
  for(const [id,a,b,...offsets] of [[10639405,26,133,-6.03,6.88],[1211164737,11,94,-6.04,6.16],
      [1211164737,126,313,-6.84,7.27],[1211164737,h+22.5,h+225,-7.48,7.76],
      [10211620,21.26,91,-8.8,8.82],[1126658976,24,184,-9.21],[961322851,25,58,7.83],[961322853,23.6,59,7.41]])
    for(const d of offsets)check(path(a,b,s=>bankAxis(id).at(s,d)));
  for(const {line} of avenueWalks)check(line);
  check(path(22.1,57.9,s=>bankAxis(961322851).at(s,northApron(s)+2.88)));
  check(path(18.41,61.9,s=>bankAxis(961322853).at(s,southApron(s)+2.99)));
  for(const {at}of waterfrontPlatforms)check([at(-6,.67),at(5.7,.67)]);
  for(const {center,heading,level} of fuchengStops)
    check([center,[center[0]+Math.sin(heading)*2,center[1]-Math.cos(heading)*2]],level,level);
  assert.ok(distance>11600);
});

test('street profiles stay consistent along the fitted Fucheng and Dongchang ways',()=>{
  const profiles=[
    [10639405,7.6,1,1],[1211164737,9.2,1,1],[10211620,12.4,2,2],[1126658977,12.4,2,2],
    [1126658976,12.8,2,2],[1298335698,12.8,2,2],[1192341096,10.6,1,1],
    [1192341097,9.8,2,0],[961322851,9.8,2,0],[961322853,10.6,2,0],
    [12655537,7.4,2,0],[1255166880,7.4,2,0],[1126658995,7.4,2,0],[1126658996,7.4,2,0],
    [47283775,7,2,0],[47283776,7,2,0],
  ];
  for(const [way,w,lanes,opposite]of profiles){
    const {width,forward,opposing}=districtStreetSection(way),axis=bankAxis(way);
    assert.deepEqual([width,forward,opposing],[w,lanes,opposite]);
    const edges=localRoads.filter(r=>r.data.osmWays.includes(way));
    assert.ok(edges.length>0);
    for(const r of edges){
      for(let s=.13;s<r.length;s+=.61){
        const {x,z}=r.at(s);
        const nearest=axis.closest(x,z);
        assert.ok(nearest.dist<.11,[way,s,nearest.dist].join());
        const [left,right]=r.roadEdges(s);
        assert.ok(Math.abs(right-left-2*axis.half(nearest.s))<.03,[way,s,left,right].join());
      }
    }
  }
});

test('stopped traffic and approaching trucks yield before the painted stripe',()=>{
  const stripes=bankJunctions.flatMap(j=>j.crossings);
  assert.equal(stripes.length,23);
  const controlled=new Set();
  for(const r of localRoads)for(const {stripe,from,to} of crossingZones(r)){
    const {x,z}=stripe;
    const i=stripes.findIndex(([a,b])=>x===(a[0]+b[0])*.5&&z===(a[1]+b[1])*.5);
    if(i===-1)continue;
    controlled.add(i);
    for(const sign of [-1,1]){
      const s=sign>0?from-13:to+13;
      if(s<0||s>r.length)continue;
      const wait=crossingRoom(r,s,sign,10,85,{x,z,y:.14});
      assert.ok(wait>=0&&wait<8);
      assert.ok(crossingRoom(r,s,sign,10,85,{x,z,y:5})>wait);
      assert.ok(crossingRoom(r,s,sign,10,12,null)<8);
    }
  }
  // The driveway of w964446753 is a service road outside ambient traffic.
  assert.deepEqual(stripes.filter((_,i)=>!controlled.has(i)),[bankJunctions[2].crossings[1]]);
  assert.ok(insideRing(portalGarden,696.8,-807.5));
  assert.ok(!onObservedJunction(696.8,-807.5));
});

test('signs, planters, bridge columns and sheltered bus stops remain clear of the carriageways',t=>{
  const probe=columnIndex([model(t).group],{instances:true,requireAsphalt:false,minHeight:.032});
  let n=0;
  for(const r of localRoads){
    for(let s=.07;s<r.length;s+=.41){
      const [l,h]=r.roadEdges(s);
      for(const u of [l+.28,l+.87,(l-1.24)/2,-1.19,1.19,(h+1.24)/2,h-.87,h-.28]){
        const p=r.at(s,u);
        probe(p,r,s);n++;
      }
    }
  }
  assert.ok(n>50000);
});
