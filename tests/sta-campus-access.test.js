import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadNetwork} from '../tools/audit_local_street_network.mjs';

const assets=new URL('../dist/assets/',import.meta.url);
const json=file=>JSON.parse(readFileSync(new URL(file,assets)));

test('both drama academy sites have a legal route to the other school on the gate side of the road',()=>{
  const {main,graph}=loadNetwork(fileURLToPath(assets));
  main.local=graph;
  const frontage={id:'north-gate',name:'上戏北门',arrival:{way:39773349,point:[-5820.42,632.22]}};
  const entry=json('city-world/landmarks/catalog.json').entries.find(site=>site.id==='sta-lianhua');
  main.addLandmarkPlaces([entry,frontage]);
  const north=main.places.find(p=>p.id===frontage.id),south=main.places.find(p=>p.id===entry.id);
  const eastGate=json('shanghai/sta-lianhua-campus.json').gates[0];
  const street=main.road(south.road),lane=street.at(south.s);
  assert.equal(street.name(south.s),'莲花路');
  assert.ok(street.data.osmWays.includes(705377109));
  const dx=lane.x-eastGate.point[0],dz=lane.z-eastGate.point[1];
  assert.ok(dx*eastGate.facing[0]+dz*eastGate.facing[1]>18 && Math.hypot(dx,dz)<21);
  assert.ok(main.road(north.road).at(north.s).y<.15);
  for(const [from,to] of [[north,south],[south,north]]){
    const route=main.path(from,to);
    assert.ok(route.length>9500 && route.length<14000);
    assert.equal(route.legs[0].road,from.road);
    assert.equal(route.legs.at(-1).road,to.road);
  }
});
