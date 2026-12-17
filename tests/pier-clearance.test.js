import {fileURLToPath} from 'node:url';

import assert from 'node:assert/strict';
import test from 'node:test';
import {clearPierPoint, pierStations} from '../src/pier-clearance.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import placements from '../src/pier-clearance.json' with {type:'json'};

const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets',import.meta.url)));
test('the Yan’an viaduct support clears the complete lower carriageway at the Changle course crossing',()=>{
  const upper=main.road('yanan-central'), lower=main.road('yuyuan-changle-huashan');
  const original=upper.at(4356), old=lower.project(original.x,original.z,2620);
  const cross=lower.carriageway(old.d);
  assert.ok(old.lane>cross.left+cross.leftMargin && old.lane<cross.right-cross.rightMargin);
  assert.ok(original.y-old.y>12);
  const pier=clearPierPoint(upper,4356,original);
  assert.deepEqual(pier,upper.at(4364));
  for(const x of [-.95,.95])for(const z of [-1.1,1.1]){
    const hit=lower.project(pier.x+x,pier.z+z,2620);
    assert.ok(hit.lane>lower.roadEdges(hit.d)[1]);
  }
});
test('a Bund/Nanpu approach support through a lower local street is omitted while clear supports retain their positions',()=>{
  const road=main.road('bund-lujiazui'),under=graph.road('local-1948');
  const original=road.at(6278),lower=under.project(original.x,original.z,142);
  assert.ok(Math.abs(lower.lane)<5 && original.y-lower.y>35);
  assert.equal(clearPierPoint(road,6278,original,true),null);
  const safe=road.at(4250);
  assert.equal(clearPierPoint(road,4250,safe,true),safe);
  for(const rows of Object.values(placements))for(const [station,relocated] of Object.entries(rows))
    if(relocated!=null)assert.ok(Math.abs(Number(station)-(Array.isArray(relocated)?relocated[0]:relocated))<=12);
});

test('each laterally relocated pier fits its upper deck at all four corners',()=>{
  let count=0;
  for(const [id,rows] of Object.entries(placements)){
    const bund=id.endsWith('@bund'), road=main.road(id.replace('@bund',''));
    for(const [nominal,chosen] of Object.entries(rows)){
      if(!Array.isArray(chosen))continue;
      const [s]=chosen, p=clearPierPoint(road,Number(nominal),null,bund);
      const angle=bund?-p.heading:0, c=Math.cos(angle),sn=Math.sin(angle);
      const rx=bund?1.2:.95,rz=bund?1.05:1.1;
      for(const x of [-rx,rx])for(const z of [-rz,rz]){
        const hit=road.project(p.x+c*x+sn*z,p.z-sn*x+c*z,s);
        const [left,right]=road.roadEdges(hit.d);
        assert.ok(hit.d>=0 && hit.d<=road.length && hit.lane>left+.10 && hit.lane<right-.10,id+' '+s);
      }
      count++;
    }
  }
  assert.ok(count>200);
});
test('fractional paint cuts and streamed chunk boundaries do not add, omit or duplicate any nominal support',()=>{
  const cuts=[0,3.51,34.9,35.9999,36,36.0001,72,149.25,240,396.888,480,492.1];
  const split=cuts.slice(1).flatMap((to,i)=>[...pierStations(cuts[i],to)]);
  assert.deepEqual(split,[...pierStations(0,492.1)]);
  assert.ok(split.every(s=>s%36===0) && new Set(split).size===split.length);
});
