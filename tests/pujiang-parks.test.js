import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from 'three';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {riverCatalog,riverLocation,shoreWays} from '../src/pujiang-sites.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {waterTest} from '../src/flight.js';
import {parkBuildings,green,quay,matrixPoint as at,matrixY,eastArm,northArm,greenStart,matrixStart} from '../src/park-sites.js';
import {frame} from '../src/pujiang-detail.js';
import {insideRing} from '../src/acoustic-reflections.js';
import {shoals} from '../src/green-koi.js';
import {lawnY} from '../src/central-green.js';

const data=path=>JSON.parse(readFileSync(new URL('../dist/assets/city-world/'+path+'.json',import.meta.url)));
const river=data('flight-water').tiles;
function setup(name,t){
  const site=shoreModel(name,false),scene=new Scene();
  scene.add(site.group);scene.updateMatrixWorld();
  const walls=scene.userData.walls=new StreetAcoustics();
  for(const key of name==='lake'?['0_-2']:['-1_-3','0_-3']){
    for(const [h,ring,base,,holes,id] of data('tiles/'+key).b)
      if(!parkBuildings.has(id))addBuildingWalls(walls,ring,holes,base,h);
  }
  if(site.barriers)walls.addModel(site.barriers);
  for(const b of site.buildings)addBuildingWalls(walls,b.ring,[],b.base,b.height);
  scene.userData.walkBase=-.1;
  const survey={extent:[-1024,-3072,1024,-1024],wet:waterTest(river[name==='lake'?'0_-2':'-1_-3'])};
  const walk=createWalkSurfaces({network:{nearby:()=>[]},scene,survey});
  for(const o of site.group.children){
    for(const attr of Object.values(o.geometry.attributes))assert.ok(attr.array.every(Number.isFinite),o.name);
    if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite),o.name);
  }
  site.setNight(true);site.setNight(false);
  t.after(()=>{site.release();assert.equal(site.group.parent,null);});
  return {site,walk};
}
function traverse(walk,path,start=.12,end=.12){
  for(const [points,initial,target] of [[path,start,end],[path.toReversed(),end,start]]){
    let y=initial;
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[x,z]=points[i],count=Math.ceil(Math.hypot(x-a,z-b)/.15);
      for(let j=0;j<=count;j++){
        const X=a+(x-a)*j/count,Z=b+(z-b)*j/count;
        const h=walk.sample(X,Z,y);
        assert.ok(h&&Math.abs(y-h.y)<.32,'Blocked at '+[X,Z,y,h?.y]);
        y=h.y;
      }
    }
    assert.ok(Math.abs(y-target)<.235,'Expected '+target+', reached '+y);
  }
}

test('both parks own their footprints once in the street stream and keep the event survey intact',()=>{
  const {entries}=data('landmarks/catalog');
  const city=riverCatalog(entries);
  for(const id of parkBuildings){
    assert.equal(city.filter(e=>e.replaceIds?.includes(id)).length,1);
    assert.ok(!city.some(e=>e.surveyIds?.includes(id)));
  }
  for(const id of [...Object.keys(green.paths),...Object.keys(green.plazas),656626155])assert.ok(shoreWays.has(+id));
  assert.ok(entries.some(e=>e.surveyIds?.includes(166544770)));
  assert.equal(riverLocation(...greenStart.center),'陆家嘴 · 中心绿地');
  assert.equal(riverLocation(...matrixStart.center,true,matrixY),'北外滩 · 魔天岛观景台');
  assert.equal(riverLocation(...matrixStart.center,true,0),'北外滩 · 魔都矩阵');
});

test('Central Green paths, pavilion, shoreline and open court passages',t=>{
  const {site,walk}=setup('lake',t);
  const fountain=site.group.getObjectByName('人工湖 · 中央高喷与三圈组合喷泉');
  assert.ok(fountain.isPoints);
  site.setNight(true);assert.equal(fountain.material.uniforms.night.value,1);
  assert.equal(Math.max(...fountain.geometry.attributes.jet.array),50);
  const fish=site.group.getObjectByName('中心绿地 · 湖面锦鲤');
  site.update({x:530,y:1.7,z:-1611});assert.equal(fish.visible,true);
  site.update({x:530,y:110,z:-1611});assert.equal(fish.visible,false);
  for(const [x,z,r] of shoals)for(let i=0;i<90;i++){
    const a=i*Math.PI/45;
    assert.ok(insideRing(green.lake,x+(r+.44)*Math.sin(a),z+(r+.44)*Math.cos(a)));
  }
  assert.equal(green.lake.length,49);
  assert.deepEqual(data('tiles/0_-2').w.find(([r])=>r[0][0]===502.6)[0],green.lake);
  assert.equal(walk.sample(554,-1622,.1),null);
  assert.equal(walk.sample(613.82,-1628.7,.1),null);
  assert.equal(walk.sample(564.7,-1539.2,.1),null);
  assert.ok(walk.sample(...greenStart.center,greenStart.level));
  assert.ok(walk.sample(491,-1614,.13));
  assert.equal(Object.keys(green.paths).length,20);
  for(const [,line] of Object.values(green.paths))traverse(walk,line);
  const door=frame(...green.structures[165168180]);
  traverse(walk,[door(13,-45),door(13,3)]);
  traverse(walk,[[613.1,-1487.2],[609.5,-1456.2],door(13,-46),door(13,-42)]);
  assert.ok(Math.abs(walk.sample(544,-1486,1.7).y-lawnY(544,-1486))<.01);
  assert.ok(green.trees.length>550&&green.trees.every(([x,z])=>insideRing(green.park,x,z)&&!insideRing(green.lake,x,z)));
});

test('ten flights lead to the open viewing deck, with two independent routes at the east bridge',t=>{
  const {walk}=setup('matrix',t);
  const flight=[at(-18,8.6),at(-18,0),at(-16.7,-4),at(-5.2,-4)];
  for(let i=0;i<5;i++){
    flight.push(at(1.1,-3.94),at(1.1,-1.9),at(-5.2,-1.9));
    if(i<4)flight.push(at(-5.2,-3.94));
  }
  flight.push(at(-5.2,3),matrixStart.center);
  traverse(walk,flight,.11,matrixY);
  assert.ok(Math.abs(walk.sample(...matrixStart.center,matrixY).y-matrixY)<.001);
  assert.equal(walk.sample(...at(14,6.5),.1),null);
  traverse(walk,quay.runner,.27,.14);
  const f=frame(...eastArm),g=frame(f(f.lengthM,2.11),[35.73,-2591.04]);
  traverse(walk,[...northArm.toReversed(),[-20,-2616.5],[-24,-2614],...eastArm,g(0),g(6.09),g(g.lengthM)]);
  const low=walk.sample(2,-2613.7,.14),high=walk.sample(2,-2613.7,5);
  assert.ok(low&&high&&high.y-low.y>4);
  for(const [i,path] of quay.links.entries())traverse(walk,path,[1.34,.1,.27,.14,.08,.08][i],[.1,.14,1.34,.85,.08,.08][i]);
});
