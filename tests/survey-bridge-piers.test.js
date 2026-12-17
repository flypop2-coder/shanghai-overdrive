import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {elevatedDeck} from '../src/elevated-road-paint.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {surveyPierFrame,surveyPierFrames} from '../src/survey-bridge-piers.js';

const {streets}=JSON.parse(readFileSync(new URL('../dist/assets/shanghai/districts.json',import.meta.url)));
const entry=id=>streets.lines.find(row=>row[4]===id);
const along=(p,a,b)=>{
  const dx=b[0]-a[0], dz=b[1]-a[1], len=Math.hypot(dx,dz);
  return {distance:((p.x-a[0])*dx+(p.z-a[1])*dz)/len, side:(-(p.x-a[0])*dz+(p.z-a[1])*dx)/len};
};

test('the Pudong South Road footbridge pier sits on the verge with its entire base under the original footbridge',()=>{
  const id=967835507, [,line,bridgeWidth,bridge]=entry(id);
  const [[a,b],roadWidth]=entry(10639447).slice(1,3);
  const lengths=[0,Math.hypot(line[1][0]-line[0][0],line[1][1]-line[0][1])];
  const height=()=>streets.heights[id]??6.48;
  assert.equal(bridge,1);
  assert.equal(streets.roadNames[10639447][0],'浦东南路');
  const before=surveyPierFrame(line,lengths,height,25);
  const crossed=along(before,a,b);
  assert.ok(crossed.distance>0 && crossed.distance<Math.hypot(b[0]-a[0],b[1]-a[1]));
  assert.ok(Math.abs(crossed.side)<roadWidth/2);
  const [untouched,moved]=[...surveyPierFrames(id,line,lengths,height)];
  assert.deepEqual(untouched,surveyPierFrame(line,lengths,height,0));
  assert.equal(moved.y,before.y);
  assert.ok(moved.x<before.x);
  for(const dx of [-.36,.36])for(const dz of [-.44,.44]){
    const corner={x:moved.x+dx,z:moved.z+dz};
    assert.ok(along(corner,a,b).side>Math.max(roadWidth,6.6)/2);
    const upper=along(corner,...line);
    assert.ok(upper.distance>0 && upper.distance<lengths[1] && Math.abs(upper.side)<bridgeWidth/2);
  }
});

test('the surveyed Yan’an overpass leaves the visible traffic lane at Huaihai East station 522 clear',()=>{
  const {main}=loadNetwork(fileURLToPath(new URL('../dist/assets',import.meta.url)));
  const ground=main.road('huaihai-east'), at=ground.at(522), id=178702243;
  const deck=elevatedDeck(id,entry(id)[1]);
  const line=deck.map(v=>v.p), height=i=>deck[i].y, lengths=[0];
  for(let i=1;i<line.length;i++)lengths.push(lengths.at(-1)+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));
  const old=surveyPierFrame(line,lengths,height,125);
  assert.ok(Math.hypot(old.x-at.x,old.z-at.z)<2.2 && old.y>at.y+3);
  const current=[...surveyPierFrames(id,line,lengths,height)];
  for(const station of [100,125,150]){
    const obstruction=surveyPierFrame(line,lengths,height,station);
    assert.ok(Math.abs(ground.project(obstruction.x,obstruction.z,522).lane)<1);
    assert.ok(current.every(pier=>Math.hypot(pier.x-obstruction.x,pier.z-obstruction.z)>2));
  }
});
