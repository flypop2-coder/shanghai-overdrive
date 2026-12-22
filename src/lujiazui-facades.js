import * as T from 'three';
import { daylightGlazing } from './daylight-glazing.js';
import { linear } from './city-geometry.js';
import { pudongFacade } from './lujiazui-buildings.js';
import { floorCoordinate, ifcOfficeFloors, storeyBands } from './lujiazui-storeys.js';
import { installShowClock } from './lujiazui-light-show.js';
import { fixtureIds, fixtureFunctions, fixtureLighting, mediaFront, riverTitles } from './lujiazui-river-fixtures.js';
import { buildingNightUse, tenantInteriors } from './shanghai-night-use.js';

// Bay and floor spacing are in metres. Occupancy describes an ordinary evening
// lighting composition, independently of the colour and reflectance of the glass.
const families = {
  curtain: {
    color: '#697f88',
    bayMetres: 1.65,
    floorMetres: 3.95,
    frame: 0.046,
    spandrel: 0.12,
    occupancy: 0.105,
    roughness: 0.24,
    mode: 0,
  },
  fins: {
    color: '#92a3a4',
    bayMetres: 1.65,
    floorMetres: 4.1,
    frame: 0.1,
    spandrel: 0.12,
    occupancy: 0.085,
    roughness: 0.22,
    mode: 1,
  },
  ribbon: {
    color: '#607d89',
    bayMetres: 1.8,
    floorMetres: 3.9,
    frame: 0.046,
    spandrel: 0.26,
    occupancy: 0.115,
    roughness: 0.28,
    mode: 2,
  },
  hotel: {
    color: '#a69784',
    bayMetres: 3.6,
    floorMetres: 3.45,
    frame: 0.22,
    spandrel: 0.32,
    occupancy: 0.16,
    roughness: 0.39,
    mode: 3,
  },
  stone: {
    color: '#9f9f96',
    bayMetres: 2.7,
    floorMetres: 3.65,
    frame: 0.3,
    spandrel: 0.36,
    occupancy: 0.12,
    roughness: 0.45,
    mode: 3,
  },
  museum: {
    color: '#c3c2b8',
    bayMetres: 3.6,
    floorMetres: 4.3,
    frame: 0.022,
    spandrel: 0.035,
    occupancy: 0,
    roughness: 0.63,
    mode: 4,
  },
  podium: {
    color: '#7e8988',
    bayMetres: 3.1,
    floorMetres: 5.2,
    frame: 0.085,
    spandrel: 0.25,
    occupancy: 0.09,
    roughness: 0.32,
    mode: 2,
  },
};

const accents = {
  horizontalBands: 1,
  riverMedia: 2,
  crown: 3,
  floodwash: 4,
  fins: 5,
  riverGallery: 6,
  foldedPanels: 7,
};
const ringOrientations = new WeakMap();
function outerSide(ring) {
  if (!ringOrientations.has(ring)) {
    let area = 0;
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i],
        [u, v] = ring[(i + 1) % ring.length];
      area += x * v - z * u;
    }
    ringOrientations.set(ring, area > 0 ? -1 : 1);
  }
  return ringOrientations.get(ring);
}

export function buildingFinish(b, parent, probe) {
  if (!probe) return null;
  const spec = pudongFacade(b);
  const name = b.name ?? parent?.name ?? '';
  const family =
    spec?.family ??
    (/公寓|住宅|小区/.test(name)
      ? 'stone'
      : /酒店|宾馆/.test(name)
        ? 'hotel'
        : b.skin === 'glass'
          ? 'curtain'
          : b.h < 5
            ? 'museum'
            : b.part && parent?.h > 65
              ? 'podium'
              : 'stone');
  if (!family) return null;
  const type = families[family === 'crown' ? 'fins' : family];
  const finish = { ...type, ...spec };
  finish.roomUse = buildingNightUse(b,parent,family);
  if (!spec && family === 'stone') {
    const colors = ['#a19b91', '#958c7c', '#8c9594', '#a39c8a', '#998f87'];
    finish.color = colors[probe[0] % colors.length];
    finish.bayMetres = 2.5 + (probe[0] % 5) * 0.22;
    finish.occupancy = 0.04 + (probe[0] % 6) * 0.012;
  }
  // A material-only lookup (e.g. on a detached sample) has no world datum.
  if (b.h > 0) finish.bands = storeyBands(b.id);
  if (!finish.bands && !spec && b.levels && b.h / b.levels >= 2.9 && b.h / b.levels <= 5)
    finish.floorMetres = b.h / b.levels;
  if (!spec && finish.mode !== 4) {
    const expected = [.145,.23,.26,.30,.145,.052][finish.roomUse];
    finish.occupancy = expected * (.82 + (probe[0] % 11) * .036);
  }
  finish.tint = linear(
    finish.mode === 4 ? finish.color : (finish.glazingColor ?? finish.color),
  );
  finish.frameTint = linear(finish.frameColor ?? finish.color);
  finish.spandrelTint = linear(finish.spandrelColor ?? finish.frameColor ?? finish.color);
  finish.nightTint = linear(finish.nightColor ?? '#e7d4b9');
  finish.accentTint = linear(finish.accentColor ?? '#d7cdad');
  finish.accent = accents[spec?.nightPattern] ?? 0;
  if (spec) {
    // A late-evening run leaves many entire suites dark. The survey's relative
    // hotel / retail / office occupancy and floor grouping remain distinct.
    finish.occupancy *= .65;
    if (spec.glassRatio && finish.mode !== 4)
      finish.frame = Math.max(finish.frame, 1 - spec.glassRatio / (1 - finish.spandrel));
  }
  finish.fixture = fixtureIds[spec?.riverFixture] ?? 0;
  finish.probe = probe;
  return finish;
}

