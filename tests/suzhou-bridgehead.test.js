import assert from 'node:assert/strict';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {DoubleSide,Group,MeshLambertMaterial,Raycaster,Vector3} from 'three';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {addBundRoadSurface,drawRoad} from '../src/route-scene.js';
import {connectedPlan,junctionApproaches} from '../src/connected-junctions.js';
import {bridgeheadHeight,bridgeheadLayout} from '../src/suzhou-bridgehead.js';
import {buildHuangpuRoad} from '../src/huangpu-road.js';

const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets',import.meta.url)));
main.local=graph;
const byWay=id=>{
  const index=graph.data.edges.findIndex(e=>graph.data.ways[e[2]][0]===id);
  return graph.road('local-'+index);
};

test('the southern junction sends each direction around the correct side of the island',()=>{
  const street=byWay(469632300),west=byWay(177594557),east=byWay(177594555);
  const riverfront={road:'bund-lujiazui',s:75},branch={road:street.id,s:180};
  assert.deepEqual(graph.path(riverfront,branch).legs.map(l=>l.road),['bund-lujiazui','waibaidu',west.id,street.id]);
  assert.deepEqual(graph.path(branch,riverfront).legs.map(l=>l.road),[street.id,east.id,'waibaidu','bund-lujiazui']);
  for(const r of [west,east])assert.equal(r.flags&3,1);
  for(const way of [160249468,441752333,474802258])
    assert.ok(graph.data.ways.every(row=>row[0]!==way),'motor route through pedestrian way '+way);
  assert.ok(junctionApproaches(main,main.road('bund-lujiazui')).some(a=>a.road.id==='north-suzhou'&&a.from===0&&a.to>=113));
});

test('both wheel tracks retain asphalt and agree with the tyre grade through all five approaches',t=>{
  const mat=new MeshLambertMaterial({side:DoubleSide});
  const mats={road:mat,solid:mat,streetRoad:mat,districtPaint:mat,districtSignals:mat};
  const g=new Group();
  const shared=addBundRoadSurface(g,main,mats);
  // Use the actual raised hotel road that shares the east lip of the north junction.
  const original=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})})};
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document;});
  buildHuangpuRoad(g,mat,{bindSurface(){}});
  for(const id of ['zhapu-road-bridge','sichuan-road-bridge','north-suzhou']){
    const r=main.road(id);
    g.add(drawRoad(r,0,id==='north-suzhou'?115:r.length,mats,connectedPlan(main,r),false,false));
  }
  g.updateMatrixWorld(true);
  const cast=new Raycaster(),down=new Vector3(0,-1,0);
  let samples=0;
  for(const id of [47270544,469632300,177594557,177594555,469632301]){
    const r=byWay(id);
    for(let s=.6;s<r.length-.3;s+=2.3){
      for(const reverse of r.opposing?[true,false]:[false])for(const tyre of [-.85,.85]){
        const p=r.at(s,r.trafficLane(s,reverse)+tyre);
        cast.set(new Vector3(p.x,p.y+1,p.z),down);
        const hits=cast.intersectObject(g);
        assert.ok(hits.some(hit=>Math.abs(hit.point.y-p.y)<.047),'wheel off grade '+id+' '+s);
        samples++;
      }
    }
  }
  // The centre of the photographed traffic island is outside the asphalt mesh.
  const island=bridgeheadLayout.island;
  const x=island.reduce((a,p)=>a+p[0]/island.length,0),z=island.reduce((a,p)=>a+p[1]/island.length,0);
  cast.set(new Vector3(x,bridgeheadHeight(x,z)+2,z),down);
  assert.equal(cast.intersectObject(shared.getObjectByName('桥头车行道')).length,0);
  assert.ok(samples>750);
});
