import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Batch } from '../src/city-geometry.js';
import { Course } from '../src/course.js';
import { deckHeight } from '../src/elevated-road-grades.js';
import { elevatedWaySection, elevatedWayStation } from '../src/elevated-road-sections.js';
import { elevatedDeck, elevatedLanePaint } from '../src/elevated-road-paint.js';
import { uncoveredRoadLines } from '../src/parallel-road.js';
import grades from '../tools/surveys/elevated-road-grades.json' with {type:'json'};
import sections from '../tools/surveys/elevated-road-sections.json' with {type:'json'};
import districtDecks from '../tools/surveys/district-bridge-decks.json' with {type:'json'};

const route=id=>JSON.parse(readFileSync(new URL('../dist/assets/routes/'+id+'/track.json',import.meta.url)));
const level=(w,x,z)=>deckHeight(w,elevatedWayStation(w,x,z));
function axis(way) {
  let x=0,z=0;
  const deltas=sections.ways[way][1], points=[];
  for (let i=0; i<deltas.length; i+=2) points.push([x+=deltas[i]/5,z+=deltas[i+1]/5]);
  return points;
}

test('mainline and ramp meet at the same altitude at shared OSM nodes across layer changes',()=>{
  for(const [a,b,x,z] of [
    [10358632,10358635,-3072.07,-150.85], // Yan'an viaduct, layers 4/1
    [8756689,10358638,-2856.81,107.76], // layers 2/4
    [9832672,178489251,-1056.60,-897.07], // riverfront ramp, layers 2/0
    [10497481,1188327544,13664.11,-4733.18], // east Shanghai, layers 1/0
  ]) assert.ok(Math.abs(level(a,x,z)-level(b,x,z))<.027,a+'/'+b);
  // Same x/z at an interchange, but no shared OSM node.
  assert.ok(level(10358632,-2975.37,-38.50)-level(513082635,-2975.37,-38.50)>8);
  assert.deepEqual(Object.keys(grades),Object.keys(sections.ways));
});

test('tile cuts, reversed lines, lane paint and the deck share a single vertical profile',()=>{
  const way=10358632, pts=axis(way), middle=Math.floor(pts.length/2);
  const first=elevatedDeck(way,pts.slice(0,middle+1)), second=elevatedDeck(way,pts.slice(middle).reverse());
  assert.equal(first.at(-1).y,second.at(-1).y);
  const deck=elevatedDeck(way,pts);
  assert.ok(Math.max(...deck.map(e=>e.y))-Math.min(...deck.map(e=>e.y))>3);
  const batch=new Batch();
  elevatedLanePaint(batch,way,deck,5.5);
  assert.ok(batch.p.length>0);
  // At least the edge lines reach the end sections on both sides of each knot.
  for(const e of [deck[0],deck.at(-1)]) assert.ok(batch.p.some((v,i)=>i%3===1 && Math.abs(v-e.y-.024)<.006));
});

test('native to generated pavement cuts end within millimetres of the actual hand-off',()=>{
  const runs=uncoveredRoadLines([[0,0],[38,0]],x=>x>=9.37&&x<=26.05);
  assert.ok(Math.abs(runs[0].at(-1)[0]-9.37)<.005);
  assert.ok(Math.abs(runs[1][0][0]-26.05)<.005);
});

test('longitudinal profiles across the four expressway courses have no isolated stair step',()=>{
  for(const id of ['yanan-central','outer-ring','dishu-disney','pudong-airport']){
    const data=route(id),course=new Course(data);
    for(let i=1;i<data.heights.length;i++){
      const [a,y]=data.heights[i-1],[b,h]=data.heights[i];
      assert.ok(Math.abs(h-y)/(b-a)<.071,id+' '+a);
    }
    for(const [a,b,way,u,v] of data.elevatedWayRuns){
      const native=deckHeight(way,(u+v)/2),own=course.point((a+b)/2).y;
      assert.ok(Math.abs(native-own)<.19,id+'/'+way+' '+(native-own));
    }
  }
});