function cornerNormal(ring, i, j, k) {
  const a = ring[i],
    b = ring[j],
    c = ring[k];
  let nx = -(b[1] - a[1]),
    nz = b[0] - a[0],
    mx = -(c[1] - b[1]),
    mz = c[0] - b[0];
  const u = Math.hypot(nx, nz) || 1,
    v = Math.hypot(mx, mz) || 1;
  nx /= u;
  nz /= u;
  mx /= v;
  mz /= v;
  if (nx * mx + nz * mz < 0.86) return null;
  const size = Math.hypot(nx + mx, nz + mz) || 1;
  return [(nx + mx) / size, 0, (nz + mz) / size];
}

export function curtainWall(
  batch,
  ring,
  i,
  low,
  high,
  finish,
  run,
  upper = null,
  highRight = high,
) {
  // A single interpolated UV over the full wall would stretch the lobby
  // across all the floors. Split only at changes of pitch, never per floor.
  // Sloping glass at the IFC crowns keeps its original corner coordinates.
  if (finish.bands && !upper && high === highRight) {
    for (const [y] of finish.bands) {
      if (y <= low + .001 || y >= high - .001) continue;
      wallPanel(batch, ring, i, low, y, finish, run, null, y);
      low = y;
    }
  }
  wallPanel(batch, ring, i, low, high, finish, run, upper, highRight);
}

