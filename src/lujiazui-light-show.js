import { pearlNightSurfaces } from './oriental-pearl-media.js';
import { shanghaiTowerEffects } from './shanghai-tower-media.js';

// One Shanghai show clock follows the race across streamed districts. The
// river reflection samples the same material uniforms as the driver's camera.
const period = 72;
export const skylineShowTime = { value: 0 };
const northBundFestive={value:0};
let nextScheduleCheck=-Infinity;
export function magnoliaFestiveDate(instant) {
  const shanghai=new Date(instant+8*3600000);
  const dow=shanghai.getUTCDay(),m=shanghai.getUTCMonth(),day=shanghai.getUTCDate();
  return dow===0 || dow>=5 || (m===0 && day===1) || (m===9 && day<=3);
}
export function advanceSkylineShow(seconds) {
  skylineShowTime.value = seconds % period;
  const now=Date.now();
  if (now>=nextScheduleCheck) {
    northBundFestive.value=Number(magnoliaFestiveDate(now));
    nextScheduleCheck=now+60000;
  }
}

// World metres keep the wave continuous between adjacent media buildings.
// The colours and smooth fades are an in-game programme based on Pudong's
// red, gold and blue architectural lighting scheme.
export function installShowClock(shader) {
  shader.uniforms.lujiazuiShowTime = skylineShowTime;
  // Standard fog mixes display colours after tone mapping. A distant bright
  // sign then fades to the same grey as unlit concrete. For luminous pixels,
  // attenuate the arriving HDR light before the camera exposure instead.
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <tonemapping_fragment>', `
      #ifdef USE_FOG
      #ifdef FOG_EXP2
        float opticalDepth = fogDensity*vFogDepth;
        float transmittance = exp(-opticalDepth*opticalDepth);
      #else
        float transmittance = 1.-smoothstep(fogNear,fogFar,vFogDepth);
      #endif
      float received = max(max(totalEmissiveRadiance.r,totalEmissiveRadiance.g),totalEmissiveRadiance.b)*transmittance;
      float luminous = smoothstep(.18,1.15,received);
      gl_FragColor.rgb *= mix(1.,transmittance,luminous);
      #endif
      #include <tonemapping_fragment>`)
    .replace('#include <fog_fragment>', `
      #ifdef USE_FOG
        gl_FragColor.rgb = mix(gl_FragColor.rgb,fogColor,(1.-transmittance)*(1.-luminous));
      #endif`);
  const varying = 'varying vec3 riverShowPosition;\n';
  shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\nriverShowPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  shader.fragmentShader = varying + `
    uniform float lujiazuiShowTime;
    float showAngle() { return lujiazuiShowTime * 0.087266463; }
    vec3 riverColour(float glow) {
      vec3 blue = mix(vec3(.015,.17,.76),vec3(.24,.69,1.),glow);
      vec3 gold = mix(vec3(.92,.265,.024),vec3(1.,.70,.24),glow);
      vec3 red  = mix(vec3(.94,.013,.032),vec3(1.,.25,.14),glow);
      vec3 colour = mix(blue,gold,smoothstep(18.,25.,lujiazuiShowTime));
      colour = mix(colour,red,smoothstep(42.,49.,lujiazuiShowTime));
      return mix(colour,blue,smoothstep(64.,72.,lujiazuiShowTime));
    }
    float riverWave(vec3 p) {
      float along = dot(p.xz,vec2(.43,.90));
      float phase = along * .010 + p.y * .028 - showAngle() * 5.;
      return .5 + .5 * sin(phase + .84*sin(along*.006 + showAngle()*2.));
    }
    // Across a media screen the blue river ribbon changes into gold filaments
    // and a red petal motif. Each has a steady base and a soft leading edge.
    float mediaArtwork(vec2 uv, float ribbon) {
      float t = showAngle();
      vec2 sail = vec2(uv.x*2.35 + uv.y*.72, uv.y);
      float filament = abs(fract(sail.x + .12*sin(sail.y*7. - t*2.) - lujiazuiShowTime/36.)-.5);
      float gold = (1.-smoothstep(.025,.15,filament)) * (.58+.42*cos(uv.y*5.2+t*3.));
      vec2 p = vec2(sin(uv.x*3.14159), (uv.y-.55)*2.4);
      float rim = .51 + .19*cos(atan(p.y,p.x+.0001)*5. - t);
      float flower = 1. - smoothstep(.04,.16,abs(length(p)-rim));
      float warm = smoothstep(18.,25.,lujiazuiShowTime);
      float festive = smoothstep(42.,49.,lujiazuiShowTime);
      return mix(mix(mix(ribbon,gold,warm),flower,festive),ribbon,smoothstep(64.,72.,lujiazuiShowTime));
    }
    // The finite luminous area is retained when an LED falls below one pixel.
    float showDots(vec2 cell) {
      vec2 delta = fract(cell + .5) - .5;
      vec2 footprint = fwidth(cell);
      float aa = clamp(.45*max(footprint.x,footprint.y),.012,.16);
      float dotShape = 1. - smoothstep(.17-aa,.17+aa,length(delta));
      return mix(dotShape,.10,smoothstep(.21,.78,max(footprint.x,footprint.y)));
    }
  ` + shader.fragmentShader;
}

