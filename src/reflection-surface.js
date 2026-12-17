import { Color, DoubleSide, Matrix3, ShaderMaterial } from 'three';
import {gardenFields,gardenSampling} from './willow-light-field.js';

// Only the water's virtual camera uses this layer. Keep the bank geometry,
// painted facades, window maps and emissive signs, without compiling a second
// complete garage, traffic and street-shadow shader set while crossing a bridge.
export const reflectionLayer = 1;
export function selectRiverSubjects(root, inherited = false) {
  if (!root.visible || root.userData.excludeFromRiverReflection) return;
  const data = root.userData;
  const subject = inherited || data.riverSilhouette || data.flightStructure || data.vesselType ||
    (data.cityLandmark && data.cityLandmark !== 'bund-pedestrian-streets');
  if (root.isMesh && subject && !root.material?.userData?.riverWater) root.layers.enable(reflectionLayer);
  for (const child of root.children) selectRiverSubjects(child,subject);
}

export function makeReflectionSurface() {
  const material = new ShaderMaterial({
    side:DoubleSide, toneMapped:false,
    uniforms:{
      tint:{value:new Color()}, glow:{value:new Color()}, basePhoto:{value:null}, glowPhoto:{value:null},
      baseUv:{value:new Matrix3()}, glowUv:{value:new Matrix3()},
      willowField:{value:null}, gardenLit:{value:false},
      hasBase:{value:false}, hasGlow:{value:false}, useTint:{value:false}, illumination:{value:1}, sunlit:{value:0}, cutout:{value:0},
    },
    vertexShader:`
      attribute vec3 color;
      uniform bool useTint;
      varying vec3 shade;
      varying vec3 parkPoint;
      varying vec2 coord;
      varying float sunlight;
      void main() {
        vec4 p = vec4(position,1.);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          n = mat3(instanceMatrix) * n;
        #endif
        shade = useTint ? color : vec3(1.);
        #ifdef USE_INSTANCING_COLOR
          shade *= instanceColor;
        #endif
        vec3 worldNormal = mat3(modelMatrix) * n;
        parkPoint=(modelMatrix*p).xyz;
        sunlight = max(0.,dot(worldNormal,normalize(vec3(-89.,146.,85.)))/max(length(worldNormal),.0001));
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader:gardenSampling+`
      varying vec3 parkPoint;
      uniform bool gardenLit;
      uniform vec3 tint, glow;
      uniform mat3 baseUv, glowUv;
      uniform sampler2D basePhoto, glowPhoto;
      uniform bool hasBase, hasGlow;
      uniform float illumination, sunlit, cutout;
      varying float sunlight;
      varying vec3 shade;
      varying vec2 coord;
      void main() {
        vec3 base = tint * shade;
        if (hasBase) {
          vec4 paint = texture2D(basePhoto,(baseUv*vec3(coord,1.)).xy);
          if (paint.a < cutout) discard;
          base *= paint.rgb;
        }
        vec3 emission = glow;
        if (hasGlow) emission *= texture2D(glowPhoto,(glowUv*vec3(coord,1.)).xy).rgb;
        if(gardenLit)
          emission+=parkFlux(gardenLight(parkPoint.xz),max(0.,parkPoint.y-.15))*base;
        gl_FragColor = vec4(base*(illumination + sunlit*sunlight) + emission,1.);
      }`,
  });
  material.onBeforeRender = (_,scene,camera,geometry,object,group) => {
    const source = group && Array.isArray(object.material) ? object.material[group.materialIndex] : object.material;
    const u = material.uniforms;
    u.willowField.value=scene.userData.night ? gardenFields.get(source)??null : null;
    u.gardenLit.value=!!u.willowField.value;
    const water = source.userData.riverWater;
    u.tint.value.set(source.color ?? (water ? 0x56676b : 0x878d90));
    u.glow.value.set(source.emissive ?? 0).multiplyScalar(source.emissiveIntensity ?? 1);
    u.useTint.value = !!source.vertexColors && !!geometry.attributes.color;
    const unlit = source.isMeshBasicMaterial || water;
    u.illumination.value = unlit ? 1 : scene.userData.night ? .14 : .63;
    u.sunlit.value = unlit || scene.userData.night ? 0 : .64;
    u.cutout.value = source.alphaTest || (source.transparent ? .16 : 0);
    u.hasBase.value = !!source.map;
    u.hasGlow.value = !!source.emissiveMap;
    u.basePhoto.value = source.map ?? null;
    u.glowPhoto.value = source.emissiveMap ?? null;
    if (source.map) {
      if (source.map.matrixAutoUpdate) source.map.updateMatrix();
      u.baseUv.value.copy(source.map.matrix);
    }
    if (source.emissiveMap) {
      if (source.emissiveMap.matrixAutoUpdate) source.emissiveMap.updateMatrix();
      u.glowUv.value.copy(source.emissiveMap.matrix);
    }
    material.uniformsNeedUpdate = true;
  };
  return material;
}
