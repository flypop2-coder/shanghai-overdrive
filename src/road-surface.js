import * as T from 'three';
import { mapAsset } from './course.js';
import { minorStreetShader, readStreetRepairs } from './minor-street-repairs.js';

const textures = new Map();

export function loadAsphalt(circuit = false) {
  const file = circuit ? 'track-texture' : 'asphalt';
  if (!textures.has(file)) {
    const repairData = circuit ? null : fetch(mapAsset('assets/streets/minor-street-repairs.bin')).then(response => {
      if (!response.ok) throw Error('上海小路路面资料未能载入');
      return response.arrayBuffer();
    }).then(readStreetRepairs).catch((error) => {
      // The aggregate remains usable if a tile download is interrupted.
      console.warn('部分小路将使用基础沥青', error);
      return null;
    });
    const ready = Promise.all([
      new T.TextureLoader().loadAsync('assets/routes/' + file + '.webp?v=aggregate-2m'),
      repairData,
    ]).then(([map, repairs]) => {
      map.userData.repairs = repairs;
      map.userData.circuit = circuit;
      map.colorSpace = T.SRGBColorSpace;
      map.wrapS = map.wrapT = T.RepeatWrapping;
      map.minFilter = T.LinearMipmapLinearFilter;
      map.anisotropy = 8;
      map.userData.streetLibrary = true;
      return map;
    }).catch((error) => {
      textures.delete(file);
      throw error;
    });
    textures.set(file, ready);
  }
  return textures.get(file);
}

// Only a mapped minor way with visible repair sites may select the mixed
// material. Unidentified legacy lines and elevated roads use plain aggregate.
export function mappedMinorWay(material, way) {
  return !!material?.userData?.repairWays?.has(way);
}

export function minorStreetRuns(course, material) {
  if (course.data.minorStreetRuns) return course.data.minorStreetRuns;
  const ways = course.data.osmWays ?? course.data.sourceWayIds;
  return ways?.length === 1 && mappedMinorWay(material, ways[0]) ? [[0, course.length, ways[0]]] : [];
}

export function asphaltMaterial(map, { night = false, localRepairs = false, heritage = false } = {}) {
  const repairs = localRepairs && map.userData.repairs;
  // Keep the scanned mineral grain and its worn patches in linear light.
  // The dense circuit mix still exposes a little more aggregate in sunlight.
  const circuit = map.userData.circuit === true;
  const sunColor = circuit ? 0xb7b7b6 : heritage ? 0xa4a2a0 : 0xa8a8a7;
  const material = new T.MeshLambertMaterial({
    map,
    color: night ? 0xffffff : sunColor,
    side: T.DoubleSide,
    // At shared, coplanar junctions render the through asphalt over the local
    // repair layer without raising either physical road surface.
    polygonOffset: Boolean(localRepairs), polygonOffsetUnits: localRepairs ? 1 : 0,
  });
  material.name = night ? '夜间干沥青' : '日间干沥青';
  if(!heritage&&!circuit)material.userData.cityAsphalt=true;
  if (repairs) material.userData.repairWays = repairs.ways;
  material.onBeforeCompile = (shader) => {
    // Both scans cover two metres square. World coordinates keep the aggregate in
    // register across a curve, an imported road mesh and its adjoining junction.
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      #ifdef USE_MAP
        vec3 streetPosition = (modelMatrix * vec4(position, 1.0)).xyz;
        vMapUv = streetPosition.xz * 0.5;
        ${repairs ? 'vStreetWorld = streetPosition;' : ''}
      #endif
    `);
    if (repairs) {
      Object.assign(shader.uniforms, {
        streetPageIndex: {value: repairs.index}, streetSites: {value: repairs.sites},
        streetOrigin: {value: repairs.origin}, streetColumns: {value: repairs.columns},
      });
      shader.vertexShader = 'varying vec3 vStreetWorld;\n' + shader.vertexShader;
      shader.fragmentShader = minorStreetShader + shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.rgb *= localStreetWear(vStreetWorld);');
    }
    if (night) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        const vec3 luma = vec3(0.2126, 0.7152, 0.0722);
        float albedo = dot(diffuseColor.rgb, luma);
        float fill = dot(reflectedLight.indirectDiffuse, luma);
        vec3 lamps = reflectedLight.directDiffuse;
        float lightY = dot(lamps, luma);
        float incident = lightY / max(albedo, 0.001);
        // Low ambient light between poles, with headroom for the illuminated
        // carriageway. Apply a gradual highlight roll-off to direct light only.
        outgoingLight = vec3(albedo * 0.15 + fill * 0.31)
          + mix(vec3(lightY), lamps, 0.78) * (1.06 / (1.0 + 0.46 * incident));
        #include <opaque_fragment>
      `);
    } else {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        // Coarse mineral variation remains visible at driving height when
        // the two-metre scan has already averaged to a single mip colour.
        vec2 aggregateUV = mat2(.817,.577,-.577,.817)*vMapUv;
        float stone = texture2D(map,aggregateUV*.079).g;
        float grain = clamp(1.+(stone-0.14)*1.35,.90,1.10);
        const vec3 roadY = vec3(.2126,.7152,.0722);
        vec3 direct = reflectedLight.directDiffuse;
        vec3 fill = reflectedLight.indirectDiffuse;
        float ambient = dot(fill,roadY);
        // Dry, rough binder reflects a little sky at shallow angles. The
        // broad forward lobe disappears in the shadow of a tree or viaduct.
        float viewCos = saturate(dot(normal,geometryViewDir));
        float grazing = pow2(1.-viewCos);
        float sheen = 0.;
        #if NUM_DIR_LIGHTS > 0
          vec3 halfDir = normalize(geometryViewDir + directionalLights[0].direction);
          sheen = pow(saturate(dot(normal,halfDir)),10.);
        #endif
        vec3 bounce = mix(vec3(ambient),fill,.62)*1.60;
        vec3 sun = mix(vec3(dot(direct,roadY)),direct,.42);
        outgoingLight = grain * (sun*(.735+.11*grazing+.36*sheen) + bounce);
        outgoingLight += vec3(.64,.80,1.)*ambient*(.08+.29*grazing);
        #include <opaque_fragment>
      `);
    }
  };
  material.customProgramCacheKey = () => 'asphalt-' + (repairs ? 'mapped-local-' : '') + (night ? 'night' : 'day');
  material.userData.setNight = (value) => {
    if (value === night) return;
    night = value;
    material.name = value ? '夜间干沥青' : '日间干沥青';
    material.color.setHex(value ? 0xffffff : sunColor);
    material.needsUpdate = true;
  };
  return material;
}
