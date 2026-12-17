import {ShaderChunk} from 'three';

// The district, the lamp atlas and imported surfaces can bind in either
// order. Expand Three's lighting loop once and leave a common insertion
// point in front of it for world-space shadow lookups.
export const beforeStreetLights='/* Shanghai street lighting */';
export function expandStreetLights(source){
  return source.replace('#include <lights_fragment_begin>',beforeStreetLights+'\n'+ShaderChunk.lights_fragment_begin);
}
