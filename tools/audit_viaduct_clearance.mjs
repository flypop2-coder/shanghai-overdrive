// Run from the game root after rebuilding the city. Check Huangpu and
// adjoining interchanges. Index the lane samples once and rasterise the
// real triangles over them, so the check doesn't run in the game loop.
import {readFileSync} from 'node:fs';
import {Group,MeshBasicMaterial,DoubleSide} from 'three';
import {loadNetwork} from './audit_local_street_network.mjs';
import {Batch} from '../src/city-geometry.js';
import {drawRoad} from '../src/route-scene.js';
import {addNanpuApproaches} from '../src/nanpu-approaches.js';
import {backgroundRoad} from '../src/city-world-scene.js';
import {connectedPlan} from '../src/connected-junctions.js';
import {boxRoute} from '../src/box-route.js';
import {rampClearances,clearRampOverlays} from '../src/portal-terrain.js';
import {districtPaintBatches} from '../src/district-junctions.js';
import {hasDeckGrade} from '../src/elevated-road-grades.js';

const {main,graph}=loadNetwork('dist/assets');
main.local=graph;
const tile=k=>JSON.parse(readFileSync('dist/assets/city-world/tiles/'+k+'.json'));
const materials=new Proxy({},{get(o,k){return o[k]??=new MeshBasicMaterial({side:DoubleSide})}});
const within=(x,z)=>x> -4850 && x<1250 && z> -2300 && z<4960;
const grid=new Map(),cell=n=>Math.floor(n/8),key=(x,z)=>x*65536+z;
const failures=new Map();
let samples=0,triangles=0;
function sample(road){
  const step=road.local ? 1.75 : 1;
  for(let s=.15;s<road.length;s+=step){
    const p=road.at(s);
    if(!within(p.x,p.z) || p.y<-.1)continue;
    const c=road.carriageway(s),lanes=new Set();
    if(c)for(const reverse of [false,true]){
      const n=reverse ? c.opposing : c.forward;
      for(let j=0;j<n;j++){
        const u=road.trafficLane(s,reverse,j);
        if(Number.isFinite(u))lanes.add(u);
      }
    }
    if(!lanes.size){
      const [l,r]=road.roadEdges(s);
      lanes.add((l+r)/2);
    }
    for(const u of lanes)for(const offset of [-.88,0,.88]){
      const {x,z,y}=road.at(s,u+offset);
      const k=key(cell(x),cell(z));
      if(!grid.has(k))grid.set(k,[]);
      grid.get(k).push([x,y,z,road.id,s,u+offset]);
      samples++;
    }
  }
}
for(const road of main.roads.values()){
  road.worldWays=new Set(road.data.osmWays??road.data.sourceWayIds??[]);
  road.worldOpposingWays=new Set(road.data.opposingWayIds??[]);
  sample(road);
}
for(const [i,[node]] of graph.data.edges.entries()){
  const [x,z]=graph.data.nodes[node];
  if(within(x/10,z/10))sample(graph.road('local-'+i));
}

// This is a passenger-car clearance check. Ignore ordinary paint and
// low kerbs within 18 cm of the running surface. Separate tests cover
// wheel contact at junctions and the larger headroom on the high spans.
function check(v,source){
  for(let i=0;i<v.length;i+=9){
    const x=v[i],y=v[i+1],z=v[i+2],a=v[i+3]-x,b=v[i+4]-y,c=v[i+5]-z;
    const d=v[i+6]-x,e=v[i+7]-y,f=v[i+8]-z,det=a*f-d*c;
    if(Math.abs(det)<1e-7 || Math.max(y,y+b,y+e)<.08)continue;
    triangles++;
    const x1=cell(x+Math.max(0,a,d)),z1=cell(z+Math.max(0,c,f));
    for(let m=cell(x+Math.min(0,a,d));m<=x1;m++)for(let n=cell(z+Math.min(0,c,f));n<=z1;n++){
      for(const [px,py,pz,id,s,lane] of grid.get(key(m,n))??[]){
        const l=((px-x)*f-(pz-z)*d)/det,h=((pz-z)*a-(px-x)*c)/det;
        if(l<0 || h<0 || h+l>1)continue;
        const clearance=y+b*l+e*h-py;
        if(clearance<=.18 || clearance>=2.45)continue;
        const k=id+'/'+s+'/'+lane;
        if(!failures.has(k))failures.set(k,{source,id,s,lane,clearance,x:px,z:pz});
      }
    }
  }
}
function inspect(group,source){
  group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=mesh.geometry;
    check((g.index?g.toNonIndexed():g).attributes.position.array,source);
    g.dispose();
  });
}
const chunks=[...main.nearby(-1800,1300,3900)];
for(const r of new Set(chunks.map(chunk=>chunk.road))){
  if(boxRoute(r)||r.data.xinjian||r.data.renmin)continue;
  const plan=connectedPlan(main,r);
  for(const c of chunks)if(c.road===r && c.points.some(([x,z])=>within(x,z)))
    inspect(drawRoad(r,c.start,c.end,materials,plan,false,false),r.id);
}
const ramps=new Group();
addNanpuApproaches(ramps,false);
inspect(ramps,'Nanpu approaches');
const tunnels=new Set([...main.roads.values()].filter(r=>r.data.xinjian||boxRoute(r)).flatMap(r=>r.data.sourceWayIds));
for(const [ix,iz] of tile('index').tiles){
  if(ix< -5 || ix>1 || iz< -3 || iz>4)continue;
  const near=[...main.nearby((ix+.5)*1024,(iz+.5)*1024,587)];
  const cuts=[...new Set(near.map(c=>c.road))].flatMap(rampClearances);
  for(const row of tile(ix+'_'+iz).r){
    const way=row[5];
    if(row[4] || row[3]<0 || tunnels.has(way))continue;
    const asphalt=new Batch(),solid=new Batch();
    const marks=hasDeckGrade(way) ? districtPaintBatches() : undefined;
    backgroundRoad(solid,asphalt,row,near,marks);
    const layers=marks ? [asphalt,marks.paint] : [asphalt];
    clearRampOverlays(layers,cuts);
    for(const batch of [...layers,solid])check(batch.p,way);
  }
}
console.log({samples,triangles,obstructed:failures.size});
if(failures.size){
  console.table(Array.from(failures.values()).slice(0,20));
  process.exitCode=1;
}
