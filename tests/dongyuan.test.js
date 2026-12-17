import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {azia,bank,gold,aziaId,goldId,dongyuanSite,dongyuanStops,
  innerFoot,northFoot,innerWidths,northWidths,greenFoot,eastDivider,southDivider,innerPaths,
  toOne,toFox,toHotel,toCentral,bankLoop,aziaLoop,sideLane} from '../src/dongyuan-site.js';
import {ringSite,boulevard} from '../src/ring-north-site.js';
import {riverCatalog,riverLocation,shoreWays,shoreBuildings,outsideSites} from '../src/pujiang-sites.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {bankLanding} from '../src/dongyuan.js';
import {streetBuildingRows} from '../src/drivable-clearance.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {joinedEdges} from '../src/street-plan.js';
import {len,mix} from '../src/pujiang-detail.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {green} from '../src/park-sites.js';

const assets=new URL('../dist/assets/',import.meta.url);
const read=file=>JSON.parse(readFileSync(new URL('city-world/'+file+'.json',assets)));
const tile=read('tiles/0_-2');

test('retain all three Dongyuan frontages once in each game mode, including the two-part bank',()=>{
  const {entries}=read('landmarks/catalog'),city=riverCatalog(entries),course=outsideSites(entries,[ringSite,dongyuanSite],'-race');
  for(const id of dongyuanSite.replaceIds){
    assert.ok(tile.b.some(row=>row[5]===id));
    assert.ok(shoreBuildings.has(id));
    assert.deepEqual(city.filter(e=>e.replaceIds?.includes(id)).map(e=>e.id),['dongyuan']);
    assert.ok(!city.concat(course).some(e=>e.surveyIds?.includes(id)));
  }
  for(const [id,height] of [[aziaId,168.8],[goldId,206]]){
    const row=tile.b.find(r=>r[5]===id);
    const [y,ring,base,style,holes]=row;
    assert.equal(streetBuildingRows([row],true)[0][0],height);
    assert.equal(streetBuildingRows([[y,base,ring,style,holes,id]])[0][0],height);
  }
  const [az,b]=dongyuanStops;
  assert.match(riverLocation(...az.center),/汇亚/);
  assert.match(riverLocation(...b.center),/上海银行/);
  assert.match(riverLocation(...gold(22,-22)),/黄金置地/);
});

test('the shoulders of Bank of Shanghai end at 230 m with separate slender masts up to 252 m',t=>{
  const model=shoreModel('dongyuan',true);
  t.after(()=>model.release());
  const group=model.group;
  assert.ok(model.buildings.some(b=>b.height===230&&b.base>180));
  assert.ok(!model.buildings.some(b=>b.height===252));
  let tips=new Set();
  for(const o of group.children){
    const {position,uv}=o.geometry.attributes;
    assert.ok(position.array.every(Number.isFinite)&&uv.array.every(Number.isFinite),o.name);
    if(o.isInstancedMesh){
      assert.ok(o.instanceMatrix.array.every(Number.isFinite));
      continue;
    }
    for(let j=0;j<position.count;j++){
      if(position.getY(j)<230.01)continue;
      const [x,z]=bank.local(position.getX(j),position.getZ(j));
      const centre=x<28?10.2:46.73;
      assert.ok(Math.hypot(x-centre,z+16.85)<.39);
      if(position.getY(j)>251.99)tips.add(centre);
    }
  }
  assert.equal(tips.size,2);
  const glass=group.getObjectByName('东园路 · 汇亚玻璃与上海银行办公窗');
  const illuminated=glass.material.envMapIntensity;
  model.setNight(false);
  assert.ok(glass.material.envMapIntensity>illuminated);
});

function sampleLine(line,sample,step){
  for(let i=1;i<line.length;i++){
    const first=line[i-1],last=line[i],n=Math.ceil(len(first,last)/step);
    for(let j=0;j<=n;j++)sample(...mix(first,last,j/n));
  }
}

test('both outer kerbs and the two planted traffic islands clear all mapped driving lanes',()=>{
  const {graph}=loadNetwork(fileURLToPath(assets));
  function clear(x,z){
    const hit=graph.nearest(x,z,{radius:21,y:0});
    if(!hit)return;
    const {road,s}=hit,q=road.at(s);
    const d=Math.hypot(x-q.x,z-q.z)-road.roadEdges(s)[1];
    assert.ok(d>.19,road.name(s)+' '+[x,z,d]);
  }
  for(const ring of [eastDivider,southDivider])sampleLine([...ring,ring[0]],clear,.24);
  for(const [line,widths] of [[innerFoot,innerWidths],[northFoot,northWidths]]){
    const edges=joinedEdges(line,p=>2*(widths[line.indexOf(p)]??1.78));
    sampleLine(edges.map(e=>e.right),clear,.24);
  }
  for(const id of [168949176,958766049,1108464060,965004766,965004776,965004777,10210604]){
    assert.ok(tile.r.some(r=>r[5]===id&&r[4]===0));
    assert.ok(!shoreWays.has(id));
  }
});

test('street grades reach both paired flights, the open lobby and the park through the two refuges',t=>{
  const scene=new Scene(),walls=scene.userData.walls=new StreetAcoustics();
  scene.userData.walkBase=-.44;
  for(const name of ['dongyuan','ring','lake']){
    const model=shoreModel(name,false);
    t.after(()=>model.release());
    scene.add(model.group);
    if(model.barriers)walls.addModel(model.barriers);
    for(const b of model.buildings??[])addBuildingWalls(walls,b.ring,[],b.base,b.height);
  }
  scene.updateMatrixWorld(true);
  const walk=createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{extent:[0,-2048,1024,-1024],wet:()=>false}});
  const go=(points,start)=>{
    let y=start;
    sampleLine(points,(x,z)=>{
      const next=walk.sample(x,z,y);
      assert.ok(next&&Math.abs(y-next.y)<.221,'step '+[x,z,y,next?.y]);
      y=next.y;
    },.145);
    return y;
  };
  const parkPath=green.paths[1467947087][1].toReversed();
  for(const line of [...innerPaths,toFox,toHotel,toCentral.concat(parkPath),toOne,greenFoot,aziaLoop,bankLoop,sideLane]){
    const y=go(line,.16);
    if(line===innerPaths[3]||line===innerPaths[4])assert.ok(Math.abs(y-bankLanding)<.012);
    if(line===innerPaths[2])assert.ok(Math.abs(y-.178)<.012);
    go(line.toReversed(),y);
  }
  for(const start of dongyuanStops)assert.ok(walk.sample(...start.center,start.level));
  // Sample both shoulders with the street tiles absent. A void between
  // either sidewalk and the road would drop a pedestrian to the base.
  for(const v of [35,56,77,89,132,169,191]){
    const centre=-.36+3.77*(v-30.41)/167.69;
    go([boulevard(centre-4.5,v),boulevard(centre+6.5,v)],.08);
  }
  for(const point of [azia(13,-3),azia(31,-8.64),bank(26,1),gold(20,10)])
    assert.equal(walk.sample(...point,.16),null);
});