// The narrow uplights on Jin Mao land on aluminium ribs and terrace caps.
// The second UV set in the GLB records exposure on the actual stepped mesh.
const jinMaoRibs = `
  vec2 pier = abs(riverShowPosition.xz - vec2(513.14,-1251.11));
  float h = max(0.,riverShowPosition.y);
  float angle = abs(pier.x-pier.y)*.7071;
  float width = .95+h*.03055; // half angle of a 3.5 degree beam
  float beam = exp(-2.*angle*angle/(width*width));
  float throwLight = 1./(1.+h*h/(320.*320.));
  totalEmissiveRadiance = vec3(1.00,.79,.48) *
    (.08+(.55+1.20*beam)*throwLight) * (.42+2.2*totalEmissiveRadiance.r);`;
// The unitised facade atlas also contains opaque spandrels and pressure
// plates. They catch the same upward beam where the thin projecting ribs
// recede behind the glazing in the view from the Bund.
const jinMaoGlazing = `
  vec2 bay = abs(riverShowPosition.xz-vec2(513.14,-1251.11));
  float height = max(0.,riverShowPosition.y);
  float fromPier = min(min(bay.x,bay.y),abs(bay.x-bay.y)*.7071);
  // Narrow grazing pools restart at the projecting terraces; steel catches
  // the beam while the recessed glass between adjacent piers stays dark.
  float throwM = height < 248. ? height : height < 305. ? height-248. : height-305.;
  float halfWidth = 1.10+.03055*throwM;
  float pool = exp(-2.*fromPier*fromPier/(halfWidth*halfWidth));
  float metal = .35;
  #ifdef USE_ROUGHNESSMAP
    metal = 1.-texelRoughness.r;
  #endif
  float tier = smoothstep(208.,368.,height);
  float wash = smoothstep(9.,42.,height)*(.025+.72*pool)*(.135+1.35*metal)*(.78+.52*tier);
  totalEmissiveRadiance += vec3(1.,.70,.36)*wash;`;
const jinMaoSetbacks = `
  float crown = smoothstep(322.,390.,riverShowPosition.y);
  totalEmissiveRadiance = vec3(1.0,.85,.57) *
    (.42+1.85*totalEmissiveRadiance.r) * (1.18+.72*crown);`;
const financialPortal = `
  float roof = smoothstep(476.,488.,riverShowPosition.y);
  float returnExposure = totalEmissiveRadiance.b;
  totalEmissiveRadiance = vec3(.038,.32,.86)*(.68+2.45*returnExposure)
    + vec3(.40,.75,1.)*roof*(.38+.63*returnExposure);`;
// Local coordinates of the registered, diagonally oriented aperture. Its
// reveals use the aperture material, but the strips face the river on glass.
// Screen-space filtering keeps a metre-wide fitting visible across the river.
const financialEdges = `
  vec2 local = riverShowPosition.xz - vec2(669.46,-1176.09);
  float across = abs(dot(local,vec2(-.646,.763)));
  float h = riverShowPosition.y;
  float outer = min(length(local-vec2(-27.7,32.8)),length(local-vec2(27.7,-32.8)));
  float sides = abs(across-(21.6+(h-423.)*.222));
  float apertureEdge = min(abs(h-490.7), min(abs(h-474.4),abs(h-423.7)));
  if (across > 22.6) apertureEdge = min(abs(h-490.7),abs(h-474.4));
  if (across > 33.7) apertureEdge = abs(h-490.7);
  if (h > 422.5 && h < 475.) apertureEdge = min(apertureEdge,sides);
  float d = min(outer,apertureEdge);
  float pixel = max(.22,min(5.,max(fwidth(h),fwidth(across))));
  float edge = (1.-smoothstep(.0,1.+pixel*.55,d))*min(1.,1.8/pixel);
  totalEmissiveRadiance += vec3(.06,.63,1.46)*edge*(.72+2.3*smoothstep(235.,416.,h));`;
const bankLantern = `
  float ledge = smoothstep(222.8,224.9,riverShowPosition.y);
  totalEmissiveRadiance = vec3(1.,.77,.40)*(.44+totalEmissiveRadiance.r*1.40+ledge*.78);`;
const bankSpire = `
  float mast = 1.-smoothstep(226.,254.,riverShowPosition.y);
  totalEmissiveRadiance += vec3(.96,.80,.55)*(.09+.49*mast);`;
