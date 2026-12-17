import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {Batch} from '../src/city-geometry.js';
import {CityDriveCourse} from '../src/city-network.js';
import {backgroundRoad} from '../src/city-world-scene.js';
import {elevatedDeck} from '../src/elevated-road-paint.js';
import {sideStreet} from '../src/route-scene.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';

const assets=fileURLToPath(new URL('../dist/assets/',import.meta.url));
const {main,graph}=loadNetwork(assets);
main.local=graph;

test('shared driveable nodes meet in height and the authored Zhapu bridge has one owner',()=>{
  const data=graph.data,heights=new Map();
  function check(node,y){
    const previous=heights.get(node);
    if(previous) {
      previous[0]=Math.min(previous[0],y);
      previous[1]=Math.max(previous[1],y);
      assert.ok(previous[1]-previous[0]<.025,'shared OSM node '+data.nodes[node][2]);
    } else heights.set(node,[y,y]);
  }
  for(let i=0;i<data.edges.length;i++){
    const [a,b]=data.edges[i],road=graph.road('local-'+i);
    assert.ok(!road.data.osmWays.includes(144965773),'duplicate of the authored Zhapu bridge');
    check(a,road.point(0).y);check(b,road.point(road.length).y);
    for(const [node,s] of data.interiorJunctions[i] ?? []) check(node,road.point(s).y);
  }
});

test('a car follows the visible Yanchao bridge from either ground approach and stays on deck',()=>{
  const addresses=[[27051.22,14913.73,226902657],[27434.64,14895.32,226902656]].map(([x,z,way])=>{
    const {road,s}=graph.nearest(x,z,{radius:1,y:0});
    assert.deepEqual(road.data.osmWays,[way]);
    return {road:road.id,s};
  });
  for(const [start,finish] of [addresses,addresses.toReversed()]){
    const drive=new CityDriveCourse(main,start,finish);
    const plan=drive.plan;
    assert.ok(plan.length>380 && plan.length<390);
    assert.deepEqual(plan.legs.map(l=>graph.road(l.road).data.osmWays[0]),
      [graph.road(start.road).data.osmWays[0],226902646,graph.road(finish.road).data.osmWays[0]]);
    drive.departure();
    let crest=0,lastY;
    for(const {road:id,from,to} of plan.legs){
      const road=graph.road(id), steps=Math.ceil(Math.abs(to-from)/.9);
      for(let k=0;k<=steps;k++){
        const p=road.point(from+(to-from)*k/steps);
        drive.project(p.x,p.z,drive.location.s);
        const wheel=drive.at(drive.location.s);
        assert.ok(Math.hypot(wheel.x-p.x,wheel.z-p.z)<.9);
        assert.ok(lastY===undefined || Math.abs(wheel.y-lastY)<.075);
        if(p.y>4){
          assert.equal(drive.active.data.osmWays[0],226902646);
          assert.equal(graph.nearest(p.x,p.z,{y:p.y,radius:1}).road.id,id);
          assert.ok(graph.nearest(p.x,p.z,{y:0,radius:1})?.road.id!==id);
        }
        crest=Math.max(crest,wheel.y);
        lastY=wheel.y;
      }
      if(road.data.osmWays[0]===226902646){
        const axis=Array.from({length:road.xy.length/2},(_,i)=>Array.from(road.xy.slice(i*2,i*2+2)));
        const mesh=elevatedDeck(226902646,axis);
        const mid=mesh[Math.floor(mesh.length/2)];
        const [left,right]=road.roadEdges(road.length/2);
        assert.equal(mid.section.width,12.5);
        assert.ok(Math.abs((right-left)-12.5)<.11);
        assert.equal(mid.section.forward,1);
        assert.equal(mid.section.opposing,1);
        const walls=new Batch();
        sideStreet(walls,new Batch(),[1,axis,12.5,1,0,226902646]);
        for(const [x,z] of [mid.left,mid.right])
          assert.ok(walls.p.some((px,j)=>j%3===0 && Math.abs(px-x)<.01 &&
            Math.abs(walls.p[j+1]-mid.y-.82)<.01 && Math.abs(walls.p[j+2]-z)<.01));
        // Linear interpolation between consecutive rendered deck vertices is
        // the actual visible surface, including between the OSM survey nodes.
        for(let i=1;i<mesh.length;i++){
          const a=mesh[i-1],b=mesh[i],x=(a.p[0]+b.p[0])/2,z=(a.p[1]+b.p[1])/2;
          const fit=road.closest(x,z,0,road.length);
          assert.ok(Math.abs(road.at(fit.s).y-(a.y+b.y)/2)<.025);
        }
      }
    }
    assert.ok(crest>6 && crest<7.5);
    assert.equal(drive.active.id,finish.road);
  }
});

test('streaming an overlapping elevated race course preserves the ground street below it',()=>{
  const way=999999900,x=35000,z=17000, length=60;
  const row=[2,8,[[x,z],[x+length,z]],0,0,way];
  const surfaceAt=y=>{
    const road={worldWays:new Set([way]),worldOpposingWays:new Set(),
      at:s=>({x:x+s,z,y,tx:1,tz:0}),roadEdges:()=>[-5,5]};
    const solid=new Batch(),surface=new Batch();
    backgroundRoad(solid,surface,row,[{road,start:0,end:length,points:row[2]}]);
    return surface.p;
  };
  assert.equal(surfaceAt(.08).length,0);
  const ground=surfaceAt(6.4);
  assert.ok(ground.length>=18);
  assert.ok(ground.filter((_,i)=>i%3===1).every(y=>Math.abs(y-.08)<.001));
});
