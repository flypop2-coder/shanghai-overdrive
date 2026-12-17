import * as T from 'three';

// A wider coloured return from the base coat under a polished, neutral clear.
// These are finish settings. Pigment, UVs, carbon weave and stripes stay in
// the original asset, including on the two-tone cars.
const finishes = {
  f488:      { metal: .24, roughness: .315, coatRoughness: .079 },
  laferrari: { metal: .29, roughness: .300, coatRoughness: .074 },
  sf90:      { metal: .31, roughness: .320, coatRoughness: .082 },
  812:       { metal: .36, roughness: .310, coatRoughness: .086 },
  senna:     { metal: .44, roughness: .325, coatRoughness: .088 },
  p1:        { metal: .39, roughness: .285, coatRoughness: .078 },
  revuelto:  { metal: .48, roughness: .305, coatRoughness: .084 },
  jesko:     { metal: .34, roughness: .365, coatRoughness: .103 },
  p918:      { metal: .69, roughness: .340, coatRoughness: .095 },
  gt3:       { metal: .48, roughness: .350, coatRoughness: .099 },
  veyron:    { metal: .51, roughness: .315, coatRoughness: .081 },
  chiron:    { metal: .42, roughness: .290, coatRoughness: .076 },
  zonda:     { metal: .22, roughness: .360, coatRoughness: .110 },
  visiongt:  { metal: .62, roughness: .325, coatRoughness: .087 },
  su7:       { metal: .47, roughness: .330, coatRoughness: .096 },
};

// These two assets normally keep all imported materials. Only the polished
// body colours need a clear layer. In particular, GT3's .008 is matte black.
export function allowPaintOverride(id, name) {
  return (id === 'gt3' && name === 'TwiXeR_992_carPaint.003') ||
    (id === 'chiron' && (name === 'Body' || name === 'Darker_Parts'));
}

const darkBlue = { metal: .34, roughness: .27, coatRoughness: .075 };

// Colour travels from the lit face to a deeper, more saturated edge.
// The clear reflection remains untinted, with Three's own Fresnel and
// screen-space roughness filtering. No screen noise or extra texture reads.
function outdoorLacquer(material) {
  const driving = {value:false};
  const body = material.userData.carPaint;
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeRender = (_,scene) => { driving.value = scene.userData.night === false; };
  material.onBeforeCompile = function(shader,renderer) {
    compile.call(this,shader,renderer);
    shader.uniforms.drivingSun = driving;
    if (!body) {
      // The bike and aircraft keep their original daylight response.
      shader.fragmentShader = 'uniform bool drivingSun;\n'+shader.fragmentShader.replace(
        '#include <lights_fragment_end>', `
        #if defined(USE_CLEARCOAT) && defined(USE_ENVMAP)
          if (drivingSun) {
            vec3 coatLuma = vec3(.2126,.7152,.0722);
            float skyAccess = smoothstep(-.56,.78,dot(geometryNormal,viewMatrix[1].xyz));
            iblIrradiance *= mix(.33,.63,skyAccess);
            radiance = mix(vec3(dot(radiance,coatLuma)),radiance,.65)*.75;
            clearcoatRadiance = mix(vec3(dot(clearcoatRadiance,coatLuma)),clearcoatRadiance,.49);
            float headOn = saturate(dot(geometryViewDir,geometryClearcoatNormal));
            clearcoatRadiance *= 1.-.28*smoothstep(.05,.48,headOn);
          }
        #endif
        #include <lights_fragment_end>`);
      return;
    }
    shader.uniforms.displayBay = {value:!!this.userData.displayBay};
    shader.fragmentShader = 'uniform bool drivingSun;\nuniform bool displayBay;\n'+shader.fragmentShader.replace(
      '#include <lights_fragment_end>', `
      #if defined(USE_CLEARCOAT) && defined(USE_ENVMAP)
        float facing = saturate(dot(geometryViewDir,geometryClearcoatNormal));
        float upwards = dot(geometryNormal,viewMatrix[1].xyz);
        float skyAccess = smoothstep(-.52,.83,upwards);
        vec3 coatLuma = vec3(.2126,.7152,.0722);
        // Keep the grazing sky reflection on the varnish, not on both layers.
        float edge = pow2(1.0-facing);
        radiance *= 1.0 - .62*edge;
        if (displayBay) {
          iblIrradiance *= mix(.21,.47,skyAccess);
          radiance = mix(vec3(dot(radiance,coatLuma)),radiance,.60)*.60;
          clearcoatRadiance = mix(vec3(dot(clearcoatRadiance,coatLuma)),clearcoatRadiance,.26);
          clearcoatRadiance *= mix(.46,1.14,smoothstep(.75,4.,dot(clearcoatRadiance,coatLuma)));
        } else if (drivingSun) {
          iblIrradiance *= mix(.25,.54,skyAccess);
          radiance = mix(vec3(dot(radiance,coatLuma)),radiance,.65)*.66;
          clearcoatRadiance = mix(vec3(dot(clearcoatRadiance,coatLuma)),clearcoatRadiance,.58);
          float sky = dot(clearcoatRadiance,coatLuma);
          clearcoatRadiance *= mix(.74,1.12,smoothstep(.64,2.6,sky));
        }
      #endif
      #include <lights_fragment_end>
      #if defined(USE_CLEARCOAT) && defined(USE_ENVMAP)
        // A broad window reflected across the bonnet can wash out the
        // pigment. Roll off only that reflected layer, leaving small direct
        // highlights from the sun and lamps at full intensity.
        if (displayBay) {
          float glare = dot(clearcoatSpecularIndirect,coatLuma);
          clearcoatSpecularIndirect *= 1.12 / (1.0 + 4.0*glare);
        }
        float travel = 1. - (.36 + .44*metalnessFactor)*edge;
        float bounce = mix(.60,1.,skyAccess);
        float pigment = travel * (displayBay ? .86*bounce : mix(.58,.81,skyAccess));
        reflectedLight.directDiffuse *= pigment;
        reflectedLight.indirectDiffuse *= pigment;
        reflectedLight.directSpecular *= displayBay ? .68 : .80;
      #endif`);
  };
  material.customProgramCacheKey = () => key + (body ? '|body-coat-v2' : '|outdoor-lacquer');
  return material;
}

