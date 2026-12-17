import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Scene,ShaderLib} from 'three';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {runAvenueRoutes} from './century-drive-probe.js';
import {createWalkSurfaces} from '../src/walk-surfaces.js';
import {shoreModel} from '../src/pujiang-waterfront.js';
import {frame,mix} from '../src/pujiang-detail.js';
import {willow,willowStart,willowLocation,willowPoolAt} from '../src/willow-site.js';
import {makeReflectionSurface,reflectionLayer,selectRiverSubjects} from '../src/reflection-surface.js';
import {avenueDrives} from '../src/century-fork.js';
import {avenueStation} from '../src/century-site-east.js';
import {centuryAxis} from '../src/century-axes.js';
import {columnIndex} from './road-clearance-probe.js';
import axes from '../tools/surveys/century-axes.json' with {type:'json'};

const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets/',import.meta.url)));
main.local=graph;
const road=i=>main.road('local-'+i);
const A=frame(...willow.axis);

test('the four through lanes and the three-lane curve share one real fork node',()=>{
  const {edges,nodes,source}=graph.data;
  const data=source.centuryAvenue;
  assert.equal(data.license,'ODbL 1.0');
  assert.deepEqual(data.ways,[761409911,1192417730,1232879431]);
  assert.equal(nodes[edges[53665][1]][2],476912576);
  for(const [i,way,width,forward]of [[53665,761409911,14,4],[53666,1192417730,13.2,4],[53667,1232879431,9.9,3]]){
    const r=road(i),section=r.carriageway(r.length*.5);
    assert.deepEqual(r.data.osmWays,[way]);
    assert.equal(section.forward,forward);
    assert.equal(section.opposing,0);
    assert.equal(r.width,width);
  }
  for(const [a,b]of [[2230,53665],[53665,53666],[53665,53667],[53666,7866],[53667,6203]]){
    assert.equal(edges[a][1],edges[b][0]);
    const p=road(a).at(road(a).length),q=road(b).at(0);
    assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.04);
  }
  assert.ok(Math.abs(road(53666).length-190.3)<.5);
});

test('reversing a clipped tile preserves the waypoints, order and clipping limits',()=>{
  for(const [way,path]of Object.entries(axes)){
    for(const line of [path,path.toReversed()]){
      const coarse=[line[0],line.at(-1)];
      assert.deepEqual(centuryAxis(way,coarse),line,way);
      if(line.length>3){
        const start=mix(line[0],line[1],.28),end=mix(line.at(-2),line.at(-1),.69);
        assert.deepEqual(centuryAxis(way,[start,end]),[start,...line.slice(1,-1),end]);
      }
    }
    assert.equal(centuryAxis(way,[[0,0],path[0]]),null);
  }
});

test('eight driving places, the platform and the footbridge have distinct legal arrivals',()=>{
  const starts=[...avenueDrives,avenueStation,willowStart];
  main.addLandmarkPlaces(starts);
  for(const [i,place]of starts.entries()){
    const hit=main.places.find(p=>p.id===place.id);
    assert.equal(hit.road,road([53665,53666,6203,8953,53645,53669,53680,4101,53673,6203][i]).id);
    const p=main.road(hit.road).at(hit.s);
    assert.ok(Math.hypot(p.x-place.arrival.point[0],p.z-place.arrival.point[1])<.4);
    assert.ok(Math.hypot(p.x-place.center[0],p.z-place.center[1])<(place===willowStart?52:place===avenueStation?19:.5));
  }
  assert.match(willowLocation(...willowStart.center),/水上木桥/);
  assert.equal(willowLocation(...willowStart.center,15),'');
});

function garden(t){
  const model=shoreModel('willow',false),scene=new Scene();
  scene.userData.walkBase=0;
  scene.add(model.group);scene.updateMatrixWorld();
  t.after(()=>{model.release();assert.equal(model.group.parent,null);});
  return {model,scene};
}

