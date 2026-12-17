import assert from 'node:assert/strict';
import test from 'node:test';
import { createHuangpuTide, huangpuTideAt, stillWaterY, tidePeriod } from '../src/huangpu-tide.js';
import { createTidalBanks, prepareWaterSurface, waterLevelAt } from '../src/tidal-water-surface.js';
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial } from 'three';

const epoch=Date.UTC(2025,0,1)/1000;
test('a tidal day raises the water on the flood, drains more slowly, and reverses the downstream current',()=>{
  const low=huangpuTideAt(epoch), flood=huangpuTideAt(epoch+2.5*3600);
  const high=huangpuTideAt(epoch+5*3600), ebb=huangpuTideAt(epoch+8.7*3600);
  assert.ok(low.level<flood.level && flood.level<high.level && ebb.level<high.level);
  assert.ok(flood.current<0 && ebb.current>0);
  assert.ok(Math.abs(low.current)<1e-12 && Math.abs(high.current)<1e-12);
  const ranges=[];
  for(let i=0;i<57;i++){
    const t=epoch+i*tidePeriod;
    ranges.push(huangpuTideAt(t+5*3600).level-huangpuTideAt(t).level);
  }
  assert.ok(Math.abs(ranges.reduce((s,r)=>s+r,0)/ranges.length-1.83)<.02);
  assert.ok(Math.max(...ranges)-Math.min(...ranges)>.55);
});

test('switching tide preview changes only the rate of the tide, preserving wave and vessel time',()=>{
  const state=createHuangpuTide(epoch);
  state.advance(42);
  assert.equal(state.level,huangpuTideAt(epoch+42).level);
  state.fast=true;
  state.advance(0);
  assert.equal(state.level,huangpuTideAt(epoch+42).level);
  state.advance(100);
  assert.equal(state.level,huangpuTideAt(epoch+18042).level);
  assert.equal(state.waveTime,142);
  state.fast=false;
  state.advance(3);
  assert.equal(state.level,huangpuTideAt(epoch+18045).level);
  assert.equal(state.waveTime,145);
});

test('water rendering and flight agree over the Huangpu, with fixed paddock lakes and a graded creek mouth',()=>{
  const main=[[-870,-1360],[-695,-1360],[-695,-1330]],lake=[[-26200,-12520],[-26210,-12520],[-26200,-12510]];
  const g=new BufferGeometry(),mat=new MeshBasicMaterial();
  g.setAttribute('position',new Float32BufferAttribute([...main,...lake].flatMap(([x,z])=>[x,stillWaterY,z]),3));
  const surface=prepareWaterSurface(new Mesh(g,mat));
  const attr=g.getAttribute('riverProfile');
  for(let i=0;i<6;i++){
    const [x,z]=[...main,...lake][i], predicted=stillWaterY+attr.getX(i)*(-2.4-stillWaterY);
    assert.equal(attr.getX(i),i<3?1:0);
    assert.equal(waterLevelAt(x,z,-2.4),predicted);
  }
  const creek=waterLevelAt(-1030,-2165.1,-2.4);
  assert.ok(creek> -2.2 && creek<-.3);
  const banks=createTidalBanks();
  assert.ok(banks.mesh.children.length>1 && banks.mesh.children.every(s=>s.frustumCulled));
  banks.update(-2.4,true);
  assert.equal(banks.mesh.children[0].material.uniforms.level.value,-2.4);
  assert.equal(banks.mesh.children[0].material.uniforms.night.value,1);
  banks.dispose();surface.geometry.dispose();mat.dispose();
});

test('surface transport reverses through slack without resetting moving crests', () => {
  const high=epoch+5*3600;
  const t=createHuangpuTide(high-90);
  t.advance(60);
  const approaching=t.travel;
  t.advance(30);
  const slack=t.travel;
  assert.ok(slack<approaching && approaching<0);
  t.advance(30);
  assert.ok(t.travel>slack);
  const after=t.travel;
  t.fast=true;
  t.advance(0);
  assert.equal(t.travel,after);
  t.advance(2);
  assert.ok(t.travel>after && t.travel-after<2.5);
  for(const hour of [2.5,8.6]){
    const state=createHuangpuTide(epoch+hour*3600);
    const speed=state.current;
    state.advance(.1);
    assert.ok(Math.abs(state.travel-.1*speed)<1e-5);
  }
});