// Glazing keeps its original transparency and roughness and reflects the
// same street as the adjacent roof and bonnet.
const glazing = {
  sf90: [
    'Ferrari_SF90XXStradale_2024Window_Material',
    'Ferrari_SF90XXStradale_2024WindowInside_Material',
  ],
  jesko: ['GlassPaint'],
  812: ['812_WindowGlass'],
  revuelto: ['Windows'],
};
export function isWindow(id, name, windowMaterials) {
  return (windowMaterials || glazing[id])?.includes(name) ?? /glass|window|windscreen/i.test(name);
}

export function bodyFinish(source, id) {
  const secondary = (id === 'chiron' && source.name === 'Darker_Parts') ||
    (id === 'veyron' && source.name === 'GrandSport_Atlantic');
  const finish = secondary ? darkBlue : finishes[id] || {
    metal: source.metalness,
    roughness: T.MathUtils.clamp(source.roughness, 0.23, 0.45),
    coatRoughness: 0.13,
  };
  const material = source.isMeshPhysicalMaterial
    ? source.clone()
    : new T.MeshPhysicalMaterial();
  if (!source.isMeshPhysicalMaterial) {
    T.MeshStandardMaterial.prototype.copy.call(material, source);
    material.defines.PHYSICAL = '';
  }
  material.metalness = finish.metal;
  material.roughness = finish.roughness;
  if (finishes[id]) {
    material.userData.carPaint = true;
    // The outer dielectric already contributes a neutral reflection.
    material.specularIntensity = .40;
  }
  material.clearcoat = 1;
  material.clearcoatRoughness = finish.coatRoughness;
  material.userData.outdoorLacquer = true;
  return outdoorLacquer(material);
}

// The atlas contains linear radiance encoded as sRGB divided by 12. Each
// 256 x 128 panorama was captured at car height in the actual circuit scene,
// in world axes, from the grid to the finish at 240 m intervals.
const probeWidth = 256,
  probeHeight = 128,
  probesPerRow = 4,
  probeSpacing = 240;
let reflections;
export function loadStreetReflections(courseLength) {
  return (reflections ??= new T.ImageLoader()
    .loadAsync('assets/shanghai/street-reflections.webp')
    .then((image) => {
      const count = Math.ceil(courseLength / probeSpacing) + 1;
      const canvas = document.createElement('canvas');
      canvas.width = probeWidth;
      canvas.height = probeHeight;
      if (
        image.width !== probeWidth * probesPerRow ||
        image.height !== probeHeight * Math.ceil(count / probesPerRow)
      )
        throw Error('街景反射图尺寸有误');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const stride = probeWidth * probeHeight * 4;
      const layers = new Uint8Array(stride * count);
      for (let i = 0; i < count; i++) {
        const x = (i % probesPerRow) * probeWidth;
        const y = Math.floor(i / probesPerRow) * probeHeight;
        ctx.drawImage(
          image,
          x,
          y,
          probeWidth,
          probeHeight,
          0,
          0,
          probeWidth,
          probeHeight,
        );
        layers.set(
          ctx.getImageData(0, 0, probeWidth, probeHeight).data,
          i * stride,
        );
      }
      const texture = new T.DataArrayTexture(
        layers,
        probeWidth,
        probeHeight,
        count,
      );
      texture.colorSpace = T.SRGBColorSpace;
      texture.wrapS = T.RepeatWrapping;
      texture.magFilter = T.LinearFilter;
      texture.minFilter = T.LinearMipmapLinearFilter;
      texture.generateMipmaps = true;
      texture.needsUpdate = true;
      return { texture, count };
    })
    .catch(() => {
      reflections = null;
      return null;
    }));
}

