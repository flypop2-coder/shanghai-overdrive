import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Raycaster, Vector3 } from 'three';
import { Course } from '../src/course.js';
import { addNanpuApproaches } from '../src/nanpu-approaches.js';
import { deckHeight } from '../src/elevated-road-grades.js';
import { elevatedWayStation } from '../src/elevated-road-sections.js';

const road=new Course(JSON.parse(readFileSync(new URL('../dist/assets/track.json',import.meta.url))));
test('the upper return spiral clears all three tyre paths on the lower entry ramp',()=>{
  const root=new Group();addNanpuApproaches(root,true);root.updateMatrixWorld(true);
  const up=new Raycaster(new Vector3(),new Vector3(0,1,0),0,4.2);
  for(let s=4160;s<=4250;s+=2){
    const [left,right]=road.roadEdges(s);
    for(const ratio of [.2,.5,.8]){
      const p=road.at(s,left+ratio*(right-left));
      up.ray.origin.set(p.x,p.y+.15,p.z);
      assert.equal(up.intersectObject(root,true).length,0,'headroom at '+s);
    }
  }
  const lower=road.at(4205);
  const upper=deckHeight(48687101,elevatedWayStation(48687101,lower.x,lower.z));
  assert.ok(upper-lower.y>7);
});
