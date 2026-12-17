import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { raceAtmosphere, streetSunShadows, captureStreetReflection } from './race-atmosphere.js';
import { northBundGarageSite as site } from './north-bund-garage-site.js';

let lightTables;
export function loadGalleryLighting() {
  return lightTables ??= import('three/addons/lights/RectAreaLightUniformsLib.js')
    .then(({ RectAreaLightUniformsLib }) => RectAreaLightUniformsLib.init())
    .catch(error => { lightTables = null; throw error; });
}

function floorReflection() {
  // The satin resin has a soft, grazing reflection of the actual display.
  // Its fine local roughness is already present in the underlying PBR surface.
  const base = Reflector.ReflectorShader;
  const shader = {
    ...base,
    vertexShader: base.vertexShader
      .replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec3 worldPoint;')
      .replace(
        'vUv = textureMatrix',
        'worldPoint=(modelMatrix*vec4(position,1.)).xyz; vUv = textureMatrix',
      ),
    fragmentShader: `
      uniform sampler2D tDiffuse;
      varying vec4 vUv;
      varying vec3 worldPoint;
      void main(){
        vec2 uv=vUv.xy/vUv.w;
        float grazing=1.-clamp(normalize(cameraPosition-worldPoint).y,0.,1.);
        vec2 spread=vec2(.004,.007);
        vec3 c=texture2D(tDiffuse,uv).rgb*.28;
        c+=texture2D(tDiffuse,uv+spread).rgb*.18;
        c+=texture2D(tDiffuse,uv-spread).rgb*.18;
        c+=texture2D(tDiffuse,uv+vec2(spread.x,-spread.y)).rgb*.18;
        c+=texture2D(tDiffuse,uv+vec2(-spread.x,spread.y)).rgb*.18;
        float coverage=.027+.14*pow(grazing,3.3);
        gl_FragColor=vec4(c,coverage);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  };
  const [left, front, right, back] = site.room;
  const mirror = new Reflector(new T.PlaneGeometry(right - left, back - front), {
    textureWidth: 512,
    textureHeight: 320,
    multisample: 0,
    clipBias: 0.0015,
    shader,
  });
  mirror.name = 'Polished slab reflection';
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set((left + right) / 2, .006, (front + back) / 2);
  mirror.material.transparent = true;
  mirror.material.depthWrite = false;
  mirror.renderOrder = -3;
  return mirror;
}


function reflectionCards(panels) {
  // RectAreaLight illuminates the body but has no visible emitting surface.
  // Include its diffuser in the baked reflection. The car is omitted during
  // capture, so also restore the missing shadow on the white turntable.
  const cards = new T.Group();
  const plane = new T.PlaneGeometry();
  // A narrow luminous core and feathered falloff keep the shoulders
  // legible even when a shallow bonnet reflects the whole ceiling panel.
  function strip(color,power,w,h) {
    const light = new T.Mesh(plane,new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{emission:{value:color.clone().multiplyScalar(power)}},
      vertexShader:`varying vec2 local;
        void main() {
          local = uv * 2. - 1.;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader:`varying vec2 local;
        uniform vec3 emission;
        void main() {
          vec2 d = abs(local);
          float profile = 1.-smoothstep(.05,.57,d.x);
          float fade = (1.-smoothstep(.56,1.,d.y))*(1.-smoothstep(.72,1.,d.x));
          gl_FragColor = vec4(emission*(.065+.935*profile),fade);
        }`,
    }));
    light.scale.set(w,h,1);
    cards.add(light);
    return light;
  }
  for (const panel of panels) {
    const lamp = strip(panel.color,panel.intensity*3.25,panel.width,panel.height);
    lamp.position.copy(panel.position);
    lamp.rotation.copy(panel.rotation);
  }
  // The side kickers only appear in the static studio reflection.
  for (const side of [-1,1]) {
    const kicker = strip(new T.Color(0xfff9f1),6.8,.60,10);
    kicker.position.set(side*6.6,2.65,site.parkingLocal[1]);
    kicker.rotation.set(0,-side*Math.PI/2,Math.PI/2);
  }
  const floor = new T.Mesh(plane,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 offset;
      void main() {
        offset = uv - .5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 offset;
      void main() {
        float radius = length(offset);
        gl_FragColor = vec4(.022,.023,.025,.93*(1.-smoothstep(.07,.49,radius)));
      }`,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.scale.set(14,14,1);
  floor.position.set(site.parkingLocal[0],.012,site.parkingLocal[1]);
  cards.add(floor);
  return {cards,plane};
}

// The orbit is expressed in metres around the car. Its parent places both
// camera and exhibit on the exact city datum used by the drive-in building.
export function garageSpace(renderer, building, camera, environment) {
  const scene = new T.Scene(), rig = new T.Group();
  scene.name = '北外滩白色车库';
  rig.position.set(site.origin[0], site.floorY, site.origin[1]);
  rig.rotation.y = site.rotationY;
  scene.add(rig);
  rig.add(building.group,camera);
  rig.updateMatrixWorld();
  const atmosphere = raceAtmosphere(scene,renderer,{environment,bund:true});
  const eye = new T.Vector3(site.parking[0], site.floorY + 1.1, site.parking[1]);
  atmosphere.lightAt(eye);
  streetSunShadows(renderer,atmosphere.sun,{wide:true})(eye);
  const mirror = floorReflection();
  rig.add(mirror);
  let probe, vehicle;
  const panels = [];
  const finishes = new Map();
  function clearFinishes() {
    for (const m of finishes.values()) m.dispose();
    finishes.clear();
    vehicle = null;
  }
  function mountCar(car) {
    clearFinishes();
    rig.add(car);
    vehicle = car;
    // Keep the indoor reflection on the exhibit. The shared city outside
    // uses the same daylight sky for its facade materials as the race.
    function indoor(m) {
      if (!m.isMeshStandardMaterial || m.envMap) return m;
      if (!finishes.has(m)) {
        const copy = m.clone();
        copy.onBeforeCompile = m.onBeforeCompile;
        copy.customProgramCacheKey = m.customProgramCacheKey;
        if (copy.userData.carPaint) copy.userData.displayBay = true;
        copy.envMap = probe?.texture ?? environment;
        finishes.set(m,copy);
      }
      return finishes.get(m);
    }
    car.traverse(part => {
      if (part.isMesh)
        part.material = Array.isArray(part.material) ? part.material.map(indoor) : indoor(part.material);
    });
  }
  function capture() {
    mirror.visible = false;
    const {cards,plane} = reflectionCards(panels);
    rig.add(cards);
    try {
      const next = captureStreetReflection(scene,renderer,eye,128,vehicle);
      next.texture.name = '北外滩车库室内反射';
      for (const m of finishes.values()) m.envMap = next.texture;
      probe?.dispose();
      probe = next;
    } finally {
      cards.removeFromParent();
      plane.dispose();
      for (const card of cards.children) card.material.dispose();
      mirror.visible = true;
    }
  }
  function addSoftboxes() {
    for (const [x,color,power] of [[-2.8,0xfff7eb,2.85],[2.8,0xf0f6ff,2.3]]) {
      const panel = new T.RectAreaLight(color,power,1.1,14.76);
      panel.position.set(x,5.44,-.88);
      panel.rotation.x = -Math.PI/2;
      panels.push(panel);
      rig.add(panel);
    }
  }
  function dispose() {
    clearFinishes();
    building.dispose();
    mirror.dispose();
    mirror.geometry.dispose();
    atmosphere.sun.shadow.dispose();
    atmosphere.close();
    probe?.dispose();
    scene.clear();
    rig.clear();
  }
  return {scene,deck:building.deck,mountCar,clearFinishes,addSoftboxes,capture,dispose,
    updateShadow() { atmosphere.sun.shadow.needsUpdate = true; }};
}
