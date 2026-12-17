import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Course } from '../src/course.js';
import { Batch } from '../src/city-geometry.js';
import { elevatedDeck, elevatedLanePaint } from '../src/elevated-road-paint.js';
import { elevatedWaySection } from '../src/elevated-road-sections.js';
import { laneBoundary } from '../src/motor-lanes.js';
import { dividerCuts, intersectionPaintGap } from '../src/parallel-road.js';

const read = file => JSON.parse(readFileSync(new URL(file,import.meta.url)));
const course = id => new Course({...read('../dist/assets/'+(id==='bund-lujiazui'?'track.json':'routes/'+id+'/track.json')),id});
const close = (a,b) => assert.ok(Math.abs(a-b)<.007, a+' should equal '+b);

test('the mesh of an expressway retains every physical lane and the same dash phase across reversed tiles',()=>{
  const way=10497243, section=elevatedWaySection(way);
  const [,axis]=read('../tools/surveys/elevated-road-sections.json').ways[way];
  const [x,z,dx,dz]=axis.map(v=>v/5);
  const len=Math.hypot(dx,dz), tx=dx/len, tz=dz/len;
  const point=s=>[x+tx*s,z+tz*s];
  function paint(pieces) {
    const batch=new Batch();
    for (const [a,b] of pieces) elevatedLanePaint(batch,way,elevatedDeck(way,[point(a),point(b)]),8);
    const marks=[];
    for (let i=0;i<batch.p.length;i+=18) {
      const s=[], u=[];
      for (let j=i;j<i+18;j+=3) {
        const px=batch.p[j]-x, pz=batch.p[j+2]-z;
        s.push(tx*px+tz*pz);
        u.push(-tz*px+tx*pz);
      }
      marks.push({from:Math.min(...s),to:Math.max(...s),center:(Math.min(...u)+Math.max(...u))/2});
    }
    return at=>marks.filter(m=>m.from<at && at<m.to).map(m=>m.center).sort((a,b)=>a-b);
  }
  const whole=paint([[0,54]]), clipped=paint([[23,0],[54,23]]);
  const edges=[section.left+section.leftMargin,section.right-section.rightMargin];
  assert.equal(section.forward,5);
  close(section.width,19.9);
  const full=Array.from({length:6},(_,i)=>laneBoundary(section,i));
  for(const [s,expected] of [[3,full],[9,edges],[17,full],[25,edges],[32,full],[43,edges],[48,full]]) {
    for(const rendered of [whole(s),clipped(s)]) {
      assert.equal(rendered.length,expected.length);
      rendered.forEach((v,i)=>close(v,expected[i]));
    }
  }
});

test('vehicles stay between marked lane edges on the elevated mainline, shoulder and incomplete auxiliary lane',()=>{
  const road=course('yanan-central');
  for(const [s,count,width] of [[4361,3,12.64],[752,3,9.728]]) {
    const cross=road.carriageway(s), profile=road.lanePattern(s,cross);
    assert.equal(road.section(s)[3],count);
    close(cross.right-cross.left,width);
    const available=profile.fraction<1 ? count-2 : count-1;
    const lo=laneBoundary(cross,available,profile),hi=laneBoundary(cross,available+1,profile);
    close(road.trafficLane(s,false), (lo+hi)/2);
    assert.ok(hi<=cross.right-cross.rightMargin+.001);
    const other=road.parallelSection(s);
    assert.ok(other.leftMargin>0 && other.rightMargin>0);
    close(road.trafficLane(s,true),(laneBoundary(other,0)+laneBoundary(other,1))/2);
  }
  const ring=course('outer-ring'), profile=ring.carriageway(59856), opposite=ring.parallelSection(59856);
  assert.equal(profile.forward,4);
  assert.equal(opposite.opposing,4);
  close(profile.right-profile.left,19.331);
  close(opposite.right-opposite.left,16.061);
});

test('traffic skips a turning pocket on the median side until it is wide enough for a car',()=>{
  const bund=course('bund-lujiazui');
  for (const s of [1086.1,1734.1,1777.1]) {
    const cross=bund.carriageway(s), p=bund.lanePattern(s,cross);
    assert.ok(p.leftTaper && p.fraction<.01);
    const leftDivider=laneBoundary(cross,1,p);
    const centers=Array.from({length:cross.forward},(_,i)=>bund.trafficLane(s,false,i));
    assert.equal(new Set(centers).size,cross.forward-1);
    assert.ok(centers.every(u=>u>leftDivider+1));
  }
});

test('highway connectors inherit a surveyed cross section in either direction and retain their measured pavement',()=>{
  const make=(endpoints,measured)=>new Course({id:'connector',points:[[0,0],[100,0]],
    stages:[[0,'匝道']],sections:[[0,'highway',4.5,2]],elevatedWayRuns:[[20,65,10497243,...endpoints]],carriageway:measured});
  const direct=make([10,55]);
  assert.equal(direct.carriageway(10),null);
  const f=direct.carriageway(28);
  assert.deepEqual([f.forward,f.opposing,f.width],[5,0,19.9]);
  const reverse=make([55,10]).carriageway(28);
  assert.deepEqual([reverse.forward,reverse.opposing,reverse.leftMargin,reverse.rightMargin],[0,5,f.rightMargin,f.leftMargin]);
  const measured=make([10,55],{ranges:[[40,60]],rows:[[40,-11,10,5,0,1.3,.95,0],[60,-11,10,5,0,1.3,.95,0]]});
  close(measured.halfWidth(30),9.95);
  assert.deepEqual(measured.roadEdges(50),[-11,10]);
  assert.equal(measured.carriageway(50).rightMargin,.95);
  assert.deepEqual(dividerCuts(direct.data,10,80),[20,65]);
});

test('surveyed crosswalk areas break longitudinal paint exactly where the intersection opens',()=>{
  const data={carriageway:{paintGaps:[[11.4,17.8],[23,25]]}};
  assert.deepEqual(dividerCuts(data,10,24),[11.4,17.8,23]);
  assert.equal(intersectionPaintGap(data,11.39),false);
  assert.equal(intersectionPaintGap(data,11.4),true);
  assert.equal(intersectionPaintGap(data,17.8),false);
});

test('the racing ribbon clips at the same painted metres as the background deck in both directions',async()=>{
  const {addLaneDashCuts,laneDashAt}=await import('../src/motor-lanes.js');
  for (const [start,end] of [[19,99],[99,19]]) {
    const road=new Course({id:'deck',points:[[0,0],[115,0]],sections:[[0,'street',5,2]],stages:[[0,'测试']],
      elevatedWayRuns:[[10,90,10497243,start,end]]});
    const cuts=new Set([0,115]);addLaneDashCuts(cuts,road,0,115);
    const intervals=[...cuts].sort((a,b)=>a-b);
    for(let s=10.11;s<89.99;s+=.23) {
      const along=start+(s-10)*(end-start)/80;
      const painted=(along%15)<6;
      const i=intervals.findIndex(v=>v>s);
      assert.equal(laneDashAt(road,(intervals[i-1]+intervals[i])/2),painted,s.toFixed(2));
    }
  }
});
