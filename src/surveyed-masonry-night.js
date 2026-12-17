import { DoubleSide, MeshLambertMaterial, MeshStandardMaterial } from 'three';
import { daylightGlazing } from './daylight-glazing.js';
import { buildingNightUse, tenantInteriors } from './shanghai-night-use.js';

// One stable tenant pattern per building, with continuous bay numbering
// around the footprint. All four corners of a window receive the same suite.
export function surveyWindowLayout(batch, building, parent, firstBay) {
  const id = building.parent ?? building.id;
  const seed = (Math.imul(Number(id.slice(1)), 2654435761) >>> 0) % 8191;
  const use = buildingNightUse(building, parent);
  const data = (batch.windowLayout ??= []);
  for (let i = 0; i < 6; ++i) data.push(seed, use, Math.round(firstBay));
}

const joinerySpan = `
      float joinerySpan(float x, float a, float b, float footprint) {
        return smoothstep(a-footprint,a+footprint,x) * (1.-smoothstep(b-footprint,b+footprint,x));
      }
`;

function openingMask(urban) {
  return `
      vec2 bays = vMapUv * vec2(6.,8.);
      vec2 insideBay = vec2(fract(bays.x),1.-fract(bays.y));
      vec2 span = max(vec2(.0035),.5*fwidth(bays));
      float horizontal = joinerySpan(insideBay.x,${urban ? '.14,.83' : '.25,.73'},span.x)
                       * (1.-joinerySpan(insideBay.x,.48,.506,span.x));
      float vertical = joinerySpan(insideBay.y,.24,${urban ? '.72' : '.73'},span.y);
      ${urban ? '' : 'vertical *= 1.-joinerySpan(insideBay.y,.42,.462,span.y);'}
      float resolved = 1.-smoothstep(.15,.5,max(span.x,span.y));
      float aperture = mix(${urban ? '.315' : '.201'},horizontal*vertical,resolved);
  `;
}

export function surveyedMasonryDay(map, style) {
  const material = new MeshStandardMaterial({map, vertexColors:true, side:DoubleSide, roughness:.91, metalness:0});
  material.onBeforeCompile = shader => {
    shader.fragmentShader=joinerySpan+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n'+openingMask(style==='urban'));
    daylightGlazing(shader,'aperture','.235');
  };
  material.customProgramCacheKey = () => 'surveyed-masonry-day-' + style;
  return material;
}

// The opening and sash dimensions follow the daytime survey atlas. Only the
// clear parts of the pane can emit; stone, brickwork and frames receive light.
export function surveyedMasonryNight(map, style) {
  const material = new MeshLambertMaterial({map, vertexColors:true, side:DoubleSide});
  const urban = style === 'urban';
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec3 windowLayout; varying vec3 frontageLayout;\n' +
      shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfrontageLayout = windowLayout;');
    shader.fragmentShader = `
      varying vec3 frontageLayout;
      ${tenantInteriors}
      ${joinerySpan}
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      ${openingMask(urban)}
      float stoneLuma = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      vec3 glass = vec3(.025,.028,.030) * (.66+min(stoneLuma*2.,.52));
      diffuseColor.rgb = mix(diffuseColor.rgb,glass,aperture);
    `).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float use = frontageLayout.y;
      float occupancy = use < .5 ? .19 : use < 1.5 ? .22 : use < 2.5 ? .34 : use < 3.5 ? .38 : .07;
      vec2 cells = bays + vec2(frontageLayout.z,0.);
      // The pane recess and a curtain return at one jamb give the opening
      // depth. The frame and mullions already clip this layer above.
      float jamb = smoothstep(.28,.42,insideBay.x)*(1.-.28*smoothstep(.58,.72,insideBay.x));
      float recess = mix(.67,mix(.43,.88,jamb),resolved);
      totalEmissiveRadiance += tenantLight(cells,frontageLayout.x,use,occupancy,vec3(1.)) * aperture * recess;
    `);
  };
  material.customProgramCacheKey = () => 'surveyed-masonry-evening-' + style;
  return material;
}
