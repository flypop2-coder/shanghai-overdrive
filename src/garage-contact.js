import * as T from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

// Render the underside of this particular vehicle in its own coordinates.
// The two channels distinguish tyre contact from the higher, softer chassis shadow.
const depthVertex = `
  #include <common>
  #include <skinning_pars_vertex>
  varying float clearance;
  void main() {
    #include <skinbase_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 p = modelMatrix * vec4(transformed, 1.0);
    clearance = max(p.y, 0.0);
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;
const depthFragment = `
  varying float clearance;
  void main() {
    gl_FragColor = vec4(exp(-clearance*7.0), exp(-clearance*1.9), 0., 1.);
  }`;
const blurVertex = `
  varying vec2 coord;
  void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const blurFragment = `
  uniform sampler2D source;
  uniform vec2 direction;
  uniform bool finish;
  varying vec2 coord;
  vec2 tap(vec2 p, float n) {
    float sharp=texture2D(source,p+direction*.035*n).r;
    float soft=texture2D(source,p+direction*.145*n).g;
    return vec2(sharp,soft);
  }
  void main() {
    // The underside camera sees +Z as up. The floor plane's V axis points to -Z.
    vec2 p=finish?vec2(coord.x,1.-coord.y):coord;
    vec2 shade=tap(p,0.)*.28 + (tap(p,1.)+tap(p,-1.))*.22
               + (tap(p,2.)+tap(p,-2.))*.105 + (tap(p,3.)+tap(p,-3.))*.035;
    gl_FragColor = finish?vec4(0.,0.,0.,dot(shade,vec2(.47,.42))):vec4(shade,0.,1.);
  }`;

export function bakeContact(renderer, car) {
  const { x, z } = car.userData.car.dimensions;
  const width = x + 1.1,
    length = z + 1.1;
  const res = 320;
  const makeTarget = (depth) =>
    new T.WebGLRenderTarget(Math.ceil((res * width) / length), res, {
      depthBuffer: depth,
      stencilBuffer: false,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
    });
  const first = makeTarget(true),
    mid = makeTarget(false),
    result = makeTarget(false);
  const scene = new T.Scene(),
    flat = new T.Scene();
  const depth = new T.ShaderMaterial({
    vertexShader: depthVertex,
    fragmentShader: depthFragment,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const blur = new T.ShaderMaterial({
    vertexShader: blurVertex,
    fragmentShader: blurFragment,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      source: { value: first.texture },
      direction: { value: new T.Vector2(1 / width, 0) },
      finish: { value: false },
    },
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), blur),
    screenCam = new T.Camera();
  flat.add(quad);
  const below = new T.OrthographicCamera(
    -width / 2,
    width / 2,
    length / 2,
    -length / 2,
    0.04,
    10,
  );
  below.position.y = -1;
  below.up.set(0, 0, 1);
  below.lookAt(0, 0, 0);
  scene.overrideMaterial = depth;
  // The clone only shares the source meshes. The displayed vehicle and cameras
  // can stay in place even when a restored GPU context needs a new shadow.
  const armor = car.userData.car.armor;
  const body = armor ? cloneSkeleton(car.children[0]) : car.children[0].clone(true);
  scene.add(body);
  const oldTarget = renderer.getRenderTarget(),
    oldColor = renderer.getClearColor(new T.Color());
  const oldAlpha = renderer.getClearAlpha(),
    oldAuto = renderer.autoClear;
  try {
    renderer.autoClear = true;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(first);
    renderer.render(scene, below);
    renderer.setRenderTarget(mid);
    renderer.render(flat, screenCam);
    blur.uniforms.source.value = mid.texture;
    blur.uniforms.direction.value.set(0, 1 / length);
    blur.uniforms.finish.value = true;
    renderer.setRenderTarget(result);
    renderer.render(flat, screenCam);
  } catch (error) {
    result.dispose();
    throw error;
  } finally {
    renderer.setRenderTarget(oldTarget);
    renderer.setClearColor(oldColor, oldAlpha);
    renderer.autoClear = oldAuto;
    first.dispose();
    mid.dispose();
    depth.dispose();
    blur.dispose();
    quad.geometry.dispose();
    if (armor) {
      const skeletons = new Set();
      body.traverse(part => { if (part.isSkinnedMesh) skeletons.add(part.skeleton); });
      for (const skeleton of skeletons) skeleton.dispose();
    }
  }
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, length),
    new T.MeshBasicMaterial({
      map: result.texture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.024;
  mesh.renderOrder = 1;
  mesh.name = 'Chassis contact shadow';
  return {
    mesh,
    dispose() {
      mesh.removeFromParent();
      result.dispose();
      mesh.material.dispose();
      mesh.geometry.dispose();
    },
  };
}
