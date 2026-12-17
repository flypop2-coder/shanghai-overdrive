import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Batch} from '../src/city-geometry.js';
import {FacadeBatch} from '../src/night-facades.js';
import {streetBuildingRows} from '../src/drivable-clearance.js';
import {decodeWukangBuildings} from '../src/hengfu-streetscape.js';
import {wukangBuilding} from '../src/wukang-junction.js';
import {wukangPavementIndex,addWukangPavements} from '../src/wukang-pavements.js';
import {registerPlaza} from '../src/wukang-plaza.js';
import {wukangPlaza} from '../src/wukang-place.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces} from '../src/walk-surfaces.js';

const read = file=>readFileSync(new URL('../dist/assets/streets/hengfu/'+file,import.meta.url));
const compressed = file=>JSON.parse(gunzipSync(read(file)));

test('the twelve corner lots resolve to detailed solids and lit windows on their original tile',()=>{
  const survey=JSON.parse(read('buildings/survey.json'));
  const tile=compressed('buildings/-6_2.'+survey.tiles['-6_2']+'.json.gz');
  const rows=streetBuildingRows(decodeWukangBuildings(tile,-6,2).rows,true);
  const owners=new Set();
  for(const [h,ring,base,style,holes,id] of rows){
    const shell=new Batch(),windows=new FacadeBatch();
    if(!wukangBuilding([h,base,ring,style,holes,id],shell,windows))continue;
    owners.add(id);
    for(const batch of [shell,windows]){
      assert.ok(batch.p.length>0 && batch.p.every(Number.isFinite),String(id));
      assert.ok(batch.p.some((n,i)=>i%3===1 && n>base+2),String(id));
    }
    assert.equal(windows.rooms.length,windows.p.length*4/3);
    assert.ok(windows.rooms.every(Number.isFinite));
  }
  assert.deepEqual(owners,new Set([1117538713,480095311143059,1125899907525065,334929793186052,
    1125899907525060,1125899907525059,293434193,293434192,1117538714,305081143280163,
    355389181422819,1125899907525047]));
});

test('the plaza spawn and the walk between the two trees to the shop have continuous paving',()=>{
  const paving=wukangPavementIndex(compressed('pavements.json.gz'));
  const scene=new T.Scene();
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide});
  addWukangPavements(scene,paving.tile(-6,2),paving.size,
    {wukangWalk:mat,road:mat,roadDetail:mat,districtPaint:mat});
  scene.userData.walkBase=-.44;
  scene.userData.walls=new StreetAcoustics();
  registerPlaza({add(){}},scene.userData.walls);
  const walk=createWalkSurfaces({scene,network:{nearby:()=>[]},
    survey:{wet:()=>false,extent:[-6300,2000,-5700,2500]}});
  let [x,z]=wukangPlaza.center;
  for(const [toX,toZ] of [[-5980.4,2282.1],[-5983.7,2288.75]]){
    for(let i=0;i<=100;i++){
      const hit=walk.sample(x+(toX-x)*i/100,z+(toZ-z)*i/100,.16);
      assert.equal(hit?.surface,'paving');
      assert.ok(Math.abs(hit.y-.156)<.002);
    }
    x=toX;z=toZ;
  }
  assert.equal(walk.sample(-5986.3,2280.5,.16),null);
});
