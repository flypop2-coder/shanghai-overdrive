function r(e,a,t="roughnessFactor * .72"){e.fragmentShader=e.fragmentShader.replace("#include <lights_physical_fragment>",`
    #include <lights_physical_fragment>
    float paneCoverage = saturate(${a});
    // Glass is a tinted dielectric. A photographed pane often already
    // contains daylight, so admitting all its diffuse light a second time
    // makes it read as a chalky painted panel.
    material.diffuseColor *= mix(vec3(1.),vec3(.295,.376,.422),paneCoverage);
    vec3 coatedF0 = clamp(material.specularColor, vec3(.091,.126,.148), vec3(.205,.237,.255));
    material.specularColor = mix(material.specularColor, coatedF0, paneCoverage);
    float paneRoughness = clamp(${t}, .115, .39);
    material.roughness = mix(material.roughness, min(1.,paneRoughness + geometryRoughness), paneCoverage);
  `)}function i(e){return e.roughnessMap?"(1.-smoothstep(.38,.61,roughnessFactor))":"1."}function o(e){return e.isMeshStandardMaterial&&!/frame|窗框|百叶|收边|碟灯|泛光|车窗|window band/i.test(e.name)&&/glass|glazing|glazed|window panes|steel window glazing|玻璃|幕墙|钢窗$|办公横窗/i.test(e.name)}export{r as a,i as b,o as c};
