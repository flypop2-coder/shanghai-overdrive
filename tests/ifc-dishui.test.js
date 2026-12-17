import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DoubleSide,MeshBasicMaterial,Raycaster,Scene,Vector3} from 'three';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {riverCatalog,riverLocation} from '../src/pujiang-sites.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {addSurveyedWalls} from '../src/surveyed-buildings.js';
import {addBuildingWalls,createWalkSurfaces} from '../src/walk-surfaces.js';
import {streetBuildingRows} from '../src/drivable-clearance.js';
import {Batch,flat,WHITE} from '../src/city-geometry.js';
import {ifcCuts,trimCourtGround} from '../src/ifc-opening.js';
import {portalTerrain} from '../src/portal-terrain.js';
import {inCourt,plazaAt as p,arcAt,front,streetY,courtY,shopY,spiralStart,spiralSweep,courtRadius,stairRadius,
  ifcStart,limitCourtCamera,courtHeight,pudongStore,plazaCenter} from '../src/ifc-site.js';
import {spiralLevels} from '../src/ifc-stairs.js';
import {gateAccess,stroll,riverTrail,seeds,stoneTrail,dishuiStart} from '../src/dishui-site.js';
import {refreshPlazaView} from '../src/plaza-reflections.js';

const load=name=>JSON.parse(readFileSync(new URL('../dist/assets/'+name+'.json',import.meta.url)));
const catalog=load('city-world/landmarks/catalog').entries;

function build(site){
  const model=shoreModel(site,false);
  const scene=new Scene(),walls=scene.userData.walls=new StreetAcoustics();
  scene.userData.walkBase=-.44;
  scene.userData.groundOpening=inCourt;
  scene.add(model.group);
  const owners=addSurveyedWalls(walls,catalog);
  const tiles=site==='ifc'?['0_-2']:['0_-3','-1_-3'];
  for(const key of tiles){
    for(const [top,ring,base,,holes,id] of streetBuildingRows(load('city-world/tiles/'+key).b,true)){
      if(!owners.has(id))addBuildingWalls(walls,ring,holes,base,top);
    }
  }
  for(const {ring,base,height} of model.buildings??[])addBuildingWalls(walls,ring,[],base,height);
  walls.addModel(model.barriers);
  const walk=createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{extent:[-400,-3072,1024,-1024],wet:()=>false}});
  return {model,walk,scene};
}

function walkBoth(walk,path,start,end=start){
  for(const [points,y0,y1] of [[path,start,end],[path.toReversed(),end,start]]){
    let y=y0;
    for(let j=1;j<points.length;j++){
      const [x,z]=points[j-1],[u,v]=points[j],n=Math.max(1,Math.ceil(Math.hypot(x-u,z-v)/.1));
      for(let i=0;i<=n;i++){
        const a=x+(u-x)*i/n,b=z+(v-z)*i/n,h=walk.sample(a,b,y);
        assert.ok(h&&Math.abs(h.y-y)<.24,'blocked or step too high at '+[a,b,y,h?.y]);
        y=h.y;
      }
    }
    assert.ok(Math.abs(y-y1)<.24,'wrong landing at '+[y,y1]);
  }
}

test('OSM below-ground retail polygon no longer extruded or drawn as a roof at street level',()=>{
  const tile=load('city-world/tiles/0_-2');
  const rows=tile.b.filter(row=>row[5]===pudongStore);
  assert.equal(rows[0][0],36.5);
  assert.equal(streetBuildingRows(rows,true).length,0);
  const registered=riverCatalog(catalog);
  assert.ok(!registered.some(e=>e.surveyIds?.includes(pudongStore)));
  const steps=tile.r.find(r=>r[5]===166128038)[2];
  for(const [i,r] of [courtRadius,stairRadius].entries()){
    const [x,z]=p(r);
    assert.ok(Math.hypot(x-steps[i][0],z-steps[i][1])<.26);
  }
  const mat=new MeshBasicMaterial({side:DoubleSide}),batch=new Batch();
  const bounds=[0,-2048,1024,-1024];
  flat(batch,[[0,-2048],[1024,-2048],[1024,-1024],[0,-1024]],-.1,WHITE);
  trimCourtGround([batch]);
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for(const mesh of [batch.mesh(mat),portalTerrain(bounds,bounds,ifcCuts,mat)]){
    for(let a=0;a<96;a++){
      for(const r of [5,17,18.44,33.8,37.5]){
        const [x,z]=p(r,front+.017+a*Math.PI/48);
        ray.ray.origin.set(x,10,z);
        assert.equal(!!ray.intersectObject(mesh).length,!inCourt(x,z));
      }
    }
    mesh.geometry.dispose();
  }
  mat.dispose();
});

