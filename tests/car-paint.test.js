import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial, Scene, ShaderLib, Texture, Vector3} from 'three';
import {allowPaintOverride, bodyFinish, streetFinish} from '../src/car-finish.js';

function shaderFor(material) {
  const shader = {uniforms:{},fragmentShader:ShaderLib.physical.fragmentShader};
  material.onBeforeCompile(shader);
  return shader;
}

test('the car finishes preserve the original colours, normals and livery maps', () => {
  for (const id of ['f488','sf90','812','laferrari','p1','senna','revuelto','jesko',
    'p918','gt3','veyron','chiron','zonda','visiongt','su7']) {
    const file = new URL('../dist/assets/models/'+id+'.json',import.meta.url);
    const meta = JSON.parse(readFileSync(file));
    let coated = 0;
    for (const name of meta.paintMaterials) {
      if (meta.preserveOriginalMaterials && !allowPaintOverride(id,name)) continue;
      const original = new MeshStandardMaterial({
        name, color:0x97220a, map:new Texture(), normalMap:new Texture(), roughness:0,
      });
      const paint = bodyFinish(original,id);
      assert.equal(paint.userData.carPaint,true,id);
      assert.ok(paint.color.equals(original.color));
      assert.equal(paint.map,original.map);
      assert.equal(paint.normalMap,original.normalMap);
      assert.equal(original.roughness,0);
      assert.equal(paint.clearcoat,1);
      assert.ok(paint.clearcoatRoughness > .05 && paint.clearcoatRoughness < paint.roughness);
      assert.ok(paint.specularIntensity < 1);
      coated++;
    }
    assert.equal(coated,id==='gt3' ? 1 : meta.paintMaterials.length,id);
    assert.ok(coated>0);
  }
});

test('only the painted panels on preserved models get the body finish', () => {
  assert.ok(allowPaintOverride('gt3','TwiXeR_992_carPaint.003'));
  assert.ok(!allowPaintOverride('gt3','TwiXeR_992_carPaint.008'));
  assert.ok(!allowPaintOverride('gt3','TwiXeR_992_glass.004'));
  assert.ok(!allowPaintOverride('chiron','Windows'));
  assert.ok(!allowPaintOverride('other','Body'));
  for (const [id,bright,dark] of [['chiron','Body','Darker_Parts'],
    ['veyron','GrandSport_Blue','GrandSport_Atlantic']]) {
    const finish = name => bodyFinish(new MeshStandardMaterial({name}),id);
    assert.ok(finish(bright).metalness>finish(dark).metalness);
  }
});

test('the indoor highlight rolloff stays separate from changing street probes and glazing', () => {
  const source = bodyFinish(new MeshStandardMaterial(),'senna');
  const copy = source.clone();
  copy.onBeforeCompile = source.onBeforeCompile;
  copy.userData.displayBay = true;
  const interior = shaderFor(copy);
  assert.equal(interior.uniforms.displayBay.value,true);
  const probes = {texture:new Texture()}, active = {value:false};
  const road = streetFinish(source,probes,new Vector3(),active);
  const shader = shaderFor(road);
  assert.equal(shader.uniforms.displayBay.value,false);
  assert.equal(shader.uniforms.streetViews.value,probes.texture);
  assert.equal(shader.uniforms.useStreetViews,active);
  const scene = new Scene();
  for (const night of [false,true,false]) {
    scene.userData.night = active.value = night;
    road.onBeforeRender(null,scene);
    assert.equal(shader.uniforms.drivingSun.value,!night);
    assert.equal(interior.uniforms.drivingSun.value,false);
  }
  const glass = streetFinish(new MeshStandardMaterial(),probes,new Vector3());
  assert.equal(shaderFor(glass).uniforms.displayBay,undefined);
  assert.notEqual(road.customProgramCacheKey(),glass.customProgramCacheKey());
  const bike = bodyFinish(new MeshStandardMaterial(),'zx820rr');
  assert.equal(shaderFor(bike).uniforms.displayBay,undefined);
  assert.notEqual(source.customProgramCacheKey(),bike.customProgramCacheKey());
});
