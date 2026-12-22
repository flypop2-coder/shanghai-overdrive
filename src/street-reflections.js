import * as T from 'three';
import { makeReflectionSurface } from './reflection-surface.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// A probe represents the static surroundings of one part of the route. Spread
// its six views over separate frames; never draw six extra worlds while driving.
export function streetReflections(renderer, scene, apply) {
  const mobile = window.matchMedia('(pointer: coarse)').matches;
  const size = mobile ? 64 : 128;
  const surface = makeReflectionSurface();
  const eye = new T.Vector3(), anchor = new T.Vector3(Infinity, Infinity, Infinity);
  let cube, camera, generator, filter, quad, mixTarget, current, next, previous;
  let face = -1, due = 0, started = 0, failed = false;
  const linearMix = () => {
    filter = new T.ShaderMaterial({
      uniforms: { first:{value:null}, second:{value:null}, amount:{value:0} },
      vertexShader:'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 coord;uniform sampler2D first,second;uniform float amount;
        void main(){gl_FragColor=mix(texture2D(first,coord),texture2D(second,coord),amount);}`,
      depthTest:false, depthWrite:false, toneMapped:false,
    });
    quad = new FullScreenQuad(filter);
  };
  function blend(now) {
    const t = Math.min(1, (now-started)/850);
    if (t < 1) {
      if (!quad) linearMix();
      if (!mixTarget) {
        mixTarget = next.clone();
        mixTarget.texture.name = '街区之间的日光反射';
      }
      filter.uniforms.first.value = previous;
      filter.uniforms.second.value = next.texture;
      filter.uniforms.amount.value = T.MathUtils.smoothstep(t,0,1);
      const output = renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(mixTarget);
        quad.render(renderer);
      } finally { renderer.setRenderTarget(output); }
      apply(mixTarget.texture);
      due = now + 95;
      return;
    }
    apply(next.texture);
    current?.dispose();
    current = next; next = null; previous = null;
  }
  function captureFace() {
    const target = renderer.getRenderTarget();
    const oldFace = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
    const originalMaterial = scene.overrideMaterial;
    const autoShadow = renderer.shadowMap.autoUpdate, shadowPending = renderer.shadowMap.needsUpdate;
    const actors = scene.getObjectByName('racer-0')?.parent, visible = actors?.visible;
    try {
      if (actors) actors.visible = false;
      // At 64–128 px the paint probe needs the actual surroundings and sky,
      // without relinking the full screen materials for each new city block.
      scene.overrideMaterial = surface;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(cube,face);
      renderer.render(scene,camera.children[face]);
    } finally {
      renderer.setRenderTarget(target,oldFace,level);
      if (actors) actors.visible = visible;
      scene.overrideMaterial = originalMaterial;
      renderer.shadowMap.autoUpdate = autoShadow;
      renderer.shadowMap.needsUpdate = shadowPending;
    }
  }
  function update(p) {
    const now = performance.now();
    if (failed || now < due || renderer.getRenderTarget()) return;
    if (scene.userData.night) { face = -1; return; }
    if (next) { blend(now); return; }
    const y = (p.y ?? 0) + 1.65;
    if (face >= 0 && Math.hypot(p.x-eye.x, y-eye.y, p.z-eye.z) > 250) face = -1;
    if (face < 0) {
      // Street corners, viaducts and their frontage roads can have entirely
      // different sky access even at the same plan position. Still schedule
      // at most one cube face in any frame and blend only completed probes.
      const airborne = Math.max(y,anchor.y)>70;
      const spacing = airborne ? (mobile ? 420 : 310) : (mobile ? 275 : 155);
      if (Math.hypot(p.x-anchor.x,p.z-anchor.z) < spacing && Math.abs(y-anchor.y) < (airborne ? 70 : 9)) return;
      if (scene.userData.walkReady && !scene.userData.walkReady(p.x,p.z)) return;
      if (!cube) {
        cube = new T.WebGLCubeRenderTarget(size,{type:T.HalfFloatType});
        camera = new T.CubeCamera(.4,6500,cube);
        camera.coordinateSystem = renderer.coordinateSystem;
        camera.updateCoordinateSystem();
        generator = new T.PMREMGenerator(renderer);
      }
      eye.set(p.x,y,p.z);
      camera.position.copy(eye);
      camera.updateMatrixWorld(true);
      face = 0;
    }
    try {
      if (face < 6) {
        captureFace();
        face++;
        due = now + (mobile ? 170 : 105);
        return;
      }
      next = generator.fromCubemap(cube.texture);
      next.texture.name = '上海街区日间反射';
      anchor.copy(eye);
      face = -1;
      previous = scene.environment;
      // Interpolate only like-for-like filtered cube layouts, in linear HDR.
      started = previous?.mapping===T.CubeUVReflectionMapping &&
        previous.image.width===next.width && previous.image.height===next.height ? now : now-850;
      blend(now);
    } catch (error) {
      console.warn('街区反射采样暂不可用，沿用当前日光环境',error);
      failed = true;
    }
  }
  function pause() {
    face = -1;
    if (next) {
      started = -Infinity;
      blend(performance.now());
    }
  }
  return {update, pause, prime(p) {
    // Warm the moving probe's override shaders during grid preparation.
    // The grid already owns a full-resolution capture, so discard this face.
    if(!cube && !scene.userData.night)update(p);
    anchor.copy(p);
    face=-1;
  }, close() {
    cube?.dispose(); current?.dispose(); next?.dispose(); mixTarget?.dispose();
    surface.dispose();
    generator?.dispose(); filter?.dispose(); quad?.dispose();
  }};
}
