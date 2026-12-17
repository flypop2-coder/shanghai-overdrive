// Keep the authored albedo visible behind a low-roughness coated pane. The
// regular physical shader evaluates the sun and the scene's filtered outdoor
// probe with the same normal and Schlick Fresnel, including at grazing angles.
export function daylightGlazing(shader, opening, roughness = 'roughnessFactor * .72') {
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', `
    #include <lights_physical_fragment>
    float paneCoverage = saturate(${opening});
    // Glass is a tinted dielectric. A photographed pane often already
    // contains daylight, so admitting all its diffuse light a second time
    // makes it read as a chalky painted panel.
    material.diffuseColor *= mix(vec3(1.),vec3(.295,.376,.422),paneCoverage);
    vec3 coatedF0 = clamp(material.specularColor, vec3(.091,.126,.148), vec3(.205,.237,.255));
    material.specularColor = mix(material.specularColor, coatedF0, paneCoverage);
    float paneRoughness = clamp(${roughness}, .115, .39);
    material.roughness = mix(material.roughness, min(1.,paneRoughness + geometryRoughness), paneCoverage);
  `);
}

// A shared glass/metal texture gives the opening its lower roughness while
// keeping stone, seals and spandrels in the same GLB primitive.
export function authoredPane(material) {
  return material.roughnessMap ? '(1.-smoothstep(.38,.61,roughnessFactor))' : '1.';
}

export function namedGlazing(m) {
  return m.isMeshStandardMaterial && !/frame|窗框|百叶|收边|碟灯|泛光|车窗|window band/i.test(m.name) &&
    /glass|glazing|glazed|window panes|steel window glazing|玻璃|幕墙|钢窗$|办公横窗/i.test(m.name);
}
