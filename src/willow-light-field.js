// Both the camera and its mirrored view see the same lights. Use a weak
// registration so a streamed-out garden cannot be retained by this module.
export const gardenFields=new WeakMap();
export const x0=608,z0=-1400,spanX=192,spanZ=128;
export const gardenSampling=`
  uniform sampler2D willowField;
  vec4 gardenLight(vec2 xz){
    vec2 uv=(xz-vec2(${x0}.,${z0}.))/vec2(${spanX}.,${spanZ}.);
    float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
    return texture2D(willowField,uv)*smoothstep(.001,.018,edge);
  }
  vec3 parkFlux(vec4 garden,float above){
    float low=1.-smoothstep(.70,2.18,above);
    float up=(.17+.83*smoothstep(.0,2.77,above))*(1.-smoothstep(4.8,9.8,above));
    vec3 amber=vec3(1.,.618,.307)*garden.r*low;
    vec3 foliage=vec3(1.,.921,.653)*garden.g*up;
    return amber*.94+foliage*1.64;
  }
`;
