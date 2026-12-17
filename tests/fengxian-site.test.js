import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';
import {replacementGroups} from '../src/city-landmarks.js';
import {insideRing} from '../src/acoustic-reflections.js';
import {waterTest} from '../src/flight.js';

const asset = path => JSON.parse(readFileSync(new URL('../dist/assets/'+path,import.meta.url)));
const campus = asset('shanghai/fengxian-campus.json');
const landmark = asset('city-world/landmarks/catalog.json').entries.find(e=>e.id==='stiei-fengxian');

test('the campus arrival uses the mapped gate carriageway with legal routes to and from the Bund',()=>{
  const {main,graph}=loadNetwork(fileURLToPath(new URL('../dist/assets',import.meta.url)));
  main.local=graph;
  main.addLandmarkPlaces([landmark]);
  const gate=main.places.find(p=>p.id===landmark.id), bund=main.places.find(p=>p.id==='bund-lujiazui/start');
  assert.ok(gate);
  const road=main.road(gate.road),point=road.point(gate.s);
  assert.equal(road.name(gate.s),'瓦洪公路');
  assert.ok(road.data.osmWays.includes(landmark.arrival.way));
  const [x,z]=landmark.arrival.point;
  assert.ok(Math.hypot(point.x-x,point.z-z)<1);
  const lib=graph.nearest(18485.98,33414.93,{radius:3,y:0});
  const library={road:lib.road.id,s:lib.s};
  assert.ok(lib.road.data.osmWays.includes(538422201));
  const visit=main.path(gate,library), back=main.path(library,gate);
  assert.ok(visit.length>150 && visit.length<350);
  assert.ok(back.length>visit.length && back.length<1500);
  const streets=visit.legs.map(l=>main.road(l.road).title);
  assert.ok(streets.includes('弘合路')&&streets.includes('弘行路'));
  // Renmin now provides a shorter southbound trip. Keep an independent
  // destination on Yincheng for the original Waibaidu hand-off regression.
  const yincheng={road:'yincheng-south',s:108};
  for (const [from,to] of [[gate,bund],[bund,gate],[bund,yincheng]]) {
    const plan=main.path(from,to);
    assert.ok(Number.isFinite(plan?.length) && plan.length>(to===yincheng?3800:30000));
    const first=plan.legs[0];
    if(to===yincheng){
      // The zero-length Bund leg at the bridge joint is not emitted.
      // Confirm the exact starting position, travel direction and route.
      assert.equal(first.road,'waibaidu');
      assert.equal(first.from,main.road(first.road).length);
      assert.deepEqual(main.road(first.road).point(first.from),main.road(from.road).point(from.s));
      assert.ok(first.to<first.from);
      assert.deepEqual(plan.legs.filter(l=>!l.road.startsWith('local-')).slice(0,4).map(l=>l.road),
        ['waibaidu','xinjian-dongyuhang','xinjian-pudong','yincheng-south']);
    }else{
      assert.equal(first.road,from.road);
      if(from===bund){
        assert.equal(first.from,from.s);
        assert.ok(first.to>first.from);
        assert.deepEqual(plan.legs.filter(l=>!l.road.startsWith('local-')).slice(0,3).map(l=>l.road),
          ['bund-lujiazui','renmin-henan-in','renmin-pudong']);
      }
    }
    assert.equal(plan.legs.at(-1).road,to.road);
  }
});

test('each detailed campus shell replaces its city footprint while the campus is mounted',()=>{
  const owners=replacementGroups([landmark]);
  const ids=campus.buildings.map(b=>b.id).filter(Number.isInteger).sort((a,b)=>a-b);
  assert.deepEqual(ids,landmark.replaceIds);
  const objects=ids.map(id=>{const mesh={};owners.bind(owners.forId(id),mesh);return mesh;});
  owners.toggle(landmark.id,1);
  assert.ok(objects.every(o=>o.visible===false));
  owners.toggle(landmark.id,-1);
  assert.ok(objects.every(o=>o.visible===true));
});

test('the flight water survey follows the canal south of campus and mapped trees leave pitches and roofs clear',()=>{
  const water=asset('city-world/flight-water.json');
  const wet=(x,z)=>waterTest(water.tiles[Math.floor(x/water.size)+'_'+Math.floor(z/water.size)]??[])(x,z);
  assert.ok(wet(18402,33571));
  assert.equal(wet(...landmark.center),false);
  const crowns=Object.values(asset('shanghai/fengxian-canopy.json').cells).flat();
  assert.ok(crowns.length>50);
  const clear=[...campus.buildings,...campus.surfaces.filter(s=>['track','football','courts'].includes(s.kind))];
  for(const [x,z,h,w] of crowns){
    assert.ok(h>=3 && w>0 && !wet(x,z));
    assert.equal(clear.some(record=>insideRing(record.ring,x,z)),false,`crown on a roof or playing field at ${x},${z}`);
  }
});