export function setProbeStation(pair, distance, count) {
  const station = T.MathUtils.clamp(distance / probeSpacing, 0, count - 1);
  const start = Math.floor(station);
  pair.set(start, Math.min(start + 1, count - 1), station - start);
}

export function streetFinish(source, probes, pair, active = {value: true}) {
  const material = source.clone();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.streetViews = { value: probes.texture };
    shader.uniforms.streetPair = { value: pair };
    shader.uniforms.useStreetViews = active;
    const envLighting = T.ShaderChunk.envmap_physical_pars_fragment.replace(
      'return envMapColor.rgb * envMapIntensity;',
      `if (!useStreetViews) return envMapColor.rgb * envMapIntensity;
       // reflectVec is in world space for both the metal base and clearcoat.
       vec2 uv = equirectUv(reflectVec);
       float lod = max(0.0, log2(max(1.0, roughness * roughness * 192.0)));
       vec3 a = textureLod(streetViews, vec3(uv, streetPair.x), lod).rgb;
       vec3 b = textureLod(streetViews, vec3(uv, streetPair.y), lod).rgb;
       return 12.0 * mix(a, b, streetPair.z) + 0.12 * envMapColor.rgb * envMapIntensity;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <envmap_physical_pars_fragment>',
      'uniform highp sampler2DArray streetViews;\nuniform vec3 streetPair;\nuniform bool useStreetViews;\n' +
        envLighting,
    );
    // A lamp head has a finite angular size, especially from the near lane.
    // Integrate its visible disc into the coat alongside the normal PBR lighting.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_maps>',
      `#include <lights_fragment_maps>
       #if defined(USE_CLEARCOAT) && NUM_POINT_LIGHTS > 0
         vec3 coatRay = reflect(-geometryViewDir, geometryClearcoatNormal);
         for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
           vec3 toLamp = pointLights[i].position - geometryPosition;
           float dist2 = max(dot(toLamp, toLamp), 0.01);
           vec3 lampDir = toLamp * inversesqrt(dist2);
           float disc = 0.70 / dist2;
           float width = disc + 2.0 * pow4(material.clearcoatRoughness) + 0.00045;
           float angle = max(0.0, 2.0 - 2.0 * dot(coatRay, lampDir));
           float footprint = (disc / width) * exp2(-1.5 * angle / width);
           float reach = saturate(1.0 - dist2 / pow2(pointLights[i].distance));
           if (useStreetViews) clearcoatRadiance += pointLights[i].color * (0.14 * footprint * reach * reach);
         }
       #endif`,
    );
  };
  material.customProgramCacheKey = () => 'street-lacquer-v1';
  return source.userData.outdoorLacquer ? outdoorLacquer(material) : material;
}

// A dark detailing bay. The finite strips are part of its reflection map,
// so they follow the curvature when the player orbits a car in the garage.
export function garageEnvironment(renderer) {
  const room = new T.Scene();
  room.background = new T.Color().setRGB(0.065, 0.077, 0.1);
  const geometry = new T.PlaneGeometry();
  function panel(position, width, height, color, radiance, target) {
    const material = new T.MeshBasicMaterial({
      color: new T.Color(color).multiplyScalar(radiance),
      side: T.DoubleSide,
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(width, height, 1);
    mesh.lookAt(...target);
    room.add(mesh);
  }
  panel([0, -0.85, 0], 30, 30, 0x94a5ba, 0.065, [0, 1, 0]);
  panel([-3.4, 2.2, 0], 8.0, 0.4, 0xffe4be, 10, [0, 1.3, 0]);
  panel([3.8, 1.9, 0], 7.0, 0.68, 0xc6dfff, 8, [0, 1.4, 0]);
  panel([0, 4.4, -2.7], 5.5, 1.1, 0xf5f7ff, 9, [0, 0, 0]);
  panel([0.4, 2.0, 5.3], 4.6, 0.45, 0xffddac, 6, [0, 1.1, 0]);
  const generator = new T.PMREMGenerator(renderer);
  const target = generator.fromScene(room, 0.012);
  generator.dispose();
  geometry.dispose();
  for (const mesh of room.children) mesh.material.dispose();
  return target;
}
