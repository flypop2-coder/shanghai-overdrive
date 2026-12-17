import { DoubleSide, Mesh, Scene, ShaderMaterial, Vector2 } from 'three';
import { stillWaterY } from './huangpu-tide.js';

// A visible water tile can extend underneath several streets. Test its actual
// wet triangles against the completed camera depth buffer. Reading only a
// finished query keeps the GPU and CPU independent while a bridge hides water.
export function riverVisibility(renderer) {
  const gl = renderer.getContext();
  if (!gl.createQuery) return null;
  const mask = new ShaderMaterial({
    side:DoubleSide, colorWrite:false, depthWrite:false, toneMapped:false,
    uniforms:{tideLevel:{value:stillWaterY}, spacing:{value:1}},
    vertexShader:`
      attribute vec3 riverProfile;
      uniform float tideLevel;
      void main() {
        vec4 world = modelMatrix * vec4(position,1.);
        world.y += riverProfile.x * (tideLevel + .23);
        gl_Position = projectionMatrix * viewMatrix * world;
        gl_Position.z -= .000001 * gl_Position.w;
      }`,
    fragmentShader:`
      uniform float spacing;
      void main() {
        // A sliver between two guardrail posts doesn't need a full city capture.
        if (any(greaterThan(mod(gl_FragCoord.xy, spacing), vec2(1.)))) discard;
        gl_FragColor = vec4(1.);
      }`,
  });
  const view = new Scene(), size = new Vector2(), proxies = [], water = new Set();
  const query = gl.createQuery();
  if (!query) { mask.dispose(); return null; }
  const target = gl.ANY_SAMPLES_PASSED;
  let pending = false, visible = false, sampling = false, next = 0, owner, queryOwner;
  return {
    begin(scene) {
      if (owner !== scene) { owner = scene; visible = false; next = 0; }
      if (pending && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
        const wet = gl.getQueryParameter(query, gl.QUERY_RESULT);
        if (owner === queryOwner) visible = wet;
        pending = false;
      }
      sampling = !pending && performance.now() >= next;
      water.clear();
    },
    record(object) { if (sampling) water.add(object); },
    get visible() { return visible; },
    end(scene, camera) {
      if (!sampling) return;
      sampling = false;
      next = performance.now() + 150;
      if (!water.size) { visible = false; return; }
      let count = 0;
      for (const object of water) {
        let proxy = proxies[count++];
        if (!proxy) {
          proxy = new Mesh(object.geometry, mask);
          proxy.matrixAutoUpdate = false;
          proxy.frustumCulled = false;
          proxies.push(proxy);
        }
        proxy.geometry = object.geometry;
        proxy.matrix.copy(object.matrixWorld);
        proxy.matrixWorldNeedsUpdate = true;
        view.add(proxy);
      }
      renderer.getDrawingBufferSize(size);
      mask.uniforms.spacing.value = Math.max(1, Math.floor(Math.min(size.x,size.y) / 64));
      mask.uniforms.tideLevel.value = scene.userData.huangpuTide?.level ?? stillWaterY;
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      gl.beginQuery(target, query);
      try {
        renderer.render(view,camera);
      } finally {
        gl.endQuery(target);
        pending = true;
        queryOwner = scene;
        renderer.autoClear = clear;
        view.clear();
        for (let i=0;i<count;i++) proxies[i].geometry = null;
        water.clear();
      }
    },
    dispose() { gl.deleteQuery(query); mask.dispose(); },
  };
}
