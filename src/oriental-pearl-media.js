// The 2014 Bund telephoto and the city's 2023 Environment Day photograph show
// individual lenses against dark mirrors, two lower glass belts, and a lit bowl
// below each ball. Each glTF emission-map channel stores one light programme.
// Playback changes fixture output without illuminating the glass between lenses.
function glazedSphere(upper) {
  const ringCount = upper ? 9 : 6;
  // Row azimuth spacing follows the taper of the upper dome. Measure the
  // screen derivatives from continuous UVs before applying row offsets.
  const fixtureLayout = upper ? `
    float pearlCols = pearlRow < 1. ? 16. : pearlRow < 2. ? 24. : pearlRow < 3. ? 32. : pearlRow < 4. ? 36. : 40.;
    float pearlShift = .5 * mod(pearlRow, 2.);
    float pearlLatitude = 1.5707963 - (pearlRow + .5) * 2.0165 / 9.;
    vec2 pearlPitch = vec2(141.372 * cos(pearlLatitude) / pearlCols, 5.04);
  ` : `
    float pearlCols = 40.;
    float pearlShift = 0.;
    vec2 pearlPitch = vec2(3.83, 2.32);
  `;
  return `
    #ifdef USE_EMISSIVEMAP
      vec2 pearlUV = vEmissiveMapUv;
      float pearlRow = clamp(floor(pearlUV.y * ${ringCount}.), 0., ${ringCount - 1}.);
      ${fixtureLayout}
      vec2 pearlCell = vec2(pearlUV.x * pearlCols - pearlShift, pearlUV.y * ${ringCount}. - .5);
      vec2 pearlDelta = fract(pearlCell + .5) - .5;
      vec2 pearlFootprint = fwidth(pearlUV) * vec2(pearlCols, ${ringCount}.);
      // A Gaussian aperture with a box-filtered pixel footprint preserves its
      // energy at 1 km and avoids sparkling when the camera pans or downscales.
      vec2 pearlVariance = min(pearlFootprint * pearlFootprint / 12., vec2(.35));
      // A resolved lamp has a compact optical lens. At river distance the
      // camera point spread covers more of the glazing than the lens itself.
      vec2 pearlPixelMetres = pearlFootprint * pearlPitch;
      float pearlGlare = smoothstep(.15,.86,max(pearlPixelMetres.x,pearlPixelMetres.y));
      vec2 pearlCore = vec2(mix(.145,${upper ? '.34' : '.28'},pearlGlare)) / pearlPitch;
      vec2 pearlHalo = vec2(mix(.36,${upper ? '.72' : '.58'},pearlGlare)) / pearlPitch;
      vec2 pearlCoreV = pearlCore * pearlCore + pearlVariance;
      vec2 pearlHaloV = pearlHalo * pearlHalo + pearlVariance;
      vec2 pearlFar = smoothstep(vec2(.48), vec2(1.18), pearlFootprint);
      vec2 pearlHot = mix(exp(-.5 * pearlDelta * pearlDelta / pearlCoreV) * pearlCore * inversesqrt(pearlCoreV),
                          2.50663 * pearlCore, pearlFar);
      vec2 pearlGlow = mix(exp(-.5 * pearlDelta * pearlDelta / pearlHaloV) * pearlHalo * inversesqrt(pearlHaloV),
                           2.50663 * pearlHalo, pearlFar);
      // Neighbouring fixtures have different drive levels. Fade the resolved
      // halo before that boundary so there are no glowing square cells.
      pearlGlow *= mix(1. - smoothstep(vec2(.27),vec2(.49),abs(pearlDelta)), vec2(1.), pearlFar);
      float pearlGold = smoothstep(18., 24., lujiazuiShowTime);
      float pearlRed = smoothstep(42., 48., lujiazuiShowTime);
      float pearlReset = smoothstep(65., 72., lujiazuiShowTime);
      vec3 pearlCues = emissiveColor.rgb;
      float pearlDrive = mix(mix(mix(pearlCues.r, pearlCues.g, pearlGold), pearlCues.b, pearlRed), pearlCues.r, pearlReset);
      vec3 pearlOff = mix(mix(mix(vec3(.065,.14,.49), vec3(.53,.11,.032), pearlGold),
                               vec3(.56,.023,.065), pearlRed), vec3(.065,.14,.49), pearlReset);
      vec3 pearlWhite = mix(mix(mix(vec3(.63,.81,1.), vec3(1.,.69,.28), pearlGold),
                                 vec3(1.,.27,.16), pearlRed), vec3(.63,.81,1.), pearlReset);
      vec3 pearlLED = mix(pearlOff, pearlWhite, smoothstep(.12,.91,pearlDrive));
      float pearlPower = .045 + .955 * pearlDrive;
      float pearlFlux = mix(59.,${upper ? '33.' : '27.'},pearlGlare) * pearlHot.x * pearlHot.y
                        + ${upper ? '2.18' : '1.55'} * pearlGlow.x * pearlGlow.y;
      totalEmissiveRadiance = pearlOff * .016 + pearlLED * pearlPower * pearlFlux;
    #endif
  `;
}

