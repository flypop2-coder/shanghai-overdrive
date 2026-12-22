import { installDayGrassVariation, modelGrassProfile } from './grass-material.js';
import { ShaderChunk } from 'three';
import { daylightGlazing, authoredPane, namedGlazing } from './daylight-glazing.js';
import { bridgeFloodlight } from './suzhou-bridge-lighting.js';
import { skylineLightHaze } from './skyline-light-haze.js';
import { setShanghaiTowerGlazing } from './shanghai-tower-media.js';
import { installLandmarkShow, showSurface } from './lujiazui-light-show.js';
import { homeWindow, residentialWindowShader } from './lujiazui-residential-windows.js';

// The road-level HDR contains bright signs that occupy much less solid angle
// high above the waterfront. Keep their direction and the glints at grazing
// incidence, and limit the diffuse fill that would turn the entire pane grey.
export function facadeEnvironment(shader, night, glass, tint = 'vec3(.93,.98,1.02)', outer = false) {
  // Outdoor daylight already carries the site's sky, sun and reflected
  // streets. Preserve its radiance and colour across the coated BRDF.
  if (!night && glass) return;
  const nightGlass = glass && night;
  const peak = nightGlass ? '.52' : outer ? '2.85' : glass ? '1.70' : '1.04';
  const gain = nightGlass ? 'mix(.56,.94,pow(1.-abs(dot(viewDir,normal)),2.0))' : '.84';
  const fill = nightGlass ? '.39/(1.+fillLuma/.42)' : '.84/(1.+fillLuma/1.50)';
  const env = ShaderChunk.envmap_physical_pars_fragment
    .replace('return envMapColor.rgb * envMapIntensity;', `
      vec3 radiance = envMapColor.rgb * envMapIntensity;
      float luma = dot(radiance,vec3(.2126,.7152,.0722));
      return mix(luma*${tint},radiance,.58) * (${gain}/(1.+luma/${peak}));`)
    .replace('return PI * envMapColor.rgb * envMapIntensity;', `
      vec3 irradiance = envMapColor.rgb * envMapIntensity;
      float fillLuma = dot(irradiance,vec3(.2126,.7152,.0722));
      return PI * mix(fillLuma*${tint},irradiance,.43) * (${fill});`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',env);
}

// Source materials can be shared by two simultaneously loaded Shanghai
// districts. Daylight variants belong to this instance and share its textures.
export function landmarkLighting(group, night, pudong, yanan = false) {
  const bindings = [], variants = new Map(), nightMaterials = new Map();
  // The night panorama contains bright waterfront signs. On an inland tower
  // their reflection covers a much smaller solid angle than at street level.
  const glazed = m => yanan && m.isMeshStandardMaterial && m.metalness >= .15 && m.roughness < .50;
  function evening(m) {
    if (m.userData.suzhouFloodlight) {
      if (!nightMaterials.has(m)) nightMaterials.set(m,bridgeFloodlight(m));
      return nightMaterials.get(m);
    }
    if (!glazed(m)) return m;
    if (!nightMaterials.has(m)) {
      const variant = m.clone();
      variant.envMapIntensity *= .38;
      nightMaterials.set(m,variant);
    }
    return nightMaterials.get(m);
  }
  const changes = (m) => m.emissiveMap || m.userData.lujiazui || m.emissive?.getHex() || namedGlazing(m) || modelGrassProfile(m.name);
  let mediaLandmark, haze;
  group.traverse((object) => {
    if (!object.isMesh) return;
    const materials = [].concat(object.material);
    if (materials.some(m => changes(m) || glazed(m))) bindings.push([object, object.material]);
    for (const material of materials) {
      const data = material.userData.lujiazui;
      if (data?.role === 'upper-pearl-glass' || data?.role === 'crown-media') mediaLandmark = data.landmark;
    }
  });
  function day(m) {
    if (!changes(m)) return m;
    if (!variants.has(m)) {
      const variant = m.clone();
      delete variant.userData.lujiazuiPrepared;
      const grass = modelGrassProfile(m.name);
      if (grass) installDayGrassVariation(variant, false, grass);
      if (variant.emissive) {
        const data = m.userData.lujiazui;
        const media = data?.landmark === 'shanghai-tower' || data?.landmark === 'oriental-pearl';
        variant.emissiveIntensity *= media || m.userData.suzhouFloodlight || /^延安(?:室内|泛光)/.test(m.name) ? 0 : .065;
      }
      // Survey metadata is also present on some non-Pudong corridor assets.
      // Those models use this same daylight variant without the light show.
      if ((!pudong || !m.userData.lujiazui) && namedGlazing(m)) {
        variant.onBeforeCompile = shader => daylightGlazing(shader, authoredPane(m));
        variant.customProgramCacheKey = () => 'daylight-glazing/' + authoredPane(m);
      }
      variants.set(m, variant);
    }
    return variants.get(m);
  }
  let current;
  function setNight(value) {
    if (current === value) return;
    current = value;
    for (const [object, original] of bindings)
      object.material = Array.isArray(original) ? original.map(value ? evening : day) : value ? evening(original) : day(original);
    if (pudong) prepareLujiazuiLandmark(group, value);
    if (value && mediaLandmark && !haze) {
      haze = skylineLightHaze(mediaLandmark);
      if (haze) group.add(haze);
    }
    if (haze) haze.visible = value;
  }
  setNight(night);
  return {setNight, dispose() {
    for (const m of variants.values()) m.dispose();
    for (const m of nightMaterials.values()) m.dispose();
    if (haze) { haze.removeFromParent(); haze.geometry.dispose(); haze.material.dispose(); }
  }};
}

// The GLBs are complete metallic/roughness assets. This hook makes the
// occupied rooms sit a short distance behind the moving view of the windows.
export function prepareLujiazuiLandmark(object, night) {
  const visited = new Set();
  object.traverse((node) => {
    if (!node.isMesh) return;
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      if (visited.has(material)) continue;
      visited.add(material);
      if (material.userData.lujiazuiPrepared) continue;
      if (night && homeWindow(material.name) && material.map && material.emissiveMap) {
        const oldKey=material.customProgramCacheKey(), previous=material.onBeforeCompile.bind(material);
        material.userData.lujiazuiPrepared=true;
        material.customProgramCacheKey=()=>oldKey+'/residential-night/'+material.name;
        material.onBeforeCompile=(shader,renderer)=>{
          previous(shader,renderer);
          facadeEnvironment(shader,true,true);
          residentialWindowShader(shader,material.name);
        };
        material.needsUpdate=true;
        continue;
      }
      const glazing = material.userData?.lujiazui;
      if (!glazing) continue;
      setShanghaiTowerGlazing(material, night);
      const crownScreen = glazing.role === 'crown-media';
      const outer = glazing.role === 'outer-glass' || crownScreen;
      const distance = glazing.interiorDepthM;
      const interior = !outer && distance > 0 && material.emissiveMap && material.roughnessMap;
      const polished = outer || glazing.role.includes('glass') || ['aperture','metal-rib','lit-setback','spiral-frame','crown-frame','globe-grid','lantern'].includes(glazing.role);
      // Older surveyed GLBs label both glass and polished hardware with the
      // residential-glass role. Apply the glazing response to panes only.
      const glass = glazing.role === 'residential-glass'
        ? material.transparent || /glass|glaz|window|幕墙|玻璃|客房窗/i.test(material.name)
        : outer || glazing.role.includes('glass');
      const dayGlass = !night && (glazing.role === 'residential-glass' ? namedGlazing(material) :
        glass || namedGlazing(material));
      const show = night && showSurface(glazing);
      if (!outer && !interior && !polished && !show && !dayGlass) continue;
      material.userData.lujiazuiPrepared = true;
      if (outer) material.forceSinglePass = true;
      const previous = material.onBeforeCompile.bind(material);
      const key = material.customProgramCacheKey() + '/' + glazing.landmark + '/' + glazing.role +
        (night ? '/night' : '/day') + (dayGlass ? '/pane-' + authoredPane(material) : '') + (show ? '/show' : '');
      material.customProgramCacheKey = () => key + (outer ? '/spiral-glass' : interior ? '/occupied-glass' : '/facade-metal');
      material.onBeforeCompile = (shader, renderer) => {
        previous(shader, renderer);
        if (show) installLandmarkShow(shader, show);
        if (dayGlass) daylightGlazing(shader, authoredPane(material));
        if (polished) {
          const tint = glazing.landmark === 'jin-mao' ? 'vec3(.85,.97,1.04)' :
            glazing.landmark === 'world-financial-center' ? 'vec3(.82,.95,1.12)' : 'vec3(.93,.98,1.02)';
          facadeEnvironment(shader, night, glass, tint, outer);
        }
        if (outer) {
          const alpha = crownScreen ? (night ? ['0.76','0.92'] : ['0.54','0.86']) :
            (night ? ['0.41','0.80'] : ['0.45','0.89']);
          shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
            `float coatingAngle = clamp(abs(dot(normalize(vViewPosition),normal)),0.0,1.0);
             diffuseColor.a = mix(${alpha[0]},${alpha[1]},pow(1.0-coatingAngle,3.4));
             #include <opaque_fragment>`);
          return;
        }
        if (!interior) return;
        shader.uniforms.lujiazuiRoomDepth = { value: distance };
        shader.fragmentShader = 'uniform float lujiazuiRoomDepth;\n' + shader.fragmentShader;
        // Inverse screen-to-surface Jacobian maps a physical optical depth in
        // metres to the nonrepeating tenant atlas; derivatives follow any UV seam.
        // The red channel of the roughness/metal texture contains the aperture.
        const physicalUV = `
          vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition);
          vec3 facadeN = normalize(cross(dx,dy));
          vec3 eyeRay = normalize(vViewPosition);
          float grazing = dot(eyeRay,facadeN);
          // Account for the exit displacement of a parallel-sided panel
          // before entering the recessed room. The long path is in air.
          vec3 intoGlass=refract(-eyeRay,facadeN*sign(grazing),1./1.52);
          float cosGlass=max(.1,abs(dot(intoGlass,facadeN)));
          vec3 travel = (eyeRay-facadeN*grazing)*(lujiazuiRoomDepth-.024)/max(abs(grazing),0.36)
            -(intoGlass-facadeN*dot(intoGlass,facadeN))*.024/cosGlass;
          vec3 areaVector = cross(dx,dy);
          float detJ = max(1e-13,dot(areaVector,areaVector));
          vec2 pixelOffset = vec2(dot(cross(travel,dy),areaVector),dot(cross(dx,travel),areaVector))/detJ;
          vec2 roomOffset = dFdx(vEmissiveMapUv)*pixelOffset.x + dFdy(vEmissiveMapUv)*pixelOffset.y;
          // A distant sub-pixel opening has no resolvable parallax.
          float resolveRoom = smoothstep(.12,1.20,length(dx)+length(dy));
          vec2 roomUV = vEmissiveMapUv+roomOffset*(1.0-.97*resolveRoom);
          vec4 emissiveColor = texture2D(emissiveMap,roomUV);
        `;
        // These landmarks have individual painted room atlases. Keep their
        // existing tenancies and masks, including Shanghai Tower's atria.
        // Restore the differences between warm hotel and cool office lamps
        // before the filmic shoulder compresses the brightest pixels.
        const nightRooms = !night ? '' : `
          float roomY=dot(roomColor,vec3(.2126,.7152,.0722));
          vec3 lampHue=max(roomColor*1.40-vec3(.40*roomY),vec3(0.));
          roomColor=lampHue*${glazing.role==='inner-glass'
            ? 'mix(.66,1.02,smoothstep(.32,.69,roomY))'
            : glazing.role==='arcade-glass'||glazing.role==='retail-glass'
              ? '.80' : '.61'};
        `;
        const interiorChunk = ShaderChunk.emissivemap_fragment
          .replace('vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );', physicalUV)
          .replace('totalEmissiveRadiance *= emissiveColor.rgb;', `
            vec3 roomColor = emissiveColor.rgb;
            ${nightRooms}
            totalEmissiveRadiance *= roomColor * mix(0.12,1.0,texelRoughness.r);`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', interiorChunk);
      };
      material.needsUpdate = true;
    }
  });
  return object;
}
