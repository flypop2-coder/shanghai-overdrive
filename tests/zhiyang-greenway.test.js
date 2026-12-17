import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {Scene} from 'three';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {waterTest} from '../src/flight.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {shoreWays} from '../src/pujiang-sites.js';
import {parkLocation,parkTrees,parkPaths,zhiyangStart,zhiyang} from '../src/zhiyang-site.js';
const load=name=>JSON.parse(readFileSync(new URL('../dist/assets/city-world/'+name+'.json',import.meta.url)));
const tile=load('tiles/0_-3'),wet=waterTest(load('flight-water').tiles['0_-3']);

test('shared surveyed edges, greenway and floating bridge fit the existing tile',()=>{
  const way=id=>tile.r.find(row=>row[5]===id)[2];
  assert.deepEqual(zhiyang.track.slice(1),[...way(474081073).slice(3),...way(1122156603)]);
  assert.deepEqual(zhiyang.track.slice(10,12),way(1122156604));
  assert.ok(shoreWays.has(1122156604)&&shoreWays.has(474081073)&&!shoreWays.has(656626147));
  for(const path of [zhiyang.bank.slice(1),zhiyang.slip,zhiyang.pier,zhiyang.east]){
    for(const [x,z] of path)assert.ok(tile.w[0][0].some(([u,v])=>x===u&&z===v),[x,z].join());
  }
  assert.equal(parkLocation(...zhiyangStart.center),'北外滩 · 置阳绿地');
  assert.equal(parkLocation(820,-2845.7),'北外滩 · 西港池浮桥');
  assert.equal(parkLocation(...zhiyang.haiping[0]),'');
  assert.equal(parkLocation(458,-2743),'北外滩 · 置阳亲水平台');
  assert.equal(parkLocation(458,-2734),'');
});

test('no mapped trees planted in open water or in any path',()=>{
  assert.ok(parkTrees.length>=168);
  for(const [x,z,h,w] of parkTrees){
    assert.ok(!wet(x,z)&&w>=3&&h>=4);
    for(const line of parkPaths)for(let i=1;i<line.length;i++){
      const [a,b]=line[i-1],dx=line[i][0]-a,dz=line[i][1]-b;
      const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
      assert.ok(Math.hypot(x-a-t*dx,z-b-t*dz)>(line===zhiyang.track?3.9:2),[x,z].join());
    }
  }
});

test('both banks of the marina, park paths and Haiping Road have two-way walking access',()=>{
  const site=shoreModel('park',false);
  const scene=new Scene();
  scene.userData.walkBase=-.44;
  scene.add(site.group);
  scene.updateMatrixWorld();
  const walls=scene.userData.walls=new StreetAcoustics();
  for(const [h,ring,base,,holes] of tile.b)addBuildingWalls(walls,ring,holes,base,h);
  walls.addModel(site.barriers);
  const walk=createWalkSurfaces({network:{nearby:()=>[]},scene,survey:{extent:[0,-3072,1024,-2048],wet}});
  assert.ok(wet(820,-2845.7));
  assert.equal(walk.sample(820,-2835,.14),null);
  assert.equal(walk.sample(500,-2742,.1),null);
  assert.ok(walk.sample(...zhiyangStart.center,.15));
  for(const path of parkPaths){
    for(const points of [path,path.toReversed()]){
      let y=.14;
      for(let i=1;i<points.length;i++){
        const [a,b]=points[i-1],[x,z]=points[i],n=Math.ceil(Math.hypot(x-a,z-b)/.145);
        for(let j=0;j<=n;j++){
          const u=a+(x-a)*j/n,v=b+(z-b)*j/n,h=walk.sample(u,v,y);
          assert.ok(h&&Math.abs(h.y-y)<.25,'obstruction at '+[u,v,y,h?.y]);
          y=h.y;
        }
      }
    }
  }
  site.setNight(true);
  const flowers=site.group.getObjectByName('花簇');
  let disposed=0;
  flowers.material.addEventListener('dispose',()=>disposed++);
  for(const mesh of site.group.children){
    for(const attr of Object.values(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
    if(mesh.isInstancedMesh)assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
  }
  site.release();
  assert.equal(disposed,1);
});
