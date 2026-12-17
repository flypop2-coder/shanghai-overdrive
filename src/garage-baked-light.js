// A dedicated UV unwrap covers the actual walls, floor, fixtures and cabinetry.
// R stores local occlusion and GBA stores the linear RGB daylight transfer.
const prepared = new WeakSet();
export function applyGarageBakedLight(material) {
  if (!material.aoMap || !material.userData.garageIncidentLight || prepared.has(material))
    return;
  prepared.add(material);
  material.onBeforeCompile = (shader) => {
    // COLOR_0 is the coarse glTF fallback for viewers that only read red AO.
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', '')
      .replace(
        '#include <aomap_fragment>',
        `
        #ifdef USE_AOMAP
          vec3 incident = texture2D(aoMap, vAoMapUv).gba;
          reflectedLight.directDiffuse *= mix(vec3(1.0), incident, 0.80);
          reflectedLight.indirectDiffuse *= incident;
        #endif
        #include <aomap_fragment>`,
      );
  };
  material.customProgramCacheKey = () => 'north-bund-static-diffuse-v1';
  material.needsUpdate = true;
}
