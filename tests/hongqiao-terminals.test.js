import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {DoubleSide,Raycaster,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const root=new URL('../dist/assets/shanghai/hongqiao/hongqiao-terminals',import.meta.url);
const survey=JSON.parse(readFileSync(new URL(root+'.json')));
const bytes=readFileSync(new URL(root+'.glb'));
const jsonSize=bytes.readUInt32LE(12);
const doc=JSON.parse(bytes.subarray(20,20+jsonSize));
const plane=survey.origin;
function contains([x,z],ring) {
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;
  }
  return hit;
}
test('Hongqiao buildings and gate numbers are registered on their surveyed sides of the runways',()=>{
  const forms=new Map(survey.mappedBuildings.map(b=>[b.type,b]));
  assert.equal(forms.get('T1').id,93184730);
  assert.equal(forms.get('T2').id,-21913345);
  assert.equal(forms.get('railHall').id,70364443);
  assert.ok(Math.max(...forms.get('T2').ring.map(p=>p[0]))<Math.min(...forms.get('T1').ring.map(p=>p[0])));
  assert.deepEqual(new Set(survey.gates.map(g=>g.node)).size,survey.gates.length);
  assert.equal(survey.gates.filter(g=>g.terminal==='T1').length,13);
  assert.equal(survey.gates.filter(g=>g.terminal==='T2').length,45);
  assert.ok(doc.materials.some(m=>m.emissiveTexture&&m.name.includes('幕墙')));
  assert.ok(doc.materials.some(m=>m.name.includes('登机口号')));
});
test('the T1 landside arcade and the T2 parking garage have road clearance in both the GLB and solids',async()=>{
  const clone=Buffer.from(bytes);
  doc.materials=doc.materials.map(m=>({name:m.name,doubleSided:true}));
  clone.fill(0x20,20,20+jsonSize);clone.write(JSON.stringify(doc),20,jsonSize);
  const model=(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(clone.buffer.slice(clone.byteOffset,clone.byteOffset+clone.byteLength),'')).scene;
  model.position.set(plane[0],0,plane[1]);model.updateMatrixWorld(true);
  model.traverse(o=>{if(o.isMesh)o.material.side=DoubleSide});
  for(const id of [10689587,861043486,861043488,183941702]) {
    const roads=survey.clearances.filter(r=>r[0]===id);
    assert.ok(roads.length);
    for(const [,layer,width,points] of roads) for(let i=1;i<points.length;i++) {
      const [x,z]=points[i-1],[a,b]=points[i],d=Math.hypot(x-a,z-b);
      const count=Math.ceil(d/3), y=.08+5.2*layer;
      for(let k=0;k<count;k++) for(const lane of [-.31,0,.31]) {
        const p=[x+(a-x)*(k+.5)/count+(b-z)/d*width*lane,z+(b-z)*(k+.5)/count-(a-x)/d*width*lane];
        assert.ok(!survey.walls.some(([lo,hi,ring,holes])=>lo<y+4.4&&hi>y+.1&&contains(p,ring)&&!holes.some(h=>contains(p,h))),id+' collision across lane');
        const cast=new Raycaster(new Vector3(p[0],y+.12,p[1]),new Vector3(0,1,0),0,4.2);
        assert.equal(cast.intersectObject(model,true).length,0,id+' geometry across lane');
      }
    }
  }
  // The upper deck sits over the passage and the two eastward fingers are lower.
  const roof=(u,v)=>{
    const c=Math.cos(.0467),s=Math.sin(.0467);
    const cast=new Raycaster(new Vector3(-16344+c*u+s*v,70,3300-s*u+c*v),new Vector3(0,-1,0),0,70);
    return cast.intersectObject(model,true)[0]?.point.y;
  };
  assert.ok(roof(-53,0)>43&&roof(-53,0)<46);
  assert.ok(roof(210,267)>17&&roof(210,267)<19);
});
