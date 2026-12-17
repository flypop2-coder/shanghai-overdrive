import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {instantiateLandmark} from '../src/landmark-model.js';
import study from '../tools/surveys/south-suzhou-quay.json' with {type:'json'};

const assets=new URL('../dist/',import.meta.url);
const catalog=JSON.parse(readFileSync(new URL('assets/city-world/landmarks/catalog.json',assets))).entries;

async function loadSite(site) {
  const entry=catalog.find(x=>x.id===site.id);
  const bytes=readFileSync(new URL(entry.url,assets));
  const size=bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,20+size));
  // The physical mesh and compression remain unchanged when testing without a browser bitmap decoder.
  for(const mat of doc.materials) delete mat.pbrMetallicRoughness.baseColorTexture;
  bytes.fill(32,20,20+size);
  bytes.write(JSON.stringify(doc),20,size,'utf8');
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  const root=instantiateLandmark(entry,scene);
  root.updateMatrixWorld();
  const walks=[];
  root.traverse(o=>{if(o.userData.walkSurface)walks.push(o)});
  assert.ok(walks.length);
  return {root,walks};
}

test('both official Waitanyuan pontoons and their trussed gangway have connected walkable surfaces',async()=>{
  const site=study.sites.find(v=>v.wharf),{walks}=await loadSite(site);
  const [a,b]=site.wharf.axis,L=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const u=[(b[0]-a[0])/L,(b[1]-a[1])/L];
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  function surface(x,z){
    ray.ray.origin.set(x,5,z);
    return ray.intersectObjects(walks,true)[0]?.point.y;
  }
  for(let k=.5;k<42.5;k+=.2) {
    const y=surface(a[0]+u[0]*k,a[1]+u[1]*k);
    assert.ok(y>.16 && y<.32,'pontoon walking deck at '+k);
  }
  const [start,end]=site.wharf.gangway;
  assert.ok(Math.abs(Math.hypot(end[0]-start[0],end[1]-start[1])-24)<.005);
  for(let t=.05;t<1;t+=.06) {
    const y=surface(start[0]*(1-t)+end[0]*t,start[1]*(1-t)+end[1]*t);
    assert.ok(Math.abs(y-(.21*(1-t)+1.18*t))<.015,'gangway at '+t);
  }
});

test('the riverside café and its adjacent pavilion replace the two coarse OSM shells exactly once',async()=>{
  const site=study.sites.find(v=>v.station),{walks}=await loadSite(site);
  for(const id of [11629977,1467932125])
    assert.deepEqual(catalog.filter(e=>e.replaceIds?.includes(id)).map(e=>e.id),[site.id]);
  const [a,b]=site.station.axis,L=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L;
  const ray=new Raycaster(new Vector3(a[0]+dx*8+dz*20.5,5,a[1]+dz*8-dx*20.5),new Vector3(0,-1,0));
  assert.ok(Math.abs(ray.intersectObjects(walks,true)[0].point.y-3.81)<.005);
});
