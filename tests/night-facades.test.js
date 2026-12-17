import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { MeshLambertMaterial, ShaderLib, Texture } from 'three';
import { FacadeBatch, facadeProfile, nightFacadeMaterial, roomSchedules } from '../src/night-facades.js';
import { buildingUseIndex } from '../src/shanghai-building-use.js';

const data=JSON.parse(gunzipSync(readFileSync(new URL('../dist/assets/city-world/building-uses.json.gz',import.meta.url))));
const buildings=buildingUseIndex(data);

test('Hongkou housing and the surveyed Lujiazui office use their mapped occupancy',()=>{
  for (const id of [1193992765,1073536037,1296418618,865092386])
    assert.equal(buildings.get(id).use,'home');
  assert.deepEqual(buildings.get('w1073536037'),{use:'home',levels:5});
  assert.equal(buildings.get('r12980923').use,'office');
  assert.equal(buildings.get('w12980923').use,null);
  assert.equal(buildings.get('w0').use,null);
});

test('building identity survives streaming and multiple facades retain a shared floor plan',()=>{
  const ring=[[1,2],[31,2],[31,14],[1,14]],info=buildings.get(1073536037);
  const profile=facadeProfile(info,1073536037,ring,16,0,0);
  assert.deepEqual(profile,facadeProfile(info,1073536037,ring.slice(2).concat(ring.slice(0,2)),16,0,0));
  assert.equal(profile.storey,3.2);
  assert.notEqual(profile.seed,facadeProfile(info,1193992765,ring,16,0,0).seed);
  const batch=new FacadeBatch();
  batch.wall([0,0,0],[9,0,0],[9,16,0],[0,16,0],[1,1,1],
    [[0,0],[.375,0],[.375,.625],[0,.625]],profile,0,3,0,5);
  const material=new MeshLambertMaterial(),mesh=batch.mesh(material),rooms=mesh.geometry.getAttribute('facadeRoom');
  assert.equal(rooms.count,mesh.geometry.getAttribute('position').count);
  for(let i=0;i<rooms.count;i++) {
    assert.equal(rooms.getX(i),8*mesh.geometry.getAttribute('uv').getX(i));
    assert.equal(rooms.getY(i),8*mesh.geometry.getAttribute('uv').getY(i));
    assert.equal(rooms.getZ(i),profile.seed);
    assert.equal(rooms.getW(i),profile.use);
  }
  mesh.geometry.dispose();
  material.dispose();
});

test('office neighbours share tenant lighting across more bays than independent homes',()=>{
  const schedules=roomSchedules();
  assert.deepEqual(roomSchedules(),schedules);
  function adjacent(kind) {
    let same=0,off=0;
    for(let floor=0;floor<64;floor++)for(let bay=0;bay<255;bay++) {
      const i=((kind*64+floor)*256+bay)*4;
      if(schedules[i]===schedules[i+4] && schedules[i+2]===schedules[i+6])same++;
      if(schedules[i]<164)off++;
    }
    return {same:same/(64*255),dark:off/(64*255)};
  }
  const home=adjacent(1),office=adjacent(2);
  assert.ok(office.same>home.same+.25);
  assert.ok(home.dark>.5&&home.dark<.9&&office.dark>.5&&office.dark<.9);
});

test('switching back to cached night glass keeps its tenant schedule and separate program',()=>{
  const map = new Texture(), facade = nightFacadeMaterial(map, 5, map, true);
  const variant = () => {
    const shader = {...ShaderLib.standard, uniforms:{}};
    facade.onBeforeCompile(shader);
    return {shader, key:facade.customProgramCacheKey()};
  };
  const evening = variant();
  facade.userData.setNight(false);
  const day = variant();
  assert.notEqual(day.key, evening.key);
  assert.ok(day.shader.fragmentShader.includes('float paneCoverage'));
  assert.ok(!evening.shader.fragmentShader.includes('float paneCoverage'));
  assert.equal(day.shader.uniforms.facadeSchedules.value, evening.shader.uniforms.facadeSchedules.value);
  facade.userData.setNight(true);
  assert.equal(variant().key, evening.key);
  facade.dispose(); map.dispose();
});
