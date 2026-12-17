import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Matrix4, Mesh, Raycaster, Vector3 } from 'three';
import { Course } from '../src/course.js';
import { addNanpuBridge } from '../src/nanpu-bridge.js';

const c=new Course(JSON.parse(readFileSync(new URL('../dist/assets/track.json',import.meta.url))));
const root=new Group(), setNight=addNanpuBridge(root,c);
root.updateMatrixWorld(true);
const group=root.getObjectByName('南浦大桥 · 主桥');
const stays=group.getObjectByName('斜拉索与塔心吊索');

test('Nanpu main bridge has two semi-fans per tower face, vertical stays, shorter shore fans and no cables through a lane',()=>{
  assert.equal(stays.count,180);
  let vertical=0;
  const endpoints=new Vector3(),matrix=new Matrix4();
  const ranges=Array.from({length:2},()=>[0,0]);
  for(let i=0;i<stays.count;i++) {
    stays.getMatrixAt(i,matrix);
    const tower=Number(i>=90),s=c.towers[tower];
    const a=stays.localToWorld(new Vector3(0,-.5,0).applyMatrix4(matrix)),b=stays.localToWorld(endpoints.set(0,.5,0).applyMatrix4(matrix));
    const dx=b.x-a.x,dz=b.z-a.z,span=Math.hypot(dx,dz);
    if(span<.05)vertical++;
    const deck=a.y<b.y?a:b,p=c.at(s),ds=(deck.x-p.x)*p.tx+(deck.z-p.z)*p.tz;
    const onShore=tower===0?ds<0:ds>0;
    ranges[tower][Number(onShore)]=Math.max(ranges[tower][Number(onShore)],Math.abs(ds));
    const row=c.at(s+ds),lateral=(deck.z-row.z)*row.tx-(deck.x-row.x)*row.tz;
    const [left,right]=c.roadEdges(s+ds),pair=c.parallelSection(s+ds);
    assert.ok(lateral<Math.min(left,pair.left)||lateral>Math.max(right,pair.right),'anchor outside motor envelope');
  }
  assert.equal(vertical,4);
  for(const [central,shore] of ranges){assert.ok(Math.abs(central-202.5)<.8);assert.ok(Math.abs(shore-171)<.8);}
});

test('Nanpu continuous deck soffit and deep longitudinal webs leave the central navigation span open',()=>{
  const s=(c.towers[0]+c.towers[1])/2,centre=(c.parallelSection(s).left+c.roadEdges(s)[1])*.5;
  const p=c.at(s,centre), direction=new Vector3(0,1,0);
  const solid=group.children.filter(x=>x instanceof Mesh && !x.isInstancedMesh);
  const hits=new Raycaster(new Vector3(p.x,0,p.z),direction).intersectObjects(solid);
  assert.ok(hits.length && hits[0].distance>45.7 && hits[0].distance<=p.y);
  const tower=group.getObjectByName('混凝土桥塔与支墩');
  assert.ok(tower.geometry.hasAttribute('towerWash'));
  setNight(true);assert.ok(tower.material.emissive.r>.1);
  setNight(false);assert.equal(tower.material.emissive.r,0);
});
