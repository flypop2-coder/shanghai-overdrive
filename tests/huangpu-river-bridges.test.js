import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {instantiateLandmark} from '../src/landmark-model.js';
import {Course} from '../src/course.js';
import {huangpuBridgeSurface,huangpuBridgeRoad} from '../src/huangpu-bridge-roads.js';
import heads from '../src/huangpu-bridge-lamps.json' with {type:'json'};
import survey from '../src/huangpu-bridge-roads.json' with {type:'json'};

const dist=new URL('../dist/',import.meta.url);
const catalog=JSON.parse(readFileSync(new URL('assets/city-world/landmarks/catalog.json',dist))).entries;
async function model(entry) {
  const bytes=readFileSync(new URL(entry.url,dist));
  const size=bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,20+size));
  // Node does not decode a browser bitmap. Only the calligraphic plate uses one.
  for(const material of doc.materials)delete material.pbrMetallicRoughness.baseColorTexture;
  bytes.fill(32,20,20+size);bytes.write(JSON.stringify(doc),20,size,'utf8');
  const source=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  const group=instantiateLandmark(entry,source.scene);group.updateMatrixWorld(true);return group;
}
const links = JSON.parse(readFileSync(new URL('assets/city-world/network.json', dist))).links;

for(const id of ['yangpu','lupu'])test(survey[id].name+' has continuous tyre height and vehicle clearance through both surveyed approaches',async()=>{
  const entry=catalog.find(e=>e.id===id+'-bridge'), bridge=survey[id], group=await model(entry);
  const asphalt=[],structure=[];group.traverse(m=>{if(m.isMesh)(m.material.name==='沥青桥面'?asphalt:structure).push(m)});
  assert.ok(asphalt.length);const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for(const road of bridge.carriageways)for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i];const count=Math.max(2,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/14));
    const way=road.ways[road.starts.findLastIndex(first=>first<=i-1)];assert.ok(huangpuBridgeRoad(way));
    for(let j=0;j<count;j++){
      const t=(j+.5)/count,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
      const y=huangpuBridgeSurface(way,x,z);
      ray.ray.origin.set(x,y+2.4,z);ray.far=3;
      const hit=ray.intersectObjects(asphalt,false)[0];
      assert.ok(hit && Math.abs(hit.point.y-y)<.035,'asphalt elevation on OSM '+way);
      const obstacle=ray.intersectObjects(structure,false).find(h=>h.point.y>y+.12);
      assert.ok(!obstacle,'body clearance '+way+' '+[x,z]+' '+obstacle?.object.material.name);
    }
  }
  for (const link of links.filter(v => v.id.startsWith(id + '-'))) {
    const road = new Course(link);
    const [start, end] = link.modelDeck;
    // Probe both tyre tracks of every running lane, including the curved ramps.
    // A centreline ray alone still succeeds on the former 2.24 m three-lane slab.
    for (let s = start + 2; s < end - 2; s += 13) {
      const cross = road.carriageway(s);
      const runningWidth = cross.right - cross.left - cross.leftMargin - cross.rightMargin;
      assert.ok(runningWidth >= 3.1 * cross.forward, 'lane width ' + link.id + ' ' + s);
      for (let lane = 0; lane < cross.forward; lane++) {
        for (const wheel of [-.87, .87]) {
          const p = road.at(s, road.trafficLane(s, false, lane) + wheel);
          ray.ray.origin.set(p.x, p.y + 2.7, p.z);
          ray.far = 3;
          const pavement = ray.intersectObjects(asphalt, false)[0];
          const label = link.id + ' ' + s + ' lane ' + lane;
          assert.ok(pavement && Math.abs(pavement.point.y - p.y) < .12, label + ' tyre');
          const obstruction = ray.intersectObjects(structure, false).find(h => h.point.y > p.y + .15);
          assert.ok(!obstruction, label + ' ' + obstruction?.object.material.name);
        }
      }
    }
  }
  assert.ok(entry.arrival.y>=50);
});
test('Xupu reuses the S20 racing deck and suppresses precisely the former model',async()=>{
  const entry=catalog.find(e=>e.id==='outer-ring-site-0');assert.deepEqual(entry.replacesNative,{url:'assets/routes/outer-ring/site.glb',roots:[0]});
  const group=await model(entry),names=[];group.traverse(o=>{if(o.isMesh)names.push(o.material.name)});
  assert.ok(!names.includes('沥青桥面') && names.includes('桥塔') && names.includes('钢索'));
  assert.equal(huangpuBridgeRoad(47045391),undefined);assert.equal(entry.arrival.y,51);
});

test('each resident bridge photometric sample coincides with its actual lamp envelope',async()=>{
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1);
  const fixtures=[];
  for(const id of ['lupu-bridge','yangpu-bridge']){
    const group=await model(catalog.find(e=>e.id===id));
    group.traverse(o=>{if(o.isMesh && o.material.name==='灯罩')fixtures.push(o)});
  }
  assert.equal(heads.length,316);
  for(const [x,z,surface,ux,uz,width] of heads){
    assert.ok(Math.abs(Math.hypot(ux,uz)-1)<.000002 && width>7 && width<13);
    ray.ray.origin.set(x,surface+11,z);
    const hit=ray.intersectObjects(fixtures,false)[0];
    assert.ok(hit && Math.abs(hit.point.y-surface-10.465)<.02,'lamp housing at '+[x,z]);
  }
});

test('road widths follow the Yangpu ramp split and clear the outer waiting lane south of Waibaidu', () => {
  const yangpu = new Course(links.find(v => v.id === 'yangpu-westbound'));
  for (let s = 3310; s < 3421.6; s += 2) {
    const cross = yangpu.carriageway(s);
    assert.equal(cross.forward, 5);
    assert.ok(cross.right - cross.left >= 15.5);
  }
  const ramp = yangpu.carriageway(3440);
  assert.equal(ramp.forward, 1);
  assert.ok(ramp.right - ramp.left >= 3.8);
  const bund = new Course(links.find(v => v.id === 'waibaidu'));
  for (let s = 382; s < 450; s++) {
    const lateral = bund.trafficLane(s, true);
    assert.ok(lateral - bund.roadEdges(s)[0] > 1.15, 'outer lane ' + s);
  }
});
