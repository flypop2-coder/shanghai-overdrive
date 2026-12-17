import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from 'three';
import {riverCatalog,shoreBuildings,riverLocation} from '../src/pujiang-sites.js';
import {towerId,stationId,stageId,gongpingFoot,cultureStops,cultureSites,theatre as t,station as w,
  theatreWalk,stationWalk,ridePath,jogPath,bankPath,bankHeight} from '../src/river-culture-sites.js';
import {approaches,quayWalk} from '../src/taigong-site.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {streetBuildingRows} from '../src/drivable-clearance.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {waterTest} from '../src/flight.js';
const data=name=>JSON.parse(readFileSync(new URL('../dist/assets/city-world/'+name+'.json',import.meta.url)));
const source=[...data('tiles/0_-3').b,...data('tiles/0_-4').b];

test('street and distant skyline use AIA’s actual height before the curtain walls stream in',()=>{
  const rows=streetBuildingRows(source,true);
  const catalog=riverCatalog(data('landmarks/catalog').entries);
  for(const [id,y] of [[towerId,180],[stageId,23.85],[stationId,7.13],[164959115,6.19],[164959123,6.19]]){
    assert.equal(rows.find(r=>r[5]===id)?.[0],y);
    assert.ok(shoreBuildings.has(id));
    assert.equal(catalog.filter(e=>e.replaceIds?.includes(id)).length,1);
    assert.ok(!catalog.some(e=>e.surveyIds?.includes(id)));
  }
  for(const [i,{center,level}] of cultureStops.entries()){
    const [x,z]=center;
    const [a,b,c,d]=cultureSites[i].bounds;
    assert.ok(x>=a&&x<=c&&z>=b&&z<=d);
    assert.match(riverLocation(x,z,false,level),i?/望江驿/:/友邦/);
  }
});

function setup(test,site){
  const scene=new Scene(),walls=scene.userData.walls=new StreetAcoustics();
  scene.userData.walkBase=-.1;
  const models=[site].flat().map(id=>shoreModel(id,false));
  for(const item of models){
    test.after(()=>item.release());
    scene.add(item.group);
    walls.addModel(item.barriers);
    for(const b of item.buildings??[])addBuildingWalls(walls,b.ring,[],b.base,b.height);
  }
  for(const [h,r,b,,holes,id] of source)if(!shoreBuildings.has(id))addBuildingWalls(walls,r,holes,b,h);
  scene.updateMatrixWorld(true);
  const wet=waterTest(data('flight-water').tiles['0_-3']);
  const walk=createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{wet,extent:[0,-4096,1024,-2048]}});
  const reach=(points,y,end)=>{
    for(const [line,start,target] of [[points,y,end],[points.toReversed(),end,y]]){
      let prev=start;
      for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],[u,v]=line[i],n=Math.ceil(Math.hypot(u-x,v-z)/.115);
        for(let j=0;j<=n;j++){
          const a=x+(u-x)*j/n,b=z+(v-z)*j/n;
          const next=walk.sample(a,b,prev);
          assert.ok(next&&Math.abs(next.y-prev)<.26,'step '+[a,b,prev,next?.y]);
          prev=next.y;
        }
      }
      assert.ok(Math.abs(prev-target)<.25,String([prev,target]));
    }
  };
  return {reach,walk,model:models[0]};
}

test('theatre street entrance, ticket hall, return stair and third-floor landing are connected',test=>{
  const {reach,walk,model}=setup(test,'aia');
  reach(theatreWalk,.145,.19);
  reach(t.path([[13,-2.25],[17,-2.25],[29,-2.25],[32,-2.25],[32,-5.21],[29,-5.21],[17,-5.21],[12,-5.21]]),.19,12.79);
  reach(t.path([[72,-12],[73,-22],[64,-22]]),.19,.19);
  assert.ok(!walk.sample(...t(34,0),.19));
  assert.ok(!walk.sample(...t(55,-23),.19));
  assert.equal(model.buildings[0].height,180);
  const glass=model.group.getObjectByName('友邦金融中心 · 竖梃与分层办公玻璃');
  glass.geometry.computeBoundingBox();
  assert.equal(glass.geometry.boundingBox.max.y,180);
  assert.match(riverLocation(...t(13,-3),false,12.79),/楼廊/);
});

test('the raised bank, four stair landings and both doors of the L-shaped reading room remain walkable',test=>{
  const {reach,walk}=setup(test,'wang');
  reach(stationWalk,.155,.146);
  reach(w.path([[9.9,-1.6],[7.67,-1.6],[7.67,1.35],[4.15,1.35],[4.15,6.6],[2.88,6.6],[2.88,9.65],[-2.1,9.65]]),2.52,1.96);
  for(const line of [ridePath,jogPath,bankPath])reach(line,.16,.15);
  reach(w.path([[9.9,-2],[9.9,-6],[9.9,-12],[9.9,-28],[9.9,-35]]),2.52,.146);
  assert.ok(!walk.sample(...w(1.46,3),2.52));
  assert.ok(!walk.sample(...w(6,5),2.52));
  assert.ok(!walk.sample(...w(12,4),1.96));
  assert.ok(bankHeight(...w(5,12))-bankHeight(...w(5,35))>1.8);
});

for(const id of ['aia','wang'])test(id+' day/night switches reuse finite buffers and release the custom materials',()=>{
  const site=shoreModel(id,false),items=[...site.group.children];
  const disposed=new Set();
  for(const m of items){
    for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
    if(m.isInstancedMesh)assert.ok(m.instanceMatrix.array.every(Number.isFinite));
    m.material.addEventListener('dispose',()=>disposed.add(m.material));
  }
  const glazing=site.group.getObjectByName('通透落地玻璃').material,day=glazing.opacity;
  site.setNight(true);assert.ok(glazing.opacity<day);
  site.setNight(false);assert.equal(glazing.opacity,day);
  assert.ok(items.every((m,i)=>site.group.children[i]===m));
  site.release();
  assert.ok(items.every(m=>disposed.has(m.material)));
});

test('the trip to the reading room stays connected across the two ferry-site seams',test=>{
  const {reach}=setup(test,['wang','aia','ferry','park']);
  const trail=[...stationWalk.slice(4),w(48,-33.8),...quayWalk.slice(0,6),[481,-2225],[488,-2225],[493,-2232],
    ...approaches[1].slice(3)];
  reach(trail,2.52,.36);
  // On the north bank the main road, its pedestrian crossing and Haiping
  // are owned by other street tiles. Exercise both ends of that link here.
  reach(gongpingFoot.slice(0,3),.145,.145);
  reach([...gongpingFoot.slice(-3),...approaches[0].slice(1)],.184,.36);
});
