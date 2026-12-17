import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { instantiateLandmark } from '../src/landmark-model.js';
import { loadNetwork } from '../tools/audit_local_street_network.mjs';

const assets=new URL('../dist/assets/',import.meta.url);
const read=p=>JSON.parse(readFileSync(new URL(p,assets)));
const site=read('city-world/landmarks/catalog.json').entries.find(e=>e.id==='nanpu-bus-hub');
const survey=read('shanghai/huangpu/nanpu-bus-hub.json');

async function geometry() {
  const buffer=readFileSync(new URL(site.url.slice(7),assets));
  const size=buffer.readUInt32LE(12),doc=JSON.parse(buffer.toString('utf8',20,20+size));
  for (const mat of doc.materials) delete mat.pbrMetallicRoughness.baseColorTexture;
  buffer.fill(32,20,20+size);buffer.write(JSON.stringify(doc),20,size,'utf8');
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'');
  const group=instantiateLandmark(site,scene);group.updateMatrixWorld();return group;
}

test('the Puxi interchange yard leaves public road lanes and all three overlaid ramp levels clear',async()=>{
  const model=await geometry(),{main,graph}=loadNetwork(fileURLToPath(assets));
  const [l,n,r,b]=site.bounds;
  const nearby=(x,z)=>x>=l-7&&x<=r+7&&z>=n-7&&z<=b+7;
  const local=[];
  for(let i=0;i<graph.data.edges.length;i++){
    const xy=graph.coordinates(i);
    if(xy.some((v,k)=>k%2===0 && nearby(v,xy[k+1])))local.push(graph.road('local-'+i));
  }
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,2.7);
  let upper=0,lower=0;
  for(const road of [main.road('bund-lujiazui'),...local]){
    for(let s=0;s<=road.length;s+=3){
      const p=road.at(s);
      if(!nearby(p.x,p.z))continue;
      const [left,right]=road.roadEdges(s);
      for(const u of [left+1.05,(left+right)/2,right-1.05]){
        const at=road.at(s,u);
        ray.ray.origin.set(at.x,at.y+3.0,at.z);
        const hit=ray.intersectObject(model,true)[0];
        assert.ok(!hit,road.id+' at '+s+' m, '+u+' m: '+hit?.object.material.name);
        if(p.y>9)upper++;else lower++;
      }
    }
  }
  assert.ok(upper>110 && lower>80);
  assert.ok(survey.treeTops.every(([, ,h])=>h<11));
  assert.ok(site.replaceIds.includes(461901273));
});