function wallPanel(batch, ring, i, low, high, finish, run, upper, highRight) {
  const n = ring.length,
    j = (i + 1) % n,
    a = ring[i],
    b = ring[j],
    c = upper?.[j] ?? b,
    d = upper?.[i] ?? a;
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    length = Math.hypot(dx, dz);
  const {
    bayMetres,
    floorMetres,
    tint,
    probe,
    occupancy,
    mode,
    roughness,
    frame,
    spandrel,
  } = finish;
  // Above the final slab the cladding still reflects the sky. Hold its
  // coordinate at mid-pane to suppress both extra transoms and tenant rows.
  const bands = finish.bands;
  const crown = bands && low >= bands.at(-1)[0] - .001;
  const row = y => crown ? bands.at(-1)[1] - .5 :
    bands ? floorCoordinate(bands, y) : y / floorMetres;
  const uv = (u, y) => [u / bayMetres, row(y)];
  batch.quad(
    [a[0], low, a[1]],
    [b[0], low, b[1]],
    [c[0], highRight, c[1]],
    [d[0], high, d[1]],
    tint,
    [uv(run, low), uv(run + length, low), uv(run + length, highRight), uv(run, high)],
  );
  const face = [-dz / length, 0, dx / length];
  const left = cornerNormal(ring, (i - 1 + n) % n, i, j) ?? face,
    right = cornerNormal(ring, i, j, (j + 1) % n) ?? face;
  (batch.glassNormals ??= []).push(
    ...left,
    ...right,
    ...right,
    ...left,
    ...right,
    ...left,
  );
  let accent = finish.accent;
  let media = null;
  if (Number.isFinite(finish.mediaBearingDeg)) {
    media = mediaFront(ring, finish.mediaBearingDeg, finish.mediaHalfAngleDeg, outerSide(ring))[i];
    if (accent === 2 && !media) accent = 0;
    // The former Citi building's rooftop screen turns the southwest corner.
    if (!media && finish.fixture === fixtureIds.citi)
      media = mediaFront(ring, finish.mediaBearingDeg - 90, finish.mediaHalfAngleDeg, outerSide(ring))[i];
  }
  if (accent && finish.showLighting) accent += 8;
  // Low three bits identify the fixture type. Bit 3 selects the show clock.
  // Higher bits identify surveyed installations without another GPU attribute.
  accent += 16 * (finish.fixture ?? 0);
  let offsets = media;
  if (finish.fixture === fixtureIds.riverHotel || finish.fixture === fixtureIds.customs) {
    // Each bank of stone pilasters has brighter corners. A horizontal
    // projection keeps the wash continuous across collinear survey segments.
    const along = ([x, z]) => (x - a[0]) * dx / length + (z - a[1]) * dz / length;
    const span = ring.map(along);
    const start = Math.min(...span), width = Math.max(...span) - start;
    offsets = [-start / width, (length - start) / width];
  }
  const leftOffset = offsets?.[0] ?? -1000, rightOffset = offsets?.[1] ?? -1000;
  const fixtureU = [leftOffset, rightOffset, rightOffset, leftOffset, rightOffset, leftOffset];
  batch.layout ??= [];
  batch.finish ??= [];
  batch.detail ??= [];
  batch.apron ??= [];
  batch.accents ??= [];
  batch.roomColor ??= [];
  for (let k = 0; k < 6; k++) {
    batch.layout.push(probe[0], probe[1], crown ? 0 : occupancy, mode + 8 * (finish.roomUse ?? 0));
    batch.finish.push(frame, spandrel, roughness, fixtureU[k]);
    batch.detail.push(...finish.frameTint, accent);
    batch.apron.push(...finish.spandrelTint);
    batch.accents.push(...finish.accentTint);
    batch.roomColor.push(...finish.nightTint);
  }
}
export function finishCurtainGeometry(geometry, batch) {
  geometry.setAttribute('normal', new T.Float32BufferAttribute(batch.glassNormals, 3));
  geometry.setAttribute('facadeLayout', new T.Float32BufferAttribute(batch.layout, 4));
  geometry.setAttribute('facadeFinish', new T.Float32BufferAttribute(batch.finish, 4));
  geometry.setAttribute('facadeDetail', new T.Float32BufferAttribute(batch.detail, 4));
  for (const [name, values] of [
    ['apronColor', batch.apron],
    ['accentColor', batch.accents],
    ['roomColor', batch.roomColor],
  ]) {
    geometry.setAttribute(
      name,
      new T.Uint8BufferAttribute(
        values.map((c) => Math.round(c * 255)),
        3,
        true,
      ),
    );
  }
}

// The registered azimuth/elevation silhouettes vary with the height of the pane.
const surroundingSkyline = `
      vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float az=clamp(atan(ray.z,ray.x)/6.2831853+.5,.002,.998);
      vec2 profileUV=vec2((mod(seed,profileGrid.x)+az)/profileGrid.x,
         (floor(seed/profileGrid.x)*profileGrid.y+.5+clamp(wallMeters.z/wallLayout.y,0.,1.)*(profileGrid.y-1.))/profileGrid.z);
      vec2 skyline=texture2D(skylineProfiles,profileUV).rg;
      float horizon=(skyline.r-.5)*3.14159;
      float angle=asin(clamp(ray.y,-1.,1.));
      float obstruction=1.-smoothstep(horizon-.025,horizon+.025,angle);
`;

