import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Scene} from 'three';
import {addBuildingWalls,createWalkSurfaces} from '../src/walk-surfaces.js';
import {StreetAcoustics} from '../src/street-acoustics.js';
import {floorY,gateRanges,hotelLocation,hotelXZ,isHotelRing} from '../src/peace-hotel-plan.js';

const buildings=JSON.parse(readFileSync(new URL('../dist/assets/shanghai/districts.json',import.meta.url))).buildings;
const [ring,...holes]=buildings.find(b=>b.id==='r2376366').poly[0];

test('Peace Hotel has three south entrances, one north and one east regardless of winding',()=>{
  for(const pts of [ring,ring.slice().reverse()]){
    assert.ok(isHotelRing(pts));
    const gates=pts.map((p,i)=>gateRanges(p,pts[(i+1)%pts.length]));
    assert.deepEqual(gates.filter(g=>g.length).map(g=>g.length).sort(),[1,1,3]);
    for(const [lo,hi] of gates.flat())assert.ok(lo>0 && lo<hi && hi<1);
  }
  assert.deepEqual(buildings.filter(b=>b.poly.some(([r])=>isHotelRing(r))).map(b=>b.id),['r2376366']);
});

test('all five doors connect through the lobby while walls and furniture still block the pedestrian',()=>{
  const scene=new Scene(),walls=new StreetAcoustics(),mounted=[];
  scene.userData.walls=walls;
  scene.userData.walkBase=floorY;
  addBuildingWalls(walls,ring,holes,.08,43.7,mounted);
  const walk=createWalkSurfaces({scene,network:{nearby:()=>[]},survey:{wet:()=>false,extent:[-1500,-1900,-800,-1400]}});
  const hit=(u,v)=>walk.sample(...hotelXZ(u,v),floorY);
  const paths=[
    [[-23,-5],[-23,40]], [[22.3,-5],[22.3,33]],
    [[0,-5],[0,21],[-2,23],[-2,27],[0,30],[0,58]],
    [[-23,28],[-3,23],[3,23],[22.3,21.5],[68,11.8],[77,11.6]],
    [[-12.5,26],[-12.5,16]], [[12.5,22.5],[12.5,17.5]]
  ];
  for(const path of paths)for(let j=1;j<path.length;j++){
    const [a,b]=path[j-1],[x,y]=path[j],n=Math.ceil(Math.hypot(x-a,y-b)/.1);
    for(let i=0;i<=n;i++){
      const u=a+(x-a)*i/n,v=b+(y-b)*i/n;
      assert.ok(hit(u,v),'blocked at '+u+','+v);
    }
  }
  for(const p of [[0,25],[8,0],[-12.5,12.75],[9.1,10.2]])assert.equal(hit(...p),null);
  for(const [u,v,room] of [[0,-3,''],[0,20,'八角中庭'],[-12,16,'茉莉酒廊'],[12,12,'老年爵士吧'],[65,13,'外滩门厅']])
    assert.equal(hotelLocation(...hotelXZ(u,v)),room);
  mounted.forEach(w=>walls.remove(w));
  assert.ok(hit(0,25));
  assert.ok(hit(8,0));
});
