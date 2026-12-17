import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {MeshBasicMaterial,DoubleSide,Raycaster,Vector3} from 'three';
import tile from '../dist/assets/city-world/tiles/0_-2.json' with {type:'json'};
import survey from '../dist/assets/routes/bund-lujiazui/junctions.json' with {type:'json'};
import {StreetPlan,makeStreetTile} from '../src/street-plan.js';
import {exposedKerb} from '../src/bund-junctions.js';
import {connectedPlan} from '../src/connected-junctions.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {Batch} from '../src/city-geometry.js';
import {gardenCrossings,gardenArms,onGardenCrossing} from '../src/jinmao-junction.js';
import {onObservedJunction} from '../src/district-junction-survey.js';
import {districtPaintBatches,districtStreetDetails} from '../src/district-junctions.js';
import {registeredDistrictLamps,decodeLampInventory} from '../src/district-street-lamps.js';
import {signalAspect} from '../src/traffic-signal-phases.js';
import {redLightDistance,signalStops} from '../src/traffic-signal-stops.js';
import {columnIndex} from './road-clearance-probe.js';

const assets=new URL('../dist/assets/',import.meta.url);
const {main,graph}=loadNetwork(fileURLToPath(assets));
main.local=graph;
const nearby=[];
for(const [i,[a,b]]of graph.data.edges.entries()){
  if(![a,b].some(n=>Math.hypot(graph.data.nodes[n][0]/10-336,graph.data.nodes[n][1]/10+1176)<48))continue;
  nearby.push(graph.road('local-'+i));
}
function build(){
  const solid=new Batch(),bed=new Batch(),batch=districtPaintBatches();
  for(const [,w,line,layer,kind,way]of tile.r){
    if(kind||layer||!line.some(([x,z])=>Math.hypot(x-336,z+1176)<64))continue;
    districtStreetDetails(solid,bed,batch,way,line,w,.08);
  }
  return {...batch,solid,bed};
}

test('four continuous crossings belong to a single pavement, clear of old head locations and spawn points',()=>{
  const {paint}=build();
  for(const [[x,z],[X,Z],w]of gardenCrossings){
    const length=Math.hypot(X-x,Z-z);
    let count=0;
    for(let i=0;i<paint.p.length;i+=18){
      const a=paint.p[i],b=paint.p[i+2],u=paint.p[i+6],v=paint.p[i+8];
      if(Math.abs(Math.hypot(u-a,v-b)-w)>.055)continue;
      const px=(a+u)/2,pz=(b+v)/2;
      if(Math.hypot(px-(x+X)/2,pz-(z+Z)/2)>length/2+.1)continue;
      if(Math.abs((px-x)*(Z-z)-(pz-z)*(X-x))>.04*length)continue;
      assert.ok(onObservedJunction(px,pz),'stripe '+[px,pz]);
      assert.ok(onGardenCrossing({x:px,z:pz,y:.08},4.5));
      count++;
    }
    assert.ok(Math.abs(count-length/1.01)<1.3,'stripe count '+count+' near '+[x,z]);
  }
  assert.equal(onGardenCrossing({x:344,z:-1204,y:-10.66},5),false);
  assert.equal(onGardenCrossing({x:344,z:-1260,y:.08},5),false);
  assert.equal(onObservedJunction(381,-1187),false);
});

test('five approach heads, correct local stop lines, opposite flows and the other end of the block',()=>{
  const {lenses,solid}=build(),probe=columnIndex([solid.mesh()],{requireAsphalt:false});
  const arms=[];
  for(const road of nearby){
    const marks=signalStops(road).filter(({s})=>{
      const {x,z}=road.at(s);return Math.hypot(x-335,z+1176)<51;
    });
    const way=road.data.osmWays[0],arm=gardenArms[way];
    if(way===803292728)assert.ok(signalStops(road).some(m=>road.at(m.s).x>555));
    if(!arm){assert.equal(marks.length,0,road.id);continue}
    assert.equal(marks.length,1);
    const [m]=marks;
    assert.ok(Math.abs(m.s+arm.back-road.length)<.01);
    const p=road.at(m.s);
    assert.equal(m.phase,arm.phase);
    assert.equal(redLightDistance(road,m.s-9,1,0,68-m.phase,4),Infinity);
    assert.ok(Math.abs(redLightDistance(road,m.s-9,1,0,100-m.phase,4)-7)<.001);
    arms.push(way);
    const values=[];
    for(let i=0;i<lenses.p.length;i+=3)
      if(Math.hypot(lenses.p[i]-p.x,lenses.p[i+2]-p.z)<1)values.push(lenses.c[i+1]);
    assert.equal(values.length,72);assert.ok(values.every(v=>v===arm.phase));
  }
  assert.deepEqual(arms.sort(),[803292726,1192341091,964451983,964451984].sort());
  for(let t=0;t<68;t++)assert.ok(signalAspect(t,4)!=='green'||signalAspect(t,38)!=='green');
  let heads=0;
  for(let i=0;i<lenses.p.length;i+=3)
    if(Math.hypot(lenses.p[i]-335,lenses.p[i+2]+1176)<51)heads++;
  assert.equal(heads,72*5);
  for(const r of nearby)for(let s=0;s<r.length;s+=.16){
    const p=r.at(s);
    if(Math.hypot(p.x-335,p.z+1176)>60)continue;
    const c=r.carriageway(s);
    for(let k=0;k<c.forward;k++)for(let offset of [-1,0,1])probe(r.at(s,r.trafficLane(s,false,k)+offset),r,s);
  }
});

test('old roadside kerbs and their physical contacts are both trimmed, nearby lamps face the roadway',t=>{
  const road=main.road('bund-lujiazui'),plan=connectedPlan(main,road,new StreetPlan(road,survey));
  const mat=new MeshBasicMaterial({side:DoubleSide});t.after(()=>mat.dispose());
  let removed=0;
  for(const tile of survey.tiles){
    if(tile[1]!==-8||![1,2].includes(tile[0]))continue;
    const mesh=makeStreetTile(tile,plan,{kerb:mat,road:mat,paving:mat,cycle:mat,planting:mat});
    t.after(()=>mesh.traverse(o=>o.geometry?.dispose()));
    for(const [x,z]of [[354.26,-1202.42],[307.6,-1173.98],[315.21,-1195.94],[317.69,-1191]]){
      const ray=new Raycaster(new Vector3(x,1,z),new Vector3(0,-1,0),0,1);
      assert.equal(ray.intersectObject(mesh,true).length,0);
    }
    for(const line of tile[4])for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i];
      if(![a,b].every(([x,z])=>Math.hypot(x-335,z+1176)<31))continue;
      assert.equal(exposedKerb(a,b,plan,plan.walkCuts).length,0);removed++;
    }
  }
  assert.ok(removed>0);
  const binary=readFileSync(new URL('shanghai/central-street-lamps.bin',assets));
  const lamps=registeredDistrictLamps(decodeLampInventory(Uint8Array.from(binary).buffer),main);
  let posts=0;
  for(const group of lamps.cells.values())for(const {x,z,ux,uz} of group){
    if(Math.hypot(x-335,z+1176)>49)continue;
    assert.ok(!onObservedJunction(x,z),'lamp in roadway '+[x,z]);
    assert.ok(Math.abs(Math.hypot(ux,uz)-1)<.012);posts++;
  }
  assert.ok(posts>5);
});