// The installer documents a crown-only programme on ordinary nights. Shanghai's
// Friday/weekend mode also uses the media strips. Only their subpixel footprint
// spills onto the glazing; the underlying office lights keep their own rooms.
const magnoliaOffice=`
  vec3 wPos=riverShowPosition;
  float h=wPos.y;
  float face=(wPos.x+235.)*.013+(wPos.z+2811.)*.009;
  float row=(h-8.0)/4.38;
  float edge=abs(fract(row+.5)-.5);
  float pickup=mix(exp(-edge*edge*85.),.22,smoothstep(.14,.85,fwidth(row)));
  float ripple=.5+.5*cos(h*.026+face*3.6-lujiazuiShowTime*.087);
  float top=smoothstep(205.,291.,h);
  vec3 display=mix(vec3(.15,.25,.91),vec3(.35,.69,.94),ripple);
  totalEmissiveRadiance+=display*pickup*smoothstep(20.,59.,h)*
    (.028*top+northBundFestive*(.34+.53*ripple));
`;
const magnoliaLed=`
  float h=riverShowPosition.y, crestLight=smoothstep(204.,290.,h);
  float rise=.5+.5*cos(h*.026+(riverShowPosition.x+235.)*.047-lujiazuiShowTime*.087);
  totalEmissiveRadiance=vec3(.26,.23,.44)*(.08+.69*crestLight)+
    northBundFestive*mix(vec3(.17,.43,1.02),vec3(.66,.77,1.06),rise)*(.57+.70*rise);
`;
const magnoliaPetals=`totalEmissiveRadiance=vec3(.92,.86,1.12)*1.62;`;
// The two mapped glass globes are lit exhibition spaces. Retain the
// continent mask and shadow at the meridians in the original atlas.
const globeInterior = `
  float equator=1.-smoothstep(3.,22.,abs(riverShowPosition.y-22.));
  vec3 mapped=totalEmissiveRadiance;
  totalEmissiveRadiance=mapped*vec3(3.3,6.6,5.5)*(.67+.63*equator);
  totalEmissiveRadiance+=vec3(.025,.058,.045)*equator;
`;
const globeFrame = `
  float h=riverShowPosition.y;
  totalEmissiveRadiance+=vec3(.28,.48,.51)*smoothstep(1.,14.,h);
`;
// Wash on the pale piers, with a cooler edge under the cornice. The
// aperture channel keeps architectural light off the meeting room glass.
const meetingHall = `
  float h=riverShowPosition.y;
  vec2 local=riverShowPosition.xz-vec2(-383.,-1744.);
  float axis=dot(local,vec2(-.45,.893))/8.4;
  float column=abs(fract(axis+.5)-.5);
  float spread=.024+.003*max(h,0.);
  float beam=exp(-column*column/(spread*spread));
  float side=1.-smoothstep(.47,.84,abs(inverseTransformDirection(normal,viewMatrix).y));
  float light=smoothstep(1.,6.,h)*(1.-smoothstep(37.,45.,h));
  float cap=exp(-abs(h-41.)*.86);
  float opaque=1.;
  #ifdef USE_ROUGHNESSMAP
    opaque=1.-texelRoughness.r;
  #endif
  totalEmissiveRadiance+=side*opaque*(vec3(.77,.81,1.)*cap*.36+
    vec3(.94,.85,.72)*(.036+beam*.35)*light);
`;
const hallPodium = `
  diffuseColor.rgb*=.39;
  totalEmissiveRadiance+=vec3(.05,.037,.022)*exp(-abs(riverShowPosition.y-6.)*.19);
`;
const effects = {
  'convention-center': {'globe-glass':globeInterior,'globe-grid':globeFrame,
    'arcade-glass':meetingHall,limestone:hallPodium},
  'sinar-mas-plaza': {'office-media-glass':magnoliaOffice,'media-led-rail':magnoliaLed,'petal-rim':magnoliaPetals},
  'oriental-pearl': pearlNightSurfaces,
  'shanghai-tower': shanghaiTowerEffects,
  'world-financial-center': { aperture: financialPortal, 'metal-return': financialEdges, 'curtain-glass': financialEdges },
  'jin-mao': { 'metal-rib': jinMaoRibs, 'lit-setback': jinMaoSetbacks, 'curtain-glass': jinMaoGlazing },
  'bank-of-china': { lantern: bankLantern, spire: bankSpire },
};
export function showSurface(glazing) {
  return effects[glazing.landmark]?.[glazing.role];
}
export function installLandmarkShow(shader, surface) {
  installShowClock(shader);
  if (surface===magnoliaOffice || surface===magnoliaLed) {
    shader.uniforms.northBundFestive=northBundFestive;
    shader.fragmentShader='uniform float northBundFestive;\n'+shader.fragmentShader;
  }
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', `
    float wave = riverWave(riverShowPosition);
    float crest = smoothstep(.47,.95,wave);
    ${surface}
    #include <lights_physical_fragment>`);
}
