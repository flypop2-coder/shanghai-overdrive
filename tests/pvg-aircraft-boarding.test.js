import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Box3,Scene,Texture,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {GameModelLoader} from '../src/game-model-loader.js';
import {airlinerDoor,airlinerStands,acquireAirliner,createPvgAircraft,nearestParkedAirliner} from '../src/pvg-aircraft.js';

const base=new URL('../dist/assets/routes/pudong-airport/',import.meta.url);
const field=JSON.parse(readFileSync(new URL('airfield.json',base)));

test('port-side boarding locations follow all four nosewheel-anchored aircraft and rotate with a new parking pose',()=>{
  const stands=airlinerStands(field);
  assert.equal(stands.length,95);
  assert.equal(new Set(stands.map(s=>s.ref)).size,95);
  assert.equal(new Set(stands.map(s=>s.kind)).size,4);
  for(const s of stands){
    const v=new Vector3(s.door.x-s.x,0,s.door.z-s.z);
    v.applyAxisAngle(new Vector3(0,1,0),-s.yaw);
    assert.ok(v.x<-2.5 && v.x>-5 && v.z>0 && v.z<3);
    assert.equal(s.y,s.door.y);
    const displaced=airlinerDoor(s.kind,{x:500,z:1200,y:.4},Math.PI/2);
    assert.ok(Math.abs(displaced.x-500-v.z)<1e-7);
    assert.ok(Math.abs(displaced.z-1200+v.x)<1e-7);
    assert.equal(displaced.y,.4);
  }
});

test('a borrowed jet and its stand shadow stay absent through airport remounts while its independent mesh survives',async t=>{
  // Decode the shipped GLB with its authored transforms, swapping the browser-only
  // image decode for a disposable texture. Geometry still uses the runtime decoder.
  const releases=[],baseLoader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  t.mock.method(GameModelLoader.prototype,'loadAsync',async url=>{
    const name=url.split('?')[0].split('/').at(-1);
    const bytes=readFileSync(new URL('aircraft/'+name,base));
    const size=bytes.readUInt32LE(12),doc=JSON.parse(bytes.subarray(20,20+size));
    doc.materials=[{}];
    doc.extensionsRequired=doc.extensionsRequired?.filter(k=>k!=='EXT_texture_webp');
    doc.extensionsUsed=doc.extensionsUsed?.filter(k=>k!=='EXT_texture_webp');
    delete doc.images;delete doc.textures;delete doc.samplers;
    bytes.fill(32,20,20+size);bytes.write(JSON.stringify(doc),20,size);
    const model=await baseLoader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
    model.scene.traverse(o=>{if(o.isMesh){
      o.material.map=new Texture();
      o.geometry.addEventListener('dispose',()=>releases.push(name));
    }});
    return model;
  });
  const previous=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({
    createRadialGradient:()=>({addColorStop(){}}),fillRect(){},
  })})};
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
  const scene=new Scene(),elsewhere=new Scene(),home=await createPvgAircraft({airfield:field});
  scene.add(home);
  const reference=airlinerStands(field).find(s=>s.kind==='a359');
  const stand=nearestParkedAirliner(reference.door,3,scene);
  assert.equal(stand.ref,reference.ref);
  assert.equal(nearestParkedAirliner(reference.door,3,elsewhere),null);
  assert.equal(nearestParkedAirliner({...reference.door,y:7},3,scene),null);
  const shadows=g=>g.getObjectByName('停机坪客机接触阴影').count;
  const bodies=g=>g.children.filter(m=>m.isInstancedMesh&&!m.name.includes('阴影')).reduce((a,m)=>a+m.count,0);
  assert.equal(shadows(home),95);assert.equal(bodies(home),95);
  const pending=acquireAirliner(stand);
  assert.equal(await acquireAirliner(stand),null);
  const lease=await pending;
  assert.equal(shadows(home),94);assert.equal(bodies(home),94);
  home.userData.update({x:reference.x,y:.3,z:reference.z});
  assert.equal(bodies(home),94);
  assert.equal(nearestParkedAirliner(reference.door,3,scene),null);
  home.removeFromParent();home.userData.dispose();
  assert.ok(!releases.includes('a359.glb'));
  elsewhere.add(lease.group);
  lease.group.position.set(1200,400,800);lease.group.rotation.set(.025,0,-.05);
  assert.ok(new Box3().setFromObject(lease.group).getSize(new Vector3()).z>65);
  const fresh=await createPvgAircraft({airfield:field});scene.add(fresh);
  assert.equal(nearestParkedAirliner(reference.door,3,scene),null);
  assert.equal(shadows(fresh),94);assert.equal(bodies(fresh),94);
  lease.release();lease.release();
  assert.equal(lease.group.parent,null);
  assert.equal(shadows(fresh),95);assert.equal(bodies(fresh),95);
  assert.equal(nearestParkedAirliner(reference.door,3,scene).ref,stand.ref);
  fresh.removeFromParent();fresh.userData.dispose();
  assert.equal(releases.filter(f=>f==='a359.glb').length,1);
  assert.equal(nearestParkedAirliner(reference.door,3),null);
});