test('both directions of all 15 paths stay supported with solid rails and a wet pond',t=>{
  const {scene}=garden(t);
  const survey={extent:[300,-1600,900,-1200],wet:willowPoolAt};
  const walk=createWalkSurfaces({network:{nearby:()=>[]},scene,survey});
  const main=willow.paths[165592613],bridge=willow.bridge;
  const lines=[bridge,...Object.values(willow.paths),...willow.links,
    [A(17,-11.3),A(30,-11.3),A(30,-.35),A(40.54,-.45),...bridge],
    [A(28,-21.5),A(28,-11),A(30,-11),A(30,-.35)],
    [A(95.8,-10.1),A(102.8,-10.1),A(103,-21.8),main.at(-1)],
    [...bridge,main[1],main[0]],
    [...bridge,main[1],main[0],[790.21,-1271.52],[788.75,-1264.21]],
    [main[4],...bridge,main[1]],
    main.slice(1,-1).concat(willow.paths[165592618].slice(-2))];
  assert.equal(lines.length,15);
  for(const line of lines)for(const points of [line,line.toReversed()]){
    let y=.18;
    for(let i=1;i<points.length;i++){
      const at=frame(points[i-1],points[i]),n=Math.ceil(at.lengthM/.096);
      for(let j=0;j<=n;j++){
        const [x,z]=at(j*at.lengthM/n),h=walk.sample(x,z,y);
        assert.ok(h&&h.surface==='paving'&&Math.abs(h.y-y)<.087,'step '+[x,z,y,h?.y,h?.surface]);
        y=h.y;
      }
    }
  }
  for(const p of [A(23,-8.5),A(55,-7),A(74,-14)]){
    assert.equal(willowPoolAt(...p),true);
    assert.equal(walk.sample(...p,.2),null);
  }
  const centre=frame(bridge[3],bridge[4]);
  for(const d of [-.97,.97])assert.equal(walk.sample(...centre(4,d),.227),null);
  assert.ok(Math.abs(walk.sample(...willowStart.center,.22).y-willowStart.level)<.008);
});

test('the pond stays level across tides and reuses local light for the reflected garden',t=>{
  const {model,scene}=garden(t);
  const pond=model.group.children.find(o=>Number.isFinite(o.userData.poolLevel));
  const {riverProfile,position}=pond.geometry.attributes;
  assert.equal(riverProfile.count,position.count);
  assert.ok(riverProfile.array.every(x=>x===0));
  assert.equal(pond.userData.walkSurface,undefined);
  const water=pond.material.uniforms;
  const lights=water.willowField.value;
  let disposed=0;
  lights.addEventListener('dispose',()=>disposed++);
  const mirror=makeReflectionSurface();
  const boards=model.group.getObjectByName('柳园 · 顺纹木桥与临水平台');
  const shader={...ShaderLib.standard,uniforms:{}};
  boards.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.willowField.value,lights);
  selectRiverSubjects(scene);
  assert.ok(boards.layers.isEnabled(reflectionLayer));
  assert.ok(!pond.layers.isEnabled(reflectionLayer));
  for(const night of [true,false,true,false]){
    scene.userData.night=night;
    model.setNight(night);
    mirror.onBeforeRender(null,scene,null,boards.geometry,boards);
    assert.equal(mirror.uniforms.gardenLit.value,night);
    assert.equal(mirror.uniforms.willowField.value,night?lights:null);
    assert.equal(shader.uniforms.willowDark.value,+night);
    assert.equal(water.night.value,+night);
  }
  mirror.dispose();
  t.after(()=>assert.equal(disposed,1));
});

test('the median tips and all instanced details stay clear of 28 neighbouring streets',t=>{
  const {model}=garden(t);
  const probe=columnIndex([model.group],{instances:true,requireAsphalt:false,minHeight:.117});
  for(const i of [6941,8958,6202,3982,4759,6203,9246,9247,9060,53665,53666,53667,2230,1077,
    2906,9059,5862,7866,623,5861,8953,3983,2905,4499,4915,4911,4910,4785]){
    const r=road(i);
    for(let s=0;s<r.length;s+=.42){
      const [l,h]=r.roadEdges(s);
      for(const d of [l+.28,l+.87,(l-1.24)/2,-1.19,1.19,(h+1.24)/2,h-.87,h-.28])
        probe(r.at(s,d),r,s);
    }
  }
});

test('an 812 follows 24 movements in both modes without jumping between branches',()=>{
  const moves=[[2230,2,7866,117,53665,53666],[2230,2,6203,215,53665,53667],
    [2230,3,623,134,1077,2906],[2230,1,8952,14,53666],[2230,2,4911,12,53667],
    [2230,2,8953,95,53667],[53665,6,6203,201,53667],[53665,6,7866,105,53666],
    [53666,11,7866,145],[53667,1,6203,110],[9246,1,6203,233],[9247,2,6203,252,9246],
    [9060,126,6203,221,9247,9246],[2906,3,623,133],[2906,1,7866,130,9059,5862],
    [5861,11,7866,125,5862],[4759,2,8958,102,6202],[6202,12,6941,131,8958],
    [8958,3,6941,206],[7866,5,8952,13],[2,3,7866,123,2230,53666],
    [2,3,6203,227,2230,53667],[2,4,623,115,2230,2906],[2230,2,4910,14,53667,4911]];
  runAvenueRoutes(main,moves);
});
