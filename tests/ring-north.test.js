import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {readFileSync} from 'node:fs';
import {ringSite,ringStops,kempId,kempHeight,rampId,hotel,dbs,fox,hotelDrive,stationApproach,pavement,walks} from '../src/ring-north-site.js';
import {riverCatalog,riverLocation,outsideSites,shoreBuildings,shoreWays} from '../src/pujiang-sites.js';
import {stationWalk} from '../src/river-culture-sites.js';
import {streetBuildingRows} from '../src/drivable-clearance.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {len} from '../src/pujiang-detail.js';
const data=file=>JSON.parse(readFileSync(new URL('../dist/assets/city-world/'+file+'.json',import.meta.url)));
const tiles=['0_-2','0_-3'].map(id=>data('tiles/'+id));

test('neither waterfront scene draws the default towers behind the new glass',()=>{
  const rows=tiles.flatMap(t=>t.b),entries=data('landmarks/catalog').entries;
  const city=riverCatalog(entries),race=outsideSites(entries,[ringSite],'-race');
  for(const id of ringSite.replaceIds){
    assert.ok(shoreBuildings.has(id));
    assert.equal(city.filter(e=>e.replaceIds?.includes(id)).length,1);
    assert.ok(!city.concat(race).some(e=>e.surveyIds?.includes(id)));
  }
  for(const e of race){
    const other=city.find(r=>e.id===r.id);
    if(other)assert.deepEqual(other.surveyIds,e.surveyIds);
  }
  assert.equal(streetBuildingRows(rows,true).find(r=>r[5]===kempId)[0],kempHeight);
  assert.equal(streetBuildingRows(rows,true).find(r=>r[5]===rampId)[0],3.75);
  for(const [i,s] of ringStops.entries())assert.match(riverLocation(...s.center),i?/富士康/:/凯宾斯基/);
  assert.match(riverLocation(...dbs(24,76)),/星展/);
});

test('Baibu Street and both directions on the ring remain connected at their original junctions',()=>{
  const ways=tiles.flatMap(t=>t.r);
  const get=id=>ways.filter(t=>t[5]===id);
  for(const [id,width] of [[10210604,9.9],[1192341084,9.6],[40784602,9],[165985307,7],[10211658,6.6],[164972553,3.8],[164957788,3.8],[965004741,3.8]]){
    assert.ok(!shoreWays.has(id));
    const rows=get(id);
    assert.ok(rows.length>0);
    for(const [,w,,layer,kind] of rows)assert.deepEqual([w,layer,kind],[width,0,0]);
  }
  const baibu=get(40784602).flatMap(t=>t[2]);
  const length=get(40784602).reduce((s,r)=>s+r[2].slice(1).reduce((v,p,i)=>v+len(r[2][i],p),0),0);
  assert.ok(length>136&&length<142);
  for(const id of [1192341084,165985307])assert.ok(get(id).some(row=>row[2].some(p=>baibu.some(q=>len(p,q)<.01))));
  for(const id of [165367179,166125930])assert.ok(get(id).every(row=>row[4]===4));
});

test('roof setbacks, height, module positions and UVs survive a night switch',t=>{
  const m=shoreModel('ring',false);
  t.after(()=>m.release());
  const layers=m.buildings.map(b=>[b.base,b.height]);
  for(const pair of [[0,22],[22,104],[0,90],[0,17.86],[17.86,95]])assert.ok(layers.some(([y,h])=>pair[0]===y&&pair[1]===h));
  const tower=m.buildings.find(b=>b.height===95).ring;
  assert.ok(Math.abs(len(tower[0],tower[1])-len(tower[1],tower[2]))<.001);
  const panes=m.group.getObjectByName('陆家嘴环路 · 客房与双层办公幕墙');
  const aia=shoreModel('aia',true);
  t.after(()=>aia.release());
  const neighbour=aia.group.getObjectByName('友邦金融中心 · 竖梃与分层办公玻璃');
  assert.notEqual(panes.material.customProgramCacheKey(),neighbour.material.customProgramCacheKey());
  panes.geometry.computeBoundingBox();
  assert.equal(panes.geometry.boundingBox.max.y,104);
  for(const night of [true,false]){
    m.setNight(night);
    for(const mesh of m.group.children){
      for(const att of Object.values(mesh.geometry.attributes))assert.ok(att.array.every(Number.isFinite),mesh.name);
      if(mesh.isInstancedMesh)assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    }
    assert.equal(panes.material.envMapIntensity,night?.34:1.09);
  }
});

test('walk both ways around the block, into the forecourts and over Binjiang to Wangjiang 5',t=>{
  const scene=new Scene(),walls=scene.userData.walls=new StreetAcoustics();
  scene.userData.walkBase=-.1;
  for(const id of ['ring','wang']){
    const model=shoreModel(id,false);
    t.after(()=>model.release());
    scene.add(model.group);
    walls.addModel(model.barriers);
    for(const b of model.buildings)addBuildingWalls(walls,b.ring,[],b.base,b.height);
  }
  scene.updateMatrixWorld(true);
  const walk=createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{wet:()=>false,extent:[0,-3072,1024,-1024]}});
  function trace(line,y=.16){
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[X,Z]=line[i],n=Math.ceil(Math.hypot(X-x,Z-z)/.15);
      for(let j=0;j<=n;j++){
        const a=x+(X-x)*j/n,b=z+(Z-z)*j/n,q=walk.sample(a,b,y);
        assert.ok(q&&Math.abs(q.y-y)<.32,JSON.stringify([i,a,b,y,q?.y]));
        y=q.y;
      }
    }
    return y;
  }
  for(const line of [pavement,...walks,hotelDrive,stationApproach.concat(stationWalk.slice(1,4))]){
    const end=trace(line);
    assert.ok(Math.abs(trace(line.toReversed(),end)-.15)<.26);
  }
  for(const [x,z] of [hotel(24,33),dbs(22,11),fox(19,55),hotel(4.1,93.3)])assert.ok(!walk.sample(x,z,.15),[x,z].join());
  for(const stop of ringStops)assert.ok(walk.sample(...stop.center,stop.level));
});
