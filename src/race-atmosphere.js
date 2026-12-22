import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { reflectionLayer } from './reflection-surface.js';
import { streetReflections } from './street-reflections.js';
import { Sky } from 'three/addons/objects/Sky.js';
import {citySun} from './shanghai-daylight-grid.js';
import {cityDaylight} from './shanghai-daylight.js';

let bundPhoto;
export function bundEnvironment() {
  return bundPhoto ??= new HDRLoader().loadAsync('assets/shanghai-bund.hdr').then((texture) => {
    texture.mapping = T.EquirectangularReflectionMapping;
    return texture;
  }).catch(() => { bundPhoto = null; return null; });
}

// A clear afternoon with the sun in the southwest (world X east, Z south).
const sunOffset = new T.Vector3(...citySun);
export const streetSunDirection = sunOffset.clone().normalize();

function bakeDaySky(renderer) {
  const sky = new Sky();
  sky.scale.setScalar(40);
  const air = sky.material.uniforms;
  air.sunPosition.value.copy(sunOffset);
  air.turbidity.value = 1.9;
  air.rayleigh.value = 1.15;
  air.mieCoefficient.value = 0.0023;
  air.mieDirectionalG.value = 0.80;
  // At driver eye level most visible sky lies within 20 degrees of the horizon.
  // Keep the thin river haze and solar disc while bringing that band into daylight blue.
  // Sample a fixed cloud layer by world direction. The horizon foreshortens
  // naturally and the same features appear in the water, paint and glass.
  sky.material.fragmentShader = sky.material.fragmentShader.replace('void main() {', `
    float cloudHash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * .1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float cloudNoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f*f*(3.0-2.0*f);
      return mix(mix(cloudHash(i), cloudHash(i+vec2(1,0)), f.x),
                 mix(cloudHash(i+vec2(0,1)), cloudHash(i+1.0), f.x), f.y);
    }
    float cloudField(vec2 p) {
      mat2 twist = mat2(1.67,1.17,-1.17,1.67);
      float value = 0.0, weight = .53;
      for (int i=0; i<5; i++) {
        value += weight*cloudNoise(p);
        p = twist*p+vec2(3.1,7.4);
        weight *= .49;
      }
      return value;
    }
    void main() {`).replace('gl_FragColor = vec4( retColor, 1.0 );', `
      float clearSky = smoothstep(-.04, .32, direction.y);
      vec3 skyTint = mix(vec3(.64,.84,1.075), vec3(.142,.405,1.28), clearSky);
      float solarGlare = smoothstep(.91,.9996,cosTheta);
      retColor *= mix(skyTint, vec3(1.0), solarGlare);
      // Separate wind-sheared high cloud from smaller, uneven cumulus banks.
      // All noise is evaluated only in this once-per-renderer bake.
      vec2 plane = 2.45*direction.xz / (max(direction.y,0.0)+.115) + vec2(18.4,13.1);
      vec2 warp = vec2(cloudNoise(plane*.46),cloudNoise(plane*.41+13.7));
      vec2 p = plane*vec2(.85,1.12) + (warp-.5)*1.15;
      float density = cloudField(p) + .105*(warp.x-.55);
      float coverage = smoothstep(.535,.71,density) * smoothstep(.02,.16,direction.y);
      float sunEdge = clamp(.40+3.8*(density-cloudField(p+.25*vSunDirection.xz)),0.,1.);
      vec3 cloudLight = mix(vec3(.51,.63,.85),vec3(2.5,2.46,2.36),sunEdge);
      float highCloud = smoothstep(.49,.74,cloudField(plane*vec2(.71,1.48)+warp));
      float veil = .085*highCloud*smoothstep(.015,.21,direction.y);
      retColor = mix(retColor,vec3(.98,1.18,1.59),veil*(1.-solarGlare));
      retColor = mix(retColor, cloudLight, coverage*.94*(1.-sundisk));
      // Below the skyline, an outdoor probe sees pavement and reflected
      // ground light. This also supplies the fallback before a city tile loads.
      retColor = mix(vec3(.085,.09,.082),retColor,smoothstep(-.09,.008,direction.y));
      gl_FragColor = vec4(retColor, 1.0);
    `);
  // The sky is static during a race. Bake scattering once for the view and
  // the car's reflection probe instead of evaluating it on every phone frame.
  const scene = new T.Scene();
  scene.add(sky);
  const target = new T.WebGLCubeRenderTarget(window.matchMedia('(pointer: coarse)').matches ? 256 : 512, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  new T.CubeCamera(0.1, 80, target).update(renderer, scene);
  sky.geometry.dispose();
  sky.material.dispose();
  return target;
}

function nightDome(panorama, shanghai) {
  if (panorama) {
    const material = new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { skyMap: { value: panorama } },
      vertexShader:
        'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      defines:shanghai ? {HUANGPU_SKY:1} : {},
      fragmentShader: `varying vec3 dir;
      uniform sampler2D skyMap;
      void main(){
        vec3 d=normalize(dir);
        float phi=atan(d.z,d.x);
        vec3 photo=texture2D(skyMap,vec2(.5+phi/6.2831853,.785+.205*max(0.,d.y))).rgb;
        float f=smoothstep(-.09,.65,d.y);
        vec3 c=mix(vec3(.054,.058,.091),vec3(.009,.015,.031),f)+min(photo,vec3(.16))*(.16+.38*f);
        #ifdef HUANGPU_SKY
          // The light dome sits over the business district, not at the
          // centre of the screen. Leave the existing inland sky intact.
          vec2 toCity=vec2(164.,-1440.)-cameraPosition.xz;
          float rangeM=length(toCity);
          float localSky=1.-smoothstep(1850.,4750.,rangeM);
          float haze=1.-smoothstep(.015,.54,d.y);
          float bearing=dot(d.xz,toCity)/max(rangeM,250.);
          float district=smoothstep(.68,1.,bearing)*haze;
          vec3 river=mix(vec3(.0105,.011,.0128),vec3(.039,.037,.041),haze);
          river+=min(photo,vec3(.135))*(.105+.10*haze);
          river+=vec3(.014,.012,.026)*district;
          c=mix(c,river,localSky);
        #endif
        gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    });
    const dome = new T.Mesh(new T.SphereGeometry(8000, 44, 25), material);
    dome.renderOrder = -5;
    return dome;
  }
  const geo = new T.SphereGeometry(8200, 44, 25),
    positions = geo.getAttribute('position'),
    color = [],
    zenith = new T.Color('#172e57'),
    horizon = new T.Color('#465064'),
    low = new T.Color('#303b4e');
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i) / 8200,
      c =
        y >= 0
          ? horizon.clone().lerp(zenith, Math.pow(y, 0.46))
          : horizon.clone().lerp(low, Math.min(1, -y * 4));
    color.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  const dome = new T.Mesh(geo, new T.MeshBasicMaterial({
    vertexColors: true, side: T.BackSide, fog: false, depthWrite: false,
  }));
  dome.renderOrder = -5;
  return dome;
}

const clearSkies = new WeakMap();
const haze = (regionalMix) => .00026 + .000018 * regionalMix;
const nightHaze = .00037;
export function acquireDaySky(renderer) {
  let record = clearSkies.get(renderer);
  if (!record) {
    record = {target: bakeDaySky(renderer), users: 0};
    clearSkies.set(renderer, record);
  }
  record.users++;
  return record.target.texture;
}
export function releaseDaySky(renderer) {
  const record = clearSkies.get(renderer);
  if (--record.users === 0) {
    record.target.dispose();
    clearSkies.delete(renderer);
  }
}

// A race and the adjoining city can both be resident. Each keeps its lights and
// fog, while the fixed Shanghai sky and Bund photograph are shared GPU assets.
export function raceAtmosphere(scene, renderer, { night = false, panorama, environment, cityWide = false, aerial = false, bund = false, bundArea = null }) {
  const hemi = new T.HemisphereLight(), sun = new T.DirectionalLight();
  sun.position.copy(sunOffset);
  scene.add(hemi, sun, sun.target);
  // Streamed buildings can arrive while the car is parked. Invalidate the
  // stationary shadow map as whole blocks mount or leave the scene.
  let shadowDirty = false, lastRefresh = -Infinity;
  const invalidateShadows = () => { shadowDirty = true; };
  scene.addEventListener('childadded', invalidateShadows);
  scene.addEventListener('childremoved', invalidateShadows);
  const horizon = new T.Color(0x354257);
  scene.fog = new T.FogExp2();
  let daySky, dayReflection, dome, photo = panorama, pending, closed = false;

  function reflectDay(texture) {
    dayReflection = texture;
    if (!scene.userData.night) {
      scene.environment = texture;
      scene.environmentIntensity = 1.04;
    }
  }
  const reflections = streetReflections(renderer,scene,reflectDay);
  const daylight=(cityWide||bund||bundArea)&&typeof window!=='undefined'
    ?cityDaylight(scene,window.matchMedia('(pointer: coarse)').matches,renderer):null;

  function showNightSky() {
    if (!dome) {
      dome = nightDome(photo,cityWide||bund);
      dome.layers.enable(reflectionLayer);
      dome.material.allowOverride = false;
      scene.add(dome);
    }
    dome.visible = true;
    scene.userData.sky = dome;
    scene.background = horizon;
    scene.backgroundIntensity = 1;
    scene.environment = photo ?? environment;
    scene.environmentIntensity = photo ? .32 : .38;
    if (!photo && !pending) {
      pending = bundEnvironment().then((texture) => {
        if (closed || !texture) return;
        photo = texture;
        const center = dome.position.clone();
        dome.removeFromParent();
        dome.geometry.dispose();
        dome.material.dispose();
        dome = null;
        if (scene.userData.night) {
          showNightSky();
          dome.position.copy(center);
        }
      }).finally(() => { pending = null; });
    }
  }
  // Irradiance at the waterfront is a property of its location. Keep it
  // continuous when the event scene hands the same block to the city streamer.
  let regionalWeight = bund ? 0 : 1;
  const tone = new T.Color();
  function streetIllumination() {
    const night = scene.userData.night;
    const cityMix = cityWide ? regionalWeight : 0;
    const dayTone = (color, waterfront, city) =>
      color.setHex(waterfront).lerp(tone.setHex(city), cityMix);
    if (night) {
      scene.fog.color.setHex(0x354257);
      scene.fog.density = nightHaze;
      hemi.color.setHex(0xb5c9ec);
      hemi.groundColor.setHex(0x4e4a53);
      sun.color.setHex(0xacbbd4);
      sun.intensity = bund ? 0 : .18 * regionalWeight;
    } else {
      dayTone(scene.fog.color, 0xbdd2e5, 0xc5d7e6);
      scene.fog.density = haze(cityMix);
      dayTone(hemi.color, 0xc6dcfd, 0xccdffc);
      dayTone(hemi.groundColor, 0xab9c8e, 0xb0a293);
      dayTone(sun.color, 0xfff9ef, 0xfff8ee);
      sun.intensity = 6.26 - .16 * cityMix;
    }
    // Crossing the waterfront boundary can take this fill all the way to
    // zero. Keep its shader slot in the connected city as intensity fades.
    sun.visible = sun.intensity > 0 || (!bund && !!bundArea);
  }
  function lightAt(p) {
    daylight?.update(p);
    const now = performance.now();
    if (shadowDirty && !scene.userData.night && now-lastRefresh >= 220) {
      sun.shadow.needsUpdate = true;
      lastRefresh = now;
      shadowDirty = false;
    }
    reflections.update(p);
    if (bundArea && !bund) {
      const weight = T.MathUtils.smoothstep(bundArea.distanceFromBounds(p.x,p.z),30,240);
      if (Math.abs(weight-regionalWeight)>=.001) {
        regionalWeight = weight;
        streetIllumination();
      }
    }
    const height=scene.userData.flightEyeHeight ?? (aerial ? p.y : 0);
    const clearAir=T.MathUtils.smoothstep(height ?? 0,45,300);
    const groundFog=scene.userData.night ? nightHaze : haze(cityWide ? regionalWeight : 0);
    scene.fog.density=groundFog*(1-.53*clearAir);
  }
  function setNight(value) {
    if (closed || scene.userData.night === value) return false;
    scene.userData.night = value;
    if (value) reflections.pause();
    streetIllumination();
    hemi.intensity = value ? .34 : 1.91;
    sun.castShadow = !value;
    if (value) {
      showNightSky();
    } else {
      renderer.shadowMap.enabled = true;
      if (dome) dome.visible = false;
      scene.userData.sky = null;
      daySky ??= acquireDaySky(renderer);
      scene.background = daySky;
      scene.backgroundIntensity = .66;
      scene.environment = dayReflection ?? daySky;
      scene.environmentIntensity = dayReflection ? 1.04 : .66;
      sun.shadow.needsUpdate = true;
    }
    return true;
  }
  setNight(night);
  return { sun, setNight, lightAt,
    setDayReflection(texture, point) {
      reflectDay(texture);
      reflections.prime(point);
    },
    close() {
      closed = true;
      scene.removeEventListener('childadded', invalidateShadows);
      scene.removeEventListener('childremoved', invalidateShadows);
      reflections.close();
      daylight?.close();
      if (daySky) releaseDaySky(renderer);
      if (dome) {
        dome.removeFromParent();
        dome.geometry.dispose();
        dome.material.dispose();
      }
    },
  };
}

// Capture the actual road, facades and daylight horizon around the grid once.
// This supplies both grazing highlights and a darker lower hemisphere on paint.
export function captureStreetReflection(scene, renderer, eye, resolution = 128, omit) {
  const cube = new T.WebGLCubeRenderTarget(resolution, {type: T.HalfFloatType});
  const probe = new T.CubeCamera(.3, 5500, cube);
  const generator = new T.PMREMGenerator(renderer);
  const visible = omit?.visible;
  const water = scene.userData.raceWater, waterVisible = water?.visible;
  try {
    if (omit) omit.visible = false;
    if (water) water.visible = true;
    probe.position.copy(eye);
    probe.update(renderer, scene);
    return generator.fromCubemap(cube.texture);
  } finally {
    if (omit) omit.visible = visible;
    if (water) water.visible = waterVisible;
    cube.dispose();
    generator.dispose();
  }
}

export function streetSunShadows(renderer, sun, {wide = false} = {}) {
  const half = wide ? 66 : 80;
  const size = window.matchMedia('(pointer: coarse)').matches ? 1024 : wide ? 1536 : 2048;
  renderer.shadowMap.enabled = true;
  sun.shadow.mapSize.set(size, size);
  sun.shadow.radius = 1.12;
  Object.assign(sun.shadow.camera, {
    left: -half, right: half, top: half, bottom: -half, near: wide ? 2 : 1, far: wide ? 290 : 355,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.00035;
  sun.shadow.normalBias = wide ? .14 : .17;
  sun.shadow.autoUpdate = false;
  const right = new T.Vector3(sunOffset.z, 0, -sunOffset.x).normalize();
  const up = new T.Vector3().crossVectors(sunOffset, right).normalize();
  const texel = 2 * half / size;
  let lastX = Infinity, lastY = Infinity, lastZ = Infinity;
  return (p) => {
    if (!sun.castShadow || Math.hypot(p.x - lastX, (p.y ?? 0) - lastY, p.z - lastZ) < (wide ? 9 : 15)) return;
    // Stationary tree and gantry shadows keep the same shadow-map pixels as
    // the capture area follows the driver down the street.
    const center = sun.target.position.set(p.x, p.y ?? 0, p.z);
    for (const axis of [right, up]) {
      const offset = center.dot(axis);
      center.addScaledVector(axis, Math.round(offset / texel) * texel - offset);
    }
    sun.position.copy(center).add(sunOffset);
    sun.shadow.needsUpdate = true;
    lastX = p.x; lastY = p.y ?? 0; lastZ = p.z;
  };
}
