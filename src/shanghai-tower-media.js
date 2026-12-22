// The crown dots sit on the sloping glazed windscreen. TEXCOORD_1 runs
// around the folded perimeter and from the free edge to the screen sill.
const crown = `
  #ifdef USE_EMISSIVEMAP
    vec2 panel = vEmissiveMapUv;
    float t = showAngle();
    float advance = .012*sin(t*2.) + .006*sin(t*4.);
    float x = (fract((panel.x-.151)*2.+.5+advance)-.5)*1.17+.5;
    // Each face has a level title safe area inside the tilted free edge.
    // Keep both sets of glyphs upright, including the ones seen from Pudong.
    float west = smoothstep(-.8,.8,cos((panel.x-.151)*6.2831853));
    float elevation = mix(577.5,602.,west);
    float y = mix(panel.y,.5+(elevation-riverShowPosition.y)/49.4,.82);
    vec2 poster = clamp(vec2(x,y),.001,.999);
    vec3 masks = texture2D(emissiveMap,poster).rgb;
    float gold = smoothstep(18.,25.,lujiazuiShowTime);
    float red = smoothstep(42.,49.,lujiazuiShowTime);
    float blueReturn = smoothstep(64.,72.,lujiazuiShowTime);
    float copy = mix(mix(mix(masks.r,masks.g,gold),masks.b,red),masks.r,blueReturn);
    vec3 ink = mix(vec3(.52,.88,1.),vec3(1.,.72,.24),gold);
    ink = mix(mix(ink,vec3(1.,.60,.47),red),vec3(.52,.88,1.),blueReturn);

    // Leave space between the letters and the coloured lower ribbon. A second,
    // finer trace travels along the edge above them. Both join at the UV seam.
    float phi = panel.x*12.566371-t*2.;
    float ribbonY = .86+.077*sin(phi)+.021*sin(2.*phi+t);
    float ribbon = 1.-smoothstep(.013,.057,abs(panel.y-ribbonY));
    float traceY = .09+.041*sin(phi+.7);
    float trace = 1.-smoothstep(.006,.031,abs(panel.y-traceY));
    float fadeAtFrame = smoothstep(0.,.05,panel.y)*(1.-smoothstep(.96,1.,panel.y));
    float pixels = showDots(vec2(panel.x*157.,(1.-panel.y)*46.));
    // The mip-filtered text holds its luminance across the Huangpu after the
    // individual dot falls below a screen pixel. Up close the gaps stay dark.
    float emitter = min(5.,.14+8.6*pixels);
    vec3 field = riverColour(.20) * (.029+.020*wave + .69*ribbon + .28*trace);
    vec3 glyph = ink * (4.5*copy);
    totalEmissiveRadiance = fadeAtFrame * (field + glyph) * emitter;
  #else
    totalEmissiveRadiance = riverColour(.30) * (.15+.52*wave);
  #endif
`;

// The 16.4 m V-strike crosses the outer glazing, its folded return and the
// bank of tube housings. The same perimeter coordinate avoids a visible seam.
const strike = `
  #ifdef USE_MAP
    float u = vMapUv.x / 36.;
    float height = riverShowPosition.y;
    float rise = clamp((height-45.)/560.,0.,1.);
    float taper = .979*pow(.5586,rise) + .021*clamp(1.-height/45.,0.,1.);
    float across = (fract(u-.994+.5)-.5) * (307.82*taper);
    float outline = 1.-smoothstep(7.65,8.20,abs(across));
    float bank = smoothstep(3.,12.,height)*outline;
    float phase = height*.032-showAngle()*5.;
    float sweep = .5+.5*cos(phase + across*.22);
    float filament = 1.-smoothstep(.24,1.32,abs(across-2.9*sin(phase*.45)));
    float fixtureRow = height / 4.1;
    float joint = smoothstep(.018,.075,abs(fract(fixtureRow+.5)-.5));
    float resolve = 1.-smoothstep(.16,.77,fwidth(fixtureRow));
    float louvers = mix(.93,.34+.66*joint,resolve);
    vec3 tube = riverColour(.10+.58*sweep) * (.48+.91*sweep+1.72*filament);
    totalEmissiveRadiance += bank * louvers * tube;
  #endif
`;

// Warm light thrown onto the inside cylinder from the five sky gardens
// in build_shanghai_tower_shell.py. The office and hotel atlas remains
// visible behind this soft fill. The second glass skin still occludes it.
const gardens = `
  float level=riverShowPosition.y;
  vec4 metres=level-vec4(105.7,176.5,243.15,320.05);
  vec4 falloff=metres*vec4(.091,.081,.071,.069);
  float pool=dot(exp(-falloff*falloff),vec4(.16,.23,.32,.39));
  float upper=(level-473.35)/14.;
  pool+=.30*exp(-upper*upper);
  float arc=.55;
  #ifdef USE_EMISSIVEMAP
    float angle=vEmissiveMapUv.x*18.849556+level*.0102;
    arc=.38+.62*smoothstep(-.72,.77,cos(angle));
  #endif
  float screen=1.;
  #ifdef USE_ROUGHNESSMAP
    screen=mix(.15,1.,texelRoughness.r);
  #endif
  totalEmissiveRadiance+=vec3(.95,.805,.53)*pool*arc*screen;
`;

export const shanghaiTowerEffects = {
  'inner-glass': gardens,
  'crown-media': crown,
  'spiral-light': strike,
  'outer-glass': strike,
  'fold-glass': strike,
};

export function setShanghaiTowerGlazing(material, night) {
  const glazing = material.userData.lujiazui;
  if (glazing?.landmark !== 'shanghai-tower') return;
  // Set both variants explicitly because daylight can be cloned from a mesh
  // that was already prepared in night mode. Textures remain shared.
  if (glazing.role === 'outer-glass' || glazing.role === 'crown-media') {
    material.color.setHex(night ? 0x687881 : 0x96b3c6);
    material.roughness = night ? .33 : .17;
    material.metalness = night ? .16 : .54;
    if (glazing.role === 'crown-media') material.emissiveIntensity = 0;
  } else if (glazing.role === 'fold-glass' || glazing.role === 'spiral-light') {
    material.color.setHex(night ? 0x51636c : 0xb3bfc4);
    material.roughness = night ? .37 : .26;
    material.metalness = night ? .24 : .43;
  } else if (glazing.role === 'inner-glass') {
    material.color.setHex(night ? 0xc7ced0 : 0xc5d3da);
    material.emissiveIntensity = night ? 3.8 : .035;
  } else if (glazing.role === 'service-floor') {
    material.color.setHex(night ? 0x303a41 : 0x4c5c68);
    material.roughness = night ? .66 : .51;
    material.metalness = night ? .13 : .35;
  }
}