test('walk from IFC pavement through the curved glass lobby down the 32 treads and back',()=>{
  const {model,walk}=build('ifc');
  const end=spiralStart+spiralSweep;
  const stairs=[p(38),p(5.6),p(4.45),...arcAt(4.12,front,spiralStart,9),...arcAt(2.27,spiralStart,end,153),p(3.86,end),p(5.05,end)];
  const steps=spiralLevels();
  assert.equal(steps.filter(r=>!r.landing).length,32);
  assert.equal(steps.filter(r=>r.landing).length,1);
  assert.equal(steps.at(-1).y,shopY);
  assert.ok(Math.abs(courtY-shopY-4.90)<.001);
  assert.ok(Math.abs(walk.sample(...ifcStart.center,ifcStart.level).y-ifcStart.level)<.01);
  assert.equal(riverLocation(...plazaCenter,false,shopY),'Apple 浦东 · 地下二层');
  walkBoth(walk,stairs,streetY,shopY);
  walkBoth(walk,arcAt(7.16,0,Math.PI*2,170),courtY);
  walkBoth(walk,arcAt(3.93,0,Math.PI*2,124),shopY);
  assert.equal(walk.sample(...p(5,front+Math.PI),courtY),null);
  assert.equal(walk.sample(...p(5,front),0),null);
  model.release();
});

test('trailing camera clears rising fan stairs and stays under the sales floor ceiling',()=>{
  const v=(r,y)=>{const [x,z]=p(r);return new Vector3(x,y,z);};
  for(let r=17.5;r<36;r+=.17){
    const foot=v(r,courtHeight(...p(r))),target=v(r,foot.y+.98),eye=v(r+4.4,foot.y+.45);
    limitCourtCamera(foot,target,eye);
    assert.ok(eye.y>=courtHeight(eye.x,eye.z)+.30);
  }
  const eye=v(5,0);
  limitCourtCamera(v(2,shopY),v(2,shopY+1),eye);
  assert.ok(eye.y<courtY-.62);
});

test('the actual Music Gate plinth remains solid while both stair flights, stone path and promenade connect',()=>{
  const {model,walk}=build('dishui');
  const gate=catalog.find(e=>e.id==='north-bund-cruise-terminal');
  assert.ok(gate.walls.some(([base,h])=>!base&&h===1.05));
  assert.ok(Math.abs(walk.sample(...gateAccess[4],1).y-1.05)<.01);
  assert.equal(walk.sample(46.9,-2733.65,1.05),null);
  assert.equal(riverLocation(...dishuiStart.center),'北外滩 · 滴水园');
  assert.equal(riverLocation(...gateAccess[4]),'北外滩 · 音乐之门');
  walkBoth(walk,gateAccess,.12);
  walkBoth(walk,stoneTrail,.12);
  walkBoth(walk,stroll,.08);
  walkBoth(walk,riverTrail,.1);
  for(const [x,z] of seeds)assert.equal(walk.sample(x,z,.12),null);
  model.release();
});

test('mirrors restore the renderer and refresh on lighting changes, then release their cube texture',()=>{
  const {model,scene}=build('dishui');
  const shell=model.group.getObjectByName('滴水园 · 镜面不锈钢');
  const normal=shell.geometry.attributes.normal;
  for(let i=0;i<normal.count;i++)assert.ok(Math.abs(new Vector3().fromBufferAttribute(normal,i).length()-1)<.001);
  const eye={position:new Vector3(72,2,-2673)};
  const faces=[];
  const renderer={shadowMap:{autoUpdate:true},xr:{enabled:false},coordinateSystem:2000,
    getRenderTarget(){return this.target;},
    setRenderTarget(t,f){this.target=t;if(t)faces.push(f);},
    render(){assert.equal(shell.visible,false);assert.equal(this.shadowMap.autoUpdate,false);}};
  const render=()=>{
    shell.onBeforeRender(renderer,scene,eye);
    refreshPlazaView(renderer,scene);
    assert.ok(!renderer.target&&renderer.shadowMap.autoUpdate&&shell.visible);
  };
  const uniform=shell.material.uniforms;
  for(let i=0;i<6;i++)render();
  assert.equal(uniform.known.value,1);
  model.setNight(true);
  assert.equal(uniform.known.value,0);
  for(let i=0;i<6;i++)render();
  assert.deepEqual(faces,[0,1,2,3,4,5,0,1,2,3,4,5]);
  model.release();
  assert.equal(uniform.env.value,null);
});
