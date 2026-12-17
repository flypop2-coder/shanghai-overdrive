import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { Course } from '../src/course.js';
import {Batch,WHITE} from '../src/city-geometry.js';
import { clearRampOverlays, rampClearances, portalOpenings, portalTerrain } from '../src/portal-terrain.js';

function route(id) {
  const path=id==='bund-lujiazui' ? 'track.json' : 'routes/'+id+'/track.json';
  return new Course({...JSON.parse(readFileSync(new URL('../dist/assets/'+path,import.meta.url))),id});
}
const down=new Vector3(0,-1,0);
function hasSurface(mesh,p) {
  return new Raycaster(new Vector3(p.x,3,p.z),down).intersectObject(mesh).length>0;
}

test('race and city terrain retain the land above each tunnel and meet the edges of its open ramps',()=>{
  for (const [id,open,covered] of [
    ['outer-ring',[350,1980],[800]],
    ['yanan-central',[13360,14740,15050,15460,18040,18355],[13900,15250,18200]],
    ['bund-lujiazui',[2565,3460,9640,10015],[2900,9800]],
  ]) {
    const road=route(id),cuts=portalOpenings(road);
    const mat=new MeshBasicMaterial();
    const race=portalTerrain(road.bounds,road.bounds,cuts,mat);
    const city=new Map();
    const check=(p,expected)=>{
      const x=Math.floor(p.x/1024),z=Math.floor(p.z/1024), key=x+','+z;
      if (!city.has(key)) city.set(key,portalTerrain([x*1024,z*1024,(x+1)*1024,(z+1)*1024],road.bounds,cuts,mat));
      for(const mesh of [race,city.get(key)]) assert.equal(hasSurface(mesh,p),expected,id+' '+[p.x,p.z]);
    };
    for (const s of open) {
      check(road.at(s),false);
      if (id==='bund-lujiazui') continue; // Its surveyed outer retaining walls use separate footprints.
      for (const d of road.roadEdges(s)) {
        check(road.at(s,d-Math.sign(d)*.25),false);
        check(road.at(s,d+Math.sign(d)*.25),true);
      }
    }
    for (const s of covered) check(road.at(s),true);
    check(road.at(120),true);
    if(id==='outer-ring') check(road.at(9800),true);
    race.geometry.dispose();
    for (const tile of city.values()) tile.geometry.dispose();
    mat.dispose();
  }
});

test('separate street and bridge decks leave both Bund exit ramps clear at vehicle height',()=>{
  const road=route('bund-lujiazui'),cuts=rampClearances(road),mat=new MeshBasicMaterial();
  for(const [station,overlay] of [[3492,1.8735],[10055,.013]]){
    const axis=road.at(station),width=16;
    // A lower-detail world street crosses the same footprint as the ramp.
    // Its outer edges and a high, genuinely grade-separated deck remain visible.
    const panel=height=>{
      const batch=new Batch(),x=axis.x,z=axis.z;
      batch.quad([x-width,height,z-width],[x-width,height,z+width],[x+width,height,z+width],[x+width,height,z-width],WHITE);
      clearRampOverlays([batch],cuts);
      return batch.mesh(mat);
    };
    const street=panel(overlay),upper=panel(axis.y+8);
    const hits=(mesh,p)=>new Raycaster(new Vector3(p.x,axis.y+13,p.z),down).intersectObject(mesh).length;
    assert.equal(hits(street,axis),0);
    assert.ok(hits(street,road.at(station,road.roadEdges(station)[1]+2)));
    assert.ok(hits(upper,axis));
    street.geometry.dispose();upper.geometry.dispose();
  }
  mat.dispose();
});
