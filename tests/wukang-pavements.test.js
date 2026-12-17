import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
import * as T from 'three';
import {addWukangPavements,wukangPavementIndex} from '../src/wukang-pavements.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';

const assets=fileURLToPath(new URL('../dist/assets/',import.meta.url));
const {graph}=loadNetwork(assets);
const data=JSON.parse(gunzipSync(readFileSync(assets+'streets/hengfu/pavements.json.gz')));
const paving=wukangPavementIndex(data);
const west=graph.road('local-5554'),north=graph.road('local-5681');

test('the show block is on the signed southern West Huaihai carriageway beyond Huashan',()=>{
  assert.deepEqual(west.data.osmWays,[682286684]);
  assert.deepEqual(north.data.osmWays,[1074722380]);
  assert.deepEqual(west.roadEdges(45),[-4.45,4.45]);
  assert.deepEqual(graph.road('local-5672').roadEdges(50),[-4,4]);
  assert.deepEqual(north.roadEdges(50),[-6,6]);
  assert.equal(west.carriageway(50).rightMargin,1.8);
  const exhibition={road:west.id,s:50}, mansion={road:'local-5084',s:500};
  for (const plan of [graph.path(mansion,exhibition),graph.path(exhibition,mansion)]) {
    assert.ok(plan.length>500 && plan.length<2000);
    assert.ok(plan.legs.some(l=>graph.road(l.road).name()==='淮海中路'));
    for (const l of plan.legs) {
      const r=graph.road(l.road);
      if (r.local) assert.ok(r.flags & (l.to>l.from?1:2));
    }
  }
});

test('a residential loop can return through the same mapped entrance without retracing its circuit',()=>{
  const road=graph.road('local-5494');
  const [entrance]=graph.data.interiorJunctions[road.index];
  assert.equal(graph.data.nodes[entrance[0]][2],4914872936);
  assert.ok(graph.exitsAt(road,entrance[1],.1)[0].exits.some(exit=>exit.road===road.id && Math.abs(exit.s-road.length)<.1));
  const path=graph.path({road:road.id,s:road.length-5},{road:road.id,s:entrance[1]-8});
  assert.ok(Math.abs(path.length-13)<.1);
  assert.ok(path.legs.every(leg=>leg.road===road.id));
});

test('both scenes share a walkable kerbside and a continuous asphalt bed across the paired axes',()=>{
  const group=new T.Group(), material=new T.MeshLambertMaterial({side:T.DoubleSide});
  const mats={wukangWalk:material,road:material,roadDetail:material,districtPaint:material};
  const tile=paving.tile(-7,2);
  assert.ok(tile.length && tile.every(cell=>paving.cells.includes(cell)));
  addWukangPavements(group,tile,paving.size,mats);
  const ray=new T.Raycaster(undefined,new T.Vector3(0,-1,0));
  const contact=({x,z})=>{
    ray.ray.origin.set(x,2,z);
    return ray.intersectObjects(group.children).filter(hit=>hit.object.userData.walkSurface);
  };
  for (const s of [30,40,50,60,70,80,90]) {
    const axis=west.point(s),other=north.point(north.closest(axis.x,axis.z).s);
    const middle={x:(axis.x+other.x)/2,z:(axis.z+other.z)/2};
    const pavement=contact(west.at(s,6.8)).find(hit=>hit.object.userData.walkSurface==='paving');
    const bed=contact(middle).find(hit=>hit.object.userData.walkSurface==='asphalt');
    assert.ok(pavement && Math.abs(pavement.point.y-.156)<.002);
    assert.ok(bed && Math.abs(bed.point.y-west.height(s))<.002);
    assert.ok(contact(west.at(s,1.45)).every(hit=>hit.object.userData.walkSurface!=='paving'));
  }
  const localLine=[[west.point(20).x,west.point(20).z],[west.point(70).x,west.point(70).z]];
  assert.deepEqual(paving.remainders([1,localLine,8.9,0,0,682286684],localLine),[]);
  assert.ok(data.survey.streets>150 && data.survey.mappedCrossings>=60);
  group.traverse(node=>node.geometry?.dispose());
  material.dispose();
});

test('the arcade, Guofumen and hotel have the same rendered and drivable ground-level boundaries',()=>{
  const group=new T.Group(), material=new T.MeshLambertMaterial({side:T.DoubleSide});
  const mats={wukangWalk:material,road:material,roadDetail:material,districtPaint:material};
  for (const z of [0,1,2]) addWukangPavements(group,paving.tile(-6,z),paving.size,mats);
  const ray=new T.Raycaster(undefined,new T.Vector3(0,-1,0));
  const has=({x,z},kind)=>{
    ray.ray.origin.set(x,2,z);
    return ray.intersectObjects(group.children).some(hit=>hit.object.userData.walkSurface===kind);
  };
  const registered=data.roads.filter(row=>row[6]);
  assert.deepEqual(new Set(registered.map(r=>r[5])),new Set([1235082261,232920699,1497609019]));
  for (const row of registered) assert.ok(paving.ownsSurface(row.slice(0,6)));
  const mansion=graph.road('local-5085'), hunan=graph.road('local-5404');
  for (const [road,stations] of [[mansion,[23,53,75]],[hunan,[14,20]]]) {
    for (const s of stations) {
      const [lo,hi]=road.roadEdges(s);
      for (const u of [lo+.3,road.trafficLane(s,false),hi-.3]) assert.ok(has(road.at(s,u),'asphalt'));
      for (const u of [lo-.3,hi+.3]) assert.ok(!has(road.at(s,u),'asphalt'));
      assert.ok(has(road.at(s,road===mansion?hi+.45:lo-.45),'paving'));
    }
  }
  assert.ok(mansion.trafficLane(53,true,1)<-5 && mansion.roadEdges(75)[1]<1.6);
  for (const [x,z] of [[-5943.99,2239.29],[-5952.44,2224.45],[-5944.43,2238.51]]) {
    assert.ok(has({x,z},'paving') && !has({x,z},'asphalt'));
  }
  assert.ok(has({x:-5247.99,z:500.86},'asphalt'));
  assert.ok(!has({x:-5298.07,z:514.94},'asphalt'));
  group.traverse(node=>node.geometry?.dispose());
  material.dispose();
});

test('both Shanghai scenes render the registered 7.5 m Yanqing Road sections', async () => {
  const way = 15420525;
  const piece = data.roads.find(row => row[5] === way && row[7] && row[2].length === 2);
  const [rank,width,line,level,style] = piece;
  const local = paving.roads.find(row => row[5] === way && row[1] === line);
  assert.equal(local[2], 7.5);
  assert.ok(local[6]);
  const tileRow = [rank,3.8,line,level,style,way];
  assert.deepEqual(paving.measuredRoad(tileRow), [rank,width,line,level,style,way,true]);

  const {backgroundRoad} = await import('../src/city-world-scene.js');
  const {Batch} = await import('../src/city-geometry.js');
  const surface = new Batch();
  backgroundRoad(new Batch(),surface,paving.measuredRoad(tileRow),[]);
  const [a,b] = line;
  const length = Math.hypot(b[0]-a[0],b[1]-a[1]);
  const offsets = [];
  for (let i=0;i<surface.p.length;i+=3) {
    offsets.push((-(b[1]-a[1])*(surface.p[i]-a[0])+(b[0]-a[0])*(surface.p[i+2]-a[1]))/length);
  }
  assert.ok(Math.abs(Math.max(...offsets)-Math.min(...offsets)-width) < .15);
});
