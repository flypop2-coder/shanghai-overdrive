import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Scene,Vector3} from 'three';
import catalog from '../dist/assets/city-world/landmarks/catalog.json' with {type:'json'};
import {shoreModel} from '../src/pujiang-waterfront.js';
import {len,mix} from '../src/pujiang-detail.js';
import {addSurveyedWalls} from '../src/surveyed-buildings.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {openCutContains} from '../src/portal-terrain.js';
import {stationCuts} from '../src/magnolia-cuts.js';
import {stationStairs,streetWell,hotelWell} from '../src/magnolia-station.js';
import {magnoliaStops} from '../src/magnolia-site.js';
import {lionStop} from '../src/changzhi-site.js';
import {lesterStop} from '../src/lester-site.js';
import {availableLift,boardLift,courtLifts,stageLifts} from '../src/magnolia-lift.js';
import {magnoliaRoutes} from './white-magnolia-routes.js';

function assemble(t){
  const scene=new Scene(),walls=scene.userData.walls=new StreetAcoustics();
  scene.userData.walkBase=0;
  scene.userData.groundOpening=(x,z)=>openCutContains(stationCuts,x,z);
  const site=catalog.entries.filter(e=>e.id==='sinar-mas-plaza');
  assert.ok(site.length);
  addSurveyedWalls(walls,site);
  for(const key of ['magnolia','changzhi']){
    const m=shoreModel(key,false);
    t.after(()=>m.release());
    scene.add(m.group);
    walls.addModel(m.barriers);
    for(const {ring,base,height} of m.buildings??[])addBuildingWalls(walls,ring,[],base??0,height);
  }
  scene.updateMatrixWorld(true);
  const walk=createWalkSurfaces({scene,network:{nearby:()=>[]},
    survey:{extent:[-1024,-4096,1024,0],wet:()=>false}});
  return {scene,walk};
}

test('White Magnolia, the station and East Changzhi share one continuous walking scene',async t=>{
  const {scene,walk}=assemble(t);
  await t.test('all named starting places resolve to their actual floor and every surface stair cuts the terrain',()=>{
    for(const stop of [...magnoliaStops,lionStop,lesterStop]){
      const hit=walk.sample(...stop.center,stop.level);
      assert.ok(hit && Math.abs(hit.y-stop.level)<.18,[stop.id,stop.level,hit?.y].join());
    }
    assert.equal(stationStairs.length,4);
    // Gate 1 has two additional step noses between the public pavement
    // and the raised entry landing under the sloping roof.
    const gate=stationStairs[0];
    for(const [s,drop]of [[-5.2,.27],[-4.8,.136],[-3.6,0],[-1,0]]){
      const hit=walk.sample(...gate.at(s,0),gate.level-drop);
      assert.ok(hit && Math.abs(hit.y-gate.level+drop)<.008);
    }
    for(const stair of [...stationStairs,streetWell,hotelWell]){
      for(const frac of [.25,.5,.75]){
        const p=stair.at(stair.run*frac,0);
        assert.ok(scene.userData.groundOpening(...p),[stair.id,frac,p].join());
      }
    }
  });

  await t.test('all six lift journeys check the arrival floor before the doors close',()=>{
    const camera=new PerspectiveCamera();
    for(const link of [...stageLifts,...courtLifts]){
      const [x,z]=link.approach;
      const driver={state:'walking',foot:{x,z,y:link.from},traversal:{reset(){}},
        velocity:new Vector3(1,0,-1),race:{notice(text){assert.equal(text,link.notice)}},
        surfaces:{sample:()=>null}};
      let visible=false,last=link.from;
      const cab={
        present(l,y){assert.equal(l,link);visible=true;assert.ok((y-last)*(link.to-link.from)>=0);last=y},
        hide(){visible=false},
      };
      assert.equal(availableLift(driver),link);
      assert.equal(boardLift(driver,link,cab),false);
      assert.deepEqual(driver.foot,{x,z,y:link.from});
      driver.surfaces=walk;
      assert.ok(boardLift(driver,link,cab));
      assert.equal(availableLift(driver),undefined);
      assert.equal(driver.velocity.length(),0);
      driver.lift.update(link.time*.5);
      driver.lift.view(camera);
      assert.ok(visible && Math.abs(camera.position.y-(link.from+link.to)*.5-1.615)<.001);
      driver.lift.update(link.time*.5);
      assert.equal(driver.lift,null);
      assert.equal(visible,false);
      assert.deepEqual([driver.foot.x,driver.foot.z],link.landing??link.approach);
      assert.ok(Math.abs(driver.foot.y-link.to)<.12);
    }
  });

  await t.test('458 paths in both directions across the tower, roofs, shops, lifts, basements and public pavements',()=>{
    const paths=magnoliaRoutes();
    let distance=0;
    for(const {name,points,start,end} of paths){
      for(const [line,from,to] of [[points,start,end],[points.toReversed(),end,start]]){
        let y=from;
        for(let i=1;i<line.length;i++){
          const a=line[i-1],b=line[i],length=len(a,b),n=Math.max(1,Math.ceil(length/.095));
          distance+=length;
          for(let j=0;j<=n;j++){
            const p=mix(a,b,j/n),hit=walk.sample(...p,y);
            if(!hit||Math.abs(hit.y-y)>.275)assert.fail('discontinuity on '+[name,from,i,p,y,hit?.y].join());
            y=hit.y;
          }
        }
        assert.ok(Math.abs(y-to)<.27,[name,from,to,y].join());
      }
    }
    assert.equal(paths.length,458);
    assert.ok(distance>39910);
  });
});
