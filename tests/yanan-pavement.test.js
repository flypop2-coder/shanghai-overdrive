import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DoubleSide,Group,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {Batch} from '../src/city-geometry.js';
import {MountedRoadAsphalt} from '../src/asphalt-coverage.js';
import {backgroundRoad} from '../src/city-world-scene.js';
import {connectedPlan} from '../src/connected-junctions.js';
import {drawRoad,nativeRoadRemainders} from '../src/route-scene.js';
import {deckHeight} from '../src/elevated-road-grades.js';
import {elevatedWayStation} from '../src/elevated-road-sections.js';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';

const assets=new URL('../dist/assets/',import.meta.url);
const json=path=>JSON.parse(readFileSync(new URL(path,assets)));
const {main}=loadNetwork(fileURLToPath(assets));
const road=main.road('yanan-central');
const asphalt=new MeshBasicMaterial({side:DoubleSide}), paint=new MeshBasicMaterial({side:DoubleSide});
const mats={road:asphalt,streetRoad:asphalt,districtPaint:paint,solid:new MeshBasicMaterial()};
const plan=connectedPlan(main,road);
const draw=(from,to)=>drawRoad(road,from,to,mats,plan,false,false);
function hits(root,x,z,y,material){
  return new Raycaster(new Vector3(x,y+.09,z),new Vector3(0,-1,0),0,.18)
    .intersectObject(root,true).filter(h=>h.object.material===material);
}

test('Yan’an box girders shade the street without a second caster at asphalt height',()=>{
  for (const s of [500.21,1401.18,4300.31,7619.37]) {
    const root=draw(s-6,s+6);
    const bank=road.parallelSection(s);
    const samples=[road.at(s)];
    if(bank) samples.push(road.at(s,(bank.left+bank.right)/2));
    for (const {x,y,z} of samples) {
      const [hit]=hits(root,x,z,y,asphalt);
      assert.ok(hit,'surface '+s);
      assert.equal(hit.object.receiveShadow,true);
      assert.equal(hit.object.castShadow,false);
      const below=new Raycaster(new Vector3(x,y-1.25,z),new Vector3(0,1,0),0,1.2);
      const structure=below.intersectObject(root,true).find(h=>h.object.castShadow);
      assert.ok(structure && Math.abs(y-structure.point.y-.94)<.05,'beam '+s);
    }
  }
  draw(11045,11060).traverse(m=>assert.ok(!m.castShadow));
});

test('outbound street and return expressway at Hongxu have one asphalt and lane stripe in either streaming order',()=>{
  for(const reverse of [false,true]){
    const first=draw(11040,11280),last=draw(12960,13200),scene=new Group(),index=new MountedRoadAsphalt(main);
    const x=-10465.58555,z=3708.42422;
    for(const actor of [first,last])for(const m of [asphalt,paint])assert.equal(hits(actor,x,z,.28,m).length,1);
    for(const actor of reverse?[last,first]:[first,last])scene.add(index.mount(actor));
    for(const m of [asphalt,paint])assert.equal(hits(scene,x,z,.28,m).length,1);
    scene.remove(first);
    for(const m of [asphalt,paint])assert.equal(hits(scene,x,z,.28,m).length,1);
    scene.add(index.mount(first));
    for(const m of [asphalt,paint])assert.equal(hits(scene,x,z,.28,m).length,1);
    index.clear();
  }
});

test('the opposite viaduct follows its own vertical profile in city and race, including tyre contact',()=>{
  const remainders=nativeRoadRemainders(road);
  for(const r of main.roads.values()){
    r.worldWays=new Set(r.data.osmWays ?? r.data.sourceWayIds);
    r.worldOpposingWays=new Set(r.data.opposingWayIds);
  }
  for(const [s,way] of [[1401,178702239],[7619,10359260],[19975,45104871]]){
    const bank=road.parallelSection(s),p=road.at(s,(bank.left+bank.right)*.5);
    const expected=deckHeight(way,elevatedWayStation(way,p.x,p.z));
    assert.equal(bank.way,way);
    assert.ok(Math.abs(p.y-expected)<.04);
    assert.ok(Math.abs(road.project(p.x,p.z,s).y-expected)<.04);
    assert.ok(Math.abs(road.at(s).y-expected)>1.5);
    assert.equal(hits(draw(s-4,s+4),p.x,p.z,expected,asphalt).length,1);
    const ix=Math.floor(p.x/1024),iz=Math.floor(p.z/1024);
    const row=json('city-world/tiles/'+ix+'_'+iz+'.json').r.find(r=>r[5]===way);
    const line=[[-.22,-.22],[.22,.22]].map(([x,z])=>[p.x+x*p.tx,p.z+z*p.tz]);
    const native=new Batch();
    backgroundRoad(new Batch(),native,row.with(2,line),[...main.nearby((ix+.5)*1024,(iz+.5)*1024,587)]);
    assert.equal(native.p.length,0);
    assert.equal(remainders(line,way,row[3]).length,0);
  }
});

test('all four Yan’an interchange areas retain their original road ways after removing the baked decks',()=>{
  const city=json('routes/yanan-central/city.json');
  const ways=new Set(city.roads.map(row=>row[5]));
  const sites=road.data.landmarks.filter(m=>m.kind==='interchange');
  assert.equal(sites.length,4);
  const mapped=new Set(sites.flatMap(site=>site.mappedBridgeWays));
  assert.equal(mapped.size,149);
  for(const id of mapped)assert.ok(ways.has(id),'missing way '+id);
  const glb=readFileSync(new URL('routes/yanan-central/site.glb',assets));
  const size=glb.readUInt32LE(12),doc=JSON.parse(glb.subarray(20,20+size)),bin=glb.subarray(size+28);
  for(const site of sites){
    const node=doc.nodes.find(n=>n.name===site.name);
    assert.ok(node);
    for(const prim of doc.meshes[node.mesh].primitives){
      const index=prim.attributes.COLOR_0;
      if(index==null)continue;
      const acc=doc.accessors[index],view=doc.bufferViews[acc.bufferView];
      if(acc.componentType!==5121 || acc.type!=='VEC4')continue;
      for(let i=0;i<acc.count;i++){
        const j=(view.byteOffset??0)+(acc.byteOffset??0)+i*(view.byteStride??4);
        assert.ok(bin[j]!==20 || bin[j+1]!==22 || bin[j+2]!==24,site.name+' still contains legacy asphalt');
      }
    }
  }
  const pier=road.data.landmarks.find(m=>m.kind==='bridgePier').gamePlacement;
  const east=doc.nodes.find(n=>n.name==='延安东路立交');
  const metal=doc.meshes[east.mesh].primitives.find(p=>doc.materials[p.material].name==='metal');
  const loc=doc.accessors[metal.attributes.POSITION],buf=doc.bufferViews[loc.bufferView];
  let top=-Infinity;
  for(let i=0;i<loc.count;i++){
    const off=(buf.byteOffset??0)+(loc.byteOffset??0)+i*(buf.byteStride??12);
    const x=bin.readFloatLE(off)+east.translation[0]+road.data.siteOrigin[0];
    const z=bin.readFloatLE(off+8)+east.translation[2]+road.data.siteOrigin[1];
    if(Math.hypot(x-pier.x,z-pier.z)<3.2)top=Math.max(top,bin.readFloatLE(off+4)+east.translation[1]);
  }
  const soffit=deckHeight(pier.supportWay,elevatedWayStation(pier.supportWay,pier.x,pier.z))-1.15;
  assert.ok(Math.abs(top-soffit)<.02,'decorated pier must stop at the underside of the deck');

});
