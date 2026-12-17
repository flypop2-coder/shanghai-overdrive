import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { skylineShowTime } from './lujiazui-light-show.js';

// Local metres on the installed media surfaces. The soft light around a large
// source is visible across humid river air. Nearby opaque geometry occludes it.
const sources = {
  'oriental-pearl': [[0,94,0,52,34], [0,272,0,48,38]],
  'shanghai-tower': [[0,600,0,61,46]],
};

export function skylineLightHaze(landmark) {
  const lights = sources[landmark];
  if (!lights) return null;
  const positions = [], offsets = [], corners = [], indices = [];
  for (const [x,y,z,width,height] of lights) {
    const start = positions.length / 3;
    for (const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      positions.push(x,y,z);
      offsets.push(u*width,v*height);
      corners.push(u,v);
    }
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions,3));
  geometry.setAttribute('offsetMetres', new Float32BufferAttribute(offsets,2));
  geometry.setAttribute('uv', new Float32BufferAttribute(corners,2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += Math.max(...lights.map(light => light[3]));
  const material = new ShaderMaterial({
    uniforms: { seconds:skylineShowTime },
    defines: landmark === 'oriental-pearl' ? { PEARL_LIGHT:1 } : {},
    transparent: true, blending: AdditiveBlending, depthTest: true, depthWrite: false,
    vertexShader: `
      attribute vec2 offsetMetres;
      varying vec2 sourceUV;
      varying float air;
      void main() {
        vec4 centre = modelViewMatrix*vec4(position,1.);
        float distanceM = length(centre.xyz);
        air = smoothstep(80.,600.,distanceM)*exp(-.00031*distanceM);
        sourceUV = uv;
        centre.xy += offsetMetres;
        gl_Position = projectionMatrix*centre;
      }`,
    fragmentShader: `
      uniform float seconds;
      varying vec2 sourceUV;
      varying float air;
      void main() {
        float r2 = dot(sourceUV,sourceUV);
        float profile = exp(-3.8*r2)*(1.-smoothstep(.64,1.,r2));
        #ifdef PEARL_LIGHT
          vec3 cool = vec3(.49,.10,.65), red = vec3(.94,.026,.065);
        #else
          vec3 cool = vec3(.10,.42,.94), red = vec3(.83,.10,.14);
        #endif
        vec3 light = mix(cool,vec3(.97,.53,.13),smoothstep(18.,25.,seconds));
        light = mix(light,red,smoothstep(42.,49.,seconds));
        light = mix(light,cool,smoothstep(64.,72.,seconds));
        gl_FragColor = vec4(light,.30*air*profile);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geometry,material);
  mesh.name = '江面空气中的屏光';
  return mesh;
}
