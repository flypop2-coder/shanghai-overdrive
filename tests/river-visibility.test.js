import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Scene, PerspectiveCamera, Texture } from 'three';
import { podiumDetailRange } from '../src/shanghai-architecture.js';
import { riverVisibility } from '../src/river-visibility.js';
import { reflectionLayer, makeReflectionSurface, selectRiverSubjects } from '../src/reflection-surface.js';

test('water coverage uses a finished depth query from the same street scene', () => {
  let ready = false, wet = true, checks = 0, draws = 0;
  const gl = {
    QUERY_RESULT_AVAILABLE:1, QUERY_RESULT:2, createQuery:()=>({}), deleteQuery() {},
    beginQuery() {}, endQuery() {},
    getQueryParameter(_,key) {
      if (key === this.QUERY_RESULT_AVAILABLE) return ready;
      assert.ok(ready);
      checks++;
      return wet;
    },
  };
  const scene = new Scene(), other = new Scene(), camera = new PerspectiveCamera();
  const water = new Mesh(new BoxGeometry(),new MeshBasicMaterial());
  water.position.set(9,2,3);
  water.updateMatrixWorld();
  const renderer = {
    getContext:()=>gl, autoClear:true, getDrawingBufferSize:v=>v.set(800,600),
    render(probe) {
      assert.equal(this.autoClear,false);
      assert.equal(probe.children.length,1);
      const mesh = probe.children[0];
      assert.equal(mesh.geometry,water.geometry);
      assert.ok(mesh.matrix.equals(water.matrixWorld));
      assert.equal(mesh.material.colorWrite,false);
      assert.equal(mesh.material.depthWrite,false);
      draws++;
    },
  };
  const probe = riverVisibility(renderer);
  probe.begin(scene);
  probe.record(water);
  probe.record(water);
  probe.end(scene,camera);
  assert.ok(renderer.autoClear);
  probe.begin(scene);
  assert.equal(probe.visible,false);
  assert.equal(checks,0);
  ready = true;
  probe.begin(scene);
  assert.equal(probe.visible,true);
  probe.begin(other);
  assert.equal(probe.visible,false);
  wet = false;
  probe.record(water);
  probe.end(other,camera);
  probe.begin(other);
  assert.equal(probe.visible,false);
  assert.equal(draws,2);
  probe.dispose();
});

test('the river reflects mapped facades, bridges and boat hulls with their original colors and emission', () => {
  const scene = new Scene(), bridge = new Group(), boat = new Group();
  bridge.userData.cityLandmark='henan-road-bridge';
  boat.userData.vesselType='cargo';
  const glass = new MeshStandardMaterial({color:0x624d57,emissive:0xf1cf83,emissiveMap:new Texture()});
  const deck = new Mesh(new BoxGeometry(),glass), hull=deck.clone(), tyre=deck.clone(), wake=deck.clone();
  wake.userData.excludeFromRiverReflection=true;
  bridge.add(deck); boat.add(hull,wake); scene.add(bridge,boat,tyre);
  selectRiverSubjects(scene);
  assert.ok([deck,hull].every(o=>o.layers.isEnabled(0) && o.layers.isEnabled(reflectionLayer)));
  assert.ok([tyre,wake].every(o=>!o.layers.isEnabled(reflectionLayer)));
  const mat = makeReflectionSurface();
  mat.onBeforeRender(null,scene,null,deck.geometry,deck,null);
  assert.ok(mat.uniforms.tint.value.equals(glass.color));
  assert.ok(mat.uniforms.glow.value.equals(glass.emissive));
  assert.equal(mat.uniforms.glowPhoto.value,glass.emissiveMap);
  mat.dispose();
});

test('entering one end of the Bund loads the nearest doorway independently of the other end', () => {
  const asset = new Group(), near = new Mesh(new BoxGeometry(3,3,3)), far = near.clone();
  asset.position.set(100,0,-100);
  far.position.z = 650;
  asset.add(near,far);
  const update = podiumDetailRange(asset,700);
  update({x:100,z:-700});
  assert.ok(near.visible);
  assert.equal(far.visible,false);
  update({x:100,z:540});
  assert.ok(near.visible && far.visible);
});