export function curtainMaterial(atlas, catalog, night = true) {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.27,
    metalness: 0.36,
  });
  mat.name = '陆家嘴 · 幕墙与室内灯光';
  const outdoorSky = {value:null}, skyStrength = {value:0};
  if (!night) mat.onBeforeRender = (_,scene) => {
    // Glazing above the surrounding roofs sees the unobstructed sky rather
    // than a street-level reflection of buildings rising all the way up.
    outdoorSky.value = scene.background?.isCubeTexture ? scene.background : null;
    skyStrength.value = outdoorSky.value ? scene.backgroundIntensity : 0;
  };
  mat.onBeforeCompile = (shader) => {
    if (night) shader.uniforms.riverTitlesMap = { value: riverTitles() };
    else {
      Object.assign(shader.uniforms,{outdoorSky,skyStrength});
      shader.fragmentShader = 'uniform samplerCube outdoorSky; uniform float skyStrength;\n'+shader.fragmentShader;
    }
    shader.uniforms.skylineProfiles = { value: atlas };
    shader.uniforms.profileGrid = {
      value: new T.Vector3(catalog.columns, catalog.levels, catalog.rows),
    };
    const vary =
      'varying vec3 wallMeters; varying vec4 wallLayout; varying vec4 wallFinish; varying vec4 wallDetail; varying vec3 wallApron, wallAccent, wallRoom;\n';
    shader.vertexShader =
      'attribute vec4 facadeLayout; attribute vec4 facadeFinish; attribute vec4 facadeDetail; attribute vec3 apronColor, accentColor, roomColor;\n' +
      vary +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        wallMeters=vec3(uv,position.y); wallLayout=facadeLayout; wallFinish=facadeFinish; wallDetail=facadeDetail; wallApron=apronColor; wallAccent=accentColor; wallRoom=roomColor;`,
      );
    shader.fragmentShader =
      vary +
      `uniform sampler2D skylineProfiles; uniform vec3 profileGrid;
      // Band-limit the periodic detail to the projected pixel footprint.
      float joint(float q,float width,float footprint){
        float d=abs(fract(q+.5)-.5);
        float aa=max(.001,footprint*.52);
        return mix(1.-smoothstep(width*.5-aa,width*.5+aa,d),width,smoothstep(.35,1.,footprint));
      }
    ` + (night ? tenantInteriors + fixtureFunctions : '') +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      vec2 coord=wallMeters.xy, fw=fwidth(coord);
      float layoutCode=floor(wallLayout.w+.5);
      float kind=mod(layoutCode,8.), seed=floor(wallLayout.x+.5);
      float mullion=joint(coord.x,wallFinish.x,fw.x);
      float apron=joint(coord.y,wallFinish.y,fw.y);
      float ribs=kind==1.?joint(coord.x/4.,.07,fw.x/4.):0.;
      float glazing=(1.-mullion)*(1.-apron)*(1.-ribs);
      float stone=step(2.9,kind);
      if(kind==4.)glazing=0.;
      vec3 exterior=diffuseColor.rgb;
      float opaqueFrame=max(mullion,max(apron,ribs));
      vec3 body = exterior * (stone > .5 ? .40 : .83);
      vec3 casing = wallDetail.rgb * (stone > .5 ? 1.18 : .96);
      diffuseColor.rgb = kind == 4. ? exterior * (.93 + .07*opaqueFrame) : mix(body,casing,opaqueFrame);
      if (kind != 4.) diffuseColor.rgb = mix(diffuseColor.rgb,wallApron * (stone>.5 ? 1.06 : .75),apron*(1.-mullion));
      // Foxconn's folded skin catches daylight and the street at alternating angles.
      if (mod(wallDetail.w,8.) == 7.) diffuseColor.rgb *= .92 + .12 * smoothstep(.0,.5,fract(coord.x*.5));
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
        roughnessFactor=mix(.49,${night ? "min(.60,wallFinish.z+.11)" : "wallFinish.z"},glazing);`,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
        metalnessFactor=mix(stone>.5?.06:.60,${night ? ".10" : ".42"},glazing);`,
        )
        .replace(
          '#include <opaque_fragment>',
          !night ? `
      ${surroundingSkyline}
      // The probe is at street level. On tall façades, nearby surveyed blocks
      // shade the reflected sky in their actual direction and recede with height.
      vec3 skylineShade=mix(vec3(.31,.38,.47),vec3(.74,.81,.87),skyline.g);
      vec3 streetSpec=reflectedLight.indirectSpecular;
      outgoingLight-=streetSpec*(1.-skylineShade)*obstruction*glazing;
      float visibleSky=(1.-obstruction)*smoothstep(.005,.12,ray.y)*smoothstep(9.,52.,wallMeters.z);
      if (skyStrength>0. && visibleSky*glazing>.002) {
        // Direct lighting already evaluates the solar disc. Integrate just
        // the cloud and sky field into the existing specular lobe.
        float incidence=saturate(dot(geometryViewDir,normal));
        vec3 fresnel=mix(material.specularColor,vec3(1.),pow(1.-incidence,5.));
        vec3 sky=min(textureLod(outdoorSky,ray,1.+material.roughness*6.).rgb,vec3(2.8));
        vec3 openSpec=sky*skyStrength*fresnel;
        outgoingLight+=.82*visibleSky*glazing*(openSpec-streetSpec);
      }
      #include <opaque_fragment>` : `
      // The Bund HDR contains a few very bright waterfront signs. Compress only
      // their indirect specular contribution on architectural glass.
      vec3 envSpec=reflectedLight.indirectSpecular;
      float envY=dot(envSpec,vec3(.2126,.7152,.0722));
      vec3 sceneLight=max(vec3(0.),outgoingLight-envSpec);
      vec3 reflectedSky=mix(envSpec,vec3(envY),.40)/(1.+envY/.095);
      ${surroundingSkyline}
      float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      vec3 skyReflection=mix(vec3(.027,.033,.046),vec3(.012,.017,.031),smoothstep(0.,1.,ray.y));
      vec3 cityReflection=mix(vec3(.003,.005,.008),vec3(.019,.023,.027),skyline.g);
      vec3 mirrorTint=mix(vec3(1.),exterior/max(.04,max(exterior.r,max(exterior.g,exterior.b))),.36);
      // Nighttime room interiors absorb most incident light. Across the river
      // the sky and neighbouring blocks leave a soft reflection at grazing angles.
      outgoingLight=sceneLight*mix(stone>.5?.72:.46,.16,glazing);
      outgoingLight+=reflectedSky*mix(.72,.24+.44*edge,glazing)*(1.-.45*obstruction*glazing);
      outgoingLight+=glazing*mirrorTint*mix(skyReflection,cityReflection,obstruction)*(.39+.91*edge);
      vec3 unlitWall=outgoingLight;
      // Recessed stone windows keep their central sash and a deep jamb.
      // Retain the lamp-lit base and reduce sky fill on upper masonry.
      if (kind==3.) {
        float jamb=joint(coord.x,wallFinish.x+.08,fw.x)-mullion;
        float seam=joint(coord.y-.58,.023,fw.y)+joint(coord.x-.50,.027,fw.x);
        glazing*=1.-.80*clamp(seam,0.,1.);
        outgoingLight*=1.-.29*max(0.,jamb);
        outgoingLight*=1.-(1.-glazing)*.37*smoothstep(4.,26.,wallMeters.z);
        unlitWall=outgoingLight;
      }
      float use=floor(layoutCode/8.);
      float occupancy=wallLayout.z;
      if (use==4.) {
        use=coord.y >= ${ifcOfficeFloors.toFixed(1)} ? 2. : 0.;
        if (use==2.) occupancy*=1.38;
      }
      float transmission=mix(.52,1.,smoothstep(.035,.51,1.-edge));
      outgoingLight+=tenantLight(coord,seed,use,occupancy,wallRoom)*glazing*transmission;
      ${fixtureLighting}
      // The same emissive radiance feeds the skyline haze and reflected view.
      totalEmissiveRadiance+=max(vec3(0.),outgoingLight-unlitWall);
      #include <opaque_fragment>`,
        );
    if (night) installShowClock(shader);
    else {
      // Inset punched windows in stone or hotel walls have quite different
      // profiles from unitised curtain glass. Retain their jambs and sashes
      // at road level, then integrate them into the pane at skyline scale.
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float resolvedBay=1.-smoothstep(.085,.38,max(fw.x,fw.y));
        if(kind==3. && resolvedBay>0.) {
          float inner=max(0.,joint(coord.x,wallFinish.x+.088,fw.x)-mullion);
          float head=max(0.,joint(coord.y,wallFinish.y+.085,fw.y)-apron);
          float rails=joint(coord.x-.5,.020,fw.x)+joint(coord.y-.68,.022,fw.y);
          float jointLine=max(joint(coord.y,.018,fw.y),joint(coord.x,.016,fw.x));
          float recess=saturate(max(inner,head)*1.4)*glazing;
          float sash=saturate(rails)*glazing;
          float shade=fract(dot(floor(coord),vec2(.1283,.5493))+seed*.1723);
          float blind=smoothstep(.26+shade*.4,.29+shade*.4,fract(coord.y));
          vec3 room=diffuseColor.rgb+vec3(.062,.104,.146)*glazing;
          room+=vec3(.188,.163,.121)*glazing*blind*smoothstep(.48,.86,shade);
          room=mix(room,wallDetail.rgb*.39,sash);
          room*=1.-.39*recess-.21*jointLine;
          diffuseColor.rgb=mix(diffuseColor.rgb,room,resolvedBay);
          glazing*=1.-saturate(sash+.50*recess)*resolvedBay;
        }
        diffuseColor.rgb*=mix(.77,1.,smoothstep(.1,13.,wallMeters.z));
      `);
      daylightGlazing(shader, 'glazing');
    }
  };
  mat.customProgramCacheKey = () => night ? 'lujiazui-curtain-night' : 'lujiazui-curtain-day';
  return mat;
}