// Shaft, silver shells and occupied galleries are separately illuminated. Only
// the underside of the cladding catches the strongest upward floodlights.
const floodPalette = `
  float pearlGold = smoothstep(18., 24., lujiazuiShowTime);
  float pearlRed = smoothstep(42., 48., lujiazuiShowTime);
  float pearlReset = smoothstep(65., 72., lujiazuiShowTime);
  vec3 baseWash=mix(vec3(.27,.079,.75),vec3(.97,.042,.265),
                     smoothstep(86.,143.,riverShowPosition.y));
  vec3 pearlFlood = mix(mix(mix(baseWash, vec3(.86,.34,.10), pearlGold),
                            vec3(.84,.035,.067), pearlRed), baseWash, pearlReset);
`;
const shell = `${floodPalette}
  vec3 pearlNormal = inverseTransformDirection(normal, viewMatrix);
  float pearlBowl = smoothstep(-.04,.82,-pearlNormal.y);
  float pearlPool = .5 + .5*cos(atan(pearlNormal.z,pearlNormal.x)*3.+.4);
  diffuseColor.rgb *= .31;
  totalEmissiveRadiance += pearlFlood * (.023 + pearlBowl*(.23 + .65*pearlPool*pearlPool));
`;
const shafts = `${floodPalette}
  vec3 pearlNormal = inverseTransformDirection(normal, viewMatrix);
  float pearlFoot = fract((riverShowPosition.y-118.4)/23.25);
  float pearlBeam = pow(.5+.5*cos(atan(pearlNormal.z,pearlNormal.x)*3.+.45), mix(4.,1.1,pearlFoot));
  float pearlWash = .09 + 1.95 * smoothstep(.0,.065,pearlFoot)*exp(-3.0*pearlFoot);
  diffuseColor.rgb *= .19;
  float pearlSide=smoothstep(114.,147.,riverShowPosition.y);
  totalEmissiveRadiance = pearlFlood * (.028 + (.21+.79*pearlBeam)*pearlWash)*mix(.61,1.12,pearlSide);
`;
const antenna = `${floodPalette}
  float pearlMast = .5 + .5 * cos((riverShowPosition.y-306.)*.205);
  float mastY=riverShowPosition.y;
  float foot=1.-smoothstep(331.,359.,mastY);
  float beacon=exp(-abs(mastY-467.)*.85)+exp(-abs(mastY-372.)*.63);
  totalEmissiveRadiance += mix(vec3(.034,.044,.067),vec3(1.,.53,.065),foot)
      *(.40+1.18*pearlMast*pearlMast)+vec3(3.6,3.4,3.1)*beacon;
`;
const gallery = `${floodPalette}
  diffuseColor.rgb *= .34;
  totalEmissiveRadiance *= .45;
  #ifdef USE_MAP
    float pearlRoom = step(.77, fract(floor(vMapUv.x*64.)*.61803));
    float pearlInside = smoothstep(.08,.28,vMapUv.y) * (1.-smoothstep(.73,.94,vMapUv.y));
    totalEmissiveRadiance += vec3(.30,.17,.08) * (.035 + .39*pearlRoom*pearlInside);
  #endif
`;
const trim = `${floodPalette}
  diffuseColor.rgb *= .38;
  totalEmissiveRadiance += pearlFlood * (.07 + .24*wave);
`;

export const pearlNightSurfaces = {
  'lower-pearl-glass': glazedSphere(false),
  'upper-pearl-glass': glazedSphere(true),
  'pearl-glass': trim,
  'pearl-shell': shell,
  'observation-ring': gallery,
  'deck-edge': trim,
  capsule: trim,
  concrete: shafts,
  antenna,
};
