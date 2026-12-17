import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Group, MeshBasicMaterial, Raycaster, Vector3, DoubleSide} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {gunzipSync} from 'node:zlib';
import {districtFootwayTile} from '../src/district-footways.js';
import {instantiateLandmark} from '../src/landmark-model.js';
import {districtStreetSection} from '../src/district-road-sections.js';
import {nanjingWalks,nearNanjingWalks} from '../src/nanjing-walks.js';
import {nanjingPavingWay} from '../src/nanjing-paving.js';
import survey from '../tools/surveys/nanjing-promenade.json' with {type:'json'};

const assets=new URL('../dist/',import.meta.url);
const json=p=>JSON.parse(readFileSync(new URL(p,assets)));
const catalog=json('assets/city-world/landmarks/catalog.json').entries;
const spec=json('assets/shanghai/huangpu/nanjing-promenade.json');
const axis=survey.axis, stations=[0];
for(let i=1;i<axis.length;i++)
  stations.push(stations.at(-1)+Math.hypot(axis[i][0]-axis[i-1][0],axis[i][1]-axis[i-1][1]));
function at(s,offset) {
  const j=stations.findIndex(x=>x>=s),[x,z]=axis[j-1],[a,b]=axis[j],length=stations[j]-stations[j-1];
  const u=(s-stations[j-1])/length;
  return [x+(a-x)*u-(b-z)/length*offset,z+(b-z)*u+(a-x)/length*offset];
}
function insetFromCarriageway(x,z) {
  let inset=Infinity;
  for(const [id,,line] of survey.streets) {
    const width=districtStreetSection(id)?.width??6;
    for(let j=1;j<line.length;j++) {
      const [a,b]=line[j-1],dx=line[j][0]-a,dz=line[j][1]-b;
      const u=((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz);
      if(u<0||u>1)continue;
      inset=Math.min(inset,Math.hypot(x-a-u*dx,z-b-u*dz)-width/2);
    }
  }
  return inset;
}
function inMappedArea(x,z) {
  return [160023915,160023918,160023919,900252576].some(id=>{
    const ring=survey.areas[id];let inside=false;
    for(let i=1;i<ring.length;i++){
      const [a,b]=ring[i-1],[c,d]=ring[i];
      if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
    }
    return inside;
  });
}
function nativePavements() {
  const data=JSON.parse(gunzipSync(readFileSync(new URL('assets/city-world/district-footways.json.gz',assets))));
  const group=new Group(),mat=new MeshBasicMaterial({side:DoubleSide});
  for(let x=-3;x<0;x++) for(let z=-2;z<0;z++)districtFootwayTile(group,data.tiles[x+'_'+z],x,z,mat,mat);
  group.updateMatrixWorld(true);
  return group.children;
}
async function walkMeshes(id) {
  const entry=catalog.find(e=>e.id===id),bytes=readFileSync(new URL(entry.url,assets));
  const length=bytes.readUInt32LE(12),doc=JSON.parse(bytes.subarray(20,20+length));
  doc.materials=doc.materials.map(m=>({name:m.name,doubleSided:true}));
  bytes.fill(32,20,20+length);bytes.write(JSON.stringify(doc),20,length);
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  const group=instantiateLandmark(entry,gltf.scene),floors=[];
  group.updateMatrixWorld(true);
  group.traverse(o=>{
    if(!o.isMesh)return;
    for(let n=o;n;n=n.parent)if(n.userData.walkSurface==='paving'){o.material.side=DoubleSide;floors.push(o);break;}
  });
  return floors;
}
test('the mapped full-length promenade has one stone floor through the two previously detailed blocks',async()=>{
  const ids=['nanjing-promenade','nanjing-department-stores','bund-central-arcade'];
  const groups=await Promise.all(ids.map(walkMeshes)),ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1);
  groups.push(nativePavements());
  for(const s of Array.from({length:Math.floor((spec.length-12)/3)},(_,i)=>8.13+3*i)){
    for(const d of [-2.23,.31,2.67]){
      const [x,z]=at(s,d);
      ray.ray.origin.set(x,.53,z);
      const hits=groups.map(meshes=>ray.intersectObjects(meshes,false).length>0);
      const inset=insetFromCarriageway(x,z);
      if(inset>1.6 && inMappedArea(x,z))assert.equal(hits.filter(Boolean).length,1,'stone ownership at '+[s,d,x,z]);
      if(inset<-.75)assert.equal(hits[0],false,'new paving blocks through-road at '+[s,d]);
    }
  }
});
test('verified crossings, registered heritage and the 2023 Century Square remain independent',()=>{
  for(const id of [160023915,160023918,160023919,900252576,27041875,226657316])assert.ok(nanjingPavingWay(id));
  for(const [id] of survey.streets)assert.ok(!nanjingPavingWay(id));
  assert.equal(spec.fixtures.filter(([kind])=>kind==='铸铁灯柱').length,30);
  assert.ok(Math.abs(spec.mosaicArea-4100)<1);
  for(const [name,s,d] of spec.fixtures)assert.ok(insetFromCarriageway(...at(s,d))>.5,name+' inside a crossing');
  assert.ok(spec.trees.length>0);
});

test('pedestrian paths keep both walking directions within each car-free block',()=>{
  assert.ok(nanjingWalks.length>=12);
  for(const path of nanjingWalks) {
    for(let i=1;i<path.points.length;i++) {
      const [x,,z]=path.points[i-1],[a,,b]=path.points[i];
      const steps=Math.ceil(Math.hypot(a-x,b-z)/2);
      for(let j=0;j<=steps;j++) {
        const px=x+(a-x)*j/steps,pz=z+(b-z)*j/steps;
        assert.ok(inMappedArea(px,pz));
        assert.ok(insetFromCarriageway(px,pz)>.65);
        assert.ok(nearNanjingWalks({x:px,z:pz},2));
      }
    }
  }
  assert.equal(nearNanjingWalks({x:4000,z:500},145),false);
});
