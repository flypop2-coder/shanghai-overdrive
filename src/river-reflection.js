import {refreshPlazaView} from './plaza-reflections.js';
import { reflectionLayer, makeReflectionSurface, selectRiverSubjects } from './reflection-surface.js';
import { riverVisibility } from './river-visibility.js';
import { sampleBundShore } from './bund-shore.js';
import { huangpuChannel, huangpuTideWeight } from './huangpu-channel.js';
import { stillWaterY } from './huangpu-tide.js';
import { BufferGeometry, Matrix4, Quaternion, UnsignedByteType, Vector3 } from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const captures = new WeakMap();
// Extents of the two mapped pools around the Shanghai circuit paddock.
export const paddockLake = [-26347, -12586, -26064, -12445];

export function enableRiverReflection(renderer) {
  const mobile = window.matchMedia('(pointer: coarse)').matches;
  const plane = new Reflector(new BufferGeometry(), {
    textureWidth: mobile ? 384 : 640, textureHeight: mobile ? 256 : 384,
    multisample: 0, clipBias: .00005,
  });
  plane.camera.layers.set(reflectionLayer);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = stillWaterY;
  plane.updateMatrixWorld();
  if (!renderer.extensions.has('EXT_color_buffer_float'))
    plane.getRenderTarget().texture.type = UnsignedByteType;
  const inverse = plane.matrixWorld.clone().invert();
  const capture = {
    plane, inverse, project: new Matrix4(), eye: new Vector3(), rotation: new Quaternion(),
    interval: mobile ? 150 : 95, last: -Infinity, scene: null, night: null,
    surface:makeReflectionSurface(), visibility:riverVisibility(renderer), view:0, captured:-1, cost:0,
  };
  captures.set(renderer, capture);
  return () => {
    captures.delete(renderer);
    capture.visibility?.dispose();
    capture.surface.dispose();
    plane.geometry.dispose();
    plane.dispose();
  };
}

export function renderRiverView(renderer, scene, camera) {
  const capture = captures.get(renderer);
  if (capture)capture.view++;
  capture?.visibility?.begin(scene);
  renderer.render(scene,camera);
  capture?.visibility?.end(scene,camera);
  refreshPlazaView(renderer,scene);
}

export function bindRiverReflection(renderer, scene, camera, uniforms, object) {
  const capture = captures.get(renderer);
  const p = camera.position;
  uniforms.hasReflection.value = 0;
  const [left, top, right, bottom] = paddockLake;
  const nearPaddock = p.x >= left-65 && p.x <= right+65 && p.z >= top-65 && p.z <= bottom+65;
  const nearRiver = p.x >= -6800 && p.x <= 2800 && p.z >= -4400 && p.z <= 2900;
  if (!capture || capture.failed || renderer.getRenderTarget() || !camera.isPerspectiveCamera ||
      (!nearRiver && !nearPaddock)) return;
  if (capture.visibility) {
    capture.visibility.record(object);
    if (!capture.visibility.visible) return;
  }
  const now = performance.now();
  const night = uniforms.night.value;
  const moved = capture.eye.distanceToSquared(p) > 1600 || capture.rotation.angleTo(camera.quaternion) > .21;
  const interval = Math.max(capture.interval * (nearPaddock ? 2 : 1), Math.min(1000,capture.cost * 12));
  if (capture.captured !== capture.view && (capture.scene !== scene || capture.night !== night ||
      now - capture.last >= (moved ? interval * .65 : interval))) {
    capture.captured = capture.view;
    let weight=0;
    if(!nearPaddock && scene.userData.huangpuTide) {
      const shore=sampleBundShore(p);
      weight=huangpuChannel(p.x,p.z) || shore?.river==='huangpu' ? 1 :
        shore ? huangpuTideWeight(shore.x,shore.z) : huangpuTideWeight(p.x,p.z);
    }
    // A foreground garden pool can be the first visible water receiver.
    // Use its fixed level instead of applying the tidal offset to its banks.
    capture.plane.position.y=object?.userData?.poolLevel ??
      (stillWaterY+weight*((scene.userData.huangpuTide?.level??stillWaterY)-stillWaterY));
    if(p.y<capture.plane.position.y+.025) return;
    capture.plane.updateMatrixWorld();
    capture.inverse.copy(capture.plane.matrixWorld).invert();
    selectRiverSubjects(scene);
    const originalMaterial = scene.overrideMaterial;
    scene.overrideMaterial = capture.surface;
    const xrEnabled = renderer.xr.enabled;
    const autoShadow = renderer.shadowMap.autoUpdate;
    const shadowPending = renderer.shadowMap.needsUpdate;
    // This capture runs inside the main view's draw. All scene matrices
    // already describe this frame, including the cars and animated rigs.
    const updateWorld = scene.matrixWorldAutoUpdate;
    try {
      scene.matrixWorldAutoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      capture.plane.onBeforeRender(renderer, scene, camera);
    } catch (error) {
      capture.failed = true;
      renderer.setRenderTarget(null);
      renderer.xr.enabled = xrEnabled;
      renderer.shadowMap.autoUpdate = autoShadow;
      console.warn('当前设备改用天空和波面反射', error);
      return;
    } finally {
      scene.matrixWorldAutoUpdate = updateWorld;
      renderer.shadowMap.needsUpdate = shadowPending;
      scene.overrideMaterial = originalMaterial;
    }
    capture.project.multiplyMatrices(capture.plane.material.uniforms.textureMatrix.value, capture.inverse);
    capture.last = performance.now();
    capture.cost = Math.max(capture.last - now, capture.cost * .7);
    capture.scene = scene;
    capture.night = night;
    capture.eye.copy(p);
    capture.rotation.copy(camera.quaternion);
  }
  uniforms.reflectedScene.value = capture.plane.getRenderTarget().texture;
  uniforms.riverProjection.value.copy(capture.project);
  uniforms.hasReflection.value = 1;
}
