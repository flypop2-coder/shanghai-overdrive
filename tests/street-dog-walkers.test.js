import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Course } from '../src/course.js';
import { dogWalkStrip,dogWalkPose } from '../src/street-dog-walkers.js';

const road=new Course({...JSON.parse(readFileSync(new URL('../dist/assets/track.json',import.meta.url))),id:'bund-lujiazui'});
const network={exitsAt:()=>[]};

test('the two breed-specific rigs retain their animated paws, neck and tail, textures and attribution',()=>{
  const credits=JSON.parse(readFileSync(new URL('../dist/assets/city-dogs/credits.json',import.meta.url)));
  for(const {file} of credits.models){
    const bytes=readFileSync(new URL('../dist/assets/city-dogs/'+file,import.meta.url));
    assert.equal(bytes.toString('utf8',0,4),'glTF');
    const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    assert.equal(doc.asset.extras.author,credits.author);
    const walk=doc.animations.find(a=>a.name==='Walk');
    assert.ok(walk && doc.animations.some(a=>a.name==='Idle'));
    const names=walk.channels.map(c=>doc.nodes[c.target.node].name);
    for(const side of ['L','R'])for(const pair of ['Front','Hind']){
      assert.ok(names.includes(pair+'_Upper_'+side),file);
    }
    assert.ok(names.includes('Tail1') && doc.nodes.some(n=>n.name==='Neck2'));
    assert.ok(doc.images.length>=5 && doc.materials.some(m=>m.name==='Fur' && m.normalTexture));
  }
});

test('both dog and handler remain outside the full Bund carriageway through walking and turning',()=>{
  for(const side of [-1,1]){
    const strip=dogWalkStrip(network,road,0,side);assert.ok(strip);
    let previous;
    for(let t=0;t<120;t+=.25){
      const path=dogWalkPose(strip,t);
      for(const p of [path.person,path.dog]){
        const hit=road.project(p.x,p.z,(strip.start+strip.end)/2);
        const [left,right]=road.roadEdges(hit.d),bank=road.parallelSection(hit.d);
        const outside=side===1?hit.lane-Math.max(right,bank?.right??right):Math.min(left,bank?.left??left)-hit.lane;
        assert.ok(outside>=.19 && outside<=road.walkWidth(hit.d,side)+.28);
      }
      assert.ok(Math.hypot(path.person.x-path.dog.x,path.person.z-path.dog.z)<1.6);
      if(previous){
        assert.ok(Math.hypot(path.person.x-previous.person.x,path.person.z-previous.person.z)<.52);
        assert.ok(Math.abs(Math.atan2(Math.sin(path.heading-previous.heading),Math.cos(path.heading-previous.heading)))<.75);
      }
      previous=path;
    }
  }
  assert.equal(dogWalkStrip(network,{...road,id:'shanghai-circuit'},0,1),null);
});
