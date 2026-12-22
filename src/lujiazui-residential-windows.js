import { tenantInteriors } from './shanghai-night-use.js';

// These authored apartment atlases repeat in both directions. Each reference
// is a lit cell in the original emissive texture, including its real mullions,
// sill and curtain. The per-household occupancy can then span the whole GLB.
// [bays, floors, sample column, sample row, brightest sRGB channel, open area]
const maps = Object.assign(Object.create(null), {
  'Tomson smoked residential glass': [8,8,7,4,212,.36],
  'Tomson champagne panels and punched windows': [8,8,7,5,188,.20],
  'Ocean One | silver residential bays': [8,6,6,4,125,.56],
  'Ocean One | glazed upper wings': [8,6,4,2,169,.76],
  'Shimao rose granite and recessed windows': [12,8,9,7,172,.39],
  'Shimao sea-green bay glazing': [12,8,9,6,172,.70],
  'Shimao rounded jade glass crown': [12,8,9,6,172,.70],
  'Shimao granite and glass at street level': [12,8,9,7,172,.39],
});
// One56 has separately painted, complete elevations. Its existing masks
// already place occupied rooms and signage on their individual storeys.
const fullAtlas = 'One56 · continuous riverfront insulated glazing';
export const homeWindow = name => !!maps[name] || name === fullAtlas;

export function residentialWindowShader(shader, name) {
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    // The box-projected daylight sky in these albedos should not fill dark
    // flats at night. Keep the cladding colour, then light its glass locally.
    float wallLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
    diffuseColor.rgb=mix(vec3(wallLuma),diffuseColor.rgb,.48)*.56;
  `);
  const grid = maps[name];
  if (!grid) {
    // One56 has a full non-repeating elevation. Preserve the native dark
    // apartments and window positions. The bank sign is a separate material.
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance*=vec3(.56,.51,.46);
    `);
    return;
  }
  const [bays, floors, col, row, peak, fraction] = grid;
  const linearPeak = ((peak/255 + .055) / 1.055) ** 2.4;
  // Different buildings and faces in a compound share the material. A
  // planar face address stays put when switching the race, time or camera.
  shader.vertexShader='varying float apartmentAddress;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    apartmentAddress=dot(position.xz,normal.xz);
  `);
  shader.fragmentShader='varying float apartmentAddress;\n'+tenantInteriors+shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',`
      const vec2 homeGrid=vec2(${bays}.,${floors}.);
      vec2 xy=vEmissiveMapUv*homeGrid;
      vec2 sampleUv=(vec2(${col}.,${row}.)+fract(xy))/homeGrid;
      vec3 opening=texture2DGradEXT(emissiveMap,sampleUv,dFdx(vEmissiveMapUv),dFdy(vEmissiveMapUv)).rgb;
      float aperture=clamp(max(max(opening.r,opening.g),opening.b)/${linearPeak.toFixed(5)},0.,1.);
      vec2 fw=fwidth(xy);
      aperture=mix(aperture,${fraction.toFixed(2)},smoothstep(.38,1.4,max(fw.x,fw.y)));
      float address=mod(floor(apartmentAddress*.43+.5)+901.,2048.);
      totalEmissiveRadiance=tenantLight(vec2(xy.x,-xy.y),address,1.,.25,vec3(1.,.95,.86))*aperture;
  `);
}
