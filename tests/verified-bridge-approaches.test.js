import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
import {Batch} from '../src/city-geometry.js';
import {approachWalkWay,addApproachWalk} from '../src/bridge-approach-footways.js';
import {elevatedDeck,elevatedLanePaint} from '../src/elevated-road-paint.js';
import {addVerifiedBridgeSides} from '../src/verified-bridge-sections.js';
import {deckHeight} from '../src/elevated-road-grades.js';
import {elevatedWayNormal,elevatedWaySection,elevatedWayStation} from '../src/elevated-road-sections.js';
import {atStreetGrade} from '../src/street-elevation.js';
import survey from '../tools/surveys/district-bridge-approaches.json' with {type:'json'};
import decks from '../tools/surveys/district-bridge-decks.json' with {type:'json'};

function endpoints(way){
  const axis=decks.ways[way][1];
  let x=axis[0]/5,z=axis[1]/5,s=0;
  const start={x,z,s};
  for(let i=2;i<axis.length;i+=2){
    x+=axis[i]/5;z+=axis[i+1]/5;s+=Math.hypot(axis[i],axis[i+1])/5;
  }
  return [start,{x,z,s}];
}

test('each verified road meets its approach at the same grade and the approach lands before the next junction',()=>{
  for(const [key,site] of Object.entries(survey.bridges)){
    const way=Number(key);
    assert.ok(!decks.navigationExcluded.includes(way),site.place);
    for(const [approach,,limit] of site.approaches){
      const a=endpoints(way),b=endpoints(approach);
      const pair=a.flatMap(p=>b.map(q=>[Math.hypot(p.x-q.x,p.z-q.z),p,q])).sort((u,v)=>u[0]-v[0])[0];
      assert.ok(pair[0]<.21,site.place);
      assert.ok(Math.abs(deckHeight(way,pair[1].s)-deckHeight(approach,pair[2].s))<.012,site.place);
      const cut=pair[2].s===0?limit:b[1].s-limit;
      assert.ok(Math.abs(deckHeight(approach,cut)-.08)<.006,site.place);
      assert.ok(decks.groundApproaches.includes(approach),site.place);
    }
  }
  assert.ok(decks.counts.previouslyOpenMotorCrossingsPreserved>=612);
});

test('the surveyed Xizang sidewalk and all four curb faces follow the approaching northbound deck',()=>{
  const way=1064340569,{tile}=survey.walks[way],[x,z]=tile.split('_').map(Number);
  const json=gunzipSync(readFileSync(new URL('../dist/assets/city-world/district-footways.json.gz',import.meta.url)));
  const [polygons,edges]=JSON.parse(json).tiles[tile];
  const selected=polygons.filter(poly=>approachWalkWay(tile,poly[0])===way);
  assert.equal(selected.length,1);
  assert.equal(edges.filter(e=>approachWalkWay(tile,e)===way).length,1);
  const raw=selected[0][0],points=[];
  assert.equal(approachWalkWay('0_0',raw),null);
  assert.equal(approachWalkWay(tile,raw.map((v,i)=>i%3===0?v+1:v)),null);
  for(let i=0;i<raw.length;i+=3)points.push([x*1024+raw[i]/20,raw[i+2]/1000,z*1024+raw[i+1]/20]);
  const paving=new Batch(),faces=new Batch();
  addApproachWalk(paving,faces,points,way,[1,1,1]);
  const ys=[];
  for(let i=0;i<paving.p.length;i+=3){
    const [px,y,pz]=paving.p.slice(i,i+3);
    const s=elevatedWayStation(way,px,pz);
    assert.ok(Math.abs(y-atStreetGrade(px,pz,deckHeight(way,s))-.131)<.004);
    ys.push(y);
  }
  assert.ok(Math.max(...ys)-Math.min(...ys)>.5);
  assert.ok(paving.p.length>18 && faces.p.length>paving.p.length);
});

test('registered kerbs, traffic lanes and sidewalk tops meet across each surveyed deck and its approaches',()=>{
  function axis(way){
    const a=decks.ways[way]?.[1]??survey.flatApproachAxes[way];
    const line=[[a[0]/5,a[1]/5]];
    for(let i=2;i<a.length;i+=2)line.push([line.at(-1)[0]+a[i]/5,line.at(-1)[1]+a[i+1]/5]);
    return line;
  }
  const color={curb:[1,1,1],sidewalk:[1,1,1],deck:[1,1,1],steel:[1,1,1]};
  for(const [key,observation] of Object.entries(survey.crossSections)){
    const way=Number(key),original=axis(way),frame=elevatedDeck(way,original);
    const backward=elevatedDeck(way,original.toReversed()).reverse();
    const [l,r]=observation.deckRows?.[0].slice(1)??observation.bed,n=elevatedWayNormal(way,0);
    const offset=(e,p)=>(p[0]-e.p[0])*n[0]+(p[1]-e.p[1])*n[1];
    assert.ok(Math.abs(offset(frame[0],frame[0].left)/Math.hypot(...n)**2-r)<.001);
    assert.equal(frame.length,backward.length);
    for(let i=0;i<frame.length;i++)for(const [side,other] of [['left','right'],['right','left']]) {
      const p=frame[i][side],q=backward[i][other];
      assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<1e-7);
    }
    const cross=elevatedWaySection(way,frame.at(-1).s/2);
    if(!observation.deckRows)assert.equal(cross.right-cross.left,r-l);
    assert.deepEqual([cross.forward,cross.opposing],observation.lanes);
    const paint=new Batch(),sidewalk=new Batch(),solid=new Batch(),bike=new Batch();
    elevatedLanePaint(paint,way,frame,.08);
    addVerifiedBridgeSides(solid,bike,sidewalk,...frame.slice(0,2),color,true);
    assert.ok(paint.p.length);
    assert.equal(Boolean(sidewalk.p.length),Boolean(observation.walk));
    assert.equal(Boolean(solid.p.length),Boolean(observation.walk));
    for(let i=0;i<sidewalk.p.length;i+=3) {
      // At a junction the physical cross-section follows the *shared* miter,
      // which can differ slightly from a perpendicular to either approach.
      const y=sidewalk.p[i+1];
      assert.ok(frame.slice(0,2).some(edge=>Math.abs(y-edge.y-.14)<.001));
    }
    for(const [approach,end,direction] of observation.approaches){
      const other=elevatedDeck(approach,axis(approach));
      const mouth=end?other.at(-1):other[0];
      const edge=[frame[0],frame.at(-1)].find(v=>Math.hypot(v.p[0]-mouth.p[0],v.p[1]-mouth.p[1])<.23);
      assert.ok(edge);
      for(const side of ['left','right']) {
        const opposite=side==='left'?'right':'left';
        const p=edge[side],q=mouth[direction===1?side:opposite];
        assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<.065);
      }
    }
  }
});