test('both render orders weld road edges on every tile cut through a registered flyover or ramp',()=>{
  const base=new URL('../dist/assets/city-world/tiles/',import.meta.url);
  const read=name=>JSON.parse(readFileSync(new URL(name+'.json',base)));
  const ends=new Map();
  const index=read('index'),tiles=new Set(index.tiles.map(pair=>pair.join('_')));
  for(const [x,z] of index.tiles) {
    const tile=x+'_'+z;
    for(const [, ,line,layer,style,way] of read(tile).r) {
      if(style || layer<0 || !elevatedWaySection(way)) continue;
      const frame=elevatedDeck(way,line);
      if(!frame.length) continue;
      for(const [e,next] of [[frame[0],frame[1]],[frame.at(-1),frame.at(-2)]]) {
        if (!next || e.p.every(v=>v%index.size!==0)) continue;
        const key=[way,...e.p].join('/');
        if(!ends.has(key)) ends.set(key,[]);
        ends.get(key).push({tile,e,next,way});
      }
    }
  }
  let seams=0;
  const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  for(const [key,group] of ends) {
    if(group.length===1) {
      // A source end may lie exactly on a cut. An interior point whose
      // continuation falls in a loaded cell must have a matching neighbour.
      const {e,next,tile,way}=group[0],axis=(sections.ways[way] ?? districtDecks.ways[way])[1];
      let length=0;
      for(let i=2;i<axis.length;i+=2) length+=Math.hypot(axis[i],axis[i+1])/5;
      if(e.s<.35 || length-e.s<.35) continue;
      const dx=e.p[0]-next.p[0],dz=e.p[1]-next.p[1],d=Math.hypot(dx,dz)||1;
      const across=[e.p[0]+.5*dx/d,e.p[1]+.5*dz/d].map(v=>Math.floor(v/index.size)).join('_');
      assert.ok(across===tile || !tiles.has(across),key+' stops at a loaded tile boundary');
      continue;
    }
    assert.equal(group.length,2,key);
    assert.notEqual(group[0].tile,group[1].tile,key);
    const [a,b]=group.map(row=>row.e);
    const opposite=distance(a.left,b.right)<distance(a.left,b.left);
    assert.ok(distance(a.left,opposite?b.right:b.left)<.001,key+' left rail');
    assert.ok(distance(a.right,opposite?b.left:b.right)<.001,key+' right rail');
    assert.ok(Math.abs(a.y-b.y)<.001,key+' deck level');
    seams++;
  }
  assert.ok(seams>=2450);
});

test('shared OSM deck endpoints across the expanded city agree to within one centimetre',()=>{
  const nodes=new Map();
  for (const [way,[,deltas]] of Object.entries(sections.ways)) {
    let x=deltas[0], z=deltas[1], station=0;
    for (let i=2; i<deltas.length; i+=2) {
      x+=deltas[i];
      z+=deltas[i+1];
      station+=Math.hypot(deltas[i],deltas[i+1])/5;
    }
    for (const [side,px,pz,s] of [[0,deltas[0],deltas[1],0],[1,x,z,station]]) {
      const key=sections.separateEnds?.[way+'/'+side] ?? px+','+pz;
      if (!nodes.has(key)) nodes.set(key,[]);
      nodes.get(key).push(deckHeight(way,s));
    }
  }
  let joins=0;
  for (const [node,heights] of nodes) {
    if (heights.length<2) continue;
    assert.ok(Math.max(...heights)-Math.min(...heights)<.01,'deck joint '+node);
    joins++;
  }
  assert.ok(joins>=5100);
});

test('successive elevated ways share a cross-section plane even when their widths change',()=>{
  for(const [way,next] of [[1535253718,1535253720],[10358632,10358635],[1208736022,1226398501]]) {
    const a=elevatedDeck(way,axis(way)), b=elevatedDeck(next,axis(next));
    const pair=[a[0],a.at(-1)].flatMap(v=>[b[0],b.at(-1)].map(w=>[v,w]))
      .find(([v,w])=>Math.hypot(v.p[0]-w.p[0],v.p[1]-w.p[1])<.01);
    assert.ok(pair,way+' and '+next);
    const [v,w]=pair;
    assert.ok(Math.abs(v.nx*w.nz-v.nz*w.nx)<.0001,way+' seam direction');
    assert.ok(Math.abs(v.y-w.y)<.027,way+' ramp grade');
  }
});

test('tyre heights on every registered course interval match the adjoining flyover profile',async()=>{
  const {loadNetwork} = await import('../tools/audit_local_street_network.mjs');
  const assets = new URL('../dist/assets/',import.meta.url);
  const {fileURLToPath} = await import('node:url');
  const {main} = loadNetwork(fileURLToPath(assets));
  let intervals=0;
  for(const road of main.roads.values()) {
    for(const [from,to,way,lo,hi] of road.data.elevatedWayRuns ?? []) {
      const count=Math.max(1,Math.ceil((to-from)/5));
      for(let n=0;n<=count;n++) {
        const t=n/count, y=road.point(from+(to-from)*t).y;
        assert.ok(Math.abs(y-deckHeight(way,lo+(hi-lo)*t))<.08,road.id+' '+way+' '+n);
      }
      intervals++;
    }
  }
  assert.ok(intervals>700);
  const bund=main.roads.get('bund-lujiazui'), portal=bund.data.underpasses[0];
  assert.ok(portal.levels.at(-1)[0]>portal.end);
  for(let s=portal.covered[1]-3;s<portal.levels.at(-1)[0];s++) {
    assert.ok(Math.abs(bund.at(s).grade)<.07,'Nanpu portal '+s);
  }
});
