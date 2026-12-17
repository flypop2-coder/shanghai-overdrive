import * as T from 'three';
import { streetSunDirection } from './race-atmosphere.js';

// Four horizontal sections of the actual car in one small RGBA texture.
// The continuous body spans the space between the left and right extremes
// of each section. Only build this for the driver's car, before it moves.
export function bodySections(model, size) {
  const width = 96, rows = 192, count = rows * 4;
  const left = new Float32Array(count).fill(width), right = new Float32Array(count).fill(-1);
  const data = new Uint8Array(width * count);
  const toCar = new T.Matrix4(), vertex = new T.Vector3();
  model.updateWorldMatrix(true, true);
  const inverse = model.matrixWorld.clone().invert();
  const sx = (width - 8) / size.x, sz = (rows - 8) / size.z;
  model.traverseVisible(part => {
    if (!part.isMesh || part.isSkinnedMesh || part.userData.excludeFromShadow) return;
    const positions = part.geometry.getAttribute('position');
    if (!positions) return;
    toCar.multiplyMatrices(inverse, part.matrixWorld);
    for (let i = 0; i < positions.count; ++i) {
      vertex.fromBufferAttribute(positions,i).applyMatrix4(toCar);
      const layer = Math.min(3,Math.max(0, Math.floor(vertex.y * 4 / size.y)));
      const row = Math.floor(vertex.z * sz + rows / 2);
      if (row < 2 || row >= rows - 2) continue;
      const x = vertex.x * sx + width / 2;
      const j = 4 * row + layer;
      left[j] = Math.min(left[j], x);
      right[j] = Math.max(right[j], x);
    }
  });
  // Bridge small gaps between sampled sections. A one-texel edge and hardware
  // filtering keep the outline stable even when the projected car is tiny.
  for (let j = 8; j < count - 8; j++) {
    const lo = Math.min(left[j-8],left[j-4],left[j],left[j+4],left[j+8]);
    const hi = Math.max(right[j-8],right[j-4],right[j],right[j+4],right[j+8]);
    for (let x = Math.max(0,Math.floor(lo)-1); x < Math.min(width,hi+1); x++) {
      const cover = T.MathUtils.clamp(Math.min(x-lo+1.5,hi-x+.5),0,1);
      data[4 * (width * (j>>2) + x) + j%4] = Math.round(255*cover);
    }
  }
  // The tyre contact remains crisp. Only the elevated body gets a narrow
  // penumbra, prefiltered here instead of extra texture taps every frame.
  const temp = new Uint8Array(data.length);
  const blur = (source,dest,stride) => {
    for (let j=2*stride; j<source.length-2*stride; j++) {
      dest[j]=(source[j-2*stride]+4*source[j-stride]+6*source[j]+
        4*source[j+stride]+source[j+2*stride]+8)>>4;
    }
  };
  blur(data,temp,4);
  blur(temp,data,4*width);
  const map = new T.DataTexture(data,width,rows,T.RGBAFormat);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return {map, scale:new T.Vector2(sx/width,sz/rows)};
}

// The sun map contains static city geometry. Project the moving silhouette
// separately, so a turn or a stop never leaves a shadow behind in that map.
export function drivingShadow(car) {
  const {dimensions,axles} = car.userData.car;
  const {map,scale} = bodySections(car,dimensions);
  const {rearZ,wheelbase,rearHalfTrack,frontHalfTrack} = axles;
  const wheels = new T.Vector4(Math.abs(frontHalfTrack),rearZ-wheelbase,Math.abs(rearHalfTrack),rearZ);
  const dark = {value:false};
  const material = new T.ShadowMaterial({transparent:true, depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,toneMapped:false});
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,{
      silhouette:{value:map}, bodyScale:{value:scale}, sunDir:{value:streetSunDirection},
      carHeight:{value:dimensions.y}, wheelHubs:{value:wheels}, afterDark:dark,
    });
    shader.vertexShader = `
      uniform vec3 sunDir;
      uniform float carHeight;
      varying vec2 footprint, shift;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      footprint = position.xz;
      vec3 ray = sunDir * mat3(modelMatrix);
      shift = ray.xz * (carHeight / max(.32,ray.y));
    `);
    shader.fragmentShader = `
      uniform sampler2D silhouette;
      uniform vec2 bodyScale;
      uniform vec4 wheelHubs;
      uniform bool afterDark;
      varying vec2 footprint, shift;
    `+shader.fragmentShader.replace('opacity * ( 1.0 - getShadowMask() )','opacity').replace('#include <tonemapping_fragment>',`
      vec2 p = footprint * bodyScale;
      vec2 edge = max(abs(p)-vec2(.255,.31),vec2(0.)) * vec2(3.7,4.85);
      float underbody = .72 * (1.-smoothstep(.18,1.,length(edge)));
      vec2 hubs = vec2(abs(footprint.x),footprint.y);
      vec2 front = (hubs-wheelHubs.xy) * vec2(4.,2.6);
      vec2 rear = (hubs-wheelHubs.zw) * vec2(3.75,2.5);
      float tires = .88 * (1.-smoothstep(.08,1.,min(dot(front,front),dot(rear,rear))));
      float solar = 0.;
      if (!afterDark) {
        vec2 uv = p + .5, d = shift * bodyScale;
        float s0 = texture2D(silhouette,uv+.125*d).r;
        float s1 = texture2D(silhouette,uv+.375*d).g;
        float s2 = texture2D(silhouette,uv+.625*d).b;
        float s3 = texture2D(silhouette,uv+.875*d).a;
        solar = .50 * max(max(s0,s1),max(s2,s3)) * getShadowMask();
      }
      gl_FragColor.a = 1.-(1.-max(underbody,tires))*(1.-solar);
      #include <tonemapping_fragment>
    `);
  };
  material.addEventListener('dispose',()=>map.dispose());
  const extra = 2.55*dimensions.y;
  const geo = new T.PlaneGeometry(dimensions.x+extra,dimensions.z+extra);
  geo.rotateX(-Math.PI/2);
  const shadow = new T.Mesh(geo,material);
  shadow.name='车底遮蔽与车身日影';
  shadow.position.y=.016;
  shadow.receiveShadow = true;
  shadow.onBeforeRender = (_,scene) => { dark.value = !!scene.userData.night; };
  return shadow;
}
