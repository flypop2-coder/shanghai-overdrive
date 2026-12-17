import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Scene} from 'three';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {createWalkSurfaces,addBuildingWalls} from '../src/walk-surfaces.js';
import {waterTest} from '../src/flight.js';
import {createGarden} from '../src/yuyuan.js';
import {pondXZ,gardenPlace,gardenBridges,gardenBuildings,gardenWall,gardenCatalog} from '../src/yuyuan-site.js';

const root=new URL('../dist/assets/',import.meta.url);
const asset=file=>JSON.parse(readFileSync(new URL('city-world/'+file,root)));
const data=asset('tiles/-1_-1.json');
const survey={extent:[-1024,-1024,0,0],wet:waterTest(asset('flight-water.json').tiles['-1_-1'])};

test('Yu Garden keeps the connected car arrival on Chenxiangge Road',()=>{
  const {main,graph}=loadNetwork(fileURLToPath(root));
  main.local=graph;
  main.addLandmarkPlaces([gardenPlace]);
  const place=main.places.find(p=>p.id===gardenPlace.id);
  const road=main.road(place.road);
  assert.equal(road.name(place.s),'沉香阁路');
  const p=road.at(place.s);
  assert.ok(Math.hypot(p.x-gardenPlace.arrival.point[0],p.z-gardenPlace.arrival.point[1])<.03);
  const bund=main.places.find(p=>p.id==='north-suzhou/start');
  for(const path of [main.path(place,bund),main.path(bund,place)])assert.ok(path.length>1000);
});

test('the tile owns each replacement once and retains the unmodified race survey',()=>{
  const entries=asset('landmarks/catalog.json').entries;
  const city=gardenCatalog(entries);
  const owned=entries.flatMap(e=>e.surveyIds??[]).filter(id=>gardenBuildings.has(id));
  assert.ok(owned.length>20);
  assert.deepEqual(city.flatMap(e=>e.surveyIds??[]).filter(id=>gardenBuildings.has(id)),[]);
  assert.deepEqual(entries,asset('landmarks/catalog.json').entries);
  assert.equal(data.b.filter(row=>gardenBuildings.has(row[5])).length,gardenBuildings.size);
  assert.equal(data.r.filter(row=>gardenBridges.has(row[5])).length,13);
});

test('bridge approaches, bends, covered galleries and the tea room are continuous in both directions',async()=>{
  const garden=await createGarden(data,false);
  const scene=new Scene();
  scene.add(garden.group);
  scene.updateMatrixWorld();
  const walls=scene.userData.walls=new StreetAcoustics();
  for(const [h,ring,base,,holes,id] of data.b){
    const outline=gardenWall(id,ring);
    if(outline)addBuildingWalls(walls,outline,holes,base,h);
  }
  walls.addModel(garden.barriers);
  const walk=createWalkSurfaces({network:{nearby:()=>[]},scene,survey});
  const spawn=walk.sample(...gardenPlace.center,.45);
  assert.equal(spawn.surface,'paving');
  const paths=data.r.filter(row=>gardenBridges.has(row[5])).map(row=>[row[5],row[2]]);
  paths.push(['Nanxiang arcade',[[-871.6,-271.4],[-867.8,-272.1],[-850.5,-275],[-841.4,-276.7]]]);
  paths.push(['tea room',[pondXZ(0,0),pondXZ(0,13)]]);
  for(const [id,path] of paths){
    for(const points of [path,path.toReversed()]){
      let y=.28;
      for(let i=1;i<points.length;i++){
        const [x,z]=points[i-1],[X,Z]=points[i],n=Math.ceil(Math.hypot(X-x,Z-z)/.16);
        for(let j=0;j<=n;j++){
          const a=x+(X-x)*j/n,b=z+(Z-z)*j/n,hit=walk.sample(a,b,y);
          assert.ok(hit && hit.y>.02 && hit.y<.55,id+' at '+a+','+b);
          y=hit.y;
        }
      }
    }
  }
  assert.equal(walk.sample(...pondXZ(0,-2.03),.43),null,'stone railing blocks the edge');
  assert.equal(walk.sample(...pondXZ(-3,2.52),.43),null,'closed window blocks the walker');
  assert.equal(walk.sample(...pondXZ(0,-6),.43),null,'no invisible land on the pond');
  const glazing=garden.group.getObjectByName('窗棂与回纹');
  garden.setNight(true);assert.notEqual(glazing.material.emissive.getHex(),0);
  garden.setNight(false);assert.equal(glazing.material.emissive.getHex(),0);
  for(const obj of garden.group.children){
    assert.ok(obj.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(obj.geometry.attributes.uv.array.every(Number.isFinite));
    obj.geometry.dispose();if(obj.isInstancedMesh)obj.dispose();
  }
  garden.release();
});
