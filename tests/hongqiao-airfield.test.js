import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Raycaster,Vector3} from 'three';
import {createHongqiaoAirfield,hongqiaoAirfieldBounds} from '../src/hongqiao-airfield.js';
import {airlinerStands} from '../src/pvg-aircraft.js';

const folder=new URL('../dist/assets/shanghai/hongqiao/',import.meta.url);
function read(file) {
  const source=readFileSync(new URL(file,folder));
  return JSON.parse(file.endsWith('.gz')?gunzipSync(source):source);
}
const airfield=read('airfield.json'),geometry=read('airfield-geometry.json.gz');
geometry.infields=read('airfield-infields.json.gz');

test('Hongqiao retains its two distinct parallel surfaces and both pairs of displaced thresholds',()=>{
  const [east,west]=airfield.runways;
  for(const [r,ref,width,length,material] of [[east,'18L/36R',45,3400,'asphalt'],[west,'18R/36L',60,3300,'concrete']]){
    assert.equal(r.ref,ref);assert.equal(r.finish,material);assert.equal(r.width,width);
    assert.ok(r.b[1]>r.a[1]);
    assert.ok(Math.abs(Math.hypot(r.b[0]-r.a[0],r.b[1]-r.a[1])-length)<.01);
    assert.ok(r.thresholdOffsets.every(m=>Math.abs(m-(r===east?100:300))<7));
  }
  // Measure perpendicular to the runway, independently of threshold offsets.
  const length=Math.hypot(...east.b.map((v,i)=>v-east.a[i]));
  const spacing=((east.b[0]-east.a[0])*(west.a[1]-east.a[1])-
    (east.b[1]-east.a[1])*(west.a[0]-east.a[0]))/length;
  assert.ok(Math.abs(spacing-365)<2);
  assert.ok(airfield.labels[0][0]>east.a[0] && airfield.labels[1][0]<west.a[0]);
});

test('all represented Hongqiao aircraft use local stand bearings, distinct ownership and usable ground',async()=>{
  const stands=airlinerStands(airfield,read('parking.json'),'SHA');
  assert.equal(airfield.stands.length,169);assert.equal(stands.length,57);
  assert.equal(new Set(stands.map(s=>s.key)).size,stands.length);
  for(const s of stands){
    assert.ok(s.key==='SHA/'+s.ref && Number.isFinite(s.door.x+s.door.z+s.yaw));
    assert.ok(s.x>hongqiaoAirfieldBounds[0] && s.x<hongqiaoAirfieldBounds[2]);
  }
  const group=await createHongqiaoAirfield({airfield,geometry,aircraft:false});
  group.updateMatrixWorld(true);
  const surfaces=[];
  group.traverse(o=>{if(o.isMesh&&o.userData.walkSurface==='paving')surfaces.push(o)});
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,4);
  for(const stand of stands) {
    ray.ray.origin.set(stand.door.x,2,stand.door.z);
    const hits=ray.intersectObjects(surfaces,false);
    assert.ok(hits.length && Math.abs(hits[0].point.y-stand.y)<.02,stand.key+' missing apron at door');
  }
  for(const r of airfield.runways) {
    ray.ray.origin.set((r.a[0]+r.b[0])/2,2,(r.a[1]+r.b[1])/2);
    assert.ok(Math.abs(ray.intersectObjects(surfaces,false)[0].point.y-.255)<.001);
  }
  group.userData.setNight(true);group.userData.update({x:airfield.runways[1].a[0],y:2,z:3000});
  group.userData.dispose();
});
